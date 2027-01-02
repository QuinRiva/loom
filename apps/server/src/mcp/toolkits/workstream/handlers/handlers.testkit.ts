/**
 * Calls a Loom tool as a given thread through `callLoomTool` with the real handler record,
 * orchestrator and thread search. Settings, provider catalogue and health are test layers; reports
 * and briefs land in a temp state dir.
 */
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { EnvironmentId, type ThreadId } from "@t3tools/contracts/baseSchemas";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as ServerConfig from "../../../../config.ts";
import * as GitWorkflowService from "../../../../git/GitWorkflowService.ts";
import { HandoffDuplicateJudge } from "../../../../loom/handoff/handoffDuplicates.ts";
import { SubscriptionUsageHistory } from "../../../../loom/economics/SubscriptionUsageHistory.ts";
import { EmergentGoals } from "../../../../loom/orchestration/EmergentGoalReactor.ts";
import * as LoomGoalBroadcast from "../../../../loom/projection/LoomGoalBroadcast.ts";
import { LoomOrchestratorTestLayer } from "../../../../loom/testkit/loomOrchestratorLayer.ts";
import * as LoomLinkConsults from "../../../../loom/link/consultRegistry.ts";
import { LoomThreadConsult } from "../../../../loom/workstream/consult.ts";
import * as ThreadLaunchService from "../../../../orchestration-v2/ThreadLaunchService.ts";
import * as ThreadSearchLoom from "../../../../orchestration-v2/ThreadSearch.loom.ts";
import * as PeerLinks from "../../../../peer/PeerLinks.ts";
import * as PeerMcpClient from "../../../../peer/PeerMcpClient.ts";
import * as RepositoryIdentityResolver from "../../../../project/RepositoryIdentityResolver.ts";
import { ProviderHealthRegistry } from "../../../../provider/ProviderHealthRegistry.ts";
import { ProviderRegistry } from "../../../../provider/ProviderRegistry.ts";
import * as ServerSettings from "../../../../serverSettings.ts";
import * as McpInvocationContext from "../../../McpInvocationContext.ts";
import { LOOM_TOOL_DEFS, type LoomMcpToolName } from "../defs.ts";
import { makeLoomToolHandlers } from "../handlers.ts";
import { callLoomTool } from "../registration.ts";

/** The services a test replaces: launch and the duplicate judge (mcp__t3-code__goal_handoff), the consult fork, git. Unstubbed calls die. */
export type StubbedServices =
  | ThreadLaunchService.ThreadLaunchService
  | HandoffDuplicateJudge
  | LoomThreadConsult
  | GitWorkflowService.GitWorkflowService;

export const DefaultServiceStubs = Layer.mergeAll(
  Layer.mock(ThreadLaunchService.ThreadLaunchService)({}),
  Layer.mock(HandoffDuplicateJudge)({}),
  Layer.mock(LoomThreadConsult)({}),
  Layer.mock(GitWorkflowService.GitWorkflowService)({}),
);

/** Links to other machines; stubbed unless a test links one. */
type LinkServices = PeerLinks.PeerLinks | PeerMcpClient.PeerMcpClient;
const NoLinks = Layer.mergeAll(
  Layer.mock(PeerLinks.PeerLinks)({}),
  Layer.mock(PeerMcpClient.PeerMcpClient)({}),
);

/** The handler test layer with `stubs` for the services a test drives (they may use the orchestrator). */
export const makeHandlerTestLayer = <E, R, LE = never, LR = never>(
  stubs: Layer.Layer<StubbedServices, E, R>,
  links: Layer.Layer<LinkServices, LE, LR> = NoLinks as Layer.Layer<LinkServices, LE, LR>,
) =>
  Layer.mergeAll(
    ServerSettings.layerTest(),
    ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-handlers-" }),
    Layer.mock(ProviderRegistry)({ getProviders: Effect.succeed([]) }),
    // No project here holds a repository unless a test provides one.
    Layer.succeed(RepositoryIdentityResolver.RepositoryIdentityResolver, {
      resolve: () => Effect.succeed(null),
    }),
    Layer.mock(ProviderHealthRegistry)({
      snapshot: Effect.succeed([]),
      usage: Effect.succeed([]),
    }),
    LoomGoalBroadcast.layer,
    // A goal-less root stays goal-less: no model behind the emergent goal here.
    Layer.succeed(EmergentGoals, { derive: () => Effect.void }),
    // Lexical-only: no embedder in tests.
    ThreadSearchLoom.layer,
    Layer.mock(SubscriptionUsageHistory)({}),
    // The real registry of consults linked machines ask here, over the stubbed fork.
    LoomLinkConsults.layer.pipe(Layer.provideMerge(stubs)),
    links,
  ).pipe(
    Layer.provideMerge(LoomOrchestratorTestLayer),
    Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
  );

export const HandlerTestLayer = makeHandlerTestLayer(DefaultServiceStubs);

/** One tool call as `threadId`, or as a consult fork of it: the rendered text and whether it failed. */
export const callAs = Effect.fn("loom.testkit.callAs")(function* (
  threadId: ThreadId,
  name: LoomMcpToolName,
  payload: unknown,
  consultFork = false,
) {
  const handlers = yield* makeLoomToolHandlers;
  const result = yield* callLoomTool(
    LOOM_TOOL_DEFS.find((def) => def.name === name)!,
    handlers,
    payload,
  ).pipe(
    Effect.provideService(McpInvocationContext.McpInvocationContext, {
      environmentId: EnvironmentId.make("environment-loom-handlers"),
      requestNamespace: `session-${threadId}`,
      thread: {
        threadId,
        providerSessionId: `session-${threadId}`,
        providerInstanceId: ProviderInstanceId.make("codex"),
      },
      client: consultFork
        ? { sessionId: "consult", label: `consult fork of ${threadId}`, access: "read-only" }
        : undefined,
      capabilities: new Set(["workstream"] as const),
      issuedAt: 1,
    }),
  );
  return {
    isError: result.isError === true,
    text: result.content.map((block) => ("text" in block ? block.text : "")).join(""),
  };
});

/** The child id in a spawn's confirmation line. */
export const spawnedId = (text: string) =>
  text.match(/^Spawned Workstream sub-thread (\S+):/)![1]! as ThreadId;
