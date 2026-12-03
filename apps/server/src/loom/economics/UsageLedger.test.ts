/**
 * The usage ledger on the real orchestrator: terminal provider turns become `loom_usage_ledger` rows,
 * a replay adds nothing, a live turn update adds no row (its cost still counts in `threadSpend`),
 * and the spend queries sum and rank, a thread's script calls counted once beside its turns.
 */
import { assert, it } from "@effect/vitest";
import {
  EventId,
  type IsoDateTime,
  type OrchestrationV2DomainEvent,
  ProviderInstanceId,
  type ThreadId,
  ThreadId as ThreadIdSchema,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as SqlClient from "effect/sql/SqlClient";

import * as EventSink from "../../orchestration-v2/EventSink.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import {
  LoomOrchestratorTestLayer,
  seedRunningRun,
  seededRunIds,
  seedThread,
  writeEvents,
} from "../testkit/loomOrchestratorLayer.ts";
import { LoomUsageLedger, layer as LoomUsageLedgerLayer } from "./LoomUsageLedger.ts";
import { ledgerCursor, recordTerminalTurns } from "./UsageLedgerReactor.ts";

/** Runs the reactor's pipeline over every stored event after `afterSequence`, up to `lastId`. */
const react = (afterSequence: number, lastId: EventId) =>
  Effect.gen(function* () {
    const sink = yield* EventSink.EventSinkV2;
    yield* recordTerminalTurns(
      sink.stream({ afterSequence }).pipe(
        Stream.map((stored) => stored.event),
        Stream.takeUntil((event) => event.id === lastId),
      ),
    );
  });

/**
 * A thread with one seeded run, its turn then updated to `status` with this turn's usage.
 * `liveCostUsd` first reports a running turn's live cost; `omit` drops a usage slot from the end;
 * `again` ends the same thread's turn a second time instead of seeding one.
 */
const turnEnds = Effect.fn("test.turnEnds")(function* (input: {
  readonly threadId: ThreadId;
  readonly status: "running" | "completed" | "failed" | "interrupted" | "cancelled";
  readonly model?: string;
  readonly costUsd?: number;
  readonly liveCostUsd?: number;
  readonly omit?: "tokenUsage" | "turnTokenUsage";
  readonly again?: true;
}) {
  if (input.again === undefined) yield* seedThread({ threadId: input.threadId });
  const ids =
    input.again === undefined
      ? yield* seedRunningRun({ threadId: input.threadId })
      : seededRunIds(input.threadId, 1);
  const projection = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(
    input.threadId,
  );
  const run = projection.runs.find((entry) => entry.id === ids.runId)!;
  const turn = projection.providerTurns.find((entry) => entry.id === ids.providerTurnId)!;
  const occurredAt = yield* DateTime.now;
  const id = EventId.make(`test:turn-${input.status}:${input.threadId}${input.again ?? ""}`);
  const tokenUsage = (costUsd: number | undefined) => ({
    usedTokens: 5_000,
    maxTokens: 200_000,
    // Session-wide totals, as pi reports them: never read by the ledger.
    inputTokens: 99_999,
    outputTokens: 99_999,
    ...(costUsd === undefined ? {} : { costUsd }),
    updatedAt: DateTime.formatIso(occurredAt),
  });
  const base = {
    type: "provider-turn.updated",
    threadId: input.threadId,
    runId: ids.runId,
    nodeId: ids.nodeId,
    providerInstanceId: ProviderInstanceId.make("codex"),
    occurredAt,
  } as const;
  const events: Array<OrchestrationV2DomainEvent> = [
    ...(input.liveCostUsd === undefined
      ? []
      : [
          {
            ...base,
            id: EventId.make(`test:turn-live:${input.threadId}`),
            payload: { ...turn, tokenUsage: tokenUsage(input.liveCostUsd) },
          },
        ]),
    {
      ...base,
      id,
      payload: {
        ...turn,
        status: input.status,
        completedAt: input.status === "running" ? null : occurredAt,
        ...(input.omit === "tokenUsage" ? {} : { tokenUsage: tokenUsage(input.costUsd) }),
        ...(input.omit === "turnTokenUsage"
          ? {}
          : {
              turnTokenUsage: {
                usageScope: "main_agent",
                usageStatus: input.status === "completed" ? "complete" : "partial",
                inputTokens: 1_000,
                cachedInputTokens: 600,
                cacheCreationTokens: 80,
                outputTokens: 40,
                hasSubagents: false,
              },
            }),
      },
    },
  ];
  if (input.model !== undefined)
    events.unshift({
      id: EventId.make(`test:run-model:${input.threadId}`),
      type: "run.updated",
      threadId: input.threadId,
      runId: ids.runId,
      occurredAt,
      payload: { ...run, modelSelection: { ...run.modelSelection, model: input.model } },
    });
  yield* writeEvents(events);
  return { ...ids, eventId: id };
});

const ledgerRows = Effect.gen(function* () {
  return yield* (yield* SqlClient.SqlClient)`
    SELECT event_id, thread_id, run_id, provider_turn_id, provider_instance_id, provider_id,
      requested_model, input_tokens, cache_read_tokens, cache_write_tokens, output_tokens, cost_usd
    FROM loom_usage_ledger ORDER BY event_id`;
});

it.layer(Layer.provideMerge(LoomUsageLedgerLayer, LoomOrchestratorTestLayer))(
  "Loom usage ledger",
  (it) => {
    it.effect("writes one row per terminal provider turn and answers seam 11's queries", () =>
      Effect.gen(function* () {
        const sink = yield* EventSink.EventSinkV2;
        const start = yield* sink.latestSequence();
        const opus = ThreadIdSchema.make("ledger-opus");
        const bare = ThreadIdSchema.make("ledger-bare");
        const live = ThreadIdSchema.make("ledger-live");
        const completed = yield* turnEnds({
          threadId: opus,
          status: "completed",
          model: "cliproxy/claude-opus-5-5",
          costUsd: 0.5,
        });
        // A failed turn pi priced at nothing carries no costUsd.
        const failed = yield* turnEnds({ threadId: bare, status: "failed" });
        const running = yield* turnEnds({ threadId: live, status: "running", costUsd: 9 });

        yield* react(start, running.eventId);
        const expected = [
          {
            event_id: completed.eventId,
            thread_id: opus,
            run_id: completed.runId,
            provider_turn_id: completed.providerTurnId,
            provider_instance_id: "codex",
            provider_id: "cliproxy",
            requested_model: "claude-opus-5-5",
            input_tokens: 320,
            cache_read_tokens: 600,
            cache_write_tokens: 80,
            output_tokens: 40,
            cost_usd: 0.5,
          },
          {
            event_id: failed.eventId,
            thread_id: bare,
            run_id: failed.runId,
            provider_turn_id: failed.providerTurnId,
            provider_instance_id: "codex",
            provider_id: null,
            requested_model: "gpt-5.4",
            input_tokens: 320,
            cache_read_tokens: 600,
            cache_write_tokens: 80,
            output_tokens: 40,
            cost_usd: 0,
          },
        ].toSorted((a, b) => a.event_id.localeCompare(b.event_id));
        assert.deepEqual(yield* ledgerRows, expected);

        // A replay of the same events adds nothing.
        yield* react(start, running.eventId);
        assert.lengthOf(yield* ledgerRows, 2);

        // A V1 row carried over by migration 1049 (no run, no provider turn) counts too.
        yield* (yield* SqlClient.SqlClient)`
          INSERT INTO loom_usage_ledger (event_id, thread_id, input_tokens, cache_read_tokens,
            cache_write_tokens, output_tokens, cost_usd, created_at)
          VALUES ('v1-row', ${bare}, 10, 1, 2, 5, 0.25, '1969-12-31T00:00:00.000Z')`;

        const ledger = yield* LoomUsageLedger;
        const spend = yield* ledger.threadSpend([opus, bare, live]);
        assert.deepEqual(spend.get(opus), {
          costUsd: 0.5,
          inputTokens: 320,
          outputTokens: 40,
          cachedTokens: 680,
          scriptCostUsd: 0,
        });
        assert.deepEqual(spend.get(bare), {
          costUsd: 0.25,
          inputTokens: 330,
          outputTokens: 45,
          cachedTokens: 683,
          scriptCostUsd: 0,
        });
        // A running turn has no ledger row yet: its live cost counts, and a
        // ledgered turn's own live cost (opus) is not counted twice.
        assert.deepEqual(spend.get(live), {
          costUsd: 9,
          inputTokens: 0,
          outputTokens: 0,
          cachedTokens: 0,
          scriptCostUsd: 0,
        });
        assert.equal((yield* ledger.threadSpend([])).size, 0);

        // A thread's script calls add to its one ledgered turn once; calls tied to no thread
        // (a script run from a plain terminal, an untagged caller) count against no thread.
        const scripted = ThreadIdSchema.make("ledger-scripted");
        const scriptedTurn = yield* turnEnds({
          threadId: scripted,
          status: "completed",
          costUsd: 1,
        });
        yield* react(start, scriptedTurn.eventId);
        yield* (yield* SqlClient.SqlClient)`
          INSERT INTO loom_off_turn_usage (id, kind, thread_id, occurred_at, input_tokens,
            cache_read_tokens, cache_write_tokens, cache_write_1h_tokens, output_tokens, cost_usd)
          VALUES
            ('proxy:a', 'script', ${scripted}, '2026-12-02T03:00:00.000Z', 10, 100, 20, 5, 7, 2),
            ('proxy:b', 'script', ${scripted}, '1969-12-31T00:00:00.000Z', 10, 100, 20, 5, 7, 0.5),
            ('proxy:c', 'script', NULL, '2026-12-02T03:02:00.000Z', 1, 1, 1, 0, 1, 50),
            ('proxy:d', 'unknown', NULL, '2026-12-02T03:03:00.000Z', 1, 1, 1, 0, 1, 50)`;
        assert.deepEqual((yield* ledger.threadSpend([scripted])).get(scripted), {
          costUsd: 3.5,
          inputTokens: 340,
          outputTokens: 54,
          cachedTokens: 920,
          scriptCostUsd: 2.5,
        });

        const epoch = "1969-01-01T00:00:00.000Z" as IsoDateTime;
        assert.deepEqual(
          (yield* ledger.topSpend(10, epoch)).map((row) => [row.threadId, row.costUsd]),
          [
            [scripted, 3.5],
            [opus, 0.5],
            [bare, 0.25],
          ],
        );
        assert.deepEqual(
          (yield* ledger.topSpend(1, epoch)).map((row) => row.threadId),
          [scripted],
        );
        // `since` drops the older V1 row and the older script call.
        const today = DateTime.formatIso(yield* DateTime.now) as IsoDateTime;
        assert.deepEqual(
          (yield* ledger.topSpend(10, today)).map((row) => [row.threadId, row.costUsd]),
          [
            [scripted, 3],
            [opus, 0.5],
            [bare, 0],
          ],
        );
      }),
    );

    it.effect("records turns ended by pi's exit or a shutdown at the cost pi reported", () =>
      Effect.gen(function* () {
        const sink = yield* EventSink.EventSinkV2;
        const start = yield* sink.latestSequence();
        const exited = ThreadIdSchema.make("ledger-exited");
        const cut = ThreadIdSchema.make("ledger-cut");
        const unpriced = ThreadIdSchema.make("ledger-cut-unpriced");
        // Pi's process exited: tokens, but no terminal `tokenUsage`; its live cost stands.
        const exit = yield* turnEnds({
          threadId: exited,
          status: "interrupted",
          liveCostUsd: 3,
          omit: "tokenUsage",
        });
        // Cut at shutdown: the projected turn, live cost and all, with no turn tokens.
        const cancelled = yield* turnEnds({
          threadId: cut,
          status: "cancelled",
          costUsd: 2,
          omit: "turnTokenUsage",
        });
        const nothing = yield* turnEnds({
          threadId: unpriced,
          status: "cancelled",
          omit: "turnTokenUsage",
        });

        yield* react(start, nothing.eventId);
        const rows = (yield* ledgerRows).filter((row) =>
          [exited, cut, unpriced].includes(row["thread_id"] as ThreadId),
        );
        assert.deepEqual(
          rows.map((row) => [
            row["provider_turn_id"],
            row["input_tokens"],
            row["output_tokens"],
            row["cost_usd"],
          ]),
          [
            [exit.providerTurnId, 320, 40, 3],
            [cancelled.providerTurnId, 0, 0, 2],
          ].toSorted((a, b) => String(a[0]).localeCompare(String(b[0]))),
        );

        const ledger = yield* LoomUsageLedger;
        const spend = yield* ledger.threadSpend([exited, cut, unpriced]);
        assert.deepEqual(
          [spend.get(exited)?.costUsd, spend.get(cut)?.costUsd, spend.get(unpriced)],
          [3, 2, undefined],
        );
        const top = yield* ledger.topSpend(10, "1969-01-01T00:00:00.000Z" as IsoDateTime);
        assert.includeDeepMembers(
          top.map((row) => [row.threadId, row.costUsd]),
          [
            [exited, 3],
            [cut, 2],
          ],
        );
      }),
    );

    it.effect("resumes after its newest row, so turns ended while it was not listening count", () =>
      Effect.gen(function* () {
        const start = yield* (yield* EventSink.EventSinkV2).latestSequence();
        const before = ThreadIdSchema.make("ledger-before-restart");
        const restarted = ThreadIdSchema.make("ledger-cut-at-boot");
        const recorded = yield* turnEnds({ threadId: before, status: "completed", costUsd: 1 });
        yield* react(start, recorded.eventId);
        // Boot recovery cancels a turn before the reactor subscribes.
        const cut = yield* turnEnds({
          threadId: restarted,
          status: "cancelled",
          costUsd: 4,
          omit: "turnTokenUsage",
        });
        yield* react(yield* ledgerCursor, cut.eventId);
        const spend = yield* (yield* LoomUsageLedger).threadSpend([before, restarted]);
        assert.deepEqual([spend.get(before)?.costUsd, spend.get(restarted)?.costUsd], [1, 4]);
      }),
    );

    it.effect("fills a Force-stopped turn's row with the tokens pi reports later", () =>
      Effect.gen(function* () {
        const sink = yield* EventSink.EventSinkV2;
        const start = yield* sink.latestSequence();
        const forced = ThreadIdSchema.make("ledger-force-stopped");
        // Force stop closes the turn at its live cost, without its tokens.
        yield* turnEnds({
          threadId: forced,
          status: "interrupted",
          costUsd: 2,
          omit: "turnTokenUsage",
        });
        const late = yield* turnEnds({
          threadId: forced,
          status: "interrupted",
          costUsd: 1.5,
          again: true,
        });
        yield* react(start, late.eventId);
        // A replay neither adds a row nor changes this one.
        yield* react(start, late.eventId);
        const rows = (yield* ledgerRows).filter((row) => row["thread_id"] === forced);
        assert.deepEqual(
          rows.map((row) => [row["input_tokens"], row["output_tokens"], row["cost_usd"]]),
          [[320, 40, 2]],
        );
      }),
    );
  },
);
