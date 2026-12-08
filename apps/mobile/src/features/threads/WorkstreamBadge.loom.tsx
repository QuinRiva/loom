/**
 * loom: a root row's sub-thread rollup badge, web's `LoomRollupBadge` without its popover: settled
 * over total sub-threads, coloured by `workstreamBadgeTone`, with `· N!` when sub-threads wait on
 * the human. One badge map per environment (`workstreamBadgesAtom`, over the index the workstream
 * screen shares); a row re-renders only when its own badge changes. Also the goal's tasks count.
 */
import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import {
  previewRowPillsOf,
  workstreamBadgeOf,
  type WorkstreamBadge,
  type WorkstreamBadgeTone,
} from "@t3tools/client-runtime/state/loom/rollup";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { Atom } from "effect/reactivity";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { RenderErrorBoundary } from "../../components/RenderErrorBoundary";
import { SymbolView } from "../../components/ui/AppSymbol";
import { AppText as Text } from "../../components/ui/AppText";
import { cn } from "../../lib/cn";
import { useAdaptiveWorkspaceLayout } from "../layout/adaptive-workspace-context";
import {
  openWorkstreamTasks,
  openWorkstreamUnmarked,
  useGoalTaskCount,
  type GoalTaskCount,
} from "../workstream/workstreamGoal.loom";
import { workstreamBadgesAtom } from "../workstream/workstreamView.loom";
import { selectedThreadRowColors } from "./thread-list-v2-row-appearance";

const badgeAtom = Atom.family((key: string) => {
  const [environmentId, threadId] = JSON.parse(key) as [EnvironmentId, ThreadId];
  let previous: WorkstreamBadge | null = null;
  return Atom.make((get) => {
    const badge = get(workstreamBadgesAtom(environmentId)).get(threadId) ?? null;
    const next = badge === null || badge.total === 0 ? null : badge;
    if (
      next?.tone !== previous?.tone ||
      next?.settled !== previous?.settled ||
      next?.total !== previous?.total ||
      next?.flagged !== previous?.flagged
    ) {
      previous = next;
    }
    return previous;
  }).pipe(Atom.withLabel(`loom-workstream-badge:${key}`));
});

/** The root's badge, or null for a thread with no live sub-threads. */
export const useWorkstreamBadge = (environmentId: EnvironmentId, threadId: ThreadId) =>
  useAtomValue(badgeAtom(JSON.stringify([environmentId, threadId])));

const TONE_CLASSES: Record<WorkstreamBadgeTone, { text: string; tint: string } | null> = {
  failed: { text: "text-danger-foreground", tint: "accent-danger-foreground" },
  needs_you: { text: "text-warning-foreground", tint: "accent-warning-foreground" },
  working: { text: "text-adaptive-sky-600-400", tint: "accent-adaptive-sky-600-400" },
  done: null,
  waiting: null,
};

interface PillLook {
  readonly selected: boolean;
  readonly mutedTextClassName: string;
  readonly mutedTintClassName: string;
}

function WorkstreamBadgeFace(props: PillLook & { readonly badge: WorkstreamBadge }) {
  const tone = TONE_CLASSES[props.badge.tone];
  return (
    <>
      <SymbolView
        name="point.3.connected.trianglepath.dotted"
        size={12}
        tintColorClassName={
          props.selected
            ? selectedThreadRowColors.mutedIconTintClassName
            : (tone?.tint ?? props.mutedTintClassName)
        }
      />
      <Text
        className={cn(
          "font-mono text-xs tabular-nums",
          props.selected
            ? selectedThreadRowColors.mutedForegroundClassName
            : (tone?.text ?? props.mutedTextClassName),
        )}
      >
        {props.badge.settled}/{props.badge.total}
        {props.badge.flagged > 0 ? ` · ${props.badge.flagged}!` : null}
      </Text>
    </>
  );
}

/** Pressing the badge opens the root's workstream screen. */
function WorkstreamBadgeView(
  props: PillLook & {
    readonly environmentId: EnvironmentId;
    readonly threadId: ThreadId;
    readonly badge: WorkstreamBadge;
  },
) {
  const { layout } = useAdaptiveWorkspaceLayout();
  return (
    <Pressable
      // Padding cancelled by negative margin grows the touch target, as the PR badge does.
      className="-m-2.5 flex-row items-center gap-1 p-2.5"
      accessibilityRole="button"
      accessibilityLabel={`Open workstream, ${props.badge.settled} of ${props.badge.total} settled${
        props.badge.flagged > 0 ? `, ${props.badge.flagged} need you` : ""
      }`}
      onPress={() =>
        openWorkstreamUnmarked(props.environmentId, props.threadId, { split: layout.usesSplitView })
      }
      // Handle long-press so opening the row menu cannot also open the workstream on release.
      onLongPress={() => undefined}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <WorkstreamBadgeFace {...props} />
    </Pressable>
  );
}

/** The goal's `done/total` in a bordered pill, green when all are done. */
function GoalTasksCountFace(props: PillLook & { readonly count: GoalTaskCount }) {
  const all = props.count.done === props.count.total;
  return (
    <View
      className={cn(
        "flex-row items-center gap-1 rounded-full border px-2 py-px",
        all ? "border-adaptive-emerald-600-400" : "border-border",
      )}
    >
      <SymbolView
        name="checkmark.circle"
        size={12}
        tintColorClassName={
          props.selected
            ? selectedThreadRowColors.mutedIconTintClassName
            : all
              ? "accent-adaptive-emerald-600-400"
              : props.mutedTintClassName
        }
      />
      <Text
        className={cn(
          "font-mono text-xs tabular-nums",
          props.selected
            ? selectedThreadRowColors.mutedForegroundClassName
            : all
              ? "text-adaptive-emerald-600-400"
              : props.mutedTextClassName,
        )}
      >
        {props.count.done}/{props.count.total}
      </Text>
    </View>
  );
}

/** Opens the workstream screen on Tasks. */
function GoalTasksCountView(
  props: PillLook & {
    readonly environmentId: EnvironmentId;
    readonly threadId: ThreadId;
    readonly count: GoalTaskCount;
  },
) {
  const { layout } = useAdaptiveWorkspaceLayout();
  return (
    <Pressable
      // Grown only vertically, and spaced past the badge's grown touch area, so the two never overlap.
      className="-my-2.5 ml-1 py-2.5"
      accessibilityRole="button"
      accessibilityLabel={`Open tasks, ${props.count.done} of ${props.count.total} done`}
      onPress={() =>
        openWorkstreamTasks(props.environmentId, props.threadId, { split: layout.usesSplitView })
      }
      // Handle long-press so opening the row menu cannot also open the tasks on release.
      onLongPress={() => undefined}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <GoalTasksCountFace {...props} />
    </Pressable>
  );
}

/** The two pills of a row, each null when the thread has none. */
export interface LoomRowPills {
  readonly subThreads: ReactNode;
  readonly goalTasks: ReactNode;
}

/** Inert pills, no press handler, for the row editor's sample rows and chips. */
function samplePills(sample: ReturnType<typeof previewRowPillsOf>, look: PillLook): LoomRowPills {
  return {
    subThreads: sample ? (
      <View className="flex-row items-center gap-1">
        <WorkstreamBadgeFace {...look} badge={workstreamBadgeOf(sample.rollup)} />
      </View>
    ) : null,
    goalTasks: sample?.goalTasks ? (
      <View className="ml-1">
        <GoalTasksCountFace {...look} count={sample.goalTasks} />
      </View>
    ) : null,
  };
}

/**
 * Live pills for a list row: the sub-thread badge, and the goal's tasks count on a top-level row
 * whose goal the snapshot holds and has a task. Sample pills when `preview` is set.
 */
export function useLoomRowPills(
  thread: EnvironmentThreadShell,
  badge: WorkstreamBadge | null,
  look: PillLook & { readonly preview: boolean },
): LoomRowPills {
  const count = useGoalTaskCount(
    thread.environmentId,
    look.preview || thread.lineage.parentThreadId !== null
      ? null
      : thread.source.workstream?.goalId,
  );
  if (look.preview) return samplePills(previewRowPillsOf(thread.id), look);
  return {
    subThreads: badge ? (
      <WorkstreamBadgeView
        {...look}
        environmentId={thread.environmentId}
        threadId={thread.id}
        badge={badge}
      />
    ) : null,
    goalTasks: count ? (
      // A count that fails to render drops itself, not the row.
      <RenderErrorBoundary renderFallback={() => null}>
        <GoalTasksCountView
          {...look}
          environmentId={thread.environmentId}
          threadId={thread.id}
          count={count}
        />
      </RenderErrorBoundary>
    ) : null,
  };
}

/** Inert sample pills for the row editor's lane chips. No hooks. */
export const sampleLoomRowPills = (look: Omit<PillLook, "selected">): LoomRowPills =>
  samplePills(previewRowPillsOf("preview-thread-0"), { ...look, selected: false });

/**
 * One pill as a row item, centred on the title's first line unless `alignToTitleLine` is false.
 * Null stays null, never a wrapper, so a line holding only a pill can fold.
 */
export function loomRowItemNode(
  pill: ReactNode,
  titleLineHeight: number,
  options?: { readonly alignToTitleLine?: boolean },
): ReactNode {
  if (pill === null || options?.alignToTitleLine === false) return pill;
  return (
    <View className="justify-center" style={{ height: titleLineHeight }}>
      {pill}
    </View>
  );
}
