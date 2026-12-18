/**
 * `/handoff` forks an idle pi source into a drafter root (mid-turn: forked when the turn ends;
 * non-pi: refused). `HandoffDrafterReactor` archives a drafter that recorded a handoff, else raises
 * `needs_guidance` on the source (or the drafter when the source has no Loom row). `/retro` starts
 * a fresh goal-less reviewer whose manifest carries the source's whole tree.
 */
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import {
  CommandId,
  GoalId,
  LOOM_WS_METHODS,
  ProjectId,
  ProviderDriverKind,
  ThreadId,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as TestClock from "effect/testing/TestClock";

import * as ServerConfig from "../../config.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import { ProjectStoreV2 } from "../../orchestration-v2/ProjectStore.ts";
import { WorkspaceFileSystem } from "../../workspace/WorkspaceFileSystem.ts";
import * as LoomUsageLedger from "../economics/LoomUsageLedger.ts";
import * as LoomGoalBroadcast from "../projection/LoomGoalBroadcast.ts";
import { UsageLimitSources } from "../../usage/UsageLimitSources.ts";
import { ReviewSnapshotService } from "../review/ReviewSnapshotService.ts";
import { ReviewAuthorship } from "../review/ReviewAuthorship.ts";
import { LoomDeploy } from "../deploy/LoomDeploy.ts";
import { LoomThreadConsult } from "../workstream/consult.ts";
import { LoomStoreV2 } from "../projection/LoomStore.ts";
import {
  completeOpenRuns,
  completeSeededRun,
  dispatch,
  LoomOrchestratorTestLayer,
  seedRunningRun,
  seedThread,
} from "../testkit/loomOrchestratorLayer.ts";
import { LoomWsSession, makeLoomWsHandlers } from "../wsMethods.ts";
import { buildDrafterKickoffPrompt } from "./handoffDraft.ts";
import {
  HANDOFF_HUNG_GRACE_MS,
  HandoffDrafterReactor,
  HandoffDrafterReactorServiceLive,
} from "./HandoffDrafterReactor.ts";

const pi = ProviderDriverKind.make("pi");
const createdAt = "2026-01-01T00:00:00.000Z";

// The ws handlers also carry 3d's goal methods and seam 11's spend reads (seam 21 integrated).
const TestLayer = Layer.mergeAll(
  HandoffDrafterReactorServiceLive,
  LoomGoalBroadcast.layer,
  LoomUsageLedger.layer,
  Layer.mock(LoomThreadConsult)({}),
  Layer.mock(UsageLimitSources)({}),
  Layer.mock(ReviewSnapshotService)({}),
  Layer.mock(ReviewAuthorship)({}),
  Layer.mock(LoomDeploy)({}),
  Layer.succeed(LoomWsSession, {} as never),
  ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-retro-" }),
  // The ws handlers also carry the query-thread method; these tests never call it.
  Layer.mock(ProjectStoreV2)({}),
  Layer.mock(WorkspaceFileSystem)({}),
).pipe(
  Layer.provideMerge(LoomOrchestratorTestLayer),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

/** An idle source whose one turn finished on `driver`; with `goal`, it is a Loom root with a row. */
const seedSource = (name: string, options: { driver?: ProviderDriverKind; goal?: boolean } = {}) =>
  Effect.gen(function* () {
    const threadId = ThreadId.make(name);
    yield* seedThread({ threadId });
    if (options.goal) {
      const goal = yield* (yield* LoomStoreV2).goals.upsert({
        id: GoalId.make(`goal:${name}`),
        projectId: ProjectId.make("project:loom-test"),
        slug: name,
        title: "Source goal",
        description: "",
      });
      yield* dispatch({
        type: "thread.goal.set",
        commandId: CommandId.make(`goal-set:${name}`),
        threadId,
        createdAt,
        goalId: goal.id,
      });
    }
    yield* seedRunningRun({ threadId, driver: options.driver ?? pi });
    yield* completeSeededRun({ threadId });
    return threadId;
  });

const handoff = (sourceThreadId: ThreadId, explanation: string) =>
  Effect.flatMap(makeLoomWsHandlers, (handlers) =>
    handlers[LOOM_WS_METHODS.handoffDraft]({ sourceThreadId, explanation }),
  );
const row = (threadId: ThreadId) =>
  Effect.flatMap(LoomStoreV2, (store) => Effect.map(store.getWorkstream(threadId), (r) => r!));
const settlePass = Effect.flatMap(HandoffDrafterReactor, (reactor) => reactor.runPass);

it.layer(TestLayer)("Loom drafters", (it) => {
  it.effect("/handoff on a mid-turn source forks once that turn ends", () =>
    Effect.gen(function* () {
      const orchestrator = yield* Orchestrator.OrchestratorV2;
      const source = ThreadId.make("handoff-running");
      yield* seedThread({ threadId: source });
      yield* seedRunningRun({ threadId: source, driver: pi });
      const { drafterThreadId } = yield* handoff(source, "fix the cache");
      const forkOf = Effect.map(
        orchestrator.getThreadRecords(drafterThreadId, ["contextTransfers"]),
        (records) => records.contextTransfers,
      );
      // The drafter exists (the receipt row), but waits: no fork, no kickoff.
      assert.deepInclude(yield* row(drafterThreadId), {
        kickoffAt: null,
        forkFromThreadId: source,
      });
      assert.lengthOf(yield* forkOf, 0);
      yield* settlePass; // still running: still waiting
      assert.lengthOf(yield* forkOf, 0);
      yield* completeSeededRun({ threadId: source });
      yield* settlePass;
      assert.deepInclude((yield* forkOf)[0], { type: "fork", sourceThreadId: source });
      const [kickoff] = (yield* orchestrator.getThreadProjection(drafterThreadId)).messages;
      assert.equal(kickoff?.text, buildDrafterKickoffPrompt("fix the cache"));
      assert.isNotNull((yield* row(drafterThreadId)).kickoffAt);
    }),
  );

  it.effect(
    "a drafter that ends with no handoff flags the source; a hung one with a row-less source flags itself",
    () =>
      Effect.gen(function* () {
        const source = yield* seedSource("zero-source", { goal: true });
        const { drafterThreadId: zero } = yield* handoff(source, "rename the module");
        yield* completeOpenRuns(zero);
        yield* settlePass;
        yield* settlePass;
        assert.deepEqual((yield* row(source)).attention, ["needs_guidance"]);
        assert.deepInclude(yield* row(zero), { archivedAt: null, attention: [] });

        const plain = yield* seedSource("hung-source");
        const { drafterThreadId: hung } = yield* handoff(plain, "audit the logs");
        yield* settlePass;
        assert.deepEqual((yield* row(hung)).attention, []);
        yield* TestClock.adjust(HANDOFF_HUNG_GRACE_MS + 1);
        yield* settlePass;
        assert.deepEqual((yield* row(hung)).attention, ["needs_guidance"]);
        assert.isNull(yield* (yield* LoomStoreV2).getWorkstream(plain));
      }),
  );
});
