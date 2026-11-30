## Appendix B: exact file-to-zone partition (108 conflicted paths)

Generated from the trial merge (`classify.py`, then `tools/hunks.py`, then the zone patterns in `.artifacts/pull17-measure/assign/zones.py`; Appendix A). Every conflicted path is in exactly one zone; each zone is one file `bNN-*.md` with a resolution per hunk, and each zone belongs to one S1 session (§2.1, §9). `h` = hunks, `L` = `loom:` lines in the mid-merge file, then each hunk as `[Loom lines/upstream lines kind·L<loom lines>@<trial line>]`: `c` both sides have content, `o` upstream's side is empty, `B` Loom's side is empty, `A` upstream's side has no code. An `o` or `B` hunk is not a verdict: the zone file says which are upstream deletions, moves or duplicate declarations (§7.1). "Both sides" counts the hunks the zone file says need a read of both sides; the rest are mechanical unions or a side taken whole.

| S1 session | Zone | File | Paths | Hunks | Both sides | Side of 20+ | `loom:` lines |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| S1 lead, opening | B.1 config, manifests, lockfile, toolchain | [`b01-config-toolchain.md`](b01-config-toolchain.md) | 10 | 26 | 3 | 0 | 37 |
| S1 lead, closing | B.2 docs and `AGENTS.md` | [`b02-docs.md`](b02-docs.md) | 15 | 23 | 12 | 13 | 31 |
| S1 server lane | B.3 server core: orchestration, settlement, search, entry | [`b03-server-core.md`](b03-server-core.md) | 16 | 24 | 9 | 3 | 196 |
| S1 server lane | B.4 providers, pi and usage | [`b04-providers-usage.md`](b04-providers-usage.md) | 15 | 41 | 15 | 10 | 188 |
| S1 server lane | B.5 VCS, projects, workspace, dev tooling | [`b05-vcs-project-dev.md`](b05-vcs-project-dev.md) | 11 | 21 | 10 | 7 | 101 |
| S1 client lane | B.6 web chat | [`b06-web-chat.md`](b06-web-chat.md) | 13 | 21 | 11 | 3 | 168 |
| S1 client lane | B.7 web panels: files, diff, preview, right panel | [`b07-web-panels.md`](b07-web-panels.md) | 9 | 27 | 15 | 4 | 201 |
| S1 client lane | B.8 web sidebar and palette | [`b08-web-sidebar.md`](b08-web-sidebar.md) | 8 | 28 | 21 | 9 | 118 |
| S1 client lane | B.9 contracts, client-runtime and mobile | [`b09-client-mobile.md`](b09-client-mobile.md) | 11 | 17 | 5 | 4 | 92 |
| | **total** | | **108** | **228** | **101** | **53** | **1132** |

B.1's hunks include the 13 of `pnpm-lock.yaml` (taken from upstream whole, never hand-merged); its side-of-20 count leaves them out.

### B.1 config, manifests, lockfile, toolchain (10) · S1 lead, opening · [`b01-config-toolchain.md`](b01-config-toolchain.md)

- `apps/server/package.json` · 1h · 0L · [2/1c@39]
- `apps/web/package.json` · 1h · 0L · [1/1c@35]
- `apps/web/vite.config.ts` · 3h · 5L · [3/0o·L1@1] [7/1c@20] [5/1c·L1@464]
- `evals/package.json` · 1h · 0L · [3/1c·L2@14]
- `knip.jsonc` · 2h · 9L · [2/0o@86] [6/1c·L2@121]
- `package.json` · 1h · 0L · [2/2c·L1@38]
- `packages/client-runtime/package.json` · 1h · 0L · [3/3c·L2@34]
- `pnpm-lock.yaml` · 13h · 0L · 13 hunks, taken from upstream
- `pnpm-workspace.yaml` · 2h · 5L · [5/3c·L1@45] [6/4c·L1@276]
- `vite.config.ts` · 1h · 18L · [4/8c·L1@434]

### B.2 docs and `AGENTS.md` (15) · S1 lead, closing · [`b02-docs.md`](b02-docs.md)

- `AGENTS.md` · 7h · 6L · [3/1c·L1@21] [24/15c·L7@77] [8/9c·L1@125] [59/14c·L3@148] [5/7c@231] [9/2c·L1@260] [6/0o@318]
- `README.md` · 3h · 1L · [1/7c·L1@17] [1/17c·L1@95] [1/21c@125]
- `docs/README.md` · 2h · 1L · [29/26c·L1@5] [34/29c·L1@76]
- `docs/internals/glossary.md` · 0h · 2L · UD (deleted upstream, modified by Loom)
- `docs/operations/development.md` · 0h · 2L · UD (deleted upstream, modified by Loom)
- `docs/operations/observability.md` · 0h · 3L · UD (deleted upstream, modified by Loom)
- `docs/user/composer.md` · 2h · 2L · [26/6c·L1@136] [49/4c·L1@185]
- `docs/user/keybindings.md` · 1h · 1L · [37/2c·L1@43]
- `docs/user/providers-acp.md` · 1h · 1L · [53/4c·L1@28]
- `docs/user/providers-claude.md` · 2h · 2L · [4/1A·L1@29] [70/1c·L1@62]
- `docs/user/providers-pi.md` · 1h · 1L · [14/3c·L1@31]
- `docs/user/source-control.md` · 1h · 6L · [134/1c·L7@3]
- `docs/user/thread-sidebar.md` · 1h · 1L · [38/2c·L1@70]
- `docs/user/usage.md` · 1h · 1L · [29/1c·L3@51]
- `evals/README.md` · 1h · 1L · [11/8c·L2@7]

### B.3 server core: orchestration, settlement, search, entry (16) · S1 server lane · [`b03-server-core.md`](b03-server-core.md)

- `apps/server/src/cli/config.ts` · 1h · 5L · [24/13c·L2@340]
- `apps/server/src/keybindings.test.ts` · 3h · 2L · [3/10c·L2@55] [7/1c·L1@613] [7/1c·L1@650]
- `apps/server/src/mcp/McpHttpServer.ts` · 1h · 2L · [1/1c·L1@124]
- `apps/server/src/orchestration-v2/CheckpointService.ts` · 1h · 10L · [28/18c·L6@796]
- `apps/server/src/orchestration-v2/Orchestrator.ts` · 2h · 53L · [1/1c·L1@446] [9/14c·L4@16654]
- `apps/server/src/orchestration-v2/ProviderSessionManager.test.ts` · 1h · 4L · [1/16c@4380]
- `apps/server/src/orchestration-v2/ProviderSessionManager.ts` · 2h · 23L · [1/1c·L1@1833] [3/1c·L1@1907]
- `apps/server/src/orchestration-v2/ThreadSearch.test.ts` · 1h · 8L · [1/33c·L1@240]
- `apps/server/src/orchestration-v2/ThreadSearch.ts` · 1h · 6L · [3/2c·L1@547]
- `apps/server/src/orchestration-v2/ThreadSettlementService.ts` · 4h · 18L · [3/2c·L1@408] [5/2c·L1@420] [11/5c·L2@484] [1/11c·L1@514]
- `apps/server/src/orchestration-v2/testkit/ProviderReplayHarness.ts` · 1h · 3L · [2/1c·L1@386]
- `apps/server/src/server.ts` · 2h · 15L · [2/2c·L2@252] [5/3c·L1@821]
- `apps/server/src/serverRuntimeStartup.ts` · 1h · 7L · [1/2c·L1@3]
- `apps/server/src/serverSettings.ts` · 1h · 1L · [9/12c·L1@174]
- `apps/server/src/terminal/Manager.ts` · 1h · 5L · [2/2c·L1@56]
- `apps/server/src/ws.ts` · 1h · 34L · [1/1c·L1@4022]

### B.4 providers, pi and usage (15) · S1 server lane · [`b04-providers-usage.md`](b04-providers-usage.md)

- `apps/server/src/provider/AgentContextBudget.test.ts` · 2h · 4L · [2/1c·L2@23] [2/8c·L2@179]
- `apps/server/src/provider/ProviderRegistry.test.ts` · 2h · 21L · [9/38c·L1@4773] [34/1c·L1@4827]
- `apps/server/src/provider/agentContextBudget.json` · 1h · 0L · [3/3c@2]
- `apps/server/src/usage/UsageLimitSources.ts` · 2h · 14L · [2/1c·L2@33] [63/1c·L4@158]
- `apps/server/src/usage/cliproxyApi.test.ts` · 15h · 23L · [1/1c@225] [1/1c·L1@264] [1/1c·L1@303] [1/1c@367] [1/1c·L1@391] [1/1c@507] [1/1c·L1@669] [1/1c·L1@701] [1/1c·L1@722] [1/3c·L1@748] [89/0o·L2@770] [1/3c·L1@871] [22/0o·L1@882] [1/1c·L1@918] [1/1c@967]
- `apps/server/src/usage/cliproxyApi.ts` · 6h · 24L · [19/1c·L3@25] [9/0o·L3@61] [86/16c·L6@664] [5/14c·L4@774] [12/9c·L1@800] [12/3c·L2@828]
- `apps/web/src/components/usage/UsageLimitsPooled.tsx` · 1h · 4L · [7/4c·L1@706]
- `packages/contracts/src/providerInstance.ts` · 1h · 3L · [25/4c·L4@74]
- `packages/contracts/src/providerUsageLimits.ts` · 1h · 3L · [3/20c·L1@152]
- `packages/provider-core/src/server/IdAllocator.ts` · 1h · 6L · [2/7c·L1@265]
- `packages/provider-core/src/server/managedProvider.test.ts` · 2h · 2L · [9/15c·L1@745] [78/24c·L1@778]
- `packages/provider-core/src/server/managedProvider.ts` · 3h · 12L · [29/16c·L1@73] [10/4c·L1@324] [12/1c·L2@579]
- `packages/provider-pi/src/server/adapter.ts` · 2h · 52L · [4/1c·L2@3378] [3/3c·L2@3632]
- `packages/provider-pi/src/server/mcpExtensionSource.ts` · 1h · 18L · [4/5c·L2@503]
- `packages/provider-pi/src/server/rpc.ts` · 1h · 2L · [1/2c·L1@15]

### B.5 VCS, projects, workspace, dev tooling (11) · S1 server lane · [`b05-vcs-project-dev.md`](b05-vcs-project-dev.md)

- `apps/server/scripts/migrate-dev-db.ts` · 4h · 23L · [9/1c·L2@23] [6/70c@136] [3/5c·L1@334] [1/1c@835]
- `apps/server/src/checkpointing/CheckpointStore.ts` · 1h · 8L · [1/1A·L1@96]
- `apps/server/src/project/ProjectSetupScriptRunner.ts` · 1h · 13L · [2/1c·L2@16]
- `apps/server/src/project/RepositoryIdentityResolver.test.ts` · 1h · 2L · [23/28c@251]
- `apps/server/src/vcs/GitVcsDriver.ts` · 2h · 3L · [7/12c@439] [4/67c·L1@1364]
- `apps/server/src/vcs/GitVcsDriverCore.ts` · 3h · 16L · [205/326c·L4@3218] [10/23c·L1@6916] [2/2c@8209]
- `apps/server/src/vcs/VcsStatusBroadcaster.ts` · 2h · 16L · [18/1c·L1@1044] [0/84B@1157]
- `apps/server/src/workspace/WorkspaceEntries.ts` · 1h · 3L · [5/1c·L1@119]
- `apps/server/src/workspace/WorkspaceSearchIndex.ts` · 1h · 5L · [8/1c·L1@155]
- `packages/shared/src/DrainableWorker.test.ts` · 1h · 2L · [222/20c·L2@130]
- `scripts/dev-runner.test.ts` · 4h · 10L · [1/3c@10] [1/1c@1022] [1/3c@1084] [2/2c@1144]

### B.6 web chat (13) · S1 client lane · [`b06-web-chat.md`](b06-web-chat.md)

- `apps/web/src/components/ChatMarkdown.tsx` · 2h · 29L · [1/1c·L1@686] [1/1c·L1@2019]
- `apps/web/src/components/ChatView.tsx` · 4h · 42L · [1/1c·L1@2870] [1/1c·L1@2956] [1/1c·L1@2973] [13/12c·L1@4065]
- `apps/web/src/components/GitActionsControl.tsx` · 1h · 6L · [4/9c·L1@1749]
- `apps/web/src/components/chat/ComposerFooterControls.tsx` · 1h · 14L · [3/4c·L3@21]
- `apps/web/src/components/chat/MarkdownThreadLink.tsx` · 1h · 7L · [2/1c·L1@25]
- `apps/web/src/components/chat/MessagesTimeline.tsx` · 3h · 25L · [1/2c·L1@1005] [7/5c·L1@1130] [3/2c·L1@1482]
- `apps/web/src/components/chat/ModelPickerContent.tsx` · 1h · 7L · [1/1c·L1@717]
- `apps/web/src/components/chat/OpenInPicker.tsx` · 2h · 4L · [118/1c·L1@64] [7/1c·L1@246]
- `apps/web/src/components/chat/TimelineAssistantRows.tsx` · 1h · 4L · [7/1c·L2@26]
- `apps/web/src/components/chat/TimelineUserMessageRow.tsx` · 2h · 14L · [3/1c·L3@102] [17/12c·L1@938]
- `apps/web/src/components/chat/UserMessageContextChips.tsx` · 1h · 14L · [31/33c·L1@86]
- `apps/web/src/composer-logic.test.ts` · 1h · 1L · [13/16c·L1@272]
- `apps/web/src/reviewCommentContext.test.ts` · 1h · 1L · [127/43c·L1@91]

### B.7 web panels: files, diff, preview, right panel (9) · S1 client lane · [`b07-web-panels.md`](b07-web-panels.md)

- `apps/web/src/components/DiffPanel.tsx` · 2h · 39L · [1/1c·L1@1003] [1/2c·L1@1905]
- `apps/web/src/components/diffs/AnnotatableCodeView.tsx` · 4h · 20L · [15/3c·L3@109] [2/2c·L2@155] [1/1c·L1@243] [2/1c·L2@304]
- `apps/web/src/components/files/FileBrowserPanel.tsx` · 3h · 22L · [1/1c·L1@360] [1/2c·L1@404] [1/1c·L1@526]
- `apps/web/src/components/files/FileMarkdownPreview.tsx` · 2h · 1L · [3/2c·L1@4] [0/9B@26]
- `apps/web/src/components/files/FilePreviewPanel.browser.test.tsx` · 1h · 2L · [1/10c·L1@201]
- `apps/web/src/components/files/FilePreviewPanel.tsx` · 10h · 62L · [2/2c·L1@62] [1/1c·L1@75] [13/2c·L1@257] [2/1c·L1@733] [35/0o·L2@1305] [87/20c·L8@1369] [13/2c·L3@1655] [40/12c·L13@1826] [4/7c·L1@2109] [25/12c·L3@2320]
- `apps/web/src/components/preview/PreviewView.tsx` · 1h · 7L · [7/1c·L2@112]
- `apps/web/src/rightPanelStore.test.ts` · 3h · 15L · [4/3c·L1@1011] [8/1c·L1@1035] [10/1c·L1@1052]
- `apps/web/src/rightPanelStore.ts` · 1h · 33L · [15/12c@1206]

### B.8 web sidebar and palette (8) · S1 client lane · [`b08-web-sidebar.md`](b08-web-sidebar.md)

- `apps/web/src/components/CommandPalette.tsx` · 1h · 11L · [5/6c·L4@264]
- `apps/web/src/components/CommandPaletteThreadItems.tsx` · 6h · 18L · [1/1c·L1@18] [5/2c·L1@43] [1/17c·L1@96] [6/5c·L2@144] [12/2c·L3@165] [32/1c·L1@238]
- `apps/web/src/components/Sidebar.logic.ts` · 1h · 8L · [2/1c·L1@620]
- `apps/web/src/components/Sidebar.tsx` · 4h · 29L · [27/2c·L3@1637] [2/5c·L1@2907] [14/7c·L1@3519] [89/47c·L1@3551]
- `apps/web/src/components/sidebar/SidebarThreadRow.tsx` · 13h · 41L · [14/1c·L11@160] [9/1c·L2@358] [12/8c·L4@898] [12/14c·L4@980] [47/15c·L5@1436] [12/14c·L2@1807] [62/69c·L2@1851] [18/13c·L2@2102] [13/16c·L1@2202] [64/3c·L1@2267] [9/17c·L2@2382] [20/7c·L2@2602] [57/2c·L1@2660]
- `apps/web/src/hooks/useThreadActionMenu.test.ts` · 1h · 4L · [2/1c·L1@62]
- `apps/web/src/hooks/useThreadActionMenu.ts` · 1h · 5L · [43/0o·L4@173]
- `apps/web/src/state/threads.ts` · 1h · 2L · [1/2c·L1@52]

### B.9 contracts, client-runtime and mobile (11) · S1 client lane · [`b09-client-mobile.md`](b09-client-mobile.md)

- `apps/mobile/src/Stack.tsx` · 1h · 2L · [9/3c·L1@832]
- `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` · 5h · 8L · [2/2c·L1@226] [19/0o·L1@889] [5/1c·L1@1088] [2/1c·L1@1103] [2/4c·L1@1243]
- `apps/mobile/src/features/threads/ThreadNavigationSidebar.tsx` · 2h · 12L · [1/1c·L1@15] [2/3c·L1@117]
- `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` · 1h · 3L · [117/0o·L1@1038]
- `apps/mobile/src/features/threads/thread-list-v2-items.tsx` · 2h · 10L · [1/5c·L1@107] [150/3c·L3@1671]
- `apps/mobile/src/features/threads/threadListV2.ts` · 1h · 11L · [1/2c·L1@323]
- `packages/client-runtime/src/state/commandPermissions.test.ts` · 1h · 2L · [57/13c·L5@183]
- `packages/client-runtime/src/state/threadSearch.ts` · 1h · 7L · [1/1c·L1@156]
- `packages/contracts/src/orchestrationV2.ts` · 1h · 21L · [1/1c·L1@3486]
- `packages/contracts/src/server.ts` · 1h · 11L · [10/2c·L1@931]
- `packages/shared/src/serverSettings.ts` · 1h · 5L · [26/6c·L3@649]
