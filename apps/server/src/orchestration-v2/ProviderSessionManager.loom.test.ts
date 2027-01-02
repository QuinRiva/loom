// loom: the open-session composer hook (driver plan §4, DR-6/DR-7): ProviderSessionManager.open
// asks LoomSessionComposer for the thread's fields before the MCP credential exists, hands them
// to the adapter as `loom`, and maps a composer failure to ProviderSessionOpenError.
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2AppThread } from "@t3tools/contracts/orchestrationV2";
import type {
  LoomOpenSessionFields,
  LoomThreadWorkstream,
} from "@t3tools/contracts/orchestrationV2.loom";
import {
  ProviderDriverKind,
  ProviderInstanceId,
  type ProviderInstanceConfig,
} from "@t3tools/contracts/providerInstance";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";
import * as HttpServer from "effect/http/HttpServer";
import * as NetAddress from "effect/net/NetAddress";

import * as ServerConfig from "../config.ts";
import * as ServerEnvironment from "../environment/ServerEnvironment.ts";
import {
  EMPTY_LOOM_OPEN_SESSION_FIELDS,
  LoomSessionComposer,
  LoomSessionComposerError,
} from "../loom/prompt/sessionComposer.ts";
import { LoomSessionComposerLive } from "../loom/serverLayers.ts";
import { WORK_MODEL_ADDENDUM } from "../loom/prompt/prose.ts";
import { agentGitEnv } from "../loom/workstream/agentGitIdentity.ts";
import { loomHiddenToolsEnv } from "../loom/prompt/sessionComposerLive.ts";
import { LoomStoreV2 } from "../loom/projection/LoomStore.ts";
import { SCHEDULING } from "../mcp/toolkits/workstream/families.ts";
import * as McpSessionRegistry from "../mcp/McpSessionRegistry.ts";
import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ProviderInstallationGate from "../provider/ProviderInstallationGate.ts";
import * as ProviderInstanceRegistry from "../provider/ProviderInstanceRegistry.ts";
import * as ServerSettings from "../serverSettings.ts";
import { CodexProviderCapabilities } from "./Adapters/CodexAdapterSupport.ts";
import * as AgentPullRequestEnds from "./AgentPullRequestEnds.ts";
import * as EventSink from "./EventSink.ts";
import * as EventStore from "./EventStore.ts";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import * as ProjectionStore from "./ProjectionStore.ts";
import type {
  ProviderAdapterOpenSessionInput,
  ProviderAdapterSessionRuntime,
  ProviderAdapter,
} from "@t3tools/provider-core/server/ProviderAdapter";
import * as ProviderAdapterRegistry from "./ProviderAdapterRegistry.ts";
import * as ProviderEventIngestor from "./ProviderEventIngestor.ts";
import * as ProviderSessionManager from "./ProviderSessionManager.ts";
import * as ThreadCommandExecutor from "./ThreadCommandExecutor.ts";
import * as CommandOutputHub from "./CommandOutputHub.ts";
import * as ThreadViewers from "./ThreadViewers.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import {
  FOREIGN_HOME_PROVIDER_REFUSAL_DETAIL,
  recordDevReplayLaunch,
  setForeignDatabaseForTest,
} from "../workspace/foreignHomeGuard.loom.ts";

const instanceId = ProviderInstanceId.make("codex");
const DEFAULT_IDLE_MS = 30 * 60_000;
const driver = ProviderDriverKind.make("codex");
const modelSelection = { instanceId, model: "gpt-5.4" };
const runtimePolicy = {
  runtimeMode: "full-access",
  interactionMode: "default",
  cwd: process.cwd(),
} as const;

const stores = Layer.merge(EventStore.layer, ProjectionStore.layer).pipe(
  Layer.provide(SqlitePersistence.layerMemory),
);
const eventSink = EventSink.layer.pipe(
  Layer.provide(Layer.mergeAll(stores, SqlitePersistence.layerMemory)),
);
const mcpRegistry = Layer.effect(
  McpSessionRegistry.McpSessionRegistry,
  McpSessionRegistry.__testing.make(),
).pipe(
  Layer.provide(
    Layer.succeed(
      HttpServer.HttpServer,
      HttpServer.HttpServer.of({
        address: NetAddress.inetAddressFromIpStringUnsafe("127.0.0.1", 43124),
        serve: (() => Effect.void) as HttpServer.HttpServer["Service"]["serve"],
      }),
    ),
  ),
  Layer.provide(
    Layer.succeed(
      ServerEnvironment.ServerEnvironment,
      ServerEnvironment.ServerEnvironment.of({
        getEnvironmentId: Effect.succeed(EnvironmentId.make("environment-loom-composer")),
        getDescriptor: Effect.die("unused"),
      }),
    ),
  ),
  Layer.provide(NodeServices.layer),
);

/** An adapter that records every open-session input it receives, and each session's close. */
const recordingAdapter = (
  opens: Ref.Ref<ReadonlyArray<ProviderAdapterOpenSessionInput>>,
  closes: Ref.Ref<number>,
  instanceId: ProviderInstanceId,
) =>
  ({
    instanceId,
    driver,
    getCapabilities: () => Effect.succeed(CodexProviderCapabilities),
    planSelectionTransition: () => Effect.succeed({ type: "apply_on_next_turn" as const }),
    openSession: (input) =>
      Effect.gen(function* () {
        yield* Ref.update(opens, (all) => [...all, input]);
        yield* Effect.addFinalizer(() => Ref.update(closes, (n) => n + 1));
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
            cwd: process.cwd(),
            model: null,
            capabilities: CodexProviderCapabilities,
            createdAt: now,
            updatedAt: now,
            lastError: null,
          },
          events: Stream.never,
        } as unknown as ProviderAdapterSessionRuntime;
      }),
  }) as ProviderAdapter["Service"];

/**
 * With `loomStore`, the opened thread is a child of another thread and the store is its sidecar.
 * `instance` swaps the provider instance opened and the server settings the manager reads.
 */
const openWith = (
  composer: Layer.Layer<never> | undefined,
  afterOpen: (closes: Ref.Ref<number>) => Effect.Effect<void> = () => Effect.void,
  loomStore?: Layer.Layer<LoomStoreV2>,
  instance: {
    readonly id: ProviderInstanceId;
    readonly settings?: Layer.Layer<ServerSettings.ServerSettingsService>;
  } = { id: instanceId },
) =>
  Effect.gen(function* () {
    const opens = yield* Ref.make<ReadonlyArray<ProviderAdapterOpenSessionInput>>([]);
    const closes = yield* Ref.make(0);
    const registry = ProviderAdapterRegistry.layerSingle(
      recordingAdapter(opens, closes, instance.id),
    );
    const ingestor = ProviderEventIngestor.layer.pipe(
      Layer.provide(
        Layer.mergeAll(
          Layer.mock(ProviderInstanceRegistry.ProviderInstanceRegistry)({
            getInstance: () => Effect.undefined,
          }),
          eventSink,
          IdAllocator.layer,
          stores,
          ThreadCommandExecutor.layer,
          Layer.mock(GitVcsDriver.GitVcsDriver)({ resolveBranchName: () => Effect.succeed(null) }),
        ),
      ),
    );
    const manager = ProviderSessionManager.layerWithOptions({
      idleTimeoutMs: DEFAULT_IDLE_MS,
    }).pipe(
      Layer.provide(
        Layer.mergeAll(
          AgentPullRequestEnds.layer,
          registry,
          eventSink,
          IdAllocator.layer,
          ingestor,
          CommandOutputHub.layer.pipe(Layer.provide(Layer.merge(eventSink, stores))),
          mcpRegistry,
          McpProviderSessions.layer,
          ProviderInstallationGate.layer,
          stores,
          ThreadCommandExecutor.layer,
          ThreadViewers.layer,
          ...(composer === undefined ? [] : [composer]),
          ...(loomStore === undefined ? [] : [loomStore]),
          ...(instance.settings === undefined ? [] : [instance.settings]),
        ),
      ),
    );
    const exit = yield* Effect.gen(function* () {
      const sink = yield* EventSink.EventSinkV2;
      const ids = yield* IdAllocator.IdAllocatorV2;
      const threadId = ThreadId.make("thread-loom-composer");
      const parent = ThreadId.make("thread-loom-parent");
      const now = yield* DateTime.now;
      const thread: OrchestrationV2AppThread = {
        createdBy: "user",
        creationSource: "web",
        id: threadId,
        projectId: yield* ids.allocate.project({ fixtureName: "loom-composer" }),
        title: "Composer",
        providerInstanceId: instanceId,
        modelSelection,
        runtimeMode: "full-access",
        interactionMode: "default",
        branch: null,
        worktreePath: null,
        activeProviderThreadId: null,
        lineage:
          loomStore === undefined
            ? { parentThreadId: null, relationshipToParent: null, rootThreadId: threadId }
            : { parentThreadId: parent, relationshipToParent: "subagent", rootThreadId: parent },
        forkedFrom: null,
        createdAt: now,
        updatedAt: now,
        archivedAt: null,
        settledOverride: null,
        settledAt: null,
        lastVisitedAt: null,
        deletedAt: null,
      };
      const threads: ReadonlyArray<OrchestrationV2AppThread> =
        loomStore === undefined
          ? [thread]
          : [
              {
                ...thread,
                id: parent,
                lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: parent },
              },
              thread,
            ];
      yield* sink.write({
        events: yield* Effect.forEach(threads, (payload) =>
          Effect.map(ids.allocate.event({ threadId: payload.id }), (id) => ({
            id,
            type: "thread.created" as const,
            threadId: payload.id,
            occurredAt: now,
            payload,
          })),
        ),
      });
      const opened = yield* (yield* ProviderSessionManager.ProviderSessionManagerV2).open({
        threadId,
        providerSessionId: yield* ids.allocate.providerSession({
          providerInstanceId: instance.id,
          threadId,
        }),
        modelSelection: { ...modelSelection, instanceId: instance.id },
        runtimePolicy,
      });
      yield* afterOpen(closes);
      const credential = yield* (yield* McpProviderSessions.McpProviderSessions).read(threadId);
      const token = credential?.authorizationHeader.replace(/^Bearer\s+/, "") ?? "";
      const resolved = yield* (yield* McpSessionRegistry.McpSessionRegistry).resolve(token);
      return { opened, subagent: resolved?.thread?.subagent };
    }).pipe(
      Effect.provide(
        Layer.mergeAll(
          manager,
          eventSink,
          IdAllocator.layer,
          mcpRegistry,
          McpProviderSessions.layer,
        ).pipe(Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer))),
      ),
      Effect.exit,
    );
    return {
      exit,
      opens: yield* Ref.get(opens),
      subagent: Exit.isSuccess(exit) ? exit.value.subagent : undefined,
    };
  }).pipe(Effect.scoped);

it.effect("opens with the empty default composer when none is provided", () =>
  Effect.gen(function* () {
    const { exit, opens } = yield* openWith(undefined);
    assert.isTrue(Exit.isSuccess(exit));
    assert.deepEqual(opens[0]?.loom, EMPTY_LOOM_OPEN_SESSION_FIELDS);
  }),
);

it.effect("hands a provided composer's fields to the adapter", () =>
  Effect.gen(function* () {
    const fields: LoomOpenSessionFields = {
      appendSystemPrompt: "role overlay",
      skills: ["/s/SKILL.md"],
      extensions: ["/e/loom.ts"],
      promptTemplates: ["/p/catchup.md"],
    };
    const { opens } = yield* openWith(
      Layer.succeed(LoomSessionComposer, { compose: () => Effect.succeed(fields) }),
    );
    assert.deepEqual(opens[0]?.loom, fields);
  }),
);

it.effect("fails the open, before the adapter runs, when composition fails", () =>
  Effect.gen(function* () {
    const { exit, opens } = yield* openWith(
      Layer.succeed(LoomSessionComposer, {
        compose: (threadId) =>
          Effect.fail(new LoomSessionComposerError({ threadId, cause: "overlay unreadable" })),
      }),
    );
    assert.isTrue(Exit.isFailure(exit));
    const error = Exit.isFailure(exit) ? exit.cause.reasons[0] : undefined;
    assert.equal(error?._tag, "Fail");
    const failure = error?._tag === "Fail" ? error.error : undefined;
    assert.instanceOf(failure, ProviderSessionManager.ProviderSessionOpenError);
    assert.instanceOf(
      (failure as ProviderSessionManager.ProviderSessionOpenError).cause,
      LoomSessionComposerError,
    );
    assert.lengthOf(opens, 0);
  }),
);

it.effect("hands the production composer's prompt, extension and env to the adapter", () =>
  Effect.gen(function* () {
    const { exit, opens } = yield* openWith(
      LoomSessionComposerLive.pipe(
        Layer.provide(SqlitePersistence.layerMemory),
        Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-composer-psm-" })),
        Layer.provide(ServerSettings.layerTest({ rootCacheLongShare: 1 })),
        Layer.provide(NodeServices.layer),
        Layer.provide(NodeCrypto.layerDigest),
        Layer.orDie,
      ),
    );
    assert.isTrue(Exit.isSuccess(exit));
    const loom = opens[0]?.loom;
    assert.isTrue(loom?.appendSystemPrompt.startsWith(WORK_MODEL_ADDENDUM));
    assert.lengthOf(loom?.extensions ?? [], 1);
    assert.deepEqual(loom?.env, {
      PI_CACHE_RETENTION: "long",
      ...agentGitEnv(ThreadId.make("thread-loom-composer")),
      ...loomHiddenToolsEnv(SCHEDULING), // the root's withheld tools reach the bridge per launch (DL-981)
      PI_CACHE_WARMING_IDLE_MAX_MS: "5400000",
    });
  }),
);

/**
 * A 1-hour root's composed `idleTimeoutMs` (2 h) outlives the manager's 30-minute default, so its
 * pi process is still there for the ~54-minute idle ping; a session without one keeps the default.
 */
const liveAfter = (idleTimeoutMs: number | undefined, minutes: ReadonlyArray<number>) =>
  Effect.gen(function* () {
    const live: Array<boolean> = [];
    const { exit } = yield* openWith(
      Layer.succeed(LoomSessionComposer, {
        compose: () =>
          Effect.succeed({
            ...EMPTY_LOOM_OPEN_SESSION_FIELDS,
            ...(idleTimeoutMs === undefined ? {} : { idleTimeoutMs }),
          }),
      }),
      // Probe the adapter's close, not `manager.get`: a get counts as activity and re-arms the timer.
      (closes) =>
        Effect.forEach(minutes, (minute, index) =>
          Effect.gen(function* () {
            yield* TestClock.adjust(`${minute - (minutes[index - 1] ?? 0)} minutes`);
            yield* Effect.yieldNow;
            live.push((yield* Ref.get(closes)) === 0);
          }),
        ).pipe(Effect.asVoid),
    );
    assert.isTrue(Exit.isSuccess(exit));
    return live;
  });

it.effect(
  "keeps a session with a composed idle timeout past the default and releases it then",
  () =>
    Effect.gen(function* () {
      assert.deepEqual(yield* liveAfter(2 * 60 * 60_000, [31, 119, 121]), [true, true, false]);
    }),
);

it.effect("releases a session without a composed idle timeout at the default", () =>
  Effect.gen(function* () {
    assert.deepEqual(yield* liveAfter(undefined, [29, 31]), [true, false]);
  }),
);

// Upstream hides watch_pull_request from subagent credentials; a Loom child must keep it.
it.effect.each([
  { workstream: true, subagent: false },
  { workstream: false, subagent: true },
] as const)(
  "marks a child's MCP credential subagent only without a Loom workstream row ($workstream)",
  ({ workstream, subagent }) =>
    Effect.gen(function* () {
      const { exit, subagent: issued } = yield* openWith(
        undefined,
        undefined,
        Layer.succeed(LoomStoreV2, {
          getWorkstream: (threadId: ThreadId) =>
            Effect.succeed(workstream ? ({ threadId } as unknown as LoomThreadWorkstream) : null),
        } as unknown as LoomStoreV2["Service"]),
      );
      assert.isTrue(Exit.isSuccess(exit));
      assert.equal(issued, subagent);
    }),
);

// On a server booted on a copied database only the dev server's own Replay (dev) instance
// opens a session; a real provider, or one dressed up as Replay, gets the way-out refusal.
const replayLaunch = {
  instanceId: "devReplay",
  commandPath: "/usr/bin/node",
  agentPath: "/repo/apps/server/scripts/dev-replay-agent.ts",
};
const replayInstance: ProviderInstanceConfig = {
  driver: ProviderDriverKind.make("acpRegistry"),
  displayName: "Replay (dev)",
  config: {
    source: "local",
    commandPath: replayLaunch.commandPath,
    commandArgs: [replayLaunch.agentPath],
  },
};
const openOnCopiedDatabase = (id: string, instances: Record<string, ProviderInstanceConfig>) =>
  Effect.gen(function* () {
    setForeignDatabaseForTest({
      worktreesDir: "/dev-home/worktrees",
      recordedExample: "/live-home/worktrees/loom/ws-1",
    });
    recordDevReplayLaunch(replayLaunch);
    return yield* openWith(undefined, undefined, undefined, {
      id: ProviderInstanceId.make(id),
      settings: ServerSettings.layerTest({ providerInstances: instances }).pipe(Layer.orDie),
    });
  }).pipe(
    Effect.ensuring(
      Effect.sync(() => {
        setForeignDatabaseForTest(null);
        recordDevReplayLaunch(null);
      }),
    ),
  );

it.effect("opens the dev server's own Replay (dev) session on a copied database", () =>
  Effect.gen(function* () {
    const { exit, opens } = yield* openOnCopiedDatabase("devReplay", {
      devReplay: replayInstance,
    });
    assert.isTrue(Exit.isSuccess(exit));
    assert.lengthOf(opens, 1);
  }),
);

it.effect.each([
  { name: "a real provider", id: "codex", instances: {} },
  {
    name: "Replay's id running another script",
    id: "devReplay",
    instances: {
      devReplay: {
        ...replayInstance,
        config: { ...(replayInstance.config as object), commandArgs: ["/tmp/agent.ts"] },
      },
    },
  },
  {
    name: "Replay's launch with an extra environment",
    id: "devReplay",
    instances: {
      devReplay: {
        ...replayInstance,
        environment: [{ name: "NODE_OPTIONS", value: "-r x", sensitive: false }],
      },
    },
  },
  {
    name: "Replay's launch under another id",
    id: "myReplay",
    instances: { myReplay: replayInstance },
  },
])("refuses $name on a copied database with the way out", ({ id, instances }) =>
  Effect.gen(function* () {
    const { exit, opens } = yield* openOnCopiedDatabase(
      id,
      instances as Record<string, ProviderInstanceConfig>,
    );
    const reason = Exit.isFailure(exit) ? exit.cause.reasons[0] : undefined;
    const failure = reason?._tag === "Fail" ? reason.error : undefined;
    assert.instanceOf(failure, ProviderSessionManager.ProviderSessionOpenError);
    assert.equal(
      (failure as ProviderSessionManager.ProviderSessionOpenError).cause,
      FOREIGN_HOME_PROVIDER_REFUSAL_DETAIL,
    );
    assert.lengthOf(opens, 0);
  }),
);
