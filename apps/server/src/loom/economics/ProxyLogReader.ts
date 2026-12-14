// oxlint-disable effecttsgo/node-builtin-import -- node:sqlite reads the proxy's request log read-only.
/**
 * Follows the local Claude proxy's request log (`~/cli-proxy/routing/router.sqlite`, table `usage`)
 * into `loom_off_turn_usage`: a call tagged `loom-script/1` is a `script` row on the thread it names
 * (or none), any other non-pi caller an `unknown` row on no thread. pi's own calls are never stored,
 * so nothing here can overlap the turn ledger. Dollars come from token counts at pi's prices.
 */
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeSqlite from "node:sqlite";

import { parseScriptUsageTag } from "@t3tools/shared/scriptUsageTag";
import * as Arr from "effect/Array";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

import { forkParked } from "../../serverActivation.ts";
import { piCostUsd } from "./piPrices.ts";

const PASS_ROWS = 500;

class ProxyLogReadError extends Schema.TaggedError<ProxyLogReadError>()("ProxyLogReadError", {
  cause: Schema.Defect(),
}) {}

const readLog = <A>(read: () => A) =>
  Effect.try({ try: read, catch: (cause) => new ProxyLogReadError({ cause }) });

interface LogRow {
  readonly rowid: number;
  readonly epoch: number;
  readonly account: string | null;
  readonly model: string | null;
  readonly input: number | null;
  readonly output: number | null;
  readonly cacheRead: number | null;
  readonly cacheWrite: number | null;
  readonly cacheWrite1h: number | null;
  readonly userAgent: string | null;
  readonly executionId: string | null;
}

const LOG_PASS_QUERY = `
  SELECT rowid, epoch, account, model, input_tokens AS input, output_tokens AS output,
    cache_read_tokens AS cacheRead, cache_creation_tokens AS cacheWrite,
    json_extract(raw, '$.tokens.cache_creation_1h_tokens') AS cacheWrite1h,
    json_extract(raw, '$.user_agent') AS userAgent, json_extract(raw, '$.execution_id') AS executionId
  FROM usage WHERE rowid > ? ORDER BY rowid LIMIT ${PASS_ROWS}`;

const isPiCaller = (userAgent: string | null) =>
  userAgent !== null && (userAgent.startsWith("pi/") || userAgent.startsWith("pi "));

const toStoredRow = (row: LogRow) => {
  const tag = row.userAgent === null ? null : parseScriptUsageTag(row.userAgent);
  const tokens = {
    input: row.input ?? 0,
    output: row.output ?? 0,
    cacheRead: row.cacheRead ?? 0,
    cacheWrite: row.cacheWrite ?? 0,
    cacheWrite1h: row.cacheWrite1h ?? 0,
  };
  return {
    // Rows logged before the proxy recorded an execution id (before Nov) fall back to their position.
    id: `proxy:${row.executionId ?? `row-${row.rowid}`}`,
    kind: tag === null ? "unknown" : "script",
    thread_id: tag?.threadId ?? null,
    occurred_at: DateTime.formatIso(DateTime.makeUnsafe(row.epoch * 1000)),
    caller: tag?.script ?? row.userAgent,
    account: row.account,
    model: row.model,
    input_tokens: tokens.input,
    cache_read_tokens: tokens.cacheRead,
    cache_write_tokens: tokens.cacheWrite,
    cache_write_1h_tokens: tokens.cacheWrite1h,
    output_tokens: tokens.output,
    cost_usd: row.model === null ? null : piCostUsd(row.model, tokens),
    log_rowid: row.rowid,
  };
};

/** Stores the non-pi calls among the next {@link PASS_ROWS} log rows past `after`. */
export const readProxyLogPass = Effect.fn("loom.proxy-log.pass")(function* (
  log: NodeSqlite.DatabaseSync,
  after: number,
) {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* readLog(
    () => log.prepare(LOG_PASS_QUERY).all(after) as unknown as ReadonlyArray<LogRow>,
  );
  const stored = rows.filter((row) => !isPiCaller(row.userAgent)).map(toStoredRow);
  if (Arr.isArrayNonEmpty(stored))
    yield* sql`INSERT OR IGNORE INTO loom_off_turn_usage ${sql.insert(stored)}`;
  return { position: rows.at(-1)?.rowid ?? after, full: rows.length === PASS_ROWS };
});

/** Resumes past the last stored log row, then passes back to back while full, else every 10 s. */
const follow = Effect.fn("loom.proxy-log.follow")(function* (logPath: string) {
  if (!NodeFS.existsSync(logPath))
    return yield* Effect.logInfo("loom.proxy-log.absent", { logPath });
  const sql = yield* SqlClient.SqlClient;
  const log = yield* Effect.acquireRelease(
    readLog(() => {
      const database = new NodeSqlite.DatabaseSync(logPath, { readOnly: true });
      database.prepare(LOG_PASS_QUERY);
      return database;
    }),
    (database) => Effect.sync(() => database.close()),
  ).pipe(
    Effect.tapError((cause) => Effect.logWarning("loom.proxy-log.unreadable", { logPath, cause })),
    Effect.option,
  );
  if (log._tag === "None") return;
  const [resume] = yield* sql<{ readonly position: number }>`
    SELECT coalesce(max(log_rowid), 0) AS position FROM loom_off_turn_usage`;
  let position = resume?.position ?? 0;
  let failing = false;
  while (true) {
    const pass = yield* readProxyLogPass(log.value, position).pipe(
      Effect.tapError((cause) =>
        failing ? Effect.void : Effect.logWarning("loom.proxy-log.pass-failed", { cause }),
      ),
      Effect.option,
    );
    failing = pass._tag === "None";
    if (pass._tag === "Some") position = pass.value.position;
    yield* pass._tag === "Some" && pass.value.full ? Effect.yieldNow : Effect.sleep("10 seconds");
  }
});

export const makeProxyLogReaderLive = (
  logPath = NodePath.join(NodeOS.homedir(), "cli-proxy", "routing", "router.sqlite"),
) =>
  Layer.effectDiscard(
    forkParked(
      Effect.scoped(follow(logPath)).pipe(
        Effect.catchCause((cause) => Effect.logWarning("loom.proxy-log.stopped", { cause })),
      ),
    ),
  );
