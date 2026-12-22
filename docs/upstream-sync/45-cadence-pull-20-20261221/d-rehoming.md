## Appendix D: where a Loom hunk or import moves this pull

Upstream moved, renamed, split or deleted the code under these Loom lines this
week, more than in any recent pull. Each row names the new home, the edit and
the one session that makes it. Owners are the sessions of §1, by the
directory table there: **S1 lead, opening** (B.1); **S1 core lane** (B.3's
source; production files under
`apps/server/src/{orchestration-v2,mcp,scheduledTasks,cli,checkpointing,loom}`
except `loom/{link,deploy,testkit,economics}`, and `ws.ts`, `binCli.ts`,
`serverRuntimeStartup.ts`, `server.ts`); **S1 pi lane** (B.4, B.3's tests,
`packages/provider-*` including the new `mcpExtension.ts`,
`apps/server/src/{provider,usage,mcpApps,loom/economics}`, and the "V2" rename
of #55591 in every Loom production file under `apps/server` and
`packages/provider-*`, DL-4016); **S1 web lane** (B.6 to B.8, every unmarked
edit under `apps/web`, the three marked exports in
`packages/terminal-ghostty/src/links.ts`); **S1 platform lane** (B.5, B.9,
B.10, `apps/server/src/{persistence,vcs,git,workspace,terminal,background,assets,project,pullRequest,loom/link}`,
`apps/server/{testkit,stories,benchmarks,scripts}`,
`packages/{contracts,shared,client-runtime}` including
`state/environmentShells.ts`, `apps/mobile`, `apps/desktop`); **S1 lead,
closing** (B.2, every `git rm` and `git mv`, generated files, the commit); and
the integration tracks **S2a** (server: Loom-only server tests and test kits,
`apps/server/src/dev/seedWorkstream.ts`,
`apps/server/src/loom/testkit/loomOrchestratorLayer.ts`) and **S2b** (Loom-only
client tests). A Loom production file that does not compile after the merge is
S1's, in the lane the table gives it.
S1 runs no type check on the half-merged tree, so every S1 row is written to be
applied blind; a row owned by S2 needs the checker to settle its shape. The
zone files hold the per-hunk rows; this appendix is the cross-file index, the
closed list of broken imports, and the closed list of expected type errors
(D.8), which Gate 2s and 2c read.

**What the rename list says.** `git -c diff.renameLimit=30000 diff
--name-status -M $B $U -- . ':!.repos'` gives 487 `R` rows and 239 `D` rows in
5,716 paths: 371 replay fixtures, 111 harness, story, adapter, mobile,
composer and terminal files (D.0), and five patch-version bumps. Git follows a
rename for a file Loom edited, so **10 Loom-edited files moved with Loom's
lines in them** (two of them into a conflict at the new path, eight silently;
D.2c), and **all 354 Loom-untouched upstream deletions are already gone from
the trial** (D.4). The renames Git cannot see are the ones that matter:
`apps/web/src/terminal-links.ts` became `packages/terminal-ghostty/src/links.ts`
(Git reports a delete, so it is UD), `ProviderTurnStartService.testkit.ts`
became `apps/server/testkit/ProviderTurnStartFixtures.ts` (UD), and six
bodies of code left a file Loom edits for a new file with no conflict marker
(D.2a). Those six, and two new upstream callers that skip a Loom guard
(D.2d), are the silent losses of this pull.

**What the import sweep says.** `imports.py` lists 75 broken imports in
genuine Loom-only files (26 last pull): 24 are text in eval case strings, 51
are real, in 30 files. A second sweep (`nsscan2.py`, Appendix A) resolves every
Loom-only import and every Loom-added import line of every Loom-edited
upstream file against `$B` and `$U` blobs instead of the trial tree, follows upstream's renames, and reads `X.member` through `import * as X`.
It finds what `imports.py` cannot: the four importers of the UD
`ProviderTurnStartService.testkit.ts` (still on disk in the trial), the UD
`terminal-links.ts` importer, three files that name `ProviderAdapter.ProviderAdapterV2*`
through a namespace (two of them production code), and the true homes of
names that left the renamed file (`CodexProviderCapabilitiesV2` is not in
`CodexAdapter.ts` but in `CodexAdapterSupport.ts`). A third sweep (`outside.py`)
lists every remaining use of a gone name outside conflict markers in the trial;
it found the one Loom line in a conflicted file that breaks silently
(`CommandPaletteThreadItems.tsx` trial l.335, D.3 row 4). Signature changes the
name sweeps cannot see were read from the moving commits' diffs; D.8 is a floor
from static reading, not a measurement.

### D.0 Index of this week's upstream moves and renames

Old path or name on the left, new on the right. "Loom" says whether a Loom file
or line meets it (the row that handles it in brackets).

| PR | Old | New | Loom |
| --- | --- | --- | --- |
| #55708 `63e468df078` | `apps/server/src/orchestration-v2/testkit/{ProviderReplayHarness,ProjectionReplay,OrchestratorScenario,ProviderReplayFixtures,ReplayRuntimeInstructions,DeterministicRuntime,CommandOutputRecorder,CapturingCodexAdapter}.ts` | `apps/server/testkit/` (same names) | yes (D.1 server rows; D.2c) |
| #55708 | `apps/server/src/orchestration-v2/testkit/fixtures/**` (371) | `apps/server/testkit/fixtures/**` | two Loom-edited fixtures followed (D.2c) |
| #55708 | `apps/server/integration/*` (9) | `apps/server/benchmarks/*` | two Loom-edited benchmarks followed, both UU at the new path (B.5) |
| #55682 `309082c293a` | `apps/server/src/orchestration-v2/testkit/pullRequestFixtures.ts` | `apps/server/testkit/PullRequestFixtures.ts` (names unchanged, four added) | yes (D.1) |
| #55682 | `apps/server/src/orchestration-v2/ProviderTurnStartService.testkit.ts` | `apps/server/testkit/ProviderTurnStartFixtures.ts` (`layer`, `layerRealGit`, `layerNoTaskFolders`; real isolated SQLite and Git now; Loom's `layerEnvironmentIdentity` not carried). Git: UD, not R | yes (D.1, D.1a; B.3's tests) |
| #55682 | `apps/server/src/orchestration-v2/story/{Calls,Match,ProviderEvents,ProviderOps,Report,Runner,Step,Story,StubAdapter,ThreadCommands}.ts` | `apps/server/testkit/story/` (same names) | `sender-note.loom.story.ts` (AU) |
| #55682 | `apps/server/src/orchestration-v2/story/{specs,regressions}/*.story.ts` (23, kebab-case) | `apps/server/stories/*.story.ts` (13, PascalCase, merged by subject) | Git moved Loom's `sender-note.loom.story.ts` to `apps/server/stories/` by directory rename (AU) |
| #55682 | `apps/server/src/orchestration-v2/testkit/*ReplayFixtures.integration.test.ts`, `OrchestratorReplay*.integration.test.ts` (11) | `apps/server/replays/<Provider>.replay.test.ts`, `Recovery.replay.test.ts`, `RestartBackgroundNote.replay.test.ts` | no |
| #55591 `68e94006ff8` | `ProviderAdapterV2`, `ProviderAdapterV2<X>` (28 exported names of `packages/provider-core/src/server/ProviderAdapter.ts`) | `ProviderAdapter`, `ProviderAdapter<X>` (one-for-one, "V2" dropped) | yes (D.1, D.3) |
| #55591 | `apps/server/src/orchestration-v2/Adapters/<P>AdapterV2.ts`, `.test.ts`, `.testkit.ts` (22 files Git pairs as renames) | `…/Adapters/<P>Adapter.ts`, `.test.ts`, `.testkit.ts` | `AcpAdapterV2.test.ts` Loom line followed (D.2c); `ClaudeAdapterV2.ts?raw` (D.1) |
| #55591 | `makePiAdapterV2`, `PiAdapterV2Driver`, `PiAdapterV2DriverEnv` (`@t3tools/provider-pi/server/adapter`, `/server`) | `makePiAdapter`, `PiAdapterDriver`, `PiAdapterDriverEnv` | yes (D.1; B.4 `driver.ts`; DL-4016). Also `PiAdapterV2Options` is `PiAdapterOptions`, and `PiProviderCapabilitiesV2` is `PiProviderCapabilities` in the new `packages/provider-pi/src/server/capabilities.ts` |
| #55591 | `fakePi.testkit.ts` `makePiAdapter` | `makeFakePiAdapter` (the old name is now the real adapter's) | yes (D.1) |
| #50768 `9da412e92e6` | `CodexProviderCapabilitiesV2` in `Adapters/CodexAdapterV2.ts` | `CodexProviderCapabilities` in `apps/server/src/orchestration-v2/Adapters/CodexAdapterSupport.ts` (split out for lazy loading; `$U` l.37), **not** `CodexAdapter.ts`; every upstream user imports `CodexAdapterSupport.ts` | yes (D.1) |
| #50768 | `PiDriver` re-exported by `@t3tools/provider-pi/server`; `AcpRegistryDriver`, `AcpRegistryDriverEnv` by `@t3tools/provider-acp-registry/server`; same for `OpenCodeDriver`, `MuseDriver` | `@t3tools/provider-pi/server/driver`, `@t3tools/provider-acp-registry/server/driver` (each `server.ts` barrel now exports only the adapter driver) | yes (D.1, D.3; B.4 `builtInDrivers.ts`) |
| #57461 `109b4f4f897` | `apps/server/src/cli/server.ts` | `apps/server/src/cli/serverCommand.ts` (lazily imported); `binCli.ts` lost `export const cli` (use `runCliWith(args, { version })` or `makeCli()`) | Loom's `refuseWhenHomeIsLive` hunk followed (D.2c); two Loom CLI tests (D.1) |
| #57461 | `baseDirFlag`, `sharedServerCommandFlags` defined in `apps/server/src/cli/config.ts` | defined in `apps/server/src/cli/serverFlags.ts`, **re-exported by `config.ts` l.33** | none breaks (S0's brief corrected); `binCli.ts` trial l.26 and l.50 import the name twice inside B.3's conflict |
| #55593 `6f0bb52a577` | mobile `threadListV2.ts`, `thread-list-v2-items.tsx`, `thread-list-v2-row-appearance{,.android}.ts`, `use-thread-list-v2-shelf-preferences.ts`, `useThreadListV2.ts` (+ tests) | `threadList.ts`, `thread-list-items.tsx`, `thread-list-row-appearance{,.android}.ts`, `use-thread-list-shelf-preferences.ts`, `useThreadList.ts` | yes (D.1; B.10) |
| #55593 | names `ThreadListV2*`, `THREAD_LIST_V2_*`, `threadListV2*`, `getThreadListV2RowAppearance`, `buildThreadListV2Items`, `useThreadListV2ShelfPreferences` | the same without `V2`; `resolveThreadListV2Status`/`RowStatus` now `resolveThreadListStatus`/`resolveThreadListRowStatus` from `@t3tools/client-runtime/state/thread-status` | yes (B.10; D.1) |
| #55593 | `packages/client-runtime/src/state/threadListV2.ts`; web `sortSidebarV2ProjectGroups` | `packages/client-runtime/src/state/threadListLayout.ts`; the web sort function was renamed, then #57149 moved project sorting out of `Sidebar.logic.ts` into `apps/web/src/hooks/useSidebarProjectGroups.ts` (ranked atoms, `sortLogicalProjectsByRanks`) | yes: Loom's side-thread rule follows to `useSidebarProjectGroups.ts` l.77 (D.2a row 6; DL-4037) |
| #58484 `da1c492a3c9` | `apps/web/src/terminal-links.ts` | `packages/terminal-ghostty/src/links.ts` (`@t3tools/terminal-ghostty/links`; Git: D + A, so UD) | yes (D.2a row 4; D.1) |
| #58484 | `apps/web/src/terminal/ghostty/*` | `packages/terminal-ghostty/src/*` | no |
| #58484 | `apps/web/src/composer-*.ts`, `components/composerSelection.ts`, `components/composerAttachmentInsertion.ts`, `components/chat/composerDraftHistory{,Cache}.ts`, `lib/composerContextReferences.ts` | `packages/client-runtime/src/composerEditor/*` (`@t3tools/client-runtime/composer-editor/<kebab>`; `composerContextReferences` is `inline-context-references`) | one Loom test import (D.3 row 3) |
| #58484 | `apps/web/src/{keyboardLayout,markdown-clipboard,openVsxThemes,vscodeThemeImport}.ts`; `components/settings/{environmentsMap.logic,toolsSettings.logic}.ts`; `components/chat/ThreadDetailsMachineLoad.logic.ts` | `packages/shared/src/{keyboardLayout,markdownClipboard,openVsxThemes,vscodeThemeImport}.ts`; `packages/client-runtime/src/{environmentsMap,toolsSettings,hostStorage}.ts` | no Loom line or import |
| #57744 `1f89f403b3d` | `detectComposerTrigger`, `ComposerTrigger`, `ComposerTriggerKind` and their private helpers in `apps/web/src/composer-logic.ts` | `packages/shared/src/composerTrigger.ts` (re-exported by `composer-logic.ts`) | yes (D.2a row 3) |
| #57524 `37a5312ce85` | the body of `packages/client-runtime/src/state/shell.ts` (1,320 lines) | `packages/client-runtime/src/state/environmentShells.ts` (keyed Effect service); `shell.ts` keeps 179 lines | yes (D.2a row 2) |
| #61862 `048a7c04933` | the pi MCP extension, a template string in `packages/provider-pi/src/server/mcpExtensionSource.ts` | `packages/provider-pi/src/server/mcpExtension.ts`, a real type-checked file fed by `piMcpConfig` and embedded by `apps/server/vite.config.ts` `__T3CODE_PI_MCP_EXTENSION__` | yes (D.2a row 1) |
| #61881 `2a770ded18f` | inline CSS and JavaScript strings (`DIFF_SURFACE_THEME_UNSAFE_CSS`, `CUT_LINES_CSS`, `DIFF_VIEW_UNSAFE_CSS`, `FILE_LINK_REVEAL_UNSAFE_CSS`, desktop `*.html` and JXA strings) | sibling `*.css?inline`, `*.html`, `*.jxa.js` source files | Loom-edited `UserMessageReviewCommentCard.tsx` and `PullRequestCodeTab.tsx` merged clean; no Loom line names a removed constant (`PIERRE_TREE_UNSAFE_CSS` still exported via `pierre-tree-theme.ts`) |
| #57576 `494e65f828b` | inline HTML preview scripts | `packages/shared/src/htmlRender/*.{css,js}` + `assets.generated.ts` (`vp run html-render:generate`) | no (D.5) |
| #61429 `666a16d6bcb` | `apps/web/src/timestampFormat.ts` `formatRelativeTime`, `formatRelativeTimeLabel(iso, nowMs?, resolve?)`, `msUntilRelativeTimeChange`, `relativeTimeElapsedMs`, `RelativeTimeState`; `apps/mobile/src/lib/time.ts` `relativeTime`, `msUntilRelativeTimeChange` | `@t3tools/client-runtime/relative-time` (`packages/client-runtime/src/relativeTime.ts`): `formatRelativeTimeLabel(iso, resolve, nowMs?)` (**argument order changed, resolver required**), `formatCompactRelativeTime`, `formatRelativeTimeSentence` with `askedAgo` and friends; mobile `<RelativeTime timestamp sentence?>` | yes (D.1, D.3) |
| #54122 `0bfb0baf933` | `m`, `setActiveLocale`, `getActiveLocale` exported by `apps/web/src/i18n/messages.ts` | gone (types only); components use `useMessages()`, plain functions `mSource` from `gt-react` | Loom lines in B.8 conflicts (zone rows); no Loom-only file |
| #54122 | `initializeI18n()` exported by `apps/web/src/i18n/initializeI18n.ts` | a side-effect module: `import "~/i18n/initializeI18n";` | yes (D.1) |
| #56276 `c731ea32359` | `useThreadShells(enabled?)` in `apps/web/src/state/entities.ts` | gone; upstream callers use `readThreadShells()`, `useVisibleThreadShells()`, `useQuietThreadShells()` | yes (D.1) |
| #59921 `1de2f522e79` | `apps/web/src/components/chat/timelineMinimapWheel.ts` `forwardWheelToTimeline` | gone: the minimap is portalled into the scroller, so the wheel scrolls it natively | yes (D.1) |
| #55858 `99085e49241` | `apps/server/src/peer/handoff/ThreadHandoff.testkit.ts` `layerUnused` | gone; upstream builds real `ThreadHandoff.layer` and `HandoffImport.layer` in `apps/server/testkit/McpToolkitSupport.ts` | yes (D.1) |
| #56170 `5a1f427aae5` | `ws.ts` handlers in one `layerWsRpc` | per-domain `layer*WsRpc` builders inside the same `ws.ts` (`$U` l.2247 to 3336), Loom-facing handlers at `$U` l.4663 to 4928 | in-file only (D.2b) |
| #36480 | the sidebar row's inline status chain (connection, run status, pending question, top label) in `apps/web/src/components/sidebar/SidebarThreadRow.tsx` | `resolveSidebarThreadStatus(thread, lastVisitedAt, wokeAt, gt)` in the same file (trial @840 to @873) and `ThreadTopStatusLabel`, both also read by the new Ctrl+Tab switcher `apps/web/src/components/recentThreads/RecentThreadSwitcher.tsx` (@366, @412) | yes: Loom's attention-flag override goes inside the function, so the switcher shows it too (D.2b; DL-4035, B.8 SR-2) |
| #57169 | the checkpoint index was prepared at send time | `CheckpointStore.prepareProjectCheckpoint` (trial l.164) prepares it while composing, writing `<git common dir>/t3-checkpoint-prep-<random>/` | a new upstream caller outside Loom's foreign-home guard (D.2d; DL-4054) |

### D.1 Broken imports in Loom-only files

The 51 real rows of `imports.py` plus the ones only `nsscan2.py` finds
(rows 1, 2, 7, 15, 19 and part of 14), by file. "Prod" or
"test" is the file's kind; "727" is what open PR #727 does to the file (D
deletes it, so the row vanishes if #727 lands first; M trims it and the row
stays; blank: untouched). The 16 server test and test-kit rows, and
`seedWorkstream.ts`, are S2a's re-point table, D.1a below, its `sed`
included; they are listed here by file only so the list is closed, and the two
agree on every new specifier.

| # | File | Kind | Old specifier / name | New specifier / name (verified at `$U`) | Owner | 727 |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `apps/server/src/mcpApps/McpAppWake.loom.ts` l.46 | prod | `ProviderAdapter.ProviderAdapterV2SessionRuntime` | `ProviderAdapter.ProviderAdapterSessionRuntime` | pi lane (DL-4016) | |
| 2 | `packages/provider-pi/src/server/mcpApps.loom.ts` l.130, 136, 145, 225 | prod | `ProviderAdapter.ProviderAdapterV2{McpApps,McpTool,McpCallToolResult,TurnInput}` | `ProviderAdapter.ProviderAdapter{McpApps,McpTool,McpCallToolResult,TurnInput}` | pi lane (DL-4016) | |
| 3 | `apps/web/src/components/GoalTasksPanel.tsx` l.27, 356; `apps/web/src/loom/workstreamState.ts` l.18, 30; `apps/web/src/loom/ControlDigestRow.tsx` l.13, 55 | prod | `useThreadShells` from `state/entities` (#56276 deleted it) | **DL-4026 (planner's ruling):** a new Loom-only `apps/web/src/loom/threadShells.ts` exports `useThreadShells(enabled = true)`, reading all thread shells live, tag-hidden ones included (a thread the tag filter hides still gates its workstream's dependencies in `useWorkstreamNodes` and still titles a goal row); `workstreamState.ts` and `GoalTasksPanel.tsx` import it from there. `ControlDigestRow.tsx` uses upstream's `useQuietThreadShells()` from `~/state/entities` (`$U` l.272). B.8's LI-1 is the one place the file is written out | web lane (DL-4026) | |
| 4 | `apps/web/src/loom/ArchivedThreadStatusLine.tsx` l.7, 24; `apps/web/src/loom/SpendTableView.tsx` l.11, 150; `apps/web/src/loom/review/AuthorCard.tsx` l.41, 115, 342; `apps/web/src/loom/threadSearchPaletteItems.tsx` l.15, 67 | prod | `formatRelativeTimeLabel(x)` from `timestampFormat` | B.8's LI-2 is the recipe: `formatRelativeTimeLabel` from `@t3tools/client-runtime/relative-time`, `const messages = useMessages();` in the enclosing component, passed second (`AuthorCard.tsx`'s `rowOf` and `threadSearchPaletteItems.tsx`'s `input` gain a `messages` parameter; `CommandPalette.tsx` @2342 passes it). The resolver is required now and the default `m` is gone | web lane (DL-4027) | |
| 5 | `apps/web/src/loom/documentViewer/main.tsx` l.8, 12 | prod | `import { initializeI18n } from "~/i18n/initializeI18n"` and the call | `import "~/i18n/initializeI18n";` and delete `initializeI18n();` (upstream's form, `apps/web/src/main.tsx` l.1, `epubPreviewMain.tsx` l.1) | web lane | |
| 6 | `apps/web/src/loom/context-viz/timeline/Rail.tsx` l.11 | prod | `forwardWheelToTimeline` from `components/chat/timelineMinimapWheel` (#59921 deleted it) | copy `origin/main`'s `apps/web/src/components/chat/timelineMinimapWheel.ts` (116 lines, Loom never edited it) to `apps/web/src/loom/context-viz/timeline/timelineWheel.ts` with its one import re-pointed to `~/components/chat/timelineScrollTarget` (`isHorizontalWheel` still exported, `$U` l.3); import from `./timelineWheel`. B.6 edit 6 has the command. Converging on upstream's portal is `follow-ups.md` row 46, not merge work | web lane | |
| 7 | `apps/web/src/loom/chatPathScan.ts` l.2 | prod | `FILE_PATH_PATTERN`, `trimClosingDelimiters`, `URL_PATTERN` from `~/terminal-links` (UD) | `@t3tools/terminal-ghostty/links`, after B.7's UD resolution adds Loom's three `export`s to `packages/terminal-ghostty/src/links.ts` (l.49, l.249, l.396 at `$U`), each `// loom:`. `apps/web/package.json` needs upstream's `"@t3tools/terminal-ghostty": "workspace:*"` (trial l.50, inside the lead's conflict: keep both sides) | web lane (DL-4031); the `package.json` line is the lead, opening's (B.1) | |
| 8 | `apps/web/src/preview/fileChangeViewFixtures.tsx` l.16, 73 | prod (dev preview) | `…/Adapters/ClaudeAdapterV2.ts?raw` and its path string | `…/Adapters/ClaudeAdapter.ts?raw` and `"apps/server/src/orchestration-v2/Adapters/ClaudeAdapter.ts"`. A build error, not a type error (`?raw` is typed by an ambient module) | web lane (DL-4016) | |
| 9 | `apps/mobile/src/features/threads/ShelllessSearchResultRow.loom.tsx` l.10, 85 | prod | `relativeTime` from `../../lib/time` (#61429) | `<RelativeTime timestamp={match.updatedAt} />` from `../../components/RelativeTime` (upstream's row form; shows "now" where Loom showed "<1m") | platform lane (DL-4027) | |
| 10 | `ShelllessSearchResultRow.loom.tsx` l.11, `SubThreadSearchResultRow.loom.tsx` l.13, `WorkstreamBadge.loom.tsx` l.27 (all `apps/mobile/src/features/threads/`) | prod | `./thread-list-v2-row-appearance` | `./thread-list-row-appearance` (`selectedThreadRowColors` unchanged) | platform lane (DL-4038) | |
| 11 | `apps/mobile/src/features/threads/threadListV2.loom.test.ts` l.11 to 15 | test | `buildThreadListV2Items`, `resolveThreadListV2RowStatus`, `resolveThreadListV2Status` from `./threadListV2` | Rule T keep (B.10 unmarked edit 6, DL-4047; #727 keeps it): import `buildThreadListItems, resolveThreadListRowStatus, resolveThreadListStatus` from `"./threadList"` and rename the four call sites (platform lane, in place, at the old path); then the lead, closing, `git mv`s it to `threadList.loom.test.ts` (D.7 row 16). It compiles as a unit, so it is S1's, not S2b's | platform lane (content); lead, closing (`git mv`) | |
| 12 | `apps/server/src/dev/seedWorkstream.ts` l.63, 66 to 68, 72 | dev tool | `Adapters/CodexAdapterV2.ts` `CodexProviderCapabilitiesV2`; `ProviderAdapterV2`, `ProviderAdapterV2Event`; `../orchestration-v2/testkit/ProviderReplayHarness.ts` | D.1a, its first two rows. **One owner: S2a**, because it builds on the moved replay harness and only the checker settles its shape; S4's dev-verify seed (`vp run dev:seed`) waits on it | S2a | |
| 13 | `apps/server/src/loom/testkit/loomOrchestratorLayer.ts` | test kit | three rows | D.1a | S2a | M |
| 14 | `apps/server/src/orchestration-v2/runtimeLayer.loom.test.ts`, `Orchestrator.loom.steerFollowUp.test.ts`, `ProviderSessionManager.loom.test.ts`, `ThreadDeletion.loom.test.ts`, `Adapters/PiAdapterV2.loom.test.ts` | test | adapter V2 names, `CodexAdapterV2.ts`, `testkit/ProviderReplayHarness.ts`, `ProviderTurnStartService.testkit.ts`, `PiAdapterV2Driver`/`PiDriver` split | D.1a | S2a | –, –, M, D, M |
| 15 | `apps/server/src/mcpApps/McpAppWake.loom.test.ts` | test | `ProviderAdapter.ProviderAdapterV2*` (namespace) | D.1a | S2a | D |
| 16 | `apps/server/src/loom/projection/loomProjection.test.ts`, `apps/server/src/persistence/ToolOutputImageReclaim.loom.test.ts` | test | `orchestration-v2/testkit/ProjectionReplay.ts` | D.1a | S2a | M, D |
| 17 | `apps/server/src/loom/workstream/consult.test.ts`, `apps/server/src/mcp/toolkits/workstream/capabilities.test.ts` | test | `orchestration-v2/testkit/pullRequestFixtures.ts` | D.1a | S2a | M, D |
| 18 | `apps/server/src/mcp/toolkits/workstream/mcpHttp.testkit.ts` l.61, 149 | test kit | `HandoffTestkit.layerUnused` | D.1a (and `s2-lint-conformance.md` step 1, the allowlist) | S2a | M |
| 19 | `apps/server/src/git/GitWorkflowService.loom.test.ts`, `apps/server/src/workspace/restoreMissingWorktree.loom.test.ts` | test | `ProviderTurnStartService.testkit.ts` `layerRealGit` (UD; not in `imports.py`) | D.1a | S2a | D, D |
| 20 | `apps/server/src/cli/goal.test.ts` l.22, `apps/server/src/cli/loomMigrate.loom.test.ts` l.25 | test | `cli` from `../binCli.ts` | D.1a (`runCliWith(args, { version })`) | S2a | D, D |
| 21 | `packages/provider-pi/src/server/adapter.loom.test.ts` l.12, 49 | test | `makePiAdapter` from `./fakePi.testkit.ts`; `ProviderAdapter.ProviderAdapterV2Event` | D.1a (`makeFakePiAdapter`, `ProviderAdapterEvent`) | S2a | M |
| 22 | `apps/server/stories/sender-note.loom.story.ts` (AU; `origin/main` at `apps/server/src/orchestration-v2/story/specs/`) | test | `../Story.ts` | `git rm` (Rule T, #727 deletes it), after S2a's one-off proof run (B.3's `sender-note.loom.story.ts` row) | lead, closing (`git rm`, D.7 row 15); S2a (one-off proof) | D |
| 23 | `packages/provider-pi/src/server/loomAdapterHooks.loom.ts` l.2, 5 | prod (comments only) | the doc comment names `PiAdapterV2` and `PiAdapterV2.loom.test.ts` | `PiAdapter`; the test file keeps its name unless S2a renames it. No compile effect | pi lane (DL-4016) | |

Not real (24 rows): `evals/loom-handback/cases.ts` (23) and
`evals/review-adjudication/cases.ts` (1) are relative paths inside eval case
text, as in pulls 18 and 19.

#### D.1a Server tests and test kits: the re-point table and its `sed` (S2a)

S2a re-points Loom's server tests, test kits and `apps/server/src/dev/seedWorkstream.ts` at upstream's moved test tree (DL-4016 for tests and test kits). Upstream lifted `stories/`, `replays/`, `testkit/` and `benchmarks/` to the `apps/server` root (#55682, then #55708), dropped "V2" from adapter names (#55591) and deleted two test kits Loom imports (#55682, #55858). The production Loom files with the same names (D.1 rows 1 and 2) are the S1 pi lane's; by S2a they are renamed and the `sed` leaves them alone. "727" is what PR #727 does to the file (D: deletes it, so the row does not arise if #727 has landed; M: trims it, the line survives). "How": `sed` is the command below; "path" and "edit" are by hand.

| File | 727 | Old | New | How |
| --- | --- | --- | --- | --- |
| `apps/server/src/dev/seedWorkstream.ts` | – | `../orchestration-v2/Adapters/CodexAdapterV2.ts` `CodexProviderCapabilitiesV2`; `ProviderAdapterV2`, `ProviderAdapterV2Event` | `../orchestration-v2/Adapters/CodexAdapterSupport.ts` `CodexProviderCapabilities`; `ProviderAdapter`, `ProviderAdapterEvent` | `sed` |
| same | – | `../orchestration-v2/testkit/ProviderReplayHarness.ts` | `../../testkit/ProviderReplayHarness.ts` | path |
| `apps/server/src/loom/testkit/loomOrchestratorLayer.ts` | M | `CodexAdapterV2.ts` `CodexProviderCapabilitiesV2`; `ProviderAdapterV2` | `CodexAdapterSupport.ts` `CodexProviderCapabilities`; `ProviderAdapter` | `sed` |
| same | M | `../../orchestration-v2/ProviderTurnStartService.testkit.ts` (`.layer`) | `../../../testkit/ProviderTurnStartFixtures.ts` (`.layer`; now real isolated SQLite and Git, not mocks) | path |
| `apps/server/src/orchestration-v2/runtimeLayer.loom.test.ts` | – | `./Adapters/CodexAdapterV2.ts`; `ProviderAdapterV2`, `…V2OpenSessionInput`, `…V2SessionRuntime` | `./Adapters/CodexAdapterSupport.ts`; `ProviderAdapter`, `ProviderAdapterOpenSessionInput`, `ProviderAdapterSessionRuntime` | `sed` |
| same | – | `./ProviderTurnStartService.testkit.ts` `layerNoTaskFolders` | `../../testkit/ProviderTurnStartFixtures.ts` `layerNoTaskFolders` | path |
| `apps/server/src/orchestration-v2/Orchestrator.loom.steerFollowUp.test.ts` | – | `./Adapters/CodexAdapterV2.ts`; `ProviderAdapterV2`, `…V2Event`, `…V2TurnInput` | `./Adapters/CodexAdapterSupport.ts`; `ProviderAdapter`, `ProviderAdapterEvent`, `ProviderAdapterTurnInput` | `sed` |
| same | – | `./testkit/ProviderReplayHarness.ts` | `../../testkit/ProviderReplayHarness.ts` | path |
| `apps/server/src/orchestration-v2/ProviderSessionManager.loom.test.ts` | M | `./Adapters/CodexAdapterV2.ts`; `ProviderAdapterV2`, `…V2OpenSessionInput`, `…V2SessionRuntime` | as `runtimeLayer.loom.test.ts` | `sed` |
| `apps/server/src/orchestration-v2/ThreadDeletion.loom.test.ts` | D | `./Adapters/CodexAdapterV2.ts`; `ProviderAdapterV2`; `./testkit/ProviderReplayHarness.ts` | `./Adapters/CodexAdapterSupport.ts`; `ProviderAdapter`; `../../testkit/ProviderReplayHarness.ts` | `sed` + path |
| `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` | M | `ProviderAdapterV2RuntimePolicy`, `ProviderAdapterV2Event`; `makePiAdapterV2` (`@t3tools/provider-pi/server/adapter`) | `ProviderAdapterRuntimePolicy`, `ProviderAdapterEvent`; `makePiAdapter` (same subpath, Loom's export kept) | `sed` |
| same | M | `import { PiAdapterV2Driver, PiDriver } from "@t3tools/provider-pi/server";` | `import { PiAdapterDriver } from "@t3tools/provider-pi/server";` and `import { PiDriver } from "@t3tools/provider-pi/server/driver";` | edit (the `sed` renames the first name; split the import by hand) |
| `apps/server/src/mcpApps/McpAppWake.loom.test.ts` | D | `ProviderAdapter.ProviderAdapterV2RuntimePolicy`, `…V2McpApps`, `…V2SessionRuntime` | `ProviderAdapter.ProviderAdapterRuntimePolicy`, `…McpApps`, `…SessionRuntime` | `sed` |
| `packages/provider-pi/src/server/adapter.loom.test.ts` | M | `makePiAdapter` from `./fakePi.testkit.ts`; `ProviderAdapter.ProviderAdapterV2Event` | `makeFakePiAdapter` (upstream renamed the fake's helper, `fakePi.testkit.ts` l.634 at `$U`); `ProviderAdapter.ProviderAdapterEvent` | `sed` + edit (`makePiAdapter` to `makeFakePiAdapter` in this file only) |
| `apps/server/src/loom/projection/loomProjection.test.ts` | M | `../../orchestration-v2/testkit/ProjectionReplay.ts` | `../../../testkit/ProjectionReplay.ts` | path |
| `apps/server/src/persistence/ToolOutputImageReclaim.loom.test.ts` | D | `../orchestration-v2/testkit/ProjectionReplay.ts` | `../../testkit/ProjectionReplay.ts` | path |
| `apps/server/src/loom/workstream/consult.test.ts` | M | `../../orchestration-v2/testkit/pullRequestFixtures.ts` | `../../../testkit/PullRequestFixtures.ts` (PascalCase; `v2PullRequestThread` unchanged) | path |
| `apps/server/src/mcp/toolkits/workstream/capabilities.test.ts` | D | `../../../orchestration-v2/testkit/pullRequestFixtures.ts` | `../../../../testkit/PullRequestFixtures.ts` | path |
| `apps/server/src/git/GitWorkflowService.loom.test.ts` | D | `../orchestration-v2/ProviderTurnStartService.testkit.ts` `layerRealGit` | `../../testkit/ProviderTurnStartFixtures.ts` `layerRealGit` | path |
| `apps/server/src/workspace/restoreMissingWorktree.loom.test.ts` | D | same | same | path |
| `apps/server/src/mcp/toolkits/workstream/mcpHttp.testkit.ts` | M | `import * as HandoffTestkit from "../../../peer/handoff/ThreadHandoff.testkit.ts"`; `HandoffTestkit.layerUnused,` (l.149) | delete the import; in its place `Layer.mock(ThreadHandoff.ThreadHandoff)({}),` and `Layer.mock(HandoffImport.HandoffImport)({}),`, importing `../../../peer/handoff/ThreadHandoff.ts` and `../../../peer/handoff/HandoffImport.ts` (the file joins Loom's mock list, DL-4046) | edit |
| `apps/server/src/cli/goal.test.ts`, `apps/server/src/cli/loomMigrate.loom.test.ts` | D, D | `import { cli } from "../binCli.ts"`; `Command.runWith(cli, { version: "0.0.0" })(args)` | `import { runCliWith } from "../binCli.ts"`; `runCliWith(args, { version: "0.0.0" })` (upstream's own CLI tests' form; #57461) | edit |
| `apps/server/src/mcp/toolkits/workstream/registration.test.ts` | M | l.156, 192, 264 assert 29 tools | 28 (#731 removed `thread_fork`; already failing on `main`) | edit |
| `apps/server/src/mcp/toolkits/workstream/families.test.ts` | M | the hand-written withheld list (l.128-179) | add `HomeWidgetToolkit` (DL-4011); #727 deletes this case | edit |
| `apps/server/src/cli/usage.test.ts` @109 | – | `ServerConfig` fixture without `remoteEditorSshHost` | add `remoteEditorSshHost: null, // loom: remote editor SSH host on ServerConfig` | edit |

In the same pass: S2a's DL-4046 first step (the four paths join Loom's mock list, `s2-lint-conformance.md` step 1), then `vp run check apps/server packages/provider-pi`.

**The `sed`** (run from the worktree root on the merged tree; it skips any file that exists at `$U`, so upstream's files keep upstream's text):

```
U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
PAT='ProviderAdapterV2|CodexAdapterV2|CodexProviderCapabilitiesV2|makePiAdapterV2|PiAdapterV2Driver'
files=$(git grep -lE "$PAT" -- apps/server/src/dev apps/server/src/loom apps/server/src/git apps/server/src/workspace apps/server/src/persistence 'apps/server/src/**/*.loom.*' 'apps/server/src/mcp/toolkits/workstream' 'packages/provider-pi/src/**/*.loom.*' 'apps/server/src/mcpApps/*.loom.*' | while read f; do git cat-file -e "$U:$f" 2>/dev/null || echo "$f"; done)
sed -i -E 's/\bProviderAdapterV2/ProviderAdapter/g; s/\bCodexProviderCapabilitiesV2\b/CodexProviderCapabilities/g; s#Adapters/CodexAdapterV2\.ts#Adapters/CodexAdapterSupport.ts#g; s/\bmakePiAdapterV2\b/makePiAdapter/g; s/\bPiAdapterV2Driver\b/PiAdapterDriver/g' $files
git grep -nE "$PAT|orchestration-v2/testkit/|ProviderTurnStartService\.testkit|ThreadHandoff\.testkit" -- apps/server packages   # expect only the path rows above until they are done, then nothing
```

`\bProviderAdapterV2` cannot touch `ProviderAdapterRegistryV2` (no `ProviderAdapterV2` substring). The same command is what the S1 pi lane runs over its two production files (DL-4016).

S0 dry-ran the `sed` on copies of `origin/main`'s matching files: 68 lines in 11 files change, all name renames (two of the 11 are the pi lane's production files, a no-op by S2a). Twelve lines still match afterwards: the nine rows marked "path" above, and three **upstream** test files the pathspec also catches on `origin/main` (`apps/server/src/git/linkCreatedPullRequest.test.ts`, `persistence/Migrations/064_CanonicalizeThreadPullRequestLinks.test.ts`, `066_RepairClientSettlementTimestamps.test.ts`), whose merged versions already point at `apps/server/testkit/`; that is why the recipe skips every path that exists at `$U`. Run as written on the trial tree, the filtered list is the same 11 files, none of them upstream's.

### D.2 Code that moved carrying Loom lines (cross-file index)

**Method.** `anchors.py` (Appendix A) takes every `loom` line on `origin/main`
in the 312 Loom-edited upstream files upstream also changed, finds the nearest
preceding non-Loom code line that exists at `$B` (the anchor), and checks the
anchor is still in the same file at `$U` (following renames); where it is not,
it greps `$U` for the anchor elsewhere. 150 anchors are no longer in their
file: 56 in tests (B.3's test rows and the other zones' test rows) and 94 in production
code, of which 67 were rewritten inside the file (the zone rows read them) and
27 match a line elsewhere at `$U`, most of them generic (an import line,
`return nextAttemptId;`). Read one by one, the real moves are below. The zone files hold the per-hunk rows;
this list is what they must not read as "upstream deleted it".

#### D.2a Into another file, with no conflict marker at the new home (silent losses)

| # | Loom lines (`origin/main` unless trial) | Moved to | Loom behaviour that must follow | Owner (rows in) |
| ---: | --- | --- | --- | --- |
| 1 | `packages/provider-pi/src/server/mcpExtensionSource.ts` hunk `c@177` (757 Loom-side lines, 14 `loom`): the withheld-tools set (`origin/main` l.84, 706 to 716, 736 to 749), Loom's `_meta` prose (l.738 to 749), the `node:http` `post()` transport (l.72, 300 to 333, 353, 374), and the stripped orchestration text (l.2, 869) | `packages/provider-pi/src/server/mcpExtension.ts` (#61862, new file, no marker; config reaches it through `piMcpConfig` in `mcpExtensionSource.ts` `$U` l.102 to 120) | withheld tools stay hidden from pi under both names; Loom's tool prose reaches pi; pi's MCP calls survive pi's global undici dispatcher; pi gets no orchestration, PR-linking or browser text (DL-905, DL-3517) | pi lane (DL-4012; B.4 port rows; Gate 1 reads). Taking upstream's side of `c@177` compiles and drops all four |
| 2 | `packages/client-runtime/src/state/shell.ts` hunk `c@30` (1,320 Loom-side lines, 16 `loom`): consult and cache-row stores (`origin/main` l.11 to 13, 41 to 43, 601 to 611), goal items (l.614), the goals cache comparison (l.332), the `loom: true` wire flag (l.1198) | `packages/client-runtime/src/state/environmentShells.ts` (#57524, new file, no marker; trial has **0** `loom` lines there) | live consults, cache rows and goals reach the client store; a goal edit reaches the persisted cache; the server keeps sending Loom's goal items | platform lane (DL-4021; B.9 rows, which give the new-file line numbers; Gate 1 reads) |
| 3 | `apps/web/src/composer-logic.ts` hunks `c@27`, `o@130`, `o@270`: the `"thread"` trigger kind, `threadTriggerStart`, the `!` scan-back in `detectComposerTrigger` (DL-750), and `"handoff" \| "retro"` slash commands | `packages/shared/src/composerTrigger.ts` (#57744; helpers now private) | the `!` thread-reference menu in the web composer | web lane (DL-4028; B.6 rows: a Loom wrapper in `composer-logic.ts` around shared's `detectComposerTrigger`, `"thread"` stays out of `packages/shared` so mobile is untouched) |
| 4 | `apps/web/src/terminal-links.ts` (UD): Loom's `export` on `URL_PATTERN`, `FILE_PATH_PATTERN`, `trimClosingDelimiters` (`origin/main` l.45 to 50, 61, 125) | `packages/terminal-ghostty/src/links.ts` (#58484) | chat path and URL chips detect a path exactly as the terminal does | web lane (DL-4031; B.7 rows), the three marked exports in the package; lead, closing `git rm`s the old path (D.7 row 15); D.1 row 7 |
| 5 | `apps/server/src/orchestration-v2/ProviderTurnStartService.testkit.ts` (UD): Loom's `layerEnvironmentIdentity` (`origin/main` l.37 to 40) | not carried to `apps/server/testkit/ProviderTurnStartFixtures.ts`; its one user is `ProjectionControlReads.test.ts` | thread mentions name their machine in that test | pi lane (B.3's tests: inline it in `ProjectionControlReads.test.ts`, B.3's tests); lead, closing `git rm`s the old path after (D.7 row 15) |
| 6 | `apps/web/src/components/Sidebar.logic.ts` hunk `o@1487` (55/0): `sortLogicalProjectsForSidebar` and `sortSidebarV2ProjectGroups` with Loom's two lines that keep side threads (documents, queries) out of a project's top-level sort (R139) | `apps/web/src/hooks/useSidebarProjectGroups.ts` (#57149, upstream-only file, no marker) l.77, `filterVisibleThreadListThreads(rawThreads, …)` | a side thread nests under its host instead of sorting as a project's top-level thread | web lane (DL-4037; B.8 SL-2; Gate 1 reads). Taking upstream's side of `o@1487` compiles and drops the rule |

#### D.2b Moved inside the same file (zone rows; listed so a hunk with an empty upstream side is not read as a deletion)

| File | Hunks | Upstream's new shape | Loom lines that follow | Zone |
| --- | --- | --- | --- | --- |
| `apps/server/src/ws.ts` | `o@2337` (177/0), `c@2685` (669/1), `o@3524` (997/0) | #56170 split the one handler layer into `layerServerConfigWsRpc` … `layerTerminalWsRpc` (`$U` l.2247 to 3336) and `layerWsRpc` (l.3336) | `ProviderHealthRegistry` read (trial l.2427), "every non-Loom method" (l.2783), DL-89 absolute-file handlers (l.4079), locate-files (l.4109), DT-59 worktree remover (l.4371); the handlers now sit at `$U` l.4663 to 4928 | core lane (DL-4022; B.3) |
| `apps/server/src/binCli.ts` | `c@17`, `c@413` | #57461 lazy subcommands; `./cli/server.ts` is `./cli/serverCommand.ts` | Loom's subcommands enter upstream's lazy table; one `sharedServerCommandFlags` import (trial l.26 and l.50 both import it; keep upstream's `./cli/serverFlags.ts` one) | core lane (DL-4024; B.3) |
| `packages/provider-pi/src/server/driver.ts` | `c@47` area | #55591 | `PiAdapterV2Driver.create` (`origin/main` l.133) is `PiAdapterDriver.create` | pi lane (DL-4015, DL-4016; B.4) |
| `apps/server/src/usage/UsageLimitSources.ts` | trial l.49 conflict | #56301 `bb93db04cc0` moved `windowLimitsModel` to `@t3tools/shared/usageLimits` (upstream's l.22 already imports it) | drop the Loom side's base import `../provider/claudeUsageLimits.ts` (trial l.50) | pi lane (B.4) |
| `apps/mobile/src/features/threads/threadList.ts`, `thread-list-items.tsx` (UU at the new paths) | all | #55593 renames (D.0) | Loom's `threadListV2SearchShelllessItems`, `threadListV2WithSearchSubRows` (trial `threadList.ts` l.473, 490) and their callers in `HomeScreen.tsx` l.117 to 119, 604 to 610 and `ThreadNavigationSidebar.tsx` l.121 to 123, 441 to 458; `relativeTime` at `thread-list-items.tsx` l.56 and l.2499, **outside markers** | platform lane (DL-4038, DL-4027; B.10) |
| `apps/server/src/orchestration-v2/ProviderSessionManager.ts` | `c@285` | #55591 | `ProviderAdapter.ProviderAdapterV2SessionRuntime` (trial l.289) is `…ProviderAdapterSessionRuntime` | pi lane (DL-4016, by agreement with the core lane, which resolves the rest of B.3's hunk) |
| `apps/web/src/components/sidebar/SidebarThreadRow.tsx` | B.8 hunk 3 @1149 (51/13) | #36480 moved the status chain into `resolveSidebarThreadStatus` (trial @840 to @873), shared with the Ctrl+Tab switcher | Loom's attention-flag override (`rowAttentionOf`, `// loom: 3d-3`) goes inside the function, not back inline (B.8 SR-2) | web lane (DL-4035) |

#### D.2c Moved by Git with Loom's lines in them (rename followed; verify, do not re-apply)

| `origin/main` path | Trial path | Loom lines in the trial | State |
| --- | --- | --- | --- |
| `apps/server/src/cli/server.ts` | `apps/server/src/cli/serverCommand.ts` | l.53 to 59 (`refuseWhenHomeIsLive`, DL-87); `config.ts` l.237, 311 still accept it | intact |
| `apps/server/src/orchestration-v2/Adapters/AcpAdapterV2.test.ts` | `…/Adapters/AcpAdapter.test.ts` | l.4081 (DL-3689) | intact |
| `apps/server/src/orchestration-v2/testkit/OrchestratorScenario.ts` | `apps/server/testkit/OrchestratorScenario.ts` | l.16, 140 | intact |
| `apps/server/src/orchestration-v2/testkit/ProviderReplayHarness.ts` | `apps/server/testkit/ProviderReplayHarness.ts` | l.22, 246, 282 | **l.22 path wrong after the move**: `"../../environment/ServerEnvironment.ts"` becomes `"../src/environment/ServerEnvironment.ts"` (platform lane, which owns `apps/server/testkit`; B.5's unmarked edits) |
| `…/testkit/fixtures/simple/pi_output.ts`, `…/fixtures/pi_compaction/output.ts` | `apps/server/testkit/fixtures/…` | l.63; the unmarked `"completed"` at l.51 | intact |
| `apps/server/integration/{transferBudgetV2,wireTransferBenchmark}.integration.test.ts` | `apps/server/benchmarks/…` | UU at the new path | platform lane (B.5 rows) |
| `apps/mobile/src/features/threads/{threadListV2.ts,thread-list-v2-items.tsx}` | `threadList.ts`, `thread-list-items.tsx` | UU at the new path | platform lane (B.10) |

#### D.2d New upstream callers that bypass a Loom guard (no move, same risk)

| # | Upstream's new path | Loom guard it skips | Edit | Owner |
| ---: | --- | --- | --- | --- |
| 1 | #57169: `CheckpointStore.prepareProjectCheckpoint` (trial l.164) prepares the checkpoint index while composing, creating `<git common dir>/t3-checkpoint-prep-<random>/` inside the repository (`GitVcsDriver.ts` trial l.1487 to 1497) | the foreign-home guard (DL-81) that every other `CheckpointStore` mutation calls (`refuseForeignHomeCwd`, trial l.205 to 272): a dev server seeded from the cockpit would write a scratch folder under Carl's live checkout's `.git` | first statement of its body: `yield* refuseForeignHomeCwd("CheckpointStore.prepareProjectCheckpoint", cwd); // loom: no scratch folder in a foreign home's repository (DL-81, DL-4054)` (B.3 unmarked edits) | core lane (DL-4054) |
| 2 | #59373, #57432: `saveIndexRefresh` is now called from two unguarded places in `GitVcsDriverCore.ts` (trial l.5491, l.5540) | the index-swap guard (DL-3145), which wraps only the old caller (trial l.5501) | the guard moves inside `saveIndexRefresh` (trial l.5079), B.5 hunk 5 and its unmarked edit | platform lane (DL-4018) |

### D.3 Loom-added lines in Loom-edited upstream files that break (the "shared broken" rows, and one `imports.py` cannot see)

| # | File (merge state) | Line | Break | Edit | Owner |
| ---: | --- | --- | --- | --- | --- |
| 1 | `apps/mobile/src/features/threads/PendingUserInputCard.tsx` (silent) | trial l.29, 137 to 140 | `relativeTime` gone from `../../lib/time` (#61429) | converge on upstream's own question-age form: `<RelativeTime timestamp={createdAt} sentence={askedAgo} />` (`askedAgo` from `@t3tools/client-runtime/relative-time`; upstream uses it at `apps/mobile/src/features/workflows/WorkflowRunRouteScreen.tsx` l.105). Text becomes "asked 5m ago" (lower case) and ticks. Superseded under DL-4027 (B.10 row) | platform lane (DL-4027) |
| 2 | `apps/server/src/provider/ProviderInstanceRegistryHydration.ts` (silent) | trial l.33 to 36 | `AcpRegistryDriver`, `AcpRegistryDriverEnv` not exported by `@t3tools/provider-acp-registry/server` (#50768) | specifier `@t3tools/provider-acp-registry/server/driver` (`$U` `driver.ts` l.655, 660; upstream's `builtInDrivers.ts` l.1 to 4 uses it) | pi lane (DL-4016; `apps/server/src/provider` is the pi lane's) |
| 3 | `apps/web/src/lib/composerContextRecords.test.ts` (silent) | trial l.12 | `./composerContextReferences` moved (#58484) | `@t3tools/client-runtime/composer-editor/inline-context-references` (`formatInlineContextReference` unchanged; B.6 unmarked edit 11) | web lane (#727: M) |
| 4 | `apps/web/src/components/CommandPaletteThreadItems.tsx` (UU, but this line is **outside** the markers) | trial l.335 | Loom's thread-search row calls `formatRelativeTimeLabel(match.updatedAt, undefined, messages)`, the old `(iso, nowMs, resolve)` order; the file now imports the new `(iso, resolve, nowMs)` one | `formatRelativeTimeLabel(match.updatedAt, messages)` (B.8 CP-1) | web lane (DL-4027) |

### D.4 Upstream deletions Loom still carries

**This class is empty this week.** All 372 "Loom-only files that exist at the
base" are files upstream deleted or renamed between `$B` and `$U` (each one
checked with `git cat-file -e $U:<path>`): 354 Loom never edited, and the
trial has already deleted every one (`loom-only-imports.md`, "in trial tree:
deleted"); 18 Loom edited, of which 10 Git followed to their new path (D.2c)
and 8 are the UD paths in `status-v2.txt`. `git diff --diff-filter=D
--name-only $B $U` intersected with the trial's files is exactly those 8.
The S1 lead's closing `git rm` is the 8 UD paths and the 1 AU path, after the
S1 keeps from them are written (zone rows), plus one `git mv` (B.10's Loom
test); D.7 rows 15 and 16 are the complete commands. Loom-only importers
of the deleted or moved files are D.1 rows 6, 7, 11 to 22.

### D.5 Generated files

| File | This week | Lead, closing |
| --- | --- | --- |
| `apps/web/src/routeTree.gen.ts` | Upstream did not touch it and added, removed or renamed no route (six `M` rows under `apps/web/src/routes/`). The trial holds Loom's version (13 `preview` mentions, Loom's `/preview` route) | Nothing to regenerate. Per DL-3037 the `tanstackRouter` plugin (`apps/web/vite.config.ts` `$U` l.441) rewrites it on a web build; after S3's build, `git diff --quiet -- apps/web/src/routeTree.gen.ts` must succeed (a diff that drops `/preview` is a defect) |
| `packages/shared/src/htmlRender/assets.generated.ts` | New (#57576), then edited by five upstream commits; generated by `vp run html-render:generate` from the adjacent CSS and JS | Nothing: Loom edits none of its inputs (`git diff --name-only $B HEAD -- packages/shared/src/htmlRender packages/shared/scripts` is empty) |
| pi MCP extension (`mcpExtension.ts`) | embedded at build time by `apps/server/vite.config.ts` `$U` l.165 (`__T3CODE_PI_MCP_EXTENSION__`), read from disk in dev and tests | Nothing committed is generated; D.2a row 1's port is source |
| i18n catalogues (`apps/{web,mobile,desktop}/src/i18n/translations/*.json`) | rewritten by #54122 and #61429 | Nothing: Loom edits no catalogue (`git diff --name-only $B HEAD -- 'apps/*/src/i18n/translations/*'` is empty); they merge as upstream's |
| `apps/desktop/src/preview/AnnotationStyles.generated.ts`, `apps/mobile/src/lib/contextChipIcons.generated.ts`, `packages/effect-*/src/_generated/*.gen.ts` | upstream-modified | Nothing: Loom-untouched, merged clean |
| `pnpm-lock.yaml` | 42 hunks | lead, opening (B.1), not this appendix |

### D.6 What the two raw reports contain

- **`loom-only-imports.md`**: 75 broken = 51 real (in D.1 rows 3 to 22: 13
  production files, `seedWorkstream.ts`, and the server and mobile test rows)
  + 24 eval text. "Shared broken
  4" = three files (D.3 rows 1 to 3; the Acp file has two names). The 10
  bare-missing and 18 strict rows are Loom's dependency lines, all declared on
  `origin/main` and all present in the trial (`apps/server/package.json` and
  `evals/package.json` merged silently with them; `apps/web/package.json`'s
  `@tabler/icons-react` and `jsdom` are on Loom's side of its two conflicts,
  trial l.47 and l.114, beside upstream's `@t3tools/terminal-ghostty` and new
  `gt`: keep both sides), except `@acme/bank` and `express` (eval text) and
  `src` (a fixture string in `apps/web/src/preview/fixtures.tsx`). The 12
  "exports Loom-only files need from conflicted files" are Loom-added exports
  the zone rows keep; `terminal-links.ts`'s three move (D.2a row 4) and
  `ProviderTurnStartService.testkit.ts`'s two are re-pointed (D.1 row 19).
- **`dangling-imports.json`**, 52 specifiers in 37 files: real and Loom's are
  D.1 rows 6 to 8, 10 to 22 and D.2c's l.22; in conflicted files, the Loom
  sides of `HomeScreen.tsx`, `ThreadNavigationSidebar.tsx` (B.10), `binCli.ts`,
  `http.test.ts` (B.3), `AgentContextBudget.test.ts` (B.4) and
  `composerContextRecords.test.ts` (D.3). Not Loom's and needing nothing: the
  six `apps/mobile-nitro` entries (template paths in icon scripts, gitignored
  `*.generated.ts`), `workspace-tabs-state.test.ts` l.203 (upstream's own
  `vi.mock` of a deleted module), `WorkflowRuntime.test.ts`,
  `bundledDev.test.ts`, `diffFileOrder.test.ts`,
  `apps/server/src/cli/deferredImports.test.ts` (paths built as strings), and
  `packages/effect-codex-app-server/scripts/generate.ts` (writes
  `schema.gen.ts`).

### D.7 Checklist for S1's lead (closing)

Run in the merge worktree before the commit, from its root. "Empty" means the
command prints nothing. Rows 1 to 13 are proofs the lead reads (the owner made
the edit); rows 15 and 16 are the lead's own `git rm` and `git mv`, the one
complete list of them this pull. Each command was run once as written on the
trial tree, where it prints the hits this appendix lists (count in brackets).

| # | Check | Owner | Proof it is done |
| ---: | --- | --- | --- |
| 1 | No V2 adapter name left in Loom production code (D.1 rows 1, 2, 8; D.2b) | pi lane (web lane for `fileChangeViewFixtures.tsx`) | `git grep -n -E '\bProviderAdapterV2[A-Za-z]*\b\|\bmakePiAdapterV2\b\|\bPiAdapterV2Driver\b\|\bCodexProviderCapabilitiesV2\b\|Adapters/(Codex\|Claude)AdapterV2\.ts' -- apps packages ':!*.test.ts' ':!*.testkit.ts' ':!apps/server/src/loom/testkit' ':!apps/server/src/dev'` is empty (trial: 8, in the two production files, `fileChangeViewFixtures.tsx` and B.3's `ProviderSessionManager.ts` l.289) |
| 2 | pi MCP extension carries Loom's lines (D.2a row 1, DL-4012) | pi lane | `grep -c loom packages/provider-pi/src/server/mcpExtension.ts` prints at least 15, the lines containing `loom` that B.4's edits (a) to (i) write (trial: 0), and `git grep -n 'LOOM_HIDDEN_TOOLS' -- packages/provider-pi/src/server/mcpExtension.ts packages/provider-pi/src/server/mcpExtensionSource.ts` prints the `piMcpConfig` key and its read in `mcpExtension.ts` |
| 3 | client-runtime shell store carries Loom's lines (D.2a row 2, DL-4021) | platform lane | `grep -ci loom packages/client-runtime/src/state/environmentShells.ts` prints 19 and `grep -ci loom packages/client-runtime/src/state/shell.ts` prints 0 (B.9; trial: 0 and 19) |
| 4 | `!` thread trigger kept in web only (D.2a row 3, DL-4028) | web lane | `git grep -n '"thread"' -- apps/web/src/composer-logic.ts` prints the Loom kind; `git grep -n -i 'loom' -- packages/shared/src/composerTrigger.ts` is empty |
| 5 | Chat path scanner reads the terminal package (D.1 row 7; D.2a row 4; DL-4031) | web lane | `git grep -n -B1 -E 'export (const\|function) (URL_PATTERN\|FILE_PATH_PATTERN\|trimClosingDelimiters)' -- packages/terminal-ghostty/src/links.ts` shows three `loom` markers; `git grep -n '~/terminal-links' -- apps/web/src` is empty |
| 6 | Web Loom-only imports re-homed (D.1 rows 3 to 8; D.3 row 4; DL-4026, DL-4027) | web lane | `git grep -n -E '~/terminal-links\|timelineMinimapWheel\|ClaudeAdapterV2\|initializeI18n\(\)\|formatRelativeTimeLabel[^;]*timestampFormat\|formatRelativeTimeLabel\([^)]*undefined\|useThreadShells } from "(\.\./\|~/)state/entities"' -- apps/web/src` is empty (trial: 13), and `git grep -n 'export function useThreadShells' -- apps/web/src/loom/threadShells.ts` prints one line (trial: nothing, the file is new) |
| 7 | Mobile imports re-homed (D.1 rows 9 to 11; D.3 row 1; B.10; DL-4027, DL-4038) | platform lane | `git grep -n -E 'from "[^"]*(/threadListV2\|thread-list-v2-row-appearance\|use-thread-list-v2-shelf-preferences)"\|\{ relativeTime \}' -- apps/mobile/src` is empty (trial: 10) |
| 8 | Driver imports from the `/driver` subpaths (D.3 row 2; B.4) | pi lane | `git grep -n -E 'provider-acp-registry/server"\|\{ PiDriver[^}]*\} from "@t3tools/provider-pi/server"' -- apps/server/src ':!*.test.ts'` is empty (trial: 2, the hydration file and B.4's `builtInDrivers.ts` l.10) |
| 9 | Moved harness import fixed (D.2c) | platform lane | `git grep -n '"../../environment/ServerEnvironment.ts"' -- apps/server/testkit` is empty (trial: 1) |
| 10 | No import of the old CLI server path (D.2b; DL-4024) | core lane | `git grep -n -E '"\./cli/server\.ts"' -- apps/server/src` is empty (trial: 1, inside B.3's conflict) |
| 11 | Side threads follow the sort into `useSidebarProjectGroups.ts` (D.2a row 6; DL-4037) | web lane | `git grep -n 'loom' -- apps/web/src/hooks/useSidebarProjectGroups.ts` prints the `sidebarTopLevelThreads` import and the l.77 call (trial: 0) |
| 12 | Composer-time checkpoint prepare guarded (D.2d; DL-4054) | core lane | `git grep -n -A3 'const prepareProjectCheckpoint' -- apps/server/src/checkpointing/CheckpointStore.ts \| grep refuseForeignHomeCwd` prints one line (trial: 0) |
| 13 | Index swap guarded inside `saveIndexRefresh` (D.2d; DL-4018) | platform lane | `git grep -n -A8 'const saveIndexRefresh = ' -- apps/server/src/vcs/GitVcsDriverCore.ts \| grep -c refuseForeignHomeSideEffect` prints 1 (trial: 0; the guard still wraps one caller at l.5501) |
| 14 | Loom-only import report down to the eval text | lead, closing | after the commit, `python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/imports.py "$PWD" /tmp/imports-after.md` lists, besides the 24 eval rows, only S2a's and S2b's D.1 rows (12 to 21); any other broken row is a missed S1 edit. Runs only after the commit (it reads conflict state) |
| 15 | `git rm` of the nine conflicted paths upstream deleted or Git placed, after the S1 keeps from them are written: `git rm -q --ignore-unmatch -- apps/server/src/orchestration-v2/ProjectSettingsUpgrade.integration.test.ts apps/server/src/orchestration-v2/ProviderTurnStartService.testkit.ts apps/server/src/serverRuntimeStartup.autoPull.test.ts apps/server/stories/sender-note.loom.story.ts apps/web/src/terminal-links.ts packages/client-runtime/src/rpc/session.test.ts packages/client-runtime/src/state/commandPermissions.test.ts packages/client-runtime/src/state/shell-sync.test.ts packages/client-runtime/src/state/wireEfficiency.test.ts` (`--ignore-unmatch` because, if #727 has landed, `commandPermissions.test.ts` and `sender-note.loom.story.ts` are not in conflict; the zone rows for each: B.3 tests, B.5, B.7 DL-4031, B.9) | lead, closing | before: `git ls-files -u -- <the nine paths> \| awk '{print $4}' \| sort -u \| wc -l` prints 9 (trial: 9; each exists on disk); after: `git status --porcelain -- . ':!.repos' \| grep -E '^(UD\|AU\|DU\|UA\|DD\|AA)'` is empty (trial: 9) |
| 16 | `git mv apps/mobile/src/features/threads/threadListV2.loom.test.ts apps/mobile/src/features/threads/threadList.loom.test.ts`, after the platform lane's in-place edit (D.1 row 11; B.10 unmarked edit 6) | lead, closing | before: `git ls-files --error-unmatch apps/mobile/src/features/threads/threadListV2.loom.test.ts && test ! -e apps/mobile/src/features/threads/threadList.loom.test.ts` succeeds (trial: yes, tracked at stage 0, target free); after: `git ls-files apps/mobile/src/features/threads/ \| grep -c 'threadList.loom.test.ts'` prints 1 |
| 17 | Old harness paths gone (S2a's, after the commit) | S2a | `git grep -n -E 'orchestration-v2/(testkit\|story)/\|ProviderTurnStartService\.testkit\|peer/handoff/ThreadHandoff\.testkit\|"\.\./Story\.ts"' -- apps/server packages` is empty (trial: 13) |
| 18 | `routeTree.gen.ts` unchanged by the build (D.5) | lead, closing (proof read at S3) | `git diff --quiet -- apps/web/src/routeTree.gen.ts` after S3's web build |

### D.8 Expected type errors after the merge commit (the closed list)

Type errors in Loom code this merge produces if the named edit is not made, by
the session that fixes them. **This is a floor from static reading, not a
measurement**: S0 runs no checker, and member-level or requirement changes on
upstream services Loom only reads (for example the real SQLite and Git that
`ProviderTurnStartFixtures.layer` now builds) show only under `vp run check`.
Rows owned by an S1 lane should be **absent** when Gate 2 runs `vp run
check`: if one is present, S1 missed an edit, and it goes to S2a (server) or
S2b (client) as a defect. Rows owned by S2a or S2b are **expected**. An error
not here and not in a zone file's "names to expect if a hunk is resolved to
the wrong side" list is **new: investigate it**. Lint findings (the mock ban
of DL-4046, `effecttsgo/*`) are not in this list.

#### Server (Gate 2s; defects to S2a)

| File | Line (trial) | The error | Fixed by |
| --- | --- | --- | --- |
| `apps/server/src/mcpApps/McpAppWake.loom.ts` | l.46 | namespace has no exported member `ProviderAdapterV2SessionRuntime` | pi lane (D.1 row 1, DL-4016) |
| `packages/provider-pi/src/server/mcpApps.loom.ts` | l.130, 136, 145, 225 | no exported member `ProviderAdapterV2McpApps` (and three more) | pi lane (D.1 row 2, DL-4016) |
| `apps/server/src/provider/ProviderInstanceRegistryHydration.ts` | l.33 to 36 | `@t3tools/provider-acp-registry/server` has no exported member `AcpRegistryDriver` | pi lane (D.3 row 2) |
| `apps/server/testkit/ProviderReplayHarness.ts` | l.22 | cannot find module `../../environment/ServerEnvironment.ts` | platform lane (D.2c) |
| `apps/server/src/orchestration-v2/ProjectionControlReads.test.ts` | l.35 | cannot find module `./ProviderTurnStartService.testkit.ts` once the UD path is removed | pi lane (D.2a row 5; B.3 tests) |
| `packages/provider-pi/src/server/mcpExtension.ts` | the ported Loom lines | any name the port uses that `piMcpConfig` does not carry (`LOOM_HIDDEN_TOOLS_ENV`); `node:http` needs its own import there | pi lane (D.2a row 1, DL-4012) |
| Wrong-side names in B.3 source conflicts | `binCli.ts` l.26/50 and `./cli/server.ts` | duplicate identifier `sharedServerCommandFlags` / cannot find module | core lane (D.2b; DL-4024) |
| Wrong-side names in B.3 and B.4 conflicts the pi lane resolves | `ProviderSessionManager.ts` l.289, `UsageLimitSources.ts` l.50, `driver.ts` `PiAdapterV2Driver` | no exported member / duplicate import | pi lane (D.2b; DL-4015, DL-4016) |
| `apps/server/src/dev/seedWorkstream.ts` | l.63, 66 to 68, 72, and `layerWithRegistry` at l.925 if its requirements moved | missing module `CodexAdapterV2.ts`, missing exports `ProviderAdapterV2`, `ProviderAdapterV2Event`, missing module `testkit/ProviderReplayHarness.ts` | **S2a, expected** (D.1 row 12) |
| `apps/server/src/loom/testkit/loomOrchestratorLayer.ts` | l.39, 42, 45, and the layer at l.148 | same three, plus `ProviderTurnStartService.testkit.ts`; requirement changes from the real fixtures layer | **S2a, expected** |
| `apps/server/src/orchestration-v2/{runtimeLayer.loom.test,Orchestrator.loom.steerFollowUp.test,ProviderSessionManager.loom.test,ThreadDeletion.loom.test}.ts`, `Adapters/PiAdapterV2.loom.test.ts` | import blocks; `PiAdapterV2.loom.test.ts` l.61 to 71, 230, 701, 706 | missing modules and V2 names; `PiDriver` not exported by `@t3tools/provider-pi/server` | **S2a, expected** (D.1 row 14) |
| `apps/server/src/mcpApps/McpAppWake.loom.test.ts` | l.60, 70, 114 | V2 names through the namespace | **S2a, expected** (vanishes if #727 has landed) |
| `apps/server/src/loom/projection/loomProjection.test.ts`, `apps/server/src/persistence/ToolOutputImageReclaim.loom.test.ts`, `apps/server/src/loom/workstream/consult.test.ts`, `apps/server/src/mcp/toolkits/workstream/capabilities.test.ts`, `apps/server/src/mcp/toolkits/workstream/mcpHttp.testkit.ts`, `apps/server/src/git/GitWorkflowService.loom.test.ts`, `apps/server/src/workspace/restoreMissingWorktree.loom.test.ts` | import lines | cannot find module (moved or deleted harness) | **S2a, expected** (D.1 rows 16 to 19) |
| `apps/server/src/cli/goal.test.ts`, `apps/server/src/cli/loomMigrate.loom.test.ts` | l.22, l.25 | `binCli.ts` has no exported member `cli` | **S2a, expected** (D.1 row 20) |
| `packages/provider-pi/src/server/adapter.loom.test.ts` | l.12, 49 | `makePiAdapter` is now the real adapter (wrong arguments); V2 event name | **S2a, expected** (D.1 row 21) |
| Upstream test files with Loom lines (B.3's tests the pi lane resolves, B.4, B.5 test rows) | per their rows | per their rows | the zone row's session (B.3's tests, B.4, B.5); what is left after S1 is **S2a, expected** |

#### Client (Gate 2c; defects to S2b)

| File | Line (trial) | The error | Fixed by |
| --- | --- | --- | --- |
| `apps/web/src/components/GoalTasksPanel.tsx`, `apps/web/src/loom/workstreamState.ts`, `apps/web/src/loom/ControlDigestRow.tsx` | l.27, l.18, l.13 | `state/entities` has no exported member `useThreadShells` | web lane (D.1 row 3, DL-4026) |
| `apps/web/src/loom/{ArchivedThreadStatusLine,SpendTableView,threadSearchPaletteItems}.tsx`, `apps/web/src/loom/review/AuthorCard.tsx` | l.7, l.11, l.15, l.41 | `timestampFormat` has no exported member `formatRelativeTimeLabel`; then, if only the import is moved, "expected 2 to 3 arguments" | web lane (D.1 row 4, DL-4027) |
| `apps/web/src/components/CommandPaletteThreadItems.tsx` | l.335 | `undefined` is not assignable to the resolver parameter | web lane (D.3 row 4, DL-4027) |
| `apps/web/src/loom/documentViewer/main.tsx` | l.8 | no exported member `initializeI18n` | web lane (D.1 row 5) |
| `apps/web/src/loom/context-viz/timeline/Rail.tsx` | l.11 | cannot find module `timelineMinimapWheel` | web lane (D.1 row 6) |
| `apps/web/src/loom/chatPathScan.ts` | l.2 | cannot find module `~/terminal-links` (after the `git rm`) | web lane (D.1 row 7, DL-4031) |
| `apps/web/src/composer-logic.ts` and its callers in `ChatComposer.tsx` | B.6 `c@27` | `"thread"` not in `ComposerTriggerKind` if the wrapper is missed; duplicate `detectComposerTrigger` if both sides are kept | web lane (D.2a row 3, DL-4028) |
| `apps/web/src/preview/fileChangeViewFixtures.tsx` | l.16 | **build error, not a type error**: Vite cannot resolve `ClaudeAdapterV2.ts?raw` | web lane (D.1 row 8, DL-4016) |
| `apps/mobile/src/features/threads/ShelllessSearchResultRow.loom.tsx` | l.10, 11 | `lib/time` has no exported member `relativeTime`; cannot find module `./thread-list-v2-row-appearance` | platform lane (D.1 rows 9, 10) |
| `apps/mobile/src/features/threads/{SubThreadSearchResultRow,WorkstreamBadge}.loom.tsx` | l.13, l.27 | cannot find module `./thread-list-v2-row-appearance` | platform lane (D.1 row 10) |
| `apps/mobile/src/features/threads/PendingUserInputCard.tsx` | l.29 | no exported member `relativeTime` | platform lane (D.3 row 1, DL-4027) |
| `apps/mobile/src/features/threads/thread-list-items.tsx`, `HomeScreen.tsx`, `ThreadNavigationSidebar.tsx`, `threadList.ts` | `thread-list-items.tsx` l.56, 2499 (outside markers); `HomeScreen.tsx` l.604 (outside markers); the rest in B.10 conflicts | `relativeTime`; `ThreadListV2ListItem` and the other V2 names | platform lane (B.10; DL-4038) |
| `apps/mobile/src/features/threads/threadListV2.loom.test.ts` (then `threadList.loom.test.ts`) | l.11 to 15 | cannot find module `./threadListV2` | platform lane (D.1 row 11) |
| `packages/client-runtime/src/state/environmentShells.ts` | none | **no type error**: D.2a row 2 is a silent loss the checker cannot see; checklist row 3 is the only guard | platform lane (DL-4021) |
| `apps/web/src/lib/composerContextRecords.test.ts` | l.12 | cannot find module `./composerContextReferences` | web lane (D.3 row 3) |

**Silent, never a type error, so read by Gate 1:** D.2a rows 1 (pi extension:
taking upstream's side compiles), 2 (`environmentShells.ts`: compiles with no
Loom lines) and 6 (side threads in the sort), D.2d (two guards a new upstream
caller bypasses), and the `ws.ts` handler moves of D.2b (an empty upstream side
compiles and drops Loom's handler).
