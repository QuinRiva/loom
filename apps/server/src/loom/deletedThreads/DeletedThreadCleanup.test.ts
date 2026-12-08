// @effect-diagnostics nodeBuiltinImport:off - fixture files on disk.
/**
 * The cleanup step: it removes exactly what the listing lists, once, keeps a thread restored
 * mid-pass whole, retries a failed removal, and runs when a delete's purge effect wakes it.
 */
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { CommandId, ThreadId } from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";
import * as Statement from "effect/sql/Statement";
import * as TestClock from "effect/testing/TestClock";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import * as ServerConfig from "../../config.ts";
import * as EffectWorker from "../../orchestration-v2/EffectWorker.ts";
import * as ProjectionMaintenance from "../../orchestration-v2/ProjectionMaintenance.ts";
import * as ThreadCommandExecutor from "../../orchestration-v2/ThreadCommandExecutor.ts";
import * as SqlitePersistence from "../../persistence/Sqlite.ts";
import * as ServerSettings from "../../serverSettings.ts";
import { loomPaths } from "../loomPaths.ts";
import {
  dispatch,
  LoomOrchestratorTestLayer,
  seedThread,
  spawnChild,
} from "../testkit/loomOrchestratorLayer.ts";
import { DeletedThreadCleanup, layer } from "./DeletedThreadCleanup.ts";
import {
  insert,
  makeLayout,
  NOW,
  providerThread,
  thread,
  workstream,
} from "./leftovers.testkit.ts";

/** The service over a fixture home; pi's folder resolves under the fixture root as `$HOME`. */
const withCleanup = <A, E>(
  body: (
    fixture: ReturnType<typeof makeLayout>,
  ) => Effect.Effect<
    A,
    E,
    DeletedThreadCleanup | SqlClient.SqlClient | ThreadCommandExecutor.ThreadCommandExecutor
  >,
) => {
  const fixture = makeLayout();
  return body(fixture).pipe(
    Effect.provide(
      layer.pipe(
        Layer.provideMerge(Layer.merge(ProjectionMaintenance.layer, ThreadCommandExecutor.layer)),
        Layer.provideMerge(SqlitePersistence.layerMemory),
        Layer.provide(ServerConfig.layerTest(fixture.root, fixture.layout.baseDir)),
        Layer.provide(ServerSettings.layerTest()),
        Layer.provide(NodeServices.layer),
      ),
    ),
    Effect.provideService(HostProcess.HomeDirectory, fixture.root),
  );
};

/** Every file and folder under `root`. */
const tree = (root: string): ReadonlyArray<string> =>
  NodeFS.readdirSync(root, { recursive: true, encoding: "utf8" })
    .map((entry) => NodePath.join(root, entry))
    .toSorted();

/** A deleted thread holding a session file, Loom files and rows, beside a live thread. */
const seedDeleted = (fixture: ReturnType<typeof makeLayout>) =>
  Effect.gen(function* () {
    yield* thread("thread:dead", { deleted: true });
    yield* thread("thread:live");
    const session = fixture.session("01-dead", fixture.worktree);
    yield* providerThread("thread:dead", session);
    fixture.stateFile("workstream-briefs", "thread_dead.md", "brief");
    fixture.stateFile("workstream-reports", "thread_dead.md", "report");
    fixture.stateFile("workstream-launch-identity", "thread_dead.json", "{}");
    fixture.stateFile("workstream-reports", "thread_live.md", "live report");
    yield* workstream("thread:dead", { purpose: "client secrets" });
    yield* insert("loom_thread_history", {
      event_id: "history:1",
      thread_id: "thread:dead",
      stream_version: 1,
      event_type: "x",
      occurred_at: NOW,
      event_version: 1,
      payload_json: "{}",
    });
    for (const [event, asker, target] of [
      ["asked-by", "thread:dead", "thread:live"],
      ["asked-of", "thread:live", "thread:dead"],
    ]) {
      yield* insert("loom_thread_consults", {
        event_id: event,
        asker_thread_id: asker,
        target_thread_id: target,
        target_title: "Mirvac pilot",
        question_preview: `question ${event}`,
        created_at: NOW,
      });
    }
    return session;
  });

const rows = Effect.flatMap(SqlClient.SqlClient, (sql) =>
  Effect.all([
    sql`SELECT event_id, target_title, question_preview FROM loom_thread_consults ORDER BY event_id`,
    sql`SELECT thread_id, purpose FROM loom_thread_workstream ORDER BY thread_id`,
    sql`SELECT event_id FROM loom_thread_history`,
    sql`SELECT thread_id, deleted_at FROM loom_deleted_thread_cleanups`,
  ]),
);

it.effect("removes exactly what the listing lists, and a second pass finds nothing", () =>
  withCleanup((fixture) =>
    Effect.gen(function* () {
      const cleanup = yield* DeletedThreadCleanup;
      yield* seedDeleted(fixture);
      const before = tree(fixture.root);
      const listing = yield* cleanup.list;
      assert.deepEqual(
        listing.toClean.map((item) => item.threadId),
        ["thread:dead"],
      );

      assert.equal((yield* cleanup.sweep).cleaned, 1);
      const listedFiles = listing.selection.leftovers
        .filter((item) => item.action === "delete-file")
        .map((item) => item.target);
      assert.deepEqual(
        before.filter((file) => !tree(fixture.root).includes(file)),
        listedFiles.toSorted(),
      );
      const [consults, workstreams, history, markers] = yield* rows;
      assert.deepEqual(consults, [
        {
          event_id: "asked-of",
          target_title: "Deleted thread",
          question_preview: "question asked-of",
        },
      ]);
      assert.deepEqual(workstreams, [{ thread_id: "thread:dead", purpose: null }]);
      assert.deepEqual(history, []);
      assert.deepEqual(markers, [
        { thread_id: "thread:dead", deleted_at: "2026-12-01T00:00:00.000Z" },
      ]);

      const after = tree(fixture.root);
      const state = yield* rows;
      assert.deepEqual((yield* cleanup.list).toClean, []);
      assert.equal((yield* cleanup.sweep).cleaned, 0);
      assert.deepEqual(tree(fixture.root), after);
      assert.deepEqual(yield* rows, state);
    }),
  ),
);

it.effect("a failed removal leaves no marker, and the next pass finishes", () =>
  withCleanup((fixture) =>
    Effect.gen(function* () {
      const cleanup = yield* DeletedThreadCleanup;
      yield* seedDeleted(fixture);
      const briefs = loomPaths(fixture.layout).workstreamBriefsDir;
      NodeFS.chmodSync(briefs, 0o555);
      const failed = yield* cleanup.sweep.pipe(
        Effect.ensuring(Effect.sync(() => NodeFS.chmodSync(briefs, 0o755))),
      );
      assert.equal(failed.cleaned, 0);
      assert.deepEqual((yield* rows)[3], []);
      assert.isTrue(NodeFS.existsSync(NodePath.join(briefs, "thread_dead.md")));

      assert.equal((yield* cleanup.sweep).cleaned, 1);
      assert.isFalse(NodeFS.existsSync(NodePath.join(briefs, "thread_dead.md")));
    }),
  ),
);

it.effect("a thread restored between selection and apply loses nothing", () =>
  withCleanup((fixture) =>
    Effect.gen(function* () {
      const cleanup = yield* DeletedThreadCleanup;
      const sql = yield* SqlClient.SqlClient;
      yield* seedDeleted(fixture);
      const files = tree(fixture.root);
      const state = yield* rows;
      // A session import restores the thread just as the pass re-reads it under the lock.
      const restoreOnApply: Statement.Transformer = (statement) =>
        statement
          .compile()[0]
          .includes("SELECT deleted_at FROM orchestration_v2_projection_threads")
          ? Effect.as(
              Effect.orDie(
                sql`UPDATE orchestration_v2_projection_threads SET deleted_at = NULL WHERE thread_id = 'thread:dead'`,
              ),
              statement,
            )
          : Effect.succeed(statement);
      const result = yield* cleanup.sweep.pipe(
        Effect.provideService(Statement.CurrentTransformer, restoreOnApply),
      );
      assert.equal(result.cleaned, 0);
      assert.deepEqual(tree(fixture.root), files);
      assert.deepEqual(yield* rows, state);
    }),
  ),
);

it.layer(LoomOrchestratorTestLayer)("DeletedThreadCleanup wiring", (it) => {
  it.effect("a delete, and a root's delete with its children, wake one pass after the purge", () =>
    Effect.gen(function* () {
      const worker = yield* EffectWorker.OrchestrationEffectWorkerV2;
      const cleanup = yield* DeletedThreadCleanup;
      const sql = yield* SqlClient.SqlClient;
      const paths = loomPaths(yield* ServerConfig.ServerConfig);
      const root = ThreadId.make("thread:wiring-root");
      const children = [
        ThreadId.make("thread:wiring-child-a"),
        ThreadId.make("thread:wiring-child-b"),
      ];
      const single = ThreadId.make("thread:wiring-single");
      yield* seedThread({ threadId: root, role: "orchestrator" });
      yield* seedThread({ threadId: single });
      for (const child of children) yield* spawnChild({ parentThreadId: root, threadId: child });
      const reports = [root, single, ...children].map((threadId) => {
        const file = NodePath.join(
          paths.workstreamReportsDir,
          `${threadId.replace(/[^A-Za-z0-9._-]/g, "_")}.md`,
        );
        NodeFS.mkdirSync(paths.workstreamReportsDir, { recursive: true });
        NodeFS.writeFileSync(file, `report of ${threadId}`);
        return file;
      });
      const purposes = sql<{ readonly purpose: string | null }>`
        SELECT purpose FROM loom_thread_workstream WHERE thread_id IN ${sql.in(children)}
      `;
      assert.deepEqual(
        yield* purposes,
        children.map(() => ({ purpose: "Loom substrate test child" })),
      );
      const deleteAndPass = (threadId: ThreadId) =>
        Effect.gen(function* () {
          yield* dispatch({
            type: "thread.delete",
            commandId: CommandId.make(`delete:${threadId}`),
            threadId,
          });
          yield* worker.drain();
          yield* TestClock.adjust("10 seconds");
          yield* cleanup.idle;
        });

      yield* deleteAndPass(single);
      assert.deepEqual(
        reports.map((file) => NodeFS.existsSync(file)),
        [true, false, true, true],
      );

      yield* deleteAndPass(root);
      assert.deepEqual(
        reports.map((file) => NodeFS.existsSync(file)),
        [false, false, false, false],
      );
      assert.deepEqual(
        yield* purposes,
        children.map(() => ({ purpose: null })),
      );
      const marked = yield* sql<{
        readonly thread_id: string;
      }>`SELECT thread_id FROM loom_deleted_thread_cleanups ORDER BY thread_id`;
      assert.deepEqual(
        marked.map((row) => row.thread_id),
        [...children, root, single].toSorted(),
      );
    }),
  );
});
