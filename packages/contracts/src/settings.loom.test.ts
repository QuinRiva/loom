import { describe, expect, it } from "vite-plus/test";
import * as Schema from "effect/Schema";

import { PI_DEFAULT_MODEL } from "./model.ts";
import { ProviderDriverKind, ProviderInstanceId } from "./providerInstance.ts";
import {
  ClientSettingsPatch,
  ClientSettingsSchema,
  DEFAULT_SERVER_SETTINGS,
  resolveProviderInstanceEnabled,
  ServerSettings,
  ServerSettingsPatch,
} from "./settings.ts";

const decodeClientSettings = Schema.decodeUnknownSync(ClientSettingsSchema);
const decodeClientSettingsPatch = Schema.decodeUnknownSync(ClientSettingsPatch);
const decodeServerSettings = Schema.decodeUnknownSync(ServerSettings);
const decodeServerSettingsPatch = Schema.decodeUnknownSync(ServerSettingsPatch);

describe("providerFailover (3c-2: one fallbackTarget, the chain editor gone)", () => {
  it("defaults to enabled with no fallback", () => {
    expect(decodeServerSettings({}).providerFailover).toEqual({
      enabled: true,
      fallbackTarget: null,
    });
    expect(decodeServerSettings({ providerFailover: {} }).providerFailover).toEqual({
      enabled: true,
      fallbackTarget: null,
    });
  });

  it("patches enabled and fallbackTarget only", () => {
    expect(
      decodeServerSettingsPatch({
        providerFailover: { fallbackTarget: "cliproxy/claude-opus-5-5" },
      }).providerFailover,
    ).toEqual({ fallbackTarget: "cliproxy/claude-opus-5-5" });
  });
});

// deployctl/systemd writes no continuation marker, so empty settings must resume turns.
describe("ServerSettings restart continuation", () => {
  it("defaults restart continuation on for loom deploys", () => {
    expect(decodeServerSettings({}).continueThreadsAfterServerUpdate).toBe(true);
    expect(DEFAULT_SERVER_SETTINGS.continueThreadsAfterServerUpdate).toBe(true);
  });

  it("preserves an explicit opt-out through patches and persistence", () => {
    const optOut = { continueThreadsAfterServerUpdate: false };
    expect(decodeServerSettingsPatch(optOut)).toEqual(optOut);
    expect(decodeServerSettings(optOut).continueThreadsAfterServerUpdate).toBe(false);
  });
});

// upstream's limit recovery is Loom's park-and-resume, so it is on unless opted out (P3-11).
describe("ServerSettings limited-thread auto-resume", () => {
  it("defaults auto-resume on for loom", () => {
    expect(decodeServerSettings({}).autoResumeLimitedThreads).toBe(true);
    expect(decodeServerSettings({ autoResumeLimitedThreads: false }).autoResumeLimitedThreads).toBe(
      false,
    );
  });
});

// quiescence graces (pull 9 Phase 3b) — 10 min for control-started turns, never for a human's.
describe("ServerSettings quiescence graces", () => {
  it("defaults to a 10-minute control grace and no human grace", () => {
    expect(decodeServerSettings({}).quiescenceGraceMs).toBe(600_000);
    expect(decodeServerSettings({}).quiescenceHumanGraceMs).toBeNull();
  });

  it("round-trips both through a patch", () => {
    const patch = { quiescenceGraceMs: 60_000, quiescenceHumanGraceMs: 3_600_000 };
    expect(decodeServerSettingsPatch(patch)).toEqual(patch);
    expect(decodeServerSettingsPatch({ quiescenceHumanGraceMs: null })).toEqual({
      quiescenceHumanGraceMs: null,
    });
  });
});

describe("ClientSettings context window meter", () => {
  // defaults on — the meter is the only context-usage and Compact surface
  // on a Pi-only fork (upstream's resume-compaction banner is claudeAgent-only).
  it("defaults on and preserves an explicit opt-out", () => {
    expect(decodeClientSettings({}).contextWindowMeterEnabled).toBe(true);
    expect(
      decodeClientSettings({ contextWindowMeterEnabled: false }).contextWindowMeterEnabled,
    ).toBe(false);
    expect(
      decodeClientSettingsPatch({ contextWindowMeterEnabled: true }).contextWindowMeterEnabled,
    ).toBe(true);
  });
});

describe("ServerSettings text generation default", () => {
  // the fork is Pi-first, so text generation defaults to pi's default
  // model rather than upstream's codex/Luna selection.
  it("defaults text generation to the pi default model", () => {
    expect(DEFAULT_SERVER_SETTINGS.textGenerationModelSelection).toEqual({
      instanceId: ProviderInstanceId.make("pi"),
      model: PI_DEFAULT_MODEL,
    });
  });
});

// Pi-first (DL-84).
describe("provider enabled defaults", () => {
  it("enables pi by default", () => {
    expect(
      resolveProviderInstanceEnabled({ driver: ProviderDriverKind.make("pi"), config: {} }),
    ).toBe(true);
  });
});

// workstream model presets and profiles in ServerSettings.
describe("ServerSettings.workstreamModelPresets", () => {
  it("defaults to an empty record so configs without the key still decode", () => {
    expect(DEFAULT_SERVER_SETTINGS.workstreamModelPresets).toEqual({});
    expect(decodeServerSettings({}).workstreamModelPresets).toEqual({});
  });

  it("round-trips a populated preset map keyed by plain slugs", () => {
    const decoded = decodeServerSettings({
      workstreamModelPresets: {
        reviewer: {
          instanceId: "codex",
          model: "gpt-5.4",
          options: [{ id: "reasoningEffort", value: "high" }],
        },
        coder: { instanceId: "pi", model: "some-model" },
      },
    });
    expect(decoded.workstreamModelPresets.reviewer).toEqual({
      instanceId: "codex",
      model: "gpt-5.4",
      options: [{ id: "reasoningEffort", value: "high" }],
    });
    expect(decoded.workstreamModelPresets.coder).toEqual({ instanceId: "pi", model: "some-model" });
    // Legacy `{provider}` shape is absorbed by ModelSelection's pre-decode transform.
    expect(
      decodeServerSettings({
        workstreamModelPresets: { legacy: { provider: "codex", model: "gpt-5.4" } },
      }).workstreamModelPresets.legacy?.instanceId,
    ).toBe("codex");
  });
});

describe("ServerSettingsPatch.workstreamModelPresets", () => {
  it("treats workstreamModelPresets as an optional whole-map replacement", () => {
    expect(decodeServerSettingsPatch({}).workstreamModelPresets).toBeUndefined();
    const replacement = decodeServerSettingsPatch({
      workstreamModelPresets: { reviewer: { instanceId: "codex", model: "gpt-5.4" } },
    });
    expect(replacement.workstreamModelPresets?.reviewer).toEqual({
      instanceId: "codex",
      model: "gpt-5.4",
    });
  });
});

describe("ServerSettings.workstreamModelProfiles", () => {
  const fable = {
    selection: { instanceId: "pi", model: "anthropic/claude-fable-5" },
    scores: { horsepower: 8, goalOrientation: 8, thoroughness: 6, endurance: 7 },
    costPerMtok: { input: 5, output: 25 },
    agentic: "full" as const,
    unsuitableFor: ["security-sensitive" as const],
    usableContext: 200000,
    notes: "never route security/crypto/bio-adjacent work",
  };

  it("defaults to an empty record so configs without the key still decode", () => {
    expect(DEFAULT_SERVER_SETTINGS.workstreamModelProfiles).toEqual({});
    expect(decodeServerSettings({}).workstreamModelProfiles).toEqual({});
  });

  it("round-trips a populated profile map with required + optional fields", () => {
    const decoded = decodeServerSettings({ workstreamModelProfiles: { "Fable 5": fable } });
    expect(decoded.workstreamModelProfiles["Fable 5"]).toEqual(fable);
  });

  it("decodes a profile that omits every documentation-only field", () => {
    const decoded = decodeServerSettings({
      workstreamModelProfiles: {
        Luna: {
          selection: { instanceId: "pi", model: "openai-codex/gpt-6-luna" },
          scores: { horsepower: 5, goalOrientation: 3, thoroughness: 5, endurance: 5 },
          costPerMtok: { input: 1, output: 4 },
          agentic: "bounded",
        },
      },
    });
    expect(decoded.workstreamModelProfiles.Luna?.agentic).toBe("bounded");
    expect(decoded.workstreamModelProfiles.Luna?.usableContext).toBeUndefined();
  });

  it("rejects a score outside 1..10", () => {
    expect(() =>
      decodeServerSettings({
        workstreamModelProfiles: {
          Bad: {
            selection: { instanceId: "pi", model: "x" },
            scores: { horsepower: 11, goalOrientation: 5, thoroughness: 5, endurance: 5 },
            costPerMtok: { input: 1, output: 1 },
            agentic: "full",
          },
        },
      }),
    ).toThrow();
  });

  it("treats workstreamModelProfiles as an optional whole-map replacement in a patch", () => {
    expect(decodeServerSettingsPatch({}).workstreamModelProfiles).toBeUndefined();
    const replacement = decodeServerSettingsPatch({
      workstreamModelProfiles: { "Fable 5": fable },
    });
    expect(replacement.workstreamModelProfiles?.["Fable 5"]).toEqual(fable);
  });
});
