// loom: the deleted threads Loom's cleanup may take are the ones upstream's purge may take,
// finished or not (plans/thread-delete-reach §2).
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";

import { insert, thread } from "../loom/deletedThreads/leftovers.testkit.ts";
import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ProjectionMaintenance from "./ProjectionMaintenance.ts";

const layerTest = ProjectionMaintenance.layer.pipe(
  Layer.provideMerge(SqlitePersistence.layerMemory),
);
const NOW = "2026-11-01T00:00:00.000Z";

it.effect(
  "listPurgeableThreads keeps upstream's exceptions and lists threads it has finished",
  () =>
    Effect.gen(function* () {
      const maintenance = yield* ProjectionMaintenance.ProjectionMaintenanceV2;
      const sql = yield* SqlClient.SqlClient;
      // Finished by upstream: nothing left of it but the tombstone.
      yield* thread("thread:finished", { deleted: true });
      // A live run fork shows its source.
      yield* thread("thread:fork-source", { deleted: true });
      yield* thread("thread:run-fork");
      yield* sql`
      UPDATE orchestration_v2_projection_threads
      SET payload_json = json_set(payload_json, '$.forkedFrom', json(${JSON.stringify({ type: "run", threadId: "thread:fork-source", runId: "run:1" })}))
      WHERE thread_id = 'thread:run-fork'
    `;
      // A pending merge-back into a live thread reads its source.
      yield* thread("thread:merge-source", { deleted: true });
      yield* thread("thread:merge-target");
      yield* insert("orchestration_v2_projection_context_transfers", {
        context_transfer_id: "transfer:merge",
        source_thread_id: "thread:merge-source",
        target_thread_id: "thread:merge-target",
        type: "merge_back",
        status: "pending",
        updated_at: NOW,
        payload_json: "{}",
      });
      // A session detach still reads the thread.
      yield* thread("thread:detaching", { deleted: true });
      yield* insert("orchestration_v2_effect_outbox", {
        effect_id: "effect:detach",
        command_id: "command:detach",
        thread_id: "thread:detaching",
        effect_type: "provider-session.detach",
        payload_json: "{}",
        status: "pending",
        available_at: NOW,
        created_at: NOW,
        updated_at: NOW,
      });
      // A live parent is still settling its delegated task from this child.
      yield* thread("thread:parent");
      yield* thread("thread:child", { deleted: true });
      yield* insert("orchestration_v2_projection_subagents", {
        subagent_id: "subagent:1",
        thread_id: "thread:parent",
        parent_node_id: "node:1",
        provider: "pi",
        child_thread_id: "thread:child",
        origin: "loom",
        status: "running",
        updated_at: NOW,
        payload_json: "{}",
      });

      const listed = Effect.map(maintenance.listPurgeableThreads(), (ids) =>
        Array.from(ids, String).toSorted(),
      );
      assert.deepEqual(yield* listed, ["thread:finished"]);

      yield* sql`UPDATE orchestration_v2_projection_threads SET deleted_at = ${NOW} WHERE thread_id = 'thread:run-fork'`;
      assert.deepEqual(yield* listed, ["thread:finished", "thread:fork-source", "thread:run-fork"]);
    }).pipe(Effect.provide(layerTest)),
);
