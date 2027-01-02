/**
 * The reroute sweep on the real orchestrator: failover reroute, move-back, no-reset resume, and
 * upstream's limit-resume on a cancelled Loom thread as a no-op. The testkit's `codex` instance
 * stands in for pi: the fake registry reports driver `pi` with a two-vendor catalogue.
 */
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import {
  CommandId,
  EventId,
  ThreadId,
  TurnItemId,
  type IsoDateTime,
} from "@t3tools/contracts/baseSchemas";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as TestClock from "effect/testing/TestClock";

import * as ServerConfig from "../../config.ts";
import { CommandReceiptStoreV2 } from "../../orchestration-v2/CommandReceiptStore.ts";
import * as EventSink from "../../orchestration-v2/EventSink.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import { limitRecoveryCommand } from "../../orchestration-v2/usageLimitRecovery.ts";
import {
  ProviderHealthRegistry,
  ProviderHealthRegistryLive,
} from "../../provider/ProviderHealthRegistry.ts";
import { ProviderRegistry } from "../../provider/ProviderRegistry.ts";
import * as ServerSettings from "../../serverSettings.ts";
import {
  dispatch,
  LoomOrchestratorTestLayer,
  seededRunIds,
  seedRunningRun,
  seedThread,
  spawnChild,
} from "../testkit/loomOrchestratorLayer.ts";
import { LoomPiAdapterHooks } from "@t3tools/provider-pi/server/loom";
import { LoomProviderHealthLive } from "../serverLayers.ts";
import { restoreRerouteMarks, runRerouteSweepPass } from "./RerouteSweep.ts";
import { insertReroute, listReroutes } from "./rerouteRecord.ts";

const INSTANCE = ProviderInstanceId.make("codex");
const INTENDED: ModelSelection = { instanceId: INSTANCE, model: "openai-codex/gpt-6.1-sol" };
const FALLBACK: ModelSelection = { instanceId: INSTANCE, model: "cliproxy/claude-opus-5-5" };
/** Behind the same proxy as the fallback, so metered under the (pooled) instance. */
const FABLE: ModelSelection = { instanceId: INSTANCE, model: "cliproxy/claude-fable-5-2" };

const FakePiProviders = Layer.mock(ProviderRegistry)({
  getProviders: Effect.succeed([
    {
      instanceId: INSTANCE,
      driver: "pi",
      models: [{ slug: INTENDED.model }, { slug: FALLBACK.model }, { slug: FABLE.model }],
    } as unknown as ServerProvider,
  ]),
});

const pass = runRerouteSweepPass().pipe(
  Effect.provide(
    ServerSettings.layerTest({ providerFailover: { fallbackTarget: FALLBACK.model } }),
  ),
);

/** Each case gets its own health registry. */
const withHealth = <A, E, R>(body: Effect.Effect<A, E, R>) =>
  body.pipe(Effect.provide(ProviderHealthRegistryLive));

const inMs = (ms: number) =>
  Effect.map(DateTime.now, (now) => DateTime.formatIso(DateTime.add(now, { milliseconds: ms })));

/** Marks a model exhausted for an hour (account and scope keyed as the classifier keys them). */
const exhaust = (selection: ModelSelection) =>
  Effect.gen(function* () {
    const scoped = selection.model.startsWith("openai-codex/");
    yield* (yield* ProviderHealthRegistry).markExhausted({
      accountKey: "codex",
      modelScope: scoped ? selection.model.slice("openai-codex/".length) : selection.model,
      until: yield* inMs(3_600_000),
      source: "error",
    });
  });

/** The hub's pooled reading as the poller maps it: its Fable window limits the pooled Fable slug. */
const hubFable = (usedPercent: number) =>
  Effect.gen(function* () {
    yield* (yield* ProviderHealthRegistry).applyUsage({
      providerName: "pi",
      providerInstanceId: INSTANCE,
      accountLabel: "jacob@",
      observedAt: yield* inMs(0),
      windows: [
        {
          kind: "secondary",
          usedPercent,
          resetsAt: yield* inMs(3_600_000),
          windowDurationMins: 10080,
          scope: { displayName: "Fable", modelIds: [FABLE.model] },
        },
      ],
    });
  });

/** A thread on the intended model whose only run failed on a usage limit. */
const seedLimited = Effect.fn("test.seedLimited")(function* (
  threadId: ThreadId,
  resetAt: IsoDateTime | null,
  loomParent?: ThreadId,
  intended: ModelSelection = INTENDED,
) {
  if (loomParent === undefined) yield* seedThread({ threadId });
  else yield* spawnChild({ parentThreadId: loomParent, threadId });
  yield* dispatch({
    type: "thread.model-selection.set",
    commandId: CommandId.make(`test:select:${threadId}`),
    threadId,
    modelSelection: intended,
  });
  const ids = yield* seedRunningRun({ threadId, live: true });
  const projection = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(threadId);
  const run = projection.runs.find((entry) => entry.id === ids.runId)!;
  const now = yield* DateTime.now;
  yield* (yield* EventSink.EventSinkV2).write({
    events: [
      {
        id: EventId.make(`test:limit-error:${threadId}`),
        type: "turn-item.updated",
        threadId,
        occurredAt: now,
        payload: {
          id: TurnItemId.make(`test:limit-error:${threadId}`),
          type: "error",
          threadId,
          runId: run.id,
          nodeId: run.rootNodeId,
          providerThreadId: null,
          providerTurnId: null,
          nativeItemRef: null,
          parentItemId: null,
          ordinal: 2,
          status: "failed",
          title: "Usage limit reached",
          startedAt: now,
          completedAt: now,
          updatedAt: now,
          failure: {
            class: "usage_limit",
            message: "You have hit your ChatGPT usage limit.",
            code: null,
            retryable: null,
            resetAt,
          },
        },
      },
      {
        id: EventId.make(`test:limit-failed:${threadId}`),
        type: "run.updated",
        threadId,
        runId: run.id,
        occurredAt: now,
        payload: { ...run, status: "failed", completedAt: now },
      },
    ],
  });
  return ids;
});

const shellOf = (threadId: ThreadId) =>
  Effect.gen(function* () {
    return (yield* (yield* Orchestrator.OrchestratorV2).getThreadShell(threadId))!;
  });
/** The messages the sweep wrote (`controlMessage()` ids: `message:` + the `server:loom:` command id). */
const sweepMessages = (threadId: ThreadId) =>
  Effect.gen(function* () {
    const projection = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(threadId);
    return projection.messages.filter((message) => message.id.startsWith("message:server:loom:"));
  });

it.layer(Layer.merge(LoomOrchestratorTestLayer, FakePiProviders))("Loom reroute sweep", (it) => {
  it.effect("reroutes a limited thread onto a healthy fallback of another vendor, once", () =>
    withHealth(
      Effect.gen(function* () {
        const threadId = ThreadId.make("reroute-codex");
        yield* exhaust(INTENDED);
        const { runId } = yield* seedLimited(threadId, yield* inMs(3_600_000));
        const sessions = () =>
          Effect.gen(function* () {
            const { providerSessions } =
              yield* (yield* Orchestrator.OrchestratorV2).getThreadRecords(threadId, [
                "providerSessions",
              ]);
            return providerSessions.map((session) => session.id);
          });
        const [live] = yield* sessions();
        yield* pass;
        yield* pass;

        assert.deepEqual((yield* shellOf(threadId)).modelSelection, FALLBACK);
        // The live pi session is detached, so the resume opens a fresh process.
        const detached = yield* (yield* CommandReceiptStoreV2).getByCommandId(
          CommandId.make(`server:loom:reroute:${threadId}:${runId}:detach:${live}`),
        );
        assert.equal(Option.getOrThrow(detached).status, "accepted");
        assert.notInclude(yield* sessions(), live);

        const resumes = yield* sweepMessages(threadId);
        assert.lengthOf(resumes, 1);
        const [resume] = resumes;
        assert.equal(resume!.id, `message:server:loom:reroute:${threadId}:${runId}`);
        assert.equal(resume!.loom?.origin, "control_notice");
        assert.notEqual(resume!.loom?.humanAuthored, true);
        assert.equal(resume!.createdBy, "agent");
        assert.include(resume!.text, FALLBACK.model);

        const row = (yield* listReroutes).find((entry) => entry.threadId === threadId);
        assert.deepEqual(row?.intendedSelection, INTENDED);
        assert.deepEqual(row?.reroutedSelection, FALLBACK);
      }),
    ),
  );

  it.effect("reroutes a Fable thread on the hub's spent Fable allowance to Opus, and back", () =>
    withHealth(
      Effect.gen(function* () {
        const threadId = ThreadId.make("reroute-fable");
        yield* hubFable(100);
        const { runId } = yield* seedLimited(threadId, yield* inMs(3_600_000), undefined, FABLE);
        yield* pass;
        assert.deepEqual((yield* shellOf(threadId)).modelSelection, FALLBACK);
        assert.deepEqual(
          (yield* sweepMessages(threadId)).map((message) => message.id),
          [`message:server:loom:reroute:${threadId}:${runId}`],
        );
        const row = (yield* listReroutes).find((entry) => entry.threadId === threadId);
        assert.deepEqual(row?.intendedSelection, FABLE);

        // Fable resets mid-turn on Opus: the turn is not interrupted.
        yield* hubFable(2);
        yield* pass;
        assert.deepEqual((yield* shellOf(threadId)).modelSelection, FALLBACK);
      }),
    ),
  );

  it.effect("moves an idle Opus fallback back to Fable once the hub reads Fable reset", () =>
    withHealth(
      Effect.gen(function* () {
        const threadId = ThreadId.make("reroute-fable-back");
        yield* seedThread({ threadId });
        yield* dispatch({
          type: "thread.model-selection.set",
          commandId: CommandId.make(`test:select:${threadId}`),
          threadId,
          modelSelection: FALLBACK,
        });
        yield* insertReroute({
          threadId,
          intendedSelection: FABLE,
          reroutedSelection: FALLBACK,
          reroutedAt: yield* inMs(-60_000),
          windowLabel: "weekly",
          resetAt: yield* inMs(3_600_000),
        });
        yield* hubFable(100);
        yield* pass;
        assert.deepEqual((yield* shellOf(threadId)).modelSelection, FALLBACK);

        yield* hubFable(2);
        yield* pass;
        assert.deepEqual((yield* shellOf(threadId)).modelSelection, FABLE);
        assert.isFalse((yield* listReroutes).some((entry) => entry.threadId === threadId));
      }),
    ),
  );

  it.effect("finishes a reroute whose steps did not all land, resuming once", () =>
    withHealth(
      Effect.gen(function* () {
        yield* exhaust(INTENDED);
        const reroute = (threadId: ThreadId) =>
          Effect.gen(function* () {
            yield* insertReroute({
              threadId,
              intendedSelection: INTENDED,
              reroutedSelection: FALLBACK,
              reroutedAt: yield* inMs(1),
              windowLabel: null,
              resetAt: null,
            });
          });
        // The row is written first, so a model-set that never landed leaves the row and the
        // intended selection: the next pass drops the stale row and reroutes afresh.
        const unmoved = ThreadId.make("reroute-unmoved");
        const unmovedRun = (yield* seedLimited(unmoved, yield* inMs(3_600_000))).runId;
        yield* reroute(unmoved);
        // Moved but never resumed: the pass re-sends the same deterministic resume.
        const unresumed = ThreadId.make("reroute-unresumed");
        const unresumedRun = (yield* seedLimited(unresumed, yield* inMs(3_600_000))).runId;
        yield* reroute(unresumed);
        yield* dispatch({
          type: "thread.model-selection.set",
          commandId: CommandId.make(`server:loom:reroute:${unresumed}:${unresumedRun}:model`),
          threadId: unresumed,
          modelSelection: FALLBACK,
        });
        yield* TestClock.adjust("1 second");
        yield* pass;
        yield* pass;
        for (const [threadId, runId] of [
          [unmoved, unmovedRun],
          [unresumed, unresumedRun],
        ] as const) {
          assert.deepEqual((yield* shellOf(threadId)).modelSelection, FALLBACK);
          assert.deepEqual(
            (yield* sweepMessages(threadId)).map((message) => message.id),
            [`message:server:loom:reroute:${threadId}:${runId}`],
          );
          assert.isTrue((yield* listReroutes).some((entry) => entry.threadId === threadId));
        }
      }),
    ),
  );

  it.effect("moves an idle rerouted thread back once its intended account is healthy", () =>
    withHealth(
      Effect.gen(function* () {
        const threadId = ThreadId.make("reroute-back");
        yield* seedThread({ threadId });
        yield* dispatch({
          type: "thread.model-selection.set",
          commandId: CommandId.make(`test:select:${threadId}`),
          threadId,
          modelSelection: FALLBACK,
        });
        yield* insertReroute({
          threadId,
          intendedSelection: INTENDED,
          reroutedSelection: FALLBACK,
          reroutedAt: yield* inMs(-60_000),
          windowLabel: "weekly",
          resetAt: yield* inMs(-1),
        });
        // Still out: nothing moves.
        yield* exhaust(INTENDED);
        yield* pass;
        assert.deepEqual((yield* shellOf(threadId)).modelSelection, FALLBACK);

        yield* TestClock.adjust("61 minutes");
        yield* pass;
        assert.deepEqual((yield* shellOf(threadId)).modelSelection, INTENDED);
        assert.isFalse((yield* listReroutes).some((entry) => entry.threadId === threadId));
        assert.deepEqual(yield* sweepMessages(threadId), []); // idle: nothing to resume
      }),
    ),
  );

  it.effect("keeps a reroute across a restart until its recorded reset passes (DL-484)", () =>
    Effect.gen(function* () {
      const threadId = ThreadId.make("reroute-restart");
      // Before the restart: a no-reset failure marks the intended model for the default TTL.
      const resetAt = yield* withHealth(
        Effect.gen(function* () {
          yield* (yield* ProviderHealthRegistry).markExhausted({
            accountKey: "codex",
            modelScope: "gpt-6.1-sol",
            until: null,
            source: "error",
          });
          yield* seedLimited(threadId, null);
          yield* pass;
          assert.deepEqual((yield* shellOf(threadId)).modelSelection, FALLBACK);
          return (yield* listReroutes).find((entry) => entry.threadId === threadId)!.resetAt;
        }),
      );
      assert.isNotNull(resetAt);
      // After it: a fresh, empty registry, restored from the row.
      yield* withHealth(
        Effect.gen(function* () {
          yield* restoreRerouteMarks;
          yield* TestClock.adjust("1 minute");
          yield* pass;
          assert.deepEqual((yield* shellOf(threadId)).modelSelection, FALLBACK);
          // The restored mark lapses with the original, so the move-back rule fires as before.
          const health = yield* ProviderHealthRegistry;
          assert.isTrue(yield* health.isExhausted("codex", "gpt-6.1-sol"));
          yield* TestClock.adjust("30 minutes");
          assert.isFalse(yield* health.isExhausted("codex", "gpt-6.1-sol"));
        }),
      );
    }),
  );

  it.effect("reroutes a thread held awaiting_acceptance; leaves one flagged needs_guidance", () =>
    withHealth(
      Effect.gen(function* () {
        const parent = ThreadId.make("reroute-parent");
        yield* seedThread({ threadId: parent });
        yield* exhaust(INTENDED);
        const flagged = Effect.fn("test.flagged")(function* (
          threadId: ThreadId,
          reason: "awaiting_acceptance" | "needs_guidance",
        ) {
          yield* seedLimited(threadId, yield* inMs(3_600_000), parent);
          yield* dispatch({
            type: "thread.attention.raise",
            commandId: CommandId.make(`test:raise:${threadId}`),
            threadId,
            createdAt: "1970-01-01T00:00:00.000Z",
            reason,
          });
        });
        // A held thread runs correction rounds, so a limit cuts one like any other turn.
        const held = ThreadId.make("reroute-accept");
        yield* flagged(held, "awaiting_acceptance");
        const stuck = ThreadId.make("reroute-stuck");
        yield* flagged(stuck, "needs_guidance");
        yield* pass;
        assert.deepEqual((yield* shellOf(held)).modelSelection, FALLBACK);
        assert.isTrue((yield* listReroutes).some((entry) => entry.threadId === held));
        assert.deepEqual((yield* shellOf(stuck)).modelSelection, INTENDED);
        assert.deepEqual(yield* sweepMessages(stuck), []);
        assert.isFalse((yield* listReroutes).some((entry) => entry.threadId === stuck));
      }),
    ),
  );

  it.effect(
    "reroutes a finished root limited in a later turn; leaves one limited as it marked",
    () =>
      withHealth(
        Effect.gen(function* () {
          yield* exhaust(INTENDED);
          const finish = Effect.fn("test.finish")(function* (threadId: ThreadId) {
            yield* seedThread({ threadId, role: "orchestrator" });
            yield* dispatch({
              type: "thread.outcome.set",
              commandId: CommandId.make(`test:finish:${threadId}`),
              threadId,
              createdAt: "1970-01-01T00:00:00.000Z",
              outcome: "done",
            });
          });
          const marking = ThreadId.make("reroute-marking");
          yield* finish(marking);
          yield* seedLimited(marking, yield* inMs(3_600_000));
          const later = ThreadId.make("reroute-later-turn");
          yield* finish(later);
          yield* TestClock.adjust("1 minute");
          yield* seedLimited(later, yield* inMs(3_600_000));
          yield* pass;
          assert.deepEqual((yield* shellOf(later)).modelSelection, FALLBACK);
          assert.deepEqual((yield* shellOf(marking)).modelSelection, INTENDED);
        }),
      ),
  );

  it.effect("leaves a thread upstream will resume to upstream, and resumes one it cannot", () =>
    withHealth(
      Effect.gen(function* () {
        // Both vendors out: no fallback.
        yield* exhaust(INTENDED);
        yield* exhaust(FALLBACK);
        const known = ThreadId.make("reroute-known-reset");
        yield* seedLimited(known, yield* inMs(3_600_000));
        const unknown = ThreadId.make("reroute-no-reset");
        const { runId } = yield* seedLimited(unknown, null);
        // pi-ai's "~0 min": a reset already due when the run ended, which upstream refuses to arm.
        const due = ThreadId.make("reroute-due-reset");
        const { runId: dueRunId } = yield* seedLimited(due, yield* inMs(0));
        // A snoozed thread is not resumed by Loom either.
        const snoozed = ThreadId.make("reroute-snoozed");
        yield* seedLimited(snoozed, null);
        yield* dispatch({
          type: "thread.snooze",
          commandId: CommandId.make("test:snooze"),
          threadId: snoozed,
          snoozedUntil: yield* inMs(2 * 3_600_000),
        });
        yield* pass;
        for (const threadId of [known, unknown, due, snoozed]) {
          assert.deepEqual((yield* shellOf(threadId)).modelSelection, INTENDED);
          assert.deepEqual(yield* sweepMessages(threadId), []);
        }
        const nowMs = DateTime.toEpochMillis(yield* DateTime.now);
        // Disjoint: upstream's own predicate arms exactly the thread the sweep left alone.
        assert.equal(
          limitRecoveryCommand(yield* shellOf(known), true, nowMs)?.type,
          "thread.metadata.update",
        );
        assert.isNull(limitRecoveryCommand(yield* shellOf(unknown), true, nowMs));
        assert.isNull(limitRecoveryCommand(yield* shellOf(due), true, nowMs));

        // The registry clears: Loom resumes the no-reset failure; upstream's still waits.
        yield* TestClock.adjust("61 minutes");
        yield* exhaust(FALLBACK);
        yield* pass;
        yield* pass;
        const [resume] = yield* sweepMessages(unknown);
        assert.equal(resume?.id, `message:server:loom:limit-resume:${unknown}:${runId}`);
        assert.equal(resume?.loom?.origin, "control_notice");
        assert.lengthOf(yield* sweepMessages(unknown), 1);
        assert.deepEqual(yield* sweepMessages(known), []);
        assert.deepEqual(
          (yield* sweepMessages(due)).map((message) => message.id),
          [`message:server:loom:limit-resume:${due}:${dueRunId}`],
        );
        assert.deepEqual(yield* sweepMessages(snoozed), []);
      }),
    ),
  );

  it.effect("a Fable thread failed on the hub's cooling-down 429 moves to Opus and resumes", () =>
    Effect.gen(function* () {
      const threadId = ThreadId.make("reroute-cooling-down");
      const classified = yield* (yield* LoomPiAdapterHooks).classifier(
        '429 {"type":"error","error":{"type":"rate_limit_error","message":"All credentials for model claude-fable-5-2 are cooling down (last error: rate_limit_error: This request would exceed your account\'s rate limit. Please try again later.) (reset after 46s)"}}',
        FABLE,
        true,
      );
      assert.isTrue(classified.usageLimit);
      const { runId } = yield* seedLimited(threadId, classified.resetAt ?? null, undefined, FABLE);
      yield* pass;
      assert.deepEqual((yield* shellOf(threadId)).modelSelection, FALLBACK);
      assert.deepEqual(
        (yield* sweepMessages(threadId)).map((message) => message.id),
        [`message:server:loom:reroute:${threadId}:${runId}`],
      );
    }).pipe(
      Effect.provide(
        LoomProviderHealthLive.pipe(
          Layer.provide(ServerSettings.layerTest()),
          Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-reroute-cooling-" })),
          Layer.provide(NodeServices.layer),
        ),
      ),
    ),
  );

  it.effect(
    "seam 13b: upstream's limit-resume on a cancelled Loom thread is an accepted no-op",
    () =>
      withHealth(
        Effect.gen(function* () {
          const orchestrator = yield* Orchestrator.OrchestratorV2;
          const parent = ThreadId.make("veto-parent");
          const threadId = ThreadId.make("veto-cancelled");
          yield* seedThread({ threadId: parent });
          yield* seedLimited(threadId, yield* inMs(60_000), parent);
          const arm = limitRecoveryCommand(
            yield* shellOf(threadId),
            true,
            DateTime.toEpochMillis(yield* DateTime.now),
          );
          yield* orchestrator.dispatch(arm!);
          yield* dispatch({
            type: "thread.outcome.set",
            commandId: CommandId.make("test:cancel-veto"),
            threadId,
            createdAt: "1970-01-01T00:00:00.000Z",
            outcome: "cancelled",
          });
          yield* TestClock.adjust("2 minutes");
          const limitResume = limitRecoveryCommand(
            yield* shellOf(threadId),
            true,
            DateTime.toEpochMillis(yield* DateTime.now),
          );
          assert.equal(limitResume?.type, "message.dispatch");
          const runsBefore = (yield* orchestrator.getThreadProjection(threadId)).runs.length;
          yield* orchestrator.dispatch(limitResume!);
          const receipt = yield* (yield* CommandReceiptStoreV2).getByCommandId(
            limitResume!.commandId,
          );
          assert.equal(Option.getOrThrow(receipt).status, "accepted");
          assert.lengthOf((yield* orchestrator.getThreadProjection(threadId)).runs, runsBefore);
          assert.equal(runsBefore, 1);
          assert.equal(
            (yield* orchestrator.getThreadProjection(threadId)).runs[0]?.id,
            seededRunIds(threadId).runId,
          );
        }),
      ),
  );
});

// What clause 3 waits on: the adapter's classifier marks a usage limit on the model.
it.effect("the live classifier marks a no-reset usage limit for the registry's default TTL", () =>
  Effect.gen(function* () {
    const hooks = yield* LoomPiAdapterHooks;
    const classified = yield* hooks.classifier("You have hit your usage limit.", INTENDED, false);
    assert.isTrue(classified.usageLimit);
    assert.isUndefined(classified.resetAt);
    const [mark] = yield* (yield* ProviderHealthRegistry).snapshot;
    assert.deepInclude(mark, { accountKey: "codex", modelScope: "gpt-6.1-sol", source: "error" });
    assert.equal(mark?.until, "1970-01-01T00:30:00.000Z");
  }).pipe(
    Effect.provide(
      LoomProviderHealthLive.pipe(
        Layer.provide(ServerSettings.layerTest()),
        Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-reroute-hooks-" })),
        Layer.provide(NodeServices.layer),
      ),
    ),
  ),
);
