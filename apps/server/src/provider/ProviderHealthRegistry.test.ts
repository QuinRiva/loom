import { describe, expect, it } from "@effect/vitest";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as TestClock from "effect/testing/TestClock";

import { layerTest as serverSettingsLayerTest } from "../serverSettings.ts";

import type { AccountUsageSnapshot } from "./accountUsage.loom.ts";

import { classifiesAsQuota } from "./exhaustionMapping.ts";
import {
  ACCOUNT_WIDE_SCOPE,
  activeMarks,
  deriveFromTelemetry,
  isActive,
  markKey,
  matches,
  ProviderHealthRegistry,
  ProviderHealthRegistryLive,
  type ExhaustionMark,
} from "./ProviderHealthRegistry.ts";

const NOW = Date.parse("2026-07-06T12:00:00.000Z");
const FUTURE = "2026-07-06T18:00:00.000Z";
const PAST = "2026-07-06T06:00:00.000Z";

const snapshot = (
  windows: AccountUsageSnapshot["windows"],
  extra: Partial<AccountUsageSnapshot> = {},
): AccountUsageSnapshot => ({
  providerName: "claudeAgent",
  providerInstanceId: null,
  windows,
  observedAt: "2026-07-06T12:00:00.000Z",
  ...extra,
});

const errorMark = (
  accountKey: string,
  modelScope: string,
  until: string | null,
): ExhaustionMark => ({
  accountKey,
  modelScope,
  until,
  source: "error",
});

describe("ProviderHealthRegistry semantics", () => {
  it("marks an account-wide window ≥99% but not one below the clear threshold", () => {
    const { telemetry } = deriveFromTelemetry(
      [snapshot([{ kind: "primary", usedPercent: 99, resetsAt: FUTURE, windowDurationMins: 300 }])],
      new Map(),
      NOW,
    );
    const mark = telemetry.get(markKey("claudeAgent", ACCOUNT_WIDE_SCOPE));
    expect(mark?.until).toBe(FUTURE);
    expect(mark?.source).toBe("telemetry");

    const { telemetry: healthy } = deriveFromTelemetry(
      [snapshot([{ kind: "primary", usedPercent: 40, resetsAt: FUTURE, windowDurationMins: 300 }])],
      new Map(),
      NOW,
    );
    expect(healthy.size).toBe(0);
  });

  it("aggregates pooled accounts of one instance to best-remaining (§4)", () => {
    const pool = ProviderInstanceId.make("cliproxy");
    const pooled = (label: string, weeklyPercent: number) =>
      snapshot(
        [
          {
            kind: "secondary",
            usedPercent: weeklyPercent,
            resetsAt: FUTURE,
            windowDurationMins: 10080,
          },
        ],
        { providerName: "cliproxy", providerInstanceId: pool, accountLabel: label },
      );
    // One account spent (99%), one fresh (0%): MIN ⇒ instance not exhausted.
    const { telemetry: healthy } = deriveFromTelemetry(
      [pooled("carl@", 99), pooled("caaarl@", 0)],
      new Map(),
      NOW,
    );
    expect(healthy.size).toBe(0);
    // Both spent ⇒ instance exhausted, keyed by the instance (routing) key.
    const { telemetry: dead } = deriveFromTelemetry(
      [pooled("carl@", 99), pooled("caaarl@", 100)],
      new Map(),
      NOW,
    );
    expect(dead.get(markKey("cliproxy", ACCOUNT_WIDE_SCOPE))?.source).toBe("telemetry");
  });

  it("reads a pooled model available only on an account whose own windows can serve it", () => {
    const FABLE = "cliproxy/claude-fable-5-2";
    const SOONER = "2026-07-06T14:00:00.000Z";
    const pooled = (label: string, primary: number, fable: number) =>
      snapshot(
        [
          { kind: "primary", usedPercent: primary, resetsAt: SOONER, windowDurationMins: 300 },
          {
            kind: "secondary",
            usedPercent: fable,
            resetsAt: FUTURE,
            windowDurationMins: 10080,
            scope: { displayName: "Fable", modelIds: [FABLE] },
          },
        ],
        { providerName: "pi", providerInstanceId: "pi", accountLabel: label },
      );
    const fableHold = new Map([[markKey("pi", FABLE), errorMark("pi", FABLE, FUTURE)]]);
    // A: Fable left, 5-hour spent. B: 5-hour left, Fable spent. Neither can serve Fable.
    const stuck = deriveFromTelemetry(
      [pooled("a@", 100, 40), pooled("b@", 20, 100)],
      fableHold,
      NOW,
    );
    // Usable again when A's 5-hour window resets, the sooner of the two; the hold stands.
    expect(stuck.telemetry.get(markKey("pi", FABLE))?.until).toBe(SOONER);
    expect(stuck.telemetry.has(markKey("pi", ACCOUNT_WIDE_SCOPE))).toBe(false);
    expect(stuck.error.has(markKey("pi", FABLE))).toBe(true);
    expect(stuck.healthy.has(markKey("pi", FABLE))).toBe(false);
    // A's 5-hour window resets: A can serve Fable, so the pool reads it healthy.
    const freed = deriveFromTelemetry(
      [pooled("a@", 10, 40), pooled("b@", 20, 100)],
      fableHold,
      NOW,
    );
    expect(freed.telemetry.has(markKey("pi", FABLE))).toBe(false);
    expect(freed.healthy.has(markKey("pi", FABLE))).toBe(true);
  });

  // DL-77 defect 2 (3c-2)
  it("never reads one account's spent 5-hour window plus another's spent weekly window as healthy", () => {
    const pool = ProviderInstanceId.make("cliproxy");
    const SOONER = "2026-07-06T14:00:00.000Z";
    const pooled = (label: string, primary: number, secondary: number, secondaryReset = FUTURE) =>
      snapshot(
        [
          { kind: "primary", usedPercent: primary, resetsAt: SOONER, windowDurationMins: 300 },
          {
            kind: "secondary",
            usedPercent: secondary,
            resetsAt: secondaryReset,
            windowDurationMins: 10080,
          },
        ],
        { providerName: "cliproxy", providerInstanceId: pool, accountLabel: label },
      );
    // A: 5-hour full, weekly fresh. B: 5-hour fresh, weekly full. Neither can serve.
    const { telemetry: dead } = deriveFromTelemetry(
      [pooled("a@", 100, 0), pooled("b@", 0, 100)],
      new Map(),
      NOW,
    );
    // The account that frees up first (A, its 5-hour window) names the reset.
    expect(dead.get(markKey("cliproxy", ACCOUNT_WIDE_SCOPE))).toMatchObject({
      until: SOONER,
      windowLabel: "5-hour",
    });
    // A third account with both windows open keeps the instance healthy.
    const { telemetry: healthy } = deriveFromTelemetry(
      [pooled("a@", 100, 0), pooled("b@", 0, 100), pooled("c@", 50, 60)],
      new Map(),
      NOW,
    );
    expect(healthy.size).toBe(0);
  });

  it("marks a single-account instance whose only window is ≥99% (limitReached AND)", () => {
    const pool = ProviderInstanceId.make("cliproxy");
    // limitReached on only one pooled account must NOT exhaust the instance.
    const { telemetry } = deriveFromTelemetry(
      [
        snapshot(
          [{ kind: "primary", usedPercent: 10, resetsAt: FUTURE, windowDurationMins: 300 }],
          {
            providerInstanceId: pool,
            accountLabel: "a",
            limitReached: true,
          },
        ),
        snapshot(
          [{ kind: "primary", usedPercent: 10, resetsAt: FUTURE, windowDurationMins: 300 }],
          {
            providerInstanceId: pool,
            accountLabel: "b",
          },
        ),
      ],
      new Map(),
      NOW,
    );
    expect(telemetry.size).toBe(0);
  });

  it("scopes a model-scoped weekly window without exhausting the account", () => {
    const { telemetry } = deriveFromTelemetry(
      [
        snapshot([
          { kind: "secondary", usedPercent: 81, resetsAt: FUTURE, windowDurationMins: 10080 },
          {
            kind: "secondary",
            usedPercent: 100,
            resetsAt: FUTURE,
            windowDurationMins: 10080,
            scope: { displayName: "Fable", modelIds: ["claude-fable-5"] },
          },
        ]),
      ],
      new Map(),
      NOW,
    );
    // Model-scoped mark present; account-wide (all-models 81%) absent.
    expect(telemetry.has(markKey("claudeAgent", "claude-fable-5"))).toBe(true);
    expect(telemetry.has(markKey("claudeAgent", ACCOUNT_WIDE_SCOPE))).toBe(false);
    const marks = activeMarks(telemetry, new Map(), NOW);
    expect(marks.some((m) => matches(m, "claudeAgent", "claude-fable-5"))).toBe(true);
    expect(marks.some((m) => matches(m, "claudeAgent", "claude-opus-4-8"))).toBe(false);
  });

  it("never routes an unmapped scoped window and never clears the account-wide mark", () => {
    // Scoped window (displayName present) but modelId unresolved: display-only per
    // §4.2 — must produce NO routing mark even at 100%.
    const { telemetry } = deriveFromTelemetry(
      [
        snapshot([
          {
            kind: "secondary",
            usedPercent: 100,
            resetsAt: FUTURE,
            windowDurationMins: 10080,
            scope: { displayName: "MysteryModel", modelIds: [] },
          },
        ]),
      ],
      new Map(),
      NOW,
    );
    expect(telemetry.size).toBe(0);

    // An unmapped scoped window below the clear threshold must NOT drop the
    // account-wide error mark (they are unrelated keys).
    const errors = new Map([
      [markKey("claudeAgent", ACCOUNT_WIDE_SCOPE), errorMark("claudeAgent", "*", FUTURE)],
    ]);
    const { error } = deriveFromTelemetry(
      [
        snapshot([
          {
            kind: "secondary",
            usedPercent: 10,
            resetsAt: FUTURE,
            windowDurationMins: 10080,
            scope: { displayName: "MysteryModel", modelIds: [] },
          },
        ]),
      ],
      errors,
      NOW,
    );
    expect(error.has(markKey("claudeAgent", ACCOUNT_WIDE_SCOPE))).toBe(true);
  });

  it("marks account-wide on an explicit limitReached flag even below 99%", () => {
    const { telemetry } = deriveFromTelemetry(
      [
        snapshot(
          [{ kind: "primary", usedPercent: 96, resetsAt: FUTURE, windowDurationMins: 300 }],
          {
            providerName: "codex",
            limitReached: true,
          },
        ),
      ],
      new Map(),
      NOW,
    );
    expect(telemetry.get(markKey("codex", ACCOUNT_WIDE_SCOPE))?.until).toBe(FUTURE);
  });

  it("clears an error mark when fresh telemetry drops below the clear threshold", () => {
    const errors = new Map([
      [markKey("codex", ACCOUNT_WIDE_SCOPE), errorMark("codex", "*", FUTURE)],
    ]);
    const { error } = deriveFromTelemetry(
      [
        snapshot(
          [{ kind: "primary", usedPercent: 12, resetsAt: FUTURE, windowDurationMins: 300 }],
          {
            providerName: "codex",
          },
        ),
      ],
      errors,
      NOW,
    );
    expect(error.has(markKey("codex", ACCOUNT_WIDE_SCOPE))).toBe(false);
  });

  it("prunes error marks whose TTL has passed", () => {
    const errors = new Map([[markKey("codex", ACCOUNT_WIDE_SCOPE), errorMark("codex", "*", PAST)]]);
    const { error } = deriveFromTelemetry([], errors, NOW);
    expect(error.size).toBe(0);
  });

  it("treats a passed `until` as inert and a null `until` as indefinite", () => {
    expect(isActive(errorMark("codex", "*", PAST), NOW)).toBe(false);
    expect(isActive(errorMark("codex", "*", FUTURE), NOW)).toBe(true);
    expect(isActive(errorMark("codex", "*", null), NOW)).toBe(true);
  });

  it("quota-classifies subscription-limit wording but not bare rate-limit/429", () => {
    expect(classifiesAsQuota("You have reached your weekly usage limit")).toBe(true);
    expect(classifiesAsQuota("quota exceeded; resets at 15:40")).toBe(true);
    expect(classifiesAsQuota("5-hour limit reached")).toBe(true);
    // Bare capacity/transient wording must NOT be quota (stays on transient
    // ladder unless an active mark corroborates).
    expect(classifiesAsQuota("429 Too Many Requests")).toBe(false);
    expect(classifiesAsQuota("rate limit exceeded, please retry")).toBe(false);
    expect(classifiesAsQuota("overloaded_error: server is overloaded")).toBe(false);
  });

  it("prefers a telemetry mark over an error mark on the same key", () => {
    const telemetry = new Map([
      [
        markKey("codex", ACCOUNT_WIDE_SCOPE),
        { accountKey: "codex", modelScope: "*", until: FUTURE, source: "telemetry" as const },
      ],
    ]);
    const errors = new Map([
      [markKey("codex", ACCOUNT_WIDE_SCOPE), errorMark("codex", "*", FUTURE)],
    ]);
    const marks = activeMarks(telemetry, errors, NOW);
    expect(marks).toHaveLength(1);
    expect(marks[0]?.source).toBe("telemetry");
  });
});

describe("ProviderHealthRegistry live telemetry", () => {
  const live = ProviderHealthRegistryLive.pipe(Layer.provide(serverSettingsLayerTest()));

  it.effect("marks an account the poller reports as spent, and clears it on the reset", () =>
    Effect.gen(function* () {
      const registry = yield* ProviderHealthRegistry;
      expect(yield* registry.isExhausted("claudeAgent")).toBe(false);

      yield* registry.applyUsage(
        snapshot([
          { kind: "secondary", usedPercent: 99.4, resetsAt: null, windowDurationMins: null },
        ]),
      );
      expect(yield* registry.isExhausted("claudeAgent")).toBe(true);
      // Spawn headroom reads the same store the marks derive from.
      expect((yield* registry.usage).map((entry) => entry.windows.length)).toEqual([1]);

      // The window reset: fresh telemetry below the clear threshold drops the mark,
      // and the sparse update merges onto the stored window rather than appending.
      yield* registry.applyUsage(
        snapshot([{ kind: "secondary", usedPercent: 3, resetsAt: null, windowDurationMins: null }]),
      );
      expect(yield* registry.isExhausted("claudeAgent")).toBe(false);
      expect((yield* registry.usage).flatMap((entry) => entry.windows)).toHaveLength(1);
    }).pipe(Effect.provide(live)),
  );

  it.effect("keeps a model-scoped carve-out from exhausting the whole account", () =>
    Effect.gen(function* () {
      const registry = yield* ProviderHealthRegistry;
      yield* registry.applyUsage(
        snapshot([
          {
            kind: "secondary",
            usedPercent: 100,
            resetsAt: FUTURE,
            windowDurationMins: null,
            scope: { displayName: "Opus", modelIds: ["claude-opus-5"] },
          },
        ]),
      );
      expect(yield* registry.isExhausted("claudeAgent", "claude-opus-5")).toBe(true);
      expect(yield* registry.isExhausted("claudeAgent", "claude-fable-5")).toBe(false);
    }).pipe(Effect.provide(live)),
  );

  // loom: a dead login's last good reading must not pass for the pool's headroom.
  it.effect("counts a signed-out pooled account as no capacity", () =>
    Effect.gen(function* () {
      const registry = yield* ProviderHealthRegistry;
      const pooled = (label: string, usedPercent: number, extra = {}) =>
        snapshot([{ kind: "primary", usedPercent, resetsAt: FUTURE, windowDurationMins: 300 }], {
          providerName: "pi",
          providerInstanceId: "pi",
          accountLabel: label,
          ...extra,
        });
      yield* registry.applyUsage(pooled("live@", 100));
      yield* registry.applyUsage(pooled("dead@", 10));
      expect(yield* registry.isExhausted("pi")).toBe(false);
      yield* registry.applyUsage({
        ...pooled("dead@", 0),
        windows: [],
        limitReached: true,
        signedOut: true,
      });
      expect(yield* registry.isExhausted("pi")).toBe(true);
      // Every account signed out: exhausted until one is logged in again.
      yield* registry.applyUsage({
        ...pooled("live@", 0),
        windows: [],
        limitReached: true,
        signedOut: true,
      });
      expect(yield* registry.exhaustedUntil("pi")).toBe(null);
      expect(yield* registry.isExhausted("pi")).toBe(true);
    }).pipe(Effect.provide(live)),
  );

  it.effect(
    "backs off a no-reset error mark that keeps recurring, until telemetry reads healthy",
    () =>
      Effect.gen(function* () {
        const registry = yield* ProviderHealthRegistry;
        const POOLED_FABLE = "cliproxy/claude-fable-5-2";
        /** Mark a no-reset failure; how long the mark holds, in minutes. */
        const fail = Effect.gen(function* () {
          const before = yield* Clock.currentTimeMillis;
          yield* registry.markExhausted(errorMark("pi", POOLED_FABLE, null));
          const until = yield* registry.exhaustedUntil("pi", POOLED_FABLE);
          return (Date.parse(until!) - before) / 60_000;
        });
        const lapseAndFail = (afterLapseMinutes: number) =>
          Effect.gen(function* () {
            const until = yield* registry.exhaustedUntil("pi", POOLED_FABLE);
            yield* TestClock.setTime(Date.parse(until!) + afterLapseMinutes * 60_000);
            return yield* fail;
          });

        expect(yield* fail).toBe(30);
        // Another thread failing while the mark holds refreshes it at the same length.
        yield* TestClock.adjust("10 minutes");
        expect(yield* fail).toBe(30);
        // Each resume that fails again soon after the lapse doubles it, up to five hours.
        const ladder = [];
        for (let step = 0; step < 5; step += 1) ladder.push(yield* lapseAndFail(1));
        expect(ladder).toEqual([60, 120, 240, 300, 300]);

        // Fresh telemetry reading the model healthy starts it over.
        yield* registry.applyUsage(
          snapshot(
            [
              {
                kind: "secondary",
                usedPercent: 40,
                resetsAt: null,
                windowDurationMins: null,
                scope: { displayName: "Fable", modelIds: [POOLED_FABLE] },
              },
            ],
            { providerName: "pi", providerInstanceId: "pi", accountLabel: "jacob@" },
          ),
        );
        expect(yield* registry.isExhausted("pi", POOLED_FABLE)).toBe(false);
        expect(yield* fail).toBe(30);
        // So does a quiet spell as long as the last mark: the next failure is a new limit.
        expect(yield* lapseAndFail(1)).toBe(60);
        expect(yield* lapseAndFail(60)).toBe(30);
      }).pipe(Effect.provide(live)),
  );
});
