/**
 * Promotion's part for `isolation: "worktree"` children (sub-thread-diffs-and-isolation plan §3):
 * a deferred start that makes the child's own checkout, two at a time; a gate or fork moved into
 * that checkout; a restart-cut launch relaunched once; a failed launch flagged `error`.
 */
import { CommandId, MessageId, type RunId, type ThreadId } from "@t3tools/contracts/baseSchemas";
import {
  ORCHESTRATION_V2_WORKSPACE_PREPARATION_FAILURE_CODE,
  type OrchestrationV2ServerCommand,
} from "@t3tools/contracts/orchestrationV2";
import type { LoomThreadWorkstream } from "@t3tools/contracts/orchestrationV2.loom";
import { makeProviderFailure } from "@t3tools/provider-core/server/failure";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { OrchestratorV2 } from "../../../orchestration-v2/Orchestrator.ts";
import * as ThreadLaunchService from "../../../orchestration-v2/ThreadLaunchService.ts";
import * as ProjectService from "../../../project/ProjectService.ts";
import { WorktreeSetupTracker } from "../../../project/WorktreeSetupTracker.ts";
import { diskRoomRefusal } from "../../workstream/diskFloor.ts";
import { freshWorktreeStrategy } from "../../workstream/isolatedCheckout.ts";
import { landed, type PassContext } from "./WorkstreamDispatcher.ts";

/** Isolated children whose checkouts are being made at once; the rest wait unlaunched. */
export const ISOLATED_LAUNCHES_AT_ONCE = 2;

/** How long a preparing launch with no preparation in flight is left before it is prepared again. */
const UNSCHEDULED_LAUNCH_GRACE_MS = 60_000;

type KickoffMessage = Extract<OrchestrationV2ServerCommand, { readonly type: "message.dispatch" }>;

/** Isolated children still in their deferred start (checkout, setup script) in the pass snapshot. */
export const preparingIsolated = (ctx: PassContext) =>
  ctx.rows.filter(
    (row) =>
      row.isolation !== null && ctx.shells.get(row.threadId)?.activityRunStatus === "preparing",
  ).length;

/** The child's launch has no checkout to start in yet, so it takes the deferred start. */
export const launchesIsolated = (ctx: PassContext, row: LoomThreadWorkstream) =>
  row.isolation !== null && (ctx.shells.get(row.threadId)?.worktreePath ?? null) === null;

/**
 * The isolated sibling whose checkout `row` works in: the one its gate reviews, or the first source
 * of its fork chain. No other child is ever moved, and an isolated child keeps its own.
 */
export const joinedCheckoutOf = <
  Node extends Pick<LoomThreadWorkstream, "forkFromThreadId" | "isolation">,
>(
  row: LoomThreadWorkstream,
  nodesById: ReadonlyMap<ThreadId, Node>,
): Node | undefined => {
  if (row.isolation !== null) return undefined;
  const reviewed = row.routes.flatMap((route) =>
    route.kind === "loop" && route.to !== undefined ? [route.to] : [],
  );
  let origin = row.forkFromThreadId;
  for (const seen = new Set<ThreadId>(); origin !== null && !seen.has(origin);) {
    seen.add(origin);
    origin = nodesById.get(origin)?.forkFromThreadId ?? origin;
  }
  const ownerId = reviewed.length === 1 ? reviewed[0]! : origin;
  const owner = ownerId === null ? undefined : nodesById.get(ownerId);
  return owner?.isolation == null ? undefined : owner;
};

/**
 * Moves `row` into `owner`'s checkout before its kickoff; false while the owner has none yet. It
 * runs once per child (receipted), so a later rework round finds it already there.
 */
export const adoptCheckout = Effect.fn("loom.dispatcher.adoptCheckout")(function* (
  ctx: PassContext,
  row: LoomThreadWorkstream,
  owner: LoomThreadWorkstream,
) {
  const shell =
    ctx.shells.get(owner.threadId) ??
    (yield* (yield* OrchestratorV2).getThreadShell(owner.threadId));
  if (shell?.worktreePath == null) return false;
  const outcome = yield* ctx.dispatch("adopt-checkout", {
    type: "thread.metadata.update",
    commandId: CommandId.make(`server:loom:adopt-checkout:${row.threadId}`),
    threadId: row.threadId,
    branch: shell.branch,
    worktreePath: shell.worktreePath,
  });
  return landed(outcome);
});

/**
 * Prepares the deferred run `messageId` started: upstream makes the checkout, runs setup, starts
 * the agent. A disk that filled up while the child waited fails the run instead, with the reason.
 */
const prepareLaunch = Effect.fn("loom.dispatcher.prepareIsolatedLaunch")(function* (
  ctx: PassContext,
  threadId: ThreadId,
  messageId: MessageId,
) {
  const { runs } = yield* (yield* OrchestratorV2).getThreadRecords(threadId, ["runs"]);
  const run = runs.find((candidate) => candidate.userMessageId === messageId);
  if (run?.status !== "preparing") return;
  const commandId = CommandId.make(`server:loom:isolated-prepare:${run.id}`);
  const noRoom = yield* diskRoomRefusal(1);
  if (noRoom === undefined)
    return yield* (yield* ThreadLaunchService.ThreadLaunchService).prepareRun({
      commandId,
      threadId,
      runId: run.id,
    });
  yield* ctx.dispatch("isolated-launch-no-room", {
    type: "prepared-run.fail",
    commandId: CommandId.make(`${commandId}:no-room`),
    threadId,
    runId: run.id,
    failure: makeProviderFailure({
      message: `Workspace preparation failed: ${noRoom}`,
      class: "validation_error",
      retryable: false,
    }),
  });
});

/** The kickoff as a deferred start into a fresh worktree of the project's main branch. */
export const launchIsolated = Effect.fn("loom.dispatcher.launchIsolated")(function* (
  ctx: PassContext,
  row: LoomThreadWorkstream,
  kickoff: KickoffMessage,
) {
  const project = yield* (
    (yield* ProjectService.ProjectService)
      .getById(row.projectId)
      // A missing or unreadable project fails this child's launch only (the pass logs it, retries next).
      .pipe(Effect.map(Option.getOrThrow), Effect.orDie)
  );
  const workspaceStrategy = yield* freshWorktreeStrategy(project);
  // A project no longer a repository resolves to its main folder; never launch an isolated child there.
  if (workspaceStrategy.type !== "worktree")
    return yield* Effect.die(`Project ${project.id} has no repository to check out.`);
  const outcome = yield* ctx.dispatch("kickoff", {
    ...kickoff,
    dispatchMode: { type: "defer_start", workspaceStrategy },
  });
  if (outcome.status === "accepted") yield* prepareLaunch(ctx, row.threadId, kickoff.messageId);
  return outcome;
});

/**
 * An isolated child's launch after its kickoff: a failed one raises `error` once per run; one a
 * restart cut (not a Stop) is relaunched once; one preparing with no preparation in flight a
 * minute apart is prepared again. Returns whether a launch started, for the two-at-a-time count.
 */
export const followUpIsolatedLaunch = Effect.fn("loom.dispatcher.followUpIsolatedLaunch")(
  function* (ctx: PassContext, row: LoomThreadWorkstream, room: boolean) {
    const shell = ctx.shells.get(row.threadId);
    if (row.outcome !== null || shell?.latestRunId == null || shell.latestRunStartedAt != null)
      return false;
    const orchestrator = yield* OrchestratorV2;
    const runId: RunId = shell.latestRunId;
    if (shell.activityRunStatus === "preparing") {
      // Upstream holds the workspace from scheduling a preparation until it settles the run.
      const unscheduledSince = ctx.unscheduledLaunches.get(runId);
      if (yield* (yield* WorktreeSetupTracker).workspaceIsHeld(row.threadId))
        ctx.unscheduledLaunches.delete(runId);
      else if (unscheduledSince === undefined)
        ctx.unscheduledLaunches.set(runId, DateTime.toEpochMillis(ctx.now));
      else if (DateTime.toEpochMillis(ctx.now) - unscheduledSince >= UNSCHEDULED_LAUNCH_GRACE_MS) {
        ctx.unscheduledLaunches.delete(runId);
        const { runs } = yield* orchestrator.getThreadRecords(row.threadId, ["runs"], {
          runIds: [runId],
        });
        const run = runs.find((candidate) => candidate.id === runId);
        if (run !== undefined) yield* prepareLaunch(ctx, row.threadId, run.userMessageId);
      }
      return false;
    }
    if (
      shell.status === "failed" &&
      shell.lastErrorCode === ORCHESTRATION_V2_WORKSPACE_PREPARATION_FAILURE_CODE
    ) {
      yield* ctx.dispatch("isolated-launch-failed", {
        type: "thread.attention.raise",
        commandId: CommandId.make(`server:loom:isolated-launch-failed:${shell.latestRunId}`),
        threadId: row.threadId,
        createdAt: DateTime.formatIso(ctx.now),
        reason: "error",
      });
      return false;
    }
    // A restart ends a launch `interrupted` while its worktree is unbound, `cancelled` after; a
    // Stop is also `interrupted`, and leaves the request item looked for below. Resuming a stopped
    // launch reuses its run and marks that item `cancelled`.
    const cutShort = (status: string | null | undefined) =>
      status === "cancelled" || status === "interrupted";
    if (!cutShort(shell.status) || !room) return false;
    const { runs, turnItems } = yield* orchestrator.getThreadRecords(
      row.threadId,
      ["runs", "turnItems"],
      {
        runIds: [runId],
        turnItemRunIds: [runId],
        turnItemTypes: ["run_interrupt_request"],
        turnItemStatuses: ["completed"],
      },
    );
    const run = runs.find((candidate) => candidate.id === runId);
    // The pass's snapshot can predate a prompt that has already resumed the launch.
    if (!cutShort(run?.status)) return false;
    if (run?.workspacePreparation === undefined || turnItems.length > 0) return false;
    const { messages } = yield* orchestrator.getThreadRecords(row.threadId, ["messages"], {
      messageIds: [run.userMessageId],
    });
    const message = messages.find((candidate) => candidate.id === run.userMessageId);
    if (message === undefined) return false;
    const id = `server:loom:isolated-relaunch:${runId}`;
    const messageId = MessageId.make(`message:${id}`);
    const outcome = yield* ctx.dispatch("isolated-relaunch", {
      type: "message.dispatch",
      commandId: CommandId.make(id),
      threadId: row.threadId,
      messageId,
      text: message.text,
      attachments: [],
      createdBy: "agent",
      creationSource: "server",
      dispatchMode: { type: "defer_start", workspaceStrategy: run.workspacePreparation },
      loom: { origin: "kickoff" },
    });
    if (outcome.status !== "accepted") return false;
    yield* prepareLaunch(ctx, row.threadId, messageId);
    return true;
  },
);
