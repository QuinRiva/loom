## Appendix B.8: web sidebar, palette, settings (17 files, 29 hunks, 135 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list. The 135 counts `loom:` lines in Loom's whole version of the 17 files; every one missing from the merged text sits inside a hunk below (checked with `.artifacts/pull18-measure/scratch/sidebar/loomlines.py`).

**S0 note (DL-3012).** The search project chip's contract across B.8, B.9 and B.10 is §7.3's first row; where this file's cross-lane text proposes another shape, §7.3 wins. This file's own `Sidebar.tsx` hunk 4 resolution already matches it.

**What upstream did to this area.** #48707 (4 Dec) moved the sidebar's shelf model into `packages/client-runtime/src/state/threadList.ts` so the phone shares it: `partitionThreadList` now sorts threads into Pinned, Active, Working, Snoozed and Settled, and `filterVisibleThreadListThreads` replaces the web's `filterSidebarV2VisibleThreads` everywhere (`Sidebar.logic.ts`, `routeReveal.ts`, project sorting). Search: #47191 stops subagents and remote delegates flooding multi-environment search (`filterSearchableThreads`, per-environment project scope `projectIdsByEnvironment` replacing `projectIds`, environment labels in ranking); `searchSidebarThreads` became `searchThreadList` with a 50-title cap; #45130 remembers recent searches (`useSearchQueryHistoryStore`); #49108 stops the list scrolling when the pointer lands on a half-hidden row (`scrollActiveSearchResult`); #50269 ranks exact message phrases first in the palette (`quality` on the content match). #50259 dropped `activeReorderableThreadKeys`. #46460 moved every UI string to General Translation v12: `gt\`…\`` and `gt({ context })\`…\`` tagged templates; upstream has no `gt("…")` call left anywhere. Settings: #45136 adds "Navigation entries" (General → Sidebar), #47948/#47943 a Tools page (MCP servers) shown only with the Labs MCP gateway on, #46435 wraps the footer notices in one block.

**What is not mechanical.** Two Loom sidebar rules lived inside code upstream moved to client-runtime, so the merge drops them without a conflict on the lines that matter: **side threads nesting under their host row** (Loom's `isTopLevelRow` filter, in the deleted `filterSidebarV2VisibleThreads`) and **a flagged thread staying in the inbox rather than the Working shelf** (Loom's `inbox()` clause, in the replaced partition loop). Both are re-homed as arguments to upstream's `partitionThreadList` (Sidebar.tsx hunk 2, plus one helper in Loom's own `Sidebar.logic.loom.ts`). Wrongly resolved, both compile, and on the cockpit 13 live document-query side threads would show twice (as their own row and under their host) and 7 handoff drafters would appear as rows (`loom_thread_workstream` joined to `orchestration_v2_projection_threads`, read-only, 7 Dec). Second, Loom's search switches still pass `projectIds`, which upstream's search scope no longer reads (cross-lane with B.9, §7.3). Gate 1 reads Sidebar.tsx hunks 2, 4, 5, 6 and 9, and the two re-homing edits.

### Paths in this zone

- `apps/web/src/components/Sidebar.tsx` · 9 hunks · 29 `loom:` lines · [1/2c@53] [13/41c@702] [15/1c@1215] [6/16c@1313] [5/7c@1530] [5/9c@1565] [1/2c@1619] [0/2B@1721] [38/5c@3727]
- `apps/web/src/components/sidebar/SidebarThreadRow.tsx` · 2 hunks · 36 `loom:` lines · [12/8c@922] [3/3c@1000]
- `apps/web/src/components/CommandPaletteThreadItems.tsx` · 3 hunks · 22 `loom:` lines · [5/1c@150] [3/3c@222] [2/1c@341]
- `apps/web/src/components/CommandPalette.tsx` · 2 hunks · 11 `loom:` lines · [1/7c@609] [5/5c@1127]
- `apps/web/src/components/CommandPalette.logic.ts` · 2 hunks · 4 `loom:` lines · [5/6c@216] [10/1c@505]
- `apps/web/src/components/Sidebar.logic.ts` · 1 hunk · 8 `loom:` lines · [41/0o@577]
- `apps/web/src/components/Sidebar.logic.test.ts` · 1 hunk · 1 `loom:` line · [96/0o@836]
- `apps/web/src/components/sidebar/SidebarChrome.tsx` · 1 hunk · 2 `loom:` lines · [5/6c@324]
- `apps/web/src/components/settings/SettingsPanels.tsx` · 2 hunks · 6 `loom:` lines · [2/1c@605] [2/1c@2376]
- `apps/web/src/components/settings/settingsSearch.ts` · 1 hunk · 5 `loom:` lines · [1/1c@1811]
- `apps/web/src/components/settings/settingsSearch.test.ts` · 1 hunk · 1 `loom:` line · [44/2c@100]
- `apps/web/src/components/settings/AddProviderInstanceDialog.environment.browser.test.tsx` · 2 hunks · 2 `loom:` lines · [10/0o@133] [47/0o@257]
- `apps/web/src/components/settings/ProjectDefaultsSettings.logic.test.ts` · 1 hunk · 1 `loom:` line · [29/0o@89]
- `apps/web/src/hooks/useThreadActionMenu.test.ts` · 1 hunk · 4 `loom:` lines · [6/2c@193]
- `apps/web/src/components/settings/IntegrationsSettings.browser.test.tsx` · UD · 1 `loom:` line
- `apps/web/src/components/settings/LabsSettingsPanel.scope.browser.test.tsx` · UD · 1 `loom:` line
- `apps/web/src/components/usage/UsageProviderChart.test.ts` · UD · 1 `loom:` line

### Per-hunk doctrine

#### `apps/web/src/components/Sidebar.tsx` (9 hunks, 29 `loom:` lines)

Upstream: #48707 (partition into client-runtime), #47191 (search scope per environment, `filterSearchableThreads`, environment labels), #45130 (recent searches), #49108 (`scrollActiveSearchResult`), #50259 (drags; `activeReorderableThreadKeys` gone), #49475 (`isSearchingThreads` moved up for `useQuietThreadShells`). Loom's delta (`git diff 46f558a487 origin/main -- apps/web/src/components/Sidebar.tsx`): the attention inbox clause (3d-3), the side-thread host-row route mapping, and the search switches, shell-less roots and sub-thread rows (#626 to #628). Rule D for hunks 2 and 4 to 9, U for 1 and 3.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @53 | 1/2c | #47191 imports | `type EnvironmentThreadSearchMatch, // loom` | U | All three lines: `type EnvironmentThreadSearchMatch, // loom`, `filterSearchableThreads,`, `groupProjectIdsByEnvironment,`. | no |
| 2 @702 | 13/41c | #48707 `partitionThreadList`; #50259 | Loom's old partition loop: `inbox()` with `rowAttentionOf(thread) === null // loom: 3d-3 — a flagged thread stays in the inbox`; `visible` (from the deleted `filterSidebarV2VisibleThreads`, which carried the side-thread rule) | D | Take upstream's 41 lines with three edits. (a) `threads,` becomes `threads: sidebarTopLevelThreads(threads), // loom: side threads nest under their host` (helper: edit A below). (b) `isWorking: inboxObservation.isWorking,` becomes `isWorking: (thread) => inboxObservation.isWorking(thread) && rowAttentionOf(thread) === null, // loom: 3d-3 — a flagged thread stays in the inbox`. (c) In `overrideThread`, `: workingShelfEnabled && isThreadWorking(projected)` becomes `: workingShelfEnabled && isThreadWorking(projected) && rowAttentionOf(projected) === null // loom: 3d-3`. Drop all 13 Loom lines (base loop; `activeReorderableThreadKeys` no longer exists). Leave `inboxReturns.observe(… threads …)` and the outer `threads` uses (`pinnedKeysById`, `activeKeysById`) on the unfiltered list, as Loom's version did. | reads |
| 3 @1215 | 15/1c | #49475 moved `isSearchingThreads` above `useQuietThreadShells` | `routeRowThreadKey` through `sidebarHostRowThreadId` (a side thread's route highlights its host row) | U | Loom's lines except its last (`const isSearchingThreads = …`), which upstream now declares at @1201; a second `const` would not compile. | no |
| 4 @1313 | 6/16c | #47191 `searchEnvironmentLabels`, `projectIdsByEnvironment` | `useThreadSearchSwitches`; `...threadSearchSwitches.filters`; scope as `projectIds` | D, E | `const threadSearchSwitches = useThreadSearchSwitches(threadSearchQuery); // loom`, then upstream's `searchEnvironmentLabels` block, then `useThreadSearch(connectedEnvironmentIds, threadSearchQuery, {` with `...threadSearchSwitches.filters, // loom: the picker below stays the project switch` first, then upstream's `projectIdsByEnvironment` and `environmentLabels` spreads. Loom's `projectIds` line goes (Rule E: upstream's per-environment form). The sidebar never sets the switches' `projectIds` (its chips take no `project`), so nothing else is lost here. | reads |
| 5 @1530 | 5/7c | #47191 subject with project title and environment label | a root with no shell ranks by its match | D | Loom's three-line `if (!thread && shelllessMatchKeys.has(…)) { return { title: match.title, activityAt: Date.parse(match.updatedAt) }; }` with its `// loom:` comment, then upstream's `return thread ? threadSearchSubject(thread, searchProjectTitleOf(thread), searchEnvironmentLabelOf?.(thread)) : undefined;`. | reads |
| 6 @1565 | 5/9c | `searchThreadList` (renamed from `searchSidebarThreads`), `titleLimit: 50` | `shelllessSearchResults` | D, E | Upstream's `searchThreadList(searchCandidates, …, { projectTitleOf, environmentLabelOf, titleLimit: 50 });` (its 7 lines up to `});`), then Loom's `// loom: their hits rank among the message rows …` and `const shelllessSearchResults = …` (3 lines). Drop upstream's `const threadSearchResults = [...]`: Loom's `threadSearchRows` (merged, @1595) replaces it; its three remaining upstream readers are hunk 7, hunk 9 and edit C. | reads |
| 7 @1619 | 1/2c | #49108 | count includes shell-less and sub-thread rows | U | `const count = threadSearchResultKeys.length; // loom: + roots with no shell` then `setScrollActiveSearchResult(true);`. | no |
| 8 @1721 | 0/2B | #45130 remember the query on open | Loom removed `const ref` (`openThreadSearchTarget` builds it) | D | `useSearchQueryHistoryStore.getState().remember(threadSearchQuery);` only; drop `const ref = …` (unused, lint fails). Add the same line, marked `// loom: remembered like a listed row (#45130)`, as the first line of `selectShelllessSearchResult` and after the fold `return` in `selectSubThreadSearchRow` (@1746, @1751). | no |
| 9 @3727 | 38/5c | #49108 `isHighlighted`, `scrollIntoView` | `threadSearchRows.map` drawing sub-thread, shell-less and listed rows | D | Loom's 38 lines, then upstream's `const isHighlighted = activeSearchResultIndex === index;` after `const threadKey = row.key;` (the merged `SidebarSearchResultRow` below reads it). In Loom's two rows, `onHighlight={() => setActiveSearchResultIndex(index)}` becomes `onHighlight={() => { setScrollActiveSearchResult(false); setActiveSearchResultIndex(index); }}` as upstream's row does; `SubThreadSearchResultRow` also gets `scrollIntoView={activeSearchResultIndex === index && scrollActiveSearchResult}` (edit D). | reads |

**Edits in this file outside the hunks:**

- **C.** @1758, `if (event.key === "Enter" && threadSearchResults.length === 0)` becomes `if (event.key === "Enter" && threadSearchResultKeys.length === 0) // loom: + roots with no shell` (typecheck finds it).
- Import `sidebarTopLevelThreads` beside `sidebarHostRowThreadId` on the existing `./Sidebar.logic.loom` line.
- **Check:** `rg -n "threadSearchResults\b|searchSidebarThreads|activeReorderableThreadKeys|filterSidebarV2VisibleThreads|projectIds:" apps/web/src/components/Sidebar.tsx` finds nothing, and `rg -c loom apps/web/src/components/Sidebar.tsx` is at least the 41 of Loom's version.

Silently merged and intact: no `clearThreadSearch()` in any select function (search results stay open, §8.2); `ThreadSearchFilterChips` under the box (@3705); `shelllessMatchKeys` (@1492); `threadSearchShowsExcerpt` in `threadSearchMatchByKey`; `messageOrder` keyed on `threadSearch.key`; the goal menu (`readLoomGoal`, `showWithLoomGoalMenu`, `runGoalMenuAction`) and `GoalFormDialogHost`.

#### `apps/web/src/components/sidebar/SidebarThreadRow.tsx` (2 hunks, 36 `loom:` lines)

Upstream: #48707 renamed `shouldRecedeSidebarThread` to `shouldRecedeThreadListRow`; #46460 the status labels to tagged templates. Every pull 17 re-homing (rollup and goal pills with the Provider item, cache ring, question header and wait age, agent-started rail, side-thread sub-rows) is in the merged text.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @922 | 12/8c | #48707 rename | `loomAttention`, `loomSubThreadsUnsettled`, recede guard, `upstreamRunStatus` | E | Loom's 12 lines with `shouldRecedeSidebarThread(` renamed `shouldRecedeThreadListRow(`. Keep `const upstreamRunStatus =`: the merged @1018 builds `runStatus` from it, then `topStatus` puts Connecting/Reconnecting/Offline first (a lost connection outranks Loom's attention, §8.2). | reads |
| 2 @1000 | 3/3c | #46460 | the Waiting arm for unsettled sub-threads | D, I18N | Loom's arm in v12 form: `label: gt({ context: "thread status" })\`Waiting\`,`, `icon: "waiting" as const,`, `className: "text-muted-foreground",`. Upstream's Done lines go (git paired them; the Done arm is the merged `isUnread` arm below). Also edit the merged @1012: `gt("Done", { $context: "thread status" })` becomes `gt({ context: "thread status" })\`Done\``. | reads |

#### `apps/web/src/components/CommandPaletteThreadItems.tsx` (3 hunks, 22 `loom:` lines)

#47191 dropped `delegatedUnderParent` from `buildThreadActionItems` (it now filters with `filterSearchableThreads`); #50269 adds `hasInteractedWithResults` (locks the shown order) and `quality` on the content match.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @150 | 5/1c | #47191 | the project chip narrows titles | D | Loom's four lines (`threads: projectIds === undefined // loom: project chip ? threads : threads.filter(…)`), without `delegatedUnderParent,` (no longer declared). | no |
| 2 @222 | 3/3c | #50269 | `searchSwitches` input | U | `readonly hasInteractedWithResults?: boolean;` and `readonly searchSwitches: ReturnType<typeof useThreadSearchSwitches>; // loom`, then `const { activeThread, threadSearchQuery, hasInteractedWithResults = false, searchSwitches } = input; // loom: searchSwitches`. | no |
| 3 @341 | 2/1c | #50269 | `matchedThreadId`, `matchedThreadTitle` | U | `quality: match.quality,` then Loom's two lines. | no |

Outside the hunks: @296 `gt("Untitled thread")` becomes `gt\`Untitled thread\`` (I18N). The project chip's `projectIds` reaching the server search is a B.9 contract (§7.3, the switches' `projectIds`).

#### `apps/web/src/components/CommandPalette.tsx` (2 hunks, 11 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @609 | 1/7c | #50269 `previousThreadSearchQuery` | `useThreadSearchSwitches` | U | Upstream's seven lines, then `const threadSearchSwitches = useThreadSearchSwitches(threadSearchQuery); // loom`. | no |
| 2 @1127 | 5/5c | #50269 | `threadSubRows`, `searchSwitches` | U | `threadSubRows, // loom`, `} = useCommandPaletteThreadItems({`, `activeThread: activeThread ?? null,`, `threadSearchQuery,`, upstream's `hasInteractedWithResults: …` (two lines), `searchSwitches: threadSearchSwitches, // loom`. | no |

Outside the hunks (I18N): @1974 `gt("Dismiss all notifications")` and @1987 `gt("Deploy Loom")` become `gt\`Dismiss all notifications\`` and `gt\`Deploy Loom\``. Silently merged: #49354's pinned environments, the "Open workflows" item (only when an environment has workflows on), the switches' chips and `withPaletteSubThreadItems`.

#### `apps/web/src/components/CommandPalette.logic.ts` (2 hunks, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @216 | 5/6c | #50269 `quality` | content match as a `Pick` of the search contract (every source, the sub-thread) | D | Loom's type, extended: `export type CommandPaletteThreadContentMatch = Pick<OrchestrationThreadSearchMatch, "source" \| "snippet" \| "matchedThreadId" \| "matchedThreadTitle"> & { readonly query: string; readonly quality?: number \| undefined };` with its `// loom:` comment. `quality` is spelled out rather than picked because upstream assigns a possibly undefined value (exact optional types). | no |
| 2 @505 | 10/1c | #47191 `filterSearchableThreads` | `isListedThread(thread.source)` hides unattended side threads (handoff drafters) | D | `const visibleThreads = filterSearchableThreads(input.threads).filter((thread) => isListedThread(thread.source)); // loom: unattended side threads (/handoff drafters) stay hidden unless flagged`. Loom's `isShownUnderParent`/`delegatedUnderParent` lines go with upstream's (both undeclared now). | reads |

#### `apps/web/src/components/Sidebar.logic.ts` (1 hunk, 8 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @577 | 41/0o | #48707 moved it to `client-runtime/state/threadList.ts` as `filterVisibleThreadListThreads` | `filterSidebarV2VisibleThreads` with `isTopLevelRow(thread.source, hosted)` | D (move) | Drop all 41 lines. The side-thread predicate is re-homed by edit A and applied in Sidebar.tsx hunk 2 and here at @1308 (edit B). DL row: function moved upstream, Loom's predicate now in `Sidebar.logic.loom.ts`. | reads |

**Re-homing edits** (outside any marker):

- **A.** `apps/web/src/components/Sidebar.logic.loom.ts` (Loom-only): import `isTopLevelRow` from `@t3tools/client-runtime/state/loom/sideThread` and add
  `/** Threads that take a sidebar row: a side thread nests under its live host instead (isTopLevelRow). */`
  `export const sidebarTopLevelThreads = <T extends SidebarShell>(threads: readonly T[]): T[] => { const hosted = sidebarHostedThreadIds(threads); return threads.filter((thread) => isTopLevelRow(thread.source, hosted)); };`
- **B.** `Sidebar.logic.ts`: replace the two Loom import lines @50-51 (`sidebarHostedThreadIds`, `isTopLevelRow`; unused after hunk 1) with `import { sidebarTopLevelThreads } from "./Sidebar.logic.loom"; // loom: side threads nest under their host`; in `sortSidebarV2ProjectGroups` (@1308) `filterVisibleThreadListThreads(threads, { delegatedUnderParent })` becomes `filterVisibleThreadListThreads(sidebarTopLevelThreads(threads), { delegatedUnderParent }) // loom: side threads nest under their host`, which keeps the merged `// loom: + source` type bound meaningful.
- `apps/web/src/components/sidebar/routeReveal.ts` (upstream's change, no Loom line) needs nothing: it tests one thread at a time, and a nested side thread's route already reveals its host row (Sidebar.tsx hunk 3).

#### `apps/web/src/components/sidebar/SidebarChrome.tsx` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @324 | 5/6c | #46435 footer notices in one block with half the gap | `SubscriptionMeter` above the utility row | D | Upstream's six lines, with Loom's `{/* loom: subscription meter, above the utility row. */}` and `<SubscriptionMeter />` as the block's last children, after `<SidebarUpdateArchitectureWarning />` and before `</div>`, so the meter keeps its place directly above the icons with the notices' spacing. S4 looks at the footer once. | no |

#### `apps/web/src/components/settings/SettingsPanels.tsx` (2 hunks, 6 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @605 | 2/1c | #46460 | `...loomAutoOpenChangedLabels(settings), // loom: 3d-4` | U, I18N | Upstream's `gt\`Diff layout\`` line, then Loom's line. | no |
| 2 @2376 | 2/1c | #46460 | `LoomDeployRows` under Maintenance → Updates | U, I18N | Upstream's `<SettingsSection id="updates" title={gt\`Updates\`}>`, then Loom's `<LoomDeployRows environmentIds={scope.environmentIds} /> {/* loom: deploy row */}`. | no |

No Loom settings row moved: the Deploy row stays first in Maintenance → Updates, the Workstream auto-open and Context meter rows in Maintenance → Background activity (@2481); upstream's new rows land elsewhere (Navigation entries in General → Sidebar; Tools page).

#### `apps/web/src/components/settings/settingsSearch.ts` (1 hunk, 5 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1811 | 1/1c | #47943 `mcpGatewayOnly` | `loomDeployOnly` | U | `(!item.mcpGatewayOnly \|\| availability.hasMcpGatewayEnvironment === true) &&` then `(!item.loomDeployOnly \|\| availability.canDeployLoom === true), // loom: deploy row`. | no |

#### Tests (Rule T)

| File, hunk | Shape | Upstream PR | What Loom's lines test | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `settingsSearch.test.ts` 1 @100 | 44/2c | #47948 Tools page; #49319 deleted the next three cases | "finds the Context meter by its old and new names" (`loom-context-meter`, Loom's search item); the other three cases (side-thread open target, Scheduled tasks, normalised substrings) are upstream's | T keep | Upstream's two `/settings/tools` lines; after that test's closing `});`, Loom's case verbatim with its `// loom:` comment. Drop the three upstream cases. It is the only test of Loom's search entry. | no |
| `Sidebar.logic.test.ts` 1 @836 | 96/0o | #49319, #48707 (the moved-copy case now in `client-runtime/state/threadShell.test.ts` l.765) | upstream's cases; Loom's only line is a `source` fixture for its old type | T drop | Take the deletion. No test ever covered the side-thread rule in the sidebar; `client-runtime/state/loom/sideThread.test.ts` covers `isTopLevelRow` itself. | no |
| `AddProviderInstanceDialog.environment.browser.test.tsx` 1 @133, 2 @257 | 10/0o, 47/0o | #49319 | upstream's cases adapted to pi leading the driver list | T drop | Take both deletions. `configureCodexManually` (@126) stays: upstream's surviving first case calls it. | no |
| `ProjectDefaultsSettings.logic.test.ts` 1 @89 | 29/0o | #49319 | a saved default model hidden in the picker is kept (DL-913) | T drop | Take the deletion: `apps/web/src/modelSelection.test.ts` "resolves the hidden default and its traits" (l.1078, `loom:` marked) covers the same rule, provided its zone keeps it (that file is conflicted). | no |
| `useThreadActionMenu.test.ts` 1 @193 | 6/2c | #49319 deleted "offers find only to a header…" | that test's Loom `vi.waitFor` for the goal read | T drop | Upstream's two lines. The surviving `delete` recheck needs no wait: the goal read is awaited only for a thread with a goal. | no |
| `IntegrationsSettings.browser.test.tsx` | UD | #49319 | fixture field `remoteEditorSshHost: null` | T drop | Take the deletion. | no |
| `LabsSettingsPanel.scope.browser.test.tsx` | UD | #49319 | the same fixture field | T drop | Take the deletion. | no |
| `UsageProviderChart.test.ts` | UD | #49319 | pi first in the usage chart's band order | T drop | Take the deletion. The order is the `loom:`-marked key order of `apps/web/src/components/usage/usageProviders.ts` l.14; the unmarked sweep guards the marker and a reader sees the order, so a test adds little. | no |

### Silently merged files in this zone Gate 2 should read

- `apps/web/src/components/sidebar/routeReveal.ts`: now calls `filterVisibleThreadListThreads`; read with the A/B edits (no change needed, reason above).
- `packages/client-runtime/src/state/threadList.ts` (new upstream, added cleanly): the shared partition. Loom adds nothing here; the phone's Loom rules on it are B.10's.
- `apps/web/src/hooks/useThreadActionMenu.ts` (11 `loom` lines, all merged): #47234 adds "Move to project"; the goal submenu still opens first. Cmd+K settle, pin and snooze still come from upstream's `CommandPaletteThreadActions.tsx` (not touched this week).
- `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` (4 `loom` lines): `canDeployLoom` beside upstream's new `hasMcpGatewayEnvironment`.
- `apps/web/src/keybindings.ts` (7 `loom` lines): #50074's indexed lookup still sorts candidates last-first (`candidates.sort((left, right) => right - left)`, trial l.273), so DL-2670's ordering still decides.

### Unmarked files S1 must edit

- `apps/web/src/components/Sidebar.logic.loom.ts`: edit A.
- `apps/web/src/components/Sidebar.logic.ts`: edit B.
- `apps/web/src/components/Sidebar.tsx` @1758: edit C.
- **D.** `apps/web/src/loom/SubThreadSearchResultRow.tsx`: a `scrollIntoView: boolean` prop; `ref={props.scrollIntoView ? scrollIntoView : undefined}` instead of `props.isHighlighted`. Without it, with Sub-threads on, a pointer landing on a half-hidden sub-thread row scrolls the list, the bug #49108 fixed for upstream's rows.
- I18N conversions in merged text: `SidebarThreadRow.tsx` @1012, `CommandPaletteThreadItems.tsx` @296, `CommandPalette.tsx` @1974 and @1987 (above).

### Left for the integration tracks (S2)

- **Typecheck, expected errors if resolved wrongly:** `threadSearchResults` undefined (Sidebar.tsx), duplicate `isSearchingThreads`, `shouldRecedeSidebarThread` undefined, `delegatedUnderParent`/`isShownUnderParent` undefined (palette), `quality` missing on `CommandPaletteThreadContentMatch`, unused `ref` and unused imports in `Sidebar.logic.ts`. Not caught by typecheck: edit A not applied (side threads listed twice), the `rowAttentionOf` clauses dropped (flagged working threads on the Working shelf), Loom's `projectIds` spread (§7.3, the switches' `projectIds`). Gate 1 reads those.
- **I18N lint:** whether `gt("…")` still compiles under GT v12 is not verified (no `node_modules` in the trial); upstream has none left and no `$context` option anywhere, so convert regardless.
- **Tests:** `Sidebar.browser.test.tsx`, `Sidebar.search.browser.test.tsx` (#49108's scroll case; #30278's results-stay case), `CommandPalette.composition.browser.test.tsx`, `settingsSearch.test.ts`, `useThreadActionMenu.test.ts`, `client-runtime` `sideThread.test.ts`.
- **S4 live checks:** a host thread with an open document query shows the query as a sub-row only, not as its own row; a working thread with a Loom flag sits in the inbox, not the Working shelf (Working shelf on); sidebar search with Sub-threads on, hover a half-hidden sub-thread row: the list does not jump; palette project chip narrows message hits to the project; footer meter sits directly above the icons.
