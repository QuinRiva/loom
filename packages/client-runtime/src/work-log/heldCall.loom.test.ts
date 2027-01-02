// A call Loom's pi extension holds for an earlier call of its message says so in both mobile labels;
// another provider's `waiting` item, which waits for a person, keeps its own.
import { RunId, ThreadId, TurnItemId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";
import { expect, it } from "vite-plus/test";

import { buildThreadFeed, deriveThreadFeedPresentation, workEntryRowLabel } from "./threadFeed.ts";

const WAITING = "Waiting for an earlier call";
const runId = RunId.make("run-1");
const at = "2026-12-27T00:00:00.000Z";
const base = {
  id: TurnItemId.make("item"),
  threadId: ThreadId.make("thread-1"),
  runId,
  nodeId: null,
  providerThreadId: null,
  providerTurnId: null,
  nativeItemRef: null,
  parentItemId: null,
  ordinal: 1,
  title: null,
  startedAt: DateTime.makeUnsafe(at),
  completedAt: null,
  updatedAt: DateTime.makeUnsafe(at),
};
const tool = (toolName: string, input: unknown) => ({
  ...base,
  type: "dynamic_tool" as const,
  toolName,
  input,
});
const CALLS = {
  read: tool("read", { path: "made.png" }),
  html_preview: tool("mcp__t3-code__html_preview", { path: "/w/page.html" }),
  bg_wait: tool("bg_wait", { id: "PLACEHOLDER" }),
  bash: { ...base, type: "command_execution" as const, input: "./made.sh" },
};

/** The settled row's label and the live group's. */
const labels = (item: OrchestrationV2TurnItem) => {
  const feed = buildThreadFeed([
    {
      position: 0,
      visibility: "local",
      sourceThreadId: item.threadId,
      sourceItemId: item.id,
      item,
    },
  ]);
  const activity = feed.flatMap((entry) =>
    entry.type === "activity-group" ? entry.activities : [],
  )[0]!;
  const live = deriveThreadFeedPresentation(
    feed,
    { runId, status: "running", startedAt: at, completedAt: null },
    new Set(),
    new Set(),
    at,
  ).flatMap((entry) => (entry.type === "activity-group" ? entry.activities : []))[0]!;
  return [workEntryRowLabel(activity.workEntry), live.groupStandIn?.label];
};

it.each(Object.entries(CALLS))("a held %s reads as waiting until it is released", (_, call) => {
  const running = { ...call, status: "running" as const };
  expect(labels({ ...running, loom: { heldForEarlierCall: true } })).toEqual([WAITING, WAITING]);
  const released = labels(running);
  expect(released).not.toContain(WAITING);
  expect(released).not.toContain(undefined);
  expect(labels({ ...call, status: "waiting" })).toEqual(released);
  // A row a dead server left held was stopped, not waiting.
  expect(
    labels({ ...call, status: "interrupted", loom: { heldForEarlierCall: true } }),
  ).not.toContain(WAITING);
});
