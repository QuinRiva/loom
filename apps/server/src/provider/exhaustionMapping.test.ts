import { describe, expect, it } from "@effect/vitest";

import { scopedDisplayNameToModelIds, subscriptionScopeForSelection } from "./exhaustionMapping.ts";

describe("scopedDisplayNameToModelIds", () => {
  const SLUGS = [
    "cliproxy/claude-fable-5",
    "cliproxy/claude-fable-5-2",
    "cliproxy/claude-opus-5-5",
    "anthropic/claude-fable-5-2",
    "google-vertex-claude/claude-fable-5",
    "openai-codex/gpt-6.1-sol",
  ];

  it("maps a pooled instance's scoped window to every matching subscription slug it meters", () => {
    const modelIds = scopedDisplayNameToModelIds({
      displayName: "Fable",
      modelSlugs: SLUGS,
      accountKey: "pi",
    });
    // Not the API-billed Vertex Fable on the same instance: the pool's allowance does not limit it.
    expect(modelIds).toEqual(["cliproxy/claude-fable-5", "cliproxy/claude-fable-5-2"]);
    // The keys a pooled failure is classified and resumed under, so the mark reaches it.
    const failure = subscriptionScopeForSelection(
      { instanceId: "pi", model: "cliproxy/claude-fable-5-2" },
      new Set(["pi"]),
    );
    expect(failure.accountKey).toBe("pi");
    expect(modelIds).toContain(failure.modelId);
  });
});
