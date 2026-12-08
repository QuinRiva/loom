/**
 * When each Loom thread last showed agent activity, in memory only (after a restart every thread
 * reads as seen at process start, the sweep's floor anyway). Beats: `turn-item.updated` (so a
 * printing tool stays alive), `provider-turn.updated`, `run-attempt.updated`. A `user_message`
 * item is no beat: the stall nudge itself writes one.
 */
import type { OrchestrationV2DomainEvent, ThreadId } from "@t3tools/contracts";
import { routineSpan } from "@t3tools/shared/observability";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";

import { OrchestratorV2 } from "../../../orchestration-v2/Orchestrator.ts";
import { forkParked } from "../../../serverActivation.ts";
import { LoomStoreV2 } from "../../projection/LoomStore.ts";

/** The event types that advance a thread's heartbeat. */
const isBeat = (event: OrchestrationV2DomainEvent) =>
  (event.type === "turn-item.updated" && event.payload.type !== "user_message") ||
  event.type === "provider-turn.updated" ||
  event.type === "run-attempt.updated";

/** The events that can create a thread's sidecar row (`loomProjection`): each re-reads membership. */
const CREATES_ROW: ReadonlySet<string> = new Set([
  "thread.workstream-created",
  "thread.goal-set",
  "thread.handoff-recorded",
]);

export interface LoomHeartbeatShape {
  /** The thread's last beat (ms), floored at process start: an unseen thread reads as seen then. */
  readonly lastHeartbeatMs: (threadId: ThreadId) => number;
  /** Resolves once the thread has beaten at or after `atLeastMs` (tests: the deterministic wait, never a sleep). */
  readonly awaitBeat: (threadId: ThreadId, atLeastMs: number) => Effect.Effect<void>;
}

export class LoomHeartbeat extends Context.Service<LoomHeartbeat, LoomHeartbeatShape>()(
  "t3/loom/orchestration/liveness/heartbeat/LoomHeartbeat",
) {}

const make = Effect.gen(function* () {
  const orchestrator = yield* OrchestratorV2;
  const loomStore = yield* LoomStoreV2;
  const floorMs = DateTime.toEpochMillis(yield* DateTime.now);
  const beats = new Map<ThreadId, number>();
  // Sidecar membership per thread, read once; a later row-creating event re-reads it.
  const isLoom = new Map<ThreadId, boolean>();
  const waiters = new Set<{
    readonly threadId: ThreadId;
    readonly atLeastMs: number;
    readonly done: Deferred.Deferred<void>;
  }>();
  const lastHeartbeatMs = (threadId: ThreadId) => beats.get(threadId) ?? floorMs;

  const observe = Effect.fn("loom.heartbeat.observe", { attributes: routineSpan })(function* (
    event: OrchestrationV2DomainEvent,
  ) {
    if (CREATES_ROW.has(event.type)) isLoom.delete(event.threadId);
    if (!isBeat(event)) return;
    let loom = isLoom.get(event.threadId);
    if (loom === undefined) {
      loom = (yield* loomStore.getWorkstream(event.threadId)) !== null;
      isLoom.set(event.threadId, loom);
    }
    if (!loom) return;
    const atMs = Math.max(
      lastHeartbeatMs(event.threadId),
      DateTime.toEpochMillis(event.occurredAt),
    );
    beats.set(event.threadId, atMs);
    for (const waiter of waiters) {
      if (waiter.threadId !== event.threadId || atMs < waiter.atLeastMs) continue;
      waiters.delete(waiter);
      yield* Deferred.succeed(waiter.done, undefined);
    }
  });

  yield* forkParked(
    orchestrator.streamDomainEvents.pipe(
      Stream.runForEach((event) =>
        observe(event).pipe(
          Effect.catch((error) => Effect.logWarning("loom.heartbeat.observe-failed", { error })),
        ),
      ),
      Effect.catchCause((cause) => Effect.logWarning("loom.heartbeat.stream-stopped", { cause })),
    ),
  );

  return {
    lastHeartbeatMs,
    awaitBeat: (threadId, atLeastMs) =>
      Effect.suspend(() => {
        if (lastHeartbeatMs(threadId) >= atLeastMs && beats.has(threadId)) return Effect.void;
        const done = Deferred.makeUnsafe<void>();
        waiters.add({ threadId, atLeastMs, done });
        return Deferred.await(done);
      }),
  } satisfies LoomHeartbeatShape;
});

/** The heartbeat, its stream consumer forked post-activation. */
export const LoomHeartbeatLive = Layer.effect(LoomHeartbeat, make);
