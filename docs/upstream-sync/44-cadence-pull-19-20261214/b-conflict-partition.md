## Appendix B: exact file-to-zone partition (131 conflicted paths)

Generated from the trial merge (`classify.py`, then `tools/hunks.py`, then the zone patterns in `.artifacts/pull19-measure/assign/zones.py` and `assign/partition.py`; Appendix A). Every conflicted path is in exactly one zone; each zone is one file `bNN-*.md` with a resolution per hunk, and each zone belongs to one S1 session (§2.1, §9). `h` = hunks, `L` = `loom:` lines in the mid-merge file, then each hunk as `[Loom lines/upstream lines kind@<trial line>]`: `c` both sides have content, `o` upstream's side is empty, `B` Loom's side is empty, `A` upstream's side has no code. An `o` or `B` hunk is not a verdict: the zone file says which are upstream deletions, moves or duplicate declarations (§7.1). "UD": Loom modified a file upstream deleted (all six are server tests that upstream's story-testing rewrite removed, §6.4). "Tests" counts test files and the test harness `testkit/ProviderReplayHarness.ts`.

| S1 session | Zone | File | Paths | Of them tests | Hunks (no lockfile) | `o`, `A`, `B` hunks | Side of 20+ | `loom:` lines | UD |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S1 lead, opening | B.1 config, manifests, lockfile, scripts | [`b01-config-toolchain.md`](b01-config-toolchain.md) | 7 | 1 | 6 | 1 | 1 | 7 | 0 |
| S1 lead, closing | B.2 docs, `AGENTS.md`, `README.md` | [`b02-docs.md`](b02-docs.md) | 5 | 0 | 5 | 0 | 2 | 12 | 0 |
| S1 core lane | B.3 server core: orchestration, wire, entry | [`b03-server-core.md`](b03-server-core.md) | 28 | 14 | 50 | 15 | 13 | 296 | 6 |
| S1 core lane | B.4 providers and pi | [`b04-providers-pi.md`](b04-providers-pi.md) | 11 | 3 | 24 | 3 | 7 | 115 | 0 |
| S1 platform lane | B.5 server platform: persistence, VCS, workspace, terminal, dev | [`b05-server-platform.md`](b05-server-platform.md) | 18 | 9 | 27 | 3 | 10 | 108 | 0 |
| S1 web lane | B.6 web chat, composer, timeline | [`b06-web-chat.md`](b06-web-chat.md) | 16 | 2 | 33 | 8 | 9 | 191 | 0 |
| S1 web lane | B.7 web panels: files, diff, right panel, preview | [`b07-web-panels.md`](b07-web-panels.md) | 14 | 1 | 30 | 4 | 2 | 265 | 0 |
| S1 web lane | B.8 web sidebar, palette, settings | [`b08-web-sidebar-settings.md`](b08-web-sidebar-settings.md) | 12 | 2 | 27 | 1 | 5 | 142 | 0 |
| S1 platform lane | B.9 contracts, shared, client-runtime | [`b09-packages.md`](b09-packages.md) | 11 | 2 | 13 | 2 | 2 | 61 | 0 |
| S1 platform lane | B.10 mobile and desktop | [`b10-mobile-desktop.md`](b10-mobile-desktop.md) | 9 | 0 | 15 | 3 | 6 | 71 | 0 |
| | **total** | | **131** | **34** | **230** | **40** | **57** | **1268** | **6** |

### B.1 config, manifests, lockfile, scripts (7) · S1 lead, opening · [`b01-config-toolchain.md`](b01-config-toolchain.md)

- `apps/mobile/vite.config.ts` · 1h · 2L · [2/1c@36]
- `apps/web/package.json` · 1h · 0L · [2/1c@123]
- `package.json` · 1h · 0L · [2/0o@40]
- `patches/@pierre__diffs@1.7.0-beta.4.patch` · 1h · 2L · [14/46c@1]
- `pnpm-lock.yaml` · 33h · taken from upstream whole, never hand-merged
- `scripts/check-changed.ts` · 1h · 1L · [4/13c@619]
- `scripts/lib/cli-external-packages.test.ts` · 1h · 2L · [1/2c@136]

### B.2 docs, `AGENTS.md`, `README.md` (5) · S1 lead, closing · [`b02-docs.md`](b02-docs.md)

- `AGENTS.md` · 1h · 6L · [37/4c@136]
- `README.md` · 1h · 1L · [1/3c@42]
- `docs/operations/00_development.md` · 1h · 3L · [2/2c@74]
- `docs/user/diagnostics.md` · 1h · 1L · [1/1c@10]
- `docs/user/thread-sidebar.md` · 1h · 1L · [40/2c@108]

### B.3 server core: orchestration, wire, entry (28) · S1 core lane · [`b03-server-core.md`](b03-server-core.md)

- `apps/server/src/cli/server.ts` · 1h · 1L · [7/8c@49]
- `apps/server/src/mcp/OrchestratorMcpService.ts` · 1h · 16L · [7/0o@167]
- `apps/server/src/orchestration-v2/CheckpointCaptureService.test.ts` · 3h · 5L · [4/0o@326] [4/0o@847] [4/0o@1325]
- `apps/server/src/orchestration-v2/CheckpointRestoreSafety.test.ts` · 1h · 1L · [58/131c@491]
- `apps/server/src/orchestration-v2/DelegatedCompletionDelivery.test.ts` · UD (deleted upstream, modified by Loom) · 1L
- `apps/server/src/orchestration-v2/Orchestrator.ts` · 4h · 55L · [1/6c@1910] [2/4c@18819] [3/2A@18837] [1/1c@20123]
- `apps/server/src/orchestration-v2/ProviderEventIngestor.test.ts` · 2h · 2L · [10/0o@29] [1918/1c@81]
- `apps/server/src/orchestration-v2/ProviderSessionManager.test.ts` · 1h · 4L · [1162/0o@1951]
- `apps/server/src/orchestration-v2/ProviderSessionManager.ts` · 5h · 27L · [131/22c@841] [7/1c@2162] [8/4c@2241] [13/0o@3831] [1/1c@3883]
- `apps/server/src/orchestration-v2/ProviderTurnControlService.test.ts` · UD (deleted upstream, modified by Loom) · 3L
- `apps/server/src/orchestration-v2/ProviderTurnStartService.test.ts` · UD (deleted upstream, modified by Loom) · 9L
- `apps/server/src/orchestration-v2/ProviderTurnStartService.ts` · 2h · 17L · [3/2c@484] [10/0o@1753]
- `apps/server/src/orchestration-v2/RestartContinuation.test.ts` · UD (deleted upstream, modified by Loom) · 2L
- `apps/server/src/orchestration-v2/ShellStream.ts` · 1h · 10L · [1/2c@622]
- `apps/server/src/orchestration-v2/ThreadFork.execution.test.ts` · UD (deleted upstream, modified by Loom) · 0L
- `apps/server/src/orchestration-v2/ThreadLaunchService.ts` · 1h · 7L · [94/88c@1610]
- `apps/server/src/orchestration-v2/ThreadSearch.test.ts` · 2h · 6L · [2/15c@191] [1/110c@596]
- `apps/server/src/orchestration-v2/ThreadSearch.ts` · 2h · 5L · [3/2c@407] [3/2c@429]
- `apps/server/src/orchestration-v2/ThreadSettlementService.test.ts` · 1h · 6L · [1712/0o@328]
- `apps/server/src/orchestration-v2/ThreadSettlementService.ts` · 4h · 18L · [3/2c@386] [5/2c@398] [2/1c@473] [1/18c@505]
- `apps/server/src/orchestration-v2/legacy/LegacyV1ThreadImporter.ts` · 4h · 17L · [19/23c@361] [48/12c@771] [1/4c@852] [1/1c@874]
- `apps/server/src/orchestration-v2/runtimeLayer.test.ts` · 2h · 9L · [2939/0o@3526] [170/0o@8105]
- `apps/server/src/orchestration-v2/runtimeLayer.ts` · 4h · 12L · [3/0o@158] [2/0o@202] [7/1c@213] [2/0o@238]
- `apps/server/src/orchestration-v2/testkit/ProviderReplayHarness.ts` · 4h · 5L · [5/1c@41] [8/12c@370] [57/1c@421] [138/3c@485]
- `apps/server/src/orchestration-v2/testkit/ProviderSwitch.integration.test.ts` · UD (deleted upstream, modified by Loom) · 1L
- `apps/server/src/scheduledTasks/ScheduledTaskService.ts` · 2h · 15L · [1/1c@818] [5/2c@1938]
- `apps/server/src/serverRuntimeStartup.ts` · 1h · 7L · [18/15c@237]
- `apps/server/src/ws.ts` · 2h · 35L · [5/1c@1222] [9/8c@4662]

### B.4 providers and pi (11) · S1 core lane · [`b04-providers-pi.md`](b04-providers-pi.md)

- `apps/server/src/provider/ProviderOrchestrationAdapterInfrastructure.test.ts` · 1h · 1L · [0/41B@10]
- `apps/server/src/provider/agentContextBudget.json` · 1h · 0L · [3/3c@2]
- `packages/provider-core/src/server/IdAllocator.ts` · 2h · 7L · [9/13c@325] [6/1c@386]
- `packages/provider-core/src/server/ProviderAdapter.ts` · 1h · 4L · [2/2c@89]
- `packages/provider-pi/src/server/adapter.test.ts` · 4h · 2L · [59/2c@559] [42/2c@799] [224/5c@2558] [53/2c@3033]
- `packages/provider-pi/src/server/adapter.ts` · 7h · 65L · [2/1c@4] [1/4c@653] [9/5c@1591] [3/11c@2593] [1/2c@3326] [4/2c@3868] [5/7c@4172]
- `packages/provider-pi/src/server/driver.ts` · 1h · 8L · [7/0o@47]
- `packages/provider-pi/src/server/mcpExtensionSource.test.ts` · 1h · 3L · [2/48c@90]
- `packages/provider-pi/src/server/mcpExtensionSource.ts` · 4h · 18L · [1/7c@2] [2/14c@23] [1/4c@95] [0/8B@893]
- `packages/provider-pi/src/server/rpc.ts` · 1h · 3L · [2/2c@94]
- `packages/provider-pi/src/server/textGeneration.ts` · 1h · 4L · [24/9c@139]

### B.5 server platform: persistence, VCS, workspace, terminal, dev (18) · S1 platform lane · [`b05-server-platform.md`](b05-server-platform.md)

- `apps/server/scripts/migrate-dev-db.ts` · 2h · 24L · [5/13c@173] [7/8c@267]
- `apps/server/src/background/KeepAwake.test.ts` · 2h · 1L · [1/1c@4] [32/105c@44]
- `apps/server/src/background/KeepAwake.ts` · 1h · 4L · [32/54c@160]
- `apps/server/src/keybindings.test.ts` · 1h · 3L · [42/22c@315]
- `apps/server/src/keybindings.ts` · 1h · 1L · [12/10c@601]
- `apps/server/src/persistence/DatabaseMaintenance.ts` · 2h · 2L · [1/1c@25] [13/33c@360]
- `apps/server/src/persistence/Sqlite.test.ts` · 2h · 4L · [8/1c@21] [18/51c@165]
- `apps/server/src/persistence/Sqlite.ts` · 2h · 8L · [3/8c@12] [2/0o@95]
- `apps/server/src/process/externalLauncher.test.ts` · 1h · 1L · [44/34c@1092]
- `apps/server/src/pullRequest/PullRequestWatchService.test.ts` · 2h · 4L · [1/3c@147] [18/32c@347]
- `apps/server/src/terminal/Manager.test.ts` · 1h · 5L · [9/4c@2221]
- `apps/server/src/terminal/Manager.ts` · 1h · 6L · [3/4c@2002]
- `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` · 1h · 14L · [52/144c@817]
- `apps/server/src/vcs/VcsStatusBroadcaster.ts` · 3h · 17L · [10/1c@281] [30/4c@879] [0/123B@1309]
- `apps/server/src/workspace/WorkspaceEntries.test.ts` · 1h · 2L · [1/1c@9]
- `apps/server/src/workspace/WorkspaceFileSystem.test.ts` · 1h · 3L · [2/1A@1]
- `apps/server/src/workspace/WorkspaceFileSystem.ts` · 2h · 6L · [12/5c@38] [5/1c@513]
- `apps/server/src/workspace/restoreMissingWorktree.ts` · 1h · 3L · [6/1c@347]

### B.6 web chat, composer, timeline (16) · S1 web lane · [`b06-web-chat.md`](b06-web-chat.md)

- `apps/web/src/components/ChatMarkdown.browser.test.tsx` · 2h · 7L · [1/4c@775] [19/42c@1437]
- `apps/web/src/components/ChatMarkdown.tsx` · 3h · 29L · [7/1c@170] [7/1c@1038] [5/37c@1079]
- `apps/web/src/components/ChatView.tsx` · 6h · 46L · [1/0o@16] [2/2c@1398] [1/0o@2883] [20/0o@3065] [1/1c@4944] [2/3c@4956]
- `apps/web/src/components/chat/ChatComposer.tsx` · 1h · 19L · [4/1c@73]
- `apps/web/src/components/chat/ChatHeader.tsx` · 1h · 7L · [1/1c@236]
- `apps/web/src/components/chat/ComposerPendingUserInputPanel.tsx` · 2h · 6L · [10/17c@276] [4/1c@429]
- `apps/web/src/components/chat/MarkdownFileLink.tsx` · 1h · 3L · [26/2c@393]
- `apps/web/src/components/chat/MarkdownThreadLink.browser.test.tsx` · 1h · 4L · [3/2c@30]
- `apps/web/src/components/chat/MessagesTimeline.tsx` · 1h · 25L · [7/14c@782]
- `apps/web/src/components/chat/TimelineUserMessageRow.tsx` · 4h · 14L · [4/10c@359] [28/0o@380] [4/4c@623] [6/21c@1154]
- `apps/web/src/components/chat/TimelineV2EventRow.tsx` · 2h · 2L · [4/0o@11] [2/1c@95]
- `apps/web/src/components/chat/UserMessageContextChips.tsx` · 5h · 14L · [0/2B@9] [9/0o@26] [6/1c@80] [19/1c@614] [91/0o@691]
- `apps/web/src/components/chat/timelineMinimapItems.ts` · 1h · 3L · [3/3c@64]
- `apps/web/src/components/chat/useThreadLifecycle.tsx` · 1h · 1L · [2/2c@531]
- `apps/web/src/composer-logic.ts` · 1h · 4L · [30/3c@316]
- `apps/web/src/lib/composerContextRecords.ts` · 1h · 7L · [31/12c@489]

### B.7 web panels: files, diff, right panel, preview (14) · S1 web lane · [`b07-web-panels.md`](b07-web-panels.md)

- `apps/web/src/closedViewStore.ts` · 1h · 4L · [3/1c@68]
- `apps/web/src/components/DiffPanel.browser.test.tsx` · 1h · 5L · [4/0o@91]
- `apps/web/src/components/DiffPanel.tsx` · 4h · 65L · [7/2c@334] [1/1c@782] [3/7c@1406] [4/1c@1430]
- `apps/web/src/components/RightPanelTabs.tsx` · 7h · 23L · [1/2c@196] [1/2c@396] [1/1c@411] [1/13c@492] [1/12c@1495] [1/1c@2068] [1/1c@2081]
- `apps/web/src/components/chat/RightPanelSurfaceContent.tsx` · 1h · 5L · [8/3c@51]
- `apps/web/src/components/diffs/AnnotatableCodeView.tsx` · 1h · 20L · [3/0o@333]
- `apps/web/src/components/files/FileBrowserPanel.tsx` · 1h · 22L · [2/5c@407]
- `apps/web/src/components/files/FileMarkdownPreview.tsx` · 1h · 1L · [0/2B@30]
- `apps/web/src/components/files/FilePreviewPanel.tsx` · 4h · 63L · [13/13c@273] [8/1c@1406] [11/8c@1599] [21/9c@2515]
- `apps/web/src/components/preview/PreviewView.tsx` · 1h · 7L · [7/1c@120]
- `apps/web/src/reviewCommentContext.ts` · 2h · 4L · [1/3c@256] [2/2c@560]
- `apps/web/src/rightPanelStore.ts` · 2h · 35L · [2/1c@361] [0/23B@1167]
- `apps/web/src/state/queries.ts` · 1h · 8L · [1/2c@23]
- `apps/web/src/terminal-links.ts` · 3h · 3L · [4/3c@45] [3/5c@64] [6/8c@128]

### B.8 web sidebar, palette, settings (12) · S1 web lane · [`b08-web-sidebar-settings.md`](b08-web-sidebar-settings.md)

- `apps/web/src/components/CommandPalette.tsx` · 4h · 12L · [1/1c@67] [1/1c@98] [1/0o@138] [2/1c@635]
- `apps/web/src/components/Sidebar.tsx` · 4h · 36L · [3/1c@785] [9/23c@1480] [13/5c@3325] [5/1c@3365]
- `apps/web/src/components/ThreadSearchMatch.tsx` · 1h · 5L · [6/1c@9]
- `apps/web/src/components/settings/ArchivedThreadsPanel.tsx` · 5h · 15L · [1/1c@7] [26/4c@273] [14/1c@384] [6/29c@449] [41/86c@501]
- `apps/web/src/components/settings/settingsSearch.test.ts` · 1h · 1L · [5/12c@105]
- `apps/web/src/components/sidebar/SidebarThreadRow.tsx` · 2h · 36L · [5/1c@692] [83/13c@1030]
- `apps/web/src/components/usage/UsageLimitsPooled.tsx` · 1h · 4L · [1/1c@14]
- `apps/web/src/hooks/useThreadActionMenu.ts` · 3h · 7L · [4/2c@58] [5/4c@99] [1/1c@133]
- `apps/web/src/modelSelection.test.ts` · 1h · 10L · [7/5c@14]
- `apps/web/src/modelSelection.ts` · 3h · 8L · [1/5c@137] [1/3c@155] [1/8c@308]
- `apps/web/src/routes/__root.tsx` · 1h · 6L · [12/1c@80]
- `apps/web/src/state/threads.ts` · 1h · 2L · [1/3c@58]

### B.9 contracts, shared, client-runtime (11) · S1 platform lane · [`b09-packages.md`](b09-packages.md)

- `packages/client-runtime/src/connection/driver.ts` · 1h · 5L · [6/19c@361]
- `packages/client-runtime/src/state/assets.test.ts` · 1h · 2L · [1/1c@11]
- `packages/client-runtime/src/state/orchestrationV2Projection.ts` · 1h · 2L · [4/1c@343]
- `packages/client-runtime/src/state/shell-sync.test.ts` · 1h · 3L · [33/42c@388]
- `packages/client-runtime/src/state/threadSearch.ts` · 1h · 7L · [0/2B@16]
- `packages/contracts/src/composerContext.ts` · 1h · 3L · [7/11c@174]
- `packages/contracts/src/model.ts` · 1h · 4L · [1/1c@145]
- `packages/contracts/src/settings.ts` · 1h · 12L · [100/0o@2493]
- `packages/shared/src/String.ts` · 1h · 1L · [16/1c@1]
- `packages/shared/src/composerContextReferences.ts` · 1h · 14L · [9/2c@18]
- `packages/shared/src/threadLinks.ts` · 3h · 8L · [1/13c@74] [2/2c@234] [3/8c@284]

### B.10 mobile and desktop (9) · S1 platform lane · [`b10-mobile-desktop.md`](b10-mobile-desktop.md)

- `apps/desktop/src/preview/Manager.ts` · 1h · 1L · [2/0o@2601]
- `apps/mobile/src/features/keyboard/CommandPalette.tsx` · 2h · 15L · [9/3c@64] [28/30c@595]
- `apps/mobile/src/features/threads/PendingUserInputCard.tsx` · 2h · 4L · [6/2c@130] [30/0o@245]
- `apps/mobile/src/features/threads/ThreadHeader.tsx` · 2h · 4L · [13/11c@127] [23/20c@180]
- `apps/mobile/src/features/threads/thread-list-v2-items.tsx` · 1h · 15L · [10/1c@3144]
- `apps/mobile/src/features/threads/thread-search-match.tsx` · 2h · 7L · [2/29c@43] [32/3c@91]
- `apps/mobile/src/features/threads/threadListV2.ts` · 2h · 15L · [7/0o@72] [2/1c@111]
- `apps/mobile/src/features/usage/UsageLimitsPooled.tsx` · 2h · 2L · [1/1c@15] [23/1c@577]
- `apps/mobile/src/state/queries.ts` · 1h · 8L · [2/3c@34]
