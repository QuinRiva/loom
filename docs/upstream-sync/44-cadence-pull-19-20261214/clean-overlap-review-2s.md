Status: complete

# Pull 19 clean-overlap review, Gate 2s: server, packages, config and docs

Reviewer: thread `thread:mcp:f76c69e9-788b-414d-b9b0-117a079863d8:workstream-scaffold:2d1f821f-36b8-410e-a64c-eb6332863723:2`, read-only.
Refs: base `4cf5a21959`, Loom `7101b4d71c6` (the merge's first parent), upstream `349fb6fb16`, merge `702bc22d063`. S2a's commits after the merge were checked up to `e9f738e47d6`, plus its uncommitted working tree where it touches these files.

**Result, 128 files:** OK 114 · OK with a note 11 · DEFECT 3. All three DEFECTs are compile errors in a Loom line that upstream's restructuring broke: one in source (D1), two in tests (D2, D3). None changes what a user sees at runtime. S2a already has all three in hand: Gate 1 named D1, and S2a's working tree already holds the fixes for D2 and D3, uncommitted. No silently merged file disables a Loom behaviour or contradicts a standing ruling.

## Method

Doc 29's method, in pull 18's form:

- **Machine check.** For each of the 128 files I compared the sorted `+`/`-` lines of `4cf5a21959..7101b4d71c6` (what Loom added) with those of `349fb6fb16..702bc22d063` (what the merge carries over upstream). They match for **126**. The two that differ both hold S1 edits with DL rows: `pnpm-workspace.yaml` (DL-3510, DL-3511) and `apps/server/src/git/GitWorkflowService.ts` (DL-3528). So the merge dropped or altered no Loom line anywhere else.
- **Checker output.** I filtered the closing lead's first lint pass (`/tmp/pull19-close/errs.json` and `check-nofmt.txt`, DL-3559) to these 128 files. Beyond suppression syntax and mock-ban findings (S2a's procedure), it reports one type error in source (D1), two test-layer errors (D2, D3), one `require-error-cause` and one `no-low-value-comments`. The closing lead counted D2 and D3 in "the layer family" of #53761. They are not: each comes from an upstream test or layer change meeting a Loom requirement, as below.
- **Reading.** I read the Loom hunks of every D, H and M row in the merged file, with upstream's change beside them (`git diff 349fb6fb16 702bc22d063` and `git diff 4cf5a21959 349fb6fb16`). I checked them against §8.2 and Appendix E's "intact" rows. Then I read the L rows' Loom deltas. For L-row test files with a verbatim delta and no checker finding, the disposition rests on those two facts (marked "Delta verbatim; no checker finding").
- **Known breaks first.** Every 2s row in Appendix C's "Known breaks" table is either made at the merge or still named for S2a. Rows 6 and 7 (`deriveProviderThread`, `SecureRandom` in the Loom tests) are S2a's under DL-3575. DL-3537's flush is still owed (see row 1). None is new.

## DEFECTs (all for S2a)

**D1. `apps/server/src/git/GitWorkflowService.ts` l.499 (TS2551). Gate 1's note 2 and the closing lead also name it.** Upstream refactored `make` into `makeWithGitManager(gitManager: GitWorkflowManager)` (l.234 to 250), typed on a `Pick` of `GitManager`'s service. Loom's `remoteStatuses: gitManager.remoteStatuses`, used by the repository-batched status poller, is not in that `Pick`.
- **Production is unaffected.** `make` passes the full `GitManager`, so the value is there at runtime, and Loom's batched git status works in production.
- **The gate is not.** `vp run check` fails until this compiles.
- **Fix:** add `| "remoteStatuses"` to the `Pick`, marked. Then upstream's `layerGitOnly` (l.711 to 731) needs a marked `remoteStatuses: () => unsupported("remoteStatuses")` too, or its object literal stops compiling. That layer is test-only, used by `ThreadLaunchService.test.ts` and `runtimeLayer.test.ts`.

**D2. `apps/server/src/serverRuntimeStartup.test.ts` l.481 (TS2740, missing `GitWorkflowService`).** Loom's foreign-home case is the only test that the boot-time automatic pull refuses a checkout this home does not own (DL-81, DL-3528).
- **The break:** it still ends with `.pipe(Effect.provideService(GitVcsDriver.GitVcsDriver, git))`. Upstream's #52950 turned `git` into a `Layer` and moved the pull into `GitWorkflowService.autoPullDefaultBranch`, and rewrote the two sibling calls above to `.pipe(Effect.provide([git, workflow]))`.
- **Without the fix:** the guard's only test neither compiles nor runs.
- **Fix:** the same `Effect.provide([git, workflow])`. **S2a's working tree already has exactly this (uncommitted).**

**D3. `apps/server/src/orchestration-v2/CheckpointService.test.ts` l.516 to 598 (TS2375, missing `LoomStoreV2`).** Upstream's new #51743 case ("plain directories no longer warn during baseline capture") builds its own `layerTest`. Loom's `CheckpointService.layer` requires `LoomStoreV2` (P3-17 baseline refs), which that layer does not supply.
- **Without the fix:** upstream's regression test for that fix cannot run on Loom.
- **Fix:** add the file's existing `layerNoLoomWorkstream`, marked, to that `Layer.mergeAll`. **S2a's working tree already has exactly this (uncommitted).**

## Notes worth carrying

- **DL-3537's flush is still owed.** At `e9f738e47d6`, and in the working tree, `applyLoomProjectionEvent(sql, event)` at `apps/server/src/orchestration-v2/ProjectionStore.ts` l.3017 runs with #55130's `writes` possibly unflushed. I re-read the two reads in `apps/server/src/loom/projection/loomProjection.ts` (l.313, l.404): Appendix C's safety argument holds today. S2a's marked flush above l.3017 is the edit Gate 2s was to read, and it is not there to read yet. S3 should confirm it lands, with `apps/server/src/loom/projection/*.test.ts` run against it.
- **`packages/shared/src/keybindings.ts`: Appendix C says nothing collides, but two keys overlap by design.** #54942 binds `mod+alt+3` and `mod+alt+4` to the Usage page's month and quarter, macOS only (`usagePageOpen && isMac`). Those are Loom's tab-jump 3 and 4.
  - On a Mac with the Usage page open, Cmd+Option+3/4 change the period instead of switching thread tab. Everywhere else, tab jumps work.
  - Loom's no-collision test keys on key plus `when`, so it passes.
  - No action. One line in Carl's recap at most.
- **`autoPullDefaultBranch`'s new `"foreign-home"` result (DL-3528) is handled by both callers.** `serverRuntimeStartup.ts` l.260 skips any string result. `VcsStatusBroadcaster.ts` l.876 returns `null` for any string other than `"checkout-changed"`. The startup pull now meets two guards, its own and the one inside the workflow, which is harmless.
- **Loom's batched remote status does not wait for a still-running fetch.** Upstream's per-folder path waits when `AwaitStatusFetch` is set. Only the startup pull sets it, and that reads per folder, so nothing is affected.
- **Lint-only findings S2a has met or will meet:**
  - `UsageLimitSources.ts` l.444: fixed in `e9f738e47d6`.
  - `OpenCodeRuntime.ts` l.655: a five-line comment run; fixed in the working tree.
  - The suppression rewrites in `CheckpointService.ts` and `contracts/src/project.ts`: fixed in `e9f738e47d6`.

## For the live smoke (S4) and the suites, things reading cannot settle

1. **Upstream tests that assume upstream defaults Loom changed.** Two candidates: pi as the default driver (`packages/shared/src/model.ts`) and one active project per workspace root (migration 1018, as Loom's `ws.test.ts` edits show). Such a test compiles but fails at runtime. S2a's suite run is where these show; resolve each by Rule T.
2. **Batched git status on #54829's rebuilt fetch.** S4 should check that a sibling worktree's ahead/behind and PR chip update after a push to its branch. This is Loom's one-fetch-per-repository path; it now runs through upstream's new isolated fetch, which no test covers end to end.
3. **The boot pull's foreign-home refusal on a seeded dev instance.** With D2 fixed this has a unit test; a boot of the copied-database dev instance should log the refusal and pull nothing.
4. **Open questions.** A non-blocking `loom-ask:` should appear in the open-questions list and never as "Input needed". An orchestrator's message into that child should still be accepted under #52085's new live-question refusal.

## Every file

| # | path | disposition | note |
| ---: | --- | --- | --- |
| 1 | `apps/server/src/orchestration-v2/ProjectionStore.ts` | OK with a note | All 30 Loom hunks carried verbatim. One shell SQL (`sql<ShellThreadRow>`, l.11100) is the only producer of `open_questions_json`, so `decodeLoomOpenQuestions` never sees `undefined`; `json_group_array` over no rows gives `[]`. The cold-shell join (DL-1650) is intact at l.12518 to 12590. The `isLoomDomainEvent` early return (l.1321) returns upstream's new `base` (#52597); Loom events never set `cleanup`. **DL-3537's flush is not made yet** (not at `e9f738e47d6`, not in the working tree): `applyLoomProjectionEvent(sql, event)` at l.3017 still runs while #55130's `writes` may hold queued statements. Safe today for the reasons Appendix C gives; S2a's marked flush above l.3017 is still owed and is the edit to read before S3. |
| 2 | `pnpm-workspace.yaml` | OK with a note | The one file where the merge differs from Loom's delta, by the lead's DL-3510 and DL-3511 edits: Loom's duplicate `onnxruntime-node: false` and its comment are gone, upstream's (l.33) stands, `protobufjs: false` kept, and the marked `@huggingface/transformers>onnxruntime-node: 1.31.1` override is at l.216 to 217. Pi 1.6.1 catalog, patch and `minimumReleaseAge: 0` intact (R4, R5). |
| 3 | `apps/server/src/vcs/GitVcsDriverCore.ts` | OK with a note | No upstream hunk inside a Loom hunk. Loom's batch (`readStatusDetailsRemoteBatch`, l.3873) fetches through `statusRemoteRefreshCache` with the same `{gitCommonDir, remoteName}` key as upstream's per-folder path, so #54829's rebuilt `fetchRemoteForStatus` (isolated objects dir, reference-transaction hook, `refreshRemoteHead`) is inherited. One difference: upstream's per-folder path waits for a still-running fetch when `AwaitStatusFetch` is set (l.3034 to 3036); the batch does not. Only the startup pull sets it and that reads per folder, so no effect. Foreign-home guards (saveIndexRefresh, createWorktree, removeWorktree, pruneWorktrees) intact (R111, D15). |
| 4 | `packages/contracts/src/orchestrationV2.ts` | OK | Every Loom field and union splice present. #52085's `liveQuestionRequestIds` counts only `responseCapability.type === "live"`; Loom's `loom-ask:` requests are `message`, so an orchestrator can still message a child waiting on Carl. The shell wire rows (R100) intact. |
| 5 | `apps/server/src/vcs/GitVcsDriverCore.test.ts` | OK | Loom's batch, stacked-base and fetch-fallback cases carried verbatim; no checker finding. |
| 6 | `apps/server/src/ws.test.ts` | OK | Loom's service stubs and `WsRpcGroup.omit(LOOM_WS_METHODS)` sites carried; no checker finding in upstream's 9 new commits' tests, so none needs a Loom service it lacks. |
| 7 | `vite.config.ts` | OK with a note | jsdom allow-list (R22), MDX format ignores, English-only i18n exemptions (R17) and the workstream registration override intact beside #53201's mock ban and #53486's lint-staged move. S2a's `5e8c9b9b05a` adds Loom's mock allowlist as a second marked `excludeFiles` source (DL-3508). |
| 8 | `apps/server/src/observability/RpcInstrumentation.ts` | OK | Loom's 28 rows intact; the map still `satisfies Record<WsRpcMethod, string>`. The lost `rpcInstrumentationLayer` is upstream's rename to `makeRpcInstrumentationLayer(client)` (#55202), as §8.2 asked Gate 2s to confirm. |
| 9 | `apps/server/src/git/GitManager.ts` | OK | Loom's `remoteResultFromDetails` split keeps upstream's `readRemoteStatus` head (including its `options.statusDetails`) and the merged-PR ahead-count rule; `remoteStatuses` exported. |
| 10 | `apps/server/src/server.ts` | OK | Loom's layers (ToolOutputImageStore, LoomStore for settlement, Loom runtime layers, ThreadSearchLoom with its embedder, diagnostics, LoomAgentHttp, LoomDeploy) intact beside #55027's compaction worker and #54291's startup-warnings layer. Thread search keeps Loom's index (l.271, l.888 ruling). |
| 11 | `apps/server/src/workspace/WorkspaceSearchIndex.ts` | OK | `locateFiles` runs through `runSearch` with fff's `globAsync`, the async API #52888 moved every search to. |
| 12 | `packages/shared/src/usageLimits.ts` | OK | Loom's signed-out-account rules and its private duration copy sit beside #55141's wording and #49835's fill change, in different functions. |
| 13 | `apps/server/src/project/ProjectSetupScriptRunner.ts` | OK | #54931 changed only `wrapCommandForCompletion`'s PowerShell text; Loom's breadcrumb wraps whatever command it gets and maps the completion's exit code as before. Foreign-home refusal intact. |
| 14 | `apps/server/src/orchestration-v2/ThreadManagementService.ts` | OK | Loom's `thread.spawn` / `thread.fork.prepare` early returns and the `loom` message field carried; #691's author label reaches the message record. |
| 15 | `apps/server/src/orchestration-v2/ProjectionStore.test.ts` | OK | One Loom line (consult cards out of the fold), matching `INLINE_TOOL_NAME` in `ProjectionStore.ts`. |
| 16 | `apps/server/src/storageCleanup.ts` | OK | `storageCleanupActivityAt` export restored (R109, D2). Whether #54304's new worktree cleanup needs the foreign-home guard is S2a's §8.2 check, not a merge defect. |
| 17 | `apps/server/src/vcs/GitVcsDriver.ts` | OK | Loom's batch types, `refsGeneration` and the atomic `update-ref --stdin` delete carried; upstream's #53062 caller now wraps that delete in the workspace lock and `Effect.ignore`, so a failed delete stays quiet as before. |
| 18 | `apps/server/src/orchestration-v2/CheckpointService.ts` | OK with a note | P3-17 baseline capture and diff base intact; Loom's capture already catches `VcsUnsupportedOperationError`, which #51743 now also catches upstream. S2a's `e9f738e47d6` rewrote the `node:crypto` suppression to oxlint syntax with a reason. |
| 19 | `apps/server/src/orchestration-v2/CheckpointRollbackService.ts` | OK | Loom's optional `LoomStoreV2` reaches `isCheckpointRestoreIsolated`; #53062's `moveMissingEntries` runs after the isolation decision. |
| 20 | `apps/server/src/orchestration-v2/ProviderTurnControlService.ts` | OK | Sender note skipped for pi at l.448 to 451, still the file's only `withMessageSenderNote` call (R37); `environmentId`, `linkedSender` and `loom` reach `steerTurn`. #53201's `Quiescence` is a default-valued reference. |
| 21 | `apps/server/src/git/GitWorkflowService.ts` | DEFECT D1 | l.499 `remoteStatuses: gitManager.remoteStatuses` does not compile (TS2551): upstream's new `GitWorkflowManager` `Pick` (l.234 to 247) lacks Loom's `remoteStatuses`. See D1. (The merge's other difference here, the foreign-home guard in `autoPullDefaultBranch`, is DL-3528's and correct: both callers treat any string result as a skip.) |
| 22 | `apps/server/src/relay/AgentAwarenessRelay.ts` | OK | Loom's `isLoomEventType` return sits after #55130's v1-import check and before the switch; the new full-event signature is satisfied. |
| 23 | `packages/shared/src/serverSettings.ts` | OK | Allow-list model fields at l.500 to 501 (R47), workstream presets, embedder key keep and failover merge intact beside #54291. |
| 24 | `apps/server/src/orchestration-v2/PullRequestWatchReactor.ts` | OK | `endsWithoutRead` has one caller (l.855) and it passes the Loom-child flag (R32, DL-474). |
| 25 | `apps/server/src/orchestration-v2/CheckpointRestoreSafety.ts` | OK | Loom's isolated-owner exemption runs inside the sibling loop; #53062's ancestor-walking `resolve` changes only how paths are compared. |
| 26 | `packages/shared/package.json` | OK | Loom's 12 subpath exports intact beside #54101's. |
| 27 | `apps/server/src/project/ThreadWorkspaceService.ts` | OK | Move refusal for a root with sub-threads intact at l.211 to 221 (D25, DL-3252). |
| 28 | `apps/server/src/auth/SessionStore.ts` | OK | Two `Cause.pretty` annotations; nothing else. |
| 29 | `packages/shared/src/composerContextReferences.test.ts` | OK | Loom's cases beside #50441's label case; no checker finding. |
| 30 | `apps/server/integration/wireTransferBenchmark.integration.test.ts` | OK | `loom: false` at l.305 (D13, DL-3142); stubs for Loom's ws services carried. |
| 31 | `packages/provider-core/src/server/handoffBudget.ts` | OK | Loom's `sourceThreadId` text replaces the `t3_thread_read` instruction; #54319 changed rendering elsewhere in the file. All three callers are in `ContextHandoffService.ts`. |
| 32 | `apps/server/src/usage/UsageLimitSources.ts` | OK with a note | `enabledSource` (R117) and no-redirect (R118) intact. The new `require-error-cause` rule flagged Loom's l.444 `mapError`; S2a's `e9f738e47d6` added the same marked suppression upstream gave its twin at l.290. |
| 33 | `apps/server/src/pullRequest/PullRequestWatchService.ts` | OK | DL-471 clause at l.159 still guards only the subagent refusal, after #52376's renamed-repo key (R31). |
| 34 | `apps/server/src/auth/RpcAuthorization.ts` | OK | Loom's rows intact; `issuesSummaries` has its upstream row, so the exhaustive map compiles. |
| 35 | `packages/shared/src/keybindings.ts` | OK with a note | DL-2670's order holds (tab rules above terminal rules, R71). Appendix C's "neither collides" is not quite right: #54942 adds `mod+alt+3` / `mod+alt+4` for the Usage page's month and quarter on macOS (`when: usagePageOpen && isMac`), which are Loom's tab-jump 3 and 4 keys. The later, narrower rule wins, so on a Mac with the Usage page open Cmd+Option+3/4 change the period instead of switching thread tab; everywhere else tab jumps work. Loom's no-collision test keys on key+when, so it passes. No realistic cost; a line in the recap at most. |
| 36 | `packages/provider-core/src/server/managedProvider.ts` | OK | `retractUsageLimits` honours `published` (R119); upstream's only change is a suppression rewrite. |
| 37 | `packages/shared/src/shell.ts` | OK | `withLocalNodeModulesBin` appended; upstream's change is elsewhere. |
| 38 | `apps/server/src/feedback/FeedbackReport.ts` | OK | Loom's `t3` commands listed (DL-3148). |
| 39 | `apps/server/src/cli/config.ts` | OK | Loom's home selection and live-home refusal precede the first write; #54842's `process.cwd()` change is in place at the `rawCwd` line. |
| 40 | `apps/server/src/cloud/serviceProtocol.ts` | OK | `decodeServiceState` export restored (R109, D2). |
| 41 | `apps/server/src/observability/Observability.ts` | OK | SQL statement-span opt-in at l.19 and l.83 to 84 (R61). |
| 42 | `docs/operations/04_observability.md` | OK | Loom's two lines (R85) beside #53302's link fix. |
| 43 | `docs/user/subagents.md` | OK | Loom's two notes still true beside #54172's reworded Inspect bullet. |
| 44 | `packages/contracts/src/scheduledTask.ts` | OK | `promptAuthorThreadId` (#691). |
| 45 | `apps/server/package.json` | OK with a note | Loom's pi, transformers and google-auth dependencies beside #53104's `onnxruntime-node` 1.31.1; the version clash is DL-3511's override (in place). |
| 46 | `apps/server/src/orchestration-v2/ContextHandoffService.test.ts` | OK | The expectation matches the producer at `ContextHandoffService.ts` l.287 word for word. |
| 47 | `third-party-licenses.config.json` | OK | As Appendix C: name matches outrank Loom's repository-URL `onnxruntime` override; moot under DL-3511. |
| 48 | `apps/server/src/provider/ProviderRegistry.test.ts` | OK | Delta verbatim; no checker finding. |
| 49 | `apps/server/src/cloud/ManagedEndpointRuntime.ts` | OK | Two `Cause.pretty` annotations beside #53062's rewrite of `installPinnedRelayClient`. |
| 50 | `apps/server/src/serverRuntimeStartup.test.ts` | DEFECT D2 | l.481 Loom's foreign-home case still provides `GitVcsDriver` as a service; upstream's #52950 made `git` a `Layer` and moved the pull into `GitWorkflowService`, so its two siblings above use `Effect.provide([git, workflow])`. TS2740 and a missing `GitWorkflowService`. See D2. |
| 51 | `apps/server/src/orchestration-v2/ProviderEventIngestor.ts` | OK | `toolOutputImageStore.persist` wraps the stored payload on the turn-item path #53340 left in place. |
| 52 | `apps/server/src/git/GitManager.test.ts` | OK | Delta verbatim; no checker finding. |
| 53 | `apps/server/src/project/ProjectService.ts` | OK | Auto-pull reported from project settings, which is where upstream's #52950/#54184 pull reads it (`projectSettingsOverrides[].defaultAutoPull`); goal soft-delete on project delete intact. |
| 54 | `apps/server/src/process/externalLauncher.ts` | OK | Client-launched Zed arm and refusal intact beside #51623. |
| 55 | `apps/server/src/orchestration-v2/CheckpointService.test.ts` | DEFECT D3 | Upstream's new #51743 case (l.516 to 598) builds its own `layerTest` without Loom's `LoomStoreV2` stub, which Loom's `CheckpointService.layer` requires. TS2375 plus a missing service. See D3. |
| 56 | `packages/contracts/src/server.ts` | OK | Loom's draft/query schemas, `remoteEditorSshHost` and `referenceLinks` beside #53066's `ServerSettingsFullWire`. |
| 57 | `knip.jsonc` | OK | Loom's entries and ignores intact; no duplicate workspace key. |
| 58 | `apps/server/scripts/migrate-dev-db.test.ts` | OK | Loom's live-destination refusal case beside #52391's count change. |
| 59 | `apps/server/src/cli/doctor.ts` | OK | `reclaim-tool-images` subcommand beside #51318's settings report. |
| 60 | `packages/provider-pi/src/server/mcpInjection.ts` | OK | Loom's launch fields beside #31540's `T3_MCP_BROWSER_TOOLS_ENV` import; no browser text reaches pi's prompt here (R33 is `mcpExtensionSource.ts`'s). |
| 61 | `docs/user/providers-claude.md` | OK | Loom's meter note and pooled-router section beside #52256. |
| 62 | `docs/user/remote-access.md` | OK | Loom's cross-machine section does not mention the Labs switch #52140 removed, so it stays true. |
| 63 | `packages/contracts/src/composerContext.test.ts` | OK | Loom's exact-optional encode cases beside #53243's. |
| 64 | `apps/server/src/orchestration-v2/ShellChangeLog.test.ts` | OK | Loom's timed tool update beside #54303's batch-size import. |
| 65 | `apps/server/src/serverRuntimeStartup.autoPull.test.ts` | OK | Loom's store, filesystem and dispatcher stubs; no checker finding. |
| 66 | `packages/provider-opencode/src/server/OpenCodeRuntime.ts` | OK with a note | Loom's two-line comment now runs into #52705's three-line one, a five-line comment that `no-low-value-comments` flags. Lint only; S2a's working tree separates them with a blank line. |
| 67 | `packages/provider-pi/src/server/mcpBridge.testkit.ts` | OK | `T3_LOOM_HIDDEN_TOOLS` beside #31540's browser flag. |
| 68 | `apps/server/src/orchestration-v2/ProviderTurnStartService.testkit.ts` | OK | `layerEnvironmentIdentity` beside #53029's compaction layer. |
| 69 | `apps/server/src/orchestration-v2/boundedSnapshotTransport.test.ts` | OK | `LoomStore.layer` and the per-request context beside #53761's crypto layer. |
| 70 | `packages/contracts/src/keybindings.ts` | OK | Tab commands and `notifications.dismissAll` beside #52017's `chat.citeSelection`. |
| 71 | `apps/server/src/project/RepositoryIdentityResolver.test.ts` | OK | Delta verbatim beside #53486's suppression rewrite. |
| 72 | `packages/provider-pi/package.json` | OK | Loom's subpath exports and pi dependency; upstream only dropped `typecheck`. |
| 73 | `evals/package.json` | OK | Loom's eval scripts and pi dependency; upstream only dropped `typecheck`. |
| 74 | `apps/server/src/assets/AssetAccess.test.ts` | OK | Delta verbatim; no checker finding. |
| 75 | `apps/server/src/orchestration-v2/Orchestrator.control-reads.test.ts` | OK | Delta verbatim; no checker finding. |
| 76 | `packages/shared/src/paletteSearch.ts` | OK | One widened `source` type; #50949 deleted `messagePhrase`, which no file references. |
| 77 | `apps/server/src/orchestration-v2/RestartContinuation.ts` | OK | `withStashedSteer` wraps the continuation text; #55328's skip reporting is elsewhere in the function. |
| 78 | `packages/contracts/src/rpc.ts` | OK | Loom's absolute-path and locate RPCs and `LoomWsRpcs` intact. |
| 79 | `apps/server/src/workspace/WorkspaceEntries.ts` | OK | `locateFiles` uses `markSearched` and `workspaceSearchIndexes`, both still upstream's. |
| 80 | `apps/server/src/project/ProjectService.deletion.test.ts` | OK | Delta verbatim; no checker finding. |
| 81 | `apps/server/src/mcp/OrchestratorMcpService.test.ts` | OK | Delta verbatim; no checker finding. |
| 82 | `apps/server/src/project/ProjectService.test.ts` | OK | Delta verbatim; no checker finding. |
| 83 | `apps/server/src/mcp/toolkits/orchestrator/handlers.ts` | OK | `writesWithCapability` on the two scheduled-task tools; `t3_thread_force_stop` (#51000 family) is withheld by `families.ts` by construction (DL-3516). |
| 84 | `packages/contracts/src/project.ts` | OK with a note | S2a's `e9f738e47d6` rewrote the two schema-constructor suppressions to oxlint syntax with reasons. |
| 85 | `apps/server/src/http.test.ts` | OK | Delta verbatim; no checker finding. |
| 86 | `apps/server/src/persistence/DatabaseMaintenance.test.ts` | OK | Loom drops only the 069 message-search seed and assertion (1065 drops that index); #54689's new restart-repair cases do not read it. |
| 87 | `apps/server/src/mcp/toolkits/thread/tools.ts` | OK | Loom's search-source union and omitted client fields; `t3_thread_group` is withheld by construction (DL-3516). |
| 88 | `packages/shared/src/model.ts` | OK | Pi default driver and DL-1720's option-less match; #55144's additions are new functions. |
| 89 | `packages/shared/src/serverSettings.test.ts` | OK | Delta verbatim; no checker finding. |
| 90 | `apps/server/src/orchestration-v2/EffectWorker.ts` | OK | `loom` carried on follow-up beside #54306. |
| 91 | `apps/server/src/serverSettings.test.ts` | OK | Delta verbatim; no checker finding. |
| 92 | `apps/server/src/project/ProjectSetupScriptRunner.test.ts` | OK | One Loom line; no checker finding. |
| 93 | `apps/server/src/persistence/initializeV2Database.test.ts` | OK | Loom's ledger seed beside #51601's auto_vacuum case. |
| 94 | `apps/server/src/binCli.ts` | OK | `t3 goal` and `t3 loom-migrate` registered. |
| 95 | `apps/server/src/assets/AssetAccess.ts` | OK | `mutable` on every file asset and attachment-backed tool images; #50226's lazy driver lookup is elsewhere. |
| 96 | `apps/server/src/checkpointing/CheckpointDiffQuery.ts` | OK | P3-17 baseline diff for one-run ranges beside #53190's binary-file change. |
| 97 | `packages/contracts/src/editor.ts` | OK | Zed-remote editor and helpers appended. |
| 98 | `packages/shared/src/usageLimits.test.ts` | OK | `login: null` on Loom's fixtures; no checker finding. |
| 99 | `apps/server/src/usage/UsageService.test.ts` | OK | `withLoomPiOff` on the two cases that expect no pi access request. |
| 100 | `apps/server/src/mcp/McpHttpServer.ts` | OK | Loom's toolkit registration in `layerTools`. |
| 101 | `apps/server/src/serverSettings.ts` | OK | Embedder key redaction intact. |
| 102 | `apps/server/src/orchestration-v2/http.ts` | OK | `loomSnapshotGoals` on the HTTP shell snapshot (seam 15). |
| 103 | `packages/provider-acp-registry/src/server/driver.test.ts` | OK | Delta verbatim; no checker finding. |
| 104 | `apps/server/src/http.ts` | OK | `assetCacheControl` replaces only the default long cache, so upstream's media `no-store` stands. |
| 105 | `packages/contracts/src/server.test.ts` | OK | Delta verbatim; no checker finding. |
| 106 | `apps/server/integration/transferBudgetV2.integration.test.ts` | OK | Delta verbatim; no checker finding. |
| 107 | `apps/server/src/orchestration-v2/ShellStream.test.ts` | OK | Delta verbatim; no checker finding. |
| 108 | `packages/shared/src/toolOutput.ts` | OK | Pi MCP tool names and attachment-backed images beside #50533. |
| 109 | `apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts` | OK | Steer-stash exemption (DL-2401, DL-2402) beside #52597. |
| 110 | `scripts/dev-runner.test.ts` | OK | Delta verbatim beside #53486's suppression rewrite. |
| 111 | `packages/provider-core/src/server/textGenerationPrompts.ts` | OK | `buildEmergentGoalPrompt` appended. |
| 112 | `packages/provider-pi/src/server/status.test.ts` | OK | Loom's no-probe case (DL-2072). |
| 113 | `apps/server/src/mcp/McpInvocationContext.ts` | OK | `workstream` capability listed. |
| 114 | `docs/user/composer.md` | OK | Loom's meter and `!` search notes. |
| 115 | `apps/server/src/persistence/Migrations.test.ts` | OK | Loom's `< 1000` filter beside #54688. |
| 116 | `apps/server/src/orchestration-v2/CheckpointRollbackService.taskFolder.test.ts` | OK | Delta verbatim; no checker finding. |
| 117 | `apps/server/src/orchestration-v2/ProjectSettingsUpgrade.integration.test.ts` | OK | Delta verbatim; no checker finding. |
| 118 | `apps/server/src/orchestration-v2/ThreadDeletion.test.ts` | OK | Delta verbatim; no checker finding. |
| 119 | `apps/server/src/orchestration-v2/http.test.ts` | OK | Delta verbatim; no checker finding. |
| 120 | `docs/user/keybindings.md` | OK | Loom's change-navigation section. |
| 121 | `packages/contracts/src/orchestrationV2ShellWire.ts` | OK | `openQuestions: "empty-array"`, `workstream: "keep"` (R100). |
| 122 | `packages/provider-testing/src/fakeCli.ts` | OK | Delta verbatim beside #53486's suppression rewrite. |
| 123 | `packages/shared/src/shell.test.ts` | OK | Delta verbatim beside #53486's suppression rewrite. |
| 124 | `scripts/lib/cli-external-packages.ts` | OK with a note | Loom's `onnxruntime-` prefix now overlaps #53104's two exact `onnxruntime-node` / `onnxruntime-common` entries. Redundant, harmless. |
| 125 | `apps/server/src/orchestration-v2/testkit/OrchestratorScenario.ts` | OK | Loom command lock thread. |
| 126 | `apps/server/src/secrets/SecretCheck.test.ts` | OK | Delta verbatim; no checker finding. |
| 127 | `docs/user/providers-pi.md` | OK | Loom's meter note. |
| 128 | `packages/contracts/src/orchestrationV2ShellWire.test.ts` | OK | Delta verbatim; no checker finding. |
