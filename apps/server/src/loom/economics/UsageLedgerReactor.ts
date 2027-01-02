/**
 * One `loom_usage_ledger` row per ended provider turn carrying `turnTokenUsage` or a cost (pi's
 * `tokenUsage` counts are session totals, never read). The model slug splits at its first `/` as V1
 * stored it; `input_tokens` excludes cache buckets. A replayed event changes nothing.
 */
import type { OrchestrationV2DomainEvent } from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as SqlClient from "effect/sql/SqlClient";

import * as EventSink from "../../orchestration-v2/EventSink.ts";
import { forkParked } from "../../serverActivation.ts";

type ProviderTurnEvent = Extract<OrchestrationV2DomainEvent, { type: "provider-turn.updated" }>;

const isTerminalTurn = (event: OrchestrationV2DomainEvent): event is ProviderTurnEvent =>
  event.type === "provider-turn.updated" &&
  event.payload.status !== "pending" &&
  event.payload.status !== "running";

const recordTurnUsage = Effect.fn("loom.usage-ledger.record")(function* (event: ProviderTurnEvent) {
  const sql = yield* SqlClient.SqlClient;
  const turn = event.payload;
  // No terminal `tokenUsage` when pi's process exited: the projection keeps its last live cost.
  // A turn cut at shutdown has no `turnTokenUsage`, so its row is cost only.
  const costUsd =
    (turn.tokenUsage === undefined
      ? (yield* sql<{ readonly costUsd: number | null }>`
          SELECT json_extract(payload_json, '$.tokenUsage.costUsd') AS "costUsd"
          FROM orchestration_v2_projection_provider_turns WHERE provider_turn_id = ${turn.id}`)[0]
          ?.costUsd
      : turn.tokenUsage.costUsd) ?? 0;
  // loom: upstream's turnTokenUsage is set on every pi turn, with no tokens when none were reported
  const usage =
    turn.turnTokenUsage?.usageStatus === "unavailable" ? undefined : turn.turnTokenUsage;
  if (usage === undefined && costUsd <= 0) return;
  const [run] = yield* sql<{ readonly runId: string; readonly model: string | null }>`
    SELECT run_id AS "runId", json_extract(payload_json, '$.modelSelection.model') AS "model"
    FROM orchestration_v2_projection_runs
    WHERE run_id = coalesce(${event.runId ?? null}, (
      SELECT run_id FROM orchestration_v2_projection_run_attempts WHERE attempt_id = ${turn.runAttemptId}
    ))`;
  const model = run?.model ?? null;
  const slash = model?.indexOf("/") ?? -1;
  const cacheRead = usage?.cachedInputTokens ?? 0;
  const cacheWrite = usage?.cacheCreationTokens ?? 0;
  // A turn first closed without its tokens (Force stop) takes them from pi's later terminal update.
  yield* sql`
    INSERT INTO loom_usage_ledger (
      event_id, thread_id, turn_id, run_id, provider_turn_id, provider_instance_id,
      provider_id, requested_model, resolved_model,
      input_tokens, cache_read_tokens, cache_write_tokens, output_tokens,
      cost_usd, created_at
    ) VALUES (
      ${event.id}, ${event.threadId}, NULL, ${run?.runId ?? event.runId ?? null}, ${turn.id},
      ${event.providerInstanceId ?? null},
      ${slash > 0 ? model!.slice(0, slash) : null}, ${slash > 0 ? model!.slice(slash + 1) : model}, NULL,
      ${Math.max(0, (usage?.inputTokens ?? 0) - cacheRead - cacheWrite)}, ${cacheRead}, ${cacheWrite},
      ${usage?.outputTokens ?? 0}, ${costUsd},
      ${DateTime.formatIso(event.occurredAt)}
    )
    ON CONFLICT(provider_turn_id) WHERE provider_turn_id IS NOT NULL DO UPDATE SET
      input_tokens = excluded.input_tokens, cache_read_tokens = excluded.cache_read_tokens,
      cache_write_tokens = excluded.cache_write_tokens, output_tokens = excluded.output_tokens,
      cost_usd = max(cost_usd, excluded.cost_usd)
    WHERE input_tokens + cache_read_tokens + cache_write_tokens + output_tokens = 0
      AND excluded.input_tokens + excluded.cache_read_tokens + excluded.cache_write_tokens
        + excluded.output_tokens > 0
    ON CONFLICT DO NOTHING`;
});

/**
 * Where the reactor resumes: the event of the newest row, so turns that ended while it was not
 * listening (boot recovery runs before activation; a shutdown can outrun it) are still read.
 */
export const ledgerCursor = Effect.gen(function* () {
  const [row] = yield* (yield* SqlClient.SqlClient)<{ readonly sequence: number }>`
    SELECT e.sequence FROM loom_usage_ledger l
    JOIN orchestration_events e ON e.event_id = l.event_id
    ORDER BY l.created_at DESC LIMIT 1`;
  return row?.sequence ?? (yield* (yield* EventSink.EventSinkV2).latestSequence());
});

/** Writes a row for every terminal provider turn in `events` (a failed write is logged, not fatal). */
export const recordTerminalTurns = <E, R>(
  events: Stream.Stream<OrchestrationV2DomainEvent, E, R>,
) =>
  events.pipe(
    Stream.filter(isTerminalTurn),
    Stream.runForEach((event) =>
      recordTurnUsage(event).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("loom.usage-ledger.record-failed", { eventId: event.id, cause }),
        ),
      ),
    ),
  );

/** The reactor: one ledger row per terminal provider turn, from {@link ledgerCursor} on. */
export const UsageLedgerReactorLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const sink = yield* EventSink.EventSinkV2;
    yield* forkParked(
      ledgerCursor.pipe(
        Effect.flatMap((afterSequence) =>
          recordTerminalTurns(
            sink
              .stream({ afterSequence, eventType: "provider-turn.updated" })
              .pipe(Stream.map((stored) => stored.event)),
          ),
        ),
        Effect.catchCause((cause) => Effect.logWarning("loom.usage-ledger.stopped", { cause })),
      ),
    );
  }),
);
