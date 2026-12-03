// @effect-diagnostics globalConsole:off globalDate:off - standalone check run against the proxy log.
/**
 * The `subscription_usage` reading as of a past moment, straight from the proxy's log with the
 * shipped functions and no server: `node scripts/usage-reading-as-of.ts --as-of <ISO time> [--log <path>]`.
 * The 5-hour row reads as not read, since nothing keeps 5-hour history.
 */
import * as NodeUtil from "node:util";

import { DEFAULT_ROUTER_LOG, routerLogReadings } from "../src/loom/economics/routerLogSeed.ts";
import {
  renderReading,
  WEEKLY_WINDOWS,
  weeklyStanding,
  type WindowReading,
} from "../src/loom/economics/usageReading.ts";

const { values } = NodeUtil.parseArgs({
  options: { "as-of": { type: "string" }, log: { type: "string" } },
});
const at = Date.parse(values["as-of"] ?? "");
if (!Number.isFinite(at)) throw new Error("--as-of <ISO time> is required");

const series = new Map<string, Array<WindowReading>>();
for (const day of routerLogReadings(values.log ?? DEFAULT_ROUTER_LOG, (seat) => seat)) {
  for (const reading of day) {
    const key = `${reading.account}\u0000${reading.windowId}`;
    series.set(key, [...(series.get(key) ?? []), reading]);
  }
}
const accounts = [...new Set([...series.values()].flatMap((rows) => rows[0]!.account))].toSorted();
const lastAtOrBefore = (account: string, windowId: string, moment: number) =>
  series.get(`${account}\u0000${windowId}`)?.findLast((reading) => reading.observedAt <= moment);

console.log(
  renderReading({
    at,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    accounts,
    fiveHour: null,
    weekly: weeklyStanding(lastAtOrBefore, accounts, WEEKLY_WINDOWS, at),
  }),
);
