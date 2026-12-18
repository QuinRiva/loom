/**
 * `/loom/agent` over HTTP with real `McpSessionRegistry` credentials: `humanEngaged` reads only the
 * engagement stamp, a child's profile drops `ask_user_question`, ask + wait deliver an answer,
 * cache warming reaches the broadcast, a parked gate coder keeps warm, `workstream`-less is refused;
 * deployctl's restart warning needs an operate-scoped environment session.
 */
import { NodeHttpServer } from "@effect/platform-node";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import {
  AuthOrchestrationOperateScope,
  AuthOrchestrationReadScope,
  EventId,
  MessageId,
  ProviderInstanceId,
  type LoomDeployEvent,
  type LoomDeployRestartReason,
  type ThreadId,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import { HttpBody, HttpClient, HttpRouter } from "effect/http";

import * as EnvironmentAuth from "../../auth/EnvironmentAuth.ts";
import * as ServerConfig from "../../config.ts";
import * as ServerEnvironment from "../../environment/ServerEnvironment.ts";
import type { McpCapability } from "../../mcp/McpInvocationContext.ts";
import * as McpSessionRegistry from "../../mcp/McpSessionRegistry.ts";
import * as EventSink from "../../orchestration-v2/EventSink.ts";
import {
  LoomOrchestratorTestLayer,
  seedRunningRun,
  seedThread,
  spawnChild,
} from "../testkit/loomOrchestratorLayer.ts";
import { layer as LoomCacheBroadcastLayer } from "../projection/LoomCacheBroadcast.ts";
import { LoomDeploy } from "../deploy/LoomDeploy.ts";
import { LoomAgentRoutesLive } from "./loomAgentRoutes.ts";

const ASK = "mcp__t3-code__ask_user_question";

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
