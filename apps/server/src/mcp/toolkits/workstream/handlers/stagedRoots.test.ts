/**
 * goal_continue on the real orchestrator, with a stub launch service: the thread carries its goal
 * BEFORE its first message, which is the brief. The duplicate judge finds no duplicate.
 */
import { assert, it } from "@effect/vitest";
import { CommandId, GoalId, ProjectId, ThreadId } from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import * as GitWorkflowService from "../../../../git/GitWorkflowService.ts";
import { HandoffDuplicateJudge } from "../../../../loom/handoff/handoffDuplicates.ts";
import { LoomStoreV2 } from "../../../../loom/projection/LoomStore.ts";
import { seedThread } from "../../../../loom/testkit/loomOrchestratorLayer.ts";
import { LoomThreadConsult } from "../../../../loom/workstream/consult.ts";
import * as Orchestrator from "../../../../orchestration-v2/Orchestrator.ts";
import * as ThreadLaunchService from "../../../../orchestration-v2/ThreadLaunchService.ts";
import { callAs, makeHandlerTestLayer } from "./handlers.testkit.ts";

const projectId = ProjectId.make("project:loom-test");

/** The project is a plain folder with nothing to check out. */
let plainFolder = false;

/** What each stubbed launch saw: its input and whether the thread already carried a goal. */
const launches: Array<{
  readonly input: ThreadLaunchService.ThreadLaunchInput;
  readonly goalAtLaunch: GoalId | null;
}> = [];

const LaunchStub = Layer.effect(
  ThreadLaunchService.ThreadLaunchService,
  Effect.gen(function* () {
    const orchestrator = yield* Orchestrator.OrchestratorV2;
    const store = yield* LoomStoreV2;
    return ThreadLaunchService.ThreadLaunchService.of({
      launch: (input) =>
        Effect.gen(function* () {
          const threadId = input.threadId!;
          launches.push({
            input,
            goalAtLaunch: (yield* store.getWorkstream(threadId))?.goalId ?? null,
          });
          yield* orchestrator.dispatch({
            type: "message.dispatch",
            commandId: CommandId.make(`${input.commandId}:initial-message`),
            threadId,
            messageId: `message:${input.commandId}` as never,
            text: input.initialMessage!.text,
            attachments: [],
            createdBy: input.createdBy,
            creationSource: input.creationSource,
            dispatchMode: { type: "queue_after_active" },
          });
          return {
            threadId,
            projection: yield* orchestrator.getThreadProjection(threadId),
            resumed: false,
          };
        }).pipe(Effect.orDie),
      checkWorktreeBase: () => Effect.die("unused"),
      isNonGitProject: () => Effect.die("unused"),
      childWorktreeRepositories: () => Effect.die("unused"),
      resolveClientWorkspaceStrategy: (input) =>
        Effect.succeed(
          plainFolder
            ? { type: "root" }
            : (input.workspaceStrategy as ThreadLaunchService.ThreadLaunchWorkspaceStrategy),
        ),
      retryPreparation: () => Effect.die("unused"),
      prepareRun: () => Effect.die("unused"),
    });
  }),
);

const JudgeStub = Layer.succeed(HandoffDuplicateJudge, {
  judge: () => Effect.succeed({ matches: [] }),
});

const TestLayer = makeHandlerTestLayer(
  Layer.mergeAll(
    LaunchStub,
    JudgeStub,
    Layer.mock(LoomThreadConsult)({}),
    Layer.mock(GitWorkflowService.GitWorkflowService)({
      localStatus: () => Effect.succeed({ refName: "main" } as never),
    }),
  ),
);

const goalRoot = Effect.fn("stagedRootsTest.goalRoot")(function* (name: string) {
  const root = ThreadId.make(`${name}-root`);
  const goalId = GoalId.make(`goal:${name}`);
  yield* seedThread({ threadId: root, title: `Root ${name}` });
  yield* (yield* LoomStoreV2).goals.upsert({
    id: goalId,
    projectId,
    slug: name,
    title: `Goal ${name}`,
    description: "",
  });
  yield* (yield* Orchestrator.OrchestratorV2).dispatch({
    type: "thread.goal.set",
    commandId: CommandId.make(`command:${name}:goal-set`),
    threadId: root,
    createdAt: DateTime.formatIso(yield* DateTime.now),
    goalId,
  });
  return { root, goalId };
});

const messagesOf = (threadId: ThreadId) =>
  Effect.flatMap(Orchestrator.OrchestratorV2, (orchestrator) =>
    Effect.map(orchestrator.getThreadRecords(threadId, ["messages"]), ({ messages }) => messages),
  );

it.layer(TestLayer)("staged roots, handoff and title", (it) => {
  it.effect("goal_continue: a held sibling root on the same goal, carrying the brief", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const { root, goalId } = yield* goalRoot("continue");
      const result = yield* callAs(root, "goal_continue", { brief: "Pick up at step 3." });
      const threadId = ThreadId.make(result.text.match(/^Staged continuation session (\S+) /)![1]!);
      const row = (yield* store.getWorkstream(threadId))!;
      assert.isTrue(row.held);
      assert.equal(row.goalId, goalId);
      assert.isNull(row.parentThreadId);
      assert.equal(row.continuesThreadId, root);
      assert.isNull(row.kickoffAt);
      const brief = yield* (yield* FileSystem.FileSystem).readFileString(row.kickoffBriefPath!);
      assert.include(brief, "Pick up at step 3.");
      assert.include(brief, `hands off from thread ${root}`);
      assert.equal(
        (yield* (yield* Orchestrator.OrchestratorV2).getThreadShell(threadId))!.title,
        "Goal continue (continued)",
      );
      assert.lengthOf(yield* messagesOf(threadId), 0);
    }),
  );
});
