import type { LoomContextItem, LoomContextReport } from "@t3tools/contracts/contextUsage.loom";
import { describe, expect, it } from "vite-plus/test";

import { buildComposition, repeatGroups } from "./composition/model";
import { growthCards } from "./growth/FindingsList";
import { buildGrowthModel } from "./growth/series";

const item = (id: string, over: Partial<LoomContextItem>): LoomContextItem => ({
  id,
  kind: "system_section",
  tool: null,
  label: "project_context",
  at: "2026-10-28T01:02:00.000Z",
  tokens: 1000,
  measured: false,
  chars: 2800,
  images: 0,
  isError: false,
  firstSeenCall: 0,
  carriedCalls: 1,
  inWindow: true,
  costToKeepUsd: 0.01,
  userKind: null,
  message: null,
  wholeFile: false,
  ...over,
});

const items = [
  item("s1", { superseded: true }),
  item("s2", { superseded: true, tokens: 1500 }),
  item("s3", { superseded: true, tokens: 2000 }),
  item("gone", { superseded: true, inWindow: false }),
  item("t1", { kind: "tool_schema", tool: "demo", label: "demo", superseded: true, tokens: 200 }),
  item("t2", { kind: "tool_schema", tool: "demo", label: "demo", tokens: 300 }),
  item("s4", { tokens: 2500 }),
  item("u1", { kind: "user_message", label: "hello", userKind: "human", tokens: 100 }),
];
const report: LoomContextReport = {
  sessionPath: "/work/demo.jsonl",
  model: "demo-model-1",
  calls: [
    {
      index: 0,
      at: "2026-10-28T01:02:00.000Z",
      ctx: 7600,
      output: 0,
      input: 0,
      cacheRead: 0,
      cacheWrite: 7600,
      costUsd: 0,
      writeUnitUsd: null,
      valid: true,
      toolCallIds: [],
      series: 0,
    },
  ],
  items,
  findings: [],
  idleGaps: [],
  totals: {
    peakCtx: 7600,
    latestCtx: 7600,
    costUsd: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 7600,
    cacheWarmCount: 0,
    cacheWarmCostUsd: 0,
  },
  diagnostics: { malformedLines: 0, negativeGaps: 0, invalidCalls: 0 },
};

describe("superseded prompt copies", () => {
  it("stand apart from the fixed overhead and the conversation, with their own count and total", () => {
    const { fixed, superseded, conversation, used } = buildComposition(report);
    expect(fixed.items.map((entry) => entry.id)).toEqual(["t2", "s4"]);
    expect(superseded).toMatchObject({ tokens: 4700, measured: false });
    expect(superseded.children?.map((row) => [row.label, row.items.length])).toEqual([
      ["Always-loaded files", 3],
      ["Tool definitions", 1],
    ]);
    expect(fixed.tokens + superseded.tokens + conversation.tokens).toBe(used);
  });

  it("group as one repeat that leaves the current copy out", () => {
    expect(repeatGroups(buildComposition(report).window)).toMatchObject([
      { kind: "superseded", tool: "Always-loaded files", tokens: 4500, superseded: 4500 },
    ]);
  });

  it("have their own class and card in the growth view", () => {
    const model = buildGrowthModel(report);
    expect(model.classTotals).toMatchObject({ fixed: 2800, superseded: 4700, task: 100 });
    expect(growthCards(report, model)).toContainEqual(
      expect.objectContaining({ key: "superseded", title: "4 superseded copies", tokens: 4700 }),
    );
  });
});
