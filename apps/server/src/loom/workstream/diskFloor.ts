// oxlint-disable effecttsgo/node-builtin-import -- free disk space needs statfs, which FileSystem lacks.
/**
 * The disk room an isolated checkout needs (sub-thread-diffs-and-isolation plan §4): checked at
 * spawn, at launch, and wherever a missing checkout is made again. Kept apart from
 * isolatedCheckout.ts so restoreMissingWorktree.ts can import it without an import cycle.
 */
import * as NodeFSP from "node:fs/promises";

import { DEFAULT_SERVER_SETTINGS } from "@t3tools/contracts/settings";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import * as ServerConfig from "../../config.ts";
import * as ServerSettings from "../../serverSettings.ts";
import { resolveWorktreesDirectory } from "../../worktreesDirectory.ts";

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
const CHECKOUT_BYTES = 2 * GB;

/** Free bytes on the disk holding `directory` (its nearest existing folder's), or null if unreadable. */
const diskFreeAt = Effect.fn("loom.diskFreeAt")(function* (directory: string) {
  const path = yield* Path.Path;
  let target = directory;
  while (true) {
    const folder = target;
    const stats = yield* Effect.tryPromise({
      try: () => NodeFSP.statfs(folder),
      catch: () => undefined,
    }).pipe(Effect.option);
    if (Option.isSome(stats)) return stats.value.bavail * stats.value.bsize;
    if (path.dirname(folder) === folder) return null;
    target = path.dirname(folder);
  }
});

const gb = (bytes: number) => `${(bytes / GB).toFixed(1)} GB`;

const refusalFor = Effect.fn("loom.diskRefusalFor")(function* (
  free: number | null,
  adding: number,
  waiting: number,
) {
  const floor = yield* DiskFloorBytes;
  const needed = floor + CHECKOUT_BYTES * (waiting + adding);
  if (free === null || free >= needed) return undefined;
  return `The disk has no room for ${adding === 1 ? "another checkout" : `${adding} more checkouts`}: ${gb(free)} free${waiting === 0 ? "" : `, with ${waiting} isolated ${waiting === 1 ? "child" : "children"} still waiting for ${waiting === 1 ? "its" : "theirs"}`}. Each checkout is allowed ${gb(CHECKOUT_BYTES)} and ${gb(floor)} is kept free, so ${gb(needed)} is needed.`;
});

/**
 * Why the disk new worktrees go to has no room for `adding` more checkouts beside `waiting`
 * admitted ones not made yet, or undefined when it has (or its free space cannot be read, which
 * never blocks).
 */
export const diskRoomRefusal = Effect.fn("loom.diskRoomRefusal")(function* (
  adding: number,
  waiting = 0,
) {
  const path = yield* Path.Path;
  const { worktreesDir } = yield* ServerConfig.ServerConfig;
  const settings = yield* (yield* ServerSettings.ServerSettingsService).getSettings.pipe(
    Effect.orElseSucceed(() => DEFAULT_SERVER_SETTINGS),
  );
  const directory =
    resolveWorktreesDirectory(
      settings.worktreesDirectory,
      worktreesDir,
      path,
      yield* HostProcess.HomeDirectory,
    ) ?? worktreesDir;
  return yield* refusalFor(yield* diskFreeAt(directory), adding, waiting);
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
 * Fails when a thread's recorded checkout is missing and the disk it would go on has no room to
 * make it again: a finished isolated child's released checkout, or one storage clean-up swept away.
 */
export const checkRecreationRoom = Effect.fn("loom.checkRecreationRoom")(function* (thread: {
  readonly worktreePath: string | null;
  readonly branch: string | null;
}) {
  const { worktreePath } = thread;
  if (worktreePath === null || thread.branch === null) return;
  const fs = yield* FileSystem.FileSystem;
  if (yield* fs.exists(worktreePath).pipe(Effect.orElseSucceed(() => true))) return;
  const refusal = yield* refusalFor(yield* diskFreeAt(worktreePath), 1, 0);
  if (refusal !== undefined) return yield* new CheckoutNoRoomError({ worktreePath, refusal });
});
