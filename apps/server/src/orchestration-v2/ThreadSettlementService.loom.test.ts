// loom: a finished Loom root settles at its outcome time once the human has opened it since its
// last reply and its PR is known not to be open.
// On the real Loom orchestrator (prToolkit.test.ts's worker harness); re-homed from
// upstream's deleted worker harness in pull 19 (DL-3512).
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import {
  CommandId,
  EventId,
  GoalId,
  MessageId,
  ProjectId,
  RuntimeRequestId,
  ScheduledTaskId,
  ThreadId,
} from "@t3tools/contracts/baseSchemas";
import { GitCommandError } from "@t3tools/contracts/git";
import { DEFAULT_SERVER_SETTINGS } from "@t3tools/contracts/settings";
import { SourceControlProviderKind } from "@t3tools/contracts/sourceControl";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import * as GitManager from "../git/GitManager.ts";
import { LoomStoreV2 } from "../loom/projection/LoomStore.ts";
import {
  awaitStoredEvent,
  completeOpenRuns,
  completeSeededRun,
  dispatch,
  loomEvent,
  LoomOrchestratorTestLayer,
  seededRunIds,
  seedRunningRun,
  testModelSelection,
  writeEvents,
} from "../loom/testkit/loomOrchestratorLayer.ts";
import * as ProjectSetupScriptRunner from "../project/ProjectSetupScriptRunner.ts";
import * as ProjectService from "../project/ProjectService.ts";
import * as RepositoryIdentityResolver from "../project/RepositoryIdentityResolver.ts";
import * as PullRequestService from "../pullRequest/PullRequestService.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as TerminalManager from "../terminal/Manager.ts";
import * as EventSink from "./EventSink.ts";
import * as Orchestrator from "./Orchestrator.ts";
import * as PendingSettleScripts from "./PendingSettleScripts.ts";
import * as ProjectionStore from "./ProjectionStore.ts";
import * as ProjectStore from "./ProjectStore.ts";
import * as ThreadSettlementService from "./ThreadSettlementService.ts";

const NOW = "2026-08-28T12:00:00.000Z";
const OUTCOME_AT = "2026-08-27T00:00:00.000Z";
/** When the turn that recorded the outcome ended. */
const REPLY_AT = "2026-08-27T00:01:00.000Z";
const LAST_ACTIVITY_AT = "2026-08-20T00:00:00.000Z";
const projectId = ProjectId.make("project:loom-settle");
const threadId = ThreadId.make("settling-thread");
const pullRequestUrl = "https://example.test/owner/repository/pull/42";

type BranchPr = "open" | "closed" | "merged" | "not-a-repository" | null;

const branchPullRequest = (state: "open" | "closed" | "merged") =>
  ({
    number: 42,
    title: "Pull request",
    url: pullRequestUrl,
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
  readonly pr: BranchPr;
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
              Effect.andThen(
                input.pr === "not-a-repository"
                  ? Effect.fail(
                      new GitCommandError({
                        operation: "GitManager.branchPullRequest.remotes",
                        command: "git remote",
                        cwd: "/workspace/loom-settle",
                        reason: "not_a_repository",
                        detail: "not a git repository",
                      }),
                    )
                  : Effect.succeed(input.pr === null ? null : branchPullRequest(input.pr)),
              ),
            ),
          invalidateStatus: () => Effect.void,
        }),
        Layer.mock(PullRequestService.PullRequestService)({
          pollsChecks: () => false,
          // Read only for a pull request recorded on the thread.
          summary: () =>
            input.pr === null || input.pr === "not-a-repository"
              ? Effect.die("no host lookup in these cases")
              : Effect.succeed({
                  ...branchPullRequest(input.pr),
                  provider: SourceControlProviderKind.make("github"),
                  projectId,
                  repository: "owner/repository",
                  headBranch: "feature",
                  baseBranch: "main",
                }),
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

const createThread = (id: ThreadId, branch: string | null) =>
  dispatch({
    type: "thread.create",
    createdBy: "user",
    creationSource: "web",
    commandId: CommandId.make(`seed-thread:${id}`),
    threadId: id,
    projectId,
    title: "Settling thread",
    modelSelection: testModelSelection,
    runtimeMode: "full-access",
    interactionMode: "default",
    branch,
    worktreePath: null,
  });

const settledAtOf = (id: ThreadId) =>
  Effect.gen(function* () {
    const orchestrator = yield* Orchestrator.OrchestratorV2;
    return (yield* orchestrator.getThreadProjection(id)).thread.settledAt;
  });

let visits = 0;
/** The human has the thread open, by default now. */
const visit = Effect.fn("loomSettleTest.visit")(function* (visitedAt?: string, id = threadId) {
  yield* dispatch({
    type: "thread.visit",
    commandId: CommandId.make(`visit:${++visits}`),
    threadId: id,
    visitedAt: visitedAt ?? DateTime.formatIso(yield* DateTime.now),
  });
});

/** The next minute's sweep, then where it left the thread. */
const nextSweep = Effect.gen(function* () {
  yield* TestClock.adjust("1 minute");
  yield* (yield* ThreadSettlementService.ThreadSettlementServiceV2).drain;
  return yield* settledAtOf(threadId);
});

/** Another thread links pull request 42; with `recorded`, discovery had found it for this one. */
const linkFromAnotherThread = Effect.fn("loomSettleTest.linkFromAnotherThread")(function* (
  recorded: boolean,
) {
  const other = ThreadId.make("linking-thread");
  yield* createThread(other, null);
  yield* dispatch({
    type: "thread.pull-request.link",
    commandId: CommandId.make("link-elsewhere"),
    threadId: other,
    host: "example.test",
    repository: "owner/repository",
    number: 42,
    url: pullRequestUrl,
    source: "manual",
  });
  if (!recorded) return;
  yield* dispatch({
    type: "thread.pull-request.sync",
    commandId: CommandId.make("record-branch-pr"),
    threadId,
    projectId,
    snapshotSequence: yield* (yield* EventSink.EventSinkV2).latestSequence(),
    expected: {
      workspaceRoot: "/workspace/loom-settle",
      branch: "feature",
      worktreePath: null,
      linkedPullRequest: null,
      branchPullRequest: null,
    },
    branchPullRequest: {
      projectId,
      repository: "owner/repository",
      number: 42,
      url: pullRequestUrl,
    },
  });
});

/** A turn that asks a question and ends with it unanswered. */
const askAndEndTurn = Effect.fn("loomSettleTest.askAndEndTurn")(function* (blocking: boolean) {
  yield* seedRunningRun({ threadId });
  yield* dispatch({
    type: "runtime-request.create",
    commandId: CommandId.make("ask"),
    threadId,
    createdAt: DateTime.formatIso(yield* DateTime.now),
    requestId: RuntimeRequestId.make("loom-ask:settling-thread:call"),
    questions: [
      {
        id: "q1",
        header: "Ship",
        question: "Ship it?",
        options: [
          { label: "Yes", description: "Ship now." },
          { label: "No", description: "Hold." },
        ],
      },
    ],
    loom: { blocking },
  });
  yield* completeSeededRun({ threadId });
});

/**
 * A thread on `branch`, created (last active) at `activeAt`, then `before`, a Loom root with
 * outcome "done" at `outcomeAt` when given, in a turn that ends a minute later; then `afterReply`
 * (by default the human opens it), the clock moves to NOW and one sweep runs. `turn: false` leaves
 * the outcome in the turn `before` started.
 */
const settleOnce = Effect.fn("loomSettleTest.settleOnce")(function* <
  E = never,
  R = never,
  E2 = never,
  R2 = never,
>(input: {
  readonly before?: Effect.Effect<void, E, R>;
  readonly afterReply?: Effect.Effect<void, E2, R2>;
  readonly turn?: false;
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
  yield* createThread(threadId, input.branch);
  if (input.before !== undefined) yield* input.before;
  if (input.outcomeAt !== undefined) {
    if (input.turn !== false) {
      yield* TestClock.setTime(Date.parse(input.outcomeAt) - 60_000);
      yield* seedRunningRun({ threadId, ordinal: 2 });
    }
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
    if (input.turn !== false) {
      yield* TestClock.adjust("1 minute");
      yield* completeSeededRun({ threadId, ordinal: 2 });
      yield* input.afterReply ?? visit();
    }
  }
  yield* TestClock.setTime(Date.parse(NOW));
  const settlement = yield* ThreadSettlementService.ThreadSettlementServiceV2;
  yield* settlement.start();
  // The start sweep is forked; the next minute's sweep runs after it, then drain awaits it.
  return yield* nextSweep;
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

it.effect.each<{
  readonly name: string;
  readonly pr: BranchPr;
  readonly recorded?: true;
  readonly finished?: false;
  readonly settledAt: string | null;
}>([
  { name: "merged", pr: "merged", settledAt: OUTCOME_AT },
  { name: "closed", pr: "closed", settledAt: OUTCOME_AT },
  { name: "open", pr: "open", settledAt: null },
  { name: "merged and recorded here", pr: "merged", recorded: true, settledAt: OUTCOME_AT },
  { name: "closed and recorded here", pr: "closed", recorded: true, settledAt: OUTCOME_AT },
  { name: "open and recorded here", pr: "open", recorded: true, settledAt: null },
  { name: "merged, with no outcome", pr: "merged", finished: false, settledAt: null },
  {
    name: "merged and recorded here, with no outcome",
    pr: "merged",
    recorded: true,
    finished: false,
    settledAt: null,
  },
])("#728: a root whose branch PR another thread links: $name", (test) =>
  Effect.gen(function* () {
    const settled = yield* settleOnce({
      branch: "feature",
      activeAt: LAST_ACTIVITY_AT,
      before: linkFromAnotherThread(test.recorded === true),
      ...(test.finished === false ? {} : { outcomeAt: OUTCOME_AT }),
    }).pipe(
      Effect.provide(
        layerFor({ autoSettleAfterDays: null, pr: test.pr, lookups: yield* Ref.make(0) }),
      ),
    );
    assert.deepStrictEqual(
      settled,
      test.settledAt === null ? null : DateTime.makeUnsafe(test.settledAt),
    );
  }).pipe(Effect.scoped),
);

it.effect("a finished Loom root in a folder that is no repository settles at its outcome", () =>
  Effect.gen(function* () {
    const settled = yield* settleOnce({
      branch: "feature",
      activeAt: LAST_ACTIVITY_AT,
      outcomeAt: OUTCOME_AT,
    }).pipe(
      Effect.provide(
        layerFor({
          autoSettleAfterDays: null,
          pr: "not-a-repository",
          lookups: yield* Ref.make(0),
        }),
      ),
    );
    assert.deepStrictEqual(settled, DateTime.makeUnsafe(OUTCOME_AT));
  }).pipe(Effect.scoped),
);

it.effect.each<{
  readonly name: string;
  readonly blocking: boolean;
  readonly finished: boolean;
  readonly branch: string | null;
  readonly days: number | null;
  readonly settledAt: string | null;
}>([
  {
    name: "open question, finished root",
    blocking: false,
    finished: true,
    branch: null,
    days: null,
    settledAt: OUTCOME_AT,
  },
  {
    name: "open question, inactive thread",
    blocking: false,
    finished: false,
    branch: null,
    days: 2,
    settledAt: LAST_ACTIVITY_AT,
  },
  {
    name: "open question, merged PR",
    blocking: false,
    finished: false,
    branch: "feature",
    days: null,
    settledAt: LAST_ACTIVITY_AT,
  },
  {
    name: "blocking question, finished root",
    blocking: true,
    finished: true,
    branch: null,
    days: 2,
    settledAt: null,
  },
])("a pending question and automatic settling: $name", (test) =>
  Effect.gen(function* () {
    const settled = yield* settleOnce({
      branch: test.branch,
      activeAt: LAST_ACTIVITY_AT,
      before: askAndEndTurn(test.blocking),
      ...(test.finished ? { outcomeAt: OUTCOME_AT } : {}),
    });
    assert.deepStrictEqual(
      settled,
      test.settledAt === null ? null : DateTime.makeUnsafe(test.settledAt),
    );
    const { runtimeRequests, thread } =
      yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(threadId);
    assert.deepStrictEqual(
      runtimeRequests.map(({ status }) => status),
      ["pending"],
    );
    if (!test.blocking) return;
    // The sweep never offers it; the command's own recheck refuses it too.
    const refused = yield* dispatch({
      type: "thread.auto-settle",
      commandId: CommandId.make("settle-while-blocked"),
      threadId,
      snapshotAt: thread.updatedAt,
      settledAt: DateTime.makeUnsafe(OUTCOME_AT),
    }).pipe(Effect.flip);
    assert.include(String("cause" in refused ? refused.cause : refused), "runtime request");
  }).pipe(
    Effect.provide(
      Layer.unwrap(
        Effect.map(Ref.make(0), (lookups) =>
          layerFor({ autoSettleAfterDays: test.days, pr: "merged", lookups }),
        ),
      ),
    ),
    Effect.scoped,
  ),
);

const provideDefault = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  effect.pipe(
    Effect.provide(
      Layer.unwrap(
        Effect.map(Ref.make(0), (lookups) =>
          layerFor({ autoSettleAfterDays: null, pr: null, lookups }),
        ),
      ),
    ),
    Effect.scoped,
  );

it.effect(
  "a finished root stays until opened; opening it settles it without waiting a minute",
  () =>
    Effect.gen(function* () {
      const lookups = yield* Ref.make(0);
      yield* Effect.gen(function* () {
        const ordinary = ThreadId.make("ordinary-thread");
        const settled = yield* settleOnce({
          before: createThread(ordinary, "feature"),
          branch: null,
          activeAt: LAST_ACTIVITY_AT,
          outcomeAt: OUTCOME_AT,
          afterReply: Effect.void,
        });
        assert.isNull(settled);

        const lookedUp = yield* Ref.get(lookups);
        const afterSequence = yield* (yield* EventSink.EventSinkV2).latestSequence();
        yield* visit(NOW, ordinary);
        yield* visit(NOW);
        yield* awaitStoredEvent({
          afterSequence,
          threadId,
          predicate: (event) => event.type === "thread.settled",
        });
        assert.deepStrictEqual(yield* settledAtOf(threadId), DateTime.makeUnsafe(OUTCOME_AT));
        // Opening the ordinary thread before it swept nothing: no branch lookup.
        yield* (yield* ThreadSettlementService.ThreadSettlementServiceV2).drain;
        assert.strictEqual(yield* Ref.get(lookups), lookedUp);
      }).pipe(Effect.provide(layerFor({ autoSettleAfterDays: null, pr: null, lookups })));
    }).pipe(Effect.scoped),
);

it.effect("a root that left the human a step settles once opened, and the step stays", () =>
  Effect.gen(function* () {
    const lookups = yield* Ref.make(0);
    yield* Effect.gen(function* () {
      const steps = (yield* LoomStoreV2).humanSteps;
      const unopened = yield* settleOnce({
        branch: null,
        activeAt: LAST_ACTIVITY_AT,
        outcomeAt: OUTCOME_AT,
        afterReply: writeEvents([
          yield* loomEvent("thread.human-steps-listed", threadId, { steps: ["Press the button."] }),
        ]).pipe(Effect.asVoid),
      });
      assert.isNull(unopened);
      yield* visit(NOW);
      assert.deepStrictEqual(yield* nextSweep, DateTime.makeUnsafe(OUTCOME_AT));
      assert.deepStrictEqual(
        (yield* steps.openForThread(threadId)).map((step) => step.text),
        ["Press the button."],
      );
    }).pipe(Effect.provide(layerFor({ autoSettleAfterDays: null, pr: null, lookups })));
  }).pipe(Effect.scoped),
);

it.effect.each<{
  readonly name: string;
  readonly afterReply: ReturnType<typeof visit>;
  readonly settledAt: string | null;
}>([
  { name: "opened as the reply ends", afterReply: visit(REPLY_AT), settledAt: OUTCOME_AT },
  {
    name: "left a millisecond before the reply ends",
    afterReply: visit("2026-08-27T00:00:59.999Z"),
    settledAt: null,
  },
  {
    name: "opened, then marked unread",
    afterReply: visit().pipe(
      Effect.andThen(
        dispatch({
          type: "thread.mark-unread",
          commandId: CommandId.make("mark-unread"),
          threadId,
        }),
      ),
      Effect.asVoid,
    ),
    settledAt: null,
  },
])("a finished root $name", ({ afterReply, settledAt }) =>
  provideDefault(
    Effect.gen(function* () {
      const settled = yield* settleOnce({
        branch: null,
        activeAt: LAST_ACTIVITY_AT,
        outcomeAt: OUTCOME_AT,
        afterReply,
      });
      assert.deepStrictEqual(settled, settledAt === null ? null : DateTime.makeUnsafe(settledAt));
    }),
  ),
);

it.effect.each<{
  readonly name: string;
  readonly pr: BranchPr;
  readonly days: number | null;
  readonly linkedElsewhere?: true;
  readonly settledAt: string | null;
}>([
  { name: "stays when its PR merges", pr: "merged", days: null, settledAt: null },
  {
    name: "stays when a PR another thread links merges",
    pr: "merged",
    days: null,
    linkedElsewhere: true,
    settledAt: null,
  },
  { name: "settles after the quiet days", pr: null, days: 1, settledAt: REPLY_AT },
  { name: "with a merged PR, settles after them", pr: "merged", days: 1, settledAt: REPLY_AT },
  { name: "with an open PR, stays past them", pr: "open", days: 1, settledAt: null },
])("a finished root nobody has opened $name", (test) =>
  Effect.gen(function* () {
    const settled = yield* settleOnce({
      branch: "feature",
      activeAt: LAST_ACTIVITY_AT,
      ...(test.linkedElsewhere === true ? { before: linkFromAnotherThread(true) } : {}),
      outcomeAt: OUTCOME_AT,
      afterReply: Effect.void,
    }).pipe(
      Effect.provide(
        layerFor({ autoSettleAfterDays: test.days, pr: test.pr, lookups: yield* Ref.make(0) }),
      ),
    );
    assert.deepStrictEqual(
      settled,
      test.settledAt === null ? null : DateTime.makeUnsafe(test.settledAt),
    );
  }).pipe(Effect.scoped),
);

it.effect("a message steered from the queue does not stand in for the end of the reply", () =>
  provideDefault(
    Effect.gen(function* () {
      const outcomeAt = "2026-08-28T11:59:00.000Z";
      const orchestrator = yield* Orchestrator.OrchestratorV2;
      const settled = yield* settleOnce({
        branch: null,
        activeAt: "2026-08-28T11:57:00.000Z",
        before: Effect.gen(function* () {
          yield* seedRunningRun({ threadId, live: true });
          const messageId = MessageId.make("message:steered");
          yield* dispatch({
            type: "message.dispatch",
            commandId: CommandId.make("steered"),
            threadId,
            messageId,
            text: "And the docs?",
            attachments: [],
            createdBy: "user",
            creationSource: "web",
            dispatchMode: { type: "queue_after_active" },
          });
          yield* TestClock.adjust("15 seconds");
          yield* dispatch({
            type: "queued-message.promote-to-steer",
            commandId: CommandId.make("promote"),
            threadId,
            queuedRunId: (yield* orchestrator.getThreadProjection(threadId)).runs[1]!.id,
            targetRunId: seededRunIds(threadId).runId,
          });
          yield* TestClock.adjust("2 seconds");
          yield* visit();
        }),
        turn: false,
        outcomeAt,
      });
      assert.isNull(settled);
      const { runs } = yield* orchestrator.getThreadProjection(threadId);
      assert.deepStrictEqual(
        runs.map(({ status }) => status),
        ["running", "cancelled"],
      );

      yield* completeSeededRun({ threadId });
      assert.isNull(yield* nextSweep);
      // Marked unread, the visit sits just before the reply's end, still after the steered message.
      yield* dispatch({
        type: "thread.mark-unread",
        commandId: CommandId.make("steered-unread"),
        threadId,
      });
      assert.isNull(yield* nextSweep);
      yield* visit();
      assert.deepStrictEqual(yield* nextSweep, DateTime.makeUnsafe(outcomeAt));
    }),
  ),
);

type MessageDispatch = Extract<Parameters<typeof dispatch>[0], { type: "message.dispatch" }>;

/** A message to the thread, the whole turn it starts, and the human opening the reply. */
const messageAndReply = Effect.fn("loomSettleTest.messageAndReply")(function* (
  sender: Pick<MessageDispatch, "createdBy" | "creationSource"> & Partial<MessageDispatch>,
) {
  yield* TestClock.adjust("1 minute");
  yield* dispatch({
    type: "message.dispatch",
    commandId: CommandId.make("later-message"),
    threadId,
    messageId: MessageId.make("message:later"),
    text: "One more thing.",
    attachments: [],
    ...sender,
    dispatchMode: { type: "start_immediately" },
  });
  yield* TestClock.adjust("1 minute");
  // A scheduled run that says nothing settles by upstream's quiet rule, so this one speaks.
  const at = yield* DateTime.now;
  const { runs } = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(threadId);
  yield* writeEvents([
    {
      id: EventId.make("event:later-reply"),
      type: "message.updated",
      threadId,
      occurredAt: at,
      payload: {
        id: MessageId.make("message:later-reply"),
        threadId,
        runId: runs.at(-1)!.id,
        nodeId: null,
        role: "assistant",
        text: "Done. Which of the two should I keep?",
        attachments: [],
        streaming: false,
        createdBy: "agent",
        creationSource: "provider",
        createdAt: at,
        updatedAt: at,
      },
    },
  ]);
  yield* completeOpenRuns(threadId);
  yield* visit();
});

const LATER_TURNS = [
  { name: "a human", createdBy: "user", creationSource: "web" },
  { name: "another agent", createdBy: "agent", creationSource: "mcp" },
  {
    name: "a scheduled run",
    createdBy: "user",
    creationSource: "server",
    scheduledTaskId: ScheduledTaskId.make("scheduled-task:nightly"),
  },
  {
    name: "a control notice",
    createdBy: "agent",
    creationSource: "server",
    loom: { origin: "control_notice" },
  },
] as const;

it.effect.each(
  LATER_TURNS.flatMap(({ name, ...sender }) =>
    (["thread.work.submit", "thread.outcome.set"] as const).map((type) => ({ name, sender, type })),
  ),
)("a finished root $name writes to stays until it declares again ($type)", ({ sender, type }) =>
  provideDefault(
    Effect.gen(function* () {
      const settled = yield* settleOnce({
        branch: null,
        activeAt: LAST_ACTIVITY_AT,
        outcomeAt: OUTCOME_AT,
      });
      assert.deepStrictEqual(settled, DateTime.makeUnsafe(OUTCOME_AT));

      yield* messageAndReply(sender);
      assert.isNull(yield* nextSweep);
      const store = yield* LoomStoreV2;
      assert.strictEqual((yield* store.getWorkstream(threadId))?.outcome, "done");

      const again = DateTime.formatIso(yield* DateTime.now);
      const base = { commandId: CommandId.make("again"), threadId, createdAt: again };
      yield* dispatch(
        type === "thread.work.submit"
          ? { ...base, type, reportPath: "/reports/settling-thread.md" }
          : { ...base, type, outcome: "done" },
      );
      assert.deepStrictEqual(yield* nextSweep, DateTime.makeUnsafe(again));
    }),
  ),
);

it.effect("an idle compaction after the outcome leaves it standing", () =>
  provideDefault(
    Effect.gen(function* () {
      yield* settleOnce({
        branch: null,
        activeAt: LAST_ACTIVITY_AT,
        outcomeAt: OUTCOME_AT,
        afterReply: Effect.void,
      });
      yield* TestClock.adjust("1 minute");
      const at = yield* DateTime.now;
      // As the idle compaction service's own prompt is stored; its dispatch needs a warm cache.
      yield* writeEvents([
        {
          id: EventId.make("event:idle-compaction"),
          type: "message.updated",
          threadId,
          occurredAt: at,
          payload: {
            id: MessageId.make("message:idle-compaction"),
            threadId,
            runId: null,
            nodeId: null,
            role: "user",
            text: "/compact",
            attachments: [],
            streaming: false,
            createdBy: "agent",
            creationSource: "server",
            idleCompaction: "beforeCacheExpires",
            createdAt: at,
            updatedAt: at,
          },
        },
      ]);
      yield* visit();
      assert.deepStrictEqual(yield* nextSweep, DateTime.makeUnsafe(OUTCOME_AT));
    }),
  ),
);

it.effect("a message queued before the outcome and read after it keeps the root", () =>
  provideDefault(
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      yield* settleOnce({
        branch: null,
        activeAt: LAST_ACTIVITY_AT,
        before: Effect.gen(function* () {
          yield* seedRunningRun({ threadId });
          yield* dispatch({
            type: "message.dispatch",
            commandId: CommandId.make("queued"),
            threadId,
            messageId: MessageId.make("message:queued"),
            text: "And the docs?",
            attachments: [],
            createdBy: "user",
            creationSource: "web",
            dispatchMode: { type: "queue_after_active" },
          });
        }),
        turn: false,
        outcomeAt: OUTCOME_AT,
      });
      assert.isFalse(yield* store.laterTurnSinceOutcome(threadId));
      yield* completeSeededRun({ threadId });
      yield* dispatch({
        type: "queue.resume",
        commandId: CommandId.make("start-queued"),
        threadId,
      });
      // The provider's start and end of the queued run, as its events leave them.
      const startedAt = yield* DateTime.now;
      const { runs } = yield* (yield* Orchestrator.OrchestratorV2).getThreadProjection(threadId);
      const run = runs.find(({ userMessageId }) => userMessageId === "message:queued")!;
      yield* writeEvents([
        {
          id: EventId.make("event:queued-run-ended"),
          type: "run.updated",
          threadId,
          runId: run.id,
          occurredAt: startedAt,
          payload: { ...run, status: "completed", startedAt, completedAt: startedAt },
        },
      ]);
      assert.isTrue(yield* store.laterTurnSinceOutcome(threadId));
      yield* visit();
      assert.isNull(yield* nextSweep);
    }),
  ),
);
