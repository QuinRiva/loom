/**
 * Server-side rendering of the text Loom's tools return, from the V2 shell's `workstream` sidecar
 * fields. Pure; a node's status is derived the way the board derives its column.
 *
 * @module mcp/toolkits/workstream/render
 */
import type { GoalTaskId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import type {
  LoomThreadShellFields,
  WorkOutcomeDecision,
} from "@t3tools/contracts/orchestrationV2.loom";
import type { PeerLinkName } from "@t3tools/contracts/peerLink";
import type { OrchestrationThreadSearchMatch } from "@t3tools/contracts/threadSearch";
import * as DateTime from "effect/DateTime";
import { formatThreadLink } from "@t3tools/shared/threadLinks";
import { dependenciesSatisfied } from "@t3tools/shared/workstreamStart.loom";

import { formatWakeTimestamp } from "../../../loom/orchestration/dispatcher/wakes.ts";
import { agentToolName as t } from "./families.ts";

/** Suffix any warnings onto a confirmation line, one `Warning: …` per line. */
export const appendWarnings = (text: string, warnings: ReadonlyArray<string> = []): string =>
  warnings.length === 0
    ? text
    : [text, ...warnings.map((warning) => `Warning: ${warning}`)].join("\n");

// Isolated children: what the `isolation` parameter leaves out, told once when it applies.

export const ISOLATED_SPAWN_RESULT = ` It works in its own checkout and branch, made at launch from the remote's main branch, so nothing committed or uncommitted here is in it. Its work reaches you only as commits on that branch and nothing merges them here: its brief should say whether it opens a pull request or leaves the branch for you. A gate on it, and children it spawns, work in its checkout. Any other sibling, a shipper included, stays in this checkout and cannot check out that branch while the child's checkout holds it, so a pull request from it is the child's to open. ${t("workstream_list")} shows the checkout and branch.`;

export const isolatedScaffoldResult = (keys: ReadonlyArray<string>) =>
  ` Nodes ${keys.join(", ")} each work in their own checkout and branch, made at launch from the remote's main branch, so nothing committed or uncommitted here is in them. Their work reaches you only as commits on those branches and nothing merges them here: each brief should say whether the node opens a pull request or leaves its branch for you. A gate on such a node works in its checkout. Any other node, a shipper included, stays in this checkout and cannot check out those branches while their checkouts hold them, so a pull request from one is that node's to open.`;

// mcp__t3-code__workstream_list

/** What the list reads from one thread: the V2 shell joined with its sidecar fields. */
export type WorkstreamListThread = Pick<
  OrchestrationV2ThreadShell,
  | "id"
  | "title"
  | "updatedAt"
  | "latestVisibleMessage"
  | "pendingRuntimeRequest"
  | "branch"
  | "worktreePath"
> & { readonly workstream: LoomThreadShellFields };

export interface WorkstreamListView {
  readonly callerId: ThreadId;
  /** The caller's whole tree, archived threads included. */
  readonly threads: ReadonlyArray<WorkstreamListThread>;
  /** `full` adds purpose, anchor and session lines, and the live-thread lines on finished ones. */
  readonly detail?: "full";
  readonly sessionPaths?: ReadonlyMap<ThreadId, string>;
  /** Live text of each anchor task; an anchor missing here was deleted. */
  readonly anchorTexts?: ReadonlyMap<GoalTaskId, string>;
  /** Threads whose recorded checkout folder is gone (an isolated child's, released at finish). */
  readonly missingCheckouts?: ReadonlySet<ThreadId>;
}

/** Whether `thread` works somewhere other than the caller: its own checkout, made or still to come. */
export const checkoutDiffers = (
  thread: Pick<WorkstreamListThread, "worktreePath" | "workstream">,
  caller: Pick<WorkstreamListThread, "worktreePath"> | undefined,
) =>
  caller !== undefined &&
  (thread.worktreePath === null
    ? thread.workstream.isolation !== null
    : thread.worktreePath !== caller.worktreePath);

const checkoutLine = (thread: WorkstreamListThread, missing: boolean) =>
  thread.worktreePath === null
    ? "checkout: its own, made at launch"
    : missing && thread.branch !== null
      ? `checkout: removed after it finished, branch ${thread.branch} kept; your next prompt to it makes the checkout again`
      : `checkout: ${thread.worktreePath}${thread.branch === null ? "" : ` on ${thread.branch}`}`;

type StatusNode = LoomThreadShellFields & { readonly id: ThreadId };

/**
 * The board column as a word: the outcome when terminal, else held, started
 * (in_progress), waiting on a sibling (blocked), waiting for its brief
 * (needs_brief) or ready.
 */
const workstreamStatus = (node: StatusNode, byId: ReadonlyMap<ThreadId, StatusNode>): string =>
  node.outcome ??
  (node.held
    ? "held"
    : node.kickoffAt !== null
      ? "in_progress"
      : !dependenciesSatisfied(node, byId)
        ? "blocked"
        : node.parentThreadId !== null && node.kickoffBriefPath === null
          ? "needs_brief"
          : "ready");

/** Stored attention plus the pending-request reasons the shell derives (seam 9). */
const attentionOf = (thread: WorkstreamListThread): ReadonlyArray<string> => [
  ...thread.workstream.attention,
  ...(thread.pendingRuntimeRequest === null
    ? []
    : [
        thread.pendingRuntimeRequest.kind === "user_input" ? "awaiting_input" : "awaiting_approval",
      ]),
];

const firstLine = (text: string) => {
  const line = text.trim().split("\n", 1)[0] ?? "";
  return line.length > 160 ? `${line.slice(0, 160)}…` : line;
};

/**
 * The whole workstream as indented text: the lineage tree with each node's
 * status and attention, then its report and, while it is live, its last
 * activity and waits-on. `full` adds purpose, anchor and session, and keeps the
 * live-thread lines on finished threads.
 */
export const renderWorkstreamList = (view: WorkstreamListView): string => {
  const nodes = view.threads.map((thread) => ({ ...thread.workstream, id: thread.id }));
  const byId = new Map(nodes.map((node) => [node.id, node] as const));
  const parentOf = (thread: WorkstreamListThread) => {
    const parent = thread.workstream.parentThreadId;
    return parent !== null && byId.has(parent) ? parent : null;
  };
  const children = Map.groupBy(view.threads, parentOf);
  const lines = [
    `Workstream: ${view.threads.length} thread(s). Indentation shows lineage (parent above its children).`,
  ];
  const full = view.detail === "full";
  const caller = view.threads.find((thread) => thread.id === view.callerId);
  const emit = (thread: WorkstreamListThread, depth: number): void => {
    const ws = thread.workstream;
    const pad = "  ".repeat(depth);
    const attention = attentionOf(thread);
    lines.push(
      `${pad}- ${thread.id}${thread.id === view.callerId ? " (you)" : ""} [${ws.role ?? "thread"}] "${thread.title || "(untitled)"}"` +
        (ws.graphKey ? ` key=${ws.graphKey}` : "") +
        ` status=${workstreamStatus(byId.get(thread.id)!, byId)}` +
        (attention.length > 0 ? ` attention=${attention.join("+")}` : ""),
    );
    if (thread.id !== view.callerId && checkoutDiffers(thread, caller))
      lines.push(
        `${pad}    ${checkoutLine(thread, view.missingCheckouts?.has(thread.id) === true)}`,
      );
    const live = full || ws.outcome === null;
    if (full && ws.purpose) lines.push(`${pad}    purpose: ${ws.purpose}`);
    if (full && ws.anchorTaskId) {
      const text = view.anchorTexts?.get(ws.anchorTaskId);
      lines.push(
        `${pad}    anchor: ${ws.anchorTaskId}` +
          (text === undefined ? " (task no longer in the tree)" : ` "${text}"`),
      );
    }
    if (live) {
      const preview = thread.latestVisibleMessage
        ? firstLine(thread.latestVisibleMessage.text)
        : "";
      lines.push(
        `${pad}    last-activity: ${formatWakeTimestamp(DateTime.formatIso(thread.updatedAt))}${preview ? `, ${preview}` : ""}`,
      );
    }
    if (ws.reportPath)
      lines.push(
        `${pad}    report: ${ws.reportPath}` +
          (ws.lastOutcome?.synthesised === true ? " (went quiet; report synthesised)" : ""),
      );
    const sessionPath = full ? view.sessionPaths?.get(thread.id) : undefined;
    if (sessionPath) lines.push(`${pad}    session: ${sessionPath}`);
    const deps = live ? ws.blockedBy.filter((id) => byId.has(id)) : [];
    if (deps.length > 0) lines.push(`${pad}    waits-on: ${deps.join(", ")}`);
    for (const child of children.get(thread.id) ?? []) emit(child, depth + 1);
  };
  for (const root of children.get(null) ?? []) emit(root, 0);
  return lines.join("\n");
};

// mcp__t3-code__workstream_submit echo

export interface SubmitOutcomeView {
  readonly decision: WorkOutcomeDecision;
  readonly outcome: string;
  /** The caller has no parent: a completion marks it finished for the human. */
  readonly root?: boolean;
  readonly round?: number;
  /** For a `loop`: rework (a reviewer's verdict to the coder) or reverify (the coder back). */
  readonly leg?: "rework" | "reverify";
  /** The gate's loop targets, in gate order, and the ones a rework verdict reopened. */
  readonly siblings?: ReadonlyArray<ThreadId>;
  readonly reopened?: ReadonlyArray<ThreadId>;
  /** A root's `humanSteps`: how many it put on the human's list, and how many were open there already. */
  readonly humanSteps?: { readonly listed: number; readonly already: number };
}

const list = (ids: ReadonlyArray<ThreadId>) => ids.map((id) => `\`${id}\``).join(", ");

/** A finished thread's submit after a human wrote to it: appended to its report, routed nowhere. */
export const REPORT_ADDITION_ECHO =
  "Added to your report as a dated section. You stay finished, nothing is routed, and your parent is not told. If this changes something your parent relied on or would act on, tell it once with `mcp__t3-code__notify_thread`, quoting the human; a clarification or a tidied report needs no message.";

/** A finished child's submit that resends the report on file (`repeatsReport`): nothing is written. */
export const REPORT_REPEAT_REFUSAL =
  "Not recorded: this repeats the report already on file. A finished thread's submit is added beneath that report as a dated section, so sending the report again would put it there twice. Send only what is new or changed since you finished.";

/** A root marking itself finished again by resending the report on file: nothing is written. */
export const ROOT_REPORT_REPEAT_REFUSAL =
  "Not recorded, and this thread is not marked finished again: the report repeats the one already on file, and a later submit is added beneath that one as a dated section. Submit again with only what is new since you last marked it.";

/** A root's completing submit while pi holds a message for the turn in progress: nothing is written. */
export const SUBMIT_REFUSED_WHILE_UNREAD =
  "Not marked finished: a message reached this thread while you were finishing, and you have not read it yet. It is delivered next. Read it, then decide again whether the work is finished.";

/** A held hand-back repeated in a turn the human wrote in: the report file is refreshed, nothing is routed. */
export const HELD_AGAIN_ECHO =
  "Report updated. You are still held `awaiting_acceptance`, and your parent is not told of this round. When the human approves here, complete with a plain submit whose report quotes what they changed.";

/** `workstream_set_outcome`'s result, before its warnings. */
export const renderOutcomeSet = (threadId: string, outcome: string): string =>
  outcome === "none"
    ? `Reopened Workstream thread ${threadId}: its outcome is cleared.`
    : `Set Workstream thread ${threadId} outcome to ${outcome}.`;

/** A root's completion: what is now on the human's list, and what still decides when it leaves theirs. */
const renderRootFinished = ({ listed, already }: { listed: number; already: number }): string => {
  const steps = (count: number, is: string, are: string) =>
    count === 1 ? `1 step ${is}` : `${count} steps ${are}`;
  const read = "They read that reply, not this report, so give the result there in full";
  const holds = "unless an open pull request or an unfinished sub-thread still holds it.";
  if (listed + already === 0)
    return `Marked finished and report recorded; nothing was put on the human's list of steps. The thread leaves their active list once they have read your reply, ${holds} ${read}.`;
  const onList =
    listed === 0
      ? `${steps(already, "was", "were")} already on the human's list of steps`
      : `${steps(listed, "is", "are")} now on the human's list of steps${
          already === 0 ? "" : ` and ${already} ${already === 1 ? "was" : "were"} already there`
        }`;
  return `Marked finished and report recorded; ${onList}, where ${listed + already === 1 ? "it stays" : "they stay"} after this thread leaves their active list. It leaves once they have read your reply, ${holds} ${read} and name each step.`;
};

/** The routing echo: what the submit did and whether the caller is done. */
export const renderSubmitOutcome = (view: SubmitOutcomeView): string => {
  const withOutcome = `Work submitted with outcome '${view.outcome}'`;
  const siblings = view.siblings ?? [];
  const reopened = view.reopened ?? [];
  const untouched = siblings.filter((id) => !reopened.includes(id));
  switch (view.decision) {
    case "terminal":
      return view.root === true
        ? renderRootFinished(view.humanSteps ?? { listed: 0, already: 0 })
        : "Work submitted: report recorded, outcome done (dependents released).";
    case "attention":
      return view.outcome === "awaiting_acceptance"
        ? "Work submitted: report recorded and you are held `awaiting_acceptance`: not done, and nothing that waits on you starts. Your parent has been told once and points the human here. The human corrects and approves in this thread: reply to them here and stay held until they approve, then complete with a plain submit whose report quotes what they changed. That report replaces this one and is how your parent learns of their corrections; it needs nothing from you before then. If your parent sends you back to fix something, hand back held again the same way."
        : "Work submitted: report recorded and needs_guidance raised: a human has been flagged; you are not done.";
    case "resolve":
      return siblings.length > 1
        ? `${withOutcome}: the review gate RESOLVED: you and every sibling it covers that was still open are done (dependents released).`
        : `${withOutcome}: the review gate RESOLVED: you and your gate counterpart are both done (dependents released).`;
    case "loop":
      return view.leg === "reverify"
        ? `Work submitted: routed to the reviewer for re-verification (round ${view.round}): you are NOT done yet; the control plane resumes you if further rework is needed.`
        : siblings.length > 1
          ? `${withOutcome}: findings routed to ${list(reopened)} for rework (round ${view.round})${untouched.length > 0 ? `; not reopened: ${list(untouched)}` : ""}: you are NOT done; you will be resumed to re-verify once ${reopened.length === 1 ? "it has" : "all of them have"} resubmitted.`
          : `${withOutcome}: findings routed to the coder for rework (round ${view.round}): you are NOT done; you will be resumed to re-verify the rework.`;
    case "cap-breach":
      return `${withOutcome}: the review gate's round cap is exhausted, so you YIELDED to your parent orchestrator: you are NOT done; it decides what happens next.`;
    case "yield":
      return `${withOutcome}: no route matched, so you YIELDED to your parent orchestrator: you are NOT done; it will be woken with your report and decides what happens next.`;
  }
};

// mcp__t3-code__consult_thread / mcp__t3-code__notify_thread

export interface ThreadCandidate {
  readonly threadId: string;
  readonly title?: string | null;
  readonly role?: string | null;
  readonly status?: string | null;
  readonly worktreePath?: string | null;
}

/** `machine`: the candidates are on that linked machine, which the follow-up call must name again. */
const renderThreadCandidates = (
  candidates: ReadonlyArray<ThreadCandidate>,
  tool: string,
  machine?: string,
) =>
  candidates.length === 0
    ? "No matching thread was found."
    : [
        `Multiple threads${machine === undefined ? "" : ` on ${machine}`} match that name. Confirm which one with whoever named it (your parent, via ${t("consult_thread")}, if the name came from your brief), then call ${t(machine === undefined ? tool : `linked_${tool}`)} again with its threadId${machine === undefined ? "" : ` and environment: "${machine}"`}:`,
        ...candidates.map(
          (candidate) =>
            `- ${candidate.title ?? "(untitled)"}: ${candidate.role ?? "thread"}, ${candidate.status ?? "unknown"}` +
            (candidate.worktreePath ? ` [${candidate.worktreePath}]` : "") +
            ` (threadId: ${candidate.threadId})`,
        ),
      ].join("\n");

export const renderConsultCandidates = (
  candidates: ReadonlyArray<ThreadCandidate>,
  machine?: string,
) => renderThreadCandidates(candidates, "consult_thread", machine);

export const renderNotifyCandidates = (
  candidates: ReadonlyArray<ThreadCandidate>,
  machine?: string,
) => renderThreadCandidates(candidates, "notify_thread", machine);

/**
 * The load step ending every text that names a `linked_*` tool its reader may not hold, other than
 * the tool whose result it is: that query with that limit loads exactly the four (linkedFamily.test.ts).
 */
export const loadLinkedTools = (subject: "it" | "they") =>
  `if ${subject === "it" ? "it is" : "they are"} not among your tools, call tool_search with query "linked machine" and limit 4 first.`;

/** A local hand-off whose `project` names a linked machine rather than a project here. */
export const renderProjectIsMachine = (ref: string) =>
  `'${ref}' is a linked machine, not a project on this one. To start the goal there, call ${t("linked_goal_handoff")} with environment: "${ref}" and the same title, brief and description; ${loadLinkedTools("it")}`;

/** A notify message over the cap: a recipient on another machine cannot open a path on this one. */
export const renderNotifyTooLong = (maxChars: number, remote: boolean) =>
  remote
    ? `message must be at most ${maxChars} characters, and the recipient on another machine cannot read this machine's files: send what it needs to act on, not the whole content.`
    : `message must be at most ${maxChars} characters; reference bulk content by absolute path instead of pasting it inline.`;

/**
 * What a mcp__t3-code__notify_thread delivery did (steer-or-start): `started` an idle
 * target's turn, `steered` into its running turn, or `queued` behind a turn
 * that cannot take a steer yet. Never claims the recipient acted.
 */
export const renderNotifyDisposition = (input: {
  readonly disposition: "started" | "steered" | "queued";
  readonly targetThreadId: string;
  readonly targetTitle: string;
  /** The linked machine the target is on; absent, this one. */
  readonly machine?: string;
}): string => {
  const target =
    input.machine === undefined
      ? `thread «${input.targetTitle}» (${input.targetThreadId})`
      : `thread «${input.targetTitle}» on ${input.machine}`;
  const noReply = `No reply arrives through ${t(input.machine === undefined ? "notify_thread" : "linked_notify_thread")}.`;
  switch (input.disposition) {
    case "started":
      return `Notification delivered to ${target}: its next turn is starting with it. ${noReply}`;
    case "steered":
      return `Notification steered into ${target}'s running turn. ${noReply}`;
    case "queued":
      return `Notification queued for ${target}: it is delivered when its current turn can take it. ${noReply}`;
  }
};

/**
 * The recipient's relationship to the sender. Consult and notify are global,
 * so the sender may be the target's parent, its child, or unrelated; the
 * framing states which rather than asserting a neutral peer.
 */
export const relationshipLabel = (input: {
  readonly senderThreadId: string;
  readonly senderParentThreadId: string | null;
  readonly targetThreadId: string;
  readonly targetParentThreadId: string | null;
}) =>
  input.targetParentThreadId === input.senderThreadId
    ? "your parent orchestrator"
    : input.senderParentThreadId === input.targetThreadId
      ? "one of your sub-threads"
      : "no parent/child relationship to you";

/** Who is acting, as the consulted fork or the notified thread reads it. */
export const describeSender = (input: {
  readonly title: string;
  readonly role: string | null;
  readonly threadId: string;
  readonly relationship: string;
}) =>
  `thread «${input.title}» (${input.role ?? "thread"}, ${input.threadId}; ${input.relationship})`;

/**
 * The mcp__t3-code__notify_thread wrapper landed in the recipient's transcript, fixed at record time.
 * `from`: the sender is on that linked machine, which this one may hold no link back to.
 */
export const composeNotifyFramedText = (
  sender: string,
  senderThreadId: string,
  message: string,
  from?: { readonly machine: string; readonly linkedBack: boolean },
) =>
  `Notification from ${sender}${from === undefined ? "" : ` on ${from.machine}`}, sent via ${t(from === undefined ? "notify_thread" : "linked_notify_thread")}:\n\n${message}\n\n` +
  "No reply is owed. If this needs no action from you, absorb it and continue your work. " +
  (from === undefined
    ? `If the sender asked for something back, reply with ${t("notify_thread")} (threadId: ${senderThreadId}).`
    : `${
        from.linkedBack
          ? `If the sender asked for something back, reply with ${t("linked_notify_thread")} (environment: "${from.machine}", threadId: ${senderThreadId}); ${loadLinkedTools("it")}`
          : "This machine has no link back to it, so you cannot reply."
      } Files it names are on that machine, not this one.`);

// mcp__t3-code__thread_search

export interface ThreadSearchRow {
  readonly match: OrchestrationThreadSearchMatch;
  readonly goalTitle: string | null;
  readonly reportPath: string | null;
}

/** One hit; `name` is how its root is shown: a title here, a link naming the machine there. */
const searchHit = (
  index: number,
  { match, goalTitle, reportPath }: ThreadSearchRow,
  name: string,
): string =>
  [
    `${index + 1}. ${name} (${match.threadId}) project ${match.projectId}, updated ${match.updatedAt}` +
      (match.archivedAt === null ? "" : `, archived ${match.archivedAt}`),
    ...(goalTitle === null ? [] : [`   goal: «${goalTitle}»`]),
    `   matched ${match.source}` +
      (match.matchedThreadId === null
        ? ""
        : ` of sub-thread «${match.matchedThreadTitle ?? "(untitled)"}» (${match.matchedThreadId})`) +
      `: ${match.snippet}`,
    ...(reportPath === null ? [] : [`   report: ${reportPath}`]),
  ].join("\n");

export const renderThreadSearch = (query: string, rows: ReadonlyArray<ThreadSearchRow>): string =>
  rows.length === 0
    ? `No thread matches "${query}".`
    : [
        `${rows.length} root thread(s) match "${query}", best first:`,
        ...rows.map((row, index) => searchHit(index, row, `«${row.match.title}»`)),
      ].join("\n");

/** A linked machine's hits: each root a link naming that machine, and no report paths. */
export const renderLinkedThreadSearch = (
  machine: PeerLinkName,
  query: string,
  rows: ReadonlyArray<Omit<ThreadSearchRow, "reportPath">>,
): string =>
  [
    `${rows.length} root thread(s) on ${machine.label} match "${query}", best first. Their reports are files on ${machine.label}; ask a thread with ${t("linked_consult_thread")} (environment: "${machine.label}") instead of reading them; ${loadLinkedTools("it")}`,
    ...rows.map((row, index) =>
      searchHit(
        index,
        { ...row, reportPath: null },
        formatThreadLink(
          { environmentId: machine.environmentId, threadId: row.match.threadId },
          row.match.title,
        ),
      ),
    ),
  ].join("\n");

// mcp__t3-code__goal_handoff

/** A likely duplicate's refusal; `machine`: the open threads are on that linked machine. */
export const renderHandoffDuplicates = (
  duplicates: ReadonlyArray<{
    readonly threadId: string;
    readonly title: string;
    readonly goalTitle: string | null;
    readonly reason: string;
  }>,
  machine?: string,
) => {
  const ids = duplicates.map((match) => `"${match.threadId}"`).join(", ");
  return [
    "Not handed off: this looks like work an open thread is already doing.",
    ...duplicates.map(
      (match) =>
        `- "${match.title}"${machine === undefined ? "" : ` on ${machine}`} (thread ${match.threadId}${match.goalTitle === null ? "" : `, goal "${match.goalTitle}"`}): ${match.reason}`,
    ),
    machine === undefined
      ? `Nothing was created. If it is the same work, ${t("consult_thread")} or ${t("notify_thread")} that thread instead. If your work is genuinely distinct, call ${t("goal_handoff")} again with the same arguments plus notDuplicateOf: [${ids}].`
      : `Nothing was created. If it is the same work, ${t("linked_consult_thread")} or ${t("linked_notify_thread")} that thread with environment: "${machine}" instead; ${loadLinkedTools("they")} If your work is genuinely distinct, call ${t("linked_goal_handoff")} again with the same arguments plus notDuplicateOf: [${ids}].`,
  ].join("\n");
};

/** What the sending agent reads back once a linked machine has taken its hand-off. */
export const renderLinkedHandoff = (
  machine: PeerLinkName,
  handedOff: {
    readonly goalId: string;
    readonly threadId: ThreadId;
    readonly title: string;
    readonly projectTitle: string;
  },
) =>
  `Handed off new goal ${handedOff.goalId} (${handedOff.title}) to ${machine.label}, in its project '${handedOff.projectTitle}': its root session ${formatThreadLink({ environmentId: machine.environmentId, threadId: handedOff.threadId }, handedOff.title)} is starting on your brief there. To message or ask it, call ${t("linked_notify_thread")} or ${t("linked_consult_thread")} with environment: "${machine.label}" and threadId ${handedOff.threadId}; ${loadLinkedTools("they")}`;

/**
 * No single project on the linked machine matched: the one `project` named, else the one holding
 * this project's repository (`repositoryKey`; none when this project has no repository).
 */
export const renderLinkedHandoffNoProject = (input: {
  readonly machine: string;
  readonly project: string | undefined;
  readonly repositoryKey: string | undefined;
  readonly ambiguous: boolean;
  readonly projects: ReadonlyArray<string>;
}) => {
  const titles = input.projects.map((title) => `'${title}'`).join(", ");
  return input.project !== undefined
    ? input.ambiguous
      ? `Several projects on ${input.machine} are called '${input.project}'. Its projects: ${titles}.`
      : `No project on ${input.machine} is called '${input.project}'. Its projects: ${titles}.`
    : input.repositoryKey === undefined
      ? `This project has no repository to match on ${input.machine}. Pass \`project\` as one of: ${titles}.`
      : input.ambiguous
        ? `Several projects on ${input.machine} hold this project's repository (${input.repositoryKey}). Pass \`project\` as one of: ${titles}.`
        : `No project on ${input.machine} holds this project's repository (${input.repositoryKey}). Pass \`project\` as one of: ${titles}.`;
};

/**
 * The footer the receiving machine appends to a brief handed off from `machine`, as this machine
 * calls it; with no link back there, the new root cannot reach its sender.
 */
export const composeLinkedHandoffFooter = (input: {
  readonly senderTitle: string;
  readonly senderThreadId: string;
  readonly machine: string;
  readonly linkedBack: boolean;
}) =>
  `---\nHanded off from thread «${input.senderTitle}» (${input.senderThreadId}) on ${input.machine}. ` +
  (input.linkedBack
    ? `To message or ask it, call ${t("linked_notify_thread")} or ${t("linked_consult_thread")} with environment: "${input.machine}" and threadId: "${input.senderThreadId}"; ${loadLinkedTools("they")}`
    : "This machine has no link back to it, so you cannot message or ask it.") +
  " Files it names are on that machine, not this one.";
