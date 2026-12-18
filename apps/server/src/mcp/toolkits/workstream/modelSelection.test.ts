import { describe, expect, it } from "@effect/vitest";
import { type ModelSelection, ProviderInstanceId } from "@t3tools/contracts";

import { resolveSpawnModelSelection, type SpawnModelInput } from "./modelSelection.ts";

const pi = (model: string, thinking?: string): ModelSelection => ({
  instanceId: ProviderInstanceId.make("pi"),
  model,
  ...(thinking === undefined ? {} : { options: [{ id: "thinkingLevel", value: thinking }] }),
});

const base: SpawnModelInput = {
  explicit: undefined,
  modelPreset: undefined,
  taskShape: undefined,
  sensitive: undefined,
  presets: { coder: pi("anthropic/claude-opus-5", "high") },
  profiles: {},
  catalogue: [{ instanceId: "pi", models: [] }],
  role: "coder",
  parentSelection: pi("anthropic/claude-sonnet-5", "low"),
  headroom: { usage: [], isExhausted: () => false, usageSourceInstances: new Set(), nowMs: 0 },
};

describe("resolveSpawnModelSelection", () => {
  it("emits upstream's thinking option id for presets and inherited selections, never thinkingLevel", () => {
    for (const input of [base, { ...base, role: "researcher" }]) {
      const result = resolveSpawnModelSelection(input);
      expect(result.kind).toBe("ok");
      const options = result.kind === "ok" ? result.selection.options : undefined;
      expect(options?.map((option) => option.id)).toEqual(["thinking"]);
    }
  });
});
