// loom: a finished Loom root settles at its outcome time once its PR is known not to be open.
// On the real Loom orchestrator (prToolkit.test.ts's worker harness); re-homed from
// upstream's deleted worker harness in pull 19 (DL-3512).
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import {
  CommandId,
  DEFAULT_SERVER_SETTINGS,
  GoalId,
  ProjectId,
  ThreadId,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import * as GitManager from "../git/GitManager.ts";
import { LoomStoreV2 } from "../loom/projection/LoomStore.ts";
import {
  dispatch,
  LoomOrchestratorTestLayer,
  testModelSelection,
} from "../loom/testkit/loomOrchestratorLayer.ts";
import * as ProjectSetupScriptRunner from "../project/ProjectSetupScriptRunner.ts";
import * as ProjectService from "../project/ProjectService.ts";
import * as RepositoryIdentityResolver from "../project/RepositoryIdentityResolver.ts";
import * as PullRequestService from "../pullRequest/PullRequestService.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as TerminalManager from "../terminal/Manager.ts";
import * as Orchestrator from "./Orchestrator.ts";
import * as PendingSettleScripts from "./PendingSettleScripts.ts";
import * as ProjectionStore from "./ProjectionStore.ts";
import * as ProjectStore from "./ProjectStore.ts";
import * as ThreadSettlementService from "./ThreadSettlementService.ts";

const NOW = "2026-08-28T12:00:00.000Z";
const OUTCOME_AT = "2026-08-27T00:00:00.000Z";
const LAST_ACTIVITY_AT = "2026-08-20T00:00:00.000Z";
const projectId = ProjectId.make("project:loom-settle");
const threadId = ThreadId.make("settling-thread");

const branchPullRequest = (state: "open" | "closed" | "merged") =>
  ({
    number: 42,
    title: "Pull request",
    url: "https://example.test/owner/repository/pull/42",
    baseRef: "main",
    headRef: "feature",
    state,
    repositoryKey: "example.test/owner/repository",
    updatedAt: NOW,
    closedAt: state === "closed" ? NOW : null,
    mergedAt: state === "merged" ? NOW : null,
  }) satisfies GitManager.GitBranchPullRequest;

/** The settlement worker over the real Loom orchestrator; `lookups` counts branch PR reads. */
const layerFor = (input: {
  readonly autoSettleAfterDays: number | null;
  readonly pr: "open" | "closed" | "merged" | null;
  readonly lookups: Ref.Ref<number>;
}) =>
  Layer.effect(
    ThreadSettlementService.ThreadSettlementServiceV2,
    ThreadSettlementService.make,
  ).pipe(
    Layer.provide(
      Layer.mergeAll(
        ServerSettings.layerTest({
          ...DEFAULT_SERVER_SETTINGS,
          sidebarAutoSettleAfterDays: input.autoSettleAfterDays,
        }),
        Layer.mock(GitManager.GitManager)({
          branchPullRequest: () =>
            Ref.update(input.lookups, (count) => count + 1).pipe(
              Effect.as(input.pr === null ? null : branchPullRequest(input.pr)),
            ),
          invalidateStatus: () => Effect.void,
        }),
        Layer.mock(PullRequestService.PullRequestService)({
          pollsChecks: () => false,
          summary: () => Effect.die("no host lookup in these cases"),
          subscribeMerges: Effect.succeed(Stream.empty),
        }),
        Layer.mock(TerminalManager.TerminalManager)({
          closeOnSettle: () => Effect.void,
          hasActiveSubprocess: () => Effect.succeed(false),
        }),
        PendingSettleScripts.layer,
        Layer.mock(RepositoryIdentityResolver.RepositoryIdentityResolver)({
          resolve: () => Effect.succeed(null),
        }),
        Layer.mock(ProjectSetupScriptRunner.ProjectSetupScriptRunner)({
          runForThread: () => Effect.succeed({ status: "no-script" } as const),
        }),
      ),
    ),
    Layer.provideMerge(Layer.mergeAll(ProjectionStore.layer, ProjectStore.layer)),
    Layer.provideMerge(LoomOrchestratorTestLayer),
    Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
  );

/**
 * A thread on `branch`, created (last active) at `activeAt`, a Loom root with outcome
 * "done" at `outcomeAt` when given; then the clock moves to NOW and one sweep runs.
 */
const settleOnce = Effect.fn("loomSettleTest.settleOnce")(function* (input: {
  readonly branch: string | null;
  readonly activeAt: string;
  readonly outcomeAt?: string;
}) {
  yield* TestClock.setTime(Date.parse(input.activeAt));
  yield* (yield* ProjectService.ProjectService).create({
    commandId: CommandId.make("seed-project"),
    projectId,
    title: "Loom settle project",
    workspaceRoot: "/workspace/loom-settle",
  });
  yield* dispatch({
    type: "thread.create",
    createdBy: "user",
    creationSource: "web",
    commandId: CommandId.make("seed-thread"),
    threadId,
    projectId,
    title: "Settling thread",
    modelSelection: testModelSelection,
    runtimeMode: "full-access",
    interactionMode: "default",
    branch: input.branch,
    worktreePath: null,
  });
  if (input.outcomeAt !== undefined) {
    yield* TestClock.setTime(Date.parse(input.outcomeAt));
    const goal = yield* (yield* LoomStoreV2).goals.upsert({
      id: GoalId.make("goal:loom-settle"),
      projectId,
      slug: "loom-settle",
      title: "Ship the change",
      description: "",
    });
    yield* dispatch({
      type: "thread.goal.set",
      commandId: CommandId.make("seed-goal"),
      threadId,
      createdAt: input.outcomeAt,
      goalId: goal.id,
    });
    yield* dispatch({
      type: "thread.outcome.set",
      commandId: CommandId.make("seed-outcome"),
      threadId,
      createdAt: input.outcomeAt,
      outcome: "done",
    });
  }
  yield* TestClock.setTime(Date.parse(NOW));
  const settlement = yield* ThreadSettlementService.ThreadSettlementServiceV2;
  yield* settlement.start();
  // The start sweep is forked; the next minute's sweep runs after it, then drain awaits it.
  yield* TestClock.adjust("1 minute");
  yield* settlement.drain;
  const { thread } = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(threadId);
  return thread.settledAt;
});

it.effect("settles a finished Loom root at its outcome despite recent activity", () =>
  Effect.gen(function* () {
    const lookups = yield* Ref.make(0);
    const outcomeAt = "2026-08-28T06:00:00.000Z";
    const settledAt = yield* settleOnce({
      branch: null,
      activeAt: "2026-08-27T12:00:00.000Z",
      outcomeAt,
    }).pipe(Effect.provide(layerFor({ autoSettleAfterDays: 5, pr: null, lookups })));
    assert.deepStrictEqual(settledAt, DateTime.makeUnsafe(outcomeAt));
    assert.strictEqual(yield* Ref.get(lookups), 0);
  }).pipe(Effect.scoped),
);

it.effect.each<{
  readonly name: string;
  readonly branch: string | null;
  readonly pr: "open" | "closed" | "merged" | null;
  readonly finished?: false;
  readonly inactiveAfterDays?: number;
  readonly settledAt: string | null;
}>([
  { name: "stays while its branch PR is open", branch: "feature", pr: "open", settledAt: null },
  {
    name: "stays while its branch PR is open past the inactivity window",
    branch: "feature",
    pr: "open",
    inactiveAfterDays: 2,
    settledAt: null,
  },
  {
    name: "settles at its outcome time once its branch PR merges",
    branch: "feature",
    pr: "merged",
    settledAt: OUTCOME_AT,
  },
  {
    name: "settles at its outcome time once its branch PR merges past the inactivity window",
    branch: "feature",
    pr: "merged",
    inactiveAfterDays: 2,
    settledAt: OUTCOME_AT,
  },
  {
    name: "settles at its outcome time once its branch PR closes",
    branch: "feature",
    pr: "closed",
    settledAt: OUTCOME_AT,
  },
  {
    name: "settles at its outcome time when its branch has no PR",
    branch: "feature",
    pr: null,
    settledAt: OUTCOME_AT,
  },
  {
    name: "settles at its outcome time with no branch",
    branch: null,
    pr: null,
    settledAt: OUTCOME_AT,
  },
  {
    name: "leaves an ordinary thread with an open branch PR to the inactivity rule",
    branch: "feature",
    pr: "open",
    finished: false,
    inactiveAfterDays: 2,
    settledAt: LAST_ACTIVITY_AT,
  },
])("a finished Loom root $name", ({ branch, pr, finished = true, inactiveAfterDays, settledAt }) =>
  Effect.gen(function* () {
    const lookups = yield* Ref.make(0);
    const settled = yield* settleOnce({
      branch,
      activeAt: LAST_ACTIVITY_AT,
      ...(finished ? { outcomeAt: OUTCOME_AT } : {}),
    }).pipe(
      Effect.provide(layerFor({ autoSettleAfterDays: inactiveAfterDays ?? null, pr, lookups })),
    );
    assert.deepStrictEqual(settled, settledAt === null ? null : DateTime.makeUnsafe(settledAt));
    // A finished root with a branch always waits for the lookup; an inactive ordinary thread
    // settles before it. A closed or merged answer is confirmed by a fresh read.
    assert.strictEqual(
      yield* Ref.get(lookups),
      finished && branch !== null ? (pr === "merged" || pr === "closed" ? 2 : 1) : 0,
    );
  }).pipe(Effect.scoped),
);
