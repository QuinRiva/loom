import type { CheckpointRef } from "@t3tools/contracts/baseSchemas";
import { VcsUnsupportedOperationError } from "@t3tools/contracts/vcs"; // loom: foreign-home refusal
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Semaphore from "effect/Semaphore";

import type { CheckpointStoreError } from "./Errors.ts";
import * as ProjectStore from "../orchestration-v2/ProjectStore.ts";
import type {
  VcsCaptureCheckpointInput,
  VcsCheckpointOps,
  VcsCheckpointRange,
  VcsPreparedRestore,
  VcsPrepareRestoreInput,
} from "../vcs/VcsDriver.ts";
import * as VcsDriverRegistry from "../vcs/VcsDriverRegistry.ts";
import * as VcsProcess from "../vcs/VcsProcess.ts";
import {
  FOREIGN_HOME_REFUSAL_DETAIL,
  refuseForeignHomeSideEffect,
} from "../workspace/foreignHomeGuard.loom.ts";

// loom: fail a checkpoint mutation aimed at a checkout this home does not own.
// `VcsUnsupportedOperationError` is already in this store's error union and says
// the true thing "this operation is not available here"; the detail carries why.
const refuseForeignHomeCwd = (operation: string, cwd: string) =>
  refuseForeignHomeSideEffect(operation, cwd).pipe(
    Effect.flatMap((refused) =>
      refused
        ? new VcsUnsupportedOperationError({
            operation,
            kind: "git",
            detail: `${FOREIGN_HOME_REFUSAL_DETAIL}: ${cwd}`,
          })
        : Effect.void,
    ),
  );

export type CaptureCheckpointInput = VcsCaptureCheckpointInput;

export type CheckpointRange = VcsCheckpointRange;

export interface CaptureHeadCheckpointInput {
  readonly cwd: string;
  readonly checkpointRef: CheckpointRef;
  /** A commit `resolveCleanHead` returned for this folder. */
  readonly head: string;
  /**
   * When the folder was seen clean, in epoch seconds, if that was earlier than now. Commits made
   * after a checkpoint count as the turn's own work, so a late snapshot must not postdate them.
   */
  readonly seenAt?: number;
}

export interface RestoreCheckpointInput {
  readonly cwd: string;
  readonly checkpointRef: CheckpointRef;
  readonly fallbackToHead?: boolean;
  /** Folders below `cwd` the restore leaves as they are, as in a capture. */
  readonly excludePaths?: ReadonlyArray<string>;
  /** Checkpoint ref just captured from the workspace under the same lock, for diff-based restore. */
  readonly currentCheckpointRef?: CheckpointRef;
  /** Read-only workspace probe collected under the same lock by `prepareRestore`. */
  readonly prepared?: VcsPreparedRestore;
}

export interface DiffCheckpointsInput {
  readonly cwd: string;
  readonly fromCheckpointRef: CheckpointRef;
  readonly toCheckpointRef: CheckpointRef;
  readonly fallbackFromToHead?: boolean;
  readonly ignoreWhitespace: boolean;
  readonly format?: "patch" | "numstat";
  /** Maximum bytes collected from the diff command. */
  readonly maxOutputBytes?: number;
  /** Limits the diff to these exact paths. An empty list yields an empty diff. */
  readonly filePaths?: ReadonlyArray<string>;
  /** Folders below `cwd` left out of the diff, as in a capture. */
  readonly excludePaths?: ReadonlyArray<string>;
  /** The refs' range as their capture returned it; the refs are then not read. */
  readonly range?: VcsCheckpointRange;
}

export interface ListAuthoredPathsInput {
  readonly cwd: string;
  readonly fromCheckpointRef: CheckpointRef;
  readonly toCheckpointRef: CheckpointRef;
  /** The refs' range as their capture returned it; the refs are then not read. */
  readonly range?: VcsCheckpointRange;
}

export interface DeleteCheckpointRefsInput {
  readonly cwd: string;
  readonly checkpointRefs: ReadonlyArray<CheckpointRef>;
}

export class CheckpointStore extends Context.Service<
  CheckpointStore,
  {
    readonly isGitRepository: (cwd: string) => Effect.Effect<boolean, CheckpointStoreError>;

    readonly prepareProjectCheckpoint: (
      cwd: string,
    ) => Effect.Effect<void, never, ProjectStore.ProjectStoreV2>;

    /**
     * The range from `previousCheckpointRef`, or null when there is none to compare with.
     * loom: capture cannot touch the worktree's real index or its `index.lock` — see `docs/architecture/checkpoint-git-isolation.md`.
     */
    readonly captureCheckpoint: (
      input: CaptureCheckpointInput,
    ) => Effect.Effect<VcsCheckpointRange | null, CheckpointStoreError>;

    /**
     * HEAD's commit when the folder matches it exactly: nothing staged, modified or untracked.
     * Null otherwise. One status, where a capture stages the whole worktree.
     */
    readonly resolveCleanHead: (cwd: string) => Effect.Effect<string | null, CheckpointStoreError>;

    /** Snapshots a folder that was clean at `head` from that commit, without reading its files. */
    readonly captureHeadCheckpoint: (
      input: CaptureHeadCheckpointInput,
    ) => Effect.Effect<void, CheckpointStoreError>;

    readonly hasCheckpointRef: (
      input: Omit<RestoreCheckpointInput, "fallbackToHead">,
    ) => Effect.Effect<boolean, CheckpointStoreError>;

    readonly listCheckpointRefs: VcsCheckpointOps["listCheckpointRefs"];

    readonly markCheckpointScope: VcsCheckpointOps["markCheckpointScope"];

    readonly copyCheckpointRef: VcsCheckpointOps["copyCheckpointRef"];

    readonly copyCheckpointRefIfUnchanged: VcsCheckpointOps["copyCheckpointRefIfUnchanged"];

    readonly prepareRestore: (
      input: VcsPrepareRestoreInput,
    ) => Effect.Effect<VcsPreparedRestore | undefined>;

    readonly isIndexLocked: (cwd: string) => Effect.Effect<boolean>;

    readonly restoreCheckpoint: (
      input: RestoreCheckpointInput,
    ) => Effect.Effect<boolean, CheckpointStoreError>;

    readonly saveIndex: VcsCheckpointOps["saveIndex"];

    readonly diffCheckpoints: (
      input: DiffCheckpointsInput,
    ) => Effect.Effect<string, CheckpointStoreError>;

    /** Null means HEAD is unchanged or unrecorded; all changed paths then belong to the turn. */
    readonly listAuthoredPaths: (
      input: ListAuthoredPathsInput,
    ) => Effect.Effect<ReadonlySet<string> | null, CheckpointStoreError>;

    /**
     * loom: a genuine failure (lock contention that outlasts the bounded retry) is
     * reported rather than swallowed: a partially-deleted ref set silently anchors
     * the next turn diff to a pre-revert tree.
     */
    readonly deleteCheckpointRefs: (
      input: DeleteCheckpointRefsInput,
    ) => Effect.Effect<void, CheckpointStoreError>;
  }
>()("t3/checkpointing/CheckpointStore") {}

/** @public */
export const make = Effect.gen(function* () {
  const vcsRegistry = yield* VcsDriverRegistry.VcsDriverRegistry;
  const preparationPermit = yield* Semaphore.make(1);

  const prepareProjectCheckpoint = Effect.fn("CheckpointStore.prepareProjectCheckpoint")(
    function* (cwd: string) {
      yield* refuseForeignHomeCwd("CheckpointStore.prepareProjectCheckpoint", cwd); // loom: no scratch folder in a foreign home's repository (DL-81, DL-4054)
      // Hydrating a project can discover folders and persist changes for an unsent draft.
      const projects = yield* ProjectStore.ProjectStoreV2;
      const project = yield* projects.findActiveByWorkspaceRoot(cwd);
      if (Option.isNone(project)) return;
      const root = project.value.workspaceRoot;
      const handle = yield* vcsRegistry.detect({ cwd: root });
      yield* handle?.driver.checkpoints.prepareCheckpoint?.(root) ?? Effect.void;
    },
    (effect) =>
      effect.pipe(
        Effect.provideService(VcsProcess.CheckpointPreparation, true),
        Effect.timeout("3 seconds"),
        preparationPermit.withPermitsIfAvailable(1),
        Effect.ignore,
      ),
  );

  const resolveCheckpoints = Effect.fn("CheckpointStore.resolveCheckpoints")(function* (
    cwd: string,
  ) {
    const handle = yield* vcsRegistry.resolve({ cwd });
    return handle.driver.checkpoints satisfies VcsCheckpointOps;
  });

  const isGitRepository: CheckpointStore["Service"]["isGitRepository"] = Effect.fn(
    "CheckpointStore.isGitRepository",
  )(function* (cwd) {
    return (
      (yield* vcsRegistry.detect({ cwd, requestedKind: "git", failUnreadable: true })) !== null
    );
  });

  const captureCheckpoint: CheckpointStore["Service"]["captureCheckpoint"] = Effect.fn(
    "captureCheckpoint",
  )(function* (input) {
    // loom: a checkpoint is a hidden git ref written into the thread's cwd. On a
    // copied database every recorded cwd is another home's live checkout, so the
    // mutating checkpoint ops refuse there (foreignHomeGuard.loom.ts).
    yield* refuseForeignHomeCwd("CheckpointStore.captureCheckpoint", input.cwd);
    const checkpoints = yield* resolveCheckpoints(input.cwd);
    return yield* checkpoints.captureCheckpoint(input);
  });

  const resolveCleanHead: CheckpointStore["Service"]["resolveCleanHead"] = Effect.fn(
    "CheckpointStore.resolveCleanHead",
  )(function* (cwd) {
    const checkpoints = yield* resolveCheckpoints(cwd);
    return yield* checkpoints.resolveCleanHead(cwd);
  });

  const captureHeadCheckpoint: CheckpointStore["Service"]["captureHeadCheckpoint"] = Effect.fn(
    "CheckpointStore.captureHeadCheckpoint",
  )(function* (input) {
    yield* refuseForeignHomeCwd("CheckpointStore.captureHeadCheckpoint", input.cwd); // loom:
    const checkpoints = yield* resolveCheckpoints(input.cwd);
    return yield* checkpoints.captureHeadCheckpoint(input);
  });

  const hasCheckpointRef: CheckpointStore["Service"]["hasCheckpointRef"] = Effect.fn(
    "hasCheckpointRef",
  )(function* (input) {
    const checkpoints = yield* resolveCheckpoints(input.cwd);
    return yield* checkpoints.hasCheckpointRef(input);
  });

  const markCheckpointScope: CheckpointStore["Service"]["markCheckpointScope"] = Effect.fn(
    "CheckpointStore.markCheckpointScope",
  )(function* (input) {
    yield* refuseForeignHomeCwd("CheckpointStore.markCheckpointScope", input.cwd); // loom:
    const checkpoints = yield* resolveCheckpoints(input.cwd);
    return yield* checkpoints.markCheckpointScope(input);
  });

  const copyCheckpointRef: CheckpointStore["Service"]["copyCheckpointRef"] = Effect.fn(
    "CheckpointStore.copyCheckpointRef",
  )(function* (input) {
    yield* refuseForeignHomeCwd("CheckpointStore.copyCheckpointRef", input.cwd); // loom:
    const checkpoints = yield* resolveCheckpoints(input.cwd);
    return yield* checkpoints.copyCheckpointRef(input);
  });

  const copyCheckpointRefIfUnchanged: CheckpointStore["Service"]["copyCheckpointRefIfUnchanged"] =
    Effect.fn("CheckpointStore.copyCheckpointRefIfUnchanged")(function* (input) {
      yield* refuseForeignHomeCwd("CheckpointStore.copyCheckpointRefIfUnchanged", input.cwd); // loom:
      const checkpoints = yield* resolveCheckpoints(input.cwd);
      return yield* checkpoints.copyCheckpointRefIfUnchanged(input);
    });

  const prepareRestore: CheckpointStore["Service"]["prepareRestore"] = Effect.fn(
    "CheckpointStore.prepareRestore",
  )(
    function* (input) {
      const checkpoints = yield* resolveCheckpoints(input.cwd);
      return checkpoints.prepareRestore === undefined
        ? undefined
        : yield* checkpoints.prepareRestore(input);
    },
    (effect) => effect.pipe(Effect.orElseSucceed(() => undefined)),
  );

  const isIndexLocked: CheckpointStore["Service"]["isIndexLocked"] = Effect.fn(
    "CheckpointStore.isIndexLocked",
  )(
    function* (cwd) {
      const checkpoints = yield* resolveCheckpoints(cwd);
      return checkpoints.isIndexLocked === undefined
        ? false
        : yield* checkpoints.isIndexLocked(cwd);
    },
    Effect.orElseSucceed(() => false),
  );

  const restoreCheckpoint: CheckpointStore["Service"]["restoreCheckpoint"] = Effect.fn(
    "restoreCheckpoint",
  )(function* (input) {
    yield* refuseForeignHomeCwd("CheckpointStore.restoreCheckpoint", input.cwd); // loom:
    const checkpoints = yield* resolveCheckpoints(input.cwd);
    return yield* checkpoints.restoreCheckpoint(input);
  });

  const saveIndex: CheckpointStore["Service"]["saveIndex"] = Effect.fn("CheckpointStore.saveIndex")(
    function* (cwd) {
      yield* refuseForeignHomeCwd("CheckpointStore.saveIndex", cwd); // loom: no index copy in a foreign home's .git
      const checkpoints = yield* resolveCheckpoints(cwd);
      return yield* checkpoints.saveIndex(cwd);
    },
    Effect.orElseSucceed(() => Effect.void),
  );

  const diffCheckpoints: CheckpointStore["Service"]["diffCheckpoints"] = Effect.fn(
    "diffCheckpoints",
  )(function* (input) {
    const checkpoints = yield* resolveCheckpoints(input.cwd);
    return yield* checkpoints.diffCheckpoints(input);
  });

  const listAuthoredPaths: CheckpointStore["Service"]["listAuthoredPaths"] = Effect.fn(
    "listAuthoredPaths",
  )(function* (input) {
    const checkpoints = yield* resolveCheckpoints(input.cwd);
    return yield* checkpoints.listAuthoredPaths(input);
  });

  const listCheckpointRefs: CheckpointStore["Service"]["listCheckpointRefs"] = Effect.fn(
    "listCheckpointRefs",
  )(function* (input) {
    const checkpoints = yield* resolveCheckpoints(input.cwd);
    return yield* checkpoints.listCheckpointRefs(input);
  });

  const deleteCheckpointRefs: CheckpointStore["Service"]["deleteCheckpointRefs"] = Effect.fn(
    "deleteCheckpointRefs",
  )(function* (input) {
    yield* refuseForeignHomeCwd("CheckpointStore.deleteCheckpointRefs", input.cwd); // loom:
    const checkpoints = yield* resolveCheckpoints(input.cwd);
    return yield* checkpoints.deleteCheckpointRefs(input);
  });

  return CheckpointStore.of({
    isGitRepository,
    prepareProjectCheckpoint,
    captureCheckpoint,
    resolveCleanHead,
    captureHeadCheckpoint,
    hasCheckpointRef,
    listCheckpointRefs,
    markCheckpointScope,
    copyCheckpointRef,
    copyCheckpointRefIfUnchanged,
    prepareRestore,
    isIndexLocked,
    restoreCheckpoint,
    saveIndex,
    diffCheckpoints,
    listAuthoredPaths,
    deleteCheckpointRefs,
  });
});

export const layer = Layer.effect(CheckpointStore, make);
