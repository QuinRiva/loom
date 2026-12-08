// @effect-diagnostics nodeBuiltinImport:off - fixture files on disk.
/** Fixtures for the deleted-thread cleanup tests: a Loom home and pi's folder on disk, and rows. */
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import type { HomeLayout } from "./leftovers.ts";

export const DELETED_AT = "2026-12-01T00:00:00.000Z";
export const NOW = "2026-11-01T00:00:00.000Z";

/**
 * A Loom home (`home/`), pi's session folder where pi puts it for a user whose home is the root
 * (`.pi/agent/sessions/`), and another Loom home (`cockpit/`).
 */
export const makeLayout = () => {
  const root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "loom-deleted-threads-"));
  const layout: HomeLayout = {
    baseDir: NodePath.join(root, "home"),
    stateDir: NodePath.join(root, "home", "userdata"),
    worktreeDirs: [NodePath.join(root, "home", "worktrees")],
    piSessionDirs: [NodePath.join(root, ".pi", "agent", "sessions")],
  };
  for (const dir of [
    "home/userdata/workstream-briefs",
    "home/userdata/workstream-reports",
    "home/userdata/workstream-launch-identity",
    "home/userdata/prompt-debug",
    "home/userdata/workstream-consults",
    "home/worktrees",
    "cockpit/userdata",
    "cockpit/worktrees/project/t3-1",
    ".pi/agent/sessions",
  ]) {
    NodeFS.mkdirSync(NodePath.join(root, dir), { recursive: true });
  }
  const write = (relative: string, text = "x") => {
    const file = NodePath.join(root, relative);
    NodeFS.mkdirSync(NodePath.dirname(file), { recursive: true });
    NodeFS.writeFileSync(file, text);
    return file;
  };
  return {
    root,
    layout,
    write,
    /** A pi session file in a folder named for `cwd`, whose header carries `id` and `cwd`. */
    session: (id: string, cwd: string) => {
      const file = write(
        `.pi/agent/sessions/--${cwd.replaceAll("/", "-")}--/2026-11-01T00-00-00-000Z_${id}.jsonl`,
        `${JSON.stringify({ type: "session", id, cwd })}\n{"type":"message"}\n`,
      );
      // Last written before the fixture's deletion time.
      NodeFS.utimesSync(file, Date.parse(NOW) / 1000, Date.parse(NOW) / 1000);
      return file;
    },
    stateFile: (dir: string, name: string, text = "x") =>
      write(`home/userdata/${dir}/${name}`, text),
    worktree: NodePath.join(root, "home", "worktrees", "project", "t3-a"),
  };
};

export const insert = (table: string, row: Record<string, unknown>) =>
  Effect.flatMap(SqlClient.SqlClient, (sql) => sql`INSERT INTO ${sql(table)} ${sql.insert(row)}`);

/** A V2 thread row; `deleted` sets `deleted_at`. */
export const thread = (
  threadId: string,
  options: {
    readonly deleted?: boolean;
    readonly worktreePath?: string;
    readonly archived?: boolean;
  } = {},
) =>
  insert("orchestration_v2_projection_threads", {
    thread_id: threadId,
    project_id: "project:test",
    title: `Thread ${threadId}`,
    default_provider: "pi",
    runtime_mode: "full-access",
    interaction_mode: "default",
    created_at: NOW,
    updated_at: NOW,
    archived_at: options.archived ? NOW : null,
    deleted_at: options.deleted ? DELETED_AT : null,
    payload_json: JSON.stringify({ worktreePath: options.worktreePath ?? null }),
  });

export const providerThread = (threadId: string, nativeId: string, driver = "pi") =>
  insert("orchestration_v2_projection_provider_threads", {
    provider_thread_id: `provider-thread:${threadId}:${nativeId}`,
    thread_id: threadId,
    provider: driver,
    driver,
    status: "idle",
    updated_at: NOW,
    payload_json: JSON.stringify({ nativeThreadRef: { driver, nativeId, strength: "strong" } }),
  });

export const workstream = (threadId: string, fields: Record<string, unknown> = {}) =>
  insert("loom_thread_workstream", {
    thread_id: threadId,
    project_id: "project:test",
    root_thread_id: threadId,
    created_at: NOW,
    updated_at: NOW,
    ...fields,
  });

export const v1Thread = (threadId: string, fields: Record<string, unknown> = {}) =>
  insert("projection_threads", {
    thread_id: threadId,
    project_id: "project:test",
    title: `V1 ${threadId}`,
    created_at: NOW,
    updated_at: NOW,
    ...fields,
  });
