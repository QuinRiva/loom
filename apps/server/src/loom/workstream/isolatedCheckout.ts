/**
 * The checkout of a child spawned with `isolation: "worktree"` (sub-thread-diffs-and-isolation
 * plan §3-5): made fresh at launch when the disk has room, removed when nothing in it could be
 * lost. The server creates and removes it; it never commits, merges, stashes or pushes.
 */
import type { Project } from "@t3tools/contracts/project";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import * as GitWorkflowService from "../../git/GitWorkflowService.ts";
import * as ThreadLaunchService from "../../orchestration-v2/ThreadLaunchService.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";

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
  return yield* (yield* ThreadLaunchService.ThreadLaunchService)
    .resolveClientWorkspaceStrategy({
      projectId: project.id,
      workspaceStrategy: {
        type: "worktree",
        baseRef: Option.getOrElse(baseRef, () => "HEAD"),
        startFromOrigin: true,
      },
      // A base ref is always given, so the base-ref-required failure cannot happen.
    })
    .pipe(Effect.orDie);
});

/**
 * Removes a finished isolated checkout when nothing in it could be lost, else keeps it and says
 * why. Runs only read-only git commands and then `worktree remove` without force, which refuses
 * modified or untracked files itself; the branch is kept. Untracked files, ignored or not, may go
 * only as symlinks or when `.t3code/rebuildable` (gitignore syntax) or `node_modules/` covers them.
 */
export const releaseIsolatedCheckout = Effect.fn("loom.releaseIsolatedCheckout")(function* (input: {
  readonly projectRoot: string;
  readonly worktreePath: string;
  /** The parent's branch: a head commit already in it counts as safe, like a pushed one. */
  readonly parentBranch: string | null;
}) {
  const git = yield* GitVcsDriver.GitVcsDriver;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const cwd = input.worktreePath;
  const run = (args: ReadonlyArray<string>, maxOutputBytes = 4096) =>
    git.execute({
      operation: "loom.releaseIsolatedCheckout",
      cwd,
      args,
      allowNonZeroExit: true,
      maxOutputBytes,
    });
  const output = (args: ReadonlyArray<string>, maxOutputBytes?: number) =>
    run(args, maxOutputBytes).pipe(
      Effect.filterOrFail(
        (result) => result.exitCode === 0,
        (result) => `git ${args.join(" ")} exited ${result.exitCode}: ${result.stderr.trim()}`,
      ),
    );
  if ((yield* output(["status", "--porcelain", "--untracked-files=no"])).stdout.trim() !== "")
    return { removed: false, reason: "tracked files are modified or staged" } as const;
  // `git status` cannot see edits to a file marked assume-unchanged (tag in lower case) or skip-worktree (S).
  const index = yield* output(["ls-files", "-v"], 64 * 1024 * 1024);
  if (index.stdoutTruncated || /^[^H]/m.test(index.stdout))
    return {
      removed: false,
      reason: "a tracked file is marked assume-unchanged or skip-worktree, hiding its edits",
    } as const;
  const rebuildable = path.join(cwd, ".t3code", "rebuildable");
  const untracked = yield* output(
    [
      "ls-files",
      "-z",
      "--others",
      "--exclude=node_modules/",
      // git fails on a list file that does not exist; without one only node_modules/ is rebuildable.
      ...((yield* fs.exists(rebuildable)) ? [`--exclude-from=${rebuildable}`] : []),
    ],
    1024 * 1024,
  );
  const entries = untracked.stdout.split("\0");
  // A symlink holds nothing of its own, such as a main-checkout .env the setup script links in.
  const unlisted = yield* Effect.findFirst(entries.slice(0, -1), (file) =>
    Effect.map(fs.lstat(path.join(cwd, file)), (info) => info.type !== "SymbolicLink"),
  );
  if (Option.isSome(unlisted) || untracked.stdoutTruncated)
    return {
      removed: false,
      reason: `untracked files are not on the rebuildable list, such as ${Option.getOrElse(unlisted, () => entries[0])}`,
    } as const;
  if ((yield* run(["symbolic-ref", "--quiet", "HEAD"])).exitCode !== 0)
    return { removed: false, reason: "HEAD is detached, as a paused rebase leaves it" } as const;
  const pushed =
    (yield* output(["for-each-ref", "--count=1", "--contains", "HEAD", "refs/remotes"])).stdout !==
    "";
  const merged =
    !pushed &&
    input.parentBranch !== null &&
    (yield* run(["merge-base", "--is-ancestor", "HEAD", `refs/heads/${input.parentBranch}`]))
      .exitCode === 0;
  if (!pushed && !merged)
    return {
      removed: false,
      reason: "its head commit is on no remote branch and not in its parent's branch",
    } as const;
  // Git refuses itself when a file is untracked and not ignored, even one listed as rebuildable.
  return yield* git.removeWorktree({ cwd: input.projectRoot, path: cwd, force: false }).pipe(
    Effect.as({ removed: true } as const),
    Effect.catchTags({
      GitCommandError: (error) =>
        Effect.succeed({ removed: false, reason: `git refused: ${error.message}` } as const),
    }),
  );
});
