/**
 * Restart recovery for Loom threads. Rule 0 (`isContinued`) vetoes a restart or usage-limit
 * continuation; `loomStartupRecovery` redelivers stashed steers, then `releaseHeldQueues` (a dead
 * thread's queued runs cancelled, one owed a human held, a live held control wake resumed), then
 * one dispatcher pass. Threads without a sidecar row keep upstream's rule.
 */
import { CommandId, MessageId, type RunId, type ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ThreadProjection } from "@t3tools/contracts/orchestrationV2";
import {
  hasBlockingPendingRequest,
  type LoomThreadWorkstream,
} from "@t3tools/contracts/orchestrationV2.loom";
import { runRanAfter } from "@t3tools/shared/orchestrationV2ThreadError";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import * as EffectOutbox from "../../orchestration-v2/EffectOutbox.ts";
import {
  loomContinuationVetoed,
  loomStandingWorkstream,
} from "../../orchestration-v2/Orchestrator.loom.ts";
import { OrchestratorV2 } from "../../orchestration-v2/Orchestrator.ts";
import { continueRestartedRun } from "../../orchestration-v2/RestartContinuation.ts";
import {
  controlMessage,
  redeliveredSteerText,
  steerHash,
  steerRedeliverCommandId,
} from "../orchestration/dispatcher/controlMessage.ts";
import { WorkstreamDispatcher } from "../orchestration/dispatcher/WorkstreamDispatcher.ts";
import { LoomStoreV2 } from "../projection/LoomStore.ts";
import * as PendingSteering from "../steering/pendingSteering.ts";

/**
 * A cut turn of this thread may be continued: no sidecar (upstream's rule), or a
 * live Loom thread with no outcome that owes no human an action (the §3 table
 * plus `outcome done`, DL-195). Rule 0 reads the same predicate.
 */
const isContinued = (
  workstream: LoomThreadWorkstream | null,
  projection: Pick<OrchestrationV2ThreadProjection, "runtimeRequests">,
) => !loomContinuationVetoed(workstream, hasBlockingPendingRequest(projection.runtimeRequests));

/**
 * Runs the thread's restart continuation now when its outbox effect is still due: a Loom wake
 * dispatched at startup could otherwise start a run first and turn the continuation into a no-op,
 * losing the cut turn. Idempotent by message and command ids, so the worker's later run is a no-op.
 */
const runDueContinuation = Effect.fn("loomRecoveryPolicy.runDueContinuation")(function* (
  threadId: ThreadId,
  projection: Pick<OrchestrationV2ThreadProjection, "runs">,
) {
  // Upstream's choice of the cut run (`restartContinuationRun`): by end time, not ordinal — a
  // queued message promoted to a steer leaves a cancelled run with a higher ordinal.
  const source = projection.runs
    .filter((run) => run.status !== "queued")
    .reduce<(typeof projection.runs)[number] | undefined>(
      (latest, run) => (latest === undefined || runRanAfter(run, latest) ? run : latest),
      undefined,
    );
  if (source === undefined) return;
  const continuation = yield* (yield* EffectOutbox.EffectOutboxV2).get(
    `effect:restart-continuation:${source.id}`,
  );
  if (
    Option.isSome(continuation) &&
    (continuation.value.status === "pending" || continuation.value.status === "running")
  ) {
    yield* continueRestartedRun({ threadId, sourceRunId: source.id });
  }
});

/** The §3 table's startup pass over Loom threads holding a queued run. Never fails startup. */
export const releaseHeldQueues = Effect.gen(function* () {
  const orchestrator = yield* OrchestratorV2;
  const loomStore = yield* LoomStoreV2;
  const startupId = DateTime.formatIso(yield* DateTime.now);
  for (const threadId of yield* loomStore.listThreadsWithHeldQueue()) {
    yield* Effect.gen(function* () {
      const workstream = (yield* loomStandingWorkstream(loomStore, threadId))!;
      const projection = yield* orchestrator.getThreadProjection(threadId);
      const queued = projection.runs.filter((run) => run.status === "queued");
      // DL-199: per startup, so a later restart can release the same thread again.
      const commandId = (kind: "queue.resume" | "queued-run.cancel", runId?: RunId) =>
        CommandId.make(
          `server:loom:recovery:${threadId}:${startupId}:${kind}${runId === undefined ? "" : `:${runId}`}`,
        );
      // A dead thread does not wake.
      if (
        workstream.outcome === "cancelled" ||
        workstream.archivedAt !== null ||
        workstream.deletedAt !== null
      ) {
        for (const run of queued) {
          yield* orchestrator.dispatch({
            type: "queued-run.cancel",
            commandId: commandId("queued-run.cancel", run.id),
            threadId,
            runId: run.id,
          });
        }
        return;
      }
      // A human is owed an action (or the thread is done): their message is the release.
      if (!isContinued(workstream, projection)) return;
      // A live thread: a held steered-tier wake must not wait for a human. queue.resume is
      // thread-wide, so a human's queued follow-ups go too — the thread is alive.
      const loomOrigin = new Set(
        projection.messages.flatMap((message) =>
          message.loom?.origin === undefined ? [] : [message.id],
        ),
      );
      if (queued.some((run) => run.queueHeld === true && loomOrigin.has(run.userMessageId))) {
        // The continuation first, or the released wake starts a run ahead of it (DL-376).
        yield* runDueContinuation(threadId, projection);
        yield* orchestrator.dispatch({
          type: "queue.resume",
          commandId: commandId("queue.resume"),
          threadId,
        });
      }
    }).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("loom.recovery.release-held-queue-failed", { threadId, cause }),
      ),
    );
  }
}).pipe(
  Effect.provide(EffectOutbox.layer),
  Effect.catchCause((cause) =>
    Effect.logWarning("loom.recovery.release-held-queues-failed", { cause }),
  ),
  Effect.withSpan("loom.recovery.releaseHeldQueues"),
);

/**
 * The run whose turn the stash was mirrored from, when this restart cut it (DL-694):
 * reconciliation cancelled it, no Stop was asked of it, and nothing but its own continuation ran
 * after it. A stash from any other run died with its pi — a Stop terminates pi, as can a pi
 * death while the server stays up — or is older than the thread's later turns.
 */
const cutByRestart = Effect.fn("loomRecoveryPolicy.cutByRestart")(function* (
  threadId: ThreadId,
  runs: OrchestrationV2ThreadProjection["runs"],
  runId: string | null,
) {
  const cut = runs.find((run) => run.id === runId);
  if (
    cut?.status !== "cancelled" ||
    runs.some(
      (run) =>
        run.id !== cut.id &&
        run.status !== "queued" &&
        run.restartContinuationOfRunId !== cut.id &&
        runRanAfter(run, cut),
    )
  )
    return false;
  const { turnItems } = yield* (yield* OrchestratorV2).getThreadRecords(threadId, ["turnItems"], {
    turnItemRunIds: [cut.id],
    turnItemTypes: ["run_interrupt_request"],
  });
  return turnItems.length === 0;
});

/**
 * A stashed steer (accepted by the dead pi, never delivered) reaches its thread once, only if the
 * restart cut its turn; other stashes are discarded. A rule-0 thread leaves it to the dispatcher's
 * `steerRedelivery` rail; else the due restart continuation, run here so the steer never queues
 * behind a held queue, carries it, or a steered control message does. Never fails; failures log.
 */
export const redeliverStashedSteers = Effect.gen(function* () {
  const orchestrator = yield* OrchestratorV2;
  const loomStore = yield* LoomStoreV2;
  for (const threadId of yield* PendingSteering.listStashed()) {
    yield* Effect.gen(function* () {
      const stash = yield* PendingSteering.read(threadId);
      const projection = yield* orchestrator.getThreadProjection(threadId);
      if (stash === null || !(yield* cutByRestart(threadId, projection.runs, stash.runId)))
        return yield* PendingSteering.clear(threadId, stash?.text ?? null);
      const steer = stash.text;
      const workstream = yield* loomStandingWorkstream(loomStore, threadId);
      if (!isContinued(workstream, projection))
        return yield* (yield* WorkstreamDispatcher).leaveStash(threadId, {
          text: steer,
          afterOrdinal: Math.max(0, ...projection.runs.map((run) => run.ordinal)),
        });
      yield* runDueContinuation(threadId, projection);
      // Carried: the cut run's continuation (the worker's or the one above) holds it.
      const { messages } = yield* orchestrator.getThreadRecords(threadId, ["messages"], {
        messageIds: [MessageId.make(`message:restart-continuation:${stash.runId}`)],
      });
      if (!messages.some((message) => message.text.endsWith(redeliveredSteerText(steer))))
        yield* orchestrator.dispatch(
          controlMessage({
            threadId,
            id: steerRedeliverCommandId(threadId, steerHash(steer)),
            tier: "steered",
            origin: "control_notice",
            text: redeliveredSteerText(steer),
          }),
        );
      yield* PendingSteering.clear(threadId, steer);
    }).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("loom.recovery.steer-redelivery-failed", { threadId, cause }),
      ),
    );
  }
}).pipe(
  Effect.provide(EffectOutbox.layer),
  Effect.catchCause((cause) =>
    Effect.logWarning("loom.recovery.steer-redelivery-pass-failed", { cause }),
  ),
  Effect.withSpan("loom.recovery.redeliverStashedSteers"),
);

/**
 * The one marked startup call (after upstream's recovery and continuation effects are
 * committed): stashed steers first, so a steer the cut turn accepted precedes every queued
 * message (DL-690); then the held-queue release and one dispatcher pass.
 */
export const loomStartupRecovery = Effect.gen(function* () {
  yield* redeliverStashedSteers;
  yield* releaseHeldQueues;
  yield* (yield* WorkstreamDispatcher).runPass;
});
