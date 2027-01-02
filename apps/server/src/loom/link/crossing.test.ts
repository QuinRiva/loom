/**
 * A crossing end to end, on two in-process Loom servers: "cockpit" runs the real thread_search,
 * consult_thread and notify_thread handlers over upstream's link client, and "sloth" answers on a real `/mcp` with
 * Loom's hidden link tools behind its real link authentication (its consult fork stubbed). Also pins the upstream failure wordings
 * `describeLinkFailure` matches, so an upstream rewording fails here rather than reaching agents.
 */
import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import { assert, it } from "@effect/vitest";
import type { AuthMcpClientAccess } from "@t3tools/contracts/auth";
import {
  CommandId,
  EnvironmentId,
  GoalId,
  MessageId,
  ProjectId,
  ThreadId,
} from "@t3tools/contracts/baseSchemas";
import {
  LOOM_LINK_NOTIFY_TOOL,
  LOOM_LINK_SEARCH_TOOL,
  LoomLinkNotifyResult,
  LoomLinkSearchResult,
} from "@t3tools/contracts/loomLink.loom";
import type { PeerLinkName } from "@t3tools/contracts/peerLink";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientError from "effect/http/HttpClientError";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as TestClock from "effect/testing/TestClock";

import {
  DefaultServiceStubs,
  callAs,
  makeHandlerTestLayer,
} from "../../mcp/toolkits/workstream/handlers/handlers.testkit.ts";
import { registerLinkTools } from "../../mcp/toolkits/workstream/registration.ts";
import { HandoffDuplicateJudge } from "../handoff/handoffDuplicates.ts";
import { LoomStoreV2 } from "../projection/LoomStore.ts";
import * as McpInvocationContext from "../../mcp/McpInvocationContext.ts";
import * as GitWorkflowService from "../../git/GitWorkflowService.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import * as ThreadLaunchService from "../../orchestration-v2/ThreadLaunchService.ts";
import * as PeerLinks from "../../peer/PeerLinks.ts";
import {
  descriptorOf,
  layerLinkingEnvironment,
  linkTo,
  servePeer,
} from "../../peer/PeerLinks.testkit.ts";
import * as PeerMcpClient from "../../peer/PeerMcpClient.ts";
import * as ServerEnvironment from "../../environment/ServerEnvironment.ts";
import * as RepositoryIdentityResolver from "../../project/RepositoryIdentityResolver.ts";
import * as ServerSettings from "../../serverSettings.ts";
import {
  awaitStoredEvent,
  dispatch,
  seedProviderThread,
  seedRunningRun,
  seedThread,
  testModelSelection,
} from "../testkit/loomOrchestratorLayer.ts";
import { type ConsultForkInput, LoomThreadConsult } from "../workstream/consult.ts";
import { describeLinkFailure, findMachine, linkFailure } from "./LoomLinkClient.ts";
import { requireLinkCaller } from "./linkTools.ts";

const sloth = descriptorOf("environment-sloth", "sloth");
const cockpit = descriptorOf("environment-cockpit", "cockpit");
// The environment `callAs` calls from, which sloth's own link back names "cockpit".
const cockpitAsCallAsSeesIt = EnvironmentId.make("environment-loom-handlers");
const caller = ThreadId.make("cockpit-root");
const slothRoot = ThreadId.make("sloth-root");

/** The `linked_*` twin of a local tool when the payload names a machine, as an agent would pick. */
const linkedOrLocal = (
  tool: "thread_search" | "consult_thread" | "notify_thread" | "goal_handoff",
  payload: Record<string, unknown>,
) => ("environment" in payload ? (`linked_${tool}` as const) : tool);

/** A link stub naming only the given machines. */
const namesOnly = (names: ReadonlyArray<PeerLinkName>) =>
  Layer.mergeAll(
    Layer.mock(PeerLinks.PeerLinks)({
      disabled: undefined,
      names: Effect.succeed(names),
    }),
    Layer.mock(PeerMcpClient.PeerMcpClient)({}),
  );

/**
 * A launch that records its input and posts the first message as the real one does (its sender
 * included), a duplicate check that finds nothing, and a checkout on `main`.
 */
const launchingStubs = (launches: Array<ThreadLaunchService.ThreadLaunchInput>) =>
  Layer.mergeAll(
    Layer.effect(
      ThreadLaunchService.ThreadLaunchService,
      Effect.map(Orchestrator.OrchestratorV2, (orchestrator) =>
        ThreadLaunchService.ThreadLaunchService.of({
          launch: (input) =>
            Effect.gen(function* () {
              launches.push(input);
              const { linkedSender, senderThreadId, text } = input.initialMessage!;
              yield* orchestrator.dispatch({
                type: "message.dispatch",
                commandId: CommandId.make(`${input.commandId}:initial-message`),
                threadId: input.threadId!,
                messageId: MessageId.make(`message:${input.commandId}`),
                text,
                attachments: [],
                ...(linkedSender === undefined ? {} : { linkedSender }),
                ...(senderThreadId === undefined ? {} : { senderThreadId }),
                createdBy: input.createdBy,
                creationSource: input.creationSource,
                dispatchMode: { type: "queue_after_active" },
              });
              return {
                threadId: input.threadId!,
                projection: yield* orchestrator.getThreadProjection(input.threadId!),
                resumed: false,
              };
            }).pipe(Effect.orDie),
          admitChild: () => Effect.die("unused"),
          checkWorktreeBase: () => Effect.die("unused"),
          isNonGitProject: () => Effect.die("unused"),
          childWorktreeRepositories: () => Effect.die("unused"),
          retryPreparation: () => Effect.die("unused"),
          prepareRun: () => Effect.die("unused"),
          resolveClientWorkspaceStrategy: (input) =>
            Effect.succeed(
              input.workspaceStrategy as ThreadLaunchService.ThreadLaunchWorkspaceStrategy,
            ),
        }),
      ),
    ),
    Layer.succeed(HandoffDuplicateJudge, { judge: () => Effect.succeed({ matches: [] }) }),
    Layer.mock(LoomThreadConsult)({}),
    Layer.mock(GitWorkflowService.GitWorkflowService)({
      localStatus: () => Effect.succeed({ refName: "main" } as never),
    }),
  );

/**
 * Sloth on a socket of its own in `scope`: a Loom with one root thread, serving the hidden link
 * tools unless it is an older build, and holding a link back to cockpit.
 */
const serveSloth = Effect.fn("crossingTest.serveSloth")(function* (
  scope: Scope.Scope,
  options: {
    readonly olderBuild?: boolean;
    readonly ask?: LoomThreadConsult["Service"]["ask"];
    readonly launches?: Array<ThreadLaunchService.ThreadLaunchInput>;
  } = {},
) {
  const loom = yield* Layer.buildWithScope(
    Layer.fresh(
      makeHandlerTestLayer(
        options.launches !== undefined
          ? launchingStubs(options.launches)
          : options.ask === undefined
            ? DefaultServiceStubs
            : Layer.mergeAll(
                DefaultServiceStubs,
                Layer.mock(LoomThreadConsult)({ ask: options.ask }),
              ),
        namesOnly([{ environmentId: cockpitAsCallAsSeesIt, label: "cockpit" }]),
      ),
    ),
    scope,
  );
  yield* seedThread({ threadId: slothRoot, title: "Quokka snapshot retention" }).pipe(
    Effect.provideContext(loom),
  );
  yield* seedProviderThread(slothRoot, {
    driver: "pi",
    nativeId: "/sessions/sloth-root.jsonl",
    strength: "strong",
  }).pipe(Effect.provideContext(loom));
  const http = yield* Layer.buildWithScope(Layer.fresh(NodeHttpServer.layerTest), scope);
  const peer = yield* servePeer(
    sloth,
    options.olderBuild === true
      ? Layer.empty
      : Layer.effectDiscard(registerLinkTools).pipe(Layer.provide(Layer.succeedContext(loom))),
  ).pipe(Effect.provideContext(http), Effect.provideService(Scope.Scope, scope));
  return { ...peer, loom };
});

/**
 * Cockpit: a Loom with one root thread whose links are real, linked to `peer` with `access`. Every
 * hidden-tool call it sends passes through `tap`, which may rewrite its arguments. A `settings`
 * whose managed policy turns links off leaves it unlinked.
 */
const cockpitLinkedTo = Effect.fn("crossingTest.cockpitLinkedTo")(function* (
  peer: Effect.Success<ReturnType<typeof serveSloth>>,
  access: AuthMcpClientAccess = "full-access",
  tap: (args: Record<string, unknown>) => Effect.Effect<Record<string, unknown>> = Effect.succeed,
  settings = ServerSettings.layerTest(),
) {
  const linking = yield* Layer.build(
    layerLinkingEnvironment(cockpit, undefined, undefined, settings),
  );
  const links = Context.get(linking, PeerLinks.PeerLinks);
  if (links.disabled === undefined) yield* linkTo(links, peer, access);
  const client = Context.get(linking, PeerMcpClient.PeerMcpClient);
  const loom = yield* Layer.build(
    Layer.fresh(
      makeHandlerTestLayer(
        DefaultServiceStubs,
        Layer.mergeAll(
          Layer.succeed(PeerLinks.PeerLinks, links),
          Layer.succeed(PeerMcpClient.PeerMcpClient, {
            call: (input) =>
              Effect.flatMap(tap(input.arguments), (args) =>
                client.call({ ...input, arguments: args }),
              ),
          }),
        ),
      ),
    ),
  );
  yield* seedThread({ threadId: caller, title: "Backup audit" }).pipe(Effect.provideContext(loom));
  return {
    loom,
    settings: Context.get(linking, ServerSettings.ServerSettingsService),
    search: (payload: Record<string, unknown>) =>
      callAs(caller, linkedOrLocal("thread_search", payload), payload).pipe(
        Effect.provideContext(loom),
      ),
    consult: (payload: Record<string, unknown>) =>
      callAs(caller, linkedOrLocal("consult_thread", payload), payload).pipe(
        Effect.provideContext(loom),
      ),
    notify: (payload: Record<string, unknown>) =>
      callAs(caller, linkedOrLocal("notify_thread", payload), payload).pipe(
        Effect.provideContext(loom),
      ),
    /** A hand-off, from a project whose repository is `repositoryKey` (none by default). */
    handoff: (payload: Record<string, unknown>, repositoryKey?: string) =>
      callAs(caller, linkedOrLocal("goal_handoff", payload), payload).pipe(
        Effect.provideService(RepositoryIdentityResolver.RepositoryIdentityResolver, {
          resolve: () =>
            Effect.succeed(
              repositoryKey === undefined ? null : ({ canonicalKey: repositoryKey } as never),
            ),
        }),
        Effect.provideContext(loom),
      ),
  };
});

it.effect("a search crosses to sloth and comes back as sloth's threads", () =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const peer = yield* serveSloth(scope);
    const here = yield* cockpitLinkedTo(peer);

    const found = yield* here.search({ query: "quokka", environment: "Sloth" });
    assert.isFalse(found.isError, found.text);
    assert.include(
      found.text,
      '1 root thread(s) on sloth match "quokka", best first. Their reports are files on sloth; ask a thread with mcp__t3-code__linked_consult_thread (environment: "sloth") instead of reading them; if it is not among your tools, call tool_search with query "linked machine" and limit 4 first.',
    );
    assert.include(
      found.text,
      `[Quokka snapshot retention](t3-thread://v2/environment-sloth/${slothRoot}) (${slothRoot})`,
    );
    assert.notInclude(found.text, "report:");
    // By environment id too, and the thread is sloth's alone.
    const byId = yield* here.search({ query: "quokka", environment: "environment-sloth" });
    assert.include(byId.text, `(${slothRoot})`);
    assert.equal((yield* here.search({ query: "quokka" })).text, 'No thread matches "quokka".');
    yield* Scope.close(scope, Exit.void);
  }),
);

it.effect("a question crosses to sloth, and its answer is recorded on the asker with no edge", () =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const asked: Array<ConsultForkInput> = [];
    const here = yield* cockpitLinkedTo(
      yield* serveSloth(scope, {
        ask: (input) =>
          Effect.sync(() => {
            asked.push(input);
            return { answer: "Snapshots are kept for 30 days." };
          }),
      }),
    );

    const answered = yield* here.consult({
      name: "quokka",
      question: "How long are snapshots kept?",
      environment: "sloth",
    });
    assert.isFalse(answered.isError, answered.text);
    assert.equal(answered.text, "Snapshots are kept for 30 days.");
    assert.equal(asked[0]!.asker, "Backup audit (thread) on cockpit");
    assert.equal(asked[0]!.askerThreadId, caller);
    assert.equal(asked[0]!.targetThreadId, slothRoot);
    assert.equal(asked[0]!.sessionFile, "/sessions/sloth-root.jsonl");

    const recorded = yield* awaitStoredEvent({
      afterSequence: 0,
      threadId: caller,
      predicate: (event) => event.type === "thread.consult-recorded",
    }).pipe(Effect.provideContext(here.loom));
    assert.deepInclude(recorded.payload, {
      targetThreadId: slothRoot,
      targetTitle: "Quokka snapshot retention",
      targetEnvironment: { environmentId: sloth.environmentId, label: "sloth" },
    });
    assert.deepEqual(
      yield* Effect.flatMap(LoomStoreV2, (store) => store.consults.listByAsker(caller)).pipe(
        Effect.provideContext(here.loom),
      ),
      [],
    );
    yield* Scope.close(scope, Exit.void);
  }),
);

it.effect("stopping the asker's turn cancels the consult on sloth", () =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const polling = yield* Deferred.make<void>();
    const cancelled = yield* Deferred.make<void>();
    const here = yield* cockpitLinkedTo(
      yield* serveSloth(scope, {
        ask: () =>
          Effect.never.pipe(Effect.onInterrupt(() => Deferred.succeed(cancelled, undefined))),
      }),
      "full-access",
      (args) =>
        Effect.as(
          args["action"] === "poll" ? Deferred.succeed(polling, undefined) : Effect.void,
          args,
        ),
    );
    const asking = yield* here
      .consult({ threadId: slothRoot, question: "Still there?", environment: "sloth" })
      .pipe(Effect.forkScoped);
    yield* Deferred.await(polling);
    yield* Fiber.interrupt(asking);
    yield* Deferred.await(cancelled);
    yield* Scope.close(scope, Exit.void);
  }),
);

it.effect("a consult sloth no longer holds, as after a restart, tells the asker to ask again", () =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const here = yield* cockpitLinkedTo(
      yield* serveSloth(scope, { ask: () => Effect.never }),
      "full-access",
      (args) =>
        Effect.succeed(
          args["action"] === "poll" ? { ...args, consultId: "before-the-restart" } : args,
        ),
    );
    const lost = yield* here.consult({
      threadId: slothRoot,
      question: "Still there?",
      environment: "sloth",
    });
    assert.isTrue(lost.isError);
    assert.equal(
      lost.text,
      "sloth restarted while answering, so the question was lost. Ask again.",
    );
    yield* Scope.close(scope, Exit.void);
  }),
);

/** The messages a thread on `loom` holds. */
const messagesOn = (loom: Context.Context<Orchestrator.OrchestratorV2>, threadId: ThreadId) =>
  Effect.flatMap(Orchestrator.OrchestratorV2, (orchestrator) =>
    orchestrator.getThreadRecords(threadId, ["messages"]),
  ).pipe(
    Effect.map(({ messages }) => messages),
    Effect.provideContext(loom),
  );

it.effect(
  "a message crosses to sloth attributed to the cockpit thread, lands once when retried, and queues nothing here",
  () =>
    Effect.gen(function* () {
      const scope = yield* Scope.make();
      const sent: Array<Record<string, unknown>> = [];
      const peer = yield* serveSloth(scope);
      const here = yield* cockpitLinkedTo(peer, "full-access", (args) =>
        Effect.sync(() => {
          sent.push(args);
          return args;
        }),
      );

      const result = yield* here.notify({
        name: "quokka",
        message: "Snapshots older than 30 days can go.",
        environment: "sloth",
      });
      assert.isFalse(result.isError, result.text);
      assert.equal(
        result.text,
        "Notification delivered to thread «Quokka snapshot retention» on sloth: its next turn is starting with it. No reply arrives through mcp__t3-code__linked_notify_thread.",
      );
      const [message] = yield* messagesOn(peer.loom, slothRoot);
      assert.deepEqual(message!.linkedSender, {
        environmentId: cockpitAsCallAsSeesIt,
        threadId: caller,
        title: "Backup audit",
      });
      assert.isUndefined(message!.senderThreadId);
      // A user-role message, which the receiver's session profile reads to load its reply tools.
      assert.equal(message!.role, "user");
      assert.equal(message!.loom?.origin, "notify");
      assert.deepEqual(message!.loom?.controlPayload?.items, [
        {
          threadId: caller,
          title: "From Backup audit on cockpit",
          environmentId: cockpitAsCallAsSeesIt,
        },
      ]);
      assert.equal(
        message!.text,
        `Notification from thread «Backup audit» (thread, ${caller}; no parent/child relationship to you) on cockpit, sent via mcp__t3-code__linked_notify_thread:\n\nSnapshots older than 30 days can go.\n\nNo reply is owed. If this needs no action from you, absorb it and continue your work. If the sender asked for something back, reply with mcp__t3-code__linked_notify_thread (environment: "cockpit", threadId: ${caller}); if it is not among your tools, call tool_search with query "linked machine" and limit 4 first. Files it names are on that machine, not this one.`,
      );

      // The same call again, as a retry after a dropped connection: still one message there.
      const retried = yield* Effect.flatMap(PeerMcpClient.PeerMcpClient, (client) =>
        client.call({
          environmentId: sloth.environmentId,
          tool: LOOM_LINK_NOTIFY_TOOL,
          arguments: sent[0]!,
          limits: { runtimeMode: "full-access", interactionMode: "default" },
          sender: { environmentId: cockpitAsCallAsSeesIt, threadId: caller, title: "Backup audit" },
          success: LoomLinkNotifyResult,
        }),
      ).pipe(Effect.provideContext(here.loom));
      assert.equal(retried.status, "sent");
      assert.lengthOf(yield* messagesOn(peer.loom, slothRoot), 1);

      // Recorded here for the cap, with no row the local delivery rail or the board reads.
      const recorded = yield* awaitStoredEvent({
        afterSequence: 0,
        threadId: caller,
        predicate: (event) => event.type === "thread.peer-message-recorded",
      }).pipe(Effect.provideContext(here.loom));
      assert.deepInclude(recorded.payload, {
        recordId: String(sent[0]!["recordId"]),
        targetThreadId: slothRoot,
        targetEnvironment: { environmentId: sloth.environmentId, label: "sloth" },
      });
      const store = Context.get(here.loom, LoomStoreV2);
      assert.deepEqual(yield* store.peerMessages.listPending(), []);
      assert.equal(
        yield* store.peerMessages.countSent(caller, slothRoot, "1970-01-01T00:00:00.000Z"),
        0,
      );
      yield* Scope.close(scope, Exit.void);
    }),
);

it.effect("an ambiguous or unknown name on sloth sends nothing, and says so naming sloth", () =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const peer = yield* serveSloth(scope);
    const other = ThreadId.make("sloth-other");
    yield* seedThread({ threadId: other, title: "Quokka snapshot pruning" }).pipe(
      Effect.provideContext(peer.loom),
    );
    const here = yield* cockpitLinkedTo(peer);
    const result = yield* here.notify({
      name: "quokka snapshot",
      message: "Which of you owns pruning?",
      environment: "sloth",
    });
    assert.isFalse(result.isError, result.text);
    assert.include(result.text, "Multiple threads on sloth match that name.");
    assert.include(result.text, 'again with its threadId and environment: "sloth":');
    assert.include(result.text, `(threadId: ${slothRoot})`);
    assert.include(result.text, `(threadId: ${other})`);
    assert.lengthOf(yield* messagesOn(peer.loom, slothRoot), 0);
    assert.lengthOf(yield* messagesOn(peer.loom, other), 0);
    const missing = yield* here.notify({ name: "wombat", message: "Hi.", environment: "sloth" });
    assert.equal(missing.text, 'On sloth: No thread matches "wombat".');
    yield* Scope.close(scope, Exit.void);
  }),
);

/** Puts cockpit's caller on a goal, which gives it a sidecar row. */
const onAGoal = Effect.gen(function* () {
  const goalId = GoalId.make("goal:backup-audit");
  yield* (yield* LoomStoreV2).goals.upsert({
    id: goalId,
    projectId: ProjectId.make("project:loom-test"),
    slug: "backup-audit",
    title: "Backup audit",
    description: "",
  });
  yield* dispatch({
    type: "thread.goal.set",
    commandId: CommandId.make("command:backup-audit:goal-set"),
    threadId: caller,
    createdAt: DateTime.formatIso(yield* DateTime.now),
    goalId,
  });
});

it.effect("a finished root on sloth takes a message only once a later turn ran", () =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const peer = yield* serveSloth(scope);
    const here = yield* cockpitLinkedTo(peer);
    const target = ThreadId.make("sloth-finished");
    yield* Effect.gen(function* () {
      yield* seedThread({ threadId: target, role: "orchestrator" });
      yield* dispatch({
        type: "thread.outcome.set",
        commandId: CommandId.make("command:sloth-finished"),
        threadId: target,
        createdAt: DateTime.formatIso(yield* DateTime.now),
        outcome: "done",
      });
    }).pipe(Effect.provideContext(peer.loom));
    const notify = here.notify({ threadId: target, message: "Hi.", environment: "sloth" });

    const refused = yield* notify;
    assert.isTrue(refused.isError);
    assert.include(refused.text, "is finished or archived; it cannot be notified");
    assert.lengthOf(yield* messagesOn(peer.loom, target), 0);

    yield* TestClock.adjust("1 second");
    yield* seedRunningRun({ threadId: target }).pipe(Effect.provideContext(peer.loom));
    const sent = yield* notify;
    assert.isFalse(sent.isError, sent.text);
    assert.lengthOf(
      (yield* messagesOn(peer.loom, target)).filter((m) => m.loom?.origin === "notify"),
      1,
    );
    yield* Scope.close(scope, Exit.void);
  }),
);

it.effect("messages to sloth count toward the sender's hourly cap, refused before sending", () =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const peer = yield* serveSloth(scope);
    const here = yield* cockpitLinkedTo(peer);
    // A sidecar row, which holds the send log the cap reads.
    yield* onAGoal.pipe(Effect.provideContext(here.loom));

    const first = yield* here.notify({
      threadId: slothRoot,
      message: "One.",
      environment: "sloth",
    });
    assert.isFalse(first.isError, first.text);
    // Nine more this hour, each a second earlier (the log keeps one send per target and instant),
    // so the real send above is the tenth.
    yield* Effect.forEach(
      Array.from({ length: 9 }, (_, index) => index),
      (index) =>
        Effect.gen(function* () {
          yield* dispatch({
            type: "thread.peer-message.record",
            commandId: CommandId.make(`command:earlier-send:${index}`),
            threadId: caller,
            createdAt: DateTime.formatIso(
              DateTime.subtract(yield* DateTime.now, { seconds: index + 1 }),
            ),
            recordId: `earlier-send-${index}`,
            targetThreadId: slothRoot,
            targetTitle: "Quokka snapshot retention",
            message: "Earlier.",
            framedMessage: "Earlier.",
            targetEnvironment: { environmentId: sloth.environmentId, label: "sloth" },
          });
        }).pipe(Effect.provideContext(here.loom)),
    );

    const capped = yield* here.notify({ name: "quokka", message: "Two.", environment: "sloth" });
    assert.isTrue(capped.isError);
    assert.equal(
      capped.text,
      `mcp__t3-code__linked_notify_thread rate cap reached: at most 10 notifications per hour from ${caller} to ${slothRoot}. The recipient owes no reply; use mcp__t3-code__linked_consult_thread with environment: "sloth" if you need an answer; if it is not among your tools, call tool_search with query "linked machine" and limit 4 first.`,
    );
    assert.lengthOf(yield* messagesOn(peer.loom, slothRoot), 1);
    yield* Scope.close(scope, Exit.void);
  }),
);

const handoff = {
  title: "NAS snapshot retention",
  description: "Keep NAS snapshots within the retention policy.",
  brief: "Check the NAS keeps 30 days of snapshots and prune the rest.",
  project: "Loom test project",
  environment: "sloth",
  clientRequestId: "handoff-1",
};

it.effect(
  "a hand-off crosses to sloth as a new root with its goal, origin and footer, and a retry returns it",
  () =>
    Effect.gen(function* () {
      const scope = yield* Scope.make();
      const launches: Array<ThreadLaunchService.ThreadLaunchInput> = [];
      const peer = yield* serveSloth(scope, { launches });
      // Sloth's own default model, which a thread started by hand there gets.
      const slothModel = { ...testModelSelection, model: "sloth-default" };
      yield* Context.get(peer.loom, ServerSettings.ServerSettingsService).updateSettings({
        defaultModelSelection: slothModel,
      });
      const here = yield* cockpitLinkedTo(peer);
      // The launcher is on a goal, so it has the sidecar row a hand-off is recorded on.
      yield* onAGoal.pipe(Effect.provideContext(here.loom));
      const store = Context.get(here.loom, LoomStoreV2);

      const result = yield* here.handoff(handoff);
      assert.isFalse(result.isError, result.text);
      const [, goalId, threadId] = result.text.match(
        /^Handed off new goal (\S+) .*\(t3-thread:\/\/v2\/environment-sloth\/([^)\s]+)\)/,
      )!;
      assert.equal(
        result.text,
        `Handed off new goal ${goalId} (NAS snapshot retention) to sloth, in its project 'Loom test project': its root session [NAS snapshot retention](t3-thread://v2/environment-sloth/${threadId}) is starting on your brief there. To message or ask it, call mcp__t3-code__linked_notify_thread or mcp__t3-code__linked_consult_thread with environment: "sloth" and threadId ${threadId}; if they are not among your tools, call tool_search with query "linked machine" and limit 4 first.`,
      );

      // Sloth: a root on its own goal, started by the cockpit thread at the sender's modes.
      const [launch] = launches;
      assert.equal(launch!.threadId, threadId);
      assert.isTrue(launch!.reuseExistingThread);
      assert.deepEqual(launch!.modelSelection, slothModel);
      assert.deepEqual([launch!.runtimeMode, launch!.interactionMode], ["full-access", "default"]);
      const footer = `---\nHanded off from thread «Backup audit» (${caller}) on cockpit. To message or ask it, call mcp__t3-code__linked_notify_thread or mcp__t3-code__linked_consult_thread with environment: "cockpit" and threadId: "${caller}"; if they are not among your tools, call tool_search with query "linked machine" and limit 4 first. Files it names are on that machine, not this one.`;
      assert.equal(launch!.initialMessage!.text, `${handoff.brief}\n\n${footer}`);
      const [message] = yield* messagesOn(peer.loom, ThreadId.make(threadId!));
      assert.deepEqual(message!.linkedSender, {
        environmentId: cockpitAsCallAsSeesIt,
        threadId: caller,
        title: "Backup audit",
        receiverLabel: "sloth",
      });
      assert.isUndefined(message!.senderThreadId);
      // A user-role message, which the receiver's session profile reads to load its reply tools.
      assert.equal(message!.role, "user");
      const shell = (yield* Effect.flatMap(Orchestrator.OrchestratorV2, (orchestrator) =>
        orchestrator.getThreadShell(ThreadId.make(threadId!)),
      ).pipe(Effect.provideContext(peer.loom)))!;
      assert.equal(shell.linkOrigin?.access, "full-access");
      assert.isNull(shell.lineage.parentThreadId);
      const slothStore = Context.get(peer.loom, LoomStoreV2);
      const row = (yield* slothStore.getWorkstream(ThreadId.make(threadId!)))!;
      assert.equal(row.goalId, goalId);
      assert.equal((yield* slothStore.goals.get(GoalId.make(goalId!)))!.title, handoff.title);
      assert.deepEqual(row.handoffOrigin, {
        threadId: caller,
        initiatedBy: "agent",
        environment: { environmentId: cockpitAsCallAsSeesIt, label: "cockpit" },
        title: "Backup audit",
      });

      // Cockpit: the launcher records where it went.
      assert.deepInclude((yield* store.getWorkstream(caller))!.handoffDestinations[0]!, {
        goalId: GoalId.make(goalId!),
        threadId: ThreadId.make(threadId!),
        drafterThreadId: caller,
        environment: { environmentId: sloth.environmentId, label: "sloth" },
        title: handoff.title,
      });

      // The same call again, as a retry: the same thread, and still one goal there.
      const retried = yield* here.handoff(handoff);
      assert.equal(retried.text, result.text);
      assert.lengthOf(
        (yield* slothStore.goals.listByProject(shell.projectId)).filter(
          (goal) => goal.title === handoff.title,
        ),
        1,
      );
      assert.lengthOf((yield* store.getWorkstream(caller))!.handoffDestinations, 1);
      yield* Scope.close(scope, Exit.void);
    }),
);

it.effect("a hand-off sloth has no project for lists sloth's projects and starts nothing", () =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const launches: Array<ThreadLaunchService.ThreadLaunchInput> = [];
    const here = yield* cockpitLinkedTo(yield* serveSloth(scope, { launches }));

    const named = yield* here.handoff({ ...handoff, project: "Media library" });
    assert.equal(
      named.text,
      "No project on sloth is called 'Media library'. Its projects: 'Loom test project'.",
    );
    const { project: _project, ...unnamed } = handoff;
    const byRepository = yield* here.handoff(unnamed, "github.com/acme/app");
    assert.equal(
      byRepository.text,
      "No project on sloth holds this project's repository (github.com/acme/app). Pass `project` as one of: 'Loom test project'.",
    );
    assert.lengthOf(launches, 0);
    yield* Scope.close(scope, Exit.void);
  }),
);

it.effect(
  "a local hand-off naming a linked machine as its project points at linked_goal_handoff",
  () =>
    Effect.gen(function* () {
      const scope = yield* Scope.make();
      const launches: Array<ThreadLaunchService.ThreadLaunchInput> = [];
      const here = yield* cockpitLinkedTo(yield* serveSloth(scope, { launches }));
      const { environment: _environment, ...local } = handoff;

      const named = yield* here.handoff({ ...local, project: "Sloth" });
      assert.equal(
        named.text,
        `'Sloth' is a linked machine, not a project on this one. To start the goal there, call mcp__t3-code__linked_goal_handoff with environment: "Sloth" and the same title, brief and description; if it is not among your tools, call tool_search with query "linked machine" and limit 4 first.`,
      );
      assert.lengthOf(launches, 0);
      yield* Scope.close(scope, Exit.void);
    }),
);

it.effect("sloth refuses a link below full access, naming cockpit as it calls it", () =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const here = yield* cockpitLinkedTo(yield* serveSloth(scope), "auto");
    const refused = yield* here.search({ query: "quokka", environment: "sloth" });
    assert.isTrue(refused.isError);
    assert.equal(
      refused.text,
      "On sloth: The link from cockpit has auto access; threads on another machine reach threads here only over a full-access link. The human can link again with full access.",
    );
    yield* Scope.close(scope, Exit.void);
  }),
);

// loom: links are always on unless a managed policy turns them off (DL-3525); off there is
// upstream's 403, pinned with the other wordings below.
it.effect("nothing crosses while a managed policy turns links off here", () =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const peer = yield* serveSloth(scope);
    const here = yield* cockpitLinkedTo(
      peer,
      undefined,
      undefined,
      ServerSettings.layerTest(
        {},
        { organization: "Example Corp", lockedSettings: [], limits: { linkedEnvironments: false } },
      ),
    );
    const disabled = Context.get(here.loom, PeerLinks.PeerLinks).disabled;
    assert.isDefined(disabled);
    assert.equal((yield* here.search({ query: "quokka", environment: "sloth" })).text, disabled);
    yield* Scope.close(scope, Exit.void);
  }),
);

it.effect("upstream's failure wordings still read as the §5.2 sentences", () =>
  Effect.gen(function* () {
    // An older build there: upstream's MCP server does not know the tool.
    const olderScope = yield* Scope.make();
    const older = yield* cockpitLinkedTo(yield* serveSloth(olderScope, { olderBuild: true }));
    assert.equal(
      (yield* older.search({ query: "quokka", environment: "sloth" })).text,
      linkFailure.olderBuild("sloth"),
    );
    yield* Scope.close(olderScope, Exit.void);

    // Revoked there: upstream's 401.
    const scope = yield* Scope.make();
    const peer = yield* serveSloth(scope);
    const here = yield* cockpitLinkedTo(peer);
    const [session] = yield* peer.linkedSessions;
    yield* peer.auth.revokeSession(session!.sessionId);
    assert.equal(
      (yield* here.search({ query: "quokka", environment: "sloth" })).text,
      linkFailure.noLongerAccepts("sloth"),
    );

    // Asleep: `PeerLinks.resolve` finds no address answering in time.
    yield* Ref.set(peer.asleep, true);
    const asleep = yield* here
      .search({ query: "quokka", environment: "sloth" })
      .pipe(Effect.forkScoped);
    yield* Queue.take(peer.unanswered);
    yield* TestClock.adjust(PeerLinks.probeTimeout(peer.url));
    assert.equal(
      (yield* Fiber.join(asleep)).text,
      linkFailure.didNotAnswer("sloth", LOOM_LINK_SEARCH_TOOL),
    );
    yield* Scope.close(scope, Exit.void);

    // The address resolved, then the handshake or the reply was lost, or the address answered a
    // 5xx at the handshake or mid-call (shutting down, a tunnel timing out, a relay with no machine).
    const failCall = Effect.fn("test.failCall")(function* (client: HttpClient.HttpClient) {
      const peer = yield* Layer.build(
        PeerMcpClient.layer.pipe(
          Layer.provide(Layer.succeed(HttpClient.HttpClient, client)),
          Layer.provide(
            Layer.mock(ServerEnvironment.ServerEnvironment)({
              getDescriptor: Effect.succeed(cockpit),
            }),
          ),
          Layer.provide(
            Layer.mock(PeerLinks.PeerLinks)({
              resolve: () =>
                Effect.succeed({
                  link: {
                    environmentId: sloth.environmentId,
                    label: "sloth",
                    urls: ["http://sloth.invalid"],
                    access: "full-access",
                    linkedAt: DateTime.makeUnsafe(0),
                    expiresAt: DateTime.makeUnsafe(1),
                    lastReachedAt: null,
                    lastError: null,
                  },
                  url: "http://sloth.invalid",
                  token: "fixture",
                  capabilities: sloth.capabilities,
                }),
              recordOutcome: () => Effect.void,
            }),
          ),
        ),
      );
      const failure = yield* Context.get(peer, PeerMcpClient.PeerMcpClient)
        .call({
          environmentId: sloth.environmentId,
          tool: LOOM_LINK_SEARCH_TOOL,
          arguments: {},
          limits: { runtimeMode: "full-access", interactionMode: "default" },
          success: LoomLinkSearchResult,
        })
        .pipe(Effect.flip);
      return describeLinkFailure("sloth", LOOM_LINK_SEARCH_TOOL, failure);
    });
    // Answers each request with the next status; the handshake's carries a session id.
    const answering = (...statuses: ReadonlyArray<number>) => {
      let next = 0;
      return HttpClient.make((request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new Response(null, {
              status: statuses[next++] ?? 503,
              headers: { "mcp-session-id": "fixture" },
            }),
          ),
        ),
      );
    };
    // Answers the handshake, then drops the connection once the tool request has left.
    const droppingAfterHandshake = () => {
      let next = 0;
      return HttpClient.make((request) =>
        next++ < 2
          ? Effect.succeed(
              HttpClientResponse.fromWeb(
                request,
                new Response(null, {
                  status: next === 1 ? 200 : 202,
                  headers: { "mcp-session-id": "fixture" },
                }),
              ),
            )
          : Effect.fail(
              new HttpClientError.HttpClientError({
                reason: new HttpClientError.TransportError({ request }),
              }),
            ),
      );
    };
    for (const client of [
      HttpClient.make((request) =>
        Effect.fail(
          new HttpClientError.HttpClientError({
            reason: new HttpClientError.TransportError({ request }),
          }),
        ),
      ),
      answering(503),
      answering(200, 202, 524),
      droppingAfterHandshake(),
    ])
      assert.equal(
        yield* failCall(client),
        linkFailure.didNotAnswer("sloth", LOOM_LINK_SEARCH_TOOL),
      );

    // Off there: its managed policy turns links off, so upstream's `/mcp` answers 403.
    assert.equal(yield* failCall(answering(403)), linkFailure.offThere("sloth"));
  }),
);

it.effect(
  "the hidden tools refuse anything but a link session, and a link call naming no sending thread",
  () =>
    Effect.gen(function* () {
      const scope = {
        environmentId: sloth.environmentId,
        requestNamespace: "test",
        issuedAt: 1,
        capabilities: new Set<McpInvocationContext.McpCapability>(["orchestration"]),
        thread: undefined,
      };
      const outside = yield* requireLinkCaller(false).pipe(
        Effect.provideService(McpInvocationContext.McpInvocationContext, {
          ...scope,
          client: { sessionId: "outside", label: "Claude Desktop", access: "full-access" },
        }),
        Effect.flip,
      );
      assert.equal(
        outside.message,
        "Only another Loom environment reaches this tool, over its link to this one.",
      );
      const unnamed = yield* requireLinkCaller(true).pipe(
        Effect.provideService(McpInvocationContext.McpInvocationContext, {
          ...scope,
          client: {
            sessionId: "link",
            label: "T3 Code · cockpit",
            access: "full-access",
            linked: true,
          },
        }),
        Effect.flip,
      );
      assert.equal(
        unnamed.message,
        "The linked call names no sending thread, so it cannot be attributed.",
      );
    }).pipe(Effect.provide(namesOnly([]))),
);

it.effect("a machine is named by its id, else its label in any case, and never guessed", () =>
  Effect.gen(function* () {
    const find = (ref: string) =>
      findMachine(ref).pipe(
        Effect.match({ onFailure: (error) => error.message, onSuccess: (m) => m.environmentId }),
      );
    assert.equal(yield* find("SLOTH"), "environment-sloth");
    assert.equal(yield* find("environment-nas"), "environment-nas");
    assert.equal(
      yield* find("cockpit"),
      'No linked machine is called "cockpit". Linked machines: sloth (environment-sloth), Box (environment-box), box (environment-nas). Only the human links a machine, in Settings → Environments.',
    );
    assert.equal(
      yield* find("box"),
      'Two linked machines are called "box": Box (environment-box), box (environment-nas). Pass the environment id.',
    );
    assert.equal(
      yield* findMachine("sloth").pipe(
        Effect.provide(namesOnly([])),
        Effect.match({ onFailure: (error) => error.message, onSuccess: String }),
      ),
      "This machine has no linked machines. Only the human links one, in Settings → Environments.",
    );
  }).pipe(
    Effect.provide(
      namesOnly([
        { environmentId: sloth.environmentId, label: "sloth" },
        { environmentId: EnvironmentId.make("environment-box"), label: "Box" },
        { environmentId: EnvironmentId.make("environment-nas"), label: "box" },
      ]),
    ),
  ),
);
