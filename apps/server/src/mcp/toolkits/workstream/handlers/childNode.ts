/**
 * The node rules `workstream_spawn` and `workstream_scaffold` share: the fork identity rule, the
 * gate's routes and round cap, and a child's birth anchor. The graph itself (siblings, cycles,
 * keys) is validated by the arm under the parent's lock.
 *
 * @module mcp/toolkits/workstream/handlers/childNode
 */
import { GoalTaskId, type ProjectId, type ThreadId } from "@t3tools/contracts/baseSchemas";
import {
  DEFAULT_GATE_MAX_ROUNDS,
  MAX_GATE_MAX_ROUNDS,
  type LoomThreadWorkstream,
  type WorkstreamRoute,
} from "@t3tools/contracts/orchestrationV2.loom";
import * as Effect from "effect/Effect";

import * as LoomStore from "../../../../loom/projection/LoomStore.ts";
import { diskRoomRefusal } from "../../../../loom/workstream/diskFloor.ts";
import * as ThreadLaunchService from "../../../../orchestration-v2/ThreadLaunchService.ts";
import {
  findGoalTask,
  isWithinGoalTaskBranch,
  resolveThreadAnchor,
} from "../../../../loom/goals/goalTaskTree.ts";
import { agentToolName as t } from "../families.ts";
import type { LoomToolInput } from "../defs.ts";
import { asToolError } from "./shared.ts";

type NodeInput = Omit<LoomToolInput<"workstream_spawn">, "brief" | "clientRequestId">;

/** A required text field, trimmed; undefined when blank. */
export const trimmed = (value: string | undefined) => {
  const text = value?.trim() ?? "";
  return text.length === 0 ? undefined : text;
};

/** `gate.rework` as the list of references it names, one sibling or several. */
export const gateReworkRefs = (gate: NodeInput["gate"]): ReadonlyArray<string> =>
  gate === undefined ? [] : typeof gate.rework === "string" ? [gate.rework] : gate.rework;

/**
 * The shape errors of one node before anything is read: role/title/purpose
 * present, the fork identity rule (D2: a fork inherits its source's role and
 * model, so those fields are refused, never ignored; a fork is never gated),
 * and the gate's round cap.
 */
export const nodeShapeError = (node: NodeInput, nothing: string): string | undefined => {
  if (node.forkFrom === undefined && trimmed(node.role) === undefined)
    return `role is required. ${nothing}`;
  if (trimmed(node.title) === undefined) return `title is required. ${nothing}`;
  if (trimmed(node.purpose) === undefined) return `purpose is required. ${nothing}`;
  if (node.forkFrom !== undefined) {
    const offenders = (
      ["role", "modelSelection", "modelPreset", "taskShape", "sensitive", "isolation"] as const
    ).filter((field) => node[field] !== undefined);
    if (offenders.length > 0) {
      const one = offenders.length === 1;
      return `${offenders.join(", ")} cannot be combined with forkFrom: a fork inherits its source's launch identity (role, applied model + thinking level, checkout), so ${one ? "that field is" : "those fields are"} rejected rather than silently ignored. Remove ${one ? "it" : "them"}: the fork adopts the source's role, model and checkout. ${nothing}`;
    }
    if (node.gate !== undefined)
      return `gate and forkFrom cannot be combined: a forked child is a normal worker that inherits the source's session, not a gated reviewer. Drop one. ${nothing}`;
  }
  if (node.isolation !== undefined && node.gate !== undefined)
    return `isolation and gate cannot be combined: a gate works in the checkout of the child it reviews, so it has none of its own. Drop isolation from the gate. ${nothing}`;
  const maxRounds = node.gate?.maxRounds;
  if (maxRounds !== undefined && (maxRounds < 1 || maxRounds > MAX_GATE_MAX_ROUNDS))
    return `gate.maxRounds must be an integer between 1 and ${MAX_GATE_MAX_ROUNDS}. Each round is a full rework + re-review cycle; if you expect to need more than a few, the work should be re-scoped instead of looped. ${nothing}`;
  const rework = gateReworkRefs(node.gate).map((ref) => ref.trim());
  if (node.gate !== undefined && rework.length === 0)
    return `gate.rework names no sibling. ${nothing}`;
  if (new Set(rework).size !== rework.length)
    return `gate.rework names a sibling twice (${rework.join(", ")}): each sibling is one loop edge. ${nothing}`;
  return undefined;
};

/**
 * A gate works in one checkout: one whose `rework` names an isolated sibling names that sibling
 * alone. Returns the error text or undefined.
 */
export const isolatedGateError = (
  rework: ReadonlyArray<ThreadId>,
  isIsolated: (id: ThreadId) => boolean,
  nothing: string,
) =>
  rework.length > 1 && rework.some(isIsolated)
    ? `gate.rework names ${rework.filter(isIsolated).join(", ")}, spawned with its own checkout, among several siblings: a gate works in the checkout of the one child it reviews, so a gate on an isolated child names that child alone. Put a gate of its own on it. ${nothing}`
    : undefined;

/** `isolation` needs a Git repository to check out; the error text, or undefined. */
export const isolationRepositoryError = Effect.fn("LoomToolkit.isolationRepositoryError")(
  function* (projectId: ProjectId, isolated: boolean, nothing: string) {
    if (!isolated) return undefined;
    const launches = yield* ThreadLaunchService.ThreadLaunchService;
    return (yield* launches.isNonGitProject(projectId))
      ? `isolation "worktree" needs a Git repository, and this project's folder is not one: there is nothing to check out. Omit isolation. ${nothing}`
      : undefined;
  },
);

/**
 * `adding` isolated children need room on the disk for their checkouts, beside every isolated
 * child admitted but not yet launched; the error text, or undefined (also when `adding` is 0).
 */
export const isolationDiskError = Effect.fn("LoomToolkit.isolationDiskError")(function* (
  adding: number,
  nothing: string,
) {
  if (adding === 0) return undefined;
  const waiting = yield* asToolError(
    Effect.flatMap(LoomStore.LoomStoreV2, (store) => store.countIsolatedWithoutCheckout()),
  );
  const refusal = yield* diskRoomRefusal(adding, waiting);
  return refusal === undefined
    ? undefined
    : `${refusal} Call again once a finished isolated child's checkout has been removed, or omit isolation. ${nothing}`;
});

/** A gate on the reviewer: `needs_rework` loops to each target, `clean`/`fixed_inline` resolve. */
export const gateRoutes = (
  rework: ReadonlyArray<ThreadId>,
  maxRounds: number | undefined,
): ReadonlyArray<WorkstreamRoute> => [
  ...rework.map((to) => ({
    on: ["needs_rework"],
    kind: "loop" as const,
    to,
    maxRounds: maxRounds ?? DEFAULT_GATE_MAX_ROUNDS,
  })),
  { on: ["clean", "fixed_inline"], kind: "resolve" },
];

/**
 * `blockedBy` with the implied edges appended — a gated reviewer waits for the
 * work it reviews, a fork for its source — and a warning per edge added.
 */
export const withImpliedEdges = (input: {
  readonly blockedBy: ReadonlyArray<ThreadId>;
  readonly gateRework: ReadonlyArray<ThreadId>;
  readonly forkFrom: ThreadId | undefined;
}) => {
  const blockedBy = [...new Set(input.blockedBy)];
  const warnings: Array<string> = [];
  const implied = input.gateRework.filter((id) => !blockedBy.includes(id));
  if (implied.length > 0) {
    blockedBy.push(...implied);
    warnings.push(
      implied.length === 1
        ? `gate.rework ${implied[0]} was added to blockedBy automatically: a gated reviewer always waits for the thread it reviews.`
        : `gate.rework ${implied.join(", ")} were added to blockedBy automatically: a gated reviewer always waits for the threads it reviews.`,
    );
  }
  if (input.forkFrom !== undefined && !blockedBy.includes(input.forkFrom)) {
    blockedBy.push(input.forkFrom);
    warnings.push(
      `forkFrom ${input.forkFrom} was added to blockedBy automatically: a fork waits for its source thread to finish before it launches.`,
    );
  }
  return { blockedBy, warnings };
};

/**
 * Validates explicit anchors against the spawner's goal tree: each must be a
 * live task and, when the spawner is itself anchored, inside its branch.
 * Returns the error text or undefined.
 */
export const anchorError = Effect.fn("LoomToolkit.anchorError")(function* (
  spawner: LoomThreadWorkstream | null,
  requested: ReadonlyArray<string>,
  nothing: string,
) {
  if (requested.length === 0) return undefined;
  if (spawner?.goalId == null)
    return `anchorTaskId was passed, but this thread has no active goal: there is no task tree to anchor a child into. Omit anchorTaskId; the child is then unbound and works from its brief. ${nothing}`;
  const store = yield* LoomStore.LoomStoreV2;
  const tasks = yield* asToolError(store.tasks.listByGoal(spawner.goalId));
  const ownAnchor = resolveThreadAnchor(tasks, spawner.anchorTaskId);
  for (const raw of requested) {
    const id = GoalTaskId.make(raw);
    const task = findGoalTask(tasks, id);
    if (task === null)
      return `anchorTaskId ${id} is not a live task of this thread's goal. Pass the id shown in the trailing "(id)" of a task line from ${t("goal_task_list")}; add the task first with ${t("goal_task_add")} if it does not exist yet, or omit anchorTaskId to leave the child unbound. ${nothing}`;
    if (ownAnchor !== null && !isWithinGoalTaskBranch(ownAnchor, id))
      return `anchorTaskId ${id} ("${task.text}") is outside the branch you own. You are anchored to ${ownAnchor.id} ("${ownAnchor.text}"), and a thread may only delegate within its own branch: pass that task or one of its descendants, or omit anchorTaskId to leave the child unbound. Work you discovered elsewhere in the tree is RECORDED with ${t("goal_task_add")} and re-homed by the orchestrator that owns the shape, not delegated from here. ${nothing}`;
  }
  return undefined;
});
