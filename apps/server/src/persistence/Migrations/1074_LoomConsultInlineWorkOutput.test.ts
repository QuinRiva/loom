import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

import { runAllMigrations } from "../LoomMigrations.ts";
import * as NodeSqliteClient from "@t3tools/shared/nodeSqliteClient";

const layer = it.layer(NodeSqliteClient.layer({ filename: ":memory:" }));

const rows = [
  ["consult", "dynamic_tool", "mcp__t3-code__consult_thread"],
  ["alias", "dynamic_tool", "mcp__t3_code__consult_thread"],
  ["other-tool", "dynamic_tool", "mcp__t3-code__workstream_list"],
  ["not-a-tool", "command_execution", "mcp__t3-code__consult_thread"],
] as const;

layer("1074_LoomConsultInlineWorkOutput", (it) => {
  it.effect("marks stored consult_thread calls as inline work output", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* runAllMigrations({ toLoomMigrationInclusive: 1073 });
      for (const [id, type, toolName] of rows) {
        yield* sql`
          INSERT INTO orchestration_v2_projection_turn_items (
            turn_item_id, thread_id, ordinal, type, status, updated_at, payload_json
          )
          VALUES (${id}, 'thread-1', 1, ${type}, 'completed', '2026-12-08T00:00:00.000Z',
            ${JSON.stringify({ id, type, toolName, input: {} })})
        `;
      }
      yield* runAllMigrations();
      const marked = yield* sql<{ readonly turn_item_id: string }>`
        SELECT turn_item_id FROM orchestration_v2_projection_turn_items
        WHERE inline_work_output = 1 ORDER BY turn_item_id
      `;
      assert.deepStrictEqual(
        marked.map((row) => row.turn_item_id),
        ["alias", "consult"],
      );
    }),
  );
});
