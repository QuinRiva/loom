/**
 * The production `/mcp` layer served over a test HTTP server, with a JSON-RPC
 * client per credential — the pattern of `toolkits/worktree/registration.test.ts`.
 * Services the toolkits need are stubbed by the caller.
 */
import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { ThreadId } from "@t3tools/contracts/baseSchemas";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";
import * as Path from "effect/Path";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as HttpBody from "effect/http/HttpBody";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpRouter from "effect/http/HttpRouter";

import * as AssetSigner from "../../../assets/AssetSigner.ts";
import * as ServerSecretStore from "../../../auth/ServerSecretStore.ts";
import * as ServerConfig from "../../../config.ts";
import * as DeviceService from "../../../device/DeviceService.ts";
import { EnvironmentThemeService } from "../../../environmentTheme.ts";
import { FeedbackStore } from "../../../feedback/FeedbackStore.ts";
import { GitManager } from "../../../git/GitManager.ts";
import * as HomeWidgets from "../../../homeWidgets.ts";
import { IssueService } from "../../../issue/IssueService.ts";
import { ThreadIssueService } from "../../../orchestration-v2/ThreadIssueService.ts";
import { PullRequestService } from "../../../pullRequest/PullRequestService.ts";
import { TaskFolders } from "../../../workspace/TaskFolders.ts";
import * as ServerEnvironment from "../../../environment/ServerEnvironment.ts";
import * as GitWorkflowService from "../../../git/GitWorkflowService.ts";
import * as Orchestrator from "../../../orchestration-v2/Orchestrator.ts";
import * as ProjectionStore from "../../../orchestration-v2/ProjectionStore.ts";
import * as PullRequestSyncReactor from "../../../orchestration-v2/PullRequestSyncReactor.ts";
import * as ProviderAdapterRegistry from "../../../orchestration-v2/ProviderAdapterRegistry.ts";
import * as ThreadManagementService from "../../../orchestration-v2/ThreadManagementService.ts";
import * as ThreadSearch from "../../../orchestration-v2/ThreadSearch.ts";
import { SubscriptionUsageHistory } from "../../../loom/economics/SubscriptionUsageHistory.ts";
import * as PeerForwarding from "../../../peer/PeerForwarding.ts";
import * as PeerLinkRequests from "../../../peer/PeerLinkRequests.ts";
import * as PeerLinks from "../../../peer/PeerLinks.ts";
import * as PeerMcpClient from "../../../peer/PeerMcpClient.ts";
import * as RemoteDelegation from "../../../peer/RemoteDelegation.ts";
import * as PreviewManager from "../../../preview/Manager.ts";
import * as PreviewBrowser from "../../../preview/PreviewBrowser.ts";
import * as ManagedProjectFolders from "../../../project/ManagedProjectFolders.ts";
import * as ProjectCloneTracker from "../../../project/ProjectCloneTracker.ts";
import * as RepositoryIdentityResolver from "../../../project/RepositoryIdentityResolver.ts";
import * as ProjectService from "../../../project/ProjectService.ts";
import * as ProjectSetupScriptRunner from "../../../project/ProjectSetupScriptRunner.ts";
import * as DocumentText from "../../../provider/DocumentText.ts";
import * as ProviderRegistry from "../../../provider/ProviderRegistry.ts";
import * as PullRequestReviewGuideService from "../../../pullRequest/PullRequestReviewGuideService.ts";
import * as ScheduledTaskService from "../../../scheduledTasks/ScheduledTaskService.ts";
import * as SecretRequests from "../../../secrets/SecretRequests.ts";
import * as ServerSettings from "../../../serverSettings.ts";
import * as SourceControlRepositoryService from "../../../sourceControl/SourceControlRepositoryService.ts";
import * as GitVcsDriver from "../../../vcs/GitVcsDriver.ts";
import * as VcsStatusBroadcaster from "../../../vcs/VcsStatusBroadcaster.ts";
import * as MilestoneHub from "../../../milestones/MilestoneHub.ts";
import * as ThreadImportService from "../../../orchestration-v2/ThreadImportService.ts";
import * as HandoffImport from "../../../peer/handoff/HandoffImport.ts";
import * as ThreadHandoff from "../../../peer/handoff/ThreadHandoff.ts";
import * as HostResources from "../../../resourceTelemetry/HostResources.ts";
import * as Workflows from "../../../workflows/Workflows.ts";
import { McpSignIn } from "../../../mcpApps/McpSignIn.ts";
import * as ThreadViewers from "../../../orchestration-v2/ThreadViewers.ts";
import { WorkspaceFolders } from "../../../workspace/WorkspaceFolders.ts";
import { HandoffDuplicateJudge } from "../../../loom/handoff/handoffDuplicates.ts";
import { EmergentGoals } from "../../../loom/orchestration/EmergentGoalReactor.ts";
import * as LoomGoalBroadcast from "../../../loom/projection/LoomGoalBroadcast.ts";
import * as LoomStore from "../../../loom/projection/LoomStore.ts";
import { LoomLinkConsults } from "../../../loom/link/consultRegistry.ts";
import { LoomThreadConsult } from "../../../loom/workstream/consult.ts";
import * as ThreadLaunchService from "../../../orchestration-v2/ThreadLaunchService.ts";
import { ProviderHealthRegistry } from "../../../provider/ProviderHealthRegistry.ts";
import * as LaunchNotices from "../../LaunchNotices.ts";
import * as McpHttpServer from "../../McpHttpServer.ts";
import type { McpCapability, McpInvocationScope } from "../../McpInvocationContext.ts";
import * as McpSessionRegistry from "../../McpSessionRegistry.ts";
import * as PreviewAutomationBroker from "../../PreviewAutomationBroker.ts";

export interface McpServiceStubs {
  readonly orchestrator?: Partial<Orchestrator.OrchestratorV2["Service"]>;
  readonly projects?: Partial<ProjectService.ProjectService["Service"]>;
  /** Upstream's tool access reads the caller here (`loadCaller`) before any handler runs. */
  readonly threadManagement?: Partial<ThreadManagementService.ThreadManagementService["Service"]>;
  readonly scheduledTasks?: Partial<ScheduledTaskService.ScheduledTaskService["Service"]>;
  readonly pullRequests?: Partial<PullRequestService["Service"]>;
  readonly settings?: Parameters<typeof ServerSettings.layerTest>[0];
  readonly loomStore?: Pick<
    Partial<LoomStore.LoomStoreV2["Service"]>,
    "getWorkstream" | "listWorkstreamTree" | "listChildren"
  >;
  /** A real consult layer; stubbed otherwise. */
  readonly consult?: Layer.Layer<
    LoomThreadConsult,
    never,
    | ServerConfig.ServerConfig
    | ChildProcessSpawner.ChildProcessSpawner
    | FileSystem.FileSystem
    | Path.Path
  >;
}

const stubServices = (stubs: McpServiceStubs) =>
  Layer.mergeAll(
    Layer.mock(AssetSigner.AssetSigner)({}),
    Layer.mock(Orchestrator.OrchestratorV2)(stubs.orchestrator ?? {}),
    Layer.mock(ProjectService.ProjectService)(stubs.projects ?? {}),
    Layer.mock(RepositoryIdentityResolver.RepositoryIdentityResolver)({}),
    // The /mcp middleware asks whether the caller's project has a forge; unknown keeps PR tools listed.
    Layer.mock(ProjectionStore.ProjectionStoreV2)({ getThreadShell: () => Effect.succeed(null) }),
    Layer.mock(DeviceService.DeviceService)({}),
    Layer.mock(ThreadManagementService.ThreadManagementService)(stubs.threadManagement ?? {}),
    Layer.mock(ProviderRegistry.ProviderRegistry)({}),
    Layer.mock(ProviderAdapterRegistry.ProviderAdapterRegistryV2)({}),
    Layer.mock(ScheduledTaskService.ScheduledTaskService)(stubs.scheduledTasks ?? {}),
    Layer.mock(SecretRequests.SecretRequests)({}),
    ServerSettings.layerTest(stubs.settings ?? {}),
    Layer.mock(GitWorkflowService.GitWorkflowService)({}),
    Layer.mock(ProjectSetupScriptRunner.ProjectSetupScriptRunner)({}),
    Layer.mock(VcsStatusBroadcaster.VcsStatusBroadcaster)({}),
    Layer.mock(PullRequestReviewGuideService.PullRequestReviewGuideService)({}),
    Layer.mock(GitVcsDriver.GitVcsDriver)({}),
    Layer.mock(ManagedProjectFolders.ManagedProjectFolders)({ namedProjectsRoot: "/unused" }),
    Layer.mock(PreviewManager.PreviewManager)({}),
    Layer.mock(ServerSecretStore.ServerSecretStore)({}),
    Layer.mock(SourceControlRepositoryService.SourceControlRepositoryService)({}),
    Layer.mock(ThreadSearch.ThreadSearch)({}),
    Layer.mock(PeerForwarding.PeerForwarding)({}),
    Layer.mock(PeerLinkRequests.PeerLinkRequests)({}),
    Layer.mock(PeerLinks.PeerLinks)({}),
    Layer.mock(PeerMcpClient.PeerMcpClient)({}),
    Layer.mock(RemoteDelegation.RemoteDelegation)({}),
    Layer.mock(LaunchNotices.LaunchNotices)({}),
    Layer.mock(ProjectCloneTracker.ProjectCloneTracker)({}),
    Layer.mock(DocumentText.DocumentText)({}),
    Layer.mock(EnvironmentThemeService)({}),
    Layer.mock(FeedbackStore)({}),
    Layer.mock(GitManager)({}),
    Layer.mock(IssueService)({}),
    Layer.mock(ThreadIssueService)({}),
    Layer.mock(PullRequestService)({ pollsChecks: () => false, ...stubs.pullRequests }),
    Layer.mock(TaskFolders)({}),
    Layer.mock(HomeWidgets.HomeWidgetService)({}),
    Layer.mock(PullRequestSyncReactor.PullRequestSyncReactor)({}),
    Layer.mock(HostResources.HostResources)({}),
    Layer.mock(MilestoneHub.MilestoneHub)({}),
    Layer.mock(ThreadImportService.ThreadImportService)({}),
    Layer.mock(Workflows.Workflows)({}),
    Layer.mock(McpSignIn)({}),
    Layer.mock(WorkspaceFolders)({}),
    ThreadViewers.layer,
    Layer.mock(ThreadHandoff.ThreadHandoff)({}),
    Layer.mock(HandoffImport.HandoffImport)({}),
    loomToolkitServiceStubs(stubs.loomStore, stubs.consult),
  );

/** Every service Loom's toolkit captures when `/mcp` builds, stubbed (one line in upstream's tests). */
export const loomToolkitServiceStubs = (
  loomStore: McpServiceStubs["loomStore"] = {},
  consult: NonNullable<McpServiceStubs["consult"]> = Layer.mock(LoomThreadConsult)({}),
) =>
  Layer.mergeAll(
    Layer.mock(LoomStore.LoomStoreV2)({
      goals: {} as never,
      tasks: {} as never,
      humanSteps: {} as never,
      goalTreeReads: {} as never,
      consults: {} as never,
      cache: {} as never,
      launchStamps: {} as never,
      snoozeRequests: {} as never,
      peerMessages: {} as never,
      ...loomStore,
    }),
    Layer.mock(ProviderHealthRegistry)({}),
    Layer.mock(LoomGoalBroadcast.LoomGoalBroadcast)({}),
    Layer.mock(EmergentGoals)({ derive: () => Effect.void }),
    consult,
    Layer.mock(LoomLinkConsults)({}),
    Layer.mock(HandoffDuplicateJudge)({}),
    Layer.mock(ThreadLaunchService.ThreadLaunchService)({}),
    Layer.mock(SubscriptionUsageHistory)({}),
    Layer.succeed(SqlClient.SqlClient, {} as never),
  );

export interface McpToolResult {
  readonly isError?: boolean;
  readonly content: ReadonlyArray<{ readonly type: string; readonly text?: string }>;
  readonly structuredContent?: unknown;
}

export interface McpListedTool {
  readonly name: string;
  readonly title?: string;
  readonly description?: string;
  readonly inputSchema: { readonly type?: string };
  readonly annotations?: Record<string, unknown>;
  readonly _meta?: Record<string, unknown>;
}

/**
 * Serves `/mcp` and issues a credential for `threadId` through the real
 * registry with the given capabilities (undefined = upstream's default set),
 * or signs in as an outside client (e.g. MCP OAuth) with the given scope.
 */
export const serveMcp = Effect.fn("serveMcp")(function* (
  stubs: McpServiceStubs,
  credential:
    | {
        readonly threadId: ThreadId;
        readonly capabilities?: ReadonlyArray<McpCapability>;
      }
    | { readonly outsideClient: McpInvocationScope },
) {
  const outsideClient = "outsideClient" in credential ? credential.outsideClient : undefined;
  yield* HttpRouter.serve(
    McpHttpServer.layer.pipe(
      Layer.provide(McpSessionRegistry.layer),
      Layer.provide(
        outsideClient === undefined
          ? Layer.empty
          : Layer.succeed(McpHttpServer.McpClientAuthenticator)({
              authenticate: () => Effect.succeed(outsideClient),
            }),
      ),
    ),
    { disableListenLog: true, disableLogger: true },
  ).pipe(
    Layer.provide(
      Layer.mock(ServerEnvironment.ServerEnvironment)({
        getEnvironmentId: Effect.succeed("environment-loom-mcp" as never),
      }),
    ),
    Layer.provide(PreviewAutomationBroker.layer),
    Layer.provide(PreviewBrowser.layer),
    Layer.provide(McpProviderSessions.layer),
    Layer.provide(stubServices(stubs)),
    Layer.build,
  );
  const authorization =
    "threadId" in credential
      ? (yield* McpSessionRegistry.issueActiveMcpCredential({
          threadId: credential.threadId,
          providerInstanceId: ProviderInstanceId.make("pi"),
          ...(credential.capabilities === undefined
            ? {}
            : { capabilities: new Set(credential.capabilities) }),
        }))!.config.authorizationHeader
      : "Bearer outside-client-token";
  const httpClient = yield* HttpClient.HttpClient;
  let nextId = 1;
  const post = (method: string, params: unknown, sessionId?: string) =>
    httpClient
      .post("/mcp", {
        headers: {
          accept: "application/json, text/event-stream",
          authorization,
          "mcp-protocol-version": "2025-06-18",
          ...(sessionId === undefined ? {} : { "mcp-session-id": sessionId }),
        },
        body: HttpBody.text(
          JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
          "application/json",
        ),
      })
      .pipe(Effect.orDie);
  const init = yield* post("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "loom-test", version: "1.0.0" },
  });
  const sessionId = init.headers["mcp-session-id"];
  const rpc = <A>(method: string, params: unknown) =>
    post(method, params, sessionId).pipe(
      Effect.flatMap((response) => response.text),
      Effect.orDie,
      Effect.map((text) => (JSON.parse(text.match(/\{.*\}/s)![0]) as { result: A }).result),
    );
  return {
    listTools: rpc<{ readonly tools: ReadonlyArray<McpListedTool> }>("tools/list", {}).pipe(
      Effect.map((result) => result.tools),
    ),
    callTool: (name: string, args: unknown) =>
      rpc<McpToolResult>("tools/call", { name, arguments: args }),
  };
});

export const mcpTestLayer = Layer.mergeAll(
  NodeHttpServer.layerTest,
  ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-mcp-" }).pipe(
    Layer.provide(NodeServices.layer),
  ),
  NodeServices.layer,
  NodeCrypto.layer,
);

export const LOOM_TEST_THREAD = ThreadId.make("thread-loom-caller");
