// @effect-diagnostics nodeBuiltinImport:off - free disk space needs statfs, which FileSystem lacks.
/**
 * The checkout of a child spawned with `isolation: "worktree"` (sub-thread-diffs-and-isolation
 * plan §3-5): made fresh at launch when the disk has room, removed when nothing in it could be
 * lost. The server creates and removes it; it never commits, merges, stashes or pushes.
 */
import * as NodeFSP from "node:fs/promises";

import { DEFAULT_SERVER_SETTINGS, type Project } from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import * as ServerConfig from "../../config.ts";
import * as GitWorkflowService from "../../git/GitWorkflowService.ts";
import * as ThreadLaunchService from "../../orchestration-v2/ThreadLaunchService.ts";
import * as ServerSettings from "../../serverSettings.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { resolveWorktreesDirectory } from "../../worktreesDirectory.ts";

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

const GB = 1024 ** 3;
/**
 * Free space kept on the worktrees disk however many isolated checkouts are made: 5 GB, or
 * `T3CODE_ISOLATION_DISK_FLOOR_GB` to see the refusals in a dev instance.
 */
export const DiskFloorBytes = Context.Reference<number>("loom/IsolationDiskFloorBytes", {
  defaultValue: () => {
    const floor = Number(process.env.T3CODE_ISOLATION_DISK_FLOOR_GB ?? 5);
    return (Number.isFinite(floor) ? floor : 5) * GB;
  },
});
/** What one checkout is allowed: about 0.5 GB of tracked files and 1.5 GB of installed and built files. */
export const CHECKOUT_BYTES = 2 * GB;

/** Free bytes on the disk new worktrees go to (the nearest existing folder's), or null if unreadable. */
const worktreesDiskFree = Effect.fn("loom.worktreesDiskFree")(function* () {
  const path = yield* Path.Path;
  const { worktreesDir } = yield* ServerConfig.ServerConfig;
  const settings = yield* (yield* ServerSettings.ServerSettingsService).getSettings.pipe(
    Effect.orElseSucceed(() => DEFAULT_SERVER_SETTINGS),
  );
  let directory =
    resolveWorktreesDirectory(
      settings.worktreesDirectory,
      worktreesDir,
      path,
      yield* HostProcess.HomeDirectory,
    ) ?? worktreesDir;
  while (true) {
    const target = directory;
    const stats = yield* Effect.tryPromise({
      try: () => NodeFSP.statfs(target),
      catch: () => undefined,
    }).pipe(Effect.option);
    if (Option.isSome(stats)) return stats.value.bavail * stats.value.bsize;
    if (path.dirname(target) === target) return null;
    directory = path.dirname(target);
  }
});

const gb = (bytes: number) => `${(bytes / GB).toFixed(1)} GB`;

/**
 * Why the disk has no room for `adding` more checkouts beside `waiting` admitted ones not made yet,
 * or undefined when it has (or its free space cannot be read, which never blocks).
 */
export const diskRoomRefusal = Effect.fn("loom.diskRoomRefusal")(function* (
  adding: number,
  waiting = 0,
) {
  const free = yield* worktreesDiskFree();
  const floor = yield* DiskFloorBytes;
  const needed = floor + CHECKOUT_BYTES * (waiting + adding);
  if (free === null || free >= needed) return undefined;
  return `The disk has no room for ${adding === 1 ? "another checkout" : `${adding} more checkouts`}: ${gb(free)} free${waiting === 0 ? "" : `, with ${waiting} isolated ${waiting === 1 ? "child" : "children"} still waiting for ${waiting === 1 ? "its" : "theirs"}`}. Each checkout is allowed ${gb(CHECKOUT_BYTES)} and ${gb(floor)} is kept free, so ${gb(needed)} is needed.`;
});

export class CheckoutNoRoomError extends Schema.TaggedError<CheckoutNoRoomError>()(
  "CheckoutNoRoomError",
  { worktreePath: Schema.String, refusal: Schema.String },
) {
  override get message(): string {
    return `Could not recreate the checkout at ${this.worktreePath}. ${this.refusal}`;
  }
}

/**
 * Fails when a thread's recorded checkout is missing and the disk has no room to make it again:
 * a finished isolated child's released checkout, or one storage clean-up swept away.
 */
export const checkRecreationRoom = Effect.fn("loom.checkRecreationRoom")(function* (thread: {
  readonly worktreePath: string | null;
  readonly branch: string | null;
}) {
  const { worktreePath } = thread;
  if (worktreePath === null || thread.branch === null) return;
  const fs = yield* FileSystem.FileSystem;
  if (yield* fs.exists(worktreePath).pipe(Effect.orElseSucceed(() => true))) return;
  const refusal = yield* diskRoomRefusal(1);
  if (refusal !== undefined) return yield* new CheckoutNoRoomError({ worktreePath, refusal });
});

/**
 * Removes a finished isolated checkout when nothing in it could be lost, else keeps it and says
 * why. Runs only read-only git commands and then `worktree remove` without force, which refuses
 * modified or untracked files itself; the branch is kept. Untracked files, ignored or not, may go
 * only when the checkout's `.t3code/rebuildable` (gitignore syntax) or `node_modules/` covers them.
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
  const run = (args: ReadonlyArray<string>) =>
    git.execute({
      operation: "loom.releaseIsolatedCheckout",
      cwd,
      args,
      allowNonZeroExit: true,
      maxOutputBytes: 4096,
    });
  const output = (args: ReadonlyArray<string>) =>
    run(args).pipe(
      Effect.flatMap((result) =>
        result.exitCode === 0
          ? Effect.succeed(result.stdout.trim())
          : Effect.fail(`git ${args.join(" ")} exited ${result.exitCode}: ${result.stderr.trim()}`),
      ),
    );
  if ((yield* output(["status", "--porcelain", "--untracked-files=no"])) !== "")
    return { removed: false, reason: "tracked files are modified or staged" } as const;
  const rebuildable = path.join(cwd, ".t3code", "rebuildable");
  const untracked = yield* output([
    "ls-files",
    "--others",
    "--exclude=node_modules/",
    // git fails on a list file that does not exist; without one only node_modules/ is rebuildable.
    ...((yield* fs.exists(rebuildable)) ? [`--exclude-from=${rebuildable}`] : []),
  ]);
  if (untracked !== "")
    return {
      removed: false,
      reason: `untracked files are not on the rebuildable list, such as ${untracked.split("\n")[0]}`,
    } as const;
  if ((yield* run(["symbolic-ref", "--quiet", "HEAD"])).exitCode !== 0)
    return { removed: false, reason: "HEAD is detached, as a paused rebase leaves it" } as const;
  const pushed =
    (yield* output(["for-each-ref", "--count=1", "--contains", "HEAD", "refs/remotes"])) !== "";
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
