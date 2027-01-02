/**
 * The four task-tree tools on the caller's active goal, via `LoomStoreV2.tasks`, published on
 * `LoomGoalBroadcast` per write. The goal's root owns the whole tree; an anchored thread reads,
 * adds, ticks, renames and rewrites only its branch; an unanchored child may read and add only.
 *
 * @module mcp/toolkits/workstream/handlers/goalTasks
 */
import { GoalTaskId, type GoalId, type IsoDateTime } from "@t3tools/contracts/baseSchemas";
import type { LoomGoalTask, LoomThreadWorkstream } from "@t3tools/contracts/orchestrationV2.loom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";

import {
  goalTaskRewriteConflicts,
  parseGoalTaskMarkdown,
  resolveGoalTaskRewrite,
  validateGoalTaskRewriteText,
  validateGoalTaskText,
} from "../../../../loom/goals/goalTaskMarkdown.ts";
import {
  type GoalTaskWrite,
  renderGoalTaskBranch,
  renderGoalTaskEcho,
  renderGoalTaskRewriteRefusal,
  renderTasks,
} from "../../../../loom/goals/goalTaskRender.ts";
import {
  composeBranchRewrite,
  findGoalTask,
  type FlatGoalTask,
  flattenGoalTasks,
  goalTaskSpine,
  isWithinGoalTaskBranch,
  resolveThreadAnchor,
} from "../../../../loom/goals/goalTaskTree.ts";
import * as LoomStore from "../../../../loom/projection/LoomStore.ts";
import { isReadOnlyCaller, type WorkstreamCaller } from "../authorisation.ts";
import type { LoomToolInput } from "../defs.ts";
import { agentToolName as t } from "../families.ts";
import { createdUuid } from "../idempotency.ts";
import { asToolError, fail, publishGoal, requireActiveGoal } from "./shared.ts";

const tasksStore = Effect.map(LoomStore.LoomStoreV2, (store) => store.tasks);

/** Moves a thread's read mark to the newest change in the tree a reply showed it. */
const markRead = Effect.fn("LoomToolkit.goalTreeMarkRead")(function* (
  threadId: LoomThreadWorkstream["threadId"],
  tasks: ReadonlyArray<LoomGoalTask>,
  deleted: ReadonlyArray<FlatGoalTask>,
) {
  const newest = [...flattenGoalTasks(tasks), ...deleted]
    .map((task) => task.updatedAt)
    .reduce<IsoDateTime | null>(
      (latest, at) => (latest === null || at > latest ? at : latest),
      null,
    );
  if (newest !== null)
    yield* asToolError(
      Effect.flatMap(LoomStore.LoomStoreV2, (store) => store.goalTreeReads.mark(threadId, newest)),
    );
});

/**
 * The write's reply, scoped to what the caller owns (the write itself is already published), and
 * the caller's read mark moved to the newest change the reply saw, its own write included.
 */
const echo = Effect.fn("LoomToolkit.goalTaskEcho")(function* (
  row: LoomThreadWorkstream,
  goalId: GoalId,
  tasks: ReadonlyArray<LoomGoalTask>,
  summary: string,
  write: GoalTaskWrite,
) {
  const store = yield* LoomStore.LoomStoreV2;
  const deleted = yield* asToolError(store.tasks.listDeleted(goalId));
  const text = renderGoalTaskEcho({
    summary,
    tasks,
    deleted,
    anchorTaskId: row.anchorTaskId,
    readAt: yield* asToolError(store.goalTreeReads.get(row.threadId)),
    write,
  });
  yield* markRead(row.threadId, tasks, deleted);
  return text;
});

export const goalTaskList = Effect.fn("LoomToolkit.goalTaskList")(function* (
  input: LoomToolInput<"goal_task_list">,
  caller: WorkstreamCaller,
) {
  const at = DateTime.formatIso(yield* DateTime.now);
  const { goal, row } = yield* requireActiveGoal(caller.threadId);
  // A consult fork calls as its target thread, which sees nothing of what the fork reads.
  if (!isReadOnlyCaller(caller.scope))
    yield* asToolError(
      Effect.flatMap(LoomStore.LoomStoreV2, (store) => store.goalTreeReads.mark(row.threadId, at)),
    );
  const anchor = input.scope === "tree" ? null : resolveThreadAnchor(goal.tasks, row.anchorTaskId);
  return anchor === null
    ? renderTasks(goal.tasks)
    : renderGoalTaskBranch(anchor, goalTaskSpine(goal.tasks, anchor.id));
});

export const goalTaskAdd = Effect.fn("LoomToolkit.goalTaskAdd")(function* (
  input: LoomToolInput<"goal_task_add">,
  caller: WorkstreamCaller,
) {
  const text = input.text.trim();
  if (text.length === 0) return yield* fail("text is required.");
  const textError = validateGoalTaskText(text);
  if (textError !== undefined) return yield* fail(textError);
  const { goal, row } = yield* requireActiveGoal(caller.threadId);
  // Lands in the caller's branch unless it says otherwise; any task of the goal
  // is a legal explicit parent, so discovered work is recorded where it belongs.
  const parentRef = input.parentTaskId?.trim();
  const parentTaskId =
    parentRef === undefined || parentRef.length === 0
      ? (resolveThreadAnchor(goal.tasks, row.anchorTaskId)?.id ?? null)
      : GoalTaskId.make(parentRef);
  const siblings =
    parentTaskId === null ? goal.tasks : (findGoalTask(goal.tasks, parentTaskId)?.children ?? null);
  if (siblings === null)
    return yield* fail(`parentTaskId "${parentRef}" is not a task in this goal.`);

  const taskId = GoalTaskId.make(
    yield* createdUuid(caller, input.clientRequestId, "goal_task_add"),
  );
  // A retried add whose task already exists writes nothing (it may have been edited since).
  const tasks =
    findGoalTask(goal.tasks, taskId) !== null
      ? goal.tasks
      : yield* asToolError(
          Effect.flatMap(tasksStore, (store) =>
            store.upsert({
              goalId: goal.id,
              id: taskId,
              parentTaskId,
              text,
              done: false,
              position: Math.max(-1, ...siblings.map((task) => task.position)) + 1,
            }),
          ),
        ).pipe(Effect.tap(() => publishGoal(goal.id)));
  return yield* echo(row, goal.id, tasks, `Added task ${taskId}: ${text}`, {
    kind: "add",
    taskId,
  });
});

export const goalTaskUpdate = Effect.fn("LoomToolkit.goalTaskUpdate")(function* (
  input: LoomToolInput<"goal_task_update">,
  caller: WorkstreamCaller,
) {
  const { goal, row } = yield* requireActiveGoal(caller.threadId);
  const taskId = GoalTaskId.make(input.taskId.trim());
  const task = findGoalTask(goal.tasks, taskId);
  if (task === null) return yield* fail(`taskId "${taskId}" is not a task in this goal.`);
  // Ticking a sibling thread's task is the misfire branch scoping prevents.
  const anchor = resolveThreadAnchor(goal.tasks, row.anchorTaskId);
  if (anchor !== null && !isWithinGoalTaskBranch(anchor, taskId))
    return yield* fail(
      `Task ${taskId} is outside the branch you own, rooted at your anchor "${anchor.text}" (${anchor.id}): only the thread that owns a task ticks or renames it. Record discovered work with ${t("goal_task_add")} instead (it lands in your branch by default; pass a parentTaskId to place it elsewhere), and say what needs doing to that task in your report, or ask its thread with ${t("consult_thread")}.`,
    );
  const text = input.text?.trim();
  if (text !== undefined && text.length === 0)
    return yield* fail("text must be a non-empty string.");
  if (text === undefined && input.done === undefined)
    return yield* fail("Provide at least one of text or done.");
  const textError = text === undefined ? undefined : validateGoalTaskText(text);
  if (textError !== undefined) return yield* fail(textError);

  const tasks = yield* asToolError(
    Effect.flatMap(tasksStore, (store) =>
      store.upsert({
        goalId: goal.id,
        id: task.id,
        parentTaskId: task.parentTaskId,
        text: text ?? task.text,
        done: input.done ?? task.done,
        position: task.position,
      }),
    ),
  );
  yield* publishGoal(goal.id);
  return yield* echo(row, goal.id, tasks, `Updated task ${taskId}.`, { kind: "update", taskId });
});

/**
 * Declarative replace: the submitted markdown IS the resulting tree (the owner's whole tree, or an
 * anchored thread's branch spliced in place), resolved before the one write. One that would undo
 * another writer's change since the caller's read is refused with the caller's scope as it stands;
 * that reply is a read, so the same markdown resubmitted is a knowing rewrite and lands.
 */
export const goalTasksRewrite = Effect.fn("LoomToolkit.goalTasksRewrite")(function* (
  input: LoomToolInput<"goal_tasks_rewrite">,
  caller: WorkstreamCaller,
) {
  const { goal, row } = yield* requireActiveGoal(caller.threadId);
  const anchor = resolveThreadAnchor(goal.tasks, row.anchorTaskId);
  if (row.parentThreadId !== null && anchor === null)
    return yield* fail(
      `Rewrites are scoped to what a thread owns: the whole tree belongs to the thread that owns the goal, and a child may rewrite only the branch it is anchored to: this thread has a parent and no anchor. Use ${t("goal_task_add")} to record discovered work (nested under the relevant parent task) and ${t("goal_task_update")} to mark your own task done; ask your orchestrator if the tree's shape needs restructuring.`,
    );
  const current = flattenGoalTasks(goal.tasks);
  const deleted = yield* asToolError(
    Effect.flatMap(tasksStore, (store) => store.listDeleted(goal.id)),
  );
  const parsed = parseGoalTaskMarkdown(
    input.markdown,
    new Set([...current, ...deleted].map((task) => task.id)),
  );
  if ("error" in parsed) return yield* fail(parsed.error);
  // Line numbers name the SUBMITTED lines, so validate before a branch is spliced in.
  const textError = validateGoalTaskRewriteText(parsed.lines, [...current, ...deleted]);
  if (textError !== undefined) return yield* fail(textError);
  const scoped =
    anchor === null
      ? parsed
      : composeBranchRewrite({ submitted: parsed.lines, tasks: goal.tasks, anchor, deleted });
  if ("error" in scoped) return yield* fail(scoped.error);

  const uuids = yield* Effect.forEach(
    scoped.lines.filter((line) => line.taskId === null),
    () => createdUuid(caller, undefined, "goal_tasks_rewrite"),
  );
  const { tasks, summary, changed, minted, touched } = resolveGoalTaskRewrite({
    lines: scoped.lines,
    current,
    mintTaskId: () => GoalTaskId.make(uuids.shift()!),
  });
  const readAt = yield* asToolError(
    Effect.flatMap(LoomStore.LoomStoreV2, (store) => store.goalTreeReads.get(row.threadId)),
  );
  const conflicts = goalTaskRewriteConflicts({ next: tasks, current, deleted, readAt });
  if (conflicts.length > 0) {
    yield* markRead(row.threadId, goal.tasks, deleted);
    return yield* fail(
      renderGoalTaskRewriteRefusal({ conflicts, next: tasks, tasks: goal.tasks, anchor, readAt }),
    );
  }
  const tree = changed
    ? yield* asToolError(
        Effect.flatMap(tasksStore, (store) => store.replaceTree(goal.id, tasks)),
      ).pipe(Effect.tap(() => publishGoal(goal.id)))
    : goal.tasks;
  return yield* echo(row, goal.id, tree, summary, { kind: "rewrite", minted, touched });
});
