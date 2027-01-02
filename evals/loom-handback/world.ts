/**
 * What this checkout's control plane sends where a change under test altered it: human-in-child
 * notices and tools, query guard and cross-machine refusals, goal-tree rewrites and a root's
 * submit (plans/root-declares-finished). A base arm runs `world.ts` from its base.
 */
import { GoalTaskId, type IsoDateTime, type ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LoomGoalTask } from "@t3tools/contracts/orchestrationV2.loom";
import {
  humanStepsRefusal,
  routeWorkSubmit,
  unlistedHumanSteps,
  workSubmitRefusal,
} from "@t3tools/shared/workstreamGraph";

import {
  goalTaskRewriteConflicts,
  parseGoalTaskMarkdown,
  resolveGoalTaskRewrite,
} from "../../apps/server/src/loom/goals/goalTaskMarkdown.ts";
import { renderGoalTaskRewriteRefusal } from "../../apps/server/src/loom/goals/goalTaskRender.ts";
import { flattenGoalTasks } from "../../apps/server/src/loom/goals/goalTaskTree.ts";
import { buildHeldHandbackMessage } from "../../apps/server/src/loom/orchestration/dispatcher/wakes.ts";
import { NO_RESPONSE_BLOCK } from "../../apps/server/src/loom/prompt/prose.ts";
import { LOOM_QUERY_FORK_ENV } from "../../apps/server/src/loom/query/queryPosture.ts";
import { repeatsReport, reportResponse } from "../../apps/server/src/loom/workstream/report.ts";
import { ENGAGED_CHILD_TOOLS } from "../../apps/server/src/mcp/toolkits/workstream/families.ts";
import { queryGuardPart } from "../../apps/server/src/provider/Drivers/Pi/loomExtensionParts/queryGuard.ts";
import {
  REPORT_ADDITION_ECHO,
  REPORT_REPEAT_REFUSAL,
  renderNotifyDisposition,
  renderOutcomeSet,
  renderProjectIsMachine,
  renderSubmitOutcome,
  ROOT_REPORT_REPEAT_REFUSAL,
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

/**
 * A root's submit, as `handlers/submit.ts` answers it: `marked` when the root already marked itself
 * finished in this turn, `filed` the report on file from a mark in an earlier turn, `openSteps` what
 * this turn has already put on the human's list, which undoing a mark leaves there.
 */
export const rootSubmitResult = (
  threadId: string,
  submit: {
    readonly markdown: string;
    readonly outcome: string;
    readonly humanSteps?: ReadonlyArray<string>;
  },
  state: {
    readonly marked: boolean;
    readonly filed: string | undefined;
    readonly openSteps?: ReadonlyArray<string>;
  },
  reportPath: string,
): { readonly text: string; readonly isError: boolean } => {
  const node = {
    id: threadId as ThreadId,
    parentThreadId: null,
    outcome: state.marked ? ("done" as const) : null,
    routes: [],
    gateRounds: 0,
    pendingRework: false,
    lastOutcome: null,
  };
  const { decision } = routeWorkSubmit(node, [node], submit.outcome);
  const refusal =
    reportResponse(submit.markdown).source !== "block"
      ? NO_RESPONSE_BLOCK
      : (humanStepsRefusal(node, decision, submit.humanSteps ?? []) ??
        workSubmitRefusal(node, submit.outcome, decision, false) ??
        (state.filed !== undefined && repeatsReport(state.filed, submit.markdown)
          ? ROOT_REPORT_REPEAT_REFUSAL
          : null));
  const sent = submit.humanSteps ?? [];
  const listed = unlistedHumanSteps(sent, state.openSteps ?? []).length;
  const view = {
    decision,
    outcome: submit.outcome,
    root: true,
    humanSteps: { listed, already: sent.length - listed },
  };
  return refusal === null
    ? {
        text: `${renderSubmitOutcome(view)}\nReport: ${reportPath}`,
        isError: false,
      }
    : { text: refusal, isError: true };
};

/** A thread's outcome set, or cleared with 'none', by itself or its parent. */
export const outcomeSetResult = (threadId: string, outcome: string): string =>
  renderOutcomeSet(threadId, outcome);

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

/**
 * What `goalTasksRewrite` answers the owner's rewrite with when `tasks`, the tree as stored, holds
 * changes others made after the owner's read at `readAt` that the rewrite would undo.
 */
export const staleRewriteRefusal = (
  tasks: ReadonlyArray<LoomGoalTask>,
  readAt: IsoDateTime,
  markdown: string,
): string => {
  const current = flattenGoalTasks(tasks);
  const parsed = parseGoalTaskMarkdown(markdown, new Set(current.map((task) => task.id)));
  if ("error" in parsed) throw new Error(parsed.error);
  let minted = 0;
  const { tasks: next } = resolveGoalTaskRewrite({
    lines: parsed.lines,
    current,
    mintTaskId: () =>
      GoalTaskId.make(`7c1e0000-0000-4000-8000-${String(++minted).padStart(12, "0")}`),
  });
  return renderGoalTaskRewriteRefusal({
    conflicts: goalTaskRewriteConflicts({ next, current, deleted: [], readAt }),
    next,
    tasks,
    anchor: null,
    readAt,
  });
};
