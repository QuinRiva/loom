Status: complete

# Gate 2c: clean-overlap review, client half (cadence pull 20)

Reviewer 2c, thread `thread:mcp:538a6b2b-e192-43b6-82cd-ec4dd3560bff:workstream-scaffold:0ccab9f6-661d-4fb0-aea6-0f3019058abd:3`. The subject is the 121 files in Appendix C's Gate 2c table: web, phone and client-runtime files that both sides changed and git merged without a conflict. Line numbers refer to the merge commit `be24fd3e40b` unless a row says otherwise.

## Result

| Disposition | Files |
| --- | ---: |
| OK | 107 |
| OK with a note | 13 |
| DEFECT | 1, already fixed by S2b (`44f1e091ec5`) |

**The one defect** is `apps/web/src/components/chat/ThreadNow.tsx` l.131 to 133. Loom's sync-error diagnostic rendered the value of `useThreadError`. Upstream changed that hook to return a `ThreadSyncError` object instead of a string. The line still type-checks, because Effect errors are iterable and so TypeScript accepts them as `Iterable<ReactNode>`. At runtime React throws when it renders the object. The diagnostic is set on every live-stream resync and back-off, so a stream hiccup while the sync line is showing would take the chat view down to its error boundary. I notified S2b at once, and S2b fixed it in `44f1e091ec5` using upstream's `threadErrorText`. The defect belongs to a class no scan catches: an upstream hook that keeps its name but changes its return type, read by a Loom line that still compiles. I looked for others with a signature-change sweep (method below) and found no second case in the 121.

**Appendix C's sweeps.** I did not rerun them. 2s reran all four and recorded them in `clean-overlap-review-2s.md` §1: `oxcsweep` 0 errors, `astdupes` 0 hits, and `nsimports`/`localorphans` show only rows Appendix C already routes. The one 2c row there, `wordsHast.test.ts`'s `repositoryUrl`, has since been fixed by S2b.

**Known breaks (2c's table).** Each one has been made or fixed:

- `OpenInPicker.tsx`: one import, and Loom's read is a selector (DL-4053).
- `FilePreviewPanel.tsx`: one `ReactNode` (DL-4053).
- `environmentShells.ts`: carries 19 `loom` lines and `shell.ts` carries 0. The item routing is `origin/main`'s, and the goals clause and `loom: true` are in place (DL-4021).
- `PendingUserInputCard.tsx`: converged on upstream's `RelativeTime` (DL-4027).
- `composerContextRecords.test.ts`: re-pointed.
- `wordsHast.test.ts`: fixed by S2b.
- `ChatComposer.tsx` l.2869: type-checks.

`ThreadFeed.tsx` is out of set and conflicted, so it belongs to Gate 1.

**Standing rulings read against their text:** all held. They are:

- files and panels (`.mdx` renderer, 8 MB read);
- DL-1725 and DT-67;
- DL-2412;
- DL-3176;
- DL-3519;
- DL-3520;
- DL-3522;
- the wrapped base label;
- the Deploy and auto-open rows.

## Method

For each file I read three texts. Loom's carry over upstream is `git diff a2c6aa2394b be24fd3e40b -- <path>`. Upstream's week is `349fb6fb16..a2c6aa2394b`. Loom's side is `afeeac241a2`. A script checked that every non-blank line Loom added to these files since the base is still in the merged file. Three files were missing lines on purpose (`FilePreviewPanel.tsx`, `OpenInPicker.tsx` and `PendingUserInputCard.tsx`, for DL-4053, DL-4033 and DL-4027), and the test import that was re-pointed. No line Loom deleted came back. Then I read each Loom hunk in its merged context, starting with the files where a perf commit had rewritten the surrounding function.

Two cross-checks were added for the silent-meaning class:

1. **Signature changes.** I listed every exported client function or hook (client-runtime, web, phone, shared) whose signature changed upstream this week and matched the list against Loom-added lines. The matches were `useThreadError`, which is the defect; `useVisibleThreadShells` and `absoluteFilePathMatches`, which only gained optional parameters; and `RelativeTime`, which gained `sentence`, as DL-4027 intends.
2. **CSS selectors.** Every class and data attribute in Loom's added `index.css` rules is still referenced in web or terminal code.

## Notes worth a later reader's time

- **Office tabs over the change view** (`FilePreviewPanel.tsx`). Upstream's kept Office documents (#60004) take precedence over Loom's whole-file change view. A baseline-marked Office file therefore opens as the document. This case is rare and its binary diff was never readable.
- **Two upstream claims that did not hold.** Appendix C flagged `~/` link resolution in `markdown-links.ts` as a check. It holds, because upstream's `homeDirectory` reaches the main arm. #57368's returned answers in `threadRequests.ts` cannot fire for a Loom open question that is still pending.
- **Pre-existing subscriptions** (not from the merge; follow-up material):
  - `editorPreferences.ts` l.107 subscribes every `ChatMarkdown` to the whole primary server config. This is the pattern #59681 removed from `OpenInPicker`.
  - The `work-toggle` comparator in `MessagesTimeline.logic.ts` ignores Loom's `nativeIds`.
- **Lower-case phone label** (`PendingUserInputCard.tsx`). The card's age line is now upstream's lower-case "asked 3h ago" on a line of its own. This is cosmetic.

## Could not judge

Nothing in the table. The phone files were read, not run; the emulator is §8.1 row 6's. Runtime-only behaviour, such as the change view and the `.mdx` surfaces, is S4's to see live.

## Dispositions

| order | path | disposition | line and reason |
| ---: | --- | --- | --- |
| 1 | `apps/web/src/components/files/FilePreviewPanel.tsx` | OK with a note | Every Loom line present (90). DL-4053 made (one `type ReactNode`, l.74); DL-4033 made (`fileMarkdownBaseDir(cwd, relativePath)`, l.1562, argument order matches the helper). #59255's `settleFileReveal` (l.2238 to 2243) only clears `revealLine` when the reader picks Rendered, which Loom's `revealConsumed` and `scrollRefFor` already treat as no pending reveal. Note: #60004's kept Office documents short-circuit the preview chain (`isFolder || showsKeptDocument ? null`, l.2379), so a baseline-marked `.docx`/`.xlsx` now shows the document instead of Loom's whole-file change view (`LoomFileChangeSurface`, l.2426); the header's change actions still render. Office files in a Loom review are rare and their binary diff was never readable, so no fix asked |
| 2 | `apps/web/src/components/chat/OpenInPicker.tsx` | OK with a note | Known break made by the web lane (DL-4053): one `useAtomValue` import (l.1), and Loom's `remoteEditorSshHost` read is a selector (l.105 to 108), so #59681's perf fix holds. `primaryServerConfigAtom` is still written (`state/server.ts` l.84) |
| 3 | `apps/web/src/markdown/wordsHast.test.ts` | OK with a note | Known break (`changeRequest.repositoryUrl`, l.482) fixed by S2b after the merge (`git diff be24fd3e40b HEAD` shows the case on `{ provider, url, autolinks }`). Loom's reference-link case otherwise intact |
| 4 | `apps/mobile/src/features/threads/PendingUserInputCard.tsx` | OK with a note | Known break converged per DL-4027: Loom's line now renders upstream's `<RelativeTime sentence={askedAgo} />` (l.251 to 254), which refreshes itself. Note: upstream's `askedAgo` is lower case ("asked 3h ago"), written for mid-sentence use; on its own line the card now starts lower case where Loom's said "Asked 3h ago" / "Asked just now". Cosmetic |
| 5 | `apps/web/src/lib/composerContextRecords.test.ts` | OK with a note | Known break made by the web lane: the import re-pointed to `@t3tools/client-runtime/composer-editor/inline-context-references` (l.12), which exports `formatInlineContextReference` |
| 6 | `apps/web/src/components/chat/ChatComposer.tsx` | OK | Every name Loom's lines use is bound; `trigger.kind !== "thread"` (l.2869) type-checks with B.6's widened `ComposerTriggerKind`; `/handoff` and `/retro` selection (l.2690 to 2711) is a separate arm from upstream's `/fork`; meter and Compact props (l.5507 to 5529) feed `ComposerFooterPrimaryActions` |
| 7 | `apps/web/src/markdown/wordsHast.ts` | OK | `rehypeChatFilePaths` runs after sanitising (l.1760); the absolute-path skip (l.942) and reference linker (l.977 to 987) sit in upstream's `linkText`; the renderer cache key carries both Loom options (`ChatMarkdown.tsx` l.2500), so #60280's copy-on-write cannot serve a stale tree |
| 8 | `apps/web/src/index.css` | OK | Upstream's CSS this week is additive (scroll-area properties, glass utility, forced-colors, composer caret); every class and data attribute named in Loom's added rules is still referenced in web or terminal code |
| 9 | `apps/web/src/components/RightPanelTabs.tsx` | OK | Loom's surface titles, icons and "+" entries are cases in `surfaceTitle`/`SurfaceIcon` and entries in both action lists, untouched by #57122; shortcut letters stay unique (B T F D G P L M A S) |
| 10 | `apps/web/src/components/settings/SettingsPanels.tsx` | OK | Ruling held: Deploy row first in Maintenance → Updates (l.2618), Workstream auto-open after Keep awake (l.2719), both restore-defaults lists (l.598, l.766); `settings`, `updateSettings`, `scope` still bound as on `origin/main` |
| 11 | `apps/web/src/components/chat/MessagesTimeline.logic.ts` | OK with a note | Loom's row kinds and `nativeIds` intact; #61226's `isRowUnchanged` keeps Loom rows by reference. Note (not from the merge): the `work-toggle` comparison (l.3480 to 3493) ignores Loom's `nativeIds`, as it did on `origin/main`, so a collapsed group's context figure can lag its entries |
| 12 | `apps/web/src/components/GitActionsControl.tsx` | OK | Ruling held: wrapped base label in the Changes row (l.1817 to 1833), which #57973 leaves visible; worktree-bound branch sync (l.2303 to 2335) intact after #56520 |
| 13 | `packages/client-runtime/src/state/threadSearch.ts` | OK | Loom's search switches, short-word message search and result key intact; the lost `releaseThreadOpen` has no Loom user |
| 14 | `apps/web/src/components/chat/useComposerSend.ts` | OK | Rulings held: `/fork` (l.489) runs before Loom's `/handoff`/`/retro` intercept (l.957); DL-1725 (`recordPromptSent` has no caller); DT-67 (l.1794); tab pin (l.1317 to 1321) |
| 15 | `apps/web/src/themePalette.ts` | OK | Loom's reserved-id guard (l.546 to 550) still precedes the only `getEnvironmentThemes()` read; `isReservedThemeId` imported from its new home (l.32) |
| 16 | `packages/client-runtime/src/state/shellReducer.ts` | OK with a note | Loom's goal path and the goals hold intact. Read with `environmentShells.ts` (DL-4021): `grep -ci loom` gives 0 in `shell.ts` and 19 in `environmentShells.ts`; the item routing (l.615 to 634) is `origin/main` `shell.ts`'s, the skip-persist goals clause is at l.346 and `loom: true` leads `omission` (l.1211). Goal items now never reach `applyShellStreamEvent`, so Loom's branch there is unreachable but harmless |
| 17 | `apps/web/src/components/chat/useComposerMenuItems.ts` | OK | `!` rows (l.239 to 247), side-thread filter and `/handoff`/`/retro` items (l.362) intact; #55440's cached `items` not undone |
| 18 | `apps/web/src/hooks/useThreadActions.ts` | OK | Loom's `thread` option on archive intact; the lost `useAcknowledgeThreadWoke` has no reference |
| 19 | `packages/client-runtime/src/state/orchestrationV2Projection.ts` | OK | Loom's early return (l.436) precedes #61738's id index |
| 20 | `apps/web/src/components/chat/TimelineAssistantRows.tsx` | OK | `ProseFigure` and the query-thread Promote button sit outside #50561's speech-offset change |
| 21 | `apps/web/src/session-logic.ts` | OK | Consult-card branch (l.756 to 757) precedes #61226's reuse |
| 22 | `apps/web/src/components/ThreadNotificationCoordinator.tsx` | OK | Child-completion skip (l.189) and question header (l.219 to 220) run first in `present` after #58049; `state.raw` is still the full shell |
| 23 | `packages/client-runtime/src/state/assets.ts` | OK | Loom's `not-found` reason intact; the phone still builds its state through `assetUrlStateFromResult` (`apps/mobile/src/state/assets.ts` l.112) |
| 24 | `apps/web/src/lib/composerContextRecords.ts` | OK | The review-comment union accessors cover every upstream read of `diff`/`pullRequest`; the lost `environmentContextRecord` has no Loom importer |
| 25 | `apps/web/src/components/pullRequest/pullRequestList.logic.ts` | OK | One Loom line (Set lookup); six lost names have no Loom importer |
| 26 | `apps/web/src/components/settings/ArchivedThreadsPanel.tsx` | OK | Ruling held (DL-3522): `archiveRowsOf` (l.272 to 275), `data-archive-search` (l.500), `rows: projectThreads` (l.538) beside #55463, #61749 |
| 27 | `apps/web/src/markdown-links.ts` | OK with a note | Loom's code-span arms intact. Appendix C's `~/` check does not hold: the main arm hands upstream's `homeDirectory` on (l.129 to 134); only the extensionless `Makefile:12` arm (l.115) passes none, and it never sees a `~/` path |
| 28 | `packages/client-runtime/src/state/threadRequests.ts` | OK with a note | `blocking` intact. #57368 returns typed answers to the composer only for requests that Stop or expiry closed (`unansweredRequestIds`); a non-blocking Loom question stays `pending`, so nothing is pushed back while it is open, and one the server later cancels gives its typed answer back, which is the wanted outcome |
| 29 | `apps/web/src/components/files/projectFilesQueryState.ts` | OK with a note | Ruling held: `.mdx` reads at 8 MB (l.86 to 91). The two `m` type errors (Loom's absolute-file and directory hooks used the module-level `m` upstream removed) were compile-only and are fixed by S2b with `useMessages()` (`b0c1929c934`) |
| 30 | `apps/web/src/components/chat/ThreadRelationshipsControl.tsx` | OK | DL-2412: a workstream child navigates (l.1007), unchanged beside four `perf` commits elsewhere |
| 31 | `apps/web/src/contextMenuFallback.ts` | OK | Goal submenu icon intact |
| 32 | `apps/web/src/hooks/useActiveCopyReferenceTarget.ts` | OK | DL-3520: `hostedAppUrl: shareOrigin()` (l.167, l.265); no new `configuredHostedAppUrl()` caller in copy paths |
| 33 | `apps/web/test/fakeEnvironment.ts` | OK | DL-3176 handler and `remoteEditorSshHost` field intact |
| 34 | `packages/client-runtime/src/state/server.test.ts` | OK | Loom's config field beside #57524 |
| 35 | `apps/web/src/components/ui/toast.tsx` | OK | Dismiss-all intact; still reads `toasts` and `useThreadRouteTarget()` |
| 36 | `apps/web/src/components/files/FilePreviewPanel.browser.test.tsx` | OK | Loom's remembered-scroll case intact |
| 37 | `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` | OK | `.mdx` document view, 8 MB read and refresh intact; #57992's `..` handling runs first |
| 38 | `apps/web/src/composerDraftStore.test.ts` | OK | Two Loom cases intact |
| 39 | `apps/web/src/components/settings/settingsSearch.ts` | OK | Deploy and context-meter rows intact with distinct ids |
| 40 | `apps/web/src/components/ChatView.browser.test.tsx` | OK | Scoped selector still matches `data-right-panel-tabbar` (`RightPanelTabs.tsx` l.1808) |
| 41 | `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` | OK | Workstream entry hook called before any return |
| 42 | `apps/web/src/components/composerContextPresentation.tsx` | OK | Union narrowing on every upstream `pullRequest`/`diff` read |
| 43 | `apps/web/src/components/preview/PreviewView.tsx` | OK | Per-tab pick intact; no stale `pickActiveRef` |
| 44 | `apps/web/src/components/chat/TimelineWorkGroupRows.tsx` | OK | Context-viz figure and row re-measure intact |
| 45 | `apps/web/src/components/chat/ThreadNow.tsx` | DEFECT (fixed) | l.131 to 133: Loom's sync-error diagnostic rendered `{syncError}`. Upstream changed `useThreadError` (`state/entities.ts` l.321) from `string | null` to `ThreadSyncError | null`, a `Schema.TaggedError`; Effect errors are iterable, so it still type-checks as `Iterable<ReactNode>`, and React then throws on the object child. `setStreamError` sets that atom on every delta resync and defect back-off (`environmentThreads.ts` l.581, l.1738, l.1751), so a hiccup in a thread's live stream while the sync line shows would take the chat view to its error boundary. Notified to S2b; fixed in `44f1e091ec5` with upstream's `threadErrorText(syncError, m)` |
| 46 | `apps/web/src/components/chat/ChatMarkdownMedia.tsx` | OK | `maxWidthCap`/`uncapWidth` intact beside #60439 |
| 47 | `apps/web/src/keybindings.test.ts` | OK | Loom's tab-command case intact |
| 48 | `apps/web/src/components/CommandPalette.logic.ts` | OK | `isListedThread` filter and widened match type intact |
| 49 | `apps/web/src/components/chat/ComposerPendingUserInputPanel.navigation.browser.test.tsx` | OK | Loom's mock and `blocking` field intact |
| 50 | `apps/web/src/components/settings/KeybindingsSettings.logic.ts` | OK | Loom's tab and dismiss-all labels intact |
| 51 | `apps/web/src/components/pullRequest/PullRequestDetailPanel.tsx` | OK | Union guard intact |
| 52 | `apps/web/src/components/chat/ChatHeader.tsx` | OK | Query, review and meter chips intact; `readRouteThread` wired |
| 53 | `apps/web/src/components/chat/useThreadLifecycle.tsx` | OK | DL-3519's condition intact (l.534) |
| 54 | `apps/web/src/routes/__root.tsx` | OK | Three hosts and the `/preview` gate intact |
| 55 | `apps/web/vite.config.ts` | OK | `.mdx` worker alias and document-viewer input intact; upstream's input list is still the two pages Loom names |
| 56 | `apps/mobile/src/components/ui/AppSymbol.android.tsx` | OK | `tray` icon intact |
| 57 | `apps/web/src/hooks/useThreadActionMenu.test.ts` | OK | Loom's mocks intact |
| 58 | `apps/web/src/editorPreferences.ts` | OK with a note | Loom's client-launched editor intact. Note (not from the merge): `useOpenInPreferredEditor` reads the whole primary server config (l.107) and runs in every `ChatMarkdown` (l.982), the subscription #59681 removed from `OpenInPicker`; a selector, as l.105 of `OpenInPicker.tsx` now does, would converge. Follow-up, not merge work |
| 59 | `apps/web/src/components/usage/UsagePage.tsx` | OK | `TopThreadSpend` reads `window` and `selectedEnvironmentIds`, both still local bindings (l.222, l.225) |
| 60 | `apps/web/src/composer-logic.test.ts` | OK | `!` trigger case intact |
| 61 | `apps/web/src/shortcuts/commandPaletteCommands.ts` | OK | Dismiss-all command intact |
| 62 | `apps/web/src/components/promptLinks/copyPromptLink.ts` | OK | `shareOrigin()` intact |
| 63 | `apps/web/src/components/chat/compaction.logic.ts` | OK | Export intact |
| 64 | `apps/web/src/components/files/filePreviewMode.ts` | OK | `isMdxPreviewFile` intact |
| 65 | `apps/web/src/editorPreferences.test.ts` | OK | Loom's mocks intact |
| 66 | `apps/web/src/composerDraftStore.ts` | OK | Union cast intact |
| 67 | `apps/web/src/components/settings/ProviderSettingsPanel.tsx` | OK | Allow-list whole-map patch intact |
| 68 | `apps/web/src/state/queries.ts` | OK | Short-word search and result key intact |
| 69 | `apps/web/src/components/settings/ProviderModelsSection.tsx` | OK | Allow-list mode intact |
| 70 | `apps/web/src/reviewCommentContext.test.ts` | OK with a note | Loom's `kind` fields intact. Upstream's new case (l.85) lacked Loom's required `kind`; test-only type error, fixed by S2b after the merge |
| 71 | `apps/web/src/components/chat/TimelineWorkEntryRow.tsx` | OK | Context-viz figure intact |
| 72 | `apps/mobile/app.config.ts` | OK | Build stamp and installer permission intact |
| 73 | `packages/client-runtime/src/workspaceBasenameLookup.ts` | OK | Export intact |
| 74 | `apps/web/src/components/pullRequest/pullRequestDetail.logic.test.ts` | OK | `kind` fields intact |
| 75 | `apps/mobile/src/state/thread-task-permissions.test.ts` | OK with a note | Loom's `blocking` fields intact. Upstream's new case (l.767) lacked `blocking`; test-only type error, fixed by S2b after the merge |
| 76 | `apps/web/src/components/chat/timelineMinimapItems.ts` | OK | Human-prompt filter intact; `createdBy` still on `ChatMessage` with `agent` an actor value |
| 77 | `apps/mobile/src/Stack.tsx` | OK | Workstream screens intact |
| 78 | `apps/web/src/components/chat/ComposerFooterControls.tsx` | OK | Meter props intact |
| 79 | `apps/web/src/components/ChatMarkdown.permissions.browser.test.tsx` | OK | Click-time verify hook intact |
| 80 | `apps/web/src/components/ChatView.logic.test.ts` | OK | `kind` field intact |
| 81 | `apps/web/src/components/RightPanelTabs.browser.test.tsx` | OK | `absolutePath` fields intact |
| 82 | `apps/web/src/components/chat/UserMessageContextChips.tsx` | OK | Document-link open and promoted link intact |
| 83 | `apps/web/src/components/chat/ModelPickerContent.tsx` | OK | DL-180 excluded models intact |
| 84 | `apps/web/src/components/usage/UsageLimitsPooled.tsx` | OK | Hub login notices intact |
| 85 | `apps/mobile/src/features/files/ZipArchiveView.tsx` | OK | Source toggle intact |
| 86 | `apps/web/src/components/chat/UserMessageReviewCommentCard.tsx` | OK | Promoted link intact |
| 87 | `packages/client-runtime/src/state/threadSearch.test.ts` | OK | Loom's match fields intact |
| 88 | `apps/mobile/src/features/review/reviewCommentSelection.ts` | OK | `mdxAnchor` skip intact |
| 89 | `apps/web/src/components/pullRequest/PullRequestCodeTab.tsx` | OK | Word diffs, in step with `DiffWorkerPoolProvider.tsx` l.75 |
| 90 | `apps/web/src/keybindings.ts` | OK | Tab helpers intact |
| 91 | `apps/web/src/diffPanelStore.ts` | OK | V5 migration intact; `partialize` writes the four fields it returns |
| 92 | `apps/mobile/src/state/queries.ts` | OK | Short-word search and result key intact |
| 93 | `packages/client-runtime/src/state/threadRequests.test.ts` | OK | `blocking` field intact |
| 94 | `apps/web/src/components/settings/ProviderInstanceCard.tsx` | OK | Allow-list props intact |
| 95 | `apps/mobile/src/features/files/filePath.ts` | OK | `.mdx` helpers intact |
| 96 | `apps/web/src/components/ThreadStatusIndicators.tsx` | OK | Export intact |
| 97 | `apps/web/src/components/chat/MarkdownFileLink.tsx` | OK | Click-time verify, in the memo comparator too |
| 98 | `apps/web/src/components/chat/ComposerPendingUserInputPanel.browser.test.tsx` | OK | `blocking` field intact |
| 99 | `apps/mobile/src/features/threads/ThreadHeader.tsx` | OK | Workstream action and breadcrumb intact beside #57428 |
| 100 | `apps/web/src/hooks/usePreviewPanelInlineSize.ts` | OK | Export intact (DL-4034) |
| 101 | `apps/web/src/components/ui/sidebar.tsx` | OK | Visible scrollbars and visibility hook intact |
| 102 | `packages/client-runtime/src/state/projectCommands.ts` | OK | Absolute read, listing and locate atoms intact |
| 103 | `apps/web/src/components/chat/ComposerCommandMenu.tsx` | OK | `thread` listbox label intact |
| 104 | `packages/client-runtime/src/connection/presentation.ts` | OK | Sign-in-required presentation intact; `ConnectionBlockedError` with `authentication` still raised |
| 105 | `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` | OK | Deploy row intact |
| 106 | `apps/web/src/components/sidebar/SidebarChrome.tsx` | OK | `SubscriptionMeter` above the utility row |
| 107 | `apps/web/src/components/chat/SkillInlineText.tsx` | OK | `pre` stays literal |
| 108 | `apps/mobile/src/features/files/AttachmentFileScreen.tsx` | OK | Source toggle intact |
| 109 | `apps/web/src/components/settings/ProviderModelsSection.browser.test.tsx` | OK | Allow-list props intact |
| 110 | `apps/web/src/components/settings/settingsSearch.test.ts` | OK | Context-meter case intact |
| 111 | `apps/mobile/src/features/threads/useThreadListSearchMatches.ts` | OK | `loomScope` and search `key` intact |
| 112 | `apps/mobile/src/features/home/HomeRouteScreen.tsx` | OK | Select by id intact |
| 113 | `apps/web/src/components/settings/ProviderSettingsPanel.environment.browser.test.tsx` | OK | Pi slot case intact |
| 114 | `apps/mobile/vite.config.ts` | OK | Loom's two test files listed |
| 115 | `packages/client-runtime/src/rpc/client.ts` | OK | Deploy and phone-update subscription tags intact |
| 116 | `apps/web/src/components/CommandPalette.composition.browser.test.tsx` | OK | `key: query` intact |
| 117 | `apps/mobile/src/state/queries.debounce.test.tsx` | OK | Loom's match fields intact |
| 118 | `packages/client-runtime/src/state/models.ts` | OK | A Loom child keeps its title |
| 119 | `apps/web/src/components/chat/useComposerContextImport.browser.test.tsx` | OK | `blocking` field intact |
| 120 | `apps/web/src/pendingUserInput.test.ts` | OK | `kind` field intact |
| 121 | `apps/web/src/reopenClosedView.ts` | OK | `dir` reopen intact |
