"""Hand classification of every Loom hunk in the 78 fixture-only files (git diff -U0 UPSTREAM_BASE..HEAD).

One entry per hunk, in diff order. A string is the hunk's kind; a dict splits a mixed hunk's added
lines between kinds. `sizing.py` refuses to run if a file's hunk count or a split's line count is off.

Kinds:
  service    a stand-in service (or a member of one) the test must supply because Loom's code needs it,
             with its import and the line that applies it
  rpc        upstream's RPC list trimmed of Loom's methods (`WsRpcGroup.omit(...)`), with its re-wrap
  field      a Loom-added required field, prop or union tag written into upstream's test data
  mock       a `vi.mock` of a Loom module, or a mocked module gaining an export Loom's code reads
  behaviour  setup or expectation changed (or a table row added) because Loom behaves differently
  ledger     Loom's migration ledger set up or filtered out
  other      upstream's test body rewritten or dropped, or a pointer comment
"""
S, R, F, M, B, L, O = "service", "rpc", "field", "mock", "behaviour", "ledger", "other"
P = "packages/"
SRV = "apps/server/src/"
WEB = "apps/web/src/"
KINDS = {
    "apps/desktop/src/settings/DesktopClientSettings.test.ts": [F],
    "apps/mobile/src/features/files/ZipArchiveView.test.tsx": [M],
    "apps/mobile/src/lib/filePreview.test.ts": [M, M, M, M],
    "apps/mobile/src/state/queries.debounce.test.tsx": [F],
    "apps/mobile/src/state/thread-task-permissions.test.ts": [F, F, F],
    # opts the client in (`loom: true`) and builds Loom's real stores: Loom measures its own wire here
    "apps/server/integration/transferBudgetV2.integration.test.ts": [S, B, S],
    "apps/server/integration/wireTransferBenchmark.integration.test.ts": [S, F, S, S],
    SRV + "checkpointing/CheckpointDiffQuery.test.ts": [S],
    SRV + "mcp/OrchestratorMcpService.test.ts": [B],
    SRV + "mcpApps/McpAppRequests.test.ts": [S, S],
    SRV + "orchestration-v2/Adapters/AcpAdapterV2.test.ts": [B],
    SRV + "orchestration-v2/CheckpointCaptureService.test.ts": [S] * 5,
    SRV + "orchestration-v2/CheckpointRollbackService.taskFolder.test.ts": [S, S],
    SRV + "orchestration-v2/CheckpointService.test.ts": [S] * 6,
    SRV + "orchestration-v2/ContextHandoffService.test.ts": [B],
    SRV + "orchestration-v2/Orchestrator.control-reads.test.ts": [B],
    SRV + "orchestration-v2/ProjectSettingsUpgrade.integration.test.ts": [L, L],
    SRV + "orchestration-v2/ProjectionControlReads.test.ts": [S, B, S],
    SRV + "orchestration-v2/ProjectionMaintenance.test.ts": [B, B],
    SRV + "orchestration-v2/ProjectionStore.test.ts": [B],
    SRV + "orchestration-v2/ProviderEventIngestor.test.ts": [O],
    SRV + "orchestration-v2/PullRequestWatchReactor.test.ts": [B, B],
    SRV + "orchestration-v2/RunCompletionReads.test.ts": [B],
    SRV + "orchestration-v2/ShellChangeLog.test.ts": [B, B],
    SRV + "orchestration-v2/ThreadDeletion.test.ts": [B],
    SRV + "orchestration-v2/boundedSnapshotTransport.test.ts": [S, S, S],
    SRV + "orchestration-v2/http.test.ts": [S, S],
    SRV + "orchestration-v2/legacy/LegacyV1Cutover.integration.test.ts": [L, L],
    SRV + "persistence/DatabaseMaintenance.test.ts": [B, B],
    SRV + "persistence/Migrations.test.ts": [L],
    SRV + "persistence/Migrations/066_RepairClientSettlementTimestamps.test.ts": [L, L],
    SRV + "persistence/initializeV2Database.test.ts": [L, L],
    SRV + "project/ProjectService.deletion.test.ts": [S, S],
    SRV + "project/ProjectSetupScriptRunner.test.ts": [S],
    # hunk 1: two imports for the tool filter (behaviour), one for the toolkit stand-ins (service)
    SRV + "provider/AgentContextBudget.test.ts": [{B: 2, S: 1}, S, S, S, S, B],
    SRV + "provider/ProviderOrchestrationAdapterInfrastructure.test.ts": [O] * 5,
    SRV + "secrets/SecretCheck.test.ts": [S],
    SRV + "serverRuntimeStartup.autoPull.test.ts": [S] * 4,
    SRV + "serverSettings.test.ts": [B, F, F, F, F, B, B],
    SRV + "terminal/Manager.startup.test.ts": [B],
    SRV + "usage/UsageService.test.ts": [B] * 4,
    SRV + "ws.test.ts": [R, S, S, S, S, S, S, B, B, {B: 1, S: 2}, S, S, S, S, S, S, R, R, R, R, S, S, S, S, S],
    WEB + "components/ChatMarkdown.permissions.browser.test.tsx": [M, M, B],
    WEB + "components/ChatView.browser.test.tsx": [B],
    WEB + "components/ChatView.logic.test.ts": [F],
    WEB + "components/CommandPalette.composition.browser.test.tsx": [M],
    WEB + "components/ReopenClosedViewShortcut.browser.test.tsx": [F],
    WEB + "components/RightPanelTabs.browser.test.tsx": [F, F],
    WEB + "components/chat/ChatHeader.browser.test.tsx": [M, F],
    WEB + "components/chat/ComposerPendingUserInputPanel.browser.test.tsx": [F],
    WEB + "components/chat/ComposerPendingUserInputPanel.navigation.browser.test.tsx": [M, F],
    WEB + "components/chat/ThreadRelationshipsControl.browser.test.tsx": [M],
    WEB + "components/chat/useComposerContextImport.browser.test.tsx": [F],
    WEB + "components/chat/useComposerSelection.browser.test.tsx": [F],
    WEB + "components/pullRequest/pullRequestDetail.logic.test.ts": [F, F],
    WEB + "components/settings/AddProviderInstanceDialog.environment.browser.test.tsx": [B, B],
    WEB + "components/settings/ProviderModelsSection.browser.test.tsx": [F, F],
    WEB + "editorPreferences.test.ts": [M],
    WEB + "hooks/useCopyToClipboard.test.ts": [F, F],
    WEB + "hooks/useSettings.test.ts": [F, F],
    WEB + "hooks/useThreadActionMenu.test.ts": [M, M],
    WEB + "pendingUserInput.test.ts": [F],
    WEB + "reopenClosedView.test.ts": [F, F, F],
    WEB + "reviewCommentContext.test.ts": [F, F, F],
    WEB + "state/npmRelease.test.ts": [F],
    P + "client-runtime/src/rpc/session.test.ts": [F],
    P + "client-runtime/src/sideThread.test.ts": [B],
    P + "client-runtime/src/state/server.test.ts": [F],
    P + "client-runtime/src/state/threadRequests.test.ts": [F],
    P + "client-runtime/src/state/threadSearch.test.ts": [F, B],
    P + "client-runtime/src/state/wireEfficiency.test.ts": [F],
    P + "contracts/src/orchestrationV2ShellWire.test.ts": [F],
    P + "contracts/src/server.test.ts": [F, F, F],
    P + "provider-acp-registry/src/server/driver.test.ts": [F],
    P + "provider-core/src/server/IdAllocator.test.ts": [B, B],
    P + "provider-pi/src/server/adapter.test.ts": [B],
    P + "shared/src/usageLimits.test.ts": [F, F, F, F],
    "scripts/lib/cli-external-packages.test.ts": [O] * 9,
}
