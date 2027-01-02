/**
 * An isolated child's launch on the real orchestrator, dispatcher, launch service and git, over a
 * temporary repository with a bare remote: its own checkout of the remote's main branch, a gate
 * joining it, two launches at a time, restart relaunch, and a failed launch retried by a prompt.
 */
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { CommandId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import * as ServerConfig from "../../../config.ts";
import * as GitManager from "../../../git/GitManager.ts";
import * as GitWorkflowService from "../../../git/GitWorkflowService.ts";
import * as CheckpointStore from "../../../checkpointing/CheckpointStore.ts";
import * as EventSink from "../../../orchestration-v2/EventSink.ts";
import * as Orchestrator from "../../../orchestration-v2/Orchestrator.ts";
import * as ProjectionStore from "../../../orchestration-v2/ProjectionStore.ts";
import { ProviderRuntimeRecoveryService } from "../../../orchestration-v2/ProviderRuntimeRecoveryService.ts";
import * as ThreadLaunchService from "../../../orchestration-v2/ThreadLaunchService.ts";
import * as ManagedProjectFolders from "../../../project/ManagedProjectFolders.ts";
import * as ProjectCloneTracker from "../../../project/ProjectCloneTracker.ts";
import * as ProjectService from "../../../project/ProjectService.ts";
import * as ProjectSetupScriptRunner from "../../../project/ProjectSetupScriptRunner.ts";
import * as WorktreeSetupTracker from "../../../project/WorktreeSetupTracker.ts";
import * as ProviderRegistryMock from "../../../provider/testUtils/providerRegistryMock.ts";
import * as ServerSettings from "../../../serverSettings.ts";
import * as TerminalManager from "../../../terminal/Manager.ts";
import * as TextGeneration from "../../../textGeneration/TextGeneration.ts";
import * as GitVcsDriver from "../../../vcs/GitVcsDriver.ts";
import * as VcsDriverRegistry from "../../../vcs/VcsDriverRegistry.ts";
import * as VcsProcess from "../../../vcs/VcsProcess.ts";
import * as TaskFolders from "../../../workspace/TaskFolders.ts";
import { LoomStoreV2 } from "../../projection/LoomStore.ts";
import {
  awaitStoredEvent,
  dispatch,
  spawnChild,
  testModelSelection,
} from "../../testkit/loomOrchestratorLayer.ts";
import { controlMessage, kickoffCommandId } from "./controlMessage.ts";
import { HandoffDuplicateJudge } from "../../handoff/handoffDuplicates.ts";
import { LoomThreadConsult } from "../../workstream/consult.ts";
import {
  callAs,
  makeHandlerTestLayer,
} from "../../../mcp/toolkits/workstream/handlers/handlers.testkit.ts";
import { WorkstreamDispatcher, WorkstreamDispatcherLive } from "./WorkstreamDispatcher.ts";

const Platform = Layer.mergeAll(NodeServices.layer, NodeCrypto.layer);
const ConfigLayer = ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-isolated-" }).pipe(
  Layer.provide(Platform),
);
const GitLayer = GitWorkflowService.layer.pipe(
  Layer.provide(
    Layer.mock(VcsDriverRegistry.VcsDriverRegistry)({
      resolve: () => Effect.succeed({ kind: "git" } as VcsDriverRegistry.VcsDriverHandle),
      detect: () => Effect.succeed({ kind: "git" } as VcsDriverRegistry.VcsDriverHandle),
    }),
  ),
  // GitManager's worktree creation is the driver's; the project's main folder is on `main` here.
  Layer.provide(
    Layer.effect(
      GitManager.GitManager,
      Effect.map(GitVcsDriver.GitVcsDriver, (git) =>
        GitManager.GitManager.of({
          createWorktree: git.createWorktree,
          prepareWorktreeCheckout: git.prepareWorktreeCheckout,
          updateWorktreeSubmodules: () => Effect.void,
          localStatus: () => Effect.succeed({ refName: "main" } as never),
          invalidateLocalStatus: () => Effect.void,
          invalidateRemoteStatus: () => Effect.void,
          invalidateStatus: () => Effect.void,
        } as unknown as GitManager.GitManager["Service"]),
      ),
    ),
  ),
  Layer.provideMerge(GitVcsDriver.layer),
  Layer.provide(VcsProcess.layer),
);
const LaunchLayer = ThreadLaunchService.layer.pipe(
  Layer.provide(
    Layer.mergeAll(
      WorktreeSetupTracker.layer,
      Layer.mock(ProjectCloneTracker.ProjectCloneTracker)({ get: () => Effect.succeed(null) }),
      Layer.mock(TerminalManager.TerminalManager)({ close: () => Effect.void }),
      Layer.mock(CheckpointStore.CheckpointStore)({
        isGitRepository: () => Effect.succeed(true),
      }),
      Layer.succeed(ProjectSetupScriptRunner.ProjectSetupScriptRunner, {
        runForThread: () => Effect.succeed({ status: "no-script" as const }),
      }),
      Layer.mock(TextGeneration.TextGeneration)({
        generateBranchName: () => Effect.succeed({ branch: "isolated-work" }),
        generateThreadTitle: () => Effect.succeed({ title: "Isolated work" }),
      }),
      ProviderRegistryMock.layer(),
      Layer.mock(TaskFolders.TaskFolders)({ plan: () => Effect.succeed(null) }),
      Layer.mock(ManagedProjectFolders.ManagedProjectFolders)({
        namedProjectsRoot: "/projects",
        isScratchProject: () => Effect.succeed(false),
        folderForThread: () => Effect.succeedNone,
      }),
      IdAllocator.layer,
      ProjectionStore.layer,
    ),
  ),
);
/** The real launch service and git, as the stubbed services of the handler test layer. */
const TestLayer = WorkstreamDispatcherLive.pipe(
  // The repositories here are made with the same git driver the launch uses.
  Layer.provideMerge(
    GitVcsDriver.layer.pipe(Layer.provide(VcsProcess.layer), Layer.provide(ConfigLayer)),
  ),
  // The launch service's own setup tracker (one memoised layer), and no terminal open anywhere.
  Layer.provideMerge(
    Layer.mergeAll(
      WorktreeSetupTracker.layer,
      Layer.mock(TerminalManager.TerminalManager)({ listMetadata: Effect.succeed([]) }),
    ),
  ),
  Layer.provideMerge(
    makeHandlerTestLayer(
      Layer.mergeAll(
        LaunchLayer,
        Layer.mock(HandoffDuplicateJudge)({}),
        Layer.mock(LoomThreadConsult)({}),
      ).pipe(
        Layer.provideMerge(GitLayer),
        Layer.provide(ConfigLayer),
        Layer.provide(ServerSettings.layerTest()),
      ),
    ),
  ),
);

const runPass = Effect.flatMap(WorkstreamDispatcher, (dispatcher) => dispatcher.runPass);
const projectionOf = (threadId: ThreadId) =>
  Effect.flatMap(Orchestrator.OrchestratorV2, (orchestrator) =>
    orchestrator.getThreadProjection(threadId),
  );
const shellOf = (threadId: ThreadId) =>
  Effect.flatMap(Orchestrator.OrchestratorV2, (orchestrator) =>
    Effect.map(orchestrator.getThreadShell(threadId), (shell) => shell!),
  );

/** A repository on `main` pushed to a bare `origin`, plus a commit that exists only locally. */
const makeRepository = Effect.fn("test.makeRepository")(function* (label: string) {
  const fs = yield* FileSystem.FileSystem;
  const git = yield* GitVcsDriver.GitVcsDriver;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: `loom-isolated-${label}-` });
  const repo = `${directory}/repo`;
  const remote = `${directory}/remote.git`;
  yield* fs.makeDirectory(repo);
  const run = (cwd: string, args: ReadonlyArray<string>) =>
    Effect.map(git.execute({ operation: "isolated-launch-test", cwd, args: [...args] }), (result) =>
      result.stdout.trim(),
    );
  yield* run(repo, ["init", "-b", "main"]);
  yield* run(repo, ["config", "user.name", "Test"]);
  yield* run(repo, ["config", "user.email", "test@example.test"]);
  yield* run(repo, ["commit", "--allow-empty", "-m", "on the remote"]);
  yield* run(repo, ["init", "--bare", remote]);
  yield* run(repo, ["remote", "add", "origin", remote]);
  yield* run(repo, ["push", "-u", "origin", "main"]);
  const remoteHead = yield* run(repo, ["rev-parse", "HEAD"]);
  yield* fs.writeFileString(`${repo}/plan.md`, "the parent's plan\n");
  yield* run(repo, ["add", "plan.md"]);
  yield* run(repo, ["commit", "-m", "only on the parent's branch"]);
  const localHead = yield* run(repo, ["rev-parse", "HEAD"]);
  return { directory, repo, remote, remoteHead, localHead, run };
});

/** A project at `repo`, a root thread working in it, and a brief file for its children. */
const seedProject = Effect.fn("test.seedProject")(function* (label: string, repo: string) {
  const fs = yield* FileSystem.FileSystem;
  const projectId = ProjectId.make(`project:isolated-${label}`);
  yield* (yield* ProjectService.ProjectService).create({
    commandId: CommandId.make(`command:isolated-project:${label}`),
    projectId,
    title: `Isolated ${label}`,
    workspaceRoot: repo,
  });
  const root = ThreadId.make(`isolated-root-${label}`);
  yield* dispatch({
    type: "thread.create",
    createdBy: "user",
    creationSource: "web",
    commandId: CommandId.make(`command:isolated-root:${label}`),
    threadId: root,
    projectId,
    title: `Root ${label}`,
    modelSelection: testModelSelection,
    runtimeMode: "full-access",
    interactionMode: "default",
    branch: "main",
    worktreePath: repo,
  });
  const brief = `${repo}/../brief-${label}.md`;
  yield* fs.writeFileString(brief, "Fix one independent issue.\n");
  return { projectId, root, brief };
});

const launched = (threadId: ThreadId) =>
  awaitStoredEvent({
    afterSequence: 0,
    threadId,
    predicate: (event) =>
      event.type === "run.updated" &&
      (event.payload.status === "starting" || event.payload.status === "failed"),
  });

/** Waits for the `count`th failed run update on `threadId`. */
const failures = (threadId: ThreadId, count: number) =>
  Effect.flatMap(EventSink.EventSinkV2, (sink) =>
    sink.stream({ afterSequence: 0, threadId }).pipe(
      Stream.filter(
        (stored) => stored.event.type === "run.updated" && stored.event.payload.status === "failed",
      ),
      Stream.take(count),
      Stream.runDrain,
    ),
  );

it.layer(TestLayer)("isolated child launch", (it) => {
  it.effect(
    "launches into its own checkout of the remote's main branch; its gate joins that checkout",
    () =>
      Effect.gen(function* () {
        const { repo, remoteHead, localHead, run } = yield* makeRepository("launch");
        const { projectId, root, brief } = yield* seedProject("launch", repo);
        const child = ThreadId.make("isolated-child-launch");
        const reviewer = ThreadId.make("isolated-reviewer-launch");
        yield* spawnChild({
          parentThreadId: root,
          threadId: child,
          projectId,
          isolation: "worktree",
          kickoffBriefPath: brief,
          branch: "main",
          worktreePath: repo,
        });
        yield* spawnChild({
          parentThreadId: root,
          threadId: reviewer,
          projectId,
          role: "reviewer",
          blockedBy: [child],
          routes: [
            { on: ["needs_rework"], kind: "loop", to: child, maxRounds: 2 },
            { on: ["clean", "fixed_inline"], kind: "resolve" },
          ],
          kickoffBriefPath: brief,
          branch: "main",
          worktreePath: repo,
        });
        const created = yield* shellOf(child);
        assert.isNull(created.branch);
        assert.isNull(created.worktreePath);
        assert.equal((yield* (yield* LoomStoreV2).getWorkstream(child))?.isolation, "worktree");

        yield* runPass;
        const started = yield* launched(child);
        assert.equal(started.type === "run.updated" ? started.payload.status : null, "starting");

        const shell = yield* shellOf(child);
        assert.isNotNull(shell.worktreePath);
        assert.notEqual(shell.worktreePath, repo);
        assert.isNotNull(shell.branch);
        assert.notEqual(shell.branch, "main");
        const worktree = shell.worktreePath!;
        assert.equal(yield* run(worktree, ["rev-parse", "HEAD"]), remoteHead);
        assert.isFalse(yield* (yield* FileSystem.FileSystem).exists(`${worktree}/plan.md`));
        // The parent's checkout and branch are untouched.
        assert.equal(yield* run(repo, ["rev-parse", "HEAD"]), localHead);
        assert.equal(yield* run(repo, ["status", "--porcelain"]), "");
        assert.equal((yield* shellOf(root)).worktreePath, repo);

        // The reviewer starts once its target is done, and moves into the child's checkout first.
        yield* dispatch({
          type: "thread.outcome.set",
          commandId: CommandId.make("command:isolated-child-done"),
          threadId: child,
          createdAt: "2026-01-01T00:00:00.000Z",
          outcome: "done",
        });
        yield* runPass;
        const joined = yield* shellOf(reviewer);
        assert.equal(joined.worktreePath, worktree);
        assert.equal(joined.branch, shell.branch);
        assert.isNotNull((yield* (yield* LoomStoreV2).getWorkstream(reviewer))?.kickoffAt);
      }).pipe(Effect.scoped),
  );

  it.effect("a launch whose fetch cannot be served fails and flags the child error", () =>
    Effect.gen(function* () {
      const { repo, remote, run } = yield* makeRepository("offline");
      // The remote is unreachable and nothing of it was ever fetched.
      yield* run(repo, ["remote", "set-url", "origin", `${repo}/../missing.git`]);
      yield* run(repo, ["update-ref", "-d", "refs/remotes/origin/main"]);
      const { projectId, root, brief } = yield* seedProject("offline", repo);
      const child = ThreadId.make("isolated-child-offline");
      yield* spawnChild({
        parentThreadId: root,
        threadId: child,
        projectId,
        isolation: "worktree",
        kickoffBriefPath: brief,
      });
      yield* runPass;
      const ended = yield* launched(child);
      assert.equal(ended.type === "run.updated" ? ended.payload.status : null, "failed");
      assert.isNull((yield* shellOf(child)).worktreePath);
      yield* runPass;
      assert.deepEqual((yield* (yield* LoomStoreV2).getWorkstream(child))?.attention, ["error"]);

      // A prompt while the remote is still down queues behind the launch, whose retry fails again.
      const prompt = (message: string) =>
        callAs(root, "workstream_prompt", { threadId: child, message });
      const first = yield* prompt("Try again.");
      assert.include(first.text, "Retried the launch");
      yield* failures(child, 2);
      // The queued prompt does not hide the failed launch: the next prompt retries it again.
      yield* run(repo, ["remote", "set-url", "origin", remote]);
      const second = yield* prompt("The remote is back; carry on.");
      assert.isFalse(second.isError, second.text);
      assert.include(second.text, "Retried the launch");
      yield* awaitStoredEvent({
        afterSequence: 0,
        threadId: child,
        predicate: (event) => event.type === "run.updated" && event.payload.status === "starting",
      });
      assert.isNotNull((yield* shellOf(child)).worktreePath);
      const { runs } = yield* projectionOf(child);
      assert.deepEqual(
        runs.map((candidate) => candidate.status),
        ["starting", "queued", "queued"],
      );
    }).pipe(Effect.scoped),
  );

  it.effect("a launch whose fetch fails starts from the remote-tracking ref it already has", () =>
    Effect.gen(function* () {
      const { repo, remoteHead, run } = yield* makeRepository("stale");
      yield* run(repo, ["remote", "set-url", "origin", `${repo}/../missing.git`]);
      const { projectId, root, brief } = yield* seedProject("stale", repo);
      const child = ThreadId.make("isolated-child-stale");
      yield* spawnChild({
        parentThreadId: root,
        threadId: child,
        projectId,
        isolation: "worktree",
        kickoffBriefPath: brief,
      });
      yield* runPass;
      const ended = yield* launched(child);
      assert.equal(ended.type === "run.updated" ? ended.payload.status : null, "starting");
      const worktree = (yield* shellOf(child)).worktreePath!;
      assert.equal(yield* run(worktree, ["rev-parse", "HEAD"]), remoteHead);
    }).pipe(Effect.scoped),
  );

  it.effect("launches two isolated children at a time; the third waits for a later pass", () =>
    Effect.gen(function* () {
      const { repo } = yield* makeRepository("fanout");
      const { projectId, root, brief } = yield* seedProject("fanout", repo);
      const children = ["a", "b", "c"].map((key) => ThreadId.make(`isolated-fanout-${key}`));
      for (const threadId of children)
        yield* spawnChild({
          parentThreadId: root,
          threadId,
          projectId,
          isolation: "worktree",
          kickoffBriefPath: brief,
        });
      yield* runPass;
      const runCounts = yield* Effect.forEach(children, (threadId) =>
        Effect.map(projectionOf(threadId), (projection) => projection.runs.length),
      );
      assert.deepEqual(runCounts, [1, 1, 0]);
      yield* Effect.forEach(children.slice(0, 2), (threadId) => launched(threadId));
      yield* runPass;
      const third = yield* launched(children[2]!);
      assert.equal(third.type === "run.updated" ? third.payload.status : null, "starting");
    }).pipe(Effect.scoped),
  );

  it.effect("a launch accepted but never prepared is prepared again a pass later", () =>
    Effect.gen(function* () {
      const { repo, remoteHead, run } = yield* makeRepository("unscheduled");
      const { projectId, root, brief } = yield* seedProject("unscheduled", repo);
      const child = ThreadId.make("isolated-unscheduled");
      yield* spawnChild({
        parentThreadId: root,
        threadId: child,
        projectId,
        isolation: "worktree",
        kickoffBriefPath: brief,
      });
      // The kickoff landed, and the read that schedules its preparation failed.
      yield* dispatch({
        ...controlMessage({
          threadId: child,
          id: kickoffCommandId(child),
          tier: "steered",
          origin: "kickoff",
          text: `Kickoff of ${child}`,
        }),
        dispatchMode: {
          type: "defer_start",
          workspaceStrategy: { type: "worktree", baseRef: "main", startFromOrigin: true },
        },
      });
      yield* runPass;
      assert.equal((yield* projectionOf(child)).runs[0]?.status, "preparing");
      yield* TestClock.adjust("61 seconds");
      yield* runPass;
      yield* launched(child);
      assert.equal(
        yield* run((yield* shellOf(child)).worktreePath!, ["rev-parse", "HEAD"]),
        remoteHead,
      );
    }).pipe(Effect.scoped),
  );

  it.effect(
    "a finished isolated child's checkout is removed once its gate finishes, unless it holds work",
    () =>
      Effect.gen(function* () {
        const { directory, repo, run } = yield* makeRepository("release");
        const { projectId, root } = yield* seedProject("release", repo);
        const fs = yield* FileSystem.FileSystem;
        // Two isolated children whose checkouts were made from the remote's main branch.
        const made = Effect.fn("test.made")(function* (key: string) {
          const threadId = ThreadId.make(`isolated-release-${key}`);
          yield* spawnChild({ parentThreadId: root, threadId, projectId, isolation: "worktree" });
          const worktreePath = `${directory}/${key}`;
          yield* run(repo, [
            "worktree",
            "add",
            "-b",
            `release-${key}`,
            worktreePath,
            "origin/main",
          ]);
          yield* dispatch({
            type: "thread.metadata.update",
            commandId: CommandId.make(`command:isolated-release-made:${key}`),
            threadId,
            branch: `release-${key}`,
            worktreePath,
          });
          return { threadId, worktreePath };
        });
        const done = (threadId: ThreadId) =>
          dispatch({
            type: "thread.outcome.set",
            commandId: CommandId.make(`command:isolated-release-done:${threadId}`),
            threadId,
            createdAt: "2026-01-01T00:00:00.000Z",
            outcome: "done",
          });
        const clean = yield* made("clean");
        const busy = yield* made("artefact");
        yield* fs.makeDirectory(`${busy.worktreePath}/.artifacts`);
        yield* fs.writeFileString(`${busy.worktreePath}/.artifacts/report.html`, "<p>mine</p>");
        // A gate on the clean one, not yet launched, keeps it while the review is open.
        const reviewer = ThreadId.make("isolated-release-reviewer");
        yield* spawnChild({
          parentThreadId: root,
          threadId: reviewer,
          projectId,
          role: "reviewer",
          routes: [
            { on: ["needs_rework"], kind: "loop", to: clean.threadId, maxRounds: 2 },
            { on: ["clean"], kind: "resolve" },
          ],
        });

        yield* done(clean.threadId);
        yield* done(busy.threadId);
        yield* runPass;
        assert.isTrue(yield* fs.exists(clean.worktreePath));
        assert.isTrue(yield* fs.exists(busy.worktreePath));

        yield* done(reviewer);
        yield* runPass;
        assert.isFalse(yield* fs.exists(clean.worktreePath));
        assert.equal(yield* run(repo, ["branch", "--list", "release-clean"]), "release-clean");
        assert.isTrue(yield* fs.exists(`${busy.worktreePath}/.artifacts/report.html`));
      }).pipe(Effect.scoped),
  );
});

// Its own server: recovery ends the runs of every thread on one.
it.effect(
  "a launch a restart cut is relaunched with its kickoff, resumed after a Stop or not; a stopped one stays stopped",
  () =>
    Effect.gen(function* () {
      const { repo, remoteHead, run } = yield* makeRepository("restart");
      const { projectId, root, brief } = yield* seedProject("restart", repo);
      const cut = ThreadId.make("isolated-restart-cut");
      const resumed = ThreadId.make("isolated-restart-resumed");
      const stopped = ThreadId.make("isolated-restart-stopped");
      for (const threadId of [cut, resumed, stopped]) {
        yield* spawnChild({
          parentThreadId: root,
          threadId,
          projectId,
          isolation: "worktree",
          kickoffBriefPath: brief,
        });
        // The kickoff landed and the server went down before its checkout was begun.
        yield* dispatch({
          ...controlMessage({
            threadId,
            id: kickoffCommandId(threadId),
            tier: "steered",
            origin: "kickoff",
            text: `Kickoff of ${threadId}`,
          }),
          dispatchMode: {
            type: "defer_start",
            workspaceStrategy: { type: "worktree", baseRef: "main", startFromOrigin: true },
          },
        });
        assert.equal((yield* projectionOf(threadId)).runs[0]?.status, "preparing");
      }
      const runIdOf = (threadId: ThreadId) =>
        Effect.map(projectionOf(threadId), (projection) => projection.runs[0]!.id);
      for (const threadId of [resumed, stopped])
        yield* dispatch({
          type: "run.interrupt",
          commandId: CommandId.make(`command:isolated-restart-stop:${threadId}`),
          threadId,
          runId: yield* runIdOf(threadId),
        });
      // Resumed as `workstream_prompt` does, its message queued behind the launch; then the server
      // went down again before the second checkout was begun.
      yield* dispatch(
        controlMessage({
          threadId: resumed,
          id: "isolated-restart-prompt",
          tier: "steered",
          origin: "orchestrator",
          text: "Carry on.",
        }),
      );
      yield* dispatch({
        type: "prepared-run.retry",
        commandId: CommandId.make("command:isolated-restart-resume"),
        threadId: resumed,
        runId: yield* runIdOf(resumed),
      });
      assert.equal((yield* projectionOf(resumed)).runs[0]?.status, "preparing");
      yield* (yield* ProviderRuntimeRecoveryService).reconcile("startup");
      // All end alike, so only a standing Stop's own record tells them apart.
      for (const threadId of [cut, resumed, stopped])
        assert.equal((yield* projectionOf(threadId)).runs[0]?.status, "interrupted");
      yield* runPass;
      for (const [threadId, queued] of [
        [cut, []],
        [resumed, ["Carry on."]],
      ] as const) {
        assert.deepEqual(
          (yield* projectionOf(threadId)).messages.map((message) => message.text),
          [`Kickoff of ${threadId}`, `Kickoff of ${threadId}`, ...queued],
        );
        yield* launched(threadId);
        assert.equal(
          yield* run((yield* shellOf(threadId)).worktreePath!, ["rev-parse", "HEAD"]),
          remoteHead,
        );
      }
      assert.lengthOf((yield* projectionOf(stopped)).runs, 1);
      assert.isNull((yield* shellOf(stopped)).worktreePath);
    }).pipe(Effect.scoped, Effect.provide(TestLayer)),
);
