/**
 * Ephemeral exhaustion marks keyed `(accountKey, modelScope)` (`"*"` = account-wide), from Codex
 * `limitReached`, any window >=99% (until `resetsAt`) or classified errors ({@link nextErrorMarkTtlMs}).
 * They lapse at `until`, drop on fresh telemetry <97%, and are not persisted.
 *
 * @module ProviderHealthRegistry
 */
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import {
  type AccountUsageSnapshot,
  type AccountUsageWindow,
  accountUsageRoutingKey,
  mergeAccountUsage,
} from "./accountUsage.loom.ts";

/** Percent at/above which a usage window is treated as exhausted (proactive). */
const EXHAUSTION_THRESHOLD_PERCENT = 99;
/** Percent below which fresh telemetry clears a mark (window reset / rounding). */
const CLEAR_THRESHOLD_PERCENT = 97;
/** TTL for a first error-sourced mark with no known resetsAt — bounded blast radius. */
const ERROR_MARK_DEFAULT_TTL_MS = 30 * 60_000;
/** Ceiling of the doubling TTL for a key that fails again soon after its no-reset mark lapses. */
const ERROR_MARK_MAX_TTL_MS = 5 * 3_600_000;

/** A key's last no-reset error mark: its TTL, and when it lapses. */
interface ErrorMarkBackoff {
  readonly ttlMs: number;
  readonly untilMs: number;
}

/**
 * TTL for a no-reset error mark: a re-mark while the last one is active keeps its TTL; one within
 * a TTL of its lapse doubles it (a resume into the same limit), capped; else it starts over.
 */
const nextErrorMarkTtlMs = (previous: ErrorMarkBackoff | undefined, nowMs: number) =>
  previous === undefined || nowMs >= previous.untilMs + previous.ttlMs
    ? ERROR_MARK_DEFAULT_TTL_MS
    : nowMs < previous.untilMs
      ? previous.ttlMs
      : Math.min(previous.ttlMs * 2, ERROR_MARK_MAX_TTL_MS);

export const ACCOUNT_WIDE_SCOPE = "*";

export interface ExhaustionMark {
  readonly accountKey: string;
  /** `"*"` (account-wide) or a pi modelId. */
  readonly modelScope: string;
  /** ISO resetsAt; null ⇒ unknown/indefinite (no reset data). */
  readonly until: string | null;
  readonly source: "telemetry" | "error";
  /** For UI/reason strings (e.g. "Fable"). */
  readonly displayName?: string;
  /** Human window label for reason strings (e.g. "weekly", "5-hour"); telemetry
   * marks only — error marks don't know which window tripped. */
  readonly windowLabel?: string;
}

/** Human label for a usage-window kind (§5.4 reroute reasons). */
const windowKindLabel = (kind: "primary" | "secondary"): string =>
  kind === "primary" ? "5-hour" : "weekly";

export interface ProviderHealthRegistryShape {
  /**
   * Fold one account-usage reading in (sparse windows merge by kind+scope) and
   * re-derive the telemetry marks. The poller is the only caller.
   */
  readonly applyUsage: (snapshot: AccountUsageSnapshot) => Effect.Effect<void>;
  /** The current per-account usage readings, for spawn headroom (§4). */
  readonly usage: Effect.Effect<ReadonlyArray<AccountUsageSnapshot>>;
  /** True iff the model (or its account) has an active exhaustion mark. */
  readonly isExhausted: (
    accountKey: string,
    modelId?: string,
    now?: number,
  ) => Effect.Effect<boolean>;
  /**
   * ISO time the model/account is exhausted until, or null when indefinite
   * (no reset data). Undefined-shaped callers should gate on
   * {@link isExhausted} first; a healthy key also returns null.
   */
  readonly exhaustedUntil: (accountKey: string, modelId?: string) => Effect.Effect<string | null>;
  /** Record an error-sourced mark (default 30-min TTL when `until` is null). */
  readonly markExhausted: (mark: ExhaustionMark) => Effect.Effect<void>;
  /** All currently-active marks (telemetry + error), for the UI feed. */
  readonly snapshot: Effect.Effect<ReadonlyArray<ExhaustionMark>>;
  /** One emission per change. */
  readonly streamChanges: Stream.Stream<ReadonlyArray<ExhaustionMark>>;
}

export class ProviderHealthRegistry extends Context.Service<
  ProviderHealthRegistry,
  ProviderHealthRegistryShape
>()("t3/provider/ProviderHealthRegistry") {}

export const markKey = (accountKey: string, modelScope: string): string =>
  `${accountKey}\u0000${modelScope}`;

export const isActive = (mark: ExhaustionMark, now: number): boolean =>
  mark.until === null || Date.parse(mark.until) > now;

export const matches = (mark: ExhaustionMark, accountKey: string, modelId?: string): boolean =>
  mark.accountKey === accountKey &&
  (mark.modelScope === ACCOUNT_WIDE_SCOPE || mark.modelScope === modelId);

/**
 * Pooled accounts as one view, exhausted only when every account is: per window label, the account
 * with most room across its windows together, a scoped window counting its account-wide ones too
 * (Fable is free only on an account that can serve it); all spent, the one usable soonest, with
 * that reset. A per-window minimum would read two half-spent accounts as healthy.
 */
export const aggregateAccountsBestRemaining = (
  snapshots: ReadonlyArray<AccountUsageSnapshot>,
): ReadonlyArray<AccountUsageSnapshot> => {
  const groups = new Map<string, AccountUsageSnapshot[]>();
  for (const snapshot of snapshots) {
    const group = groups.get(accountUsageRoutingKey(snapshot));
    if (group) group.push(snapshot);
    else groups.set(accountUsageRoutingKey(snapshot), [snapshot]);
  }
  const label = (window: AccountUsageWindow): string => window.scope?.displayName ?? "";
  const resetMs = (window: AccountUsageWindow): number =>
    window.resetsAt === null ? Infinity : Date.parse(window.resetsAt);
  type Candidate = {
    readonly usedPercent: number;
    readonly spent: boolean;
    readonly usableMs: number;
  };
  // Unspent beats spent; then least used; ties, and spent accounts, by soonest usable.
  const roomier = (a: Candidate, b: Candidate): boolean =>
    a.spent !== b.spent
      ? !a.spent
      : !a.spent && a.usedPercent !== b.usedPercent
        ? a.usedPercent < b.usedPercent
        : a.usableMs < b.usableMs;
  return Array.from(groups.values(), (group) => {
    if (group.length === 1) return group[0] as AccountUsageSnapshot;
    const freshest = group.reduce((a, b) => (b.observedAt > a.observedAt ? b : a));
    const windows = [...new Set(group.flatMap((s) => s.windows.map(label)))].flatMap((name) => {
      const best = group
        .flatMap((s) => {
          const own = s.windows.filter((window) => label(window) === name);
          if (own.length === 0) return [];
          const binding =
            name === ""
              ? own
              : [...own, ...s.windows.filter((window) => window.scope === undefined)];
          const worst = binding.reduce((a, b) => (b.usedPercent > a.usedPercent ? b : a));
          const spent = worst.usedPercent >= EXHAUSTION_THRESHOLD_PERCENT;
          const usableMs = spent
            ? Math.max(
                ...binding
                  .filter((window) => window.usedPercent >= EXHAUSTION_THRESHOLD_PERCENT)
                  .map(resetMs),
              )
            : resetMs(worst);
          return [{ own, usedPercent: worst.usedPercent, spent, usableMs }];
        })
        .reduce((a, b) => (roomier(b, a) ? b : a));
      return name === ""
        ? best.own
        : best.own.map((window) => ({
            ...window,
            usedPercent: best.usedPercent,
            resetsAt: Number.isFinite(best.usableMs)
              ? DateTime.formatIso(DateTime.makeUnsafe(best.usableMs))
              : null,
          }));
    });
    return {
      providerName: freshest.providerName,
      providerInstanceId: freshest.providerInstanceId,
      windows,
      observedAt: freshest.observedAt,
      ...(group.every((s) => s.limitReached === true) ? { limitReached: true } : {}),
    } satisfies AccountUsageSnapshot;
  });
};

/** Rebuild the telemetry mark map + drop reset/expired error marks from a snapshot list. */
export const deriveFromTelemetry = (
  snapshots: ReadonlyArray<AccountUsageSnapshot>,
  errorMarks: ReadonlyMap<string, ExhaustionMark>,
  now: number,
): {
  readonly telemetry: ReadonlyMap<string, ExhaustionMark>;
  readonly error: ReadonlyMap<string, ExhaustionMark>;
  /** Keys fresh telemetry reads as healthy (below the clear threshold). */
  readonly healthy: ReadonlySet<string>;
} => {
  const telemetry = new Map<string, ExhaustionMark>();
  const error = new Map(errorMarks);
  const healthy = new Set<string>();
  // Prune error marks whose TTL has passed regardless of telemetry.
  for (const [key, mark] of error) if (!isActive(mark, now)) error.delete(key);

  for (const snapshot of aggregateAccountsBestRemaining(snapshots)) {
    const accountKey = accountUsageRoutingKey(snapshot);
    let flagUntil: string | null = null;
    let flagPercent = -1;
    for (const window of snapshot.windows) {
      if (window.usedPercent > flagPercent) {
        flagPercent = window.usedPercent;
        flagUntil = window.resetsAt;
      }
      // Unscoped is account-wide ("*"); a scoped window whose name mapped to no modelId is
      // display-only: it must never mark (an unmapped "Fable" at 100% would exhaust the account)
      // nor clear the account-wide error mark.
      for (const routingScope of window.scope?.modelIds ?? [ACCOUNT_WIDE_SCOPE]) {
        const key = markKey(accountKey, routingScope);
        if (window.usedPercent >= EXHAUSTION_THRESHOLD_PERCENT) {
          telemetry.set(key, {
            accountKey,
            modelScope: routingScope,
            until: window.resetsAt,
            source: "telemetry",
            windowLabel: windowKindLabel(window.kind),
            ...(window.scope?.displayName ? { displayName: window.scope.displayName } : {}),
          });
        } else if (window.usedPercent < CLEAR_THRESHOLD_PERCENT) {
          // Window reset (or the percent was wrong): drop error marks for this key.
          error.delete(key);
          healthy.add(key);
        }
      }
    }
    if (snapshot.limitReached === true) {
      telemetry.set(markKey(accountKey, ACCOUNT_WIDE_SCOPE), {
        accountKey,
        modelScope: ACCOUNT_WIDE_SCOPE,
        until: flagUntil,
        source: "telemetry",
      });
    }
  }
  return { telemetry, error, healthy };
};

export const activeMarks = (
  telemetry: ReadonlyMap<string, ExhaustionMark>,
  error: ReadonlyMap<string, ExhaustionMark>,
  now: number,
): ReadonlyArray<ExhaustionMark> => {
  const merged = new Map<string, ExhaustionMark>();
  // Telemetry then error: an error mark refines a key only if telemetry has none.
  for (const mark of telemetry.values())
    if (isActive(mark, now)) merged.set(markKey(mark.accountKey, mark.modelScope), mark);
  for (const mark of error.values())
    if (isActive(mark, now) && !merged.has(markKey(mark.accountKey, mark.modelScope)))
      merged.set(markKey(mark.accountKey, mark.modelScope), mark);
  return Array.from(merged.values());
};

export const ProviderHealthRegistryLive = Layer.effect(
  ProviderHealthRegistry,
  Effect.gen(function* () {
    const usageRef = yield* Ref.make<ReadonlyMap<string, AccountUsageSnapshot>>(new Map());
    const telemetryRef = yield* Ref.make<ReadonlyMap<string, ExhaustionMark>>(new Map());
    const errorRef = yield* Ref.make<ReadonlyMap<string, ExhaustionMark>>(new Map());
    const backoffRef = yield* Ref.make<ReadonlyMap<string, ErrorMarkBackoff>>(new Map());
    const changesPubSub = yield* Effect.acquireRelease(
      PubSub.unbounded<ReadonlyArray<ExhaustionMark>>(),
      PubSub.shutdown,
    );

    const publish = Effect.gen(function* () {
      const nowMs = yield* Clock.currentTimeMillis;
      const [telemetry, error] = yield* Effect.all([Ref.get(telemetryRef), Ref.get(errorRef)]);
      yield* PubSub.publish(changesPubSub, activeMarks(telemetry, error, nowMs));
    }).pipe(Effect.asVoid);

    const isExhausted: ProviderHealthRegistryShape["isExhausted"] = Effect.fn(
      "ProviderHealthRegistry.isExhausted",
    )(function* (accountKey, modelId, now) {
      const [telemetry, error] = yield* Effect.all([Ref.get(telemetryRef), Ref.get(errorRef)]);
      const at = now ?? (yield* Clock.currentTimeMillis);
      const hit = (mark: ExhaustionMark) =>
        matches(mark, accountKey, modelId) && isActive(mark, at);
      return Array.from(telemetry.values()).some(hit) || Array.from(error.values()).some(hit);
    });

    const exhaustedUntil: ProviderHealthRegistryShape["exhaustedUntil"] = Effect.fn(
      "ProviderHealthRegistry.exhaustedUntil",
    )(function* (accountKey, modelId) {
      const [telemetry, error] = yield* Effect.all([Ref.get(telemetryRef), Ref.get(errorRef)]);
      const now = yield* Clock.currentTimeMillis;
      const relevant = [...telemetry.values(), ...error.values()].filter(
        (mark) => matches(mark, accountKey, modelId) && isActive(mark, now),
      );
      if (relevant.length === 0) return null;
      // Available again only once every active mark clears; a null (unknown)
      // until dominates.
      if (relevant.some((mark) => mark.until === null)) return null;
      return relevant.reduce(
        (latest, mark) =>
          latest === null || Date.parse(mark.until!) > Date.parse(latest) ? mark.until : latest,
        null as string | null,
      );
    });

    const markExhausted: ProviderHealthRegistryShape["markExhausted"] = Effect.fn(
      "ProviderHealthRegistry.markExhausted",
    )(function* (mark) {
      const nowMs = yield* Clock.currentTimeMillis;
      const key = markKey(mark.accountKey, mark.modelScope);
      let resolved = mark;
      if (mark.source === "error" && mark.until === null) {
        const ttlMs = nextErrorMarkTtlMs((yield* Ref.get(backoffRef)).get(key), nowMs);
        yield* Ref.update(backoffRef, (backoff) =>
          new Map(backoff).set(key, { ttlMs, untilMs: nowMs + ttlMs }),
        );
        resolved = { ...mark, until: DateTime.formatIso(DateTime.makeUnsafe(nowMs + ttlMs)) };
      }
      yield* Ref.update(errorRef, (marks) => new Map(marks).set(key, resolved));
      yield* publish;
    });

    const snapshot = Effect.gen(function* () {
      const nowMs = yield* Clock.currentTimeMillis;
      const [t, e] = yield* Effect.all([Ref.get(telemetryRef), Ref.get(errorRef)]);
      return activeMarks(t, e, nowMs);
    });

    // Fresh telemetry rebuilds the telemetry marks and clears reset error marks.
    const applyUsage: ProviderHealthRegistryShape["applyUsage"] = Effect.fn(
      "ProviderHealthRegistry.applyUsage",
    )(function* (snapshot) {
      const snapshots = Array.from(
        (yield* Ref.updateAndGet(usageRef, (store) => mergeAccountUsage(store, snapshot))).values(),
      );
      const nowMs = yield* Clock.currentTimeMillis;
      const derived = deriveFromTelemetry(snapshots, yield* Ref.get(errorRef), nowMs);
      yield* Ref.set(telemetryRef, derived.telemetry);
      yield* Ref.set(errorRef, derived.error);
      yield* Ref.update(backoffRef, (backoff) => {
        const next = new Map(backoff);
        for (const key of derived.healthy) next.delete(key);
        return next;
      });
      yield* publish;
    });

    return {
      applyUsage,
      usage: Ref.get(usageRef).pipe(Effect.map((store) => Array.from(store.values()))),
      isExhausted,
      exhaustedUntil,
      markExhausted,
      snapshot,
      streamChanges: Stream.fromPubSub(changesPubSub),
    } satisfies ProviderHealthRegistryShape;
  }),
);
