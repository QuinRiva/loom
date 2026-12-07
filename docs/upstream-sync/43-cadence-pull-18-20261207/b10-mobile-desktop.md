## Appendix B.10: mobile and desktop (20 files, 42 hunks, 130 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

**S0 note (DL-3012).** The search project chip's contract is §7.3's first row: B.9 keeps a Loom `projectIds` scope field and spreads Loom's line after upstream's, and this file's re-application still converts the chip to `projectIdsByEnvironment` in `useFilteredThreadSearch.loom.ts`; both reach every environment's request. Where this file asks B.9 to drop Loom's line, read it as "drop the base `scope.projectIds` line", which B.9 does.

The phone's thread list was rebuilt this week on the web sidebar's model (#48707 moved status, shelves and search ranking into `packages/client-runtime`), and #47191 moved the phone's thread search call inside `useThreadListSearchMatches`. Four things in this zone are therefore not mechanical, and Gate 1 must read them closely:

1. **Loom's search switches lose their hook-up.** Loom's `useFilteredThreadSearch.loom.ts` called `useThreadSearch` itself, with the switches (sub-threads, archived, project chip); upstream now calls it inside `useThreadListSearchMatches` on the sidebar and Home. Resolving the hunks to either side alone either drops the switches silently or searches twice per keystroke. The fix splits the Loom hook in three (below, "Re-application: the search switches") and adds one optional input to upstream's hook.
2. **Loom's attention status on rows (3d-3) is lost silently.** Upstream's `resolveThreadListV2RowStatus = resolveThreadListRowStatus` merged outside any marker (`threadListV2.ts` @423), so a row whose thread "needs guidance" or is "awaiting acceptance" would read as an ordinary state. It compiles. Re-applied as a two-line wrapper.
3. **A flagged thread leaves the inbox for the Working shelf.** Loom's `rowAttentionOf(thread) === null` guard sat inside the partition loop upstream deleted (`threadListV2.ts` hunk 5); it moves to the `isWorking` argument of upstream's `partitionThreadList`.
4. **The client-runtime search scope renamed `projectIds` to `projectIdsByEnvironment`** (#47191). Loom-only `useFilteredThreadSearch.loom.ts` passes `projectIds`; a typecheck break, fixed in the same rewrite.

The rest is unions, upstream's GT v12 tagged strings (#46460) around Loom lines, and two test hunks upstream deleted with its 21,000 tests (#49319).

### Paths in this zone
- `apps/desktop/src/preview/Manager.test.ts` · 1 hunk · 2 `loom:` lines · [110/1c]
- `apps/mobile/src/Stack.tsx` · 1 hunk · 2 `loom:` lines · [9/7c]
- `apps/mobile/src/features/files/ThreadFilesRouteScreen.test.tsx` · UD (deleted upstream, modified by Loom) · 1 `loom:` line
- `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` · 1 hunk · 8 `loom:` lines · [5/2c]
- `apps/mobile/src/features/files/WorkspaceFilePreviewError.tsx` · 1 hunk · 3 `loom:` lines · [11/3c]
- `apps/mobile/src/features/files/filePath.ts` · 1 hunk · 2 `loom:` lines · [2/5c]
- `apps/mobile/src/features/home/HomeScreen.tsx` · 5 hunks · 13 `loom:` lines · [1/1c] [7/1c] [2/7c] [15/12c] [9/11c]
- `apps/mobile/src/features/keyboard/CommandPalette.tsx` · 6 hunks · 13 `loom:` lines · [8/0o] [54/34c] [11/13c] [7/10c] [38/2c] [7/2c]
- `apps/mobile/src/features/layout/workspace/AndroidWorkspaceSidebar.android.tsx` · 1 hunk · 2 `loom:` lines · [45/41c]
- `apps/mobile/src/features/threads/ThreadFeed.tsx` · 1 hunk · 20 `loom:` lines · [2/18c]
- `apps/mobile/src/features/threads/ThreadHeader.tsx` · 1 hunk · 4 `loom:` lines · [26/41c]
- `apps/mobile/src/features/threads/ThreadNavigationSidebar.tsx` · 7 hunks · 12 `loom:` lines · [1/5c] [5/5c] [9/0o] [22/18c] [1/31c] [3/8c] [1/1c]
- `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` · 1 hunk · 3 `loom:` lines · [2/1c]
- `apps/mobile/src/features/threads/thread-list-v2-items.tsx` · 2 hunks · 11 `loom:` lines · [21/20c] [10/3c]
- `apps/mobile/src/features/threads/thread-search-match.tsx` · 1 hunk · 7 `loom:` lines · [2/28c]
- `apps/mobile/src/features/threads/threadListV2.ts` · 5 hunks · 11 `loom:` lines · [2/0o] [6/1c] [13/1c] [46/1c] [70/1c]
- `apps/mobile/src/features/threads/useThreadListSearchMatches.ts` · 2 hunks · 2 `loom:` lines · [8/11c] [4/5c]
- `apps/mobile/src/features/usage/usageProviders.ts` · 1 hunk · 2 `loom:` lines · [3/2c]
- `apps/mobile/src/lib/filePreview.test.ts` · 1 hunk · 4 `loom:` lines · [338/0o]
- `apps/mobile/src/state/queries.ts` · 3 hunks · 8 `loom:` lines · [2/2c] [5/17c] [1/5c]

`apps/mobile-nitro/` (1,023 files, upstream's trial port of the phone app to Nitro UI, #49141) arrives as pure additions with no conflict and no Loom line; it is not in this zone's work. What it means for Loom is in the findings file (`.artifacts/pull18-measure/findings/mobile.md`), seam 1.

### Re-application: the search switches (used by `ThreadNavigationSidebar.tsx` hunks 2, 3, 6; `HomeScreen.tsx` hunks 2, 4; `CommandPalette.tsx` hunk 3; `useThreadListSearchMatches.ts` hunks 1, 2)

Upstream's `useThreadListSearchMatches` (#47191, #49766) now takes `{ threads, projects, environmentLabelsById, environmentIds, projectRefs, query }`, calls `useThreadSearch` itself with `projectIdsByEnvironment` and `environmentLabels`, and returns `{ search, searchMatches, projectTitleByKey, environmentLabelById }`. The sidebar and Home already destructure it (trial `ThreadNavigationSidebar.tsx` @300, `HomeScreen.tsx` @450, both merged outside the markers). The palette still calls `useThreadSearch` directly (upstream `CommandPalette.tsx` l.287). Loom's hook has to run its switch state before upstream's call and its extra rows after it, because both are hooks. So `apps/mobile/src/features/threads/useFilteredThreadSearch.loom.ts` becomes:

```ts
/** The search field's switches and one unfolded workstream. Transient (tier 4): clearing the field resets both. */
export function useThreadSearchSwitches(query: string) {
  // body of today's first two useState calls and the reset-on-empty block, unchanged
  return { query, filters, setFilters, unfolded, setUnfolded };
}

/** What the switches add to a search's scope; a project chip's projects replace the surface's own. */
export function threadSearchSwitchScope(
  filters: ThreadSearchFilters,
  environmentIds: ReadonlyArray<EnvironmentId>,
): Pick<ThreadSearchScope, "subThreads" | "archived" | "projectIdsByEnvironment"> {
  return {
    subThreads: filters.subThreads,
    archived: filters.archived,
    ...(filters.projectIds === undefined
      ? {}
      : { projectIdsByEnvironment: Object.fromEntries(environmentIds.map((id) => [id, filters.projectIds!])) }),
  };
}

/** The rows the switches add: sub-thread rows (one workstream unfolded), and hits on roots with no shell. */
export function useThreadSearchRows(
  switches: ReturnType<typeof useThreadSearchSwitches>,
  search: Pick<ReturnType<typeof useThreadSearch>, "matches" | "key">,
) {
  // today's unfold binding, `open`, second useThreadSearch, subRows, held, hiding and shellless, unchanged,
  // except the second search's scope is
  //   open === null ? {} : { subThreads: filters.subThreads, archived: filters.archived, rootThreadId: open.threadId }
  return { filters, setFilters, shellless, subRows, unfold };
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
```

`openThreadSearchTarget` stays as it is. The project chip sends its project ids to every searched environment, as Loom's `projectIds` did before (a project id exists on one environment only, so the others return nothing for it). The unfold search drops the surface's project scope and labels: with `rootThreadId` it searches one workstream on one environment and skips older settled titles (`threadSearch.ts`'s Loom line "unfolding one workstream needs no older settled titles"), so neither mattered.

In `useThreadListSearchMatches.ts`, outside the two hunks: add `type ThreadSearchScope` to the `@t3tools/client-runtime/state/thread-search` import, and in the `useThreadSearch(input.environmentIds, input.query, { … })` call (trial @75) add `...input.loomScope, // loom: the search switches; a project chip replaces the picker's projects` as the last spread.

On the sidebar and Home the call order is: `const searchSwitches = useThreadSearchSwitches(props.searchQuery); // loom` before upstream's `useThreadListSearchMatches({ … })`; `loomScope: threadSearchSwitchScope(searchSwitches.filters, searchEnvironmentIds), // loom` inside its input; and `const filteredSearch = useThreadSearchRows(searchSwitches, threadSearch); // loom: sub-thread rows and hits with no shell` right after it. Every merged Loom line that reads `filteredSearch.shellless`, `.subRows`, `.unfold`, `.filters` or `.setFilters` then compiles unchanged. Proof in S2: the typecheck, and the live check in "Left for the integration tracks".

### Per-hunk doctrine

#### `apps/mobile/src/features/threads/ThreadNavigationSidebar.tsx` (7 hunks, 12 `loom:` lines)
The tablet and foldable sidebar. Upstream: #48707 (shared list model, shelves anchored to the bottom through `insertThreadListShelfSpacer`, `useThreadListShelfAnchor`), #47191 (search inside `useThreadListSearchMatches`, `searchThreadShellsAtom` while searching), #45130 (recent searches: `searchHistory.remember` on open), #49717 (project folders), #49756 (multi-select: `useThreadListSelection`, `baseListItems`), #49766 and #49742 (fewer re-renders). Loom's delta (Loom #626, the search switches, sub-thread rows and shell-less rows): the switches, `threadSearchTarget` opening what an excerpt names, Loom's two search row kinds after the list's own rows, the chips as the list header.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @15 | 1/5c | #49756 `thread-selection` import | `threadSearchTarget` import | U | Loom's line, then upstream's five | no |
| 2 @42 | 5/5c | #47191 `searchThreadShellsAtom`, `useThreadListOnScreen` | Loom's three imports (switch hook, chips, sub-thread row) | U + E | Upstream's five-line `../../state/threads` import (it replaces Loom's first line, the base import). Then Loom's comment and three imports, the first renamed: `import { openThreadSearchTarget, threadSearchSwitchScope, useThreadSearchRows, useThreadSearchSwitches } from "./useFilteredThreadSearch.loom";` | no |
| 3 @288 | 9/0o | #47191 moved the search call into `useThreadListSearchMatches` (now @300) | Loom's `useFilteredThreadSearch(…)` call and `const threadSearch = filteredSearch.search` | D | Drop all 9 lines. In their place `const searchSwitches = useThreadSearchSwitches(props.searchQuery); // loom: the picker stays the project switch; the chips add sub-threads and archived`. In upstream's `useThreadListSearchMatches({ … })` input below add `loomScope: threadSearchSwitchScope(searchSwitches.filters, searchEnvironmentIds), // loom`; after the call add `const filteredSearch = useThreadSearchRows(searchSwitches, threadSearch); // loom: sub-thread rows and hits with no shell` (see the re-application above) | reads |
| 4 @421 | 22/18c | #49756 `visibleThreads`, `useThreadListSelection`, `baseListItems` | `searchShelllessItems` and `searchItems` (21 lines) and the base `const listItems … =` | U | Loom's first 21 lines (through `filteredSearch.subRows, );`), then upstream's 18 lines. Drop Loom's last line (the base `listItems` header upstream renamed `baseListItems`). The merged `...searchItems, // loom` below then fills `baseListItems` | reads |
| 5 @478 | 1/31c | #48707 shelf spacer and anchor, #48747 notice clearance | `: searchItems; // loom` | U | `: searchItems; // loom` in place of upstream's first line `: threadListV2Items;`, then upstream's other 30 lines unchanged (`insertThreadListShelfSpacer(baseListItems)`, paddings, `useThreadListShelfAnchor`, `useThreadListScrollAnchor`) | no |
| 6 @533 | 3/8c | #45130 remember the search on open | open what the excerpt names (`threadSearchTarget`) | U | `const match = contentOnlyThreadKeys.has(key) ? threadSearchMatchByKey.get(key) : undefined;` / `searchHistory.remember(searchQuery);` / `if (match) openThreadSearchTarget(threadSearchTarget(match), onSelectThread);` / `else onSelectThread(thread);`. Upstream's `requestThreadMessageJump` is not used (the Loom helper calls it), and its import already merged away | no |
| 7 @881 | 1/1c | #46460 tagged string | "Searching threads…" (Loom's search covers more than messages) | U + I18N | ``? gt`Searching threads…` // loom: more than messages`` | no |

#### `apps/mobile/src/features/home/HomeScreen.tsx` (5 hunks, 13 `loom:` lines)
The phone's Home list. Same upstream PRs as the sidebar, plus #49806 (compose on every tab: Android wraps the empty state in `containerClassName` with `bottomNotice`). Loom's delta: the switches and rows as on the sidebar, plus `LoomAppUpdateNotice` (the phone app update banner) at the top of the list.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @18 | 1/1c | #49756 `ThreadSelectionState` | `threadSearchTarget` | U | Both lines | no |
| 2 @67 | 7/1c | upstream's `requestThreadMessageJump` import | Loom's comment and three imports | U + E | Loom's 7 lines with the first import renamed as on the sidebar (`openThreadSearchTarget, threadSearchSwitchScope, useThreadSearchRows, useThreadSearchSwitches`). Drop upstream's `requestThreadMessageJump` line: Home's `selectThread` (merged, @560) opens through `openThreadSearchTarget`, so the import would be unused | no |
| 3 @117 | 2/7c | #48707 shelf spacer and scroll anchor imports | `ShelllessSearchResultRow`, `LoomAppUpdateNotice` imports | U | Loom's 2 lines, then upstream's 7 | no |
| 4 @416 | 15/12c | #47191 search call moved below (@450); `v2ProjectTitleByProjectKey` in `useMemo` | Loom's `useFilteredThreadSearch` call, base `useThreadListSearchMatches(props.threads, threadSearch)`, base title map | D | `const searchSwitches = useThreadSearchSwitches(props.searchQuery); // loom: the picker stays the project switch; the chips add sub-threads and archived`, then upstream's 12 lines. Drop the rest of Loom's side (the base call and map). In upstream's `useThreadListSearchMatches({ … })` @450 add `loomScope: threadSearchSwitchScope(searchSwitches.filters, searchEnvironmentIds), // loom`, and after it `const filteredSearch = useThreadSearchRows(searchSwitches, threadSearch); // loom` | reads |
| 5 @1069 | 9/11c | #49806 Android empty state inside `containerClassName` with `bottomNotice` | the chips stay above an emptied list | U | Upstream's 11 lines with `{searchFilterChips /* loom: a switch that emptied the list stays in sight */}` as the first child of `<ScreenContent surface="screen">` | no |

#### `apps/mobile/src/features/keyboard/CommandPalette.tsx` (6 hunks, 13 `loom:` lines)
The tablet's command palette. Upstream: #48707, #48079 (icons aligned with titles: the row's icon column moved inside a `min-w-0` column), #47191 (`filterSearchableThreads` replaces the base `archivedAt`/`isShownUnderParent` filter; `useMemo` maps), #47234 (`canMoveWorkspace`), #50269 (exact message phrases rank first: `contentMatchByKey` feeds the ranking), #46460. Loom's delta (Loom #626): every match source with an excerpt label, the Archived pill, the project chip, shell-less items, sub-thread rows after their root.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @13 | 8/0o | #47191 removed the `isShownUnderParent` import | Loom's three-name `loom/threadSearch` import and `EnvironmentThreadShell` | U (part deletion) | Loom's first 7 lines. Drop the 8th (`isShownUnderParent`, base): upstream deleted its only use and Loom's chip line moves off it (hunk 5) | no |
| 2 @182 | 54/34c | #48079 row restructure | the Archived pill after the title (an archived root found by content search) | D | Upstream's 34 lines. Re-apply Loom's 8-line block `{props.item.archived ? ( // loom: an archived root, found by content search … ) : null}` right after the title's closing `</Text>`, inside upstream's `<View className="min-w-0 flex-1 flex-row items-baseline gap-2">`. Drop the rest of Loom's side (base markup) | reads |
| 3 @349 | 11/13c | `environmentLabels` in `useMemo` | the switches call | U | Upstream's 12 `useMemo` lines, then `// loom: switches, a chip for the current project, and unfolded sub-thread rows` / `const filteredSearch = useFilteredThreadSearch(` in place of upstream's `const search = useThreadSearch(`. The merged `const search = filteredSearch.search;` below stays; the wrapper returns upstream's `isSettled`, which `nextShownOrder` (@767) reads | no |
| 4 @415 | 7/10c | #47234 `canMoveWorkspace`; #50269 `useMemo` map of every match | the map keeps only matches with an excerpt label that show one | U + E | Upstream's `canMoveWorkspace` line, then `const contentMatchByKey = useMemo(() => new Map(search.matches // loom: every source; a heading over its sub-thread rows opens as a title row` / `.filter((match) => threadSearchExcerptLabel(match) !== null && threadSearchShowsExcerpt(match))` / `.map((match) => [scopedThreadKey(match.environmentId, match.threadId), match])), [search.matches]);` | no |
| 5 @610 | 38/2c | #47191 project path term; `filterSearchableThreads` | base project items and thread filter with Loom's chip line | D | Upstream's 2 lines (the rest of its project items merged below). Then edit the merged `const threadItems: CommandPaletteItem[] = filterSearchableThreads(threads).map(` (@674) to `filterSearchableThreads(threads)` / `.filter((thread) => chipProjectIds === undefined \|\| chipProjectIds.includes(thread.projectId)) // loom: the project chip` / `.map(`. Drop the rest of Loom's side | reads |
| 6 @786 | 7/2c | #50269 deps | sub-thread rows after their root | U | `// loom: each listed top-level thread's sub-thread rows follow it` / `return withPaletteSubThreadRows(query.trim() ? ranked : ranked.filter((item) => item.key !== activeKey), search.matches, filteredSearch.subRows);` / `}, [activeThread, contentMatchByKey, items, messageMatchKeys, now, query, search.query, search.matches, filteredSearch.subRows]);` | no |

Also in this file, outside the markers: the merged Loom shell-less item title `gt("Untitled thread")` (@710) becomes ``gt`Untitled thread` `` (Rule I18N, like upstream's own at @681).

#### `apps/mobile/src/features/threads/threadListV2.ts` (5 hunks, 11 `loom:` lines)
#48707 moved the phone's status, partition and search ranking into `packages/client-runtime` (`state/thread-status`, `state/thread-list`); this file now re-exports and composes them. #49717 adds project folders, #47191 the searchable filter. Loom's delta (3d-3): `ThreadListV2Status` includes `LoomAttentionReason`, the status function puts a Loom flag first, a flagged thread stays in the inbox rather than the Working shelf; plus the two search row kinds (merged intact @538 to @678).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @18 | 2/0o | #48707 dropped `threadSearchSubject` (ranking moved to `searchThreadList`) | `threadSearchSubject` (base) and `type EnvironmentThreadSearchMatch, // loom` | U (part deletion) | Keep only `type EnvironmentThreadSearchMatch, // loom: search rows with no shell`. `threadSearchSubject` is used nowhere in the resolved file | no |
| 2 @56 | 6/1c | #48707 type-only import | `LoomAttentionReason`; base `isListedThreadLineage` | U | `import type { EnvironmentId, LoomAttentionReason, ProjectId } from "@t3tools/contracts"; // loom: LoomAttentionReason`. `isListedThreadLineage` was only used by the base partition upstream deleted | no |
| 3 @103 | 13/1c | #48707 `ThreadListV2Status = ThreadListStatus` (adds `"preparing"`) | the full status union plus `LoomAttentionReason` | E | `export type ThreadListV2Status = ThreadListStatus \| LoomAttentionReason; // loom: 3d-3` | no |
| 4 @325 | 46/1c | #48707 `resolveThreadListV2Status = resolveThreadListStatus` (adds `"preparing"`, `remoteWorking`) | base status body with the Loom flag first | D | `// loom: 3d-3, a Loom flag outranks every upstream state, as on web` / `export const resolveThreadListV2Status = (thread: ThreadListStatusInput & Pick<EnvironmentThreadShell, "source">): ThreadListV2Status => rowAttentionOf(thread) ?? resolveThreadListStatus(thread);` Add `type ThreadListStatusInput` to the `thread-status` import. Drop Loom's 46 lines (base body; upstream's shared one supersedes it) | reads |
| 5 @905 | 70/1c | #48707 `partitionThreadList`, `searchThreadList` | base partition loop with `rowAttentionOf(thread) === null // loom: 3d-3` on the working branch | D | Upstream's line and its block. Re-apply the guard on the merged `partitionThreadList({ … isWorking: input.isWorking, … })` call (@889): `isWorking: (thread) => (input.isWorking ?? isThreadWorking)(thread) && rowAttentionOf(thread) === null, // loom: 3d-3, a flagged thread stays in the inbox`, and add `isThreadWorking` to the `@t3tools/client-runtime/state/thread-inbox` import. Web does the same in `Sidebar.tsx`'s `inbox` (trial @709) | reads |

#### `apps/mobile/src/features/threads/thread-list-v2-items.tsx` (2 hunks, 11 `loom:` lines)
The row. Upstream #49756 (selection mode: checkbox role, toggles), #48707 (`rowBackgroundClassName`, `alignToTitleLine` for items on the title line), #44713. Loom's delta: pull 17's B.9 re-application (DL-2726, issue #635): the waiting question on the error line and Loom's rollup and goal-count slot in `ThreadRowLines` (both merged intact: `error` @1933 to @1953, `loomEntries` @1955 to @1971, the prop @2708), and the "N sub-threads need you" accessibility label.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @2101 | 21/20c | #49756 selection-mode props, #48707 `rowBackgroundClassName`, `openIssues` action | accessibility label gains "N sub-threads need you" (3d-3) | U | Upstream's 20 lines with `accessibilityLabel={rowAccessibilityLabel}` replaced by Loom's array: `accessibilityLabel={[rowAccessibilityLabel, // loom: 3d-3` / `...(workstreamBadge && workstreamBadge.flagged > 0 ? [`${workstreamBadge.flagged} sub-thread${workstreamBadge.flagged === 1 ? " needs" : "s need"} you`] : []),` / `].join(", ")}`. Loom's `className={rowAppearance.className}` is the base line; take upstream's | no |
| 2 @2720 | 10/3c | #48707 `threadRowItemNode(token, content, { alignToTitleLine: onTitleLine })` | the Pull request item draws Loom's slot first | U + E | `token.id === "time" && status !== null ? (status) : token.id === "pullRequest" && props.loomEntries ? ( // loom: 3d-3` / `<View className="flex-row items-center gap-2">{props.loomEntries}{threadRowItemNode(token, content, { alignToTitleLine: onTitleLine })}</View>` / `) : (threadRowItemNode(token, content, { alignToTitleLine: onTitleLine }))` | reads |

#### `apps/mobile/src/features/threads/useThreadListSearchMatches.ts` (2 hunks, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @28 | 8/11c | #47191 the hook takes an input object and runs the search | `search.key` in the parameter type | D | Upstream's 11 lines, with `readonly loomScope?: Pick<ThreadSearchScope, "subThreads" \| "archived" \| "projectIdsByEnvironment">; // loom: the search switches (useFilteredThreadSearch.loom)` before `readonly query: string;`. Then the import and spread edits under "Re-application" | reads |
| 2 @100 | 4/5c | #47191 deps; `locked: search.isSettled` | the shown order keyed on query plus switches | U | Upstream's deps line and comment, then `// loom: keyed on query plus switches, so a flipped switch ranks afresh` / `const order = nextShownOrder(shownOrder, search.key, rankedKeys, Number.POSITIVE_INFINITY, {` / `locked: search.isSettled,` / `});` | no |

#### `apps/mobile/src/state/queries.ts` (3 hunks, 8 `loom:` lines)
`useThreadSearch`. Upstream #47191: environments with no scoped project are skipped, a longer debounce across several environments, `isSettled`. Loom's delta: a two-letter word searches messages (`isThreadMessageSearchQuery`), and the result carries the `key` it was fetched under.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @34 | 2/2c | #46205 `trimAsciiWhitespace` | `isThreadMessageSearchQuery` | U | `import { THREAD_SEARCH_QUERY_MAX_LENGTH, trimAsciiWhitespace } from "@t3tools/contracts";` then Loom's import line. Drop `messageSearchTokens` (its only use is the line hunk 2 replaces) | no |
| 2 @250 | 5/17c | #47191 `scopedEnvironmentIds`, multi-environment debounce | short words search messages | U + E | Upstream's 16 lines through `const canSearch =` / `scopedEnvironmentIds.length > 0 &&`, without upstream's comment "Messages need a word of three or more letters" (no longer true; Loom deleted it in pull 16), then `((scope.titlesOnly !== true && isThreadMessageSearchQuery(normalizedQuery)) \|\| // loom: short words` | no |
| 3 @300 | 1/5c | #47191 `settledKey` state | `shownKey` from the result's own key | U | Loom's line, then upstream's 4 `settledKey` lines. Upstream's line calls `searchKeyOf`, which Loom's merged `searchKey` (@265) replaced | no |

#### `apps/mobile/src/features/threads/ThreadHeader.tsx` (1 hunk, 4 `loom:` lines)
#44840 adds "Open in Devin" (overflow only); #46460.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @68 | 26/41c | #44840, #46460 | the workstream action and `WorkstreamBreadcrumb` under the bar (Loom #614) | U | Loom's `if (props.workstream) actions.push(workstreamAppBarAction(props.workstream)); // loom: workstream view`, then upstream's Devin block and `menus` line, then Loom's fragment (`<>`, `<AppBar …/>`, `{/* loom: workstream view */}`, `<WorkstreamBreadcrumb entry={props.workstream ?? null} />`, `</>`) with ``accessibilityLabel: gt`Return to chat` `` as upstream writes it | no |

#### `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` (1 hunk, 3 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @139 | 2/1c | #49141 moved `resume-thread.ts` to `packages/client-runtime/src/state/resumeThread.ts` | `useWorkstreamEntry` import; base `./resume-thread` import | U + E | Loom's `useWorkstreamEntry` line, then upstream's `import { resumeThread } from "@t3tools/client-runtime/state/resume-thread";`. Drop `./resume-thread` (the file is gone; this is the dangling import `dangling-imports.json` names) | no |

`workstream={workstream} // loom` on the inlined `<ThreadHeader>` (@1459) and the hook (@699) merged intact.

#### `apps/mobile/src/features/threads/ThreadFeed.tsx` (1 hunk, 20 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @5252 | 2/18c | #47797 `onAttachFile`; #49659 iOS "Saved to Photos" toast | `LinkLookupFeedbackOverlay` (the relative-link lookup notice) | U | Upstream's 18 lines, then `<LinkLookupFeedbackOverlay feedback={linkLookupFeedback} /> {/* loom */}` | no |

All 28 lines mentioning `loom` in `origin/main`'s file are in the trial file (control cards, control bubbles, relative-link lookup).

#### `apps/mobile/src/features/threads/thread-search-match.tsx` (1 hunk, 7 `loom:` lines)
Upstream's only change is #46460 (`gt("You:")` to tagged form). Loom rewrote the excerpt (every source labelled, a heading shows none, the sub-thread line) and no longer calls `useGT`.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @42 | 2/28c | #46460 | `<>` and the first line with `mutedClassName` | U (Loom's restructure) | Take Loom's 2 lines; drop upstream's 28 (base markup in tagged form; the label is Loom's `threadSearchExcerptLabel`, which already replaced "You:"/"Agent:") | no |

#### `apps/mobile/src/features/layout/workspace/AndroidWorkspaceSidebar.android.tsx` (1 hunk, 2 `loom:` lines)
#49806 keeps compose on every tab: `AndroidHomeFabLayout` now wraps the whole sidebar column instead of the threads tab only.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @58 | 45/41c | #49806 | the workstream pane over the threads column (Loom #614) | U | Upstream's 41 lines, with Loom's 4 lines (`{/* loom: the workstream covers … */}`, `{selectedTab === "threads" ? (`, `<WorkstreamSidebarPane bottomClearance={bottomClearance} />`, `) : null}`) between upstream's `/>` (closing `WorkspaceTabPanes`) and `</WorkspaceAppBarScope>`. `selectedTab` and `bottomClearance` are declared above (@34, @43) | no |

User-visible change: the compose button now floats over the workstream pane on an Android tablet or foldable (it is drawn by the outer `AndroidHomeFabLayout`). The pane already keeps `bottomClearance` clear for the floating tabs. A check for the phone pass, not merge work.

#### `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx`, `WorkspaceFilePreviewError.tsx`, `filePath.ts` (3 hunks, 13 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `ThreadFilesRouteScreen.tsx` 1 @384 | 5/2c | #46460 | an `.mdx` reads up to 8 MB (pull 17 ruling) | U + I18N | ``<FilePreviewNotice title={gt`Partial file`}>`` / `{/* loom: an .mdx reads up to 8 MB */}` / ``{isMdxDocumentFile(props.relativePath) ? gt`Preview limited to the first 8 MB of a truncated file.` : gt`Preview limited to the first 1 MB of a truncated file.`}`` | no |
| `WorkspaceFilePreviewError.tsx` 1 @54 | 11/3c | #46460 | which failure it was; a message's relative path | U + I18N | Loom's 11 lines in tagged form: ``title={props.reason === "not-found" ? gt`File not found` : gt`Preview unavailable`}``; `detail` as Loom's ternary with ``gt`There is no file at ${{ path: props.path }}.` `` and ``gt`The message may have given it relative to a different folder.` `` and ``gt`The server could not prepare a preview of this file.` ``; ``actionLabel={gt`Try again`}`` | no |
| `filePath.ts` 1 @3 | 2/5c | #49479 `resolveMarkdownLinkPath` | `DOCUMENT_READ_MAX_BYTES` import | U | Upstream's 5-line import, then Loom's line | no |

#### `apps/mobile/src/Stack.tsx`, `apps/mobile/src/features/usage/usageProviders.ts` (2 hunks, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `Stack.tsx` 1 @836 | 9/7c | #47234 `ThreadWorkspaceFolder`, `ThreadWorkspace` routes | `Workstream` page and `WorkstreamNode` sheet (Loom #614) | U | Loom's 9 lines, `}),`, upstream's 7 lines; the shared `}),` below closes upstream's. No name collides | no |
| `usageProviders.ts` 1 @29 | 3/2c | #46363 Grok Build labels from `PROVIDER_DISPLAY_NAMES` | `pi: "Pi", // loom:` | U | Upstream's `grok:` line, Loom's `pi:` line, upstream's `cursor:` line. (Upstream's `cursor` fallback reads "Grok Build"; upstream's own slip, left as written) | no |

#### Tests: `apps/mobile/src/lib/filePreview.test.ts`, `apps/mobile/src/features/files/ThreadFilesRouteScreen.test.tsx`, `apps/desktop/src/preview/Manager.test.ts`

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `filePreview.test.ts` 1 @450 | 338/0o | #49319 deleted the playback matrices (`it.each` over role, origin, kind, playback) | one Loom block (@505 to @513) re-points the deleted case's file-link lookup at Loom's index lookup (`locateFiles`) | T: drop | Drop all 338 lines. The case tested upstream's playback; Loom only adapted its mock. Loom's relative-link lookup keeps its own test (`apps/mobile/src/features/threads/messageFileLinks.loom.test.ts`). Loom's mocks above (@121, @185, @199, @275) stay for the surviving cases | no |
| `ThreadFilesRouteScreen.test.tsx` | UD | #49319 deleted the file | DL-2649's mock of `MdxDocumentView.loom` so the upstream suite loads | T: drop | Accept the deletion (`git rm`). The mock only let upstream's test load; `MdxDocumentView.loom.test.tsx` tests Loom's view | no |
| `Manager.test.ts` 1 @2041 | 110/1c | #49319 deleted the two picture-in-picture tests | 108 base lines of those tests, then Loom's renamed title (same-document navigation keeps the pick) | T: keep Loom, drop base | Keep Loom's last 2 lines (`// loom: same-document navigation keeps the pick too` and `effectIt.effect("keeps element picking active during subframe and same-document navigation", () =>`); drop the other 108 and upstream's 1. Loom's added assertion (@2208) and `Manager.ts`'s marked guard (@2561) merged intact | no |

### Silently merged files in this zone Gate 2 should read
- `apps/mobile/src/features/threads/threadListV2.ts` @423: `export const resolveThreadListV2RowStatus = resolveThreadListRowStatus;` merged outside the markers and bypasses Loom's flag. Fix under "Unmarked files". The one silent loss in the zone.
- `apps/mobile/src/features/threads/thread-row-emphasis.ts`: #48707 retyped `shouldFadeThreadRow` to `ThreadListStatus`; with Loom's wider row status it no longer type-checks at the row (fix below).
- `apps/mobile/src/features/threads/ThreadFeed.tsx` @3690 to @3760 with `apps/mobile/src/features/files/filePath.ts` @79: #49479 resolves a markdown link's `../` against the message file's folder; Loom's relative-path lookup (messageFileLinks.loom) runs first for a path missing at the workspace root. Both reach the same file for a normalised path; read that Loom's lookup still gets the paths it was built for.
- `apps/mobile/src/features/threads/ThreadDetailScreen.tsx` (#47948 MCP servers): Loom's `useDispatchJump` (@173, @997) intact; its module's import breaks (below).
- `apps/mobile/src/features/home/HomeRouteScreen.tsx` (#49806, #49756): Loom's widened `onSelectThread` (@103) intact; upstream's route handler remembers the search for every row, Loom's included.
- `apps/mobile/app.config.ts` (#45139 launch screen): Loom's build stamp and install permission (@14, @323, @488) intact.
- `apps/mobile/src/components/ComposerContextSheet.tsx` @296 to @308 and `apps/mobile/src/features/threads/PendingUserInputCard.tsx` @130: Loom's `gt("…")` calls inside files #46460 converted to tagged form (I18N edit below).
- `apps/mobile/src/features/review/reviewCommentSelection.ts`: the "lost declarations" in `lostdecls-automerged.txt` are re-exports (upstream moved them to `@t3tools/shared/reviewCommentFormat`; the file re-exports them @19). Loom's `mdxAnchor` line (@329) intact. No action.
- `apps/desktop/src/preview/Manager.ts`: `fitPictureInPictureContentSize` and `isPreviewEditingShortcut` lost `export` (#49319); no Loom file uses them. No action.

Every line mentioning `loom` in the 17 silently merged mobile files and 2 desktop files is present in the trial file (`silent-overlap.md`, mobile 39/39, desktop 3/3).

### Unmarked files S1 must edit
- `apps/mobile/src/features/workstream/dispatchJump.loom.ts` l.8: `import type { ThreadFeedEntry } from "@t3tools/client-runtime/work-log/thread-feed";` in place of `"../../lib/threadActivity"`. #49141 moved `apps/mobile/src/lib/threadActivity.ts` to `packages/client-runtime/src/work-log/threadFeed.ts` (exported as `./work-log/thread-feed`; upstream's own `thread-feed-item-size.ts` l.2 imports it so). `ThreadFeedHistoryControls` is still exported by `ThreadFeed.tsx` (upstream l.429).
- `apps/mobile/src/features/threads/useFilteredThreadSearch.loom.ts`: the three-way split under "Re-application", which also replaces `projectIds` with `projectIdsByEnvironment` (#47191 renamed the scope field; without it this file does not type-check).
- `apps/mobile/src/features/threads/useThreadListSearchMatches.ts`: the `ThreadSearchScope` import and `...input.loomScope` spread (under "Re-application").
- `apps/mobile/src/features/threads/threadListV2.ts` @423: `// loom: 3d-3, a row shows a Loom flag before the failure-seen rule` / `export const resolveThreadListV2RowStatus = (thread: ThreadListRowStatusInput & Pick<EnvironmentThreadShell, "source">): ThreadListV2Status => rowAttentionOf(thread) ?? resolveThreadListRowStatus(thread);` (add `type ThreadListRowStatusInput` to the `thread-status` import). Without it no phone row shows "Needs guidance", "Awaiting acceptance", "Error" or "Awaiting orchestrator", and it compiles.
- `apps/mobile/src/features/threads/thread-list-v2-items.tsx` @1248 to @1255: `status` is now `ThreadListV2Status` and `shouldRecedeThreadListRow` and `shouldFadeThreadRow` take `ThreadListStatus`. Add `const emphasisStatus = rowAttentionOf(thread) === null ? resolveThreadListRowStatus(thread) : "input"; // loom: 3d-3, a flagged row never recedes or fades, as a question does` and pass `status: emphasisStatus` to both. Import `rowAttentionOf` beside the merged `attentionLabel, pendingQuestionOf` import (l.37) and `resolveThreadListRowStatus` from `@t3tools/client-runtime/state/thread-status` (l.35). Before the merge a flagged row never faded (base `shouldRecedeThreadRow` faded only working and waiting); "input" keeps that under upstream's new rule.
- `apps/mobile/src/features/keyboard/CommandPalette.tsx` @710, `apps/mobile/src/components/ComposerContextSheet.tsx` @296 to @308, `apps/mobile/src/features/threads/PendingUserInputCard.tsx` @130: Loom's `gt("…")` calls to upstream's tagged form (Rule I18N, #46460 converted every upstream call in `apps/mobile`; at `4cf5a21959` none is left): ``gt`Document` ``, ``gt`Section` ``, ``gt({ context: "noun, field label" })`Answer` ``, ``gt`Verdict` ``, ``gt({ context: "noun, field label" })`Comment` ``, ``gt`Quoted` ``, ``gt`Asked just now` ``, ``gt`Asked ${{ age }} ago` ``, ``gt`Untitled thread` ``. Whether the call form still works under GT v12 was not verified (`babel.config.js` lowers tagged templates to calls, so it may); the tagged form is what Rule I18N asks either way.
- `apps/mobile/src/features/layout/workspace/workspace-tabs-state.test.ts` l.203: `vi.mock("../../pull-requests/PullRequestFilterMenuContext", …)` names a file deleted before the base (#25614); the same mock is at the base (l.282). Upstream's own file, untouched by Loom: **no edit**.

### Left for the integration tracks (S2)
- Typecheck `apps/mobile`, `packages/client-runtime`, `apps/desktop`: the proof for the search split, the `projectIdsByEnvironment` rename, the two status wrappers and the emphasis mapping. `vp run lint:mobile` for unused imports (`messageSearchTokens`, `requestThreadMessageJump`, `threadSearchSubject`, `isShownUnderParent`, `isListedThreadLineage` must all be gone).
- Tests: `apps/mobile/src/features/threads/threadListV2.test.ts` (upstream's, 39 cases after #49756; it calls `resolveThreadListV2RowStatus` at l.201 to l.202 and must still pass with the wrapper), `apps/mobile/src/lib/filePreview.test.ts` (the surviving cases with Loom's mocks: if a surviving case taps a relative link, re-point its `audio.query` mock as Loom did @505 to @513), `apps/desktop/src/preview/Manager.test.ts`, Loom's `goalTaskRows`, `laneLayout`, `workstreamNavigation`, `ControlCard`, `MdxDocumentView`, `messageFileLinks` tests.
- No mobile test covers Loom's attention status on a row (3d-3). Rule T's precedent (#598) says this is the kind of silent loss a test would have caught: a two-case test beside `threadListV2.test.ts` ("a Loom flag outranks Working", "a flagged working thread stays out of the Working shelf") in a `threadListV2.loom.test.ts` is worth its ten lines. Recommended, not required.
- Live check (the phone pass after the deploy, not runnable on the agent host): see the findings file's seam 2 list.
