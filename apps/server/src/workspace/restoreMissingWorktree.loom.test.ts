// loom: a missing checkout is made again only when the disk has room (diskFloor.ts), on upstream's
// real-git restore harness (ProviderTurnStartWorkspace.test.ts); re-homed in pull 19 (DL-3512).
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { EventId, ProjectId, ThreadId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";

import * as ServerConfig from "../config.ts";
import { DiskFloorBytes } from "../loom/workstream/diskFloor.ts";
import * as ProjectStore from "../orchestration-v2/ProjectStore.ts";
import * as ProjectionStore from "../orchestration-v2/ProjectionStore.ts";
import { layerRealGit } from "../orchestration-v2/ProviderTurnStartService.testkit.ts";
import * as RuntimeLayer from "../orchestration-v2/runtimeLayer.ts";
import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ManagedPolicy from "../policy/ManagedPolicy.ts";
import * as ProjectEnrichmentService from "../project/ProjectEnrichmentService.ts";
import * as ProjectFaviconResolver from "../project/ProjectFaviconResolver.ts";
import * as RepositoryIdentityResolver from "../project/RepositoryIdentityResolver.ts";
import * as T3ProjectFileLoader from "../project/T3ProjectFileLoader.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import * as LayoutCommandApprovals from "./LayoutCommandApprovals.ts";
import * as WorktreeRestore from "./restoreMissingWorktree.ts";
import * as TaskFolders from "./TaskFolders.ts";
import * as TaskFolderStore from "./TaskFolderStore.ts";
import * as WorkspacePaths from "./WorkspacePaths.ts";

const layerTest = WorktreeRestore.layerThreadWorktreeRestore.pipe(
  Layer.provideMerge(
    RuntimeLayer.layerProjectService.pipe(
      Layer.provide(
        ProjectEnrichmentService.layer.pipe(
          Layer.provide(RepositoryIdentityResolver.layer),
          Layer.provide(
            ProjectFaviconResolver.layer.pipe(Layer.provide(T3ProjectFileLoader.layer)),
          ),
          Layer.provideMerge(WorkspacePaths.layer),
        ),
      ),
    ),
  ),
  Layer.provideMerge(
    TaskFolders.layer.pipe(
      Layer.provide(
        Layer.mergeAll(TaskFolderStore.layer, ProjectionStore.layer, LayoutCommandApprovals.layer),
      ),
      Layer.provide(ManagedPolicy.layerTest()),
    ),
  ),
  Layer.provideMerge(ProjectStore.layer),
  Layer.provideMerge(layerRealGit),
  Layer.provideMerge(ServerSettings.layerTest()),
  Layer.provideMerge(SqlitePersistence.layerMemory),
  Layer.provideMerge(NodeServices.layer),
);

it.layer(layerTest)("restoreMissingWorktree (loom)", (it) => {
  it.effect("leaves a missing worktree missing when the disk has no room for it", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { baseDir, worktreesDir } = yield* ServerConfig.ServerConfig;
      const driver = yield* GitVcsDriver.GitVcsDriver;
      const workspaceRoot = path.join(baseDir, "project");
      const worktreePath = path.join(worktreesDir, "project", "no-room");
      const git = (args: ReadonlyArray<string>) =>
        driver.execute({ operation: "test.diskFloor", cwd: workspaceRoot, args });
      yield* fs.makeDirectory(workspaceRoot);
      yield* git(["init", "-b", "main"]);
      yield* git(["config", "user.name", "Test"]);
      yield* git(["config", "user.email", "test@example.com"]);
      yield* git(["commit", "--allow-empty", "-m", "base"]);
      const projectId = ProjectId.make(workspaceRoot);
      const at = "2026-03-24T00:00:00.000Z";
      yield* (yield* ProjectStore.ProjectStoreV2).apply({
        aggregateKind: "project",
        aggregateId: projectId,
        sequence: 1,
        occurredAt: at,
        eventId: EventId.make(`project:${projectId}`),
        commandId: null,
        causationEventId: null,
        correlationId: null,
        metadata: {},
        type: "project.created",
        payload: {
          projectId,
          title: "Workspace",
          workspaceRoot,
          defaultModelSelection: null,
          scripts: [],
          createdAt: at,
          updatedAt: at,
        },
      });

      const failure = yield* (yield* WorktreeRestore.ThreadWorktreeRestore)
        .restore({ id: ThreadId.make("no-room"), projectId, worktreePath, branch: "feature/x" })
        .pipe(Effect.provideService(DiskFloorBytes, Number.MAX_SAFE_INTEGER), Effect.flip);

      assert.strictEqual(failure._tag, "CheckoutNoRoomError");
      assert.isFalse(yield* fs.exists(worktreePath));
    }),
  );
});
