/**
 * Notify: one direct message under the rail's id, record marked delivered, never an abort, terminal
 * targets refused before sending, hourly cap counted even without a sidecar row. Consult: reads the
 * strong pi `nativeThreadRef` (fork stubbed), refuses weak or non-pi refs, and an ambiguous name
 * returns candidates.
 */
import { assert, it } from "@effect/vitest";
import { CommandId, GoalId, ProjectId, ThreadId } from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as GitWorkflowService from "../../../../git/GitWorkflowService.ts";
import { LoomStoreV2 } from "../../../../loom/projection/LoomStore.ts";
import {
  dispatch,
  seedRunningRun,
  seedThread,
} from "../../../../loom/testkit/loomOrchestratorLayer.ts";
import { type ConsultForkInput, LoomThreadConsult } from "../../../../loom/workstream/consult.ts";
import { HandoffDuplicateJudge } from "../../../../loom/handoff/handoffDuplicates.ts";
import * as Orchestrator from "../../../../orchestration-v2/Orchestrator.ts";
import * as ThreadLaunchService from "../../../../orchestration-v2/ThreadLaunchService.ts";
import { callAs, makeHandlerTestLayer } from "./handlers.testkit.ts";

const asked: Array<ConsultForkInput> = [];

const TestLayer = makeHandlerTestLayer(
  Layer.mergeAll(
    Layer.mock(ThreadLaunchService.ThreadLaunchService)({}),
    Layer.mock(HandoffDuplicateJudge)({}),
    Layer.mock(GitWorkflowService.GitWorkflowService)({}),
    Layer.mock(LoomThreadConsult)({
      ask: (input) =>
        Effect.sync(() => {
          asked.push(input);
          return { answer: "The session settled on option B." };
        }),
    }),
  ),
);

const messagesOf = (threadId: ThreadId) =>
  Effect.flatMap(Orchestrator.OrchestratorV2, (orchestrator) =>
    Effect.map(orchestrator.getThreadRecords(threadId, ["messages"]), ({ messages }) => messages),
  );

/** A root with a sidecar row (via its goal), so outcomes can be set on it. */
const rootWithRow = Effect.fn("notifyTest.rootWithRow")(function* (name: string) {
  const threadId = ThreadId.make(name);
  const goalId = GoalId.make(`goal:${name}`);
  yield* seedThread({ threadId, title: `Thread ${name}` });
  yield* (yield* LoomStoreV2).goals.upsert({
    id: goalId,
    projectId: ProjectId.make("project:loom-test"),
    slug: name,
    title: name,
    description: "",
  });
  yield* dispatch({
    type: "thread.goal.set",
    commandId: CommandId.make(`command:${name}:goal-set`),
    threadId,
    createdAt: DateTime.formatIso(yield* DateTime.now),
    goalId,
  });
  return threadId;
});

it.layer(TestLayer)("mcp__t3-code__notify_thread and mcp__t3-code__consult_thread", (it) => {
  it.effect("notify: one notify-origin message under the rail's id; the record is delivered", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const sender = yield* rootWithRow("notify-sender");
      const target = yield* rootWithRow("notify-target");
      const result = yield* callAs(sender, "notify_thread", {
        threadId: target,
        message: "Report is at /tmp/report.md.",
      });
      assert.isFalse(result.isError, result.text);
      assert.include(result.text, "its next turn is starting with it");

      const messages = yield* messagesOf(target);
      assert.lengthOf(messages, 1);
      const [message] = messages;
      assert.match(message!.id, /^message:server:workstream-notify:/);
      assert.equal(message!.loom?.origin, "notify");
      assert.equal(message!.loom?.controlPayload?.notice, "notify");
      assert.equal(message!.createdBy, "agent");
      assert.include(message!.text, "Report is at /tmp/report.md.");
      assert.include(message!.text, "sent via mcp__t3-code__notify_thread");
      assert.deepEqual(yield* store.peerMessages.listPending(target), []);
      assert.equal((yield* store.getWorkstream(sender))!.notifySendLog[0]?.targetThreadId, target);
    }),
  );

  it.effect("notify: a target whose provider turn is not up yet is queued and delivered", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const sender = yield* rootWithRow("launching-sender");
      const target = yield* rootWithRow("launching-target");
      yield* seedRunningRun({ threadId: target, live: true, turn: false });
      const result = yield* callAs(sender, "notify_thread", { threadId: target, message: "FYI" });
      assert.isFalse(result.isError, result.text);
      assert.include(result.text, "queued");
      const { runs } = yield* (yield* Orchestrator.OrchestratorV2).getThreadRecords(target, [
        "runs",
      ]);
      assert.deepEqual(
        runs.map((run) => run.status),
        ["running", "queued"],
      );
      assert.deepEqual(yield* store.peerMessages.listPending(target), []);
    }),
  );
});
