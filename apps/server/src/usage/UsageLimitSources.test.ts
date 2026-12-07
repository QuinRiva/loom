import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import {
  DEFAULT_SERVER_SETTINGS,
  EnvironmentId,
  ProviderDriverKind,
  ProviderInstanceId,
  SecretProviderId,
  SecretProviderKind,
  ServerConfigStreamEvent,
  UsageLimitSourceId,
  applyUsageLimitSourceCheckStamps,
  usageLimitSourceCheckStamps,
  type ServerProvider,
  type ServerProviderUsageWindow,
  type ServerSettings as ServerSettingsValue,
  type UsageLimitSourceSnapshot,
} from "@t3tools/contracts";
import * as SecretResolver from "@t3tools/secret-provider-core/server/SecretResolver";
import { collectLimitAccounts } from "@t3tools/shared/usageLimits";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as PubSub from "effect/PubSub";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";
import { HttpClient, HttpClientResponse } from "effect/http";

import * as BackgroundPolicy from "../background/BackgroundPolicy.ts";
import { ServerConfig } from "../config.ts";
import { makeFakeHub } from "../dev/fakeCliproxy.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as UsageLimitSources from "./UsageLimitSources.ts";

const isoOf = (ms: number) => DateTime.formatIso(DateTime.makeUnsafe(ms));
const encodeConfigEvent = Schema.encodeSync(ServerConfigStreamEvent);

it.effect("keeps malformed source URLs encodable for config subscribers", () =>
  Effect.gen(function* () {
    const sources = yield* UsageLimitSources.make;
    yield* sources.refresh;
    const snapshots = yield* sources.current;
    expect(snapshots.map((source) => source.label)).toEqual([
      "local-hub",
      "opaque-hub",
      "Named hub",
      "hub.test:8317",
      "Usage limit source",
    ]);
    // Only an http(s) hub URL names an endpoint an agent can be sent to.
    expect(snapshots.map((source) => source.origin)).toEqual([
      undefined,
      undefined,
      undefined,
      "https://hub.test:8317",
      undefined,
    ]);
    expect(snapshots[3]?.endpoint).toBe("https://hub.test:8317/team-a");
    expect(() =>
      encodeConfigEvent({
        version: 1,
        type: "usageLimitSourcesUpdated",
        payload: { sources: snapshots },
      }),
    ).not.toThrow();
    expect(snapshots.every((source) => source.error === "No management key configured.")).toBe(
      true,
    );
  }).pipe(
    Effect.provide([
      Layer.succeed(SecretResolver.SecretResolver, {
        label: (provider) => Effect.succeed(provider),
        read: (references) => Effect.succeed(references.map(() => undefined)),
        invalidate: () => Effect.void,
      }),
      ServerSettings.layerTest({
        usageLimitSources: {
          [UsageLimitSourceId.make("local-hub")]: {
            kind: "cliproxy",
            url: "localhost:8317",
            managementKey: "",
            enabled: true,
          },
          [UsageLimitSourceId.make("opaque-hub")]: {
            kind: "cliproxy",
            url: "file:///tmp/hub",
            managementKey: "",
            enabled: true,
          },
          [UsageLimitSourceId.make("named-hub")]: {
            kind: "cliproxy",
            url: "localhost:8317",
            label: "Named hub",
            managementKey: "",
            enabled: true,
          },
          [UsageLimitSourceId.make("valid-hub")]: {
            kind: "cliproxy",
            url: "https://hub.test:8317/team-a/management.html",
            managementKey: "",
            enabled: true,
          },
          [UsageLimitSourceId.make(" ")]: {
            kind: "cliproxy",
            url: "localhost:8317",
            managementKey: "",
            enabled: true,
          },
        },
      }),
      Layer.mock(BackgroundPolicy.BackgroundPolicy)({
        shouldRunScopeWork: () => Effect.succeed(false),
      }),
      Layer.succeed(
        HttpClient.HttpClient,
        HttpClient.make(() => Effect.die("Unexpected network request")),
      ),
      NodeCrypto.layer,
      ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(
        Layer.provideMerge(NodeServices.layer),
      ),
    ]),
  ),
);

it.effect("publishes validated HTTP quotas as display-only accounts", () => {
  const window = { id: "monthly", kind: "monthly", label: "Monthly", usedPercent: 35 };
  const accounts = [
    { id: "account", label: "External plan", providerInstanceId: "work-codex", windows: [window] },
  ];
  let usedPercent = 35;
  let oversized = false;
  const client = HttpClient.make((request, url) =>
    Effect.sync(() => {
      expect(url.href).toBe("https://quota.test/v1");
      expect(request.headers.authorization).toBe("Bearer test-token");
      return HttpClientResponse.fromWeb(
        request,
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(
                new TextEncoder().encode(
                  JSON.stringify({
                    version: 1,
                    accounts: [{ ...accounts[0], windows: [{ ...window, usedPercent }] }],
                  }),
                ),
              );
              if (oversized) controller.enqueue(new Uint8Array(1024 * 1024).fill(32));
              controller.close();
            },
          }),
        ),
      );
    }),
  );
  return Effect.gen(function* () {
    const sources = yield* UsageLimitSources.make;
    yield* sources.refresh;
    const [snapshot] = yield* sources.current;
    expect(snapshot).toMatchObject({ kind: "http", accounts: [], quotaAccounts: accounts });
    expect(snapshot?.origin).toBeUndefined();
    // The token may scope the dataset, so this source is never shared across environments.
    expect(snapshot?.endpoint).toBeUndefined();
    usedPercent = 101;
    yield* sources.refresh;
    const [failed] = yield* sources.current;
    expect(failed).toMatchObject({ accounts: [], error: "Could not read the HTTP quota source." });
    expect(failed?.quotaAccounts).toBeUndefined();
    usedPercent = 35;
    oversized = true;
    yield* sources.refresh;
    expect((yield* sources.current)[0]).toMatchObject({
      accounts: [],
      error: "Could not read the HTTP quota source.",
    });
    // loom: the hub login dialog refuses an HTTP source, so its token never reaches a hub URL.
    const refused = yield* Effect.flip(
      sources.loginStart({ sourceId: UsageLimitSourceId.make("quota") }),
    );
    expect(refused.detail).toBe("The usage limit source is missing or disabled.");
  }).pipe(
    Effect.provide([
      Layer.succeed(SecretResolver.SecretResolver, {
        label: (provider) => Effect.succeed(provider),
        read: (references) => Effect.succeed(references.map(() => undefined)),
        invalidate: () => Effect.void,
      }),
      ServerSettings.layerTest({
        usageLimitSources: {
          [UsageLimitSourceId.make("quota")]: {
            kind: "http",
            url: "https://quota.test/v1",
            managementKey: "test-token",
            enabled: true,
          },
        },
      }),
      Layer.mock(BackgroundPolicy.BackgroundPolicy)({
        shouldRunScopeWork: () => Effect.succeed(false),
      }),
      Layer.succeed(HttpClient.HttpClient, client),
      NodeCrypto.layer,
      // loom: the hub login record lives under the state dir.
      ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(
        Layer.provideMerge(NodeServices.layer),
      ),
    ]),
  );
});

it.effect("names an anonymous HTTP quota source by its exact path", () =>
  Effect.gen(function* () {
    const sources = yield* UsageLimitSources.make;
    yield* sources.refresh;
    expect((yield* sources.current).map((source) => source.endpoint)).toEqual([
      "https://quota.test/quota",
      "https://quota.test/quota/",
    ]);
  }).pipe(
    Effect.provide([
      Layer.succeed(SecretResolver.SecretResolver, {
        label: (provider) => Effect.succeed(provider),
        read: (references) => Effect.succeed(references.map(() => undefined)),
        invalidate: () => Effect.void,
      }),
      ServerSettings.layerTest({
        usageLimitSources: {
          [UsageLimitSourceId.make("bare")]: {
            kind: "http",
            url: "https://quota.test/quota",
            managementKey: "",
            enabled: true,
          },
          [UsageLimitSourceId.make("slash")]: {
            kind: "http",
            url: "https://quota.test/quota/",
            managementKey: "",
            enabled: true,
          },
        },
      }),
      Layer.mock(BackgroundPolicy.BackgroundPolicy)({
        shouldRunScopeWork: () => Effect.succeed(false),
      }),
      Layer.succeed(
        HttpClient.HttpClient,
        HttpClient.make((request) =>
          Effect.succeed(
            HttpClientResponse.fromWeb(
              request,
              new Response(JSON.stringify({ version: 1, accounts: [] })),
            ),
          ),
        ),
      ),
      NodeCrypto.layer,
      // loom: the hub login record lives under the state dir (DL-1813).
      ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(
        Layer.provideMerge(NodeServices.layer),
      ),
    ]),
  ),
);

it.effect("reads a management key from its secret provider", () => {
  const authorizations: Array<string | undefined> = [];
  const keySource = (reference: string) => ({
    provider: SecretProviderId.make("homelab"),
    reference,
  });
  return Effect.gen(function* () {
    const sources = yield* UsageLimitSources.make;
    const snapshots = yield* sources.streamChanges.pipe(
      Stream.filter((next) => next.length > 0),
      Stream.runHead,
      Effect.flatMap(Effect.fromOption),
    );
    expect(snapshots.map(({ id, error }) => ({ id, error }))).toEqual([
      { id: "resolved-hub", error: undefined },
      {
        id: "unresolved-hub",
        error: "Could not read the management key from its secret provider.",
      },
    ]);
    expect(authorizations).toEqual(["Bearer resolved-key"]);
  }).pipe(
    Effect.provide([
      ServerSettings.layerTest({
        usageLimitSources: {
          [UsageLimitSourceId.make("resolved-hub")]: {
            kind: "cliproxy",
            url: "https://resolved.test",
            managementKey: keySource("cliproxy#key"),
            enabled: true,
          },
          [UsageLimitSourceId.make("unresolved-hub")]: {
            kind: "cliproxy",
            url: "https://unresolved.test",
            managementKey: keySource("missing#key"),
            enabled: true,
          },
        },
      }),
      Layer.mock(BackgroundPolicy.BackgroundPolicy)({
        shouldRunScopeWork: () => Effect.succeed(false),
      }),
      Layer.succeed(SecretResolver.SecretResolver, {
        label: (provider) => Effect.succeed(provider),
        read: (references) =>
          Effect.succeed(
            references.map((reference) =>
              reference.reference === "cliproxy#key" ? "resolved-key" : undefined,
            ),
          ),
        invalidate: () => Effect.void,
      }),
      Layer.succeed(
        HttpClient.HttpClient,
        HttpClient.make((request) =>
          Effect.sync(() => {
            authorizations.push(request.headers.authorization);
            return HttpClientResponse.fromWeb(request, Response.json({ files: [] }));
          }),
        ),
      ),
      NodeCrypto.layer,
      // loom: the hub login record lives under the state dir.
      ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(
        Layer.provideMerge(NodeServices.layer),
      ),
    ]),
  );
});

// loom: the hub login record and the in-app login, against the committed fake hub.
it.effect("records a login made through the dialog and moves that account's schedule", () => {
  let hubNow = Date.parse("2026-10-19T03:00:00Z");
  const hub = makeFakeHub(["caaarl@unseen.id", "carl@unseen.id"], () => hubNow);
  return Effect.gen(function* () {
    yield* TestClock.setTime(hubNow);
    const sources = yield* UsageLimitSources.UsageLimitSources;
    yield* sources.refresh;
    const relogins = Effect.map(sources.current, ([source]) =>
      Object.fromEntries(
        source!.accounts.map((account) => [account.email, account.login?.relogin]),
      ),
    );
    // First sight of a login made long ago: no date, so it is asked for now.
    const before = yield* relogins;
    expect(before["caaarl@unseen.id"]).toMatchObject({ phase: "due", kind: "login" });
    expect(before["caaarl@unseen.id"]?.mayExpireAt).toBeUndefined();

    const sourceId = UsageLimitSourceId.make("fake");
    const { url, state } = yield* sources.loginStart({ sourceId });
    expect(url).toContain(state);
    const finish = yield* sources
      .loginFinish({ sourceId, state, pasted: `login:caaarl@unseen.id#${state}` })
      .pipe(Effect.forkChild);
    yield* Effect.yieldNow;
    hubNow += 2_000;
    yield* TestClock.adjust("2 seconds");
    expect(yield* Fiber.join(finish)).toEqual({ loggedIn: "caaarl@unseen.id" });

    const after = yield* relogins;
    expect(after["caaarl@unseen.id"]).toMatchObject({
      phase: "later",
      loggedInAt: isoOf(hubNow),
      mayExpireAt: isoOf(hubNow + 27 * 86_400_000),
    });
    expect(after["carl@unseen.id"]?.phase).toBe("due");
    // Persisted by email, with no token in it.
    const path = (yield* Path.Path).join((yield* ServerConfig).stateDir, "hub-logins.json");
    const saved = yield* (yield* FileSystem.FileSystem).readFileString(path);
    expect(JSON.parse(saved)["caaarl@unseen.id"].loggedInAt).toBe(isoOf(hubNow));
    expect(saved).not.toContain("fake-access");
    expect(saved).not.toContain("fake-refresh");

    // A code the hub cannot exchange fails with the hub's own words.
    const retry = yield* sources.loginStart({ sourceId });
    const failed = yield* sources
      .loginFinish({ sourceId, state: retry.state, pasted: "not-a-code" })
      .pipe(Effect.flip, Effect.forkChild);
    yield* Effect.yieldNow;
    hubNow += 2_000;
    yield* TestClock.adjust("2 seconds");
    expect((yield* Fiber.join(failed)).detail).toContain("Failed to exchange");
  }).pipe(
    Effect.provide(
      Layer.effect(UsageLimitSources.UsageLimitSources, UsageLimitSources.make).pipe(
        Layer.provideMerge(
          Layer.mergeAll(
            Layer.succeed(SecretResolver.SecretResolver, {
              label: (provider) => Effect.succeed(provider),
              read: (references) => Effect.succeed(references.map(() => undefined)),
              invalidate: () => Effect.void,
            }),
            ServerSettings.layerTest({
              usageLimitSources: {
                [UsageLimitSourceId.make("fake")]: {
                  kind: "cliproxy",
                  url: "http://hub.test",
                  managementKey: "fake",
                  enabled: true,
                },
              },
            }),
            Layer.mock(BackgroundPolicy.BackgroundPolicy)({}),
            Layer.succeed(
              HttpClient.HttpClient,
              HttpClient.make((request) =>
                Effect.sync(() => {
                  const body =
                    request.body._tag === "Uint8Array"
                      ? JSON.parse(new TextDecoder().decode(request.body.body))
                      : undefined;
                  const reply = hub.handle(request.method, request.url, body);
                  return HttpClientResponse.fromWeb(
                    request,
                    Response.json(reply.body, { status: reply.status }),
                  );
                }),
              ),
            ),
            NodeCrypto.layer,
            ServerConfig.layerTest(process.cwd(), { prefix: "t3-hub-login-" }),
          ).pipe(Layer.provideMerge(NodeServices.layer)),
        ),
      ),
    ),
    Effect.scoped,
  );
});

it("reads the three paste shapes claude.ai's sign-in leaves", () => {
  expect(
    UsageLimitSources.oauthCallbackBody(
      "http://localhost:54545/callback?code=abc&state=s1",
      "fallback",
    ),
  ).toEqual({ redirect_url: "http://localhost:54545/callback?code=abc&state=s1" });
  expect(UsageLimitSources.oauthCallbackBody("'abc#s1'", "fallback")).toEqual({
    code: "abc",
    state: "s1",
  });
  expect(UsageLimitSources.oauthCallbackBody("abc&state=s1", "fallback")).toEqual({
    code: "abc",
    state: "s1",
  });
  expect(UsageLimitSources.oauthCallbackBody("abc", "fallback")).toEqual({
    code: "abc",
    state: "fallback",
  });
});

it.effect("keeps an account's last good reading when the hub's next read of it is refused", () => {
  let refused = true;
  let workspace = "account-a";
  let listsIdentity = true;
  const readAccount = Effect.gen(function* () {
    const sources = yield* UsageLimitSources.make;
    return Effect.gen(function* () {
      yield* sources.refresh;
      const [source] = yield* sources.current;
      return source?.accounts[0]?.usageLimits;
    });
  });
  return Effect.gen(function* () {
    const read = yield* readAccount;
    // Nothing to keep yet: the account stays listed as unreadable.
    expect(yield* read).toMatchObject({ windows: [], unavailable: { reason: "probeFailed" } });
    refused = false;
    const good = yield* read;
    expect(good?.windows.map((window) => window.usedPercent)).toEqual([78]);
    expect(good?.unavailable).toBeUndefined();
    refused = true;
    expect(yield* read).toEqual(good);
    // The same auth file now holds another login, whose reading is unknown.
    workspace = "account-b";
    expect(yield* read).toMatchObject({ windows: [], unavailable: { reason: "probeFailed" } });
    // A file that lists no login cannot show whether the next one is the same.
    listsIdentity = false;
    refused = false;
    yield* read;
    refused = true;
    expect(yield* read).toMatchObject({ windows: [], unavailable: { reason: "probeFailed" } });
  }).pipe(
    Effect.provide([
      ServerSettings.layerTest({
        usageLimitSources: {
          [UsageLimitSourceId.make("hub")]: {
            kind: "cliproxy",
            url: "http://hub.test:8317",
            managementKey: "management-secret",
            enabled: true,
          },
        },
      }),
      Layer.mock(BackgroundPolicy.BackgroundPolicy)({
        shouldRunScopeWork: () => Effect.succeed(false),
      }),
      // loom: Loom's make reads the hub login record under the state dir (U1: Loom's carry under test)
      ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(
        Layer.provideMerge(NodeServices.layer),
      ),
      Layer.succeed(SecretResolver.SecretResolver, {
        label: (provider) => Effect.succeed(provider),
        read: (references) => Effect.succeed(references.map(() => undefined)),
        invalidate: () => Effect.void,
      }),
      Layer.succeed(
        HttpClient.HttpClient,
        HttpClient.make((request) =>
          Effect.sync(() => {
            if (new URL(request.url).pathname.endsWith("/auth-files")) {
              return HttpClientResponse.fromWeb(
                request,
                Response.json({
                  files: [
                    {
                      id: "first.json",
                      auth_index: "a",
                      provider: "codex",
                      ...(listsIdentity
                        ? {
                            email: "first@example.com",
                            id_token: { chatgpt_account_id: workspace },
                          }
                        : {}),
                    },
                  ],
                }),
              );
            }
            const usage = {
              plan_type: "pro",
              rate_limit: {
                secondary_window: {
                  used_percent: 78,
                  reset_at: 4070908800,
                  limit_window_seconds: 604800,
                },
              },
            };
            return HttpClientResponse.fromWeb(
              request,
              Response.json(
                refused
                  ? { status_code: 429, body: "{}" }
                  : { status_code: 200, body: JSON.stringify(usage) },
              ),
            );
          }),
        ),
      ),
      NodeCrypto.layer,
    ]),
  );
});

const NOW = Date.parse("2026-11-13T12:00:00.000Z");
const at = (hours: number) => DateTime.formatIso(DateTime.makeUnsafe(NOW + hours * 3_600_000));
const spent = (id: string, hours: number): ServerProviderUsageWindow => ({
  id,
  kind: "weekly",
  label: id,
  usedPercent: 100,
  resetsAt: at(hours),
});
const hub = (
  accounts: ReadonlyArray<{
    driver?: string;
    models?: ReadonlyArray<string>;
    windows?: ReadonlyArray<ServerProviderUsageWindow>;
    unavailable?: true;
  }>,
): UsageLimitSourceSnapshot => ({
  id: UsageLimitSourceId.make("hub"),
  kind: "cliproxy",
  label: "hub",
  checkedAt: at(0),
  accounts: accounts.map((account, index) => ({
    id: `account-${index}`,
    driver: ProviderDriverKind.make(account.driver ?? "claudeAgent"),
    ...(account.models ? { models: account.models } : {}),
    usageLimits: {
      checkedAt: at(0),
      windows: account.windows ?? [],
      ...(account.unavailable ? { unavailable: { reason: "probeFailed" as const } } : {}),
    },
  })),
});

it.each([
  {
    name: "earliest refill when every account is spent, each at its latest spent window",
    accounts: [
      { windows: [spent("five_hour", 1), spent("seven_day", 3)] },
      { windows: [spent("five_hour", 2)] },
      { driver: "codex", windows: [] },
    ],
    model: "claude-haiku-5-5",
    expected: at(2),
  },
  {
    name: "unknown while an account still has room",
    accounts: [{ windows: [spent("five_hour", 1)] }, { windows: [] }],
    model: "claude-haiku-5-5",
    expected: null,
  },
  {
    name: "unknown while an account could not be read",
    accounts: [{ windows: [spent("five_hour", 1)] }, { unavailable: true as const }],
    model: "claude-haiku-5-5",
    expected: null,
  },
  {
    name: "unknown when a spent window has no reset or already reset",
    accounts: [{ windows: [{ ...spent("five_hour", 1), resetsAt: undefined }] }],
    model: "claude-haiku-5-5",
    expected: null,
  },
  {
    name: "a model-scoped weekly window blocks only its own model",
    accounts: [{ windows: [spent("seven_day_fable", 5)] }],
    model: "claude-haiku-5-5",
    expected: null,
  },
  {
    name: "a model-scoped weekly window blocks its own model",
    accounts: [{ windows: [spent("seven_day_fable", 5)] }],
    model: "claude-fable-5-2",
    expected: at(5),
  },
  // regression: #30778 only the accounts the hub routes the model to can refill it
  {
    name: "an account of another driver the hub routes the model to counts",
    accounts: [
      { driver: "codex", models: ["gpt-5.6-sol"], windows: [spent("five_hour", 3)] },
      { models: ["claude-sonnet-4-6"], windows: [] },
    ],
    model: "gpt-5.6-sol",
    expected: at(3),
  },
])("hub pool reset: $name", ({ accounts, model, expected }) => {
  expect(
    UsageLimitSources.hubPoolResetAt(
      [hub(accounts)],
      ProviderDriverKind.make("claudeAgent"),
      model,
      NOW,
    ),
  ).toBe(expected);
});

it.effect("the reset fallback refreshes its hub, and a stalled hub cannot hold the failure", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(NOW);
    const roomLeft = { ...hub([{ windows: [spent("five_hour", 2)] }]), origin: "http://hub.test" };
    const cached = {
      ...roomLeft,
      accounts: roomLeft.accounts.map((account) => ({
        ...account,
        usageLimits: {
          ...account.usageLimits,
          windows: account.usageLimits.windows.map((window) => ({ ...window, usedPercent: 99 })),
        },
      })),
    };
    let current: ReadonlyArray<UsageLimitSourceSnapshot> = [cached];
    let refresh: Effect.Effect<void> = Effect.sync(() => {
      current = [roomLeft];
    });
    const lookup = UsageLimitSources.UsageLimitResetFallback.pipe(
      Effect.flatMap((fallback) =>
        fallback.resetAt(ProviderDriverKind.make("claudeAgent"), "http://hub.test", null),
      ),
      Effect.provide(
        UsageLimitSources.layerResetFallback.pipe(
          Layer.provide(
            Layer.mock(UsageLimitSources.UsageLimitSources)({
              current: Effect.sync(() => current),
              refresh: Effect.suspend(() => refresh),
            }),
          ),
        ),
      ),
    );
    // The last poll saw room; the account was spent after it.
    expect(yield* lookup).toBe(at(2));
    current = [cached];
    refresh = Effect.never;
    const stalled = yield* Effect.forkChild(lookup);
    yield* TestClock.adjust("5 seconds");
    expect(yield* Fiber.join(stalled)).toBeNull();
  }),
);

// loom: pi reaches a usage hub per model, by its own endpoint
it.effect("the reset fallback reaches a pi hub model at a loopback alias of the hub", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(NOW);
    const spentPool = {
      ...hub([
        { models: ["claude-opus-5-5"], windows: [spent("five_hour", 2)] },
        { models: ["claude-sonnet-5-5"], windows: [] },
      ]),
      origin: "http://127.0.0.1:8317",
    };
    const pi = ProviderDriverKind.make("pi");
    const resetAt = (endpoint: string, model: string) =>
      UsageLimitSources.UsageLimitResetFallback.pipe(
        Effect.flatMap((fallback) => fallback.resetAt(pi, endpoint, model)),
        Effect.provide(
          UsageLimitSources.layerResetFallback.pipe(
            Layer.provide(
              Layer.mock(UsageLimitSources.UsageLimitSources)({
                current: Effect.succeed([spentPool]),
                refresh: Effect.void,
              }),
            ),
          ),
        ),
      );
    // ProviderEventIngestor passes pi's model endpoint and unprefixed model (hubTarget).
    expect(yield* resetAt("http://localhost:8317", "claude-opus-5-5")).toBe(at(2));
    expect(yield* resetAt("https://api.anthropic.com", "claude-opus-5-5")).toBeNull();
  }),
);

it.effect(
  "keeps checkedAt fresh for pooled multi-environment limits on unchanged polls while ignoring unrelated settings edits",
  () => {
    let usedPercent = 35;
    let pollCount = 0;
    const client = HttpClient.make((request) =>
      Effect.sync(() => {
        if (new URL(request.url).pathname.endsWith("/auth-files")) {
          pollCount += 1;
          return HttpClientResponse.fromWeb(
            request,
            Response.json({
              files: [
                {
                  id: "first.json",
                  auth_index: "a",
                  provider: "codex",
                  email: "first@example.com",
                  id_token: { chatgpt_account_id: "account-a" },
                },
              ],
            }),
          );
        }
        return HttpClientResponse.fromWeb(
          request,
          Response.json({
            status_code: 200,
            body: JSON.stringify({
              plan_type: "pro",
              rate_limit: {
                secondary_window: {
                  used_percent: usedPercent,
                  reset_at: 4070908800,
                  limit_window_seconds: 604800,
                },
              },
            }),
          }),
        );
      }),
    );
    const hubSettings: ServerSettingsValue = {
      ...DEFAULT_SERVER_SETTINGS,
      usageLimitSources: {
        [UsageLimitSourceId.make("hub")]: {
          kind: "cliproxy",
          url: "http://hub.test:8317",
          managementKey: "management-secret",
          enabled: true,
        },
      },
    };
    const otherEnvironmentProvider = (checkedAt: string): ServerProvider => ({
      instanceId: ProviderInstanceId.make("codex"),
      driver: ProviderDriverKind.make("codex"),
      enabled: true,
      installed: true,
      version: "1.0.0",
      status: "ready",
      auth: { status: "authenticated", email: "first@example.com", label: "Pro" },
      checkedAt,
      models: [],
      slashCommands: [],
      skills: [],
      usageLimits: {
        checkedAt,
        windows: [{ id: "weekly", kind: "weekly", label: "Weekly", usedPercent: 60 }],
      },
    });
    return Effect.gen(function* () {
      yield* TestClock.setTime(NOW);
      const settingsChanges = yield* Queue.unbounded<ServerSettingsValue>();
      const settingsPulled = yield* Queue.unbounded<void>();
      const settingsLayer = Layer.mock(ServerSettings.ServerSettingsService)({
        getSettings: Effect.succeed(hubSettings),
        subscribeChanges: Effect.succeed(
          Stream.fromQueue(settingsChanges).pipe(
            Stream.tap(() => Queue.offer(settingsPulled, undefined)),
          ),
        ),
      });
      const sources = yield* UsageLimitSources.make.pipe(Effect.provide(settingsLayer));

      const emissions = yield* Queue.unbounded<ReadonlyArray<UsageLimitSourceSnapshot>>();
      yield* sources.streamChanges.pipe(
        Stream.filter((snapshot) => snapshot.length > 0),
        Stream.runForEach((snapshot) => Queue.offer(emissions, snapshot)),
        Effect.forkScoped,
      );
      // Wait for the startup refresh to settle before exercising subsequent refreshes and settings edits.
      const initial = yield* Queue.take(emissions);
      expect(initial[0]?.accounts[0]?.usageLimits.windows[0]?.usedPercent).toBe(35);
      const initialCheckedAt = initial[0]!.checkedAt;
      const peerCheckedAt = DateTime.formatIso(DateTime.makeUnsafe(NOW + 60_000));
      const expectedRefreshedAt = DateTime.formatIso(DateTime.makeUnsafe(NOW + 120_000));

      const hubEnv = EnvironmentId.make("env-hub");
      const peerEnv = EnvironmentId.make("env-peer");
      const pooledFor = (hubSources: ReadonlyArray<UsageLimitSourceSnapshot>) =>
        collectLimitAccounts(
          new Map([
            [
              hubEnv,
              {
                entry: { target: { label: "Hub" } },
                serverConfig: { providers: [], usageLimitSources: hubSources },
              },
            ],
            [
              peerEnv,
              {
                entry: { target: { label: "Peer" } },
                serverConfig: { providers: [otherEnvironmentProvider(peerCheckedAt)] },
              },
            ],
          ]),
        );

      // Before the hub re-polls, the peer's newer reading wins.
      expect(pooledFor(initial)[0]?.limits.windows[0]?.usedPercent).toBe(60);

      // A successful hub poll with unchanged quota advances checkedAt so the hub wins again.
      yield* TestClock.adjust("2 minutes");
      yield* sources.refresh;
      const refreshed = yield* Queue.take(emissions);
      const refreshedCheckedAt = refreshed[0]!.checkedAt;
      expect(refreshedCheckedAt).toBe(expectedRefreshedAt);
      expect(refreshedCheckedAt > initialCheckedAt).toBe(true);
      expect((yield* sources.current)[0]?.checkedAt).toBe(refreshedCheckedAt);

      // Applying only the compact check-stamp delta keeps the pooled hub reading freshest.
      const stamps = usageLimitSourceCheckStamps(initial, refreshed);
      const clientSources = applyUsageLimitSourceCheckStamps(initial, stamps);
      expect(pooledFor(clientSources)[0]?.limits.checkedAt).toBe(expectedRefreshedAt);
      expect(pooledFor(clientSources)[0]?.limits.windows[0]?.usedPercent).toBe(35);

      // Unrelated settings edits with structurally identical usageLimitSources do not trigger a poll.
      const pollsBeforeSettingsEdit = pollCount;
      yield* Queue.offer(settingsChanges, {
        ...hubSettings,
        defaultAutoPull: !hubSettings.defaultAutoPull,
        usageLimitSources: structuredClone(hubSettings.usageLimitSources),
      });
      yield* Queue.take(settingsPulled);
      yield* Queue.offer(settingsChanges, {
        ...hubSettings,
        defaultAutoPull: hubSettings.defaultAutoPull,
        usageLimitSources: structuredClone(hubSettings.usageLimitSources),
      });
      yield* Queue.take(settingsPulled);
      yield* Effect.yieldNow;
      expect(pollCount).toBe(pollsBeforeSettingsEdit);

      // A real quota change publishes immediately as the very next stream item.
      usedPercent = 52;
      yield* TestClock.adjust("1 minute");
      yield* sources.refresh;
      const updated = yield* Queue.take(emissions);
      expect(updated[0]?.accounts[0]?.usageLimits.windows[0]?.usedPercent).toBe(52);
    }).pipe(
      Effect.provide([
        Layer.mock(BackgroundPolicy.BackgroundPolicy)({
          shouldRunScopeWork: () => Effect.succeed(false),
        }),
        Layer.succeed(SecretResolver.SecretResolver, {
          label: (provider) => Effect.succeed(provider),
          read: (references) => Effect.succeed(references.map(() => undefined)),
          invalidate: () => Effect.void,
        }),
        Layer.succeed(HttpClient.HttpClient, client),
        NodeCrypto.layer,
        // loom: the hub login record lives under the state dir (DL-1813).
        ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(
          Layer.provideMerge(NodeServices.layer),
        ),
      ]),
    );
  },
);

it.effect(
  "subscribes to settings changes before the initial getSettings read so edits in flight are not missed",
  () => {
    const addedSettings: ServerSettingsValue = {
      ...DEFAULT_SERVER_SETTINGS,
      usageLimitSources: {
        [UsageLimitSourceId.make("late-hub")]: {
          kind: "cliproxy",
          url: "http://late-hub.test:8317",
          managementKey: "management-secret",
          enabled: true,
        },
      },
    };
    const client = HttpClient.make((request) =>
      Effect.sync(() => {
        if (new URL(request.url).pathname.endsWith("/auth-files")) {
          return HttpClientResponse.fromWeb(request, Response.json({ files: [] }));
        }
        return HttpClientResponse.fromWeb(request, Response.json({ status_code: 200, body: "{}" }));
      }),
    );
    return Effect.gen(function* () {
      yield* TestClock.setTime(NOW);
      const changesPubSub = yield* PubSub.unbounded<ServerSettingsValue>();
      const releaseInitialReads = yield* Deferred.make<void>();
      const allInitialReadsStarted = yield* Deferred.make<void>();
      let initialPhase = true;
      let waitingInitialReads = 0;
      let currentSettings: ServerSettingsValue = DEFAULT_SERVER_SETTINGS;

      const settingsLayer = Layer.mock(ServerSettings.ServerSettingsService)({
        getSettings: Effect.suspend(() => {
          // Hold startup getSettings reads (watcher, interval, initial refresh) while an edit lands.
          if (initialPhase) {
            waitingInitialReads += 1;
            const notify =
              waitingInitialReads === 3
                ? Deferred.succeed(allInitialReadsStarted, undefined)
                : Effect.void;
            return notify.pipe(
              Effect.andThen(Deferred.await(releaseInitialReads)),
              Effect.as(DEFAULT_SERVER_SETTINGS),
            );
          }
          return Effect.sync(() => currentSettings);
        }),
        subscribeChanges: PubSub.subscribe(changesPubSub).pipe(
          Effect.map((subscription) => Stream.fromSubscription(subscription)),
        ),
      });

      const sources = yield* UsageLimitSources.make.pipe(Effect.provide(settingsLayer));
      const emissions = yield* Queue.unbounded<ReadonlyArray<UsageLimitSourceSnapshot>>();
      yield* sources.streamChanges.pipe(
        Stream.filter((snapshot) => snapshot.length > 0),
        Stream.runForEach((snapshot) => Queue.offer(emissions, snapshot)),
        Effect.forkScoped,
      );

      yield* Deferred.await(allInitialReadsStarted);
      // Publish the new source while the watcher's initial getSettings is still in flight.
      initialPhase = false;
      currentSettings = addedSettings;
      yield* PubSub.publish(changesPubSub, addedSettings);
      yield* Deferred.succeed(releaseInitialReads, undefined);

      const snapshots = yield* Queue.take(emissions);
      expect(snapshots.map((source) => source.id)).toEqual(["late-hub"]);
    }).pipe(
      Effect.provide([
        Layer.mock(BackgroundPolicy.BackgroundPolicy)({
          shouldRunScopeWork: () => Effect.succeed(false),
        }),
        Layer.succeed(SecretResolver.SecretResolver, {
          label: (provider) => Effect.succeed(provider),
          read: (references) => Effect.succeed(references.map(() => undefined)),
          invalidate: () => Effect.void,
        }),
        Layer.succeed(HttpClient.HttpClient, client),
        NodeCrypto.layer,
        // loom: the hub login record lives under the state dir (DL-1813).
        ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(
          Layer.provideMerge(NodeServices.layer),
        ),
      ]),
    );
  },
);

it.effect(
  "re-polls secret-backed usage limit sources when secretProviders changes without polling on unrelated settings",
  () => {
    let secretReady = false;
    let pollCount = 0;
    const providerId = SecretProviderId.make("homelab");
    const initialSettings: ServerSettingsValue = {
      ...DEFAULT_SERVER_SETTINGS,
      usageLimitSources: {
        [UsageLimitSourceId.make("hub")]: {
          kind: "cliproxy",
          url: "http://hub.test:8317",
          managementKey: { provider: providerId, reference: "hub-key" },
          enabled: true,
        },
      },
    };
    const client = HttpClient.make((request) =>
      Effect.sync(() => {
        if (new URL(request.url).pathname.endsWith("/auth-files")) {
          pollCount += 1;
          return HttpClientResponse.fromWeb(request, Response.json({ files: [] }));
        }
        return HttpClientResponse.fromWeb(request, Response.json({ status_code: 200, body: "{}" }));
      }),
    );
    return Effect.gen(function* () {
      yield* TestClock.setTime(NOW);
      let currentSettings = initialSettings;
      const settingsChanges = yield* Queue.unbounded<ServerSettingsValue>();
      const settingsPulled = yield* Queue.unbounded<void>();
      const settingsLayer = Layer.mock(ServerSettings.ServerSettingsService)({
        getSettings: Effect.sync(() => currentSettings),
        subscribeChanges: Effect.succeed(
          Stream.fromQueue(settingsChanges).pipe(
            Stream.tap(() => Queue.offer(settingsPulled, undefined)),
          ),
        ),
      });
      const sources = yield* UsageLimitSources.make.pipe(Effect.provide(settingsLayer));

      const emissions = yield* Queue.unbounded<ReadonlyArray<UsageLimitSourceSnapshot>>();
      yield* sources.streamChanges.pipe(
        Stream.filter((snapshot) => snapshot.length > 0),
        Stream.runForEach((snapshot) => Queue.offer(emissions, snapshot)),
        Effect.forkScoped,
      );
      const initial = yield* Queue.take(emissions);
      expect(initial[0]?.error).toBe("Could not read the management key from its secret provider.");
      expect(pollCount).toBe(0);

      currentSettings = {
        ...currentSettings,
        defaultAutoPull: !currentSettings.defaultAutoPull,
        usageLimitSources: structuredClone(currentSettings.usageLimitSources),
        secretProviders: structuredClone(currentSettings.secretProviders),
      };
      yield* Queue.offer(settingsChanges, currentSettings);
      yield* Queue.take(settingsPulled);
      yield* Effect.yieldNow;
      expect(pollCount).toBe(0);

      secretReady = true;
      currentSettings = {
        ...currentSettings,
        secretProviders: {
          [providerId]: {
            kind: SecretProviderKind.make("vault"),
            label: "Homelab",
            config: { url: "https://vault.test" },
          },
        },
      };
      yield* Queue.offer(settingsChanges, currentSettings);
      yield* Queue.take(settingsPulled);
      const recovered = yield* Queue.take(emissions);
      expect(recovered[0]?.error).toBeUndefined();
      expect(pollCount).toBe(1);
    }).pipe(
      Effect.provide([
        Layer.mock(BackgroundPolicy.BackgroundPolicy)({
          shouldRunScopeWork: () => Effect.succeed(false),
        }),
        Layer.succeed(SecretResolver.SecretResolver, {
          label: (provider) => Effect.succeed(provider),
          read: (references) =>
            Effect.succeed(references.map(() => (secretReady ? "resolved-secret" : undefined))),
          invalidate: () => Effect.void,
        }),
        Layer.succeed(HttpClient.HttpClient, client),
        NodeCrypto.layer,
        // loom: the hub login record lives under the state dir (DL-1813).
        ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(
          Layer.provideMerge(NodeServices.layer),
        ),
      ]),
    );
  },
);
