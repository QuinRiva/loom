/**
 * The hand-off core a local `goal_handoff` and a linked machine's `loom_link_handoff` share: a goal
 * and a root in a fresh worktree, the goal set before the first message. A likely duplicate refuses
 * unless the check is skipped; a failed check proceeds, and a landed hand-off's retry skips it.
 */
import {
  type CommandId,
  type GoalId,
  type HandoffRemoteOrigin,
  type OrchestrationV2LinkOrigin,
  type Project,
  type ThreadId,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import * as GitWorkflowService from "../../git/GitWorkflowService.ts";
import { LoomToolError } from "../../mcp/toolkits/workstream/defs.ts";
import {
  asToolError,
  dispatch,
  nowIso,
  publishGoal,
} from "../../mcp/toolkits/workstream/handlers/shared.ts";
import * as ThreadLaunchService from "../../orchestration-v2/ThreadLaunchService.ts";
import * as LoomStore from "../projection/LoomStore.ts";
import { findHandoffDuplicates } from "./handoffDuplicates.ts";

const slugifyTitle = (title: string): string => {
  const slug = title.toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
  return /[a-z0-9]/.test(slug) ? slug : "goal";
};

export const handOffRoot = Effect.fn("loom.handOffRoot")(function* (input: {
  readonly project: Pick<Project, "id" | "title" | "workspaceRoot">;
  readonly goalId: GoalId;
  readonly threadId: ThreadId;
  readonly commandId: (step: string) => CommandId;
  readonly title: string;
  readonly description: string;
  readonly brief: string;
  /** The first message: the brief and whatever the caller appends to it. */
  readonly text: string;
  /** Null skips the duplicate check (`notDuplicateOf`); `exclude` adds to the new thread itself. */
  readonly duplicateCheck: {
    readonly callerThreadId: ThreadId;
    readonly exclude: ReadonlyArray<ThreadId>;
  } | null;
  readonly modes: Pick<
    ThreadLaunchService.ThreadLaunchInput,
    "modelSelection" | "runtimeMode" | "interactionMode"
  >;
  readonly sender: Pick<
    ThreadLaunchService.ThreadLaunchInitialMessage,
    "senderThreadId" | "linkedSender"
  >;
  /** A hand-off from a linked machine: that link, and the thread there that started it. */
  readonly linked?: {
    readonly linkOrigin: OrchestrationV2LinkOrigin;
    readonly origin: HandoffRemoteOrigin;
  };
}) {
  const store = yield* LoomStore.LoomStoreV2;
  const { project, goalId, threadId, commandId, title, description } = input;
  // Slugs stay unique per project (deleted goals included); a clash takes -2, -3, ….
  const goals = yield* asToolError(store.goals.listByProject(project.id, { includeDeleted: true }));
  const existing = goals.find((goal) => goal.id === goalId);

  if (existing === undefined && input.duplicateCheck !== null) {
    const duplicates = yield* findHandoffDuplicates({
      callerThreadId: input.duplicateCheck.callerThreadId,
      // A retry must not match its own thread.
      exclude: [threadId, ...input.duplicateCheck.exclude],
      projectId: project.id,
      cwd: project.workspaceRoot,
      title,
      description,
      brief: input.brief,
    });
    if (duplicates.length > 0) return { outcome: "duplicates" as const, duplicates };
  }

  const taken = new Set(goals.filter((goal) => goal.id !== goalId).map((goal) => goal.slug));
  let slug = existing?.slug ?? slugifyTitle(title);
  for (let suffix = 2; taken.has(slug); suffix += 1) slug = `${slugifyTitle(title)}-${suffix}`;
  yield* asToolError(
    store.goals.upsert({ id: goalId, projectId: project.id, slug, title, description }),
  );
  yield* publishGoal(goalId);

  yield* dispatch({
    type: "thread.create",
    commandId: commandId("create"),
    createdBy: "agent",
    creationSource: "mcp",
    threadId,
    projectId: project.id,
    title,
    ...input.modes,
    branch: null,
    worktreePath: null,
    ...(input.linked === undefined ? {} : { linkOrigin: input.linked.linkOrigin }),
  });
  yield* dispatch({
    type: "thread.goal.set",
    commandId: commandId("goal-set"),
    threadId,
    createdAt: yield* nowIso,
    goalId,
  });
  if (input.linked !== undefined)
    yield* dispatch({
      type: "thread.handoff-origin.record",
      commandId: commandId("origin"),
      threadId,
      createdAt: yield* nowIso,
      origin: input.linked.origin,
    });

  // A fresh worktree based on the project checkout's current branch, or the folder itself when the
  // project is a plain folder with nothing to check out.
  const baseRef = yield* (yield* GitWorkflowService.GitWorkflowService)
    .localStatus({ cwd: project.workspaceRoot })
    .pipe(
      Effect.map((status) => Option.fromNullishOr(status.refName)),
      Effect.orElseSucceed(() => Option.none<string>()),
    );
  const launches = yield* ThreadLaunchService.ThreadLaunchService;
  const workspaceStrategy = yield* launches.resolveClientWorkspaceStrategy({
    projectId: project.id,
    workspaceStrategy: {
      type: "worktree",
      baseRef: Option.getOrElse(baseRef, () => "HEAD"),
      startFromOrigin: true,
    },
  });
  yield* launches
    .launch({
      commandId: commandId("launch"),
      threadId,
      reuseExistingThread: true,
      projectId: project.id,
      title,
      ...input.modes,
      workspaceStrategy,
      initialMessage: { text: input.text, attachments: [], ...input.sender },
      createdBy: "agent",
      creationSource: "mcp",
    })
    .pipe(
      Effect.mapError(
        (error) =>
          new LoomToolError({
            message: `${error.message}${error.cause instanceof Error ? ` ${error.cause.message}` : ""} The goal and its thread exist; the brief was not started.`,
          }),
      ),
    );
  return { outcome: "handed-off" as const, inWorktree: workspaceStrategy.type === "worktree" };
});
