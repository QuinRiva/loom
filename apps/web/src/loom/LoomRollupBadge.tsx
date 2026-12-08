/**
 * loom: the sub-thread rollup badge on a root's sidebar row, the one place a workstream graph shows in
 * the list: the plan count (settled / total) coloured by `workstreamBadgeTone`, with only red and amber
 * carrying `· N!`; a click opens a popover of flagged sub-threads. One rollup map per environment;
 * each row selects its root's entry and re-renders only when that entry's content changes.
 */
import { useAtomValue } from "@effect/atom-react";
import { parseScopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  attentionLabel,
  type WorkstreamBadgeTone,
  type WorkstreamRollup,
  rollupIndexOf,
  workstreamBadgeOf,
  workstreamRollupOf,
} from "@t3tools/client-runtime/state/loom/rollup";
import { workstreamIndexOf } from "@t3tools/client-runtime/state/loom/workstream";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRightIcon, NetworkIcon } from "lucide-react";
import { Atom } from "effect/reactivity";
import { type SyntheticEvent, useState } from "react";

import { Popover, PopoverPopup, PopoverTrigger } from "../components/ui/popover";
import { cn } from "../lib/utils";
import { useRightPanelStore } from "../rightPanelStore";
import { buildThreadRouteParams } from "../threadRoutes";
import { loomEnvironmentSnapshotAtom } from "../state/threads";

const EMPTY_ROLLUPS: ReadonlyMap<ThreadId, WorkstreamRollup> = new Map();

const rollupsAtom = Atom.family((environmentId: EnvironmentId) =>
  Atom.make((get) => {
    const threads = get(loomEnvironmentSnapshotAtom(environmentId))?.threads;
    if (!threads) return EMPTY_ROLLUPS;
    const byId = workstreamIndexOf(threads);
    const index = rollupIndexOf(threads);
    return new Map(
      threads
        .filter(
          (thread) =>
            thread.lineage.parentThreadId === null && index.childrenByParent.has(thread.id),
        )
        .map((root) => [root.id, workstreamRollupOf(root.id, threads, byId, index)] as const),
    );
  }).pipe(Atom.withLabel(`loom-rollups:${environmentId}`)),
);

const rollupAtom = Atom.family((threadKey: string) => {
  const ref = parseScopedThreadKey(threadKey);
  let previous: WorkstreamRollup | null = null;
  let previousKey = "null";
  return Atom.make((get) => {
    const rollup =
      ref === null ? null : (get(rollupsAtom(ref.environmentId)).get(ref.threadId) ?? null);
    const key = JSON.stringify(rollup);
    if (key !== previousKey) {
      previousKey = key;
      previous = rollup;
    }
    return previous;
  }).pipe(Atom.withLabel(`loom-rollup:${threadKey}`));
});

/**
 * Whether a root has live sub-threads still unsettled — its row then reads
 * Waiting rather than an unread Done (the agent stopped with background work
 * that will wake it). A boolean atom, so a row re-renders only when it flips.
 */
const unsettledAtom = Atom.family((threadKey: string) =>
  Atom.make((get) => {
    const plan = get(rollupAtom(threadKey))?.plan;
    return plan !== undefined && plan.total > 0 && !plan.settled;
  }).pipe(Atom.withLabel(`loom-unsettled:${threadKey}`)),
);

export const useLoomSubThreadsUnsettled = (threadKey: string) =>
  useAtomValue(unsettledAtom(threadKey));

const hasSubThreadsAtom = Atom.family((threadKey: string) =>
  Atom.make((get) => (get(rollupAtom(threadKey))?.plan.total ?? 0) > 0).pipe(
    Atom.withLabel(`loom-has-sub-threads:${threadKey}`),
  ),
);

/** Whether the row has a sub-thread pill; a boolean, so the row re-renders only when it flips. */
export const useLoomHasSubThreads = (threadKey: string) =>
  useAtomValue(hasSubThreadsAtom(threadKey));

export function LoomRollupBadge({ threadKey }: { threadKey: string }) {
  const rollup = useAtomValue(rollupAtom(threadKey));
  const navigate = useNavigate();
  const ref = parseScopedThreadKey(threadKey);
  if (rollup === null || rollup.plan.total === 0 || ref === null) return null;
  // Opening a child, or this root with its Workstream panel.
  const go = (threadId: ThreadId, panel = false) => {
    const target = scopeThreadRef(ref.environmentId, threadId);
    if (panel) useRightPanelStore.getState().open(target, "workstream");
    void navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(target) });
  };
  return (
    <LoomRollupPill
      rollup={rollup}
      dataKey={threadKey}
      onOpenThread={go}
      onOpenPanel={() => go(ref.threadId, true)}
    />
  );
}

const TONE_CLASS: Record<WorkstreamBadgeTone, string> = {
  failed: "text-error-foreground",
  needs_you: "text-warning-foreground",
  working: "text-info",
  done: "text-muted-foreground",
  waiting: "text-muted-foreground",
};

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

const PILL_CLASS_NAME =
  "inline-flex shrink-0 items-center gap-1 font-mono text-xs tabular-nums text-secondary-label";

function RollupFace({ rollup }: { rollup: WorkstreamRollup }) {
  const { tone, settled, total, flagged } = workstreamBadgeOf(rollup);
  return (
    <>
      <NetworkIcon className={cn("size-3", TONE_CLASS[tone])} aria-hidden />
      {settled}/{total}
      {flagged > 0 ? <span className={TONE_CLASS[tone]}>· {flagged}!</span> : null}
    </>
  );
}

/** The pill's face alone, inert: the row editor's preview draws it with a sample rollup. */
export function LoomRollupPreviewPill({ rollup }: { rollup: WorkstreamRollup }) {
  return (
    <span className={PILL_CLASS_NAME}>
      <RollupFace rollup={rollup} />
    </span>
  );
}

/** The pill and its popover for one rollup; `LoomRollupBadge` wires it to a row. */
export function LoomRollupPill({
  rollup,
  dataKey,
  onOpenThread,
  onOpenPanel,
}: {
  rollup: WorkstreamRollup;
  dataKey: string;
  onOpenThread: (threadId: ThreadId) => void;
  onOpenPanel: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { plan, activity, attention } = rollup;
  const { tone, settled, flagged } = workstreamBadgeOf(rollup);
  const summary = [
    plural(plan.total, "sub-thread"),
    `${settled} settled`,
    `${activity.active} running`,
    ...(plan.columns.blocked > 0 ? [`${plan.columns.blocked} blocked`] : []),
    ...(flagged > 0 ? [`${flagged} need${flagged === 1 ? "s" : ""} you`] : []),
    ...(plan.deadlocked ? ["deadlocked"] : []),
  ];
  const close = (action: () => void) => () => {
    action();
    setOpen(false);
  };
  return (
    // The row navigates on click and renames on double-click; nothing in here
    // (trigger or portalled popup, which bubbles through React) may reach it.
    <span className="contents" onClick={stop} onDoubleClick={stop} onContextMenu={stop}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          data-thread-selection-safe
          aria-label={summary.join(", ")}
          render={
            <button
              type="button"
              className={cn(
                PILL_CLASS_NAME,
                "cursor-pointer underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring",
              )}
              data-loom-rollup={dataKey}
              data-loom-rollup-tone={tone}
            />
          }
        >
          <RollupFace rollup={rollup} />
        </PopoverTrigger>
        <PopoverPopup
          side="top"
          align="end"
          width="sm"
          padding="compact"
          data-thread-selection-safe
        >
          <div className="pb-1.5 font-medium text-xs">{summary.join(" · ")}</div>
          {flagged === 0 && tone !== "failed" ? (
            <div className="pb-1.5 text-xs text-muted-foreground">Nothing needs you.</div>
          ) : null}
          {attention.nodes.length > 0 ? (
            <ul className="-mx-1.5 max-h-64 overflow-y-auto">
              {attention.nodes.map((node) => (
                <li key={node.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left hover:bg-accent"
                    onClick={close(() => onOpenThread(node.id))}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-xs text-foreground">
                        {node.title || "Untitled sub-thread"}
                      </span>
                      <span
                        className={cn(
                          "text-xs",
                          node.reason === "error"
                            ? "text-error-foreground"
                            : node.withAgents
                              ? "text-muted-foreground"
                              : "text-warning-foreground",
                        )}
                      >
                        {attentionLabel(node.reason)}
                        {node.withAgents ? " · its orchestrator is on it" : ""}
                      </span>
                    </span>
                    <ChevronRightIcon className="size-3 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="-mx-1.5 mt-1 border-border/60 border-t pt-1">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-muted-foreground text-xs hover:bg-accent hover:text-foreground"
              onClick={close(onOpenPanel)}
            >
              <span className="flex-1">Open Workstream panel</span>
              <ChevronRightIcon className="size-3 shrink-0" />
            </button>
          </div>
        </PopoverPopup>
      </Popover>
    </span>
  );
}

const stop = (event: SyntheticEvent) => event.stopPropagation();
