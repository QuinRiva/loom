import { useAtomValue } from "@effect/atom-react";
import {
  DEFAULT_THREAD_SEARCH_FILTERS,
  shelllessMatches,
  threadSearchSubRows,
  type ThreadSearchFilters,
  type ThreadSearchTarget,
} from "@t3tools/client-runtime/state/loom/threadSearch";
import type {
  EnvironmentThreadSearchMatch,
  ThreadSearchScope,
} from "@t3tools/client-runtime/state/thread-search";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ScopedProjectRef } from "@t3tools/contracts/environment";
import { useMemo, useState } from "react";

import { scopedProjectKey, scopedThreadKey } from "../../lib/scopedEntities";
import { useThreadSearch } from "../../state/queries";
import { environmentThreadShells } from "../../state/threads";
import { requestThreadMessageJump } from "@t3tools/client-runtime/thread-message-jump";
import {
  threadListSearchShelllessItems,
  threadListWithSearchSubRows,
  type ThreadListRowItem,
} from "./threadList";

/**
 * The search field's switches and one workstream's unfolded sub-thread rows. Both are transient
 * (tier 4, `docs/architecture/loom-ui-state-tiers.md`): clearing the field puts back the default,
 * so a forgotten switch never hides results from a later search.
 */
export function useThreadSearchSwitches(query: string) {
  const [filters, setFilters] = useState<ThreadSearchFilters>(DEFAULT_THREAD_SEARCH_FILTERS);
  const [unfolded, setUnfolded] = useState<{
    readonly root: Pick<EnvironmentThreadSearchMatch, "environmentId" | "threadId">;
    /** The results it was chosen from; null until the next render binds it. */
    readonly key: string | null;
  } | null>(null);
  if (query.trim() === "" && (filters !== DEFAULT_THREAD_SEARCH_FILTERS || unfolded !== null)) {
    setFilters(DEFAULT_THREAD_SEARCH_FILTERS);
    setUnfolded(null);
  }
  return { query, filters, setFilters, unfolded, setUnfolded };
}

/** What the switches add to a search's scope; a project chip's projects replace the surface's own. */
export function threadSearchSwitchScope(
  filters: ThreadSearchFilters,
  environmentIds: ReadonlyArray<EnvironmentId>,
): Pick<ThreadSearchScope, "subThreads" | "archived" | "projectIdsByEnvironment"> {
  const chip = filters.projectIds;
  return {
    subThreads: filters.subThreads,
    archived: filters.archived,
    // A project id exists on one environment only, so the others return nothing for it.
    ...(chip === undefined
      ? {}
      : { projectIdsByEnvironment: Object.fromEntries(environmentIds.map((id) => [id, chip])) }),
  };
}

/** The rows the switches add: sub-thread rows (one workstream unfolded), and hits on roots with no shell. */
export function useThreadSearchRows(
  switches: ReturnType<typeof useThreadSearchSwitches>,
  search: Pick<ReturnType<typeof useThreadSearch>, "matches" | "key">,
) {
  const { query, filters, setFilters, unfolded, setUnfolded } = switches;
  // Bound here, not in `unfold`: a recycled list cell can call an `unfold` from an older render.
  if (unfolded !== null && unfolded.key === null && search.key !== "") {
    setUnfolded({ root: unfolded.root, key: search.key });
  }
  // An unfold belongs to the results it was chosen from; new words or switches fold it again.
  const open = unfolded !== null && unfolded.key === search.key ? unfolded.root : null;
  // One workstream on one environment: the surface's projects and labels do not matter here.
  const unfoldSearch = useThreadSearch(
    open === null ? [] : [open.environmentId],
    query,
    open === null
      ? {}
      : { subThreads: filters.subThreads, archived: filters.archived, rootThreadId: open.threadId },
  );
  const subRows = useMemo(
    () => threadSearchSubRows(search.matches, unfoldSearch.matches),
    [search.matches, unfoldSearch.matches],
  );
  const held = useAtomValue(environmentThreadShells.threadRefsAtom);
  const hiding = useAtomValue(environmentThreadShells.anyEnvironmentHidingAtom);
  // Hits on roots with no shell here (archived, or older settled), drawn from the match.
  const shellless = useMemo(
    () => shelllessMatches({ matches: search.matches, held, hiding }),
    [search.matches, held, hiding],
  );
  return {
    filters,
    setFilters,
    shellless,
    subRows,
    unfold: (root: EnvironmentThreadSearchMatch) => setUnfolded({ root, key: null }),
  };
}

/**
 * Home's list with the search's rows: hits with no shell here (archived, or older settled) after
 * the list's own, and each listed top-level thread's sub-thread rows under it. A hook, because Home
 * memoizes on the result, and the compiler skips a component that memoizes on a list built inline.
 */
export function useThreadListItemsWithSearch(
  items: ReadonlyArray<ThreadListRowItem>,
  { shellless, subRows }: Pick<ReturnType<typeof useThreadSearchRows>, "shellless" | "subRows">,
  query: string,
  projectRefs: ReadonlyArray<ScopedProjectRef> | null,
): ReadonlyArray<ThreadListRowItem> {
  const searching = query.trim().length > 0;
  return useMemo(() => {
    if (!searching) return items;
    const projectKeys =
      projectRefs === null
        ? null
        : new Set(projectRefs.map((ref) => scopedProjectKey(ref.environmentId, ref.projectId)));
    return threadListWithSearchSubRows(
      [...items, ...threadListSearchShelllessItems(shellless, projectKeys)],
      subRows,
    );
  }, [items, projectRefs, searching, shellless, subRows]);
}

/** The palette's search: `useThreadSearch` with the switches. */
export function useFilteredThreadSearch(
  environmentIds: ReadonlyArray<EnvironmentId>,
  query: string,
  scope: Pick<ThreadSearchScope, "environmentLabels">,
) {
  const switches = useThreadSearchSwitches(query);
  const search = useThreadSearch(environmentIds, query, {
    ...scope,
    ...threadSearchSwitchScope(switches.filters, environmentIds),
  });
  return { search, ...useThreadSearchRows(switches, search) };
}

/** Opens what a search row targets; the phone opens a report's sub-thread without the report. */
export function openThreadSearchTarget(
  target: ThreadSearchTarget,
  onSelectThread: (thread: Pick<EnvironmentThreadShell, "environmentId" | "id">) => void,
) {
  if (target.find) {
    requestThreadMessageJump(
      scopedThreadKey(target.environmentId, target.threadId),
      target.find.messageId,
    );
  }
  onSelectThread({ environmentId: target.environmentId, id: target.threadId });
}
