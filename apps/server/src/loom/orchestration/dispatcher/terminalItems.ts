/**
 * Whether a parent has been told a child finished, and the FYI item and digest that tell it: shared
 * by the dispatcher's rails and `mcp__t3-code__workstream_submit`. Kept apart from `rails.ts`, whose
 * cycle with `WorkstreamDispatcher.ts` throws when anything outside the dispatcher imports it first.
 */
import type { LoomThreadWorkstream, ThreadId } from "@t3tools/contracts";
import { isMemberOfUnresolvedGate } from "@t3tools/shared/workstreamGraph";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { OrchestratorV2 } from "../../../orchestration-v2/Orchestrator.ts";
import { resolveThreadAnchor } from "../../goals/goalTaskTree.ts";
import { LoomStoreV2 } from "../../projection/LoomStore.ts";
import { readWorkstreamReportAt } from "../../workstream/report.ts";
import {
  controlMessage,
  digestCommandId,
  type WakeTier,
  wakeNotification,
} from "./controlMessage.ts";
import {
  buildDigestPayload,
  buildStandaloneDigest,
  digestEpisodeHash,
  renderRecoveredDigestLine,
  terminalEpisodeKey,
} from "./digest.ts";
import type { DeliveredItem, PendingDigestItem, WorkstreamNode } from "./WorkstreamDispatcher.ts";

/** Items of the Loom control messages `threadId` has received, oldest first: the "already told" ledger. */
export const deliveredItems = Effect.fn("loom.dispatcher.deliveredItems")(function* (
  threadId: ThreadId,
) {
  const { messages } = yield* (yield* OrchestratorV2).getThreadRecords(threadId, ["messages"], {
    messageRoles: ["user"],
  });
  return messages.flatMap((message): ReadonlyArray<DeliveredItem> => {
    const payload = message.loom?.controlPayload;
    const atMs = DateTime.toEpochMillis(message.createdAt);
    return payload === undefined ? [] : payload.items.map((item) => ({ payload, item, atMs }));
  });
});

/** A child's live anchor task with its subtree, or null when it is unanchored or the task is gone. */
const anchorOf = Effect.fn("loom.dispatcher.anchorOf")(function* (child: LoomThreadWorkstream) {
  if (child.goalId === null || child.anchorTaskId === null) return null;
  const goal = yield* (yield* LoomStoreV2).goals.get(child.goalId);
  return goal === null ? null : resolveThreadAnchor(goal.tasks, child.anchorTaskId);
});
export const readReport = (path: string | null) =>
  path === null ? Effect.succeed(null) : Effect.map(readWorkstreamReportAt(path), Option.getOrNull);

/**
 * A delivered item that told the parent how its child stands: a `terminal` /
 * `gate-resolved` / `recovered` digest item (standalone or piggybacked), a
 * yield card or an attention notice.
 */
const isStatusWord = ({ payload, item }: DeliveredItem) =>
  item.kind === "terminal" ||
  item.kind === "gate-resolved" ||
  item.kind === "recovered" ||
  (item.kind === undefined && (payload.kind === "yield" || payload.notice === "attention"));

/** The parent was told how `threadId` ended, at or after `sinceMs`. */
export const toldAbout = (
  delivered: ReadonlyArray<DeliveredItem>,
  threadId: ThreadId,
  sinceMs: number,
) =>
  delivered.some(
    (word) => word.item.threadId === threadId && word.atMs >= sinceMs && isStatusWord(word),
  );

export const splitPending = (items: ReadonlyArray<PendingDigestItem>) => ({
  members: items.flatMap((item) => (item.member === undefined ? [] : [item.member])),
  extras: items.flatMap((item) => (item.extra === undefined ? [] : [item.extra])),
});

/**
 * A finished child's FYI item for its parent, or null: no recorded submit (imported rows carry
 * null stamps), the parent has heard of this outcome, it is party to an unresolved gate, or it
 * resolved a gate whose other member is not done yet (the pair reports as one `gate-resolved`
 * item). `recovered` when the parent last heard of it via an `error` notice.
 */
export const terminalItem = Effect.fn("loom.dispatcher.terminalItem")(function* (
  child: LoomThreadWorkstream,
  siblings: ReadonlyArray<WorkstreamNode>,
  nodesById: ReadonlyMap<ThreadId, WorkstreamNode>,
  delivered: ReadonlyArray<DeliveredItem>,
) {
  const { lastOutcome, outcome } = child;
  if (
    outcome === null ||
    lastOutcome?.eventId == null ||
    isMemberOfUnresolvedGate(nodesById.get(child.threadId)!, siblings)
  )
    return null;
  const sinceMs = Date.parse(lastOutcome.at);
  if (toldAbout(delivered, child.threadId, sinceMs)) return null;
  // V1's `recovered`: when the parent's last word on this child was its `error`
  // notice, a `done` supersedes that alarm instead of reporting one more completion.
  const lastWord = delivered.findLast(
    (word) => word.item.threadId === child.threadId && word.atMs < sinceMs && isStatusWord(word),
  );
  if (
    outcome === "done" &&
    lastWord?.payload.notice === "attention" &&
    lastWord.item.status === "error"
  )
    return {
      key: terminalEpisodeKey(child),
      eventAtMs: sinceMs,
      extra: {
        kind: "recovered",
        line: renderRecoveredDigestLine({ ...child, id: child.threadId, eventAt: lastOutcome.at }),
        childId: child.threadId,
        role: child.role,
      },
    } satisfies PendingDigestItem;
  const resolvedRoutes =
    lastOutcome.decision === "resolve" && child.lastRoutes[0]?.kind === "resolve"
      ? child.lastRoutes
      : [];
  // A resolved gate reports once every member is done, as one item.
  if (resolvedRoutes.some((route) => nodesById.get(route.to)?.outcome === null)) return null;
  return {
    key: resolvedRoutes[0]?.eventId ?? terminalEpisodeKey(child),
    eventAtMs: sinceMs,
    member: {
      id: child.threadId,
      role: child.role,
      outcome,
      attention: child.attention,
      reportPath: child.reportPath,
      report: yield* readReport(child.reportPath),
      lastOutcome,
      gateRounds: child.gateRounds,
      routes: child.routes,
      eventAt: lastOutcome.at,
      releasedDependents:
        outcome === "done"
          ? siblings
              .filter((other) => other.blockedBy.includes(child.threadId))
              .map((other) => ({ id: other.id, role: other.role }))
          : [],
      anchor: yield* anchorOf(child),
    },
  } satisfies PendingDigestItem;
});

/**
 * The FYI items about `parentId`'s finished children it has not been told of, read from
 * `tree` (its live workstream rows) and its stored control messages, for a completing
 * `mcp__t3-code__workstream_submit`: once its outcome is set the digest no longer reaches it.
 */
export const untoldTerminalItems = Effect.fn("loom.dispatcher.untoldTerminalItems")(function* (
  parentId: ThreadId,
  tree: ReadonlyArray<LoomThreadWorkstream>,
) {
  const nodesById = new Map(tree.map((row) => [row.threadId, { ...row, id: row.threadId }]));
  const siblings = [...nodesById.values()].filter((node) => node.parentThreadId === parentId);
  const delivered = yield* deliveredItems(parentId);
  const items = yield* Effect.forEach(siblings, (child) =>
    terminalItem(child, siblings, nodesById, delivered),
  );
  return items.filter((item) => item !== null);
});

/** The standalone digest of `items` to `parentId`, under the id their episode keys hash to. */
export const digestMessage = (
  parentId: ThreadId,
  items: ReadonlyArray<PendingDigestItem>,
  tier: WakeTier,
) => {
  const { members, extras } = splitPending(items);
  return controlMessage({
    threadId: parentId,
    id: digestCommandId(parentId, digestEpisodeHash(items.map((item) => item.key))),
    tier,
    origin: "control_notice",
    text: buildStandaloneDigest(members, extras),
    payload: buildDigestPayload(members, extras),
    notification: wakeNotification(
      `FYI: ${items.length} workstream update${items.length === 1 ? "" : "s"}`,
    ),
  });
};
