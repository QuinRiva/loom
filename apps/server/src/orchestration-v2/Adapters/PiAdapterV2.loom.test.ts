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
  ProviderInstanceId,
  ProviderSessionId,
  RunAttemptId,
  RunId,
  ThreadId,
  type OrchestrationV2AppThread,
  type OrchestrationV2ConversationMessage,
} from "@t3tools/contracts";
import * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Queue from "effect/Queue";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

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
import type { LoomOpenSessionFields } from "@t3tools/contracts";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import * as TestProviderHost from "@t3tools/provider-testing/TestProviderHost";
import {
  ProviderAdapterRuntimePolicy,
  type ProviderAdapterEvent,
} from "@t3tools/provider-core/server/ProviderAdapter";
import { makePiAdapter } from "@t3tools/provider-pi/server/adapter";
import { PiAdapterDriver } from "@t3tools/provider-pi/server";
import { PiDriver } from "@t3tools/provider-pi/server/driver";
import * as ProviderAdapterRegistry from "../ProviderAdapterRegistry.ts";
import { type PiRpcRecord } from "@t3tools/provider-pi/server/rpc";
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
      const { fake } = yield* openRuntime(LOOM);
      const args = fake.spawns[0]!;
      assert.include(args.join(" "), "--append-system-prompt You are a coder sub-thread.");
      assert.deepEqual(
        args.filter((_, index) => args[index - 1] === "--skill"),
        LOOM.skills,
      );
      assert.equal(args[args.indexOf("/ext/loom.ts") - 1], "--extension");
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
});

// ── Assistant citations reach pi expanded, as V1's ProviderService.sendTurn did ───────────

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
});

// ── Prompt-cache keeping D: cache refreshes reach the hook for the sidebar's liveness ring ───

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

// ── MCP App panels: a panel tool's page is captured, and panel notes reach the agent ─────────
