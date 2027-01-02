/**
 * Presentation selectors for side threads (`SIDE_THREAD_ROLES` in contracts): where a side thread
 * shows in a flat list, a sidebar, and the thread tabs, and how the archive nests threads. Shared so
 * web and mobile read one rule.
 */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import { sideThreadOf } from "@t3tools/contracts/orchestrationV2.loom";

type Shell = Pick<OrchestrationV2ThreadShell, "id" | "lineage" | "workstream">;

const hasAttention = ({ workstream }: Pick<Shell, "workstream">) =>
  (workstream?.attention.length ?? 0) > 0;

/** Listed in any flat list of threads (palette, mentions): all but an unattended side thread without attention. */
export const isListedThread = (shell: Pick<Shell, "workstream">) => {
  const side = sideThreadOf(shell.workstream);
  return side === null || side.attended || hasAttention(shell);
};

/**
 * Takes a top-level sidebar row: an ordinary thread always; a side thread only when it carries
 * attention (the way a broken one reaches you), or when it is attended and its anchor is not in
 * `hosted` (archived, deleted, or its host row not loaded), so a way in is never lost.
 */
export const isTopLevelRow = (shell: Pick<Shell, "workstream">, hosted: ReadonlySet<ThreadId>) => {
  const side = sideThreadOf(shell.workstream);
  return (
    side === null || hasAttention(shell) || (side.attended && !hosted.has(side.anchorThreadId))
  );
};

/** Nests as a sub-row under its host: an attended side thread that takes no top-level row. */
export const isSubRow = (shell: Pick<Shell, "workstream">, hosted: ReadonlySet<ThreadId>) =>
  sideThreadOf(shell.workstream)?.attended === true && !isTopLevelRow(shell, hosted);

/**
 * The thread a shell hangs from in presentation: its `subagent` parent (the workstream edge),
 * else its side-thread anchor, else null for a root. The one place lineage and the class meet.
 */
const presentationParentOf = (shell: Pick<Shell, "lineage" | "workstream">): ThreadId | null =>
  shell.lineage.relationshipToParent === "subagent"
    ? shell.lineage.parentThreadId
    : (sideThreadOf(shell.workstream)?.anchorThreadId ?? null);

/** The root reached by walking `presentationParentOf` edges (an unloaded ancestor is still named; a cycle stops). */
export const hostRowOf = (
  threadId: ThreadId,
  parents: ReadonlyMap<ThreadId, ThreadId | null>,
): ThreadId => {
  const seen = new Set([threadId]);
  let root = threadId;
  for (let parent = parents.get(root); parent && !seen.has(parent); parent = parents.get(root)) {
    seen.add(parent);
    root = parent;
  }
  return root;
};

/** The parents map `hostRowOf` walks, over the live (unarchived) threads of one list. */
export const presentationParentsOf = (shells: ReadonlyArray<Shell>) =>
  new Map(shells.map((shell) => [shell.id, presentationParentOf(shell)] as const));

/** The live threads whose host row is itself live: the `hosted` set the two row rules take. */
export const hostedThreadIds = (
  parents: ReadonlyMap<ThreadId, ThreadId | null>,
): ReadonlySet<ThreadId> =>
  new Set([...parents.keys()].filter((id) => parents.has(hostRowOf(id, parents))));

/**
 * Archive rows: each thread directly under the one it hangs from (`presentationParentOf`), at
 * `depth` below it, so a workstream reads as one block under its root; a thread whose parent is
 * not in `threads` is top-level. Roots keep the input order, siblings run oldest first. With
 * `shown`, only the threads it accepts and the ancestors that lead to them.
 */
export function archiveRowsOf<
  T extends {
    readonly environmentId: string;
    readonly id: ThreadId;
    readonly createdAt: string;
    readonly source: Shell;
  },
>(threads: ReadonlyArray<T>, shown?: (thread: T) => boolean) {
  const byKey = new Map(threads.map((thread) => [`${thread.environmentId}:${thread.id}`, thread]));
  const parentOf = (thread: T) => {
    const parentId = presentationParentOf(thread.source);
    return parentId === null ? undefined : byKey.get(`${thread.environmentId}:${parentId}`);
  };
  const children = new Map<T, T[]>();
  for (const thread of [...threads].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const parent = parentOf(thread);
    if (parent === undefined) continue;
    const siblings = children.get(parent);
    if (siblings) siblings.push(thread);
    else children.set(parent, [thread]);
  }
  const lineOf = (thread: T) => {
    const line = [thread];
    for (let at = parentOf(thread); at && !line.includes(at); at = parentOf(at)) line.push(at);
    return line;
  };
  const visible = shown && new Set(threads.filter(shown).flatMap(lineOf));
  const rows: Array<{ readonly thread: T; readonly depth: number }> = [];
  const placed = new Set<T>();
  const place = (thread: T, depth: number) => {
    if (placed.has(thread)) return;
    placed.add(thread);
    if (visible && !visible.has(thread)) return;
    rows.push({ thread, depth });
    for (const child of children.get(thread) ?? []) place(child, depth + 1);
  };
  for (const thread of threads) if (parentOf(thread) === undefined) place(thread, 0);
  // A parent cycle has no root, so its threads are listed after the rest.
  for (const thread of threads) place(thread, 0);
  return rows;
}
