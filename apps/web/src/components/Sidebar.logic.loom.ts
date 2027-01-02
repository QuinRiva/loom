// loom: Loom's sidebar helpers, kept apart from upstream's Sidebar.logic.ts.
import {
  attentionLabel,
  type WorkstreamAttentionReason,
} from "@t3tools/client-runtime/state/loom/rollup";
import {
  hostedThreadIds,
  hostRowOf,
  isSubRow,
  isTopLevelRow,
  presentationParentsOf,
} from "@t3tools/client-runtime/state/loom/sideThread";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { sideThreadOf } from "@t3tools/contracts/orchestrationV2.loom";

import type { SidebarThreadSummary } from "../types";

type SidebarShell = Pick<SidebarThreadSummary, "archivedAt" | "source">;

/** Upstream's status glyph for each Loom flag (DL-4035): one mapping with the phone's. */
const LOOM_TOP_STATUS_ICONS = {
  needs_guidance: "action",
  awaiting_acceptance: "action",
  "brief-needed": "action",
  error: "failed",
  awaiting_orchestrator: "waiting",
} as const satisfies Record<WorkstreamAttentionReason, string>;

/** The row's top-status override for a Loom attention reason (theme tokens only). */
export function loomTopStatus(reason: WorkstreamAttentionReason) {
  return {
    label: attentionLabel(reason),
    icon: LOOM_TOP_STATUS_ICONS[reason],
    className: reason === "error" ? "text-error-foreground" : "text-warning-foreground",
  };
}

const liveParents = (threads: readonly SidebarShell[]) =>
  presentationParentsOf(
    threads.filter((thread) => thread.archivedAt === null).map((thread) => thread.source),
  );

/** The live threads whose host row is live: a side thread anchored on one nests as a sub-row. */
const sidebarHostedThreadIds = (threads: readonly SidebarShell[]) =>
  hostedThreadIds(liveParents(threads));

/** Threads that take a sidebar row: a side thread nests under its live host instead (isTopLevelRow). */
export const sidebarTopLevelThreads = <T extends SidebarShell>(threads: readonly T[]): T[] => {
  const hosted = sidebarHostedThreadIds(threads);
  return threads.filter((thread) => isTopLevelRow(thread.source, hosted));
};

/** The host row's thread for a route thread shown as a side-thread sub-row, else the thread itself. */
export function sidebarHostRowThreadId(
  threadId: ThreadId,
  environmentId: EnvironmentId,
  threads: readonly (SidebarShell & Pick<SidebarThreadSummary, "id" | "environmentId">)[],
): ThreadId {
  const route = threads.find(
    (thread) => thread.id === threadId && thread.environmentId === environmentId,
  );
  if (route === undefined || sideThreadOf(route.source.workstream) === null) return threadId;
  const parents = liveParents(threads.filter((thread) => thread.environmentId === environmentId));
  return isSubRow(route.source, hostedThreadIds(parents)) ? hostRowOf(threadId, parents) : threadId;
}
