// @effect-diagnostics nodeBuiltinImport:off - removes the files the selection chose.
// Removes what `selectLeftovers` chooses for each purgeable deleted thread not yet cleaned for its
// current deletion (plans/thread-delete-reach §2, §6). The pass a minute after activation is
// therefore also the one-off sweep of threads deleted before this existed.
import type { ThreadId } from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FiberHandle from "effect/FiberHandle";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";
import * as NodeFSP from "node:fs/promises";

import * as ServerConfig from "../../config.ts";
import {
  DELETED_THREAD_TITLE,
  ProjectionMaintenanceV2,
} from "../../orchestration-v2/ProjectionMaintenance.ts";
import { ThreadCommandExecutor } from "../../orchestration-v2/ThreadCommandExecutor.ts";
import { forkParked } from "../../serverActivation.ts";
import { ServerSettingsService } from "../../serverSettings.ts";
import {
  DELETED_GOAL_TITLE,
  type DeletedThread,
  goalReleased,
  type HomeLayout,
  KEPT_REASONS,
  type Leftover,
  type LeftoverKind,
  resolveHomeLayout,
  type Selection,
  selectLeftovers,
} from "./leftovers.ts";

export class DeletedThreadCleanupError extends Schema.TaggedError<DeletedThreadCleanupError>()(
  "DeletedThreadCleanupError",
  { operation: Schema.String, cause: Schema.optional(Schema.Defect()) },
) {}

export interface DeletedThreadsListing {
  /** Every thread with `deleted_at` set. */
  readonly deleted: number;
  /** Deleted threads upstream's purge still holds back (a live fork, a pending effect, ...). */
  readonly heldBack: number;
  /** Purgeable threads already cleaned for their current deletion. */
  readonly cleaned: number;
  readonly toClean: ReadonlyArray<DeletedThread>;
  readonly selection: Selection;
}

/** Which deleted threads a pass takes, and what it would remove from them. Read-only. */
export const listDeletedThreads = Effect.fn("loom.deletedThreads.list")(function* (
  layout: HomeLayout,
) {
  const sql = yield* SqlClient.SqlClient;
  const purgeable = new Set(yield* (yield* ProjectionMaintenanceV2).listPurgeableThreads());
  const deleted = yield* sql<{ readonly thread_id: string; readonly deleted_at: string }>`
    SELECT thread_id, deleted_at FROM orchestration_v2_projection_threads
    WHERE deleted_at IS NOT NULL
  `;
  // The listing runs against a database the migration may not have reached yet.
  const markerTable = yield* sql`
    SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'loom_deleted_thread_cleanups'
  `;
  const markers = new Map(
    markerTable.length === 0
      ? []
      : (yield* sql<{ readonly thread_id: string; readonly deleted_at: string }>`
          SELECT thread_id, deleted_at FROM loom_deleted_thread_cleanups
        `).map((row) => [row.thread_id, row.deleted_at]),
  );
  const takeable = deleted.filter((row) => purgeable.has(row.thread_id as ThreadId));
  const toClean = takeable
    .filter((row) => markers.get(row.thread_id) !== row.deleted_at)
    .map((row) => ({ threadId: row.thread_id, deletedAt: row.deleted_at }));
  return {
    deleted: deleted.length,
    heldBack: deleted.length - takeable.length,
    cleaned: takeable.length - toClean.length,
    toClean,
    selection: yield* selectLeftovers(toClean, layout),
  } satisfies DeletedThreadsListing;
});

// Each file outlives what a later pass needs it to find: side files and consult copies before the
// session file they are traced through, the launch record (which proves the session is this
// home's) last. Removal stops at the first failure, so a retry still finds everything left.
const FILE_ORDER: ReadonlyArray<LeftoverKind> = [
  "pi-side",
  "consult-fork",
  "pi-session",
  "brief",
  "report",
  "prompt-capture",
  "launch-record",
];

export interface DeletedThreadCleanupShape {
  /** What a pass would take now; changes nothing. */
  readonly list: Effect.Effect<DeletedThreadsListing, DeletedThreadCleanupError>;
  /** Runs a pass now, after any pass already running. */
  readonly sweep: Effect.Effect<
    { readonly cleaned: number; readonly kinds: Record<string, number> },
    DeletedThreadCleanupError
  >;
  /** Schedules a pass ten seconds out, restarting the wait; never fails. */
  readonly wake: Effect.Effect<void>;
  /** Waits for a woken pass to start and finish. */
  readonly idle: Effect.Effect<void>;
}

export class DeletedThreadCleanup extends Context.Service<
  DeletedThreadCleanup,
  DeletedThreadCleanupShape
>()("t3/loom/deletedThreads/DeletedThreadCleanup") {}

const WAKE_DELAY = Duration.seconds(10);
const INTERVAL = Duration.hours(6);

export const layer = Layer.effect(
  DeletedThreadCleanup,
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const config = yield* ServerConfig.ServerConfig;
    const settings = yield* ServerSettingsService;
    const threadCommands = yield* ThreadCommandExecutor;
    const context = yield* Effect.context<
      SqlClient.SqlClient | ProjectionMaintenanceV2 | Path.Path
    >();
    const onePass = yield* Semaphore.make(1);

    const list = Effect.gen(function* () {
      const layout = yield* resolveHomeLayout(config, yield* settings.getSettings);
      return yield* listDeletedThreads(layout);
    }).pipe(
      Effect.provide(context),
      Effect.mapError((cause) => new DeletedThreadCleanupError({ operation: "list", cause })),
    );

    const stillDeleted = (threadId: string) => sql`EXISTS (
      SELECT 1 FROM orchestration_v2_projection_threads
      WHERE thread_id = ${threadId} AND deleted_at IS NOT NULL
    )`;
    const releasedGoals = sql`SELECT goal.goal_id FROM loom_goals AS goal WHERE ${goalReleased(sql)}`;
    const applyRow = ({ kind, action, target, threadId }: Leftover) => {
      const guard = stillDeleted(threadId);
      switch (`${kind}:${action}`) {
        case "history:delete-row":
          return sql`DELETE FROM loom_thread_history
            WHERE event_id = ${target} AND thread_id = ${threadId} AND ${guard}`;
        case "consult:delete-row":
          return sql`DELETE FROM loom_thread_consults
            WHERE event_id = ${target} AND asker_thread_id = ${threadId} AND ${guard}`;
        case "consult:retitle":
          return sql`UPDATE loom_thread_consults SET target_title = ${DELETED_THREAD_TITLE}
            WHERE event_id = ${target} AND target_thread_id = ${threadId} AND ${guard}`;
        case "notify:delete-row":
          return sql`DELETE FROM loom_thread_peer_messages
            WHERE record_id = ${target} AND sender_thread_id = ${threadId}
              AND status IN ('delivered', 'expired') AND ${guard}`;
        case "notify:retitle":
          return sql`UPDATE loom_thread_peer_messages SET target_title = ${DELETED_THREAD_TITLE}
            WHERE record_id = ${target} AND target_thread_id = ${threadId} AND ${guard}`;
        case "workstream:blank":
          return sql`UPDATE loom_thread_workstream
            SET purpose = NULL, kickoff_brief_path = NULL, report_path = NULL,
              document_query = NULL, code_query = NULL, handoff_origin = NULL,
              notify_send_log = '[]', handoff_destinations = '[]'
            WHERE thread_id = ${threadId} AND ${guard}`;
        case "v1-thread:blank":
          return sql`UPDATE projection_threads SET purpose = NULL, brief = NULL
            WHERE thread_id = ${threadId} AND ${guard}`;
        case "goal:blank":
          return sql`UPDATE loom_goals
            SET title = ${DELETED_GOAL_TITLE}, description = '', slug = goal_id
            WHERE goal_id = ${target} AND goal_id IN (${releasedGoals})`;
        case "goal-task:delete-row":
          return sql`DELETE FROM loom_goal_tasks
            WHERE task_id = ${target} AND goal_id IN (${releasedGoals})`;
        case "goal-event:delete-row":
          return sql`DELETE FROM orchestration_events
            WHERE sequence = ${Number(target)} AND aggregate_kind = 'goal'
              AND stream_id IN (${releasedGoals})`;
        default:
          return Effect.die(`no row action for ${kind}:${action}`);
      }
    };

    /** One thread under its command lock, the lock a session import restores a thread under. */
    const applyThread = (thread: DeletedThread, selection: Selection) =>
      threadCommands.withLock(
        thread.threadId as ThreadId,
        Effect.gen(function* () {
          const current = yield* sql<{ readonly deleted_at: string | null }>`
            SELECT deleted_at FROM orchestration_v2_projection_threads
            WHERE thread_id = ${thread.threadId}
          `;
          if (current[0]?.deleted_at !== thread.deletedAt) return false;
          // A read the selection could not complete may hide a leftover: change nothing yet.
          if (
            selection.inspectionFailures.some(
              (failure) => failure.threadId === null || failure.threadId === thread.threadId,
            )
          ) {
            return false;
          }
          const mine = selection.leftovers.filter((item) => item.threadId === thread.threadId);
          let failures = 0;
          for (const kind of FILE_ORDER) {
            for (const item of mine.filter((leftover) => leftover.kind === kind)) {
              if (failures > 0) break;
              // `force`: a file already gone counts as removed.
              const removed = yield* Effect.tryPromise({
                try: () =>
                  NodeFSP.rm(item.target, {
                    recursive: item.action === "delete-folder",
                    force: true,
                  }),
                catch: (cause) => new DeletedThreadCleanupError({ operation: "remove", cause }),
              }).pipe(
                Effect.as(true),
                Effect.catch((cause) =>
                  Effect.as(
                    Effect.logWarning("loom.deletedThreads.remove-failed", {
                      file: item.target,
                      cause,
                    }),
                    false,
                  ),
                ),
              );
              if (!removed) failures += 1;
            }
          }
          const held = selection.kept.some(
            (item) => item.threadId === thread.threadId && KEPT_REASONS[item.reason].ends,
          );
          const now = DateTime.formatIso(yield* DateTime.now);
          yield* sql.withTransaction(
            Effect.gen(function* () {
              for (const item of mine) {
                if (item.action !== "delete-file" && item.action !== "delete-folder") {
                  yield* applyRow(item);
                }
              }
              if (failures > 0 || held) return;
              yield* sql`
                INSERT INTO loom_deleted_thread_cleanups (thread_id, deleted_at, cleaned_at)
                VALUES (${thread.threadId}, ${thread.deletedAt}, ${now})
                ON CONFLICT (thread_id) DO UPDATE SET
                  deleted_at = excluded.deleted_at, cleaned_at = excluded.cleaned_at
              `;
            }),
          );
          return failures === 0 && !held;
        }),
      );

    const sweep = onePass.withPermits(1)(
      Effect.gen(function* () {
        const listing = yield* list;
        if (listing.toClean.length === 0) return { cleaned: 0, kinds: {} };
        if (listing.selection.inspectionFailures.length > 0) {
          yield* Effect.logWarning("loom.deletedThreads.inspection-failed", {
            failures: listing.selection.inspectionFailures,
          });
        }
        let cleaned = 0;
        for (const thread of listing.toClean) {
          if (yield* applyThread(thread, listing.selection)) cleaned += 1;
        }
        const kinds: Record<string, number> = {};
        for (const item of listing.selection.leftovers) {
          kinds[`${item.kind} ${item.action}`] = (kinds[`${item.kind} ${item.action}`] ?? 0) + 1;
        }
        yield* Effect.logInfo("loom.deletedThreads.cleaned", {
          threads: listing.toClean.length,
          cleaned,
          kept: listing.selection.kept.length,
          kinds,
        });
        return { cleaned, kinds };
      }).pipe(
        Effect.mapError((cause) => new DeletedThreadCleanupError({ operation: "sweep", cause })),
      ),
    );
    const pass = sweep.pipe(
      Effect.catchCause((cause) => Effect.logWarning("loom.deletedThreads.failed", { cause })),
    );

    const scope = yield* Effect.scope;
    const woken = yield* FiberHandle.make<void, never>();
    // A later wake restarts the wait; a pass already started runs on in the layer's scope.
    const wake = FiberHandle.run(
      woken,
      Effect.sleep(WAKE_DELAY).pipe(
        Effect.andThen(Effect.forkIn(pass, scope)),
        Effect.flatMap(Fiber.join),
      ),
    ).pipe(Effect.asVoid);

    yield* forkParked(
      Effect.sleep("1 minute").pipe(
        Effect.andThen(pass.pipe(Effect.repeat(Schedule.spaced(INTERVAL)))),
      ),
    );

    return DeletedThreadCleanup.of({ list, sweep, wake, idle: FiberHandle.awaitEmpty(woken) });
  }),
);
