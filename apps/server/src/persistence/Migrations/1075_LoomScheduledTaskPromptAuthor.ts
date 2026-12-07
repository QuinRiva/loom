import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

// The thread whose agent last wrote a scheduled task's prompt, so its fire's author label can name it.
// No backfill: nothing recorded the creating thread before the column existed.
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE scheduled_tasks ADD COLUMN prompt_author_thread_id TEXT`;
});
