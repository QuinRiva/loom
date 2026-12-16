## Appendix B.10: mobile and desktop (9 files, 15 hunks, 71 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list: 5 rows in this zone.

**Owner: the S1 platform lane ("platform, packages and phone")**, with B.5 and B.9; it also owns every unmarked edit under `apps/mobile` and `apps/desktop`. S2b (client track) takes the zone's checks.

This week upstream rebuilt three phone surfaces Loom decorates: the question card now leads with the question and drops its header (#54174, #54199), the thread header became a `bar` with a title menu for snooze and settle (#55040) and lost its compose button (#49673), and the row's item renderer moved title-line alignment out of `threadRowItemNode` (#55035). Each of those removes the spot a Loom line stood in, so four hunks are not mechanical and Gate 1 must read them:

1. **The question card's "Asked N ago" line loses its home** (`PendingUserInputCard.tsx` hunk 2). Upstream deleted the whole header block Loom's line sat in. Taking upstream's side drops the line silently (the `askedAgo` helper stays defined and compiles); taking Loom's side resurrects the deleted header. Re-homed as a muted first line in the card's scroll area.
2. **The workstream breadcrumb under the thread header** (`ThreadHeader.tsx` hunk 2). Upstream now builds `const bar = (<AppBar …/>)` and returns it from two places (plain, and with the custom-snooze sheet). The breadcrumb goes inside `bar`, so both returns carry it.
3. **Loom's sub-thread rollup and goal-tasks pill on the row** (`thread-list-v2-items.tsx`). Same Loom shape as pull 18 (`loomEntries` drawn before the Pull request item), with #55035's two-argument `threadRowItemNode`. Upstream's side alone drops the pills silently.
4. **Loom's search project chip and the Usage login banner**: both resolve by putting a Loom block into upstream's reshaped code (`CommandPalette.tsx` hunk 2, `UsageLimitsPooled.tsx` hunk 2); upstream's side alone compiles and loses the Loom behaviour.

The rest is unions with upstream's new imports, one Superseded desktop comment (`Manager.ts`: upstream made Loom's same-document fix itself, #50615) and right-to-left isolates (#54875) around Loom's search excerpt. Nothing in this zone needs a new DL rule; the Superseded `Manager.ts` comment is a DL row in the platform lane's range.

### Paths in this zone
- `apps/desktop/src/preview/Manager.ts` · 1 hunk · 1 `loom:` line · [2/0o]
- `apps/mobile/src/features/keyboard/CommandPalette.tsx` · 2 hunks · 15 `loom:` lines · [9/3c] [28/30c]
- `apps/mobile/src/features/threads/PendingUserInputCard.tsx` · 2 hunks · 4 `loom:` lines · [6/2c] [30/0o]
- `apps/mobile/src/features/threads/ThreadHeader.tsx` · 2 hunks · 4 `loom:` lines · [13/11c] [23/20c]
- `apps/mobile/src/features/threads/thread-list-v2-items.tsx` · 1 hunk · 15 `loom:` lines · [10/1c]
- `apps/mobile/src/features/threads/thread-search-match.tsx` · 2 hunks · 7 `loom:` lines · [2/29c] [32/3c]
- `apps/mobile/src/features/threads/threadListV2.ts` · 2 hunks · 15 `loom:` lines · [7/0o] [2/1c]
- `apps/mobile/src/features/usage/UsageLimitsPooled.tsx` · 2 hunks · 2 `loom:` lines · [1/1c] [23/1c]
- `apps/mobile/src/state/queries.ts` · 1 hunk · 8 `loom:` lines · [2/3c]

`apps/mobile/vite.config.ts` is in zone b01. `apps/mobile-nitro/` (356 files changed this week, 196 commits) arrives with no conflict and no Loom line; what it means for Loom is §6.62.

### Per-hunk doctrine

#### `apps/mobile/src/features/keyboard/CommandPalette.tsx` (2 hunks, 15 `loom:` lines)
The tablet's command palette. Upstream: #55314 (a palette command toggles the "boring" sidebar: `mobilePreferencesAtom`, `saveMobilePreferences`, merged @285), #54904 and #54875 (right-to-left project and machine names wrapped in first-strong isolates in the thread item's `detail`), #49751 (subagents command). Loom's delta: Loom #626 (search switches, excerpt labels, sub-thread rows, shell-less items, the project chip) and Loom #692 (`useHasLoomChildren`: "Move to project" hidden for a workstream root, merged intact @368 to @370).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @64 | 9/3c | #55314 preferences import; base `useThreadSearch`, `requestThreadMessageJump` | Loom's comment and six imports (search switches, chips, sub-thread row, palette sub-thread rows, `useHasLoomChildren`) | U | Loom's 9 lines, then upstream's `import { mobilePreferencesAtom, saveMobilePreferences } from "../../state/preferences";`. Drop upstream's `useThreadSearch` and `requestThreadMessageJump` lines: both are base lines Loom removed in pull 18 (the palette searches through `useFilteredThreadSearch` and opens through `openThreadSearchTarget`); neither name is used anywhere else in the trial file | no |
| 2 @595 | 28/30c | #54904 isolates around each `detail` label | the project chip's filter on thread items | U | Upstream's 30 lines, with the chain split so Loom's filter sits between the two calls: `const threadItems: CommandPaletteItem[] = filterSearchableThreads(threads)` / `.filter((thread) => chipProjectIds === undefined \|\| chipProjectIds.includes(thread.projectId)) // loom: the project chip` / `.map((thread) => {` … upstream's body unchanged, including `.map((label) => \`\u2068${label}\u2069\`)` … `});`. Drop the rest of Loom's side (base body without isolates) | reads |

#### `apps/mobile/src/features/threads/PendingUserInputCard.tsx` (2 hunks, 4 `loom:` lines)
The question card above the composer. Upstream #54174 "lead with the question and group answer choices" deleted the card's header ("User input needed" / "Fill in the pending answers" / chevron) and moved Collapse to a pill beside Submit; #54199 made the collapsed state a chip ("2 questions") with one compact stop button, so `stopButton` is now a function `stopButton(compact)`, and renamed `questionCount` to `count`. Loom's delta (Loom `8d02398956b`, "question panel a cold reader can answer"): the "Asked 3h ago" / "Asked just now" line under the header, and a historical comment on the detached Recommended badge (merged intact @349).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @130 | 6/2c | #54199 `useControlTheme`, `count` | the `askedAgo` helper; base `questionCount` | U | Loom's 5 lines (`// loom: "Asked 3h ago" / "Asked just now".` through `};`), then upstream's 2 lines (`const { colorScheme } = useControlTheme();`, `const count = …`). Drop Loom's `questionCount` (renamed upstream; no other use in the trial file) | no |
| 2 @245 | 30/0o | #54174 deleted the header block | the header with Loom's age line and `{stopButton}` | D | Drop all 30 lines (upstream deleted the header; `{stopButton}` would also no longer type-check). Re-home Loom's line as the first child of upstream's `<ScrollView …>` (above `{!canRespond ? …}`): `{/* loom: how long the question has waited; computed on render, no ticker. */}` / `<Text className="font-sans text-xs text-foreground-muted">{askedAgo(props.pendingUserInput.createdAt)}</Text>`. The `relativeTime` import (l.28) stays | reads |

#### `apps/mobile/src/features/threads/ThreadHeader.tsx` (2 hunks, 4 `loom:` lines)
The thread screen's top bar. Upstream: #55040 (tap the title for Snooze until / Settle / Un-settle / Wake; a custom-snooze sheet rendered beside the bar), #49673 (the iPad compose button left the bar: `onCompose` and `startNewTask` are gone from `AppBarProps` and from this file), #54172 and #49751 (subagents), #55062. Loom's delta (Loom #614): the workstream action in `actions`, and `WorkstreamBreadcrumb` under the bar; the import and the `workstream` prop merged intact (@42 to @46, @61).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @127 | 13/11c | `actions` built by `push` | base ternary `actions`, then `if (props.workstream) actions.push(workstreamAppBarAction(props.workstream)); // loom: workstream view` | U | Upstream's 11 lines, then Loom's `if (props.workstream) …` line. Drop Loom's base ternary | no |
| 2 @180 | 23/20c | #55040 `const bar = (<AppBar titleMenu subtitleAccent …/>)`, two returns; #49673 no `onCompose` | `<>`, base `<AppBar … onCompose …/>`, `{/* loom: workstream view */}`, `<WorkstreamBreadcrumb entry={props.workstream ?? null} />`, `</>` | D | `const bar = (` / `<>` / upstream's `<AppBar …/>` (its 19 lines, unchanged) / `{/* loom: workstream view */}` / `<WorkstreamBreadcrumb entry={props.workstream ?? null} />` / `</>` / `);`. Upstream's two returns below (`return bar;` and the fragment with `CustomSnoozeSheet`) then both draw the breadcrumb. Drop Loom's `onCompose={props.draft ? undefined : startNewTask}` (prop and variable gone upstream) | reads |

#### `apps/mobile/src/features/threads/thread-list-v2-items.tsx` (1 hunk, 15 `loom:` lines)
The row. Upstream: #55043 (customisable swipe actions), #54214 (collapsible groups), #53370 (row menu: More, Organize, Hand off submenus), #55035 (the title-line alignment moved into `renderItems`, so `threadRowItemNode(token, content)` lost its third argument and `itemNode(token)` lost `onTitleLine`), #55239, #53693, #51161. Loom's delta: pull 17's B.9 re-application (DL-2726), carried in pull 18's B.10: the waiting question in `error` (@2346), `loomEntries` (@2357), the prop (@3132), the flagged-row emphasis (@1540 to @1550), Loom #692's move guard (@1630 to @1639), and Loom's attention labels in upstream's `STATUS_LABEL_BY_STATUS` (@244 to @268). All merged intact outside this hunk.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3144 | 10/1c | #55035 `token.id === "time" && status !== null ? status : threadRowItemNode(token, content);` | the Pull request item draws Loom's slot first | U + E | `token.id === "time" && status !== null ? (` / `status` / `) : token.id === "pullRequest" && props.loomEntries ? ( // loom: 3d-3` / `<View className="flex-row items-center gap-2">` / `{props.loomEntries}` / `{threadRowItemNode(token, content)}` / `</View>` / `) : (` / `threadRowItemNode(token, content)` / `);`. That is Loom's 10 lines with `, { alignToTitleLine: onTitleLine }` removed twice (neither the parameter nor `onTitleLine` exists any more; the wrapper in `renderItems` now aligns every non-title item) | reads |

Open Loom PR #705 (Sub-threads and Goal tasks as their own row-editor items, issue #635) waits until after the pull, so this row carries `main`'s current pills (drawn before the Pull request item). #705's rebase onto the merged tree must re-check: its row items against #55035's two-argument `threadRowItemNode` and the alignment wrapper in `renderItems`; its sample pills in `apps/mobile/src/features/settings/SettingsThreadRowsRouteScreen.tsx` against that screen's new swipe section (#55043, +68 lines); and whether the pills show on a grouped row, where upstream shows only the details that differ between a group's threads (#54214).

#### `apps/mobile/src/features/threads/thread-search-match.tsx` (2 hunks, 7 `loom:` lines)
The search excerpt under a row. Upstream's only change is #54875: the snippet is wrapped in a direction isolate (`textDirectionIsolate(snippet)` before the parts, `POP_DIRECTIONAL_ISOLATE` after them; the import merged @2). Loom rewrote the excerpt (every source labelled through `threadSearchExcerptLabel`, a heading shows none, a second line for the sub-thread, no `useGT`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @43 | 2/29c | #54875 (base markup with "You:"/"Agent:") | `<>` and the first `<Text>` with `mutedClassName` | U | Loom's 2 lines. Drop upstream's 29 (base markup; its `gt` no longer exists in this file and Loom's label replaces "You:"/"Agent:") | no |
| 2 @91 | 32/3c | #54875 `{POP_DIRECTIONAL_ISOLATE}` | the parts, the sub-thread line, `</>` | U + E | Insert `{textDirectionIsolate(props.match.snippet)}` on its own line between the label's closing `</Text>` (the merged `{label}{" "}` block above the hunk) and `{parts.map((part) => (`, then Loom's 32 lines with `{POP_DIRECTIONAL_ISOLATE}` added after the `))}` that closes `parts.map` and before the first `</Text>`. Without the two lines the merged import is unused (lint fails) and a right-to-left snippet reorders | no |

#### `apps/mobile/src/features/threads/threadListV2.ts` (2 hunks, 15 `loom:` lines)
Upstream: #55043 moved `ThreadListV2SwipeAction` and `resolveThreadListV2SwipeActions` to `packages/client-runtime/src/state/threadListV2.ts` (exported as `@t3tools/client-runtime/state/thread-list`, which `thread-list-v2-items.tsx` already imports, merged @130 to @134); #53370 moved the row menu to the client-runtime `layoutThreadListV2RowMenuActions`, so this file no longer uses `MenuAction`; #54214 groups. Loom's delta (3d-3 attention status, Loom #626 search rows): the status wrappers and the Working-shelf guard merged intact (@260 to @263, @313 to @316, @848).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @72 | 7/0o | #53370 dropped the `MenuAction` import | Loom's comment and 4-line sub-thread search import, the `rowAttentionOf` import, base `import type { MenuAction } from "@react-native-menu/menu";` | U (part deletion) | Loom's first 6 lines. Drop the 7th (`MenuAction`, base): no use left in the file | no |
| 2 @111 | 2/1c | #55043 deleted `ThreadListV2SwipeAction` here | `ThreadListV2Status = ThreadListStatus \| LoomAttentionReason`; base `ThreadListV2SwipeAction` | E | `export type ThreadListV2Status = ThreadListStatus \| LoomAttentionReason; // loom: 3d-3`. Drop Loom's second line (the type moved to client-runtime; nothing in `apps/mobile` imports it from here) | no |

#### `apps/mobile/src/features/usage/UsageLimitsPooled.tsx` (2 hunks, 2 `loom:` lines)
The phone's Usage → Limits section. Upstream: #49835 (choose whether bars show used or left: `usageLimitDisplayPercent`), #54133 (charts and provider totals combined, limits simplified: the section's gap is now `gap-4`), #50456. Loom's delta (Loom `fa655624770`): a red banner above the pools naming failing or dead hub logins and usage sources no account matches (`loginAlertNotices`, `unlinkedUsageSources`); `loginAlerts` and its use in the empty-state condition merged intact (@568 to @572, @606).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @15 | 1/1c | #49835 | `unlinkedUsageSources, // loom` | U | Both: `unlinkedUsageSources, // loom` then `usageLimitDisplayPercent,` | no |
| 2 @577 | 23/1c | #54133 `<View className="gap-4">` | `<View className="gap-6">` (base), then the login-alert banner block (22 lines) | U | Upstream's `<View className="gap-4">`, then Loom's 22 lines from `{/* loom: a failing or dead login leads, above the pools it is missing from */}` through `) : null}`. Drop Loom's `gap-6` line | reads |

#### `apps/mobile/src/state/queries.ts` (1 hunk, 8 `loom:` lines)
`useThreadSearch`. Upstream #53360 replaced the inline trim-and-slice with `normalizeThreadSearchQuery` (merged @250), so `THREAD_SEARCH_QUERY_MAX_LENGTH` has no use left. Loom's delta: short words search messages (`isThreadMessageSearchQuery`, used @266) and the result's `key`.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @34 | 2/3c | #53360 | base `THREAD_SEARCH_QUERY_MAX_LENGTH` import; `isThreadMessageSearchQuery` | U | `import { trimAsciiWhitespace } from "@t3tools/contracts";` / Loom's `import { isThreadMessageSearchQuery } from "@t3tools/client-runtime/state/loom/threadSearch"; // loom: short words` / `import { normalizeThreadSearchQuery } from "@t3tools/shared/String";`. Drop `messageSearchTokens` (base; Loom replaced its only use in pull 16) and `THREAD_SEARCH_QUERY_MAX_LENGTH` | no |

#### `apps/desktop/src/preview/Manager.ts` (1 hunk, 1 `loom:` line)
The desktop Browser panel's element picker. Upstream #50615 ("in-page URL changes no longer drop an open preview annotation") changed the same line to `if (event.isMainFrame && !event.isSameDocument) settle(null);`, which is exactly Loom's fix (Loom `d8edc82c1f5`, 14 Oct, "preview annotation pop-up keeps its note when the panel changes under it"), and added its own test.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @2601 | 2/0o | #50615 | the two-line `// loom:` comment above the shared condition | Superseded | Drop both lines; upstream's condition (identical to Loom's) stays. A DL row in the platform lane's range: "Loom's same-document pick guard in `Manager.ts` Superseded by #50615" | no |

### Silently merged files in this zone Gate 2 should read
Every line mentioning `loom` in the 16 silently merged mobile files and the 1 desktop file is in the trial file (`silent-overlap.md`: mobile 129/129, desktop 2/2). Where upstream's change meets a Loom behaviour in meaning:

- `apps/mobile/src/features/threads/ThreadAgentsSheet.tsx` with `packages/client-runtime/src/state/threadShell.ts` (`descendantSubagentsAtom`, new in #49751, no Loom line): the phone's Agents panel and its "has subagents" check now count every descendant thread with `lineage.relationshipToParent === "subagent"` that is not a side chat. Loom's workstream children carry exactly that lineage (`apps/server/src/mcp/toolkits/workstream/handlers/spawn.test.ts` l.55 to 59), so a workstream root's Agents panel lists its sub-threads, beside Loom's own workstream screen (DL-3526; the §8.1 row on listing Loom children recommends keeping them listed, and the phone follows the same answer). On a phone the sheet is reached from the palette's "Agents" (hardware keyboard), on a tablet from the inspector. A Loom child opened from it goes through `thread-inspector-navigation.ts` (`resolveMobileSideThreadPresentation` from `@t3tools/client-runtime/side-thread`) with no Loom exemption, so on a wide layout it may open beside its root rather than by navigation, as DL-3519 makes the web do. Not verified; a phone check, not merge work.
- `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` (#52099 quote selected lines; Loom's 17 lines intact): Loom opens Markdown files rendered, so upstream's quote-selected-lines bar shows for a Markdown file only after **View source**. Product note, no code; a phone check.
- `apps/mobile/src/features/threads/ThreadFeed.tsx` (#54172 inline subagent groups, +117; #54198 answers beside questions through `packages/client-runtime/src/work-log/threadFeed.ts`, no Loom line there): Loom's control cards, control bubbles and relative-link lookup (28 lines) intact. Read that Loom's cards still sit in the feed's own row kinds after upstream's inline groups.
- `apps/mobile/src/features/threads/thread-list-v2-items.tsx` outside the hunk: Loom #692's guard (`!workstreamRoot &&` in `canMoveWorkspace`, @1634 to @1639) still gates the `move-workspace` item (@1875), which #53370 moved under More → Organize. Loom's attention labels now live inside upstream's new `STATUS_LABEL_BY_STATUS` map and `threadRowStatusLabel(status: ThreadListV2Status, …)` (@244 to @319), which takes Loom's widened type; intact.
- `apps/mobile/src/features/home/HomeScreen.tsx`, `apps/mobile/src/features/threads/ThreadNavigationSidebar.tsx` (#54214 group headings; Thread groups is a Labs setting, off by default): Loom's search rows (shell-less, sub-thread) and `LoomAppUpdateNotice` (@1039) intact. Read that a group heading does not land between a root and its Loom sub-thread search rows.
- `apps/mobile/src/features/threads/ThreadRouteScreen.tsx`, `apps/mobile/src/Stack.tsx` (#55062, #55040, #53908 welcome route): Loom's `useWorkstreamEntry` (@148, @729), `workstream={workstream}` on the header (@1587) and the Workstream routes intact.
- `apps/mobile/app.config.ts` (#50467 camera photo permission text): Loom's build stamp, install permission and update switch-off intact (6/6).
- `apps/desktop/src/preview/Manager.test.ts`: Loom's renamed test and added same-document assertion (2 marked lines) duplicate upstream's new test "keeps an annotation open across a same-document navigation" (#50615). See the unmarked edit below.

### Unmarked files S1 must edit
- `apps/desktop/src/preview/Manager.test.ts` @2146 and @2201: Superseded with `Manager.ts` (same DL row). Restore upstream's title (`effectIt.effect("keeps element picking active during subframe navigation", () =>`, dropping the `// loom:` line above it) and delete Loom's 10-line same-document block starting `// loom: a pushState/hash change keeps the document and its pop-up`. Rule T: upstream's #50615 test covers the same behaviour. Optional for the build; it removes two fork marks.
- None in `apps/mobile`: no Loom-only phone file imports a name upstream deleted or renamed this week (`loom-only-imports.md` lists none under `apps/mobile`).

### Left for the integration tracks (S2)
- S2b: `vp run check apps/mobile apps/desktop packages/client-runtime` (DL-3507; the type check is inside the lint pass, #53347). The unused imports this zone's resolutions must leave gone are `useThreadSearch`, `requestThreadMessageJump` (palette), `MenuAction` (threadListV2), `messageSearchTokens`, `THREAD_SEARCH_QUERY_MAX_LENGTH` (queries), `questionCount` (question card). A wrong resolution shows as: `onTitleLine`/third argument (row), `startNewTask`/`onCompose` (header), `{stopButton}` used as a node (question card), `gt` undefined (excerpt).
- Tests: `apps/mobile/src/features/threads/threadListV2.test.ts` and Loom's `threadListV2.loom.test.ts` (the attention status and the Working-shelf guard, added after pull 18), `apps/desktop/src/preview/Manager.test.ts`, Loom's `goalTaskRows`, `laneLayout`, `workstreamNavigation`, `loomAppBuild`, `messageFileLinks`, `composerDraftContextRecord` tests. No test hunk in this zone.
- `vp run lint:mobile` only if native mobile code is touched; S1 touches none in this zone.
- S2b: `apps/mobile-nitro` sits inside `vp run check` and every `vp i` (a workspace member; 543 TS files, 61 tests). Loom has no line in it (DL-3171). If its check fails for upstream's own reasons (errors only in `apps/mobile-nitro` files byte-identical to `349fb6fb16`), record the count and files in a DL row in S2b's range and make no edit inside the app; if the cause is a Loom change in shared code (`packages/client-runtime`, `packages/contracts`, `packages/shared`), fix it on Loom's side as DL-3171 did (pull 18 made Loom's `key` optional).
- The phone pass after the deploy (not runnable on the agent host): §9's "Phone checks only Carl can run" (and `follow-ups.md`), which folds in item 1 of issue #652. It includes the Agents-sheet opening, the Markdown View source note, the composer's mic beside send and **Settings → Voice → Enable dictation** (on; transcription stays on the phone, featB), and the installed app talking to the merged server before it is updated.
