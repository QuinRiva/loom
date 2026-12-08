/**
 * The checkout of a child spawned with `isolation: "worktree"`
 * (plans/sub-thread-diffs-and-isolation/plan.mdx §3): it launches into a fresh worktree of its own,
 * built as a hand-off root's is. The server only creates the checkout; it never commits, merges,
 * stashes or pushes for a thread.
 */
import type { Project } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import * as GitWorkflowService from "../../git/GitWorkflowService.ts";
import * as ThreadLaunchService from "../../orchestration-v2/ThreadLaunchService.ts";

/**
 * A fresh worktree from the branch the project's main folder has checked out, fetched from its
 * remote at launch, or the folder itself when the project is a plain folder with nothing to check out.
 */
export const freshWorktreeStrategy = Effect.fn("loom.freshWorktreeStrategy")(function* (
  project: Pick<Project, "id" | "workspaceRoot">,
) {
  const baseRef = yield* (yield* GitWorkflowService.GitWorkflowService)
    .localStatus({ cwd: project.workspaceRoot })
    .pipe(
      Effect.map((status) => Option.fromNullishOr(status.refName)),
      Effect.orElseSucceed(() => Option.none<string>()),
    );
  return yield* (yield* ThreadLaunchService.ThreadLaunchService).resolveClientWorkspaceStrategy({
    projectId: project.id,
    workspaceStrategy: {
      type: "worktree",
      baseRef: Option.getOrElse(baseRef, () => "HEAD"),
      startFromOrigin: true,
    },
  });
});
