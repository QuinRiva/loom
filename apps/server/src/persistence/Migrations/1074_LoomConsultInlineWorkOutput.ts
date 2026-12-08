import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

// ProjectionStore's INLINE_TOOL_NAME now keeps consult_thread calls out of the finished-run fold;
// backfill rows written before it, as upstream 095 did for the rest of that rule. The upstream lane
// runs first, so only a test that stops it short of 095 (which adds the column) lacks it.
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const columns = yield* sql<{
    name: string;
  }>`PRAGMA table_info(orchestration_v2_projection_turn_items)`;
  if (!columns.some((column) => column.name === "inline_work_output")) return;
  yield* sql`
    UPDATE orchestration_v2_projection_turn_items
    SET inline_work_output = 1
    WHERE type = 'dynamic_tool' AND inline_work_output = 0
      AND payload_json LIKE '%"toolName":"%consult_thread"%'
  `;
});
