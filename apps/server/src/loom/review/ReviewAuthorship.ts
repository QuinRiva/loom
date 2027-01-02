/**
 * Who wrote each changed line of a thread's whole-branch diff (plans/diff-author-query/plan.mdx §3).
 * Blame runs on the working-tree copy down to the merge base, so lines older than the branch come
 * back as `boundary` and are dropped, uncommitted ones carry the zero id, and every other line names
 * a branch commit whose `Loom-Thread` trailer names its thread. Nothing is recorded: git is the store.
 */
import { ThreadId } from "@t3tools/contracts/baseSchemas";
import type {
  LoomReviewAuthorshipCommit,
  LoomReviewAuthorshipFile,
  LoomReviewAuthorshipInput,
  LoomReviewAuthorshipResult,
  LoomReviewAuthorshipThread,
  LoomReviewEditsInput,
  LoomReviewEditsResult,
  LoomReviewLineHistoryInput,
  LoomReviewLineHistoryResult,
} from "@t3tools/contracts/rpc.loom";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import * as ProjectStore from "../../orchestration-v2/ProjectStore.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";

const MAX_FILES = 400;
const FILE_TIMEOUT_MS = 5_000;
const TOTAL_BUDGET_MS = 8_000;
const BLAME_CONCURRENCY = 4;
const OUTPUT_MAX_BYTES = 16 * 1024 * 1024;
const SUBJECT_MAX = 300;
const ZERO_SHA = /^0+$/;
const BLAME_HEADER = /^([0-9a-f]{40,64}) \d+ (\d+) (\d+)$/;
// %x1f between fields, %x1e between trailer values, NUL (-z) between commits.
const COMMIT_FORMAT =
  "--format=%H%x1f%s%x1f%an%x1f%aI%x1f%(trailers:key=Loom-Thread,valueonly,separator=%x1e)";

export class ReviewAuthorshipError extends Schema.TaggedError<ReviewAuthorshipError>()(
  "ReviewAuthorshipError",
  { threadId: Schema.String, detail: Schema.String, cause: Schema.optional(Schema.Defect()) },
) {
  override get message(): string {
    return `Authorship of thread ${this.threadId}'s diff could not be read: ${this.detail}`;
  }
}

const EMPTY: LoomReviewAuthorshipResult = {
  mergeBase: null,
  headSha: null,
  commits: [],
  threads: [],
  files: [],
  incomplete: false,
};

/** `git blame --incremental` → `[start, end, sha]` runs, boundary (pre-branch) lines dropped. */
const parseIncrementalBlame = (stdout: string) => {
  const boundary = new Set<string>();
  const entries: Array<[number, number, string]> = [];
  let current: string | null = null;
  for (const line of stdout.split("\n")) {
    const header = BLAME_HEADER.exec(line);
    if (header) {
      const start = Number(header[2]);
      current = header[1]!;
      entries.push([start, start + Number(header[3]) - 1, current]);
    } else if (line === "boundary" && current !== null) boundary.add(current);
  }
  const runs: Array<[number, number, string]> = [];
  for (const [start, end, sha] of entries
    .filter(([, , sha]) => !boundary.has(sha))
    .toSorted((left, right) => left[0] - right[0])) {
    const last = runs.at(-1);
    if (last && last[2] === sha && last[1] + 1 === start) last[1] = end;
    else runs.push([start, end, sha]);
  }
  return runs;
};

const parseCommits = (stdout: string): Array<LoomReviewAuthorshipCommit> =>
  stdout
    .split("\0")
    .map((record) => record.replace(/^\n/, ""))
    .filter((record) => record !== "")
    .map((record) => {
      const [sha = "", subject = "", gitAuthor = "", authoredAt = "", trailers = ""] =
        record.split("\x1f");
      return {
        sha,
        subject: subject.slice(0, SUBJECT_MAX),
        gitAuthor,
        authoredAt,
        threadIds: [
          ...new Set(
            trailers
              .split("\x1e")
              .map((value) => value.trim())
              .filter((value) => value !== ""),
          ),
        ].map((value) => ThreadId.make(value)),
      };
    });

/** A `file_change` item's `changes`: the files beyond `fileName` a provider's one edit touched. */
const decodeChanges = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Array(Schema.Struct({ path: Schema.String }))),
);

/** A few working-tree lines of a thread's checkout, blamed without the branch's bound. */
interface LineBlameInput {
  readonly threadId: ThreadId;
  readonly path: string;
  readonly startLine: number;
  readonly endLine: number;
}

export class ReviewAuthorship extends Context.Service<
  ReviewAuthorship,
  {
    readonly authorship: (
      input: LoomReviewAuthorshipInput,
    ) => Effect.Effect<LoomReviewAuthorshipResult, ReviewAuthorshipError>;
    readonly lineHistory: (
      input: LoomReviewLineHistoryInput,
    ) => Effect.Effect<LoomReviewLineHistoryResult, ReviewAuthorshipError>;
    /** Files changed with edit tools in this thread's checkout, per thread (`loom.review.edits`). */
    readonly edits: (
      input: LoomReviewEditsInput,
    ) => Effect.Effect<LoomReviewEditsResult, ReviewAuthorshipError>;
    readonly lineBlame: (
      input: LineBlameInput,
    ) => Effect.Effect<LoomReviewLineHistoryResult, ReviewAuthorshipError>;
    /**
     * The named commit and the selected lines' owners, each only if it lies on the diff's branch
     * (between the merge base and HEAD), with the threads they name, and whether the named commit
     * changed `filePath` on the branch. A Query author check.
     */
    readonly commitAuthor: (input: {
      readonly threadId: ThreadId;
      readonly baseRef: string | null;
      readonly commitSha: string;
      readonly ownerShas: ReadonlyArray<string>;
      readonly filePath: string;
    }) => Effect.Effect<
      {
        readonly commit: LoomReviewAuthorshipCommit | null;
        readonly owners: ReadonlyArray<LoomReviewAuthorshipCommit | null>;
        readonly threads: ReadonlyArray<LoomReviewAuthorshipThread>;
        readonly changedFile: boolean;
      },
      ReviewAuthorshipError
    >;
  }
>()("t3/loom/review/ReviewAuthorship") {}

const make = Effect.gen(function* () {
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const projects = yield* ProjectStore.ProjectStoreV2;
  const git = yield* GitVcsDriver.GitVcsDriver;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const sql = yield* SqlClient.SqlClient;

  const run = (
    cwd: string,
    args: ReadonlyArray<string>,
    options: { readonly stdin?: string; readonly timeoutMs?: number } = {},
  ) =>
    git.execute({
      operation: "loom.review.authorship",
      cwd,
      args,
      allowNonZeroExit: true,
      maxOutputBytes: OUTPUT_MAX_BYTES,
      ...options,
    });

  /** The checkout the Diff panel reads for this thread and its repository root, or null. */
  const checkoutOf = Effect.fn("ReviewAuthorship.checkoutOf")(function* (threadId: ThreadId) {
    const shell = yield* orchestrator.getThreadShell(threadId);
    if (shell === null) return null;
    const cwd =
      shell.worktreePath ??
      Option.getOrNull(
        Option.map(yield* projects.get(shell.projectId), (project) => project.workspaceRoot),
      );
    if (cwd === null || !(yield* fs.exists(cwd))) return null;
    const top = yield* run(cwd, ["rev-parse", "--show-toplevel"]);
    return top.exitCode === 0 ? { shell, cwd, root: top.stdout.trim() } : null;
  });
  const rootOf = (threadId: ThreadId) =>
    checkoutOf(threadId).pipe(Effect.map((checkout) => checkout?.root ?? null));

  /**
   * HEAD and the merge base of the diff the panel shows, resolved by the driver the diff itself
   * uses (`file` narrows its numstat to one path). Null when HEAD is unborn.
   */
  const branchOf = Effect.fn("ReviewAuthorship.branchOf")(function* (
    root: string,
    baseRef: string | null,
    file?: string,
  ) {
    const head = yield* run(root, ["rev-parse", "--verify", "--quiet", "HEAD"]);
    if (head.exitCode !== 0) return null;
    const headSha = head.stdout.trim();
    const preview = yield* git.getReviewDiffPreview({
      cwd: root,
      sourceKind: "branch-range",
      metadataOnly: true,
      trackedOnly: true,
      ...(baseRef === null ? {} : { baseRef }),
      ...(file === undefined
        ? {}
        : { file: { path: file, previousPath: null, sourceKind: "branch-range" as const } }),
    });
    const source = preview.sources[0];
    const resolvedBase = source?.baseRef ?? null;
    if (resolvedBase === null) return { headSha, mergeBase: headSha, files: source?.files ?? [] };
    // The driver's comparison-ref rule: a remote-looking name is a remote-tracking ref first.
    const candidates = resolvedBase.startsWith("refs/")
      ? [resolvedBase]
      : [
          resolvedBase.includes("/")
            ? `refs/remotes/${resolvedBase}`
            : `refs/heads/${resolvedBase}`,
          resolvedBase,
        ];
    for (const candidate of candidates) {
      const mergeBase = yield* run(root, ["merge-base", "--end-of-options", candidate, "HEAD"]);
      if (mergeBase.exitCode === 0)
        return { headSha, mergeBase: mergeBase.stdout.trim(), files: source?.files ?? [] };
    }
    return yield* Effect.fail(`No common commit between ${resolvedBase} and HEAD.`);
  });

  const readCommits = (root: string, shas: ReadonlyArray<string>) =>
    shas.length === 0
      ? Effect.succeed([])
      : run(root, ["log", "--no-walk=unsorted", "--stdin", "-z", COMMIT_FORMAT], {
          stdin: `${shas.join("\n")}\n`,
        }).pipe(Effect.map((result) => parseCommits(result.stdout)));

  /** The threads named that exist here and are not deleted, in first-named order. */
  const readThreads = (threadIds: ReadonlyArray<ThreadId>) =>
    Effect.forEach(
      [...new Set(threadIds)],
      (threadId) =>
        orchestrator.getThreadShell(threadId).pipe(
          Effect.map((shell): ReadonlyArray<LoomReviewAuthorshipThread> =>
            shell === null || shell.deletedAt !== null
              ? []
              : [
                  {
                    threadId,
                    title: shell.title,
                    role: shell.workstream?.role ?? null,
                    archived: shell.archivedAt !== null,
                    lastRunAt: shell.latestRunCompletedAt
                      ? DateTime.formatIso(shell.latestRunCompletedAt)
                      : null,
                  },
                ],
          ),
        ),
      { concurrency: 8 },
    ).pipe(Effect.map((threads) => threads.flat()));

  /**
   * One file's runs; `untracked` when it is not in HEAD; `skip` when git cannot blame it (a
   * submodule); null when it ran out of time, which makes the answer incomplete.
   */
  const blameFile = (root: string, mergeBase: string, path: string) =>
    run(root, ["blame", "--incremental", `^${mergeBase}`, "--", path], {
      timeoutMs: FILE_TIMEOUT_MS,
    }).pipe(
      Effect.map((result) =>
        result.exitCode === 0
          ? { path, runs: parseIncrementalBlame(result.stdout) }
          : /no such path/.test(result.stderr)
            ? { path, runs: [], untracked: true as const }
            : ("skip" as const),
      ),
      Effect.orElseSucceed(() => null),
    );

  const authorship = Effect.fn("ReviewAuthorship.authorship")(
    function* (input: LoomReviewAuthorshipInput) {
      const root = yield* rootOf(input.threadId);
      if (root === null) return EMPTY;
      const branch = yield* branchOf(root, input.baseRef);
      if (branch === null) return EMPTY;
      const untracked = (yield* run(root, [
        "ls-files",
        "-z",
        "--others",
        "--exclude-standard",
      ])).stdout
        .split("\0")
        .filter((path) => path !== "");
      // Only files that gained lines have a line to attribute; deletions and binaries have none.
      const changed = branch.files.filter((file) => file.additions > 0).map((file) => file.path);
      const capped = changed.slice(0, MAX_FILES);
      const blamed: Array<{
        readonly path: string;
        readonly runs: ReadonlyArray<[number, number, string]>;
        readonly untracked?: true;
      }> = [];
      let failed = false;
      const finished = yield* Effect.forEach(
        capped,
        (path) =>
          blameFile(root, branch.mergeBase, path).pipe(
            Effect.map((file) => {
              if (file === null) failed = true;
              else if (file !== "skip") blamed.push(file);
            }),
          ),
        { concurrency: BLAME_CONCURRENCY, discard: true },
      ).pipe(
        Effect.timeoutOption(TOTAL_BUDGET_MS),
        // Git's background lane: blame never takes a process slot from the diff's own reads.
        Effect.provideService(GitVcsDriver.BackgroundGitWork, true),
      );

      const shas = [
        ...new Set(
          blamed.flatMap((file) =>
            file.runs.map(([, , sha]) => sha).filter((sha) => !ZERO_SHA.test(sha)),
          ),
        ),
      ];
      const commits = (yield* readCommits(root, shas)).toSorted((left, right) =>
        left.authoredAt.localeCompare(right.authoredAt),
      );
      const indexOf = new Map(commits.map((commit, index) => [commit.sha, index]));
      const files: Array<LoomReviewAuthorshipFile> = [
        ...blamed.map((file) =>
          file.untracked
            ? { path: file.path, runs: [], untracked: true as const }
            : {
                path: file.path,
                // A commit git log did not return is left unattributed, never called uncommitted.
                runs: file.runs.flatMap(([start, end, sha]): Array<[number, number, number]> => {
                  const index = ZERO_SHA.test(sha) ? -1 : indexOf.get(sha);
                  return index === undefined ? [] : [[start, end, index]];
                }),
              },
        ),
        ...untracked
          .slice(0, Math.max(0, MAX_FILES - capped.length))
          .map((path) => ({ path, runs: [], untracked: true as const })),
      ];
      return {
        mergeBase: branch.mergeBase,
        headSha: branch.headSha,
        commits,
        threads: yield* readThreads(commits.flatMap((commit) => commit.threadIds)),
        files,
        incomplete:
          failed || Option.isNone(finished) || changed.length + untracked.length > MAX_FILES,
      };
    },
    (effect, input) =>
      effect.pipe(
        Effect.mapError(
          (cause) =>
            new ReviewAuthorshipError({
              threadId: input.threadId,
              detail: typeof cause === "string" ? cause : "git failed",
              ...(typeof cause === "string" ? {} : { cause }),
            }),
        ),
      ),
  );

  const lineHistory = Effect.fn("ReviewAuthorship.lineHistory")(
    function* (input: LoomReviewLineHistoryInput) {
      const none = { commits: [], threads: [] };
      const root = yield* rootOf(input.threadId);
      if (root === null) return none;
      const branch = yield* branchOf(root, input.baseRef, input.path);
      if (branch === null) return none;
      // Line numbers are the working tree's; on a file that differs from HEAD they would not match.
      const dirty = yield* run(root, ["diff", "--quiet", "HEAD", "--", input.path]);
      if (dirty.exitCode !== 0) return none;
      const log = yield* run(root, [
        "log",
        "-z",
        "-s",
        COMMIT_FORMAT,
        `-L${input.startLine},${input.endLine}:${input.path}`,
        `${branch.mergeBase}..HEAD`,
      ]);
      if (log.exitCode !== 0) return none;
      const commits = parseCommits(log.stdout);
      return {
        commits,
        threads: yield* readThreads(commits.flatMap((commit) => commit.threadIds)),
      };
    },
    (effect, input) =>
      effect.pipe(
        Effect.mapError(
          (cause) =>
            new ReviewAuthorshipError({
              threadId: input.threadId,
              detail: typeof cause === "string" ? cause : "git failed",
              ...(typeof cause === "string" ? {} : { cause }),
            }),
        ),
      ),
  );

  /**
   * Edit-tool file changes by every thread sharing this one's checkout, between the turn's start
   * and end (or the thread's creation and now). A shell edit leaves no item, so it is not here.
   */
  const edits = Effect.fn("ReviewAuthorship.edits")(
    function* (input: LoomReviewEditsInput) {
      const checkout = yield* checkoutOf(input.threadId);
      if (checkout === null) return { threads: [] };
      const [window] =
        input.runId === null
          ? yield* sql<{ readonly from: string; readonly to: string | null }>`
              SELECT created_at AS "from", NULL AS "to"
              FROM orchestration_v2_projection_threads WHERE thread_id = ${input.threadId}`
          : yield* sql<{ readonly from: string; readonly to: string | null }>`
              SELECT COALESCE(json_extract(payload_json, '$.startedAt'), requested_at) AS "from",
                completed_at AS "to"
              FROM orchestration_v2_projection_runs
              WHERE run_id = ${input.runId} AND thread_id = ${input.threadId}`;
      if (window === undefined) return { threads: [] };
      const worktreePath = sql`CASE WHEN json_valid(t.payload_json)
        THEN json_extract(t.payload_json, '$.worktreePath') END`;
      const rows = yield* sql<{
        readonly threadId: ThreadId;
        readonly fileName: string | null;
        readonly changes: string | null;
      }>`SELECT t.thread_id AS "threadId", json_extract(i.payload_json, '$.fileName') AS "fileName",
          json_extract(i.payload_json, '$.changes') AS "changes"
        FROM orchestration_v2_projection_threads t
        JOIN orchestration_v2_projection_turn_items i
          ON i.thread_id = t.thread_id AND i.type = 'file_change'
        WHERE t.deleted_at IS NULL
          AND ${
            checkout.shell.worktreePath === null
              ? sql`t.project_id = ${checkout.shell.projectId} AND ${worktreePath} IS NULL`
              : sql`${worktreePath} = ${checkout.shell.worktreePath}`
          }
          AND i.updated_at >= ${window.from} AND i.updated_at <= ${window.to ?? "9999"}`;
      // Recorded paths are absolute or relative to the checkout; anything outside the repository is dropped.
      const filesByThread = new Map<ThreadId, Set<string>>();
      for (const row of rows) {
        const changes = decodeChanges(row.changes ?? "[]").pipe(Option.getOrElse(() => []));
        for (const name of [row.fileName, ...changes.map((change) => change.path)]) {
          if (!name) continue;
          const relative = path.relative(checkout.root, path.resolve(checkout.cwd, name));
          if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) continue;
          const files = filesByThread.get(row.threadId) ?? new Set();
          filesByThread.set(row.threadId, files.add(relative));
        }
      }
      const threads = yield* readThreads([...filesByThread.keys()]);
      return {
        threads: threads.map((thread) => ({
          ...thread,
          files: [...(filesByThread.get(thread.threadId) ?? [])].toSorted(),
        })),
      };
    },
    (effect, input) =>
      effect.pipe(
        Effect.mapError(
          (cause) =>
            new ReviewAuthorshipError({
              threadId: input.threadId,
              detail: "the edit record could not be read",
              cause,
            }),
        ),
      ),
  );

  /** Unbounded blame of a few working-tree lines: who wrote lines a question says are not its own. */
  const lineBlame = Effect.fn("ReviewAuthorship.lineBlame")(
    function* (input: LineBlameInput) {
      const none = { commits: [], threads: [] };
      const root = yield* rootOf(input.threadId);
      if (root === null) return none;
      const blame = yield* run(
        root,
        ["blame", "--incremental", `-L${input.startLine},${input.endLine}`, "--", input.path],
        { timeoutMs: FILE_TIMEOUT_MS },
      );
      if (blame.exitCode !== 0) return none;
      const owners = blame.stdout
        .split("\n")
        .flatMap((line) => {
          const header = BLAME_HEADER.exec(line);
          return header && !ZERO_SHA.test(header[1]!)
            ? [[Number(header[2]), header[1]!] as const]
            : [];
        })
        .toSorted((left, right) => left[0] - right[0]);
      // `--no-walk=unsorted` keeps the order given: the lines' order.
      const commits = yield* readCommits(root, [...new Set(owners.map(([, sha]) => sha))]);
      return {
        commits,
        threads: yield* readThreads(commits.flatMap((commit) => commit.threadIds)),
      };
    },
    (effect, input) =>
      effect.pipe(
        Effect.mapError(
          (cause) =>
            new ReviewAuthorshipError({
              threadId: input.threadId,
              detail: typeof cause === "string" ? cause : "git failed",
              ...(typeof cause === "string" ? {} : { cause }),
            }),
        ),
      ),
  );

  const commitAuthor = Effect.fn("ReviewAuthorship.commitAuthor")(
    function* (input: {
      readonly threadId: ThreadId;
      readonly baseRef: string | null;
      readonly commitSha: string;
      readonly ownerShas: ReadonlyArray<string>;
      readonly filePath: string;
    }) {
      const root = yield* rootOf(input.threadId);
      const branch = root === null ? null : yield* branchOf(root, input.baseRef);
      const onBranch =
        root === null || branch === null
          ? new Set<string>()
          : new Set(
              (yield* run(root, ["rev-list", `${branch.mergeBase}..${branch.headSha}`])).stdout
                .split("\n")
                .filter((sha) => sha !== ""),
            );
      const commits = yield* readCommits(
        root ?? "",
        [...new Set([input.commitSha, ...input.ownerShas])].filter((sha) => onBranch.has(sha)),
      );
      const bySha = new Map(commits.map((commit) => [commit.sha, commit]));
      const changedFile =
        root !== null &&
        branch !== null &&
        onBranch.has(input.commitSha) &&
        (yield* run(root, [
          "log",
          "--format=%H",
          `${branch.mergeBase}..${branch.headSha}`,
          "--",
          input.filePath,
        ])).stdout
          .split("\n")
          .includes(input.commitSha);
      return {
        commit: bySha.get(input.commitSha) ?? null,
        owners: input.ownerShas.map((sha) => bySha.get(sha) ?? null),
        threads: yield* readThreads(commits.flatMap((commit) => commit.threadIds)),
        changedFile,
      };
    },
    (effect, input) =>
      effect.pipe(
        Effect.mapError(
          (cause) =>
            new ReviewAuthorshipError({
              threadId: input.threadId,
              detail: typeof cause === "string" ? cause : "git failed",
              ...(typeof cause === "string" ? {} : { cause }),
            }),
        ),
      ),
  );

  return ReviewAuthorship.of({ authorship, lineHistory, edits, lineBlame, commitAuthor });
});

export const layer = Layer.effect(ReviewAuthorship, make);
