import type { ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  isUnambiguousMatch,
  rankThreadsByName,
  type ThreadNameCandidate,
} from "./threadResolve.ts";

const candidate = (
  id: string,
  title: string,
  extra: Partial<ThreadNameCandidate> = {},
): ThreadNameCandidate => ({
  id: id as ThreadId,
  title,
  updatedAt: "2026-06-26T00:00:00.000Z",
  ...extra,
});

describe("isUnambiguousMatch", () => {
  it("refuses to auto-run when two threads share the matched title", () => {
    const ranked = rankThreadsByName("liveness detection", [
      candidate("a", "liveness detection"),
      candidate("b", "liveness detection"),
    ]);
    expect(isUnambiguousMatch(ranked)).toBe(false);
  });

  it("refuses when the top match is only a weak (subsequence) hit", () => {
    const ranked = rankThreadsByName("abc", [candidate("a", "a big cat")]);
    expect(isUnambiguousMatch(ranked)).toBe(false);
  });
});
