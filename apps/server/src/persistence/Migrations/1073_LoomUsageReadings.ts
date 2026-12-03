import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

// `subscription_usage` (`loom/economics/SubscriptionUsageHistory.ts`): each pooled Claude account's
// weekly windows, one row whenever a figure or reset changes (times are ISO, so they sort), and
// each reading handed to an agent with the text it read.
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE loom_usage_window_readings (
      account      TEXT NOT NULL,
      window_id    TEXT NOT NULL,
      observed_at  TEXT NOT NULL,
      used_percent INTEGER NOT NULL,
      resets_at    TEXT,
      PRIMARY KEY (account, window_id, observed_at)
    ) WITHOUT ROWID
  `;
  yield* sql`
    CREATE TABLE loom_usage_readings_given (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id TEXT NOT NULL,
      given_at  TEXT NOT NULL,
      reading   TEXT NOT NULL
    )
  `;
});
