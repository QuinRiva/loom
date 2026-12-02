/**
 * What this checkout's control plane sends where a change under test altered it: the human-in-child
 * notices and tools, a query thread's guard refusal, and the cross-machine reply tools and safety
 * net (each plan's §5 or §7.2). An arm before a change runs with `world.ts` from its base.
 */
import { buildHeldHandbackMessage } from "../../apps/server/src/loom/orchestration/dispatcher/wakes.ts";
import { LOOM_QUERY_FORK_ENV } from "../../apps/server/src/loom/query/queryPosture.ts";
import { repeatsReport } from "../../apps/server/src/loom/workstream/report.ts";
import {
  ENGAGED_CHILD_TOOLS,
  LINKED,
  LINKED_REPLY_TOOLS,
} from "../../apps/server/src/mcp/toolkits/workstream/families.ts";
import { queryGuardPart } from "../../apps/server/src/provider/Drivers/Pi/loomExtensionParts/queryGuard.ts";
import {
  REPORT_ADDITION_ECHO,
  REPORT_REPEAT_REFUSAL,
  renderNotifyDisposition,
  renderProjectIsMachine,
} from "../../apps/server/src/mcp/toolkits/workstream/render.ts";

export { repeatsReport };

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

/** The `linked_*` tools, all four, as a `tool_search` for them leaves them loaded. */
export const linkedTools = (): ReadonlyArray<string> => LINKED;

/** What a thread holding a message or brief from a linked machine has loaded by its session profile. */
export const linkedReplyTools = (): ReadonlyArray<string> => LINKED_REPLY_TOOLS;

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
