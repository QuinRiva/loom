/**
 * A PR-watch wake leaves a Loom thread's `awaiting_acceptance` hold; a done shipper settles once
 * its run ends, never a child that has not handed back nor a root with unfinished children.
 * Loom children have `subagent` lineage, which upstream refuses PR watches for: a Loom sidecar
 * row exempts one; an upstream subagent with no row is still refused.
 */
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { CommandId, GoalId, MessageId, ProjectId, ThreadId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as SecureRandom from "effect/crypto/SecureRandom";

import * as GitManager from "../git/GitManager.ts";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import * as ProjectionStore from "../orchestration-v2/ProjectionStore.ts";
import * as PendingSettleScripts from "../orchestration-v2/PendingSettleScripts.ts";
import * as ProjectStore from "../orchestration-v2/ProjectStore.ts";
import * as ProjectSetupScriptRunner from "../project/ProjectSetupScriptRunner.ts";
import * as RepositoryIdentityResolver from "../project/RepositoryIdentityResolver.ts";
import * as PullRequestWatchReactor from "../orchestration-v2/PullRequestWatchReactor.ts";
import * as ThreadSettlementService from "../orchestration-v2/ThreadSettlementService.ts";
import * as PullRequestService from "../pullRequest/PullRequestService.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as TerminalManager from "../terminal/Manager.ts";
import { LoomStoreV2 } from "./projection/LoomStore.ts";
import {
  dispatch,
  LoomOrchestratorTestLayer,
  seedThread,
  spawnChild,
} from "./testkit/loomOrchestratorLayer.ts";

const TestLayer = Layer.mergeAll(
  Layer.effect(
    ThreadSettlementService.ThreadSettlementServiceV2,
    ThreadSettlementService.make,
  ).pipe(
    Layer.provide(
      Layer.mergeAll(
        ServerSettings.layerTest({ sidebarAutoSettleOnMerge: true }),
        Layer.mock(GitManager.GitManager)({
          branchPullRequest: () => Effect.succeed(null),
          invalidateStatus: () => Effect.void,
        }),
        Layer.mock(PullRequestService.PullRequestService)({
          pollsChecks: () => false,
          summary: () => Effect.die("no host lookup: the link snapshot is merged"),
          subscribeMerges: Effect.succeed(Stream.empty),
        }),
        Layer.mock(TerminalManager.TerminalManager)({
          closeIdle: () => Effect.void,
          hasActiveSubprocess: () => Effect.succeed(false),
        }),
        PendingSettleScripts.layer,
        // Read only when a closed PR's branch has a newer open one; these branches never do.
        Layer.mock(RepositoryIdentityResolver.RepositoryIdentityResolver)({
          resolve: () => Effect.succeed(null),
        }),
        Layer.mock(ProjectSetupScriptRunner.ProjectSetupScriptRunner)({
          runForThread: () => Effect.succeed({ status: "no-script" } as const),
        }),
        Layer.succeed(
          SecureRandom.SecureRandom,
          SecureRandom.make((size) => new Uint8Array(size).fill(1)),
        ),
      ),
    ),
  ),
).pipe(
  Layer.provideMerge(Layer.mergeAll(ProjectionStore.layer, ProjectStore.layer)),
  Layer.provideMerge(LoomOrchestratorTestLayer),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);

const createdAt = "2026-01-01T00:00:00.000Z";
const pr = (number: number) => ({ host: "github.com", repository: "loom/scratch", number });

/** Links and watches a pull request on a thread, as `watch_pull_request` does. */
const watchPullRequest = (threadId: ThreadId, number: number) =>
  dispatch({
    type: "thread.pull-request.watch",
    commandId: CommandId.make(`pr-watch:${threadId}`),
    threadId,
    ...pr(number),
    watching: true,
    link: { url: `https://github.com/loom/scratch/pull/${number}`, source: "agent" },
  });

/** A Loom root: the goal gives it a sidecar row, as an emergent or handed-off goal does. */
const seedLoomRoot = (threadId: ThreadId) =>
  Effect.gen(function* () {
    yield* seedThread({ threadId });
    const goal = yield* (yield* LoomStoreV2).goals.upsert({
      id: GoalId.make(`goal:${threadId}`),
      projectId: ProjectId.make("project:loom-test"),
      slug: threadId,
      title: "Ship the scratch change",
      description: "",
    });
    yield* dispatch({
      type: "thread.goal.set",
      commandId: CommandId.make(`goal-set:${threadId}`),
      threadId,
      createdAt,
      goalId: goal.id,
    });
  });

const raiseAcceptance = (threadId: ThreadId) =>
  dispatch({
    type: "thread.attention.raise",
    commandId: CommandId.make(`pr-raise:${threadId}`),
    threadId,
    createdAt,
    reason: "awaiting_acceptance",
  });

it.layer(TestLayer)("Loom PR toolkit", (it) => {
  it.effect(
    "a Loom shipper child watches its PR; the wake runs and awaiting_acceptance survives it",
    () =>
      Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const store = yield* LoomStoreV2;
        const root = ThreadId.make("pr-watch-root");
        const shipper = ThreadId.make("pr-watch-shipper");
        yield* seedLoomRoot(root);
        yield* spawnChild({ parentThreadId: root, threadId: shipper, role: "shipper" });
        assert.equal(
          (yield* orchestrator.getThreadProjection(shipper)).thread.lineage.relationshipToParent,
          "subagent",
        );
        // DL-305: the Loom row exempts the child from upstream's subagent refusal.
        yield* watchPullRequest(shipper, 7);
        yield* raiseAcceptance(shipper);
        const watch = (yield* orchestrator.getThreadProjection(shipper)).thread.pullRequests?.find(
          (link) => link.number === 7,
        )?.watch;
        assert.isDefined(watch);

        // DL-474: the reactor's sweep reads the PR (here the host read fails) instead of ending a
        // subagent-lineage watch unread; upstream would have stopped this watch on its first pass.
        const reactor = yield* PullRequestWatchReactor.make.pipe(
          Effect.provide(
            Layer.mock(PullRequestService.PullRequestService)({
              pollsChecks: () => false,
              withSharedProjectReads: (effect) => effect,
              detail: () => Effect.die("no host in this test"),
              activity: () => Effect.die("no host in this test"),
            }),
          ),
        );
        yield* reactor.sweep;
        assert.deepEqual(
          (yield* orchestrator.getThreadProjection(shipper)).thread.pullRequests?.find(
            (link) => link.number === 7,
          )?.watch,
          watch,
        );

        // What PullRequestWatchReactor dispatches when a check fails on the head commit.
        const wakeId = MessageId.make("message:pr-watch-wake:shipper");
        yield* dispatch({
          type: "thread.pull-request-watch.sync",
          commandId: CommandId.make("pr-watch-sync:shipper"),
          threadId: shipper,
          ...pr(7),
          startedAt: watch!.startedAt,
          watch: { ...watch!, failedChecks: ["ci"] },
          wake: {
            messageId: wakeId,
            text: "A check failed on the pull request: ci.",
            notification: {
              source: { kind: "monitor" },
              outcome: "failed",
              summary: "Check failed: ci",
            },
          },
        });

        const projection = yield* orchestrator.getThreadProjection(shipper);
        const wake = projection.messages.find((message) => message.id === wakeId);
        assert.equal(wake?.createdBy, "agent");
        assert.isUndefined(wake?.loom?.origin);
        assert.notEqual(wake?.loom?.humanAuthored, true);
        assert.isTrue(projection.runs.some((run) => run.userMessageId === wakeId));
        assert.deepEqual((yield* store.getWorkstream(shipper))!.attention, ["awaiting_acceptance"]);
      }),
  );
});
