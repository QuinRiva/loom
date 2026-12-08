// @effect-diagnostics nodeBuiltinImport:off - fixture files on disk.
// loom: `t3 doctor deleted-threads` changes nothing, lists what the cleanup then removes, and every
// table with a thread column is classified (plans/thread-delete-reach §9).
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { ProviderDriverKind } from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import * as NodeSqlite from "node:sqlite";

import * as ServerConfig from "../config.ts";
import {
  DeletedThreadCleanup,
  layer as cleanupLayer,
} from "../loom/deletedThreads/DeletedThreadCleanup.ts";
import { isThreadColumn, THREAD_TABLES } from "../loom/deletedThreads/leftovers.ts";
import {
  insert,
  makeLayout,
  NOW,
  providerThread,
  thread,
  workstream,
} from "../loom/deletedThreads/leftovers.testkit.ts";
import * as ProjectionMaintenance from "../orchestration-v2/ProjectionMaintenance.ts";
import * as ThreadCommandExecutor from "../orchestration-v2/ThreadCommandExecutor.ts";
import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ServerSettings from "../serverSettings.ts";
import { listDeletedThreadsReadOnly, readOnlyListingLayer } from "./deletedThreads.loom.ts";

/**
 * Every path under `root` with its size, mtime and (for files) a content hash. SQLite's shared-memory
 * index (`-shm`) is excluded: every reader of a WAL database updates it, as on the live install.
 */
const snapshot = (root: string) =>
  NodeFS.readdirSync(root, { recursive: true, encoding: "utf8" })
    .toSorted()
    .map((entry) => {
      const file = NodePath.join(root, entry);
      const stat = NodeFS.lstatSync(file);
      if (entry.endsWith("-shm")) return entry;
      const hash = stat.isFile()
        ? NodeCrypto.createHash("sha256").update(NodeFS.readFileSync(file)).digest("hex")
        : "";
      return `${entry} ${stat.size} ${stat.mtimeMs} ${hash}`;
    });

it.effect("the listing writes nothing, and lists exactly what the cleanup then removes", () => {
  const fixture = makeLayout();
  // pi's session folder is the fixture's, set on the pi instance; the host's HOME would otherwise
  // resolve it to the real one.
  const piSettings = {
    providerInstances: {
      pi: {
        driver: ProviderDriverKind.make("pi"),
        environment: [
          {
            name: "PI_CODING_AGENT_SESSION_DIR",
            value: fixture.layout.piSessionDirs[0]!,
            sensitive: false,
          },
        ],
      },
    },
  };
  return Effect.gen(function* () {
    const config = yield* ServerConfig.ServerConfig;
    NodeFS.writeFileSync(config.settingsPath, JSON.stringify(piSettings));
    const session = fixture.session("01-dead", fixture.worktree);
    // A real database file, migrated and seeded, then closed as a stopped server leaves it.
    yield* Effect.gen(function* () {
      yield* thread("thread:dead", { deleted: true });
      yield* thread("thread:live");
      yield* providerThread("thread:dead", session);
      fixture.stateFile("workstream-reports", "thread_dead.md", "report");
      fixture.stateFile("workstream-launch-identity", "thread_dead.json", "{}");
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
    }).pipe(Effect.provide(SqlitePersistence.layerFromPath(config.dbPath)));

    // The running server's connection, which keeps the write-ahead log open as on the live install.
    const server = new NodeSqlite.DatabaseSync(config.dbPath);
    server.prepare("SELECT COUNT(*) FROM orchestration_v2_projection_threads").get();
    const before = snapshot(fixture.root);
    const { listing } = yield* listDeletedThreadsReadOnly(config);
    assert.deepEqual(snapshot(fixture.root), before);
    assert.deepEqual(
      listing.toClean.map((item) => item.threadId),
      ["thread:dead"],
    );
    const write = yield* Effect.exit(
      Effect.flatMap(SqlClient.SqlClient, (sql) => sql`DELETE FROM loom_thread_history`).pipe(
        Effect.provide(readOnlyListingLayer(config)),
      ),
    );
    assert.isTrue(Exit.isFailure(write));
    assert.deepEqual(snapshot(fixture.root), before);
    server.close();

    // The cleanup, on a writable connection to the same database, removes what was listed.
    const beforeFiles = NodeFS.readdirSync(fixture.root, { recursive: true, encoding: "utf8" }).map(
      (entry) => NodePath.join(fixture.root, entry),
    );
    const { rows } = yield* Effect.gen(function* () {
      const cleanup = yield* DeletedThreadCleanup;
      yield* cleanup.sweep;
      const sql = yield* SqlClient.SqlClient;
      return {
        rows: yield* sql<{ readonly kind: string }>`
          SELECT 'history' AS kind FROM loom_thread_history
          UNION ALL SELECT 'workstream' FROM loom_thread_workstream WHERE purpose IS NOT NULL
        `,
      };
    }).pipe(
      Effect.provide(
        cleanupLayer.pipe(
          Layer.provideMerge(Layer.merge(ProjectionMaintenance.layer, ThreadCommandExecutor.layer)),
          Layer.provideMerge(SqlitePersistence.layerFromPath(config.dbPath)),
          Layer.provide(ServerSettings.layerTest(piSettings)),
        ),
      ),
    );
    const removed = beforeFiles.filter((file) => !NodeFS.existsSync(file)).toSorted();
    const listedFiles = listing.selection.leftovers
      .filter((item) => item.action === "delete-file")
      .map((item) => item.target);
    assert.deepEqual(removed, listedFiles.toSorted());
    assert.include(listedFiles, session);
    assert.isFalse(NodeFS.existsSync(session));
    assert.deepEqual(
      listing.selection.leftovers
        .filter((item) => !item.action.startsWith("delete-f"))
        .map((item) => item.kind)
        .toSorted(),
      ["history", "workstream"],
    );
    assert.deepEqual(rows, []);
  }).pipe(
    Effect.provide(
      ServerConfig.layerTest(fixture.root, fixture.layout.baseDir).pipe(
        Layer.provideMerge(NodeServices.layer),
      ),
    ),
    Effect.provideService(HostProcess.HomeDirectory, fixture.root),
  );
});

it.effect("every table with a thread column is classified, with an owner column it has", () =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const columns = yield* sql<{ readonly table_name: string; readonly column_name: string }>`
      SELECT m.name AS table_name, p.name AS column_name
      FROM sqlite_master AS m JOIN pragma_table_info(m.name) AS p
      WHERE m.type = 'table' AND m.name NOT LIKE 'sqlite_%'
    `;
    const threadTables = [
      ...new Set(
        columns.filter((row) => isThreadColumn(row.column_name)).map((row) => row.table_name),
      ),
    ].toSorted();
    assert.deepEqual(Object.keys(THREAD_TABLES).toSorted(), threadTables);
    for (const [table, { owner }] of Object.entries(THREAD_TABLES)) {
      assert.isTrue(
        columns.some((row) => row.table_name === table && row.column_name === owner),
        `${table}.${owner}`,
      );
    }
  }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
);
