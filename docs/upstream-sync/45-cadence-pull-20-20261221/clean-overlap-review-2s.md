Status: complete

# Gate 2s: clean-overlap review, server half (cadence pull 20)

Reviewer 2s, thread `thread:mcp:538a6b2b-e192-43b6-82cd-ec4dd3560bff:workstream-scaffold:0ccab9f6-661d-4fb0-aea6-0f3019058abd:2`. Subject: the 119 files of Appendix C's Gate 2s table, read in the merged tree against `origin/main` `afeeac241a2` (Loom) and upstream `a2c6aa2394b`.

## 1. Appendix C's four sweeps, rerun on the merged tree (complete)

**This section is complete; 2c can rely on it.** Run from the worktree root with `T=.` and Loom's side `L=5b37da71a83` (the merge commit `be24fd3e40b`'s first parent; `HEAD^1` no longer names it once later commits sit on top). The tree was `eca6a09c14d` when the run started and `55439fa9729` (S2a step 1, DL-4046's mock list, a JSON file outside these scans) when it finished; nothing in the 240 changed between them. List file: `.artifacts/pull20-measure/both-modified-automerged.txt` (240 paths).

| Sweep | Trial (S0) | Merged tree | Reading |
| --- | --- | --- | --- |
| `oxcsweep.mjs` | 2 errors | **swept 228, errors 0** | The two doubled bindings (`OpenInPicker.tsx` `useAtomValue`, `FilePreviewPanel.tsx` `ReactNode`, DL-4053) are fixed by the web lane. |
| `astdupes.mjs` | 0 | **files 228, hits 0** | Clean. |
| `nsimports.py` | 35 (9 real) | **30 (4 real)** | The four real hits are the known `ProviderAdapterV2*` test rows routed to S2a (Known breaks, DL-4016): `apps/server/src/mcpApps/McpAppWake.loom.test.ts` l.60, l.70, l.114 and `packages/provider-pi/src/server/adapter.loom.test.ts` l.49. The two production files (`mcpApps.loom.ts`, `McpAppWake.loom.ts`) no longer hit: the pi lane's rename landed. The other 26 are span names (`Effect.fn("X.y")`, `span.name ===`, `Effect.die("unused …")`) and comments, each read: `LoomLinkClient.ts` l.48, `crossing.test.ts` l.754, `ReviewSnapshotService.ts` l.151, `ProviderEventIngestor.loom.test.ts` l.2, `ProviderSessionManager.loom.test.ts` l.1, `runtimeLayer.loom.test.ts` l.228, and the 20 `[silent]` rows (`GitManager.test.ts`, `Orchestrator.control-reads.test.ts`, `ProjectionStore.test.ts` ×8, `ProviderEventIngestor.test.ts`, `ThreadManagementService.ts` l.2492, `ThreadSettlementService.test.ts`, `runtimeLayer.test.ts` l.165, `ProjectService.test.ts` ×2, `server.ts` l.402, `UsageService.test.ts` ×2). |
| `localorphans.py` | 3 lines, 2 findings | **3 lines, 2 findings, both known** | `apps/server/src/orchestration-v2/CheckpointRollbackService.taskFolder.test.ts` l.126 `Layer.mock` (S2a, DL-4046 step 4, still standing at the run) and `apps/web/src/markdown/wordsHast.test.ts` l.482 `repositoryUrl` (S2b's Known breaks row; 2c's file). No new finding. |

Against Appendix C's definition of a clean run: `oxcsweep` and `astdupes` are clean; `nsimports` and `localorphans` still show only the rows Appendix C already routes to S2a and S2b, with no new hit. **No new defect from the sweeps.**

## 2. Result

**119 files: 98 OK, 21 OK with a note, 0 DEFECT.** No Loom behaviour in the server half was lost, disabled or reordered by the silent merge, and no upstream fix is undone by a Loom line. Every error found in the 119 is a row Appendix C or DL-4082 already gives to S2a; one finding outside the table went to S2a (note 5).

How it was read: for each file, the Loom carry over upstream (`git diff a2c6aa2394b HEAD -- <path>`), then upstream's week (`git diff 349fb6fb16 a2c6aa2394b`) wherever it touched the function a Loom hunk lives in, in Appendix C's order, the `perf`-touched functions first (`perfmeet.txt`'s server rows: `ThreadManagementService.ts`, `ProjectService.ts`, `CheckpointRollbackService.ts`, `WorkspaceSearchIndex.ts`, `WorkspaceEntries.ts`, `GitManager.ts`, `ProviderEventIngestor.ts`, `check-changed.ts`, and the tests). Two whole-set checks back the reading:

- **Every Loom line is present.** Of the 3,685 non-blank lines Loom added to these 119 files between the base and `origin/main`, all are in the merged tree except 7 that S2a's uncommitted work in this worktree replaced on purpose (the `Layer.mock` in `CheckpointRollbackService.taskFolder.test.ts`, DL-4046; `ProjectService.ts`'s auto-pull read folded into a helper, row 42). The `loom` count per file matches `origin/main` except where expected: `ContextHandoffService.ts` +2 (DL-4043), its test +1 (DL-4076), `paletteSearch.ts` +1 ("Bloom"), `ProjectService.ts` +4 (S2a's fix).
- **The merge commit changed three of these files beyond git's own merge**, each by a DL row: `ContextHandoffService.ts` (DL-4043), `packages/provider-pi/package.json` (DL-4009), `ContextHandoffService.test.ts` (DL-4076).

### Notes worth a later reader's time

1. **`ProjectService.ts` l.1064 (row 42).** A `perf` commit (#56414) added `listPage`, which called Loom's `toProject` without the auto-pull argument: a type error (DL-4082), and the tempting fix, `row.autoPull`, would report the legacy column instead of the project's setting. S2a's fix in the worktree (uncommitted at the time of reading) reads Loom's rule through one `loomAutoPull` helper for both `hydrate` and `listPage`. Correct; no action beyond committing it.
2. **`refuseWhenHomeIsLive` moved with the serve command (row 19).** #57461 made CLI subcommands lazy; the one caller that sets it is now `apps/server/src/cli/serverCommand.ts` l.58. A future upstream change to the serve command should keep that line.
3. **Pi hand-offs.** DL-4043's two lines are in, and a whole-tree grep finds no other `t3_thread_read` recipe in hand-off, side-chat or composer-context text that reaches pi. `NotificationMailbox.ts`'s new "Read the message with t3_thread_read" reference applies only to sessions with `prefersMessageReferences`, which only Codex sets.
4. **Session composer order (row 26, R179).** Holds; no second place builds the session manager.
5. **Outside this table, routed to S2a: `Orchestrator.ts` l.20127 to 20169 (`notifyDroppedSteerSenders`, upstream #58220, new this week).** When Stop ends a turn before the agent confirmed a steer, the server sends the steer's `senderThreadId` a new message telling it to "Read that thread with t3_thread_read before you send it again with t3_thread_send". Loom's `notify_thread` delivery sets `senderThreadId` (`mcp/toolkits/workstream/handlers/notify.ts` l.83) and can steer into a running turn, so a pi orchestrator whose notify a human's Stop cut gets a turn naming two tools Loom withholds from pi: DL-4043's class (issue #599). Not a merge loss (the file is conflicted and this is upstream's new code), rare, cheap to reword for pi senders; S2a notified, its call or the orchestrator's whether it lands now or as a `follow-ups.md` row. A grep of this week's upstream additions for `t3_thread_*` instructions in server and shared prompt text finds no other that reaches pi (`ContextHandoffService.ts`, done; `NotificationMailbox.ts`, Codex only; `orchestrationInstructions.ts`, which pi threads do not get).
6. **`CheckpointDiffQuery.ts` (row 18).** The double snapshot per Loom run start stays the follow-up Appendix C names.

### Could not judge

- Behaviour that only a run shows: none of the suites were run (read-only brief). The tests among the 119 were read for meaning only; S2a runs them.
- `Orchestrator.ts` (conflicted, Gate 1's) has one more `linkedSender` copy than `origin/main` (l.10029, a queued `user_message` turn item) without Loom's `loom` field. Loom's turn items never carried `loom` on `origin/main` either (only the message records at l.7900 and l.14513 do), so this is not a loss; noted because it is outside this table.

## 3. Dispositions

| # | File | Disposition | Reading |
| ---: | --- | --- | --- |
| 1 | `packages/provider-core/src/server/ProviderAdapter.ts` | OK with a note | Loom's three carries (`LoomOpenSessionFields` import l.51, `linkedSender`/`loom` on `ProviderAdapterTurnMessage` l.122 to 123, `loom?` on the open-session input l.640 to 641) intact under upstream's un-suffixed names. The 13 `ProviderAdapterV2*` importers are DL-4016's: the two production files (`mcpApps.loom.ts`, `McpAppWake.loom.ts`) no longer hit `nsimports.py`; the test rows are S2a's. |
| 2 | `apps/server/src/orchestration-v2/ContextHandoffService.ts` | OK with a note | DL-4043's edit is made: l.456 and l.461 emit `from {source}` with no `t3_thread_read` recipe, marked. The side-chat footer (l.339 to 340) and the `sourceThreadId` carry into `handoffCoverage` (l.572; `handoffBudget.ts` l.367 to 377) are intact; `prepareProviderHandoff` (l.651) spreads its optional `sourceThreadId` into the same function, so a same-thread provider switch prints no recovery line, as on `origin/main`. No other `t3_thread_read` site in the file. |
| 3 | `packages/provider-pi/package.json` | OK with a note | DL-4009 made: pi only under `dependencies` (`catalog:`), upstream's `devDependencies` line gone. Loom's five extra `exports` and upstream's `./server/driver` all point at existing files. |
| 4 | `apps/server/src/orchestration-v2/runtimeLayer.test.ts` | OK with a note | Known break (S2a, DL-4016): `spawnChild` from `loomOrchestratorLayer.ts` (l.79). Loom's root-move refusal case relies on `ThreadWorkspaceService` getting `LoomStore` (`runtimeLayer.ts` l.357), which holds. |
| 5 | `apps/server/src/workspace/WorkspaceSearchIndex.ts` | OK with a note | `locateFiles` (l.2978 to 2998) calls `runSearch` and `finder.globAsync` directly, bypassing `searchVisible` exactly as it did on `origin/main`; `runSearch`'s signature, the `finder` lifetime and the `paths` index key it reaches through `WorkspaceEntries.locateFiles` are unchanged by the 14 `perf` commits. |
| 6 | `apps/server/src/orchestration-v2/ProviderSessionManager.test.ts` | OK | Test. Loom's stream-error and idle-timeout cases use helpers upstream still has (`layerTest`, `layerReleaseRecordedEventSink`). |
| 7 | `packages/shared/src/usageLimits.ts` | OK with a note | Loom's `loser` (l.485) and `login` carry sit beside #60580's display-name rule in the merge function; the dead-account keep (l.544 to 545) and pool filter (l.755) unchanged. `usageLimits.test.ts` l.749 fails to type-check for the missing `login` field (S2a, test only). |
| 8 | `apps/server/src/usage/UsageService.test.ts` | OK | Test; `withLoomPiOff` wraps upstream's settings unchanged. |
| 9 | `apps/server/src/git/GitManager.test.ts` | OK | Test; Loom's fork-PR batch case and the codex writer fallback. |
| 10 | `apps/server/src/orchestration-v2/ProjectionMaintenance.test.ts` | OK | Test; reads Loom's `loom_thread_search` (migration 1065). |
| 11 | `apps/server/src/orchestration-v2/ProjectionStore.test.ts` | OK | One Loom line in a fold list (consult cards stay out). |
| 12 | `apps/server/src/orchestration-v2/ThreadManagementService.ts` | OK with a note | `existingThreadIdsForCommand`'s two Loom arms precede upstream's switch, which gained `thread.created.record` without conflict. The `loom` carry rides `message.dispatch` (l.1092) after #56022, and `ScheduledTaskService.ts` l.1603 still spreads `...loom` into `sendToThread`. |
| 13 | `packages/contracts/src/server.ts` | OK | Loom's RPC payload schemas and the two `ServerConfig` fields; #60000's digest hashes `...rest`, which includes them. |
| 14 | `apps/server/src/server.ts` | OK with a note | Every Loom layer is where it was (`ToolOutputImageStore` l.728, settlement's `LoomStore` l.750, the runtime layers l.863 to 866, `ThreadSearchLoom` with its embedder l.906, `LoomProviderHealthLive` l.959, diagnostics l.997 to 1000, `LoomAgentHttpLive` l.1076, `LoomDeployLive` l.1143). Nothing else builds `ThreadSearch.layer`. The 20-step pipes are S2a's to watch. |
| 15 | `apps/server/src/orchestration-v2/ShellStream.ts` | OK with a note | DL-1404 and DL-1650 keeps (l.324 to 329, l.367 to 368, l.441 to 470) sit in the same filters as #57695's `isMovedThreadId`, a union; the card step boundary (l.626) intact. Upstream's resend skip now compares with `shellValuesEqual`, field-generic, so Loom's shell fields still count as changes. |
| 16 | `apps/server/src/orchestration-v2/CheckpointRollbackService.taskFolder.test.ts` | OK with a note | Known break (S2a, DL-4046): the `Layer.mock` at l.126; S2a's working tree already has it as `Layer.succeed`. |
| 17 | `apps/server/src/storageCleanup.ts` | OK | DL-3051's export (l.255) intact. |
| 18 | `apps/server/src/checkpointing/CheckpointDiffQuery.ts` | OK with a note | Known follow-up, not merge work: Loom's start-of-run baseline (l.501 to 513) still overrides upstream's new turn-start ref (#61232, #61457, l.400 to 438) when it exists, so diffs read as before; each Loom run start writes two snapshots (converge under DL-3816). |
| 19 | `apps/server/src/cli/config.ts` | OK with a note | Loom's home selection and live-home refusal replace upstream's unchanged base-dir lines. #57461 moved the serve command: `refuseWhenHomeIsLive: true` is now passed from `cli/serverCommand.ts` l.58, the only caller on `origin/main` too (`cli/server.ts` l.54). `baseDirFlag` re-exported (l.39). |
| 20 | `apps/server/src/persistence/Sqlite.test.ts` | OK | Test; DL-4017's gate test and the fork-ledger helpers. |
| 21 | `apps/server/src/vcs/VcsStatusBroadcaster.ts` | OK with a note | #58044's `WeakMap` caches the compact local status per snapshot object; Loom's repository batch never mutates a local snapshot (no assignment to `.local`, `.workingTree` or `.files` in the file), so the cache is safe. Upstream's other change (the HEAD watch in its own fiber) is outside Loom's poller. |
| 22 | `packages/shared/src/serverSettings.ts` | OK | DL-913's allow-list defaults (l.535 to 536) and the wholesale-replace keys (l.727 to 750) intact. |
| 23 | `apps/server/src/orchestration-v2/EffectWorker.ts` | OK | Loom's `loom` carry on the steer follow-up (l.462) beside upstream's `linkedSender`, after #57401's lanes. |
| 24 | `apps/server/src/auth/RpcAuthorization.ts` | OK | Exhaustive `satisfies Record<WsRpcMethod, …>`; Loom's rows intact (PR #660's goal rows l.281 to 283). |
| 25 | `apps/server/src/observability/RpcInstrumentation.ts` | OK | As `RpcAuthorization.ts`. |
| 26 | `apps/server/src/orchestration-v2/runtimeLayer.ts` | OK with a note | DL-3745's order holds: `Layer.provide(LoomSessionComposerLive)` (l.481) below the `ResourceCleanupService` provide (l.477) and above `layerLeaves` (l.482). Upstream's new `DelegateLaunches` and `layerCommandReceiptStoreProvided` build no session manager; `ProviderSessionManager.layer` is built once (l.155) and shared by reference. |
| 27 | `apps/server/src/pullRequest/PullRequestWatchService.ts` | OK | DL-471's clause (l.161) beside #59534's serialised dispatch. |
| 28 | `apps/server/src/orchestration-v2/ProviderTurnControlService.ts` | OK with a note | DL-2074's pi skip and `environmentId` intact. Upstream now passes the stored message through `withMessageReferences` first; Loom composes from the result, and that function only rewrites for sessions with `prefersMessageReferences`, which only Codex sets, so pi steers are unchanged. |
| 29 | `scripts/check-changed.ts` | OK | DL-3013's i18n switch (l.650 to 651). |
| 30 | `apps/server/src/feedback/FeedbackReport.ts` | OK | DL-3148's command list. |
| 31 | `packages/provider-opencode/src/server/OpenCodeRuntime.ts` | OK | Comment only. |
| 32 | `packages/shared/src/keybindings.ts` | OK | DL-2670's tab rows above terminal cycling; R156's usage-period keys and `ctrl+tab` (desktop) do not collide with Loom's `mod+alt+[`/`]`/digits or `mod+shift+backspace`. |
| 33 | `apps/server/src/cloud/serviceProtocol.ts` | OK | DL-3009's export (l.255). |
| 34 | `apps/server/src/persistence/DatabaseMaintenance.test.ts` | OK | Test; comment for Loom's 1065. |
| 35 | `evals/package.json` | OK | JSON parses; Loom's scripts beside upstream's. |
| 36 | `apps/server/src/terminal/Manager.ts` | OK with a note | Loom's PATH prepend (l.2124) and its sweep skip with no viewer (l.4027 to 4031) unchanged; upstream's changes in the file do not touch subprocess activity, and `closeIdle` (l.5096) inspects processes itself, so ProjectSetupScriptRunner's idle close does not depend on the sweep. |
| 37 | `packages/shared/src/paletteSearch.ts` | OK | `rankMessageMatches` takes Loom's sources; the extra `loom` count is "Bloom". |
| 38 | `apps/server/src/git/GitManager.ts` | OK | `remoteResultFromDetails` is `readRemoteStatus`'s tail as before; upstream's new `options.statusDetails` path sits in `readRemoteStatus` only. |
| 39 | `apps/server/src/usage/cliproxyApi.ts` | OK | Loom's 33 lines intact beside #62259, #58073, #62200. |
| 40 | `packages/shared/src/composerContextReferences.ts` | OK with a note | Loom's `t3_thread_read` removals and inline thread links intact; upstream's new `environment` record kind and code-range rewrite leave no new `t3_thread_*` instruction in the file. |
| 41 | `apps/server/src/orchestration-v2/PullRequestWatchReactor.test.ts` | OK | Test. |
| 42 | `apps/server/src/project/ProjectService.ts` | OK with a note | Type error at l.1064 (DL-4082): #56414 (`perf`) added `listPage`, which calls Loom's three-argument `toProject` with two. A naive fix (`row.autoPull`) would report the legacy column instead of the project setting; S2a's uncommitted fix in the worktree reads Loom's rule through a shared `loomAutoPull` (hydrate and `listPage`), which is right. Goal soft-delete and `LoomStore.layer` intact. |
| 43 | `apps/server/src/project/ProjectSetupScriptRunner.ts` | OK | Breadcrumb, setup turns and foreign-home skip intact; #59602's `expectedPid` sits inside the `completion` effect that Loom forks detached, so the idle close still runs. |
| 44 | `packages/contracts/src/rpc.ts` | OK | Imports and Loom RPCs. |
| 45 | `apps/server/src/workspace/WorkspaceEntries.ts` | OK | `locateFiles` mirrors upstream's `search` (same index key, `markSearched`, provider). |
| 46 | `apps/server/src/process/externalLauncher.ts` | OK | Client-launched remote editor lines. |
| 47 | `apps/server/src/serverSettings.test.ts` | OK with a note | Two type errors at l.219, l.237 for Loom's required `selectedModels`/`showOnlySelectedModels` (DL-4082; test only, S2a). |
| 48 | `apps/server/src/http.test.ts` | OK | Test. |
| 49 | `apps/server/src/cloud/ManagedEndpointRuntime.ts` | OK | `Cause.pretty` in two warnings. |
| 50 | `apps/server/src/relay/AgentAwarenessRelay.ts` | OK | Loom events skip agent awareness before the switch. |
| 51 | `apps/server/src/project/RepositoryIdentityResolver.test.ts` | OK | Test. |
| 52 | `packages/shared/src/serverSettings.test.ts` | OK | Test. |
| 53 | `packages/provider-pi/src/server/rpc.ts` | OK | `loomRouteRecord` and the PATH prepend intact; #62323's dropped-record routing fails pending requests only. |
| 54 | `packages/shared/src/shell.test.ts` | OK | Test. |
| 55 | `apps/server/src/serverRuntimeStartup.ts` | OK | DL-81's guards (l.241, l.575), Loom's recovery phase and the pi auto-bootstrap model intact. |
| 56 | `apps/server/src/orchestration-v2/CheckpointRollbackService.ts` | OK | The `loom` option still reaches `isCheckpointRestoreIsolated` (l.298 to 304) after #59577's under-lock re-read. |
| 57 | `apps/server/src/orchestration-v2/ProviderEventIngestor.ts` | OK with a note | `toolOutputImageStore.persist` (l.769) is still the only turn-item write path for tool images (the reclaim job aside); #61295's change is outside it. |
| 58 | `apps/server/src/orchestration-v2/legacy/LegacyV1Cutover.integration.test.ts` | OK | Test. |
| 59 | `packages/provider-core/src/server/notification.ts` | OK | Loom's widened `message` pick. |
| 60 | `packages/shared/src/composerContextReferences.test.ts` | OK | Test; matches the production text. |
| 61 | `apps/server/src/mcpApps/McpAppRequests.ts` | OK | Quiet wake for stopped pi threads; upstream only renamed types. |
| 62 | `docs/operations/00_development.md` | OK | Loom's three lines (R85). |
| 63 | `apps/server/src/mcp/toolkits/thread/tools.ts` | OK | Agent tool omits the client-only fields; Loom's search sources. |
| 64 | `docs/user/tools.md` | OK | Doc line. |
| 65 | `docs/user/composer.md` | OK | Doc lines. |
| 66 | `docs/user/thread-sidebar.md` | OK | Doc section. |
| 67 | `packages/contracts/src/index.ts` | OK | Loom's barrel exports. |
| 68 | `apps/server/src/process/externalLauncher.test.ts` | OK | Test. |
| 69 | `packages/provider-acp-registry/src/server/driver.test.ts` | OK | Test. |
| 70 | `apps/server/src/workspace/restoreMissingWorktree.ts` | OK | Disk-floor check on the only re-creation branch (l.424) after #58922. |
| 71 | `packages/shared/src/usageLimits.test.ts` | OK with a note | Test; see row 7 (`login` missing, S2a). |
| 72 | `apps/server/src/orchestration-v2/Orchestrator.control-reads.test.ts` | OK | Test. |
| 73 | `apps/server/src/orchestration-v2/ThreadSettlementService.test.ts` | OK | Test. |
| 74 | `apps/server/src/mcp/McpHttpServer.ts` | OK | Loom's two lines. |
| 75 | `packages/shared/src/threadLinks.ts` | OK | Loom's page-origin pattern; upstream changes are `perf` only. |
| 76 | `packages/shared/src/shell.ts` | OK | `withLocalNodeModulesBin`. |
| 77 | `apps/server/src/project/ProjectService.test.ts` | OK | Test. |
| 78 | `packages/provider-pi/src/server/status.ts` | OK | Loom's removal of upstream's `--no-extensions` probe is deliberate (DL-2072, the comment at l.226 to 228); templates, `isDefault` and bundled launch intact beside #52847 and #58184. |
| 79 | `apps/server/src/http.ts` | OK | Artefact-viewer cache override (l.687, l.927 to 934); upstream's default asset header is still `private, max-age=3600` (l.146), the string Loom compares against. |
| 80 | `apps/server/src/mcp/McpSessionRegistry.ts` | OK | Exact capability set (P3-6) and the consult client; upstream's #59617 liveness change is elsewhere, and no new `issue` caller passes a capability set. |
| 81 | `packages/shared/src/toolOutput.ts` | OK | Loom's pi tool names. |
| 82 | `packages/provider-pi/src/server/adapter.test.ts` | OK | Test. |
| 83 | `packages/contracts/src/orchestrationV2ShellWire.ts` | OK | `openQuestions`, `workstream` in the wire policy. |
| 84 | `apps/server/src/project/ProjectService.deletion.test.ts` | OK | Test. |
| 85 | `apps/server/src/orchestration-v2/RestartContinuation.ts` | OK | DL-690 and DL-1708 intact after #59583 moved the block reason out. |
| 86 | `apps/server/src/serverSettings.ts` | OK | Embedder key redaction. |
| 87 | `apps/server/src/orchestration-v2/ProviderEventIngestor.test.ts` | OK | Comment. |
| 88 | `apps/server/src/auth/SessionStore.ts` | OK | `Cause.pretty` in two annotations. |
| 89 | `packages/contracts/src/scheduledTask.ts` | OK | `promptAuthorThreadId`. |
| 90 | `apps/server/src/workspace/WorkspaceFileSystem.ts` | OK | Out-of-workspace reads and the per-request cap; upstream's 14-line change elsewhere. |
| 91 | `packages/provider-core/src/server/handoffBudget.ts` | OK | Loom's recovery line (see row 2). |
| 92 | `apps/server/src/orchestration-v2/ThreadDeletion.ts` | OK | DL-74's detach-then-skip order beside #57898's turn end. |
| 93 | `packages/provider-core/src/server/textGenerationPrompts.ts` | OK | Loom's goal-title prompt. |
| 94 | `apps/server/src/persistence/Migrations.test.ts` | OK | Test. |
| 95 | `packages/shared/src/mcpApp.test.ts` | OK | Test. |
| 96 | `apps/server/src/orchestration-v2/ContextHandoffDelivery.ts` | OK | Loom's two recipe removals. |
| 97 | `packages/contracts/src/project.ts` | OK | Loom's file-chip contracts. |
| 98 | `apps/server/src/orchestration-v2/ThreadDeletion.test.ts` | OK | Test. |
| 99 | `packages/shared/src/projectSettings.test.ts` | OK | Test. |
| 100 | `packages/effect-codex-app-server/src/replay.ts` | OK | DL-3148's replay id. |
| 101 | `scripts/dev-runner.test.ts` | OK | Test. |
| 102 | `packages/shared/src/String.ts` | OK | Comment. |
| 103 | `apps/server/src/orchestration-v2/http.ts` | OK | Loom's snapshot goals. |
| 104 | `docs/user/usage.md` | OK | Doc line. |
| 105 | `packages/contracts/src/keybindings.ts` | OK | Loom's tab commands. |
| 106 | `docs/user/remote-access.md` | OK | Doc line. |
| 107 | `packages/contracts/src/clientRpcPermissions.ts` | OK | Loom's permission rows. |
| 108 | `packages/contracts/src/model.ts` | OK | Pi default model rows (DL-85). |
| 109 | `packages/shared/src/mcpApp.ts` | OK | `isPiMcpToolName`. |
| 110 | `packages/source-control-github/src/server/GitHubIssueTracker.test.ts` | OK | Test. |
| 111 | `docs/user/keybindings.md` | OK | Doc comment. |
| 112 | `apps/server/src/mcp/McpInvocationContext.ts` | OK | Loom's capability. |
| 113 | `apps/server/src/terminal/Manager.startup.test.ts` | OK | Test. |
| 114 | `packages/contracts/src/baseSchemas.ts` | OK | Cost amounts. |
| 115 | `packages/shared/src/model.ts` | OK | Pi-first driver and DL-1720's pick rule. |
| 116 | `scripts/lib/cli-external-packages.ts` | OK | Loom's prefixes cover upstream's two names. |
| 117 | `apps/server/package.json` | OK | Every Loom dependency present; JSON parses. |
| 118 | `apps/server/src/orchestration-v2/ContextHandoffService.test.ts` | OK | DL-4076's footer assertion (comment trimmed after the first check). |
| 119 | `third-party-licenses.config.json` | OK | Parses; Loom's notices stand. |
