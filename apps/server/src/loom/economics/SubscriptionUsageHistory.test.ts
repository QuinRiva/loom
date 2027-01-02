// oxlint-disable effecttsgo/node-builtin-import -- writes a fixture proxy log.
/**
 * The record behind `subscription_usage`: the change rule decides what is written, a handed-out
 * reading is kept with its thread and names its scripts' draw above zero, and the proxy's log seeds
 * an empty record once.
 */
import { assert, it } from "@effect/vitest";
import { ThreadId } from "@t3tools/contracts/baseSchemas";
import { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import type { UsageLimitSourceSnapshot } from "@t3tools/contracts/providerUsageLimits";
import { UsageLimitSourceId } from "@t3tools/contracts/usageLimitSourceId";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as SqlClient from "effect/sql/SqlClient";
import * as TestClock from "effect/testing/TestClock";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeSqlite from "node:sqlite";

import * as SqlitePersistence from "../../persistence/Sqlite.ts";
import { UsageLimitSources } from "../../usage/UsageLimitSources.ts";
import { make } from "./SubscriptionUsageHistory.ts";

const NOW = Date.parse("2026-12-03T00:00:00.000Z");
const HOUR = 60 * 60_000;
const iso = (ms: number) => DateTime.formatIso(DateTime.makeUnsafe(ms));

const hub = (
  checkedAt: number,
  weekly: { readonly used: number; readonly resetsAt: number },
): UsageLimitSourceSnapshot => ({
  id: UsageLimitSourceId.make("hub"),
  kind: "cliproxy",
  label: "hub",
  checkedAt: iso(checkedAt),
  accounts: [
    {
      id: "account-a",
      driver: ProviderDriverKind.make("claudeAgent"),
      email: "a@example.com",
      usageLimits: {
        checkedAt: iso(checkedAt),
        windows: [
          {
            id: "five_hour",
            kind: "session",
            label: "Session",
            usedPercent: 10,
            resetsAt: iso(NOW + HOUR),
          },
          {
            id: "seven_day",
            kind: "weekly",
            label: "Weekly",
            usedPercent: weekly.used,
            resetsAt: iso(weekly.resetsAt),
          },
          // Ruling: only seven_day and seven_day_fable are kept; another scoped id is not.
          {
            id: "seven_day_opus",
            kind: "weekly",
            label: "Weekly · Opus",
            usedPercent: 5,
            resetsAt: iso(weekly.resetsAt),
          },
        ],
      },
    },
  ],
});

const withSources = (snapshots: Ref.Ref<ReadonlyArray<UsageLimitSourceSnapshot>>) =>
  Layer.mock(UsageLimitSources)({ current: Ref.get(snapshots), streamChanges: Stream.empty });

const rows = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  return yield* sql<{
    account: string;
    window_id: string;
    observed_at: string;
    used_percent: number;
  }>`
    SELECT account, window_id, observed_at, used_percent FROM loom_usage_window_readings
    ORDER BY window_id, observed_at`;
});

const noLog = NodePath.join(NodeOS.tmpdir(), "no-such-router-log.sqlite");

it.effect(
  "writes a reading only when its figure or reset changes, and records each one handed out",
  () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(NOW);
      const snapshots = yield* Ref.make<ReadonlyArray<UsageLimitSourceSnapshot>>([
        hub(NOW - 2 * HOUR, { used: 40, resetsAt: NOW + 3 * 24 * HOUR }),
      ]);
      yield* Effect.gen(function* () {
        const history = yield* make(noLog);
        yield* history.standing;
        // The same reading again, then one whose reset jitters by a second.
        yield* history.standing;
        yield* Ref.set(snapshots, [
          hub(NOW - HOUR, { used: 40, resetsAt: NOW + 3 * 24 * HOUR + 1_000 }),
        ]);
        yield* history.standing;
        assert.deepEqual(yield* rows, [
          {
            account: "a@example.com",
            window_id: "seven_day",
            observed_at: iso(NOW - 2 * HOUR),
            used_percent: 40,
          },
        ]);
        yield* Ref.set(snapshots, [
          hub(NOW - HOUR / 2, { used: 41, resetsAt: NOW + 3 * 24 * HOUR }),
        ]);
        const reading = yield* history.readingFor(ThreadId.make("thread-usage"));
        assert.lengthOf(yield* rows, 2);
        assert.include(reading, "  Weekly         41%   none recorded yet");
        const sql = yield* SqlClient.SqlClient;
        assert.deepEqual(
          yield* sql`SELECT thread_id, given_at, reading FROM loom_usage_readings_given`,
          [{ thread_id: "thread-usage", given_at: iso(NOW), reading }],
        );
        assert.notInclude(reading, "Scripts run from this thread");
        // The scripts line: what the thread's own script calls drew, never a zero.
        yield* sql`
          INSERT INTO loom_off_turn_usage (id, kind, thread_id, occurred_at, input_tokens,
            cache_read_tokens, cache_write_tokens, cache_write_1h_tokens, output_tokens, cost_usd)
          VALUES
            ('s1', 'script', 'thread-usage', ${iso(NOW - 3 * HOUR)}, 0, 0, 0, 0, 0, 2.5),
            ('s2', 'script', 'thread-usage', ${iso(NOW - HOUR)}, 0, 0, 0, 0, 0, 1.25),
            ('s3', 'unknown', 'thread-usage', ${iso(NOW - HOUR)}, 0, 0, 0, 0, 0, 50),
            ('s4', 'script', 'thread-free', ${iso(NOW - HOUR)}, 0, 0, 0, 0, 0, 0)`;
        assert.include(
          yield* history.readingFor(ThreadId.make("thread-usage")),
          "\n\nScripts run from this thread have drawn about $3.8 at pi's prices since ",
        );
        assert.notInclude(
          yield* history.readingFor(ThreadId.make("thread-free")),
          "Scripts run from this thread",
        );
      }).pipe(Effect.scoped, Effect.provide(withSources(snapshots)));
    }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
);

it.effect("seeds an empty record from the proxy's log once, for the accounts it lists", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(NOW);
    const directory = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "router-log-"));
    const logPath = NodePath.join(directory, "router.sqlite");
    const log = new NodeSqlite.DatabaseSync(logPath);
    log.exec(
      "CREATE TABLE ticks (ts REAL, seat TEXT, trigger TEXT, obs_7d REAL, obs_7d_oi REAL, reset_7d REAL)",
    );
    const tick = log.prepare("INSERT INTO ticks VALUES (?, ?, ?, ?, ?, ?)");
    const reset = (NOW + 2 * 24 * HOUR) / 1000;
    const at = (hoursAgo: number) => (NOW - hoursAgo * HOUR) / 1000;
    tick.run(at(30), "a", "tick", 0.2, 0.3, reset);
    tick.run(at(29), "a", "tick", 0.2, 0.3, reset); // unchanged: no row
    tick.run(at(28), "a", "retier:a:rejected", 0.9, 0.9, reset); // not a tick: no row
    tick.run(at(27), "a", "tick", 0.25, 0.3, reset);
    tick.run(at(27), "stranger", "tick", 0.5, 0.5, reset); // no listed account: skipped
    tick.run(at(26), "b", "tick", 0.4, null, reset); // listed but unread at boot: still seeded
    log.close();

    const listed = hub(NOW - HOUR, { used: 25, resetsAt: reset * 1000 });
    const snapshots = yield* Ref.make<ReadonlyArray<UsageLimitSourceSnapshot>>([
      {
        ...listed,
        accounts: [
          ...listed.accounts,
          {
            id: "account-b",
            driver: ProviderDriverKind.make("claudeAgent"),
            email: "b@example.com",
            usageLimits: {
              checkedAt: iso(NOW - HOUR),
              windows: [],
              unavailable: { reason: "probeFailed" },
            },
          },
        ],
      },
    ]);
    const run = make(logPath).pipe(
      Effect.flatMap((history) => history.standing),
      Effect.scoped,
      Effect.provide(withSources(snapshots)),
    );
    yield* run;
    const seeded = [
      {
        account: "a@example.com",
        window_id: "seven_day",
        observed_at: iso(at(30) * 1000),
        used_percent: 20,
      },
      {
        account: "a@example.com",
        window_id: "seven_day",
        observed_at: iso(at(27) * 1000),
        used_percent: 25,
      },
      {
        account: "b@example.com",
        window_id: "seven_day",
        observed_at: iso(at(26) * 1000),
        used_percent: 40,
      },
      {
        account: "a@example.com",
        window_id: "seven_day_fable",
        observed_at: iso(at(30) * 1000),
        used_percent: 30,
      },
    ];
    assert.deepEqual(yield* rows, seeded);

    // A restart over a record that is no longer empty reads the log no more.
    const again = new NodeSqlite.DatabaseSync(logPath);
    again
      .prepare("INSERT INTO ticks VALUES (?, ?, ?, ?, ?, ?)")
      .run(at(26), "a", "tick", 0.6, 0.6, reset);
    again.close();
    yield* run;
    assert.deepEqual(yield* rows, seeded);
    NodeFS.rmSync(directory, { recursive: true, force: true });
  }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
);
