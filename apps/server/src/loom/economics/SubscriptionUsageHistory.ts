/**
 * Where the pooled Claude accounts stand (`plans/subscription-usage-forecast/plan.mdx` §2, §5):
 * records each account's weekly windows from the poll `UsageLimitSources` already runs, seeded once
 * from the proxy's log, and compares now with the same moment in earlier weeks for
 * `mcp__t3-code__subscription_usage`.
 */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { UsageLimitSourceSnapshot } from "@t3tools/contracts/providerUsageLimits";
import * as Arr from "effect/Array";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";
import * as SqlClient from "effect/sql/SqlClient";
// oxlint-disable effecttsgo/node-builtin-import -- the seed checks for another program's file.
import * as NodeFS from "node:fs";

import { UsageLimitSources } from "../../usage/UsageLimitSources.ts";
import { DEFAULT_ROUTER_LOG, routerLogReadings } from "./routerLogSeed.ts";
import {
  isNewReading,
  renderReading,
  roundToMinute,
  type UsageStanding,
  WEEK_MS,
  WEEKLY_WINDOWS,
  weeklyStanding,
  type WindowReading,
} from "./usageReading.ts";

export interface SubscriptionUsageHistoryShape {
  /** Where the pooled Claude accounts stand now. Null when this server reads no proxy pool. */
  readonly standing: Effect.Effect<UsageStanding | null>;
  /** The text an agent reads, with what the thread's scripts drew, recorded against the thread. */
  readonly readingFor: (threadId: ThreadId) => Effect.Effect<string>;
}

export class SubscriptionUsageHistory extends Context.Service<
  SubscriptionUsageHistory,
  SubscriptionUsageHistoryShape
>()("t3/loom/economics/SubscriptionUsageHistory") {}

const encodeAsked = Schema.encodeEffect(
  Schema.fromJsonString(Schema.Array(Schema.Tuple([Schema.String, Schema.String, Schema.String]))),
);
const POOL_FALLBACK_MS = 8 * 24 * 60 * 60_000;
const key = (account: string, windowId: string) => `${account}\u0000${windowId}`;
const iso = (ms: number) => DateTime.formatIso(DateTime.makeUnsafe(ms));

/** The Claude accounts of the proxy sources, by email; null when no proxy source is configured. */
const claudeAccounts = (sources: ReadonlyArray<UsageLimitSourceSnapshot>) =>
  sources.some((source) => source.kind === "cliproxy")
    ? sources
        .filter((source) => source.kind === "cliproxy")
        .flatMap((source) => source.accounts)
        .filter((account) => account.driver === "claudeAgent" && account.email !== undefined)
    : null;

/** The weekly windows each readable account reports, as rows. */
const weeklyReadings = (accounts: NonNullable<ReturnType<typeof claudeAccounts>>) =>
  accounts.flatMap((account) =>
    account.usageLimits.unavailable
      ? []
      : account.usageLimits.windows.flatMap((window) =>
          WEEKLY_WINDOWS.some(({ windowId }) => windowId === window.id)
            ? [
                {
                  account: account.email!,
                  windowId: window.id,
                  observedAt: Date.parse(account.usageLimits.checkedAt),
                  usedPercent: Math.round(window.usedPercent),
                  resetsAt: window.resetsAt ? roundToMinute(Date.parse(window.resetsAt)) : null,
                } satisfies WindowReading,
              ]
            : [],
        ),
  );

interface ReadingRow {
  readonly account: string;
  readonly windowId: string;
  readonly observedAt: string;
  readonly usedPercent: number;
  readonly resetsAt: string | null;
}
const fromRow = (row: ReadingRow): WindowReading => ({
  account: row.account,
  windowId: row.windowId,
  observedAt: Date.parse(row.observedAt),
  usedPercent: row.usedPercent,
  resetsAt: row.resetsAt === null ? null : Date.parse(row.resetsAt),
});

export const make = Effect.fn("SubscriptionUsageHistory.make")(function* (routerLogPath: string) {
  const sql = yield* SqlClient.SqlClient;
  const sources = yield* UsageLimitSources;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const writeLock = yield* Semaphore.make(1);

  const last = new Map(
    (yield* sql<ReadingRow>`
        SELECT account, window_id AS "windowId", max(observed_at) AS "observedAt",
          used_percent AS "usedPercent", resets_at AS "resetsAt"
        FROM loom_usage_window_readings GROUP BY account, window_id`.pipe(Effect.orDie)).map(
      (row) => [key(row.account, row.windowId), fromRow(row)],
    ),
  );
  let seedPending = last.size === 0;

  const insert = (readings: ReadonlyArray<WindowReading>) => {
    const rows = readings.map((reading) => ({
      account: reading.account,
      window_id: reading.windowId,
      observed_at: iso(reading.observedAt),
      used_percent: reading.usedPercent,
      resets_at: reading.resetsAt === null ? null : iso(reading.resetsAt),
    }));
    return Arr.isArrayNonEmpty(rows)
      ? sql`INSERT OR IGNORE INTO loom_usage_window_readings ${sql.insert(rows)}`.pipe(Effect.orDie)
      : Effect.void;
  };

  /** Section 2's seed: the proxy's log, a day at a time, for the listed accounts it names. */
  const seed = Effect.fn("SubscriptionUsageHistory.seed")(function* (
    emails: ReadonlyArray<string>,
  ) {
    if (!NodeFS.existsSync(routerLogPath)) {
      yield* Effect.logInfo("subscription usage: no proxy log to seed from", {
        path: routerLogPath,
      });
      return;
    }
    const days = routerLogReadings(routerLogPath, (seat) =>
      emails.find((email) => email.split("@")[0] === seat),
    );
    let rows = 0;
    while (true) {
      const step = yield* Effect.sync(() => days.next());
      if (step.done) break;
      yield* insert(step.value);
      for (const reading of step.value) last.set(key(reading.account, reading.windowId), reading);
      rows += step.value.length;
      yield* Effect.yieldNow;
    }
    yield* Effect.logInfo("subscription usage: seeded from the proxy log", {
      path: routerLogPath,
      rows,
    });
  });

  /** Writes the weekly readings that pass the change rule, seeding first when the record is empty. */
  const record = Effect.fn("SubscriptionUsageHistory.record")(function* (
    snapshots: ReadonlyArray<UsageLimitSourceSnapshot>,
  ) {
    const listed = claudeAccounts(snapshots) ?? [];
    if (listed.length === 0) return;
    // Every listed account, read or not, so one unread at boot keeps its history.
    if (seedPending) {
      seedPending = false;
      yield* seed([...new Set(listed.map((account) => account.email!))]).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("subscription usage: seed from the proxy log failed", { cause }),
        ),
      );
    }
    const fresh = weeklyReadings(listed).filter((reading) => {
      const previous = last.get(key(reading.account, reading.windowId));
      return (
        (previous === undefined || reading.observedAt > previous.observedAt) &&
        isNewReading(previous, reading)
      );
    });
    yield* insert(fresh);
    for (const reading of fresh) last.set(key(reading.account, reading.windowId), reading);
  }, writeLock.withPermits(1));

  yield* sources.streamChanges.pipe(Stream.runForEach(record), Effect.forkScoped);

  const standing = Effect.gen(function* () {
    const snapshots = yield* sources.current;
    const listed = claudeAccounts(snapshots);
    if (listed === null) return null;
    yield* record(snapshots);
    const at = yield* Clock.currentTimeMillis;
    const accounts =
      listed.length > 0
        ? [...new Set(listed.map((account) => account.email!))]
        : (yield* sql<{ readonly account: string }>`
              SELECT DISTINCT account FROM loom_usage_window_readings
              WHERE observed_at >= ${iso(at - POOL_FALLBACK_MS)}`.pipe(Effect.orDie)).map(
            (row) => row.account,
          );
    if (accounts.length === 0) return null;
    const moments = Array.from({ length: 13 }, (_, weeks) => at - weeks * WEEK_MS);
    const asked = accounts.flatMap((account) =>
      WEEKLY_WINDOWS.flatMap(({ windowId }) =>
        moments.map((moment) => [account, windowId, iso(moment)] as const),
      ),
    );
    const found = new Map(
      (yield* sql<ReadingRow & { readonly at: string }>`
          WITH asked AS (
            SELECT value ->> 0 AS account, value ->> 1 AS window_id, value ->> 2 AS at
            FROM json_each(${yield* encodeAsked(asked).pipe(Effect.orDie)}))
          SELECT asked.at, r.account, r.window_id AS "windowId", r.observed_at AS "observedAt",
            r.used_percent AS "usedPercent", r.resets_at AS "resetsAt"
          FROM asked JOIN loom_usage_window_readings r
            ON r.account = asked.account AND r.window_id = asked.window_id
            AND r.observed_at = (SELECT max(observed_at) FROM loom_usage_window_readings x
              WHERE x.account = asked.account AND x.window_id = asked.window_id
                AND x.observed_at <= asked.at)`.pipe(Effect.orDie)).map((row) => [
        `${key(row.account, row.windowId)}\u0000${row.at}`,
        fromRow(row),
      ]),
    );
    const fiveHours = listed
      .filter((account) => !account.usageLimits.unavailable)
      .map((account) => {
        const window = account.usageLimits.windows.find((entry) => entry.id === "five_hour");
        const resetsAt = window?.resetsAt ? Date.parse(window.resetsAt) : null;
        return window === undefined || resetsAt === null || resetsAt <= at
          ? { usedPercent: 0, resetsAt: null }
          : { usedPercent: window.usedPercent, resetsAt };
      });
    return {
      at,
      timeZone,
      accounts,
      fiveHour:
        fiveHours.length === 0
          ? null
          : {
              usedPercent:
                fiveHours.reduce((sum, entry) => sum + entry.usedPercent, 0) / fiveHours.length,
              accountsRead: fiveHours.length,
              resets: fiveHours.flatMap((entry) =>
                entry.resetsAt === null ? [] : [entry.resetsAt],
              ),
            },
      weekly: weeklyStanding(
        (account, windowId, moment) => found.get(`${key(account, windowId)}\u0000${iso(moment)}`),
        accounts,
        WEEKLY_WINDOWS,
        at,
      ),
    } satisfies UsageStanding;
  });

  return {
    standing: standing.pipe(Effect.withSpan("SubscriptionUsageHistory.standing")),
    readingFor: Effect.fn("SubscriptionUsageHistory.readingFor")(function* (threadId) {
      const now = yield* standing;
      const [scripts] = yield* sql<{ readonly costUsd: number; readonly since: string }>`
        SELECT total(cost_usd) AS "costUsd", MIN(occurred_at) AS since FROM loom_off_turn_usage
        WHERE thread_id = ${threadId} AND kind = 'script'`.pipe(Effect.orDie);
      const reading = renderReading(
        now !== null && scripts !== undefined && scripts.costUsd > 0
          ? {
              ...now,
              scripts: {
                costUsd: scripts.costUsd,
                since: DateTime.toEpochMillis(DateTime.makeUnsafe(scripts.since)),
              },
            }
          : now,
      );
      yield* sql`INSERT INTO loom_usage_readings_given ${sql.insert({
        thread_id: threadId,
        given_at: iso(yield* Clock.currentTimeMillis),
        reading,
      })}`.pipe(Effect.orDie);
      return reading;
    }),
  } satisfies SubscriptionUsageHistoryShape;
});

export const layer = (routerLogPath = DEFAULT_ROUTER_LOG) =>
  Layer.effect(SubscriptionUsageHistory, make(routerLogPath));
