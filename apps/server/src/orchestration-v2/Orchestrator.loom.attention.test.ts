/**
 * A stored hold survives every non-human turn and clears only when a human's or the parent's turn
 * starts, or an outcome is written. Also: continuing a not-continued thread is an accepted no-op,
 * and the server-side `humanAuthored` stamp.
 */
import { assert, describe, it } from "@effect/vitest";
import {
  CommandId,
  EventId,
  MessageId,
  RunId,
  ScheduledTaskId,
  ThreadId,
} from "@t3tools/contracts/baseSchemas";
import type { LoomAttentionReason } from "@t3tools/contracts/orchestrationV2.loom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";

import { LoomStoreV2 } from "../loom/projection/LoomStore.ts";
import {
  awaitStoredEvent,
  completeSeededRun,
  dispatch,
  LoomOrchestratorTestLayer,
  loomEvent,
  seededRunIds,
  seedRunningRun,
  seedThread,
  spawnChild,
  writeEvents,
} from "../loom/testkit/loomOrchestratorLayer.ts";
import { EventSinkV2 } from "./EventSink.ts";
import { isHumanAuthored, loomMessageFields, loomSettleBlockers } from "./Orchestrator.loom.ts";
import * as Orchestrator from "./Orchestrator.ts";

const createdAt = "2026-01-01T00:00:00.000Z";
const parent = ThreadId.make("attention-parent");

const child = Effect.fn("test.child")(function* (name: string) {
  const threadId = ThreadId.make(`attention-${name}`);
  yield* spawnChild({ parentThreadId: parent, threadId, graphKey: name });
  return threadId;
});
const raise = (threadId: ThreadId, reason: LoomAttentionReason = "needs_guidance") =>
  dispatch({
    type: "thread.attention.raise",
    commandId: CommandId.make(`test-raise:${threadId}:${reason}`),
    threadId,
    createdAt,
    reason,
  });
const attentionOf = Effect.fn("test.attentionOf")(function* (threadId: ThreadId) {
  const store = yield* LoomStoreV2;
  return (yield* store.getWorkstream(threadId))!.attention;
});

type MessageOverrides = Partial<
  Omit<Parameters<typeof dispatch>[0] & { readonly type: "message.dispatch" }, "type">
>;
let messageCounter = 0;
const message = (threadId: ThreadId, overrides: MessageOverrides = {}) => {
  const id = ++messageCounter;
  return dispatch({
    type: "message.dispatch",
    commandId: CommandId.make(`test-message:${id}`),
    threadId,
    messageId: MessageId.make(`message:attention:${id}`),
    text: `Message ${id}`,
    attachments: [],
    createdBy: "agent",
    creationSource: "server",
    dispatchMode: { type: "queue_after_active" },
    ...overrides,
  });
};

describe("pure predicates", () => {
  it("isHumanAuthored: upstream's limit-resume is not human; a composer send is", () => {
    assert.isTrue(isHumanAuthored({ createdBy: "user", usageLimitContinuationOfRunId: undefined }));
    assert.isFalse(
      isHumanAuthored({ createdBy: "user", usageLimitContinuationOfRunId: RunId.make("run:1") }),
    );
    assert.isFalse(
      isHumanAuthored({ createdBy: "agent", usageLimitContinuationOfRunId: undefined }),
    );
    // DL-245: a scheduled-task fire carries the task's createdBy (normally user) and is automation.
    assert.isFalse(
      isHumanAuthored({
        createdBy: "user",
        usageLimitContinuationOfRunId: undefined,
        scheduledTaskId: ScheduledTaskId.make("scheduled-task:nightly"),
      }),
    );
  });

  it("loomMessageFields overwrites a client-sent humanAuthored", () => {
    assert.deepEqual(
      loomMessageFields({
        createdBy: "agent",
        usageLimitContinuationOfRunId: undefined,
        loom: { humanAuthored: true },
      }),
      { humanAuthored: false },
    );
  });
});

it.layer(LoomOrchestratorTestLayer)("Loom attention holds", (it) => {
  it.effect(
    "t-attention: notify and control_notice turns keep the hold; the parent's prompt clears it",
    () =>
      Effect.gen(function* () {
        yield* seedThread({ threadId: parent });
        const held = yield* child("holds");
        yield* raise(held);
        yield* message(held, { loom: { origin: "notify" }, senderThreadId: parent });
        assert.deepEqual(yield* attentionOf(held), ["needs_guidance"]);
        yield* message(held, { loom: { origin: "control_notice" } }); // queued behind the notify turn
        assert.deepEqual(yield* attentionOf(held), ["needs_guidance"]);

        const prompted = yield* child("prompted");
        yield* raise(prompted);
        yield* message(prompted, { loom: { origin: "orchestrator" }, senderThreadId: parent });
        assert.deepEqual(yield* attentionOf(prompted), []);
      }),
  );

  it.effect(
    "t-attention: a human message queued behind a running turn clears only when it starts",
    () =>
      Effect.gen(function* () {
        const sink = yield* EventSinkV2;
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const queued = yield* child("queued");
        yield* raise(queued);
        yield* seedRunningRun({ threadId: queued });
        const messageId = MessageId.make("message:attention:queued-human");
        yield* message(queued, { createdBy: "user", creationSource: "web", messageId });
        assert.deepEqual(yield* attentionOf(queued), ["needs_guidance"]);
        const queuedRun = (yield* orchestrator.getThreadProjection(queued)).runs.find(
          (run) => run.userMessageId === messageId,
        )!;
        assert.equal(queuedRun.status, "queued");

        const before = yield* sink.latestSequence();
        yield* completeSeededRun({ threadId: queued });
        yield* awaitStoredEvent({
          afterSequence: before,
          threadId: queued,
          predicate: (event) => event.type === "thread.attention-cleared",
        });
        assert.deepEqual(yield* attentionOf(queued), []);
        const started = (yield* orchestrator.getThreadProjection(queued)).runs.find(
          (run) => run.id === queuedRun.id,
        )!;
        assert.equal(started.status, "starting");
      }),
  );

  it.effect(
    "an approval hold outlives a human's and the parent's messages; needs_guidance beside it clears",
    () =>
      Effect.gen(function* () {
        for (const [name, overrides] of [
          ["human", { createdBy: "user", creationSource: "web" }],
          ["parent", { loom: { origin: "orchestrator" }, senderThreadId: parent }],
        ] as const) {
          const held = yield* child(`held-${name}`);
          yield* raise(held, "awaiting_acceptance");
          yield* raise(held, "needs_guidance");
          yield* message(held, overrides);
          assert.deepEqual(yield* attentionOf(held), ["awaiting_acceptance"], name);
        }
      }),
  );

  it.effect(
    "a completion over the hold is refused in a parent-started turn, accepted once the human starts or steers into it",
    () =>
      Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const submit = (threadId: ThreadId, id: string, outcome?: string) =>
          dispatch({
            type: "thread.work.submit",
            commandId: CommandId.make(`test-submit:${id}`),
            threadId,
            createdAt,
            reportPath: `/reports/${threadId}.md`,
            ...(outcome === undefined ? {} : { outcome }),
          });
        const causeOf = (error: { readonly _tag: string }) =>
          String((error as { cause?: unknown }).cause);
        const handedBack = Effect.fn("test.handedBack")(function* (name: string) {
          const held = yield* child(name);
          const { storedEvents } = yield* submit(held, `${name}:held`, "awaiting_acceptance");
          assert.deepEqual(
            storedEvents.map(({ event }) =>
              event.type === "thread.attention-raised" ? event.payload.reason : event.type,
            ),
            ["thread.report-set", "thread.outcome-recorded", "awaiting_acceptance"],
          );
          return held;
        });

        // The parent sends it back: the hold stands and a plain submit cannot release the work.
        const sentBack = yield* handedBack("sent-back");
        yield* message(sentBack, { loom: { origin: "orchestrator" }, senderThreadId: parent });
        assert.include(
          causeOf(yield* Effect.flip(submit(sentBack, "sent-back:plain"))),
          "held `awaiting_acceptance`",
        );
        assert.isNull((yield* (yield* LoomStoreV2).getWorkstream(sentBack))!.outcome);

        // The human approves in the child: completed, hold cleared.
        const approved = yield* handedBack("approved");
        yield* message(approved, { createdBy: "user", creationSource: "web" });
        yield* submit(approved, "approved:plain");
        const done = (yield* (yield* LoomStoreV2).getWorkstream(approved))!;
        assert.equal(done.outcome, "done");
        assert.deepEqual(done.attention, []);

        // The human steers into a turn the parent started: their message joins that run.
        const steered = yield* handedBack("steered");
        yield* message(steered, { loom: { origin: "orchestrator" }, senderThreadId: parent });
        const run = (yield* orchestrator.getThreadProjection(steered)).runs.at(-1)!;
        yield* writeEvents([
          {
            id: EventId.make("event:test-steer:steered"),
            type: "message.updated",
            threadId: steered,
            runId: run.id,
            occurredAt: yield* DateTime.now,
            payload: {
              id: MessageId.make("message:test-steer:steered"),
              threadId: steered,
              runId: run.id,
              nodeId: null,
              role: "user",
              text: "Approved.",
              attachments: [],
              streaming: false,
              createdBy: "user",
              creationSource: "web",
              loom: { humanAuthored: true },
              createdAt: yield* DateTime.now,
              updatedAt: yield* DateTime.now,
            },
          },
        ]);
        yield* submit(steered, "steered:plain");
        assert.equal((yield* (yield* LoomStoreV2).getWorkstream(steered))!.outcome, "done");
      }),
  );

  it.effect("t-attention: every outcome write clears, including a reopen to null", () =>
    Effect.gen(function* () {
      const reopened = yield* child("reopened");
      const setOutcome = (outcome: "done" | null, id: string) =>
        dispatch({
          type: "thread.outcome.set",
          commandId: CommandId.make(id),
          threadId: reopened,
          createdAt,
          outcome,
        });
      yield* setOutcome("done", "outcome-done");
      // A hold on a finished thread cannot be raised by command; seed it as an event.
      yield* writeEvents([
        yield* loomEvent("thread.attention-raised", reopened, { reason: "awaiting_acceptance" }),
      ]);
      assert.deepEqual(yield* attentionOf(reopened), ["awaiting_acceptance"]);
      yield* setOutcome(null, "outcome-reopen");
      assert.deepEqual(yield* attentionOf(reopened), []);
    }),
  );

  it.effect("a reopened root un-settles and no longer settles as finished (row 15)", () =>
    Effect.gen(function* () {
      const orchestrator = yield* Orchestrator.OrchestratorV2;
      const root = ThreadId.make("attention-settled-root");
      yield* spawnChild({ parentThreadId: null, threadId: root });
      const setOutcome = (outcome: "done" | null) =>
        dispatch({
          type: "thread.outcome.set",
          commandId: CommandId.make(`settled-root-${outcome}`),
          threadId: root,
          createdAt,
          outcome,
        });
      yield* setOutcome("done");
      // Auto-settle settles a finished root at its outcome time.
      assert.isNotNull(
        (yield* loomSettleBlockers(yield* LoomStoreV2, [root])).get(root)?.finishedRootAt,
      );
      yield* orchestrator.dispatch({
        type: "thread.settle",
        commandId: CommandId.make("settled-root-settle"),
        threadId: root,
      });
      yield* setOutcome(null);
      const { thread } = yield* orchestrator.getThreadProjection(root);
      assert.isNull(thread.settledOverride);
      assert.isNull(thread.settledAt);
      assert.isNull(
        (yield* loomSettleBlockers(yield* LoomStoreV2, [root])).get(root)?.finishedRootAt,
      );
    }),
  );

  it.effect(
    "a composer message clears; an agent's forged humanAuthored is overwritten and clears nothing",
    () =>
      Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const composed = yield* child("composed");
        yield* raise(composed);
        yield* message(composed, { createdBy: "user", creationSource: "web" });
        assert.deepEqual(yield* attentionOf(composed), []);

        const forged = yield* child("forged");
        yield* raise(forged);
        const messageId = MessageId.make("message:attention:forged");
        yield* message(forged, { loom: { humanAuthored: true }, messageId });
        assert.deepEqual(yield* attentionOf(forged), ["needs_guidance"]);
        const stored = (yield* orchestrator.getThreadProjection(forged)).messages.find(
          (entry) => entry.id === messageId,
        )!;
        assert.isFalse(stored.loom?.humanAuthored);
      }),
  );

  it.effect(
    "an upstream limit-resume (createdBy user + continuation) keeps the hold and no-ops on a done thread",
    () =>
      Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const limitResume = (threadId: ThreadId) =>
          message(threadId, {
            createdBy: "user",
            creationSource: "web",
            dispatchMode: { type: "start_immediately" },
            usageLimitContinuationOfRunId: RunId.make(`run:${threadId}:limited`),
            usageLimitRecoveryRequestId: CommandId.make(`limit:${threadId}`),
          });
        const holding = yield* child("limit-holding");
        yield* raise(holding);
        const accepted = yield* limitResume(holding);
        assert.deepEqual(
          accepted.storedEvents.map((stored) => stored.event.type),
          ["thread.metadata-updated"],
        );
        assert.deepEqual(yield* attentionOf(holding), ["needs_guidance"]);

        const done = yield* child("limit-done");
        yield* dispatch({
          type: "thread.outcome.set",
          commandId: CommandId.make("limit-done"),
          threadId: done,
          createdAt,
          outcome: "done",
        });
        const noOp = yield* limitResume(done);
        assert.deepEqual(
          noOp.storedEvents.map((stored) => stored.event.type),
          ["thread.metadata-updated"],
        );
        assert.deepEqual((yield* orchestrator.getThreadProjection(done)).runs, []);
      }),
  );

  it.effect(
    "rule 0: a restart continuation upstream would accept is vetoed on a done Loom thread",
    () =>
      Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const cutTurn = Effect.fn("test.cutTurn")(function* (threadId: ThreadId) {
          yield* seedRunningRun({ threadId });
          const run = (yield* orchestrator.getThreadProjection(threadId)).runs[0]!;
          yield* writeEvents([
            {
              id: EventId.make(`event:test-cut:${threadId}`),
              type: "run.updated",
              threadId,
              runId: run.id,
              occurredAt: yield* DateTime.now,
              payload: { ...run, status: "cancelled", completedAt: yield* DateTime.now },
            },
          ]);
          return yield* message(threadId, {
            dispatchMode: { type: "start_immediately" },
            restartContinuationOfRunId: seededRunIds(threadId).runId,
          });
        });

        const done = yield* child("restart-done");
        yield* dispatch({
          type: "thread.outcome.set",
          commandId: CommandId.make("restart-done"),
          threadId: done,
          createdAt,
          outcome: "done",
        });
        const vetoed = yield* cutTurn(done);
        assert.deepEqual(
          vetoed.storedEvents.map((stored) => stored.event.type),
          ["thread.metadata-updated"],
        );
        assert.equal((yield* orchestrator.getThreadProjection(done)).runs.length, 1);

        const live = yield* child("restart-live");
        yield* cutTurn(live);
        assert.equal((yield* orchestrator.getThreadProjection(live)).runs.length, 2);

        // A held thread runs correction rounds, so a cut one is continued; a stuck one is not.
        const held = yield* child("restart-held");
        yield* raise(held, "awaiting_acceptance");
        yield* cutTurn(held);
        assert.equal((yield* orchestrator.getThreadProjection(held)).runs.length, 2);
        const stuck = yield* child("restart-stuck");
        yield* raise(stuck, "needs_guidance");
        yield* cutTurn(stuck);
        assert.equal((yield* orchestrator.getThreadProjection(stuck)).runs.length, 1);
      }),
  );
  it.effect(
    "DL-245: a scheduled-task fire into a held, flagged thread keeps the hold, stays held, and starts as `other`",
    () =>
      Effect.gen(function* () {
        const scheduled = ThreadId.make("attention-scheduled");
        yield* spawnChild({
          parentThreadId: parent,
          threadId: scheduled,
          graphKey: "scheduled",
          held: true,
        });
        yield* raise(scheduled);
        const fired = yield* message(scheduled, {
          createdBy: "user",
          creationSource: "web",
          scheduledTaskId: ScheduledTaskId.make("scheduled-task:nightly"),
        });
        const row = (yield* (yield* LoomStoreV2).getWorkstream(scheduled))!;
        assert.deepEqual(row.attention, ["needs_guidance"]);
        assert.isTrue(row.held);
        const kickoff = fired.storedEvents.find(
          (stored) => stored.event.type === "thread.kickoff-recorded",
        )?.event;
        assert.equal(
          kickoff?.type === "thread.kickoff-recorded" && kickoff.payload.origin,
          "other",
        );
      }),
  );

  it.effect(
    "a person's stop raises needs_guidance on run.interrupt and thread.stop; an agent's, a cascade's and one with nothing to stop do not",
    () =>
      Effect.gen(function* () {
        // A stop that names its run (an older client).
        const interrupted = yield* child("stop-interrupt");
        yield* seedRunningRun({ threadId: interrupted, live: true });
        yield* dispatch({
          type: "run.interrupt",
          commandId: CommandId.make("stop-interrupt"),
          threadId: interrupted,
          runId: seededRunIds(interrupted).runId,
          holdQueue: true,
        });
        assert.deepEqual(yield* attentionOf(interrupted), ["needs_guidance"]);

        const stop = (threadId: ThreadId, options: { readonly stopDelegatedTasks?: false } = {}) =>
          dispatch({
            type: "thread.stop",
            commandId: CommandId.make(`stop:${threadId}`),
            threadId,
            ...options,
          });
        // The web and mobile Stop.
        const stopped = yield* child("stop-thread");
        yield* seedRunningRun({ threadId: stopped, live: true });
        yield* stop(stopped);
        assert.deepEqual(yield* attentionOf(stopped), ["needs_guidance"]);

        // The MCP stops and the delegated-task cascade walk the tree themselves.
        const walked = yield* child("stop-thread-walked");
        yield* seedRunningRun({ threadId: walked, live: true });
        const { storedEvents } = yield* stop(walked, { stopDelegatedTasks: false });
        assert.isNotEmpty(storedEvents);
        assert.deepEqual(yield* attentionOf(walked), []);

        // Nothing to stop: a thread that never ran, and one whose turn has ended.
        const unstarted = yield* child("stop-thread-unstarted");
        assert.deepEqual((yield* stop(unstarted)).storedEvents, []);
        assert.deepEqual(yield* attentionOf(unstarted), []);
        const idle = yield* child("stop-thread-idle");
        yield* seedRunningRun({ threadId: idle, live: true });
        yield* completeSeededRun({ threadId: idle });
        yield* stop(idle);
        assert.deepEqual(yield* attentionOf(idle), []);
      }),
  );

  it.effect("a finished root takes no flag until a later turn makes it live again", () =>
    Effect.gen(function* () {
      const finishedRoot = Effect.fn("test.finishedRoot")(function* (name: string) {
        const threadId = ThreadId.make(`attention-${name}`);
        yield* seedThread({ threadId, role: "orchestrator" });
        yield* dispatch({
          type: "thread.outcome.set",
          commandId: CommandId.make(`finish:${threadId}`),
          threadId,
          createdAt,
          outcome: "done",
        });
        return threadId;
      });
      const stop = (threadId: ThreadId) =>
        dispatch({
          type: "run.interrupt",
          commandId: CommandId.make(`stop:${threadId}`),
          threadId,
          runId: seededRunIds(threadId).runId,
          holdQueue: true,
        });

      const asking = yield* finishedRoot("asks-later");
      assert.include(String((yield* Effect.flip(raise(asking))).cause), "is done");
      const marking = yield* finishedRoot("stopped-in-its-turn");
      yield* seedRunningRun({ threadId: marking, live: true });
      yield* stop(marking);
      assert.deepEqual(yield* attentionOf(marking), []);

      const stopped = yield* finishedRoot("stopped-later");
      yield* TestClock.adjust("1 minute");
      yield* message(asking, { creationSource: "mcp" });
      yield* dispatch({
        type: "thread.attention.raise",
        commandId: CommandId.make("raise-after-a-later-turn"),
        threadId: asking,
        createdAt,
        reason: "needs_guidance",
      });
      assert.deepEqual(yield* attentionOf(asking), ["needs_guidance"]);
      yield* seedRunningRun({ threadId: stopped, live: true });
      yield* stop(stopped);
      assert.deepEqual(yield* attentionOf(stopped), ["needs_guidance"]);
      assert.equal((yield* (yield* LoomStoreV2).getWorkstream(stopped))!.outcome, "done");
    }),
  );
});
