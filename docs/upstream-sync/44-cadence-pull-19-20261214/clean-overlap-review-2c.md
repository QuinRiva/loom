Status: complete
# Gate 2c: clean-overlap review, client side (cadence pull 19)
Reviewer 2c, thread `thread:mcp:f76c69e9-788b-414d-b9b0-117a079863d8:workstream-scaffold:2d1f821f-36b8-410e-a64c-eb6332863723:3`. The 105 client-side files of Appendix C's Gate 2c table ([`c-silent-overlap.md`](c-silent-overlap.md)): files both Loom and upstream changed this week that git merged with no conflict marker.

**Result: no DEFECT.** 91 OK, 14 OK with a note, 0 DEFECT. One stale test that the runbook already gives to S2b is still in the merge commit (row 9); it is not new, and S2b's uncommitted working tree already deletes it.

## Method

Doc 29's method, against the merge commit `702bc22d063` (parents `7101b4d71c6`, Loom, and `349fb6fb16e`, upstream), read with `git show`/`git diff` at that commit, never the working tree:

- for each file, what Loom carries on top of upstream (`git diff 702bc22d063^2 702bc22d063`) and what upstream's side did to Loom's file (`git diff 702bc22d063^1 702bc22d063`), read side by side;
- each Loom hunk checked against the upstream code it calls or sits in, and each upstream change near a Loom line checked for a Loom reader;
- for code upstream moved into new files this week (the copy-link hook, the Subagents panel, the archive page, the thread menu), a grep that the Loom caller or the Loom line still has a live reader;
- the files that carry a standing ruling checked against §8.2 and [`e-rulings-coverage.md`](e-rulings-coverage.md);
- S2b's commits after the merge (`8e948ebbe8f`) checked for the same paths: it touched `apps/web/src/diffPanelStore.ts` (comments only) and `apps/web/vite.config.ts` (the suppression rewrite), both noted below.

Read-only: no build, suite or dev server. Type errors are `vp run check`'s; this review looks for what compiles and is wrong.

## Appendix C's known breaks for 2c, at the merge

Every row of Appendix C's "For 2c" table is already fixed in the merge commit by the web lane, so none is open for S2b:

| Break | State at `702bc22d063` |
| --- | --- |
| `useAvailableSettingsSearchItems.ts` double `useAtomValue` import | one import (l.1) |
| `composerContextPresentation.tsx` `fenceLanguage` on the union | line arm only (l.454) |
| `UserMessageReviewCommentCard.tsx` union type, lost `queryThreadId` link | typed `LineReviewCommentContext`, `PromotedFromQuery` restored (l.25 to 60) |
| `OptionRadio` gone | local copy in `OpenQuestionsRail.tsx` (l.425) |
| `fileLinkChip`'s fifth argument | `verifiedFileChips.tsx` passes `linkLabel` (l.48 to 182) |
| copy hook and palette on the hosted origin | `shareOrigin()` at `useActiveCopyReferenceTarget.ts` l.166, l.264 and `CommandPalette.tsx` l.641; `configuredHostedAppUrl` left only in `hostedPairing.ts`, `ChatMarkdown.tsx`, `loom/shareOrigin.ts` |
| `selectThreadDiffPanelSelection(state, …)` | `useLoomChangeMarks.ts` l.141 |
| `DiffPanel.tsx` `routeThreadRef` | `routedThreadRef` / `threadRef` per B.7 |
| `relocateDiffReviewComment`, `AnnotatableCodeView.tsx` on the union | line-typed, with the `kind !== "line"` skip |
| `diffPanelStore.ts` `defaultScope` | in the persisted shape and both migration arms |
| `chatPathScan.ts` `trimClosingDelimiters` arity | two arguments |
| `FileMarkdownPreview.tsx` missing import | `documentBaseDir` |
| `DiffPanel.browser.test.tsx` required `threadRef` | passed |
| `TimelineV2EventRow.tsx` deleted `.logic` import | gone |
| `openSideThread` guard (DL-3519) | `lib/sideChatPane.ts` l.89 |

## Every file

| order | risk | path | disposition | note |
| ---: | --- | --- | --- | --- |
| 1 | D | `apps/web/src/components/composerContextPresentation.tsx` | OK with a note | Known break (Appendix C, TS2339 on `comment.fenceLanguage`) fixed at the merge by the web lane: `fenceLanguage` is read only on the `line` arm (l.454). Upstream's new File excerpt chip (`isFileQuoteReviewComment`, l.357) cannot claim a Loom document answer or review choice: those carry `sectionId` `file:<path>` when unanchored but never empty text (`questionAnswers.ts` l.85 to 92, `reviewChoices.ts` l.80 to 88), and the test is empty text. |
| 2 | D | `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` | OK with a note | Known break (`useAtomValue` imported twice) fixed at the merge: one import at l.1, Loom's deploy row reads it (l.10, l.86). `canDeployLoom` still reaches `filterAvailableSettingsSearchItems` (row 29). D21 (Tools gate) follows upstream's new gate, as §8.2 rules. |
| 3 | H | `apps/mobile/src/features/threads/ThreadFeed.tsx` | OK with a note | Loom's control cards, sender labels and channel tint sit in front of upstream's new user-message file quotes (#52099) and inline subagent groups (#54172). Loom's relative-path lookup runs before upstream's link body, now split into `openMarkdownLink`; it only claims `kind: "file"` presentations (`messageFileLinks.loom.ts` l.31 to 32), so upstream's new device-loopback, thread-link and workflow-run branches still get their links. Phone only: Carl's phone pass should tap a relative file link and a localhost link in a reply. |
| 4 | H | `apps/mobile/src/features/home/HomeScreen.tsx` | OK with a note | Search switches, sub-thread rows and shell-less hits are appended to upstream's list, now with collapsible groups (#54214) and the Android scroll anchor (#50700), whose `listMounted` reads Loom's combined list (so a search with only shell-less hits keeps the list mounted, which is right). `selectThread` still jumps to the matched message through `openThreadSearchTarget`, which calls `requestThreadMessageJump` (`useFilteredThreadSearch.loom.ts` l.116 to 121). Phone check: a search hit inside a collapsed group (Labs, off by default) shows no sub-rows, as upstream hides its row. |
| 5 | H | `apps/web/src/index.css` | OK with a note | Loom's bleed, scanned-path and MDX blocks are untouched by upstream's changes. Upstream now scopes every `::highlight` rule under a marker its feature sets (#50489); no Loom code registers a highlight (`git grep CSS.highlights` finds only upstream's thread find, file find, read aloud and citations), so nothing Loom paints loses its style. |
| 6 | H | `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` | OK with a note | Upstream's quote-selected-lines bar (#52099) needs source mode (`canQuoteLines`, l.889 to 894) and Loom opens Markdown rendered (`defaultViewMode`, l.235), so on the phone a Markdown file can be quoted only after View source; an `.mdx` likewise (its rendered view is `MdxDocumentView`). Product note for the recap, no code; Carl's phone pass. |
| 7 | H | `apps/web/src/components/chat/MessagesTimeline.logic.ts` | OK | `loom-handoff`/`loom-promotion` rows and their reference-equality case precede #54172's `agents` comparison; `nativeIds` is required on the one `work-toggle` construction site (l.2578). |
| 8 | H | `apps/web/src/components/Sidebar.logic.ts` | OK | `sidebarTopLevelThreads` and the agent-started accessibility label beside #51000 and #51877, as Appendix C read. |
| 9 | H | `apps/web/src/components/files/FilePreviewPanel.browser.test.tsx` | OK with a note | Not new, but still standing: Loom's "reloads an open image when workspace files refresh" (l.876 to 905) and its `useWorkspaceMutationRefresh` import (l.197) test `RevisionImage`, which the merge deleted (DL-3524, `FilePreviewPanel.tsx` now renders upstream's `PreviewImage`, l.311, and nothing in it calls `useWorkspaceMutationRefresh`). The test will fail. B.7's "Left for S2" and DL-3524 give the deletion to S2b; not in `8e948ebbe8f`, but the deletion (34 lines, the case and the import) is in S2b's uncommitted working tree as this review closes. |
| 10 | H | `apps/mobile/src/features/threads/ThreadNavigationSidebar.tsx` | OK with a note | Same shape as `HomeScreen.tsx` (row 4) on the iPad and tablet sidebar; `handleSelectThread` keeps upstream's search-history remember and opens what the excerpt names. |
| 11 | H | `apps/web/src/components/chat/TimelineWorkGroupRows.tsx` | OK | `syncRowLayout()` still runs after upstream's rewritten `updateLayout` in the same resize callback; the context-viz figure rides on the only `WorkGroupHeader` (l.790). |
| 12 | H | `apps/web/src/reviewCommentContext.test.ts` | OK | Test: `kind: "line"` on upstream's fixture and the union guard on two assertions. |
| 13 | H | `apps/web/src/components/chat/useComposerSend.ts` | OK | Rulings intact: `/handoff` and `/retro` intercept l.907 to 946, before dispatch; DT-67 title keep l.1736; DL-1725 (R56) no `recordPromptSent` call anywhere in the send path (l.1826). Tab pin l.1263. #54929's worktree-setup change does not touch them. |
| 14 | H | `packages/client-runtime/src/state/shell.ts` | OK with a note | DL-3230 (D20) intact at l.332 and R100's `loom: true` omission at l.1198. Upstream's reconnect row reuse (#49808) returns `{ ...next, threads }` (`shellReducer.ts` l.43), so the snapshot's `goals` survive it. |
| 15 | H | `apps/web/src/hooks/useThreadActionMenu.test.ts` | OK | Test mocks for the goal submenu; the hook still imports all three mocked modules (`useThreadActionMenu.ts` l.58 to 60). |
| 16 | H | `apps/web/src/components/ThreadNotificationCoordinator.tsx` | OK | Child-completion suppression runs before #51172's project-scope filter and the question header before #49694's pop-out return, as Appendix C read. |
| 17 | H | `apps/web/src/lib/composerContextRecords.test.ts` | OK | Test: `kind: "line"` on fixtures and Loom's mdx-anchor wire cases. |
| 18 | H | `apps/web/src/components/ThreadStatusIndicators.tsx` | OK | Only `export` on `ThreadStatusLabel` for `loom/ThreadTabsStrip.tsx`. |
| 19 | H | `apps/web/src/components/GitActionsControl.tsx` | OK | R81 (#627 wrapped base label) intact at l.1776 to 1792 beside #51233's totals group; worktree-bound branch sync unchanged. |
| 20 | H | `apps/web/src/components/settings/SettingsSidebarNav.tsx` | OK | `focusArchiveSearch` finds upstream's archive input, which the web lane marked `data-archive-search` (`ArchivedThreadsPanel.tsx` l.495). |
| 21 | H | `apps/web/src/components/chat/ThreadRelationshipsControl.tsx` | OK | R60 (DL-2413) intact at l.972; `ThreadRelationshipsPanel` is still rendered (`ThreadDetailsPanel.tsx` l.307). The Subagents panel's own rows go through `openSideThread`, whose DL-3519 guard is in the merge (`lib/sideChatPane.ts` l.89). |
| 22 | H | `apps/web/src/components/chat/ThreadWorkspaceDialog.tsx` | OK | DL-3252's refusal (no Continue without project on a workstream root's warning) intact at l.43 to 80, beside #52815's Escape handling and the new dialog window. |
| 23 | H | `apps/web/test/fakeEnvironment.ts` | OK | D19 intact: the fake environment answers `loom.threadShell` (l.462); `remoteEditorSshHost: null` on the config. |
| 24 | H | `apps/web/src/appInit.tsx` | OK | `startPageThreadLinkOrigin()` beside #51939's pop-out services. |
| 25 | H | `apps/web/src/session-logic.ts` | OK | Consult items stay standalone (l.789 to 790) beside #55005. |
| 26 | H | `apps/web/src/components/files/projectFilesQueryState.ts` | OK | The `.mdx` 8 MB read (l.25, l.86 to 90) and the absolute-path queries intact; #52583 only reorders `confirmProjectFileQueryData`. |
| 27 | M | `apps/web/src/markdown/wordsHast.ts` | OK | Loom's reference links and prose path scan; the scan still runs last, after sanitising, in the same order as at `HEAD`. |
| 28 | M | `apps/web/src/rightPanelStore.test.ts` | OK | Test: Loom's storage-version-17, graph-tab, directory-reveal and absolute-file cases. |
| 29 | M | `apps/web/src/components/settings/settingsSearch.ts` | OK | Deploy and Context meter rows; the deploy row is still filtered by `canDeployLoom`; `/settings/maintenance` is in the route tree. |
| 30 | M | `apps/web/src/components/settings/SettingsPanels.tsx` | OK | Workstream auto-open rows and restore defaults, deploy rows, beside #53066. |
| 31 | M | `apps/web/src/components/pullRequest/pullRequestDetail.logic.ts` | OK | `kind: "line"` on every PR context Loom's side builds; the narrowing guard on `isPlainPullRequestContext`. |
| 32 | M | `packages/client-runtime/package.json` | OK | All 221 export targets exist at the merge and the JSON has no duplicate key (checked). |
| 33 | M | `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` | OK | `useWorkstreamEntry` and the header's `workstream` prop beside #55062. |
| 34 | M | `apps/web/src/markdown/wordsHast.test.ts` | OK | Test: Loom's reference-link case. |
| 35 | M | `apps/web/src/hooks/useThreadActions.ts` | OK | `archiveThread`'s shell-less fallback beside #52003's archived-delete prompt. |
| 36 | M | `apps/web/src/components/ui/toast.tsx` | OK | Dismiss-all footer and `dismissAllToasts` inside upstream's per-window toast portal (#51939). |
| 37 | M | `apps/web/src/diffPanelStore.ts` | OK with a note | Known break (`defaultScope` missing from Loom's persisted shape) fixed at the merge (l.272 to 294); `8e948ebbe8f` only drops PR numbers from the comments. Carl's saved v5 state is at the current version, so `migrate` does not run and the missing `defaultScope` takes the initial `"branch"`. |
| 38 | M | `apps/mobile/src/features/threads/ThreadDetailScreen.tsx` | OK | `useDispatchJump` beside #50919. |
| 39 | M | `apps/web/src/components/chat/TimelineWorkEntryRow.tsx` | OK | Context-viz `RowFigure`. |
| 40 | M | `apps/web/src/routes/_chat.index.tsx` | OK | Thread tabs strip on the index's no-projects and error states, beside #54910. |
| 41 | M | `packages/client-runtime/src/state/assets.ts` | OK with a note | Loom's `"not-found"` failure reason beside #54991's `isAssetUrlRefused`, which treats any failure while connected as refused, so a wrong-path image is dropped rather than kept; that is the intended reading of not-found. |
| 42 | M | `apps/web/src/components/CommandPalette.logic.ts` | OK | `isListedThread` filter and the widened content match beside #55120's cached subjects. |
| 43 | M | `apps/web/src/components/chat/useComposerMenuItems.ts` | OK | `!` thread matches and `/handoff`/`/retro` items intact, as B.6 read. |
| 44 | M | `apps/web/src/components/ChatMarkdown.permissions.browser.test.tsx` | OK | Test: click-time stat stub. |
| 45 | M | `apps/web/vite.config.ts` | OK with a note | The `.mdx` worker alias and the document-viewer page input beside #51722's desktop frontend plugin. Its file-wide `@effect-diagnostics` line was rewritten to oxlint syntax by S2b in `8e948ebbe8f` (DL-3509). |
| 46 | M | `apps/web/src/components/sidebar/SidebarChrome.tsx` | OK | `SubscriptionMeter` above the utility row, beside #54291's MCP-failure dot. |
| 47 | M | `apps/web/src/keybindings.ts` | OK with a note | Loom's tab helpers. Upstream's bracket-key ranking (#53429) now also decides Loom's default `mod+alt+[`/`]` tab keys; with no Shift and no typed symbol the ranking falls back to the old order, as for upstream's own `ctrl+alt+[`. S4 can press tab previous/next once to confirm. |
| 48 | M | `apps/web/src/components/ThreadRouteView.tsx` | OK | Tabs strip, tab sync and the archived-root wait beside #49694. |
| 49 | M | `apps/web/src/components/chat/MarkdownCodeBlock.tsx` | OK | In-fence path decoration beside #52890. |
| 50 | M | `apps/web/src/editorPreferences.ts` | OK | Client-launched SSH editor beside #52094. |
| 51 | M | `apps/web/src/components/chat/compaction.logic.ts` | OK | Only `export`. |
| 52 | M | `packages/client-runtime/src/providerClients.ts` | OK | pi first in the client list. |
| 53 | L | `apps/desktop/src/preview/Manager.test.ts` | OK with a note | Upstream verbatim at the merge: B.10's optional edit was made (Loom's duplicate same-document test removed in favour of upstream's #50615 test). |
| 54 | L | `apps/web/src/components/chat/ChatMarkdownMedia.tsx` | OK | `maxWidthCap`/`uncapWidth`; the one other caller passes two arguments (`ChatMarkdown.tsx` l.1989). |
| 55 | L | `apps/web/src/composerDraftStore.ts` | OK | The readonly-anchor cast. |
| 56 | L | `apps/web/src/components/pullRequest/pullRequestDetail.logic.test.ts` | OK | Test: `kind: "line"`. |
| 57 | L | `apps/web/src/components/settings/ProviderInstanceCard.tsx` | OK | Allow-list props passed through. |
| 58 | L | `apps/web/src/keybindings.test.ts` | OK | Test: tab command family. |
| 59 | L | `apps/web/src/components/settings/ProviderSettingsPanel.tsx` | OK | Allow-list fields written through the whole-map patch; the retired failover panel's note. |
| 60 | L | `apps/mobile/src/features/review/reviewCommentSelection.ts` | OK | Document answers stay out of diff comments; upstream's file-quote split (`splitUserMessageFileQuotes`, `client-runtime/src/userMessage.ts` l.55) requires empty text, which a Loom answer never has. |
| 61 | L | `apps/web/src/components/chat/useComposerContextImport.browser.test.tsx` | OK | Test: `blocking` field. |
| 62 | L | `apps/mobile/src/Stack.tsx` | OK | Workstream screen and node sheet routes beside #55062 and #53908. |
| 63 | L | `apps/web/src/composerDraftStore.test.ts` | OK | Test: DL-1720 case and the union field. |
| 64 | L | `apps/web/src/components/settings/ProviderModelsSection.tsx` | OK | Allow-list curation beside #54795's right-to-left names. |
| 65 | L | `apps/mobile/src/state/thread-task-permissions.test.ts` | OK | Test: `blocking` field. |
| 66 | L | `apps/web/src/components/chat/ModelPickerContent.tsx` | OK | DL-180 intact: excluded models rank last in search, which returns before the outside-search filter (l.715 to 732); `modelSelection.ts` still sets `excluded` (l.149). |
| 67 | L | `packages/client-runtime/src/state/wireEfficiency.test.ts` | OK | Test: `remoteEditorSshHost` fixture. |
| 68 | L | `apps/web/src/components/pullRequest/PullRequestDetailPanel.tsx` | OK | Union guard on the PR reference check. |
| 69 | L | `apps/web/src/components/chat/usePendingThreadRequests.ts` | OK | Loom questions split to the rail; #52134's voice-input guard applies to upstream's composer panel only. |
| 70 | L | `apps/web/src/components/pullRequest/PullRequestCodeTab.tsx` | OK | Word highlighting kept in step with the worker pool (row 104). |
| 71 | L | `apps/web/src/markdown-links.ts` | OK | Loom's path gate beside #50954's `normalizeMarkdownLinkHrefKey`. |
| 72 | L | `apps/web/src/components/RightPanelTabs.browser.test.tsx` | OK | Test: `absolutePath` field. |
| 73 | L | `apps/web/src/components/chat/ComposerFooterControls.tsx` | OK | Context meter before upstream's primary actions (#53995). |
| 74 | L | `packages/client-runtime/src/state/models.ts` | OK | A Loom child keeps its manual title. |
| 75 | L | `apps/web/src/components/settings/KeybindingsSettings.logic.ts` | OK | Tab and dismiss-all labels. |
| 76 | L | `apps/web/src/composer-logic.test.ts` | OK | Test: `!` trigger case. |
| 77 | L | `apps/web/src/components/CommandPalette.composition.browser.test.tsx` | OK | Test mock field. |
| 78 | L | `apps/web/src/components/settings/ProviderSettingsPanel.environment.browser.test.tsx` | OK | Test: Pi slot shown by default. |
| 79 | L | `packages/client-runtime/src/state/threadSearch.test.ts` | OK | Test: widened match and the titles-only key. |
| 80 | L | `apps/web/src/themePalette.ts` | OK | Reserved theme ids skip the server config, beside #54839. |
| 81 | L | `apps/web/src/components/chat/OpenInPicker.tsx` | OK | Client-launched editor short-circuit. |
| 82 | L | `apps/mobile/src/lib/filePreview.test.ts` | OK | Test mocks for ThreadFeed's Loom imports. |
| 83 | L | `apps/web/src/components/chat/composerFocusRedirect.ts` | OK | `data-loom-keys` beside #51939. |
| 84 | L | `packages/client-runtime/src/state/shellReducer.ts` | OK | Goal items ungated; goals carried across a goal-less snapshot. |
| 85 | L | `apps/web/src/components/chat/ComposerPendingUserInputPanel.browser.test.tsx` | OK | Test: `blocking` field. |
| 86 | L | `apps/mobile/src/features/usage/usageProviders.ts` | OK | pi first; #54133's mix colours read the same records. |
| 87 | L | `packages/client-runtime/src/state/archivedThreads.ts` | OK | Only `export`. |
| 88 | L | `apps/mobile/app.config.ts` | OK | Build stamp and the install permission; #50467's camera text arrives through the `expo-camera` plugin, so Loom's `permissions` spread replaces nothing. |
| 89 | L | `apps/web/src/shortcuts/commandPaletteCommands.ts` | OK | `notifications.dismissAll` command. |
| 90 | L | `apps/web/src/components/chat/ComposerCommandMenu.tsx` | OK | `thread` listbox label. |
| 91 | L | `apps/web/src/components/chat/TimelineAssistantRows.tsx` | OK | Context-viz figure and the query-thread Promote button beside #53138. |
| 92 | L | `apps/mobile/src/components/ui/AppSymbol.android.tsx` | OK | `tray` icon. |
| 93 | L | `packages/client-runtime/src/rpc/client.ts` | OK | Loom subscription tags beside #55140. |
| 94 | L | `packages/client-runtime/src/state/projectCommands.ts` | OK | Absolute read, list and locate atoms beside #52583. |
| 95 | L | `apps/web/src/contextMenuFallback.ts` | OK | `target` icon. |
| 96 | L | `apps/web/src/editorPreferences.test.ts` | OK | Test mocks. |
| 97 | L | `apps/web/src/components/ReopenClosedViewShortcut.browser.test.tsx` | OK | Test: reveal fields. |
| 98 | L | `apps/mobile/src/features/home/HomeRouteScreen.tsx` | OK | Select by id. |
| 99 | L | `apps/mobile/src/state/asset-url-state.ts` | OK | `"not-found"` reason; mapped through in the `connected` case. |
| 100 | L | `apps/web/src/hooks/usePreviewPanelInlineSize.ts` | OK | Only `export`. |
| 101 | L | `apps/web/src/components/ui/sidebar.tsx` | OK | Visible sidebar scrollbars beside #53922. |
| 102 | L | `apps/mobile/src/features/keyboard/commandPaletteItems.ts` | OK | `archived` and `subThreadRow` are still set and read (`commandPaletteSubThreads.loom.ts` l.41, `CommandPalette.tsx` l.221, l.751). |
| 103 | L | `packages/client-runtime/src/workspaceBasenameLookup.ts` | OK | Only `export`. |
| 104 | L | `apps/web/src/components/DiffWorkerPoolProvider.tsx` | OK | Pool word-highlight options beside #53262. |
| 105 | L | `apps/web/src/components/pullRequest/pullRequestList.logic.ts` | OK | Set lookup; #54265's change is elsewhere in the file. |

## For S2b

No DEFECT to fix. One reminder: row 9, commit the deletion (already in the working tree) of Loom's "reloads an open image when workspace files refresh" case and its `useWorkspaceMutationRefresh` import from `apps/web/src/components/files/FilePreviewPanel.browser.test.tsx` (B.7 "Left for S2", DL-3524). It tests the deleted `RevisionImage` and fails as merged.

## For S4 and Carl's phone pass

Things reading cannot settle, all low risk:

- **Phone, Markdown quoting** (row 6): open a `.md` file, tap View source, select lines and Quote. Expect the bar only in source view.
- **Phone, links in a reply** (row 3): tap a relative file link that is not at the workspace root (Loom's lookup, then upstream's wider search) and a `localhost` link (upstream's on-device preview).
- **Phone, search in a collapsed thread group** (rows 4 and 10): only if Labs → Thread groups is on, which it is not on the cockpit.
- **Web, tab keys** (row 47): press the tab previous/next shortcut (`mod+alt+[`/`]`) once on macOS desktop.
- **Web, MDX answers in the composer** (row 1): B.6's S4 journey, an answered question block shows as a review-comment chip and never as a File excerpt card.
