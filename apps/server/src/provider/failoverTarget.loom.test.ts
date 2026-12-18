import { describe, expect, it } from "vite-plus/test";

import { resolveFailoverTarget } from "./failoverTarget.loom.ts";

const OPUS = "cliproxy/claude-opus-5-5";
const resolve = (intendedSlug: string, exhausted: ReadonlyArray<string> = []) =>
  resolveFailoverTarget({
    intendedSlug,
    fallbackTarget: OPUS,
    catalogue: new Set([OPUS, "cliproxy/claude-fable-5-2", "openai-codex/gpt-6.1-sol"]),
    isExhausted: (slug) => exhausted.includes(slug),
  });

describe("resolveFailoverTarget", () => {
  it("falls back to another model family behind the same proxy, or another vendor", () => {
    expect(resolve("cliproxy/claude-fable-5-2")).toBe(OPUS);
    expect(resolve("openai-codex/gpt-6.1-sol")).toBe(OPUS);
  });
});
