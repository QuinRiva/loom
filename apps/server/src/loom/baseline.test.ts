import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { CommandId, ProjectId, ThreadId } from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";

import * as CheckpointStore from "../checkpointing/CheckpointStore.ts";
import * as ServerConfig from "../config.ts";
import { isCheckpointRestoreIsolated } from "../orchestration-v2/CheckpointRestoreSafety.ts";
import * as CheckpointService from "../orchestration-v2/CheckpointService.ts";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import * as ProjectionStore from "../orchestration-v2/ProjectionStore.ts";
import * as ProjectStore from "../orchestration-v2/ProjectStore.ts";
import * as VcsDriverRegistry from "../vcs/VcsDriverRegistry.ts";
import * as VcsProcess from "../vcs/VcsProcess.ts";
import * as WorkspaceFolders from "../workspace/WorkspaceFolders.ts";
import {
  dispatch,
  LoomOrchestratorTestLayer,
  seedThread,
  testModelSelection,
} from "./testkit/loomOrchestratorLayer.ts";

const VcsProcessLive = VcsProcess.layer.pipe(Layer.provide(NodeServices.layer));
const CheckpointStoreLive = CheckpointStore.layer.pipe(
  Layer.provideMerge(VcsDriverRegistry.layer.pipe(Layer.provide(VcsProcessLive))),
  Layer.provide(
    ServerConfig.ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-baseline-" }),
  ),
  Layer.provide(NodeServices.layer),
);
const TestLayer = Layer.mergeAll(
  CheckpointService.layer.pipe(
    Layer.provide(IdAllocator.layer),
    Layer.provide(
      Layer.mock(WorkspaceFolders.WorkspaceFolders)({
        forThread: () => Effect.succeed({ folders: [], extraRoots: [] }),
        submodules: () => Effect.succeed([]),
      }),
    ),
  ),
  ProjectionStore.layer,
  ProjectStore.layer,
).pipe(
  Layer.provideMerge(Layer.mergeAll(CheckpointStoreLive, VcsProcessLive)),
  Layer.provideMerge(LoomOrchestratorTestLayer),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

const projectId = ProjectId.make("project:loom-test");

/** A Loom child (sidecar row via the arm); it inherits its parent's worktree. */
const spawnInCheckout = (threadId: ThreadId, parentThreadId: ThreadId, cwd: string) =>
  Effect.gen(function* () {
    yield* dispatch({
      type: "thread.spawn",
      commandId: CommandId.make(`server:test-spawn:${threadId}`),
      threadId,
      createdAt: DateTime.formatIso(yield* DateTime.now),
      createdBy: "agent",
      creationSource: "mcp",
      parentThreadId,
      projectId,
      title: `Child ${threadId}`,
      modelSelection: testModelSelection,
      runtimeMode: "full-access",
      interactionMode: "default",
      branch: null,
      worktreePath: cwd,
      role: "coder",
      purpose: "Loom baseline test child",
      goalId: null,
    });
  });

it.layer(TestLayer)("Loom turn baseline in a shared checkout", (it) => {
  it.effect(
    "file restore is refused while another thread occupies the checkout (upstream's rule)",
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const dependencies = {
          fileSystem: fs,
          projections: yield* ProjectionStore.ProjectionStoreV2,
          projects: yield* ProjectStore.ProjectStoreV2,
          path: yield* Path.Path,
        };
        const cwd = yield* fs.makeTempDirectoryScoped({ prefix: "loom-rollback-" });
        const root = ThreadId.make("rollback-root");
        const child = ThreadId.make("rollback-child");
        yield* seedThread({ threadId: ThreadId.make("rollback-project-seed") });
        // A root working in its own checkout; its children inherit the worktree (shared checkout).
        yield* dispatch({
          type: "thread.create",
          createdBy: "user",
          creationSource: "web",
          commandId: CommandId.make(`command:seed-thread:${root}`),
          threadId: root,
          projectId,
          title: "Rollback root",
          modelSelection: testModelSelection,
          runtimeMode: "full-access",
          interactionMode: "default",
          branch: null,
          worktreePath: cwd,
        });
        const isolated = isCheckpointRestoreIsolated(
          { id: root, worktreePath: cwd },
          { cwd },
          null,
          dependencies,
        );
        assert.isTrue(yield* isolated);

        yield* spawnInCheckout(child, root, cwd);
        assert.isFalse(yield* isolated);
        // A finished occupant still left its edits in the tree: restoring the root's snapshot
        // would revert them, so upstream keeps refusing.
        yield* dispatch({
          type: "thread.outcome.set",
          commandId: CommandId.make("rollback-child-done"),
          threadId: child,
          createdAt: DateTime.formatIso(yield* DateTime.now),
          outcome: "done",
        });
        assert.isFalse(yield* isolated);
      }).pipe(Effect.scoped),
  );
});
