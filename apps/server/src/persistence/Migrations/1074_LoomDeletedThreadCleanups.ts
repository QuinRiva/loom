import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

// One row per deleted thread whose leftovers Loom's cleanup removed (`loom/deletedThreads/`),
// stamped with the thread's `deleted_at`: a thread restored and deleted again is cleaned again.
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE loom_deleted_thread_cleanups (
      thread_id  TEXT PRIMARY KEY,
      deleted_at TEXT NOT NULL,
      cleaned_at TEXT NOT NULL
    ) WITHOUT ROWID
  `;
});
