// @effect-diagnostics nodeBuiltinImport:off - first-line reads, lstat and realpath on pi's files.
// What a deleted thread still holds after upstream's purge, read-only; the cleanup and
// `t3 doctor deleted-threads` share it (plans/thread-delete-reach §1-§4). A pi session file must
// be provably this home's: pi's folder is shared by every home, and dev databases copy live ones.
import type { ServerSettings } from "@t3tools/contracts";
import { mergeProviderInstanceEnvironment } from "@t3tools/provider-core/server/instanceEnvironment";
import { expandHomePath } from "@t3tools/provider-core/server/pathExpansion";
import {
  piHome,
  piLaunchSessionDir,
  resolvePiSessionsDir,
} from "@t3tools/provider-pi/server/usage";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as NodeSqliteClient from "@t3tools/shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import * as Path from "effect/Path";
import * as SqlClient from "effect/sql/SqlClient";
import type * as SqlError from "effect/sql/SqlError";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import type { ServerConfig } from "../../config.ts";
import {
  DELETED_THREAD_CONTENT_TABLES,
  DELETED_THREAD_TITLE,
} from "../../orchestration-v2/ProjectionMaintenance.ts";
import { managedWorktreesDirectories } from "../../worktreesDirectory.ts";
import { loomPaths } from "../loomPaths.ts";

export const DELETED_GOAL_TITLE = "Deleted goal";

export const LEFTOVER_KINDS = {
  "pi-session": "pi session file",
  "pi-side": "pi session side file or folder",
  "consult-fork": "consult fork transcript",
  brief: "brief file",
  report: "report file",
  "prompt-capture": "prompt capture file",
  "launch-record": "launch record file",
  history: "loom_thread_history row",
  consult: "loom_thread_consults row",
  notify: "loom_thread_peer_messages row",
  workstream: "loom_thread_workstream row",
  "v1-thread": "projection_threads row (V1)",
  goal: "loom_goals row",
  "goal-task": "loom_goal_tasks row",
  "goal-event": "goal event row (V1)",
} as const;
export type LeftoverKind = keyof typeof LEFTOVER_KINDS;

/** Why something a deleted thread holds stays; `ends` marks a hold that can lapse later. */
export const KEPT_REASONS = {
  "live-claim": { label: "named by a thread not deleted", ends: true },
  "table-search": { label: "named in a table the selection does not read", ends: true },
  "written-after-delete": { label: "written after the thread was deleted", ends: true },
  "not-provably-ours": { label: "not provably this install's", ends: false },
  "other-home": { label: "this database holds another home's threads", ends: false },
  "outside-pi-folders": { label: "outside pi's session folders", ends: false },
  "shared-stem": { label: "stem shared with a thread not deleted", ends: true },
  "live-fork": { label: "launch record still read by a live fork", ends: true },
  "session-held": { label: "launch record vouches for a session file still held", ends: true },
  "pending-notify": { label: "notify not yet delivered", ends: true },
} as const;
export type KeptReason = keyof typeof KEPT_REASONS;

export interface Leftover {
  readonly kind: LeftoverKind;
  readonly threadId: string;
  readonly action: "delete-file" | "delete-folder" | "delete-row" | "blank" | "retitle";
  /** A file's path, or the row's key in its table. */
  readonly target: string;
  readonly bytes?: number;
}
export interface Kept {
  readonly kind: LeftoverKind;
  readonly threadId: string;
  readonly target: string;
  readonly reason: KeptReason;
  readonly bytes?: number;
}
export interface Selection {
  readonly leftovers: ReadonlyArray<Leftover>;
  readonly kept: ReadonlyArray<Kept>;
  /** The other Loom home this database's threads ran in, when it holds a copy of one. */
  readonly otherHome: string | null;
  /** Reads that failed for a reason other than absence; `threadId` null blocks every thread. */
  readonly inspectionFailures: ReadonlyArray<InspectionFailure>;
}
export interface InspectionFailure {
  readonly path: string;
  readonly threadId: string | null;
  readonly error: string;
}
export interface DeletedThread {
  readonly threadId: string;
  readonly deletedAt: string;
}

/** Where this home keeps things, and pi's session folders as its launches resolve them. */
export interface HomeLayout {
  readonly baseDir: string;
  readonly stateDir: string;
  readonly worktreeDirs: ReadonlyArray<string>;
  readonly piSessionDirs: ReadonlyArray<string>;
}

export const resolveHomeLayout = Effect.fn("loom.deletedThreads.resolveHomeLayout")(function* (
  config: Pick<ServerConfig["Service"], "baseDir" | "stateDir" | "worktreesDir">,
  settings: Pick<
    ServerSettings,
    "worktreesDirectory" | "previousWorktreesDirectories" | "providerInstances"
  >,
) {
  const path = yield* Path.Path;
  const home = yield* HostProcess.HomeDirectory;
  const platform = yield* HostProcess.Platform;
  const instances = Object.entries(settings.providerInstances).filter(
    ([, instance]) => instance.driver === "pi",
  );
  const piSessionDirs = new Set<string>();
  for (const instance of Object.hasOwn(settings.providerInstances, "pi")
    ? instances.map(([, value]) => value)
    : [...instances.map(([, value]) => value), undefined]) {
    const environment = yield* mergeProviderInstanceEnvironment(instance?.environment);
    const launchHome = piHome(environment, home, platform);
    piSessionDirs.add(resolvePiSessionsDir(environment, launchHome, path));
    const launchArgs = (instance?.config as { readonly launchArgs?: unknown } | undefined)
      ?.launchArgs;
    const launchDir = typeof launchArgs === "string" ? piLaunchSessionDir(launchArgs) : undefined;
    const expanded = launchDir === undefined ? undefined : expandHomePath(launchDir, launchHome);
    if (expanded !== undefined && path.isAbsolute(expanded))
      piSessionDirs.add(path.resolve(expanded));
  }
  return {
    baseDir: config.baseDir,
    stateDir: config.stateDir,
    worktreeDirs: managedWorktreesDirectories(settings, config.worktreesDir, path, home),
    piSessionDirs: [...piSessionDirs],
  } satisfies HomeLayout;
});

/**
 * Every table with a thread column, and what deleting a thread does to it. `owner` is the column
 * whose thread owns a row; `searched` is whether the table search (§3) reads its text. The schema
 * guard test fails on a table missing here.
 */
type TableFate =
  | { readonly fate: "purged" | "cleaned"; readonly owner: string; readonly searched: boolean }
  | {
      readonly fate: "kept";
      readonly owner: string;
      readonly searched: boolean;
      readonly why: string;
    };
const purged = (searched = true): TableFate => ({ fate: "purged", owner: "thread_id", searched });
const kept = (why: string, owner = "thread_id", searched = true): TableFate => ({
  fate: "kept",
  owner,
  searched,
  why,
});
// Conversation stores: a session path in them is a quotation, not a reference.
const CONVERSATION = new Set([
  "orchestration_v2_projection_turn_items",
  "orchestration_v2_turn_item_positions",
  "orchestration_v2_projection_messages",
  "projection_thread_messages",
]);
export const THREAD_TABLES: Readonly<Record<string, TableFate>> = {
  ...Object.fromEntries(
    DELETED_THREAD_CONTENT_TABLES.map((table) => [table, purged(!CONVERSATION.has(table))]),
  ),
  // Emptied on delete by Loom's search triggers and review-snapshot reactor.
  loom_thread_search: purged(false),
  loom_thread_embeddings: purged(),
  loom_review_snapshots: purged(),
  orchestration_v2_events: kept("retired V2 event log, always empty", "thread_id", false),
  loom_thread_history: { fate: "cleaned", owner: "thread_id", searched: true },
  loom_thread_consults: { fate: "cleaned", owner: "asker_thread_id", searched: true },
  loom_thread_peer_messages: { fate: "cleaned", owner: "sender_thread_id", searched: true },
  loom_thread_workstream: { fate: "cleaned", owner: "thread_id", searched: true },
  projection_threads: { fate: "cleaned", owner: "thread_id", searched: true },
  orchestration_v2_projection_threads: kept("the tombstone; upstream already retitled it"),
  orchestration_v2_projection_context_transfers: kept(
    "ids and native refs a live fork reads",
    "target_thread_id",
  ),
  orchestration_v2_projection_provider_threads: kept("provider ids and the session path"),
  orchestration_v2_projection_provider_turns: kept("provider ids, usage history"),
  orchestration_v2_projection_run_attempts: kept("run ids, usage history"),
  orchestration_v2_projection_provider_sessions: kept("provider session ids"),
  orchestration_v2_projection_provider_session_bindings: kept("provider session ids"),
  orchestration_v2_projection_checkpoints: kept("checkpoint ids storage cleanup reads"),
  orchestration_v2_projection_checkpoint_scopes: kept("checkpoint ids storage cleanup reads"),
  orchestration_v2_projection_thread_item_counts: kept("counts"),
  orchestration_v2_projection_turn_item_counts: kept("counts"),
  orchestration_v2_command_receipts: kept("command ids"),
  orchestration_v2_effect_outbox: kept("upstream's purge strips the text it keeps"),
  orchestration_v2_legacy_imports: kept("V1 import ledger: ids and timestamps"),
  orchestration_v2_thread_launch_workflows: kept("launch workflow ids"),
  loom_legacy_imports: kept("V1 import ledger: ids and the session path"),
  loom_thread_cache: kept("cache arm"),
  loom_thread_imported_metrics: kept("cost numbers"),
  loom_thread_launch_stamps: kept("hashes"),
  loom_usage_ledger: kept("cost numbers"),
  loom_usage_readings_given: kept("subscription figures shown to the agent"),
  loom_thread_reroute: kept("reroute ids"),
  loom_thread_snooze_requests: kept("snooze times"),
  agent_feedback: kept("a feedback report about the tool, kept by its own setting"),
  pending_settle_scripts: kept("setup script ids"),
  projection_thread_heartbeats: kept("V1 liveness times"),
  projection_thread_pull_requests: kept("pull request links"),
  projection_thread_sessions: kept("V1 session ids and system errors"),
  provider_session_runtime: kept("runtime ids and resume cursors"),
  scheduled_tasks: kept("a scheduled task's own definition"),
  workflow_steps: kept("workflow step ids"),
  loom_deleted_thread_cleanups: kept("this step's done-marker: ids and times"),
};

/** Columns that hold a thread id; `*_provider_thread_id` columns hold provider ids instead. */
export const isThreadColumn = (column: string) =>
  (column === "thread_id" || column.endsWith("_thread_id")) &&
  !column.endsWith("provider_thread_id");

const SESSION_NAME = /[^/\\"\s]+\.jsonl/g;
const SESSION_PATH = /\/[^"\s\\]*\.jsonl/g;
const WRITTEN_AFTER_GRACE_MS = 10 * 60_000;

const stemOf = (threadId: string) => threadId.replace(/[^A-Za-z0-9._-]/g, "_");

const isInside = (root: string, candidate: string) => {
  const relative = NodePath.relative(root, candidate);
  return relative !== "" && !relative.startsWith("..") && !NodePath.isAbsolute(relative);
};

const ABSENT = new Set(["ENOENT", "ENOTDIR"]);

/**
 * Disk reads that return null only when the path is absent; any other failure is recorded, so a
 * pass never mistakes an unreadable leftover for a missing one and marks its thread clean.
 */
const makeDisk = (failures: Array<InspectionFailure>) => {
  const io = <A>(path: string, owner: string | null, run: () => Promise<A>) =>
    Effect.promise(() =>
      run().then(
        (value): A | null => value,
        (cause: { readonly code?: string }) => {
          if (!ABSENT.has(cause?.code ?? "")) {
            failures.push({ path, threadId: owner, error: cause?.code ?? String(cause) });
          }
          return null;
        },
      ),
    );
  const parse = (text: string | null) => {
    try {
      const parsed: unknown = text === null ? null : JSON.parse(text);
      return typeof parsed === "object" && parsed !== null
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  };
  const readDir = (dir: string, owner: string | null = null) =>
    Effect.map(
      io(dir, owner, () => NodeFSP.readdir(dir, { withFileTypes: true })),
      (entries) => entries ?? [],
    );
  const lstat = (target: string, owner: string | null = null) =>
    io(target, owner, () => NodeFSP.lstat(target));
  const folderBytes: (dir: string, owner: string | null) => Effect.Effect<number> = Effect.fn(
    "loom.deletedThreads.folderBytes",
  )(function* (dir: string, owner: string | null) {
    let total = 0;
    for (const entry of yield* readDir(dir, owner)) {
      const child = NodePath.join(dir, entry.name);
      if (entry.isDirectory()) total += yield* folderBytes(child, owner);
      else if (entry.isFile()) total += (yield* lstat(child, owner))?.size ?? 0;
    }
    return total;
  });
  return {
    realPath: (target: string, owner: string | null = null) =>
      io(target, owner, () => NodeFSP.realpath(target)),
    lstat,
    readDir,
    folderBytes,
    /** The first line's JSON object, read without loading the file; unparseable is null. */
    firstLine: (file: string, owner: string | null = null) =>
      Effect.map(
        io(file, owner, async () => {
          const handle = await NodeFSP.open(file, "r");
          try {
            const buffer = Buffer.alloc(65_536);
            const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
            const text = buffer.subarray(0, bytesRead).toString("utf8");
            const end = text.indexOf("\n");
            return end < 0 ? text : text.slice(0, end);
          } finally {
            await handle.close();
          }
        }),
        parse,
      ),
    readJson: (file: string, owner: string | null = null) =>
      Effect.map(
        io(file, owner, () => NodeFSP.readFile(file, "utf8")),
        parse,
      ),
  };
};
type Disk = ReturnType<typeof makeDisk>;

interface SessionCandidate {
  readonly threadId: string;
  readonly path: string;
  readonly bytes: number;
  readonly mtimeMs: number;
  readonly sessionId: string | null;
}

/**
 * The leftovers of `threads` (deleted threads upstream's purge may take), and what of theirs is
 * kept and why. Reads the database and the disk; changes neither.
 */
export const selectLeftovers = Effect.fn("loom.deletedThreads.selectLeftovers")(function* (
  threads: ReadonlyArray<DeletedThread>,
  layout: HomeLayout,
): Effect.fn.Return<Selection, SqlError.SqlError, SqlClient.SqlClient> {
  const sql = yield* SqlClient.SqlClient;
  const leftovers: Array<Leftover> = [];
  const keptList: Array<Kept> = [];
  const failures: Array<InspectionFailure> = [];
  const disk = makeDisk(failures);
  const { realPath, lstat, readDir, firstLine, folderBytes } = disk;
  if (threads.length === 0) {
    return { leftovers, kept: keptList, otherHome: null, inspectionFailures: failures };
  }

  const deleted = new Set(
    (yield* read(sql<{ readonly thread_id: string }>`
      SELECT thread_id FROM orchestration_v2_projection_threads WHERE deleted_at IS NOT NULL
    `)).map((row) => row.thread_id),
  );
  // A thread id with no row at all counts as live, so an unknown reference keeps a file.
  const isLive = (threadId: string | null) => threadId === null || !deleted.has(threadId);
  // Only a thread the database holds as deleted is ever selected, whatever the caller passed.
  const ours = new Map(
    threads
      .filter((thread) => deleted.has(thread.threadId))
      .map((thread) => [thread.threadId, thread]),
  );

  const pathRows = yield* read(sql<{
    readonly owner: string | null;
    readonly path: string;
    readonly source: "thread" | "turn" | "attempt" | "legacy" | "transfer";
    readonly driver: string | null;
  }>`
    SELECT thread_id AS owner, json_extract(payload_json, '$.nativeThreadRef.nativeId') AS path,
      'thread' AS source, driver
    FROM orchestration_v2_projection_provider_threads
    UNION ALL
    SELECT thread_id, json_extract(payload_json, '$.nativeThreadRef.nativeId'), 'turn', NULL
    FROM orchestration_v2_projection_provider_turns
    UNION ALL
    SELECT thread_id, json_extract(payload_json, '$.nativeThreadId'), 'attempt', NULL
    FROM orchestration_v2_projection_run_attempts
    UNION ALL
    SELECT thread_id, session_path, 'legacy', NULL FROM loom_legacy_imports
    UNION ALL
    SELECT target_thread_id, value, 'transfer', NULL
    FROM orchestration_v2_projection_context_transfers, json_each(json_array(
      json_extract(payload_json, '$.sourcePoint.providerThreadRef.nativeId'),
      json_extract(payload_json, '$.basePoint.providerThreadRef.nativeId'),
      json_extract(payload_json, '$.resolution.providerThreadRef.nativeId')
    ))
  `).pipe(Effect.map((rows) => rows.filter((row) => typeof row.path === "string")));
  const handoffRows = yield* read(sql<{ readonly owner: string | null; readonly payload: string }>`
    SELECT thread_id AS owner, payload_json AS payload
    FROM orchestration_v2_projection_context_handoffs WHERE instr(payload_json, '.jsonl') > 0
  `);
  const claimed = new Set([
    ...pathRows.filter((row) => isLive(row.owner)).map((row) => NodePath.resolve(row.path)),
    ...handoffRows
      .filter((row) => isLive(row.owner))
      .flatMap((row) =>
        [...row.payload.matchAll(SESSION_PATH)].map((match) => NodePath.resolve(match[0])),
      ),
  ]);

  // Condition 1: the thread's own rows name the file, or (V1 threads) it carries the thread's id.
  const named = new Map<string, string>();
  for (const row of pathRows) {
    if (row.owner === null || !ours.has(row.owner) || row.source === "legacy") continue;
    if (row.source === "transfer" || (row.source === "thread" && row.driver !== "pi")) continue;
    if (NodePath.isAbsolute(row.path) && row.path.endsWith(".jsonl")) {
      named.set(NodePath.resolve(row.path), row.owner);
    }
  }
  const legacy = (yield* read(sql<{
    readonly thread_id: string;
    readonly session_path: string | null;
  }>`
    SELECT thread_id, session_path FROM loom_legacy_imports
  `)).filter((row) => ours.has(row.thread_id));
  if (legacy.length > 0) {
    const suffixes = new Map(legacy.map((row) => [`_${row.thread_id}.jsonl`, row.thread_id]));
    for (const root of layout.piSessionDirs) {
      for (const folder of yield* readDir(root)) {
        if (!folder.isDirectory()) continue;
        for (const entry of yield* readDir(NodePath.join(root, folder.name))) {
          const at = entry.name.lastIndexOf("_");
          const threadId = at < 0 ? undefined : suffixes.get(entry.name.slice(at));
          if (threadId === undefined || !entry.isFile()) continue;
          const file = NodePath.join(root, folder.name, entry.name);
          if ((yield* firstLine(file, threadId))?.id === threadId) named.set(file, threadId);
        }
      }
    }
    // A V1 session already removed still traces its consult copies by the recorded path.
    for (const row of legacy) {
      const path = row.session_path === null ? null : NodePath.resolve(row.session_path);
      if (path === null || named.has(path) || !path.endsWith(`_${row.thread_id}.jsonl`)) continue;
      const before = failures.length;
      if ((yield* lstat(path, row.thread_id)) === null && failures.length === before) {
        named.set(path, row.thread_id);
      }
    }
  }

  const otherHome = yield* findOtherHome(layout, disk);
  const piRoots = (yield* Effect.forEach(layout.piSessionDirs, (root) => realPath(root))).filter(
    (root): root is string => root !== null,
  );
  const launchDir = loomPaths(layout).workstreamLaunchIdentityDir;
  const candidates: Array<SessionCandidate> = [];
  const keptSessions = new Map<string, KeptReason>();
  for (const [file, threadId] of named) {
    const info = yield* lstat(file, threadId);
    if (info === null) continue;
    const real = yield* realPath(file, threadId);
    const hold = (reason: KeptReason) => {
      keptSessions.set(file, reason);
      keptList.push({ kind: "pi-session", threadId, target: file, reason, bytes: info.size });
    };
    if (!info.isFile() || real === null || !piRoots.some((root) => isInside(root, real))) {
      hold("outside-pi-folders");
      continue;
    }
    if (claimed.has(file)) {
      hold("live-claim");
      continue;
    }
    // Condition 3: provably this home's, by where it ran or by an unadopted launch record here.
    if (otherHome !== null) {
      hold("other-home");
      continue;
    }
    const header = yield* firstLine(file, threadId);
    const cwd = typeof header?.cwd === "string" ? NodePath.resolve(header.cwd) : null;
    const record = yield* disk.readJson(
      NodePath.join(launchDir, `${stemOf(threadId)}.json`),
      threadId,
    );
    const ranHere = cwd !== null && layout.worktreeDirs.some((dir) => isInside(dir, cwd));
    if (!ranHere && (record === null || record.adoptedSession === true)) {
      hold("not-provably-ours");
      continue;
    }
    candidates.push({
      threadId,
      path: file,
      bytes: info.size,
      mtimeMs: info.mtimeMs,
      sessionId: typeof header?.id === "string" ? header.id : null,
    });
  }

  // The two further checks, which do not use condition 2's list.
  const searchHits = yield* searchOtherTables(
    new Set(candidates.map((candidate) => NodePath.basename(candidate.path))),
  );
  const taken: Array<SessionCandidate> = [];
  for (const candidate of candidates) {
    const deletedAtMs = Date.parse(ours.get(candidate.threadId)!.deletedAt);
    const hit = searchHits.get(NodePath.basename(candidate.path));
    const reason: KeptReason | null =
      hit !== undefined
        ? "table-search"
        : candidate.mtimeMs > deletedAtMs + WRITTEN_AFTER_GRACE_MS
          ? "written-after-delete"
          : null;
    if (hit !== undefined) {
      yield* Effect.logError("loom.deletedThreads.unlisted-session-reference", {
        file: candidate.path,
        table: hit,
      });
    }
    if (reason === null) taken.push(candidate);
    else {
      keptSessions.set(candidate.path, reason);
      keptList.push({
        kind: "pi-session",
        threadId: candidate.threadId,
        target: candidate.path,
        reason,
        bytes: candidate.bytes,
      });
    }
  }

  // Side files go with their session file and never without it.
  const takenPaths = new Set(taken.map((candidate) => candidate.path));
  for (const candidate of taken) {
    leftovers.push({
      kind: "pi-session",
      threadId: candidate.threadId,
      action: "delete-file",
      target: candidate.path,
      bytes: candidate.bytes,
    });
    const dir = NodePath.dirname(candidate.path);
    const base = NodePath.basename(candidate.path);
    const entries = yield* readDir(dir, candidate.threadId);
    for (const entry of entries) {
      const target = NodePath.join(dir, entry.name);
      const side =
        (entry.isFile() && entry.name.startsWith(`${base}.`)) ||
        (entry.isDirectory() && entry.name === base.slice(0, -".jsonl".length));
      if (!side) continue;
      leftovers.push({
        kind: "pi-side",
        threadId: candidate.threadId,
        action: entry.isDirectory() ? "delete-folder" : "delete-file",
        target,
        bytes: entry.isDirectory()
          ? yield* folderBytes(target, candidate.threadId)
          : ((yield* lstat(target, candidate.threadId))?.size ?? 0),
      });
    }
    const jobs =
      candidate.sessionId === null ? null : NodePath.join(dir, "jobs", candidate.sessionId);
    const sameId = entries.filter((entry) => entry.name.endsWith(`_${candidate.sessionId}.jsonl`));
    if (
      jobs !== null &&
      (yield* lstat(jobs, candidate.threadId))?.isDirectory() === true &&
      sameId.every((entry) => takenPaths.has(NodePath.join(dir, entry.name))) &&
      !leftovers.some((leftover) => leftover.target === jobs)
    ) {
      leftovers.push({
        kind: "pi-side",
        threadId: candidate.threadId,
        action: "delete-folder",
        target: jobs,
        bytes: yield* folderBytes(jobs, candidate.threadId),
      });
    }
  }

  const paths = loomPaths(layout);
  const stateRoot = yield* realPath(layout.stateDir);
  const known = yield* read(sql<{ readonly thread_id: string }>`
    SELECT thread_id FROM orchestration_v2_projection_threads
    UNION SELECT thread_id FROM loom_thread_workstream
    UNION SELECT thread_id FROM projection_threads
  `);
  const liveStems = known
    .filter((row) => isLive(row.thread_id))
    .map((row) => stemOf(row.thread_id));
  const stems = new Map([...ours.keys()].map((threadId) => [stemOf(threadId), threadId]));
  const sharedStems = new Set(
    [...stems.keys()].filter((stem) =>
      liveStems.some((live) => live === stem || live.startsWith(`${stem}.`)),
    ),
  );
  const liveForkSources = new Set(
    (yield* read(sql<{ readonly source: string; readonly owner: string }>`
      SELECT fork_from_thread_id AS source, thread_id AS owner FROM loom_thread_workstream
      WHERE fork_from_thread_id IS NOT NULL
      UNION ALL
      SELECT fork_from_thread_id, thread_id FROM projection_threads
      WHERE fork_from_thread_id IS NOT NULL
    `))
      .filter((row) => isLive(row.owner))
      .map((row) => row.source),
  );
  const liveRecordedFiles = new Set(
    (yield* read(sql<{ readonly owner: string; readonly file: string | null }>`
      SELECT thread_id AS owner, kickoff_brief_path AS file FROM loom_thread_workstream
      UNION ALL SELECT thread_id, report_path FROM loom_thread_workstream
    `))
      .filter((row) => row.file !== null && isLive(row.owner))
      .map((row) => NodePath.resolve(row.file!)),
  );
  // The launch record proves a session file is this home's; it outlives a hold that can lapse.
  const sessionHeld = new Set(
    keptList
      .filter((item) => item.kind === "pi-session" && KEPT_REASONS[item.reason].ends)
      .map((item) => item.threadId),
  );
  const stateDirs: ReadonlyArray<readonly [string, LeftoverKind]> = [
    [paths.workstreamBriefsDir, "brief"],
    [paths.workstreamReportsDir, "report"],
    [paths.workstreamPromptDebugDir, "prompt-capture"],
    [paths.workstreamLaunchIdentityDir, "launch-record"],
  ];
  for (const [dir, kind] of stateDirs) {
    const real = yield* realPath(dir);
    if (real === null || stateRoot === null || !isInside(stateRoot, real)) continue;
    for (const entry of yield* readDir(dir)) {
      if (!entry.isFile()) continue;
      // The longest deleted stem the name starts with, followed by a dot.
      let threadId: string | undefined;
      for (let at = entry.name.indexOf("."); at > 0; at = entry.name.indexOf(".", at + 1)) {
        threadId = stems.get(entry.name.slice(0, at)) ?? threadId;
      }
      if (threadId === undefined) continue;
      const target = NodePath.join(dir, entry.name);
      const bytes = (yield* lstat(target, threadId))?.size ?? 0;
      const reason: KeptReason | null = sharedStems.has(stemOf(threadId))
        ? "shared-stem"
        : liveRecordedFiles.has(target)
          ? "live-claim"
          : kind === "launch-record" && liveForkSources.has(threadId)
            ? "live-fork"
            : kind === "launch-record" && sessionHeld.has(threadId)
              ? "session-held"
              : null;
      if (reason === null) leftovers.push({ kind, threadId, action: "delete-file", target, bytes });
      else keptList.push({ kind, threadId, target, reason, bytes });
    }
  }

  // Consult fork transcripts, traced by the parent session in their own first line.
  const consultsReal = yield* realPath(paths.workstreamConsultsDir);
  if (consultsReal !== null && stateRoot !== null && isInside(stateRoot, consultsReal)) {
    for (const entry of yield* readDir(paths.workstreamConsultsDir)) {
      if (!entry.isFile()) continue;
      const target = NodePath.join(paths.workstreamConsultsDir, entry.name);
      const parent = (yield* firstLine(target))?.parentSession;
      const threadId = typeof parent === "string" ? named.get(NodePath.resolve(parent)) : undefined;
      if (threadId === undefined) continue;
      const bytes = (yield* lstat(target, threadId))?.size ?? 0;
      const held = keptSessions.get(NodePath.resolve(parent as string));
      if (held === "live-claim" || held === "table-search") {
        keptList.push({ kind: "consult-fork", threadId, target, reason: held, bytes });
      } else
        leftovers.push({ kind: "consult-fork", threadId, action: "delete-file", target, bytes });
    }
  }

  const ids = [...ours.keys()];
  const forThreads = <A extends object>(
    query: (chunk: ReadonlyArray<string>) => Effect.Effect<ReadonlyArray<A>, SqlError.SqlError>,
  ) =>
    Effect.map(
      Effect.forEach(chunksOf(ids, 400), (chunk) => read(query(chunk))),
      (rows) => rows.flat(),
    );
  const row = (kind: LeftoverKind, threadId: string, action: Leftover["action"], target: string) =>
    leftovers.push({ kind, threadId, action, target });

  for (const history of yield* forThreads(
    (chunk) =>
      sql<{ readonly event_id: string; readonly thread_id: string }>`
      SELECT event_id, thread_id FROM loom_thread_history WHERE thread_id IN ${sql.in(chunk)}
    `,
  )) {
    row("history", history.thread_id, "delete-row", history.event_id);
  }
  for (const consult of yield* forThreads(
    (chunk) =>
      sql<{
        readonly event_id: string;
        readonly asker_thread_id: string;
        readonly target_thread_id: string;
        readonly target_title: string | null;
      }>`
      SELECT event_id, asker_thread_id, target_thread_id, target_title FROM loom_thread_consults
      WHERE asker_thread_id IN ${sql.in(chunk)} OR target_thread_id IN ${sql.in(chunk)}
    `,
  )) {
    if (ours.has(consult.asker_thread_id)) {
      row("consult", consult.asker_thread_id, "delete-row", consult.event_id);
    } else if (consult.target_title !== DELETED_THREAD_TITLE) {
      row("consult", consult.target_thread_id, "retitle", consult.event_id);
    }
  }
  for (const message of yield* forThreads(
    (chunk) =>
      sql<{
        readonly record_id: string;
        readonly sender_thread_id: string;
        readonly target_thread_id: string;
        readonly target_title: string | null;
        readonly status: string;
      }>`
      SELECT record_id, sender_thread_id, target_thread_id, target_title, status
      FROM loom_thread_peer_messages
      WHERE sender_thread_id IN ${sql.in(chunk)} OR target_thread_id IN ${sql.in(chunk)}
    `,
  )) {
    if (ours.has(message.sender_thread_id)) {
      if (message.status === "delivered" || message.status === "expired") {
        row("notify", message.sender_thread_id, "delete-row", message.record_id);
      } else {
        keptList.push({
          kind: "notify",
          threadId: message.sender_thread_id,
          target: message.record_id,
          reason: "pending-notify",
        });
      }
    } else if (message.target_title !== DELETED_THREAD_TITLE) {
      row("notify", message.target_thread_id, "retitle", message.record_id);
    }
  }
  for (const workstream of yield* forThreads(
    (chunk) =>
      sql<{ readonly thread_id: string }>`
      SELECT thread_id FROM loom_thread_workstream
      WHERE thread_id IN ${sql.in(chunk)} AND (${workstreamHasText(sql)})
    `,
  )) {
    row("workstream", workstream.thread_id, "blank", workstream.thread_id);
  }
  for (const v1 of yield* forThreads(
    (chunk) =>
      sql<{ readonly thread_id: string }>`
      SELECT thread_id FROM projection_threads
      WHERE thread_id IN ${sql.in(chunk)} AND (purpose IS NOT NULL OR brief IS NOT NULL)
    `,
  )) {
    row("v1-thread", v1.thread_id, "blank", v1.thread_id);
  }
  const goals = yield* forThreads(
    (chunk) =>
      sql<{ readonly goal_id: string; readonly thread_id: string; readonly blank: number }>`
      SELECT goal.goal_id, ref.thread_id,
        goal.title = ${DELETED_GOAL_TITLE} AND goal.description = '' AND goal.slug = goal.goal_id
          AS blank
      FROM (
        SELECT goal_id, thread_id FROM loom_thread_workstream WHERE thread_id IN ${sql.in(chunk)}
        UNION SELECT goal_id, thread_id FROM projection_threads WHERE thread_id IN ${sql.in(chunk)}
      ) AS ref
      JOIN loom_goals AS goal ON goal.goal_id = ref.goal_id
      WHERE ${goalReleased(sql)}
    `,
  );
  const goalOwner = new Map<string, string>();
  for (const goal of goals) {
    if (goalOwner.has(goal.goal_id)) continue;
    goalOwner.set(goal.goal_id, goal.thread_id);
    if (goal.blank !== 1) row("goal", goal.thread_id, "blank", goal.goal_id);
  }
  const goalIds = [...goalOwner.keys()];
  for (const chunk of chunksOf(goalIds, 400)) {
    for (const task of yield* read(sql<{ readonly task_id: string; readonly goal_id: string }>`
      SELECT task_id, goal_id FROM loom_goal_tasks WHERE goal_id IN ${sql.in(chunk)}
    `)) {
      row("goal-task", goalOwner.get(task.goal_id)!, "delete-row", task.task_id);
    }
    for (const event of yield* read(sql<{ readonly sequence: number; readonly goal_id: string }>`
      SELECT sequence, stream_id AS goal_id FROM orchestration_events
      WHERE aggregate_kind = 'goal' AND stream_id IN ${sql.in(chunk)}
    `)) {
      row("goal-event", goalOwner.get(event.goal_id)!, "delete-row", String(event.sequence));
    }
  }

  return { leftovers, kept: keptList, otherHome, inspectionFailures: failures };
});

const workstreamHasText = (sql: SqlClient.SqlClient) => sql`
  purpose IS NOT NULL OR kickoff_brief_path IS NOT NULL OR report_path IS NOT NULL
  OR document_query IS NOT NULL OR code_query IS NOT NULL OR handoff_origin IS NOT NULL
  OR notify_send_log <> '[]' OR handoff_destinations <> '[]'
`;

/** A deleted goal no thread that is not deleted references, through either table. */
export const goalReleased = (sql: SqlClient.SqlClient) => sql`
  goal.deleted_at IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM (
      SELECT thread_id FROM loom_thread_workstream WHERE goal_id = goal.goal_id
      UNION SELECT thread_id FROM projection_threads WHERE goal_id = goal.goal_id
    ) AS referrer
    WHERE NOT EXISTS (
      SELECT 1 FROM orchestration_v2_projection_threads AS thread
      WHERE thread.thread_id = referrer.thread_id AND thread.deleted_at IS NOT NULL
    )
  )
`;

const read = <A>(statement: Effect.Effect<ReadonlyArray<A>, SqlError.SqlError>) =>
  NodeSqliteClient.readOnly(statement);

const decodeRepeatedly = (text: string) => {
  let decoded = text;
  for (let pass = 0; pass < 3 && /%2F/i.test(decoded); pass += 1) {
    decoded = decoded.replace(/%([0-9A-F]{2})/gi, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );
  }
  return decoded;
};

const chunksOf = <A>(items: ReadonlyArray<A>, size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );

/**
 * The other Loom home this database's threads ran in: a recorded worktree inside a folder holding
 * both `worktrees/` and `userdata/` that is not this server's. Unlike the boot-time foreign-home
 * guard, it does not switch off once this home makes a worktree of its own. A read it cannot
 * complete is an inspection failure, which stops the pass changing anything.
 */
const findOtherHome = Effect.fn("loom.deletedThreads.findOtherHome")(function* (
  layout: HomeLayout,
  { lstat, realPath }: Disk,
) {
  const sql = yield* SqlClient.SqlClient;
  const recorded = yield* sql<{ readonly path: string }>`
    SELECT worktree_path AS path FROM projection_threads WHERE worktree_path IS NOT NULL
    UNION
    SELECT json_extract(payload_json, '$.worktreePath') FROM orchestration_v2_projection_threads
    WHERE json_extract(payload_json, '$.worktreePath') IS NOT NULL
  `.pipe(NodeSqliteClient.readOnly);
  const ownBase = (yield* realPath(layout.baseDir)) ?? NodePath.resolve(layout.baseDir);
  const homes = new Map<string, boolean>();
  for (const { path } of recorded) {
    if (!NodePath.isAbsolute(path)) continue;
    const worktree = NodePath.resolve(path);
    if (layout.worktreeDirs.some((dir) => isInside(NodePath.resolve(dir), worktree))) continue;
    for (let dir = NodePath.dirname(worktree); NodePath.dirname(dir) !== dir;) {
      const parent = NodePath.dirname(dir);
      if (NodePath.basename(dir) === "worktrees") {
        if (!homes.has(parent)) {
          homes.set(
            parent,
            (yield* lstat(NodePath.join(parent, "userdata")))?.isDirectory() ?? false,
          );
        }
        if (homes.get(parent) === true) {
          if (((yield* realPath(parent)) ?? parent) !== ownBase) return parent;
          break;
        }
      }
      dir = parent;
    }
  }
  return null;
});

/**
 * Each session file name found in a text column of a row owned by a thread that is not deleted,
 * with the table it was found in. One scan per table and column for the whole pass.
 */
const searchOtherTables = Effect.fn("loom.deletedThreads.searchOtherTables")(function* (
  names: ReadonlySet<string>,
) {
  const sql = yield* SqlClient.SqlClient;
  const hits = new Map<string, string>();
  if (names.size === 0) return hits;
  const columns = yield* read(sql<{
    readonly table_name: string;
    readonly column_name: string;
    readonly type: string;
  }>`
    SELECT m.name AS table_name, p.name AS column_name, p.type
    FROM sqlite_master AS m JOIN pragma_table_info(m.name) AS p
    WHERE m.type = 'table' AND m.name NOT LIKE 'sqlite_%'
  `);
  const tables = new Map<string, Array<{ readonly name: string; readonly type: string }>>();
  for (const column of columns) {
    tables.set(column.table_name, [
      ...(tables.get(column.table_name) ?? []),
      { name: column.column_name, type: column.type },
    ]);
  }
  for (const [table, tableColumns] of tables) {
    if (!tableColumns.some((column) => isThreadColumn(column.name))) continue;
    const fate = THREAD_TABLES[table];
    if (fate?.searched === false) continue;
    // An unclassified table without a thread_id column has no known owner: every hit holds.
    const owner =
      fate?.owner ??
      (tableColumns.some((column) => column.name === "thread_id") ? "thread_id" : null);
    const ownerLive =
      owner === null
        ? sql`1 = 1`
        : sql`NOT EXISTS (
            SELECT 1 FROM orchestration_v2_projection_threads AS thread
            WHERE thread.thread_id = ${sql(table)}.${sql(owner)} AND thread.deleted_at IS NOT NULL
          )`;
    for (const column of tableColumns) {
      if (isThreadColumn(column.name) || !/^$|TEXT|CHAR|CLOB|JSON/i.test(column.type)) continue;
      const rows = yield* read(sql<{ readonly text: string }>`
        SELECT CAST(${sql(column.name)} AS TEXT) AS text FROM ${sql(table)}
        WHERE instr(${sql(column.name)}, '.jsonl') > 0 AND ${ownerLive}
      `);
      for (const { text } of rows) {
        // Provider thread ids carry the path URI-encoded, once or twice.
        for (const match of decodeRepeatedly(text).matchAll(SESSION_NAME)) {
          if (names.has(match[0]) && !hits.has(match[0]))
            hits.set(match[0], `${table}.${column.name}`);
        }
      }
    }
  }
  return hits;
});
