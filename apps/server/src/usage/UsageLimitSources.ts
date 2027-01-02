// loom: readings re-derive on boot except Claude login times, which the hub does not keep:
// `hubLogins.loom.ts` detects logins on each read, persists them in `<stateDir>/hub-logins.json`
// and stamps `login.relogin`. The in-app login (`loginStart`/`loginFinish`) drives the hub's OAuth.
import type { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import {
  HttpQuotaResponse,
  UsageLimitSourceError,
  type UsageLimitSourceConsumeResetCreditInput,
  type ProviderConsumeResetCreditResult,
  type UsageLimitSourceLoginFinishInput, // loom
  type UsageLimitSourceLoginFinishResult, // loom
  type UsageLimitSourceLoginStartInput, // loom
  type UsageLimitSourceLoginStartResult, // loom
  type UsageLimitSourceSnapshot,
} from "@t3tools/contracts/providerUsageLimits";
import {
  DEFAULT_PROVIDER_HEALTH_REFRESH_INTERVAL,
  UsageLimitSourceConfig,
  type ServerSettings,
} from "@t3tools/contracts/settings";
import { settingsSecretLiteral } from "@t3tools/contracts/settingsSecretValue";
import type { UsageLimitSourceId } from "@t3tools/contracts/usageLimitSourceId";
import { resolveServerBackgroundActivitySettings } from "@t3tools/shared/backgroundActivitySettings";
import { hubRoutes, planUsageWindows, windowLimitsModel } from "@t3tools/shared/usageLimits";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal"; // loom: detectLogins
import * as Path from "effect/Path"; // loom
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as FileSystem from "effect/FileSystem"; // loom
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule"; // loom
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";
import * as HttpClientError from "effect/http/HttpClientError";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";

import * as SecretResolver from "@t3tools/secret-provider-core/server/SecretResolver";
import * as SecretResolverLayer from "../secrets/SecretResolver.ts";
import { resolveSettingsSecrets } from "../secrets/settingsSecretValue.ts";
import { ServerConfig } from "../config.ts"; // loom
import * as Settings from "../serverSettings.ts";
import {
  carriedAccounts, // loom
  type CliproxyAuthFile, // loom
  type CliproxyHub, // loom
  makeCliproxyApi,
} from "./cliproxyApi.ts";
import {
  detectLogin,
  type HubLoginRecords,
  loadHubLogins,
  reloginSchedule,
  saveHubLogins,
} from "./hubLogins.loom.ts"; // loom

const decodeHttpQuotaJson = Schema.decodeUnknownEffect(Schema.fromJsonString(HttpQuotaResponse));
const decodeHttpQuotaResponse = Effect.fn("UsageLimitSources.decodeHttpQuotaResponse")(function* (
  response: HttpClientResponse.HttpClientResponse,
) {
  let bytes = 0;
  const text = yield* response.stream.pipe(
    Stream.mapEffect((chunk) => {
      bytes += chunk.byteLength;
      return bytes > 1024 * 1024
        ? Effect.fail(
            new HttpClientError.DecodeError({
              request: response.request,
              response,
              description: "HTTP quota response exceeds 1 MiB.",
            }),
          )
        : Effect.succeed(chunk);
    }),
    Stream.decodeText(),
    Stream.runFold(
      () => "",
      (text, chunk) => text + chunk,
    ),
  );
  return yield* decodeHttpQuotaJson(text);
});

export class UsageLimitSources extends Context.Service<
  UsageLimitSources,
  {
    readonly current: Effect.Effect<ReadonlyArray<UsageLimitSourceSnapshot>>;
    readonly streamChanges: Stream.Stream<ReadonlyArray<UsageLimitSourceSnapshot>>;
    readonly refresh: Effect.Effect<void>;
    readonly consumeResetCredit: (
      input: UsageLimitSourceConsumeResetCreditInput,
    ) => Effect.Effect<ProviderConsumeResetCreditResult, UsageLimitSourceError>;
    // loom: the hub login dialog.
    readonly loginStart: (
      input: UsageLimitSourceLoginStartInput,
    ) => Effect.Effect<UsageLimitSourceLoginStartResult, UsageLimitSourceError>;
    readonly loginFinish: (
      input: UsageLimitSourceLoginFinishInput,
    ) => Effect.Effect<UsageLimitSourceLoginFinishResult, UsageLimitSourceError>;
  }
>()("t3/usage/UsageLimitSources") {}

const isUsageLimitSourceError = Schema.is(UsageLimitSourceError); // loom

// loom: the hub's OAuth flow waits 5 minutes for the callback after minting the URL.
const LOGIN_CALLBACK_WINDOW_MINUTES = 5;

/**
 * loom: what claude.ai showed after sign-in, as the hub's `oauth-callback`
 * body (the same shapes `cli-proxy/account finish` accepts): the address-bar
 * URL; `code#state`, which claude.ai displays; or a `code&state=…` snip of the
 * URL. A bare code takes the state the dialog started with.
 */
function oauthCallbackBody(pasted: string, state: string): Record<string, string> {
  const text = pasted.trim().replace(/^['"]|['"]$/g, "");
  if (/^https?:\/\//i.test(text)) return { redirect_url: text };
  const query = text.replace("#", "&state=");
  const params = new URLSearchParams(query.split("&")[0]!.includes("=") ? query : `code=${query}`);
  return { code: params.get("code") ?? "", state: params.get("state") || state };
}

/** loom: the enabled Claude auth files that name an account, one per email (the latest written). */
const claudeFiles = (files: ReadonlyArray<CliproxyAuthFile>) => [
  ...new Map(
    files
      .filter((file) => file.provider === "claude" && !file.disabled && file.email)
      .toSorted((a, b) => Date.parse(a.modtime ?? "") - Date.parse(b.modtime ?? ""))
      .map((file) => [file.email!, file]),
  ).values(),
];

function sourceLabel(id: string, config: UsageLimitSourceConfig): string {
  if (config.label) return config.label;
  const fallback = id.trim() || "Usage limit source";
  try {
    return new URL(config.url).host || fallback;
  } catch {
    return fallback;
  }
}

function samePlainValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null) {
    return false;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
      return false;
    }
    for (let index = 0; index < left.length; index += 1) {
      if (!samePlainValue(left[index], right[index])) return false;
    }
    return true;
  }
  const before = left as Record<string, unknown>;
  const after = right as Record<string, unknown>;
  for (const key of Object.keys(before)) {
    if (!samePlainValue(before[key], Object.hasOwn(after, key) ? after[key] : undefined)) {
      return false;
    }
  }
  for (const key of Object.keys(after)) {
    if (!Object.hasOwn(before, key) && after[key] !== undefined) {
      return false;
    }
  }
  return true;
}

function watchedUsageLimitSettings(
  settings: Pick<ServerSettings, "usageLimitSources" | "secretProviders">,
) {
  const hasEnabledSecretSource = Object.values(settings.usageLimitSources).some(
    (config) => config.enabled && typeof config.managementKey !== "string",
  );
  return {
    usageLimitSources: settings.usageLimitSources,
    ...(hasEnabledSecretSource ? { secretProviders: settings.secretProviders } : {}),
  };
}

function missingManagementKey(config: UsageLimitSourceConfig): string {
  return typeof config.managementKey === "string"
    ? "No management key configured."
    : "Could not read the management key from its secret provider.";
}

// Each hub read makes management calls for every account, so minute-long health checks read it less often.
const HUB_AUTOMATIC_READ_INTERVAL_MS = 5 * 60_000;

/** @public */
export const make = Effect.gen(function* () {
  const api = yield* makeCliproxyApi;
  const http = yield* HttpClient.HttpClient;
  // loom: the login record, loaded once and written back on every change.
  const path = yield* Path.Path;
  const recordsPath = path.join((yield* ServerConfig).stateDir, "hub-logins.json");
  const fileSystem = yield* FileSystem.FileSystem;
  const records = yield* Ref.make<HubLoginRecords>(
    yield* loadHubLogins(recordsPath).pipe(
      Effect.provideService(FileSystem.FileSystem, fileSystem),
    ),
  );
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // loom: when each email's recorded device id was last seen on the hub. In
  // memory on purpose: after a restart a login Loom missed comes out undated.
  const confirmedAt = new Map<string, number>();

  /**
   * loom: re-read every Claude auth file whose `modtime` moved, record what
   * changed, and persist. A failed download keeps the account's last record.
   */
  const detectLogins = Effect.fn("UsageLimitSources.detectLogins")(function* (
    hub: CliproxyHub,
    files: ReadonlyArray<CliproxyAuthFile>,
  ) {
    const now = DateTime.toEpochMillis(yield* DateTime.now);
    const known = yield* Ref.get(records);
    const updates = yield* Effect.forEach(
      claudeFiles(files),
      (file) => {
        const email = file.email!;
        const previous = known[email];
        if (previous && file.modtime !== undefined && previous.modtime === file.modtime) {
          confirmedAt.set(email, now);
          return Effect.succeed([] as const);
        }
        return api.downloadAuthFile(hub, file.id).pipe(
          Effect.map((facts) => {
            const next = detectLogin(previous, file, facts, now, confirmedAt.get(email));
            if (next) confirmedAt.set(email, now);
            return next ? ([[email, next]] as const) : ([] as const);
          }),
          Effect.tapError((cause) =>
            Effect.logDebug("hub auth file download failed", { id: file.id, cause }),
          ),
          Effect.orElseSucceed(() => [] as const),
        );
      },
      { concurrency: 4 },
    );
    const changed = updates.flat().filter(([email, next]) => !Equal.equals(known[email], next));
    if (changed.length === 0) return known;
    const next = yield* Ref.updateAndGet(records, (current) => ({
      ...current,
      ...Object.fromEntries(changed),
    }));
    yield* saveHubLogins(recordsPath, next).pipe(
      Effect.provideService(FileSystem.FileSystem, fileSystem),
      Effect.provideService(Path.Path, path),
      Effect.tapError((cause) =>
        Effect.logWarning("hub login record not saved", { path: recordsPath, cause }),
      ),
      Effect.ignore,
    );
    return next;
  });
  const settingsService = yield* Settings.ServerSettingsService;
  const secrets = yield* SecretResolver.SecretResolver;
  const readManagementKey = Effect.fn("UsageLimitSources.readManagementKey")(function* (
    config: UsageLimitSourceConfig,
  ) {
    const resolved = yield* resolveSettingsSecrets(secrets, UsageLimitSourceConfig, config);
    return settingsSecretLiteral(resolved.managementKey);
  });
  const stateRef = yield* Ref.make<ReadonlyArray<UsageLimitSourceSnapshot>>([]);
  const changes = yield* Effect.acquireRelease(
    PubSub.unbounded<ReadonlyArray<UsageLimitSourceSnapshot>>(),
    PubSub.shutdown,
  );

  const readSource = Effect.fn("UsageLimitSources.readSource")(function* (
    id: UsageLimitSourceId,
    config: UsageLimitSourceConfig,
  ) {
    const now = yield* DateTime.now; // loom: also dates the carry-forward
    const checkedAt = DateTime.formatIso(now);
    const url = URL.parse(config.url);
    const base = {
      id,
      kind: config.kind,
      label: sourceLabel(id, config),
      ...(config.kind === "cliproxy" && url && /^https?:$/.test(url.protocol)
        ? {
            origin: url.origin,
            endpoint: `${url.origin}${url.pathname.replace(/(\/management\.html)?\/*$/i, "")}`,
          }
        : {}),
      // A token or query can scope the dataset, and neither may reach clients, so only an
      // anonymous bare URL names a source that environments share. Its path is kept as is.
      ...(config.kind === "http" &&
      url &&
      /^https?:$/.test(url.protocol) &&
      !url.search &&
      config.managementKey === ""
        ? { endpoint: `${url.origin}${url.pathname}` }
        : {}),
      checkedAt,
    } as const;
    // loom: Anthropic 429s most per-account usage reads, so each account's last
    // good reading carries forward (see `carriedAccounts`) instead of flickering out;
    // only from the same hub, as a reused source id may now point elsewhere.
    const previous =
      (yield* Ref.get(stateRef)).find(
        (source) => source.id === id && source.endpoint === base.endpoint,
      )?.accounts ?? [];
    const managementKey = yield* readManagementKey(config);
    if (config.kind === "http") {
      if (!url || !/^https?:$/.test(url.protocol) || url.username || url.password) {
        return { ...base, accounts: [], error: "Invalid HTTP quota source URL." };
      }
      if (typeof config.managementKey !== "string" && !managementKey) {
        return { ...base, accounts: [], error: "Could not resolve the quota source token." };
      }
      const request = HttpClientRequest.get(url).pipe(
        HttpClientRequest.setHeader("Accept", "application/json"),
      );
      const result = yield* http
        .execute(
          managementKey
            ? request.pipe(HttpClientRequest.setHeader("Authorization", `Bearer ${managementKey}`))
            : request,
        )
        .pipe(
          Effect.flatMap(HttpClientResponse.filterStatusOk),
          Effect.flatMap(decodeHttpQuotaResponse),
          Effect.provideService(FetchHttpClient.RequestInit, { redirect: "error" }),
          Effect.timeout("10 seconds"),
          Effect.result,
        );
      return result._tag === "Success"
        ? { ...base, accounts: [], quotaAccounts: result.success.accounts }
        : { ...base, accounts: [], error: "Could not read the HTTP quota source." };
    }
    if (managementKey.length === 0) {
      return { ...base, accounts: [], error: missingManagementKey(config) };
    }
    const hub = { url: config.url, managementKey };
    // loom: one listing feeds login detection and the usage reads.
    const accounts = yield* Effect.gen(function* () {
      const files = yield* api.listAccounts(hub);
      const known = yield* detectLogins(hub, files);
      const read = yield* api.readAccounts(hub, previous, files, (email) =>
        email === undefined ? undefined : known[email],
      );
      const schedule = reloginSchedule(
        claudeFiles(files).map((file) => [file.email!, known[file.email!]] as const),
        DateTime.toEpochMillis(now),
        timeZone,
      );
      // loom: the re-login schedule rides on each account; the skipped providers pass through.
      return {
        ...read,
        accounts: read.accounts.map((account) => {
          const relogin =
            account.driver === "claudeAgent" && account.email
              ? schedule.get(account.email)
              : undefined;
          return relogin && account.login
            ? { ...account, login: { ...account.login, relogin } }
            : account;
        }),
      };
    }).pipe(Effect.result);
    if (accounts._tag === "Failure") {
      yield* Effect.logDebug("usage limit source read failed", { id, cause: accounts.failure });
      return {
        ...base,
        accounts: carriedAccounts(previous, DateTime.toEpochMillis(now)), // loom
        error: accounts.failure.detail,
      };
    }
    const { unreadProviders } = accounts.success;
    return {
      ...base,
      accounts: accounts.success.accounts,
      ...(unreadProviders.length > 0 ? { unreadProviders } : {}),
    };
  });

  const publish = Effect.fn("UsageLimitSources.publish")(function* (
    next: ReadonlyArray<UsageLimitSourceSnapshot>,
  ) {
    const changed = yield* Ref.modify(stateRef, (previous) =>
      samePlainValue(previous, next) ? [false, previous] : [true, next],
    );
    if (changed) yield* PubSub.publish(changes, next);
  });

  // Serialize refreshes so slow old-settings reads cannot resurrect removed sources after newer refreshes.
  const refreshLock = yield* Semaphore.make(1);
  const refreshSources = Effect.fn("UsageLimitSources.refresh")(
    function* (automatic: boolean) {
      const settings = yield* settingsService.getSettings.pipe(
        Effect.orElseSucceed((): ServerSettings | null => null),
      );
      const entries = Object.entries(settings?.usageLimitSources ?? {}).filter(
        ([, config]) => config.enabled,
      );
      const previous = yield* Ref.get(stateRef);
      const now = DateTime.toEpochMillis(yield* DateTime.now);
      const snapshots = yield* Effect.forEach(
        entries,
        ([id, config]) => {
          const last =
            automatic && config.kind === "cliproxy"
              ? previous.find((source) => source.id === id)
              : undefined;
          return last && now - Date.parse(last.checkedAt) < HUB_AUTOMATIC_READ_INTERVAL_MS
            ? Effect.succeed(last)
            : readSource(id as UsageLimitSourceId, config);
        },
        { concurrency: "unbounded" },
      );
      yield* publish(snapshots); // loom: readAccounts carries each account's last good reading (U1)
    },
    refreshLock.withPermits(1),
    Effect.ignoreCause({ log: true }),
  );
  const refresh = refreshSources(false);
  const automaticRefresh = refreshSources(true);

  // Shares the refresh lock so a stale in-flight read cannot overwrite a redemption.
  const consumeResetCredit = Effect.fn("UsageLimitSources.consumeResetCredit")(function* (
    input: UsageLimitSourceConsumeResetCreditInput,
  ) {
    const settings = yield* settingsService.getSettings.pipe(
      // oxlint-disable-next-line t3code/require-error-cause -- RPC wire error with no cause field; clients show only this detail
      Effect.mapError(() => new UsageLimitSourceError({ detail: "Could not read hub settings." })),
    );
    const config = settings.usageLimitSources[input.sourceId];
    if (!config?.enabled || config.kind !== "cliproxy") {
      return yield* new UsageLimitSourceError({
        detail: "The usage limit source is missing or disabled.",
      });
    }
    const managementKey = yield* readManagementKey(config);
    if (managementKey.length === 0) {
      return yield* new UsageLimitSourceError({ detail: missingManagementKey(config) });
    }
    const result = yield* api.consume(
      { url: config.url, managementKey },
      input.accountId,
      input.creditId,
    );
    // A redemption changes the reading, so a refused re-read must not bring back the one before it.
    const snapshot = yield* readSource(input.sourceId, config);
    const previous = yield* Ref.get(stateRef);
    yield* publish(previous.map((source) => (source.id === input.sourceId ? snapshot : source)));
    return result;
  }, refreshLock.withPermits(1));

  // loom: the hub login dialog. Both share the refresh lock only for the
  // re-read that records the login, never across the wait for the hub.
  const enabledSource = Effect.fn("UsageLimitSources.enabledSource")(function* (
    sourceId: UsageLimitSourceId,
  ) {
    const settings = yield* settingsService.getSettings.pipe(
      // oxlint-disable-next-line t3code/require-error-cause -- loom: RPC wire error with no cause field; clients show only this detail
      Effect.mapError(() => new UsageLimitSourceError({ detail: "Could not read hub settings." })),
    );
    const config = settings.usageLimitSources[sourceId];
    const managementKey = config?.enabled ? yield* readManagementKey(config) : "";
    // loom: an HTTP quota source's token must never reach a URL as a hub management key.
    if (!config || managementKey.length === 0 || config.kind !== "cliproxy") {
      return yield* new UsageLimitSourceError({
        detail: "The usage limit source is missing or disabled.",
      });
    }
    return { url: config.url, managementKey } satisfies CliproxyHub;
  });

  const loginStart = Effect.fn("UsageLimitSources.loginStart")(function* (
    input: UsageLimitSourceLoginStartInput,
  ) {
    const hub = yield* enabledSource(input.sourceId);
    const { url, state } = yield* api.authUrl(hub);
    const expiresAt = DateTime.add(yield* DateTime.now, {
      minutes: LOGIN_CALLBACK_WINDOW_MINUTES,
    });
    return { url, state, expiresAt: DateTime.formatIso(expiresAt) };
  });

  const loginFinish = Effect.fn("UsageLimitSources.loginFinish")(function* (
    input: UsageLimitSourceLoginFinishInput,
  ) {
    const hub = yield* enabledSource(input.sourceId);
    const body = oauthCallbackBody(input.pasted, input.state);
    if (!body.redirect_url && !body.code) {
      return yield* new UsageLimitSourceError({
        detail: "That paste has no sign-in code in it.",
      });
    }
    // The hub stamps the login (`last_refresh`, whole seconds) after this instant.
    const startedAt = DateTime.toEpochMillis(yield* DateTime.now) - 2_000;
    yield* api.oauthCallback(hub, body);
    // The exchange runs on the hub after the callback is accepted.
    const status = yield* api.authStatus(hub, input.state).pipe(
      Effect.filterOrFail(
        (reply) => reply.status !== "wait",
        () => "wait" as const,
      ),
      Effect.retry({
        while: (error) => error === "wait",
        schedule: Schedule.spaced("2 seconds"),
      }),
      Effect.timeout("90 seconds"),
      Effect.mapError((error) =>
        isUsageLimitSourceError(error)
          ? error
          : new UsageLimitSourceError({
              detail: "The hub did not finish the login within 90 seconds.",
            }),
      ),
    );
    if (status.status !== "ok") {
      return yield* new UsageLimitSourceError({
        detail: `The hub could not finish the login${status.error ? `: ${status.error}` : ""}.`,
      });
    }
    yield* refresh;
    const loggedIn = Object.entries(yield* Ref.get(records)).find(
      ([, record]) => record.loggedInAt !== undefined && Date.parse(record.loggedInAt) >= startedAt,
    );
    return { loggedIn: loggedIn?.[0] ?? null };
  });

  const emptyWatchedSettings = {
    usageLimitSources: {} as ServerSettings["usageLimitSources"],
  };
  const intervalOf = (settings: ServerSettings) =>
    Duration.toMillis(
      resolveServerBackgroundActivitySettings(settings).providerHealthRefreshInterval,
    );
  const intervalChanges = yield* Queue.sliding<void>(1);
  const lastInterval = yield* Ref.make<number | undefined>(undefined);
  const settingsChanges = (yield* settingsService.subscribeChanges).pipe(
    Stream.tap((settings) =>
      Ref.getAndSet(lastInterval, intervalOf(settings)).pipe(
        Effect.flatMap((previous) =>
          previous === intervalOf(settings)
            ? Effect.void
            : Queue.offer(intervalChanges, undefined).pipe(Effect.asVoid),
        ),
      ),
    ),
  );
  yield* Stream.concat(
    Stream.fromEffect(
      settingsService.getSettings.pipe(
        Effect.map(watchedUsageLimitSettings),
        Effect.orElseSucceed(() => emptyWatchedSettings),
      ),
    ),
    settingsChanges.pipe(Stream.map(watchedUsageLimitSettings)),
  ).pipe(
    Stream.changesWith((previous, next) => samePlainValue(previous, next)),
    Stream.drop(1),
    Stream.runForEach(() => refresh),
    Effect.forkScoped,
  );

  const interval = settingsService.getSettings.pipe(
    Effect.map(
      (settings) => resolveServerBackgroundActivitySettings(settings).providerHealthRefreshInterval,
    ),
    Effect.orElseSucceed(() => DEFAULT_PROVIDER_HEALTH_REFRESH_INTERVAL),
  );
  yield* Effect.forever(
    interval.pipe(
      Effect.tap((wait) => Ref.set(lastInterval, Duration.toMillis(wait))),
      Effect.flatMap((wait) =>
        // oxlint-disable-next-line effecttsgo/race-first-with-sleep-to-timeout -- races the interval against a settings-change signal, not a timeout
        Effect.raceFirst(
          Effect.sleep(Duration.isPositive(wait) ? wait : "60 seconds").pipe(Effect.as(true)),
          Queue.take(intervalChanges).pipe(Effect.as(false)),
        ),
      ),
      Effect.flatMap((elapsed) => (elapsed ? interval : Effect.succeed(Duration.zero))),
      // loom: no foreground-client gate (upstream's `shouldRunScopeWork`): failover health is
      // fed from these readings while a hub owns Claude quota (SubscriptionUsagePoller), so they
      // must stay fresh unattended. A zero interval still stops the refresh.
      Effect.flatMap((current) => (Duration.isPositive(current) ? automaticRefresh : Effect.void)),
      Effect.ignoreCause({ log: true }),
    ),
  ).pipe(Effect.forkScoped);

  yield* refresh.pipe(Effect.forkScoped);

  return {
    current: Ref.get(stateRef),
    consumeResetCredit,
    loginStart, // loom
    loginFinish, // loom
    refresh,
    get streamChanges() {
      return Stream.unwrap(
        Effect.gen(function* () {
          const subscription = yield* PubSub.subscribe(changes);
          const snapshot = yield* Ref.get(stateRef);
          return Stream.concat(Stream.make(snapshot), Stream.fromSubscription(subscription)).pipe(
            Stream.changesWith((previous, next) => samePlainValue(previous, next)),
          );
        }),
      );
    },
  } satisfies UsageLimitSources["Service"];
});

export const layer = Layer.effect(UsageLimitSources, make).pipe(
  Layer.provide(SecretResolverLayer.layer),
);

/** A hub returns a usage limit only when every account it routes the model to is spent. */
export function hubPoolResetAt(
  sources: ReadonlyArray<UsageLimitSourceSnapshot>,
  driver: ProviderDriverKind,
  model: string | null,
  now: number,
): string | null {
  let earliest: number | null = null;
  const routes = hubRoutes(sources, driver, model);
  for (const account of sources.flatMap((source) => source.accounts).filter(routes)) {
    // An unread account may be the one still blocked, so its refill is unknown.
    if (account.usageLimits.unavailable) return null;
    const spent = account.usageLimits.windows.filter(
      (window) => window.usedPercent >= 100 && windowLimitsModel(window, model),
    );
    if (spent.length === 0) return null;
    const resets = spent.map((window) => Date.parse(window.resetsAt ?? ""));
    if (resets.some((reset) => !Number.isFinite(reset))) return null;
    const recoversAt = Math.max(...resets);
    if (recoversAt <= now) return null;
    earliest = earliest === null ? recoversAt : Math.min(earliest, recoversAt);
  }
  return earliest === null ? null : DateTime.formatIso(DateTime.makeUnsafe(earliest));
}

/** Whether a read newer than `since` shows an account the hub routes the model to with room. */
export function hubRouteOpen(
  sources: ReadonlyArray<UsageLimitSourceSnapshot>,
  driver: ProviderDriverKind,
  model: string,
  since: number,
  now: number,
): boolean {
  const routes = hubRoutes(sources, driver, model, { requireListedModel: true });
  return sources
    .flatMap((source) => source.accounts)
    .filter(routes)
    .some(({ driver: accountDriver, usageLimits }) => {
      if (usageLimits.unavailable || !(Date.parse(usageLimits.checkedAt) > since)) return false;
      const windows = planUsageWindows(accountDriver, usageLimits.windows);
      const hasPlan =
        accountDriver === "claudeAgent" &&
        windows.some((w) => w.id === "five_hour" || w.id === "seven_day");
      const applicable = windows.filter(
        (w) =>
          !(hasPlan && w.id === "monthly_spend") &&
          windowLimitsModel(w, model) &&
          (!w.modelIds || w.modelIds.includes(model)) &&
          (!w.providerIds || w.providerIds.includes(model.split("/")[0] ?? "")),
      );
      return (
        applicable.length > 0 &&
        applicable.every(
          (w) => w.overageAllowed || w.usedPercent < 100 || Date.parse(w.resetsAt ?? "") <= now,
        )
      );
    });
}

export class UsageLimitResetFallback extends Context.Reference<{
  readonly resetAt: (
    driver: ProviderDriverKind,
    endpoint: string,
    model: string | null,
  ) => Effect.Effect<string | null>;
}>("t3/usage/UsageLimitResetFallback", {
  defaultValue: () => ({ resetAt: () => Effect.succeed(null) }),
}) {}

export const layerResetFallback = Layer.effect(
  UsageLimitResetFallback,
  Effect.gen(function* () {
    const sources = yield* UsageLimitSources;
    return {
      resetAt: Effect.fn("UsageLimitResetFallback.resetAt")(function* (driver, endpoint, model) {
        // Only the hub at the instance's endpoint serves its turns.
        const atEndpoint = Effect.map(sources.current, (current) =>
          current.filter((source) => source.origin === endpoint),
        );
        if ((yield* atEndpoint).length === 0) return null;
        // The pool usually ran out after the last poll, so the cached accounts still show room.
        yield* sources.refresh.pipe(Effect.timeout("5 seconds"), Effect.ignore);
        return hubPoolResetAt(
          yield* atEndpoint,
          driver,
          model,
          DateTime.toEpochMillis(yield* DateTime.now),
        );
      }),
    };
  }),
);
