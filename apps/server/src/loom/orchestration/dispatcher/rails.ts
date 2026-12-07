/**
 * The dispatcher's wake rails: decision-bearing wakes are `steered`, the digest `fyi`. Ids are
 * deterministic, so a receipt makes each episode exactly-once; the FYI rails read "already told"
 * from the parent's stored control messages, never dispatcher state. No rail clears a hold, save
 * the deferred-wake rail's own wedge flag once the thread beats again.
 */
import {
  CommandId,
  type ControlPayloadItem,
  DEFAULT_GATE_MAX_ROUNDS,
  type LoomAttentionReason,
  type LoomThreadWorkstream,
  type ThreadId,
} from "@t3tools/contracts";
import { deadlockedNodes } from "@t3tools/shared/workstreamDependencies";
import {
  gateLoopTargetsOf,
  isMemberOfUnresolvedGate,
  unresolvedGateSourcesOf,
} from "@t3tools/shared/workstreamGraph";
import { isBriefNeeded, isEligibleToStart } from "@t3tools/shared/workstreamStart.loom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { OrchestratorV2 } from "../../../orchestration-v2/Orchestrator.ts";
import { resolveThreadAnchor } from "../../goals/goalTaskTree.ts";
import { LoomStoreV2 } from "../../projection/LoomStore.ts";
import { readWorkstreamReportAt } from "../../workstream/report.ts";
import {
  briefNeededRungKey,
  briefNeededSinceMs,
  buildBriefNeededMessage,
  rungFor,
} from "./briefNeeded.ts";
import {
  attentionCommandId,
  briefNeededCommandId,
  controlMessage,
  deadlockCommandId,
  digestCommandId,
  notifyCommandId,
  notifyExpireCommandId,
  notifyMarkCommandId,
  wakeDeferredCommandId,
  wakeNotification,
  wedgeHealCommandId,
  yieldCommandId,
} from "./controlMessage.ts";
import { isWedgeFlagged } from "../wedgeFlag.ts";
import { buildDeadlockMessage, deadlockEpisode } from "./deadlock.ts";
import {
  buildDigestPayload,
  buildDigestPiggyback,
  buildStandaloneDigest,
  digestEpisodeHash,
  digestItems,
  digestShouldFlush,
  FYI_DIGEST_FLUSH_MS,
  parentWorkstreamQuiet,
  renderDeadEpisodeDigestLine,
  renderRecoveredDigestLine,
  terminalEpisodeKey,
} from "./digest.ts";
import {
  buildChildWakeMessage,
  buildHeldHandbackMessage,
  reportItemFields,
  workstreamLane,
} from "./wakes.ts";
import {
  type DeliveredItem,
  landed,
  type PassContext,
  type PassStep,
  type PendingDigestItem,
  perThread,
  type WorkstreamNode,
} from "./WorkstreamDispatcher.ts";
import { buildYieldPayload, buildYieldWakeMessage, type YieldGateContext } from "./yield.ts";

/** Attention reasons whose raise steers a notice to the parent; `awaiting_orchestrator` is the yield rail's. */
const ATTENTION_NOTICE_REASONS = [
  "needs_guidance",
  "awaiting_acceptance",
  "error",
] as const satisfies ReadonlyArray<LoomAttentionReason>;

/**
 * Brief-needed and the blocked-child alarms wait this long for a BUSY parent (V1 deferred them
 * until idle): the parent is usually mid-scaffold or mid-replan, and a steer
 * then is noise; an idle parent hears at once.
 */
const PARENT_BUSY_GRACE_MS = 600_000;

/** How long a busy parent may show no activity while FYI wakes wait on it before a human is pulled in. */
const DEFERRED_WAKE_SILENCE_MS = 600_000;

const nowMs = (ctx: PassContext) => DateTime.toEpochMillis(ctx.now);
const createdAt = (ctx: PassContext) => DateTime.formatIso(ctx.now);
const nodeOf = (ctx: PassContext, row: LoomThreadWorkstream) => ctx.nodesById.get(row.threadId)!;
const siblingNodes = (ctx: PassContext, parentId: ThreadId) =>
  ctx.rows.filter((row) => row.parentThreadId === parentId).map((row) => nodeOf(ctx, row));
/** A parent that can take an FYI wake: present, not archived, not finished. */
const fyiParent = (ctx: PassContext, parentId: ThreadId) =>
  ctx.shells.get(parentId)?.archivedAt === null &&
  (ctx.nodesById.get(parentId)?.outcome ?? null) === null;
const parentIdleOrPastGrace = (ctx: PassContext, parentId: ThreadId, onsetMs: number) =>
  ctx.shells.get(parentId)?.activityRunStatus == null ||
  nowMs(ctx) - onsetMs >= PARENT_BUSY_GRACE_MS;
/** A child's live anchor task with its subtree, or null when it is unanchored or the task is gone. */
const anchorOf = Effect.fn("loom.dispatcher.anchorOf")(function* (child: LoomThreadWorkstream) {
  if (child.goalId === null || child.anchorTaskId === null) return null;
  const goal = yield* (yield* LoomStoreV2).goals.get(child.goalId);
  return goal === null ? null : resolveThreadAnchor(goal.tasks, child.anchorTaskId);
});
const readReport = (path: string | null) =>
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
const toldAbout = (delivered: ReadonlyArray<DeliveredItem>, threadId: ThreadId, sinceMs: number) =>
  delivered.some(
    (word) => word.item.threadId === threadId && word.atMs >= sinceMs && isStatusWord(word),
  );

const stash = (ctx: PassContext, parentId: ThreadId, item: PendingDigestItem) =>
  ctx.pendingDigests.set(parentId, [...(ctx.pendingDigests.get(parentId) ?? []), item]);

const splitPending = (items: ReadonlyArray<PendingDigestItem>) => ({
  members: items.flatMap((item) => (item.member === undefined ? [] : [item.member])),
  extras: items.flatMap((item) => (item.extra === undefined ? [] : [item.extra])),
});

/** Forgets items a message just carried. */
const settle = (ctx: PassContext, parentId: ThreadId, items: ReadonlyArray<PendingDigestItem>) => {
  for (const item of items) item.settle?.();
  ctx.pendingDigests.set(
    parentId,
    (ctx.pendingDigests.get(parentId) ?? []).filter((pending) => !items.includes(pending)),
  );
};

/** The parent's withheld FYI items as a piggyback (text after the action copy, items after the wake's own). */
const piggybackFor = (ctx: PassContext, parentId: ThreadId) => {
  const pending = ctx.pendingDigests.get(parentId) ?? [];
  const { members, extras } = splitPending(pending);
  return {
    pending,
    members,
    extras,
    text: pending.length === 0 ? "" : `\n${buildDigestPiggyback(members, extras)}`,
    items: digestItems(members, extras),
  };
};

const childItem = (
  child: LoomThreadWorkstream,
  report: string | null,
  title: string,
  status: string,
): ControlPayloadItem => ({
  threadId: child.threadId,
  ...(child.role !== null ? { role: child.role } : {}),
  title,
  status,
  ...reportItemFields(child.reportPath, report),
});

/**
 * Terminal deltas → FYI items: a child with a recorded submit whose outcome the parent has not
 * heard since, held while it is party to an unresolved gate (a resolved pair reports as one
 * `gate-resolved` item), or `recovered` when the parent last heard of it via an `error` notice;
 * plus dead episodes and liveness advisories. Imported rows (null stamps) never qualify.
 */
export const terminalDeltas: PassStep = {
  name: "terminalDeltas",
  run: Effect.fn("loom.dispatcher.terminalDeltas")(function* (ctx: PassContext) {
    for (const child of ctx.rows) {
      const { parentThreadId: parentId, lastOutcome, outcome } = child;
      if (parentId === null || outcome === null || lastOutcome?.eventId == null) continue;
      if (!fyiParent(ctx, parentId)) continue;
      const siblings = siblingNodes(ctx, parentId);
      if (isMemberOfUnresolvedGate(nodeOf(ctx, child), siblings)) continue;
      yield* perThread(
        "terminalDeltas",
        child.threadId,
        Effect.gen(function* () {
          const sinceMs = Date.parse(lastOutcome.at);
          const delivered = yield* ctx.delivered(parentId);
          if (toldAbout(delivered, child.threadId, sinceMs)) return;
          // V1's `recovered`: when the parent's last word on this child was its `error`
          // notice, a `done` supersedes that alarm instead of reporting one more completion.
          const lastWord = delivered.findLast(
            (word) =>
              word.item.threadId === child.threadId && word.atMs < sinceMs && isStatusWord(word),
          );
          if (
            outcome === "done" &&
            lastWord?.payload.notice === "attention" &&
            lastWord.item.status === "error"
          ) {
            stash(ctx, parentId, {
              key: terminalEpisodeKey(child),
              eventAtMs: sinceMs,
              extra: {
                kind: "recovered",
                line: renderRecoveredDigestLine({
                  ...child,
                  id: child.threadId,
                  eventAt: lastOutcome.at,
                }),
                childId: child.threadId,
                role: child.role,
              },
            });
            return;
          }
          const resolvedRoutes =
            lastOutcome.decision === "resolve" && child.lastRoutes[0]?.kind === "resolve"
              ? child.lastRoutes
              : [];
          // A resolved gate reports once every member is done, as one item.
          if (resolvedRoutes.some((route) => ctx.nodesById.get(route.to)?.outcome === null)) return;
          stash(ctx, parentId, {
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
          });
        }),
      );
    }
    // A rejected `server:` command: its thread's parent is the only actor left.
    for (const dead of ctx.deadEpisodes) {
      const owner = ctx.nodesById.get(dead.threadId);
      const forget = () => ctx.deadEpisodes.delete(dead);
      // A flag refused because its thread finished after the pass planned it is moot, not news.
      const moot =
        dead.commandType === "thread.attention.raise" &&
        ((yield* (yield* LoomStoreV2).getWorkstream(dead.threadId))?.outcome ?? null) !== null;
      if (owner?.parentThreadId == null || moot) {
        forget();
        continue;
      }
      stash(ctx, owner.parentThreadId, {
        key: dead.commandId,
        eventAtMs: dead.atMs,
        extra: {
          kind: "dead-episode",
          line: renderDeadEpisodeDigestLine(dead),
          childId: dead.threadId,
          role: owner.role,
        },
        settle: forget,
      });
    }
    for (const [parentId, byKey] of ctx.advisories) {
      yield* perThread(
        "terminalDeltas",
        parentId,
        Effect.gen(function* () {
          const delivered = yield* ctx.delivered(parentId);
          for (const [key, advice] of byKey) {
            const sinceMs = Date.parse(advice.episodeStartedAt);
            const told = delivered.some(
              ({ item, atMs }) =>
                item.threadId === advice.item.threadId &&
                item.kind === advice.item.kind &&
                atMs >= sinceMs,
            );
            if (told) {
              byKey.delete(key);
              continue;
            }
            stash(ctx, parentId, {
              key,
              eventAtMs: sinceMs,
              extra: {
                kind: advice.item.kind,
                line: `- ${advice.item.excerpt ?? advice.item.title}`,
                childId: advice.item.threadId,
                role: advice.item.role ?? null,
              },
              settle: () => byKey.delete(key),
            });
          }
        }),
      );
    }
  }),
};

/**
 * One steered attention notice to `child`'s parent for the `reason` episode, under the id the
 * attention rail keys on, so whichever sends first, the other's receipt check skips it.
 * `wedgedSince` marks a `needs_guidance` the deferred-wake rail raised (busy but silent since
 * then) and switches the copy to the wedge and its remedy.
 */
const sendAttentionNotice = Effect.fn("loom.dispatcher.attentionNotice")(function* (
  ctx: PassContext,
  child: LoomThreadWorkstream,
  parentId: ThreadId,
  reason: (typeof ATTENTION_NOTICE_REASONS)[number],
  episode: string,
  wedgedSince?: string,
) {
  const id = attentionCommandId(child.threadId, reason, episode);
  if (yield* ctx.sent(id)) return;
  const report = yield* readReport(child.reportPath);
  const piggyback = piggybackFor(ctx, parentId);
  const held = reason === "awaiting_acceptance";
  // The held card carries no document chips: review comments on a document opened from it would
  // land in the parent's composer, and the human corrects a held deliverable in the child.
  const { documents: _documents, ...heldFields } = reportItemFields(child.reportPath, report);
  const outcome = yield* ctx.dispatch(
    "attention",
    controlMessage({
      threadId: parentId,
      id,
      tier: "steered",
      origin: "control_notice",
      text:
        (held
          ? buildHeldHandbackMessage(
              {
                id: child.threadId,
                role: child.role,
                title: ctx.shells.get(child.threadId)?.title ?? "",
                reportPath: child.reportPath,
              },
              report,
            )
          : buildChildWakeMessage(
              {
                ...child,
                id: child.threadId,
                lane: workstreamLane(nodeOf(ctx, child), ctx.nodesById),
              },
              reason === "error" ? "error" : "attention",
              report,
              wedgedSince,
            )) + piggyback.text,
      payload: {
        kind: "notice",
        notice: "attention",
        heading: held
          ? "A sub-thread finished and is held for the human's acceptance."
          : wedgedSince === undefined
            ? `A sub-thread needs attention (${reason}).`
            : "A sub-thread looks wedged (needs_guidance raised by the control plane).",
        items: [
          held
            ? {
                threadId: child.threadId,
                ...(child.role !== null ? { role: child.role } : {}),
                title: "Finished: held for acceptance",
                status: reason,
                ...heldFields,
              }
            : childItem(
                child,
                report,
                wedgedSince === undefined
                  ? `Needs attention: \`${reason}\``
                  : "Wedged: reads busy but silent",
                reason,
              ),
          ...piggyback.items,
        ],
      },
    }),
  );
  if (landed(outcome)) settle(ctx, parentId, piggyback.pending);
});

/**
 * The attention rail: one steered notice to the parent per raise episode of `needs_guidance` or
 * `error` on a child, keyed on `attentionEpisodes[reason]` (no stamp — an imported row — no
 * notice), and one per held hand-back (`awaiting_acceptance`), keyed on `lastOutcome.eventId`.
 */
export const attentionRail: PassStep = {
  name: "attention",
  run: Effect.fn("loom.dispatcher.attention")(function* (ctx: PassContext) {
    for (const child of ctx.rows) {
      const parentId = child.parentThreadId;
      if (parentId === null || !ctx.shells.has(parentId)) continue;
      for (const reason of ATTENTION_NOTICE_REASONS) {
        // A hold is told once per held hand-back, never on a raise: the projection ignores a re-raise,
        // and a parent's own raise on its child is not news to it.
        const episode = !child.attention.includes(reason)
          ? undefined
          : reason !== "awaiting_acceptance"
            ? child.attentionEpisodes[reason]
            : child.lastOutcome?.outcome === reason
              ? (child.lastOutcome.eventId ?? undefined)
              : undefined;
        if (episode !== undefined)
          yield* sendAttentionNotice(ctx, child, parentId, reason, episode);
      }
    }
  }),
};

/**
 * The yield rail: a child holding `awaiting_orchestrator` with a recorded
 * submit wakes its parent once per submit (`lastOutcome.eventId`) with its
 * report and the decision menu — steered, so a running parent hears it
 * mid-turn. The child's flag stands until the parent acts.
 */
export const yieldRail: PassStep = {
  name: "yields",
  run: Effect.fn("loom.dispatcher.yields")(function* (ctx: PassContext) {
    for (const child of ctx.rows) {
      const parentId = child.parentThreadId;
      const lastOutcome = child.lastOutcome;
      if (
        parentId === null ||
        !ctx.shells.has(parentId) ||
        !child.attention.includes("awaiting_orchestrator") ||
        lastOutcome?.eventId == null
      )
        continue;
      const id = yieldCommandId(child.threadId, lastOutcome.eventId);
      if (yield* ctx.sent(id)) continue;
      const report = yield* readReport(child.reportPath);
      const yielding = { id: child.threadId, role: child.role, reportPath: child.reportPath };
      let gate: YieldGateContext | undefined;
      if (lastOutcome.decision === "cap-breach") {
        const loopRoute = child.routes.find((route) => route.kind === "loop" && route.to);
        gate = {
          rounds: child.gateRounds,
          maxRounds: loopRoute?.maxRounds ?? DEFAULT_GATE_MAX_ROUNDS,
          counterparts: yield* Effect.forEach(
            gateLoopTargetsOf(child).flatMap((id) => ctx.nodesById.get(id) ?? []),
            (counterpart) =>
              Effect.map(readReport(counterpart.reportPath), (report) => ({
                id: counterpart.id,
                role: counterpart.role,
                reportPath: counterpart.reportPath,
                report,
              })),
          ),
        };
      }
      const siblings = siblingNodes(ctx, parentId);
      const flags = {
        synthesised: lastOutcome.synthesised === true,
        gateSide:
          unresolvedGateSourcesOf(child.threadId, siblings).length > 0
            ? ("rework" as const)
            : isMemberOfUnresolvedGate(nodeOf(ctx, child), siblings)
              ? ("reviewer" as const)
              : null,
        awaitingAcceptance: child.attention.includes("awaiting_acceptance"),
      };
      const piggyback = piggybackFor(ctx, parentId);
      const outcome = yield* ctx.dispatch(
        "yield",
        controlMessage({
          threadId: parentId,
          id,
          tier: "steered",
          origin: "control_notice",
          text:
            buildYieldWakeMessage(yielding, lastOutcome.outcome, report, gate, flags) +
            piggyback.text,
          payload: buildYieldPayload(
            yielding,
            lastOutcome.outcome,
            report,
            gate,
            piggyback.pending.length === 0 ? undefined : piggyback,
            flags,
          ),
          notification: wakeNotification(
            `${child.role ?? "Sub-thread"} ${flags.synthesised ? "went quiet" : "yielded"}: ${child.threadId}`,
          ),
        }),
      );
      if (landed(outcome)) settle(ctx, parentId, piggyback.pending);
    }
  }),
};

/**
 * Brief-needed: one batched notice per parent naming every unblocked,
 * unbriefed child that owes a rung (1 h, 6 h, daily). A (child, episode, rung)
 * already named in a stored brief-needed notice is not named again.
 */
export const briefNeededRail: PassStep = {
  name: "briefNeeded",
  run: Effect.fn("loom.dispatcher.briefNeeded")(function* (ctx: PassContext) {
    const byParent = new Map<
      ThreadId,
      Array<{ readonly node: WorkstreamNode; readonly sinceMs: number; readonly rung: number }>
    >();
    for (const row of ctx.rows) {
      const node = nodeOf(ctx, row);
      const parentId = row.parentThreadId;
      if (parentId === null || !isBriefNeeded(node, ctx.nodesById)) continue;
      yield* perThread(
        "briefNeeded",
        row.threadId,
        Effect.gen(function* () {
          const delivered = yield* ctx.delivered(parentId);
          const pending = ctx.pendingDigests.get(parentId) ?? [];
          // loom: the brief builds on its dependencies' results, so the notice waits until the
          // parent has heard how each ended, earlier or piggybacked here. No news comes from a
          // dependency terminalDeltas never reports (archived, no submit), nor from one an unresolved
          // gate holds back while its reviewer (often this node) is not starting: a circular wait.
          const siblings = siblingNodes(ctx, parentId);
          const awaitingNews = node.blockedBy.some((depId) => {
            const dep = ctx.nodesById.get(depId);
            return (
              depId !== node.id &&
              dep?.parentThreadId === parentId &&
              dep.archivedAt === null &&
              dep.lastOutcome?.eventId != null &&
              unresolvedGateSourcesOf(depId, siblings).every(
                (source) => source.kickoffAt !== null || isEligibleToStart(source, ctx.nodesById),
              ) &&
              !toldAbout(delivered, depId, Date.parse(dep.lastOutcome.at)) &&
              !pending.some(
                ({ member, extra }) =>
                  member?.id === depId || (extra?.kind === "recovered" && extra.childId === depId),
              )
            );
          });
          if (awaitingNews) return;
          const sinceMs = briefNeededSinceMs(node, ctx.nodesById);
          const rung = rungFor(Math.max(0, nowMs(ctx) - sinceMs));
          const told = delivered.some(
            ({ payload, item, atMs }) =>
              payload.notice === "brief-needed" &&
              item.kind === undefined &&
              item.threadId === row.threadId &&
              item.status === `rung-${rung}` &&
              atMs >= sinceMs,
          );
          if (!told)
            byParent.set(parentId, [...(byParent.get(parentId) ?? []), { node, sinceMs, rung }]);
        }),
      );
    }
    for (const [parentId, entries] of byParent) {
      if (
        !fyiParent(ctx, parentId) ||
        !parentIdleOrPastGrace(ctx, parentId, Math.max(...entries.map((entry) => entry.sinceMs)))
      )
        continue;
      const children = entries.map(({ node, sinceMs, rung }) => ({
        id: node.id,
        graphKey: node.graphKey,
        role: node.role,
        title: ctx.shells.get(node.id)?.title ?? node.id,
        ageMs: Math.max(0, nowMs(ctx) - sinceMs),
        rung,
      }));
      const piggyback = piggybackFor(ctx, parentId);
      const outcome = yield* ctx.dispatch(
        "brief-needed",
        controlMessage({
          threadId: parentId,
          id: briefNeededCommandId(
            parentId,
            briefNeededRungKey(
              entries.map((e) => ({ childId: e.node.id, sinceMs: e.sinceMs, rung: e.rung })),
            ),
          ),
          tier: "steered",
          origin: "control_notice",
          text: buildBriefNeededMessage(children) + piggyback.text,
          payload: {
            kind: "notice",
            notice: "brief-needed",
            heading: "Sub-threads are waiting for a kickoff brief.",
            items: [
              ...children.map((child) => ({
                threadId: child.id,
                ...(child.role !== null ? { role: child.role } : {}),
                title: child.title,
                status: `rung-${child.rung}`,
              })),
              ...piggyback.items,
            ],
          },
        }),
      );
      if (landed(outcome)) settle(ctx, parentId, piggyback.pending);
    }
  }),
};

/** How long a block must stand, counted from the graph change that caused it, before it is told. */
const BLOCK_SETTLE_MS = 60_000;
/**
 * The one rule for an alarm that a child can never start (both kinds in `blockedChildRail`): the
 * latest graph change among `nodes` (creation, dependencies, outcome, archive) is a minute old, and
 * the parent is idle or has had `PARENT_BUSY_GRACE_MS` since. A parent mid-turn is usually still
 * re-planning, cancelling a chain one node at a time.
 */
const blockMaySpeak = (
  ctx: PassContext,
  parentId: ThreadId,
  nodes: ReadonlyArray<LoomThreadWorkstream>,
) => {
  const sinceMs = Math.max(
    ...nodes.flatMap((node) =>
      [node.createdAt, node.dependenciesSince, node.outcomeAt, node.archivedAt].flatMap((at) =>
        at === null ? [] : [Date.parse(at)],
      ),
    ),
  );
  return nowMs(ctx) - sinceMs >= BLOCK_SETTLE_MS && parentIdleOrPastGrace(ctx, parentId, sinceMs);
};

/**
 * A child that can never start, told once per episode when `blockMaySpeak` allows: the deadlock
 * notice when every unfinished child is stuck (not while one carries attention), else a
 * `needs_guidance` flag on each unstarted child waiting on a cancelled sibling.
 */
export const blockedChildRail: PassStep = {
  name: "blockedChild",
  run: Effect.fn("loom.dispatcher.blockedChild")(function* (ctx: PassContext) {
    const parents = new Set(
      ctx.rows.flatMap((row) => (row.parentThreadId === null ? [] : [row.parentThreadId])),
    );
    for (const parentId of parents) {
      const siblings = siblingNodes(ctx, parentId);
      const stuck = fyiParent(ctx, parentId) ? deadlockedNodes(siblings, ctx.nodesById) : null;
      if (stuck === null) {
        for (const child of siblings) {
          const unstarted = child.outcome === null && child.kickoffAt === null;
          if (!unstarted || child.attention.includes("needs_guidance")) continue;
          for (const dep of child.blockedBy.flatMap((id) => ctx.nodesById.get(id) ?? [])) {
            if (
              dep.outcome !== "cancelled" ||
              dep.outcomeEventId === null ||
              dep.parentThreadId !== parentId ||
              !blockMaySpeak(ctx, parentId, [child, dep])
            )
              continue;
            yield* ctx.dispatch("blocked-child", {
              type: "thread.attention.raise",
              commandId: CommandId.make(`server:loom:wedged:${dep.outcomeEventId}:${child.id}`),
              threadId: child.id,
              createdAt: createdAt(ctx),
              reason: "needs_guidance",
            });
          }
        }
        continue;
      }
      if (
        stuck.some((child) => child.attention.length > 0) ||
        !blockMaySpeak(
          ctx,
          parentId,
          [...ctx.nodesById.values()].filter((node) => node.parentThreadId === parentId),
        )
      )
        continue;
      const titled = stuck.map((child) => ({ ...child, title: ctx.shells.get(child.id)?.title }));
      const piggyback = piggybackFor(ctx, parentId);
      const outcome = yield* ctx.dispatch(
        "deadlock",
        controlMessage({
          threadId: parentId,
          id: deadlockCommandId(parentId, deadlockEpisode(stuck)),
          tier: "steered",
          origin: "control_notice",
          text: buildDeadlockMessage(titled, ctx.nodesById) + piggyback.text,
          payload: {
            kind: "notice",
            notice: "deadlock",
            heading: "Your workstream is deadlocked.",
            items: [
              ...titled.map((child) => ({
                threadId: child.id,
                ...(child.role !== null ? { role: child.role } : {}),
                title: child.title ?? child.id,
                status: "deadlocked",
              })),
              ...piggyback.items,
            ],
          },
        }),
      );
      if (landed(outcome)) settle(ctx, parentId, piggyback.pending);
    }
  }),
};

/**
 * The FYI digest: each parent's withheld items as ONE `start_if_idle` message
 * once its workstream is quiet or the oldest item is `FYI_DIGEST_FLUSH_MS` old.
 * A busy parent defers it (no receipt, recorded in `deferredWakes`); the next
 * pass recomputes the same items, so it lands once, coalesced, when idle.
 */
export const digestFlush: PassStep = {
  name: "digestFlush",
  run: Effect.fn("loom.dispatcher.digestFlush")(function* (ctx: PassContext) {
    for (const [parentId, items] of ctx.pendingDigests) {
      if (items.length === 0 || !fyiParent(ctx, parentId)) continue;
      const times = items.flatMap((item) => (item.eventAtMs === null ? [] : [item.eventAtMs]));
      const quiet = parentWorkstreamQuiet(
        parentId,
        ctx.rows.map((row) => ({ ...row, lane: workstreamLane(nodeOf(ctx, row), ctx.nodesById) })),
      );
      if (
        !digestShouldFlush({
          oldestEventAtMs: times.length === 0 ? null : Math.min(...times),
          now: nowMs(ctx),
          quiet,
          flushMs: FYI_DIGEST_FLUSH_MS,
        })
      )
        continue;
      const { members, extras } = splitPending(items);
      const outcome = yield* ctx.dispatch(
        "digest",
        controlMessage({
          threadId: parentId,
          id: digestCommandId(parentId, digestEpisodeHash(items.map((item) => item.key))),
          tier: "fyi",
          origin: "control_notice",
          text: buildStandaloneDigest(members, extras),
          payload: buildDigestPayload(members, extras),
          notification: wakeNotification(
            `FYI: ${items.length} workstream update${items.length === 1 ? "" : "s"}`,
          ),
        }),
        items.length,
      );
      if (landed(outcome)) settle(ctx, parentId, items);
    }
  }),
};

/**
 * Notify delivery: each pending `mcp__t3-code__notify_thread` record becomes one steered
 * message (origin `notify`) on its target — steered into a running turn,
 * started on an idle one — then is marked delivered. A target that finished
 * (read fresh: this pass may have reopened it) or refuses it expires the record.
 */
export const notifyDelivery: PassStep = {
  name: "notifyDelivery",
  run: Effect.fn("loom.dispatcher.notifyDelivery")(function* (ctx: PassContext) {
    const loomStore = yield* LoomStoreV2;
    for (const record of yield* loomStore.peerMessages.listPending()) {
      const sender = {
        threadId: record.senderThreadId,
        createdAt: createdAt(ctx),
        recordId: record.recordId,
      };
      const target = yield* loomStore.getWorkstream(record.targetThreadId);
      const outcome =
        target?.outcome != null
          ? null
          : yield* ctx.dispatch(
              "notify",
              controlMessage({
                threadId: record.targetThreadId,
                id: notifyCommandId(record.recordId),
                tier: "steered",
                origin: "notify",
                text: record.framedMessage,
                payload: {
                  kind: "notice",
                  notice: "notify",
                  heading: "A message from another thread.",
                  items: [
                    {
                      threadId: record.senderThreadId,
                      title: `From ${ctx.shells.get(record.senderThreadId)?.title ?? record.senderThreadId}`,
                    },
                  ],
                },
              }),
            );
      if (outcome?.status === "deferred") continue;
      const delivered = outcome !== null && landed(outcome);
      yield* ctx.dispatch(
        "notify",
        delivered
          ? {
              type: "thread.peer-message.mark-delivered",
              commandId: CommandId.make(notifyMarkCommandId(record.recordId)),
              ...sender,
            }
          : {
              type: "thread.peer-message.expire",
              commandId: CommandId.make(notifyExpireCommandId(record.recordId)),
              ...sender,
            },
      );
    }
  }),
};

/**
 * Deferred-wake visibility: a busy thread FYI wakes waited on, with no activity (liveness heartbeat
 * included) for `DEFERRED_WAKE_SILENCE_MS` and nothing running, gets `needs_guidance` once per
 * silence episode and its parent the wedge notice. The flag heals on the thread's next beat.
 */
export const surfaceDeferredWakes: PassStep = {
  name: "deferredWakes",
  run: Effect.fn("loom.dispatcher.deferredWakes")(function* (ctx: PassContext) {
    const orchestrator = yield* OrchestratorV2;
    const loomStore = yield* LoomStoreV2;
    for (const [threadId, shell] of ctx.shells) {
      const flags = shell.workstream;
      // The heartbeat's floor is never past `startedAtMs`, so only a real beat clears this bar.
      if (
        flags?.outcome !== null ||
        !flags.attention.includes("needs_guidance") ||
        ctx.lastHeartbeatMs(threadId) <= Math.max(ctx.startedAtMs, Date.parse(flags.updatedAt))
      )
        continue;
      yield* perThread(
        "wedgeHeal",
        threadId,
        Effect.gen(function* () {
          const row = yield* loomStore.getWorkstream(threadId);
          if (row === null || !(yield* isWedgeFlagged(loomStore, row))) return;
          yield* ctx.dispatch("wedge-heal", {
            type: "thread.attention.clear",
            commandId: CommandId.make(
              wedgeHealCommandId(threadId, row.attentionEpisodes.needs_guidance!),
            ),
            threadId,
            createdAt: createdAt(ctx),
            reason: "needs_guidance",
          });
        }),
      );
    }
    for (const [threadId, rails] of ctx.deferredWakes) {
      const waiting = [...rails].filter(([rail]) => rail === "digest");
      const shell = ctx.shells.get(threadId);
      if (waiting.length === 0 || shell?.activityRunStatus == null) continue;
      const lastActivityMs = Math.max(
        ctx.startedAtMs,
        ctx.lastHeartbeatMs(threadId),
        ...[
          shell.activityRunStartedAt,
          shell.latestUserMessageAt,
          shell.latestVisibleMessage?.updatedAt,
        ].flatMap((at) => (at == null ? [] : [DateTime.toEpochMillis(at)])),
      );
      if (nowMs(ctx) - lastActivityMs < DEFERRED_WAKE_SILENCE_MS) continue;
      yield* perThread(
        "deferredWakes",
        threadId,
        Effect.gen(function* () {
          if (shell.activeRunId !== null) {
            const { turnItems } = yield* orchestrator.getThreadRecords(threadId, ["turnItems"], {
              turnItemRunIds: [shell.activeRunId],
              turnItemStatuses: ["running"],
            });
            if (turnItems.length > 0) return;
          }
          const silentSince = DateTime.formatIso(DateTime.makeUnsafe(lastActivityMs));
          const outcome = yield* ctx.dispatch("wake-deferred", {
            type: "thread.attention.raise",
            commandId: CommandId.make(wakeDeferredCommandId(threadId, silentSince)),
            threadId,
            createdAt: createdAt(ctx),
            reason: "needs_guidance",
          });
          if (outcome.status !== "accepted") return;
          yield* Effect.logWarning("loom.dispatcher.wake-deferred", {
            threadId,
            silentSince,
            deferred: Object.fromEntries(waiting),
          });
          // A sub-orchestrator's parent hears of the wedge now, in words that fit it; the
          // attention rail then finds this episode's notice receipted. A flag already standing at
          // pass start is the child's own episode, and keeps the rail's generic notice.
          const before = ctx.rows.find((row) => row.threadId === threadId);
          const parentId = before?.parentThreadId ?? null;
          if (
            before === undefined ||
            before.attention.includes("needs_guidance") ||
            parentId === null ||
            !ctx.shells.has(parentId)
          )
            return;
          const after = yield* loomStore.getWorkstream(threadId);
          const episode = after?.attentionEpisodes.needs_guidance;
          if (after !== null && episode !== undefined)
            yield* sendAttentionNotice(
              ctx,
              after,
              parentId,
              "needs_guidance",
              episode,
              silentSince,
            );
        }),
      );
    }
  }),
};
