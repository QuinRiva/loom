import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

// Model calls a thread caused outside its own turns, one row per call; `thread_id` null = tied to no
// thread. `kind` is open-ended: the proxy-log reader writes `script` (tagged) and `unknown`; consult
// forks and cache-keep-warm pings are meant to land here too. `cache_write_tokens` counts every cache
// write, `cache_write_1h_tokens` the 1-hour part of it; `cost_usd` is at pi's prices, null if unpriced.
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE loom_off_turn_usage (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      thread_id TEXT,
      occurred_at TEXT NOT NULL,
      caller TEXT,
      account TEXT,
      model TEXT,
      input_tokens INTEGER NOT NULL,
      cache_read_tokens INTEGER NOT NULL,
      cache_write_tokens INTEGER NOT NULL,
      cache_write_1h_tokens INTEGER NOT NULL,
      output_tokens INTEGER NOT NULL,
      cost_usd REAL,
      log_rowid INTEGER
    )
  `;
  yield* sql`
    CREATE INDEX idx_loom_off_turn_usage_thread ON loom_off_turn_usage(thread_id, occurred_at)
  `;
  yield* sql`CREATE INDEX idx_loom_off_turn_usage_occurred ON loom_off_turn_usage(occurred_at)`;
});
