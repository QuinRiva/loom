import { describe, expect, it } from "@effect/vitest";
import { ProviderInstanceId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { layerTest as serverSettingsLayerTest } from "../serverSettings.ts";

import type { AccountUsageSnapshot } from "./accountUsage.loom.ts";

import {
  ACCOUNT_WIDE_SCOPE,
  deriveFromTelemetry,
  markKey,
  ProviderHealthRegistry,
  ProviderHealthRegistryLive,
  type ExhaustionMark,
} from "./ProviderHealthRegistry.ts";

const NOW = Date.parse("2026-07-06T12:00:00.000Z");
const FUTURE = "2026-07-06T18:00:00.000Z";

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
});
