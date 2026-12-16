import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import {
  GoalId,
  GoalTaskId,
  LOOM_WS_METHODS,
  type LoomGoalTask,
  type LoomGoalTaskEdit,
  ProjectId,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";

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
});
