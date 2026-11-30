/**
 * loom: Files-tree folder expansion under Changed only (Everything uses upstream's memory); it
 * outlives the tree. Tier 1 per thread, in memory, not persisted: the set grows with the repo.
 * Only transitions count (a folder collapsed on load is not a choice); a stored collapse wins.
 */
import type { FileTree, FileTreeDirectoryHandle } from "@pierre/trees";
import { useEffect } from "react";

const choicesByTree = new Map<string, Map<string, boolean>>();

function directory(model: FileTree, path: string): FileTreeDirectoryHandle | null {
  const item = model.getItem(path);
  return item !== null && "isExpanded" in item ? item : null;
}

/** Call after the effect that loads paths into `model`, so restoring sees them. */
export function useLoomTreeExpansion(
  model: FileTree,
  key: string | null,
  directoryPaths: readonly string[],
  seedExpanded: boolean,
): void {
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- applies and records directory expansion on the imperative file tree model
  useEffect(() => {
    if (key === null) return;
    const choices = choicesByTree.get(key) ?? new Map<string, boolean>();
    choicesByTree.set(key, choices);
    for (const path of directoryPaths) {
      const item = directory(model, path);
      const want = choices.get(path) ?? (seedExpanded || undefined);
      if (item === null || want === undefined || item.isExpanded() === want) continue;
      choices.set(path, want);
      if (want) item.expand();
      else item.collapse();
    }
    const isExpanded = (path: string) => directory(model, path)?.isExpanded();
    const observed = new Map(directoryPaths.map((path) => [path, isExpanded(path)]));
    return model.subscribe(() => {
      for (const path of directoryPaths) {
        const now = isExpanded(path);
        const before = observed.get(path);
        if (now !== undefined && before !== undefined && now !== before) choices.set(path, now);
        observed.set(path, now);
      }
    });
  }, [directoryPaths, key, model, seedExpanded]);
}
