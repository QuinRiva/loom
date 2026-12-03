/**
 * Spend queries over `loom_usage_ledger` plus a thread's off-turn calls (`loom_off_turn_usage`, its
 * eval scripts' calls). `cachedTokens` = cache read + write; `inputTokens` is pure input;
 * `scriptCostUsd` is the `script` rows' part of `costUsd`. A read failure is a defect. `threadSpend`
 * also counts provider turns with no ledger row yet at the live `tokenUsage.costUsd` (cost only).
 */
import type { IsoDateTime, ThreadId } from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";

export interface ThreadSpend {
  readonly costUsd: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedTokens: number;
  readonly scriptCostUsd: number;
}

export interface LoomUsageLedgerShape {
  /** Lifetime spend per thread; a thread with no rows is absent from the map. */
  readonly threadSpend: (
    threadIds: ReadonlyArray<ThreadId>,
  ) => Effect.Effect<Map<ThreadId, ThreadSpend>>;
  /** The `limit` costliest threads since `since`, most expensive first, titled from the projection. */
  readonly topSpend: (
    limit: number,
    since: IsoDateTime,
  ) => Effect.Effect<ReadonlyArray<TopSpendRow>>;
}

export class LoomUsageLedger extends Context.Service<LoomUsageLedger, LoomUsageLedgerShape>()(
  "t3/loom/economics/LoomUsageLedger",
) {}

type SpendRow = ThreadSpend & { readonly threadId: ThreadId };
type TopSpendRow = SpendRow & { readonly title: string | null };

const spendColumns = (sql: SqlClient.SqlClient) => sql`
  thread_id AS "threadId",
  total(cost_usd) AS "costUsd",
  total(input_tokens) AS "inputTokens",
  total(output_tokens) AS "outputTokens",
  total(cache_read_tokens + cache_write_tokens) AS "cachedTokens",
  total(script_cost_usd) AS "scriptCostUsd"`;

const ledgerColumns = (sql: SqlClient.SqlClient) => sql`
  thread_id, cost_usd, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens,
  0 AS script_cost_usd`;

/** A thread's off-turn calls in the ledger arm's columns. */
const offTurnColumns = (sql: SqlClient.SqlClient) => sql`
  thread_id, cost_usd, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens,
  CASE WHEN kind = 'script' THEN cost_usd END`;

export const layer = Layer.effect(
  LoomUsageLedger,
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    return {
      threadSpend: (threadIds) =>
        threadIds.length === 0
          ? Effect.succeed(new Map())
          : sql<SpendRow>`
              SELECT ${spendColumns(sql)} FROM (
                SELECT ${ledgerColumns(sql)}
                FROM loom_usage_ledger WHERE ${sql.in("thread_id", threadIds)}
                UNION ALL
                SELECT ${offTurnColumns(sql)}
                FROM loom_off_turn_usage WHERE ${sql.in("thread_id", threadIds)}
                UNION ALL
                SELECT p.thread_id, json_extract(p.payload_json, '$.tokenUsage.costUsd'), 0, 0, 0, 0, 0
                FROM orchestration_v2_projection_provider_turns p
                WHERE p.thread_id IN ${sql.in(threadIds)}
                  AND json_extract(p.payload_json, '$.tokenUsage.costUsd') > 0
                  AND NOT EXISTS (SELECT 1 FROM loom_usage_ledger l
                    WHERE l.provider_turn_id = p.provider_turn_id)
              )
              GROUP BY thread_id`.pipe(
              Effect.map(
                (rows) => new Map(rows.map(({ threadId, ...spend }) => [threadId, spend])),
              ),
              Effect.orDie,
            ),
      topSpend: (limit, since) =>
        sql<TopSpendRow>`
          SELECT spend.*, t.title FROM (
            SELECT ${spendColumns(sql)} FROM (
              SELECT ${ledgerColumns(sql)} FROM loom_usage_ledger WHERE created_at >= ${since}
              UNION ALL
              SELECT ${offTurnColumns(sql)} FROM loom_off_turn_usage
              WHERE thread_id IS NOT NULL AND occurred_at >= ${since}
            )
            GROUP BY thread_id
            ORDER BY "costUsd" DESC
            LIMIT ${limit}
          ) spend
          LEFT JOIN orchestration_v2_projection_threads t ON t.thread_id = spend."threadId"
          ORDER BY spend."costUsd" DESC`.pipe(Effect.orDie),
    } satisfies LoomUsageLedgerShape;
  }),
);
