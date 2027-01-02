import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { HANDOFF_DRAFTER_ROLE } from "@t3tools/contracts/orchestrationV2.loom";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { stackedThreadToast, toastManager } from "~/components/ui/toast";
import { environmentSummaries } from "~/state/presentation";
import { loomEnvironmentSnapshotAtom } from "~/state/threads";
import { buildThreadRouteParams } from "~/threadRoutes";

import { handoffReceiptRows, type LoomTimelineRow } from "./loomTimelineRows";
import { HANDOFF_FAILURE_REASON } from "./LoomTimelineRowView";

/**
 * loom: the away-from-thread backstop for `/handoff` beside the source thread's receipt row: it
 * toasts a drafter's settlement seen this session, a failure always and a success only when the
 * source thread is off screen. The first snapshot only seeds, so a reload never replays old handoffs.
 */
export function HandoffToastCoordinator() {
  return useAtomValue(environmentSummaries.environmentIdsAtom).map((environmentId) => (
    <EnvironmentHandoffToasts key={environmentId} environmentId={environmentId} />
  ));
}

function EnvironmentHandoffToasts({ environmentId }: { environmentId: EnvironmentId }) {
  const threads = useAtomValue(loomEnvironmentSnapshotAtom(environmentId))?.threads;
  const activeThreadId = useParams({ strict: false }).threadId;
  const navigate = useNavigate();
  const previous = useRef<ReadonlyMap<string, LoomTimelineRow> | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- shows each newly settled handoff from the snapshot as an imperative toast
  useEffect(() => {
    if (!threads) return;
    const prior = previous.current ?? new Map<string, LoomTimelineRow>();
    const sources = new Set([
      ...threads.flatMap((thread) =>
        thread.workstream?.role === HANDOFF_DRAFTER_ROLE && thread.workstream.forkFromThreadId
          ? [thread.workstream.forkFromThreadId]
          : [],
      ),
      ...[...prior.values()].map((row) => row.sourceThreadId),
    ]);
    const rows = [...sources].flatMap((source) =>
      handoffReceiptRows(threads, source).filter((row) => row.drafterThreadId !== null),
    );
    previous.current = new Map(rows.map((row) => [row.id, row]));
    const open = (threadId: ThreadId) =>
      void navigate({
        to: "/$environmentId/$threadId",
        params: buildThreadRouteParams(scopeThreadRef(environmentId, threadId)),
      });
    // A drafter is live while waiting on its source's turn or drafting; it toasts once it settles.
    const live = (state: string) => state === "waiting" || state === "drafting";
    for (const row of rows) {
      const before = prior.get(row.id);
      if (before === undefined || !live(before.state) || live(row.state)) continue;
      const explanation = row.explanation ?? before.explanation;
      if (row.state === "failed") {
        toastManager.add(
          stackedThreadToast({
            type: "error",
            title: "Handoff needs you",
            // A string, so the toast offers Copy: the explanation's last on-screen copy.
            description: `${HANDOFF_FAILURE_REASON}${explanation ? ` ${explanation}` : ""}`,
            timeout: 0,
            actionProps: { children: "Open drafter", onClick: () => open(row.drafterThreadId!) },
          }),
        );
      } else if (row.sourceThreadId !== activeThreadId) {
        const [first] = row.destinations;
        toastManager.add(
          stackedThreadToast({
            type: "success",
            title: "Handed off",
            description: row.destinations
              .map((destination) => destination.title ?? "a new goal")
              .join(", "),
            ...(first
              ? { actionProps: { children: "Open", onClick: () => open(first.threadId) } }
              : {}),
          }),
        );
      }
    }
  }, [activeThreadId, environmentId, navigate, threads]);

  return null;
}
