/**
 * A side chat that cannot fork its parent's native session starts from bounded history, whose
 * hand-off names the parent: that thread's session is where a Loom agent recovers omitted items.
 */
import { assert, it } from "@effect/vitest";
import { CommandId, EventId, MessageId, ThreadId } from "@t3tools/contracts/baseSchemas";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";

import {
  completeSeededRun,
  dispatch,
  LoomOrchestratorTestLayer,
  seedRunningRun,
  seedThread,
  writeEvents,
} from "../loom/testkit/loomOrchestratorLayer.ts";
import * as Orchestrator from "./Orchestrator.ts";

it.layer(LoomOrchestratorTestLayer)("Loom side chats", (it) => {
  it.effect.each([{ sideChat: true }, { sideChat: false }])(
    "a portable fork names its parent for omitted items only in a side chat ($sideChat)",
    ({ sideChat }) =>
      Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const parent = ThreadId.make(`portable-parent-${sideChat}`);
        const fork = ThreadId.make(`portable-fork-${sideChat}`);
        yield* seedThread({ threadId: parent });
        const { runId } = yield* seedRunningRun({ threadId: parent });
        yield* completeSeededRun({ threadId: parent });
        // Without a native session reference the fork can only carry history as text.
        const [providerThread] = (yield* orchestrator.getThreadProjection(parent)).providerThreads;
        yield* writeEvents([
          {
            id: EventId.make(`event:no-native-session:${parent}`),
            type: "provider-thread.updated",
            threadId: parent,
            occurredAt: yield* DateTime.now,
            payload: { ...providerThread!, nativeThreadRef: null },
          },
        ]);
        yield* dispatch({
          type: "thread.fork",
          commandId: CommandId.make(`fork:${fork}`),
          sourceThreadId: parent,
          targetThreadId: fork,
          sourcePoint: { type: "run", runId },
          ...(sideChat ? { sideChat: true } : {}),
          createdBy: "user",
          creationSource: "web",
        });
        yield* dispatch({
          type: "message.dispatch",
          commandId: CommandId.make(`send:${fork}`),
          threadId: fork,
          messageId: MessageId.make(`message:${fork}`),
          text: "What did you find?",
          attachments: [],
          dispatchMode: { type: "start_immediately" },
          createdBy: "user",
          creationSource: "web",
        });

        const { contextHandoffs } = yield* orchestrator.getThreadRecords(fork, ["contextHandoffs"]);
        const coverage = contextHandoffs.find(
          (handoff) => handoff.strategy === "full_thread_summary",
        )?.history?.coverage;
        assert.isDefined(coverage);
        assert.equal(
          coverage!.includes(`by asking thread ${parent} with mcp__t3-code__consult_thread`),
          sideChat,
        );
      }),
  );
});
