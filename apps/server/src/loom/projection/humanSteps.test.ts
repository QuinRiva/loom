/**
 * The steps a finished root leaves the human, from the submit that lists them to the item clients
 * are sent, on the real orchestrator, projector and broadcast reactor.
 */
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { CommandId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LoomHumanStep, LoomHumanStepState } from "@t3tools/contracts/orchestrationV2.loom";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as SqlClient from "effect/sql/SqlClient";
import * as TestClock from "effect/testing/TestClock";

import * as ProjectionReplay from "../../../testkit/ProjectionReplay.ts";
import * as ServerConfig from "../../config.ts";
import * as McpSessionRegistryTestkit from "../../mcp/McpSessionRegistry.testkit.ts";
import * as EventSink from "../../orchestration-v2/EventSink.ts";
import * as EventStore from "../../orchestration-v2/EventStore.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import * as ProjectionStore from "../../orchestration-v2/ProjectionStore.ts";
import * as ServerSettings from "../../serverSettings.ts";
import {
  completeSeededRun,
  dispatch,
  LoomOrchestratorTestLayer,
  seedRunningRun,
  seedThread,
  spawnChild,
} from "../testkit/loomOrchestratorLayer.ts";
import * as LoomThreadConsult from "../workstream/consult.ts";
import * as LoomCacheBroadcast from "./LoomCacheBroadcast.ts";
import * as LoomGoalBroadcast from "./LoomGoalBroadcast.ts";
import { LoomStoreV2 } from "./LoomStore.ts";

const TestLayer = Layer.mergeAll(
  LoomGoalBroadcast.layerWithReactor,
  LoomThreadConsult.layer.pipe(
    Layer.provide(McpSessionRegistryTestkit.layer),
    Layer.provide(ServerSettings.layerTest()),
    Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-human-steps-" })),
    Layer.provide(NodeServices.layer),
  ),
  LoomCacheBroadcast.layer,
).pipe(Layer.provideMerge(LoomOrchestratorTestLayer));

const createdAt = "2026-01-01T00:00:00.000Z";
const tick = TestClock.adjust("1 second");
let counter = 0;
const commandId = () => CommandId.make(`human-steps:${++counter}`);

const seedRoot = (id: string) =>
  seedThread({ threadId: ThreadId.make(id), title: `Title ${id}`, role: "orchestrator" }).pipe(
    Effect.map(({ threadId }) => threadId),
  );

const submit = (threadId: ThreadId, humanSteps: ReadonlyArray<string>, outcome?: string) =>
  dispatch({
    type: "thread.work.submit",
    commandId: commandId(),
    threadId,
    createdAt,
    reportPath: `/reports/${threadId}.md`,
    humanSteps,
    ...(outcome === undefined ? {} : { outcome }),
  });

const setStep = (step: Pick<LoomHumanStep, "stepId" | "threadId">, state: LoomHumanStepState) =>
  dispatch({
    type: "thread.human-step.set",
    commandId: commandId(),
    threadId: step.threadId,
    createdAt,
    stepId: step.stepId,
    state,
  });

/** The mark undone, so the root can submit again in the same turn. */
const clearMark = (threadId: ThreadId) =>
  dispatch({
    type: "thread.outcome.set",
    commandId: commandId(),
    threadId,
    createdAt,
    outcome: null,
  });

const causeOf = (error: { readonly _tag: string }) => String((error as { cause?: unknown }).cause);
const stepsOf = (threadId: ThreadId) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    return yield* sql<{ readonly text: string; readonly state: string }>`
      SELECT text, state FROM loom_human_steps WHERE thread_id = ${threadId} ORDER BY rowid`;
  });

/** Everything a client or a sweep reads about the thread itself. */
const threadState = Effect.fnUntraced(function* (threadId: ThreadId) {
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  return {
    sidecar: yield* (yield* LoomStoreV2).getWorkstream(threadId),
    shell: yield* orchestrator.getThreadShell(threadId),
    runs: (yield* orchestrator.getThreadRecords(threadId, ["runs"])).runs,
  };
});

it.layer(TestLayer)("steps left for the human", (it) => {
  it.effect("a completing submit lists its steps with the outcome, in one commit", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = yield* seedRoot("steps-list");
      const { storedEvents } = yield* submit(root, ["Run the installer.", "Press the button."]);
      assert.deepEqual(
        storedEvents.map(({ event }) => event.type),
        [
          "thread.report-set",
          "thread.outcome-recorded",
          "thread.human-steps-listed",
          "thread.outcome-set",
        ],
      );
      const listed = storedEvents.find(({ event }) => event.type === "thread.human-steps-listed")!;
      const steps = yield* store.humanSteps.openForThread(root);
      const { projectId } = (yield* store.getWorkstream(root))!;
      assert.deepEqual(
        steps.map(({ listedAt: _, stateAt: __, ...step }) => step),
        ["Run the installer.", "Press the button."].map((text, position) => ({
          stepId: `${listed.event.id}:${position}`,
          threadId: root,
          projectId,
          threadTitle: "Title steps-list",
          text,
          state: "open",
        })),
      );
    }),
  );

  it.effect("an entry still open is not recorded again; one ticked off is new", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = yield* seedRoot("steps-restate");
      const listedIn = (result: Effect.Success<ReturnType<typeof submit>>) =>
        result.storedEvents.flatMap(({ event }) =>
          event.type === "thread.human-steps-listed" ? [event.payload.steps] : [],
        );
      yield* submit(root, ["Run a", "Run b"]);
      yield* clearMark(root);
      assert.deepEqual(listedIn(yield* submit(root, ["Run  a", "Run c", "Run c"])), [["Run c"]]);
      yield* clearMark(root);
      assert.deepEqual(listedIn(yield* submit(root, ["Run a"])), []);

      const [a] = yield* store.humanSteps.openForThread(root);
      yield* setStep(a!, "done");
      yield* clearMark(root);
      assert.deepEqual(listedIn(yield* submit(root, ["Run a"])), [["Run a"]]);
      assert.deepEqual(yield* stepsOf(root), [
        { text: "Run a", state: "done" },
        { text: "Run b", state: "open" },
        { text: "Run c", state: "open" },
        { text: "Run a", state: "open" },
      ]);
    }),
  );

  it.effect("the arm refuses steps from a child and from a root that stays open", () =>
    Effect.gen(function* () {
      const root = yield* seedRoot("steps-refused");
      const child = ThreadId.make("steps-refused-child");
      yield* spawnChild({ parentThreadId: root, threadId: child });
      assert.include(causeOf(yield* Effect.flip(submit(child, ["Do it"]))), "has a parent");
      assert.include(
        causeOf(yield* Effect.flip(submit(root, ["Do it"], "needs_human"))),
        "keeps the thread open",
      );
      assert.isNull((yield* (yield* LoomStoreV2).getWorkstream(root))!.outcome);
      assert.deepEqual([...(yield* stepsOf(root)), ...(yield* stepsOf(child))], []);
    }),
  );

  it.effect.each([
    { name: "settled", close: { type: "thread.settle" } },
    { name: "archived", close: { type: "thread.archive" } },
  ] as const)(
    "the human changes a step of a thread $name, and nothing about the thread",
    ({ name, close }) =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const root = yield* seedRoot(`steps-${name}`);
        yield* seedRunningRun({ threadId: root });
        yield* submit(root, ["Run a"]);
        yield* completeSeededRun({ threadId: root });
        yield* tick;
        yield* dispatch({ ...close, commandId: commandId(), threadId: root });
        const [step] = yield* store.humanSteps.openForThread(root);
        assert.equal(step?.text, "Run a");
        const before = yield* threadState(root);
        assert.equal(before.sidecar?.outcome, "done");

        for (const state of ["done", "open", "dismissed", "open"] as const) {
          yield* TestClock.adjust("1 hour");
          const { storedEvents } = yield* setStep(step!, state);
          assert.deepEqual(
            storedEvents.map(({ event }) => event.type),
            ["thread.human-step-set"],
          );
          assert.deepInclude(yield* store.humanSteps.get(step!.stepId), { state });
          assert.deepEqual(yield* threadState(root), before);
        }
        assert.lengthOf((yield* setStep(step!, "open")).storedEvents, 0);
      }),
  );

  it.effect("a step changes only through the thread that left it", () =>
    Effect.gen(function* () {
      const root = yield* seedRoot("steps-owner");
      const other = yield* seedRoot("steps-other");
      yield* submit(root, ["Run a"]);
      const [step] = yield* (yield* LoomStoreV2).humanSteps.openForThread(root);
      const wrong = setStep({ stepId: step!.stepId, threadId: other }, "done");
      assert.include(causeOf(yield* Effect.flip(wrong)), "is not on the list");
      assert.deepEqual(yield* stepsOf(root), [{ text: "Run a", state: "open" }]);
    }),
  );

  it.effect("unarchiving keeps the steps, a rename reaches them, deleting removes them", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = yield* seedRoot("steps-lifecycle");
      yield* submit(root, ["Run a", "Run b"]);
      const [a] = yield* store.humanSteps.openForThread(root);
      yield* setStep(a!, "done");
      const kept = [
        { text: "Run a", state: "done" },
        { text: "Run b", state: "open" },
      ];
      yield* dispatch({ type: "thread.archive", commandId: commandId(), threadId: root });
      yield* dispatch({ type: "thread.unarchive", commandId: commandId(), threadId: root });
      assert.deepEqual(yield* stepsOf(root), kept);

      yield* dispatch({
        type: "thread.metadata.update",
        commandId: commandId(),
        threadId: root,
        title: "Renamed",
      });
      assert.equal((yield* store.humanSteps.openForThread(root))[0]?.threadTitle, "Renamed");

      yield* dispatch({ type: "thread.delete", commandId: commandId(), threadId: root });
      assert.deepEqual(yield* stepsOf(root), []);
    }),
  );

  it.effect("closed steps are read the last closed first, up to the limit", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = yield* seedRoot("steps-closed");
      yield* submit(root, ["Run a", "Run b", "Run c"]);
      const [a, b] = yield* store.humanSteps.openForThread(root);
      yield* tick;
      yield* setStep(b!, "dismissed");
      yield* tick;
      yield* setStep(a!, "done");
      const closed = yield* store.humanSteps.listClosed(500);
      assert.deepEqual(
        closed.filter((step) => step.threadId === root).map(({ text, state }) => [text, state]),
        [
          ["Run a", "done"],
          ["Run b", "dismissed"],
        ],
      );
      assert.lengthOf(yield* store.humanSteps.listClosed(1), 1);
    }),
  );

  it.effect("a subscriber that asks is sent the whole list first, then again on each change", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = yield* seedRoot("steps-stream");
      const gone = yield* seedRoot("steps-stream-gone");
      yield* submit(root, ["Run a"]);
      yield* submit(gone, ["Run gone"]);
      const cursor = yield* (yield* EventSink.EventSinkV2).latestSequence();
      // Deleted with no subscriber attached: a client that held the step hears of it only by its absence.
      yield* dispatch({ type: "thread.delete", commandId: commandId(), threadId: gone });

      const own = new Set([root, gone]);
      const subscribe = Effect.fnUntraced(function* (afterSequence?: number) {
        const { items } = yield* LoomGoalBroadcast.loomShellGoals({
          loom: true,
          humanSteps: true,
          ...(afterSequence === undefined ? {} : { afterSequence }),
        });
        const queue = yield* Queue.unbounded<ReadonlyArray<string>>();
        yield* items.pipe(
          Stream.runForEach((item) =>
            item.kind !== "human-steps.open"
              ? Effect.void
              : Queue.offer(
                  queue,
                  item.steps
                    .filter((step) => own.has(step.threadId))
                    .map((step) => `${step.threadTitle}: ${step.text}`),
                ),
          ),
          Effect.forkScoped,
        );
        return queue;
      });
      const fresh = yield* subscribe();
      const resumed = yield* subscribe(cursor);
      const stale = yield* subscribe(0);
      /** Items may repeat a state (one is sent per change); wait for the one named. */
      const until = (queue: typeof fresh, expected: ReadonlyArray<string>) =>
        Queue.take(queue).pipe(
          Effect.repeat({ until: (steps) => steps.join("|") === expected.join("|") }),
        );
      for (const queue of [fresh, resumed, stale])
        assert.deepEqual(yield* Queue.take(queue), ["Title steps-stream: Run a"]);

      const [a] = yield* store.humanSteps.openForThread(root);
      yield* setStep(a!, "done");
      yield* until(fresh, []);
      yield* setStep(a!, "open");
      yield* until(fresh, ["Title steps-stream: Run a"]);
      yield* clearMark(root);
      yield* submit(root, ["Run b"]);
      yield* until(fresh, ["Title steps-stream: Run a", "Title steps-stream: Run b"]);
      yield* dispatch({
        type: "thread.metadata.update",
        commandId: commandId(),
        threadId: root,
        title: "New",
      });
      yield* until(fresh, ["New: Run a", "New: Run b"]);
      yield* dispatch({ type: "thread.delete", commandId: commandId(), threadId: root });
      yield* until(fresh, []);
      yield* until(resumed, []);
    }).pipe(Effect.scoped),
  );

  it.effect("a subscriber that does not ask is sent no step", () =>
    Effect.gen(function* () {
      const broadcast = yield* LoomGoalBroadcast.LoomGoalBroadcast;
      const plain = yield* LoomGoalBroadcast.loomShellGoals({ loom: true });
      const marker = { kind: "goal.removed", goalId: "goal:marker" as never } as const;
      yield* broadcast.publish({ kind: "human-steps.open", steps: [] });
      yield* broadcast.publish(marker);
      const first = yield* Stream.runHead(plain.items);
      assert.deepEqual(first._tag === "Some" ? first.value : null, marker);
    }).pipe(Effect.scoped),
  );

  it.effect("replaying the whole log leaves the same steps, with the rows there or not", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const store = yield* LoomStoreV2;
      const replay = yield* ProjectionReplay.ProjectionReplay;
      const root = yield* seedRoot("steps-replay");
      yield* submit(root, ["Run a", "Run b"]);
      yield* clearMark(root);
      yield* submit(root, ["Run a", "Run c"]);
      const [a] = yield* store.humanSteps.openForThread(root);
      yield* tick;
      yield* setStep(a!, "done");
      const all = sql`SELECT * FROM loom_human_steps ORDER BY step_id`;
      const before = yield* all;
      assert.isNotEmpty(before);

      yield* replay.rebuild;
      assert.deepEqual(yield* all, before);
      yield* sql`DELETE FROM loom_human_steps`;
      yield* replay.rebuild;
      assert.deepEqual(yield* all, before);
      assert.deepEqual(yield* stepsOf(root), [
        { text: "Run a", state: "done" },
        { text: "Run b", state: "open" },
        { text: "Run c", state: "open" },
      ]);
    }).pipe(
      Effect.provide(
        ProjectionReplay.layer.pipe(
          Layer.provide(Layer.merge(EventStore.layer, ProjectionStore.layer)),
          Layer.provide(NodeCrypto.layerDigest),
        ),
      ),
    ),
  );
});
