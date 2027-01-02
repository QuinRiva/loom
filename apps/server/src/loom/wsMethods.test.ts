import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { GoalId, GoalTaskId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { LoomGoalTask } from "@t3tools/contracts/orchestrationV2.loom";
import { LOOM_WS_METHODS, type LoomGoalTaskEdit } from "@t3tools/contracts/rpc.loom";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";

import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ServerConfig from "../config.ts";
import { OrchestratorV2 } from "../orchestration-v2/Orchestrator.ts";
import { ProjectStoreV2 } from "../orchestration-v2/ProjectStore.ts";
import { WorkspaceFileSystem } from "../workspace/WorkspaceFileSystem.ts";
import * as LoomUsageLedger from "./economics/LoomUsageLedger.ts";
import * as LoomGoalBroadcast from "./projection/LoomGoalBroadcast.ts";
import * as LoomStore from "./projection/LoomStore.ts";
import { UsageLimitSources } from "../usage/UsageLimitSources.ts";
import { ReviewSnapshotService } from "./review/ReviewSnapshotService.ts";
import { ReviewAuthorship } from "./review/ReviewAuthorship.ts";
import { LoomDeploy } from "./deploy/LoomDeploy.ts";
import { LoomThreadConsult } from "./workstream/consult.ts";
import { LoomWsSession, makeLoomWsHandlers } from "./wsMethods.ts";

const TestLayer = Layer.mergeAll(
  LoomStore.layer,
  LoomGoalBroadcast.layer,
  LoomUsageLedger.layer,
  Layer.mock(LoomThreadConsult)({}),
  Layer.mock(UsageLimitSources)({}),
  Layer.mock(ReviewSnapshotService)({}),
  Layer.mock(ReviewAuthorship)({}),
  Layer.mock(LoomDeploy)({}),
  Layer.succeed(LoomWsSession, {} as never),
  // The drafter handlers capture the orchestrator; these tests never call them.
  Layer.succeed(OrchestratorV2, {} as never),
  Layer.mock(ProjectStoreV2)({}),
  Layer.mock(WorkspaceFileSystem)({}),
  ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-ws-" }),
).pipe(
  Layer.provideMerge(SqlitePersistence.layerMemory),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);
const goalId = GoalId.make("goal:ws");
const task = (id: string) => GoalTaskId.make(id);

const seedGoal = Effect.gen(function* () {
  const store = yield* LoomStore.LoomStoreV2;
  yield* store.goals.upsert({
    id: goalId,
    projectId: ProjectId.make("project:ws"),
    slug: "ws",
    title: "Goal",
    description: "",
  });
  yield* store.tasks.replaceTree(goalId, [
    { id: task("a"), parentTaskId: null, text: "A", done: false, position: 0 },
    { id: task("a1"), parentTaskId: task("a"), text: "A1", done: false, position: 0 },
    { id: task("b"), parentTaskId: null, text: "B", done: false, position: 1 },
  ]);
});

it.layer(TestLayer)("loom ws goal methods", (it) => {
  it.effect("write the store and publish the goal on the broadcast", () =>
    Effect.scoped(
      Effect.gen(function* () {
        yield* seedGoal;
        const handlers = yield* makeLoomWsHandlers;
        const subscription = yield* (yield* LoomGoalBroadcast.LoomGoalBroadcast).subscribe;

        const renamed = yield* handlers[LOOM_WS_METHODS.goalUpdate]({ goalId, title: "Renamed" });
        assert.strictEqual(renamed.goal.title, "Renamed");

        const edit = (edit: LoomGoalTaskEdit) =>
          handlers[LOOM_WS_METHODS.goalTaskEdit]({ goalId, edit });
        yield* edit({ _tag: "setDone", taskId: task("a1"), done: true });
        const added = yield* edit({ _tag: "add", parentTaskId: task("a"), text: "A2" });
        const [a, b] = added.goal.tasks;
        assert.deepStrictEqual(
          a!.children.map((child) => [child.text, child.done]),
          [
            ["A1", true],
            ["A2", false],
          ],
        );
        assert.strictEqual(b!.id, task("b"));

        const published = yield* PubSub.takeAll(subscription);
        assert.deepStrictEqual(
          published.map((item) => (item.kind === "goal.updated" ? item.goal.title : item.kind)),
          ["Renamed", "Renamed", "Renamed"],
        );
        assert.strictEqual(
          (published.at(-1) as { goal: { tasks: ReadonlyArray<unknown> } }).goal.tasks.length,
          2,
        );
      }),
    ),
  );

  it.effect("reads one goal off the snapshot, null once it is gone", () =>
    Effect.gen(function* () {
      const store = yield* LoomStore.LoomStoreV2;
      const id = GoalId.make("goal:ws-get");
      yield* store.goals.upsert({
        id,
        projectId: ProjectId.make("project:ws"),
        slug: "ws-get",
        title: "Get",
        description: "",
      });
      yield* store.tasks.replaceTree(id, [
        { id: task("get-a"), parentTaskId: null, text: "A", done: false, position: 0 },
      ]);
      const handlers = yield* makeLoomWsHandlers;
      const read = (goalId: GoalId) => handlers[LOOM_WS_METHODS.goalGet]({ goalId });
      const { goal } = yield* read(id);
      assert.deepStrictEqual(
        goal?.tasks.map((node) => node.id),
        [task("get-a")],
      );
      assert.notProperty(goal, "deletedAt");
      assert.isNull((yield* read(GoalId.make("goal:unknown"))).goal);
      yield* store.goals.softDelete(id);
      assert.isNull((yield* read(id)).goal);
    }),
  );

  it.effect("a stale panel's edits keep what agents wrote since its copy (#653)", () =>
    Effect.gen(function* () {
      yield* seedGoal;
      const store = yield* LoomStore.LoomStoreV2;
      const handlers = yield* makeLoomWsHandlers;
      const stale = (yield* handlers[LOOM_WS_METHODS.goalGet]({ goalId })).goal!.tasks;
      const write = (id: string, parent: string | null, text: string, done: boolean, at: number) =>
        store.tasks.upsert({
          goalId,
          id: task(id),
          parentTaskId: parent === null ? null : task(parent),
          text,
          done,
          position: at,
        });
      // Agents write after the panel took its copy: a subtask, a tick and two renames, a new task.
      yield* write("a1", "a", "A1 (agent)", true, 0);
      yield* write("a2", "a", "A2 (agent)", false, 1);
      yield* write("b", null, "B (agent)", false, 1);
      yield* write("c", null, "C (agent)", false, 2);
      const edit = (edit: LoomGoalTaskEdit) =>
        handlers[LOOM_WS_METHODS.goalTaskEdit]({ goalId, edit });
      const staleA = stale[0]!;
      yield* edit({ _tag: "setDone", taskId: staleA.id, done: !staleA.done });
      yield* edit({ _tag: "rename", taskId: staleA.id, text: "A (panel)" });
      yield* edit({ _tag: "add", parentTaskId: staleA.id, text: "A3 (panel)" });
      yield* edit({ _tag: "add", parentTaskId: null, text: "D (panel)" });
      // The stale view shows A1 open; ticking it sends the state the user chose, so it stays done.
      yield* edit({ _tag: "setDone", taskId: task("a1"), done: !staleA.children[0]!.done });

      const tree = (yield* store.goals.get(goalId))!.tasks;
      const outline = (tasks: ReadonlyArray<LoomGoalTask>): unknown =>
        tasks.map((each) => [each.text, each.done, outline(each.children)]);
      assert.deepStrictEqual(outline(tree), [
        [
          "A (panel)",
          true,
          [
            ["A1 (agent)", true, []],
            ["A2 (agent)", false, []],
            ["A3 (panel)", false, []],
          ],
        ],
        ["B (agent)", false, []],
        ["C (agent)", false, []],
        ["D (panel)", false, []],
      ]);

      // Removing A from the stale view would take A2 with it, which the panel never showed.
      const seenSubtree = (each: LoomGoalTask): GoalTaskId[] => [
        each.id,
        ...each.children.flatMap(seenSubtree),
      ];
      const refused = yield* Effect.exit(
        edit({ _tag: "remove", taskId: staleA.id, seenTaskIds: seenSubtree(staleA) }),
      );
      assert.isTrue(Exit.isFailure(refused));
      assert.strictEqual((yield* store.goals.get(goalId))!.tasks.length, 4);
      // A removal whose subtree the panel saw whole goes through, children included.
      const fresh = (yield* store.goals.get(goalId))!.tasks[0]!;
      const removed = yield* edit({
        _tag: "remove",
        taskId: fresh.id,
        seenTaskIds: seenSubtree(fresh),
      });
      assert.deepStrictEqual(
        removed.goal.tasks.map((each) => each.text),
        ["B (agent)", "C (agent)", "D (panel)"],
      );
    }),
  );

  it.effect("refuses an edit to a task the goal no longer has, and republishes the goal", () =>
    Effect.scoped(
      Effect.gen(function* () {
        yield* seedGoal;
        const store = yield* LoomStore.LoomStoreV2;
        const handlers = yield* makeLoomWsHandlers;
        const subscription = yield* (yield* LoomGoalBroadcast.LoomGoalBroadcast).subscribe;
        yield* store.tasks.markDeleted(goalId, task("b"));
        const edit = (edit: LoomGoalTaskEdit) =>
          Effect.exit(handlers[LOOM_WS_METHODS.goalTaskEdit]({ goalId, edit }));
        for (const refused of [
          { _tag: "setDone", taskId: task("b"), done: true },
          { _tag: "rename", taskId: task("b"), text: "B again" },
          { _tag: "add", parentTaskId: task("b"), text: "Under B" },
          { _tag: "remove", taskId: task("b"), seenTaskIds: [task("b")] },
          { _tag: "rename", taskId: task("a"), text: "x".repeat(301) },
        ] as const) {
          assert.isTrue(Exit.isFailure(yield* edit(refused)), refused._tag);
        }
        assert.deepStrictEqual(
          (yield* store.goals.get(goalId))!.tasks.map((each) => [each.id, each.text]),
          [[task("a"), "A"]],
        );
        // Each refusal sends the current goal, so a stale panel catches up before a retry.
        assert.strictEqual((yield* PubSub.takeAll(subscription)).length, 5);
      }),
    ),
  );
});
