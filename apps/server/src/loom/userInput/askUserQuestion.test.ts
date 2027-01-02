/**
 * `ask_user_question` on the real orchestrator, blocking and open. The reactor is fed each
 * command's committed events, so every step is deterministic; the long-poll waits on its Deferred
 * under the TestClock.
 */
import { assert, it } from "@effect/vitest";
import {
  CommandId,
  EnvironmentId,
  EventId,
  MessageId,
  NodeId,
  RuntimeRequestId,
  ThreadId,
} from "@t3tools/contracts/baseSchemas";
import { hasBlockingPendingRequest } from "@t3tools/contracts/orchestrationV2.loom";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";

import type { WorkstreamCaller } from "../../mcp/toolkits/workstream/authorisation.ts";
import { CommandReceiptStoreV2 } from "../../orchestration-v2/CommandReceiptStore.ts";
import * as EventSink from "../../orchestration-v2/EventSink.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import { LoomStoreV2 } from "../projection/LoomStore.ts";
import { loomContinuationVetoed } from "../../orchestration-v2/Orchestrator.loom.ts";
import {
  completeSeededRun,
  dispatch,
  LoomOrchestratorTestLayer,
  seededRunIds,
  seedRunningRun,
  seedThread,
  writeEvents,
} from "../testkit/loomOrchestratorLayer.ts";
import {
  openAskUserQuestion,
  reactToAskEvent,
  withdrawAskUserQuestion,
} from "./askUserQuestion.ts";
import { LoomAskWaiters, makeLoomAskWaiters } from "./askWaiters.ts";

const QUESTIONS = [
  {
    header: "Ship",
    question: "Ship the change now?",
    options: [
      { label: "Yes", description: "Merge it.", recommended: true },
      { label: "No", description: "Hold it." },
    ],
  },
  {
    header: "Extras",
    question: "Which extras should ship with it?",
    multiSelect: true,
    options: [
      { label: "Docs", description: "Document it." },
      { label: "Tests", description: "Test it." },
      { label: "Hints", description: "Type it." },
    ],
  },
];

const callerOf = (threadId: ThreadId): WorkstreamCaller => ({
  threadId,
  scope: {
    environmentId: EnvironmentId.make("environment:loom-ask"),
    capabilities: new Set(["workstream"]),
    issuedAt: 0,
    requestNamespace: "ns-ask",
    thread: {
      threadId,
      providerSessionId: "provider-session:ask",
      providerInstanceId: ProviderInstanceId.make("codex"),
    },
    client: undefined,
  },
});

/** Dispatches and feeds the command's committed events to the ask reactor. */
const dispatchAndReact = (command: Parameters<typeof dispatch>[0]) =>
  Effect.gen(function* () {
    const result = yield* dispatch(command);
    yield* Effect.forEach(result.storedEvents, (stored) => reactToAskEvent(stored.event), {
      discard: true,
    });
    return result;
  });

/** Feeds the events a server command (the reactor's own dismiss) committed. */
const reactToCommand = (commandId: string) =>
  Effect.gen(function* () {
    const sink = yield* EventSink.EventSinkV2;
    yield* sink
      .readByCommandId({ commandId: CommandId.make(commandId) })
      .pipe(Stream.runForEach((stored) => reactToAskEvent(stored.event)));
  });

const askOn = (name: string, blocking = true) =>
  Effect.gen(function* () {
    const threadId = ThreadId.make(name);
    yield* seedThread({ threadId, role: "orchestrator" });
    const ids = yield* seedRunningRun({ threadId });
    const { requestId, rendered } = yield* openAskUserQuestion(callerOf(threadId), {
      toolCallId: `call-${name}`,
      questions: QUESTIONS,
      blocking,
    });
    const waiters = yield* LoomAskWaiters;
    return { threadId, ids, requestId, rendered, waiters };
  });

/** Ends the seeded run and feeds its events (and any dismiss the reactor sends) to the reactor. */
const endRunAndReact = (threadId: ThreadId) =>
  Effect.gen(function* () {
    const sink = yield* EventSink.EventSinkV2;
    const before = yield* sink.latestSequence();
    yield* completeSeededRun({ threadId });
    yield* sink.stream({ afterSequence: before, threadId }).pipe(
      Stream.map((stored) => stored.event),
      Stream.takeUntil((event) => event.type === "run.updated"),
      Stream.runForEach(reactToAskEvent),
    );
  });

const humanMessage = (threadId: ThreadId, name: string) =>
  dispatchAndReact({
    type: "message.dispatch",
    commandId: CommandId.make(`command:${name}`),
    threadId,
    messageId: MessageId.make(`message:${name}`),
    text: "Unrelated: also bump the changelog.",
    attachments: [],
    createdBy: "user",
    creationSource: "web",
    dispatchMode: { type: "queue_after_active" },
  });

const poll = (
  waiters: ReturnType<typeof makeLoomAskWaiters>,
  requestId: RuntimeRequestId,
  threadId: ThreadId,
) => Effect.forkChild(waiters.wait(requestId, threadId, 25_000));

const respond = (threadId: ThreadId, requestId: RuntimeRequestId) =>
  dispatchAndReact({
    type: "runtime-request.respond",
    commandId: CommandId.make(`command:respond:${requestId}`),
    threadId,
    requestId,
    answers: { q1: "Yes", q2: ["Docs", "Hints"] },
  });

const fresh = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.provideService(effect, LoomAskWaiters, makeLoomAskWaiters());

it.layer(LoomOrchestratorTestLayer)("Loom mcp__t3-code__ask_user_question", (it) => {
  it.effect("opens a pending user_input request on its own node, the pick shown in its label", () =>
    fresh(
      Effect.gen(function* () {
        const { threadId, ids, requestId, rendered } = yield* askOn("ask-open");
        assert.isUndefined(rendered);
        assert.isTrue(requestId.startsWith("loom-ask:ask-open:"));
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        assert.equal(
          (yield* orchestrator.getThreadShell(threadId))?.pendingRuntimeRequest?.id,
          requestId,
        );
        const projection = yield* orchestrator.getThreadProjection(threadId);
        const request = projection.runtimeRequests.find((entry) => entry.id === requestId)!;
        const node = projection.nodes.find((entry) => entry.id === request.nodeId)!;
        assert.equal(node.kind, "user_input_request");
        assert.notEqual(node.id, ids.nodeId);
        assert.equal(node.parentNodeId, ids.nodeId);
        const item = projection.turnItems.find((entry) => entry.type === "user_input_request");
        assert.deepEqual(item?.type === "user_input_request" ? item.questions[0]?.options : [], [
          { label: "Yes (Recommended)", description: "Merge it.", value: "Yes" },
          { label: "No", description: "Hold it." },
        ]);

        // A retried POST (same pi tool call) is the same request, receipted once.
        const again = yield* openAskUserQuestion(callerOf(threadId), {
          toolCallId: "call-ask-open",
          questions: QUESTIONS,
          blocking: true,
        });
        assert.equal(again.requestId, requestId);
      }),
    ),
  );

  it.effect("a live waiter takes the panel's answer as its tool result; no message is sent", () =>
    fresh(
      Effect.gen(function* () {
        const { threadId, requestId, waiters } = yield* askOn("ask-live");
        const polling = yield* poll(waiters, requestId, threadId);

        yield* respond(threadId, requestId);

        const outcome = yield* Fiber.join(polling);
        assert.deepEqual(
          outcome,
          Option.some(
            "The user answered:\n- Ship the change now?: Yes\n- Which extras should ship with it?: Docs, Hints",
          ),
        );
        const projection = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(
          threadId,
        );
        assert.equal(projection.runtimeRequests[0]?.status, "resolved");
        assert.isFalse(
          projection.messages.some((message) => message.id.startsWith("async-answer:")),
        );
        assert.equal(projection.runs.length, 1);
      }),
    ),
  );

  it.effect("with no live waiter the answer falls through to upstream's one user message", () =>
    fresh(
      Effect.gen(function* () {
        const { threadId, requestId, waiters } = yield* askOn("ask-dead");
        yield* waiters.drop(requestId); // pi died, or the server restarted

        yield* respond(threadId, requestId);

        const projection = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(
          threadId,
        );
        const answers = projection.messages.filter(
          (message) => message.id === MessageId.make(`async-answer:${requestId}`),
        );
        assert.equal(answers.length, 1);
        // Upstream's message now names each option by its label (pull 19, DL-3687).
        assert.equal(
          answers[0]?.text,
          "Ship the change now?\nYes (Recommended)\n\nWhich extras should ship with it?\nDocs, Hints",
        );
        assert.equal(answers[0]?.loom?.humanAuthored, true);
        // Resolution and message commit together, so the reactor reads no pending request.
        const supersede = yield* (yield* CommandReceiptStoreV2).getByCommandId(
          CommandId.make(`server:loom:ask-supersede:${requestId}`),
        );
        assert.isTrue(Option.isNone(supersede));
      }),
    ),
  );

  it.effect("a human message while the question stands supersedes it; no extra turn", () =>
    fresh(
      Effect.gen(function* () {
        const { threadId, requestId, waiters } = yield* askOn("ask-supersede");
        const polling = yield* poll(waiters, requestId, threadId);

        yield* dispatchAndReact({
          type: "message.dispatch",
          commandId: CommandId.make("command:ask-supersede:reply"),
          threadId,
          messageId: MessageId.make("message:ask-supersede:reply"),
          text: "Hold it until Monday.",
          attachments: [],
          createdBy: "user",
          creationSource: "web",
          dispatchMode: { type: "queue_after_active" },
        });
        yield* reactToCommand(`server:loom:ask-supersede:${requestId}`);

        const outcome = Option.getOrThrow((yield* Fiber.join(polling))!);
        assert.include(outcome, "replied with a message instead of using the form");
        assert.notInclude(outcome, "Hold it until Monday.");
        const projection = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(
          threadId,
        );
        assert.equal(projection.runtimeRequests[0]?.decision, "cancel");
        assert.equal(
          projection.nodes.find((node) => node.kind === "user_input_request")?.status,
          "cancelled",
        );
        // The human's own message is the only turn added: no answer message, no second ask turn.
        assert.isFalse(
          projection.messages.some((message) => message.id.startsWith("async-answer:")),
        );
        assert.deepEqual(
          projection.runs.map((run) => run.status),
          ["running", "queued"],
        );
      }),
    ),
  );

  it.effect("the run that asked ending closes its question", () =>
    fresh(
      Effect.gen(function* () {
        const { threadId, requestId, waiters } = yield* askOn("ask-run-end");
        const polling = yield* poll(waiters, requestId, threadId);
        const sink = yield* EventSink.EventSinkV2;
        const before = yield* sink.latestSequence();

        yield* completeSeededRun({ threadId });
        yield* sink.stream({ afterSequence: before, threadId }).pipe(
          Stream.map((stored) => stored.event),
          Stream.takeUntil((event) => event.type === "run.updated"),
          Stream.runForEach(reactToAskEvent),
        );
        yield* reactToCommand(`server:loom:ask-run-end:${requestId}`);

        assert.include(
          Option.getOrThrow((yield* Fiber.join(polling))!),
          "cancelled or interrupted without answers",
        );
        const projection = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(
          threadId,
        );
        assert.equal(projection.runtimeRequests[0]?.decision, "cancel");
      }),
    ),
  );
  it.effect("an open question returns at once and outlives its run, settle and chat", () =>
    fresh(
      Effect.gen(function* () {
        const { threadId, requestId, rendered, waiters } = yield* askOn("ask-async", false);
        assert.equal(
          rendered,
          'Open on this thread as "Ship"; 0 other questions are open. Carry on with your stated assumption; do not wait for the answer or ask again.',
        );
        assert.isUndefined(waiters.get(requestId));
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const shell = yield* orchestrator.getThreadShell(threadId);
        assert.isNull(shell?.pendingRuntimeRequest ?? null);
        assert.deepEqual(
          shell?.openQuestions?.map(({ id, header }) => ({ id, header })),
          [{ id: requestId, header: "Ship" }],
        );

        yield* endRunAndReact(threadId);
        const pending = () =>
          orchestrator
            .getThreadProjection(threadId)
            .pipe(
              Effect.map(
                (projection) =>
                  projection.runtimeRequests.find((request) => request.id === requestId)?.status,
              ),
            );
        assert.equal(yield* pending(), "pending");
        // Neither a restart continuation, a project move nor a snooze reads it as blocking.
        const projection = yield* orchestrator.getThreadProjection(threadId);
        const workstream = yield* (yield* LoomStoreV2).getWorkstream(threadId);
        assert.isNotNull(workstream);
        assert.isFalse(
          loomContinuationVetoed(workstream, hasBlockingPendingRequest(projection.runtimeRequests)),
        );
        assert.isFalse(Orchestrator.threadHasUnfinishedWork(projection));
        yield* dispatch({
          type: "thread.snooze",
          commandId: CommandId.make("command:ask-async:snooze"),
          threadId,
          snoozedUntil: DateTime.formatIso(DateTime.add(yield* DateTime.now, { hours: 1 })),
        });
        yield* dispatch({
          type: "thread.settle",
          commandId: CommandId.make("command:ask-async:settle"),
          threadId,
        });
        assert.equal(
          (yield* orchestrator.getThreadShell(threadId))?.settledOverride ?? null,
          "settled",
        );
        assert.equal(yield* pending(), "pending");
        yield* humanMessage(threadId, "ask-async:chat");
        assert.equal(yield* pending(), "pending");
        assert.isTrue(
          Option.isNone(
            yield* (yield* CommandReceiptStoreV2).getByCommandId(
              CommandId.make(`server:loom:ask-supersede:${requestId}`),
            ),
          ),
        );
        assert.isTrue(
          Option.isNone(
            yield* (yield* CommandReceiptStoreV2).getByCommandId(
              CommandId.make(`server:loom:ask-run-end:${requestId}`),
            ),
          ),
        );
      }),
    ),
  );

  it.effect("answering an open question leaves a blocking ask on the thread waiting", () =>
    fresh(
      Effect.gen(function* () {
        const { threadId, requestId: open } = yield* askOn("ask-mixed", false);
        const { requestId: blocking } = yield* openAskUserQuestion(callerOf(threadId), {
          toolCallId: "call-ask-mixed-blocking",
          questions: QUESTIONS,
          blocking: true,
        });
        const waiters = yield* LoomAskWaiters;
        const polling = yield* poll(waiters, blocking, threadId);

        yield* respond(threadId, open);

        const projection = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(
          threadId,
        );
        assert.isTrue(projection.messages.some((message) => message.id === `async-answer:${open}`));
        assert.equal(
          projection.runtimeRequests.find((request) => request.id === blocking)?.status,
          "pending",
        );
        assert.isUndefined(polling.pollUnsafe());
      }),
    ),
  );

  it.effect("open questions stack; any ask is refused while an approval stands", () =>
    fresh(
      Effect.gen(function* () {
        const { threadId, ids } = yield* askOn("ask-stack", false);
        const second = yield* openAskUserQuestion(callerOf(threadId), {
          toolCallId: "call-ask-stack-2",
          questions: [{ ...QUESTIONS[0], header: "Docs" }],
        });
        assert.include(
          second.rendered,
          '"Docs"; 1 other question is open. If this one replaces any of them, withdraw those with mcp__t3-code__withdraw_question.',
        );
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        assert.deepEqual(
          (yield* orchestrator.getThreadShell(threadId))?.openQuestions?.map(
            (question) => question.header,
          ),
          ["Ship", "Docs"],
        );

        const now = yield* DateTime.now;
        const approvalId = RuntimeRequestId.make("approval:ask-stack");
        yield* writeEvents([
          {
            id: EventId.make("event:ask-stack:approval"),
            type: "runtime-request.updated",
            threadId,
            runId: ids.runId,
            nodeId: ids.nodeId,
            occurredAt: now,
            payload: {
              id: approvalId,
              nodeId: NodeId.make("node:ask-stack:approval"),
              providerTurnId: seededRunIds(threadId).providerTurnId,
              nativeRequestRef: null,
              kind: "command",
              status: "pending",
              responseCapability: { type: "message" },
              createdAt: now,
              resolvedAt: null,
            },
          },
        ]);
        assert.equal(
          (yield* orchestrator.getThreadShell(threadId))?.pendingRuntimeRequest?.id,
          approvalId,
        );
        const refused = yield* openAskUserQuestion(callerOf(threadId), {
          toolCallId: "call-ask-stack-3",
          questions: QUESTIONS,
          blocking: true,
        }).pipe(Effect.flip);
        assert.include(refused.message, `already has pending runtime request ${approvalId}`);
      }),
    ),
  );

  it.effect(
    "withdrawing closes the caller's own open card by any of its headers, as a dismissal",
    () =>
      fresh(
        Effect.gen(function* () {
          const { threadId, requestId } = yield* askOn("ask-withdraw", false);
          const orchestrator = yield* Orchestrator.OrchestratorV2;
          const withdrawn = yield* withdrawAskUserQuestion(callerOf(threadId), {
            header: "  extras ",
            reason: "The changelog bump settles which extras ship.",
          });
          assert.deepEqual(withdrawn, { rendered: 'Withdrawn: "extras".' });
          assert.deepEqual((yield* orchestrator.getThreadShell(threadId))?.openQuestions ?? [], []);
          const projection = yield* orchestrator.getThreadProjection(threadId);
          const request = projection.runtimeRequests.find((entry) => entry.id === requestId);
          assert.equal(request?.decision, "cancel");
          // The question's text stays in the conversation; nothing is sent to the agent.
          assert.isTrue(projection.turnItems.some((item) => item.type === "user_input_request"));
          assert.isFalse(
            projection.messages.some((message) => message.id.startsWith("async-answer:")),
          );

          const again = yield* withdrawAskUserQuestion(callerOf(threadId), {
            header: "Ship",
            reason: "Settled.",
          });
          assert.equal(
            again.rendered,
            'No open question on this thread has the header "Ship"; it has been answered or dismissed, or was asked under another header. Nothing was closed.',
          );
        }),
      ),
  );

  it.effect("withdrawing never closes an answered, a blocking or another thread's question", () =>
    fresh(
      Effect.gen(function* () {
        const { threadId, requestId: answered } = yield* askOn("ask-withdraw-kept", false);
        yield* respond(threadId, answered);
        const { requestId: blocking } = yield* openAskUserQuestion(callerOf(threadId), {
          toolCallId: "call-ask-withdraw-kept-blocking",
          questions: [{ ...QUESTIONS[0], header: "Deploy" }],
          blocking: true,
        });
        const { threadId: other, requestId: othersOpen } = yield* askOn(
          "ask-withdraw-other",
          false,
        );
        for (const header of ["Ship", "Deploy"]) {
          const result = yield* withdrawAskUserQuestion(callerOf(threadId), {
            header,
            reason: "Settled.",
          });
          assert.include(result.rendered, "Nothing was closed.");
        }
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const status = (thread: ThreadId, id: RuntimeRequestId) =>
          Effect.map(orchestrator.getThreadProjection(thread), (projection) =>
            projection.runtimeRequests.find((request) => request.id === id),
          );
        assert.equal((yield* status(threadId, answered))?.status, "resolved");
        assert.isUndefined((yield* status(threadId, answered))?.decision);
        assert.equal((yield* status(threadId, blocking))?.status, "pending");
        assert.equal((yield* status(other, othersOpen))?.status, "pending");
      }),
    ),
  );

  it.effect("of two open cards under one header, withdrawing closes the older", () =>
    fresh(
      Effect.gen(function* () {
        const { threadId, requestId: older } = yield* askOn("ask-withdraw-twice", false);
        const { requestId: newer } = yield* openAskUserQuestion(callerOf(threadId), {
          toolCallId: "call-ask-withdraw-twice-2",
          questions: [QUESTIONS[0]],
        });
        yield* withdrawAskUserQuestion(callerOf(threadId), {
          header: "Ship",
          reason: "Re-asked with the new release date.",
        });
        assert.deepEqual(
          (yield* (yield* Orchestrator.OrchestratorV2).getThreadShell(
            threadId,
          ))?.openQuestions?.map((question) => question.id),
          [newer],
        );
        assert.notEqual(older, newer);
      }),
    ),
  );
});
