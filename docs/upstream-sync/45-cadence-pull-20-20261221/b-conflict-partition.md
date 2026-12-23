## Appendix B: exact file-to-zone partition (139 conflicted paths)

Generated from the trial merge (`classify.py`, then `tools/hunks.py`, then the zone patterns in `.artifacts/pull20-measure/assign/zones.py` and `assign/partition.py`; Appendix A). Every conflicted path is in exactly one zone; each zone is one file `bNN-*.md` with a resolution per hunk, and each zone belongs to one S1 session, except B.3, whose source is the core lane's and whose tests are the pi lane's (§2.1, §9). `h` = hunks, `L` = `loom:` lines in the mid-merge file, then each hunk as `[Loom lines/upstream lines kind@<trial line>]`: `c` both sides have content, `o` upstream's side is empty, `B` Loom's side is empty, `A` upstream's side has no code. An `o` or `B` hunk is not a verdict: the zone file says which are upstream deletions, moves or duplicate declarations (§7.1). "UD": Loom modified a file upstream deleted (seven are tests or test kits upstream's test-tree moves removed, §6; the eighth is `apps/web/src/terminal-links.ts`). "AU": a Loom-only story at a path upstream's directory move also claims. "Tests" counts test files, stories, test kits and benchmarks. **"gone with #727"**: the path is not in conflict if Loom PR #727 (the cut of Loom's own tests) lands before S1 (§2.3; 14 paths, measured by a second trial merge).

| S1 session | Zone | File | Paths | Of them tests | Hunks (no lockfile) | `o`, `A`, `B` hunks | Side of 20+ | `loom:` lines | UD or AU | Gone with #727 |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S1 lead, opening | B.1 config, manifests, lockfile, scripts | [`b01-config-toolchain.md`](b01-config-toolchain.md) | 9 | 0 | 11 | 0 | 1 | 52 | 0 | 0 |
| S1 lead, closing | B.2 docs, `AGENTS.md`, `evals/README.md` | [`b02-docs.md`](b02-docs.md) | 4 | 0 | 5 | 0 | 1 | 21 | 0 | 0 |
| S1 core lane (18 source paths); S1 pi lane (15 test paths) | B.3 server core: orchestration, wire, entry | [`b03-server-core.md`](b03-server-core.md) | 33 | 15 | 77 | 14 | 28 | 359 | 3 | 1 |
| S1 pi lane | B.4 providers, pi and usage | [`b04-providers-pi.md`](b04-providers-pi.md) | 14 | 6 | 35 | 1 | 16 | 181 | 0 | 0 |
| S1 platform lane | B.5 server platform: persistence, VCS, keybindings, assets, workspace | [`b05-server-platform.md`](b05-server-platform.md) | 23 | 14 | 37 | 3 | 15 | 126 | 1 | 7 |
| S1 web lane | B.6 web chat, composer, timeline | [`b06-web-chat.md`](b06-web-chat.md) | 12 | 3 | 24 | 3 | 4 | 149 | 0 | 2 |
| S1 web lane | B.7 web panels: files, diff, right panel, preview | [`b07-web-panels.md`](b07-web-panels.md) | 13 | 3 | 20 | 0 | 6 | 196 | 1 | 2 |
| S1 web lane | B.8 web sidebar, palette, routes | [`b08-web-sidebar-settings.md`](b08-web-sidebar-settings.md) | 12 | 0 | 32 | 3 | 7 | 132 | 0 | 0 |
| S1 platform lane | B.9 contracts, shared, client-runtime | [`b09-packages.md`](b09-packages.md) | 10 | 6 | 7 | 0 | 3 | 63 | 4 | 2 |
| S1 platform lane | B.10 mobile | [`b10-mobile-desktop.md`](b10-mobile-desktop.md) | 9 | 1 | 35 | 2 | 6 | 102 | 0 | 0 |
| | **total** | | **139** | **48** | **283** | **26** | **87** | **1381** | **9** | **14** |

### B.1 config, manifests, lockfile, scripts (9) · S1 lead, opening · [`b01-config-toolchain.md`](b01-config-toolchain.md)

- `apps/web/package.json` · 2h · 0L · [1/1c@47] [2/1c@114]
- `knip.jsonc` · 1h · 11L · [19/4c@207]
- `package.json` · 1h · 0L · [3/1c@14]
- `packages/client-runtime/package.json` · 1h · 0L · [3/7c@59]
- `packages/shared/package.json` · 1h · 0L · [19/3c@417]
- `pnpm-lock.yaml` · 42h · taken from upstream whole, never hand-merged
- `pnpm-workspace.yaml` · 2h · 6L · [12/9c@41] [4/2c@311]
- `scripts/dev-runner.ts` · 1h · 14L · [1/1c@839]
- `vite.config.ts` · 2h · 21L · [4/1c@381] [31/1c@912]

### B.2 docs, `AGENTS.md`, `evals/README.md` (4) · S1 lead, closing · [`b02-docs.md`](b02-docs.md)

- `AGENTS.md` · 2h · 6L · [8/10c@100] [6/29c@198]
- `docs/user/providers-claude.md` · 1h · 2L · [1/2c@32]
- `docs/user/source-control.md` · 1h · 10L · [2/2c@191]
- `evals/README.md` · 1h · 3L · [13/9c@7]

### B.3 server core: orchestration, wire, entry (33) · S1 core lane (source); S1 pi lane (tests) · [`b03-server-core.md`](b03-server-core.md)

- `apps/server/src/binCli.ts` · 2h · 4L · [17/30c@17] [39/2c@413]
- `apps/server/src/checkpointing/CheckpointDiffQuery.test.ts` · 1h · 1L · [22/0o@154]
- `apps/server/src/checkpointing/CheckpointStore.ts` · 2h · 10L · [20/1c@16] [4/5c@100]
- `apps/server/src/mcp/OrchestratorMcpService.test.ts` · 1h · 1L · [43/24c@4653]
- `apps/server/src/mcp/OrchestratorMcpService.ts` · 2h · 16L · [0/2B@65] [1/1c@81]
- `apps/server/src/mcp/toolkits/orchestrator/handlers.ts` · 1h · 2L · [3/11c@130]
- `apps/server/src/mcpApps/McpAppRequests.test.ts` · 1h · 2L · [60/6c@164]
- `apps/server/src/orchestration-v2/CheckpointCaptureService.test.ts` · 3h · 5L · [46/4c@292] [486/1c@501] [4/1c@1256]
- `apps/server/src/orchestration-v2/CheckpointRestoreSafety.ts` · 3h · 4L · [3/1c@14] [9/4c@116] [6/5c@143]
- `apps/server/src/orchestration-v2/CheckpointService.test.ts` · 4h · 6L · [2/0o@26] [13/21c@39] [2/1c@362] [89/0o@569]
- `apps/server/src/orchestration-v2/CheckpointService.ts` · 1h · 13L · [13/3c@314]
- `apps/server/src/orchestration-v2/Orchestrator.ts` · 5h · 55L · [5/1c@22] [4/2c@5967] [26/3A@8813] [3/1c@9348] [3/8c@9371]
- `apps/server/src/orchestration-v2/ProjectSettingsUpgrade.integration.test.ts` · UD (deleted upstream, modified by Loom) · 2L
- `apps/server/src/orchestration-v2/ProjectionControlReads.test.ts` · 2h · 3L · [57/0o@255] [89/87c@464]
- `apps/server/src/orchestration-v2/ProjectionStore.ts` · 5h · 38L · [1/1c@2989] [2/2c@7232] [8/3c@7999] [5/1c@9802] [11/7c@14031]
- `apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts` · 1h · 3L · [7/1c@816]
- `apps/server/src/orchestration-v2/ProviderSessionManager.ts` · 3h · 28L · [6/1c@285] [1/1c@759] [19/15c@2180]
- `apps/server/src/orchestration-v2/ProviderTurnStartService.testkit.ts` · UD (deleted upstream, modified by Loom) · 3L
- `apps/server/src/orchestration-v2/ProviderTurnStartService.ts` · 1h · 17L · [3/1c@1889]
- `apps/server/src/orchestration-v2/PullRequestWatchReactor.ts` · 1h · 4L · [1/8c@995]
- `apps/server/src/orchestration-v2/ShellStream.test.ts` · 1h · 4L · [1/3c@24] · gone with #727
- `apps/server/src/orchestration-v2/ThreadLaunchService.ts` · 3h · 7L · [2/1c@18] [2/1c@110] [6/3c@1705]
- `apps/server/src/orchestration-v2/ThreadSearch.test.ts` · 2h · 6L · [1/112c@199] [1/133c@700]
- `apps/server/src/orchestration-v2/ThreadSearch.ts` · 3h · 5L · [14/72c@449] [3/3c@544] [6/6c@578]
- `apps/server/src/orchestration-v2/ThreadSettlementService.ts` · 1h · 19L · [1/7c@555]
- `apps/server/src/orchestration-v2/boundedSnapshotTransport.test.ts` · 1h · 3L · [6/5c@424]
- `apps/server/src/orchestration-v2/http.test.ts` · 1h · 2L · [2/1c@74]
- `apps/server/src/orchestration-v2/restartSteerPrompt.ts` · 1h · 3L · [3/1c@22]
- `apps/server/src/scheduledTasks/ScheduledTaskService.ts` · 1h · 15L · [15/0o@2288]
- `apps/server/src/serverRuntimeStartup.autoPull.test.ts` · UD (deleted upstream, modified by Loom) · 5L
- `apps/server/src/serverRuntimeStartup.test.ts` · 3h · 9L · [5/0o@5] [12/1c@43] [91/45c@511]
- `apps/server/src/ws.test.ts` · 14h · 28L · [9/1c@141] [6/1c@648] [2/0o@836] [357/13c@1705] [15/11c@2199] [28/5c@2458] [117/1c@2585] [16/13c@2722] [192/1c@3470] [46/13c@3682] [9/11c@3827] [9/11c@4553] [35/0o@5140] [35/0o@5491]
- `apps/server/src/ws.ts` · 7h · 36L · [5/97c@1237] [3/4c@1360] [177/0o@2337] [7/1c@2555] [669/1c@2685] [997/0o@3524] [8/0o@7169]

### B.4 providers, pi and usage (14) · S1 pi lane · [`b04-providers-pi.md`](b04-providers-pi.md)

- `apps/server/src/provider/AgentContextBudget.test.ts` · 3h · 9L · [32/60c@45] [40/138c@212] [42/21c@443]
- `apps/server/src/provider/ProviderRegistry.test.ts` · 1h · 17L · [57/160c@3303]
- `apps/server/src/provider/agentContextBudget.json` · 1h · 0L · [3/3c@2]
- `apps/server/src/provider/builtInDrivers.ts` · 1h · 4L · [9/12c@1]
- `apps/server/src/usage/UsageLimitSources.test.ts` · 8h · 9L · [2/1c@39] [5/1c@147] [11/3c@229] [7/23c@329] [231/1c@424] [24/35c@940] [27/4c@1078] [50/1c@1217]
- `apps/server/src/usage/UsageLimitSources.ts` · 4h · 18L · [1/1c@31] [14/1c@49] [14/30c@404] [6/15c@600]
- `apps/server/src/usage/cliproxyApi.test.ts` · 2h · 14L · [2/8c@284] [2/2c@581]
- `packages/provider-core/src/server/managedProvider.ts` · 1h · 12L · [4/1c@406]
- `packages/provider-core/src/server/usageLimits.ts` · 2h · 4L · [2/1c@196] [4/8c@210]
- `packages/provider-pi/src/server/adapter.ts` · 5h · 62L · [2/1c@436] [15/5c@2355] [24/2c@2420] [11/15c@2869] [2/1c@4799]
- `packages/provider-pi/src/server/driver.ts` · 1h · 7L · [14/20c@134]
- `packages/provider-pi/src/server/mcpBridge.testkit.ts` · 1h · 4L · [64/1c@105]
- `packages/provider-pi/src/server/mcpExtensionSource.test.ts` · 2h · 3L · [0/2B@8] [2/53c@88]
- `packages/provider-pi/src/server/mcpExtensionSource.ts` · 3h · 18L · [2/8c@1] [37/19c@109] [757/5c@177]

### B.5 server platform: persistence, VCS, keybindings, assets, workspace (23) · S1 platform lane · [`b05-server-platform.md`](b05-server-platform.md)

- `apps/server/benchmarks/transferBudgetV2.integration.test.ts` · 2h · 7L · [4/1c@71] [14/5c@255]
- `apps/server/benchmarks/wireTransferBenchmark.integration.test.ts` · 1h · 12L · [471/23c@946]
- `apps/server/src/assets/AssetAccess.test.ts` · 3h · 7L · [12/1c@217] [18/19c@904] [12/12c@950]
- `apps/server/src/assets/AssetAccess.ts` · 1h · 9L · [2/2c@67]
- `apps/server/src/background/KeepAwake.test.ts` · 1h · 1L · [30/42c@66] · gone with #727
- `apps/server/src/background/KeepAwake.ts` · 2h · 4L · [41/2c@162] [1/11c@387]
- `apps/server/src/git/GitWorkflowService.ts` · 1h · 7L · [4/4c@544]
- `apps/server/src/keybindings.test.ts` · 1h · 4L · [42/35c@315] · gone with #727
- `apps/server/src/keybindings.ts` · 1h · 1L · [20/11c@616]
- `apps/server/src/persistence/DatabaseMaintenance.ts` · 1h · 2L · [1/4c@400]
- `apps/server/src/persistence/Migrations/066_RepairClientSettlementTimestamps.test.ts` · 1h · 2L · [1/2c@369]
- `apps/server/src/persistence/Sqlite.ts` · 1h · 8L · [9/8c@124]
- `apps/server/src/project/ProjectSetupScriptRunner.test.ts` · 1h · 1L · [8/3c@152]
- `apps/server/src/project/ThreadWorkspaceService.ts` · 1h · 2L · [10/2c@215]
- `apps/server/src/pullRequest/PullRequestWatchService.test.ts` · 3h · 4L · [1/6c@7] [8/0o@136] [54/2c@219]
- `apps/server/src/terminal/Manager.test.ts` · 1h · 5L · [61/3c@1403] · gone with #727
- `apps/server/src/vcs/GitVcsDriver.ts` · 2h · 4L · [3/1c@47] [19/28c@3459]
- `apps/server/src/vcs/GitVcsDriverCore.test.ts` · 1h · 6L · [161/20c@7258] · gone with #727
- `apps/server/src/vcs/GitVcsDriverCore.ts` · 5h · 20L · [7/1c@86] [5/2c@2196] [1/1c@2210] [2/22c@3515] [11/93c@5499]
- `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` · 5h · 14L · [3/0o@168] [25/20c@222] [25/50c@326] [19/22c@916] [17/25c@2173]
- `apps/server/src/workspace/WorkspaceEntries.test.ts` · 1h · 2L · [1/1c@9] · gone with #727
- `apps/server/src/workspace/WorkspaceFileSystem.test.ts` · 1h · 3L · [4/0o@1] · gone with #727
- `apps/server/stories/sender-note.loom.story.ts` · AU (Loom-only file at a path upstream's move also claims) · 1L · gone with #727

### B.6 web chat, composer, timeline (12) · S1 web lane · [`b06-web-chat.md`](b06-web-chat.md)

- `apps/web/src/components/ChatMarkdown.browser.test.tsx` · 1h · 7L · [19/76c@1828] · gone with #727
- `apps/web/src/components/ChatMarkdown.tsx` · 6h · 29L · [12/4c@1211] [4/5c@1565] [12/7c@1582] [4/1c@2510] [4/1c@2526] [8/11c@2766]
- `apps/web/src/components/ChatView.tsx` · 3h · 45L · [11/0o@1421] [7/2c@2607] [2/4c@5053]
- `apps/web/src/components/chat/ComposerPendingUserInputPanel.tsx` · 1h · 5L · [17/10c@277]
- `apps/web/src/components/chat/MarkdownThreadLink.browser.test.tsx` · 1h · 4L · [1/1c@69] · gone with #727
- `apps/web/src/components/chat/MarkdownThreadLink.tsx` · 2h · 8L · [3/3c@17] [2/14c@38]
- `apps/web/src/components/chat/MessagesTimeline.tsx` · 3h · 25L · [7/7c@817] [1/2c@988] [21/18c@2045]
- `apps/web/src/components/chat/ThreadRelationshipsControl.browser.test.tsx` · 1h · 1L · [1/1c@87]
- `apps/web/src/components/chat/TimelineUserMessageRow.tsx` · 1h · 12L · [6/5c@1221]
- `apps/web/src/components/chat/composerFocusRedirect.ts` · 1h · 1L · [6/1c@126]
- `apps/web/src/components/chat/usePendingThreadRequests.ts` · 1h · 7L · [1/1c@75]
- `apps/web/src/composer-logic.ts` · 3h · 5L · [4/6c@27] [26/0o@130] [32/0o@270]

### B.7 web panels: files, diff, right panel, preview (13) · S1 web lane · [`b07-web-panels.md`](b07-web-panels.md)

- `apps/web/src/components/DiffPanel.browser.test.tsx` · 1h · 7L · [1/1c@95]
- `apps/web/src/components/DiffPanel.tsx` · 3h · 67L · [1/6c@1755] [1/1c@1785] [5/1c@2032]
- `apps/web/src/components/chat/ChatRightPanel.tsx` · 1h · 3L · [1/1c@4]
- `apps/web/src/components/chat/RightPanelSurfaceContent.tsx` · 1h · 5L · [2/1c@15]
- `apps/web/src/components/diffs/AnnotatableCodeView.tsx` · 6h · 26L · [12/1c@261] [7/1c@330] [20/2c@372] [10/1c@443] [4/1c@498] [33/37c@615]
- `apps/web/src/components/files/FileBrowserPanel.tsx` · 1h · 22L · [3/1c@199]
- `apps/web/src/components/files/FileMarkdownPreview.tsx` · 2h · 2L · [3/2c@5] [1/7c@17]
- `apps/web/src/components/preview/PreviewView.browser.test.tsx` · 1h · 3L · [45/14c@337] · gone with #727
- `apps/web/src/components/pullRequest/pullRequestDetail.logic.ts` · 1h · 5L · [6/2c@71]
- `apps/web/src/reviewCommentContext.ts` · 1h · 5L · [2/30c@561]
- `apps/web/src/rightPanelStore.test.ts` · 1h · 13L · [19/20c@948] · gone with #727
- `apps/web/src/rightPanelStore.ts` · 1h · 34L · [24/2c@270]
- `apps/web/src/terminal-links.ts` · UD (deleted upstream, modified by Loom) · 4L

### B.8 web sidebar, palette, routes (12) · S1 web lane · [`b08-web-sidebar-settings.md`](b08-web-sidebar-settings.md)

- `apps/web/src/appInit.tsx` · 1h · 1L · [2/3c@300]
- `apps/web/src/components/CommandPalette.tsx` · 1h · 12L · [8/3c@665]
- `apps/web/src/components/CommandPaletteThreadItems.tsx` · 2h · 22L · [13/1c@50] [5/2c@182]
- `apps/web/src/components/Sidebar.logic.ts` · 1h · 5L · [55/0o@1487]
- `apps/web/src/components/Sidebar.tsx` · 10h · 35L · [12/5c@1577] [9/5c@1682] [10/4c@1710] [4/1c@1869] [5/4c@1883] [5/6c@1906] [39/42c@3523] [1/1c@3731] [1/1c@3988] [1/75c@4000]
- `apps/web/src/components/ThreadRouteView.tsx` · 1h · 5L · [5/1c@23]
- `apps/web/src/components/chat/ThreadWorkspaceDialog.tsx` · 4h · 2L · [1/1c@44] [2/1c@56] [1/1c@89] [1/1c@101]
- `apps/web/src/components/sidebar/SidebarThreadRow.tsx` · 6h · 36L · [1/0o@221] [4/3c@740] [51/13c@1149] [50/1c@1734] [2/2c@2569] [1/1c@2703]
- `apps/web/src/hooks/useThreadActionMenu.ts` · 2h · 7L · [9/2c@99] [31/30c@173]
- `apps/web/src/routes/_chat.index.tsx` · 1h · 3L · [3/0o@11]
- `apps/web/src/state/threadWorkspace.ts` · 1h · 2L · [4/2c@92]
- `apps/web/src/state/threads.ts` · 2h · 2L · [1/3c@19] [6/32c@58]

### B.9 contracts, shared, client-runtime (10) · S1 platform lane · [`b09-packages.md`](b09-packages.md)

- `packages/client-runtime/src/connection/driver.ts` · 1h · 5L · [3/1c@112]
- `packages/client-runtime/src/rpc/session.test.ts` · UD (deleted upstream, modified by Loom) · 1L
- `packages/client-runtime/src/state/assets.test.ts` · 1h · 1L · [2/1c@33] · gone with #727
- `packages/client-runtime/src/state/commandPermissions.test.ts` · UD (deleted upstream, modified by Loom) · 2L · gone with #727
- `packages/client-runtime/src/state/shell-sync.test.ts` · UD (deleted upstream, modified by Loom) · 3L
- `packages/client-runtime/src/state/shell.ts` · 2h · 12L · [20/1c@1] [1320/3c@30]
- `packages/client-runtime/src/state/wireEfficiency.test.ts` · UD (deleted upstream, modified by Loom) · 1L
- `packages/contracts/src/orchestrationV2.ts` · 1h · 24L · [1/1c@3662]
- `packages/contracts/src/server.test.ts` · 1h · 3L · [30/28c@885]
- `packages/contracts/src/settings.ts` · 1h · 11L · [1/2c@2287]

### B.10 mobile (9) · S1 platform lane · [`b10-mobile-desktop.md`](b10-mobile-desktop.md)

- `apps/mobile/src/features/home/HomeScreen.tsx` · 7h · 15L · [10/6c@111] [2/1c@452] [2/1c@483] [2/2c@564] [9/1c@1098] [3/1c@1114] [6/8c@1196]
- `apps/mobile/src/features/keyboard/CommandPalette.tsx` · 3h · 15L · [9/1c@62] [22/4c@333] [32/30c@608]
- `apps/mobile/src/features/threads/ThreadDetailScreen.tsx` · 1h · 2L · [6/2c@1098]
- `apps/mobile/src/features/threads/ThreadFeed.tsx` · 7h · 20L · [6/1c@359] [2/14c@1363] [2/1c@2354] [22/0o@2702] [1/7c@3333] [4/0o@4641] [2/1c@5570]
- `apps/mobile/src/features/threads/ThreadNavigationSidebar.tsx` · 7h · 15L · [10/1c@46] [8/6c@115] [23/2c@436] [1/1c@482] [1/1c@498] [4/8c@553] [31/1c@830]
- `apps/mobile/src/features/threads/ThreadWorkspaceSheet.tsx` · 1h · 2L · [3/3c@81]
- `apps/mobile/src/features/threads/thread-list-items.tsx` · 3h · 15L · [4/2c@1617] [3/1c@1738] [10/7c@3268]
- `apps/mobile/src/features/threads/threadList.ts` · 5h · 15L · [1/1c@106] [4/1c@257] [6/1c@314] [66/9c@444] [10/8c@525]
- `apps/mobile/src/lib/filePreview.test.ts` · 1h · 3L · [9/2c@203]
