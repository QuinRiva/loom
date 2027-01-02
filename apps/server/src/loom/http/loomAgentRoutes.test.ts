/**
 * `/loom/agent` over HTTP with real `McpSessionRegistry` credentials: `humanEngaged` reads only the
 * engagement stamp, a child's profile drops `ask_user_question`, ask + wait deliver an answer,
 * cache warming reaches the broadcast, a parked gate coder keeps warm, `workstream`-less is refused;
 * deployctl's restart warning needs an operate-scoped environment session.
 */
import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { AuthOrchestrationOperateScope, AuthOrchestrationReadScope } from "@t3tools/contracts/auth";
import {
  CommandId,
  EventId,
  MessageId,
  RuntimeRequestId,
  type ThreadId,
} from "@t3tools/contracts/baseSchemas";
import { DOCUMENT_QUERY_ROLE } from "@t3tools/contracts/orchestrationV2.loom";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { LoomDeployEvent, LoomDeployRestartReason } from "@t3tools/contracts/rpc.loom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as HttpBody from "effect/http/HttpBody";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpRouter from "effect/http/HttpRouter";

import * as EnvironmentAuth from "../../auth/EnvironmentAuth.ts";
import * as ServerConfig from "../../config.ts";
import * as ServerEnvironment from "../../environment/ServerEnvironment.ts";
import type { McpCapability } from "../../mcp/McpInvocationContext.ts";
import * as McpSessionRegistry from "../../mcp/McpSessionRegistry.ts";
import * as EventSink from "../../orchestration-v2/EventSink.ts";
import { LINKED_REPLY_TOOLS, SCHEDULING } from "../../mcp/toolkits/workstream/families.ts";
import {
  dispatch,
  LoomOrchestratorTestLayer,
  seedRunningRun,
  seedThread,
  spawnChild,
} from "../testkit/loomOrchestratorLayer.ts";
import {
  LoomCacheBroadcast,
  layer as LoomCacheBroadcastLayer,
} from "../projection/LoomCacheBroadcast.ts";
import { LoomDeploy } from "../deploy/LoomDeploy.ts";
import { documentQueryClient } from "../query/queryPosture.ts";
import { reactToAskEvent } from "../userInput/askUserQuestion.ts";
import { LoomAgentRoutesLive } from "./loomAgentRoutes.ts";

const ASK = "mcp__t3-code__ask_user_question";
const NOTIFY = "mcp__t3-code__notify_thread";

/** Restart warnings land on a queue the test reads back as the event stream. */
const DeployTestLayer = Layer.unwrap(
  Effect.map(Queue.unbounded<LoomDeployEvent>(), (queue) =>
    Layer.mock(LoomDeploy)({
      restarting: (releaseId: string, reason: LoomDeployRestartReason) =>
        Queue.offer(queue, { type: "restarting", at: "now", reason, releaseId }).pipe(
          Effect.asVoid,
        ),
      events: Stream.fromQueue(queue),
    }),
  ),
);

/** `Bearer operate` and `Bearer read` are sessions with that scope; anything else is no credential. */
const EnvironmentAuthTestLayer = Layer.mock(EnvironmentAuth.EnvironmentAuth)({
  authenticateHttpRequest: (request) => {
    const scope = {
      "Bearer operate": AuthOrchestrationOperateScope,
      "Bearer read": AuthOrchestrationReadScope,
    }[request.headers.authorization ?? ""];
    return scope === undefined
      ? Effect.fail(new EnvironmentAuth.ServerAuthMissingCredentialError({}))
      : Effect.succeed({
          sessionId: "session" as never,
          subject: "deployctl",
          method: "bearer" as never,
          scopes: [scope],
        });
  },
});

const TestLayer = HttpRouter.serve(LoomAgentRoutesLive, {
  disableListenLog: true,
  disableLogger: true,
}).pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      McpSessionRegistry.layer,
      LoomCacheBroadcastLayer,
      DeployTestLayer,
      EnvironmentAuthTestLayer,
    ),
  ),
  Layer.provide(
    Layer.mock(ServerEnvironment.ServerEnvironment)({
      getEnvironmentId: Effect.succeed("environment-loom-agent" as never),
    }),
  ),
  Layer.provideMerge(NodeHttpServer.layerTest),
  Layer.provideMerge(LoomOrchestratorTestLayer),
  Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-agent-" })),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

const credential = (
  threadId: ThreadId,
  capabilities: ReadonlyArray<McpCapability>,
  readOnly = false,
) =>
  Effect.gen(function* () {
    const registry = yield* McpSessionRegistry.McpSessionRegistry;
    const issued = yield* registry.issue({
      threadId,
      providerInstanceId: ProviderInstanceId.make("codex"),
      capabilities: new Set(capabilities),
      ...(readOnly && {
        client: { sessionId: "consult-1", label: "consult fork", access: "read-only" as const },
      }),
    });
    return issued.config.authorizationHeader;
  });

const call = (authorization: string, method: "GET" | "POST", path: string, body?: unknown) =>
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const url = `/loom/agent${path}`;
    const response = yield* (
      method === "GET"
        ? client.get(url, { headers: { authorization } })
        : client.post(url, {
            headers: { authorization },
            body: HttpBody.jsonUnsafe(body),
          })
    ).pipe(Effect.orDie);
    return { status: response.status, body: (yield* response.json.pipe(Effect.orDie)) as any };
  });

/**
 * A user-role message as committed, with the `loom` stamp the dispatcher would have set; `linked`
 * makes it a message from a thread on a linked machine.
 */
const seedUserMessage = (threadId: ThreadId, id: string, humanAuthored: boolean, linked = false) =>
  Effect.gen(function* () {
    const now = yield* DateTime.now;
    yield* (yield* EventSink.EventSinkV2).write({
      events: [
        {
          id: EventId.make(`event:${id}`),
          type: "message.updated",
          threadId,
          occurredAt: now,
          payload: {
            id: MessageId.make(id),
            threadId,
            runId: null,
            nodeId: null,
            role: "user",
            text: id,
            attachments: [],
            streaming: false,
            createdBy: "user",
            creationSource: humanAuthored ? "web" : "server",
            loom: { humanAuthored },
            ...(linked
              ? {
                  linkedSender: {
                    environmentId: "environment-sloth" as never,
                    threadId: "sloth-root" as ThreadId,
                    title: "Backup audit",
                  },
                }
              : {}),
            createdAt: now,
            updatedAt: now,
          },
        },
      ],
    });
  });

it.layer(TestLayer)("Loom agent routes", (it) => {
  it.effect("humanEngaged counts only stamped human messages, never a usage-limit resume", () =>
    Effect.gen(function* () {
      const { threadId } = yield* seedThread({ threadId: "routes-root" as ThreadId });
      const auth = yield* credential(threadId, ["workstream"]);
      // Upstream's limit-resume is createdBy user; the stamp says it is not a person.
      yield* seedUserMessage(threadId, "message:routes:limit-resume", false);
      const before = yield* call(auth, "GET", "/session-profile");
      assert.equal(before.status, 200);
      assert.isFalse(before.body.humanEngaged);
      assert.isFalse(before.body.hasParent);
      assert.include(before.body.activeTools, ASK); // the root orchestrator keeps human-input resident
      assert.include(before.body.denyList, "mcp__t3-code__delegate_task");
      // Its `scheduling` toolset spares it the scheduled-task tools the deny-list withholds from other roles.
      assert.include(before.body.activeTools, "mcp__t3-code__schedule_task");
      assert.notInclude(before.body.denyList, "mcp__t3-code__schedule_task");
      assert.match(before.body.promptDebugPath, /prompt-debug\/routes-root\.md$/);
      // The extension's prompt-debug part writes there with plain fs: the directory must exist.
      assert.isTrue(
        yield* (yield* FileSystem.FileSystem).exists(
          before.body.promptDebugPath.replace(/\/routes-root\.md$/, ""),
        ),
      );

      yield* seedUserMessage(threadId, "message:routes:human", true);
      assert.isTrue((yield* call(auth, "GET", "/session-profile")).body.humanEngaged);
    }),
  );

  it.effect(
    "a child nobody has written to does not keep mcp__t3-code__ask_user_question resident",
    () =>
      Effect.gen(function* () {
        const { threadId: parent } = yield* seedThread({ threadId: "routes-parent" as ThreadId });
        const child = "routes-child" as ThreadId;
        yield* spawnChild({ parentThreadId: parent, threadId: child, role: "orchestrator" });
        const profile = (yield* call(
          yield* credential(child, ["workstream"]),
          "GET",
          "/session-profile",
        )).body;
        assert.isTrue(profile.hasParent);
        assert.isFalse(profile.humanEngaged);
        assert.notInclude(profile.activeTools, ASK);
        assert.include(profile.activeTools, "mcp__t3-code__workstream_spawn");
      }),
  );

  it.effect(
    "a coder child gets the parent-message tool once a person has written, not before",
    () =>
      Effect.gen(function* () {
        const { threadId: parent } = yield* seedThread({
          threadId: "routes-notify-parent" as ThreadId,
        });
        const child = "routes-notify-child" as ThreadId;
        yield* spawnChild({ parentThreadId: parent, threadId: child, role: "coder" });
        const auth = yield* credential(child, ["workstream"]);
        const before = (yield* call(auth, "GET", "/session-profile")).body;
        assert.notInclude(before.activeTools, NOTIFY);
        yield* seedUserMessage(child, "routes-notify-human", true);
        const after = (yield* call(auth, "GET", "/session-profile")).body;
        assert.isTrue(after.humanEngaged);
        assert.include(after.activeTools, NOTIFY);
        assert.notInclude(after.denyList, NOTIFY);
      }),
  );

  it.effect(
    "a thread holding a message from a linked machine gets the reply tools; a child keeps its human-input rule",
    () =>
      Effect.gen(function* () {
        const { threadId: root } = yield* seedThread({
          threadId: "routes-crossed-root" as ThreadId,
        });
        const child = "routes-crossed-child" as ThreadId;
        yield* spawnChild({ parentThreadId: root, threadId: child, role: "coder" });
        const profileOf = (threadId: ThreadId) =>
          Effect.flatMap(credential(threadId, ["workstream"]), (auth) =>
            call(auth, "GET", "/session-profile"),
          ).pipe(Effect.map((response) => response.body));
        for (const threadId of [root, child])
          for (const tool of LINKED_REPLY_TOOLS)
            assert.notInclude((yield* profileOf(threadId)).activeTools, tool);
        yield* seedUserMessage(root, "message:routes:crossed-root", false, true);
        yield* seedUserMessage(child, "message:routes:crossed-child", false, true);
        const crossedRoot = yield* profileOf(root);
        const crossedChild = yield* profileOf(child);
        for (const tool of LINKED_REPLY_TOOLS) {
          assert.include(crossedRoot.activeTools, tool);
          assert.include(crossedChild.activeTools, tool);
        }
        // Search and hand-off stay behind tool_search; a child nobody wrote to still has no ask.
        assert.notInclude(crossedRoot.activeTools, "mcp__t3-code__linked_goal_handoff");
        assert.isFalse(crossedChild.humanEngaged);
        assert.notInclude(crossedChild.activeTools, ASK);
        assert.notInclude(crossedChild.activeTools, NOTIFY);
      }),
  );

  it.effect(
    "a role with no tool profile is served the orchestrator's less scheduling, not every tool",
    () =>
      Effect.gen(function* () {
        const { threadId: parent } = yield* seedThread({
          threadId: "routes-free-parent" as ThreadId,
        });
        const profileOf = (threadId: ThreadId, role: string) =>
          Effect.gen(function* () {
            yield* spawnChild({ parentThreadId: parent, threadId, role });
            return (yield* call(
              yield* credential(threadId, ["workstream"]),
              "GET",
              "/session-profile",
            )).body;
          });
        const orchestrator = yield* profileOf("routes-free-orch" as ThreadId, "orchestrator");
        const freeText = yield* profileOf("routes-free-text" as ThreadId, "work-hygiene sweep");
        // The orchestrator's tools less scheduling, which only a role naming its tools can keep.
        assert.deepEqual(
          freeText.activeTools,
          orchestrator.activeTools.filter((name: string) => !SCHEDULING.includes(name as never)),
        );
        assert.include(freeText.denyList, "mcp__t3-code__schedule_task");
        assert.include(freeText.activeTools, "mcp__t3-code__workstream_spawn");
        assert.notInclude(freeText.activeTools, "mcp__t3-code__preview_open");
      }),
  );

  // The tool declaration is the author's prompt-cache key: a query thread the human talks to must
  // still declare what its un-engaged child author declares, and keep its own prompt capture.
  it.effect("a query thread is profiled as its author for human input, as itself for capture", () =>
    Effect.gen(function* () {
      const { threadId: parent } = yield* seedThread({ threadId: "routes-q-parent" as ThreadId });
      const author = "routes-q-author" as ThreadId;
      yield* spawnChild({ parentThreadId: parent, threadId: author, role: "planner" });
      const query = "routes-q-query" as ThreadId;
      yield* spawnChild({
        parentThreadId: null,
        threadId: query,
        role: DOCUMENT_QUERY_ROLE,
        forkFromThreadId: author,
      });
      yield* seedUserMessage(query, "message:routes:q-human", true);
      const issued = yield* (yield* McpSessionRegistry.McpSessionRegistry).issue({
        threadId: query,
        providerInstanceId: ProviderInstanceId.make("codex"),
        capabilities: new Set(["workstream"]),
        client: documentQueryClient(query),
      });
      const profile = (yield* call(issued.config.authorizationHeader, "GET", "/session-profile"))
        .body;
      assert.deepInclude(profile, { hasParent: true, humanEngaged: false });
      assert.notInclude(profile.activeTools, ASK);
      assert.match(profile.promptDebugPath, /prompt-debug\/routes-q-query\.md$/);
    }),
  );

  it.effect("an open ask returns at once; a blocking ask's wait returns the answer", () =>
    Effect.gen(function* () {
      const { threadId } = yield* seedThread({ threadId: "routes-ask" as ThreadId });
      yield* seedRunningRun({ threadId });
      const auth = yield* credential(threadId, ["workstream"]);
      const questions = [
        {
          header: "Ship",
          question: "Ship it?",
          options: [
            { label: "Yes", description: "Merge." },
            { label: "No", description: "Hold." },
          ],
        },
      ];
      const open = yield* call(auth, "POST", "/user-input/ask", {
        toolCallId: "call-0",
        questions,
      });
      assert.equal(open.status, 200);
      assert.include(open.body.rendered, 'Open on this thread as "Ship"');

      const opened = yield* call(auth, "POST", "/user-input/ask", {
        toolCallId: "call-1",
        questions,
        blocking: true,
      });
      assert.equal(opened.status, 200);
      assert.isUndefined(opened.body.rendered);
      const requestId = RuntimeRequestId.make(opened.body.requestId);

      const result = yield* dispatch({
        type: "runtime-request.respond",
        commandId: CommandId.make("command:routes:respond"),
        threadId,
        requestId,
        answers: { q1: "No" },
      });
      yield* Effect.forEach(result.storedEvents, (stored) => reactToAskEvent(stored.event), {
        discard: true,
      });

      const waited = yield* call(auth, "GET", `/user-input/${encodeURIComponent(requestId)}/wait`);
      assert.deepEqual(waited.body, {
        pending: false,
        rendered: "The user answered:\n- Ship it?: No",
      });

      const invalid = yield* call(auth, "POST", "/user-input/ask", { questions: [] });
      assert.equal(invalid.status, 409);
      assert.include(invalid.body.message, "between 1 and 4 questions");
    }),
  );

  it.effect("the cache-warming plan reaches the caller's cache row; anything else is a 400", () =>
    Effect.gen(function* () {
      const { threadId } = yield* seedThread({ threadId: "routes-cache" as ThreadId });
      const auth = yield* credential(threadId, ["workstream"]);
      const post = (body: unknown) =>
        HttpClient.HttpClient.use((client) =>
          client.post("/loom/agent/cache-warming", {
            headers: { authorization: auth },
            body: HttpBody.jsonUnsafe(body),
          }),
        ).pipe(
          Effect.map((response) => response.status),
          Effect.orDie,
        );
      assert.equal(yield* post({ warming: "scheduled" }), 204);
      assert.equal(yield* post({ warming: "soon" }), 400);
      const first = yield* (yield* LoomCacheBroadcast).coalesced.pipe(Stream.runHead);
      assert.deepEqual(Option.getOrThrow(first), { threadId, patch: { warming: "scheduled" } });
    }),
  );

  it.effect(
    "a coder parked under a live reviewer is kept warm until the reviewer is cancelled",
    () =>
      Effect.gen(function* () {
        const { threadId: parent } = yield* seedThread({
          threadId: "routes-gate-parent" as ThreadId,
        });
        const coder = "routes-gate-coder" as ThreadId;
        const reviewer = "routes-gate-reviewer" as ThreadId;
        yield* spawnChild({ parentThreadId: parent, threadId: coder, graphKey: "coder" });
        yield* spawnChild({
          parentThreadId: parent,
          threadId: reviewer,
          graphKey: "reviewer",
          blockedBy: [coder],
          routes: [
            { on: ["needs_rework"], kind: "loop", to: coder },
            { on: ["clean"], kind: "resolve" },
          ],
        });
        const auth = yield* credential(coder, ["workstream"]);
        const ask = () => call(auth, "GET", "/gate-keep-alive");
        assert.deepEqual((yield* ask()).body, { keepAlive: false, counterpartThreadId: null });
        const createdAt = DateTime.formatIso(yield* DateTime.now);
        yield* dispatch({
          type: "thread.work.submit",
          commandId: CommandId.make("command:routes:gate-submit"),
          threadId: coder,
          createdAt,
          reportPath: "/reports/coder.md",
        });
        assert.deepEqual((yield* ask()).body, { keepAlive: true, counterpartThreadId: reviewer });
        yield* dispatch({
          type: "thread.outcome.set",
          commandId: CommandId.make("command:routes:gate-cancel"),
          threadId: reviewer,
          createdAt,
          outcome: "cancelled",
        });
        assert.deepEqual((yield* ask()).body, { keepAlive: false, counterpartThreadId: null });
        const fork = yield* credential(coder, ["workstream"], true);
        assert.equal((yield* call(fork, "GET", "/gate-keep-alive")).status, 403);
      }),
  );

  it.effect("a read-only consult fork cannot ask a human or touch the target's cache gauge", () =>
    Effect.gen(function* () {
      const { threadId } = yield* seedThread({ threadId: "routes-consult" as ThreadId });
      yield* seedRunningRun({ threadId });
      const auth = yield* credential(threadId, ["workstream"], true);
      const ask = yield* call(auth, "POST", "/user-input/ask", {
        toolCallId: "call-1",
        questions: [
          {
            header: "Ship",
            question: "Ship it?",
            options: [
              { label: "Yes", description: "Merge." },
              { label: "No", description: "Hold." },
            ],
          },
        ],
      });
      assert.equal(ask.status, 403);
      assert.equal(
        (yield* call(auth, "POST", "/cache-warming", { warming: "scheduled" })).status,
        403,
      );
      // The profile is served as the target's, minus the target's prompt capture path.
      const profile = yield* call(auth, "GET", "/session-profile");
      assert.equal(profile.status, 200);
      assert.isNull(profile.body.promptDebugPath);
    }),
  );

  it.effect("a credential without workstream gets 403, none gets 401", () =>
    Effect.gen(function* () {
      const { threadId } = yield* seedThread({ threadId: "routes-denied" as ThreadId });
      const auth = yield* credential(threadId, ["orchestration", "pull-requests"]);
      for (const [method, path] of [
        ["GET", "/session-profile"],
        ["POST", "/user-input/ask"],
        ["GET", "/user-input/loom-ask%3Ax/wait"],
        ["POST", "/cache-warming"],
        ["GET", "/gate-keep-alive"],
      ] as const) {
        assert.equal((yield* call(auth, method, path, {})).status, 403);
        assert.equal((yield* call("Bearer nope", method, path, {})).status, 401);
      }
    }),
  );

  it.effect("the restart warning needs an operate session and a valid body", () =>
    Effect.gen(function* () {
      const client = yield* HttpClient.HttpClient;
      const post = (authorization: string | null, body: unknown) =>
        client
          .post("/loom/deploy/restarting", {
            headers: authorization === null ? {} : { authorization },
            body: HttpBody.jsonUnsafe(body),
          })
          .pipe(
            Effect.map((response) => response.status),
            Effect.orDie,
          );
      const body = { releaseId: "20261027-221217-e5bc19c", reason: "deploy" } as const;
      assert.equal(yield* post(null, body), 401);
      assert.equal(yield* post("Bearer nope", body), 401);
      assert.equal(yield* post("Bearer read", body), 403);
      assert.equal(yield* post("Bearer operate", { releaseId: "x", reason: "reboot" }), 400);
      assert.equal(yield* post("Bearer operate", body), 204);
      const event = yield* Stream.runHead((yield* LoomDeploy).events);
      assert.deepStrictEqual(Option.getOrThrow(event), { type: "restarting", at: "now", ...body });
    }),
  );
});
