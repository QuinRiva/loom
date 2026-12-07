Status: complete

# Pull 18 clean-overlap review, Gate 2c: clients (web, phone, desktop, client-runtime)

The 112 client files of Appendix C ([`c-silent-overlap.md`](c-silent-overlap.md), zones web-chat,
web-sidebar, web-panels/other, client-runtime, mobile, desktop) that both Loom and upstream changed
since pull 17's base and that git merged without a conflict marker, plus the client entries of the
zone files' "Silently merged files … Gate 2 should read" lists (B.6 to B.10). §3.2 of
[`03-sizing.md`](03-sizing.md) names no client extra read (its four are server files, Gate 2s).

Reviewer: thread `thread:mcp:7405ccc4-76f2-4137-b2bb-7e04225cbfa1:workstream-scaffold:2fda648e-df3e-46c8-bc3c-ec79165b9123:3`,
read-only apart from this file. Refs: base `46f558a487`, Loom `033ddc1d521` (the merge's first
parent), upstream `4cf5a21959`, merge `f80c2814802`; read at the branch tip after S2b's
`681bf4b3ede` (which touched one file here: `thread-task-permissions.test.ts`, two `blocking`
fixture lines).

## Method

Doc 29's, in Appendix C's three dispositions (OK, OK with a note, DEFECT with the fix).

- **Machine check.** For each file, the sorted `+`/`-` lines of `base..Loom` (what Loom added)
  against `upstream..merge` (what the merge carries over upstream). **103 of 112 are identical**:
  the merge carried every Loom hunk unchanged. The other 9 differ only by S1's planned edits: the
  GT v12 rewrites (`ChatComposer.tsx`, `KeybindingsSettings.logic.ts`, `ProviderModelsSection.tsx`,
  `toast.tsx`, `ComposerContextSheet.tsx`, `PendingUserInputCard.tsx`), `migrateDiffPanelState`'s
  third field (`diffPanelStore.ts`, DL-3085), the `Cause` import (`assets.test.ts`) and a longer
  marker comment (`ZipArchiveView.test.tsx`). No call-form `gt("…")` or placeholder `msg("…", {…})`
  is left in `apps/web/src`, `apps/mobile/src` or `packages/client-runtime/src`.
- **Reading.** Every Loom hunk was read in the merged file against what upstream changed around it,
  with the three moves the brief names in mind: the thread list on client-runtime's shared model
  (§6.6), the lighter wire (§6.4: compact item bodies, shell deltas, deferred folded turns) and the
  rebuilt tool rows (#45877, §6.15), plus ordering and precedence between a Loom line and a new
  upstream neighbour (pull 17's keybinding defect).
- **Cross-checks.** `index.css`: all 64 CSS variables and 119 class or `data-` selectors on Loom's
  lines still resolve (the one `var(--warn)` carries its own fallback, as before). Client-runtime
  `package.json`: all 215 export targets exist, and every `@t3tools/client-runtime/…` subpath that
  web, phone and desktop import resolves through the map.
- **Tests run** (`vp test run <file>`, one file at a time): all 23 test files in this set.
  22 pass; `DiffPanel.browser.test.tsx` fails one upstream case (D1 below).

## Result

**112 files: 105 OK, 6 OK with a note, 1 DEFECT (test only, no user-visible change).** No Loom line
is lost, and no silently merged Loom hunk now does the wrong thing or nothing. The three moves the
brief names reach these files only lightly: the shared thread-list model is consumed through Loom's
snapshot in `state/threads.ts` (sidebar rules themselves are conflicted files, Gate 1's); the
Loom readers of turn items here read fields the wire keeps (`type`, `toolName`,
`nativeItemRef`) or already fetch the body on demand (consult cards); and the one Loom line in a
rebuilt tool row sits in its trailing slot unchanged.

### DEFECT

| # | File | Who loses what | Fix |
| --- | --- | --- | --- |
| D1 | `apps/web/src/components/DiffPanel.browser.test.tsx` l.715, upstream's new case "preserves unsaved annotation drafts across hide and reopen without reading while hidden" (#48480) | Nobody on screen. The case clicks a diff line's gutter "+" and waits for the comment box; on Loom that click opens the diff author card first (Loom's "diff author query": `AnnotatableCodeView.tsx` l.331 `loomShown` hides an empty draft while `authorCard` is set, l.413 renders the card), so the box never appears and the case times out at l.762. Loom's behaviour is deliberate; the test assumes upstream's. Danger if mis-fixed: changing `AnnotatableCodeView.tsx` to make the case pass would remove the author card. | Change the test, not the component: add `vi.mock("../loom/review/AuthorCard", async (original) => ({ ...(await original<typeof import("../loom/review/AuthorCard")>()), useAuthorCardSlot: () => undefined })); // loom: the author card would take the gutter click this case makes` beside the file's other Loom mocks (l.84 to l.118), or, if the real slot is wanted, click the card's Comment button before l.761. Then run the file: the other 9 cases pass today. (`useAuthorCardSlot` returns `AuthorCardSlot | undefined` and `DiffPanel.tsx` l.1099 passes it straight to `authorCard` at l.2103, so `undefined` is upstream's path; read, not run.) |

### OK with a note

- `apps/web/src/hooks/useThreadActionMenu.ts`: Loom's goal submenu wraps whatever upstream's menu
  holds, so #47234's "Move to project…" (`move-workspace`, merged l.292) appears on a workstream
  root and moves the root alone. Already `follow-ups.md` row 6; nothing for the merge.
- `apps/web/src/components/chat/composerFocusRedirect.ts`: Loom's `data-loom-keys` check (merged
  l.112) walks the event's composed path only, so #50077's "no DOM query on plain keydown" holds.
  #50301 added the same idea generically (`aria-keyshortcuts`, `isKeyClaimedInPath`); see
  Nice-to-have.
- `apps/web/src/components/chat/MessagesTimeline.logic.ts`: Loom's row kinds, `nativeIds` and
  reference-equal rows intact beside #47146's fold rework and #48522's deferred anchors (compared
  by `deferredWorkItemIds`). A consult item folds as `work` (`turnItemFoldReplyEntry`), as before;
  "show me where this happened" on a consult in a deferred fold pages back first (`follow-ups.md`
  row 18). Pull 17's `continuesWorkLog` note stands.
- `apps/web/src/diffPanelStore.ts`: S1's DL-3085 edit returns upstream's third persisted field.
  Carl's stored state is already at Loom's version 5, so it loads without the migration and keeps
  upstream's `{}` default for the new field. S2b owes the two expected objects in Loom-only
  `reviewBaselineStore.test.ts` (DL-3085).
- `apps/mobile/src/state/thread-task-permissions.test.ts`: Loom's `blocking: true` (l.714) plus
  S2b's two lines for upstream's new #49517 fixtures (`681bf4b3ede`). Ran: 14 pass.
- `apps/web/src/components/DiffPanel.browser.test.tsx`: Loom's three mocks intact; D1 above.

## Disposition per file

`near` is Appendix C's count of Loom hunks with an upstream hunk within 15 lines. "GT only" means
upstream's only change in the file was #46460's tagged-template rewrite, which leaves Loom's
plain `msg("…")`, `<T>` and `gt\`…\`` lines valid. Line numbers are the merged file's.

### web-chat (28)

| file | near | upstream change Loom's lines meet | disposition | note |
| --- | ---: | --- | --- | --- |
| `apps/web/src/components/ChatMarkdown.permissions.browser.test.tsx` | 1 | #49319 cut | OK | Loom's click-time stat stub (`__setMetadataFetcherForTests`, still exported at `usePathExistence.ts` l.135) and its `vi.waitFor` around the open survive. Ran: 3 pass. |
| `apps/web/src/components/chat/ChatComposer.tsx` | 2 | 28 commits (#49745, #49707, #49079…) | OK | Context meter props (l.4669), `/handoff` and `/retro` items, `!` trigger and Loom's menu-open rule (l.1359) intact; nothing else reads `composerTrigger` to open the menu. #49707's inline keycaps render in `QueuedRunsControl.tsx`, not the footer, so they do not share the meter's row. S1's GT edit l.4681. |
| `apps/web/src/components/chat/ChatHeader.browser.test.tsx` | 2 | #49319 cut | OK | Meter mock and `readRouteThread` prop. Ran: 2 pass. |
| `apps/web/src/components/chat/ChatHeader.tsx` | 5 | GT, #47234 | OK | Query, review-follow and meter chips after `GuestShareIndicator`; `readRouteThread` reaches `useThreadActionMenu`. |
| `apps/web/src/components/chat/ChatMarkdownMedia.tsx` | 1 | GT only | OK | `maxWidthCap` parameter and `uncapWidth`. |
| `apps/web/src/components/chat/ComposerCommandMenu.tsx` | 1 | #49079 | OK | `thread` listbox label; the record is keyed on `ComposerTriggerKind`, so a missing kind fails typecheck. |
| `apps/web/src/components/chat/ComposerFooterControls.tsx` | 2 | GT only | OK | Meter and spend block mount before `ComposerPrimaryActions` (B.6 read). |
| `apps/web/src/components/chat/ComposerPendingUserInputPanel.browser.test.tsx` | 1 | #49319 | OK | `blocking: true` fixture. Ran: passes. |
| `apps/web/src/components/chat/ComposerPendingUserInputPanel.navigation.browser.test.tsx` | 2 | #49355 | OK | `PendingQuestionAge` mock, `blocking`. Ran: 7 pass. |
| `apps/web/src/components/chat/ComposerPendingUserInputPanel.tsx` | 4 | #50222 digit shortcuts | OK | Shortcuts call `selectOptionFromShortcut = useEffectEvent(handleOptionSelection)` (l.158), so Loom's "selecting never submits the last question" (l.150) covers them too. Question summary and age intact. |
| `apps/web/src/components/chat/MarkdownCodeBlock.tsx` | 1 | GT only | OK | In-fence path decoration; hook called before the cached/uncached branch. |
| `apps/web/src/components/chat/MarkdownFileLink.tsx` | 5 | GT, #49745 | OK | Click-time verify wraps upstream's three-way open, which is unchanged since the base; the props comparator includes it. |
| `apps/web/src/components/chat/MessagesTimeline.logic.ts` | 3 | #47146, #48522, #45877 | OK with a note | Above. `nativeIds` read `projectedItem.item.nativeItemRef`, which `WireProjection.ts` never strips. |
| `apps/web/src/components/chat/ModelPickerContent.tsx` | 0 | GT only | OK | DL-180 excluded models rank last in search, hidden outside it. |
| `apps/web/src/components/chat/OpenInPicker.tsx` | 0 | GT only | OK | Zed-over-SSH short-circuit before both remote modes. |
| `apps/web/src/components/chat/RightPanelSurfaceContent.tsx` | 3 | #49834, #47797 | OK | Loom's four surfaces; #49834's `tabMode` reaches only the Files panel; the `dir` surface opens kept tabs through `openFileAbsolute` (B.7 read). |
| `apps/web/src/components/chat/SkillInlineText.tsx` | 0 | GT only | OK | A fenced `pre` stays literal. |
| `apps/web/src/components/chat/ThreadRelationshipsControl.tsx` | 1 | #47015 | OK | DL-2413's workstream-child clause (l.959). |
| `apps/web/src/components/chat/TimelineV2EventRow.tsx` | 2 | GT | OK | Consult card branch. `ConsultCardRow` already fetches the item body with `useTurnItemDetail`, so compact wire bodies (#48506) do not starve it; `isConsultToolItem` reads `type` and `toolName`, which the wire keeps. |
| `apps/web/src/components/chat/TimelineWorkEntryRow.tsx` | 2 | #45877 rebuilt the row | OK | `RowFigure` sits in the rebuilt row's `trailing` slot, after the failure mark and before the chevron. |
| `apps/web/src/components/chat/compaction.logic.ts` | 0 | GT only | OK | Export only. |
| `apps/web/src/components/chat/composerFocusRedirect.ts` | 1 | #50077, #50301, #50222 | OK with a note | Above. |
| `apps/web/src/components/chat/timelineMinimapItems.ts` | 0 | #50260 | OK | Human prompts only. |
| `apps/web/src/components/chat/useComposerContextImport.browser.test.tsx` | 0 | #49319 | OK | `blocking` fixture. Ran: 17 pass. |
| `apps/web/src/components/chat/useComposerSend.ts` | 2 | #49032, #46930, #49745 | OK | DL-1725 (l.1806), DT-67 title keep (l.1715), `/handoff` and `/retro` intercept (l.900) intact. The intercept returns before #49032's send-and-next, so Cmd+Enter on `/handoff` neither sends a turn nor advances. |
| `apps/web/src/components/chat/useThreadLifecycle.tsx` | 0 | GT | OK | DL-2400 (l.519). |
| `apps/web/src/composerDraftStore.ts` | 0 | #49355 | OK | Cast for the `mdx-anchor` arm. |
| `apps/web/src/session-logic.ts` | 2 | GT, #49762 | OK | Consult items stay standalone event rows (B.6 read); `findRevertCheckpoint` moved with no Loom importer. |

### web-sidebar (3)

| file | near | upstream change Loom's lines meet | disposition | note |
| --- | ---: | --- | --- | --- |
| `apps/web/src/components/CommandPalette.composition.browser.test.tsx` | 1 | #49319 | OK | `key` on the mocked search. Ran: passes. |
| `apps/web/src/routes/__root.tsx` | 2 | GT, #47234 | OK | Dev-only `/preview` gate; Loom's three hosts beside #47234's `ThreadWorkspaceDialogHost`. |
| `apps/web/src/routes/_chat.index.tsx` | 2 | GT only | OK | Thread-tabs strip on the index. |

### web-panels/other (46)

| file | near | upstream change Loom's lines meet | disposition | note |
| --- | ---: | --- | --- | --- |
| `apps/web/src/closedViewStore.ts` | 0 | #48356, #46786 | OK | Loom's kinds in `isClosedViewEntry`. |
| `apps/web/src/components/DiffPanel.browser.test.tsx` | 3 | #48480 new cases, #49319 cut | DEFECT D1 | Loom's three mocks intact; one new upstream case fails against Loom's author card. Ran: 9 pass, 1 fail. |
| `apps/web/src/components/DiffWorkerPoolProvider.tsx` | 1 | #46111 | OK | Word-level highlighting options on the pool. |
| `apps/web/src/components/GitActionsControl.tsx` | 0 | 11 commits | OK | #627's wrapped base (§8.2, l.1788); worktree-bound branch sync reads the component's own `gitCwd` prop (l.2110). |
| `apps/web/src/components/NoProjectsHero.tsx` | 3 | GT only | OK | Header slot. |
| `apps/web/src/components/RightPanelTabs.tsx` | 4 | #46791, #49834, #46786 | OK | Loom's kinds in both exhaustive switches (l.644, l.744); G, W, C collide with none of upstream's B T F D P L M S; #46791's fit measures the strip's DOM (`observeResize`, l.1644), so Loom's tabs count like any other; the launcher's key list is built from the available actions, Loom's included. |
| `apps/web/src/components/ThreadSearchMatch.tsx` | 4 | GT only | OK | Every source labelled; sub-thread line. |
| `apps/web/src/components/ThreadStatusIndicators.tsx` | 0 | GT, #48707 | OK | Export only. |
| `apps/web/src/components/editorIcons.ts` | 1 | #44840 | OK | `zed-remote` entry. |
| `apps/web/src/components/preview/PreviewView.tsx` | 7 | #46418 | OK | DL-1214's per-tab pick (l.239, l.765 to l.813) intact; no #46418 line reads the removed local state, and attaching a saved capture goes through the composer handle, not the pick, so it cannot cancel another tab's pick. |
| `apps/web/src/components/pullRequest/PullRequestCodeTab.tsx` | 1 | GT | OK | Word-level highlighting in step with the pool. |
| `apps/web/src/components/pullRequest/PullRequestDetailPanel.tsx` | 0 | GT | OK | `kind === "line"` narrowing. |
| `apps/web/src/components/pullRequest/pullRequestDetail.logic.ts` | 1 | GT | OK | `kind: "line"` on each constructed context. |
| `apps/web/src/components/pullRequest/pullRequestList.logic.ts` | 0 | #48696 | OK | Set lookup. |
| `apps/web/src/components/settings/ArchivedThreadsPanel.tsx` | 1 | GT only | OK | Archive membership refresh. |
| `apps/web/src/components/settings/KeybindingsSettings.logic.ts` | 2 | #48415 | OK | Loom's tab and toast labels; S1's tagged `Tab: Jump`. |
| `apps/web/src/components/settings/ProviderInstanceCard.tsx` | 0 | GT | OK | Allow-list props passed through. |
| `apps/web/src/components/settings/ProviderModelsSection.browser.test.tsx` | 2 | #49319 | OK | Loom's props. Ran: passes. |
| `apps/web/src/components/settings/ProviderModelsSection.tsx` | 5 | GT, #50371 | OK | Allow-list mode; S1's five tagged strings. #50371's accent-folded filter feeds Loom's "Select matches" (it acts on `visibleModels`). |
| `apps/web/src/components/settings/ProviderSettingsPanel.environment.browser.test.tsx` | 0 | #49319 | OK | Loom's "shows the Pi slot by default". Ran: 7 pass. |
| `apps/web/src/components/settings/ProviderSettingsPanel.tsx` | 1 | GT | OK | Allow-list written through the whole-map patch. |
| `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` | 2 | #47948 | OK | `canDeployLoom` beside upstream's `hasMcpGatewayEnvironment`; the filter is B.8's (conflicted). |
| `apps/web/src/components/ui/sidebar.tsx` | 0 | #49748 | OK | Scrollbars kept visible. |
| `apps/web/src/components/ui/toast.tsx` | 3 | GT | OK | Dismiss-all footer; S1's tagged label (DL-3090). |
| `apps/web/src/components/usage/UsageLimitsPooled.tsx` | 6 | GT only | OK | Login alerts and unlinked sources lead. The open `unlinkedUsageSources` behaviour is in `packages/shared` (Gate 2s). |
| `apps/web/src/components/usage/UsagePage.tsx` | 2 | GT, #47992 | OK | Top-thread spend under the cost overview; `window` is still the page's local (l.220). |
| `apps/web/src/components/usage/usageProviders.ts` | 2 | #46363 | OK | Pi first, primary colour. |
| `apps/web/src/contextMenuFallback.ts` | 0 | #49106 | OK | `target` icon. |
| `apps/web/src/diffPanelStore.ts` | 2 | #47399 | OK with a note | Above. |
| `apps/web/src/editorPreferences.test.ts` | 0 | #49319 | OK | Loom's two mocks. Ran: 4 pass. |
| `apps/web/src/editorPreferences.ts` | 1 | GT | OK | Client editor launch. |
| `apps/web/src/hooks/useSettings.test.ts` | 2 | #49319 | OK | Allow-list fields in fixtures. Ran: 8 pass. |
| `apps/web/src/hooks/useThreadActionMenu.ts` | 2 | #47234 | OK with a note | Above. |
| `apps/web/src/hooks/useThreadActions.ts` | 1 | #49599 | OK | Shell-less archive. |
| `apps/web/src/index.css` | 0 | #49225 and 9 more | OK | Cross-check above; Loom's blocks sit between upstream's rules, none inside one upstream rewrote. |
| `apps/web/src/keybindings.ts` | 2 | #50074 | OK | #50074's per-key index still tries candidates last rule first, so precedence is unchanged; Loom's tab helpers are pure. |
| `apps/web/src/lib/composerContextRecords.ts` | 4 | GT | OK | Union accessors; any upstream read of a `line`-only field off the union would fail typecheck. |
| `apps/web/src/markdown-links.ts` | 0 | #45786 | OK | Upstream changed only `rewriteMarkdownFileUriHref`. |
| `apps/web/src/markdown/wordsHast.ts` | 2 | #48861 | OK | #48861 reworked anchor tokenising; Loom's prose path scan runs after sanitising and skips `a`, `code` and `pre` subtrees (`chatPathScan.ts` l.151). |
| `apps/web/src/pendingUserInput.test.ts` | 1 | #49319 | OK | `kind: "line"`. Ran: 7 pass. |
| `apps/web/src/routeTree.gen.ts` | 6 | #47948 | OK | Regenerated at the close: Loom's `/preview` plus upstream's routes. |
| `apps/web/src/shortcuts/commandPaletteCommands.ts` | 2 | #47649 | OK | `notifications.dismissAll` handler. |
| `apps/web/src/state/npmRelease.test.ts` | 0 | #49319 | OK | `remoteEditorSshHost`. Ran: passes. |
| `apps/web/src/state/threads.ts` | 3 | #48443 | OK | Shell-less roots join the snapshot that feeds `environmentThreadShells`; #48443's keep-alive reads running threads only, so archived search hits never pin a stream. |
| `apps/web/src/themePalette.ts` | 0 | #46111 | OK | Reserved ids skip environment themes. |
| `apps/web/test/fakeEnvironment.ts` | 1 | #49319 | OK | `remoteEditorSshHost`. |

### client-runtime (16)

| file | near | upstream change Loom's lines meet | disposition | note |
| --- | ---: | --- | --- | --- |
| `packages/client-runtime/package.json` | 2 | #49141, #46714 | OK | Cross-check above. |
| `packages/client-runtime/src/connection/presentation.ts` | 2 | GT | OK | `needsSignIn` (B.9 read). |
| `packages/client-runtime/src/providerClients.ts` | 2 | #46363 | OK | Pi leads the registry. |
| `packages/client-runtime/src/rpc/client.ts` | 2 | #50339 | OK | Loom's two subscription tags; `subscribeDynamicWithInput`'s contract unchanged (B.9 read). |
| `packages/client-runtime/src/rpc/session.test.ts` | 1 | #48446 | OK | `remoteEditorSshHost`. Ran: 33 pass. |
| `packages/client-runtime/src/sideThread.test.ts` | 1 | #49319 | OK | DL-2413 case. Ran: 10 pass. |
| `packages/client-runtime/src/state/assets.test.ts` | 3 | #49319 | OK | S1's `Cause` import restores the not-found case. Ran: 6 pass. |
| `packages/client-runtime/src/state/assets.ts` | 2 | #49267, #49319 | OK | `not-found` reason; the deleted export is fixed in the phone file (Appendix C). |
| `packages/client-runtime/src/state/fileMetadata.test.ts` | 2 | #49319 | OK | Loom's bulk-verify case on upstream's harness (`registry`, `atom`, `read` kept). Ran: 5 pass. |
| `packages/client-runtime/src/state/models.ts` | 1 | GT | OK | A workstream child keeps its title. |
| `packages/client-runtime/src/state/orchestrationV2Projection.ts` | 1 | #48441 | OK | Loom events return before upstream's switch (B.9 read). |
| `packages/client-runtime/src/state/projectCommands.ts` | 0 | #47234 | OK | Three Loom query families. |
| `packages/client-runtime/src/state/server.test.ts` | 1 | #49319 | OK | `remoteEditorSshHost`. Ran: 33 pass. |
| `packages/client-runtime/src/state/threadRequests.test.ts` | 1 | #49319 | OK | `blocking`. Ran: 12 pass. |
| `packages/client-runtime/src/state/threadRequests.ts` | 0 | GT | OK | `blocking` from `request.loom`; the wire projection does not touch runtime requests. |
| `packages/client-runtime/src/workspaceBasenameLookup.ts` | 0 | #48725 | OK | Export only. |

### mobile (17)

| file | near | upstream change Loom's lines meet | disposition | note |
| --- | ---: | --- | --- | --- |
| `apps/mobile/app.config.ts` | 1 | #45139 | OK | Build stamp, install permission and `extra.loomBuild`; no upstream `permissions` key later in the block overrides Loom's. |
| `apps/mobile/src/components/ComposerContextSheet.tsx` | 1 | GT | OK | S1's tagged labels. |
| `apps/mobile/src/components/ui/AppSymbol.android.tsx` | 1 | #35910 | OK | `tray` icon. |
| `apps/mobile/src/features/files/AttachmentDocumentBody.tsx` | 2 | GT only | OK | Attached `.mdx` rendered by Loom's viewer. |
| `apps/mobile/src/features/files/AttachmentFileScreen.tsx` | 0 | GT | OK | `setRendered` still in scope (l.115). |
| `apps/mobile/src/features/files/ZipArchiveView.test.tsx` | 1 | #49319 | OK | Viewer mock. Ran: passes. |
| `apps/mobile/src/features/files/ZipArchiveView.tsx` | 0 | GT | OK | `setRendered` still local (l.747). |
| `apps/mobile/src/features/home/HomeRouteScreen.tsx` | 1 | #49806, #49756 | OK | Select by id (B.10 read). |
| `apps/mobile/src/features/keyboard/commandPaletteItems.ts` | 1 | #50269 | OK | `archived` and `subThreadRow` fields; the palette that reads them is conflicted (B.10). |
| `apps/mobile/src/features/review/reviewCommentSelection.ts` | 0 | #49141 | OK | `mdxAnchor` guard stayed here; the moved functions are re-exported. |
| `apps/mobile/src/features/settings/SettingsAboutRouteScreen.tsx` | 2 | GT only | OK | App build section. |
| `apps/mobile/src/features/threads/PendingUserInputCard.tsx` | 2 | GT | OK | S1's tagged "Asked … ago". |
| `apps/mobile/src/features/threads/ThreadDetailScreen.tsx` | 2 | #47948 and 13 more | OK | `useDispatchJump` with `historyControls` (l.295) and `contentPresentationKind` (l.598) still present; its module's import is B.10's. |
| `apps/mobile/src/features/usage/UsageLimitsPooled.tsx` | 5 | GT only | OK | Login alert block leads. |
| `apps/mobile/src/lib/android-workspace-navigation.test.ts` | 0 | #49319 | OK | Workstream back case. Ran: 4 pass. |
| `apps/mobile/src/state/thread-task-permissions.test.ts` | 1 | #49517 | OK with a note | Above. |
| `apps/mobile/vite.config.ts` | 1 | GT | OK | Loom's two React tests still listed; both files exist. |

### desktop (2)

| file | near | upstream change Loom's lines meet | disposition | note |
| --- | ---: | --- | --- | --- |
| `apps/desktop/src/preview/Manager.ts` | 0 | #46418 | OK | Same-document navigation keeps the pick. |
| `apps/desktop/src/settings/DesktopClientSettings.test.ts` | 1 | #49319 | OK | Loom's two client-settings fixture fields. Ran: 3 pass. |

## Zone files' Gate 2 lists (client entries)

Each entry is a row above, except: B.7's `rememberedScroll.loom.ts` (Loom-only, not merged; its
forget-on-close now also covers a replaced preview tab, which B.7 records for S4); B.8's "silently
merged and intact" lines (inside `Sidebar.tsx`, a conflicted file, Gate 1's); B.9's two new
upstream files, read: `client-runtime/src/rpc/clientGroup.ts` decodes the shell stream from
`OrchestrationV2ShellStreamItemBase`, whose union carries Loom's goal, consult and cache items
(`orchestrationV2.ts` l.2900 to l.2902), and `orchestrationV2ShellWire.ts` is B.9's edit. B.10's
`threadListV2.ts`, `thread-row-emphasis.ts`, `ThreadFeed.tsx` and `filePath.ts` are its re-homing
edits (conflicted or unmarked), not merged files of this set.

## For Carl's phone, after the deploy

None of this has run on a phone. On the rebuilt app (adds to `follow-ups.md` row 1):

- A Loom question waiting in a thread shows "Asked … ago" under "Fill in the pending answers", with
  the number, not literal braces (`PendingUserInputCard.tsx`, a tagged-template rewrite).
- Attach a plan-document answer or comment to a reply: the context sheet shows Document, Section,
  Answer or Comment or Verdict, and Quoted, as words, not empty labels (`ComposerContextSheet.tsx`).
- Settings → Usage: a dead hub login shows the red alert above the pools.
- Settings → About shows the app's build against the server's.
- Open a `.mdx` attachment: it renders as a document, with a way back to source.
- From the workstream screen open a child, then Back: it returns to the workstream screen.

## Nice-to-have

- `composerFocusRedirect.ts` l.112: Loom's `data-loom-keys` duplicates what #50301's
  `aria-keyshortcuts` path check now does; the change view could declare `aria-keyshortcuts="[ ]"`
  and the Loom line go.
- `MessagesTimeline.logic.ts` `isRowUnchanged` `work-toggle` arm compares neither Loom's
  `nativeIds` nor upstream's `toolSourceKey`; harmless while both only change when `hiddenCount`
  does.
