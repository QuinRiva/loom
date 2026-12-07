## Appendix B: exact file-to-zone partition (174 conflicted paths)

Generated from the trial merge (`classify.py`, then `tools/hunks.py`, then the zone patterns in `.artifacts/pull18-measure/assign/zones.py` and `assign/partition.py`; Appendix A). Every conflicted path is in exactly one zone; each zone is one file `bNN-*.md` with a resolution per hunk, and each zone belongs to one S1 session (§2.1, §9). `h` = hunks, `L` = `loom:` lines in the mid-merge file, then each hunk as `[Loom lines/upstream lines kind·L<loom lines>@<trial line>]`: `c` both sides have content, `o` upstream's side is empty, `B` Loom's side is empty, `A` upstream's side has no code. An `o` or `B` hunk is not a verdict: the zone file says which are upstream deletions, moves or duplicate declarations (§7.1). This pull 89 of the 99 `o` hunks sit in test files and are upstream's deletion of about 21,000 tests (#49319, §6.1); each is a Rule T call (§7.1). "UD": Loom modified a file upstream deleted (all seven are tests).

| S1 session | Zone | File | Paths | Of them tests | Hunks (no lockfile) | `o` hunks | Side of 20+ | `loom:` lines | UD |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| S1 lead, opening | B.1 config, manifests, lockfile | [`b01-config-toolchain.md`](b01-config-toolchain.md) | 7 | 0 | 8 | 0 | 0 | 10 | 0 |
| S1 lead, closing | B.2 docs, `AGENTS.md`, `README.md` | [`b02-docs.md`](b02-docs.md) | 3 | 0 | 6 | 0 | 1 | 9 | 0 |
| S1 server lane | B.3 server core: orchestration, wire, entry | [`b03-server-core.md`](b03-server-core.md) | 24 | 14 | 45 | 15 | 23 | 249 | 2 |
| S1 server lane | B.4 providers, pi and usage | [`b04-providers-usage.md`](b04-providers-usage.md) | 17 | 12 | 42 | 20 | 26 | 120 | 0 |
| S1 server lane | B.5 VCS, projects, assets, dev tooling | [`b05-vcs-project-dev.md`](b05-vcs-project-dev.md) | 15 | 8 | 27 | 15 | 19 | 120 | 0 |
| S1 web lane | B.6 web chat, composer, timeline | [`b06-web-chat.md`](b06-web-chat.md) | 30 | 12 | 43 | 14 | 15 | 249 | 1 |
| S1 web lane | B.7 web panels: files, diff, right panel, preview | [`b07-web-panels.md`](b07-web-panels.md) | 16 | 9 | 52 | 14 | 23 | 213 | 0 |
| S1 web lane | B.8 web sidebar, palette, settings | [`b08-web-sidebar-settings.md`](b08-web-sidebar-settings.md) | 17 | 8 | 29 | 5 | 7 | 135 | 3 |
| S1 phone and packages lane | B.9 contracts, shared, client-runtime | [`b09-packages.md`](b09-packages.md) | 25 | 11 | 30 | 12 | 13 | 145 | 0 |
| S1 phone and packages lane | B.10 mobile and desktop | [`b10-mobile-desktop.md`](b10-mobile-desktop.md) | 20 | 3 | 42 | 4 | 12 | 130 | 1 |
| | **total** | | **174** | **77** | **324** | **99** | **139** | **1380** | **7** |

### B.1 config, manifests, lockfile (7) · S1 lead, opening · [`b01-config-toolchain.md`](b01-config-toolchain.md)

- `apps/server/package.json` · 2h · 0L · [2/2c@38] [1/3c@76]
- `apps/web/package.json` · 1h · 0L · [2/1c@122]
- `apps/web/vite.config.ts` · 1h · 5L · [4/5c·L1@247]
- `package.json` · 1h · 0L · [1/1c·L1@40]
- `packages/shared/package.json` · 1h · 0L · [15/7c·L12@375]
- `pnpm-lock.yaml` · 41h · taken from upstream whole, never hand-merged
- `pnpm-workspace.yaml` · 2h · 5L · [5/3c·L1@46] [3/1c·L1@283]

### B.2 docs, `AGENTS.md`, `README.md` (3) · S1 lead, closing · [`b02-docs.md`](b02-docs.md)

- `AGENTS.md` · 4h · 6L · [8/9c·L1@103] [37/4c@148] [4/4c@200] [3/3c@238]
- `README.md` · 1h · 1L · [1/1c@13]
- `docs/user/composer.md` · 1h · 2L · [1/2c·L1@192]

### B.3 server core: orchestration, wire, entry (24) · S1 server lane · [`b03-server-core.md`](b03-server-core.md)

- `apps/server/src/binCli.test.ts` · UD (deleted upstream, modified by Loom) · 2L
- `apps/server/src/cli/feedback.test.ts` · UD (deleted upstream, modified by Loom) · 1L
- `apps/server/src/mcp/toolkits/core.test.ts` · 1h · 1L · [132/0o·L1@536]
- `apps/server/src/observability/Observability.ts` · 1h · 2L · [3/2c·L1@86]
- `apps/server/src/orchestration-v2/Orchestrator.control-reads.test.ts` · 1h · 2L · [51/0o·L1@993]
- `apps/server/src/orchestration-v2/Orchestrator.ts` · 3h · 53L · [3/1c·L2@8483] [4/2c·L2@8505] [6/6c·L1@9808]
- `apps/server/src/orchestration-v2/ProjectionStore.ts` · 1h · 36L · [2/6c·L1@2]
- `apps/server/src/orchestration-v2/ProviderEventIngestor.test.ts` · 1h · 3L · [285/0o·L1@229]
- `apps/server/src/orchestration-v2/ProviderSessionManager.test.ts` · 1h · 4L · [5/4c·L1@784]
- `apps/server/src/orchestration-v2/ProviderSessionManager.ts` · 3h · 27L · [8/1c·L5@95] [2/1c·L2@558] [22/2c·L3@3789]
- `apps/server/src/orchestration-v2/PullRequestWatchReactor.ts` · 1h · 4L · [9/8c·L2@582]
- `apps/server/src/orchestration-v2/RestartContinuation.test.ts` · 1h · 2L · [75/0o·L1@940]
- `apps/server/src/orchestration-v2/ShellStream.test.ts` · 1h · 3L · [17/117c@240]
- `apps/server/src/orchestration-v2/ShellStream.ts` · 4h · 10L · [8/6c·L2@316] [9/6c·L2@437] [2/2c·L1@469] [11/1c·L1@658]
- `apps/server/src/orchestration-v2/ThreadSearch.test.ts` · 5h · 9L · [80/36c·L3@185] [40/0o·L1@365] [1/80c·L1@478] [222/0o·L2@603] [141/81c·L2@876]
- `apps/server/src/orchestration-v2/http.ts` · 3h · 2L · [2/1c·L1@50] [1/0o·L1@123] [1/2c·L1@131]
- `apps/server/src/orchestration-v2/runtimeLayer.test.ts` · 2h · 9L · [171/0o·L1@6087] [70/0o·L1@8539]
- `apps/server/src/orchestration-v2/testkit/ProviderReplayHarness.ts` · 1h · 5L · [2/6c·L1@501]
- `apps/server/src/process/externalLauncher.test.ts` · 1h · 1L · [221/0o·L3@931]
- `apps/server/src/pullRequest/PullRequestWatchService.test.ts` · 1h · 4L · [1/7c·L1@118]
- `apps/server/src/serverSettings.test.ts` · 3h · 8L · [2/0o·L1@5] [36/0o·L2@89] [110/0o·L1@513]
- `apps/server/src/terminal/Manager.ts` · 1h · 5L · [11/0o·L1@3776]
- `apps/server/src/ws.test.ts` · 5h · 22L · [11/30c·L6@254] [40/516c@714] [12/80c·L1@1277] [84/32c·L1@2968] [90/0o·L1@3617]
- `apps/server/src/ws.ts` · 4h · 34L · [1/3c·L1@1669] [2/2c·L1@1974] [6/21c·L1@2457] [2/39c·L1@2652]

### B.4 providers, pi and usage (17) · S1 server lane · [`b04-providers-usage.md`](b04-providers-usage.md)

- `apps/server/src/provider/CodexProvider.test.ts` · 1h · 1L · [27/0o·L1@286]
- `apps/server/src/provider/ProviderRegistry.test.ts` · 9h · 23L · [107/0o·L1@1357] [98/0o·L1@2477] [244/0o·L2@2690] [134/0o·L1@3070] [282/0o·L1@3335] [21/30c·L2@3881] [0/13B@3973] [242/47c·L3@3998] [102/0o·L2@4294]
- `apps/server/src/provider/agentContextBudget.json` · 1h · 0L · [3/3c@2]
- `apps/server/src/provider/builtInDrivers.ts` · 2h · 4L · [9/11c·L1@1] [3/24c·L2@30]
- `apps/server/src/provider/providerCompatibility.test.ts` · 1h · 1L · [101/0o·L1@151]
- `apps/server/src/usage/UsageLimitSources.test.ts` · 2h · 5L · [1/2c@28] [225/0o·L2@343]
- `apps/server/src/usage/UsageLimitSources.ts` · 3h · 16L · [2/0o·L1@27] [0/78B@148] [77/15c·L2@480]
- `apps/server/src/usage/UsageService.test.ts` · 1h · 2L · [29/0o·L1@1665]
- `apps/server/src/usage/cliproxyApi.test.ts` · 6h · 21L · [47/7c·L2@146] [3/2c·L1@208] [40/0o·L1@269] [14/0o·L1@332] [204/0o·L5@503] [34/0o·L2@742]
- `apps/server/src/usage/cliproxyApi.ts` · 3h · 24L · [2/0o@16] [11/5c·L3@32] [19/3c·L1@593]
- `packages/provider-acp-registry/src/server/driver.test.ts` · 1h · 2L · [88/0o·L2@959]
- `packages/provider-core/src/server/managedProvider.test.ts` · 1h · 2L · [274/0o·L1@806]
- `packages/provider-core/src/server/managedProvider.ts` · 7h · 11L · [2/2c·L1@38] [4/4c@159] [1/1c·L1@195] [66/78c·L3@386] [20/18c·L1@582] [9/4c·L1@716] [2/1c·L1@908]
- `packages/provider-pi/src/server/adapter.test.ts` · 1h · 2L · [113/0o·L3@1573]
- `packages/provider-pi/src/server/mcpExtensionSource.test.ts` · 1h · 3L · [2/34c·L2@76]
- `packages/provider-pi/src/server/status.test.ts` · 1h · 1L · [1/1c@349]
- `packages/provider-pi/src/server/textGeneration.test.ts` · 1h · 2L · [57/0o·L2@115]

### B.5 VCS, projects, assets, dev tooling (15) · S1 server lane · [`b05-vcs-project-dev.md`](b05-vcs-project-dev.md)

- `apps/server/scripts/migrate-dev-db.test.ts` · 2h · 3L · [47/0o·L1@260] [315/0o·L1@343]
- `apps/server/scripts/migrate-dev-db.ts` · 1h · 24L · [0/32B@88]
- `apps/server/src/assets/AssetAccess.test.ts` · 5h · 12L · [6/25c@114] [110/17c·L1@835] [76/0o·L1@1035] [68/0o·L1@1519] [137/0o·L3@1812]
- `apps/server/src/assets/AssetAccess.ts` · 1h · 9L · [13/16c@1094]
- `apps/server/src/git/GitManager.test.ts` · 1h · 2L · [169/0o·L1@806]
- `apps/server/src/project/ProjectService.ts` · 1h · 9L · [1/1c·L1@27]
- `apps/server/src/project/ProjectSetupScriptRunner.ts` · 1h · 12L · [4/4c·L1@775]
- `apps/server/src/project/RepositoryIdentityResolver.test.ts` · 1h · 2L · [130/0o@115]
- `apps/server/src/vcs/GitVcsDriver.ts` · 1h · 3L · [6/24c·L1@3000]
- `apps/server/src/vcs/GitVcsDriverCore.test.ts` · 1h · 4L · [267/0o·L1@5064]
- `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` · 1h · 11L · [384/0o·L3@806]
- `apps/server/src/workspace/WorkspaceFileSystem.test.ts` · 1h · 3L · [41/0o·L1@146]
- `packages/source-control-github/src/server/gitHubGraphQlClient.ts` · 1h · 1L · [3/1c·L1@64]
- `scripts/dev-runner.test.ts` · 8h · 10L · [1/0o@9] [8/1c·L1@22] [85/1c·L2@135] [52/8c·L2@242] [221/0o·L1@331] [121/0o@573] [26/0o@879] [16/0o·L1@992]
- `scripts/dev-runner.ts` · 1h · 15L · [4/4c·L1@341]

### B.6 web chat, composer, timeline (30) · S1 web lane · [`b06-web-chat.md`](b06-web-chat.md)

- `apps/web/src/components/ChatMarkdown.browser.test.tsx` · 3h · 13L · [35/0o·L3@641] [88/0o·L3@700] [38/0o·L2@1124]
- `apps/web/src/components/ChatMarkdown.tsx` · 3h · 29L · [7/1c·L3@162] [5/1c·L1@1144] [42/1c·L2@1849]
- `apps/web/src/components/ChatView.tsx` · 2h · 42L · [9/2c·L2@3711] [4/2c·L1@4329]
- `apps/web/src/components/ThreadNotificationCoordinator.tsx` · 1h · 5L · [2/4c·L1@248]
- `apps/web/src/components/ThreadRouteView.tsx` · 1h · 5L · [3/5c·L1@177]
- `apps/web/src/components/chat/BackgroundWorkDetails.browser.test.tsx` · 1h · 3L · [120/0o·L2@43]
- `apps/web/src/components/chat/ComposerPendingUserInputPanel.direction.browser.test.tsx` · UD (deleted upstream, modified by Loom) · 1L
- `apps/web/src/components/chat/MarkdownThreadLink.browser.test.tsx` · 1h · 4L · [89/21c·L1@175]
- `apps/web/src/components/chat/MarkdownThreadLink.tsx` · 1h · 7L · [14/1c·L1@146]
- `apps/web/src/components/chat/MessagesTimeline.tsx` · 1h · 25L · [7/48c·L4@764]
- `apps/web/src/components/chat/ThreadNow.tsx` · 3h · 5L · [2/1c·L1@4] [7/1c·L1@77] [1/0o@130]
- `apps/web/src/components/chat/TimelineAssistantRows.tsx` · 2h · 4L · [4/11c·L1@56] [8/3c·L1@269]
- `apps/web/src/components/chat/TimelineUserMessageRow.tsx` · 1h · 14L · [6/5c·L1@1042]
- `apps/web/src/components/chat/TimelineWorkGroupRows.tsx` · 2h · 6L · [5/1A·L1@261] [5/2c·L1@284]
- `apps/web/src/components/chat/UserMessageContextChips.tsx` · 2h · 14L · [6/1c·L1@22] [8/3c·L3@600]
- `apps/web/src/components/chat/useComposerMenuItems.ts` · 1h · 8L · [4/2c·L1@134]
- `apps/web/src/components/chat/usePendingThreadRequests.ts` · 1h · 7L · [1/1c·L1@72]
- `apps/web/src/components/composerContextPresentation.tsx` · 1h · 7L · [3/10c·L1@460]
- `apps/web/src/composer-logic.test.ts` · 1h · 1L · [16/1c·L1@212]
- `apps/web/src/composer-logic.ts` · 1h · 4L · [5/3c·L2@28]
- `apps/web/src/composerDraftStore.test.ts` · 1h · 2L · [77/0o·L1@1313]
- `apps/web/src/lib/composerContextRecords.test.ts` · 2h · 5L · [7/0o@9] [53/0o·L2@307]
- `apps/web/src/markdown-links.test.ts` · 1h · 5L · [29/0o·L1@47]
- `apps/web/src/markdown/wordsHast.test.ts` · 1h · 2L · [6/0o·L1@4]
- `apps/web/src/modelSelection.test.ts` · 3h · 11L · [320/2c·L5@71] [47/0o@544] [154/0o·L2@678]
- `apps/web/src/modelSelection.ts` · 1h · 7L · [9/3c@128]
- `apps/web/src/onboarding/welcomePage.logic.test.ts` · 1h · 1L · [14/3c·L1@53]
- `apps/web/src/reviewCommentContext.test.ts` · 1h · 1L · [268/0o·L1@98]
- `apps/web/src/reviewCommentContext.ts` · 1h · 8L · [196/0o·L2@61]
- `apps/web/src/terminal-links.ts` · 2h · 3L · [5/10c·L1@47] [6/12c·L1@97]

### B.7 web panels: files, diff, right panel, preview (16) · S1 web lane · [`b07-web-panels.md`](b07-web-panels.md)

- `apps/web/src/closedViewStore.test.ts` · 1h · 1L · [70/0o·L2@31]
- `apps/web/src/components/DiffPanel.tsx` · 9h · 39L · [2/19c·L1@582] [1/14c·L1@648] [11/9c·L2@685] [14/12c·L2@724] [3/6c·L1@906] [17/9c·L6@1011] [4/4c·L1@1258] [34/34c·L4@1448] [7/1c·L3@2019]
- `apps/web/src/components/ReopenClosedViewShortcut.browser.test.tsx` · 1h · 3L · [182/0o·L2@229]
- `apps/web/src/components/RightPanelTabs.browser.test.tsx` · 1h · 2L · [55/0o·L2@85]
- `apps/web/src/components/files/FileBrowserPanel.tsx` · 2h · 22L · [9/1c·L8@52] [2/2c·L1@404]
- `apps/web/src/components/files/FilePreviewPanel.browser.test.tsx` · 3h · 6L · [17/0o·L3@190] [106/0o·L1@474] [133/0o·L1@927]
- `apps/web/src/components/files/FilePreviewPanel.tsx` · 10h · 63L · [1/1c·L1@71] [4/1c@214] [7/1c·L1@303] [31/1c·L5@1403] [11/8c·L1@1450] [2/10c·L2@2046] [1/7c@2143] [2/1c·L1@2344] [25/8c·L2@2364] [2/1c·L1@2414]
- `apps/web/src/components/files/projectFilesQueryState.ts` · 1h · 4L · [4/1c·L2@22]
- `apps/web/src/components/preview/PreviewView.browser.test.tsx` · 1h · 1L · [254/3c·L1@302]
- `apps/web/src/components/pullRequest/pullRequestDetail.logic.test.ts` · 2h · 5L · [50/0o·L1@483] [73/0o·L3@589]
- `apps/web/src/keybindings.test.ts` · 1h · 1L · [27/0o·L1@258]
- `apps/web/src/reopenClosedView.test.ts` · 1h · 7L · [104/0o·L4@96]
- `apps/web/src/reopenClosedView.ts` · 1h · 1L · [4/2c·L1@166]
- `apps/web/src/rightPanelStore.test.ts` · 4h · 15L · [314/0o·L4@415] [50/0o·L1@772] [63/0o·L1@1008] [74/0o·L3@1121]
- `apps/web/src/rightPanelStore.ts` · 11h · 35L · [3/1c·L2@179] [1/7c·L1@242] [25/7c·L3@263] [1/7c·L1@372] [20/5c·L1@392] [2/13c·L1@455] [2/2c·L1@515] [41/14c·L1@953] [4/23c·L1@1085] [27/25c·L1@1439] [50/27c·L1@1499]
- `apps/web/src/state/queries.ts` · 3h · 8L · [2/2c·L1@24] [5/17c·L1@138] [1/12c·L1@187]

### B.8 web sidebar, palette, settings (17) · S1 web lane · [`b08-web-sidebar-settings.md`](b08-web-sidebar-settings.md)

- `apps/web/src/components/CommandPalette.logic.ts` · 2h · 4L · [5/6c·L1@216] [10/1c·L1@505]
- `apps/web/src/components/CommandPalette.tsx` · 2h · 11L · [1/7c·L1@609] [5/5c·L2@1127]
- `apps/web/src/components/CommandPaletteThreadItems.tsx` · 3h · 22L · [5/1c·L1@150] [3/3c·L2@222] [2/1c·L2@341]
- `apps/web/src/components/Sidebar.logic.test.ts` · 1h · 1L · [96/0o·L1@836]
- `apps/web/src/components/Sidebar.logic.ts` · 1h · 8L · [41/0o·L3@577]
- `apps/web/src/components/Sidebar.tsx` · 9h · 29L · [1/2c·L1@53] [13/41c·L1@702] [15/1c·L1@1215] [6/16c·L2@1313] [5/7c·L1@1530] [5/9c·L1@1565] [1/2c·L1@1619] [0/2B@1721] [38/5c·L1@3727]
- `apps/web/src/components/settings/AddProviderInstanceDialog.environment.browser.test.tsx` · 2h · 2L · [10/0o@133] [47/0o·L1@257]
- `apps/web/src/components/settings/IntegrationsSettings.browser.test.tsx` · UD (deleted upstream, modified by Loom) · 1L
- `apps/web/src/components/settings/LabsSettingsPanel.scope.browser.test.tsx` · UD (deleted upstream, modified by Loom) · 1L
- `apps/web/src/components/settings/ProjectDefaultsSettings.logic.test.ts` · 1h · 1L · [29/0o·L1@89]
- `apps/web/src/components/settings/SettingsPanels.tsx` · 2h · 6L · [2/1c·L1@605] [2/1c·L1@2376]
- `apps/web/src/components/settings/settingsSearch.test.ts` · 1h · 1L · [44/2c·L2@100]
- `apps/web/src/components/settings/settingsSearch.ts` · 1h · 5L · [1/1c·L1@1811]
- `apps/web/src/components/sidebar/SidebarChrome.tsx` · 1h · 2L · [5/6c·L1@324]
- `apps/web/src/components/sidebar/SidebarThreadRow.tsx` · 2h · 36L · [12/8c·L4@922] [3/3c@1000]
- `apps/web/src/components/usage/UsageProviderChart.test.ts` · UD (deleted upstream, modified by Loom) · 1L
- `apps/web/src/hooks/useThreadActionMenu.test.ts` · 1h · 4L · [6/2c·L1@193]

### B.9 contracts, shared, client-runtime (25) · S1 phone and packages lane · [`b09-packages.md`](b09-packages.md)

- `packages/client-runtime/src/connection/driver.ts` · 1h · 5L · [5/2c·L1@330]
- `packages/client-runtime/src/connection/presentation.test.ts` · 1h · 1L · [65/0o·L1@162]
- `packages/client-runtime/src/state/commandPermissions.test.ts` · 1h · 2L · [2/0o·L1@21]
- `packages/client-runtime/src/state/sharedSettings.test.ts` · 1h · 1L · [40/0o·L1@11]
- `packages/client-runtime/src/state/shell.ts` · 2h · 12L · [4/5c·L3@41] [24/19c·L2@1211]
- `packages/client-runtime/src/state/shellReducer.ts` · 1h · 5L · [10/1c·L2@8]
- `packages/client-runtime/src/state/threadSearch.test.ts` · 1h · 6L · [30/52c·L4@127]
- `packages/client-runtime/src/state/threadSearch.ts` · 1h · 7L · [2/1c·L1@220]
- `packages/contracts/src/composerContext.test.ts` · 1h · 2L · [37/0o·L1@176]
- `packages/contracts/src/editor.ts` · 1h · 4L · [8/1c·L1@155]
- `packages/contracts/src/model.ts` · 1h · 4L · [2/1c·L1@180]
- `packages/contracts/src/orchestrationV2.ts` · 1h · 21L · [4/1c·L3@2897]
- `packages/contracts/src/project.ts` · 1h · 9L · [6/1c·L2@24]
- `packages/contracts/src/server.ts` · 1h · 11L · [3/1c·L2@28]
- `packages/contracts/src/settings.test.ts` · 3h · 8L · [1/1c·L1@4] [80/0o·L5@83] [112/0o·L1@357]
- `packages/contracts/src/settings.ts` · 1h · 12L · [2/1c·L1@1975]
- `packages/shared/src/DrainableWorker.test.ts` · 1h · 2L · [91/0o·L1@129]
- `packages/shared/src/String.ts` · 1h · 1L · [15/46c·L1@1]
- `packages/shared/src/composerContextReferences.test.ts` · 1h · 4L · [79/0o·L1@210]
- `packages/shared/src/composerContextReferences.ts` · 2h · 13L · [4/1c·L3@18] [13/9c·L1@515]
- `packages/shared/src/mcpApp.test.ts` · 1h · 1L · [42/0o·L1@186]
- `packages/shared/src/model.ts` · 1h · 2L · [12/8c·L1@120]
- `packages/shared/src/projectSettings.test.ts` · 2h · 3L · [26/0o·L1@37] [22/0o·L1@182]
- `packages/shared/src/serverSettings.test.ts` · 1h · 4L · [2/0o·L1@10]
- `packages/shared/src/toolOutput.ts` · 1h · 5L · [3/2c·L1@345]

### B.10 mobile and desktop (20) · S1 phone and packages lane · [`b10-mobile-desktop.md`](b10-mobile-desktop.md)

- `apps/desktop/src/preview/Manager.test.ts` · 1h · 2L · [110/1c·L1@2041]
- `apps/mobile/src/Stack.tsx` · 1h · 2L · [9/7c·L1@836]
- `apps/mobile/src/features/files/ThreadFilesRouteScreen.test.tsx` · UD (deleted upstream, modified by Loom) · 1L
- `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` · 1h · 8L · [5/2c·L1@384]
- `apps/mobile/src/features/files/WorkspaceFilePreviewError.tsx` · 1h · 3L · [11/3c@54]
- `apps/mobile/src/features/files/filePath.ts` · 1h · 2L · [2/5c·L1@3]
- `apps/mobile/src/features/home/HomeScreen.tsx` · 5h · 13L · [1/1c·L1@18] [7/1c·L4@67] [2/7c·L2@117] [15/12c·L2@416] [9/11c·L1@1069]
- `apps/mobile/src/features/keyboard/CommandPalette.tsx` · 6h · 13L · [8/0o·L3@13] [54/34c·L1@182] [11/13c·L1@349] [7/10c·L1@415] [38/2c·L1@610] [7/2c·L1@786]
- `apps/mobile/src/features/layout/workspace/AndroidWorkspaceSidebar.android.tsx` · 1h · 2L · [45/41c·L1@58]
- `apps/mobile/src/features/threads/ThreadFeed.tsx` · 1h · 20L · [2/18c·L1@5252]
- `apps/mobile/src/features/threads/ThreadHeader.tsx` · 1h · 4L · [26/41c·L2@68]
- `apps/mobile/src/features/threads/ThreadNavigationSidebar.tsx` · 7h · 12L · [1/5c·L1@15] [5/5c·L4@42] [9/0o·L2@288] [22/18c·L2@421] [1/31c·L1@478] [3/8c@533] [1/1c·L1@881]
- `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` · 1h · 3L · [2/1c·L1@139]
- `apps/mobile/src/features/threads/thread-list-v2-items.tsx` · 2h · 11L · [21/20c·L1@2101] [10/3c·L2@2720]
- `apps/mobile/src/features/threads/thread-search-match.tsx` · 1h · 7L · [2/28c@42]
- `apps/mobile/src/features/threads/threadListV2.ts` · 5h · 11L · [2/0o·L1@18] [6/1c·L1@56] [13/1c·L1@103] [46/1c·L2@325] [70/1c·L1@905]
- `apps/mobile/src/features/threads/useThreadListSearchMatches.ts` · 2h · 2L · [8/11c·L1@28] [4/5c·L1@100]
- `apps/mobile/src/features/usage/usageProviders.ts` · 1h · 2L · [3/2c·L1@29]
- `apps/mobile/src/lib/filePreview.test.ts` · 1h · 4L · [338/0o·L1@450]
- `apps/mobile/src/state/queries.ts` · 3h · 8L · [2/2c·L1@34] [5/17c·L1@250] [1/5c·L1@300]
