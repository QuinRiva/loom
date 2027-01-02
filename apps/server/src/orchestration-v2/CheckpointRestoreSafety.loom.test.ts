import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import { isCheckpointRestoreIsolated } from "./CheckpointRestoreSafety.ts";

// loom: an isolated child's own checkout (CheckpointRestoreSafety.loom.ts). Its reviewer or child is
// a Loom thread recorded there; at rest it does not count as sharing it, mid-turn it does, and a
// thread that is not the isolated owner, or not a Loom thread, keeps upstream's rule.
it.effect.each([
  ["alone", true],
  ["reviewer at rest", true],
  ["reviewer mid-turn", false],
  ["reviewer with a running tool call", false],
  ["owner not isolated", false],
  ["not a Loom thread", false],
] as const)("an isolated child's own checkout, %s: restore allowed=%s", ([name, allowed]) =>
  Effect.gen(function* () {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const worktreePath = yield* fileSystem.makeTempDirectoryScoped({ prefix: "t3-loom-restore-" });
    const ownerId = ThreadId.make("isolated-owner");
    const reviewerId = ThreadId.make("isolated-reviewer");
    const reviewer = {
      id: reviewerId,
      projectId: ProjectId.make("loom-restore-project"),
      deletedAt: null,
      status: "completed",
      activeRunId: name === "reviewer mid-turn" ? "run-reviewer" : null,
      worktreePath,
      lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: reviewerId },
    };
    const projections = {
      getRestoreIsolationThreads: () =>
        Effect.succeed({
          threads: name === "alone" ? [] : [reviewer],
          peers: name === "alone" ? [] : [reviewer],
        }),
      getCheckpointScopeCwds: () => Effect.succeed(new Map()),
      getLiveSessionCwds: () => Effect.succeed(new Map()),
      getCheckpointContext: () => Effect.succeed({ checkpointScopes: [], runs: [] }),
      getThreadRecords: () =>
        Effect.succeed({
          providerThreads: [],
          turnItems:
            name === "reviewer with a running tool call"
              ? [{ type: "command_execution", status: "running" }]
              : [],
        }),
    };
    const loom = {
      getWorkstream: (threadId: ThreadId) =>
        Effect.succeed(
          threadId === ownerId
            ? ({ isolation: name === "owner not isolated" ? null : "worktree" } as never)
            : name === "not a Loom thread"
              ? null
              : ({ isolation: null } as never),
        ),
    };
    const result = yield* isCheckpointRestoreIsolated(
      { id: ownerId, worktreePath },
      { cwd: worktreePath },
      null,
      { fileSystem, path, projections: projections as never, projects: {} as never, loom },
    );
    assert.equal(result, allowed);
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);
