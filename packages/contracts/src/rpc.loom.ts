// Loom's WebSocket RPCs, spliced into `WsRpcGroup` by ONE marked line in `rpc.ts`; handlers are in
// `apps/server/src/loom/wsMethods.ts`, scopes in a marked block of `auth/RpcAuthorization.ts`.
// Covers the drafter methods (`loom.handoffDraft` / `loom.retroDraft`, typed in `server.ts`), the
// goal methods, and the spend reads served by `LoomUsageLedger` and `LoomSpendTable`.
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Rpc from "effect/rpc/Rpc";

import { EnvironmentAuthorizationError } from "./auth.ts";
import { LoomContextUsageInput, LoomContextUsageResult } from "./contextUsage.loom.ts";
import {
  EventId,
  GoalId,
  GoalTaskId,
  IsoDateTime,
  MessageId,
  NonNegativeInt,
  PositiveInt,
  RunId,
  ThreadId,
  TrimmedNonEmptyString,
} from "./baseSchemas.ts";
import {
  LoomCancelReason,
  LoomGoalShell,
  LoomHumanStep,
  LoomOutcome,
  LoomRouteKind,
  WorkOutcomeRecord,
} from "./orchestrationV2.loom.ts";
import { OrchestrationV2ThreadShell } from "./orchestrationV2.ts";
import {
  UsageLimitSourceError,
  UsageLimitSourceLoginFinishInput,
  UsageLimitSourceLoginFinishResult,
  UsageLimitSourceLoginStartInput,
  UsageLimitSourceLoginStartResult,
} from "./providerUsageLimits.ts";
import { ReviewDiffFileContentsInput, ReviewDiffFileContentsResult } from "./review.ts";
import {
  CodeQueryInput,
  CodeQueryResult,
  DocumentQueryAuthorInput,
  DocumentQueryAuthorResult,
  DocumentQueryInput,
  DocumentQueryPromoteInput,
  DocumentQueryPromoteResult,
  DocumentQueryResult,
  HandoffDraftInput,
  HandoffDraftResult,
  RetroDraftInput,
  RetroDraftResult,
} from "./server.ts";

export const LOOM_WS_METHODS = {
  goalUpdate: "loom.goal.update",
  goalTaskEdit: "loom.goal.task.edit",
  // A goal the cold shell snapshot left out (it carries only its threads' goals).
  goalGet: "loom.goal.get",
  // The steps left for the human that are done or dismissed; the open ones ride the shell stream.
  humanStepsClosed: "loom.humanSteps.closed",
  // 3b — the drafters.
  handoffDraft: "loom.handoffDraft",
  retroDraft: "loom.retroDraft",
  // Query threads: ask the document's author's read-only fork; promote an exchange to it.
  documentQuery: "loom.documentQuery",
  documentQueryAuthor: "loom.documentQueryAuthor",
  documentQueryPromote: "loom.documentQueryPromote",
  // Code query threads: ask the thread that committed the selected lines, in its read-only fork.
  codeQuery: "loom.codeQuery",
  // 3d-4 — seam 11's spend reads (DL-438).
  threadSpend: "loom.threadSpend",
  topSpend: "loom.topSpend",
  // QA fixes — the node timeline's event history (V1's lifecycle pull).
  threadHistory: "loom.threadHistory",
  // The consult card's Stop: ends one running consult, never the asker's turn.
  consultCancel: "loom.consult.cancel",
  // The workstream surface's Prompt button: where a thread's captured system prompt is.
  promptCapture: "loom.promptCapture",
  // Thread search: the shell of a thread the shell stream does not carry (an archived root).
  threadShell: "loom.threadShell",
  // The hub login reminder's Log in… dialog: cliproxy's OAuth flow, run by the server.
  usageLimitSourceLoginStart: "usageLimitSource.login.start",
  usageLimitSourceLoginFinish: "usageLimitSource.login.finish",
  // Change review (plans/change-review/plan.mdx §5): the snapshot intervals of a thread.
  reviewIntervals: "loom.review.intervals",
  reviewDiff: "loom.review.diff",
  reviewFileContents: "loom.review.fileContents",
  // Diff author query (plans/diff-author-query/plan.mdx §3): who wrote the whole-branch diff's lines.
  reviewAuthorship: "loom.review.authorship",
  reviewLineHistory: "loom.review.lineHistory",
  // Per-child diffs (plans/sub-thread-diffs-and-isolation/intent.mdx §2): who else edited files.
  reviewEdits: "loom.review.edits",
  // Loom deploys (plans/loom-deploy-redesign/plan.mdx §4): the Deploy control and every client's
  // view of a deploy's stage, beside the startup notice and the restart warning.
  subscribeDeploy: "loom.subscribeDeploy",
  startDeploy: "loom.startDeploy",
  cancelDeploy: "loom.cancelDeploy",
  // Phone app updates (plans/mobile-self-hosted-updates/plan.mdx §3): the stored APKs and a link to one.
  subscribeMobileApp: "loom.subscribeMobileApp",
  mobileApkUrl: "loom.mobileApkUrl",
  // Context-viz experiment (plans/context-viz-experiment/plan.mdx §2.3): a pi thread's window, read from its jsonl.
  contextUsage: "loom.contextUsage",
} as const;

/** Every Loom ws method fails with this (plus the group's authorization error). */
export class LoomWsMethodError extends Schema.TaggedError<LoomWsMethodError>()(
  "LoomWsMethodError",
  {
    method: Schema.String,
    message: Schema.String,
    cause: Schema.optional(Schema.Defect()),
  },
) {}

const LoomWsError = Schema.Union([LoomWsMethodError, EnvironmentAuthorizationError]);

/** Every goal write answers with the goal as it now stands (also published on the goal stream). */
export const LoomGoalWriteResult = Schema.Struct({ goal: LoomGoalShell });
export type LoomGoalWriteResult = typeof LoomGoalWriteResult.Type;

/** `loom.goal.get`: the goal, or null when it does not exist or was deleted. */
export const LoomGoalGetInput = Schema.Struct({ goalId: GoalId });
export type LoomGoalGetInput = typeof LoomGoalGetInput.Type;
export const LoomGoalGetResult = Schema.Struct({ goal: Schema.NullOr(LoomGoalShell) });
export type LoomGoalGetResult = typeof LoomGoalGetResult.Type;

/** `loom.humanSteps.closed`: done and dismissed steps, the last closed first, 50 unless asked for more. */
export const LoomHumanStepsClosedInput = Schema.Struct({
  limit: Schema.optionalKey(PositiveInt.check(Schema.isLessThanOrEqualTo(500))),
});
export type LoomHumanStepsClosedInput = typeof LoomHumanStepsClosedInput.Type;
export const LoomHumanStepsClosedResult = Schema.Struct({ steps: Schema.Array(LoomHumanStep) });
export type LoomHumanStepsClosedResult = typeof LoomHumanStepsClosedResult.Type;

/** `loom.goal.update`: at least one field; an empty `description` clears it. */
export const LoomGoalUpdateInput = Schema.Struct({
  goalId: GoalId,
  title: Schema.optional(TrimmedNonEmptyString),
  description: Schema.optional(Schema.String),
  slug: Schema.optional(TrimmedNonEmptyString),
});
export type LoomGoalUpdateInput = typeof LoomGoalUpdateInput.Type;

/**
 * One Tasks-panel edit on the server's current tree, touching only the task it names, so a stale
 * panel cannot delete or revert agents' writes. `setDone` is absolute, not a flip. `remove` lists
 * the subtree the panel showed; the server refuses it if the live subtree holds any other task.
 */
export const LoomGoalTaskEdit = Schema.Union([
  Schema.TaggedStruct("add", {
    parentTaskId: Schema.NullOr(GoalTaskId),
    text: TrimmedNonEmptyString,
  }),
  Schema.TaggedStruct("setDone", { taskId: GoalTaskId, done: Schema.Boolean }),
  Schema.TaggedStruct("rename", { taskId: GoalTaskId, text: TrimmedNonEmptyString }),
  Schema.TaggedStruct("remove", { taskId: GoalTaskId, seenTaskIds: Schema.Array(GoalTaskId) }),
]);
export type LoomGoalTaskEdit = typeof LoomGoalTaskEdit.Type;

/** `loom.goal.task.edit`: one task-level edit; a task the goal no longer has is refused. */
export const LoomGoalTaskEditInput = Schema.Struct({ goalId: GoalId, edit: LoomGoalTaskEdit });
export type LoomGoalTaskEditInput = typeof LoomGoalTaskEditInput.Type;

/**
 * One thread's spend from the usage ledger and its eval scripts' calls (seam 11; `cachedTokens` =
 * cache read + write). `scriptCostUsd` is the scripts' part of `costUsd`; an older server omits it.
 */
export const LoomThreadSpend = Schema.Struct({
  costUsd: Schema.Number,
  inputTokens: Schema.Number,
  outputTokens: Schema.Number,
  cachedTokens: Schema.Number,
  scriptCostUsd: Schema.Number.pipe(Schema.withDecodingDefault(Effect.succeed(0))),
});
export type LoomThreadSpend = typeof LoomThreadSpend.Type;

/** `loom.threadSpend`: lifetime spend for a batch of threads (the workstream surface's and chips' lookup). */
export const LoomThreadSpendInput = Schema.Struct({
  threadIds: Schema.Array(ThreadId).check(Schema.isMaxLength(200)),
});
export type LoomThreadSpendInput = typeof LoomThreadSpendInput.Type;

/** A thread with no ledger rows is absent from `spend`. */
export const LoomThreadSpendResult = Schema.Struct({
  spend: Schema.Record(ThreadId, LoomThreadSpend),
});
export type LoomThreadSpendResult = typeof LoomThreadSpendResult.Type;

/** How the Cost tab's spend table cuts threads into rows. */
export const LoomSpendGroupBy = Schema.Literals(["workstream", "goal", "thread"]);
export type LoomSpendGroupBy = typeof LoomSpendGroupBy.Type;

/**
 * `loom.topSpend`: spend since a start, grouped into rows, costliest first. The server floors the
 * start to five minutes; `lastHours` is worked out there so a rolling period keeps one query key.
 * `goalId` (null = threads with no goal) and `workstreamId` (a root thread) narrow to what is under
 * an opened row; `groupBy` cuts what is left.
 */
export const LoomTopSpendInput = Schema.Struct({
  period: Schema.Union([
    Schema.Struct({ since: IsoDateTime }),
    Schema.Struct({ lastHours: PositiveInt }),
  ]),
  groupBy: LoomSpendGroupBy,
  goalId: Schema.optionalKey(Schema.NullOr(GoalId)),
  workstreamId: Schema.optionalKey(ThreadId),
  limit: PositiveInt.check(Schema.isLessThanOrEqualTo(100)),
});
export type LoomTopSpendInput = typeof LoomTopSpendInput.Type;

/**
 * One row of the spend table. `kind` is the request's `groupBy`, except that a workstream whose only
 * thread with spend is its root comes back as that thread's row. `id` is the root thread, goal (null
 * = "No goal") or thread; `role` is set on thread rows only. `threadCount` counts threads with spend
 * in the period. `scriptCostUsd` and `consultCostUsd` are parts of `costUsd`.
 */
export const LoomSpendRow = Schema.Struct({
  kind: LoomSpendGroupBy,
  id: Schema.NullOr(Schema.String),
  title: Schema.NullOr(Schema.String),
  role: Schema.NullOr(Schema.String),
  threadCount: NonNegativeInt,
  lastActivityAt: IsoDateTime,
  costUsd: Schema.Number,
  scriptCostUsd: Schema.Number,
  consultCostUsd: Schema.Number,
});
export type LoomSpendRow = typeof LoomSpendRow.Type;

/**
 * The proxy log's figures for the period, at pi's prices: everything it served (`costUsd`), the part
 * of the held threads' spend it served, calls with no tag, and calls pi has no price for.
 * `behindSince` is null while the proxy-log reader is current, else how far it has read.
 */
export const LoomSpendProxyTotal = Schema.Struct({
  costUsd: Schema.Number,
  threadsCostUsd: Schema.Number,
  untaggedCostUsd: Schema.Number,
  unpricedCalls: NonNegativeInt,
  behindSince: Schema.NullOr(IsoDateTime),
});
export type LoomSpendProxyTotal = typeof LoomSpendProxyTotal.Type;

/**
 * `since` is the start the server used; `rest` sums the rows past `limit`. `proxy` is null on a
 * machine with no proxy log and on a filtered request.
 */
export const LoomTopSpendResult = Schema.Struct({
  since: IsoDateTime,
  rows: Schema.Array(LoomSpendRow),
  rest: Schema.Struct({ count: NonNegativeInt, costUsd: Schema.Number }),
  proxy: Schema.NullOr(LoomSpendProxyTotal),
});
export type LoomTopSpendResult = typeof LoomTopSpendResult.Type;

/**
 * One submitted outcome and the report that submit wrote (each `thread.report-set`
 * immediately precedes its `thread.outcome-recorded`); `reportPath` is null when
 * the submit set none.
 */
export const LoomThreadOutcome = Schema.Struct({
  ...WorkOutcomeRecord.fields,
  reportPath: Schema.NullOr(TrimmedNonEmptyString),
});
export type LoomThreadOutcome = typeof LoomThreadOutcome.Type;

const historyEvent = { eventId: EventId, at: IsoDateTime } as const;

/**
 * One entry of a thread's event history: each submitted outcome, flag raised
 * and cleared (a yield is the `awaiting_orchestrator` flag, its resume the
 * clear), gate route taken or rework round accepted, and plan outcome set or
 * cleared. Reasons stay strings: V1-imported events carry V1's reasons.
 */
export const LoomThreadHistoryEntry = Schema.Union([
  Schema.Struct({ type: Schema.Literal("outcome"), ...LoomThreadOutcome.fields }),
  Schema.Struct({
    type: Schema.Literal("attention-raised"),
    ...historyEvent,
    reason: TrimmedNonEmptyString,
  }),
  /** A null `reason` cleared every flag. */
  Schema.Struct({
    type: Schema.Literal("attention-cleared"),
    ...historyEvent,
    reason: Schema.NullOr(TrimmedNonEmptyString),
  }),
  Schema.Struct({
    type: Schema.Literal("route-taken"),
    ...historyEvent,
    to: ThreadId,
    round: NonNegativeInt,
    kind: LoomRouteKind,
  }),
  Schema.Struct({
    type: Schema.Literal("rework-accepted"),
    ...historyEvent,
    sourceThreadId: ThreadId,
    round: NonNegativeInt,
  }),
  /** A null `outcome` reopened the thread. */
  Schema.Struct({
    type: Schema.Literal("outcome-set"),
    ...historyEvent,
    outcome: Schema.NullOr(LoomOutcome),
    reason: Schema.optional(LoomCancelReason), // loom: cancel reason
  }),
]);
export type LoomThreadHistoryEntry = typeof LoomThreadHistoryEntry.Type;

/** `loom.threadHistory`: a thread's event history, oldest first. */
export const LoomThreadHistoryInput = Schema.Struct({ threadId: ThreadId });
export type LoomThreadHistoryInput = typeof LoomThreadHistoryInput.Type;

export const LoomThreadHistoryResult = Schema.Struct({
  entries: Schema.Array(LoomThreadHistoryEntry),
});
export type LoomThreadHistoryResult = typeof LoomThreadHistoryResult.Type;

/** `loom.consult.cancel`: `stopped` is false when the consult had already ended. */
export const LoomConsultCancelInput = Schema.Struct({ consultId: Schema.String });
export type LoomConsultCancelInput = typeof LoomConsultCancelInput.Type;
export const LoomConsultCancelResult = Schema.Struct({ stopped: Schema.Boolean });
export type LoomConsultCancelResult = typeof LoomConsultCancelResult.Type;

/**
 * `loom.promptCapture`: the absolute paths of a thread's captured system prompt
 * (`latest`, rewritten at every agent start; `first`, the kickoff). Each is null
 * while no such capture exists. Asked on demand, never carried on the shell.
 */
export const LoomPromptCaptureInput = Schema.Struct({ threadId: ThreadId });
export type LoomPromptCaptureInput = typeof LoomPromptCaptureInput.Type;
export const LoomPromptCaptureResult = Schema.Struct({
  latest: Schema.NullOr(Schema.String),
  first: Schema.NullOr(Schema.String),
});
export type LoomPromptCaptureResult = typeof LoomPromptCaptureResult.Type;

/**
 * `loom.threadShell`: one thread's shell, archived included, or null when it
 * does not exist. The shell stream drops archived threads, so a client opening
 * an archived root from thread search asks for its shell here.
 */
export const LoomThreadShellInput = Schema.Struct({ threadId: ThreadId });
export type LoomThreadShellInput = typeof LoomThreadShellInput.Type;
export const LoomThreadShellResult = Schema.Struct({
  thread: Schema.NullOr(OrchestrationV2ThreadShell),
});
export type LoomThreadShellResult = typeof LoomThreadShellResult.Type;

/** `repo` (the worktree's own git) · `nested_repo` (a repository inside it) · `artifact_path` (a declared ignored folder). */
export const LoomReviewSourceKind = Schema.Literals(["repo", "nested_repo", "artifact_path"]);
export type LoomReviewSourceKind = typeof LoomReviewSourceKind.Type;

/** A review source of the thread's worktree; `prefix` maps its paths onto worktree-relative ones. */
export const LoomReviewSource = Schema.Struct({
  id: TrimmedNonEmptyString,
  kind: LoomReviewSourceKind,
  /** `Repo` · `workbench/` · `.artifacts/` */
  title: TrimmedNonEmptyString,
  /** Worktree-relative root with a trailing `/` (a nested repo), else empty. */
  prefix: Schema.String,
});
export type LoomReviewSource = typeof LoomReviewSource.Type;

/** Files a closed interval changed per source kind, git imports excluded. */
export const LoomReviewChangeCounts = Schema.Struct({
  repo: NonNegativeInt,
  nested_repo: NonNegativeInt,
  artifact_path: NonNegativeInt,
});
export type LoomReviewChangeCounts = typeof LoomReviewChangeCounts.Type;

/**
 * The span between a human message's snapshot and the next one's (closed), or now (`live`).
 * `id` is the closing message id, or `"live"`; `sender` is null for the user's own message and
 * the name of a reply relayed from Slack (its `[Slack reply from <name>]` first line) otherwise.
 */
export const LoomReviewInterval = Schema.Struct({
  id: TrimmedNonEmptyString,
  from: Schema.Struct({
    messageId: MessageId,
    at: IsoDateTime,
    firstLine: Schema.String,
    sender: Schema.NullOr(Schema.String),
  }),
  to: Schema.NullOr(Schema.Struct({ messageId: MessageId, at: IsoDateTime })),
  /** Null for the live interval, which is counted only when its diff is read. */
  changedBySource: Schema.NullOr(LoomReviewChangeCounts),
});
export type LoomReviewInterval = typeof LoomReviewInterval.Type;

/** `loom.review.intervals`: newest first, the live interval leading once the thread has a snapshot. */
export const LoomReviewIntervalsInput = Schema.Struct({ threadId: ThreadId });
export type LoomReviewIntervalsInput = typeof LoomReviewIntervalsInput.Type;
export const LoomReviewIntervalsResult = Schema.Struct({
  intervals: Schema.Array(LoomReviewInterval),
  sources: Schema.Array(LoomReviewSource),
});
export type LoomReviewIntervalsResult = typeof LoomReviewIntervalsResult.Type;

export const LoomReviewFileStat = Schema.Struct({
  /** Worktree-relative (the source's prefix applied). */
  path: Schema.String,
  previousPath: Schema.NullOr(Schema.String),
  additions: Schema.Number,
  deletions: Schema.Number,
  status: Schema.Literals(["added", "modified", "deleted", "renamed"]),
  /** Blob sizes, null on the side the file is absent from; known before anything is highlighted. */
  oldBytes: Schema.NullOr(Schema.Number),
  newBytes: Schema.NullOr(Schema.Number),
});
export type LoomReviewFileStat = typeof LoomReviewFileStat.Type;

/** One source's patch over an interval, bounded like `review.getDiffPreview`'s; paths carry the prefix. */
export const LoomReviewChangeSource = Schema.Struct({
  ...LoomReviewSource.fields,
  fromCommit: TrimmedNonEmptyString,
  toCommit: TrimmedNonEmptyString,
  diff: Schema.String,
  diffHash: TrimmedNonEmptyString,
  truncated: Schema.Boolean,
  files: Schema.Array(LoomReviewFileStat),
});
export type LoomReviewChangeSource = typeof LoomReviewChangeSource.Type;

/** `loom.review.diff`: `intervalId` `"live"` captures the worktree first; `file` narrows to one path. */
export const LoomReviewDiffInput = Schema.Struct({
  threadId: ThreadId,
  intervalId: TrimmedNonEmptyString,
  sourceKinds: Schema.Array(LoomReviewSourceKind),
  ignoreWhitespace: Schema.Boolean,
  file: Schema.optionalKey(
    Schema.Struct({ path: Schema.NonEmptyString, previousPath: Schema.NullOr(Schema.String) }),
  ),
});
export type LoomReviewDiffInput = typeof LoomReviewDiffInput.Type;
export const LoomReviewDiffResult = Schema.Struct({
  generatedAt: Schema.DateTimeUtc,
  sources: Schema.Array(LoomReviewChangeSource),
});
export type LoomReviewDiffResult = typeof LoomReviewDiffResult.Type;

/**
 * `loom.review.fileContents`: both sides of one file, read from the two snapshot commits a
 * `loom.review.diff` source named, so they match the patch exactly. Paths are worktree-relative.
 */
export const LoomReviewFileContentsInput = Schema.Struct({
  threadId: ThreadId,
  sourceId: TrimmedNonEmptyString,
  fromCommit: TrimmedNonEmptyString,
  toCommit: TrimmedNonEmptyString,
  changeType: ReviewDiffFileContentsInput.fields.changeType,
  oldPath: TrimmedNonEmptyString,
  newPath: TrimmedNonEmptyString,
});
export type LoomReviewFileContentsInput = typeof LoomReviewFileContentsInput.Type;

/** A branch commit that owns a changed line; `threadIds` are its `Loom-Thread` trailers, de-duplicated. */
export const LoomReviewAuthorshipCommit = Schema.Struct({
  sha: TrimmedNonEmptyString,
  /** First line, at most 300 characters. */
  subject: Schema.String,
  gitAuthor: Schema.String,
  /** Author date: stable across rebase and amend. */
  authoredAt: IsoDateTime,
  threadIds: Schema.Array(ThreadId),
});
export type LoomReviewAuthorshipCommit = typeof LoomReviewAuthorshipCommit.Type;

/** A thread a trailer names that this server holds and has not deleted. */
export const LoomReviewAuthorshipThread = Schema.Struct({
  threadId: ThreadId,
  title: Schema.String,
  role: Schema.NullOr(Schema.String),
  archived: Schema.Boolean,
  /** When its latest run finished. */
  lastRunAt: Schema.NullOr(IsoDateTime),
});
export type LoomReviewAuthorshipThread = typeof LoomReviewAuthorshipThread.Type;

/**
 * `runs` are `[start, end, commitIndex]`: new-side line numbers, inclusive; `commitIndex` indexes
 * `commits`, -1 is uncommitted. Lines older than the merge base have no run.
 */
export const LoomReviewAuthorshipFile = Schema.Struct({
  path: Schema.String,
  runs: Schema.Array(Schema.Tuple([Schema.Number, Schema.Number, Schema.Number])),
  /** A file not in HEAD: every line is uncommitted and `runs` is empty. */
  untracked: Schema.optionalKey(Schema.Literal(true)),
});
export type LoomReviewAuthorshipFile = typeof LoomReviewAuthorshipFile.Type;

/**
 * `loom.review.authorship`: who wrote each changed line of the thread's whole-branch diff (the
 * working tree against the merge base). `baseRef` is the base the panel asked its diff for: the
 * user's pick, or null for the automatic base the whole-branch view resolves.
 */
export const LoomReviewAuthorshipInput = Schema.Struct({
  threadId: ThreadId,
  baseRef: Schema.NullOr(TrimmedNonEmptyString),
});
export type LoomReviewAuthorshipInput = typeof LoomReviewAuthorshipInput.Type;
export const LoomReviewAuthorshipResult = Schema.Struct({
  mergeBase: Schema.NullOr(Schema.String),
  headSha: Schema.NullOr(Schema.String),
  /** Oldest first: a thread's colour follows its first commit on the branch. */
  commits: Schema.Array(LoomReviewAuthorshipCommit),
  threads: Schema.Array(LoomReviewAuthorshipThread),
  files: Schema.Array(LoomReviewAuthorshipFile),
  /** The file cap or time budget was hit; a file without an entry has no author. */
  incomplete: Schema.Boolean,
});
export type LoomReviewAuthorshipResult = typeof LoomReviewAuthorshipResult.Type;

/**
 * `loom.review.lineHistory`: the branch commits that touched these new-side lines, newest first;
 * none when the file differs from HEAD, since the line numbers would not match.
 */
export const LoomReviewLineHistoryInput = Schema.Struct({
  threadId: ThreadId,
  baseRef: Schema.NullOr(TrimmedNonEmptyString),
  path: TrimmedNonEmptyString,
  startLine: PositiveInt,
  endLine: PositiveInt,
});
export type LoomReviewLineHistoryInput = typeof LoomReviewLineHistoryInput.Type;
export const LoomReviewLineHistoryResult = Schema.Struct({
  commits: Schema.Array(LoomReviewAuthorshipCommit),
  threads: Schema.Array(LoomReviewAuthorshipThread),
});
export type LoomReviewLineHistoryResult = typeof LoomReviewLineHistoryResult.Type;

/**
 * `loom.review.edits`: the files each thread working in this thread's checkout changed with its
 * edit tools during one of this thread's turns (`runId`), or during its life so far (null). Shell
 * edits are not recorded anywhere, so a file missing here may still have been changed by anyone.
 */
export const LoomReviewEditsInput = Schema.Struct({
  threadId: ThreadId,
  runId: Schema.NullOr(RunId),
});
export type LoomReviewEditsInput = typeof LoomReviewEditsInput.Type;
export const LoomReviewEditsResult = Schema.Struct({
  /** This thread among them; `files` are relative to its repository root. */
  threads: Schema.Array(
    Schema.Struct({ ...LoomReviewAuthorshipThread.fields, files: Schema.Array(Schema.String) }),
  ),
});
export type LoomReviewEditsResult = typeof LoomReviewEditsResult.Type;

/**
 * One merged PR of a deploy; `summary` and `kind` come from its merge commit's `Loom-Summary:` /
 * `Loom-Kind:` trailers (written by `pnpm ship`) and are null for a PR merged without them.
 */
export const LoomDeployChange = Schema.Struct({
  pr: Schema.Number,
  title: Schema.String,
  summary: Schema.NullOr(Schema.String),
  kind: Schema.NullOr(Schema.Literals(["noticeable", "behind"])),
  threadId: Schema.NullOr(ThreadId),
  url: Schema.String,
});
export type LoomDeployChange = typeof LoomDeployChange.Type;

const LoomDeployRelease = Schema.Struct({ id: Schema.String, sha: Schema.String });

/**
 * `<stateDir>/deploy-notice.json`, written by the release runner before it starts a server; `id` is the
 * browser's once-only key. `reason`, `restored` and `lostSince` are set only on a rollback.
 */
export const LoomDeployNotice = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literals(["updated", "rolled-back"]),
  reason: Schema.NullOr(Schema.Literals(["health-check", "manual"])),
  at: IsoDateTime,
  release: LoomDeployRelease,
  restored: Schema.NullOr(LoomDeployRelease),
  lostSince: Schema.NullOr(IsoDateTime),
  headline: Schema.NullOr(Schema.String),
  changes: Schema.Array(LoomDeployChange),
});
export type LoomDeployNotice = typeof LoomDeployNotice.Type;

export const LoomDeployRestartReason = Schema.Literals(["deploy", "rollback", "restart"]);
export type LoomDeployRestartReason = typeof LoomDeployRestartReason.Type;

/**
 * `<stateDir>/deploy-status.json`: the stage of the current or last deploy, written by `loom-deploy`'s
 * engine before the switch and by the release runner after it. A release re-run by `retry` reports
 * `switching`; a no-return deploy whose watch failed with Loom still up stays `watching` with `reason`.
 */
export const LoomDeployStatus = Schema.Struct({
  id: Schema.String,
  sha: Schema.String,
  version: Schema.NullOr(Schema.String),
  phase: Schema.Literals([
    "building",
    "checking",
    "switching",
    "watching",
    "live",
    "put-back",
    "held",
    "called-off",
  ]),
  origin: Schema.Literals(["loom", "cli", "slack"]),
  /** Device label, Unix user and thread id, or Slack sender. */
  who: Schema.NullOr(Schema.String),
  noReturn: Schema.Boolean,
  startedAt: IsoDateTime,
  /** The estimate of when Loom goes down. */
  stopAt: Schema.NullOr(IsoDateTime),
  watchUntil: Schema.NullOr(IsoDateTime),
  /** Plain words: why it was called off, put back or held. */
  reason: Schema.NullOr(Schema.String),
  bridge: Schema.NullOr(Schema.Literals(["connected", "fault"])),
  at: IsoDateTime,
});
export type LoomDeployStatus = typeof LoomDeployStatus.Type;

/**
 * `loom.subscribeDeploy`: `available` first on a server that can deploy itself, then the startup
 * notice (when there is one), the status (when it changed in the last 24 hours), then each restart
 * warning and status change. `available` is sent again whenever `prsBehind` or `ahead` changes.
 */
export const LoomDeployEvent = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("available"),
    release: LoomDeployRelease,
    /** The median start-to-stop of recent deploys: Loom goes down this long after Deploy. */
    stopAfterSeconds: Schema.Number,
    /** The branch a bare deploy builds, the store's `defaultRef`; absent from an older server. */
    ref: Schema.optional(Schema.String),
    /** PRs merged to the default branch since this release; absent while unknown. */
    prsBehind: Schema.optional(Schema.Number),
    /** The release has commits the default branch lacks; absent while unknown. */
    ahead: Schema.optional(Schema.Boolean),
  }),
  Schema.Struct({ type: Schema.Literal("status"), status: LoomDeployStatus }),
  Schema.Struct({ type: Schema.Literal("notice"), notice: LoomDeployNotice }),
  Schema.Struct({
    type: Schema.Literal("restarting"),
    at: IsoDateTime,
    reason: LoomDeployRestartReason,
    releaseId: Schema.String,
  }),
]);
export type LoomDeployEvent = typeof LoomDeployEvent.Type;

/**
 * The phone app's update state (plans/mobile-self-hosted-updates/plan.mdx §3). The app reading it may
 * be several releases behind the server, so this shape grows only by optional fields and carries no
 * enumerations.
 */
export const LoomMobileApk = Schema.Struct({
  /** The commit it was built from; equals the build stamp inside it. */
  sha: Schema.String,
  committedAt: IsoDateTime,
  builtAt: IsoDateTime,
  bytes: Schema.Number,
});
export type LoomMobileApk = typeof LoomMobileApk.Type;

/** A build for the running release: `failed` is null while it runs, then the reason in plain words. */
export const LoomMobileBuild = Schema.Struct({
  sha: Schema.String,
  startedAt: IsoDateTime,
  failed: Schema.NullOr(Schema.String),
});
export type LoomMobileBuild = typeof LoomMobileBuild.Type;

/** `loom.subscribeMobileApp`'s every value: the stored APKs newest first, and which one matches. */
export const LoomMobileAppState = Schema.Struct({
  apks: Schema.Array(LoomMobileApk),
  /** The matching APK's sha; null when none matches the running release. */
  current: Schema.NullOr(Schema.String),
  build: Schema.NullOr(LoomMobileBuild),
});
export type LoomMobileAppState = typeof LoomMobileAppState.Type;

/** `<stateDir>/mobile-app.json`, written by `loom-deploy`: the stream's value plus each APK's path. */
export const LoomMobileAppFile = Schema.Struct({
  ...LoomMobileAppState.fields,
  apks: Schema.Array(Schema.Struct({ ...LoomMobileApk.fields, file: Schema.String })),
});
export type LoomMobileAppFile = typeof LoomMobileAppFile.Type;

export const LoomMobileApkUrlInput = Schema.Struct({ sha: Schema.String });
export type LoomMobileApkUrlInput = typeof LoomMobileApkUrlInput.Type;
/** A signed link, relative to the server's origin, that needs no session; `expiresAt` in epoch ms. */
export const LoomMobileApkUrlResult = Schema.Struct({
  relativeUrl: Schema.String,
  expiresAt: Schema.Number,
});
export type LoomMobileApkUrlResult = typeof LoomMobileApkUrlResult.Type;

const goalRpc = <Tag extends string, Payload extends Schema.Top>(tag: Tag, payload: Payload) =>
  Rpc.make(tag, { payload, success: LoomGoalWriteResult, error: LoomWsError });

/** The members `rpc.ts` spreads into `WsRpcGroup`. */
export const LoomWsRpcs = [
  goalRpc(LOOM_WS_METHODS.goalUpdate, LoomGoalUpdateInput),
  goalRpc(LOOM_WS_METHODS.goalTaskEdit, LoomGoalTaskEditInput),
  Rpc.make(LOOM_WS_METHODS.goalGet, {
    payload: LoomGoalGetInput,
    success: LoomGoalGetResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.humanStepsClosed, {
    payload: LoomHumanStepsClosedInput,
    success: LoomHumanStepsClosedResult,
    error: LoomWsError,
  }),
  // 3b — the drafters.
  Rpc.make(LOOM_WS_METHODS.handoffDraft, {
    payload: HandoffDraftInput,
    success: HandoffDraftResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.retroDraft, {
    payload: RetroDraftInput,
    success: RetroDraftResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.documentQuery, {
    payload: DocumentQueryInput,
    success: DocumentQueryResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.documentQueryAuthor, {
    payload: DocumentQueryAuthorInput,
    success: DocumentQueryAuthorResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.documentQueryPromote, {
    payload: DocumentQueryPromoteInput,
    success: DocumentQueryPromoteResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.codeQuery, {
    payload: CodeQueryInput,
    success: CodeQueryResult,
    error: LoomWsError,
  }),
  // 3d-4 — seam 11 (DL-438).
  Rpc.make(LOOM_WS_METHODS.threadSpend, {
    payload: LoomThreadSpendInput,
    success: LoomThreadSpendResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.topSpend, {
    payload: LoomTopSpendInput,
    success: LoomTopSpendResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.threadHistory, {
    payload: LoomThreadHistoryInput,
    success: LoomThreadHistoryResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.consultCancel, {
    payload: LoomConsultCancelInput,
    success: LoomConsultCancelResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.promptCapture, {
    payload: LoomPromptCaptureInput,
    success: LoomPromptCaptureResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.threadShell, {
    payload: LoomThreadShellInput,
    success: LoomThreadShellResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.reviewIntervals, {
    payload: LoomReviewIntervalsInput,
    success: LoomReviewIntervalsResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.reviewDiff, {
    payload: LoomReviewDiffInput,
    success: LoomReviewDiffResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.reviewFileContents, {
    payload: LoomReviewFileContentsInput,
    success: ReviewDiffFileContentsResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.reviewAuthorship, {
    payload: LoomReviewAuthorshipInput,
    success: LoomReviewAuthorshipResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.reviewLineHistory, {
    payload: LoomReviewLineHistoryInput,
    success: LoomReviewLineHistoryResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.reviewEdits, {
    payload: LoomReviewEditsInput,
    success: LoomReviewEditsResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.contextUsage, {
    payload: LoomContextUsageInput,
    success: LoomContextUsageResult,
    error: LoomWsError,
  }),
  Rpc.make(LOOM_WS_METHODS.subscribeDeploy, {
    payload: Schema.Struct({}),
    success: LoomDeployEvent,
    error: LoomWsError,
    stream: true,
  }),
  // No input: the control deploys the default branch and never carries --no-return.
  Rpc.make(LOOM_WS_METHODS.startDeploy, { payload: Schema.Struct({}), error: LoomWsError }),
  Rpc.make(LOOM_WS_METHODS.cancelDeploy, { payload: Schema.Struct({}), error: LoomWsError }),
  Rpc.make(LOOM_WS_METHODS.subscribeMobileApp, {
    payload: Schema.Struct({}),
    success: LoomMobileAppState,
    error: LoomWsError,
    stream: true,
  }),
  Rpc.make(LOOM_WS_METHODS.mobileApkUrl, {
    payload: LoomMobileApkUrlInput,
    success: LoomMobileApkUrlResult,
    error: LoomWsError,
  }),
  // The hub's own error text reaches the dialog, so these fail with the source's error.
  Rpc.make(LOOM_WS_METHODS.usageLimitSourceLoginStart, {
    payload: UsageLimitSourceLoginStartInput,
    success: UsageLimitSourceLoginStartResult,
    error: Schema.Union([UsageLimitSourceError, EnvironmentAuthorizationError]),
  }),
  Rpc.make(LOOM_WS_METHODS.usageLimitSourceLoginFinish, {
    payload: UsageLimitSourceLoginFinishInput,
    success: UsageLimitSourceLoginFinishResult,
    error: Schema.Union([UsageLimitSourceError, EnvironmentAuthorizationError]),
  }),
] as const;
