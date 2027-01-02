/**
 * The Loom projector: folds Loom events, and four upstream thread events for threads with a sidecar
 * row, into Loom's tables inside V2's commit transaction. Replay-safe: rebuild re-applies the whole
 * log over these tables, so every row effect is a set, first-write-wins or idempotent append, never
 * an increment; goal cascades never overwrite a goal written after the event (`updated_at`).
 */
import { ProjectId, ThreadId, type GoalId, type IsoDateTime } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2DomainEvent } from "@t3tools/contracts/orchestrationV2";
import {
  HANDOFF_DRAFTER_ROLE,
  isLoomDomainEvent,
  type HandoffRemoteEnd,
  type LoomDomainEvent,
  type LoomThreadWorkstream,
} from "@t3tools/contracts/orchestrationV2.loom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type * as SqlClient from "effect/sql/SqlClient";

import { HistoryEventRow } from "./LoomHistoryEvents.ts";
import { emptyWorkstream, readWorkstream, writeWorkstream } from "./LoomStore.ts";

// Shell-level previews, as V1's projection pipeline bounded them.
const PREVIEW_MAX_LENGTH = 140;
// mcp__t3-code__notify_thread's ordered-pair cap window (V1 `NOTIFY_PAIR_WINDOW_MS`).
const NOTIFY_PAIR_WINDOW_MS = 60 * 60 * 1000;

const preview = (text: string) => {
  const normalized = text.replace(/\s+/g, " ").trim();
  return normalized.length > PREVIEW_MAX_LENGTH
    ? `${normalized.slice(0, PREVIEW_MAX_LENGTH - 1).trimEnd()}\u2026`
    : normalized;
};

/**
 * The record change one Loom event makes to its own row, or `undefined` when it
 * touches no row field. `row` is the current record (null when none exists).
 */
/** A hand-off's other end on a linked machine, as `HandoffDestination` and `HandoffOrigin` hold it. */
const remoteEnd = (end: HandoffRemoteEnd | undefined) =>
  end === undefined
    ? {}
    : { environment: { environmentId: end.environmentId, label: end.label }, title: end.title };

const foldWorkstream = (
  row: LoomThreadWorkstream | null,
  event: LoomDomainEvent,
  at: IsoDateTime,
): LoomThreadWorkstream | undefined => {
  if (event.type === "thread.workstream-created") {
    if (row !== null) return undefined; // replay-safe create
    const { payload } = event;
    return {
      ...emptyWorkstream({
        threadId: event.threadId,
        projectId: payload.projectId,
        parentThreadId: payload.parentThreadId,
        rootThreadId: payload.rootThreadId,
        at,
      }),
      ...payload,
      humanLed: payload.humanLed ?? false,
      isolation: payload.isolation ?? null,
      heldSince: payload.held ? at : null,
      dependenciesSince: payload.blockedBy.length > 0 ? at : null,
    };
  }
  if (row === null) return undefined;
  const next = (patch: Partial<LoomThreadWorkstream>) => ({ ...row, ...patch, updatedAt: at });
  switch (event.type) {
    case "thread.goal-set": {
      const { goalId, anchorTaskId } = event.payload;
      // An absent anchor keeps the current one while the goal is unchanged.
      return next({
        goalId,
        anchorTaskId:
          anchorTaskId !== undefined
            ? anchorTaskId
            : goalId === row.goalId
              ? row.anchorTaskId
              : null,
      });
    }
    case "thread.held-set":
      return next({
        held: event.payload.held,
        heldSince: event.payload.held ? (row.held ? row.heldSince : at) : null,
      });
    case "thread.outcome-set":
      return next({ outcome: event.payload.outcome, outcomeAt: at, outcomeEventId: event.id });
    case "thread.kickoff-recorded":
      return row.kickoffAt === null
        ? next({ kickoffAt: event.payload.kickoffAt, kickoffOrigin: event.payload.origin })
        : undefined;
    case "thread.attention-raised": {
      const { reason } = event.payload;
      if (row.attention.includes(reason)) return undefined; // the first raise is the episode
      return next({
        attention: [...row.attention, reason],
        attentionEpisodes: { ...row.attentionEpisodes, [reason]: event.id },
      });
    }
    case "thread.attention-cleared": {
      const { reason } = event.payload;
      if (reason === undefined) return next({ attention: [], attentionEpisodes: {} });
      const { [reason]: _, ...attentionEpisodes } = row.attentionEpisodes;
      return next({
        attention: row.attention.filter((entry) => entry !== reason),
        attentionEpisodes,
      });
    }
    case "thread.dependencies-set":
      return next({
        blockedBy: event.payload.blockedBy,
        dependenciesSince: event.payload.blockedBy.length > 0 ? at : null,
      });
    case "thread.kickoff-brief-set":
      return next({ kickoffBriefPath: event.payload.kickoffBriefPath });
    case "thread.report-set":
      return next({ reportPath: event.payload.reportPath });
    case "thread.outcome-recorded":
      return next({ lastOutcome: { ...event.payload, eventId: event.id, at } });
    case "thread.route-taken": {
      const { to, round, kind } = event.payload;
      if (row.lastRoutes.some((route) => route.eventId === event.id)) return undefined; // replay
      const head = row.lastRoutes[0];
      const record = { to, round, kind, eventId: event.id };
      return next({
        // One verdict's traversals share a round and kind: append within it, replace on the next.
        lastRoutes:
          head?.round === round && head.kind === kind ? [...row.lastRoutes, record] : [record],
        // A loop's round is the source's gateRounds + 1: assigning it is the increment, replay-safe.
        ...(kind === "loop" ? { gateRounds: round } : {}),
        ...(kind === "loop-back" ? { pendingRework: false } : {}),
      });
    }
    case "thread.gate-rework-accepted":
      return next({ pendingRework: true });
    case "thread.peer-message-recorded": {
      const { targetThreadId, createdAt } = event.payload;
      if (
        row.notifySendLog.some(
          (entry) => entry.targetThreadId === targetThreadId && entry.at === createdAt,
        )
      ) {
        return undefined;
      }
      const cutoff = Date.parse(createdAt) - NOTIFY_PAIR_WINDOW_MS;
      return next({
        notifySendLog: [
          ...row.notifySendLog.filter((entry) => Date.parse(entry.at) >= cutoff),
          { targetThreadId, at: createdAt },
        ],
      });
    }
    case "thread.handoff-recorded": {
      const { payload } = event;
      if (
        row.handoffDestinations.some(
          (entry) =>
            entry.goalId === payload.destinationGoalId &&
            entry.threadId === payload.destinationThreadId,
        )
      ) {
        return undefined;
      }
      return next({
        handoffDestinations: [
          ...row.handoffDestinations,
          {
            goalId: payload.destinationGoalId,
            threadId: payload.destinationThreadId,
            drafterThreadId: payload.drafterThreadId ?? payload.threadId,
            createdAt: payload.createdAt,
            ...remoteEnd(payload.destinationEnvironment),
          },
        ],
      });
    }
    case "thread.handoff-origin-recorded": {
      const { threadId, ...end } = event.payload.origin;
      return next({ handoffOrigin: { threadId, initiatedBy: "agent", ...remoteEnd(end) } });
    }
    // Appends keyed by message / promotion id, so a replay is a no-op. The first question
    // names the document; a later one never re-points it (a rewrite forks a new thread).
    case "thread.document-query-asked": {
      const { filePath, revision, authorSource, question } = event.payload;
      const query = row.documentQuery ?? {
        filePath,
        revision,
        authorSource,
        questions: [],
        promotions: [],
      };
      if (query.questions.some((entry) => entry.messageId === question.messageId)) return undefined;
      return next({ documentQuery: { ...query, questions: [...query.questions, question] } });
    }
    case "thread.document-query-promoted": {
      const { promotion } = event.payload;
      const query = row.documentQuery;
      if (
        query === null ||
        query.promotions.some((entry) => entry.promotionId === promotion.promotionId)
      )
        return undefined;
      return next({ documentQuery: { ...query, promotions: [...query.promotions, promotion] } });
    }
    // The same, for code: the first question sets the run the thread was forked at.
    case "thread.code-query-asked": {
      const { forkedAtRunId, question } = event.payload;
      const query = row.codeQuery ?? { forkedAtRunId, questions: [], promotions: [] };
      if (query.questions.some((entry) => entry.messageId === question.messageId)) return undefined;
      return next({ codeQuery: { ...query, questions: [...query.questions, question] } });
    }
    case "thread.code-query-promoted": {
      const { promotion } = event.payload;
      const query = row.codeQuery;
      if (
        query === null ||
        query.promotions.some((entry) => entry.promotionId === promotion.promotionId)
      )
        return undefined;
      return next({ codeQuery: { ...query, promotions: [...query.promotions, promotion] } });
    }
    // Other tables only, or (gate-warning) nothing: Phase 3b surfaces it.
    case "thread.human-steps-listed":
    case "thread.human-step-set":
    case "thread.gate-warning":
    case "thread.consult-recorded":
    case "thread.peer-message-delivered":
    case "thread.peer-message-expired":
      return undefined;
  }
};

const HISTORY_TYPES: ReadonlySet<string> = new Set(
  HistoryEventRow.members.map((member) => member.fields.type.literal),
);

// Copies the event's own log row, written earlier in this transaction, so the history outlives the log.
const recordHistory = (sql: SqlClient.SqlClient, event: LoomDomainEvent) =>
  HISTORY_TYPES.has(event.type)
    ? sql`INSERT INTO loom_thread_history
          (event_id, thread_id, stream_version, event_type, occurred_at, command_id, event_version, payload_json)
        SELECT event_id, stream_id, stream_version, event_type, occurred_at, command_id,
          application_event_version, payload_json
        FROM orchestration_events WHERE event_id = ${event.id}
        ON CONFLICT (event_id) DO NOTHING`
    : Effect.void;

/** Writes to the edge tables and the human's steps; replay-safe by event / record id. */
const applyEdgeTables = (sql: SqlClient.SqlClient, event: LoomDomainEvent) => {
  switch (event.type) {
    case "thread.consult-recorded": {
      const { payload } = event;
      // A thread on another machine is no edge here: the board would draw one to an unknown thread.
      if (payload.targetEnvironment !== undefined) return Effect.void;
      return sql`INSERT INTO loom_thread_consults ${sql.insert({
        event_id: event.id,
        asker_thread_id: payload.askerThreadId,
        target_thread_id: payload.targetThreadId,
        target_title: payload.targetTitle,
        question_preview: preview(payload.question),
        created_at: payload.createdAt,
      })} ON CONFLICT (event_id) DO NOTHING`;
    }
    case "thread.peer-message-recorded": {
      const { payload } = event;
      // A message to another machine was delivered there: no queue row for the rail, no edge.
      if (payload.targetEnvironment !== undefined) return Effect.void;
      // `seq` is commit order (the FIFO tiebreaker for same-millisecond sends).
      return sql`INSERT INTO loom_thread_peer_messages (
          record_id, sender_thread_id, target_thread_id, target_title, message,
          framed_message, message_preview, status, seq, created_at, delivered_at)
        VALUES (${payload.recordId}, ${payload.senderThreadId}, ${payload.targetThreadId},
          ${payload.targetTitle}, ${payload.message}, ${payload.framedMessage},
          ${preview(payload.message)}, 'pending',
          (SELECT COALESCE(MAX(seq), 0) + 1 FROM loom_thread_peer_messages),
          ${payload.createdAt}, NULL)
        ON CONFLICT (record_id) DO NOTHING`;
    }
    // Only a pending row transitions, so both marks are idempotent and order-independent.
    case "thread.peer-message-delivered":
      return sql`UPDATE loom_thread_peer_messages
        SET status = 'delivered', delivered_at = ${event.payload.updatedAt}
        WHERE record_id = ${event.payload.recordId} AND status = 'pending'`;
    case "thread.peer-message-expired":
      return sql`UPDATE loom_thread_peer_messages SET status = 'expired'
        WHERE record_id = ${event.payload.recordId} AND status = 'pending'`;
    case "thread.human-steps-listed": {
      const at = DateTime.formatIso(event.occurredAt);
      return Effect.forEach(
        event.payload.steps,
        (text, position) => sql`INSERT INTO loom_human_steps
            (step_id, thread_id, project_id, thread_title, text, state, listed_at, state_at)
          SELECT ${`${event.id}:${position}`}, thread_id, project_id, title, ${text}, 'open', ${at}, ${at}
          FROM orchestration_v2_projection_threads WHERE thread_id = ${event.threadId}
          ON CONFLICT (step_id) DO NOTHING`,
        { discard: true },
      );
    }
    case "thread.human-step-set":
      return sql`UPDATE loom_human_steps
        SET state = ${event.payload.state}, state_at = ${DateTime.formatIso(event.occurredAt)}
        WHERE step_id = ${event.payload.stepId} AND thread_id = ${event.threadId}`;
    default:
      return Effect.void;
  }
};

/**
 * A goal-less root's first `thread.goal-set`, or a hand-off it records before it has a goal (the
 * only trace on this machine of one to another machine), creates its row from the V2 thread. Only
 * `subagent` lineage is a workstream edge: a thread forked from it (upstream `fork` lineage) is a
 * ROOT, kept out of its source's tree and every delegation rail (DL-344).
 */
const rowFromThread = (sql: SqlClient.SqlClient, threadId: ThreadId, at: IsoDateTime) =>
  sql<{
    readonly projectId: string;
    readonly parentThreadId: string | null;
    readonly rootThreadId: string | null;
  }>`
    SELECT project_id AS "projectId",
      CASE json_extract(payload_json, '$.lineage.relationshipToParent') WHEN 'subagent'
        THEN json_extract(payload_json, '$.lineage.parentThreadId') END AS "parentThreadId",
      CASE json_extract(payload_json, '$.lineage.relationshipToParent') WHEN 'subagent'
        THEN json_extract(payload_json, '$.lineage.rootThreadId') END AS "rootThreadId"
    FROM orchestration_v2_projection_threads WHERE thread_id = ${threadId}
  `.pipe(
    Effect.map(([thread]) =>
      thread === undefined
        ? null
        : emptyWorkstream({
            threadId,
            projectId: ProjectId.make(thread.projectId),
            parentThreadId:
              thread.parentThreadId === null ? null : ThreadId.make(thread.parentThreadId),
            rootThreadId: ThreadId.make(thread.rootThreadId ?? threadId),
            at,
          }),
    ),
  );

/**
 * No other sidecar row naming the goal was live at `at` (the archive / rename
 * cascades' trigger). Judged at the event's time rather than now, so a rebuild
 * replaying an old rename does not see threads archived or deleted since.
 */
const isSoleLiveThreadOfGoal = (
  sql: SqlClient.SqlClient,
  goalId: GoalId,
  threadId: ThreadId,
  at: IsoDateTime,
) =>
  sql<{ readonly n: number }>`
    SELECT COUNT(*) AS n FROM loom_thread_workstream
    WHERE goal_id = ${goalId} AND thread_id <> ${threadId} AND created_at <= ${at}
      AND (archived_at IS NULL OR archived_at > ${at})
      AND (deleted_at IS NULL OR deleted_at > ${at})
  `.pipe(Effect.map(([row]) => (row?.n ?? 0) === 0));

/**
 * The four mirrored upstream thread events, for threads with a sidecar row,
 * plus the goal cascades they drive. A thread without a row is untouched.
 */
const applyMirroredThreadEvent = Effect.fn("loomProjection.applyMirroredThreadEvent")(function* (
  sql: SqlClient.SqlClient,
  event: OrchestrationV2DomainEvent,
  at: IsoDateTime,
) {
  const row = yield* readWorkstream(sql, event.threadId);
  if (row === null) return;
  switch (event.type) {
    case "thread.archived":
      yield* writeWorkstream(sql, { ...row, archivedAt: at, updatedAt: at });
      // Archiving the last live thread of a goal archives the goal.
      if (
        row.goalId !== null &&
        (yield* isSoleLiveThreadOfGoal(sql, row.goalId, row.threadId, at))
      ) {
        yield* sql`UPDATE loom_goals SET archived_at = ${at}, updated_at = ${at}
            WHERE goal_id = ${row.goalId} AND archived_at IS NULL AND deleted_at IS NULL
              AND updated_at <= ${at}`;
      }
      return;
    case "thread.unarchived":
      yield* writeWorkstream(sql, {
        ...row,
        archivedAt: null,
        unarchivedAt: at,
        unarchivedEventId: event.id,
        updatedAt: at,
      });
      // Resurfacing a thread of an archived goal unarchives the goal.
      if (row.goalId !== null) {
        yield* sql`UPDATE loom_goals SET archived_at = NULL, updated_at = ${at}
            WHERE goal_id = ${row.goalId} AND archived_at IS NOT NULL AND deleted_at IS NULL
              AND updated_at <= ${at}`;
      }
      return;
    case "thread.deleted": {
      yield* writeWorkstream(sql, { ...row, deletedAt: at, updatedAt: at });
      yield* sql`DELETE FROM loom_human_steps WHERE thread_id = ${row.threadId}`;
      if (row.goalId === null) return;
      // Deleting the last undeleted thread of a goal deletes the goal (V1's goal cascade),
      // judged at the event's time like the archive cascade.
      const [others] = yield* sql<{ readonly n: number }>`
          SELECT COUNT(*) AS n FROM loom_thread_workstream
          WHERE goal_id = ${row.goalId} AND thread_id <> ${row.threadId} AND created_at <= ${at}
            AND (deleted_at IS NULL OR deleted_at > ${at})`;
      if ((others?.n ?? 0) === 0) {
        yield* sql`UPDATE loom_goals SET deleted_at = ${at}, updated_at = ${at}
            WHERE goal_id = ${row.goalId} AND deleted_at IS NULL AND updated_at <= ${at}`;
      }
      return;
    }
    case "thread.metadata-updated": {
      // Runs before upstream's upsert, so the projection still holds the old title.
      const [previous] = yield* sql<{ readonly title: string }>`
          SELECT title FROM orchestration_v2_projection_threads WHERE thread_id = ${event.threadId}`;
      const title = event.payload.title;
      yield* sql`UPDATE loom_human_steps SET thread_title = ${title}
          WHERE thread_id = ${event.threadId} AND thread_title <> ${title}`;
      // Renaming the sole live thread of a goal renames the goal.
      if (
        row.goalId !== null &&
        previous !== undefined &&
        previous.title !== title &&
        (yield* isSoleLiveThreadOfGoal(sql, row.goalId, row.threadId, at))
      ) {
        yield* sql`UPDATE loom_goals SET title = ${title}, updated_at = ${at}
            WHERE goal_id = ${row.goalId} AND title <> ${title}
              AND archived_at IS NULL AND deleted_at IS NULL AND updated_at <= ${at}`;
      }
      return;
    }
  }
});

const MIRRORED_THREAD_EVENTS: ReadonlySet<string> = new Set([
  "thread.archived",
  "thread.unarchived",
  "thread.deleted",
  "thread.metadata-updated",
]);

/**
 * Stamps the DESTINATION root of `thread.handoff-recorded` with who started it: a `handoff-drafter`
 * record, and its source's own record, credit `human`; any other caller is `agent`. A `human`
 * stamp is never downgraded, so the two records settle the same in either order. `handoffDraft.ts`
 * is not imported: it pulls in the orchestrator.
 */
const stampHandoffOrigin = Effect.fn("loomProjection.stampHandoffOrigin")(function* (
  sql: SqlClient.SqlClient,
  caller: LoomThreadWorkstream | null,
  event: Extract<LoomDomainEvent, { readonly type: "thread.handoff-recorded" }>,
  at: IsoDateTime,
) {
  const destination = yield* readWorkstream(sql, event.payload.destinationThreadId);
  if (destination === null || destination.handoffOrigin?.initiatedBy === "human") return;
  const drafter = caller?.role === HANDOFF_DRAFTER_ROLE;
  const human =
    drafter ||
    (event.payload.drafterThreadId !== null && event.payload.drafterThreadId !== event.threadId);
  const handoffOrigin = {
    threadId: drafter ? (caller.forkFromThreadId ?? event.threadId) : event.threadId,
    initiatedBy: human ? ("human" as const) : ("agent" as const),
  };
  if (
    destination.handoffOrigin?.threadId === handoffOrigin.threadId &&
    destination.handoffOrigin.initiatedBy === handoffOrigin.initiatedBy
  )
    return;
  yield* writeWorkstream(sql, { ...destination, handoffOrigin, updatedAt: at });
});

/** Whether `applyLoomProjectionEvent` reads or writes anything for `event`. */
export const touchesLoomProjection = (event: OrchestrationV2DomainEvent) =>
  MIRRORED_THREAD_EVENTS.has(event.type) || isLoomDomainEvent(event);

/**
 * Fold one V2 domain event into Loom's tables. Every upstream event other than
 * the four mirrored ones returns at once.
 */
export const applyLoomProjectionEvent = Effect.fn("loomProjection.applyLoomProjectionEvent")(
  function* (sql: SqlClient.SqlClient, event: OrchestrationV2DomainEvent) {
    const at = DateTime.formatIso(event.occurredAt);
    if (MIRRORED_THREAD_EVENTS.has(event.type))
      return yield* applyMirroredThreadEvent(sql, event, at);
    if (!isLoomDomainEvent(event)) return;
    yield* recordHistory(sql, event);
    yield* applyEdgeTables(sql, event);
    const current = yield* readWorkstream(sql, event.threadId);
    const row =
      current === null &&
      (event.type === "thread.goal-set" || event.type === "thread.handoff-recorded")
        ? yield* rowFromThread(sql, event.threadId, at)
        : current;
    const next = foldWorkstream(row, event, at);
    if (next !== undefined) yield* writeWorkstream(sql, next);
    if (event.type === "thread.handoff-recorded") yield* stampHandoffOrigin(sql, row, event, at);
  },
);
