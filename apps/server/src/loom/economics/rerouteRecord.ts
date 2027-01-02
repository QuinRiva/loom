/**
 * The reroute record (plan seam 12): one row per pi thread the reroute sweep
 * moved onto the fallback model, holding the selection to move it back to.
 * Migration 1050 (`persistence/Migrations/1050_LoomThreadReroute.ts`) creates the table.
 *
 * @module loom/economics/rerouteRecord
 */
import { ThreadId } from "@t3tools/contracts/baseSchemas";
import { ModelSelection } from "@t3tools/contracts/modelSelection";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

const ThreadReroute = Schema.Struct({
  threadId: ThreadId,
  /** The selection the thread was on when its vendor ran out; restored by the move-back. */
  intendedSelection: Schema.fromJsonString(ModelSelection),
  reroutedSelection: Schema.fromJsonString(ModelSelection),
  reroutedAt: Schema.String,
  /** The tripped window ("5-hour", "weekly") when the registry knew it. */
  windowLabel: Schema.NullOr(Schema.String),
  /** When the intended model's exhaustion marks lapse; re-marked after a restart (DL-484). */
  resetAt: Schema.NullOr(Schema.String),
});
export type ThreadReroute = typeof ThreadReroute.Type;

const decodeRows = Schema.decodeUnknownEffect(Schema.Array(ThreadReroute));
const encodeRow = Schema.encodeEffect(ThreadReroute);

export const listReroutes = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  return yield* decodeRows(
    yield* sql`
      SELECT thread_id AS "threadId", intended_selection AS "intendedSelection",
        rerouted_selection AS "reroutedSelection", rerouted_at AS "reroutedAt",
        window_label AS "windowLabel", reset_at AS "resetAt"
      FROM loom_thread_reroute`,
  );
});

/** Keeps the first record: a thread rerouted twice still moves back to what it started on. */
export const insertReroute = Effect.fn("rerouteRecord.insertReroute")(function* (
  reroute: ThreadReroute,
) {
  const sql = yield* SqlClient.SqlClient;
  const row = yield* encodeRow(reroute);
  yield* sql`
      INSERT INTO loom_thread_reroute
        (thread_id, intended_selection, rerouted_selection, rerouted_at, window_label, reset_at)
      VALUES (${row.threadId}, ${row.intendedSelection}, ${row.reroutedSelection},
        ${row.reroutedAt}, ${row.windowLabel}, ${row.resetAt})
      ON CONFLICT (thread_id) DO NOTHING`;
});

export const deleteReroute = Effect.fn("rerouteRecord.deleteReroute")(function* (
  threadId: ThreadId,
) {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`DELETE FROM loom_thread_reroute WHERE thread_id = ${threadId}`;
});
