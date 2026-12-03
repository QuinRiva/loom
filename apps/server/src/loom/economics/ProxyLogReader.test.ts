// @effect-diagnostics nodeBuiltinImport:off -- the fixture proxy log is a node:sqlite database.
import * as NodeSqlite from "node:sqlite";

import { assert, it } from "@effect/vitest";
import { scriptUsageTag } from "@t3tools/shared/scriptUsageTag";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

import * as SqlitePersistence from "../../persistence/Sqlite.ts";
import { readProxyLogPass } from "./ProxyLogReader.ts";

const THREAD = "thread:mcp:a1:workstream-scaffold:b2:0";

/** The proxy log's `usage` columns the reader reads, one row per caller kind. */
const fixtureLog = () => {
  const log = new NodeSqlite.DatabaseSync(":memory:");
  log.exec(`CREATE TABLE usage (epoch REAL NOT NULL, account TEXT, model TEXT, input_tokens INTEGER,
    output_tokens INTEGER, cache_read_tokens INTEGER, cache_creation_tokens INTEGER, raw TEXT NOT NULL)`);
  const insert = log.prepare(`INSERT INTO usage VALUES (?, ?, 'claude-fable-5-2', ?, ?, ?, ?, ?)`);
  for (const [userAgent, executionId] of [
    ["pi/1.6.1 (linux; node/v26.13.1; x64)", "e-pi"],
    [scriptUsageTag("loom-handback", THREAD), "e-tagged"],
    [scriptUsageTag("explainer-density", undefined), "e-plain"],
    ["node", null],
  ] as const)
    insert.run(
      1_796_212_800,
      "carl",
      1_000,
      2_000,
      10_000,
      3_000,
      JSON.stringify({
        user_agent: userAgent,
        execution_id: executionId,
        tokens: { cache_creation_1h_tokens: 1_000 },
      }),
    );
  return log;
};

it.layer(SqlitePersistence.layerMemory)("proxy log reader", (it) => {
  it.effect("stores script and unknown calls priced at pi's prices, never pi's own, once", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const log = fixtureLog();
      assert.deepEqual(yield* readProxyLogPass(log, 0), { position: 4, full: false });
      // A second pass, from the start or from where the first stopped, adds nothing.
      yield* readProxyLogPass(log, 0);
      assert.deepEqual(yield* readProxyLogPass(log, 4), { position: 4, full: false });
      assert.deepEqual(
        yield* sql`
          SELECT id, kind, thread_id, caller, occurred_at, account, cost_usd, log_rowid
          FROM loom_off_turn_usage ORDER BY log_rowid`,
        [
          ["proxy:e-tagged", "script", THREAD, "loom-handback", 2],
          ["proxy:e-plain", "script", null, "explainer-density", 3],
          ["proxy:row-4", "unknown", null, "node", 4],
        ].map(([id, kind, thread_id, caller, log_rowid]) => ({
          id,
          kind,
          thread_id,
          caller,
          occurred_at: "2026-12-02T12:00:00.000Z",
          account: "carl",
          cost_usd: 0.126,
          log_rowid,
        })),
      );
    }),
  );
});
