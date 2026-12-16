/**
 * thread.spawn / thread.scaffold on the real engine (plan §2, D5–D7, DL-223):
 * the parent is the lock, a row-less parent gains its sidecar, graph keys are
 * unique per parent across archived and deleted children, cycles are refused
 * all-or-nothing, and the child's V2 row is an explicit field list.
 */
import { assert, it } from "@effect/vitest";
import { CommandId, MessageId, type OrchestrationV2AppThread, ThreadId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";

import { LoomStoreV2 } from "../loom/projection/LoomStore.ts";
import {
  dispatch,
  LoomOrchestratorTestLayer,
  seedThread,
  spawnChild,
  testModelSelection,
} from "../loom/testkit/loomOrchestratorLayer.ts";

const causeOf = (error: { readonly _tag: string }) =>
  error._tag === "OrchestratorDispatchError"
    ? String((error as { cause?: unknown }).cause)
    : error._tag;

it.layer(LoomOrchestratorTestLayer)("Loom spawn and scaffold", (it) => {
  it.effect(
    "scaffold is all-or-nothing: a cycle creates nothing; a valid graph creates every node",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const parent = ThreadId.make("scaffold-parent");
        yield* seedThread({ threadId: parent });
        const node = (key: string, blockedBy: ReadonlyArray<string> = []) => ({
          threadId: ThreadId.make(`scaffold-${key}`),
          graphKey: key,
          role: "coder",
          title: `Node ${key}`,
          purpose: null,
          blockedBy: blockedBy.map((dep) => ThreadId.make(`scaffold-${dep}`)),
          modelSelection: testModelSelection,
        });
        const scaffold = (commandId: string, nodes: ReadonlyArray<ReturnType<typeof node>>) =>
          dispatch({
            type: "thread.scaffold",
            commandId: CommandId.make(commandId),
            threadId: parent,
            createdAt: "2026-01-01T00:00:00.000Z",
            held: true,
            nodes,
          });

        const cyclic = yield* Effect.flip(
          scaffold("scaffold-cycle", [node("a", ["b"]), node("b", ["a"])]),
        );
        assert.include(causeOf(cyclic), "cycle");
        assert.deepEqual(yield* store.listChildren(parent), []);

        yield* scaffold("scaffold-ok", [node("x"), node("y", ["x"])]);
        const children = yield* store.listChildren(parent);
        assert.deepEqual(
          children.map((row) => [row.graphKey, row.held, row.blockedBy]).toSorted(),
          [
            ["x", true, []],
            ["y", true, [ThreadId.make("scaffold-x")]],
          ],
        );

        const provider = yield* Effect.flip(
          dispatch({
            type: "thread.spawn",
            commandId: CommandId.make("spawn-provider"),
            threadId: ThreadId.make("scaffold-provider"),
            createdAt: "2026-01-01T00:00:00.000Z",
            createdBy: "agent",
            creationSource: "provider",
            parentThreadId: parent,
            projectId: (yield* store.getWorkstream(parent))!.projectId,
            title: "Provider child",
            modelSelection: testModelSelection,
            runtimeMode: "full-access",
            interactionMode: "default",
            branch: null,
            worktreePath: null,
            role: null,
            purpose: null,
            goalId: null,
          }),
        );
        assert.include(causeOf(provider), "MCP layer or the server");
      }),
  );

  it.effect(
    "an isolated child is created without its parent's checkout and runs nothing before its own exists",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const parent = ThreadId.make("isolated-spawn-parent");
        const child = ThreadId.make("isolated-spawn-child");
        yield* seedThread({ threadId: parent });
        const result = yield* spawnChild({
          parentThreadId: parent,
          threadId: child,
          isolation: "worktree",
          branch: "t3/parent-branch",
          worktreePath: "/worktrees/parent",
        });
        const created = result.storedEvents.find(
          (stored) => stored.event.type === "thread.created",
        )!.event.payload as OrchestrationV2AppThread;
        assert.isNull(created.branch);
        assert.isNull(created.worktreePath);
        assert.equal((yield* store.getWorkstream(child))?.isolation, "worktree");

        const message = (id: string, createdBy: "user" | "agent") =>
          dispatch({
            type: "message.dispatch",
            commandId: CommandId.make(id),
            threadId: child,
            messageId: MessageId.make(`message:${id}`),
            text: "Start now.",
            attachments: [],
            createdBy,
            creationSource: createdBy === "user" ? "web" : "server",
            dispatchMode: { type: "queue_after_active" },
          }).pipe(Effect.flip);
        assert.include(
          causeOf(yield* message("command:isolated-human", "user")),
          "has not launched yet",
        );
        assert.equal(
          (yield* message("server:isolated-wake", "agent"))._tag,
          "LoomDispatchDeferredError",
        );
        assert.isNull((yield* store.getWorkstream(child))?.kickoffAt);
      }),
  );
});
