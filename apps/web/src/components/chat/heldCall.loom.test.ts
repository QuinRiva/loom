// A call Loom's pi extension holds for an earlier call of its message says so in both web labels;
// another provider's `waiting` item, which waits for a person, keeps its own.
import { RunId, ThreadId, TurnItemId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";
import { expect, it } from "vite-plus/test";

import { deriveTimelineEntriesFromVisibleTurnItems } from "../../session-logic";
import { liveWorkEntryLabel, workEntryDisplayLabel } from "./MessagesTimeline.logic";

const WAITING = "Waiting for an earlier call";
const at = DateTime.makeUnsafe("2026-12-27T00:00:00.000Z");
const base = {
  id: TurnItemId.make("item"),
  threadId: ThreadId.make("thread-1"),
  runId: RunId.make("run-1"),
  nodeId: null,
  providerThreadId: null,
  providerTurnId: null,
  nativeItemRef: null,
  parentItemId: null,
  ordinal: 1,
  title: null,
  startedAt: at,
  completedAt: null,
  updatedAt: at,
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

/** The settled row's label and the live row's. */
const labels = (item: OrchestrationV2TurnItem) => {
  const [entry] = deriveTimelineEntriesFromVisibleTurnItems({
    optimisticMessages: [],
    visibleTurnItems: [
      {
        position: 0,
        visibility: "local",
        sourceThreadId: item.threadId,
        sourceItemId: item.id,
        item,
      },
    ],
  });
  if (entry?.kind !== "work") throw new Error("expected a work entry");
  return [workEntryDisplayLabel(entry.entry, "/w"), liveWorkEntryLabel(entry.entry, "/w", true)];
};

it.each(Object.entries(CALLS))("a held %s reads as waiting until it is released", (_, call) => {
  const running = { ...call, status: "running" as const };
  expect(labels({ ...running, loom: { heldForEarlierCall: true } })).toEqual([WAITING, WAITING]);
  const released = labels(running);
  expect(released).not.toContain(WAITING);
  expect(labels({ ...call, status: "waiting" })).toEqual(released);
  // A row a dead server left held was stopped, not waiting.
  expect(
    labels({ ...call, status: "interrupted", loom: { heldForEarlierCall: true } }),
  ).not.toContain(WAITING);
});
