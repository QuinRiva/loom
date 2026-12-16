// oxlint-disable effecttsgo/node-builtin-import -- reads pi-coding-agent's package.json, which its exports map hides.
import * as NodeFS from "node:fs";

import { PI_AI_VERSION } from "@earendil-works/pi-ai/utils/version";
import { describe, expect, it } from "@effect/vitest";

import { piCostUsd } from "./piPrices.ts";

describe("piCostUsd", () => {
  it("prices Fable 5.2 at pi's list, a 1-hour cache write at twice input", () => {
    const cost = piCostUsd("claude-fable-5-2", {
      input: 1_000_000,
      output: 1_000_000,
      cacheRead: 1_000_000,
      cacheWrite: 3_000_000,
      cacheWrite1h: 1_000_000,
    });
    // 8 input + 40 output + 0.2 read + 2 × 10 five-minute writes + 1 × 16 one-hour write.
    expect(cost).toBeCloseTo(8 + 40 + 0.2 + 20 + 16, 9);
    expect(
      piCostUsd("not-a-pi-model", {
        input: 1,
        output: 1,
        cacheRead: 0,
        cacheWrite: 0,
        cacheWrite1h: 0,
      }),
    ).toBeNull();
  });

  it("loads the pi-ai that pi-coding-agent depends on, so a pi bump that forgets the pin fails", () => {
    const agent = JSON.parse(
      NodeFS.readFileSync(
        new URL(
          "../../../node_modules/@earendil-works/pi-coding-agent/package.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ) as { dependencies: Record<string, string> };
    expect(PI_AI_VERSION).toBe(agent.dependencies["@earendil-works/pi-ai"]);
  });
});
