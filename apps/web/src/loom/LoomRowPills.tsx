/**
 * loom: the sub-thread and goal-task pills as two items of the sidebar row layout (#635). Each is
 * null when the thread has none, so upstream's line folding can tell an empty line.
 */
import { previewRowPillsOf } from "@t3tools/client-runtime/state/loom/rollup";
import type { SidebarRowItemId } from "@t3tools/client-runtime/thread-row-layout";
import { ListChecksIcon, NetworkIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { SidebarThreadSummary } from "../types";
import {
  LoomGoalCountBadge,
  LoomGoalCountPreviewPill,
  useLoomHasGoalTasks,
} from "./LoomGoalCountBadge";
import { LoomRollupBadge, LoomRollupPreviewPill, useLoomHasSubThreads } from "./LoomRollupBadge";

type LoomRowItemId = Extract<SidebarRowItemId, "subThreads" | "goalTasks">;

/** The chip icons for the editor: the same glyphs the pills draw. */
export const LOOM_ROW_ITEM_ICONS: Record<LoomRowItemId, typeof NetworkIcon> = {
  subThreads: NetworkIcon,
  goalTasks: ListChecksIcon,
};

/** The two pills of a row; in the editor preview, inert sample pills. */
export function useLoomRowPills(
  threadKey: string,
  thread: SidebarThreadSummary,
  preview: boolean,
): Readonly<Record<LoomRowItemId, ReactNode>> {
  const hasSubThreads = useLoomHasSubThreads(threadKey);
  const hasGoalTasks = useLoomHasGoalTasks(thread);
  if (preview) {
    const sample = previewRowPillsOf(thread.id);
    return {
      subThreads: sample ? <LoomRollupPreviewPill rollup={sample.rollup} /> : null,
      goalTasks: sample?.goalTasks ? <LoomGoalCountPreviewPill count={sample.goalTasks} /> : null,
    };
  }
  return {
    subThreads: hasSubThreads ? <LoomRollupBadge threadKey={threadKey} /> : null,
    goalTasks: hasGoalTasks ? <LoomGoalCountBadge thread={thread} /> : null,
  };
}
