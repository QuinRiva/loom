import { describe, expect, it } from "@effect/vitest";

import {
  scopedDisplayNameToModelIds,
  subscriptionScopeForSelection,
  usageSourceInstances,
} from "./exhaustionMapping.ts";

describe("subscriptionScopeForSelection — instance-scoped usage sources", () => {
  it("keeps the static slug mapping for default pi subscription slugs", () => {
    const usage = usageSourceInstances({ cliproxy: { usageSources: [{}] } });
    expect(
      subscriptionScopeForSelection({ instanceId: "pi", model: "anthropic/claude-x" }, usage),
    ).toEqual({ accountKey: "claudeAgent", modelId: "claude-x", isPiSubscriptionSlug: true });
  });

  it("routes an unmapped-namespace slug to the instance when it declares usageSources", () => {
    const usage = usageSourceInstances({ cliproxy: { usageSources: [{}, {}] } });
    // cliproxy/* has no static account mapping; the configured instance meters it.
    expect(
      subscriptionScopeForSelection({ instanceId: "cliproxy", model: "cliproxy/claude-x" }, usage),
    ).toEqual({
      accountKey: "cliproxy",
      modelId: "cliproxy/claude-x",
      isPiSubscriptionSlug: false,
    });
  });

  it("stays untracked for an unmapped instance without usageSources", () => {
    expect(
      subscriptionScopeForSelection({ instanceId: "cliproxy", model: "cliproxy/claude-x" })
        .accountKey,
    ).toBeNull();
    // Empty usageSources array must not register the instance.
    const usage = usageSourceInstances({ cliproxy: { usageSources: [] } });
    expect(usage.has("cliproxy")).toBe(false);
  });
});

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

  it("maps a subscription account's window to its own namespace by slug tail", () => {
    expect(
      scopedDisplayNameToModelIds({
        displayName: "Fable",
        modelSlugs: SLUGS,
        accountKey: "claudeAgent",
      }),
    ).toEqual(["claude-fable-5-2"]);
  });

  it("maps a name matching nothing, or no name, to no model", () => {
    for (const displayName of ["Mystery", " "])
      expect(
        scopedDisplayNameToModelIds({ displayName, modelSlugs: SLUGS, accountKey: "pi" }),
      ).toEqual([]);
  });
});
