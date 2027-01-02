/**
 * "Show me where this happened": a Workstream surface parks a one-shot anchor (a thread and an
 * instant) and opens that thread, whose timeline consumes it: it pages back until loaded, unfolds
 * the turn and tool group holding it, scrolls the row at or before that instant into view and
 * flashes it once. A dispatch anchors on the child's creation, a consult on its record.
 */
import { parseScopedThreadKey } from "@t3tools/client-runtime/environment";
import type { LegendListRef } from "@legendapp/list/react";
import type { RunId } from "@t3tools/contracts/baseSchemas";
import { type RefObject, useEffect, useRef } from "react";
import { create } from "zustand";

import type { MessagesTimelineRow } from "../components/chat/MessagesTimeline.logic";
import type { MessagesTimelineHistoryControls } from "../components/chat/MessagesTimeline";
import type { ConversationAnchor } from "@t3tools/client-runtime/state/loom/workstreamNodes";
import type { TimelineEntry } from "../session-logic";
import { isConsultToolItem } from "./consultTool";

/** Matches the citation navigator's bound on how far back a jump pages. */
const MAX_HISTORY_PAGES = 20;

export const useConversationJumpStore = create<{
  readonly request: ConversationAnchor | null;
  readonly setRequest: (request: ConversationAnchor | null) => void;
}>((set) => ({ request: null, setRequest: (request) => set({ request }) }));

const entryRunId = (entry: TimelineEntry): RunId | null =>
  (entry.kind === "message"
    ? entry.message.runId
    : entry.kind === "work"
      ? entry.entry.runId
      : entry.kind === "event"
        ? entry.projectedItem.item.runId
        : entry.kind === "html-render"
          ? entry.runId
          : null) ?? null;

/**
 * Consume a parked anchor for the timeline of `routeThreadKey`. True while one
 * is pending here, so the timeline skips restoring its remembered position.
 */
export function useConversationJump({
  rows,
  entries,
  listRef,
  routeThreadKey,
  history,
  onExpandRun,
  onExpandWorkGroup,
  onManualNavigation,
}: {
  readonly rows: ReadonlyArray<MessagesTimelineRow>;
  readonly entries: ReadonlyArray<TimelineEntry>;
  readonly listRef: RefObject<LegendListRef | null>;
  readonly routeThreadKey: string;
  readonly history: MessagesTimelineHistoryControls | undefined;
  readonly onExpandRun: (runId: RunId) => void;
  readonly onExpandWorkGroup: (groupId: string) => void;
  readonly onManualNavigation: () => void;
}): boolean {
  const request = useConversationJumpStore((store) => store.request);
  const threadId = parseScopedThreadKey(routeThreadKey)?.threadId ?? null;
  // Per request: the history cursors already paged and the turns already unfolded.
  const tried = useRef({ request, pages: new Set<string>(), opened: new Set<string>() });
  const pending = request !== null && request.threadId === threadId;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- drives the jump through history paging, run expansion and scrolling until the anchor's row is on screen
  useEffect(() => {
    // Wait for the thread's own entries: the handoff receipts splice in from the
    // shell before its history arrives, and would otherwise take the jump.
    if (request === null || request.threadId !== threadId || entries.length === 0) return;
    if (tried.current.request !== request)
      tried.current = { request, pages: new Set(), opened: new Set() };
    // loom: rows the server skipped (a long newest turn) may hold the anchor; fill gaps
    // first, as citationProcedure.ts counts them as history.
    const gap = history?.gaps?.[0];
    if (gap !== undefined && history?.onLoadGap) {
      const key = `gap:${gap.seamItemId}:${entries.length}`;
      if (!tried.current.pages.has(key) && tried.current.pages.size < MAX_HISTORY_PAGES) {
        tried.current.pages.add(key);
        void history.onLoadGap(gap.seamItemId);
        return;
      }
    }
    const { at, consult } = request;
    // A consult anchor lands on the consult card itself, not on whatever row
    // ran alongside it, and pages back until that card is loaded.
    const atOrBefore = (entry: TimelineEntry | MessagesTimelineRow) =>
      entry.createdAt !== null && entry.createdAt <= at;
    const isTarget = (entry: TimelineEntry | MessagesTimelineRow) =>
      atOrBefore(entry) &&
      (!consult || (entry.kind === "event" && isConsultToolItem(entry.projectedItem.item)));
    const target = entries.findLast(isTarget);
    if (target === undefined && history?.hasMoreHistory) {
      if (history.loading) return;
      const cursor = entries[0]?.id ?? "";
      if (!tried.current.pages.has(cursor) && tried.current.pages.size < MAX_HISTORY_PAGES) {
        tried.current.pages.add(cursor);
        history.onLoadEarlier();
        return;
      }
    }
    const landing = target ?? entries.findLast(atOrBefore);
    const runId = landing === undefined ? null : entryRunId(landing);
    const targetIndex = rows.findLastIndex(isTarget);
    // A consult card never folds into its turn, so a shown one needs no unfold.
    if (
      !(consult && targetIndex >= 0) &&
      runId !== null &&
      !tried.current.opened.has(runId) &&
      rows.some((row) => row.kind === "turn-fold" && row.runId === runId && !row.expanded)
    ) {
      tried.current.opened.add(runId);
      onExpandRun(runId);
      return;
    }
    const index = Math.max(0, targetIndex >= 0 ? targetIndex : rows.findLastIndex(atOrBefore));
    const row = rows[index]!;
    // A collapsed tool group opens, so the very call shows.
    if (row.kind === "work-toggle" && !row.expanded && !tried.current.opened.has(row.groupId)) {
      tried.current.opened.add(row.groupId);
      onExpandWorkGroup(row.groupId);
      return;
    }
    // Stop live-follow first, then scroll two frames later: the timeline must
    // have re-rendered without pinning to the end, or it snaps straight back.
    onManualNavigation();
    let frame = window.requestAnimationFrame(() => {
      frame = window.requestAnimationFrame(() => {
        useConversationJumpStore.getState().setRequest(null);
        void Promise.resolve(
          listRef.current?.scrollToIndex({ index, animated: false, viewPosition: 0.3 }),
        ).then(() => {
          // One-shot fade, not a looping animation: the row the jump landed on
          // has to stand out in a wall of transcript.
          listRef.current
            ?.getScrollableNode()
            ?.querySelector(`[data-timeline-row-id="${CSS.escape(row.id)}"]`)
            ?.animate(
              [
                { backgroundColor: "color-mix(in srgb, var(--color-info) 22%, transparent)" },
                { backgroundColor: "transparent" },
              ],
              { duration: 1400, easing: "ease-out" },
            );
        });
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    entries,
    history,
    listRef,
    onExpandRun,
    onExpandWorkGroup,
    onManualNavigation,
    request,
    rows,
    threadId,
  ]);

  return pending;
}
