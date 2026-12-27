/**
 * What this checkout's control plane sends where a change under test altered it: the human-in-child
 * notices and tools, a query thread's guard refusal, and the cross-machine notify result and
 * safety net (each plan's §5 or §7.2), and a goal's owner's rewrite of a tree others have written to
 * (QuinRiva/loom#694). An arm before a change runs with `world.ts` from its base.
 */
import { GoalTaskId, type IsoDateTime, type LoomGoalTask } from "@t3tools/contracts";

import {
  goalTaskRewriteConflicts,
  parseGoalTaskMarkdown,
  resolveGoalTaskRewrite,
} from "../../apps/server/src/loom/goals/goalTaskMarkdown.ts";
import {
  renderGoalTaskEcho,
  renderGoalTaskRewriteRefusal,
  renderTasks,
} from "../../apps/server/src/loom/goals/goalTaskRender.ts";
import {
  buildGoalTaskTree,
  flattenGoalTasks,
} from "../../apps/server/src/loom/goals/goalTaskTree.ts";
import { buildHeldHandbackMessage } from "../../apps/server/src/loom/orchestration/dispatcher/wakes.ts";
import { LOOM_QUERY_FORK_ENV } from "../../apps/server/src/loom/query/queryPosture.ts";
import { repeatsReport } from "../../apps/server/src/loom/workstream/report.ts";
import { ENGAGED_CHILD_TOOLS } from "../../apps/server/src/mcp/toolkits/workstream/families.ts";
import { queryGuardPart } from "../../apps/server/src/provider/Drivers/Pi/loomExtensionParts/queryGuard.ts";
import {
  REPORT_ADDITION_ECHO,
  REPORT_REPEAT_REFUSAL,
  renderNotifyDisposition,
  renderProjectIsMachine,
} from "../../apps/server/src/mcp/toolkits/workstream/render.ts";

export interface HeldChild {
  readonly id: string;
  readonly role: string;
  readonly title: string;
  readonly reportPath: string;
}

/** The one notice a parent receives when a child hands finished work back held for the human. */
export const heldHandbackNotices = (child: HeldChild, report: string): ReadonlyArray<string> => [
  buildHeldHandbackMessage(child, report),
];

/** A finished child's submit after a human wrote: refused when it repeats the report, else added. */
export const finishedSubmitResult = (
  report: string,
  markdown: string,
  reportPath: string,
): { readonly text: string; readonly isError: boolean } =>
  repeatsReport(report, markdown)
    ? { text: REPORT_REPEAT_REFUSAL, isError: true }
    : { text: `${REPORT_ADDITION_ECHO}\nReport: ${reportPath}`, isError: false };

/** Tools a child's session profile makes active once a person has written to it, beyond its role's. */
export const engagedChildTools = (): ReadonlyArray<string> => ENGAGED_CHILD_TOOLS;

/** The refusal pi's query guard answers `edit` or `write` with in a query thread: the part itself, run. */
export const queryGuardRefusal = (toolName: string): string => {
  let refuse: (event: { toolName: string }) => { reason: string } | undefined = () => undefined;
  new Function("pi", "process", queryGuardPart.source)(
    { on: (_event: string, handler: typeof refuse) => (refuse = handler) },
    { env: { [LOOM_QUERY_FORK_ENV]: "1" } },
  );
  return refuse({ toolName })?.reason ?? "";
};

/** The local hand-off's refusal when its `project` names a linked machine (on-demand-tools §4). */
export const projectIsMachine = (ref: string): string => renderProjectIsMachine(ref);

/** A `linked_notify_thread` delivery to a thread on `machine` that started its next turn. */
export const linkedNotifyResult = (target: string, machine: string): string =>
  renderNotifyDisposition({
    disposition: "started",
    targetThreadId: target,
    targetTitle: target,
    machine,
  });

/** A goal's task tree when its owner rewrites it. */
export interface GoalTreeWorld {
  /** The live tree as stored, what others wrote since the owner's read included. */
  readonly tasks: ReadonlyArray<LoomGoalTask>;
  /** When the owner last read the tree. */
  readonly readAt: IsoDateTime;
  /** When it rewrites. */
  readonly at: IsoDateTime;
}

/**
 * The owner's `goal_tasks_rewrite` as `goalTasksRewrite` answers it, and the tree a
 * `goal_task_list` returns afterwards.
 */
export const goalRewrite = (
  world: GoalTreeWorld,
  markdown: string,
): { readonly reply: string; readonly tree: string } => {
  const current = flattenGoalTasks(world.tasks);
  const parsed = parseGoalTaskMarkdown(markdown, new Set(current.map((task) => task.id)));
  if ("error" in parsed) return { reply: parsed.error, tree: renderTasks(world.tasks) };
  let mintedCount = 0;
  const { tasks, summary, minted, touched } = resolveGoalTaskRewrite({
    lines: parsed.lines,
    current,
    mintTaskId: () =>
      GoalTaskId.make(`7c1e0000-0000-4000-8000-${String(++mintedCount).padStart(12, "0")}`),
  });
  const conflicts = goalTaskRewriteConflicts({
    next: tasks,
    current,
    deleted: [],
    readAt: world.readAt,
  });
  if (conflicts.length > 0)
    return {
      reply: renderGoalTaskRewriteRefusal({
        conflicts,
        next: tasks,
        tasks: world.tasks,
        anchor: null,
        readAt: world.readAt,
      }),
      tree: renderTasks(world.tasks),
    };
  const stored = new Map<string, (typeof current)[number]>(current.map((task) => [task.id, task]));
  const written = buildGoalTaskTree(
    tasks.map((task) => ({
      ...task,
      goalId: current[0]!.goalId,
      createdAt: stored.get(task.id)?.createdAt ?? world.at,
      updatedAt: touched.has(task.id) ? world.at : stored.get(task.id)!.updatedAt,
    })),
  );
  return {
    reply: renderGoalTaskEcho({
      summary,
      tasks: written,
      deleted: [],
      anchorTaskId: null,
      readAt: world.readAt,
      write: { kind: "rewrite", minted, touched },
    }),
    tree: renderTasks(written),
  };
};
