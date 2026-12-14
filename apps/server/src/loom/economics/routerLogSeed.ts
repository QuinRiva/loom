// oxlint-disable effecttsgo/node-builtin-import -- reads another program's SQLite file synchronously, a day at a time.
/**
 * The proxy routing helper's log (`~/cli-proxy/routing/router.sqlite`), opened read-only: each
 * seat's weekly and Fable weekly figures from its `ticks`, reduced by the change rule. Seeds
 * `loom_usage_window_readings` once and feeds `scripts/usage-reading-as-of.ts`.
 */
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeSqlite from "node:sqlite";

import { isNewReading, roundToMinute, type WindowReading } from "./usageReading.ts";

export const DEFAULT_ROUTER_LOG = NodePath.join(
  NodeOS.homedir(),
  "cli-proxy/routing/router.sqlite",
);

const DAY_S = 24 * 60 * 60;

/**
 * The log's readings, one day of ticks per step, each seat named by `accountFor` (seats it
 * returns undefined for are skipped). Synchronous by step so a caller can yield between days.
 */
export function* routerLogReadings(
  path: string,
  accountFor: (seat: string) => string | undefined,
): Generator<ReadonlyArray<WindowReading>> {
  const database = new NodeSqlite.DatabaseSync(path, { readOnly: true });
  try {
    database.exec("PRAGMA busy_timeout = 1000");
    const bounds = database
      .prepare("SELECT min(ts) AS first, max(ts) AS last FROM ticks WHERE trigger = 'tick'")
      .get() as { first: number | null; last: number | null } | undefined;
    if (bounds?.first == null || bounds.last == null) return;
    const day = database.prepare(
      `SELECT ts, seat, obs_7d, obs_7d_oi, reset_7d FROM ticks
       WHERE trigger = 'tick' AND ts >= ? AND ts < ? ORDER BY ts`,
    );
    const last = new Map<string, WindowReading>();
    for (let from = bounds.first; from <= bounds.last; from += DAY_S) {
      const fresh: Array<WindowReading> = [];
      for (const row of day.all(from, from + DAY_S) as unknown as ReadonlyArray<{
        ts: number;
        seat: string;
        obs_7d: number | null;
        obs_7d_oi: number | null;
        reset_7d: number | null;
      }>) {
        const account = accountFor(row.seat);
        if (account === undefined) continue;
        for (const [windowId, observed] of [
          ["seven_day", row.obs_7d],
          ["seven_day_fable", row.obs_7d_oi],
        ] as const) {
          if (observed == null) continue;
          const reading: WindowReading = {
            account,
            windowId,
            observedAt: Math.round(row.ts * 1000),
            usedPercent: Math.round(Math.min(Math.max(observed, 0), 1) * 100),
            resetsAt: row.reset_7d == null ? null : roundToMinute(row.reset_7d * 1000),
          };
          const key = `${account}\u0000${windowId}`;
          if (!isNewReading(last.get(key), reading)) continue;
          last.set(key, reading);
          fresh.push(reading);
        }
      }
      yield fresh;
    }
  } finally {
    database.close();
  }
}
