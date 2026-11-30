## Appendix B.9: contracts, client-runtime and mobile (11 files, 17 hunks, 92 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

Three of the 17 hunks are not what their shape says: `ThreadRouteScreen.tsx`'s 117/0 and `ThreadFilesRouteScreen.tsx` hunk 2's 19/0 are upstream **moves** (keeping Loom's side resurrects dead code or declares `fileQuery` twice), and `thread-list-v2-items.tsx` hunk 2's 150/3 is base row markup upstream replaced with configurable row lines (#42576), so Loom's two row features are re-applied onto upstream's `ThreadRowLines`. Everything else is a union.

### Paths in this zone
- `apps/mobile/src/Stack.tsx` · 1 hunk · 2 `loom:` lines · [9/3c]
- `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` · 5 hunks · 8 `loom:` lines · [2/2c] [19/0o] [5/1c] [2/1c] [2/4c]
- `apps/mobile/src/features/threads/ThreadNavigationSidebar.tsx` · 2 hunks · 12 `loom:` lines · [1/1c] [2/3c]
- `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` · 1 hunk · 3 `loom:` lines · [117/0o]
- `apps/mobile/src/features/threads/thread-list-v2-items.tsx` · 2 hunks · 10 `loom:` lines · [1/5c] [150/3c]
- `apps/mobile/src/features/threads/threadListV2.ts` · 1 hunk · 11 `loom:` lines · [1/2c]
- `packages/client-runtime/src/state/commandPermissions.test.ts` · 1 hunk · 2 `loom:` lines · [57/13c]
- `packages/client-runtime/src/state/threadSearch.ts` · 1 hunk · 7 `loom:` lines · [1/1c]
- `packages/contracts/src/orchestrationV2.ts` · 1 hunk · 21 `loom:` lines · [1/1c]
- `packages/contracts/src/server.ts` · 1 hunk · 11 `loom:` lines · [10/2c]
- `packages/shared/src/serverSettings.ts` · 1 hunk · 5 `loom:` lines · [26/6c]

### Per-hunk doctrine

#### `apps/mobile/src/Stack.tsx` (1 hunk, 2 `loom:` lines)
Upstream added routes for workflows (#38884, `WorkflowRun`, `WorkflowStep`), the thread rows settings page (#42576, `SettingsThreadRows`) and continue-on-another-machine (#44775, `ThreadHandoff`); only the last lands on Loom's lines.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @832 | 9/3c | #44775 `ThreadHandoff` sheet route | `Workstream` page route (linking `${THREAD_LINKING_PREFIX}/workstream`) and `WorkstreamNode` sheet (mobile workstream view, Loom #614) | U | Loom's 9 lines, then `}),`, then upstream's 3 `ThreadHandoff` lines (whose `}),` is the shared line below the marker). No route-name collision: upstream's are `WorkflowRun`/`WorkflowStep`/`ThreadHandoff`, Loom's `Workstream`/`WorkstreamNode`. The Loom imports at @164 merged silently | no |

#### `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` (5 hunks, 8 `loom:` lines)
Upstream added EPUB previews (#44015), loads truncated files in full up to 8 MB through `useFullFileText` (#40631), and moved the `fileQuery` declaration above that hook. Loom's lines are the `.mdx` document view: markdown opens rendered, `.mdx` reads the 8 MB document budget, Refresh re-reads its text, "View source".

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @226 | 2/2c | #44015 EPUB opens as preview | `isMarkdownPreviewFile(path)` makes markdown open rendered | U | `filePreviewKind({ name: path }) === "epub" \|\|`, `filePreviewDelimiter({ name: path }) !== null \|\|`, `isMarkdownPreviewFile(path)) // loom: markdown opens rendered` | no |
| 2 @889 | 19/0o | #40631 moved `needsFileContents`/`fileQuery`/`fileData` up to @766 so `useFullFileText` can read `fileData` | Base declaration of the file read with Loom's `workspaceFileReadInput(cwd, relativePath)` | D (move) | **Drop all 19 lines** (keeping them declares `needsFileContents`, `fileQuery` and `fileData` twice). Re-apply Loom's one change at the moved site, @778: `input: workspaceFileReadInput(cwd, relativePath), // loom: .mdx reads web's document budget` in place of `input: { cwd, relativePath },`. It must stay: `preload-workspace-file.ts:52` preloads with the same input, so the screen's query key has to match it | reads |
| 3 @1088 | 5/1c | #44015 adds `isEpubFile` to the Refresh menu condition | `.mdx` gets the Refresh item | U | `(isBrowserFile \|\| isImageFile \|\| isVideoFile \|\| isAudioFile \|\| isEpubFile \|\| isMdxDocumentFile(relativePath)) // loom: .mdx` | no |
| 4 @1103 | 2/1c | #44015 | `.mdx` Refresh re-reads the text | U | `if (isMdxDocumentFile(relativePath)) return fileQuery.refresh(); // loom: re-read the text` then upstream's `if (isVideoFile \|\| isAudioFile \|\| isEpubFile) await assetPreview.refresh();` | no |
| 5 @1243 | 2/4c | #40631 `onRefresh` also bumps `fileRefreshCount` so the full text downloads again | `onViewSource` (MDX view's "View source") | U | Upstream's 4-line `onRefresh={() => { setFileRefreshCount(…); return fileQuery.refresh(); }}`, then Loom's `onViewSource={() => setModeOverride({ path: relativePath, mode: "source" })} // loom` | no |

Upstream's full-file download now does most of what Loom's 8 MB `.mdx` budget was for (an `.mdx` between 1 and 8 MB would load whole either way). Keeping Loom's budget costs nothing and saves the second download; folding it onto upstream's mechanism is a follow-up, not merge work.

#### `apps/mobile/src/features/threads/ThreadNavigationSidebar.tsx` (2 hunks, 12 `loom:` lines)
Upstream added the machine load warning (#44713, `OpenThread` from `HostPressurePill`) and an `onOpenThread` prop that opens a thread by id.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @15 | 1/1c | #44713 imports `OpenThread` | `threadSearchTarget` import (search hits open what their excerpt names, Loom #626) | U | Both imports | no |
| 2 @117 | 2/3c | #44713 `onOpenThread: OpenThread` | `onSelectThread` widened to `Pick<EnvironmentThreadShell, "environmentId" \| "id">` so a search hit with no shell opens | U | Loom's 2 lines (comment and widened `onSelectThread`), then upstream's doc comment and `readonly onOpenThread: OpenThread;`. Drop upstream's narrow `onSelectThread` line (declaring the prop twice is a type error). Both callers already pass a `Pick`-compatible handler: `HomeRouteScreen.tsx:84`, `WorkspaceThreadSidebar.tsx:88` | no |

#### `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` (1 hunk, 3 `loom:` lines)
#43024 ("thread switches commit less") deleted the `renderThreadRouteBody` closure and inlined its body in the component's `return`, now at @1177 in the trial file. Loom's side is that whole closure with one Loom line in it.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1038 | 117/0o | #43024 inlines the body | Base `renderThreadRouteBody` closure; its only Loom line is `workstream={workstream} // loom: workstream view` on `<ThreadHeader>` (the header's workstream action and breadcrumb, Loom #614) | D (move) | **Drop all 117 lines** (nothing calls `renderThreadRouteBody` any more; keeping it is dead code that still type-checks, so nothing would flag it). Add `workstream={workstream} // loom: workstream view` as the last prop of upstream's inlined `<ThreadHeader … onReturnToThread={props.onReturnToThread} />` at about @1187. The `useWorkstreamEntry` import (@125) and hook call (@382) merged silently and stay; `ThreadHeader.tsx` still takes the prop | reads |

#### `apps/mobile/src/features/threads/thread-list-v2-items.tsx` (2 hunks, 10 `loom:` lines)
Upstream made thread rows customisable (#42576): the hard-coded second line is gone and every row now draws through `ThreadRowLines` (@about 2270) from a layout stored on the device (`useThreadRowLayout`, `MOBILE_DEFAULT_STORED_LAYOUT`: top `projectIcon, title:wrap, time`; bottom `environment, spacer, pullRequest, agents`). It also added the machine load icon (#44713), the stacked earlier-provider icons (#44794), "Continue on another machine" in the row menu (#44775), and moved monospace text to the `font-mono` class (#43840). Loom's lines on this row: the waiting-question line (S4) and `WorkstreamRowEntries` (sub-thread rollup and the goal's tasks count, 3d-3 and Loom #617).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @107 | 1/5c | #44713 `ThreadHostPressureIcon` imports | `useWorkstreamBadge`, `WorkstreamRowEntries` import | U | Both | no |
| 2 @1671 | 150/3c | #42576 row lines; the 3 lines close upstream's `<ThreadRowLines … belowTitle={…} />` | Base bottom line (error, environment, PR badge with `MONO_FONT`, provider icons) with two Loom insertions: the `status === "input" && pendingQuestion` branch and `<WorkstreamRowEntries … />` | D | Take upstream's 3 lines; drop the other 147 (base markup upstream replaced, including the deleted `MONO_FONT` and `providerDrivers`). Re-apply Loom's two features onto upstream's `cardContent` (@1602) and `ThreadRowLines`, as in the three steps below | reads |

Re-application for hunk 2 (all in this file):

1. **Waiting question on the error's line.** Upstream's `error` prop already does what Loom's branch did: it takes the line under the title, replaces that line's text items and keeps its badges. In `cardContent`, extend upstream's `error={showsError ? {…} : null}` to:
   ```tsx
   error={
     showsError
       ? { /* upstream's object, unchanged */ }
       : status === "input" && pendingQuestion
         ? // loom: S4, a waiting question names itself and its age, as a failure's error does
           {
             text: [pendingQuestion.header, relativeTime(pendingQuestion.since)].filter(Boolean).join(" · "),
             className: selected
               ? selectedThreadRowColors.mutedForegroundClassName
               : "text-adaptive-indigo-600-300",
           }
         : null
   }
   ```
   `pendingQuestion` (@1022), `pendingQuestionOf` and `relativeTime` (@37, @38) merged silently.
2. **`ThreadRowLines` gets one Loom slot.** Add the prop `readonly loomEntries?: ReactNode; // loom: 3d-3 rollup and the goal's tasks count, drawn before the pull request`. In its `itemNode`, wrap the pull request item when the slot is set:
   ```tsx
   const node =
     token.id === "time" && status !== null
       ? status
       : token.id === "pullRequest" && props.loomEntries // loom: 3d-3
         ? <View className="flex-row items-center gap-2">{props.loomEntries}{threadRowItemNode(token, content)}</View>
         : threadRowItemNode(token, content);
   ```
   The wrapping `View` is needed because `renderItems` puts each item in a non-row `View`.
3. **Pass the slot from the row** (in `cardContent`), only when there is something to draw so an empty slot cannot keep a line from folding:
   ```tsx
   loomEntries={
     workstreamBadge || (thread.lineage.parentThreadId === null && thread.source.workstream?.goalId)
       ? ( // loom: 3d-3 sub-thread rollup, and the goal's tasks count (top-level rows only)
           <WorkstreamRowEntries
             environmentId={thread.environmentId}
             threadId={thread.id}
             badge={workstreamBadge}
             goalId={thread.lineage.parentThreadId === null ? thread.source.workstream?.goalId : null}
             selected={selected}
             mutedTextClassName={rowAppearance.mutedForegroundClassName}
             mutedTintClassName={rowAppearance.mutedIconTintClassName}
           />
         )
       : undefined
   }
   ```

Under the default layout this draws exactly what Loom draws today (badges just left of the pull request badge on the line under the title). Limits, accepted for this pull: if Carl hides the Pull request item in Settings, Thread rows, the Loom badges hide with it; the settings page's live preview (`threadRowItemNode`) does not show them. A proper "Workstream" row item in `client-runtime/threadRowLayout.ts` shared with web is a follow-up, and should match whatever the web sidebar zone does with `LoomRollupBadge`/`LoomGoalCountBadge` on upstream's web row layout.

Silently merged in this file and correct: the `pendingQuestion`/`workstreamBadge` hooks (@1022), the `attentionLabel` import, the "N sub-threads need you" accessibility action (@1845), the Loom attention override in `resolveThreadListV2RowStatus`'s caller (@193).

#### `apps/mobile/src/features/threads/threadListV2.ts` (1 hunk, 11 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @323 | 1/2c | #25471 `connectionPhase` (reconnecting instead of stale Working), #44794/#38884 `pendingBackgroundTasks` | `"source"` in the status function's `Pick` so a Loom flag outranks every upstream state (3d-3) | U | `\| "source" // loom: 3d-3`, then upstream's `\| "connectionPhase"` and `\| "pendingBackgroundTasks"`. The body's `rowAttentionOf(thread)` line below needs `source` | no |

#### `packages/client-runtime/src/state/commandPermissions.test.ts` (1 hunk, 2 `loom:` lines)
#43541 made `serverCheckSecretSource` need two grants and turned the OTLP/secret-source test into a per-method scopes table.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @183 | 57/13c | #43541 `it.effect.each([{ method, scopes }])` "requires every destination grant in $scopes" | Two Loom blocks (hub login needs the providers grant; Deploy and Cancel need the maintain grant), then 9 lines of the base OTLP/secret-source test header | T | Keep Loom's two blocks (Loom's first 48 lines, up to and including the deploy block's closing `);`), then upstream's 13 lines. Drop Loom's last 9 lines (the base single-scope test upstream replaced; keeping them leaves two open test bodies). Imports (`LOOM_WS_METHODS`, both scopes) merged silently. `clientRpcPermissions.ts` keeps Loom's four single-scope entries (lines 113 to 118), unchanged by #43541 | no |

#### `packages/client-runtime/src/state/threadSearch.ts` (1 hunk, 7 `loom:` lines)
#44705 scopes message hits to the selected projects on every environment by sending `projectIds` always (it used to ride only with `olderSettledBefore`). Loom #626 did the same through `threadSearchFilterInput`, which already spreads `projectIds`.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @156 | 1/1c | #44705 `...(scope.projectIds === undefined ? {} : { projectIds: scope.projectIds })` | `...threadSearchFilterInput(scope), // loom: switches and projects reach message search` | U + Superseded (projects half) | Both lines, Loom's first, its comment shortened to `// loom: search switches reach message search`. Then delete the `projectIds` line from `threadSearchFilterInput` and `"projectIds"` from its `Pick` in `packages/client-runtime/src/state/loom/threadSearch.ts` (@127, @115): upstream's line now carries it (a DL row). Behaviour is identical either way; upstream's `threadSearch.test.ts:167` expects `{ query, projectIds }` and still passes | no |

The server half of the same overlap is `apps/server/src/orchestration-v2/ThreadSearch.ts` (B.3, the server core zone): #44705 applies `projectIds` to message search there too.

#### `packages/contracts/src/orchestrationV2.ts` (1 hunk, 21 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3486 | 1/1c | #45175 `toolOverrides: Schema.optional(ThreadToolOverrides)` on `thread.create` (per-thread MCP servers and skills) | `role: Schema.optional(TrimmedNonEmptyString)` (a root's role overlay) | U | Both, Loom's line first. Different keys, both optional; `ThreadToolOverrides` is upstream's user-MCP-server and skill switch, not Loom's role or tool withholding | no |

All 57 Loom-added lines of this file are in the trial file; no Loom field name is reused by upstream's 42 new fields (workflows #38882, linked-environment handoff #44774, tool overrides #45175).

#### `packages/contracts/src/server.ts` (1 hunk, 11 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @931 | 10/2c | #44713 `hostPressure: Schema.optional(HostPressure)` (stream-only) | `referenceLinks` (each project's `.t3code/links.json` rules) | U | Loom's 10 lines, then upstream's 2 | no |

The twelve schemas Loom-only files import from this file (`CodeQueryInput`/`Result`, `DocumentQueryInput`/`Result`/`AuthorInput`/`AuthorResult`/`PromoteInput`/`PromoteResult`, `HandoffDraftInput`/`Result`, `RetroDraftInput`/`Result`) all merged silently at @666 to @773, outside the hunk. All 132 Loom-added lines are present. Upstream's "handoff" (#44775/#44774, moving a thread to a linked machine) shares only a word with Loom's `HandoffDraft*` (`loom.handoffDraft` drafter): no export or field collides.

#### `packages/shared/src/serverSettings.ts` (1 hunk, 5 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @649 | 26/6c | #45175 `mcpServers` replaced per entry, `disabledSkills` replaced whole | Patch rules for `workstreamModelPresets`/`Profiles`, `threadSearchEmbedding` (keeps the stored API key) and `providerFailover` | U | Loom's 26 lines, then upstream's 6. `providerFailover` and `mcpServersPatch` are both destructured above (@399, @411) | no |

### Silently merged files in this zone Gate 2 should read
- `apps/mobile/src/features/layout/workspace/AndroidWorkspaceSidebar.android.tsx`: #45789 removed the `workspace` variable; Loom's workstream pane line @99 still reads `workspace.state.selectedTab` (compile break, see below).
- `apps/mobile/src/features/home/HomeScreen.tsx`: #42576 passes `rowLayout` to `ThreadListV2Row`; Loom's shell-less and sub-thread search rows (@569, @583) draw their own fixed look and do not follow the row layout. Expected, not a defect.
- `apps/mobile/src/features/threads/ThreadFeed.tsx`: upstream's `HandoffRequestCard` (#44775) and Loom's `ControlCardRow` (hand-back cards, #616) are separate entry branches (@2283, @2341); both stay.
- `packages/client-runtime/src/state/threadSearch.test.ts`: upstream's project-scope expectation (@167) is the check that the threadSearch resolution above is right.

Every Loom-added line of the 19 both-modified mobile files and the client-runtime files checked is present verbatim in the trial tree; the two breaks are names upstream removed under them.

### Unmarked files S1 must edit
- `apps/mobile/src/features/threads/WorkstreamBadge.loom.tsx` and `apps/mobile/src/features/threads/ShelllessSearchResultRow.loom.tsx`: `THREAD_LIST_V2_MONO_FONT` is gone from `thread-list-v2-row-appearance.ts` (#43840 made the monospace font a setting, applied through the `--font-mono` variable that `AppearancePreferencesProvider` swaps at runtime). Drop the import; in `WorkstreamBadge.loom.tsx` lines 98 to 104 and 158 to 165 and `ShelllessSearchResultRow.loom.tsx` line 85 to 86, delete `style={{ fontFamily: … }}` and add `font-mono` to the `className` (`"font-mono text-xs tabular-nums"`, `"font-mono text-sm tabular-nums"`), exactly as #43840 did to upstream's own row text. Owner: S1 in this zone (a typecheck break otherwise).
- `apps/mobile/src/features/layout/workspace/AndroidWorkspaceSidebar.android.tsx` line 99: `workspace.state.selectedTab === "threads"` becomes `selectedTab === "threads"` (#45789 replaced `useWorkspaceTabs()` with `useWorkspaceTabsSelector`, and `selectedTab` is declared at line 34). Keep the `// loom:` comment above it.
- `packages/client-runtime/src/state/loom/threadSearch.ts`: drop `projectIds` from `threadSearchFilterInput` and its `Pick` (the threadSearch row above).

### Left for the integration tracks (S2)
- Typecheck: `vp run typecheck` on `apps/mobile` and `packages/client-runtime` is the proof for the two compile fixes above and for the `ThreadRowLines` slot (prop type, `ReactNode` is already imported at line 42). The name check over Loom-only mobile files found no other removed import; prop-shape changes under them (`useNowMinuteMs(live = true)`, `Toast`'s new optional props) are additive.
- Lint: `vp run lint:mobile`. No new Loom UI string lands in an upstream mobile component (the waiting-question line is data joined by `" · "`).
- Tests: `commandPermissions.test.ts` and `threadSearch.test.ts` in client-runtime; Loom's mobile tests (`goalTaskRows`, `laneLayout`, `workstreamNavigation`, `ControlCard`) touch no file upstream changed.
- Live check (S4, phone): a thread with a waiting question shows the question and its age on the line under the title; a root with sub-threads shows the rollup and tasks count left of its PR badge; the workstream screen opens from the thread header.
