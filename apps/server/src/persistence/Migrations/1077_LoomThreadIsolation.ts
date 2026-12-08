import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

// A child its parent spawned with a checkout and branch of its own (`isolation: "worktree"`).
// No backfill: nothing was spawned isolated before the column existed.
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE loom_thread_workstream ADD COLUMN isolation TEXT`;
});
