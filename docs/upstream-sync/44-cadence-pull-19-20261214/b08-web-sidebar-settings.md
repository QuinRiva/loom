## Appendix B.8: web sidebar, palette, settings (12 files, 27 hunks, 142 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. **Owner: S1 web lane** (with B.6 and B.7). A row marked "reads" in the last column is on Gate 1's list: 14 hunk rows, plus edits C, D, E, F and H. The 142 counts `loom:` lines in the conflicted files (`assign/partition.md`); every `loom`-bearing line of `origin/main`'s version of the 12 files is either merged or inside a hunk below, none missing (checked with `.artifacts/pull19-measure/scratch/sidebar/loomlines.py`).

**What upstream did to this area.** Thread groups (#51000 and about fifteen follow-ups, off by default behind Labs → Thread groups): a new `outline` row variant under a group heading (`sidebar/SidebarThreadGroup.tsx`, new), `useSidebarOutlines` over the shelves, grouped threads never sitting in Working (`partitionThreadList` now tests `!thread.group`), "Add to group…"/"Move to group…"/"Remove from group" in the menu, `ThreadGroupDialogHost` at the root. #53110 trimmed the sidebar menu to a text-only `buildSidebarThreadMenuItems` (project filter and project settings items gone, so `threadProjectGroup` goes); #53166 shortcut labels on the open thread's menu; #49694/#51939 thread pop-outs (Labs, desktop only). #53170 lets a thread be dropped on a project folder to move it, sharing a new `canMoveThreadWorkspace(thread)` with the menu. #52141 moved the copy target for Cmd+Shift+C and the palette into a new hook, `hooks/useActiveCopyReferenceTarget.ts`, which sets `hostedAppUrl` itself; #54976 adds a palette "Copy thread link". #55201 factored the row's status chain into `resolveThreadStatusPresentation` so group headings can show the most urgent member status. #55246 adds a search box to Settings → Archive. #52773 keeps a started thread's model when the user hides it afterwards. #54902 puts Labs behind a one-time "Labs features are not stable" overlay.

**What is not mechanical.** Three Loom behaviours lose their footing without a conflict on the lines that matter. (1) **Copied links open on Loom's own server (#686, DL-3520):** Loom passed `hostedAppUrl: shareOrigin()` inside the `thread` object of the copy target; upstream's new hook does not take that field (the object literal fails the type check) and hard-codes `configuredHostedAppUrl()` in two places, and the palette's new "Copy thread link" does the same. The rule is re-homed into the hook (edits D and E below). (2) **A workstream root cannot move to another project (#692, DL-3521, §8.2 **"Move to project…" taken as shipped, with a Loom refusal**):** upstream's new folder drop (#53170) calls `canMoveThreadWorkspace`, which has no Loom check, so a root with sub-threads can be dragged onto another project; the server still refuses ("This thread has sub-threads, which cannot move with it.", `ThreadWorkspaceService.ts` l.219), but only after the dialog opens. The refusal moves into `canMoveThreadWorkspace` (edit C), which also resolves Sidebar.tsx hunk 4 to upstream's line. (3) **Settings → Archive (DL-3522):** upstream's #55246 search supersedes the search half of Loom #687; the nesting half (workstream children under their archived root, a matched child keeping its ancestors) is re-applied onto upstream's filter. Gate 1 reads Sidebar.tsx hunks 1, 3 and 4, SidebarThreadRow.tsx hunks 1 and 2, CommandPalette.tsx hunk 4, all five ArchivedThreadsPanel.tsx hunks, modelSelection.ts hunks 1 to 3, and edits C, D, E, F and H (H: a duplicate import the silent merge left in `useAvailableSettingsSearchItems.ts`, which stops the web build). Open PR #705 (Loom's pills as row-editor items) waits until after the pull: the SidebarThreadRow rows here carry `main`'s current pills.

### Paths in this zone

- `apps/web/src/components/Sidebar.tsx` · 4 hunks · 36 `loom:` lines · c@785:3/1 c@1480:9/23 c@3325:13/5 c@3365:5/1
- `apps/web/src/components/sidebar/SidebarThreadRow.tsx` · 2 hunks · 36 `loom:` lines · c@692:5/1 c@1030:83/13
- `apps/web/src/components/CommandPalette.tsx` · 4 hunks · 12 `loom:` lines · c@67:1/1 c@98:1/1 o@138:1/0 c@635:2/1
- `apps/web/src/components/ThreadSearchMatch.tsx` · 1 hunk · 5 `loom:` lines · c@9:6/1
- `apps/web/src/components/settings/ArchivedThreadsPanel.tsx` · 5 hunks · 15 `loom:` lines · c@7:1/1 c@273:26/4 c@384:14/1 c@449:6/29 c@501:41/86
- `apps/web/src/components/settings/settingsSearch.test.ts` · 1 hunk · 1 `loom:` line · c@105:5/12
- `apps/web/src/components/usage/UsageLimitsPooled.tsx` · 1 hunk · 4 `loom:` lines · c@14:1/1
- `apps/web/src/hooks/useThreadActionMenu.ts` · 3 hunks · 7 `loom:` lines · c@58:4/2 c@99:5/4 c@133:1/1
- `apps/web/src/modelSelection.ts` · 3 hunks · 8 `loom:` lines · c@137:1/5 c@155:1/3 c@308:1/8
- `apps/web/src/modelSelection.test.ts` · 1 hunk · 10 `loom:` lines · c@14:7/5
- `apps/web/src/routes/__root.tsx` · 1 hunk · 6 `loom:` lines · c@80:12/1
- `apps/web/src/state/threads.ts` · 1 hunk · 2 `loom:` lines · c@58:1/3

### Per-hunk doctrine

#### `apps/web/src/components/Sidebar.tsx` (4 hunks, 36 `loom:` lines)

Upstream: #51000 and follow-ups (#51169, #51571, #51687, #51998, #52079, #52187, #52988) thread groups; #53110 the text-only sidebar menu; #53166 shortcut labels; #49694/#51939 pop-outs; #53170 drop on a project folder; #55087 and #53582 drag fixes. Loom's delta: the attention inbox clause (3d-3), side threads nesting under their host (`sidebarTopLevelThreads`, pull 18 edit A, intact @741 and in `Sidebar.logic.ts` @1529), search switches, shell-less roots and sub-thread rows (#626 to #628, all merged), the Goal menu (`readLoomGoal`, `showWithLoomGoalMenu`, `runGoalMenuAction` @3399), copied links on `shareOrigin()` (@3510, #686) and the move refusal (#692).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @785 | 3/1c | #51000 grouped threads never land in Working (`!grouped.group`) | `rowAttentionOf(projected) === null // loom: 3d-3` in the optimistic drop's Working test | D | Four lines: `: workingShelfEnabled &&`, `!grouped.group &&`, `isThreadWorking(projected) &&`, `rowAttentionOf(projected) === null // loom: 3d-3`. Dropping the Loom clause compiles and puts a flagged thread dropped into the inbox on the Working shelf until the drop lands. With Thread groups switched on (off by default, DL-3526), a grouped thread never sits in Working, and a grouped Loom root's attention label and a collapsed group heading's status ignore Loom's attention state: follow-ups only. | reads |
| 2 @1480 | 9/23c | #51000 `useSidebarOutlines`, `groupPinTargets` | `shelllessMatchKeys` (roots with no shell drawn from their search match) | U | Upstream's 23 lines, then Loom's 9. Neither reads the other. | no |
| 3 @3325 | 13/5c | #53110 `buildSidebarThreadMenuItems`; #51939 `wasPoppedOut` | `threadProjectGroup` (upstream's own, for the project filter and settings items #53110 removed); `readLoomGoal`; `showWithLoomGoalMenu(api, loomGoal)(` wrapping `buildThreadActionMenuItems({` | D, E | In order: upstream's comment and `const wasPoppedOut = isThreadPoppedOut(threadRef);`; Loom's `const loomGoal = await readLoomGoal(thread.environmentId, thread.source.workstream?.goalId); // loom: 3d-3`; `const clicked = await settlePromise(() =>`; `showWithLoomGoalMenu(api, loomGoal)(`; `// loom: 3d-3 — Loom goal entries first`; `buildSidebarThreadMenuItems({`. Drop `threadProjectGroup` (8 lines; nothing reads it after #53110) and `api.contextMenu.show(`. The wrapper takes the same `(items, position, source)` as `api.contextMenu.show`. The menu is upstream's #53110 menu, with **Copy link** and **Copy other**, which `docs/user/thread-sidebar.md`'s B.2 resolution assumes. Taking Loom's side fails to compile (`buildThreadActionMenuItems` is no longer imported here); taking upstream's compiles and silently drops the Goal ▸ submenu, whose `runGoalMenuAction` line @3399 then reads an undefined `loomGoal`. | reads |
| 4 @3365 | 5/1c | #53170 `canMoveThreadWorkspace(thread)` | the same four conditions inline plus `!readHasLoomChildren(threadRef) && // loom: a root's sub-threads cannot follow it` | D (move) | Upstream's `canMoveWorkspace: canMoveThreadWorkspace(thread),`. The Loom condition moves into `canMoveThreadWorkspace` (edit C), so the menu and the folder drop both refuse a root with sub-threads. Then delete the now unused `import { readHasLoomChildren } from "../loom/loomChildren"; // loom` (@329). Loom's side does not compile (`readCanMoveThreadWorkspace` is no longer imported). DL-3521: refusal re-homed into `canMoveThreadWorkspace`. | reads |

Silently merged and intact: no `clearThreadSearch()` outside the Escape handler (@1764, search results stay open, §8.2 **Sidebar**); `ThreadSearchFilterChips`, `useThreadSearchSwitches` with `...threadSearchSwitches.filters` (@1309, @1320, DL-3012); `shelllessMatchKeys` ranking (@1545); recent searches remembered for Loom rows (@1745, @1752); `sidebarTopLevelThreads(threads)` and the `rowAttentionOf` `isWorking` wrapper in `partitionSidebarThreads` (@741, @749); `GoalFormDialogHost` (@3700).

#### `apps/web/src/components/sidebar/SidebarThreadRow.tsx` (2 hunks, 36 `loom:` lines)

Upstream: #55201 `resolveThreadStatusPresentation` (the status chain, now shared with group headings) and an exported `TopStatusIcon`; #51000, #51157, #51198, #51379, #51680, #52641 the `outline` variant for group members; #54962 render skipping; RTL and high-contrast fixes. Loom: the attention override (`rowAttentionOf`, `loomTopStatus`), no recede for a flagged row, the Waiting arm for unfinished sub-threads (badge Q5), the waiting-question line (S4), pills with the Provider item (DL-2726, §8.2 **Loom's sidebar pills ride with the Provider item**, intact @1782; #705 replaces this after the pull, and its rebase must re-check that group rows' `endsOutline` (@1847) lists only `pullRequest` and `agents`, so the two new pill items would sit mid-line on group rows), cache ring, agent-started rail and side-thread sub-rows (intact @2240 and @2440, both variants including `outline`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @692 | 5/1c | #55201 exports `TopStatusIcon` for `SidebarThreadGroup.tsx` | `icon: keyof typeof TOP_STATUS_ICONS \| null; // loom: Loom attention statuses carry no icon` and `if (props.icon === null) return null; // loom:` | U | `export function TopStatusIcon(props: {`, then Loom's four remaining lines. The widened type still accepts the group heading's non-null icons. Without `export`, `SidebarThreadGroup.tsx` fails to compile. | reads |
| 2 @1030 | 83/13c | #55201 `const runStatus = resolveThreadStatusPresentation(gt, { status, goal, woke, unread })` | `loomAttention`, `loomSubThreadsUnsettled`, the recede guard, Loom's copy of the whole chain as `upstreamRunStatus` with the sub-thread Waiting arm before Done, then `runStatus`, `pendingQuestion` | D | Keep Loom's first 11 lines unchanged (`loomAttention` to the closing `});` of `shouldRecedeThreadListRow`). Replace Loom's 60-line chain with: `const upstreamRunStatus = // loom: 3d-3 — renamed; the Loom attention override follows the chain`, `resolveThreadStatusPresentation(gt, {`, `status,`, `goal: thread.goal?.status === "active",`, `woke: isWoke,`, `unread: isUnread && !loomSubThreadsUnsettled, // loom: unfinished sub-threads will wake it — Waiting, never Done`, `}) ??`, `(loomSubThreadsUnsettled // loom`, `? { label: gt({ context: "thread status" })\`Waiting\`, icon: "waiting" as const, className: "text-muted-foreground" }`, `: null);`. Then Loom's last 5 lines (`runStatus` from `loomTopStatus`, `pendingQuestion`). Same outcomes as Loom's chain: every run state and Woke outrank Waiting, Waiting replaces Done. `topStatus` below still puts Connecting, Reconnecting and Offline first (§8.2 **Sidebar**). Upstream's 13 lines go. | reads |

#### `apps/web/src/components/CommandPalette.tsx` (4 hunks, 12 `loom:` lines)

Upstream: #52141 Cmd+Shift+C through `useActiveCopyReferenceTarget`; #54976 "Copy thread link"; #55314 "Turn on/off boring sidebar" (shown only after the Labs warning is accepted, @549); #51722 custom frontend; #49751 "Show subagents". Loom: Deploy and "Dismiss all notifications" items (@2130, @2144), the search switches and sub-thread items (merged), `shareOrigin()`.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @67 | 1/1c | #49751 `BotIcon` | `BellOffIcon, // loom:` | U | Both, `BellOffIcon, // loom:` first. | no |
| 2 @98 | 1/1c | #48565 `preloadThreadPullRequestsPanel` | `deployableEnvironmentIdsAtom, startDeploy` import | U | Both, Loom's first. | no |
| 3 @138 | 1/0o | upstream moved `configuredHostedAppUrl`'s import to @123 | `import { shareOrigin } from "../loom/shareOrigin"; // loom: copied links open on this server` | U | Loom's line. Then edit E removes the @123 import. | no |
| 4 @635 | 2/1c | #52141 the thread target is now `useActiveCopyReferenceTarget`'s `thread` input, narrowed (`activeThread.` without `?.`) | `activeThread?.linkedPullRequest…` and `hostedAppUrl: shareOrigin(), // loom` | D (move) | Upstream's one line only. Loom's `hostedAppUrl` line must go: the hook's `thread` type has no such field (excess-property error), and the hook now chooses the origin itself, so the rule moves there (edit D, DL-3520). Same move in `ChatView.tsx` @2884 (B.6, §7.3). | reads |

#### `apps/web/src/components/ThreadSearchMatch.tsx` (1 hunk, 5 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @9 | 6/1c | #54875 `textDirection` for right-to-left text | Loom's excerpt label and sub-thread line imports | U | Loom's six lines, then upstream's `import { textDirection } from "~/textDirection";`. Loom's excerpt goes through `HighlightedSearchText`, so it gets upstream's `<bdi>` too. | no |

#### `apps/web/src/components/settings/ArchivedThreadsPanel.tsx` (5 hunks, 15 `loom:` lines)

Upstream: #55246 a search box (`InputGroup` in a `SettingsSearchTarget`, Escape clears, typo second pass) matching title, project title, project path and environment label, with its own "No matching archived threads" state; #53139 a centred empty page with two tiles; #54202 RTL titles; #52244 `Var` in the row text. Loom PR #687 (`origin/main`): its own search (`ArchiveSearchInput`, title only, `rankSearchItems`) and **nesting** (`archiveRowsOf` from `client-runtime/state/loom/sideThread.ts`: each workstream child under its archived root, indented with a ↳ marker and its role, and a matched child keeping the ancestors that lead to it); `useArchiveMembershipRefresh` (merged @127). **The search is Superseded by #55246** (upstream's matches more fields and has the better empty state); **the nesting is not**, and is re-applied onto upstream's filter. Loom's settings Find shortcut (`focusArchiveSearch` in `SettingsSidebarNav.tsx` @210, by `[data-archive-search]`) is kept by marking upstream's input. DL-3522.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @7 | 1/1c | #55246, #53139 icons | `CornerDownRightIcon` | U | `import { ArchiveIcon, ArchiveX, CheckCheckIcon, CornerDownRightIcon, SearchIcon, Trash2Icon, XIcon } from "lucide-react"; // loom: + CornerDownRightIcon, the sub-thread marker` | reads |
| 2 @273 | 26/4c | #55246 `clearSearch` | Loom's `matches`/`shownGroups` loop | Superseded, D | Upstream's four lines (`clearSearch`). Drop Loom's 26. The nesting goes into upstream's `filteredGroups` loop instead (edit F). | reads |
| 3 @384 | 14/1c | #54202 `<span dir={textDirection(thread.title)}>` | ↳ marker for `depth > 0` | D | `title={` / `// loom: a sub-thread is marked and named by its workstream role` / `depth > 0 ? (` / `<span className="inline-flex items-center gap-1.5">` / `<CornerDownRightIcon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />` / `<span dir={textDirection(thread.title)}>{thread.title}</span>` / `</span>` / `) : (` / `<span dir={textDirection(thread.title)}>{thread.title}</span>` / `)` / `}`. | reads |
| 4 @449 | 6/29c | #53139 centred empty page | `ArchiveSearchInput` above the list; `shownGroups.length === 0 ?` | Superseded | Upstream's 29 lines. | reads |
| 5 @501 | 41/86c | #55246 search box, "No matching" state, `filteredGroups.map` | "No archived threads match" strings; `shownGroups.map(… rows: projectThreads …)` | Superseded, D | Upstream's 86 lines with two edits: on `<InputGroupInput` add `data-archive-search // loom: the settings Find shortcut focuses it (SettingsSidebarNav)`; in `filteredGroups.map(({ key, project, title, firstRow, threads: projectThreads }) =>` read `rows: projectThreads` instead (`// loom: nested rows (edit F)`). `rows.map(renderRow)` then passes `{ thread, depth }` as Loom's merged `renderRow` (@369) expects. | reads |

#### `apps/web/src/components/settings/settingsSearch.test.ts` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | What Loom's lines test | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @105 | 5/12c | #53332 "finds settings by the section heading they sit under" | "finds the Context meter by its old and new names" (`loom-context-meter`, the only test of Loom's search entry) | T keep | Loom's five lines, then `  });` and a blank line, then upstream's twelve; the shared `  });` after the marker closes upstream's case. | no |

#### `apps/web/src/components/usage/UsageLimitsPooled.tsx` (1 hunk, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @14 | 1/1c | #49835 `usageLimitDisplayPercent` | `unlinkedUsageSources, // loom` | U | Both, Loom's first. `accountHue` (a Loom-only importer needs it) is merged @64. | no |

#### `apps/web/src/hooks/useThreadActionMenu.ts` (3 hunks, 7 `loom:` lines)

The header and palette thread menu. Upstream: #52297/#52810 settle and snooze move to the next thread; #53166 shortcut labels; #51000 group items; #49694/#51939 pop-out. Loom: the Goal ▸ submenu first (merged @474 to @480), `readRouteThread` for an older settled thread (#626), copied links on `shareOrigin()` (@401, #686), the move refusal inline (@203, #692), archive of a shell-less thread (@416). No swipe on web this week (the phone's swipe actions, #55043, are B.10's).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @58 | 4/2c | #52297 `settleAndAdvance`; `configuredHostedAppUrl` | `readLoomGoal`, `readHasLoomChildren`, goal actions, `shareOrigin` imports | U | Loom's four lines, then `import { settleAndAdvance, snoozeAndAdvance } from "../settleAndAdvance";`. Drop upstream's `configuredHostedAppUrl` import: Loom's merged copy-link line uses `shareOrigin()`, so it would be unused (lint). | no |
| 2 @99 | 5/4c | #53166 `shortcutLabel` | `readRouteThread` | U | Upstream's two `shortcutLabel` lines, Loom's two `readRouteThread` lines, `}) {`, then `const { threadRef, projectCwd, onStartRename, onFind, canShareWithGuest, shortcutLabel, readRouteThread } = // loom: readRouteThread` / `input;`. Both names are read further down (@164, @466, @474). | no |
| 3 @133 | 1/1c | #51000 `useSetThreadGroups` | `useLoomGoalActions` | U | Both lines. | no |

#### `apps/web/src/modelSelection.ts` (3 hunks, 8 `loom:` lines)

Upstream #52773: a model hidden after a thread picked it stays that thread's model (`keptSlug`, `keepHiddenSelection`, `preserveHiddenSelection`; callers `ChatComposer.tsx` @1290, `useComposerSelection.ts` @178, `composerDraftStore.ts` @1382). Loom (DL-913): the allow-list fields and hidden models kept in the list flagged `excluded` rather than removed, so any explicit selection already resolves; `PI_DEFAULT_MODEL` and the `pi` text-generation default (merged @2, @42 and @473, intact). Loom already did the larger part of #52773; upstream's kept slug is honoured by leaving that one model unflagged, which is upstream's visible behaviour (the started thread's hidden model is listed in the picker, not only found by search).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @137 | 1/5c | #52773 `keptSlug` parameter | `preferences: InstanceModelPreferences,` | D | `preferences: InstanceModelPreferences,` then `keptSlug?: string \| null,`. The merged caller @268 already passes a third argument (`getAppModelOptions` @225 passes two, which stays valid). | reads |
| 2 @155 | 1/3c | #52773 keeps `keptSlug` in the filter | `options.map(… excluded: true …)` | D | `options.map((option) => (isExcluded(option) && option.slug !== keptSlug ? { ...option, excluded: true } : option)), // loom: hidden models stay listed, flagged (DL-913); a started thread's kept model is not (#52773)`. Taking upstream's filter compiles and silently drops DL-913 (hidden models vanish from picker search and stop resolving). | reads |
| 3 @308 | 1/8c | #52773 passes `selectedModel` and `{ keepHiddenSelection }` | `getAppModelOptionsForInstance(settings, entry)` (unmarked; dates from the fork foundation `6c82133f7dc`, an older upstream shape, not a Loom rule) | U (take upstream) | Upstream's eight lines. Loom's fallback below (`excluded`-aware default, @340) is unchanged. A DL row in the web lane's range: Loom's unmarked older call shape dropped. | reads |

#### `apps/web/src/modelSelection.test.ts` (1 hunk, 10 `loom:` lines)

| Hunk | Shape | Upstream PR | What Loom's lines test | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @14 | 7/5c | #52773 imports `resolveModelPickerSelectedModel`, `deriveProviderInstanceEntries`, `getAppModelOptionsForInstance` | imports for the DL-913 cases (two marked import lines) | T keep | Upstream's five lines. Upstream now imports both names Loom's marked lines added, so they go; the DL-913 cases themselves are merged and marked. See S2 for one upstream assertion to re-point. | no |

#### `apps/web/src/routes/__root.tsx` (1 hunk, 6 `loom:` lines)

Upstream: #52354 `hostedPairingPageOpened`; #51000 `ThreadGroupDialogHost`; #49694/#51939 `ThreadPopoutHost`; #53637 Welcome at `/welcome/`; #51214 restore bundled frontend; `isShellLessPage`. Loom mounts at the root (merged, intact @38 to @40 and @226 to @231): `HandoffToastCoordinator`, `DeployToastCoordinator`, `HubLoginDialogHost`. The document viewer is not mounted here.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @80 | 12/1c | #52354 `if (location.pathname !== "/pair") hostedPairingPageOpened = false;` | the dev-only `/preview` gate (`status: "preview"`) | U | Upstream's line first (it must run on every navigation), then Loom's 12 lines. | no |

#### `apps/web/src/state/threads.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @58 | 1/3c | #53764 `shellStateAtom`, `threadFamilyAtom` (a moved thread's copy stays hidden when its continuation is archived) | `snapshotAtom: loomEnvironmentSnapshotAtom, // loom` (shell-less roots join the shells) | U | Loom's line, then upstream's `shellStateAtom` and `threadFamilyAtom` lines; drop upstream's `snapshotAtom: threadEnvironment.snapshotAtom`. Both new fields are required (`threadShell.ts` @444, @448). | no |

### Silently merged files in this zone Gate 2 should read

- `apps/web/src/hooks/useActiveCopyReferenceTarget.ts` (new upstream, #52141): where every Cmd+Shift+C and palette copy now picks its link origin; needs edit D.
- `apps/web/src/state/threadWorkspace.ts` (#53170): `canMoveThreadWorkspace` is now shared by the menu and the folder drop (`Sidebar.tsx` @2086); needs edit C.
- `apps/web/src/components/threadActionMenu.logic.ts` (no Loom line): #53110's text-only sidebar menu. Loom's Goal ▸ item keeps its `target` icon (`loom/sidebarGoalActions.ts` @55), so it is the only item with an icon in the sidebar row menu; harmless, a follow-up if it looks odd.
- `apps/web/src/components/sidebar/SidebarThreadGroup.tsx` (new upstream): a collapsed group heading shows its most urgent member status through `resolveThreadStatusPresentation`, which knows nothing of Loom's attention labels or the sub-thread Waiting rule. Groups are off by default; a follow-up only if Carl turns them on.
- `packages/client-runtime/src/state/threadList.ts`: `partitionThreadList` adds `!thread.group` to Working and groups members (`adjacentGroupMembers`); Loom's `isWorking` wrapper and `sidebarTopLevelThreads` input still apply (Sidebar.tsx @741, @749).
- `apps/web/src/components/Sidebar.logic.ts` (#51000 and four follow-ups, 359 upstream lines): Loom's five lines intact (`sidebarTopLevelThreads` in `sortSidebarV2ProjectGroups` @1529). The lost declaration `filterSidebarProjectScopeItems` (`lostdecls-automerged.txt`) was upstream's, removed by upstream, with no Loom reader.
- `apps/web/src/components/settings/SettingsSidebarNav.tsx` (#54291 MCP warning links, Escape and narrow-search fixes): Loom's `focusArchiveSearch` (@77, @210) still runs first on the Find shortcut; it depends on edit F's `data-archive-search`.
- `apps/web/src/components/settings/settingsSearch.ts` (#53332 section headings; `searchTerms` now `string | Msg`): Loom's `loom-deploy` and `loom-context-meter` items and `loomDeployOnly` filter intact (@957 to @967, @1889).
- `apps/web/src/components/settings/LabsSettingsPanel.tsx` (#54902): no Loom line; see the findings for what the overlay gates.
- `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` (#54291): the silent merge left two `useAtomValue` imports; edit H.
- `apps/web/src/components/sidebar/SidebarChrome.tsx` (#55047 machine warnings in the footer, #54980 window drag): `SubscriptionMeter` still last in the notices block, directly above the icon row.
- `apps/web/src/components/CommandPalette.logic.ts` (#55120 cached subjects, #51406, #53133, #54592): Loom's five lines intact; read with the palette's sub-thread items.

### Unmarked files S1 must edit

- **C (DL-3521).** `apps/web/src/state/threadWorkspace.ts` @91 to @99: `canMoveThreadWorkspace`'s parameter type becomes `Pick<EnvironmentThreadShell, "environmentId" | "id" | "lineage" | "handoff">, // loom: + id`; add `!readHasLoomChildren({ environmentId: thread.environmentId, threadId: thread.id }) && // loom: a root's sub-threads cannot follow it` after the `subagent` line; add `import { readHasLoomChildren } from "../loom/loomChildren"; // loom`. Every caller passes a full shell. `useThreadActionMenu.ts` @200 keeps its own inline copy (merged); leave it.
- **D (DL-3520).** `apps/web/src/hooks/useActiveCopyReferenceTarget.ts`: replace the import @14 with `import { shareOrigin } from "../loom/shareOrigin"; // loom: copied links open on this server`, and both `hostedAppUrl: configuredHostedAppUrl(),` (@166, @264) with `hostedAppUrl: shareOrigin(), // loom`.
- **E (DL-3520).** `apps/web/src/components/CommandPalette.tsx` @656 (#54976's "Copy thread link"): `hostedAppUrl: shareOrigin(), // loom`; then delete the import @123 (unused).
- **F (DL-3522).** `apps/web/src/components/settings/ArchivedThreadsPanel.tsx` outside the markers: delete @44 (`ArchiveSearchInput` import), @46 and @47 (Loom's `threadSearchSubject` and `paletteSearch` imports, now duplicates of upstream's @13 to @18, a duplicate-identifier error) and @120 (`const [query, setQuery]`). In `filteredGroups` replace `if (threads.length === 0) continue;` / `filtered.push({ ...group, threads, firstRow });` / `firstRow += threads.length;` with: `// loom: each workstream nests under its archived root; a search keeps its matches and the` / `// ancestors that lead to them, so a matched child still shows the root to restore.` / `const shown = new Set(threads);` / `const rows = archiveRowsOf(group.threads, threads === group.threads ? undefined : (thread) => shown.has(thread));` / `if (rows.length === 0) continue;` / `filtered.push({ ...group, rows, firstRow });` / `firstRow += rows.length;`. Check: `rg -n 'shownGroups|setQuery|rankSearchItems|ArchiveSearchInput' ArchivedThreadsPanel.tsx` finds nothing, and `rg -c 'data-archive-search' ArchivedThreadsPanel.tsx` is 1.
- **G (DL-3522).** `apps/web/src/loom/ArchiveSearchInput.tsx`: delete the `ArchiveSearchInput` component and its imports; keep `focusArchiveSearch` (its one reader is `SettingsSidebarNav.tsx` @77).
- `Sidebar.tsx` @329: delete the `readHasLoomChildren` import (hunk 4).
- **H (Gate 1 reads).** `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` l.4: delete `import { useAtomValue } from "@effect/atom-react"; // loom: deploy row`. Upstream's #54291 added the same import at l.1, and the silent merge kept both: a duplicate import that stops the web build. Loom's other two marked lines (l.11 `deployableEnvironmentIdsAtom`, `canDeployLoom`) stay; the file's `loom` count drops from 4 to 3.

### Left for the integration tracks (S2)

- **Type errors a wrong resolution leaves:** `buildThreadActionMenuItems` and `readCanMoveThreadWorkspace` not found (Sidebar.tsx, Loom's side of hunks 3 and 4); `TopStatusIcon` not exported (`SidebarThreadGroup.tsx`); `hostedAppUrl` not in the `thread` type (CommandPalette.tsx hunk 4, ChatView.tsx @2884); duplicate `threadSearchSubject`, `foldSearchQuery`, `scoreThreadSearch` (ArchivedThreadsPanel.tsx without edit F); `applyInstanceModelPreferences` expected 2 arguments (modelSelection.ts without `keptSlug`); `shellStateAtom`/`threadFamilyAtom` missing (threads.ts, Loom's side alone); `shortcutLabel`, `setThreadGroups`, `settleAndAdvance` not found (useThreadActionMenu.ts, Loom's side alone). Unused imports lint: `configuredHostedAppUrl` (useThreadActionMenu.ts, CommandPalette.tsx @123), `readHasLoomChildren` (Sidebar.tsx). Not caught by typecheck: hunk 1's `rowAttentionOf` clause, hunk 3's Goal wrapper, edits C, D, E, the `!loomSubThreadsUnsettled` on `unread`, modelSelection hunk 2's `map` (Gate 1 reads those).
- **Test re-point (Rule T):** `apps/web/src/modelSelection.test.ts` @405 to @410, upstream's "A thread that has not picked the hidden model does not see it": under DL-913 the hidden model is listed flagged, so the assertion becomes `getAppModelOptionsForInstance(…).filter((option) => !option.excluded) // loom: hidden models stay listed, flagged (DL-913)` before `.map(…)`; the picker hides flagged rows outside search (`ModelPickerContent.tsx` @667), which is what upstream's comment means.
- **Types clean:** `vp run check apps/web` (DL-3507).
- **Tests to run:** `apps/web/src/modelSelection.test.ts`, `src/components/settings/settingsSearch.test.ts`, `src/hooks/useThreadActionMenu.test.ts` (mocks `../loom/loomChildren`), `src/components/Sidebar.browser.test.tsx`, `Sidebar.search.browser.test.tsx`, `CommandPalette.composition.browser.test.tsx`, `client-runtime` `state/loom/sideThread.test.ts` (`archiveRowsOf`).
- **I18N:** every Loom string in these hunks is already in v12 tagged form; the new Waiting arm in SidebarThreadRow hunk 2 uses `gt({ context: "thread status" })\`Waiting\``, the same message as upstream's own Waiting.
- **S4 live checks:** in §9's journeys.
