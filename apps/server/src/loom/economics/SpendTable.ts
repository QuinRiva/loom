/**
 * `loom.topSpend`: spend of threads in `orchestration_v2_projection_threads` (one with no workstream
 * record is its own root, no goal), each under its own goal. A turn begun before the start counts for
 * its share of time inside the period. A thread's off-turn calls (`loom_off_turn_usage`) add in whole,
 * scripts and consults also as shares. Not a layer: a new service needs a mock in upstream's ws.test.
 */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type {
  LoomSpendRow,
  LoomTopSpendInput,
  LoomTopSpendResult,
} from "@t3tools/contracts/rpc.loom";
import * as Clock from "effect/Clock";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import * as NodeSqliteClient from "@t3tools/shared/nodeSqliteClient";

const FIVE_MINUTES_MS = 5 * 60_000;
const HOUR_MS = 60 * 60_000;

interface GroupRow {
  readonly id: string | null;
  readonly title: string | null;
  readonly role: string | null;
  readonly onlyThreadId: ThreadId;
  readonly threadCount: number;
  readonly lastActivityAt: string;
  readonly costUsd: number;
  readonly scriptCostUsd: number;
  readonly consultCostUsd: number;
}

export const makeLoomSpendTable = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  return {
    topSpend: Effect.fn("LoomSpendTable.topSpend")(function* (
      input: LoomTopSpendInput,
    ): Effect.fn.Return<LoomTopSpendResult> {
      const nowMs = yield* Clock.currentTimeMillis;
      const startMs =
        "since" in input.period
          ? DateTime.toEpochMillis(DateTime.makeUnsafe(input.period.since))
          : nowMs - input.period.lastHours * HOUR_MS;
      const iso = (ms: number) => DateTime.formatIso(DateTime.makeUnsafe(ms));
      const since = iso(Math.floor(startMs / FIVE_MINUTES_MS) * FIVE_MINUTES_MS);
      const now = iso(nowMs);
      const { groupBy } = input;
      // Running turns at their live cost; two have been marked running since October, hence the day.
      const groups = yield* sql<GroupRow>`
          WITH spend AS (
            SELECT l.thread_id, l.created_at AS at, NULL AS kind, l.cost_usd * CASE
                WHEN p.started_at IS NULL OR p.started_at >= ${since} THEN 1.0
                ELSE (julianday(l.created_at) - julianday(${since}))
                  / (julianday(l.created_at) - julianday(p.started_at)) END AS cost
            FROM loom_usage_ledger l
            LEFT JOIN orchestration_v2_projection_provider_turns p
              ON p.provider_turn_id = l.provider_turn_id
            WHERE l.created_at >= ${since}
            UNION ALL
            SELECT p.thread_id, ${now}, NULL, json_extract(p.payload_json, '$.tokenUsage.costUsd') * CASE
                WHEN p.started_at >= ${since} THEN 1.0
                ELSE (julianday(${now}) - julianday(${since}))
                  / (julianday(${now}) - julianday(p.started_at)) END
            FROM orchestration_v2_projection_provider_turns p
            WHERE p.status = 'running' AND p.started_at >= ${iso(nowMs - 24 * HOUR_MS)}
              AND json_extract(p.payload_json, '$.tokenUsage.costUsd') > 0
              AND NOT EXISTS (SELECT 1 FROM loom_usage_ledger l
                WHERE l.provider_turn_id = p.provider_turn_id)
            UNION ALL
            SELECT thread_id, occurred_at, kind, cost_usd FROM loom_off_turn_usage
            WHERE occurred_at >= ${since} AND thread_id IS NOT NULL
          ),
          threads AS (
            SELECT s.thread_id, coalesce(w.root_thread_id, s.thread_id) AS root_id, w.goal_id,
              w.role, total(s.cost) AS cost, max(s.at) AS last_at,
              total(CASE s.kind WHEN 'script' THEN s.cost END) AS script_cost,
              total(CASE s.kind WHEN 'consult' THEN s.cost END) AS consult_cost
            FROM spend s
            JOIN orchestration_v2_projection_threads t ON t.thread_id = s.thread_id
            LEFT JOIN loom_thread_workstream w ON w.thread_id = s.thread_id
            WHERE (${input.goalId === undefined ? 0 : 1} = 0 OR w.goal_id IS ${input.goalId ?? null})
              AND (${input.workstreamId ?? null} IS NULL
                OR coalesce(w.root_thread_id, s.thread_id) = ${input.workstreamId ?? null})
            GROUP BY s.thread_id
            HAVING total(s.cost) > 0
          )
          SELECT g.*, coalesce(t.title, goal.title) AS title FROM (
            SELECT CASE ${groupBy} WHEN 'thread' THEN thread_id WHEN 'workstream' THEN root_id
                ELSE goal_id END AS id,
              count(*) AS "threadCount", max(last_at) AS "lastActivityAt", total(cost) AS "costUsd",
              total(script_cost) AS "scriptCostUsd", total(consult_cost) AS "consultCostUsd",
              max(thread_id) AS "onlyThreadId", max(role) AS role
            FROM threads GROUP BY 1
          ) g
          LEFT JOIN orchestration_v2_projection_threads t
            ON ${groupBy} <> 'goal' AND t.thread_id = g.id
          LEFT JOIN loom_goals goal ON ${groupBy} = 'goal' AND goal.goal_id = g.id
          ORDER BY g."costUsd" DESC, g.id`.pipe(NodeSqliteClient.readOnly, Effect.orDie);

      const rows = groups.slice(0, input.limit).map(({ onlyThreadId, ...group }): LoomSpendRow => {
        // A workstream whose only thread with spend is its root is that thread's row.
        const kind =
          groupBy === "workstream" && group.threadCount === 1 && onlyThreadId === group.id
            ? "thread"
            : groupBy;
        return {
          ...group,
          kind,
          role: kind === "thread" ? group.role : null,
        };
      });
      const rest = groups.slice(input.limit);
      return {
        since,
        rows,
        rest: { count: rest.length, costUsd: rest.reduce((sum, row) => sum + row.costUsd, 0) },
        proxy: null,
      };
    }),
  };
});
