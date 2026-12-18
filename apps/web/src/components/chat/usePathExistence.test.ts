import type { EnvironmentId } from "@t3tools/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import {
  __setMetadataFetcherForTests,
  readPathExistence,
  registerPathInterest,
} from "./usePathExistence";

const ENV = "env-1" as EnvironmentId;

describe("usePathExistence store", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    __setMetadataFetcherForTests(null);
    vi.useRealTimers();
  });

  it("keeps request volume bounded under persistent failure (backoff, no storm)", async () => {
    const calls: number[] = [];
    // Always-failing fetcher (empty result === no path resolved).
    __setMetadataFetcherForTests((_env, paths) => {
      calls.push(paths.length);
      return Promise.resolve(new Map());
    });

    const off = registerPathInterest(ENV, ["/w/a.md"]);
    await vi.advanceTimersByTimeAsync(20_000);

    // With ~1s,2s,4s,8s,16s backoff a hot 80ms loop (≈250 calls / 20s) is
    // replaced by a handful of attempts.
    expect(calls.length).toBeGreaterThanOrEqual(2);
    expect(calls.length).toBeLessThanOrEqual(8);
    expect(readPathExistence(ENV, "/w/a.md")).toBeUndefined();
    off();
  });
});
