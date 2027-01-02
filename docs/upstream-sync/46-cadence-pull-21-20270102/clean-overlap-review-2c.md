Status: complete

# Silent-overlap review, client half (2c)

Reviewer thread `thread:mcp:5451bce5-f412-4f66-b85d-9a7a5b36b408:workstream-scaffold:pull21-main-graph:5`. Subject: the 147 web, phone and client-runtime files of Appendix C's client half that both sides changed and git merged without a conflict. Read at `193d6315d3` (the merge `9341d460b3` and its fix commit), against the base `a2c6aa2394`, upstream `acf6a7af00` and Loom's side `5c037abf1f`. Line numbers are that tree's. Reading and light scripts only: no check, test, build, browser or server ran.

## Result

| Disposition | Files |
| --- | ---: |
| OK | 141 |
| OK with a note | 3 |
| DEFECT | 3 files, 2 defects |

Both went to the client track. Neither has been reproduced on screen.

### D1. The right panel forgets its width (serious)

Files: `apps/web/src/hooks/usePreviewPanelInlineSize.ts`, `apps/web/src/components/chat/ChatRightPanel.tsx`. The Loom reader is `apps/web/src/loom/rightPanelWidth.ts`, which is in no table.

| | |
| --- | --- |
| The Loom line | `rightPanelWidth.ts` l.20–52 reads the saved width as `Schema.Finite`, and `ChatRightPanel.tsx` l.45–49 passes the result as `defaultWidth` |
| What feeds it now | Since #67956 (`a98ebe35d5`), `useResizableWidth.ts` saves `{ width, overshoot }` for a drag past the soft cap, and a bare number only below it |
| What happens | The object does not decode, Loom reads "nothing saved", and its layout effect writes a default over the saved width |
| What someone sees | A panel dragged wide goes back to 540 px, or to another thread's width, on a thread switch or reload |
| Also | The hook now treats `defaultWidth` as a value that may only shrink while mounted, and sets the soft cap from it. A carried width passed there can open a never-sized workstream too narrow |

Fix: carry upstream's stored value whole, never write over an existing one, and stop passing a saved width as `defaultWidth`. An uncommitted change to `rightPanelWidth.ts` along those lines was in the worktree when this was written; I have not reviewed it.

### D2. "Clear all" can sit under a toast (small)

File: `apps/web/src/components/ui/toast.tsx`.

| | |
| --- | --- |
| The Loom line | l.684–691 places the footer under the toasts whose `limited` is false |
| What feeds it now | Base UI counts its limit of three over every thread. Upstream now shows a limited toast anyway when it is among the first three on this screen (l.803–806), so `limited` no longer means hidden |
| What someone sees | With more than three toasts live, some of them for another thread, the footer is placed too high. It has `z-0` and lies behind the toast it overlaps, so "Clear all" cannot be seen or pressed there |

Fix: in `shownItems`, replace `!toast.limited` with `visibleIndex < TOAST_LIMIT`.

### Looked like a defect and is not

**"Sign in required" on the phone.** Upstream's new Environments pages use `connectionListStatus` (`presentation.ts` l.162–186), which has no sign-in case, so an expired sign-in reads "Can't connect". That loses nothing of Loom's: the old rows copied the status field by field and left `needsSignIn` out (`ConnectionEnvironmentRow.tsx` l.37–46 and `CloudEnvironmentRows.tsx` l.312–320 at `5c037abf1f`), so they said "Connection failed. Reason: …". The detail page now gives the reason in a row of its own. Web still says "Sign in required." Saying it on the phone's list too would be a small new feature.

## Loom-only readers of what upstream changed

Added by the orchestrator after the server half's one defect turned up in a Loom-only file. I took the week's changes to a value, status, list or event that looked likeliest to matter, and followed each into the Loom-only code that reads it. D1 is of this kind. **The rest of the pass found no further defect.**

| What upstream changed | Loom readers followed | Found |
| --- | --- | --- |
| The saved panel width can be an object | `loom/rightPanelWidth.ts` | **D1** |
| A launch cut by a restart ends `interrupted`, not `cancelled` (2s D1) | `state/loom/rollup.ts`, `workstreamNodes.ts`, the phone's workstream files, `ConsultCardRow.tsx`, `contextUsageStore.ts` | None tells the two apart. `cancelled` elsewhere is Loom's own outcome |
| A quiet run's result moved to `lastResultAt` | `rollup.ts` `withAgents` | It asks when the parent last ran, so the run's own time is right |
| Right-panel and diff state merge per browser tab and save what a tab changed or claimed | `useLoomRightPanelSurfaces.ts`, `openDocumentLink.ts`, `reviewFollowStore.ts`, `BaselineChip.tsx`, `sidebarGoalActions.ts` | Every Loom write goes through the stores, so the merge sees it |
| Opening a panel can move the user to the thread's own page | the same, and `seedWorkstream` | The automatic seed uses `automaticUpdate`, which never navigates |
| A diff reveal's request id can be a string | `review/reviewBaselineStore.ts` l.128–131 | Compared for difference only |
| Timeline folding, and a new end-of-list place for pending secrets | `loomTimelineRows.ts`, `conversationJump.ts`, `context-viz/timeline/timelineFigures.ts` | Holds. A jump to a wake folded into another turn lands on the nearest earlier row, as it could before |
| Tool items: `input` defaults to `{}`, and an old result can be deleted | `ConsultCardRow.tsx`, `consultTool.ts` | Both are read as possibly missing |
| Thread reads were split into outline and structure | `controlBubbles.loom.ts`, `useLoomRightPanelSurfaces.ts`, `contextUsageStore.ts` | They use reads that kept their contents |
| Connection state is published in groups, and the phone shows a held phase after it returns | `state/loom/humanSteps.ts`, `deploy.ts` | Same phases, possibly a little later. The deploy nudge listens to the connection itself |
| Family reads can be pending after an interrupt, and survive a cache resume | `reviewFollowStore.ts`, the phone's `workstreamView.loom.ts` | Pending keeps the follow, as intended |
| Search order can be held by query | `state/loom/threadSearch.ts`, the phone's `useFilteredThreadSearch.loom.ts` | The order key still includes the switches. The client track has since changed the hold to match |
| Draft images are stored apart and kept in added order | `imagePins/stageImagePinCopies.ts`, the phone's `composerDraftContextRecord.loom.ts` | Copies are added without an order token, so they still go last |
| Usage notices moved, and external accounts count by a new rule | `subscriptionMeter.ts`, `SubscriptionMeter.tsx` | The functions they call kept their results, and Loom's dead-login rule is in place |
| Phone row, notice and file-preview components gained props | `LoomAppBuildSection.loom.tsx`, `LoomAppUpdateNotice.loom.tsx`, `MdxDocumentView.loom.tsx`, `useLoomAppBuild.loom.ts` | All optional. The APK download does not set `webLink`, so it keeps the plain path |

**Not covered:** whole-file change view and authorship internals beyond the stores above, the context charts' own maths, file-chip verification beyond its file-metadata read, hub login, and upstream's changes to components Loom only draws with (buttons, menus, popovers). `apps/mobile-nitro` carries no Loom lines in this table and was not read.

## How closely each was read

- **Every Loom hunk in all 147.** For production files, also upstream's week in that file and the source of the values its Loom lines read.
- **Tests and fixtures:** Loom's hunks against the code they describe. Only a run proves those.
- **The phone:** reading is its only check before the deploy, so the phone rows below have no other proof on sloth.
- **The scans** are in `clean-overlap-review-2s.md`. Its two client hits, `onOpenThread` and `useAtomValue`, are Loom's own restored names.

## The files

| # | File | Disposition | What feeds its Loom lines |
| ---: | --- | --- | --- |
| 1 | `apps/web/src/components/chat/ModelPickerContent.tsx` | OK | l.96–99, 638, 676, 740: `excluded` still comes from `modelSelection.ts` l.149–155, and upstream's new list keeps the field. |
| 2 | `apps/web/src/components/chat/ChatHeader.tsx` | OK | l.73, 105, 501 `onOpenThread` and l.81, 111, 255 `readRouteThread` are passed by `ChatView.tsx` again. |
| 3 | `apps/web/src/components/chat/MessagesTimeline.logic.ts` | OK | l.188, 292 `heldCallLabel` reads the same entry; l.689, 2841 `nativeIds` are built from the grouped entries upstream now filters. |
| 4 | `apps/web/src/components/DiffPanel.browser.test.tsx` | OK | Test. Mocks follow the atoms Loom's review reads (l.63–111). |
| 5 | `apps/web/src/components/chat/useComposerSend.ts` | OK with a note | l.677 pins are staged before upstream's image hold, and l.1018 runs after `/captain`. Upstream now writes the editor through `writeToEditor`, which checks which draft is showing. Loom's `/handoff` `clearComposer` and `restoreComposer` (about l.1032, 1049) do not, as before the pull. |
| 6 | `apps/web/src/components/ChatMarkdown.browser.test.tsx` | OK | Test. Click-time check mocks (l.596–1039) match `MarkdownFileLink.tsx`. |
| 7 | `apps/web/src/components/pullRequest/PullRequestCodeTab.tsx` | OK | l.1320: the fallback renderer's word-highlight setting; the worker options it copies did not change. |
| 8 | `packages/client-runtime/src/state/server.test.ts` | OK | Test. `remoteEditorSshHost` is still a config field (l.54). |
| 9 | `apps/mobile/src/features/files/AttachmentDocumentBody.tsx` | OK | l.47, 86, 96: the `.mdx` branch sits before upstream's wider document branch, and `name` is the same prop. |
| 10 | `apps/web/src/components/pullRequest/pullRequestDetail.logic.test.ts` | OK | Test. review comments are a union on `kind` (l.540, 738). |
| 11 | `apps/web/src/routes/__root.tsx` | OK | l.86 preview bypass is first; l.230–234 mounts sit inside the same providers. |
| 12 | `apps/mobile/src/lib/filePreview.test.ts` | OK | Test. Mocks cover what `ThreadFeed` now imports (l.122, 210, 292). |
| 13 | `apps/mobile/src/features/files/AttachmentFileScreen.tsx` | OK | l.313 `onViewSource` flips the same `rendered` state. |
| 14 | `packages/client-runtime/src/state/archivedThreads.ts` | OK | l.35: exported, and still called by `useArchiveMembershipRefresh.ts`. |
| 15 | `apps/web/src/components/files/filePreviewMode.ts` | OK | l.21: `.mdx` is tested before upstream's new modes. |
| 16 | `apps/web/src/index.css` | OK | Loom's `.plan-surface`, bleed and scanned-path rules (l.1820–2525) select classes still in use. Upstream's shimmer and table edits touch none of them. |
| 17 | `apps/web/src/components/chat/MessagesTimeline.browser.test.tsx` | OK | Test. Pin fixtures (l.67–72) use the shared pin module. |
| 18 | `packages/client-runtime/src/work-log/threadFeed.ts` | OK | l.388, 3555 `heldCallLabel` is asked first, before upstream's new labels. |
| 19 | `apps/web/src/routeTree.gen.ts` | OK | Generated. Both Loom routes, `/preview` and `/left-for-you`, are in every table (l.73, 142 on) with their route files; upstream's new `/linked/…` route is there too. |
| 20 | `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` | OK | l.92–96, 235, 256–266: read input, rendered-first and the error's path use the same route params. |
| 21 | `apps/mobile/src/features/threads/useThreadListSearchMatches.ts` | OK | l.43–46, 81, 113: the switches still reach the query, and the order key includes them. |
| 22 | `apps/web/src/components/chat/MarkdownFileLink.tsx` | OK | l.63, 95, 388, 511: the click-time check runs before upstream's new open paths. |
| 23 | `apps/web/src/state/threads.ts` | OK | l.94–97, 135: `loomEnvironmentSnapshotAtom` feeds `snapshotAtom`; upstream's new family inputs are beside it. |
| 24 | `apps/web/src/components/composerContextPresentation.tsx` | OK | l.363, 487: review comments are a union on `kind`. l.484 reads the context upstream still provides. |
| 25 | `apps/web/src/components/chat/ZoomableImage.tsx` | OK | l.56–91: pin props are Loom's own; upstream's addition is a separate prop. |
| 26 | `apps/web/src/components/ui/sidebar.tsx` | OK | l.126, 1092: read by the usage chip in a pop-out. l.872 keeps the scrollbar visible. |
| 27 | `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` | OK | l.78, 110: the import is restored, and the Deploy row's condition reads the same atom. |
| 28 | `apps/mobile/src/features/threads/PendingUserInputCard.tsx` | OK | l.214 reads the request's `createdAt`, which the new card still receives. |
| 29 | `apps/web/src/components/chat/chatViewSend.ts` | OK | l.218: copies are removed before upstream indexes `message.attachments`, so its new annotation restore lines up with `files`. l.374 and 458 hold. |
| 30 | `apps/web/src/composerDraftStore.ts` | OK | l.2716: the cast for the `mdx-anchor` arm; the saved shape did not change. |
| 31 | `apps/web/src/components/sidebar/SidebarChrome.tsx` | OK | l.261–392: Left for you, its count and the meter read Loom's own state. |
| 32 | `apps/web/src/components/chat/ChatHeader.browser.test.tsx` | OK | Test. Props match the restored header (l.45, 48, 110). |
| 33 | `apps/web/src/components/settings/ProviderSettingsPanel.environment.browser.test.tsx` | OK | Test. Pi is on by default (l.246). |
| 34 | `packages/client-runtime/src/connection/presentation.ts` | OK with a note | l.97–101 and 141 hold for web. The phone's new Environments pages do not say "Sign in required", and its old ones did not either; see above. |
| 35 | `apps/web/src/components/promptLinks/copyPromptLink.ts` | OK | l.38 `shareOrigin()`: upstream moved the builder and it still takes `origin`. |
| 36 | `apps/web/src/editorPreferences.ts` | OK | l.23, 156: the SSH host is read from the primary config as before. |
| 37 | `apps/web/src/components/chat/TimelineV2EventRow.tsx` | OK | l.93: the consult check comes before upstream's new row. |
| 38 | `apps/web/src/pendingUserInput.test.ts` | OK | Test. review comments are a union on `kind` (l.26). |
| 39 | `apps/web/src/components/chat/providerIconUtils.ts` | OK | l.9–10: `excluded` is an optional field on an option type upstream only re-imported. |
| 40 | `apps/web/src/components/pullRequest/pullRequestDetail.logic.ts` | OK | l.80, 1056, 1330–1364: review comments are a union on `kind`. Upstream moved code out of this file, none of it Loom's. |
| 41 | `packages/client-runtime/src/work-log/presentation.ts` | OK | l.91–98, 200–205: driver, summary and `structuredPayload.loom` are still set on the entry. |
| 42 | `apps/web/src/components/ChatView.browser.test.tsx` | OK | Test. Scoped to the right panel (l.1389). |
| 43 | `apps/web/src/rightPanelStore.test.ts` | OK | Test. Saved-layout version 17 and Loom's tabs (l.633–752) match the store. |
| 44 | `apps/web/src/components/usage/UsageLimitsPooled.tsx` | OK | l.870–879: the login alerts and unlinked sources read `usageLimits.ts`, where upstream moved the notices and Loom's dead-login rule holds (about l.592). |
| 45 | `apps/mobile/src/Stack.tsx` | OK | l.202, 1001: both workstream screens are registered in the stack that upstream extended. |
| 46 | `apps/web/src/lib/composerContextRecords.ts` | OK | l.85, 462–477: every variant gets a record. l.265 `commentPullRequest` still returns the `url`. |
| 47 | `apps/mobile/src/state/thread-task-permissions.test.ts` | OK | Test. `blocking` (l.688–859) is a required field. |
| 48 | `packages/client-runtime/src/state/orchestrationV2Projection.ts` | OK | l.438–440: Loom events return before upstream's rewritten run and text handling. |
| 49 | `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` | OK | l.759 reads the thread's ids, not the detail upstream narrowed to an outline; l.1692 passes it on. |
| 50 | `apps/mobile/src/features/usage/UsageLimitsPooled.tsx` | OK | l.589–599: alerts are listed above the pools; upstream changed only the drawing of bars. |
| 51 | `apps/web/src/components/RightPanelTabs.browser.test.tsx` | OK | Test. `absolutePath` on file tabs (l.228, 237). |
| 52 | `packages/client-runtime/src/state/assets.ts` | OK | l.55, 96: `not-found` is set where upstream still maps the error. |
| 53 | `packages/client-runtime/src/workspaceBasenameLookup.ts` | OK | l.58: exported; both Loom lookups call it with the same arguments. |
| 54 | `apps/web/src/hooks/useThreadActions.ts` | OK | l.497–501: a thread passed in is used when no shell is held; upstream's snooze and project edits are elsewhere. |
| 55 | `apps/mobile/vite.config.ts` | OK | Both Loom suites are in the list (l.47–48). |
| 56 | `apps/mobile/src/features/files/ZipArchiveView.tsx` | OK | l.1031 `onViewSource` flips the same `rendered` state. |
| 57 | `apps/web/vite.config.ts` | OK | l.31, 540: the `.mdx` worker alias. l.604: the document viewer is still a build input beside upstream's pages. |
| 58 | `packages/client-runtime/src/state/models.ts` | OK | l.404: the workstream check is ahead of upstream's title rule. |
| 59 | `apps/web/src/components/settings/KeybindingsSettings.logic.ts` | OK | l.662–685: labels for Loom's commands; the fallback changed and does not reach them. |
| 60 | `packages/client-runtime/src/state/projectCommands.ts` | OK | l.191, 204: both Loom commands use the same runtime helpers. |
| 61 | `apps/mobile/app.config.ts` | OK | l.14–16, 326: the build stamp and install permission are spread into the same config. |
| 62 | `packages/client-runtime/src/state/threadRequests.ts` | OK with a note | l.353, 572 hold. Upstream now returns typed text for any request closed without answers (about l.537), not only a stopped one. Loom's rail answers through the same command, which records `answers` (`Orchestrator.ts` about l.15941), so an answered question is not returned. |
| 63 | `apps/web/src/hooks/useActiveCopyReferenceTarget.ts` | OK | l.165, 263: `hostedAppUrl` is still the parameter's name. |
| 64 | `apps/mobile/src/lib/composerContext.ts` | OK | l.224: a pin's text; the record it reads did not change. |
| 65 | `apps/mobile/src/components/ComposerContextSheet.tsx` | OK | l.293, 310: both branches run before upstream's diff view. |
| 66 | `apps/mobile/src/components/ui/AppSymbol.android.tsx` | OK | l.338: the `tray` icon is in the map. |
| 67 | `apps/mobile/src/features/home/HomeRouteScreen.tsx` | OK | l.114: opens by id, and upstream's new focus handling does not need a shell. |
| 68 | `apps/web/src/routes/_chat.index.tsx` | OK | l.12, 124, 139: the tab strip is above upstream's index content. |
| 69 | `packages/client-runtime/src/providerClients.ts` | OK | l.47: pi leads the list; new drivers follow. |
| 70 | `apps/mobile/src/features/files/preload-workspace-file.ts` | OK | l.52: same read input as the screen (#20), so the preload is reused. |
| 71 | `apps/mobile/src/features/files/WorkspaceFilePreviewError.tsx` | OK | l.14–15, 51: both props are passed by `ThreadFilesRouteScreen.tsx`. |
| 72 | `apps/mobile/src/features/files/filePath.ts` | OK | l.139, 144: upstream changed an import only. |
| 73 | `apps/web/src/components/chat/OpenInPicker.tsx` | OK | l.95, 117: the SSH host is a narrow read; upstream moved the editor list, which still includes Loom's. |
| 74 | `apps/web/src/components/chat/MarkdownCodeBlock.tsx` | OK | l.290–321: links are added after paint and keyed on the highlighted content. |
| 75 | `apps/web/src/markdown/wordsHast.test.ts` | OK | Test. Loom's project reference links (l.501). |
| 76 | `apps/web/src/components/chat/QueuedRunsControl.tsx` | OK | l.161, 182: pin copies are found by attachment id. |
| 77 | `apps/web/src/components/chat/ComposerCommandMenu.tsx` | OK | l.546: the `!` menu's label; the group type still has `thread`. |
| 78 | `apps/web/src/components/Sidebar.logic.ts` | OK | l.89–92 `startLabel` is joined to the row's spoken label. |
| 79 | `apps/web/src/components/chat/TimelineWorkEntryRow.tsx` | OK | l.905 reads `projectedItem`, which the entry still carries. |
| 80 | `apps/web/src/components/chat/timelineMinimapItems.ts` | OK | l.50, 64, 81: `isHumanPrompt` picks the rows; upstream changed only how a preview's text is made. |
| 81 | `apps/web/src/components/ui/toast.tsx` | **DEFECT** | D2. l.685 tests `toast.limited`, which no longer says whether a toast is shown (l.805). |
| 82 | `apps/web/src/hooks/useSettings.test.ts` | OK | Test. Allow-list fields (l.67–78). |
| 83 | `packages/client-runtime/src/state/threadSearch.test.ts` | OK | Test. Widened match and short words (l.64, 126). |
| 84 | `apps/web/src/components/chat/useComposerContextImport.ts` | OK | l.450, 504: pin matching on import; upstream's order rule is applied afterwards. |
| 85 | `apps/web/src/components/chat/TimelineWorkGroupRows.tsx` | OK | l.277, 306: the row is measured again after paging. l.832–869 figures read `row.nativeIds` (#3). |
| 86 | `apps/web/src/components/chat/ComposerPendingUserInputPanel.navigation.browser.test.tsx` | OK | Test. Question age mock and `blocking` (l.22, 45). |
| 87 | `apps/web/src/components/ChatView.logic.test.ts` | OK | Test. review comments are a union on `kind` (l.495). |
| 88 | `apps/web/src/hooks/useThreadActionMenu.test.ts` | OK | Test. Goal menu mocks (l.75–92). |
| 89 | `apps/web/src/keybindings.test.ts` | OK | Test. Tab commands stay a separate family (l.29–32, 287). |
| 90 | `apps/web/src/components/pullRequest/PullRequestDetailPanel.tsx` | OK | l.1501: review comments are a union on `kind`. |
| 91 | `apps/web/src/session-logic.ts` | OK | l.760: consults are left out of grouped tool rows. |
| 92 | `apps/mobile/src/features/settings/SettingsAboutRouteScreen.tsx` | OK | l.44–45: the section is mounted; `ListRowLayout` and `SettingsRow` only gained optional props. |
| 93 | `apps/web/src/components/chat/ThreadRelationshipsControl.tsx` | OK | l.1027 reads `node.thread.workstream`, which the shell still carries. |
| 94 | `apps/web/src/components/chat/useThreadLifecycle.tsx` | OK | l.576 passes the whole `source`, so a Loom child opens in the main view. Upstream's new linked-machine check runs first and does not catch a local thread. |
| 95 | `apps/web/src/components/chat/MarkdownThreadLink.tsx` | OK | l.56–110: the held shell is read first and the title query only without one. |
| 96 | `apps/web/src/modelSelection.test.ts` | OK | Test. Allow-list rules (l.72–187). |
| 97 | `apps/web/src/reviewCommentContext.test.ts` | OK | Test. review comments are a union on `kind` (l.92–513). |
| 98 | `apps/web/src/components/settings/SettingsSidebarNav.tsx` | OK | l.213: archive find runs before the settings search. |
| 99 | `apps/web/src/reopenClosedView.test.ts` | OK | Test. Reveal fields (l.55–151). |
| 100 | `apps/web/src/components/chat/useComposerContextImport.browser.test.tsx` | OK | Test. Pins and `blocking` (l.29, 104, 555). |
| 101 | `apps/web/src/contextMenuFallback.ts` | OK | l.196: the Goal icon is in the map. |
| 102 | `packages/client-runtime/testkit/FakeHost.ts` | OK | Test kit. Config field (l.439). |
| 103 | `apps/desktop/src/settings/DesktopClientSettings.test.ts` | OK | Test. Loom's client settings (l.21–23). |
| 104 | `apps/web/src/components/chat/ChatMarkdownMedia.tsx` | OK | l.119–135, 505, 566: the width cap is passed to the same size function. |
| 105 | `apps/web/src/components/CommandPalette.composition.browser.test.tsx` | OK | Test. `key` on the search result (l.174). |
| 106 | `apps/web/src/components/pullRequest/pullRequestList.logic.ts` | OK | l.331: same labels, looked up in a set. |
| 107 | `apps/web/src/components/chat/ExpandedImagePreview.tsx` | OK | l.40–42, 206–230: `draft` and `pinCopy` are read from the image upstream still passes. |
| 108 | `apps/web/src/components/usage/UsagePage.tsx` | OK | l.588: Loom's section is fed by Loom's query. |
| 109 | `apps/web/src/components/chat/AssistantCitationCommentEditor.tsx` | OK | l.51–63, 188–190: labels are optional and used by the pin editor. |
| 110 | `packages/client-runtime/src/state/fileMetadata.test.ts` | OK | Test. Bulk refresh (l.192–202). |
| 111 | `apps/web/src/components/chat/ComposerPendingUserInputPanel.browser.test.tsx` | OK | Test. `blocking` (l.22). |
| 112 | `packages/client-runtime/src/state/threadRequests.test.ts` | OK | Test. `blocking` (l.319). |
| 113 | `apps/web/src/components/ChatMarkdown.permissions.browser.test.tsx` | OK | Test. Click-time check (l.182, 240). |
| 114 | `apps/web/src/closedViewStore.ts` | OK | l.66–71: Loom's tabs are in the switch. |
| 115 | `apps/web/src/state/threadWorkspace.ts` | OK | l.86–90: `id` is still on the shell, and the check for Loom children holds. |
| 116 | `apps/web/src/components/chat/useMultipleModelSend.ts` | OK | l.176: copies are left out before upstream's reuse of uploads. |
| 117 | `packages/client-runtime/testkit/story/Shell.ts` | OK | Test kit. Matches the real subscription input (l.80–81). |
| 118 | `apps/web/src/lib/sideChatPane.ts` | OK | l.91: a Loom child is excluded before upstream's new kinds. |
| 119 | `apps/web/src/components/settings/ProviderModelsSection.browser.test.tsx` | OK | Test. Allow-list props (l.23). |
| 120 | `apps/web/src/types.ts` | OK | l.50 `pinCopy` is optional. |
| 121 | `apps/web/src/components/chat/useComposerSelection.browser.test.tsx` | OK | Test. Allow-list fields (l.186–187). |
| 122 | `apps/web/src/hooks/usePreviewPanelInlineSize.ts` | **DEFECT** | D1. l.19 is only an export, but the hook under it changed what a default width and a saved width mean. |
| 123 | `apps/web/src/themePalette.ts` | OK | l.552: the reserved id check is ahead of the lookup. |
| 124 | `apps/mobile/src/state/queries.debounce.test.tsx` | OK | Test. Fields for a row with no shell (l.358). |
| 125 | `apps/web/src/components/settings/ArchivedThreadsPanel.tsx` | OK | l.128, 269, 358–368: nesting reads the archived list, which did not change. |
| 126 | `apps/web/src/reopenClosedView.ts` | OK | l.177: folder tabs use their own opener. |
| 127 | `apps/web/src/markdown-links.ts` | OK | l.96–147: upstream changed an import only. |
| 128 | `apps/mobile/src/lib/composerContext.test.ts` | OK | Test. Pins (l.201). |
| 129 | `apps/web/src/components/chat/UserMessageReviewCommentCard.tsx` | OK | l.21–53: upstream changed an import only. |
| 130 | `apps/web/src/components/chat/preparingComposerImages.ts` | OK | l.186: a copy joins only while its send waits; upstream's move keeps that state. |
| 131 | `apps/mobile/src/features/review/reviewCommentSelection.ts` | OK | l.348–349: document answers and pins are left out of diff comments. |
| 132 | `apps/web/src/hooks/useSidebarProjectGroups.ts` | OK | l.80: side threads nest under their host. |
| 133 | `apps/web/src/shortcuts/commandPaletteCommands.ts` | OK | l.110: dismiss-all is in the list. |
| 134 | `apps/web/src/closedViewStore.test.ts` | OK | Test. Loom's tabs survive a reload (l.28). |
| 135 | `apps/web/src/components/ReopenClosedViewShortcut.browser.test.tsx` | OK | Test. Reveal fields (l.208). |
| 136 | `apps/web/src/editorPreferences.test.ts` | OK | Test. SSH host mock (l.22). |
| 137 | `apps/web/src/state/npmRelease.test.ts` | OK | Test. Config field (l.56). |
| 138 | `apps/web/src/components/chat/ChatRightPanel.tsx` | **DEFECT** | D1. l.45–49 pass the carried width as `defaultWidth`. |
| 139 | `apps/web/src/hooks/useCopyToClipboard.test.ts` | OK | Test. Tab fields (l.200, 216). |
| 140 | `packages/client-runtime/src/connection/presentation.test.ts` | OK | Test. l.163 covers `connectionStatusText`, which did not change. |
| 141 | `apps/web/src/components/composerContextActions.ts` | OK | l.11: opens a pin's image; upstream changed an import only. |
| 142 | `apps/web/src/components/chat/SkillInlineText.tsx` | OK | l.99: a fenced block's `pre` is literal. |
| 143 | `apps/mobile/src/features/review/reviewCommentSelection.test.ts` | OK | Test. Pins belong to no diff (l.105). |
| 144 | `apps/web/src/components/chat/compaction.logic.ts` | OK | l.10: exported for the meter's Compact button. |
| 145 | `apps/web/src/components/editorIcons.ts` | OK | l.78: the Zed over SSH icon. |
| 146 | `packages/client-runtime/src/sideThread.test.ts` | OK | Test. A Loom child navigates (l.36). |
| 147 | `apps/web/src/components/ui/table.tsx` | OK | Loom's only line here, an unused `TableFooter` export, was dropped on purpose (DL-4736). The file is upstream's whole. |
