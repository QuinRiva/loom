import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

// ProjectionStore's INLINE_TOOL_NAME now keeps consult_thread calls out of the finished-run fold;
// backfill rows written before it, as upstream 095 did for the rest of that rule.
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    UPDATE orchestration_v2_projection_turn_items
    SET inline_work_output = 1
    WHERE type = 'dynamic_tool' AND inline_work_output = 0
      AND payload_json LIKE '%"toolName":"%consult_thread"%'
  `;
});
