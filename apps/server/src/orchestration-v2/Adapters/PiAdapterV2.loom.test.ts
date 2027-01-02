// oxlint-disable effecttsgo/node-builtin-import -- temp folders and files for the stub pi
// loom: the driver work item's adapter hunks (driver plan §2–§4): the Loom open-session field
// reaches pi's argv, and the terminal tokenUsage carries the
// turn's pi-priced costUsd (live frames its spend so far). Phase 3c: a pi quota error ends the turn as usage_limit with a reset
// time that satisfies upstream's limit-recovery arm (3c-1).
//
// A minimal in-process `pi --mode rpc` (the same technique as PiAdapterV2.test.ts's fake, which
// is not exported): every request is recorded and auto-acknowledged, and the test pushes events.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import {
  EnvironmentId,
  NodeId,
  ProviderSessionId,
  RunAttemptId,
  RunId,
  ThreadId,
} from "@t3tools/contracts/baseSchemas";
import type {
  OrchestrationV2AppThread,
  OrchestrationV2ConversationMessage,
} from "@t3tools/contracts/orchestrationV2";
import type {
  LoomOpenSessionFields,
  LoomThreadCachePatch,
} from "@t3tools/contracts/orchestrationV2.loom";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Queue from "effect/Queue";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { serializeAssistantCitation } from "@t3tools/shared/assistantCitations";
import { threadErrorSummary } from "@t3tools/shared/orchestrationV2ThreadError";

import * as ServerConfig from "../../config.ts";
import { LoomProviderHealthLive } from "../../loom/serverLayers.ts";
import * as PendingSteering from "../../loom/steering/pendingSteering.ts";
import {
  LoomPiAdapterHooks,
  passthroughLoomPiAdapterHooks,
  type LoomPiAdapterHooksShape,
} from "@t3tools/provider-pi/server/loom";
import { PI_QUOTA_ERROR_TEXTS } from "../../provider/Drivers/Pi/piQuotaClassifier.fixtures.loom.ts";
import { ProviderHealthRegistry } from "../../provider/ProviderHealthRegistry.ts";
import { layerTest as serverSettingsLayerTest } from "../../serverSettings.ts";
import { limitRecoveryCommand } from "../usageLimitRecovery.ts";
import { notifyDeliveryCommand } from "../../mcp/toolkits/workstream/handlers/notify.ts";
import { controlMessage } from "../../loom/orchestration/dispatcher/controlMessage.ts";
import { AUTHOR_LABELS } from "@t3tools/provider-pi/server/loom";
import { loomMessageFields } from "../Orchestrator.loom.ts";
import { EMPTY_LOOM_OPEN_SESSION_FIELDS } from "../../loom/prompt/sessionComposer.ts";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import * as TestProviderHost from "@t3tools/provider-testing/TestProviderHost";
import {
  ProviderAdapterRuntimePolicy,
  type ProviderAdapterEvent,
} from "@t3tools/provider-core/server/ProviderAdapter";
import { makePiAdapter } from "@t3tools/provider-pi/server/adapter";
import {
  decodeLoomMcpAppPayload,
  LOOM_MCP_APP_COMMAND,
  LOOM_MCP_APP_STATUS_KEY,
} from "@t3tools/provider-pi/server/loom";
import { mcpAppFromToolItem } from "@t3tools/shared/toolOutput";
import { PiAdapterDriver } from "@t3tools/provider-pi/server";
import { PiDriver } from "@t3tools/provider-pi/server/driver";
import * as ProviderAdapterRegistry from "../ProviderAdapterRegistry.ts";
import { makePiRpcConnection, type PiRpcRecord } from "@t3tools/provider-pi/server/rpc";
import { buildPiRpcLaunch } from "@t3tools/provider-pi/server/mcpInjection";

const testLayer = Layer.mergeAll(
  NodeServices.layer,
  IdAllocator.layer.pipe(Layer.provide(NodeCrypto.layerSecureRandom)),
  McpProviderSessions.layer,
  TestProviderHost.layer().pipe(Layer.provide(NodeServices.layer)),
  ServerConfig.layerTest(process.cwd(), { prefix: "t3-pi-v2-loom-" }).pipe(
    Layer.provide(NodeServices.layer),
  ),
);

const PI_INSTANCE_ID = ProviderInstanceId.make("pi");
const THREAD_ID = ThreadId.make("thread-pi-loom");
const SESSION_FILE = "/fake/.pi/agent/sessions/--workspace--/0001_loom.jsonl";
const THREAD_CWD = "/workspace/loom-thread";
const modelSelection = { instanceId: PI_INSTANCE_ID, model: "default" };
const runtimePolicy = ProviderAdapterRuntimePolicy.make({
  runtimeMode: "full-access",
  interactionMode: "default",
  cwd: THREAD_CWD,
});
const LOOM: LoomOpenSessionFields = {
  appendSystemPrompt: "You are a coder sub-thread.",
  skills: ["/skills/a/SKILL.md", "/skills/b/SKILL.md"],
  extensions: ["/ext/loom.ts"],
  promptTemplates: ["/prompts/catchup.md"],
};

const RPC_DATA: Record<string, unknown> = {
  get_state: {
    sessionFile: SESSION_FILE,
    sessionId: "00000000-0000-4000-8000-000000000003",
    thinkingLevel: "high",
    isStreaming: false,
    isCompacting: false,
    pendingMessageCount: 0,
    messageCount: 0,
    model: { provider: "anthropic", id: "opus", contextWindow: 200_000 },
  },
  get_available_models: { models: [] },
  get_commands: { commands: [] },
  switch_session: { cancelled: false },
  new_session: { cancelled: false },
  get_entries: { entries: [], leafId: null },
  get_messages: { messages: [] },
  // Session-cumulative, as pi reports it; the cost here must NOT reach costUsd.
  get_session_stats: {
    contextUsage: { tokens: 1_200, contextWindow: 200_000 },
    tokens: { input: 1_000, output: 200, cacheRead: 0 },
    cost: 9.99,
  },
};

const makeFakePi = Effect.gen(function* () {
  const stdout = yield* Queue.unbounded<Uint8Array, Cause.Done>();
  const requests: Array<PiRpcRecord> = [];
  // How many prompts pi has received, offered on each one, so a test awaits a count.
  const promptCounts = yield* Queue.unbounded<number>();
  const spawns: Array<ReadonlyArray<string>> = [];
  const spawnedPaths: Array<unknown> = [];
  // The session file's bytes at the moment each switch_session frame reached pi.
  const switchedFiles: Array<string | null> = [];
  // The `--session` file's bytes at the moment pi was spawned on it.
  const spawnedFiles: Array<string | null> = [];
  // A test's own answer to a request: records pi writes first, then the response's data.
  const answers: {
    custom?: (
      record: PiRpcRecord,
    ) => { readonly before: ReadonlyArray<PiRpcRecord>; readonly data: unknown } | undefined;
  } = {};
  const emit = (record: PiRpcRecord) =>
    Queue.offer(stdout, new TextEncoder().encode(`${JSON.stringify(record)}\n`));
  const spawner = ChildProcessSpawner.make((command) =>
    Effect.sync(() => {
      if (ChildProcess.isStandardCommand(command)) {
        const args = command.args.map(String);
        spawns.push(args);
        spawnedPaths.push(command.options.env?.PATH);
        const session = args[args.indexOf("--session") + 1];
        if (args.includes("--session") && session !== undefined)
          spawnedFiles.push(
            NodeFS.existsSync(session) ? NodeFS.readFileSync(session, "utf8") : null,
          );
      }
      return ChildProcessSpawner.makeHandle({
        pid: ChildProcessSpawner.ProcessId(999_999_998),
        exitCode: Effect.never,
        exitStatus: Effect.never,
        isRunning: Effect.succeed(true),
        kill: () => Effect.void,
        unref: Effect.succeed(Effect.void),
        stdin: Sink.forEach((chunk: Uint8Array) =>
          Effect.forEach(
            new TextDecoder().decode(chunk).split("\n").filter(Boolean),
            (line) => {
              const record = JSON.parse(line) as PiRpcRecord;
              requests.push(record);
              if (record["type"] === "switch_session") {
                const path = String(record["sessionPath"]);
                switchedFiles.push(
                  NodeFS.existsSync(path) ? NodeFS.readFileSync(path, "utf8") : null,
                );
              }
              const prompted =
                record["type"] === "prompt"
                  ? Queue.offer(
                      promptCounts,
                      requests.filter((request) => request["type"] === "prompt").length,
                    )
                  : Effect.void;
              const custom = answers.custom?.(record);
              return Effect.andThen(
                prompted,
                Effect.andThen(
                  Effect.forEach(custom?.before ?? [], emit),
                  emit({
                    type: "response",
                    id: record["id"],
                    command: String(record["type"]),
                    success: true,
                    data: custom === undefined ? RPC_DATA[String(record["type"])] : custom.data,
                  }),
                ),
              );
            },
            { discard: true },
          ),
        ),
        stdout: Stream.fromQueue(stdout),
        stderr: Stream.empty,
        all: Stream.empty,
        getInputFd: () => Sink.drain,
        getOutputFd: () => Stream.empty,
      });
    }),
  );
  // pi's stdout ends: the process went away.
  const close = Queue.end(stdout);
  return {
    spawner,
    emit,
    close,
    requests,
    promptCounts,
    spawns,
    spawnedPaths,
    switchedFiles,
    spawnedFiles,
    answers,
  };
});

const openRuntime = Effect.fnUntraced(function* (
  loom?: LoomOpenSessionFields,
  hooks?: LoomPiAdapterHooksShape,
  resume?: { readonly initialNativeThreadId: string; readonly model: string },
) {
  const fake = yield* makeFakePi;
  const adapter = yield* makePiAdapter({
    instanceId: PI_INSTANCE_ID,
    settings: { enabled: true, binaryPath: "pi", launchArgs: "--approve", customModels: [] },
    environment: {},
    ...(hooks === undefined ? {} : { loom: hooks }),
  }).pipe(Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, fake.spawner));
  const runtime = yield* adapter.openSession({
    threadId: THREAD_ID,
    providerSessionId: ProviderSessionId.make("provider-session-pi-loom"),
    modelSelection:
      resume === undefined ? modelSelection : { instanceId: PI_INSTANCE_ID, model: resume.model },
    runtimePolicy,
    ...(loom === undefined ? {} : { loom }),
    ...(resume === undefined ? {} : { initialNativeThreadId: resume.initialNativeThreadId }),
  });
  const events = yield* Queue.unbounded<ProviderAdapterEvent>();
  yield* runtime.events.pipe(
    Stream.runForEach((event) => Queue.offer(events, event)),
    Effect.forkScoped,
  );
  return { fake, runtime, events };
});

const appThread = Effect.gen(function* () {
  const now = yield* DateTime.now;
  return {
    createdBy: "user",
    creationSource: "web",
    id: THREAD_ID,
    projectId: "project:fixture:pi" as OrchestrationV2AppThread["projectId"],
    title: "Pi loom thread",
    providerInstanceId: PI_INSTANCE_ID,
    modelSelection,
    runtimeMode: "full-access",
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    activeProviderThreadId: null,
    lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: THREAD_ID },
    forkedFrom: null,
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
    settledOverride: null,
    settledAt: null,
    lastVisitedAt: null,
    deletedAt: null,
  } satisfies OrchestrationV2AppThread;
});

describe("PiAdapterV2 (loom)", () => {
  it("places the Loom argv after the user's launch args and before the bridge extension", () => {
    const launch = (loom?: LoomOpenSessionFields) =>
      buildPiRpcLaunch({
        launchArgs: ["--approve"],
        environment: {},
        mcpSession: undefined,
        extensionPath: "/cache/t3-bridge.ts",
        ...(loom === undefined ? {} : { loom }),
      }).args;
    assert.deepEqual(launch(LOOM), [
      "--mode",
      "rpc",
      "--approve",
      "--append-system-prompt",
      "You are a coder sub-thread.",
      "--skill",
      "/skills/a/SKILL.md",
      "--skill",
      "/skills/b/SKILL.md",
      "--extension",
      "/ext/loom.ts",
      "--prompt-template",
      "/prompts/catchup.md",
      "--extension",
      "/cache/t3-bridge.ts",
    ]);
    // The empty default composer adds no argv: upstream's launch is unchanged.
    assert.deepEqual(launch(EMPTY_LOOM_OPEN_SESSION_FIELDS), launch());
  });

  it("merges the composer env over the inherited env without shadowing T3's own variables", () => {
    const { env } = buildPiRpcLaunch({
      launchArgs: [],
      environment: { PI_CACHE_RETENTION: "long", PATH: "/bin" },
      mcpSession: {
        environmentId: EnvironmentId.make("environment-loom-env"),
        threadId: ThreadId.make("thread-loom-env"),
        providerSessionId: "mcp-session-loom-env",
        providerInstanceId: ProviderInstanceId.make("pi"),
        endpoint: "http://127.0.0.1:1/mcp",
        authorizationHeader: "Bearer real",
        browserToolsAvailable: false,
      },
      extensionPath: "/cache/t3-bridge.ts",
      loom: { ...LOOM, env: { PI_CACHE_RETENTION: "short", T3_MCP_BEARER_TOKEN: "spoofed" } },
    });
    assert.equal(env.PI_CACHE_RETENTION, "short");
    assert.equal(env.PATH, "/bin");
    assert.equal(env.T3_MCP_BEARER_TOKEN, "real");
  });

  it.effect("openSession spawns pi with the composed fields", () =>
    Effect.gen(function* () {
      const { fake } = yield* openRuntime({ ...LOOM, pathPrepend: "/shims" });
      // The shims go ahead of the checkout's own bin, or a `cd` could never reach another's.
      assert.match(String(fake.spawnedPaths[0]), /^\/shims:[^:]*\/node_modules\/\.bin$/);
      const args = fake.spawns[0]!;
      assert.include(args.join(" "), "--append-system-prompt You are a coder sub-thread.");
      assert.deepEqual(
        args.filter((_, index) => args[index - 1] === "--skill"),
        LOOM.skills,
      );
      assert.equal(args[args.indexOf("/ext/loom.ts") - 1], "--extension");
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("puts the turn's summed message cost on the terminal tokenUsage only", () =>
    Effect.gen(function* () {
      const { fake, runtime, events } = yield* openRuntime();
      const providerThread = yield* runtime.ensureThread({
        threadId: THREAD_ID,
        modelSelection,
        runtimePolicy,
      });
      const runId = RunId.make(`run:${THREAD_ID}:1`);
      yield* runtime.startTurn({
        appThread: yield* appThread,
        threadId: THREAD_ID,
        runId,
        runOrdinal: 1,
        providerTurnOrdinal: 1,
        attemptId: RunAttemptId.make(`run-attempt:${runId}:1`),
        rootNodeId: NodeId.make(`node:${runId}:root`),
        providerThread,
        message: {
          messageId: `message:${THREAD_ID}:1` as never,
          text: "Hello pi",
          attachments: [],
          createdBy: "user",
          creationSource: "web",
        },
        modelSelection,
        runtimePolicy,
      });
      yield* fake.emit({ type: "agent_start" });
      for (const [index, cost] of [0.0125, 0.0075].entries()) {
        yield* fake.emit({ type: "message_start", message: { role: "assistant" } });
        // The streaming message's cost so far: half of what it ends at.
        yield* fake.emit({
          type: "message_update",
          usage: { totalTokens: 600 + index, input: 500, cost: { total: cost / 2 } },
        });
        yield* fake.emit({
          type: "message_end",
          message: {
            role: "assistant",
            content: [],
            usage: {
              input: 100,
              output: 20,
              cacheRead: 300,
              cacheWrite: 40,
              cost: { total: cost },
            },
          },
        });
      }
      yield* fake.emit({ type: "agent_settled" });

      const turnUpdates: Array<ProviderAdapterEvent> = [];
      while (true) {
        const event = yield* Queue.take(events);
        if (event.type === "turn.terminal") break;
        if (event.type === "provider_turn.updated") turnUpdates.push(event);
      }
      const usages = turnUpdates.flatMap((event) =>
        event.type === "provider_turn.updated" && event.providerTurn.tokenUsage !== undefined
          ? [{ status: event.providerTurn.status, usage: event.providerTurn.tokenUsage }]
          : [],
      );
      const live = usages.filter((entry) => entry.status === "running");
      const terminal = usages.filter((entry) => entry.status === "completed");
      // Live frames carry the turn's spend so far: finished messages plus the streaming one.
      assert.lengthOf(live, 2);
      assert.closeTo(live[0]!.usage.costUsd!, 0.00625, 1e-12);
      assert.closeTo(live[1]!.usage.costUsd!, 0.0125 + 0.00375, 1e-12);
      assert.lengthOf(terminal, 1);
      assert.closeTo(terminal[0]!.usage.costUsd!, 0.02, 1e-12);
      // The context meter is a snapshot, never a running total: live, the streaming call's own
      // context (not summed with the finished call's); settled, pi's session context.
      assert.deepEqual(
        live.map((entry) => entry.usage.usedTokens),
        [600, 601],
      );
      assert.strictEqual(terminal[0]!.usage.usedTokens, 1_200);
      // 3c-3: the turn's own tokens (two messages) in upstream's per-turn slot, not the
      // session-wide stats; live frames carry none.
      const turnUsage = turnUpdates.flatMap((event) =>
        event.type === "provider_turn.updated" && event.providerTurn.turnTokenUsage !== undefined
          ? [{ status: event.providerTurn.status, usage: event.providerTurn.turnTokenUsage }]
          : [],
      );
      assert.deepEqual(turnUsage, [
        {
          status: "completed",
          usage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            inputTokens: 880,
            cachedInputTokens: 600,
            cacheCreationTokens: 80,
            outputTokens: 40,
            hasSubagents: false,
          },
        },
      ]);
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});

// ── 3c-1: pi quota errors as upstream's usage_limit ─────────────────────────

const COOLING_DOWN_WITH_RETRY_AFTER = PI_QUOTA_ERROR_TEXTS.find(
  (entry) => entry.retryAfterMs === 3_639_000 && entry.text.includes("cooling down"),
)!;
const ANTHROPIC_SELECTION = { instanceId: PI_INSTANCE_ID, model: "anthropic/claude-opus-5" };
const WEEKLY_RESET = "2099-01-01T00:00:00.000Z";

/** Loom's live hooks over a real health registry, optionally holding a spent weekly window. */
const liveHooks = (spentWeekly: boolean) =>
  Effect.gen(function* () {
    if (spentWeekly)
      yield* (yield* ProviderHealthRegistry).applyUsage({
        providerName: "claudeAgent",
        providerInstanceId: null,
        windows: [
          { kind: "secondary", usedPercent: 100, resetsAt: WEEKLY_RESET, windowDurationMins: null },
        ],
        observedAt: "2026-10-06T00:00:00.000Z",
      });
    return yield* LoomPiAdapterHooks;
  }).pipe(Effect.provide(LoomProviderHealthLive.pipe(Layer.provide(serverSettingsLayerTest()))));

/** Run one turn that pi fails with `events`, and return what the orchestrator would read. */
const runFailedTurn = Effect.fnUntraced(function* (
  hooks: LoomPiAdapterHooksShape | undefined,
  selection: typeof modelSelection,
  events: ReadonlyArray<PiRpcRecord>,
) {
  const { fake, runtime, events: adapterEvents } = yield* openRuntime(undefined, hooks);
  const providerThread = yield* runtime.ensureThread({
    threadId: THREAD_ID,
    modelSelection: selection,
    runtimePolicy,
  });
  const runId = RunId.make(`run:${THREAD_ID}:quota`);
  yield* runtime.startTurn({
    appThread: yield* appThread,
    threadId: THREAD_ID,
    runId,
    runOrdinal: 1,
    providerTurnOrdinal: 1,
    attemptId: RunAttemptId.make(`run-attempt:${runId}:1`),
    rootNodeId: NodeId.make(`node:${runId}:root`),
    providerThread,
    message: {
      messageId: `message:${THREAD_ID}:quota` as never,
      text: "Hello pi",
      attachments: [],
      createdBy: "user",
      creationSource: "web",
    },
    modelSelection: selection,
    runtimePolicy,
  });
  yield* fake.emit({ type: "agent_start" });
  for (const event of events) yield* fake.emit(event);
  yield* fake.emit({ type: "agent_settled" });
  let providerTurn: Extract<ProviderAdapterEvent, { type: "provider_turn.updated" }> | undefined;
  let sessionError: string | null = null;
  while (true) {
    const event = yield* Queue.take(adapterEvents);
    if (event.type === "provider_turn.updated") providerTurn = event;
    if (event.type === "provider_session.updated") sessionError = event.providerSession.lastError;
    if (event.type === "turn.terminal")
      return { terminal: event, providerTurn: providerTurn!, sessionError, runId };
  }
});

const modelError = (errorMessage: string): PiRpcRecord => ({
  type: "message_end",
  message: { role: "assistant", content: [], stopReason: "error", errorMessage },
});

describe("PiAdapterV2 (loom) — quota errors", () => {
  it.effect("a weekly-limit error with no reset in its text arms upstream's limit recovery", () =>
    Effect.gen(function* () {
      const hooks = yield* liveHooks(true);
      const { terminal, providerTurn, sessionError, runId } = yield* runFailedTurn(
        hooks,
        ANTHROPIC_SELECTION,
        [modelError("weekly limit reached")],
      );
      assert.equal(providerTurn.providerTurn.status, "failed");
      assert.equal(terminal.failure?.class, "usage_limit");
      assert.equal(terminal.failure?.resetAt, WEEKLY_RESET);
      assert.equal(terminal.failure?.message, "weekly limit reached"); // upstream's message kept

      // The shell fields upstream derives from this failure, fed to upstream's own arm predicate.
      const summary = threadErrorSummary(terminal.failure, sessionError);
      const completedAt = providerTurn.providerTurn.completedAt!;
      const command = limitRecoveryCommand(
        {
          id: THREAD_ID,
          providerInstanceId: PI_INSTANCE_ID,
          status: "failed",
          lastErrorClass: summary.lastErrorClass,
          latestRunId: runId,
          usageLimitResetAt: summary.usageLimitResetAt,
          lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: THREAD_ID },
          archivedAt: null,
          settledOverride: null,
          pendingRuntimeRequest: null,
          latestRunCompletedAt: completedAt,
          updatedAt: completedAt,
          limitRecovery: null,
          snoozedUntil: null,
        },
        true,
        DateTime.toEpochMillis(completedAt),
      );
      assert.equal(command?.type, "thread.metadata.update");
      assert.deepEqual(
        command?.type === "thread.metadata.update" ? command.limitRecovery : undefined,
        { runId, resetAt: WEEKLY_RESET, autoResume: true, snooze: false },
      );
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("pi's exhausted retries on the proxy's cooling-down 429 reset at its Retry-After", () =>
    Effect.gen(function* () {
      const hooks = yield* liveHooks(false);
      const before = DateTime.toEpochMillis(yield* DateTime.now);
      const text = COOLING_DOWN_WITH_RETRY_AFTER.text;
      const { terminal } = yield* runFailedTurn(hooks, modelSelection, [
        modelError(text),
        { type: "auto_retry_start", attempt: 1, maxAttempts: 1, delayMs: 0, errorMessage: text },
        modelError(text),
        { type: "auto_retry_end", success: false, attempt: 1, finalError: text },
      ]);
      const after = DateTime.toEpochMillis(yield* DateTime.now);
      assert.equal(terminal.failure?.class, "usage_limit");
      const resetMs = Date.parse(terminal.failure!.resetAt!);
      assert.isAtLeast(resetMs, before + 3_639_000);
      assert.isAtMost(resetMs, after + 3_639_000);
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("a non-quota model error stays provider_error", () =>
    Effect.gen(function* () {
      const hooks = yield* liveHooks(true);
      const { terminal } = yield* runFailedTurn(hooks, ANTHROPIC_SELECTION, [
        modelError('400 {"type":"error","error":{"type":"invalid_request_error","message":"bad"}}'),
      ]);
      assert.equal(terminal.failure?.class, "provider_error");
      assert.isUndefined(terminal.failure?.resetAt);
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("the default hooks leave upstream's classification unchanged", () =>
    Effect.gen(function* () {
      const { terminal } = yield* runFailedTurn(undefined, ANTHROPIC_SELECTION, [
        modelError(COOLING_DOWN_WITH_RETRY_AFTER.text),
      ]);
      assert.equal(terminal.failure?.class, "provider_error");
      assert.isUndefined(terminal.failure?.resetAt);
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});

// ── 3c-2: the codex→Anthropic session sanitiser on resume ───────────────────

const CODEX_HISTORY = [
  JSON.stringify({ type: "session", version: 3, id: "s1", cwd: THREAD_CWD }),
  JSON.stringify({
    type: "message",
    message: {
      role: "assistant",
      content: [{ type: "toolCall", id: "call_abc|fc_123", name: "read", arguments: {} }],
    },
  }),
  JSON.stringify({
    type: "message",
    message: { role: "toolResult", toolCallId: "call_abc|fc_123", content: [] },
  }),
].join("\n");

/** Resume a codex-history session file under `model` and return what pi loaded. */
const resumeCodexHistoryUnder = Effect.fnUntraced(function* (model: string) {
  const dir = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "loom-pi-resume-"));
  yield* Effect.addFinalizer(() =>
    Effect.sync(() => NodeFS.rmSync(dir, { recursive: true, force: true })),
  );
  const sessionFile = NodePath.join(dir, "0001_codex.jsonl");
  NodeFS.writeFileSync(sessionFile, CODEX_HISTORY);
  const { fake, runtime } = yield* openRuntime(undefined, yield* liveHooks(false));
  const providerThread = yield* runtime.ensureThread({
    threadId: THREAD_ID,
    modelSelection,
    runtimePolicy,
  });
  yield* runtime.resumeThread({
    providerThread: {
      ...providerThread,
      nativeThreadRef: { ...providerThread.nativeThreadRef!, nativeId: sessionFile },
    },
    modelSelection: { instanceId: PI_INSTANCE_ID, model },
  });
  assert.lengthOf(fake.switchedFiles, 1);
  return fake.switchedFiles[0]!;
});

describe("PiAdapterV2 (loom) — sanitiser before switch_session", () => {
  // Upstream now resumes by spawning `pi --session <file>`, which loads the file before any frame.
  it.effect(
    "a spawn-time Anthropic-family resume starts pi on a file already rid of codex ids",
    () =>
      Effect.gen(function* () {
        const dir = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "loom-pi-spawn-resume-"));
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => NodeFS.rmSync(dir, { recursive: true, force: true })),
        );
        const sessionFile = NodePath.join(dir, "0001_codex.jsonl");
        NodeFS.writeFileSync(sessionFile, CODEX_HISTORY);
        const { fake } = yield* openRuntime(undefined, yield* liveHooks(false), {
          initialNativeThreadId: sessionFile,
          model: "cliproxy/claude-opus-5-5",
        });
        assert.lengthOf(fake.spawnedFiles, 1);
        assert.notInclude(fake.spawnedFiles[0]!, "|");
        assert.include(fake.spawnedFiles[0]!, "call_abc_fc_123");
      }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("an Anthropic-family resume loads a file already rid of codex tool ids", () =>
    Effect.gen(function* () {
      const loaded = yield* resumeCodexHistoryUnder("cliproxy/claude-opus-5-5");
      assert.notInclude(loaded, "|");
      assert.include(loaded, "call_abc_fc_123");
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("a codex resume leaves the file untouched", () =>
    Effect.gen(function* () {
      assert.equal(yield* resumeCodexHistoryUnder("openai-codex/gpt-6.1-sol"), CODEX_HISTORY);
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});

// ── Gate `hooks`: the driver the server builds runs Loom's live hooks ─────────────────────
// `LoomPiAdapterHooks` silently falls back to the passthrough, so a context missing
// `LoomProviderHealthLive` loses quota classification, the resume sanitiser and steer mirroring
// with no compile error. Builds pi as the registry and `server.ts` do; probes the sanitiser.

/** Resume CODEX_HISTORY under an Anthropic model through the driver; what pi loaded. */
const resumeThroughDriver = Effect.fnUntraced(function* (withLoomLayer: boolean) {
  const fake = yield* makeFakePi;
  const dir = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "loom-hooks-binding-"));
  yield* Effect.addFinalizer(() =>
    Effect.sync(() => NodeFS.rmSync(dir, { recursive: true, force: true })),
  );
  const sessionFile = NodePath.join(dir, "0001_codex.jsonl");
  NodeFS.writeFileSync(sessionFile, CODEX_HISTORY);
  const registry = ProviderAdapterRegistry.layerFromAdaptersEffect(
    PiAdapterDriver.create({
      instanceId: PI_INSTANCE_ID,
      environment: [],
      displayName: undefined,
      enabled: true,
      config: { ...PiDriver.defaultConfig(), binaryPath: "pi" },
    }).pipe(Effect.map((adapter) => [adapter])),
  ).pipe(Layer.provide(Layer.succeed(ChildProcessSpawner.ChildProcessSpawner, fake.spawner)));
  return yield* Effect.gen(function* () {
    const adapter = yield* (yield* ProviderAdapterRegistry.ProviderAdapterRegistryV2).get(
      PI_INSTANCE_ID,
    );
    const runtime = yield* adapter.openSession({
      threadId: THREAD_ID,
      providerSessionId: ProviderSessionId.make("provider-session-pi-hooks"),
      modelSelection,
      runtimePolicy,
    });
    const providerThread = yield* runtime.ensureThread({
      threadId: THREAD_ID,
      modelSelection,
      runtimePolicy,
    });
    yield* runtime.resumeThread({
      providerThread: {
        ...providerThread,
        nativeThreadRef: { ...providerThread.nativeThreadRef!, nativeId: sessionFile },
      },
      modelSelection: { instanceId: PI_INSTANCE_ID, model: "cliproxy/claude-opus-5-5" },
    });
    assert.lengthOf(fake.switchedFiles, 1);
    return fake.switchedFiles[0]!;
  }).pipe(
    Effect.provide(
      withLoomLayer
        ? registry.pipe(
            Layer.provide(LoomProviderHealthLive.pipe(Layer.provide(serverSettingsLayerTest()))),
          )
        : registry,
    ),
  );
});

describe("PiAdapterV2 (loom) — hooks reach PiAdapterDriver.create (gate `hooks`)", () => {
  it.effect("the driver the server builds runs Loom's live hooks, not the passthrough", () =>
    Effect.gen(function* () {
      const loaded = yield* resumeThroughDriver(true);
      assert.notInclude(loaded, "|");
      assert.include(loaded, "call_abc_fc_123");
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("without LoomProviderHealthLive the same driver falls back to the passthrough", () =>
    Effect.gen(function* () {
      assert.equal(yield* resumeThroughDriver(false), CODEX_HISTORY);
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});

// ── Assistant citations reach pi expanded, as V1's ProviderService.sendTurn did ───────────

describe("PiAdapterV2 (loom) — assistant citations", () => {
  it.effect("expands citations on both the turn and the steer prompt", () =>
    Effect.gen(function* () {
      const { fake, runtime, events } = yield* openRuntime();
      const providerThread = yield* runtime.ensureThread({
        threadId: THREAD_ID,
        modelSelection,
        runtimePolicy,
      });
      const cite = (comment: string) =>
        serializeAssistantCitation({
          version: 1,
          environmentId: EnvironmentId.make("environment-loom"),
          threadId: THREAD_ID,
          messageId: "message:provider:pi:native-item:assistant-1" as never,
          text: "validates the result with $deploy",
          start: 10,
          end: 43,
          prefix: "",
          suffix: "",
          comment,
        });
      const message = (text: string) =>
        ({
          messageId: "message:cite" as never,
          text,
          attachments: [],
          createdBy: "user",
          creationSource: "web",
        }) as const;
      const runId = RunId.make(`run:${THREAD_ID}:cite`);
      yield* runtime.startTurn({
        appThread: yield* appThread,
        threadId: THREAD_ID,
        runId,
        runOrdinal: 1,
        providerTurnOrdinal: 1,
        attemptId: RunAttemptId.make(`run-attempt:${runId}:1`),
        rootNodeId: NodeId.make(`node:${runId}:root`),
        providerThread,
        message: message(`${cite("Why?")} please explain`),
        modelSelection,
        runtimePolicy,
      });
      let providerTurnId: string | undefined;
      while (providerTurnId === undefined) {
        const event = yield* Queue.take(events);
        if (event.type === "provider_turn.updated") providerTurnId = event.providerTurn.id;
      }
      yield* fake.emit({ type: "agent_start" });
      yield* runtime.steerTurn({
        threadId: THREAD_ID,
        runId,
        providerThread,
        providerTurnId: providerTurnId as never,
        message: message(`and ${cite("Also this")}`),
      });
      const [turn, steer] = yield* prompts(fake, 2);
      for (const [prompt, comment] of [
        [turn!, "Why?"],
        [steer!, "Also this"],
      ] as const) {
        assert.notInclude(prompt, "t3-citation://");
        assert.include(prompt, "[assistant-quote-1]");
        assert.include(prompt, "<assistant_citations>");
        assert.include(prompt, `"comment": "${comment}"`);
        // Quoted text is not skill-expanded.
        assert.include(prompt, "validates the result with $deploy");
      }
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});

// ── Author labels: every message reaches pi naming who wrote it ───────────────────────────

/** A dispatch as the orchestrator records it and the turn services hand it to the adapter. */
const stamped = (
  command: Parameters<typeof loomMessageFields>[0] & {
    readonly messageId: string;
    readonly text: string;
    readonly creationSource: OrchestrationV2ConversationMessage["creationSource"];
    readonly senderThreadId?: ThreadId | undefined;
  },
) => ({
  messageId: command.messageId as never,
  text: command.text,
  attachments: [],
  createdBy: command.createdBy,
  creationSource: command.creationSource,
  ...(command.senderThreadId === undefined ? {} : { senderThreadId: command.senderThreadId }),
  loom: loomMessageFields(command),
});

const PARENT_ID = ThreadId.make("thread-pi-loom-parent");

/** The prompts pi received, in order, once `count` have arrived. */
const prompts = Effect.fn("PiAdapterV2.loom.test.prompts")(function* (
  fake: {
    readonly requests: ReadonlyArray<PiRpcRecord>;
    readonly promptCounts: Queue.Queue<number>;
  },
  count: number,
) {
  while ((yield* Queue.take(fake.promptCounts)) < count);
  return fake.requests
    .filter((request) => request["type"] === "prompt")
    .map((request) => String(request["message"]));
});

/** Starts one turn on `thread`, then steers each of `steers` into it; returns every prompt sent. */
const sendAll = Effect.fnUntraced(function* (
  lineage: OrchestrationV2AppThread["lineage"],
  first: ReturnType<typeof stamped>,
  steers: ReadonlyArray<ReturnType<typeof stamped>>,
) {
  const { fake, runtime, events } = yield* openRuntime();
  const providerThread = yield* runtime.ensureThread({
    threadId: THREAD_ID,
    modelSelection,
    runtimePolicy,
  });
  const runId = RunId.make(`run:${THREAD_ID}:labels`);
  yield* runtime.startTurn({
    appThread: { ...(yield* appThread), lineage },
    threadId: THREAD_ID,
    runId,
    runOrdinal: 1,
    providerTurnOrdinal: 1,
    attemptId: RunAttemptId.make(`run-attempt:${runId}:1`),
    rootNodeId: NodeId.make(`node:${runId}:root`),
    providerThread,
    message: first,
    modelSelection,
    runtimePolicy,
  });
  let providerTurnId: string | undefined;
  while (providerTurnId === undefined) {
    const event = yield* Queue.take(events);
    if (event.type === "provider_turn.updated") providerTurnId = event.providerTurn.id;
  }
  yield* fake.emit({ type: "agent_start" });
  for (const message of steers)
    yield* runtime.steerTurn({
      threadId: THREAD_ID,
      runId,
      providerThread,
      providerTurnId: providerTurnId as never,
      message,
    });
  return yield* prompts(fake, 1 + steers.length);
});

describe("PiAdapterV2 (loom) — author labels", () => {
  const human = (text: string) =>
    stamped({ messageId: `message:human:${text}`, text, createdBy: "user", creationSource: "web" });
  const parent = (text: string) =>
    stamped({
      messageId: `message:parent:${text}`,
      text,
      createdBy: "agent",
      creationSource: "mcp",
      senderThreadId: PARENT_ID,
      loom: { origin: "orchestrator" },
    });

  it.effect(
    "a child reads the human, its parent and the control plane apart; a root's human is bare",
    () =>
      Effect.gen(function* () {
        const notice = controlMessage({
          threadId: THREAD_ID,
          id: "server:test-notice",
          tier: "steered",
          origin: "control_notice",
          text: "[control plane] A sibling finished.",
        });
        const notify = notifyDeliveryCommand({
          recordId: "record-1",
          senderThreadId: PARENT_ID,
          senderTitle: "Sibling",
          targetThreadId: THREAD_ID,
          framedMessage: "[notify from Sibling] FYI.",
        });
        const childPrompts = yield* sendAll(
          { parentThreadId: PARENT_ID, relationshipToParent: "subagent", rootThreadId: PARENT_ID },
          human("Use the staging bucket."),
          [
            parent("Also update the docs."),
            stamped(notice),
            stamped(notify),
            parent("/skill:review the diff"),
            // Starts with a path, not a command: labelled.
            parent("/home/carl/x.ts is wrong"),
            // Upstream's PR-watch wake: server automation, not a resume.
            stamped({
              messageId: "message:pr-watch:1",
              text: "Update on pull request #7.",
              createdBy: "agent",
              creationSource: "server",
            }),
          ],
        );
        assert.deepEqual(childPrompts, [
          `${AUTHOR_LABELS.human}\n\nUse the staging bucket.`,
          `${AUTHOR_LABELS.parent}\n\nAlso update the docs.`,
          // Already framed in their text: no second header.
          "[control plane] A sibling finished.",
          "[notify from Sibling] FYI.",
          // pi must see the slash command first; a path is not a command.
          "/skill:review the diff",
          `${AUTHOR_LABELS.parent}\n\n/home/carl/x.ts is wrong`,
          `${AUTHOR_LABELS.automation}\n\nUpdate on pull request #7.`,
        ]);

        const rootPrompts = yield* sendAll(
          { parentThreadId: null, relationshipToParent: null, rootThreadId: THREAD_ID },
          human("Plan the migration."),
          [],
        );
        assert.deepEqual(rootPrompts, ["Plan the migration."]);
      }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("upstream's usage-limit resume reaches pi as an automated resume, not the human", () =>
    Effect.gen(function* () {
      const runId = RunId.make(`run:${THREAD_ID}:limited`);
      const resetAt = "2026-01-01T01:00:00.000Z";
      const command = limitRecoveryCommand(
        {
          id: THREAD_ID,
          providerInstanceId: PI_INSTANCE_ID,
          status: "failed",
          lastErrorClass: "usage_limit",
          latestRunId: runId,
          usageLimitResetAt: resetAt,
          lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: THREAD_ID },
          archivedAt: null,
          settledOverride: null,
          pendingRuntimeRequest: null,
          latestRunCompletedAt: DateTime.makeUnsafe("2026-01-01T00:00:00.000Z"),
          updatedAt: DateTime.makeUnsafe("2026-01-01T00:00:00.000Z"),
          limitRecovery: { runId, resetAt, autoResume: true, snooze: false },
          snoozedUntil: null,
        },
        true,
        Date.parse("2026-01-01T02:00:00.000Z"),
      );
      assert.equal(command?.type, "message.dispatch");
      if (command?.type !== "message.dispatch") return;
      const [resume] = yield* sendAll(
        { parentThreadId: null, relationshipToParent: null, rootThreadId: THREAD_ID },
        stamped({ ...command, creationSource: "server" }),
        [],
      );
      assert.equal(resume, `${AUTHOR_LABELS.automatedResume}\n\nContinue where you left off.`);
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});

// ── 3c-3: pi's undelivered steers are mirrored to the stash (seam 20, DL-691) ───

describe("PiAdapterV2 (loom) — steer stash", () => {
  it.effect("mirrors pi's steering queue, and a turn ending does not clear it", () =>
    Effect.gen(function* () {
      const { fake, runtime, events } = yield* openRuntime(undefined, yield* liveHooks(false));
      const providerThread = yield* runtime.ensureThread({
        threadId: THREAD_ID,
        modelSelection,
        runtimePolicy,
      });
      const runId = RunId.make(`run:${THREAD_ID}:steer`);
      yield* runtime.startTurn({
        appThread: yield* appThread,
        threadId: THREAD_ID,
        runId,
        runOrdinal: 1,
        providerTurnOrdinal: 1,
        attemptId: RunAttemptId.make(`run-attempt:${runId}:1`),
        rootNodeId: NodeId.make(`node:${runId}:root`),
        providerThread,
        message: {
          messageId: `message:${THREAD_ID}:hello` as never,
          text: "Hello pi",
          attachments: [],
          createdBy: "user",
          creationSource: "web",
        },
        modelSelection,
        runtimePolicy,
      });
      yield* fake.emit({ type: "agent_start" });
      // pi's queue as it reports it; the usage frame after it is processed after it, so seeing
      // that frame's provider_turn.updated means the stash write has happened.
      let frames = 0;
      const queue = Effect.fnUntraced(function* (steering: ReadonlyArray<string>) {
        yield* fake.emit({ type: "queue_update", steering, followUp: [] });
        yield* fake.emit({ type: "message_update", usage: { totalTokens: ++frames } });
        while (true) {
          const event = yield* Queue.take(events);
          if (
            event.type === "provider_turn.updated" &&
            event.providerTurn.tokenUsage?.usedTokens === frames
          )
            break;
        }
        return yield* PendingSteering.read(THREAD_ID);
      });

      // Each mirror is stamped with the run whose turn pi holds the steers for.
      assert.deepEqual(yield* queue(["first steer"]), { runId, text: "first steer" });
      assert.deepEqual(yield* queue(["first steer", "second steer"]), {
        runId,
        text: "first steer\n\nsecond steer",
      });
      // pi injects the first into the conversation: consumed, so never redelivered.
      assert.deepEqual(yield* queue(["second steer"]), { runId, text: "second steer" });

      // The turn ends with the second still undelivered (a stop or restart cut it, DL-561): the
      // stash keeps it; startup recovery delivers it only if a restart cut this run (DL-694).
      yield* fake.emit({ type: "agent_settled" });
      while ((yield* Queue.take(events)).type !== "turn.terminal");
      assert.deepEqual(yield* PendingSteering.read(THREAD_ID), { runId, text: "second steer" });
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );

  it.effect("mirrors a steer upstream holds while pi compacts, until it is released", () =>
    Effect.gen(function* () {
      const { fake, runtime, events } = yield* openRuntime(undefined, yield* liveHooks(false));
      const providerThread = yield* runtime.ensureThread({
        threadId: THREAD_ID,
        modelSelection,
        runtimePolicy,
      });
      const runId = RunId.make(`run:${THREAD_ID}:compacting`);
      const message = (text: string) =>
        ({
          messageId: `message:${THREAD_ID}:${text}` as never,
          text,
          attachments: [],
          createdBy: "user",
          creationSource: "web",
        }) as const;
      yield* runtime.startTurn({
        appThread: yield* appThread,
        threadId: THREAD_ID,
        runId,
        runOrdinal: 1,
        providerTurnOrdinal: 1,
        attemptId: RunAttemptId.make(`run-attempt:${runId}:1`),
        rootNodeId: NodeId.make(`node:${runId}:root`),
        providerThread,
        message: message("Hello pi"),
        modelSelection,
        runtimePolicy,
      });
      let providerTurnId: string | undefined;
      while (providerTurnId === undefined) {
        const event = yield* Queue.take(events);
        if (event.type === "provider_turn.updated") providerTurnId = event.providerTurn.id;
      }
      yield* prompts(fake, 1);
      yield* fake.emit({ type: "agent_start" });
      yield* fake.emit({ type: "compaction_start" });
      while (true) {
        const event = yield* Queue.take(events);
        if (event.type === "turn_item.updated" && event.turnItem.type === "compaction") break;
      }

      // A parent's notify lands mid-compaction: upstream holds it, so pi never reports it queued.
      yield* runtime.steerTurn({
        threadId: THREAD_ID,
        runId,
        providerThread,
        providerTurnId: providerTurnId as never,
        message: message("Steer while compacting"),
      });
      assert.deepEqual(yield* PendingSteering.read(THREAD_ID), {
        runId,
        text: "Steer while compacting",
      });
      assert.equal(fake.requests.filter((request) => request["type"] === "prompt").length, 1);

      // Released at compaction_end; the stash keeps it until pi reports its own queue.
      yield* fake.emit({ type: "compaction_end", result: { summary: "compacted" } });
      assert.deepEqual(yield* prompts(fake, 2), ["Hello pi", "Steer while compacting"]);
      assert.deepEqual(yield* PendingSteering.read(THREAD_ID), {
        runId,
        text: "Steer while compacting",
      });
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});

// ── Prompt-cache keeping D: cache refreshes reach the hook for the sidebar's liveness ring ───

describe("PiAdapterV2 (loom) — cache facts", () => {
  it.effect(
    "reports requests with their dispatch and end, idle pings, and the warmer's death",
    () =>
      Effect.gen(function* () {
        const patches = yield* Queue.unbounded<readonly [ThreadId, LoomThreadCachePatch]>();
        const { fake } = yield* openRuntime(undefined, {
          ...passthroughLoomPiAdapterHooks,
          cache: (threadId, patch) => Queue.offer(patches, [threadId, patch]).pipe(Effect.asVoid),
        });
        const ping = "2026-10-12T13:54:00.000Z";
        yield* fake.emit({ type: "entry_appended", entry: { type: "custom", customType: "x" } });
        yield* fake.emit({
          type: "message_end",
          message: { role: "assistant", stopReason: "error", errorMessage: "boom" },
        });
        yield* fake.emit({
          type: "entry_appended",
          entry: { type: "usage", kind: "cache_warm", timestamp: ping },
        });
        // Neither the custom entry nor the failed request is a fact: the ping is first.
        assert.deepEqual(yield* Queue.take(patches), [THREAD_ID, { pingedAt: ping }]);
        yield* fake.emit({ type: "message_end", message: { role: "user" } });
        // pi-ai stamps the request's dispatch (ms) and duration: the schedule anchor and the refresh.
        yield* fake.emit({
          type: "message_end",
          message: {
            role: "assistant",
            stopReason: "toolUse",
            timestamp: Date.parse("2026-10-12T14:00:00.000Z"),
            durationMs: 12_500,
          },
        });
        assert.deepEqual(yield* Queue.take(patches), [
          THREAD_ID,
          {
            requestStartedAt: "2026-10-12T14:00:00.000Z",
            requestEndedAt: "2026-10-12T14:00:12.500Z",
          },
        ]);
        // Without pi-ai's stamps, both are now.
        yield* fake.emit({
          type: "message_end",
          message: { role: "assistant", stopReason: "stop" },
        });
        const now = DateTime.formatIso(yield* DateTime.now);
        assert.deepEqual(yield* Queue.take(patches), [
          THREAD_ID,
          { requestStartedAt: now, requestEndedAt: now },
        ]);
        // The process goes away, and its warmer with it.
        yield* fake.close;
        assert.deepEqual(yield* Queue.take(patches), [THREAD_ID, { warming: "stopped" }]);
        assert.equal(yield* Queue.size(patches), 0);
      }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});

// ── The stall check's heartbeat: a tool call being written is activity, but no event ──────────

describe("PiAdapterV2 (loom) — tool-call writing", () => {
  it.effect("each toolcall delta touches the hook with the turn's thread", () =>
    Effect.gen(function* () {
      const touched: Array<ThreadId> = [];
      yield* runFailedTurn(
        {
          ...passthroughLoomPiAdapterHooks,
          toolCallWriting: (threadId) => Effect.sync(() => void touched.push(threadId)),
        },
        modelSelection,
        [
          { type: "message_start", message: { role: "assistant" } },
          ...["toolcall_start", "toolcall_delta", "toolcall_delta", "toolcall_end"].map(
            (type): PiRpcRecord => ({
              type: "message_update",
              assistantMessageEvent: { type, contentIndex: 0, delta: "{" },
            }),
          ),
        ],
      );
      assert.deepEqual(touched, Array(4).fill(THREAD_ID));
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});

// Every pi child (sessions, consults, goal reactor, text-gen) must resolve its worktree's own
// binaries first, or a bare `vp` lands on another checkout's install.
describe("PiRpc (loom) — worktree-local node_modules/.bin", () => {
  it.effect("prepends <cwd>/node_modules/.bin to the spawned pi's PATH", () =>
    Effect.gen(function* () {
      let spawnedPath: unknown;
      const spawner = ChildProcessSpawner.make((command) =>
        Effect.sync(() => {
          if (ChildProcess.isStandardCommand(command)) spawnedPath = command.options.env?.PATH;
          return ChildProcessSpawner.makeHandle({
            pid: ChildProcessSpawner.ProcessId(999_999_997),
            exitCode: Effect.never,
            exitStatus: Effect.never,
            isRunning: Effect.succeed(true),
            kill: () => Effect.void,
            unref: Effect.succeed(Effect.void),
            stdin: Sink.drain,
            stdout: Stream.never,
            stderr: Stream.empty,
            all: Stream.empty,
            getInputFd: () => Sink.drain,
            getOutputFd: () => Stream.empty,
          });
        }),
      );
      yield* makePiRpcConnection({
        command: "pi",
        args: ["--mode", "rpc"],
        cwd: "/w/tree",
        env: { PATH: "/release/node_modules/.bin:/usr/bin" },
      }).pipe(Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner));
      assert.equal(spawnedPath, "/w/tree/node_modules/.bin:/release/node_modules/.bin:/usr/bin");
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );
});

// ── MCP App panels: a panel tool's page is captured, and panel notes reach the agent ─────────

describe("PiAdapterV2 (loom) — MCP App panels", () => {
  it.effect("captures a marked panel result and sends unsent panel notes ahead of a prompt", () =>
    Effect.gen(function* () {
      const reference = {
        attachmentId: "thread-pi-loom-abc-html",
        server: "mcp-app-probe",
        tool: "show-card",
        resourceUri: "ui://mcp-app-probe/card",
      };
      const page = [
        { uri: reference.resourceUri, mimeType: "text/html;profile=mcp-app", text: "<p>card</p>" },
      ];
      const snapshots: Array<unknown> = [];
      const { fake, runtime, events } = yield* openRuntime(undefined, {
        ...passthroughLoomPiAdapterHooks,
        snapshotMcpApp: (input) => Effect.sync(() => (snapshots.push(input), reference)),
      });
      fake.answers.custom = (record) => {
        if (record["type"] === "get_commands")
          return { before: [], data: { commands: [{ name: LOOM_MCP_APP_COMMAND }] } };
        const message = String(record["message"]);
        if (record["type"] !== "prompt" || !message.startsWith(`/${LOOM_MCP_APP_COMMAND} `))
          return undefined;
        const request = decodeLoomMcpAppPayload(message.split(" ")[1]!) as { id: string };
        const reply = { id: request.id, ok: true, result: { contents: page } };
        return {
          before: [
            {
              type: "extension_ui_request",
              id: "status-1",
              method: "setStatus",
              statusKey: LOOM_MCP_APP_STATUS_KEY,
              statusText: Buffer.from(JSON.stringify(reply)).toString("base64url"),
            },
          ],
          data: { disposition: "handled" },
        };
      };
      const providerThread = yield* runtime.ensureThread({
        threadId: THREAD_ID,
        modelSelection,
        runtimePolicy,
      });
      const runId = RunId.make(`run:${THREAD_ID}:mcp-app`);
      const note = { key: "mcp_app_item-1", text: "picked: Ann" };
      yield* runtime.startTurn({
        appThread: yield* appThread,
        threadId: THREAD_ID,
        runId,
        runOrdinal: 1,
        providerTurnOrdinal: 1,
        attemptId: RunAttemptId.make(`run-attempt:${runId}:1`),
        rootNodeId: NodeId.make(`node:${runId}:root`),
        providerThread,
        message: {
          messageId: `message:${THREAD_ID}:mcp-app` as never,
          text: "Show the card",
          attachments: [],
          createdBy: "user",
          creationSource: "web",
        },
        modelSelection,
        runtimePolicy,
        appContext: [note],
      });
      let providerTurnId: string | undefined;
      while (providerTurnId === undefined) {
        const event = yield* Queue.take(events);
        if (event.type === "provider_turn.updated") providerTurnId = event.providerTurn.id;
      }
      yield* fake.emit({ type: "agent_start" });
      const toolName = "mcp__mcp_app_probe__show_card";
      yield* fake.emit({ type: "tool_execution_start", toolCallId: "call-1", toolName, args: {} });
      yield* fake.emit({
        type: "tool_execution_end",
        toolCallId: "call-1",
        toolName,
        isError: false,
        result: {
          content: [{ type: "text", text: "Card for Ann" }],
          details: {
            server: reference.server,
            tool: reference.tool,
            loomMcpApp: { resourceUri: reference.resourceUri, resultMeta: { nonce: "n-1" } },
          },
          structuredContent: {
            content: [{ type: "text", text: "Card for Ann" }],
            structuredContent: { name: "Ann" },
          },
        },
      });
      let output: unknown;
      while (output === undefined) {
        const event = yield* Queue.take(events);
        if (
          event.type === "turn_item.updated" &&
          event.turnItem.type === "dynamic_tool" &&
          event.turnItem.status === "completed"
        )
          output = event.turnItem.output;
      }
      assert.deepEqual(output, {
        t3McpApp: reference,
        result: {
          content: [{ type: "text", text: "Card for Ann" }],
          structuredContent: { name: "Ann" },
          _meta: { nonce: "n-1" },
        },
      });
      assert.deepEqual(snapshots, [
        {
          threadId: THREAD_ID,
          server: reference.server,
          tool: reference.tool,
          resourceUri: reference.resourceUri,
          contents: page,
        },
      ]);
      assert.deepEqual(mcpAppFromToolItem({ toolName, output }), reference);
      // The note went with the turn once; a steer carrying the same note does not repeat it.
      yield* runtime.steerTurn({
        threadId: THREAD_ID,
        runId,
        providerThread,
        providerTurnId: providerTurnId as never,
        message: {
          messageId: `message:${THREAD_ID}:mcp-app-steer` as never,
          text: "and again",
          attachments: [],
          createdBy: "user",
          creationSource: "web",
        },
        appContext: [note],
      });
      const sent = (yield* prompts(fake, 3)).filter(
        (prompt) => !prompt.startsWith(`/${LOOM_MCP_APP_COMMAND}`),
      );
      assert.lengthOf(sent, 2);
      assert.isTrue(
        sent[0]!.startsWith("<external_mcp_app_item-1>picked: Ann</external_mcp_app_item-1>\n\n"),
      );
      assert.notInclude(sent[1]!, "external_");
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});
