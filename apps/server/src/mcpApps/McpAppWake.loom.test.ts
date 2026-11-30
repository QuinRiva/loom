import {
  ProviderDriverKind,
  ProviderInstanceId,
  ProviderSessionId,
  ProviderThreadId,
  ThreadId,
  TurnItemId,
  type OrchestrationV2ProviderThread,
  type OrchestrationV2TurnItem,
} from "@t3tools/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import type * as ProviderAdapter from "@t3tools/provider-core/server/ProviderAdapter";
import * as ProviderSessionManager from "../orchestration-v2/ProviderSessionManager.ts";
import * as RuntimePolicy from "../orchestration-v2/RuntimePolicy.ts";
import * as ThreadManagementService from "../orchestration-v2/ThreadManagementService.ts";
import * as McpAppModelContext from "./McpAppModelContext.ts";
import * as McpAppRequests from "./McpAppRequests.ts";
import { MCP_APP_WAKE_IDLE_MS } from "./McpAppWake.loom.ts";

const threadId = ThreadId.make("thread-card");
const itemId = TurnItemId.make("item-card");
const providerThreadId = ProviderThreadId.make("provider-thread-card");
const providerSessionId = ProviderSessionId.make("provider-session-card");
const instanceId = ProviderInstanceId.make("instance-card");
const sessionFile = "/sessions/card.jsonl";

// Underscored names match today's tool-name check; Pi's renaming of hyphens is mcpApp.test.ts's case.
const item: OrchestrationV2TurnItem = {
  id: itemId,
  threadId,
  runId: null,
  nodeId: null,
  providerThreadId,
  providerTurnId: null,
  nativeItemRef: null,
  parentItemId: null,
  ordinal: 0,
  status: "completed",
  title: null,
  startedAt: null,
  completedAt: null,
  updatedAt: DateTime.makeUnsafe(0),
  type: "dynamic_tool",
  toolName: "mcp__mcp_app_probe__show_card",
  input: {},
  output: {
    t3McpApp: {
      attachmentId: "thread-card-00000000-0000-0000-0000-000000000000-html",
      server: "mcp_app_probe",
      tool: "show_card",
      resourceUri: "ui://mcp-app-probe/card",
    },
  },
};

const runtimePolicy: ProviderAdapter.ProviderAdapterV2RuntimePolicy = {
  runtimeMode: "full-access",
  interactionMode: "default",
  cwd: "/work",
};

function setup(driver: string) {
  const opened: Array<Parameters<ProviderSessionManager.ProviderSessionManagerV2Shape["open"]>[0]> =
    [];
  const called: Array<string> = [];
  const mcpApps: ProviderAdapter.ProviderAdapterV2McpApps = {
    listTools: () =>
      Effect.succeed([
        {
          name: "send_reply",
          inputSchema: { type: "object" },
          _meta: { ui: { visibility: ["app"] } },
        },
      ]),
    callTool: (input) =>
      Effect.sync(() => {
        called.push(`${input.server}/${input.tool}`);
        return { content: [{ type: "text", text: "sent" }] };
      }),
    readResource: () => Effect.succeed({ contents: [] }),
  };
  const providerThread = {
    id: providerThreadId,
    driver: ProviderDriverKind.make(driver),
    providerInstanceId: instanceId,
    providerSessionId,
    nativeThreadRef: { nativeId: sessionFile },
  } as OrchestrationV2ProviderThread;
  const layer = McpAppRequests.layer.pipe(
    Layer.provide(
      Layer.mergeAll(
        Layer.mock(McpAppModelContext.McpAppModelContext)({}),
        Layer.mock(Orchestrator.OrchestratorV2)({ getTurnItem: () => Effect.succeed(item) }),
        Layer.mock(ThreadManagementService.ThreadManagementService)({
          getThreadRecords: () =>
            Effect.succeed({
              thread: { id: threadId, modelSelection: { instanceId, model: "fake" } },
              providerThreads: [providerThread],
              providerSessions: [{ id: providerSessionId, driver: providerThread.driver }],
            } as never),
        }),
        Layer.mock(RuntimePolicy.RuntimePolicyV2)({
          resolve: () => Effect.succeed(runtimePolicy),
        }),
        Layer.mock(ProviderSessionManager.ProviderSessionManagerV2)({
          get: () => Effect.succeedNone,
          open: (input) =>
            Effect.sync(() => {
              opened.push(input);
              return { mcpApps } as ProviderAdapter.ProviderAdapterV2SessionRuntime;
            }),
        }),
      ),
    ),
  );
  return { opened, called, layer };
}

const sendReply = Effect.gen(function* () {
  const requests = yield* McpAppRequests.McpAppRequests;
  return yield* requests.callTool({ threadId, itemId, name: "send_reply", arguments: {} });
});

describe("McpAppWake", () => {
  it.effect("opens a stopped Pi thread's session quietly and reaches its adapter", () => {
    const { opened, called, layer } = setup("pi");
    return Effect.gen(function* () {
      assert.deepEqual(yield* sendReply, { content: [{ type: "text", text: "sent" }] });
      assert.deepEqual(called, ["mcp_app_probe/send_reply"]);
      assert.equal(opened.length, 1);
      assert.deepInclude(opened[0], {
        threadId,
        providerSessionId,
        runtimePolicy,
        mcpAppWakeIdleMs: MCP_APP_WAKE_IDLE_MS,
        initialNativeThreadId: sessionFile,
      });
      assert.equal(opened[0]?.resumeFromSession?.id, providerSessionId);
    }).pipe(Effect.provide(layer));
  });

  it.effect("still reports a stopped Claude thread's session as stopped, opening nothing", () => {
    const { opened, called, layer } = setup("claudeAgent");
    return Effect.gen(function* () {
      const error = yield* Effect.flip(sendReply);
      assert.equal(error.reason, "session-stopped");
      assert.deepEqual([opened.length, called.length], [0, 0]);
    }).pipe(Effect.provide(layer));
  });
});
