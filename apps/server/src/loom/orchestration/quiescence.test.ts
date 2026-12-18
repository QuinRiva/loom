/**
 * t-quiescence (plan §6, §7; DL-194): the reserved `quiescent` outcome routes a
 * quiet child to its orchestrator, and `quiescenceCandidate` reads a real
 * thread's shell, runs and latest user message.
 */
import { assert, it } from "@effect/vitest";
import { CommandId, EventId, MessageId, RunId, ThreadId } from "@t3tools/contracts";
import type { OrchestrationV2Run } from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";

import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import { LoomStoreV2 } from "../projection/LoomStore.ts";
import {
  completeSeededRun,
  dispatch,
  LoomOrchestratorTestLayer,
  loomEvent,
  seededRunIds,
  seedRunningRun,
  seedThread,
  spawnChild,
  writeEvents,
} from "../testkit/loomOrchestratorLayer.ts";
import { quiescenceCandidate } from "./quiescence.ts";
import { turnStartedByHuman } from "./turns.ts";

const createdAt = "2026-01-01T00:00:00.000Z";
const parent = ThreadId.make("quiet-parent");

/** The candidate inputs as the 3b rail reads them, `graceMs` after the last run ended. */
const candidateAfter = Effect.fn("test.candidateAfter")(function* (
  threadId: ThreadId,
  grace: { readonly controlStartedMs: number; readonly humanStartedMs: number | null },
) {
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const projection = yield* orchestrator.getThreadProjection(threadId);
  const ended = projection.runs.flatMap((run) =>
    run.completedAt === null ? [] : [run.completedAt],
  );
  return quiescenceCandidate({
    shell: (yield* orchestrator.getThreadShell(threadId))!,
    runs: projection.runs,
    userMessages: projection.messages.filter((message) => message.role === "user"),
    children: yield* (yield* LoomStoreV2).listChildren(threadId),
    now: DateTime.add(ended.at(-1) ?? (yield* DateTime.now), { seconds: 60 }),
    grace,
  });
});
const minute = { controlStartedMs: 60_000, humanStartedMs: null };

it.layer(LoomOrchestratorTestLayer)("Loom quiescence", (it) => {
  it.effect(
    "quiescenceCandidate: the grace restarts at a reopen (DL-680) and at a flag clear (DL-682)",
    () =>
      Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        yield* seedThread({ threadId: parent });
        const reopened = ThreadId.make("quiet-reopened");
        yield* spawnChild({ parentThreadId: parent, threadId: reopened, graphKey: "reopened" });
        yield* seedRunningRun({ threadId: reopened });
        yield* writeEvents([
          yield* loomEvent("thread.kickoff-recorded", reopened, {
            kickoffAt: createdAt,
            messageId: seededRunIds(reopened).messageId,
            origin: "kickoff",
          }),
        ]);
        yield* completeSeededRun({ threadId: reopened });
        const ended = (yield* orchestrator.getThreadProjection(reopened)).runs[0]!.completedAt!;
        // Cancelled, then reopened ten minutes after its last turn ended.
        const reopenedAt = DateTime.add(ended, { minutes: 10 });
        yield* writeEvents([
          yield* loomEvent(
            "thread.outcome-set",
            reopened,
            { outcome: "cancelled", cause: "set" },
            { occurredAt: DateTime.add(ended, { minutes: 1 }) },
          ),
          yield* loomEvent(
            "thread.outcome-set",
            reopened,
            { outcome: null, cause: "set" },
            { occurredAt: reopenedAt },
          ),
        ]);
        const projection = yield* orchestrator.getThreadProjection(reopened);
        const candidateAt = (now: DateTime.Utc) =>
          Effect.gen(function* () {
            return quiescenceCandidate({
              shell: (yield* orchestrator.getThreadShell(reopened))!,
              runs: projection.runs,
              userMessages: [],
              children: [],
              now,
              grace: minute,
            });
          });
        assert.isFalse(yield* candidateAt(DateTime.add(reopenedAt, { seconds: 30 })));
        assert.isTrue(yield* candidateAt(DateTime.add(reopenedAt, { seconds: 60 })));
        // A flag raised and cleared later (a human's board clear) restarts it again (DL-682).
        const clearedAt = DateTime.add(reopenedAt, { minutes: 5 });
        yield* writeEvents([
          yield* loomEvent("thread.attention-raised", reopened, { reason: "needs_guidance" }),
          yield* loomEvent("thread.attention-cleared", reopened, {}, { occurredAt: clearedAt }),
        ]);
        assert.isFalse(yield* candidateAt(DateTime.add(clearedAt, { seconds: 30 })));
        assert.isTrue(yield* candidateAt(DateTime.add(clearedAt, { seconds: 60 })));
      }),
  );

  it.effect(
    "quiescenceCandidate: the grace restarts when the last live child settles, so its wake wins",
    () =>
      Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const waiting = ThreadId.make("quiet-waiting");
        const last = ThreadId.make("quiet-waiting-child");
        yield* spawnChild({ parentThreadId: parent, threadId: waiting, graphKey: "waiting" });
        yield* spawnChild({ parentThreadId: waiting, threadId: last, graphKey: "last" });
        yield* seedRunningRun({ threadId: waiting });
        yield* writeEvents([
          yield* loomEvent("thread.kickoff-recorded", waiting, {
            kickoffAt: createdAt,
            messageId: seededRunIds(waiting).messageId,
            origin: "kickoff",
          }),
        ]);
        yield* completeSeededRun({ threadId: waiting });
        const ended = (yield* orchestrator.getThreadProjection(waiting)).runs[0]!.completedAt!;
        const candidateAt = (now: DateTime.Utc) =>
          Effect.gen(function* () {
            return quiescenceCandidate({
              shell: (yield* orchestrator.getThreadShell(waiting))!,
              runs: (yield* orchestrator.getThreadProjection(waiting)).runs,
              userMessages: [],
              children: yield* (yield* LoomStoreV2).listChildren(waiting),
              now,
              grace: minute,
            });
          });
        // Waiting on its child long past the grace: the live child exempts it.
        const settledAt = DateTime.add(ended, { minutes: 30 });
        assert.isFalse(yield* candidateAt(settledAt));
        // The child settles; the parent's wake is still on its way.
        yield* writeEvents([
          yield* loomEvent(
            "thread.outcome-set",
            last,
            { outcome: "done", cause: "set" },
            { occurredAt: settledAt },
          ),
        ]);
        assert.isFalse(yield* candidateAt(DateTime.add(settledAt, { seconds: 1 })));
        // A wake that never arrives: the backstop fires one grace later.
        assert.isTrue(yield* candidateAt(DateTime.add(settledAt, { seconds: 60 })));
      }),
  );

  it.effect("t-quiescence: false for a thread with a held queued run", () =>
    Effect.gen(function* () {
      const orchestrator = yield* Orchestrator.OrchestratorV2;
      const held = ThreadId.make("quiet-held");
      yield* spawnChild({ parentThreadId: parent, threadId: held, graphKey: "held" });
      yield* seedRunningRun({ threadId: held });
      yield* dispatch({
        type: "message.dispatch",
        commandId: CommandId.make("quiet-held-wake"),
        threadId: held,
        messageId: MessageId.make("message:quiet-held-wake"),
        text: "A message queued behind the turn",
        attachments: [],
        // A person's queued message: upstream releases a held agent or server message once a run completes.
        createdBy: "user",
        creationSource: "server",
        dispatchMode: { type: "queue_after_active" },
      });
      // Hold the queue as restart recovery would, then end the turn: nothing starts.
      const queued = (yield* orchestrator.getThreadProjection(held)).runs.find(
        (run) => run.status === "queued",
      )!;
      yield* writeEvents([
        {
          id: EventId.make("event:quiet-hold"),
          type: "run.updated",
          threadId: held,
          runId: queued.id,
          occurredAt: yield* DateTime.now,
          payload: { ...queued, queueHeld: true },
        },
      ]);
      yield* completeSeededRun({ threadId: held });
      yield* writeEvents([
        yield* loomEvent("thread.kickoff-recorded", held, {
          kickoffAt: createdAt,
          messageId: seededRunIds(held).messageId,
          origin: "kickoff",
        }),
      ]);
      assert.isFalse(yield* candidateAfter(held, minute));
      // The same thread without the held queue would qualify: the queue is the reason.
      const projection = yield* orchestrator.getThreadProjection(held);
      assert.isTrue(
        quiescenceCandidate({
          shell: (yield* orchestrator.getThreadShell(held))!,
          runs: projection.runs.filter((run) => run.status !== "queued"),
          userMessages: [],
          children: [],
          now: DateTime.add(yield* DateTime.now, { minutes: 1 }),
          grace: minute,
        }),
      );
    }),
  );

  it.effect(
    "quiescenceCandidate: a held child is watched only on a turn its parent started and no human joined",
    () =>
      Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const held = ThreadId.make("quiet-held-sendback");
        yield* spawnChild({ parentThreadId: parent, threadId: held, graphKey: "held-sendback" });
        const ids = yield* seedRunningRun({ threadId: held });
        yield* writeEvents([
          yield* loomEvent("thread.kickoff-recorded", held, {
            kickoffAt: createdAt,
            messageId: ids.messageId,
            origin: "kickoff",
          }),
        ]);
        yield* completeSeededRun({ threadId: held });
        yield* writeEvents([
          yield* loomEvent("thread.attention-raised", held, { reason: "awaiting_acceptance" }),
        ]);
        const runs = (yield* orchestrator.getThreadProjection(held)).runs;
        const starter = (loom: {
          readonly origin?: "orchestrator" | "control_notice";
          readonly humanAuthored?: boolean;
        }) => ({
          id: ids.messageId,
          runId: ids.runId,
          loom,
        });
        const steer = {
          id: MessageId.make("message:held-steer"),
          runId: ids.runId,
          loom: { humanAuthored: true },
        };
        const candidate = (
          userMessages: Parameters<typeof quiescenceCandidate>[0]["userMessages"],
        ) =>
          Effect.gen(function* () {
            return quiescenceCandidate({
              shell: (yield* orchestrator.getThreadShell(held))!,
              runs,
              userMessages,
              children: [],
              now: DateTime.add(runs[0]!.completedAt!, { days: 1 }),
              grace: minute,
            });
          });
        const parentPrompt = starter({ origin: "orchestrator" });
        assert.isTrue(yield* candidate([parentPrompt]));
        assert.isFalse(yield* candidate([parentPrompt, steer]));
        assert.isFalse(yield* candidate([starter({ humanAuthored: true })]));
        assert.isFalse(yield* candidate([starter({ origin: "control_notice" })]));
        // At rest after its own held hand-back: the hand-back stands.
        yield* dispatch({
          type: "thread.work.submit",
          commandId: CommandId.make("quiet-held-handback"),
          threadId: held,
          createdAt,
          reportPath: `/reports/${held}.md`,
          outcome: "awaiting_acceptance",
        });
        assert.isFalse(yield* candidate([parentPrompt]));
      }),
  );

  it.effect(
    "quiescenceCandidate: a human-led child is never a candidate, whoever started its turn and whatever the graces",
    () =>
      Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const candidates = Effect.fn("test.candidates")(function* (humanLed: boolean) {
          const threadId = ThreadId.make(`quiet-led-${humanLed}`);
          yield* spawnChild({
            parentThreadId: parent,
            threadId,
            graphKey: `led-${humanLed}`,
            humanLed,
          });
          const ids = yield* seedRunningRun({ threadId });
          yield* writeEvents([
            yield* loomEvent("thread.kickoff-recorded", threadId, {
              kickoffAt: createdAt,
              messageId: ids.messageId,
              origin: "kickoff",
            }),
          ]);
          yield* completeSeededRun({ threadId });
          const shell = (yield* orchestrator.getThreadShell(threadId))!;
          const runs = (yield* orchestrator.getThreadProjection(threadId)).runs;
          return (["kickoff", "orchestrator", "control_notice"] as const).map((origin) =>
            quiescenceCandidate({
              shell,
              runs,
              userMessages: [{ id: ids.messageId, runId: ids.runId, loom: { origin } }],
              children: [],
              now: DateTime.add(runs[0]!.completedAt!, { days: 2 }),
              grace: { controlStartedMs: 0, humanStartedMs: 0 },
            }),
          );
        });
        assert.deepEqual(yield* candidates(true), [false, false, false]);
        assert.deepEqual(yield* candidates(false), [true, true, true]);
      }),
  );
});

/** Runs started by these messages, in order, plus the user messages themselves (DL-482). */
const turns = (...starters: ReadonlyArray<{ readonly id: string; readonly human: boolean }>) => ({
  runs: starters.map(
    (starter, index) =>
      ({
        id: RunId.make(`run-${index + 1}`),
        ordinal: index + 1,
        status: "completed",
        userMessageId: MessageId.make(starter.id),
      }) satisfies Pick<OrchestrationV2Run, "id" | "ordinal" | "status" | "userMessageId">,
  ),
  messages: starters.map((starter, index) => ({
    id: MessageId.make(starter.id),
    runId: RunId.make(`run-${index + 1}`),
    loom: { humanAuthored: starter.human },
  })),
});

it("turnStartedByHuman: a continuation inherits who started the turn it continues (DL-482)", () => {
  const human = { id: "composer-1", human: true };
  const kickoff = { id: "message:server:workstream-kickoff:child", human: false };
  // Every continuation kind the smoke saw, or that resumes a turn the same way.
  const continuations = [
    "message:restart-continuation:run:thread:child:ordinal:1", // upstream restart recovery
    "message:server:loom:steer-redeliver:child:60e68b8e0a37c6e0", // 3b's stashed-steer redelivery
    "message:server:loom:reroute:child:run:thread:child:ordinal:1", // 3c's reroute resume
    "message:server:loom:reroute-back:child:1791278009512:run:thread:child:ordinal:2",
    "message:server:loom:limit-resume:child:run:thread:child:ordinal:1",
    "limit-resume:child:run:thread:child:ordinal:1", // upstream's usage-limit recovery
  ].map((id) => ({ id, human: false }));
  for (const continuation of continuations) {
    const afterHuman = turns(human, continuation);
    assert.isTrue(turnStartedByHuman(afterHuman.runs, afterHuman.messages), continuation.id);
    const afterKickoff = turns(kickoff, continuation);
    assert.isFalse(turnStartedByHuman(afterKickoff.runs, afterKickoff.messages), continuation.id);
  }
  // The smoke's step 17 chain: human turn → restart continuation → redelivered steer.
  const chain = turns(human, continuations[0]!, continuations[1]!);
  assert.isTrue(turnStartedByHuman(chain.runs, chain.messages));
  // A new control start after a human turn is control-started; a queued run started nothing.
  const notify = turns(human, { id: "message:server:workstream-notify:record", human: false });
  assert.isFalse(turnStartedByHuman(notify.runs, notify.messages));
  const queued = turns(human, kickoff);
  assert.isTrue(
    turnStartedByHuman(
      queued.runs.map((run) => (run.ordinal === 2 ? { ...run, status: "queued" as const } : run)),
      queued.messages,
    ),
  );
});
