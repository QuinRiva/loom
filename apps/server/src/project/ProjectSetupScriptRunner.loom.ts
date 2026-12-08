/**
 * loom: the `$(git rev-parse --git-dir)/t3code-setup-state.json` breadcrumb worktree agents poll:
 * `pending`, then `ready`, `failed` or `skipped` (below Full access). It also settles at
 * `SETUP_STATE_TIMEOUT`: nothing upstream settles a hanging script, so a poller would wait forever.
 * Setup scripts also take turns on the machine (`makeSetupTurns`).
 */
import { fromJsonStringPretty } from "@t3tools/shared/schemaJson";
import * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import type { ProjectSetupScriptCompletion } from "./ProjectSetupScriptRunner.ts";

/** Lives in the worktree's private git dir so it never shows up as a source change. */
export const WORKTREE_SETUP_STATE_FILE = "t3code-setup-state.json";

export const WorktreeSetupState = Schema.Struct({
  status: Schema.Literals(["pending", "ready", "failed", "skipped"]),
  scriptId: Schema.String,
  scriptName: Schema.String,
  updatedAt: Schema.String,
  exitCode: Schema.optional(Schema.Number),
  detail: Schema.optional(Schema.String),
});
export type WorktreeSetupState = typeof WorktreeSetupState.Type;

const encodeWorktreeSetupState = Schema.encodeEffect(fromJsonStringPretty(WorktreeSetupState));

/** How long the breadcrumb waits for a setup run before declaring it `failed`. */
export const SETUP_STATE_TIMEOUT = Duration.minutes(30);

const worktreeSetupStatePath = Effect.fn("worktreeSetupStatePath")(function* (
  fs: FileSystem.FileSystem,
  path: Path.Path,
  worktreePath: string,
) {
  const dotGit = path.join(worktreePath, ".git");
  if ((yield* fs.stat(dotGit)).type === "Directory") {
    return path.join(dotGit, WORKTREE_SETUP_STATE_FILE);
  }
  const gitDir = (yield* fs.readFileString(dotGit)).match(/^gitdir:\s*(.+?)\s*$/m)?.[1];
  if (!gitDir) {
    return yield* Effect.die(new Error(`Unrecognised .git file at '${dotGit}'.`));
  }
  return path.join(
    path.isAbsolute(gitDir) ? gitDir : path.resolve(worktreePath, gitDir),
    WORKTREE_SETUP_STATE_FILE,
  );
});

/** Best effort: a breadcrumb that cannot be written is logged, never fatal. */
export const writeWorktreeSetupState = Effect.fn(
  "ProjectSetupScriptRunner.writeWorktreeSetupState",
)(
  function* (
    fs: FileSystem.FileSystem,
    path: Path.Path,
    worktreePath: string,
    state: Omit<WorktreeSetupState, "updatedAt">,
  ) {
    const statePath = yield* worktreeSetupStatePath(fs, path, worktreePath);
    const updatedAt = DateTime.formatIso(yield* DateTime.now);
    yield* fs.writeFileString(
      statePath,
      `${yield* encodeWorktreeSetupState({ ...state, updatedAt })}\n`,
    );
  },
  (effect, fs, path, worktreePath, state) =>
    effect.pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("ProjectSetupScriptRunner failed to write worktree setup state", {
          worktreePath,
          status: state.status,
          cause: Cause.pretty(cause),
        }),
      ),
    ),
);

/** The breadcrumb for a settled run, or `None` when `SETUP_STATE_TIMEOUT` elapsed first. */
export const settledWorktreeSetupState = (
  result: Option.Option<Pick<ProjectSetupScriptCompletion, "exitCode" | "skipped">>,
): Pick<WorktreeSetupState, "status" | "exitCode" | "detail"> =>
  Option.match(result, {
    onNone: () => ({ status: "failed", detail: "Setup script timed out after 30 minutes." }),
    onSome: ({ exitCode, skipped }) =>
      skipped
        ? {
            status: "skipped",
            detail:
              "Setup did not run: the thread or link that asked for this worktree is below Full access.",
          }
        : exitCode === 0
          ? { status: "ready", exitCode }
          : exitCode === null
            ? {
                status: "failed",
                detail: "Setup terminal exited before the setup command completed.",
              }
            : { status: "failed", exitCode, detail: `Setup script exited with code ${exitCode}.` },
  });

/** A `bun install` setup script in a pnpm checkout runs pnpm's frozen install instead. */
export const setupInstallCommand = Effect.fn("ProjectSetupScriptRunner.setupInstallCommand")(
  function* (fs: FileSystem.FileSystem, path: Path.Path, cwd: string, command: string) {
    return command.trim() === "bun install" &&
      (yield* fs.exists(path.join(cwd, "pnpm-lock.yaml")).pipe(Effect.orElseSucceed(() => false)))
      ? "pnpm install --frozen-lockfile"
      : command;
  },
);

/**
 * Setup scripts running on the machine at once, whoever started them: each is a full dependency
 * install, and forty at once took the machine down (plans/sub-thread-diffs-and-isolation §4).
 */
export const SETUP_SCRIPTS_AT_ONCE = 2;

/**
 * First come, first served turns for setup runs. `take` waits after the `pending` breadcrumb, so
 * a poller sees `pending` meanwhile; waiting is interruptible and gives the place up. A turn is
 * released once: by its run's settling, or by `guard` when the run fails or is interrupted first.
 */
export const makeSetupTurns = (limit: number) => {
  let running = 0;
  const waiting: Array<Deferred.Deferred<void>> = [];
  const held = new WeakMap<object, Effect.Effect<void>>();
  const grant = () => {
    while (running < limit && waiting.length > 0) {
      running++;
      Deferred.doneUnsafe(waiting.shift()!, Effect.void);
    }
  };
  const releaseOne = () => {
    running--;
    grant();
  };
  return {
    /** Waits for a turn for `call` (the run's input) and returns its idempotent release. */
    take: (call: object, onOutputLine?: (line: string) => Effect.Effect<void>) =>
      Effect.uninterruptibleMask((restore) =>
        Effect.gen(function* () {
          if (running < limit && waiting.length === 0) running++;
          else {
            const ready = Deferred.makeUnsafe<void>();
            waiting.push(ready);
            const ahead = running + waiting.length - limit;
            yield* (
              onOutputLine?.(
                `Waiting for ${ahead} other setup script${ahead === 1 ? "" : "s"} to finish (${limit} run at once).`,
              ) ?? Effect.void
            );
            yield* restore(Deferred.await(ready)).pipe(
              Effect.onInterrupt(() =>
                Effect.sync(() => {
                  const index = waiting.indexOf(ready);
                  if (index >= 0) waiting.splice(index, 1);
                  // Granted as the interrupt landed: hand the turn on.
                  else releaseOne();
                }),
              ),
            );
          }
          let released = false;
          const release = Effect.sync(() => {
            if (!released) releaseOne();
            released = true;
          });
          held.set(call, release);
          return release;
        }),
      ),
    /** `run`, giving back the turn its input took when it fails or is cut before its settling owns it. */
    guarded:
      <I extends object, A, E, R>(run: (input: I) => Effect.Effect<A, E, R>) =>
      (input: I) =>
        run(input).pipe(Effect.onError(() => held.get(input) ?? Effect.void)),
  };
};
