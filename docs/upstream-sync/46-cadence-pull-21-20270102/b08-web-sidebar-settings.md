## Appendix B.8: web sidebar, palette, settings, routes (36 files, 62 hunks, 186 `loom:` lines)

Owner: the **S1 sidebar lane**, for every row and unmarked edit here. "@line" and "trial l." are lines of the unresolved trial file and move as hunks resolve. `W/` is `apps/web/src/`, `C/` is `apps/web/src/components/`. Both sides of every hunk were read in full. Every row and edit below was then applied by script to a scratch copy (`.artifacts/pull21-measure/resolved/sidebar/tree`, script `resolve.py` beside it: diff your own resolution against it). Its 29 code files parse and use no undeclared name and no unused import, its 11 catalogues are valid JSON, and all 45 scripted proofs hold. No type check, test or browser ran.

The 62 hunks take 52 rows, because the eleven translation catalogues share one. The deleted provider card has no hunk and its own table. There are **14 unmarked edits in 11 files**. Gate 1 reads **22 hunk rows and 9 unmarked edits**, all marked **reads**, through the one script at the end. Every `loom` line of `origin/main` in the other 35 files is present in the trial, inside or outside a marker.

**What is not mechanical.** The first five compile, or can be made to compile, with the behaviour gone.

1. **Search results moved out of `Sidebar.tsx`** (#63123; DL-4690; Sidebar 7, SB-2). Upstream now draws the list in a new component, so that moving the highlight no longer redraws the sidebar. Loom's rows for archived threads and sub-threads have to be drawn there, in a file with no marker. Keeping Loom's list in `Sidebar.tsx` cannot work: the highlight is no longer readable there.
2. **Upstream's new "best message match first" would be dead** (#62632; DL-4691; SB-1, CPT-1). It compares the typed words with the key the list was ordered under. Loom orders under a longer key (words plus the search switches), so they never match. Two lines, no marker, no error. The phone has the same two lines (b10).
3. **The same match would appear twice** (DL-4692; SB-3). Upstream's list now already holds the message matches that Loom's function appends.
4. **Thread tabs would show words instead of a dot** (#62970; DL-4696; TS-1). Upstream deleted the compact form of the status label. Its body went outside the markers, so taking Loom's side keeps the `compact` option and loses what it did.
5. **"Show only selected models"** (#65586, #64320; DL-4561, DL-4697). The card is gone and the model list is built by shared code that knows only hidden models. Loom's mode is fed to it as a list of hidden models.
6. **Copying a highlighted thread in the palette** is new (#69007) and would copy the hosted app's address (DL-4694; CP-1).

### Paths in this zone

- `W/appInit.tsx` · 1 · 1/11c@330
- `C/CommandPalette.logic.ts` · 2 · 3/0o@37, 2/1c@54
- `C/CommandPalette.tsx` · 6 · 1/1c@94, 1/6c@130, 8/5c@642, 3/1c@1163, 23/11c@2145, 12/9c@2345
- `C/CommandPaletteThreadItems.tsx` · 1 · 1/1c@15
- `C/Sidebar.tsx` · 7 · 2/6c@320, 2/0o@1441, 14/1c@1701, 4/1c@1759, 27/3c@1923, 5/2c@1994, 105/23c@4262
- `C/ThreadNotificationCoordinator.tsx` · 1 · 26/19c@492
- `C/ThreadRouteView.tsx` · 2 · 6/35c@183, 2/8c@234
- `C/ThreadSearchMatch.tsx` · 2 · 7/2c@9, 16/10c@75
- `C/ThreadStatusIndicators.tsx` · 1 · 8/1c@1212
- `C/settings/AddProviderInstanceDialog.environment.browser.test.tsx` · 2 · 9/6c@128, 1/1c@164
- `C/settings/ProviderInstanceCard.tsx` · deleted upstream, edited by Loom
- `C/settings/ProviderModelsSection.tsx` · 6 · 47/18c@111, 4/4c@307, 21/8c@373, 33/15c@430, 27/1c@496, 109/1c@699
- `C/settings/ProviderSettingsPanel.tsx` · 2 · 11/1c@704, 34/0o@1253
- `C/settings/SettingsPanels.tsx` · 2 · 7/1c@108, 2/1c@2693
- `C/settings/settingsSearch.ts` · 1 · 3/1c@2280
- `C/settings/settingsSearch.test.ts` · 1 · 27/0o@85
- `C/sidebar/SidebarThreadRow.tsx` · 4 · 2/3c@928, 10/37c@1240, 13/0o@1297, 1/1c@1898
- `C/sidebar/mainAppLocation.ts` · 1 · 2/1c@20
- `C/usage/usageProviders.ts` · 1 · 0/10B@51
- `W/hooks/useThreadActionMenu.ts` · 1 · 4/4c@70
- `W/i18n/translations/*.json` · 11 files, 1 each · 3/0o
- `W/keybindings.ts` · 1 · 2/0o@7
- `W/modelSelection.ts` · 2 · 2/1c@48, 3/4c@162
- `W/routes/pair.tsx` · 1 · 6/3c@18
- `W/state/queries.ts` · 1 · 3/5c@29
- `apps/web/test/fakeEnvironment.ts` · 2 · 4/0o@8, 3/2c@476

### Per-hunk doctrine

#### `C/Sidebar.tsx`

#63123 moved the recent searches and the results into `sidebar/SidebarSearchResults.tsx` and keeps the highlight in a small store outside React state. #62632 lets one message match lead the list (`leadFor`) and made `searchThreadList` return one merged list, `results`, in place of `titleMatches`. #64816 resolves the project filter earlier. Loom's delta: rows for archived and older roots this client holds no shell for, sub-thread rows, the search switches, the Goal menu, inbox placement, copied links. The last three are merged and intact.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @320 | 2/6c | #63123 | imports `RelativeTimeLabel`, `SidebarSearchResultRow` | D | Upstream's six lines. Both Loom names are now used in `SidebarSearchResults.tsx` (SB-2) | no |
| 2 @1441 | 2/0o | #64816: `scopedProjectKeys` is now destructured at l.1385 | that constant, and `threadSearchSwitches` | D | Only Loom's second line, `const threadSearchSwitches = useThreadSearchSwitches(threadSearchQuery); // loom`. Keeping both declares the constant twice | no |
| 3 @1701 | 14/1c | #62632 `searchSubjectOf(key)` | a root with no shell ranks by its match | D | `          (match) =>`, `            searchSubjectOf(threadSearchMatchKey(match)) ??`, `            // loom: a root with no shell ranks by its match`, `            (shelllessMatchKeys.has(threadSearchMatchKey(match))`, `              ? { title: match.title, activityAt: Date.parse(match.updatedAt) }`, `              : undefined),`. Upstream's side compiles and archived threads vanish from search | **reads** |
| 4 @1759 | 4/1c | #62632 | `shelllessSearchResults` | U | In order: upstream's `    },`; a new line `  );`; then Loom's last three lines, from `  // loom: their hits rank`. The merged `  );` after the hunk closes Loom's call | no |
| 5 @1923 | 27/3c | #63123 `selectThreadSearchResult` is now a `useStableCallback` | the three functions that open a result | D | Loom's 27 lines, with the first function's closing `  };` (line 14 of the side) written `  });`. Drop upstream's three | no |
| 6 @1994 | 5/2c | #63123 `activeIndex` | Enter opens the highlighted row of any kind | E | Loom's five lines, the second as `      const row = threadSearchRows[activeIndex];`. Upstream's side compiles and Enter opens the wrong thread once an archived or sub-thread row is above it | **reads** |
| 7 @4262 | 105/23c | #63123 `<SidebarThreadSearchResults>` | the list drawn inline, four row kinds | D (DL-4690) | Upstream's 23 lines with one changed and two added. Changed: `results={threadSearchRows} // loom: + roots with no shell and sub-thread rows`. After `onSelect={selectThreadSearchResult}` add `onSelectShellless={selectShelllessSearchResult} // loom` and `onSelectSubThread={selectSubThreadSearchRow} // loom`. Needs SB-2. Upstream's side alone compiles, hides those rows, and sends Enter to the wrong one | **reads** |

#### `C/sidebar/SidebarThreadRow.tsx`

Every hunk is captains (#67294), which stays off in Loom; its code is taken as shipped. Loom's delta here: a thread's flag outranks its run state, a flagged row never dims, "Waiting" while sub-threads are unfinished, and how long a question has waited. A root waiting on Carl keeps today's look (pull 20 follow-up 16).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @928 | 2/3c | #67294 `goal`, `workingSince` | `pendingSince` | U | Upstream's three lines, then Loom's second. Drop Loom's first (the old `thread` type) | no |
| 2 @1240 | 10/37c | #67294 | the flag, the sub-thread check, no dimming | D (DL-4693) | The block below this table. It is upstream's side with Loom's two reads first, `topStatus` renamed `upstreamTopStatus` with one more condition, and one line in `shouldRecede` | **reads** |
| 3 @1297 | 13/0o | none: upstream's `topStatus` is in hunk 2 | the "Waiting" arm, and which question waits | D | Loom's 13 lines. Empty side is not a deletion | **reads** |
| 4 @1898 | 1/1c | #67294 `workingSince` | `pendingSince` | U | Both, upstream's first | **reads** |

Hunk 2, whole:

```tsx
  const loomAttention = rowAttentionOf(thread); // loom: 3d-3
  const loomSubThreadsUnsettled = useLoomSubThreadsUnsettled(threadKey); // loom: badge Q5
  const captainNeeds = useAtomValue(
    isCaptain ? captainRequestThreadsAtom(threadRef) : NO_REQUEST_THREADS_ATOM,
  );
  const resolvedStatus = resolveSidebarThreadStatus(
    withCaptainRequests(thread, captainNeeds),
    lastVisitedAt,
    props.wokeAt,
    gt,
  );
  const { isUnread, isWoke } = resolvedStatus;
  const captainWorkers = useAtomValue(
    isCaptain ? environmentThreadShells.captainWorkersAtom(threadRef) : NO_CAPTAIN_WORKERS_ATOM,
  );
  const work = captainWork(captainWorkers, captainNeeds);
  const { status, workingSince } = isCaptain
    ? captainRowStatus(resolvedStatus.status, thread, work)
    : { status: resolvedStatus.status, workingSince: null };
  const upstreamTopStatus = // loom: badge Q5 below
    status === resolvedStatus.status || loomAttention !== null // loom: 3d-3 — a flag outranks a captain's own status
      ? resolvedStatus.topStatus
      : resolveThreadStatusPresentation(gt, {
          status,
          goal: false,
          woke: false,
          unread: false,
        });
  // One-line rows have no room for it; their hover card has the status.
  const captainLine =
    isCaptainCard || (isCaptain && (variant === "folder-multiline" || variant === "outline"))
      ? captainRowLine(thread, captainNeeds, messages)
      : null;
  const captainThreads = isCaptain ? captainCounts(thread, captainNeeds) : null;
  const captainCountsLabel = captainThreads ? captainCountsText(captainThreads, messages) : null;
  // The line under the title counts them in words while the captain has said nothing.
  const captainBadgeCount = (captainLine ?? captainThreads)?.working ?? 0;
  const shouldRecede =
    loomAttention === null && // loom: 3d-3 — a flagged row never recedes
    !(isCaptain && variant !== "slim") &&
```

`withCaptainRequests` returns the same thread when there is no captain, so the flag read inside `resolveSidebarThreadStatus` (merged, l.890) is unaffected.

#### `C/sidebar/mainAppLocation.ts`

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @20 | 2/1c | #56858 `wrapped` | `/left-for-you` is a page with no thread | U | Loom's first line, then upstream's line. Drop Loom's second | **reads** |

#### `C/CommandPalette.tsx`, `C/CommandPalette.logic.ts`, `C/CommandPaletteThreadItems.tsx`

#69938 holds the selected row when a message match arrives (`heldSearch` replaces `interactedSearchQuery`). #69007 copies a highlighted thread. #56858 adds Wrapped. Loom's delta: the search switches and sub-thread rows, archived rows, "Dismiss all notifications", "Deploy Loom", "Open Left for you", copied links.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| palette 1 @94 | 1/1c | #67294 | `RocketIcon` | U | Both, Loom's first | no |
| palette 2 @130 | 1/6c | #69007 | no `configuredHostedAppUrl` import | D (DL-4694) | Upstream's last five lines (the `copyThreadReference` import). Drop its first, `import { configuredHostedAppUrl } …`. Then CP-1 | no |
| palette 3 @642 | 8/5c | #69938 | `threadSearchSwitches` | D | Upstream's five lines, then Loom's last line only. The rest of Loom's side is code #69938 replaced | no |
| palette 4 @1163 | 3/1c | #69938 | `searchSwitches` | D | Upstream's line, then `    searchSwitches: threadSearchSwitches, // loom` | no |
| palette 5 @2145 | 23/11c | #56858 | dismiss all, deploy | U | Upstream's eleven lines, then Loom's 23 | **reads** |
| palette 6 @2345 | 12/9c | #69938 | `groupsWithSubThreads` | U | Both, Loom's first | no |
| logic 1 @37 | 3/0o | #64051 | three names in the keybindings import | D | Nothing. The two source-control types are imported just below; the third moves to hunk 2 | no |
| logic 2 @54 | 2/1c | #64051 | `isListedThread` | U | Upstream's line; `import type { OrchestrationThreadSearchMatch } from "@t3tools/contracts/threadSearch"; // loom`; Loom's second line | no |
| items 1 @15 | 1/1c | #64051 | `ScopedThreadRef` | U | Upstream's line, then `import type { ScopedThreadRef } from "@t3tools/contracts/environment"; // loom`. Then CPT-1 | no |

#### `C/ThreadNotificationCoordinator.tsx`

#64944 splits presentation in two: Windows desktop notifications live in the main process, every other goes through `presentBrowserNotification` above. Loom's delta: an input alert names the question, and a finished workstream child stays quiet (merged, just above). A child's question alerts as it does today (follow-up 64).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @492 | 26/19c | #64944 | `body` carries the question's header | D (DL-4695) | Upstream's 19 lines, with `      body: thread.title,` written `      body, // loom: S4`. Drop Loom's 26: upstream moved that code. Upstream's side compiles and drops the question | **reads** |

#### `C/ThreadRouteView.tsx`

#61061 keeps an open thread open when its connection is replaced. Loom's delta: the tabs strip (merged), and an archived root opened from search waits for its own shell instead of bouncing home.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @183 | 6/35c | #61061 | `useAwaitingShelllessThread` | D | Loom's first five lines; upstream's 35, with `  const renderState = resolveThreadRouteRenderState({` written `  const resolvedRenderState = resolveThreadRouteRenderState({` | **reads** |
| 2 @234 | 2/8c | #61061 | `missing` reads as `loading` while waiting | D | Loom's two lines, then upstream's eight, which read `renderState`. Upstream's side in both hunks compiles and an archived thread opened from search lands on the home page | **reads** |

#### `C/ThreadSearchMatch.tsx`, `C/ThreadStatusIndicators.tsx`

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| match 1 @9 | 7/2c | #48223 | the two helpers and the type | U | Loom's first five lines; `import type { OrchestrationThreadSearchMatch } from "@t3tools/contracts/threadSearch";`; upstream's two | no |
| match 2 @75 | 16/10c | #48223 reading direction, label that never shrinks | eight sources labelled, the sub-thread line | D | The block below | **reads** |
| status 1 @1212 | 8/1c | #62970 removed the compact form | `export`, `compact` | D, move (DL-4696) | Upstream's line. The compact form moves to its one user: edit TS-1. Loom's side compiles, and every thread tab shows the status in words | **reads** |

Match hunk 2, whole:

```tsx
    <>
      <span className="flex min-w-0 gap-1 text-xs text-muted-foreground/85">
        <span
          className={cn("shrink-0", isUser ? "text-info-foreground" : "text-success-foreground")}
        >
          {label /* loom: every indexed source */}
        </span>
        <HighlightedSearchText
          text={props.match.snippet}
          ranges={findSearchTokenRanges(props.match.snippet, props.match.query)}
          direction={markdownProseDirection(props.match.snippet)}
        />
      </span>
      {subThreadTitle === null ? null : (
        <span className="truncate text-xs text-muted-foreground/60">
          <T>
            Sub-thread: <Var>{subThreadTitle}</Var>
          </T>
        </span>
      )}
    </>
```

#### `C/settings/ProviderInstanceCard.tsx` (deleted by #65586)

`git rm` it. Its Loom delta is 13 lines, all for "Show only selected models". Each has a destination:

| Lines in the card | Destination |
| --- | --- |
| prop types `selectedModels`, `showOnlySelectedModels`, `onSelectedModelsChange`, `onShowOnlySelectedModelsChange` (4) | `ProviderInstanceDetail.tsx`, the component's prop types: PID-1 |
| the same four names taken from the props (4) | `ProviderInstanceDetail.tsx`, the parameter list: PID-1 |
| the comment and four props on `<ProviderModelsSection>` (5) | `ProviderInstanceDetail.tsx`, its `<ProviderModelsSection>`, trial l.757: PID-1 |

Nothing else imports the card. **Bundled pi:** the new page shows an update button only when the server says it can run the update, and a copyable command only when it sends one. For the bundled copy it sends neither (B.4). It offers to install or remove a program only where the server says it may, which it never says for pi. "Reset to defaults" in the page's menu resets pi's saved settings; it uninstalls nothing. No Loom edit is needed.

#### `C/settings/ProviderModelsSection.tsx`

#64320 moved the list's rules to `@t3tools/client-runtime/provider-models`; #65586 rebuilt the section. Loom's delta is the second way to curate: an allow-list. Upstream's list takes "hidden models", so Loom's mode hands it every model not selected (DL-4697). Groups, counts, filter and folding then agree by construction.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @111 | 47/18c | #64320 `listProviderModels` | its own copy of the list, over the mode's hidden set | D | The block below in place of upstream's first two lines, then upstream's other 16 | **reads** |
| 2 @307 | 4/4c | #64320 | the toggle reads the mode's set | D | `    const wasHidden = pickerHiddenModels.includes(slug); // loom: the mode's hidden set`, then upstream's last three. Upstream's side compiles and switches stop working in "only selected" mode | **reads** |
| 3 @373 | 21/8c | #65586 | `renderRow` | Superseded | Upstream's side. Its rows read `row.hidden`, which hunk 1 makes right | no |
| 4 @430 | 33/15c | #65586 | old header, filter, select and deselect | D | Upstream's side. The two buttons return in PM-2 | no |
| 5 @496 | 27/1c | #65586 | old counts | Superseded | Upstream's side (`providerModelCounts`) | no |
| 6 @699 | 109/1c | #65586 | the mode switch, then the old list and form | D | Upstream's side. Only the switch is Loom's; it returns in PM-3 | no |

Hunk 1's opening:

```tsx
  // loom: two curation modes share one list. The deny-list (`hiddenModels`) is upstream's; the
  // allow-list (`selectedModels`) is the fork's. The mode's hidden set feeds upstream's listing, so
  // groups, counts, switches and the fold never disagree with what the picker shows.
  const selectedModelSet = new Set(selectedModels);
  const pickerHiddenModels = showOnlySelectedModels
    ? [...models.map((model) => model.slug), ...favoriteModels].filter(
        (slug) => !selectedModelSet.has(slug),
      )
    : hiddenModels;
  const listing = listProviderModels(
    { models, hiddenModels: pickerHiddenModels, favoriteModels, modelOrder }, // loom
```

#### `C/settings/ProviderSettingsPanel.tsx`

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @704 | 11/1c | #65586 `modelSettings`: settings plus changes not yet confirmed | `allModelPreferences` | D (DL-4698) | Upstream's line, then `        allModelPreferences={modelSettings.providerModelPreferences} // loom: allow-list whole-map patch`. Loom's own line reads `settings`: it compiles, and a quick second change then writes back the list as it was before the first | **reads** |
| 2 @1253 | 34/0o | #65586 | the four allow-list props; old update props | D | Loom's first 19 lines, from `      // loom: allow-list mode` to the `      }}` that closes `onShowOnlySelectedModelsChange`. Drop the rest (`onInstallRecommended`, `onRunUpdate`, `isUpdating`): upstream's old code, now `onRunUpdate` above | no |

#### `C/settings/SettingsPanels.tsx`, `settingsSearch.ts` and the two tests

#67188 makes settings findable by their heading, #70434 holds phone alerts, #64068 took tool servers out of Labs and #69000 tidied Labs. None touches Loom's own rows: Deploy, Workstream auto-open and the context meter stay in Maintenance, outside Labs and its search phrase.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| panels 1 @108 | 7/1c | #70434 | two Loom imports | U | Both, Loom's first | no |
| panels 2 @2693 | 2/1c | #67188 | the deploy row | D | Upstream's line, then Loom's second | **reads** |
| search 1 @2280 | 3/1c | #64068 | `loomDeployOnly` | D | Upstream's line with its final `,` written ` &&`, then Loom's third line. Drop the `mcpGatewayOnly` line. Upstream's side compiles and "Deploy Loom" shows in search where nothing can be deployed | **reads** |
| search test 1 @85 | 27/0o | #64068 | the gateway case (upstream's, deleted) and the context meter case | T (DL-4700) | Loom's last seven lines, from `  // loom: the Context meter row`. It is the only test of that entry | no |
| dialog test 1 @128 | 9/6c | #65586 | a helper to pick Codex first | T, Superseded (DL-4700) | Upstream's side: `choose("Codex")` does the same | no |
| dialog test 2 @164 | 1/1c | #65586 | the helper's call | T | Upstream's side | no |

#### The remaining files

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `usageProviders` 1 @51 | 0/10B | #64551 Copilot | pi moved to the top, in the main colour | D | Upstream's last five lines (`githubCopilot`). Its first five are the old `pi` entry; keeping them declares `pi` twice | no |
| `appInit` 1 @330 | 1/11c | #60691 | `startPageThreadLinkOrigin()` | U | Loom's line, then upstream's eleven | **reads** |
| `keybindings` 1 @7 | 2/0o | #64051 | two constants | D | `  TAB_JUMP_KEYBINDING_COMMANDS, // loom: centre-panel thread tabs`. The other is imported four lines down. The two exported tab functions are outside the marker (l.481, l.486) and stay | no |
| `modelSelection` 1 @48 | 2/1c | #64320 moved the constant to client-runtime | pi is the default | D | `const DEFAULT_TEXT_GENERATION_INSTANCE_ID = ProviderInstanceId.make("pi"); // loom: pi is the fork's default text-generation provider`. Drop `MAX_CUSTOM_MODEL_LENGTH`, now imported | **reads** |
| `modelSelection` 2 @162 | 3/4c | #69941 `isHidden` | hidden models stay listed, flagged | D (DL-4562) | The block below. With Loom's side alone hidden models appear in the composer's @ list; with upstream's the picker's search no longer finds them | **reads** |
| `useThreadActionMenu` 1 @70 | 4/4c | #68826, #61361 | the `EnvironmentThreadShell` type | Superseded | Upstream's side imports the same type | no |
| `pair` 1 @18 | 6/3c | #69704 a guest is no longer sent home | `preview` is | D | Upstream's two comment lines, then `if (` over four lines: `authenticated`, `hosted-static`, and `authGateState.status === "preview" // loom: dev-only preview harness`. Do not keep `guest` | no |
| `queries` 1 @29 | 3/5c | #64051 | `isThreadMessageSearchQuery` | U | Upstream's first four lines, then Loom's third. Drop `messageSearchTokens`: Loom replaced its one use | no |
| `fakeEnvironment` 1 @8 | 4/0o | #64051 | four names | D | Nothing. Three are imported below; the fourth is FE-1 | no |
| `fakeEnvironment` 2 @476 | 3/2c | #65041 `RpcHandler` | the archived-root answer | D | Upstream's two lines, then Loom's last two | no |
| 11 catalogues, `W/i18n/translations/*.json` 1 | 3/0o | #65795 removed two unused retry texts | the same two, and Loom's "Waiting for an earlier call" | D (DL-4699) | In each file keep only Loom's third line, `  "ad2a2ee898d34102": …`. The script below does all eleven | **reads** |

`modelSelection` hunk 2, whole:

```ts
    // loom: hidden models stay listed, flagged (DL-913); a started thread's kept model is only `isHidden`
    options.map((option) =>
      isExcluded(option)
        ? { ...option, isHidden: true, ...(option.slug === keptSlug ? {} : { excluded: true }) }
        : option,
    ),
```

**The catalogues.** The string is still used: `heldCallLabel` in `packages/client-runtime/src/work-log/presentation.ts` (l.207, merged). An entry is the text's hash and its translation. Neither the hash function nor the text changed, so Loom's entries keep working. Without them the label shows in English in every language. From the merging worktree's root:

```sh
python3 - apps/web/src/i18n/translations <<'PY'
import glob, json, re, sys
for f in sorted(glob.glob(sys.argv[1] + "/*.json")):
    t = open(f, encoding="utf8").read()
    t, n = re.subn(r'<<<<<<< [^\n]*\n(.*?)=======\n>>>>>>> [^\n]*\n', lambda m: "".join(l for l in m[1].splitlines(True) if '"ad2a2ee898d34102"' in l), t, flags=re.S)
    assert n == 1 and "ad2a2ee898d34102" in json.loads(t), (f, n)
    open(f, "w", encoding="utf8").write(t)
    print("ok", f)
PY
```

The phone's eleven files have the same hunk: the script works there with `apps/mobile/src/i18n/translations` (b10).

### Unmarked files

- **SB-1 (reads, DL-4691).** `C/Sidebar.tsx` l.1746: `  const leadKey = leadFor(messageOrder, threadSearchQuery);` becomes `  // loom: the order is keyed on the search key (query plus switches); the lead is for the query` and `  const leadKey = leadFor({ ...messageOrder, query: threadSearch.query }, threadSearchQuery);`.
- **SB-2 (reads, DL-4690).** `C/sidebar/SidebarSearchResults.tsx`, upstream's new file, six places:
  1. l.2 and l.3: add `import type { ThreadSearchSubRow } from "@t3tools/client-runtime/state/loom/threadSearch"; // loom`, and add `type EnvironmentThreadSearchMatch, // loom` to the `thread-search` import.
  2. above l.10: `import { ShelllessSearchResultRow } from "../../loom/ShelllessSearchResultRow"; // loom`, and an import of `type SidebarThreadSearchRow, // loom` and `SubThreadSearchResultRow, // loom` from `"../../loom/SubThreadSearchResultRow"`.
  3. l.12: add `RelativeTimeLabel` to the `./SidebarThreadRow` import, marked.
  4. l.104: `  results: ReadonlyArray<SidebarThreadSearchRow<EnvironmentThreadShell>>; // loom: three more row kinds`.
  5. after l.123: `  onSelectShellless: (match: EnvironmentThreadSearchMatch) => void; // loom` and `  onSelectSubThread: (row: ThreadSearchSubRow) => void; // loom`.
  6. l.142 to l.145 become:

```tsx
      {props.results.map((row, index) => {
        const isHighlighted = activeIndex === index;
        // loom: a sub-thread's row, or the fold over the rest, under its top-level thread
        if (row.kind === "subThread" || row.kind === "fold") {
          return (
            <SubThreadSearchResultRow
              key={row.key}
              row={row}
              isHighlighted={isHighlighted}
              scrollIntoView={isHighlighted && scrollIntoView}
              resultId={searchResultElementId(index)}
              searchQuery={props.searchMatchQuery}
              onHighlight={() => props.onHighlight(index)}
              onSelect={() => props.onSelectSubThread(row)}
            />
          );
        }
        // loom: a root this client holds no shell for (archived, or older settled)
        if (row.kind === "shellless") {
          const { match } = row;
          return (
            <ShelllessSearchResultRow
              key={row.key}
              match={match}
              project={props.projectByKey.get(`${match.environmentId}:${match.projectId}`) ?? null}
              time={<RelativeTimeLabel timestamp={match.updatedAt} />}
              isHighlighted={isHighlighted}
              isRouteActive={props.routeThreadKey === row.key}
              resultId={searchResultElementId(index)}
              resultKey={row.key}
              searchQuery={props.searchMatchQuery}
              onHighlight={() => props.onHighlight(index)}
              onSelect={() => props.onSelectShellless(match)}
            />
          );
        }
        const { thread } = row; // loom
        const threadKey = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
        const projectKey = `${thread.environmentId}:${thread.projectId}`;
```

- **SB-3 (reads, DL-4692).** Two places. `C/Sidebar.tsx` l.1782: `threadTitleResults,` becomes `threadSearchResults,`. `W/loom/SubThreadSearchResultRow.tsx` (Loom's own), `sidebarThreadSearchRows` l.105 to l.141: its first parameter is now upstream's merged list, and it must not append the message matches that list already holds. Its comment and body become:

```ts
/**
 * Upstream's list (`searchThreadList`): the threads listed by title, with the message match that
 * leads among them, then those listed for their messages. Roots with no shell join that last part
 * in the order the server ranked them, and each row is followed by its sub-thread rows.
 */
export function sidebarThreadSearchRows<
  TThread extends { readonly environmentId: EnvironmentId; readonly id: ThreadId },
>(
  results: ReadonlyArray<TThread>,
  contentMatches: ReadonlyArray<TThread>,
  shellless: ReadonlyArray<EnvironmentThreadSearchMatch>,
  messageOrder: ReadonlyArray<string>,
  subRows: ReadonlyMap<string, ReadonlyArray<ThreadSearchSubRow>>,
): Array<SidebarThreadSearchRow<TThread>> {
  const threadRow = (thread: TThread) => ({
    kind: "thread" as const,
    key: scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id)),
    matchKey: threadSearchMatchKey({ environmentId: thread.environmentId, threadId: thread.id }),
    thread,
  });
  const rank = new Map(messageOrder.map((key, index) => [key, index]));
  const byRank = (row: { readonly matchKey: string }) =>
    rank.get(row.matchKey) ?? Number.POSITIVE_INFINITY;
  const forMessages = new Set(contentMatches);
  const titled = results.findLastIndex((thread) => !forMessages.has(thread)) + 1;
  const messageRows = [
    ...results.slice(titled).map(threadRow),
    ...shellless.map((match) => ({
      kind: "shellless" as const,
      key: scopedThreadKey(scopeThreadRef(match.environmentId, match.threadId)),
      matchKey: threadSearchMatchKey(match),
      match,
    })),
  ].toSorted((left, right) => byRank(left) - byRank(right));
  return withThreadSearchSubRows<SidebarThreadSearchRow<TThread>>(
    [...results.slice(0, titled).map(threadRow), ...messageRows],
    (row) => (row.kind === "thread" || row.kind === "shellless" ? row.matchKey : null),
    subRows,
```

  then the closing `  );` and `}` as they are. Changing only the call compiles and lists every message match twice.
- **SB-4.** `C/Sidebar.tsx` l.80: delete the `ShelllessSearchResultRow` import. l.87 to l.90: the import becomes `import { sidebarThreadSearchRows } from "../loom/SubThreadSearchResultRow";`. Both rows are drawn in `SidebarSearchResults.tsx` now.
- **CP-1 (reads, DL-4694).** `C/CommandPalette.tsx` l.3403: `            configuredHostedAppUrl(),` becomes `            shareOrigin(), // loom`. With upstream's import kept it compiles and copies the hosted app's address (DL-3520).
- **CPT-1 (reads, DL-4691).** `C/CommandPaletteThreadItems.tsx` l.420: `    leadingMessageValue: leadFor(order, threadSearchQuery),` becomes the comment of SB-1 and `    leadingMessageValue: leadFor({ ...order, query: messageSearch.query }, threadSearchQuery),`.
- **TS-1 (reads, DL-4696).** `W/loom/ThreadTabsStrip.tsx` (Loom's own). Drop the `ThreadStatusLabel` import (l.23). Add `import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";`, `import { useMessages } from "gt-react";`, and `type ThreadStatusPill` to the `Sidebar.logic` import (l.22). l.246: `<ThreadStatusLabel status={status} compact />` becomes `<ThreadStatusDot status={status} />`. Above l.50 add what upstream deleted:

```tsx
/** A thread's status as a dot alone; its tooltip and accessible name say what it means. */
function ThreadStatusDot({ status }: { status: ThreadStatusPill }) {
  const m = useMessages();
  const label = m(status.label);
  return (
    <SharedTooltipTrigger
      render={
        <span
          role="img"
          aria-label={label}
          className={`inline-flex size-3.5 shrink-0 items-center justify-center ${status.colorClass}`}
        />
      }
      label={label}
    >
      <span
        className={`size-[9px] rounded-full ${status.dotClass} ${
          status.pulse ? "motion-safe:animate-status-pulse" : ""
        }`}
      />
    </SharedTooltipTrigger>
  );
}

export function ThreadTabsStrip({ activeRouteRef }: { activeRouteRef: ScopedThreadRef | null }) {
```

- **PM-1.** `C/settings/ProviderModelsSection.tsx` l.33: add `SettingsRow` to the `./settingsLayout` import, marked. l.334: "Enable all/Disable all" becomes "Hide all/Show all". l.335: `  const bulkSlugs = shown.filter((row) => !row.model.isCustom).map((row) => row.model.slug);`.
- **PM-2 (reads, DL-4697).** Same file, l.415 and l.416, the head of `bulkButton`. Without it the page offers "Hide all", which edits the list this mode ignores:

```tsx
  const bulkButton =
    // loom: allow-list mode swaps the bulk toggle for select/deselect matches
    showOnlySelectedModels ? (
      canWritePreferences && builtInModels.length > 0 ? (
        <div className="flex items-center gap-2">
          <Button type="button" size="xs" variant="outline" onClick={selectBulk}>
            {isFiltering ? gt`Select matches` : gt`Select all`}
          </Button>
          <Button type="button" size="xs" variant="outline" onClick={deselectBulk}>
            {isFiltering ? gt`Deselect matches` : gt`Deselect all`}
          </Button>
        </div>
      ) : null
    ) : canWritePreferences && builtInModels.length > 1 && count > 0 ? (
```

- **PM-3 (reads, DL-4697).** Same file, above l.530, so the switch stays above the list. Without it the mode cannot be turned on or off:

```tsx
      {/* loom: allow-list mode switch */}
      <SettingsRow
        title={gt`Show only selected models in the picker`}
        control={
          <Switch
            checked={showOnlySelectedModels}
            disabled={!canWritePreferences}
            onCheckedChange={(checked) => onShowOnlySelectedModelsChange(Boolean(checked))}
            aria-label={gt`Show only selected models in the picker`}
          />
        }
      />
      <div className="@container/models flex flex-col gap-2 px-3 pb-3 sm:px-4">
```

- **PSP-1.** `C/settings/ProviderSettingsPanel.tsx` l.1021: `UnifiedSettings["providerModelPreferences"]` becomes `ServerSettings["providerModelPreferences"]`, since `modelSettings` may hold null there.
- **PID-1 (reads, DL-4561).** `C/settings/ProviderInstanceDetail.tsx`, upstream's new file, five places: after `modelOrder,` (l.205) `selectedModels, // loom` and `showOnlySelectedModels, // loom`; after `onModelOrderChange,` (l.215) `onSelectedModelsChange, // loom` and `onShowOnlySelectedModelsChange, // loom`; after the type of `modelOrder` (l.240) `readonly selectedModels: ReadonlyArray<string>; // loom` and `readonly showOnlySelectedModels: boolean; // loom`; after the type of `onModelOrderChange` (l.257) `readonly onSelectedModelsChange: (next: ReadonlyArray<string>) => void; // loom` and `readonly onShowOnlySelectedModelsChange: (next: boolean) => void; // loom`; after l.771, `// loom: model selection` and the four as `name={name}`.
- **AS-1.** `C/settings/useAvailableSettingsSearchItems.ts`, above l.1: `import { useAtomValue } from "@effect/atom-react"; // loom: deploy row` (#64068 removed it with the gateway switch; Loom's l.77 uses it). Without it Settings and the palette throw.
- **FE-1.** `apps/web/test/fakeEnvironment.ts`, after l.43: `import { LOOM_WS_METHODS } from "@t3tools/contracts/rpc.loom"; // loom: archived-root shells`.

### Left for the integration session

- **Needed from other zones:** the contracts `exports` map must list `rpc.loom`; `keybindings.ts` in contracts keeps `TAB_JUMP_KEYBINDING_COMMANDS`, `model.ts` keeps `PI_DEFAULT_MODEL`, `threadSearch.ts` keeps Loom's `matchedThreadId` and `matchedThreadTitle` (all present in the trial).
- **Type errors a wrong resolution leaves:** `scopedProjectKeys` declared twice (Sidebar 2); `threadTitleResults`, `findForMessageMatch` or `visibleModels` not found (SB-3, Sidebar 5, PM-1); a function used as an index (Sidebar 6, Loom's side); `interactedSearchQuery` not found (palette 3, 4); `pi` declared twice (usage); `null` not assignable (PSP-1). The rows marked **reads** are the ones a type check does not catch.
- **One test to re-point:** `ProviderSettingsPanel.environment.browser.test.tsx` l.250, Loom's "shows the Pi slot by default", looks for a button named "Select Pi". The new list's button is named by its content: `page.getByRole("navigation").getByRole("button", { name: /^Pi/ })`.
- **Tests to run:** in `C/`, `Sidebar.search.browser`, `Sidebar.browser`, `Sidebar.shortcuts.browser`, `CommandPalette.composition.browser`, `CommandPalette.logic`, `ThreadNotificationCoordinator.badge.browser`; in `C/settings/`, `ProviderModelsSection.browser`, `ProviderSettingsPanel.environment.browser`, `AddProviderInstanceDialog.environment.browser`, `settingsSearch`; `modelSelection`, `threadRoutes`, `keybindings`, `hooks/useThreadActionMenu`, `mainAppLocation.browser`. No test covers Loom's rows in the sidebar's list or the allow-list switch.
- **Format** after the lanes finish: two new imports and one comment placement are not as `vp fmt` would leave them.

### Silently merged files in this zone the overlap review should read

Loom's lines and upstream's subjects were read for each; nothing wrong was found beyond the edits above.

- `C/settings/ProviderSettingsPanel.tsx` outside its hunks: Loom's `loomModelPreferences` (l.1046) now sits in `ProviderInstanceEntry`. Upstream shows a change before the server confirms it; check the allow-list switch does the same.
- `C/sidebar/SidebarThreadRow.tsx` outside its hunks: a captain's card uses its own layout with no provider item, so Loom's pills do not show on one. Harmless while captains is off.
- `C/recentThreads/RecentThreadSwitcher.tsx` (upstream only): passes the whole resolved status to the label, so Loom's flags still show in Ctrl+Tab.
- `C/Sidebar.logic.ts` (#67817, #70442): Loom's `startLabel` only. `threadGroupDestinations` moved to client-runtime; no Loom file used it.
- `C/settings/SettingsSidebarNav.tsx` (#69000, #69284): upstream's new test returns early only while another overlay is open, so Loom's Archive find (l.213) still runs on the Settings page itself.
- `W/hooks/useSidebarProjectGroups.ts`, `useThreadActions.ts`, `useActiveCopyReferenceTarget.ts`, `C/sidebar/SidebarChrome.tsx`, `W/routes/__root.tsx`, `_chat.index.tsx`, `C/usage/UsagePage.tsx`, `UsageLimitsPooled.tsx`, `C/settings/ArchivedThreadsPanel.tsx`, `KeybindingsSettings.logic.ts`: Loom's lines intact, upstream's edits elsewhere in the file.

### Scripted proofs

On the scratch resolution: 45 of 45 hold. On the unresolved trial: 28 fail; the 17 that hold are texts already there inside Loom's or upstream's side. So the block was also run on two lazy resolutions: taking upstream's side everywhere fails 37, taking Loom's everywhere fails 31. The eight that hold on upstream's side check that something of Loom's or upstream's is *not* lost or doubled, and no Loom behaviour rests on them alone.

```bash
# from the root of the resolved tree; one line per check
p() { got=$(eval "$3" 2>/dev/null | tr '\n' ' ' | sed 's/ $//'); [ "$got" = "$1" ] && echo "ok   $2" || echo "BAD  $2: want $1, got $got"; }
W=apps/web/src; C=$W/components; S=$C/settings
p 0 'no marker left in the zone'        "grep -lE '^(<<<<<<<|>>>>>>>) ' $C/Sidebar.tsx $C/CommandPalette*.ts* $C/Thread*.tsx $C/sidebar/*.ts* $S/*.ts* $C/usage/*.ts $W/*.ts* $W/hooks/*.ts $W/routes/pair.tsx $W/state/queries.ts apps/web/test/fakeEnvironment.ts $W/i18n/translations/*.json | wc -l"
# Sidebar search
p 1 'Sidebar 3: archived roots rank'    "grep -A3 'searchSubjectOf(threadSearchMatchKey(match)) ??' $C/Sidebar.tsx | grep -c 'shelllessMatchKeys.has('"
p 1 'Sidebar 6: Enter opens the highlighted row' "grep -c 'const row = threadSearchRows\[activeIndex\];' $C/Sidebar.tsx"
p 1 'Sidebar 7: every row kind listed'  "grep -A30 '<SidebarThreadSearchResults' $C/Sidebar.tsx | grep -c 'results={threadSearchRows}'"
p 2 'Sidebar 7: both pick handlers'     "grep -cE 'onSelect(Shellless|SubThread)=\{select' $C/Sidebar.tsx"
p 1 'SB-1: the lead is for the query'   "grep -c 'leadFor({ ...messageOrder, query: threadSearch.query }, threadSearchQuery)' $C/Sidebar.tsx"
p 2 'SB-2: rows drawn in the list'      "grep -cE '<(SubThread|Shellless)SearchResultRow' $C/sidebar/SidebarSearchResults.tsx"
p 2 'SB-3: no row twice'                "grep -cE 'results.slice\((0, )?titled\)' $W/loom/SubThreadSearchResultRow.tsx"
# sidebar rows
p 1 'Row 2: flag outranks a captain status' "grep -c 'status === resolvedStatus.status || loomAttention !== null' $C/sidebar/SidebarThreadRow.tsx"
p 1 'Row 2: flagged row never recedes'  "grep -A4 'const shouldRecede =' $C/sidebar/SidebarThreadRow.tsx | grep -c 'loomAttention === null &&'"
p 1 'Row 3: Waiting for sub-threads'    "grep -A7 'loomSubThreadsUnsettled && (upstreamTopStatus === null' $C/sidebar/SidebarThreadRow.tsx | grep -c 'status: \"waiting\"'"
p 2 'Row 4: both times on the label'    "grep -cE '^ +(pendingSince=\{pendingQuestion|workingSince=\{workingSince)' $C/sidebar/SidebarThreadRow.tsx"
p 2 'mainAppLocation: both pages'       "grep -cE 'left-for-you|workflows\|wrapped' $C/sidebar/mainAppLocation.ts"
# palette
p 3 'Palette 5: wrapped, dismiss, deploy' "grep -cE 'action:(wrapped|dismiss-notifications|loom-deploy:)' $C/CommandPalette.tsx"
p 2 'CP-1: copied links use this server'  "grep -c 'shareOrigin(), // loom' $C/CommandPalette.tsx"
p 0 'CP-1: no hosted address left'      "grep -c configuredHostedAppUrl $C/CommandPalette.tsx"
p 1 'CPT-1: the lead is for the query'  "grep -c 'leadFor({ ...order, query: messageSearch.query }, threadSearchQuery)' $C/CommandPaletteThreadItems.tsx"
# notifications, route, search excerpt, tab dot
p 2 'Notification: question header'     "grep -cE '^ +(description: )?body, // loom: S4' $C/ThreadNotificationCoordinator.tsx"
p 1 'Route 1, 2: archived root waits'   "grep -A3 'const renderState =' $C/ThreadRouteView.tsx | grep -c 'awaitingShelllessThread ? \"loading\" : resolvedRenderState'"
p 1 'Route 1: one render state'         "grep -c 'const renderState =' $C/ThreadRouteView.tsx"
p 1 'Excerpt 2: every source'           "grep -c '{label /\* loom' $C/ThreadSearchMatch.tsx"
p 1 'Excerpt 2: sub-thread line'        "grep -c 'Sub-thread: <Var>{subThreadTitle}</Var>' $C/ThreadSearchMatch.tsx"
p 1 'Excerpt 2: reading direction'      "grep -c 'direction={markdownProseDirection(props.match.snippet)}' $C/ThreadSearchMatch.tsx"
p 2 'TS-1: tab dot'                     "grep -cE 'function ThreadStatusDot|<ThreadStatusDot status' $W/loom/ThreadTabsStrip.tsx"
p 0 'TS-1: no label in a tab'           "grep -c ThreadStatusLabel $W/loom/ThreadTabsStrip.tsx"
# provider settings
p 0 'the old provider card is gone'     "ls $S/ProviderInstanceCard.tsx | wc -l"
p 1 'Models 1: one list for both modes' "grep -c 'hiddenModels: pickerHiddenModels, favoriteModels' $S/ProviderModelsSection.tsx"
p 1 'Models 2: a toggle reads the mode' "grep -c 'const wasHidden = pickerHiddenModels.includes(slug)' $S/ProviderModelsSection.tsx"
p 2 'PM-2: select and deselect'         "grep -cE 'onClick=\{(de)?selectBulk\}' $S/ProviderModelsSection.tsx"
p 1 'PM-3: the switch, above the list'  "grep -B12 '@container/models flex' $S/ProviderModelsSection.tsx | grep -c 'onShowOnlySelectedModelsChange(Boolean(checked))'"
p 1 'Panel 1: includes unsaved changes' "grep -c 'allModelPreferences={modelSettings.providerModelPreferences}' $S/ProviderSettingsPanel.tsx"
p 2 'Panel 2: both writes'              "grep -cE '\[instanceId\]: \{ ...loomModelPreferences, (selectedModels|showOnlySelectedModels) \}' $S/ProviderSettingsPanel.tsx"
p 4 'PID-1: the page passes them on'    "grep -cE '^ +(selectedModels|showOnlySelectedModels|onSelectedModelsChange|onShowOnlySelectedModelsChange)=\{' $S/ProviderInstanceDetail.tsx"
# settings rows and search
p 1 'Settings 2: deploy row in Updates' "grep -A1 'subsection(\"updates\")' $S/SettingsPanels.tsx | grep -c '<LoomDeployRows'"
p 1 'Settings search: deploy row'       "grep -c 'item.loomDeployOnly || availability.canDeployLoom === true' $S/settingsSearch.ts"
p 0 'Settings search: gateway flag gone' "grep -c mcpGatewayOnly $S/settingsSearch.ts"
p 1 'AS-1: useAtomValue imported'       "grep -c 'import { useAtomValue } from \"@effect/atom-react\"' $S/useAvailableSettingsSearchItems.ts"
# the rest
p 1 'appInit: page links'               "grep -c '^  startPageThreadLinkOrigin(); // loom' $W/appInit.tsx"
p 1 'appInit: desktop label kept'       "grep -c 'const writeConnectionLabel' $W/appInit.tsx"
p 1 'modelSelection 1: pi is the default' "grep -c 'DEFAULT_TEXT_GENERATION_INSTANCE_ID = ProviderInstanceId.make(\"pi\")' $W/modelSelection.ts"
p 1 'modelSelection 2: hidden, both flags' "grep -cE 'isHidden: true, \.\.\.\(option.slug === keptSlug \? \{\} : \{ excluded: true \}\)' $W/modelSelection.ts"
p 2 'tab shortcuts stay exported'       "grep -cE 'export function (tabJumpIndexFromCommand|tabTraversalDirectionFromCommand)' $W/keybindings.ts"
p '1 1' 'usage: one pi, and Copilot'    "for k in pi githubCopilot; do grep -c \"^  \$k: {\" $C/usage/usageProviders.ts; done"
p 11 'catalogues: the waiting label'    "grep -l '\"ad2a2ee898d34102\": ' $W/i18n/translations/*.json | wc -l"
p 0 'catalogues: the two retry texts gone' "grep -lE '\"(e30ed48a0b98a0ca|6a566abbb26c0730)\"' $W/i18n/translations/*.json | wc -l"
```
