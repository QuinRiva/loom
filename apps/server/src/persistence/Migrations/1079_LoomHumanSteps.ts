import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

// loom_human_steps: the steps finished roots left for the human, folded by the Loom projector from
// `thread.human-steps-listed` and `thread.human-step-set`. A row outlives its thread's settle and
// archive; deleting the thread removes it. No backfill: nothing was listed before the table existed.
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE loom_human_steps (
      step_id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      thread_title TEXT NOT NULL,
      text TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'open',
      listed_at TEXT NOT NULL,
      state_at TEXT NOT NULL
    )`;
  yield* sql`CREATE INDEX idx_loom_human_steps_thread ON loom_human_steps(thread_id, state)`;
  yield* sql`CREATE INDEX idx_loom_human_steps_state ON loom_human_steps(state, state_at)`;
});
