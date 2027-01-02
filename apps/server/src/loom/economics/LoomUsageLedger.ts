/**
 * Lifetime spend per thread over `loom_usage_ledger` plus its off-turn calls (`loom_off_turn_usage`, its
 * eval scripts' calls). `cachedTokens` = cache read + write; `inputTokens` is pure input;
 * `scriptCostUsd` is the `script` rows' part of `costUsd`. A read failure is a defect. `threadSpend`
 * also counts provider turns with no ledger row yet at the live `tokenUsage.costUsd` (cost only).
 */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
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
}

export class LoomUsageLedger extends Context.Service<LoomUsageLedger, LoomUsageLedgerShape>()(
  "t3/loom/economics/LoomUsageLedger",
) {}

type SpendRow = ThreadSpend & { readonly threadId: ThreadId };

export const layer = Layer.effect(
  LoomUsageLedger,
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    return {
      threadSpend: (threadIds) =>
        threadIds.length === 0
          ? Effect.succeed(new Map())
          : sql<SpendRow>`
              SELECT thread_id AS "threadId", total(cost_usd) AS "costUsd",
                total(input_tokens) AS "inputTokens", total(output_tokens) AS "outputTokens",
                total(cache_read_tokens + cache_write_tokens) AS "cachedTokens",
                total(script_cost_usd) AS "scriptCostUsd"
              FROM (
                SELECT thread_id, cost_usd, input_tokens, output_tokens, cache_read_tokens,
                  cache_write_tokens, 0 AS script_cost_usd
                FROM loom_usage_ledger WHERE ${sql.in("thread_id", threadIds)}
                UNION ALL
                SELECT thread_id, cost_usd, input_tokens, output_tokens, cache_read_tokens,
                  cache_write_tokens, CASE WHEN kind = 'script' THEN cost_usd END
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
    } satisfies LoomUsageLedgerShape;
  }),
);
