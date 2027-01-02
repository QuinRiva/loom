/**
 * A message steered into a turn that ends before delivery, or before the agent reads it, is
 * re-dispatched by upstream under the same id, and must keep its `loom` field: without it the card
 * renders raw, the author label is lost and turn-start rules see an anonymous agent message.
 */
import { assert, it } from "@effect/vitest";
import {
  CommandId,
  MessageId,
  ProjectId,
  ProviderThreadId,
  ProviderTurnId,
  ScheduledTaskId,
  ThreadId,
} from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2DomainEvent } from "@t3tools/contracts/orchestrationV2";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";

import {
  controlMessage,
  wakeNotification,
} from "../loom/orchestration/dispatcher/controlMessage.ts";
import { CodexProviderCapabilities } from "./Adapters/CodexAdapterSupport.ts";
import * as EffectWorker from "./EffectWorker.ts";
import * as Orchestrator from "./Orchestrator.ts";
import type {
  ProviderAdapterEvent,
  ProviderAdapter,
  ProviderAdapterTurnInput,
} from "@t3tools/provider-core/server/ProviderAdapter";
import * as ProviderAdapterRegistry from "./ProviderAdapterRegistry.ts";
import * as ProviderReplayHarness from "../../testkit/ProviderReplayHarness.ts";
import { checkpointWorkspace } from "@t3tools/provider-testing/replayWorkspace";

const driver = ProviderDriverKind.make("codex");
const instanceId = ProviderInstanceId.make("codex");
const modelSelection = { instanceId, model: "test-model" };

it.effect("a steer that misses its turn or goes unread in it is sent again, loom intact", () =>
  Effect.scoped(
    Effect.gen(function* () {
      const cwd = yield* checkpointWorkspace("loom-steer-follow-up");
      const events = yield* Queue.unbounded<ProviderAdapterEvent>();
      const started: ProviderAdapterTurnInput[] = [];
      const steered: string[] = [];
      const capabilities = CodexProviderCapabilities;
      const adapter: ProviderAdapter["Service"] = {
        instanceId,
        driver,
        getCapabilities: () => Effect.succeed(capabilities),
        planSelectionTransition: () => Effect.succeed({ type: "apply_on_next_turn" }),
        openSession: (input) =>
          Effect.gen(function* () {
            const now = yield* DateTime.now;
            return {
              instanceId,
              driver,
              providerSessionId: input.providerSessionId,
              providerSession: {
                id: input.providerSessionId,
                driver,
                providerInstanceId: instanceId,
                status: "ready",
                cwd,
                model: modelSelection.model,
                capabilities,
                createdAt: now,
                updatedAt: now,
                lastError: null,
              },
              events: Stream.fromQueue(events),
              ensureThread: ({ threadId }) =>
                Effect.succeed({
                  id: ProviderThreadId.make(`provider-thread:${threadId}`),
                  driver,
                  providerInstanceId: instanceId,
                  providerSessionId: input.providerSessionId,
                  appThreadId: threadId,
                  ownerNodeId: null,
                  nativeThreadRef: { driver, nativeId: "native-thread", strength: "strong" },
                  nativeConversationHeadRef: null,
                  status: "idle",
                  firstRunOrdinal: null,
                  lastRunOrdinal: null,
                  handoffIds: [],
                  forkedFrom: null,
                  createdAt: now,
                  updatedAt: now,
                }),
              resumeThread: ({ providerThread }) => Effect.succeed(providerThread),
              startTurn: (turn) =>
                Effect.gen(function* () {
                  started.push(turn);
                  yield* Queue.offer(events, {
                    type: "provider_turn.updated",
                    driver,
                    providerTurn: {
                      id: ProviderTurnId.make(`provider-turn:${turn.attemptId}`),
                      providerThreadId: turn.providerThread.id,
                      nodeId: turn.rootNodeId,
                      runAttemptId: turn.attemptId,
                      nativeTurnRef: {
                        driver,
                        nativeId: `native:${turn.attemptId}`,
                        strength: "strong",
                      },
                      ordinal: turn.providerTurnOrdinal,
                      status: "running",
                      startedAt: now,
                      completedAt: null,
                    },
                  });
                }),
              steerTurn: (turn) => Effect.sync(() => void steered.push(turn.message.text)),
              interruptTurn: () => Effect.void,
              respondToRuntimeRequest: () => Effect.void,
              readThreadSnapshot: () => Effect.die("unused"),
              rollbackThread: () => Effect.die("unused"),
              forkThread: () => Effect.die("unused"),
            };
          }),
      };
      yield* Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const worker = yield* EffectWorker.OrchestrationEffectWorkerV2;
        const threadId = ThreadId.make("thread:loom-steer-follow-up");
        const awaitEvent = (predicate: (event: OrchestrationV2DomainEvent) => boolean) =>
          orchestrator.streamDomainEvents.pipe(
            Stream.filter(predicate),
            Stream.take(1),
            Stream.runDrain,
            Effect.forkScoped,
          );
        yield* orchestrator.dispatch({
          type: "thread.create",
          commandId: CommandId.make("create"),
          threadId,
          projectId: ProjectId.make("project:loom-steer-follow-up"),
          title: "Loom steer follow-up",
          modelSelection,
          runtimeMode: "full-access",
          interactionMode: "default",
          branch: null,
          worktreePath: cwd,
          createdBy: "user",
          creationSource: "web",
        });
        const running = yield* awaitEvent(
          (event) => event.type === "provider-turn.updated" && event.payload.status === "running",
        );
        yield* orchestrator.dispatch({
          type: "message.dispatch",
          commandId: CommandId.make("first"),
          threadId,
          messageId: MessageId.make("message:first"),
          text: "first",
          attachments: [],
          dispatchMode: { type: "start_immediately" },
          createdBy: "user",
          creationSource: "web",
        });
        yield* worker.drain();
        yield* Fiber.join(running);
        const first = started[0]!;

        // The wake is steered into the running turn (its steer effect not yet run)…
        const wake = controlMessage({
          threadId,
          id: "server:workstream-yield:child:event-1",
          tier: "steered",
          origin: "control_notice",
          text: "Your child yielded.",
          payload: { kind: "yield", heading: "A child yielded.", items: [] },
          notification: wakeNotification("child yielded"),
        });
        yield* orchestrator.dispatch(wake);
        assert.equal(
          (yield* orchestrator.getThreadProjection(threadId)).messages.find(
            (message) => message.id === wake.messageId,
          )?.runId,
          first.runId,
        );

        const endTurn = Effect.fn("test.endTurn")(function* (input: ProviderAdapterTurnInput) {
          const settled = yield* awaitEvent(
            (event) =>
              event.type === "run.updated" &&
              event.payload.id === input.runId &&
              event.payload.status === "completed",
          );
          const turn = (yield* orchestrator.getThreadProjection(threadId)).providerTurns.find(
            (candidate) => candidate.runAttemptId === input.attemptId,
          )!;
          yield* Queue.offer(events, {
            type: "provider_turn.updated",
            driver,
            providerTurn: { ...turn, status: "completed", completedAt: yield* DateTime.now },
          });
          yield* Queue.offer(events, {
            type: "turn.terminal",
            driver,
            providerThreadId: turn.providerThreadId,
            providerTurnId: turn.id,
            runOrdinal: input.runOrdinal,
            status: "completed",
            failure: null,
            threadDisposition: "reusable",
          });
          yield* Fiber.join(settled);
          yield* worker.drain();
          yield* orchestrator.resumeQueuedRuns;
        });

        // …and the turn ends before the worker delivers it; the run completes with it.
        yield* endTurn(first);
        const secondRunning = yield* awaitEvent(
          (event) =>
            event.type === "provider-turn.updated" &&
            event.payload.status === "running" &&
            event.payload.runAttemptId !== first.attemptId,
        );
        yield* worker.drain();
        yield* Fiber.join(secondRunning);

        assert.deepEqual(steered, []);
        assert.equal(started.length, 2);
        assert.equal(started[1]?.message.messageId, wake.messageId);
        const message = (yield* orchestrator.getThreadProjection(threadId)).messages.find(
          (candidate) => candidate.id === wake.messageId,
        );
        assert.equal(message?.runId, started[1]?.runId);
        assert.equal(message?.loom?.origin, "control_notice");
        assert.equal(message?.loom?.controlPayload?.kind, "yield");

        // The agent takes two steers into the second turn, which ends with neither read.
        const second = started[1]!;
        const author = ThreadId.make("thread:prompt-author");
        const unread = [
          { id: "parent-prompt", loom: { origin: "orchestrator" } },
          {
            id: "scheduled-fire",
            scheduledTaskId: ScheduledTaskId.make("scheduled-task:nightly"),
            loom: { promptAuthorThreadId: author },
          },
        ] as const;
        for (const { id, ...fields } of unread) {
          const messageId = MessageId.make(`message:${id}`);
          yield* orchestrator.dispatch({
            type: "message.dispatch",
            commandId: CommandId.make(id),
            threadId,
            messageId,
            text: id,
            attachments: [],
            dispatchMode: { type: "steer_active", targetRunId: second.runId },
            createdBy: "agent",
            creationSource: "mcp",
            ...fields,
          });
          yield* worker.drain();
          const pending = yield* awaitEvent(
            (event) =>
              event.type === "turn-item.updated" &&
              event.payload.type === "user_message" &&
              event.payload.messageId === messageId &&
              event.payload.status === "pending",
          );
          yield* Queue.offer(events, {
            type: "steer.updated",
            driver,
            threadId,
            runId: second.runId,
            messageId,
            status: "pending",
          });
          yield* Fiber.join(pending);
        }
        assert.equal(steered.length, 2);
        const requeued = yield* Effect.forEach(unread, ({ id }) =>
          awaitEvent(
            (event) =>
              event.type === "message.updated" &&
              event.payload.id === `message:${id}` &&
              event.payload.runId !== second.runId,
          ),
        );
        yield* endTurn(second);
        yield* Effect.forEach(requeued, Fiber.join, { discard: true });

        const { messages } = yield* orchestrator.getThreadProjection(threadId);
        assert.deepEqual(
          unread.map(
            ({ id }) => messages.find((candidate) => candidate.id === `message:${id}`)?.loom,
          ),
          [
            { origin: "orchestrator", humanAuthored: false },
            { promptAuthorThreadId: author, humanAuthored: false },
          ],
        );
      }).pipe(
        Effect.provide(
          ProviderReplayHarness.layerWithRegistry(
            { name: "loom-steer-follow-up" },
            ProviderAdapterRegistry.layerSingle(adapter),
            { runEffectWorker: false },
          ),
        ),
      );
    }),
  ),
);
