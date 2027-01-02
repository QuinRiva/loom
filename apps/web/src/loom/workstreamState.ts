// Loom workstream state for the web surfaces (Phase 3 track 3d-2): every
// sidecar-bearing V2 shell of one environment as `WorkstreamNode`s, and the
// graph's node controls dispatched as Loom commands through upstream's V2
// `orchestration.dispatchCommand` (no Loom ws method).
import { CommandId, type EnvironmentId, type ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2Command } from "@t3tools/contracts/orchestrationV2";
import type { LoomOutcome } from "@t3tools/contracts/orchestrationV2.loom";
import { workstreamRollupOf } from "@t3tools/client-runtime/state/loom/rollup";
import { workstreamIndexOf } from "@t3tools/client-runtime/state/loom/workstream";

import { useArchivedThreadSnapshots } from "../lib/archivedThreadsState";
import { randomUUID } from "../lib/utils";
import { buildWorkstreamNodes } from "@t3tools/client-runtime/state/loom/workstreamNodes";
import { useThreadShells } from "./threadShells";
import { orchestrationEnvironment } from "../state/orchestration";
import { threadEnvironment } from "../state/threads";
import { useAtomCommand } from "../state/use-atom-command";

/**
 * The environment's workstream nodes. Archived shells come from upstream's
 * archived-shell snapshot query (the same one the Lineage panel reads) so an
 * archived unfinished dependency still gates and an archived done one releases
 * (DL-211/DL-422); live shells win over a stale archived copy.
 */
export function useWorkstreamNodes(environmentId: EnvironmentId | null) {
  const shells = useThreadShells();
  const environmentIds = environmentId ? [environmentId] : [];
  const archived = useArchivedThreadSnapshots(environmentIds);
  const archivedShells = archived.snapshots.find((entry) => entry.environmentId === environmentId)
    ?.snapshot.threads;
  // Archived first so a live shell overwrites a stale archived copy.
  const all = [
    ...new Map(
      [
        ...(archivedShells ?? []),
        ...shells.filter((shell) => shell.environmentId === environmentId).map((s) => s.source),
      ].map((shell) => [shell.id, shell]),
    ).values(),
  ];
  const startIndex = workstreamIndexOf(all);
  return {
    nodes: buildWorkstreamNodes(all),
    /** The three rollups of a thread's live descendants, or null for a leaf. */
    rollupOf: (threadId: ThreadId) => {
      const rollup = workstreamRollupOf(threadId, all, startIndex);
      return rollup.plan.total === 0 ? null : rollup;
    },
  };
}

/** A fresh command id and timestamp for one dispatch. */
const commandMeta = () => ({
  commandId: CommandId.make(randomUUID()),
  createdAt: new Date().toISOString(),
});

/** The graph node menu's controls for one environment. */
export function useWorkstreamCommands(environmentId: EnvironmentId | null) {
  const dispatchCommand = useAtomCommand(orchestrationEnvironment.v2.dispatchCommand);
  const interruptTurn = useAtomCommand(threadEnvironment.interruptTurn);
  const dispatch = (input: OrchestrationV2Command) => {
    if (environmentId !== null) void dispatchCommand({ environmentId, input });
  };
  return {
    /** Accept done / cancel (`outcome`), or reopen (`null`). */
    setOutcome: (threadId: ThreadId, outcome: LoomOutcome | null) =>
      dispatch({ type: "thread.outcome.set", ...commandMeta(), threadId, outcome }),
    /** Clear every stored attention reason (an absent `reason`). */
    clearAttention: (threadId: ThreadId) =>
      dispatch({ type: "thread.attention.clear", ...commandMeta(), threadId }),
    stop: (threadId: ThreadId) => {
      if (environmentId !== null) void interruptTurn({ environmentId, input: { threadId } });
    },
  };
}
