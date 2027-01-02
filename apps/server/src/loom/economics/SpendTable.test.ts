/**
 * The spend table's money figures: every grouping adds up to the same total, a goal is the sum of its
 * workstream rows, a thread's scripts count once at every level, a turn straddling the start counts
 * for its share, and the remainder adds up.
 */
import { assert, describe, it } from "@effect/vitest";
import type { LoomTopSpendInput, LoomTopSpendResult } from "@t3tools/contracts/rpc.loom";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import * as TestClock from "effect/testing/TestClock";

import * as SqlitePersistence from "../../persistence/Sqlite.ts";
import { makeLoomSpendTable } from "./SpendTable.ts";

const NOW = "2026-12-03T10:02:30.000Z";
const AT = "2026-12-02T12:00:00.000Z";

const seed = Effect.fn("test.seed")(function* (input: {
  readonly threads: ReadonlyArray<{
    readonly id: string;
    readonly root?: string;
    readonly goal?: string | null;
    readonly role?: string;
  }>;
  readonly ledger: ReadonlyArray<{
    readonly thread: string;
    readonly cost: number;
    readonly at?: string;
    readonly turn?: string;
  }>;
  readonly turns?: ReadonlyArray<{
    readonly id: string;
    readonly thread: string;
    readonly status: string;
    readonly startedAt: string;
    readonly liveCost?: number;
  }>;
  readonly offTurn?: ReadonlyArray<{
    readonly thread: string | null;
    readonly kind: string;
    readonly cost: number;
    readonly at?: string;
  }>;
}) {
  const sql = yield* SqlClient.SqlClient;
  for (const thread of input.threads) {
    yield* sql`
      INSERT INTO orchestration_v2_projection_threads (thread_id, project_id, title, default_provider,
        runtime_mode, interaction_mode, created_at, updated_at, payload_json)
      VALUES (${thread.id}, 'p', ${`Title ${thread.id}`}, 'pi', 'full-access', 'default', ${AT},
        ${AT}, '{}')`;
    if (thread.root !== undefined) {
      yield* sql`
        INSERT INTO loom_thread_workstream (thread_id, project_id, root_thread_id, goal_id, role,
          created_at, updated_at)
        VALUES (${thread.id}, 'p', ${thread.root}, ${thread.goal ?? null}, ${thread.role ?? null},
          ${AT}, ${AT})`;
    }
  }
  for (const goal of ["audit", "linking"]) {
    yield* sql`
      INSERT INTO loom_goals (goal_id, project_id, slug, title, description, created_at, updated_at)
      VALUES (${goal}, 'p', ${goal}, ${`Goal ${goal}`}, '', ${AT}, ${AT})`;
  }
  for (const turn of input.turns ?? []) {
    yield* sql`
      INSERT INTO orchestration_v2_projection_provider_turns (provider_turn_id, thread_id,
        provider_thread_id, node_id, ordinal, status, started_at, payload_json)
      VALUES (${turn.id}, ${turn.thread}, ${turn.id}, 'n', 1, ${turn.status}, ${turn.startedAt},
        ${JSON.stringify({ tokenUsage: { costUsd: turn.liveCost ?? 0 } })})`;
  }
  for (const [index, row] of input.ledger.entries()) {
    yield* sql`
      INSERT INTO loom_usage_ledger (event_id, thread_id, cost_usd, created_at, provider_turn_id)
      VALUES (${`e${index}`}, ${row.thread}, ${row.cost}, ${row.at ?? AT}, ${row.turn ?? null})`;
  }
  for (const [index, row] of (input.offTurn ?? []).entries()) {
    yield* sql`
      INSERT INTO loom_off_turn_usage (id, kind, thread_id, occurred_at, input_tokens,
        cache_read_tokens, cache_write_tokens, cache_write_1h_tokens, output_tokens, cost_usd)
      VALUES (${`o${index}`}, ${row.kind}, ${row.thread}, ${row.at ?? AT}, 0, 0, 0, 0, 0, ${row.cost})`;
  }
  yield* TestClock.setTime(Date.parse(NOW));
  return (yield* makeLoomSpendTable).topSpend;
});

const figures = (result: LoomTopSpendResult) =>
  result.rows.map((row) => [row.kind, row.id, row.threadCount, row.role, row.costUsd]);
const total = (result: LoomTopSpendResult) =>
  result.rows.reduce((sum, row) => sum + row.costUsd, result.rest.costUsd);

describe("LoomSpendTable", () => {
  it.effect("every grouping adds up to the same total, and a goal to its workstreams", () =>
    Effect.gen(function* () {
      // r1 is under audit but one of its threads is under linking; solo has no workstream record;
      // unheld has no projection row; idle spent nothing.
      const topSpend = yield* seed({
        threads: [
          { id: "r1", root: "r1", goal: "audit" },
          { id: "c1", root: "r1", goal: "audit", role: "coder" },
          { id: "c2", root: "r1", goal: "linking", role: "reviewer" },
          { id: "r2", root: "r2", goal: "linking" },
          { id: "c3", root: "r2", goal: "linking", role: "coder" },
          { id: "solo" },
          { id: "idle", root: "r2", goal: "linking" },
        ],
        ledger: [
          { thread: "r1", cost: 1 },
          { thread: "c1", cost: 2 },
          { thread: "c2", cost: 4 },
          { thread: "r2", cost: 8 },
          // A turn that cost nothing beside one that did.
          { thread: "c3", cost: 0 },
          { thread: "c3", cost: 16 },
          { thread: "solo", cost: 32 },
          { thread: "unheld", cost: 64 },
          { thread: "idle", cost: 0 },
        ],
      });
      const ask = (input: Partial<LoomTopSpendInput>) =>
        topSpend({
          period: { since: "2026-12-01T00:00:00.000Z" },
          groupBy: "workstream",
          limit: 10,
          ...input,
        });

      const byWorkstream = yield* ask({});
      assert.deepEqual(figures(byWorkstream), [
        ["thread", "solo", 1, null, 32],
        ["workstream", "r2", 2, null, 24],
        ["workstream", "r1", 3, null, 7],
      ]);
      const byGoal = yield* ask({ groupBy: "goal" });
      assert.deepEqual(figures(byGoal), [
        ["goal", null, 1, null, 32],
        ["goal", "linking", 3, null, 28],
        ["goal", "audit", 2, null, 3],
      ]);
      assert.deepEqual(
        byGoal.rows.map((row) => row.title),
        [null, "Goal linking", "Goal audit"],
      );
      const byThread = yield* ask({ groupBy: "thread" });
      assert.deepEqual([total(byWorkstream), total(byGoal), total(byThread)], [63, 63, 63]);

      // Opening linking: r1 counts for c2 alone, so it stays a workstream row and sums to 28.
      const linking = yield* ask({ goalId: "linking" as never });
      assert.deepEqual(figures(linking), [
        ["workstream", "r2", 2, null, 24],
        ["workstream", "r1", 1, null, 4],
      ]);
      assert.equal(total(linking), 28);
      assert.deepEqual(figures(yield* ask({ goalId: null })), [["thread", "solo", 1, null, 32]]);
      assert.deepEqual(figures(yield* ask({ groupBy: "thread", workstreamId: "r1" as never })), [
        ["thread", "c2", 1, "reviewer", 4],
        ["thread", "c1", 1, "coder", 2],
        ["thread", "r1", 1, null, 1],
      ]);

      // Rows past the limit come back summed.
      const top2 = yield* ask({ groupBy: "thread", limit: 2 });
      assert.deepEqual(
        top2.rows.map((row) => row.id),
        ["solo", "c3"],
      );
      assert.deepEqual(top2.rest, { count: 4, costUsd: 15 });
    }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
  );

  it.effect("a thread's scripts count once in its row and in its workstream's and goal's", () =>
    Effect.gen(function* () {
      const topSpend = yield* seed({
        threads: [
          { id: "r1", root: "r1", goal: "audit" },
          { id: "c1", root: "r1", goal: "audit", role: "coder" },
        ],
        ledger: [
          { thread: "r1", cost: 1 },
          { thread: "c1", cost: 2 },
        ],
        // Before the period, on a thread this server does not hold, and on no thread: none count.
        offTurn: [
          { thread: "c1", kind: "script", cost: 0.5 },
          { thread: "c1", kind: "script", cost: 0.25 },
          { thread: "c1", kind: "consult", cost: 4 },
          { thread: "c1", kind: "script", cost: 100, at: "2026-11-30T00:00:00.000Z" },
          { thread: "unheld", kind: "script", cost: 64 },
          { thread: null, kind: "unknown", cost: 32 },
        ],
      });
      const shares = (groupBy: LoomTopSpendInput["groupBy"]) =>
        topSpend({ period: { since: "2026-12-01T00:00:00.000Z" }, groupBy, limit: 10 }).pipe(
          Effect.map((result) =>
            result.rows.map((row) => [row.id, row.costUsd, row.scriptCostUsd, row.consultCostUsd]),
          ),
        );
      assert.deepEqual(yield* shares("thread"), [
        ["c1", 6.75, 0.75, 4],
        ["r1", 1, 0, 0],
      ]);
      assert.deepEqual(yield* shares("workstream"), [["r1", 7.75, 0.75, 4]]);
      assert.deepEqual(yield* shares("goal"), [["audit", 7.75, 0.75, 4]]);
    }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
  );

  it.effect("a turn begun before the period counts for its share; stale running turns do not", () =>
    Effect.gen(function* () {
      // The last 5 hours from 10:02:30 start at 05:00, floored to five minutes.
      const topSpend = yield* seed({
        threads: [{ id: "share" }, { id: "inside" }, { id: "live" }, { id: "stale" }],
        turns: [
          {
            id: "t-share",
            thread: "share",
            status: "completed",
            startedAt: "2026-12-03T04:00:00.000Z",
          },
          {
            id: "t-old",
            thread: "share",
            status: "completed",
            startedAt: "2026-12-03T03:00:00.000Z",
          },
          {
            id: "t-in",
            thread: "inside",
            status: "completed",
            startedAt: "2026-12-03T05:30:00.000Z",
          },
          // Running for 605 minutes, 302.5 of them inside the period.
          {
            id: "t-live",
            thread: "live",
            status: "running",
            startedAt: "2026-12-02T23:57:30.000Z",
            liveCost: 12,
          },
          {
            id: "t-stale",
            thread: "stale",
            status: "running",
            startedAt: "2026-12-01T09:00:00.000Z",
            liveCost: 100,
          },
        ],
        ledger: [
          // Began at 04:00, ended at 06:00: half of it inside the period.
          { thread: "share", cost: 10, at: "2026-12-03T06:00:00.000Z", turn: "t-share" },
          { thread: "share", cost: 50, at: "2026-12-03T04:30:00.000Z", turn: "t-old" },
          { thread: "inside", cost: 3, at: "2026-12-03T06:00:00.000Z", turn: "t-in" },
        ],
      });
      const result = yield* topSpend({ period: { lastHours: 5 }, groupBy: "thread", limit: 10 });
      assert.equal(result.since, "2026-12-03T05:00:00.000Z");
      assert.deepEqual(
        result.rows.map((row) => [row.id, Math.round(row.costUsd * 1e6) / 1e6, row.lastActivityAt]),
        [
          ["live", 6, NOW],
          ["share", 5, "2026-12-03T06:00:00.000Z"],
          ["inside", 3, "2026-12-03T06:00:00.000Z"],
        ],
      );
    }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
  );
});
