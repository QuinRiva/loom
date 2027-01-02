Status: complete

# Silent-overlap review, server half (2s)

Read against the merge `9341d460b3` and its fix commit `193d6315d3`, with Loom's side at `9341d460b3^1`. Reading and light scripts only: no check, test, build or server ran.

**Result: none of the 135 files holds a defect. Asking what feeds each Loom line led to one defect outside them,** in a Loom-only file fed by a conflicted one. It was sent to the server track when found.

## The defect

**D1. An isolated child whose checkout is being made when the server restarts is never relaunched, and nobody is told.** Owner: server track.

| | |
| --- | --- |
| The Loom line | `apps/server/src/loom/orchestration/dispatcher/isolatedLaunch.ts` l.190: `if (shell.status !== "cancelled" \|\| !room) return false;` |
| What feeds it now | `apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts`, about l.1016. Since #63090 (`2df0ccd63f`) recovery ends a `preparing` run as `interrupted` when its preparation is a worktree and the thread has no `worktreePath` yet. Before, it always wrote `cancelled` |
| Why it is silent | `apps/server/src/loom/orchestration/quiescence.ts` l.71 reads `interrupted` as a deliberate Stop, so no quiet report is written. Its comment, "A restart leaves `cancelled`", is no longer true of this case |
| What someone sees | The child sits with no outcome, and its parent and anything waiting on it wait until someone prompts the child. Any deploy or restart during the fetch and checkout can cause it |
| Why no check finds it | It compiles. `isolatedLaunch.test.ts` l.393 writes `cancelled` by hand, so it passes |

- **Suggested fix:** let `interrupted` through at l.190 too. The check below it already excludes a real Stop, which writes a `run_interrupt_request` item for a preparing run (`Orchestrator.ts`, about l.18923). The relaunch's `defer_start` is not one of the modes upstream queues behind a failed worktree (`worktreeMissingRun`, l.10927), so it should start.
- **The test must change with it:** the cut child should get what recovery writes now, and the stopped one a real `run.interrupt`. Today the stopped one is `interrupted` with no request item, which is exactly what a restart now leaves.

## The scans, on the merged tree

| Scan | Result | Reading |
| --- | --- | --- |
| `names.cjs` | 1 line: `HomeRouteScreen.tsx` l.108, `ReactNavigation` | Upstream's own line, and a global type this one-file scan cannot see. The five Known breaks are gone |
| `oxcsweep.mjs` | swept 273, errors 0 | clean |
| `astdupes.mjs` | files 273, hits 0 | clean |
| `localorphans.py` | 3 files: `onOpenThread` in `ChatHeader.tsx` and its test, `useAtomValue` in `useAvailableSettingsSearchItems.ts` | Both names are Loom's own again: the prop and the import are restored. Not defects |
| `nsimports.py` | 103 hits, none in `LoomLinkClient.ts` | Outside tests and test kits two are left, both span names in strings. The rest are of the same kind |

Output: `.artifacts/pull21-overlap-2s/`.

## Where I read past the table

The brief's question does not stop at the 135. Loom's own server files have no upstream side, so neither Gate 1's line check nor this table covers what feeds them. I followed the reads below. This was a targeted pass, not a line-by-line review of Loom's own files.

| What upstream changed | Loom lines that could starve | Found |
| --- | --- | --- |
| How recovery ends a cut run | `isolatedLaunch.ts`, `quiescence.ts`, `loomRecoveryPolicy.ts` | **D1.** The steer stash's test for `cancelled` is right: its runs were running, and those still end `cancelled` |
| A thread's stored JSON no longer carries its latest update time; only the column does | every Loom query on the threads table | None reads it from the JSON |
| Nineteen migrations drop or rebuild seven indexes | the two indexes `LoomStore.threadStats` names with `INDEXED BY`, and the importer's | All three remain with the same predicate. A missing one would fail every sidebar read |
| Finished steps' node rows can be deleted | Loom's queries on nodes | There are none |
| Large tool inputs and results are shortened before storage | the card's active step, file authorship, tool images | Shape is kept and only text over 128 KB is cut. File changes are not touched |
| Most writes go to the database as one prepared batch | Loom's tables and search triggers | Loom's events take the step-by-step path (DL-4593). Triggers fire in a batch as before |
| Shell updates are skipped for assistant messages, provider turns and most plans, on every thread | the workstream card | Its fields read tool items, provider threads, runs and requests, which still publish; the cache row has its own broadcast |
| Pi's exit message can now be a hint | the error class the one-time resume reads | The adapter uses one text for both the turn and the session, which is what the class match needs |

## Notes, not defects

- **`deleteOldToolCalls`** (off; `follow-ups.md` row 12): the rows it deletes also feed the card's tool count and who-edited-this-file for document and code queries. Worth adding to that row's reasons before anyone turns it on.
- **`loomRecoveryPolicy.ts` `runDueContinuation`** calls upstream's continuation without the new `unheldQueuedRunIds`. Its only effect there is on retrying an idle `/compact`, and Loom resumes the queue itself on the next line.
- **Two behaviours someone may notice** are in rows 10 and 60: deleting a project also deletes its sub-threads in other projects, and storage cleanup now empties `node_modules` in a settled worktree it keeps.

## Every file

"OK, note" means the Loom lines hold and the last column says something worth knowing. Known breaks are marked by their DL row; each was checked in the merged tree.

**How closely each was read:** every Loom hunk in all 135. For production files, also the week's change to the file and the source of each value a Loom line reads; in `GitVcsDriver.ts` (2,543 lines changed) only the parts its four Loom hunks touch. For tests, stories and fixtures, Loom's hunks against the code they describe, not the whole week's test changes: the server track's runs are what prove those.

| # | Rank | File | Disposition | What feeds its Loom lines |
| ---: | --- | --- | --- | --- |
| 1 | H | `apps/server/src/orchestration-v2/ContextHandoffService.ts` | OK, note | `sourceThreadId` is back in both places and is passed by both callers. `withContextSources` gained an argument; Loom's two replaced recipes are still the only text it writes for replies and threads. New attached comments and excerpts name no tool. |
| 2 | H | `apps/server/src/terminal/Manager.ts` | OK | The process scan now checks the whole-manager and the per-session listeners, and both subscribe paths wake it (DL-4620). Locale variables are set after Loom's PATH step and do not touch it. |
| 3 | H | `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` | OK | Stubs and cases match the repository batch's current shape. |
| 4 | H | `apps/server/src/orchestration-v2/ThreadSearch.ts` | OK | Loom serves its own search. From this file it imports only the service tag, the error and the older-settled search, and those are unchanged in meaning. New hidden-captain rules never run. |
| 5 | H | `packages/provider-core/src/server/ProviderAdapter.ts` | OK | `loom` and `linkedSender` are still copied onto the turn message. |
| 6 | H | `apps/server/src/orchestration-v2/http.ts` | OK | `loomSnapshotGoals` reads the same snapshot. A client that resumes gets no snapshot, and the socket's tail restates goals as before. A client whose event log does not match now gets the snapshot, which carries goals. |
| 7 | H | `apps/server/src/orchestration-v2/ProviderSessionManager.test.ts` | OK | The three capability sets are Loom's. |
| 8 | H | `apps/server/src/vcs/GitVcsDriver.ts` | OK | The repository batch still fills its details itself. Every capture command still takes `commitEnv`, so Loom's comment on the throwaway index holds. |
| 9 | H | `apps/server/src/git/GitManager.ts` | OK | `resolveBranchHeadContext` now cuts a tracking ref by an explicit `remoteName`, and Loom's batch sets one. It never arrives: `remoteResultFromDetails` passes only the branch, tracking ref and default branch to `lookupStatusPr`. |
| 10 | H | `apps/server/src/project/ProjectService.ts` | OK, note | `autoPull` still comes from the project's settings in all three reads; the paged list passes the same rows. **Behaviour to know:** deleting a project now also deletes sub-threads that live in another project, Loom's children included, as deleting the parent alone already does. |
| 11 | H | `packages/contracts/src/server.ts` | OK | Loom's schemas are self-contained. `settingsPatched` gained two telemetry fields beside the redacted settings. |
| 12 | H | `apps/server/src/checkpointing/CheckpointDiffQuery.ts` | OK | The start-of-run base is chosen after upstream's, and upstream's own turn-start snapshot is gone, so Loom's is the only one. New early returns are for failed snapshots and come before it, as the missing-base return did. |
| 13 | H | `apps/server/src/orchestration-v2/ProjectionMaintenance.test.ts` | OK | Reads Loom's search index. |
| 14 | H | `packages/provider-pi/src/server/rpc.ts` | OK | Loom's record hook runs before the new stderr bookkeeping. A record it claims skips only a diagnostic hint. |
| 15 | H | `apps/server/src/git/GitManager.test.ts` | OK | The batch case still goes through upstream's per-branch lookup. |
| 16 | H | `apps/server/src/orchestration-v2/legacy/LegacyV1ThreadImporter.ts` | OK | Upstream touched only the repair path, which now keeps the stored update time. Loom's consult rows use the unique stream-version index, which migration 185 keeps. |
| 17 | H | `packages/shared/src/model.ts` | OK | The pi default and the option-less match are unchanged. `pickModelSelection` gained an optional list; without it the result is as before. |
| 18 | H | `apps/server/src/orchestration-v2/ShellStream.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 19 | H | `apps/server/src/persistence/Sqlite.test.ts` | OK | Holds the new case for the server's own migration branch (DL-4610). |
| 20 | H | `packages/provider-core/src/server/notification.ts` | OK | The Loom return comes before upstream's new thread references are built. |
| 21 | H | `docs/user/remote-access.md` | OK | Text only. |
| 22 | H | `packages/contracts/src/model.ts` | OK | Copilot's default was added beside pi's; pi's two lines are intact. |
| 23 | H | `packages/provider-core/src/server/usageLimits.ts` | OK | Loom's keep-on-silence return still comes first, so the new rule for a failed probe cannot reach a reading the poller published. |
| 24 | H | `docs/user/keybindings.md` | OK | Text only. |
| 25 | H | `docs/user/usage.md` | OK | Text only. |
| 26 | H | `apps/server/testkit/PullRequestFixtures.ts` | OK | Fixture stub. |
| 27 | H | `packages/contracts/src/orchestrationV2ShellWire.ts` | OK | Both Loom fields have a wire policy; the new ones are upstream's. |
| 28 | H | `docs/user/prompt-links.md` | OK | Text only. |
| 29 | H | `package.json` | OK | Scripts only. |
| 30 | H | `apps/server/src/orchestration-v2/ProjectionStore.test.ts` | OK | One row. |
| 31 | H | `apps/server/src/provider/ProviderRegistry.test.ts` | OK | Stubs, and the pi form of the disabled case. |
| 32 | H | `apps/server/src/vcs/GitVcsDriverCore.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 33 | H | `apps/server/src/usage/UsageService.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 34 | H | `apps/server/src/orchestration-v2/Orchestrator.control-reads.test.ts` | OK | A damaged plan row stands in for a damaged message. The control reads do not read plans. |
| 35 | M | `apps/server/src/orchestration-v2/runtimeLayer.ts` | OK | The session composer's place in the chain is unchanged (§6 item 18). The two new layers sit beside Loom's and feed nothing of Loom's. |
| 36 | M | `apps/server/src/assets/AssetAccess.ts` | OK | Every resolved asset states `mutable`, the new theme background included. Tool images: upstream's new size cap leaves image blocks whole, so the attachment id survives. |
| 37 | M | `apps/server/src/cloud/ManagedEndpointRuntime.ts` | OK | Logging only. |
| 38 | M | `apps/server/stories/ProviderTurnStart.story.ts` | OK | An id pattern. |
| 39 | M | `apps/server/src/workspace/restoreMissingWorktree.ts` | OK, note | The disk check still runs before every way this file makes a checkout again, the new saved-head one included. "Edit from here" remakes one without the check, as it did before the pull. |
| 40 | M | `apps/server/src/orchestration-v2/ProjectionSettlement.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 41 | M | `apps/server/benchmarks/transferBudgetV2.integration.test.ts` | OK | `loom: true` matches what the client sends. |
| 42 | M | `apps/server/src/orchestration-v2/ContextHandoffDelivery.ts` | OK | Loom's two lines are fed by the same records. The delivery record now leaves out ids the handoff already lists; its one reader adds both. |
| 43 | M | `apps/server/benchmarks/wireTransferBenchmark.integration.test.ts` | OK | `loom: false` on purpose. |
| 44 | M | `apps/server/src/persistence/DatabaseMaintenance.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 45 | M | `packages/provider-core/src/server/textGenerationPrompts.ts` | OK | Loom's prompt builder uses a helper upstream did not change. |
| 46 | M | `packages/shared/src/String.ts` | OK | Self-contained. |
| 47 | M | `apps/server/src/mcp/McpInvocationContext.ts` | OK | `workstream` is in the list. The captain's tool is offered only with `captain`, which Loom never grants. |
| 48 | M | `packages/provider-core/src/server/usageLimits.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 49 | M | `apps/server/src/orchestration-v2/CheckpointService.test.ts` | OK | The store stub answers "no workstream", so Loom's snapshot is covered by `loom/baseline.test.ts`, not here. |
| 50 | M | `apps/server/src/orchestration-v2/PullRequestWatchReactor.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 51 | M | `apps/server/src/workspace/WorkspaceEntries.ts` | OK | `markSearched` is gone and the lookup records its use through the new argument (DL-4619). |
| 52 | M | `apps/server/src/orchestration-v2/Adapters/AcpAdapter.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 53 | M | `apps/server/src/serverRuntimeStartup.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 54 | M | `apps/server/src/orchestration-v2/CheckpointRollbackService.ts` | OK | The Loom store still reaches the isolation test. The refusal text now reaches the client, which is an improvement. |
| 55 | M | `apps/server/src/terminal/Manager.test.ts` | OK | The case with no subscriber still leaves the scan off. |
| 56 | M | `apps/server/src/workspace/WorkspaceSearchIndex.ts` | OK | `locateFiles` uses `runSearch` and the finder directly; the week's changes are to content search and to queries holding a position or `?`. |
| 57 | M | `apps/server/src/mcp/McpHttpServer.ts` | OK | Registration only. The new progress and captain layers are global and leave a Loom call alone. |
| 58 | M | `apps/server/src/git/GitWorkflowService.ts` | OK | Batch functions and the foreign-home guard are intact. New functions delegate to the driver, where their guards are (DL-4550). |
| 59 | M | `apps/server/src/orchestration-v2/CheckpointRollbackService.taskFolder.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 60 | M | `apps/server/src/storageCleanup.ts` | OK, note | The activity clock is unchanged. **Behaviour to know:** where cleanup keeps a settled worktree for its local changes, it now deletes `node_modules` and tagged caches in it, and says so in the thread. Same rules and same busy checks as before. |
| 61 | M | `apps/server/src/orchestration-v2/ContextHandoffService.test.ts` | OK | Pins the three replaced recipes. |
| 62 | M | `apps/server/src/assets/AssetAccess.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 63 | M | `packages/contracts/src/rpc.ts` | OK | Loom's methods are spliced in the same places. |
| 64 | M | `apps/server/src/serverSettings.ts` | OK | The embedder key is redacted on the same path; the new reader for bad provider keys does not touch it. |
| 65 | M | `packages/shared/src/shell.ts` | OK | The three path helpers Loom's function uses are unchanged. |
| 66 | M | `packages/provider-core/src/server/handoffBudget.ts` | OK | `sourceThreadId` is an optional input. `automatedPrompt` ranks a message an agent wrote below one the user typed, which suits a Loom brief. |
| 67 | M | `packages/shared/src/serverSettings.ts` | OK | Every Loom key is merged from the same patch. |
| 68 | M | `packages/shared/src/toolOutput.ts` | OK | Image reading is unchanged. Empty structured results are now skipped earlier, which no Loom line depends on. |
| 69 | M | `packages/shared/src/paletteSearch.ts` | OK | Loom's quality values, 0.97 to 1, still count as word matches under the new threshold (0.8). |
| 70 | M | `apps/server/src/provider/ProviderInstanceRegistryHydration.ts` | OK | Imports only. |
| 71 | M | `apps/server/scripts/migrate-dev-db.ts` | OK | Imports only. |
| 72 | M | `packages/provider-core/src/server/IdAllocator.ts` | OK | Imports only. I searched the week's upstream code for ids read by prefix or pattern, since Loom's derived ids are digests: every one is a literal id upstream builds itself, none a derived one. |
| 73 | M | `apps/server/src/binCli.ts` | OK | Logs now go to stderr for every command. `loom-migrate` and `reclaim-tool-images` print with `Console.log`, so their output stays on stdout. |
| 74 | M | `packages/contracts/src/providerUsageLimits.ts` | OK | Loom's login fields are beside the two new usage fields. |
| 75 | M | `packages/provider-core/src/server/snapshot.ts` | OK | Imports only. |
| 76 | M | `packages/provider-pi/src/server/textGeneration.ts` | OK | Imports only. |
| 77 | M | `docs/user/providers-pi.md` | OK | Text only. |
| 78 | M | `packages/provider-pi/src/server/fakePi.testkit.ts` | OK | Test kit; one upstream command added. |
| 79 | M | `packages/contracts/src/clientRpcPermissions.ts` | OK | One upstream method added. |
| 80 | M | `docs/user/html-renders.md` | OK | Text only. |
| 81 | M | `third-party-licenses.config.json` | OK | Licence list only. |
| 82 | L | `packages/provider-pi/src/server/adapter.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 83 | L | `apps/server/stories/SteeringAndStop.story.ts` | OK | An id pattern. |
| 84 | L | `apps/server/src/orchestration-v2/ThreadSettlementService.test.ts` | OK | Carries `presentedRunCompletedAt`. |
| 85 | L | `apps/server/src/orchestration-v2/CheckpointRestoreSafety.test.ts` | OK | As #49. |
| 86 | L | `packages/shared/src/shell.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 87 | L | `packages/shared/src/usageLimits.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 88 | L | `apps/server/src/project/ProjectService.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 89 | L | `apps/server/src/project/ProjectSetupScriptRunner.ts` | OK | Imports, and a PowerShell wrapper. The breadcrumb and the turn-taking are fed as before. |
| 90 | L | `packages/provider-pi/src/server/mcpExtensionSource.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 91 | L | `packages/provider-acp-registry/src/server/driver.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 92 | L | `apps/server/src/process/externalLauncher.ts` | OK | The editor scan now runs inside a listing cache. The remote editor's entry reads only its variable and is unaffected. |
| 93 | L | `apps/server/src/orchestration-v2/EffectWorker.ts` | OK | The follow-up still reads the message by id, so its `loom` field is there. The reads that lost `runs` did not feed it. |
| 94 | L | `apps/server/src/orchestration-v2/http.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 95 | L | `apps/server/src/provider/AcpRegistrySessions.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 96 | L | `apps/server/src/project/ProjectService.deletion.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 97 | L | `apps/server/src/project/RepositoryIdentityResolver.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 98 | L | `packages/provider-core/src/server/managedProvider.test.ts` | OK | The silent-probe cases still pass through `resolveUsageLimitsAfterProbe`'s first return. |
| 99 | L | `apps/server/src/cli/doctor.ts` | OK | One subcommand. |
| 100 | L | `apps/server/src/keybindings.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 101 | L | `apps/server/src/http.ts` | OK | The new branch for HTML pages keeps the default cache header, so Loom's replacement still applies to it, its 304 included. |
| 102 | L | `packages/source-control-github/src/server/GitHubIssueTracker.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 103 | L | `apps/server/src/textGeneration/TextGeneration.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 104 | L | `apps/server/src/orchestration-v2/boundedSnapshotTransport.test.ts` | OK | Goals are read per request, so the store is provided there. |
| 105 | L | `apps/server/src/provider/AgentContextBudget.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 106 | L | `apps/server/src/process/externalLauncher.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 107 | L | `apps/server/src/mcpApps/McpAppRequests.ts` | OK | The provider-thread read is now by id; the one Loom's wake needs is the one asked for. The wake reads sessions itself, and has its scope (DL-4598). |
| 108 | L | `apps/server/src/persistence/Migrations.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 109 | L | `apps/server/src/mcp/toolkits/orchestrator/handlers.ts` | OK | Both scheduled-task handlers still check the capability in the service. |
| 110 | L | `apps/server/src/http.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 111 | L | `apps/server/src/secrets/SecretCheck.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 112 | L | `apps/server/src/usage/cliproxyApi.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 113 | L | `apps/server/src/orchestration-v2/CheckpointRestoreSafety.ts` | OK | Upstream's read of an ancestor's provider threads is narrower. Loom's exemption makes its own unfiltered read, and takes `runs` from the same checkpoint context as before. |
| 114 | L | `apps/server/src/orchestration-v2/legacy/LegacyV1Cutover.integration.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 115 | L | `apps/server/src/mcp/McpSessionRegistry.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 116 | L | `apps/server/src/orchestration-v2/ThreadDeletion.ts` | OK | Both callers still read every session, stopped ones included, so each is unbound. |
| 117 | L | `apps/server/src/orchestration-v2/ThreadDeletion.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 118 | L | `apps/server/src/cloud/serviceProtocol.ts` | OK | The export is intact. |
| 119 | L | `apps/server/src/cli/usage.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 120 | L | `apps/server/src/feedback/FeedbackReport.ts` | OK | List entries. |
| 121 | L | `packages/provider-opencode/src/server/OpenCodeRuntime.ts` | OK | A comment. |
| 122 | L | `apps/server/src/mcp/McpSessionRegistry.ts` | OK | Imports only. The requested set is still issued exactly. |
| 123 | L | `apps/server/src/project/ProjectSetupScriptRunner.test.ts` | OK | The five-second step is Loom's no-viewer scan. |
| 124 | L | `packages/shared/src/projectSettings.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 125 | L | `apps/server/src/orchestration-v2/RunCompletionReads.test.ts` | OK | As #34. |
| 126 | L | `apps/server/src/orchestration-v2/ProviderEventIngestor.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 127 | L | `apps/server/src/persistence/initializeV2Database.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 128 | L | `packages/provider-core/src/server/IdAllocator.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 129 | L | `packages/provider-pi/src/server/textGeneration.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 130 | L | `apps/server/src/mcp/AgentMcpServers.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 131 | L | `packages/effect-codex-app-server/src/replay.ts` | OK | Test replay helper. |
| 132 | L | `apps/server/src/terminal/Manager.startup.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 133 | L | `apps/server/testkit/fixtures/pi_compaction/output.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 134 | L | `apps/server/testkit/fixtures/simple/pi_output.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
| 135 | L | `packages/contracts/src/orchestrationV2ShellWire.test.ts` | OK | Loom's stub, fixture or expectation matches the code it stands beside. |
