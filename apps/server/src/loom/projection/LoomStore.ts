/**
 * LoomStoreV2: reads and plain-table writes over Loom's sidecar tables. `loom_thread_workstream` is
 * written ONLY by the projector (`loomProjection.ts`) and once per V1 thread by the importer, through
 * the row codec here, save `goal_tree_read_at` (`goalTreeReads`), kept outside the codec so the
 * projector's full-row upsert never touches it. Reads see committed state only.
 */
import {
  GoalId,
  GoalTaskId,
  IsoDateTime,
  NonNegativeInt,
  ProjectId,
  ThreadId,
} from "@t3tools/contracts/baseSchemas";
import {
  HandoffOrigin,
  LoomGoal,
  LoomGoalTask,
  LoomHumanStep,
  LoomCodeQuery,
  LoomContextUsage,
  LoomDocumentQuery,
  LoomThreadCache,
  LoomThreadConsultSummary,
  LoomThreadPeerMessageSummary,
  LoomThreadShellFields,
  LoomThreadWorkstream,
  WorkOutcomeRecord,
  type LoomActiveStep,
  type LoomCacheRetention,
  type LoomThreadCachePatch,
} from "@t3tools/contracts/orchestrationV2.loom";
import type { LoomThreadHistoryEntry } from "@t3tools/contracts/rpc.loom";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Struct from "effect/Struct";
import * as SqlClient from "effect/sql/SqlClient";
import type * as Statement from "effect/sql/Statement";

import { HistoryEventRow } from "./LoomHistoryEvents.ts";

export class LoomStoreError extends Schema.TaggedError<LoomStoreError>()("LoomStoreError", {
  operation: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {
  override get message(): string {
    return `Loom store operation ${this.operation} failed.`;
  }
}

// Row ↔ record codec (the one place the column layout is spelled out)

/** `loom_thread_workstream` as stored: bits for booleans, JSON text for structures. */
export const LoomThreadWorkstreamRow = LoomThreadWorkstream.mapFields((fields) => ({
  ...fields,
  held: Schema.BooleanFromBit,
  humanLed: Schema.BooleanFromBit,
  pendingRework: Schema.BooleanFromBit,
  attention: Schema.fromJsonString(fields.attention),
  attentionEpisodes: Schema.fromJsonString(fields.attentionEpisodes),
  blockedBy: Schema.fromJsonString(fields.blockedBy),
  routes: Schema.fromJsonString(fields.routes),
  lastOutcome: Schema.NullOr(Schema.fromJsonString(WorkOutcomeRecord)),
  lastRoutes: Schema.fromJsonString(fields.lastRoutes),
  handoffDestinations: Schema.fromJsonString(fields.handoffDestinations),
  handoffOrigin: Schema.NullOr(Schema.fromJsonString(HandoffOrigin)),
  notifySendLog: Schema.fromJsonString(fields.notifySendLog),
  documentQuery: Schema.NullOr(Schema.fromJsonString(LoomDocumentQuery)),
  codeQuery: Schema.NullOr(Schema.fromJsonString(LoomCodeQuery)),
}));

const WORKSTREAM_COLUMNS = {
  thread_id: "threadId",
  project_id: "projectId",
  goal_id: "goalId",
  anchor_task_id: "anchorTaskId",
  parent_thread_id: "parentThreadId",
  root_thread_id: "rootThreadId",
  role: "role",
  purpose: "purpose",
  graph_key: "graphKey",
  kickoff_brief_path: "kickoffBriefPath",
  held: "held",
  held_since: "heldSince",
  outcome: "outcome",
  outcome_at: "outcomeAt",
  outcome_event_id: "outcomeEventId",
  kickoff_at: "kickoffAt",
  kickoff_origin: "kickoffOrigin",
  human_led: "humanLed",
  isolation: "isolation",
  attention: "attention",
  attention_episodes: "attentionEpisodes",
  blocked_by: "blockedBy",
  dependencies_since: "dependenciesSince",
  spawn_generation: "spawnGeneration",
  fork_from_thread_id: "forkFromThreadId",
  continues_thread_id: "continuesThreadId",
  routes: "routes",
  gate_rounds: "gateRounds",
  pending_rework: "pendingRework",
  last_outcome: "lastOutcome",
  last_routes: "lastRoutes",
  report_path: "reportPath",
  handoff_destinations: "handoffDestinations",
  handoff_origin: "handoffOrigin",
  notify_send_log: "notifySendLog",
  document_query: "documentQuery",
  code_query: "codeQuery",
  archived_at: "archivedAt",
  unarchived_at: "unarchivedAt",
  unarchived_event_id: "unarchivedEventId",
  deleted_at: "deletedAt",
  created_at: "createdAt",
  updated_at: "updatedAt",
} as const satisfies Record<string, keyof LoomThreadWorkstream>;

const workstreamSelectList = Object.entries(WORKSTREAM_COLUMNS)
  .map(([column, key]) => `w.${column} AS "${key}"`)
  .join(", ");
const workstreamUpdateList = Object.keys(WORKSTREAM_COLUMNS)
  .filter((column) => column !== "thread_id" && column !== "created_at")
  .map((column) => `${column} = excluded.${column}`)
  .join(", ");

const decodeWorkstreamRows = Schema.decodeUnknownEffect(Schema.Array(LoomThreadWorkstreamRow));
const encodeWorkstreamRow = Schema.encodeEffect(LoomThreadWorkstreamRow);

/** Rows of `loom_thread_workstream w` matching `where` (a fragment over alias `w`). */
const selectWorkstreams = (sql: SqlClient.SqlClient, where: Statement.Fragment) =>
  sql`SELECT ${sql.literal(workstreamSelectList)} FROM loom_thread_workstream w WHERE ${where}
      ORDER BY w.created_at ASC, w.thread_id ASC`.pipe(Effect.flatMap(decodeWorkstreamRows));

export const readWorkstream = (sql: SqlClient.SqlClient, threadId: ThreadId) =>
  selectWorkstreams(sql, sql`w.thread_id = ${threadId}`).pipe(
    Effect.map((rows) => rows[0] ?? null),
  );

/** Full-row upsert; `created_at` is kept from the first write. */
export const writeWorkstream = (sql: SqlClient.SqlClient, record: LoomThreadWorkstream) =>
  encodeWorkstreamRow(record).pipe(
    Effect.flatMap(
      (encoded) => sql`
        INSERT INTO loom_thread_workstream ${sql.insert(
          Object.fromEntries(
            Object.entries(WORKSTREAM_COLUMNS).map(([column, key]) => [column, encoded[key]]),
          ),
        )}
        ON CONFLICT (thread_id) DO UPDATE SET ${sql.literal(workstreamUpdateList)}
      `,
    ),
  );

/** A row for a thread that has none yet (a root's first goal-set, a spawn's created event). */
export const emptyWorkstream = (input: {
  readonly threadId: ThreadId;
  readonly projectId: ProjectId;
  readonly parentThreadId: ThreadId | null;
  readonly rootThreadId: ThreadId;
  readonly at: IsoDateTime;
}): LoomThreadWorkstream => ({
  ...input,
  goalId: null,
  anchorTaskId: null,
  role: null,
  purpose: null,
  graphKey: null,
  kickoffBriefPath: null,
  held: false,
  heldSince: null,
  outcome: null,
  outcomeAt: null,
  outcomeEventId: null,
  kickoffAt: null,
  kickoffOrigin: null,
  humanLed: false,
  isolation: null,
  attention: [],
  attentionEpisodes: {},
  blockedBy: [],
  dependenciesSince: null,
  spawnGeneration: null,
  forkFromThreadId: null,
  continuesThreadId: null,
  routes: [],
  gateRounds: 0,
  pendingRework: false,
  lastOutcome: null,
  lastRoutes: [],
  reportPath: null,
  handoffDestinations: [],
  handoffOrigin: null,
  notifySendLog: [],
  documentQuery: null,
  codeQuery: null,
  archivedAt: null,
  unarchivedAt: null,
  unarchivedEventId: null,
  deletedAt: null,
  createdAt: input.at,
  updatedAt: input.at,
});

const GoalRow = Schema.Struct({
  id: GoalId,
  projectId: ProjectId,
  slug: Schema.String,
  title: Schema.String,
  description: Schema.String,
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
  archivedAt: Schema.NullOr(IsoDateTime),
  deletedAt: Schema.NullOr(IsoDateTime),
});
type GoalRow = typeof GoalRow.Type;

const TaskRow = Schema.Struct({
  id: GoalTaskId,
  goalId: GoalId,
  parentTaskId: Schema.NullOr(GoalTaskId),
  position: Schema.Number,
  text: Schema.String,
  done: Schema.BooleanFromBit,
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
});
type TaskRow = typeof TaskRow.Type;

const decodeGoalRows = Schema.decodeUnknownEffect(Schema.Array(GoalRow));
const decodeTaskRows = Schema.decodeUnknownEffect(Schema.Array(TaskRow));

/** Assemble live task rows into the nested tree (siblings by position, then age, then id). */
const buildTaskTree = (rows: ReadonlyArray<TaskRow>): ReadonlyArray<LoomGoalTask> => {
  const byParent = Map.groupBy(rows, (row): string => row.parentTaskId ?? "");
  const build = (parent: string): ReadonlyArray<LoomGoalTask> =>
    (byParent.get(parent) ?? [])
      .toSorted(
        (a, b) =>
          a.position - b.position ||
          a.createdAt.localeCompare(b.createdAt) ||
          a.id.localeCompare(b.id),
      )
      .map((row) => ({ ...row, deletedAt: null, children: build(row.id) }));
  return build("");
};

// The service

export interface LoomTreeQueryOptions {
  readonly includeArchived?: boolean;
  readonly includeDeleted?: boolean;
}

/** A goal's editable fields; the store stamps `createdAt` / `updatedAt`. */
export interface LoomGoalInput {
  readonly id: GoalId;
  readonly projectId: ProjectId;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
}

/** One task as a handler submits it; the store stamps timestamps. */
export interface LoomGoalTaskInput {
  readonly id: GoalTaskId;
  readonly parentTaskId: GoalTaskId | null;
  readonly text: string;
  readonly done: boolean;
  readonly position: number;
}

/** A thread's pending `mcp__t3-code__snooze_thread` request: the wake time, and when it was asked for. */
export interface LoomSnoozeRequest {
  readonly threadId: ThreadId;
  readonly snoozedUntil: IsoDateTime;
  readonly requestedAt: IsoDateTime;
}

// loom: a `loom_thread_launch_stamps` row, keyed by its column names; each `*_sha` is a sha256.
export type LoomLaunchStamp = {
  readonly thread_id: ThreadId;
  readonly launched_at: IsoDateTime;
  readonly loom_commit: string;
  readonly role: string | null;
  readonly role_sha: string | null;
  readonly project_role_sha: string | null;
  readonly skills_sha: string | null;
  readonly agents_global_sha: string | null;
  readonly agents_project_sha: string | null;
  readonly prompt_sha: string;
  /** JSON array of the launch's skill file paths. */
  readonly skill_paths: string | null;
};

/** A still-undelivered mcp__t3-code__notify_thread message, oldest first. */
export interface LoomPendingPeerMessage {
  readonly recordId: string;
  readonly senderThreadId: ThreadId;
  readonly targetThreadId: ThreadId;
  readonly framedMessage: string;
  readonly createdAt: IsoDateTime;
}

type Op<A> = Effect.Effect<A, LoomStoreError>;

export interface LoomStoreV2Shape {
  readonly getWorkstream: (threadId: ThreadId) => Op<LoomThreadWorkstream | null>;
  /** The subtree sharing `rootThreadId`; archived and deleted rows excluded unless asked for. */
  readonly listWorkstreamTree: (
    rootThreadId: ThreadId,
    options?: LoomTreeQueryOptions,
  ) => Op<ReadonlyArray<LoomThreadWorkstream>>;
  readonly listChildren: (
    parentThreadId: ThreadId,
    options?: LoomTreeQueryOptions,
  ) => Op<ReadonlyArray<LoomThreadWorkstream>>;
  /**
   * Every row neither archived nor deleted, or only those in `roles` / that may owe a liveness check:
   * unfinished, or a finished root with a run that failed since (`loomStandingRow` decides that one).
   */
  readonly listActiveWorkstreams: (options?: {
    readonly roles?: ReadonlyArray<string>;
    readonly livenessOnly?: boolean;
  }) => Op<ReadonlyArray<LoomThreadWorkstream>>;
  /**
   * A pass's input: each unarchived child that can still wake someone (unfinished, flagged, in
   * rework, outcome since `newsSince`, owed its parent's goal) with its unarchived siblings and
   * parent; `threadIds`; and each cascade episode root its subtree has not followed, with that subtree.
   */
  readonly listPassInput: (input: {
    readonly newsSince: IsoDateTime;
    readonly threadIds: ReadonlyArray<ThreadId>;
  }) => Op<ReadonlyArray<LoomThreadWorkstream>>;
  /** Whether a human message was sent, or the run it started began, after the thread's outcome. */
  readonly humanSpokeSinceOutcome: (threadId: ThreadId) => Op<boolean>;
  /** The same for a message from anyone (human, agent, schedule, control plane), idle compactions apart. */
  readonly laterTurnSinceOutcome: (threadId: ThreadId) => Op<boolean>;
  /** Threads with a `running` V2 run. */
  readonly listThreadsWithRunningRun: () => Op<ReadonlyArray<ThreadId>>;
  /** Loom threads with a held queued V2 run. */
  readonly listThreadsWithHeldQueue: () => Op<ReadonlyArray<ThreadId>>;
  /** Live children spawned with `isolation` and not finished whose checkout is not made yet. */
  readonly countIsolatedWithoutCheckout: () => Op<number>;
  /**
   * The live thread whose pi session is `sessionId` (the `id` `sign_document` writes), most
   * recently updated first, else null. pi names a session file `<timestamp>_<sessionId>.jsonl`.
   */
  readonly threadForPiSession: (sessionId: string) => Op<ThreadId | null>;
  /**
   * Live threads under `rootThreadId`, other than `excludeThreadId`, with a write or edit tool
   * call on `absolutePath` started after `since`, first editor first. Shell-made edits are not seen.
   */
  readonly threadsEditingFileSince: (input: {
    readonly rootThreadId: ThreadId;
    readonly excludeThreadId: ThreadId;
    readonly absolutePath: string;
    readonly since: string;
  }) => Op<ReadonlyArray<{ readonly threadId: ThreadId; readonly title: string }>>;
  readonly goals: {
    /** Any state, tasks live only. */
    readonly get: (goalId: GoalId) => Op<LoomGoal | null>;
    /** Deleted goals excluded unless asked for. */
    readonly listByProject: (
      projectId: ProjectId,
      options?: { readonly includeDeleted?: boolean },
    ) => Op<ReadonlyArray<LoomGoal>>;
    /** The undeleted goals among `goalIds`, tasks live only. */
    readonly listLive: (goalIds: ReadonlyArray<GoalId>) => Op<ReadonlyArray<LoomGoal>>;
    /**
     * Goals in any state written since a minute before the event at `sequence` (or the nearest
     * earlier one); none when no such event remains. The minute absorbs commit and publish lag.
     */
    readonly listChangedSinceEvent: (sequence: number) => Op<ReadonlyArray<LoomGoal>>;
    readonly upsert: (goal: LoomGoalInput) => Op<LoomGoal>;
    readonly softDelete: (goalId: GoalId) => Op<LoomGoal | null>;
    /** Returns the goals this call deleted. */
    readonly softDeleteByProject: (projectId: ProjectId) => Op<ReadonlyArray<LoomGoal>>;
  };
  readonly tasks: {
    /** The live tree (roots with nested `children`). */
    readonly listByGoal: (goalId: GoalId) => Op<ReadonlyArray<LoomGoalTask>>;
    /** The goal's tombstoned tasks, flat: what a rewrite may restore by resubmitting an id. */
    readonly listDeleted: (
      goalId: GoalId,
    ) => Op<ReadonlyArray<Omit<LoomGoalTask, "children" | "deletedAt">>>;
    /** The submitted list IS the tree: upserts every entry (restoring tombstoned ones), tombstones the live rest. */
    readonly replaceTree: (
      goalId: GoalId,
      entries: ReadonlyArray<LoomGoalTaskInput>,
    ) => Op<ReadonlyArray<LoomGoalTask>>;
    readonly upsert: (
      task: LoomGoalTaskInput & { readonly goalId: GoalId },
    ) => Op<ReadonlyArray<LoomGoalTask>>;
    /** Tombstones the task and its subtree. */
    readonly markDeleted: (goalId: GoalId, taskId: GoalTaskId) => Op<ReadonlyArray<LoomGoalTask>>;
  };
  /** `loom_human_steps`: what finished roots left for the human. Written only by the projector. */
  readonly humanSteps: {
    readonly get: (stepId: string) => Op<LoomHumanStep | null>;
    /** Every thread's open steps, the newest listing first and each listing in the agent's order. */
    readonly listOpen: () => Op<ReadonlyArray<LoomHumanStep>>;
    readonly openForThread: (threadId: ThreadId) => Op<ReadonlyArray<LoomHumanStep>>;
    /** Done and dismissed steps, the last closed first. */
    readonly listClosed: (limit: number) => Op<ReadonlyArray<LoomHumanStep>>;
  };
  /** When each thread last saw its goal's task tree; null = never recorded. */
  readonly goalTreeReads: {
    readonly get: (threadId: ThreadId) => Op<IsoDateTime | null>;
    /** Moves the mark forward to `at`, never back; a thread without a row is a no-op. */
    readonly mark: (threadId: ThreadId, at: IsoDateTime) => Op<void>;
  };
  /** One query per table for the whole batch; threads without a row are absent. */
  readonly shellFields: (
    threadIds: ReadonlyArray<ThreadId>,
  ) => Op<ReadonlyMap<ThreadId, LoomThreadShellFields>>;
  /**
   * The thread's event history, oldest first (`LoomThreadHistoryEntry`): each
   * outcome with the report its submit set, flags, gate routes and plan
   * outcomes. Read from `loom_thread_history`, V1-imported and V2 events alike:
   * the sidecar row keeps only the latest of each.
   */
  readonly history: (threadId: ThreadId) => Op<ReadonlyArray<LoomThreadHistoryEntry>>;
  readonly consults: {
    /** Per-target consult summaries for the asker, newest first. */
    readonly listByAsker: (askerThreadId: ThreadId) => Op<ReadonlyArray<LoomThreadConsultSummary>>;
  };
  /** `loom_thread_cache`: a pi thread's prompt-cache arm and the facts its expiry is computed from. */
  readonly cache: {
    /** The arm a launch runs (the session composer, every launch); keeps the other facts. */
    readonly record: (threadId: ThreadId, retention: LoomCacheRetention) => Op<void>;
    /**
     * Writes the patch's facts (`LoomCacheBroadcast`) and returns the row after the write; a
     * thread never launched has no row, so null.
     */
    readonly update: (
      threadId: ThreadId,
      patch: LoomThreadCachePatch,
    ) => Op<LoomThreadCache | null>;
    /** Every plan `stopped`: at boot, when no pi process (and so no warmer) is alive. */
    readonly stopAll: Op<void>;
  };
  // loom: launch provenance (plans/loom-evals §2.2), a ledger like the usage ledger, not an event fold.
  /** `loom_thread_launch_stamps`: which commit and instruction files composed a thread's prompt. */
  readonly launchStamps: {
    /** The thread's first composed launch; a later record for the same thread is ignored. */
    readonly record: (stamp: LoomLaunchStamp) => Op<void>;
  };
  /** `loom_thread_snooze_requests`: at most one deferred self-snooze per thread (the snooze rail applies it). */
  readonly snoozeRequests: {
    /** Records the thread's request, replacing any earlier one. */
    readonly set: (request: LoomSnoozeRequest) => Op<void>;
    /** Withdraws the thread's request (only the one made at `requestedAt`, when given); true when one was removed. */
    readonly clear: (threadId: ThreadId, requestedAt?: IsoDateTime) => Op<boolean>;
    readonly list: Op<ReadonlyArray<LoomSnoozeRequest>>;
  };
  readonly peerMessages: {
    /** Pending messages (all targets when omitted), oldest first. */
    readonly listPending: (targetThreadId?: ThreadId) => Op<ReadonlyArray<LoomPendingPeerMessage>>;
    /** Messages the sender recorded to the target at or after `since`, in any state (the cap's count). */
    readonly countSent: (
      senderThreadId: ThreadId,
      targetThreadId: ThreadId,
      since: IsoDateTime,
    ) => Op<number>;
  };
}

export class LoomStoreV2 extends Context.Service<LoomStoreV2, LoomStoreV2Shape>()(
  "t3/loom/projection/LoomStore/LoomStoreV2",
) {}

const ConsultSummaryRow = Schema.Struct({
  askerThreadId: ThreadId,
  ...LoomThreadConsultSummary.fields,
});
const PeerMessageSummaryRow = Schema.Struct({
  senderThreadId: ThreadId,
  ...LoomThreadPeerMessageSummary.fields,
});
const SnoozeRequestRow = Schema.Struct({
  threadId: ThreadId,
  snoozedUntil: IsoDateTime,
  requestedAt: IsoDateTime,
});
const PendingPeerMessageRow = Schema.Struct({
  recordId: Schema.String,
  senderThreadId: ThreadId,
  targetThreadId: ThreadId,
  framedMessage: Schema.String,
  createdAt: IsoDateTime,
});

const decodeHistoryRow = Schema.decodeUnknownOption(HistoryEventRow);

/**
 * The predicate `loom_turn_items_tool_calls_idx` (migration 1053) is partial on,
 * as literal SQL: SQLite uses a partial index only for the identical term.
 */
const TOOL_CALL_ITEM_PREDICATE =
  "type IN ('command_execution', 'file_change', 'file_search', 'web_search', 'dynamic_tool')";

/**
 * The in-flight predicate `orchestration_v2_projection_turn_items_shell_pending_idx`
 * (upstream's ShellIndexes) is partial on, verbatim for the same reason.
 */
const IN_FLIGHT_TOOL_ITEM_PREDICATE = `i.type IN ('command_execution', 'dynamic_tool', 'subagent')
  AND i.status NOT IN ('completed', 'interrupted', 'failed', 'cancelled')`;

const ThreadStatsRow = Schema.Struct({
  threadId: ThreadId,
  toolCalls: NonNegativeInt,
  contextUsage: Schema.NullOr(Schema.fromJsonString(LoomContextUsage)),
  activeTool: Schema.NullOr(
    Schema.fromJsonString(
      Schema.Struct({
        since: IsoDateTime,
        title: Schema.NullOr(Schema.String),
        detail: Schema.NullOr(Schema.String),
      }),
    ),
  ),
  modelSince: Schema.NullOr(IsoDateTime),
  cache: Schema.NullOr(Schema.fromJsonString(LoomThreadCache)),
});

/** The card's step: the oldest in-flight tool, else the model since the last tool ended. */
const activeStepOf = (row: typeof ThreadStatsRow.Type | undefined): LoomActiveStep | null => {
  if (row?.activeTool) {
    const detail = row.activeTool.detail?.trim().split("\n")[0]?.slice(0, 160);
    return { kind: "tool", ...row.activeTool, detail: detail || null };
  }
  return row?.modelSince
    ? { kind: "model", since: row.modelSince, title: null, detail: null }
    : null;
};

const SHELL_OMITTED = [
  "notifySendLog",
  "lastRoutes",
  "outcomeEventId",
  "unarchivedEventId",
  "unarchivedAt",
  "attentionEpisodes",
] as const;

const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const now = DateTime.now.pipe(Effect.map(DateTime.formatIso));
  const run =
    (operation: string) =>
    <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      effect.pipe(Effect.mapError((cause) => new LoomStoreError({ operation, cause })));

  const humanSteps = (rows: Statement.Fragment) =>
    sql`SELECT step_id AS "stepId", thread_id AS "threadId", project_id AS "projectId",
          thread_title AS "threadTitle", text, state, listed_at AS "listedAt", state_at AS "stateAt"
        FROM loom_human_steps ${rows}`.pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Schema.Array(LoomHumanStep))),
    );

  const visibility = (options: LoomTreeQueryOptions = {}) =>
    sql.and([
      options.includeArchived ? "1 = 1" : "w.archived_at IS NULL",
      options.includeDeleted ? "1 = 1" : "w.deleted_at IS NULL",
    ]);

  const selectGoals = (where: Statement.Fragment) =>
    sql`SELECT goal_id AS "id", project_id AS "projectId", slug, title, description,
          created_at AS "createdAt", updated_at AS "updatedAt",
          archived_at AS "archivedAt", deleted_at AS "deletedAt"
        FROM loom_goals WHERE ${where} ORDER BY created_at ASC, goal_id ASC`.pipe(
      Effect.flatMap(decodeGoalRows),
    );

  const selectTasks = (goalIds: ReadonlyArray<GoalId>, deleted: boolean) =>
    sql`SELECT task_id AS "id", goal_id AS "goalId", parent_task_id AS "parentTaskId",
          position, text, done, created_at AS "createdAt", updated_at AS "updatedAt"
        FROM loom_goal_tasks WHERE goal_id IN ${sql.in(goalIds)}
          AND deleted_at IS ${deleted ? sql`NOT NULL` : sql`NULL`}`.pipe(
      Effect.flatMap(decodeTaskRows),
    );

  const listTasks = (goalId: GoalId) =>
    selectTasks([goalId], false).pipe(Effect.map(buildTaskTree));

  /** Every goal's live tasks in one query, assembled into each goal's tree in memory. */
  const withTasks = (rows: ReadonlyArray<GoalRow>) =>
    rows.length === 0
      ? Effect.succeed<ReadonlyArray<LoomGoal>>([])
      : selectTasks(
          rows.map((row) => row.id),
          false,
        ).pipe(
          Effect.map((tasks) => {
            const byGoal = Map.groupBy(tasks, (task) => task.goalId);
            return rows.map((row): LoomGoal => ({
              ...row,
              tasks: buildTaskTree(byGoal.get(row.id) ?? []),
            }));
          }),
        );

  const getGoal = (goalId: GoalId) =>
    selectGoals(sql`goal_id = ${goalId}`).pipe(
      Effect.flatMap(withTasks),
      Effect.map((goals) => goals[0] ?? null),
    );

  const touchGoal = (goalId: GoalId, at: string) =>
    sql`UPDATE loom_goals SET updated_at = ${at} WHERE goal_id = ${goalId}`;

  const setGoalState = Effect.fn("LoomStore.setGoalState")(
    function* (operation: string, goalId: GoalId, assignments: (at: string) => Statement.Fragment) {
      const at = yield* now;
      yield* sql`UPDATE loom_goals SET ${assignments(at)}, updated_at = ${at} WHERE goal_id = ${goalId}`;
      return yield* getGoal(goalId);
    },
    (effect, operation) => effect.pipe(sql.withTransaction, run(operation)),
  );

  const upsertTaskRow = (goalId: GoalId, task: LoomGoalTaskInput, at: string) =>
    sql`INSERT INTO loom_goal_tasks ${sql.insert({
      task_id: task.id,
      goal_id: goalId,
      parent_task_id: task.parentTaskId,
      position: task.position,
      text: task.text,
      done: task.done ? 1 : 0,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    })}
    ON CONFLICT (task_id) DO UPDATE SET goal_id = excluded.goal_id,
      parent_task_id = excluded.parent_task_id, position = excluded.position,
      text = excluded.text, done = excluded.done, deleted_at = NULL,
      -- A change another thread would notice; a restated row or a sibling reorder keeps its stamp.
      updated_at = CASE WHEN text IS NOT excluded.text OR done IS NOT excluded.done
        OR parent_task_id IS NOT excluded.parent_task_id OR deleted_at IS NOT NULL
        THEN excluded.updated_at ELSE updated_at END`;

  const consultSummaries = (askerThreadIds: ReadonlyArray<ThreadId>) =>
    sql`SELECT "askerThreadId", "targetThreadId", "targetTitle", count, "lastConsultAt", "lastQuestionPreview"
        FROM (
          SELECT c.asker_thread_id AS "askerThreadId", c.target_thread_id AS "targetThreadId",
            c.target_title AS "targetTitle", c.question_preview AS "lastQuestionPreview",
            c.created_at AS "lastConsultAt",
            COUNT(*) OVER (PARTITION BY c.asker_thread_id, c.target_thread_id) AS count,
            ROW_NUMBER() OVER (
              PARTITION BY c.asker_thread_id, c.target_thread_id
              ORDER BY c.created_at DESC, c.event_id DESC
            ) AS rn
          FROM loom_thread_consults c
          WHERE c.asker_thread_id IN ${sql.in(askerThreadIds)}
        )
        WHERE rn = 1
        ORDER BY "askerThreadId" ASC, "lastConsultAt" DESC`.pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Schema.Array(ConsultSummaryRow))),
    );

  const peerMessageSummaries = (senderThreadIds: ReadonlyArray<ThreadId>) =>
    sql`SELECT "senderThreadId", "targetThreadId", "targetTitle", count, "pendingCount",
          "lastMessageAt", "lastMessagePreview"
        FROM (
          SELECT pm.sender_thread_id AS "senderThreadId", pm.target_thread_id AS "targetThreadId",
            pm.target_title AS "targetTitle", pm.message_preview AS "lastMessagePreview",
            pm.created_at AS "lastMessageAt",
            COUNT(*) OVER (PARTITION BY pm.sender_thread_id, pm.target_thread_id) AS count,
            SUM(CASE WHEN pm.status = 'pending' THEN 1 ELSE 0 END) OVER (
              PARTITION BY pm.sender_thread_id, pm.target_thread_id
            ) AS "pendingCount",
            ROW_NUMBER() OVER (
              PARTITION BY pm.sender_thread_id, pm.target_thread_id
              ORDER BY pm.created_at DESC, pm.seq DESC
            ) AS rn
          FROM loom_thread_peer_messages pm
          WHERE pm.sender_thread_id IN ${sql.in(senderThreadIds)}
        )
        WHERE rn = 1
        ORDER BY "senderThreadId" ASC, "lastMessageAt" DESC`.pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Schema.Array(PeerMessageSummaryRow))),
    );

  // Card stats: tool-call count (V1's imported count plus V2's tool items), context window (the
  // active provider thread's, else V1's imported one) and the prompt-cache row. The active step
  // reads only the active run, so idle threads cost nothing; `modelSince` moves at tool ends only.
  const threadStats = (threadIds: ReadonlyArray<ThreadId>) =>
    sql`SELECT t.thread_id AS "threadId",
          COALESCE(m.tool_calls, 0) + (SELECT COUNT(*) FROM orchestration_v2_projection_turn_items i
            WHERE i.thread_id = t.thread_id AND ${sql.literal(TOOL_CALL_ITEM_PREDICATE)}
          ) AS "toolCalls",
          COALESCE(
            (SELECT json_extract(p.payload_json, '$.contextUsage')
              FROM orchestration_v2_projection_provider_threads p
              WHERE p.provider_thread_id = t.active_provider_thread_id),
            CASE WHEN m.used_tokens IS NULL THEN NULL
              WHEN m.max_tokens > 0
                THEN json_object('usedTokens', m.used_tokens, 'maxTokens', m.max_tokens)
              ELSE json_object('usedTokens', m.used_tokens) END
          ) AS "contextUsage",
          (SELECT json_object(
              'since', COALESCE(json_extract(i.payload_json, '$.startedAt'), i.updated_at),
              'title', json_extract(i.payload_json, '$.title'),
              'detail', CASE i.type
                WHEN 'command_execution' THEN substr(json_extract(i.payload_json, '$.input'), 1, 400)
                WHEN 'dynamic_tool' THEN json_extract(i.payload_json, '$.input.path') END)
            FROM orchestration_v2_projection_turn_items i
              INDEXED BY orchestration_v2_projection_turn_items_shell_pending_idx
            WHERE i.thread_id = t.thread_id AND i.run_id = ar.run_id
              AND ${sql.literal(IN_FLIGHT_TOOL_ITEM_PREDICATE)}
            ORDER BY i.ordinal ASC LIMIT 1
          ) AS "activeTool",
          CASE WHEN ar.run_id IS NOT NULL THEN COALESCE(
            (SELECT MAX(COALESCE(json_extract(i.payload_json, '$.completedAt'), i.updated_at))
              FROM orchestration_v2_projection_turn_items i
                INDEXED BY orchestration_v2_projection_turn_items_thread_run_idx
              WHERE i.thread_id = t.thread_id AND i.run_id = ar.run_id
                AND ${sql.literal(TOOL_CALL_ITEM_PREDICATE)}
                AND i.status IN ('completed', 'interrupted', 'failed', 'cancelled')),
            -- Mirrors the shell's activity_run_started_at (orchestrationV2RunWorkStartedAt).
            json_extract(ar.payload_json, '$.workStartedAt'),
            json_extract(ar.payload_json, '$.startedAt'),
            ar.requested_at
          ) END AS "modelSince",
          CASE WHEN c.thread_id IS NOT NULL
            THEN json_object('retention', c.retention, 'requestStartedAt', c.request_started_at,
              'requestEndedAt', c.request_ended_at, 'pingedAt', c.pinged_at, 'warming', c.warming)
            END AS "cache"
        FROM orchestration_v2_projection_threads t
        LEFT JOIN loom_thread_imported_metrics m ON m.thread_id = t.thread_id
        LEFT JOIN loom_thread_cache c ON c.thread_id = t.thread_id
        LEFT JOIN orchestration_v2_projection_runs ar ON ar.run_id = (
          SELECT r.run_id FROM orchestration_v2_projection_runs r
          WHERE r.thread_id = t.thread_id AND r.status IN ('preparing', 'starting', 'running')
          ORDER BY r.ordinal DESC, r.run_id DESC LIMIT 1)
        WHERE t.thread_id IN ${sql.in(threadIds)}`.pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Schema.Array(ThreadStatsRow))),
      Effect.map((rows) => new Map(rows.map((row) => [row.threadId, row]))),
    );

  // A message queued before the outcome is newer than it: its run starts, and is read, after.
  const messageSinceOutcome = (threadId: ThreadId, counts: Statement.Fragment) =>
    sql`
      SELECT 1 FROM loom_thread_workstream w
      JOIN orchestration_v2_projection_messages m ON m.thread_id = w.thread_id
      LEFT JOIN orchestration_v2_projection_runs r ON r.run_id = m.run_id
      WHERE w.thread_id = ${threadId} AND w.outcome IS NOT NULL AND m.role = 'user'
        AND ${counts}
        AND (m.created_at > w.outcome_at
          OR json_extract(r.payload_json, '$.startedAt') > w.outcome_at)
      LIMIT 1
    `.pipe(Effect.map((rows) => rows.length > 0));

  const service: LoomStoreV2Shape = {
    getWorkstream: (threadId) => readWorkstream(sql, threadId).pipe(run("getWorkstream")),
    listWorkstreamTree: (rootThreadId, options) =>
      selectWorkstreams(
        sql,
        sql.and([sql`w.root_thread_id = ${rootThreadId}`, visibility(options)]),
      ).pipe(run("listWorkstreamTree")),
    listChildren: (parentThreadId, options) =>
      selectWorkstreams(
        sql,
        sql.and([sql`w.parent_thread_id = ${parentThreadId}`, visibility(options)]),
      ).pipe(run("listChildren")),
    listActiveWorkstreams: (options = {}) =>
      selectWorkstreams(
        sql,
        sql.and([
          visibility(),
          options.roles === undefined ? "1 = 1" : sql`w.role IN ${sql.in(options.roles)}`,
          options.livenessOnly
            ? sql`(w.outcome IS NULL OR (w.parent_thread_id IS NULL AND EXISTS (
                SELECT 1 FROM orchestration_v2_projection_runs r
                WHERE r.thread_id = w.thread_id AND r.status = 'failed'
                  AND r.completed_at > w.outcome_at)))`
            : "1 = 1",
        ]),
      ).pipe(run("listActiveWorkstreams")),
    // An unindexed scan of provider threads (~5k rows, ~15ms live), run once per Query.
    threadForPiSession: (sessionId) =>
      sql<{ readonly threadId: ThreadId }>`SELECT p.thread_id AS "threadId"
          FROM orchestration_v2_projection_provider_threads p
          JOIN orchestration_v2_projection_threads t ON t.thread_id = p.thread_id
          WHERE p.driver = 'pi' AND t.deleted_at IS NULL
            AND substr(json_extract(p.payload_json, '$.nativeThreadRef.nativeId'),
              -${sessionId.length + 7}) = ${`_${sessionId}.jsonl`}
          ORDER BY p.updated_at DESC LIMIT 1`.pipe(
        Effect.map((rows) => rows[0]?.threadId ?? null),
        run("threadForPiSession"),
      ),
    // A tool item names its file absolute or relative to the editing thread's workspace.
    threadsEditingFileSince: ({ rootThreadId, excludeThreadId, absolutePath, since }) =>
      sql<{ readonly threadId: ThreadId; readonly title: string }>`SELECT t.thread_id AS "threadId",
            t.title AS "title"
          FROM loom_thread_workstream w
          JOIN orchestration_v2_projection_threads t ON t.thread_id = w.thread_id
          LEFT JOIN projection_projects p ON p.project_id = t.project_id
          JOIN orchestration_v2_projection_turn_items i
            ON i.thread_id = w.thread_id AND i.type = 'file_change'
          WHERE w.root_thread_id = ${rootThreadId} AND w.thread_id <> ${excludeThreadId}
            AND t.deleted_at IS NULL AND t.archived_at IS NULL
            AND json_extract(i.payload_json, '$.startedAt') > ${since}
            AND ${absolutePath} IN (json_extract(i.payload_json, '$.fileName'),
              rtrim(COALESCE(json_extract(t.payload_json, '$.worktreePath'), p.workspace_root), '/')
                || '/' || json_extract(i.payload_json, '$.fileName'))
          GROUP BY t.thread_id
          ORDER BY min(json_extract(i.payload_json, '$.startedAt'))`.pipe(
        run("threadsEditingFileSince"),
      ),
    // An episode root its subtree has not followed: an in-scope descendant still disagrees. Out of
    // scope: nodes created after the episode and nodes a human moved deliberately after it (the
    // planner's episode-keyed ids would skip them anyway). Imported rows carry no
    // `outcome_event_id`, so a historical cancel is never an episode.
    listPassInput: ({ newsSince, threadIds }) =>
      sql`
        WITH RECURSIVE descent(ancestor_id, thread_id) AS (
          SELECT parent_thread_id, thread_id FROM loom_thread_workstream
          WHERE parent_thread_id IS NOT NULL
          UNION
          SELECT d.ancestor_id, w.thread_id FROM descent d
          JOIN loom_thread_workstream w ON w.parent_thread_id = d.thread_id
        ),
        stale(thread_id) AS (
          SELECT r.thread_id FROM loom_thread_workstream r
          WHERE EXISTS (
            SELECT 1 FROM descent d JOIN loom_thread_workstream c ON c.thread_id = d.thread_id
            WHERE d.ancestor_id = r.thread_id AND (
              (r.outcome = 'cancelled' AND r.outcome_event_id IS NOT NULL
                AND c.created_at <= r.outcome_at AND c.deleted_at IS NULL
                AND c.outcome IS NULL AND (c.outcome_at IS NULL OR c.outcome_at <= r.outcome_at))
              OR (r.archived_at IS NOT NULL
                AND c.created_at <= r.archived_at AND c.deleted_at IS NULL
                AND c.archived_at IS NULL AND (c.unarchived_at IS NULL OR c.unarchived_at <= r.archived_at))
              OR (r.unarchived_event_id IS NOT NULL AND r.archived_at IS NULL
                AND c.created_at <= r.unarchived_at AND c.deleted_at IS NULL
                AND c.archived_at IS NOT NULL AND c.archived_at <= r.unarchived_at)
              OR (r.deleted_at IS NOT NULL AND c.deleted_at IS NULL)
            )
          )
        ),
        live(parent_thread_id) AS (
          SELECT c.parent_thread_id FROM loom_thread_workstream c
          WHERE c.parent_thread_id IS NOT NULL AND c.archived_at IS NULL AND c.deleted_at IS NULL
            AND (c.outcome IS NULL OR c.pending_rework = 1 OR c.attention <> '[]'
              OR c.outcome_at >= ${newsSince}
              OR (c.goal_id IS NULL AND EXISTS (SELECT 1 FROM loom_thread_workstream p
                WHERE p.thread_id = c.parent_thread_id AND p.goal_id IS NOT NULL)))
        )
        SELECT ${sql.literal(workstreamSelectList)} FROM loom_thread_workstream w
        WHERE (w.archived_at IS NULL AND w.deleted_at IS NULL AND (
            w.parent_thread_id IN (SELECT parent_thread_id FROM live)
            OR w.thread_id IN (SELECT parent_thread_id FROM live)
            OR w.thread_id IN (SELECT value FROM json_each(${JSON.stringify(threadIds)}))
          ))
          OR w.thread_id IN (SELECT thread_id FROM stale)
          OR w.thread_id IN (
            SELECT d.thread_id FROM descent d JOIN stale s ON s.thread_id = d.ancestor_id
          )
        ORDER BY w.created_at ASC, w.thread_id ASC
      `.pipe(Effect.flatMap(decodeWorkstreamRows), run("listPassInput")),
    humanSpokeSinceOutcome: (threadId) =>
      messageSinceOutcome(
        threadId,
        sql`json_extract(m.payload_json, '$.loom.humanAuthored') = 1`,
      ).pipe(run("humanSpokeSinceOutcome")),
    laterTurnSinceOutcome: (threadId) =>
      messageSinceOutcome(
        threadId,
        sql`json_extract(m.payload_json, '$.idleCompaction') IS NULL`,
      ).pipe(run("laterTurnSinceOutcome")),
    listThreadsWithRunningRun: () =>
      sql<{ readonly threadId: ThreadId }>`
        SELECT DISTINCT thread_id AS "threadId" FROM orchestration_v2_projection_runs
        WHERE status = 'running'
      `.pipe(
        Effect.map((rows) => rows.map((row) => row.threadId)),
        run("listThreadsWithRunningRun"),
      ),
    listThreadsWithHeldQueue: () =>
      sql<{ readonly threadId: ThreadId }>`
        SELECT DISTINCT w.thread_id AS "threadId"
        FROM loom_thread_workstream w
        JOIN orchestration_v2_projection_runs r ON r.thread_id = w.thread_id
        WHERE r.status = 'queued' AND json_extract(r.payload_json, '$.queueHeld') = 1
        ORDER BY w.thread_id
      `.pipe(
        Effect.map((rows) => rows.map((row) => row.threadId)),
        run("listThreadsWithHeldQueue"),
      ),
    countIsolatedWithoutCheckout: () =>
      sql<{ readonly count: number }>`
        SELECT COUNT(*) AS "count" FROM loom_thread_workstream w
        JOIN orchestration_v2_projection_threads t ON t.thread_id = w.thread_id
        WHERE w.isolation IS NOT NULL AND w.outcome IS NULL AND w.deleted_at IS NULL
          AND w.archived_at IS NULL AND t.deleted_at IS NULL
          AND json_extract(t.payload_json, '$.worktreePath') IS NULL
      `.pipe(
        Effect.map((rows) => rows[0]?.count ?? 0),
        run("countIsolatedWithoutCheckout"),
      ),
    goals: {
      get: (goalId) => getGoal(goalId).pipe(run("goals.get")),
      listByProject: (projectId, options) =>
        selectGoals(
          sql.and([
            sql`project_id = ${projectId}`,
            options?.includeDeleted ? "1 = 1" : "deleted_at IS NULL",
          ]),
        ).pipe(Effect.flatMap(withTasks), run("goals.listByProject")),
      listLive: (goalIds) =>
        goalIds.length === 0
          ? Effect.succeed([])
          : selectGoals(sql`goal_id IN ${sql.in(goalIds)} AND deleted_at IS NULL`).pipe(
              Effect.flatMap(withTasks),
              run("goals.listLive"),
            ),
      listChangedSinceEvent: (sequence) =>
        selectGoals(
          sql`updated_at >= (SELECT strftime('%Y-%m-%dT%H:%M:%fZ', occurred_at, '-1 minute')
            FROM orchestration_events WHERE sequence <= ${sequence}
            ORDER BY sequence DESC LIMIT 1)`,
        ).pipe(Effect.flatMap(withTasks), run("goals.listChangedSinceEvent")),
      upsert: Effect.fn("LoomStore.service.goals.upsert")(
        function* (goal) {
          const at = yield* now;
          yield* sql`INSERT INTO loom_goals ${sql.insert({
            goal_id: goal.id,
            project_id: goal.projectId,
            slug: goal.slug,
            title: goal.title,
            description: goal.description,
            created_at: at,
            updated_at: at,
            archived_at: null,
            deleted_at: null,
          })}
          ON CONFLICT (goal_id) DO UPDATE SET slug = excluded.slug, title = excluded.title,
            description = excluded.description, updated_at = excluded.updated_at`;
          return (yield* getGoal(goal.id))!;
        },
        sql.withTransaction,
        run("goals.upsert"),
      ),
      softDelete: (goalId) =>
        setGoalState("goals.softDelete", goalId, (at) => sql`deleted_at = ${at}`),
      softDeleteByProject: Effect.fn("LoomStore.service.goals.softDeleteByProject")(
        function* (projectId) {
          const at = yield* now;
          const live = yield* selectGoals(sql`project_id = ${projectId} AND deleted_at IS NULL`);
          yield* sql`UPDATE loom_goals SET deleted_at = ${at}, updated_at = ${at}
            WHERE project_id = ${projectId} AND deleted_at IS NULL`;
          return yield* withTasks(live.map((row) => ({ ...row, deletedAt: at, updatedAt: at })));
        },
        sql.withTransaction,
        run("goals.softDeleteByProject"),
      ),
    },
    tasks: {
      listByGoal: (goalId) => listTasks(goalId).pipe(run("tasks.listByGoal")),
      listDeleted: (goalId) => selectTasks([goalId], true).pipe(run("tasks.listDeleted")),
      replaceTree: Effect.fn("LoomStore.service.tasks.replaceTree")(
        function* (goalId, entries) {
          const at = yield* now;
          yield* Effect.forEach(entries, (entry) => upsertTaskRow(goalId, entry, at), {
            discard: true,
          });
          yield* sql`UPDATE loom_goal_tasks SET deleted_at = ${at}, updated_at = ${at}
            WHERE ${sql.and([
              sql`goal_id = ${goalId} AND deleted_at IS NULL`,
              ...(entries.length === 0
                ? []
                : [sql`task_id NOT IN ${sql.in(entries.map((entry) => entry.id))}`]),
            ])}`;
          yield* touchGoal(goalId, at);
          return yield* listTasks(goalId);
        },
        sql.withTransaction,
        run("tasks.replaceTree"),
      ),
      upsert: Effect.fn("LoomStore.service.tasks.upsert")(
        function* (task) {
          const at = yield* now;
          yield* upsertTaskRow(task.goalId, task, at);
          yield* touchGoal(task.goalId, at);
          return yield* listTasks(task.goalId);
        },
        sql.withTransaction,
        run("tasks.upsert"),
      ),
      markDeleted: Effect.fn("LoomStore.service.tasks.markDeleted")(
        function* (goalId, taskId) {
          const at = yield* now;
          yield* sql`
            WITH RECURSIVE subtree(task_id) AS (
              SELECT ${taskId}
              UNION
              SELECT t.task_id FROM loom_goal_tasks t JOIN subtree s ON t.parent_task_id = s.task_id
            )
            UPDATE loom_goal_tasks SET deleted_at = ${at}, updated_at = ${at}
            WHERE goal_id = ${goalId} AND deleted_at IS NULL
              AND task_id IN (SELECT task_id FROM subtree)`;
          yield* touchGoal(goalId, at);
          return yield* listTasks(goalId);
        },
        sql.withTransaction,
        run("tasks.markDeleted"),
      ),
    },
    humanSteps: {
      get: (stepId) =>
        humanSteps(sql`WHERE step_id = ${stepId}`).pipe(
          Effect.map((steps) => steps[0] ?? null),
          run("humanSteps.get"),
        ),
      // `rowid` is the order the rows were listed in, so one listing keeps the agent's order.
      listOpen: () =>
        humanSteps(sql`WHERE state = 'open' ORDER BY listed_at DESC, rowid`).pipe(
          run("humanSteps.listOpen"),
        ),
      openForThread: (threadId) =>
        humanSteps(sql`WHERE thread_id = ${threadId} AND state = 'open' ORDER BY rowid`).pipe(
          run("humanSteps.openForThread"),
        ),
      listClosed: (limit) =>
        humanSteps(sql`WHERE state <> 'open' ORDER BY state_at DESC, rowid LIMIT ${limit}`).pipe(
          run("humanSteps.listClosed"),
        ),
    },
    goalTreeReads: {
      get: (threadId) =>
        sql<{ readonly at: IsoDateTime | null }>`SELECT goal_tree_read_at AS at
          FROM loom_thread_workstream WHERE thread_id = ${threadId}`.pipe(
          Effect.map((rows) => rows[0]?.at ?? null),
          run("goalTreeReads.get"),
        ),
      mark: (threadId, at) =>
        sql`UPDATE loom_thread_workstream SET goal_tree_read_at = ${at}
          WHERE thread_id = ${threadId}
            AND (goal_tree_read_at IS NULL OR goal_tree_read_at < ${at})`.pipe(
          Effect.asVoid,
          run("goalTreeReads.mark"),
        ),
    },
    shellFields: Effect.fn("LoomStore.service.shellFields")(function* (threadIds) {
      if (threadIds.length === 0) return new Map<ThreadId, LoomThreadShellFields>();
      const rows = yield* selectWorkstreams(sql, sql`w.thread_id IN ${sql.in(threadIds)}`);
      if (rows.length === 0) return new Map<ThreadId, LoomThreadShellFields>();
      const rowIds = rows.map((row) => row.threadId);
      const consults = Map.groupBy(yield* consultSummaries(rowIds), (row) => row.askerThreadId);
      const peerMessages = Map.groupBy(
        yield* peerMessageSummaries(rowIds),
        (row) => row.senderThreadId,
      );
      const stats = yield* threadStats(rowIds);
      return new Map(
        rows.map((row) => {
          const stat = stats.get(row.threadId);
          return [
            row.threadId,
            {
              ...Struct.omit(row, SHELL_OMITTED),
              consults: (consults.get(row.threadId) ?? []).map((summary) =>
                Struct.omit(summary, ["askerThreadId"]),
              ),
              peerMessages: (peerMessages.get(row.threadId) ?? []).map((summary) =>
                Struct.omit(summary, ["senderThreadId"]),
              ),
              toolCalls: stat?.toolCalls ?? 0,
              contextUsage: stat?.contextUsage ?? null,
              activeStep: activeStepOf(stat),
              ...(stat?.cache ? { cache: stat.cache } : {}),
            },
          ] as const;
        }),
      );
    }, run("shellFields")),
    // stream_version order holds because upstream's prune never deletes a stream's newest row.
    history: (threadId) =>
      sql`SELECT event_id AS "eventId", event_type AS "type", occurred_at AS "at",
            payload_json AS "payload"
          FROM loom_thread_history
          WHERE thread_id = ${threadId}
          ORDER BY stream_version`.pipe(
        Effect.map((rows) => {
          // A submit's `report-set` precedes its `outcome-recorded`: carry it onto that outcome.
          let reportPath: string | null = null;
          let lane: string | null = null;
          // An undecodable (foreign V1) row is skipped rather than failing the timeline.
          return rows.flatMap((raw): ReadonlyArray<LoomThreadHistoryEntry> => {
            const row = Option.getOrNull(decodeHistoryRow(raw));
            if (row === null) return [];
            const event = { eventId: row.eventId, at: row.at };
            switch (row.type) {
              case "thread.report-set":
                reportPath = row.payload.reportPath;
                return [];
              case "thread.outcome-recorded": {
                const outcome = { type: "outcome" as const, ...row.payload, ...event, reportPath };
                reportPath = null;
                return [outcome];
              }
              case "thread.attention-raised":
                return [{ type: "attention-raised", ...event, reason: row.payload.reason }];
              case "thread.attention-cleared":
                return [
                  { type: "attention-cleared", ...event, reason: row.payload.reason ?? null },
                ];
              case "thread.route-taken":
                return [
                  {
                    type: "route-taken",
                    ...event,
                    ...row.payload,
                    kind: row.payload.kind ?? "loop",
                  },
                ];
              case "thread.gate-rework-accepted":
                return [{ type: "rework-accepted", ...event, ...row.payload }];
              case "thread.outcome-set":
                // loom: cancel reason
                return [{ type: "outcome-set", ...event, ...row.payload }];
              case "thread.plan-lane-set": {
                const previous = lane;
                lane = row.payload.planLane;
                if (lane === "yielded")
                  return [{ type: "attention-raised", ...event, reason: "awaiting_orchestrator" }];
                if (lane === "done" || lane === "cancelled")
                  return [{ type: "outcome-set", ...event, outcome: lane }];
                if (previous === "yielded")
                  return [{ type: "attention-cleared", ...event, reason: "awaiting_orchestrator" }];
                if (previous === "done" || previous === "cancelled")
                  return [{ type: "outcome-set", ...event, outcome: null }];
                return [];
              }
              case "thread.gate-warning":
                return [];
            }
          });
        }),
        run("history"),
      ),
    consults: {
      listByAsker: (askerThreadId) =>
        consultSummaries([askerThreadId]).pipe(
          Effect.map((rows) => rows.map((summary) => Struct.omit(summary, ["askerThreadId"]))),
          run("consults.listByAsker"),
        ),
    },
    cache: {
      record: (threadId, retention) =>
        sql`INSERT INTO loom_thread_cache ${sql.insert({ thread_id: threadId, retention })}
          ON CONFLICT (thread_id) DO UPDATE SET retention = excluded.retention`.pipe(
          Effect.asVoid,
          run("cache.record"),
        ),
      update: (threadId, patch) => {
        const columns = Object.fromEntries(
          Object.entries({
            request_started_at: patch.requestStartedAt,
            request_ended_at: patch.requestEndedAt,
            pinged_at: patch.pingedAt,
            warming: patch.warming,
          }).filter(([, value]) => value !== undefined),
        );
        return (
          Object.keys(columns).length === 0
            ? Effect.void
            : sql`UPDATE loom_thread_cache SET ${sql.update(columns)} WHERE thread_id = ${threadId}`.pipe(
                Effect.asVoid,
              )
        ).pipe(
          Effect.andThen(
            sql`SELECT retention, request_started_at AS "requestStartedAt",
                  request_ended_at AS "requestEndedAt", pinged_at AS "pingedAt", warming
                FROM loom_thread_cache WHERE thread_id = ${threadId}`,
          ),
          Effect.flatMap(Schema.decodeUnknownEffect(Schema.Array(LoomThreadCache))),
          Effect.map((rows) => rows[0] ?? null),
          run("cache.update"),
        );
      },
      stopAll: sql`UPDATE loom_thread_cache SET warming = 'stopped'
          WHERE warming IS NOT 'stopped'`.pipe(Effect.asVoid, run("cache.stopAll")),
    },
    launchStamps: {
      record: (stamp) =>
        sql`INSERT INTO loom_thread_launch_stamps ${sql.insert(stamp)}
          ON CONFLICT (thread_id) DO NOTHING`.pipe(Effect.asVoid, run("launchStamps.record")),
    },
    snoozeRequests: {
      set: ({ threadId, snoozedUntil, requestedAt }) =>
        sql`INSERT INTO loom_thread_snooze_requests ${sql.insert({
          thread_id: threadId,
          snoozed_until: snoozedUntil,
          requested_at: requestedAt,
        })} ON CONFLICT (thread_id) DO UPDATE SET snoozed_until = excluded.snoozed_until,
            requested_at = excluded.requested_at`.pipe(Effect.asVoid, run("snoozeRequests.set")),
      clear: (threadId, requestedAt) =>
        sql<{ readonly threadId: string }>`DELETE FROM loom_thread_snooze_requests
            WHERE thread_id = ${threadId}
              AND requested_at = COALESCE(${requestedAt ?? null}, requested_at)
            RETURNING thread_id AS "threadId"`.pipe(
          Effect.map((rows) => rows.length > 0),
          run("snoozeRequests.clear"),
        ),
      list: sql`SELECT thread_id AS "threadId", snoozed_until AS "snoozedUntil",
            requested_at AS "requestedAt" FROM loom_thread_snooze_requests`.pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(Schema.Array(SnoozeRequestRow))),
        run("snoozeRequests.list"),
      ),
    },
    peerMessages: {
      listPending: (targetThreadId) =>
        sql`SELECT record_id AS "recordId", sender_thread_id AS "senderThreadId",
              target_thread_id AS "targetThreadId", framed_message AS "framedMessage",
              created_at AS "createdAt"
            FROM loom_thread_peer_messages
            WHERE ${sql.and([
              "status = 'pending'",
              ...(targetThreadId === undefined ? [] : [sql`target_thread_id = ${targetThreadId}`]),
            ])}
            ORDER BY created_at ASC, seq ASC`.pipe(
          Effect.flatMap(Schema.decodeUnknownEffect(Schema.Array(PendingPeerMessageRow))),
          run("peerMessages.listPending"),
        ),
      countSent: (senderThreadId, targetThreadId, since) =>
        sql<{ readonly n: number }>`SELECT COUNT(*) AS n FROM loom_thread_peer_messages
            WHERE sender_thread_id = ${senderThreadId} AND target_thread_id = ${targetThreadId}
              AND created_at >= ${since}`.pipe(
          Effect.map(([row]) => row?.n ?? 0),
          run("peerMessages.countSent"),
        ),
    },
  };
  return service;
});

export const layer: Layer.Layer<LoomStoreV2, never, SqlClient.SqlClient> = Layer.effect(
  LoomStoreV2,
  make,
);
