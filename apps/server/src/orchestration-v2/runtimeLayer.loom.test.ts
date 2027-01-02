// loom: the production root hands pi sessions Loom's composer (DL-3688, DL-3745). The composer is a
// Context.Reference with an empty default, so a provide placed where a provided layer builds the
// session manager first loses it silently; only building `layerProduction` itself shows that.
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as FeatureFlags from "@t3tools/shared/FeatureFlags";
import { CommandId, EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ProviderInstance } from "@t3tools/provider-core/server/driver";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import type {
  ProviderAdapter,
  ProviderAdapterOpenSessionInput,
  ProviderAdapterSessionRuntime,
} from "@t3tools/provider-core/server/ProviderAdapter";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import * as ServerSecretStore from "../auth/ServerSecretStore.ts";
import * as CheckpointStore from "../checkpointing/CheckpointStore.ts";
import * as CloudManagedEndpointRuntime from "../cloud/ManagedEndpointRuntime.ts";
import * as ServerConfig from "../config.ts";
import * as DeviceService from "../device/DeviceService.ts";
import * as ServerEnvironment from "../environment/ServerEnvironment.ts";
import * as GitWorkflow from "../git/GitWorkflowService.ts";
import { CATCHUP_TEMPLATE_PATH } from "../loom/prompt/roleOverlay.ts";
import * as McpSessionRegistryTestkit from "../mcp/McpSessionRegistry.testkit.ts";
import * as SqlitePersistence from "../persistence/Sqlite.ts";
import * as ManagedPolicy from "../policy/ManagedPolicy.ts";
import * as PreviewManager from "../preview/Manager.ts";
import * as ProcessRunner from "../processRunner.ts";
import * as ProjectCloneTracker from "../project/ProjectCloneTracker.ts";
import * as ProjectEnrichmentService from "../project/ProjectEnrichmentService.ts";
import * as ProjectService from "../project/ProjectService.ts";
import * as ProjectSetupScriptRunner from "../project/ProjectSetupScriptRunner.ts";
import * as WorktreeSetupTracker from "../project/WorktreeSetupTracker.ts";
import * as DocumentText from "../provider/DocumentText.ts";
import * as ModelManifest from "../provider/ModelManifest.ts";
import * as ProviderInstanceRegistry from "../provider/ProviderInstanceRegistry.ts";
import * as ProviderRegistry from "../provider/ProviderRegistry.ts";
import * as SecretResolver from "../secrets/SecretResolver.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as SourceControlBuiltInDrivers from "../sourceControl/builtInDrivers.ts";
import * as ServerSourceControlHost from "../sourceControl/ServerSourceControlHost.ts";
import * as SourceControlProviderRegistry from "../sourceControl/SourceControlProviderRegistry.ts";
import * as SourceControlRepositoryService from "../sourceControl/SourceControlRepositoryService.ts";
import * as AnalyticsService from "../telemetry/AnalyticsService.ts";
import * as TerminalManager from "../terminal/Manager.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import * as VcsDriverRegistry from "../vcs/VcsDriverRegistry.ts";
import * as VcsProcess from "../vcs/VcsProcess.ts";
import * as VcsStatusBroadcaster from "../vcs/VcsStatusBroadcaster.ts";
import { WorkflowForge, unavailable as unavailableForge } from "../workflows/WorkflowForge.ts";
import * as WorkspacePaths from "../workspace/WorkspacePaths.ts";
import { CodexProviderCapabilities } from "./Adapters/CodexAdapterSupport.ts";
import * as Orchestrator from "./Orchestrator.ts";
import * as ProjectStore from "./ProjectStore.ts";
import * as ProviderSessionManager from "./ProviderSessionManager.ts";
import { layerNoTaskFolders } from "../../testkit/ProviderTurnStartFixtures.ts";
import * as RuntimeLayer from "./runtimeLayer.ts";

const instanceId = ProviderInstanceId.make("codex");
const driver = ProviderDriverKind.make("codex");
const modelSelection = { instanceId, model: "gpt-5.4" };

const recordingAdapter = (opens: Ref.Ref<ReadonlyArray<ProviderAdapterOpenSessionInput>>) =>
  ({
    instanceId,
    driver,
    getCapabilities: () => Effect.succeed(CodexProviderCapabilities),
    planSelectionTransition: () => Effect.succeed({ type: "apply_on_next_turn" as const }),
    openSession: (input) =>
      Effect.gen(function* () {
        yield* Ref.update(opens, (all) => [...all, input]);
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

const layerInstanceRegistry = (opens: Ref.Ref<ReadonlyArray<ProviderAdapterOpenSessionInput>>) => {
  const instance = {
    instanceId,
    driverKind: driver,
    continuationIdentity: { driverKind: driver, continuationKey: "codex:test" },
    displayName: "Codex test",
    enabled: true,
    snapshot: { getSnapshot: Effect.succeed({}) } as unknown as ProviderInstance["snapshot"],
    orchestrationAdapter: recordingAdapter(opens),
    textGeneration: {} as ProviderInstance["textGeneration"],
  } satisfies ProviderInstance;
  return Layer.merge(
    ModelManifest.layerTest,
    Layer.succeed(ProviderInstanceRegistry.ProviderInstanceRegistry, {
      getInstance: (id) => Effect.succeed(id === instanceId ? instance : undefined),
      listInstances: Effect.succeed([instance]),
      listUnavailable: Effect.succeed([]),
      streamChanges: Stream.empty,
      subscribeChanges: Effect.never,
    }),
  );
};

const layerServerConfig = ServerConfig.layerTest(process.cwd(), {
  prefix: "t3-runtime-layer-loom-",
}).pipe(Layer.provide(NodeServices.layer));
const layerVcsProcess = VcsProcess.layer.pipe(Layer.provide(NodeServices.layer));
const layerGitVcsDriver = GitVcsDriver.layer.pipe(
  Layer.provide(layerVcsProcess),
  Layer.provide(NodeServices.layer),
);
const layerVcsDriverRegistry = VcsDriverRegistry.layer.pipe(
  Layer.provide(layerVcsProcess),
  Layer.provide(layerServerConfig),
  Layer.provide(NodeServices.layer),
);
const layerSourceControlProviderRegistry = SourceControlProviderRegistry.layer.pipe(
  Layer.provide(SourceControlBuiltInDrivers.layer),
  Layer.provide(ServerSourceControlHost.layer),
  Layer.provide(layerVcsDriverRegistry),
  Layer.provide(layerVcsProcess),
  Layer.provide(layerGitVcsDriver),
  Layer.provide(layerServerConfig),
  Layer.provide(ServerSettings.layerTest()),
  Layer.provide(FeatureFlags.layer),
  Layer.provide(FetchHttpClient.layer),
  Layer.provide(ProcessRunner.layer),
  Layer.provide(NodeCrypto.layer),
  Layer.provide(NodeServices.layer),
);
const layerWorkspacePathsNoop = Layer.succeed(WorkspacePaths.WorkspacePaths, {
  normalizeWorkspaceRoot: (workspaceRoot) => Effect.succeed(workspaceRoot),
  resolveRelativePathWithinRoot: ({ workspaceRoot, relativePath }) =>
    Effect.succeed({ absolutePath: `${workspaceRoot}/${relativePath}`, relativePath }),
});
const layerProjectEnrichmentNoop = Layer.succeed(
  ProjectEnrichmentService.ProjectEnrichmentService,
  {
    peek: () =>
      Effect.succeed({
        repositoryIdentity: null,
        faviconPath: null,
        repositoryIdentityResolved: false,
      }),
    request: () => Effect.void,
    readRepositoryIdentity: () => Effect.succeed(null),
    getAvailable: () =>
      Effect.succeed({
        repositoryIdentity: null,
        faviconPath: null,
        repositoryIdentityResolved: false,
      }),
    invalidate: () => Effect.void,
    refreshRepositoryIdentity: () => Effect.void,
    subscribeChanges: Effect.never,
  },
);
const layerTerminalManager = Layer.effect(
  TerminalManager.TerminalManager,
  Effect.flatMap(ServerConfig.ServerConfig, (config) =>
    TerminalManager.makeWithOptions({
      logsDir: config.terminalLogsDir,
      ptyAdapter: { spawn: () => Effect.die("unused pty") },
    }),
  ),
).pipe(Layer.provide(ProcessRunner.layer));
// Services the production root needs only once a feature runs; this test opens one session.
// Each member is a dying Effect that can also be called, since the shapes mix both.
const unused = <S>(service: string) =>
  new Proxy(
    {},
    {
      get: (_, key) => {
        const effect = Effect.die(`unused ${service}.${String(key)}`);
        return Object.assign(
          Object.setPrototypeOf(() => effect, Object.getPrototypeOf(effect)),
          effect,
        );
      },
    },
  ) as S;

const layerProductionTest = (opens: Ref.Ref<ReadonlyArray<ProviderAdapterOpenSessionInput>>) =>
  RuntimeLayer.layerProduction.pipe(
    Layer.provideMerge(RuntimeLayer.layerProjectService),
    Layer.provide(
      Layer.mergeAll(
        GitWorkflow.layerGitOnly.pipe(
          Layer.provide(layerGitVcsDriver),
          Layer.provide(layerVcsDriverRegistry),
          Layer.provide(NodeServices.layer),
        ),
        layerNoTaskFolders,
        ProjectStore.layer,
        CheckpointStore.layer.pipe(Layer.provide(layerVcsDriverRegistry)),
        Layer.succeed(WorkflowForge, unavailableForge),
        Layer.succeed(ServerEnvironment.ServerEnvironment, {
          getEnvironmentId: Effect.succeed(EnvironmentId.make("runtime-layer-loom")),
          getDescriptor: Effect.die("unused ServerEnvironment.getDescriptor"),
        }),
        Layer.effect(DeviceService.DeviceService, DeviceService.makeWithHosts(new Map())),
        Layer.succeed(
          CloudManagedEndpointRuntime.CloudManagedEndpointRuntime,
          unused<CloudManagedEndpointRuntime.CloudManagedEndpointRuntime["Service"]>("cloud"),
        ),
        Layer.succeed(
          AnalyticsService.AnalyticsService,
          unused<AnalyticsService.AnalyticsService["Service"]>("analytics"),
        ),
        Layer.succeed(
          VcsStatusBroadcaster.VcsStatusBroadcaster,
          unused<VcsStatusBroadcaster.VcsStatusBroadcaster["Service"]>("vcs status"),
        ),
        Layer.succeed(
          DocumentText.DocumentText,
          unused<DocumentText.DocumentText["Service"]>("text"),
        ),
        PreviewManager.layer,
        layerTerminalManager,
        ManagedPolicy.layerTest(),
        ServerSecretStore.layer,
        SecretResolver.layer,
        ProviderRegistry.layerEmpty,
        McpSessionRegistryTestkit.layer,
        McpProviderSessions.layer,
        layerInstanceRegistry(opens),
        Layer.succeed(ProjectSetupScriptRunner.ProjectSetupScriptRunner, {
          runForThread: () => Effect.succeed({ status: "no-script" }),
        }),
        layerProjectEnrichmentNoop,
        layerWorkspacePathsNoop,
        layerSourceControlProviderRegistry,
        layerGitVcsDriver,
        layerVcsDriverRegistry,
        WorktreeSetupTracker.layer,
        ProjectCloneTracker.layer.pipe(
          Layer.provide(
            SourceControlRepositoryService.layer.pipe(
              Layer.provide(layerGitVcsDriver),
              Layer.provide(layerSourceControlProviderRegistry),
              Layer.provide(NodeServices.layer),
            ),
          ),
        ),
        FeatureFlags.layer,
        FetchHttpClient.layer,
      ),
    ),
    Layer.provideMerge(SqlitePersistence.layerMemory),
    Layer.provide(ServerSettings.layerTest()),
    Layer.provide(layerServerConfig),
    Layer.provide(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
  );

it.effect("opens a pi-shaped session on the production root with Loom's composer", () =>
  Effect.gen(function* () {
    const opens = yield* Ref.make<ReadonlyArray<ProviderAdapterOpenSessionInput>>([]);
    yield* Effect.gen(function* () {
      const projectId = ProjectId.make("runtime-layer-loom");
      const threadId = ThreadId.make("runtime-layer-loom");
      yield* (yield* ProjectService.ProjectService).create({
        commandId: CommandId.make(`${threadId}:project`),
        projectId,
        title: "Runtime layer",
        workspaceRoot: process.cwd(),
      });
      yield* (yield* Orchestrator.OrchestratorV2).dispatch({
        type: "thread.create",
        createdBy: "user",
        creationSource: "web",
        commandId: CommandId.make(`${threadId}:thread`),
        threadId,
        projectId,
        title: "Runtime layer",
        modelSelection,
        runtimeMode: "full-access",
        interactionMode: "default",
        branch: null,
        worktreePath: null,
      });
      yield* (yield* ProviderSessionManager.ProviderSessionManagerV2).open({
        threadId,
        providerSessionId: `${threadId}:session` as never,
        modelSelection,
        runtimePolicy: {
          runtimeMode: "full-access",
          interactionMode: "default",
          cwd: process.cwd(),
        },
      });
    }).pipe(Effect.provide(layerProductionTest(opens)), Effect.scoped);
    const loom = (yield* Ref.get(opens))[0]?.loom;
    // The empty default carries no prompt template; the live composer always adds the catch-up one.
    assert.deepEqual(loom?.promptTemplates, [CATCHUP_TEMPLATE_PATH]);
  }),
);
