/**
 * Review snapshots on a real temp worktree (a nested repo and a declared, ignored artefact folder) and
 * the real orchestrator: a human message snapshots every source once, an agent or scheduled-task
 * message and a stale event none; the nested ref lands in the nested store; the cap drops the
 * oldest; archive and the quiet sweep (after the worktree is gone) delete every ref and row.
 */
// oxlint-disable effecttsgo/node-builtin-import -- the fixture repo is built with plain git and fs
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import {
  CommandId,
  MessageId,
  type OrchestrationV2DomainEvent,
  ProjectId,
  ScheduledTaskId,
  ThreadId,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as CheckpointStore from "../../checkpointing/CheckpointStore.ts";
import * as ServerConfig from "../../config.ts";
import * as ProjectStore from "../../orchestration-v2/ProjectStore.ts";
import * as ProjectService from "../../project/ProjectService.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { LOOM_REVIEW_REFS_PREFIX } from "../../vcs/loomPrivateRefs.loom.ts";
import * as VcsDriverRegistry from "../../vcs/VcsDriverRegistry.ts";
import * as VcsProcess from "../../vcs/VcsProcess.ts";
import {
  dispatch,
  LoomOrchestratorTestLayer,
  testModelSelection,
} from "../testkit/loomOrchestratorLayer.ts";
import { reactToReviewEvent } from "./ReviewSnapshotReactor.ts";
import * as ReviewSnapshotService from "./ReviewSnapshotService.ts";

const git = (cwd: string, ...args: ReadonlyArray<string>) =>
  NodeChildProcess.execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const commitAll = (cwd: string) => {
  git(cwd, "add", "-A");
  git(cwd, "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-qm", "c");
};
const reviewRefs = (cwd: string) =>
  git(cwd, "for-each-ref", "--format=%(refname)", LOOM_REVIEW_REFS_PREFIX)
    .split("\n")
    .filter((ref) => ref !== "");

/** worktree/ (repo) · worktree/workbench (nested, ignored) · worktree/.artifacts (ignored, declared) */
const makeWorktree = () => {
  const worktree = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "t3-review-snapshot-"));
  git(worktree, "init", "-q", "-b", "main");
  NodeFS.writeFileSync(NodePath.join(worktree, ".gitignore"), "workbench/\n.artifacts/\n");
  NodeFS.mkdirSync(NodePath.join(worktree, ".t3code"));
  NodeFS.writeFileSync(
    NodePath.join(worktree, ".t3code", "review.json"),
    JSON.stringify({ sources: [{ path: ".artifacts", kind: "artifact_path" }] }),
  );
  NodeFS.writeFileSync(NodePath.join(worktree, "app.ts"), "export const a = 1;\n");
  commitAll(worktree);
  const workbench = NodePath.join(worktree, "workbench");
  NodeFS.mkdirSync(workbench);
  git(workbench, "init", "-q", "-b", "main");
  NodeFS.writeFileSync(NodePath.join(workbench, "notes.md"), "# notes\n");
  commitAll(workbench);
  NodeFS.mkdirSync(NodePath.join(worktree, ".artifacts"));
  NodeFS.writeFileSync(NodePath.join(worktree, ".artifacts", "report.html"), "<p>1</p>\n");
  return { worktree, workbench };
};

const ServerConfigLayer = ServerConfig.layerTest(process.cwd(), { prefix: "t3-review-snapshot-" });
const VcsProcessLayer = VcsProcess.layer.pipe(Layer.provide(NodeServices.layer));
const GitLayers = Layer.mergeAll(
  CheckpointStore.layer.pipe(
    Layer.provide(VcsDriverRegistry.layer.pipe(Layer.provide(VcsProcessLayer))),
  ),
  GitVcsDriver.layer,
).pipe(
  Layer.provide(ServerConfigLayer),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer)),
);
const TestLayer = ReviewSnapshotService.layer.pipe(
  Layer.provideMerge(ProjectStore.layer),
  Layer.provideMerge(LoomOrchestratorTestLayer),
  Layer.provideMerge(GitLayers),
);

let counter = 0;
const createThread = Effect.fn("test.createThread")(function* (
  worktree: string,
  threadWorktreePath: string | null = worktree,
) {
  const id = ++counter;
  const projectId = ProjectId.make(`project:review-${id}`);
  const threadId = ThreadId.make(`thread:review-${id}`);
  yield* (yield* ProjectService.ProjectService).create({
    commandId: CommandId.make(`command:review-project-${id}`),
    projectId,
    title: "Review test project",
    workspaceRoot: worktree,
  });
  yield* dispatch({
    type: "thread.create",
    createdBy: "user",
    creationSource: "web",
    commandId: CommandId.make(`command:review-thread-${id}`),
    threadId,
    projectId,
    title: "Review test thread",
    modelSelection: testModelSelection,
    runtimeMode: "full-access",
    interactionMode: "default",
    branch: null,
    worktreePath: threadWorktreePath,
  });
  return threadId;
});

/** Dispatches a message and returns the `message.updated` event the reactor would see. */
const send = Effect.fn("test.send")(function* (
  threadId: ThreadId,
  name: string,
  author: { readonly createdBy: "user" | "agent"; readonly scheduledTaskId?: ScheduledTaskId } = {
    createdBy: "user",
  },
) {
  const messageId = MessageId.make(`message:${threadId}:${name}`);
  const { storedEvents } = yield* dispatch({
    type: "message.dispatch",
    commandId: CommandId.make(`command:${threadId}:${name}`),
    threadId,
    messageId,
    text: `[Slack reply from Pele] ${name}`,
    attachments: [],
    dispatchMode: { type: "queue_after_active" },
    creationSource: "web",
    ...author,
  });
  const event = storedEvents
    .map((stored) => stored.event)
    .find(
      (candidate): candidate is Extract<OrchestrationV2DomainEvent, { type: "message.updated" }> =>
        candidate.type === "message.updated" && candidate.payload.id === messageId,
    );
  assert.isDefined(event);
  return event!;
});

const react = (event: OrchestrationV2DomainEvent) => reactToReviewEvent(event);

it.layer(TestLayer)("Loom review snapshots", (it) => {
  it.effect("an ignored folder is captured only while declared, and its old rows still read", () =>
    Effect.gen(function* () {
      const snapshots = yield* ReviewSnapshotService.ReviewSnapshotService;
      const { worktree, workbench } = makeWorktree();
      const threadId = yield* createThread(worktree);
      yield* react(yield* send(threadId, "first"));

      // Undeclared, as in a project without `.t3code/review.json`: never copied into git.
      git(worktree, "rm", "-q", ".t3code/review.json");
      commitAll(worktree);
      const secret = NodePath.join(worktree, ".artifacts", "secrets.txt");
      NodeFS.writeFileSync(secret, "token=do-not-commit\n");
      yield* react(yield* send(threadId, "second"));
      const live = yield* snapshots.captureLive(threadId);
      assert.deepEqual(
        (yield* snapshots.listForThread(threadId))
          .filter((row) => row.messageId === `message:${threadId}:second`)
          .map((row) => row.sourceId)
          .toSorted(),
        ["nested:workbench", "repo"],
      );
      assert.notInclude(
        live.map((entry) => entry.source.id),
        "artifacts:.artifacts",
      );
      assert.throws(() => git(worktree, "cat-file", "-e", git(worktree, "hash-object", secret)));

      // The first message's artefact row no longer has a source, yet intervals and diffs still read.
      const { intervals } = yield* snapshots.listIntervals(threadId);
      assert.lengthOf(intervals, 2);
      for (const interval of intervals)
        yield* snapshots.diff({
          threadId,
          intervalId: interval.id,
          sourceKinds: ["repo", "nested_repo", "artifact_path"],
          ignoreWhitespace: false,
        });

      // Deletion (archive, the quiet sweep) still removes it with the rest.
      yield* snapshots.deleteForThread(threadId);
      assert.lengthOf(yield* snapshots.listForThread(threadId), 0);
      assert.deepEqual(reviewRefs(worktree), []);
      assert.deepEqual(reviewRefs(workbench), []);
    }),
  );
});
