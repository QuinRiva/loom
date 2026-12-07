# Pull 18 clean-overlap semantic review, Gate 2s: server, packages, config and docs

Status: complete

Reviewer: thread `thread:mcp:7405ccc4-76f2-4137-b2bb-7e04225cbfa1:workstream-scaffold:2fda648e-df3e-46c8-bc3c-ec79165b9123:2`, read-only.
Refs: base `46f558a487`, Loom `033ddc1d52` (merge's first parent), upstream `4cf5a21959`, merge `f80c281480`, read at `de296f3c73` and re-checked at `60d9ecfa4d` (S2a's and S2b's first commits).

## First: `apps/server/src/orchestration-v2/ProviderTurnStartService.ts` l.1950 to l.1954 (the merge's one source type error) — DEFECT D1, fixed by S2a in `f88aca2ec9`

**Closed.** S2a landed exactly the fix below in `f88aca2ec9` (marked); `apps/server/src/loom/handoff/handoff.test.ts` passes on it (8/8, run by this review). Kept here for the record of what each side meant.

(The brief names `apps/server/src/provider/`; the file is in `orchestration-v2/`.)

**What each side meant.**

- **Upstream (#47208, `836b9382ad`, 1 Dec):** before a native fork it now reads the source run's user message and passes it to `forkThread` as the optional `message` (`ProviderAdapterV2ForkThreadInput.message`, "the message that started the run `providerTurnId` belongs to"). Its only reader is Claude: `claudeCursorBeforeCompaction` lets a side chat fork from just before a `/compact` turn. Upstream has no run-less sources, so `sourceRun` is always defined there.
- **Loom (`d66ea5ce1a1`, "/handoff and /retro work on V1-imported threads"):** a V1-imported source has no V2 run, only the provider thread bound to its pi session. Loom's branch finds it with `runlessForkSourceProviderThread`, treats it as never busy, lets pi fork the whole session file, and on fork failure returns a `ProviderTurnStartError` (l.1996) before anything else reads `sourceRun`. Pi's `forkThread` (`packages/provider-pi/src/server/adapter.ts` l.4612) never reads `input.message`; no pi code does.

So a run-less source has no user message to send, and the one adapter that wants one is not pi. At runtime the merged line throws `TypeError: Cannot read properties of undefined (reading 'userMessageId')` inside the Effect, which surfaces as a defect on the turn start: every `/handoff` or `/retro` from a V1-imported thread would fail to start its kickoff turn.

**Fix (S2a):** skip the read when there is no run, marked:

```ts
const sourceMessage =
  sourceRun === undefined // loom: a run-less source has no user message (pi's fork does not read one)
    ? undefined
    : (yield* projectionStore.getThreadRecords(
        nativeForkTransfer.sourceThreadId,
        ["messages"],
        { messageIds: [sourceRun.userMessageId] },
      )).messages.find((message) => message.id === sourceRun.userMessageId);
```

Then run `apps/server/src/loom/handoff/handoff.test.ts` (its case "/handoff forks a V1-imported source with no V2 run from its bound pi session", l.254, walks exactly this branch). Nothing else in the merged branch reads `sourceRun` unguarded: l.2007 and l.2017 sit after the l.1996 guard, and `sourceAttempt` uses `sourceRun?.`.

## Method

Each file read three ways: upstream's change (`46f558a487..4cf5a21959`), Loom's hunks before the merge (`46f558a487..033ddc1d52`), and what the branch carries over upstream (`4cf5a21959..HEAD`), judged against §8.2's rulings and the decision log. Dispositions as doc 29 and pull 17: **kept-compatible** (Loom's hunk does what it did, upstream's change around it does not alter that), **adapted** (an S1 edit made it fit), **loom behaviour changed** (accepted by a ruling), **DEFECT** (S2a fixes), with a note where useful.

**Machine check.** For all 111 files, the sorted `+`/`-` lines of `46f558a487..033ddc1d52` (what Loom added) equal those of `4cf5a21959..f80c281480` (what the merge carries over upstream) for **109**; the two that differ are S1's own edits with DL rows: `WorkspaceEntries.test.ts` (the restored `TestClock` import, DL-3053) and `docs/operations/00_development.md` (DL-3035). No Loom line was dropped or altered by the merge in any other file. At `60d9ecfa4d` two more differ, both S2a's (`f88aca2ec9`): `ProviderTurnStartService.ts` (D1's fix) and `packages/shared/src/usageLimits.test.ts` (row 93).

**Tests run to settle a doubt** (single files, all green): `ThreadSettlementService.test.ts` (42), `Sqlite.test.ts` + `initializeV2Database.test.ts` + `Migrations.test.ts` (13), `keybindings.test.ts` (17), `WorkspaceEntries.test.ts` + `terminal/Manager.startup.test.ts` (22), `provider-pi` `mcpExtensionSource.test.ts` + `.loom.test.ts` (22), `loom/handoff/handoff.test.ts` (8, after D1's fix), `apps/web/src/loom/chatPathScan.test.ts` from the repo root (8).

## server-core (28)

| # | File | Disposition | Note |
| ---: | --- | --- | --- |
| 1 | `apps/server/src/auth/RpcAuthorization.ts` | kept-compatible | Loom's 28 `LOOM_WS_METHODS` rows and three out-of-workspace file rows; the map is `satisfies Record<WsRpcMethod, …>`, so a method upstream added (#47948's MCP-server methods) without a row would not compile. Upstream added rows only. |
| 2 | `apps/server/src/cli/config.ts` | kept-compatible | Loom's home selection (`selectServerBaseDir`, `ensureHomeNotLive`) sits above upstream's one change (#46519 binds `localhost` as `127.0.0.1`, l.~440), which it does not touch. |
| 3 | `apps/server/src/cli/doctor.ts` | kept-compatible | Loom's `reclaimToolImagesCommand` subcommand beside #49774's free-space check before reclaim; independent. |
| 4 | `apps/server/src/observability/RpcInstrumentation.ts` | kept-compatible | Same map shape as row 1, `satisfies Record<WsRpcMethod, string>`. |
| 5 | `apps/server/src/orchestration-v2/CheckpointCaptureService.test.ts` | kept-compatible | Four `LoomStoreV2` mocks in layers #49319 left in place. |
| 6 | `apps/server/src/orchestration-v2/CheckpointRollbackService.taskFolder.test.ts` | kept-compatible | One `LoomStoreV2` mock. |
| 7 | `apps/server/src/orchestration-v2/CheckpointService.test.ts` | kept-compatible | `layerNoLoomWorkstream` in the surviving layers. |
| 8 | `apps/server/src/orchestration-v2/CheckpointService.ts` | kept-compatible, note | Loom's P3-17 baseline still runs inside `captureScopeBaselineLocked` before the reuse copy and reads `captureTimeouts` (l.527); #47138's lock-free skip runs before it only when there is no ref to copy and the same two-timeout rule holds, so Loom's baseline is skipped exactly when upstream's is. #48231's copied-ref path is in `captureRepository`, not Loom's diff base. Branch-picker cost of `refs/t3/loom-baseline/` is `follow-ups.md` row 12. |
| 9 | `apps/server/src/orchestration-v2/DelegatedCompletionDelivery.test.ts` | kept-compatible | Loom's sort by generation in a case #49319 kept. |
| 10 | `apps/server/src/orchestration-v2/ProjectionMaintenance.test.ts` | kept-compatible | Counts on `loom_thread_search` (1065 drops upstream's table). |
| 11 | `apps/server/src/orchestration-v2/ProviderEventIngestor.ts` | kept-compatible | `toolOutputImageStore.persist` still wraps `stripUnservedToolOutputImageBytes`; #49136 now strips more bytes before Loom's store sees the item, which only means less to persist. |
| 12 | `apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts` | kept-compatible | Loom's stashed-steer exclusion (DL-2401/2402) is away from #46108's question-item change. |
| 13 | `apps/server/src/orchestration-v2/ProviderTurnControlService.test.ts` | kept-compatible | `layerEnvironmentIdentity` in both surviving layers (#642). |
| 14 | `apps/server/src/orchestration-v2/ProviderTurnStartService.test.ts` | kept-compatible | `layerEnvironmentIdentity` in the harness and Loom's pi sender-note case (DL-2074) on a harness #49319 kept. |
| 15 | `apps/server/src/orchestration-v2/ProviderTurnStartService.ts` | **DEFECT D1** (top of file) | Otherwise kept-compatible: the pi sender-note skip (§8.2) is intact at l.1454 to 1458 and is still the only place turn-start text gets the note (the auth-command probe at l.987 adds none); `environmentId` reaches `projectComposerContextForProvider`; `linkedSender` and `loom` reach the adapter (l.2972 to 2975). |
| 16 | `apps/server/src/orchestration-v2/RestartContinuation.ts` | kept-compatible | `withStashedSteer` (DL-690, DL-1708) around the continuation text; #45897 changed two lines elsewhere. |
| 17 | `apps/server/src/orchestration-v2/ThreadLaunchService.ts` | kept-compatible | `linkedSender` passes through like `senderThreadId` (#642). #45897's new `ThreadLaunchRepositoryUnusableError` is a new failure only for a repository Git cannot read. |
| 18 | `apps/server/src/orchestration-v2/ThreadManagementService.ts` | kept-compatible | Loom's early returns for `thread.spawn` and `thread.fork.prepare` in `existingThreadIdsForCommand`; upstream added one case to the switch below them. |
| 19 | `apps/server/src/orchestration-v2/ThreadSearch.ts` | kept-compatible, note | Loom serves search from `ThreadSearch.loom.ts` (`server.ts` provides `ThreadSearchLoom.layer`), which reuses only upstream's `searchOlderSettled`; Loom's seven lines feed `searchMessages`, which runs over the table 1065 drops. #47191's subagent/remote-delegate exclusion is not needed on Loom: its index rolls every hit up to `lineage.rootThreadId` (`ThreadSearch.loom.ts` l.77), so a subagent's hits show as its root, never as rows of their own. |
| 20 | `apps/server/src/orchestration-v2/ThreadSettlementService.test.ts` | kept-compatible | Loom's finished-root cases pass on upstream's harness (ran: 42/42). None is snoozed. |
| 21 | `apps/server/src/orchestration-v2/ThreadSettlementService.ts` | loom behaviour changed (DL-3015) | #46857 moved `isSnoozed` out of `isAutoSettlementCandidate`; Loom's finished-root `if` returns before upstream's new snooze check, so a snoozed finished root settles at its outcome time. Accepted by DL-3015. Also new: upstream's `settleThread` now skips a snoozed delegated-app thread, so a snoozed Loom child still does not settle (as before). `loomSettleBlockers` now runs for snoozed threads too (a read per thread per sweep). |
| 22 | `apps/server/src/orchestration-v2/http.test.ts` | kept-compatible | `LoomStore.layer` provide-merged into #48522's reworked harness. |
| 23 | `apps/server/src/orchestration-v2/runtimeLayer.ts` | kept-compatible | All Loom provides present: `LoomStore.layer` in stores and checkpoint service, `LoomSessionComposerLive`, `ServerEnvironment.layerIdentity` in both turn services (#642), `layerRuntimePolicyProvided` in `McpAppRequests` (base l.419 to 425, now l.427 to 431) beside #47943's `McpSignInNotices`. |
| 24 | `apps/server/src/orchestration-v2/testkit/OrchestratorScenario.ts` | kept-compatible | `isLoomCommand` early return in `commandThreadIds`. |
| 25 | `apps/server/src/server.ts` | kept-compatible, note | All Loom layers present. Two pipes now sit at Effect's 20-step limit; any further `Layer.provide` there must be grouped (Appendix C row 11). `import * as RuntimePerformanceMonitor` (l.238) is a Loom line with no `// loom:` marker; it was unmarked on `origin/main` too (nice-to-have). |
| 26 | `apps/server/src/serverRuntimeStartup.autoPull.test.ts` | kept-compatible | Loom's extra services for the home-provenance and recovery phases. |
| 27 | `apps/server/src/serverRuntimeStartup.test.ts` | kept-compatible | Pi bootstrap, foreign-home pull refusal; upstream's harness kept. |
| 28 | `apps/server/src/serverRuntimeStartup.ts` | kept-compatible | `refuseForeignHomeSideEffect` still guards every boot pull: #45904 kept the pull inside the same per-cwd effect. The status-poll pull has its own guard (`VcsStatusBroadcaster.ts` l.808). |

## server-provider/mcp (7)

| # | File | Disposition | Note |
| ---: | --- | --- | --- |
| 29 | `apps/server/src/mcp/McpHttpServer.ts` | kept-compatible | `LoomToolkitRegistrationLive` in `layerTools`. |
| 30 | `apps/server/src/mcp/McpInvocationContext.ts` | kept-compatible | `workstream` in `ALL_MCP_CAPABILITIES`. |
| 31 | `apps/server/src/mcp/OrchestratorMcpService.test.ts` | kept-compatible | Strips Loom's `workstream` from shells in a case #49319 kept. |
| 32 | `apps/server/src/mcp/OrchestratorMcpService.ts` | kept-compatible | `SCHEDULING_CAPABILITIES` at all four scheduled-task `loadCaller` sites (l.2604, 2679, 2701, 2778); upstream added no scheduled-task method and no new `requireCapability` site this week. The open-question exemption on `wakesCaller` (l.4060) intact. |
| 33 | `apps/server/src/mcp/toolkits/orchestrator/handlers.ts` | kept-compatible | `writesWithCapability` on the scheduling tools; #47243 changed `background_wait` only. |
| 34 | `apps/server/src/provider/AgentContextBudget.test.ts` | kept-compatible | Loom's filters and stubs; budget numbers are S2a's re-measure (§8.2). |
| 35 | `apps/server/src/provider/ProviderInstanceRegistryHydration.ts` | kept-compatible | Loom's extra env services and pretty cause; #49319 un-exported three names no Loom file imports. |

## persistence (5)

| # | File | Disposition | Note |
| ---: | --- | --- | --- |
| 36 | `apps/server/src/persistence/DatabaseMaintenance.test.ts` | kept-compatible | Loom removed the dropped-index seed and check. |
| 37 | `apps/server/src/persistence/DatabaseMaintenance.ts` | kept-compatible | `rebuildThreadSearchIndex` after upstream's `rebuildMessageSearch`, which returns early when 1065 has dropped its table (l.262 to 265). |
| 38 | `apps/server/src/persistence/Migrations.test.ts` | kept-compatible | Fork-lane files filtered out of "registers every migration file"; upstream's 121 to 133 counted (ran, green). |
| 39 | `apps/server/src/persistence/Sqlite.test.ts` | kept-compatible | Loom's ledger case on the describe-level layer #49319 kept; ran, green. |
| 40 | `apps/server/src/persistence/initializeV2Database.test.ts` | kept-compatible | Loom ledger seeded; ran, green. |

## server-other (28)

| # | File | Disposition | Note |
| ---: | --- | --- | --- |
| 41 | `apps/server/integration/transferBudgetV2.integration.test.ts` | kept-compatible | `loom: true` on the shell subscription and Loom's goal layers; #49730 reshaped other parts of the harness. |
| 42 | `apps/server/src/checkpointing/CheckpointDiffQuery.test.ts` | kept-compatible | `hasCheckpointRef` stub for Loom's baseline probe. |
| 43 | `apps/server/src/checkpointing/CheckpointDiffQuery.ts` | kept-compatible | A one-run diff still starts at Loom's start-of-run baseline when written; #49138 (a stopped turn's own diff) and #49246 changed scope and turn-count selection above Loom's swap of `fromCheckpointRef`, not the swap itself. |
| 44 | `apps/server/src/checkpointing/CheckpointStore.ts` | kept-compatible, note | Foreign-home refusal on capture, head capture, restore and delete. #48231's new mutation `copyCheckpointRefIfUnchanged` (l.207) has no guard yet: that is S2a's §6.21 item, not repeated here. |
| 45 | `apps/server/src/cloud/ManagedEndpointRuntime.ts` | kept-compatible | `Cause.pretty` in two log lines; #48218 changed the QUIC fallback elsewhere. |
| 46 | `apps/server/src/diagnostics/ProcessResourceMonitor.ts` | kept-compatible | Loom's `recentActivityFor` over upstream's `readHistory`; #48507 changed one line. About 90 Loom lines here carry no `// loom:` marker (pre-existing, nice-to-have). |
| 47 | `apps/server/src/git/GitManager.ts` | kept-compatible | `remoteStatuses` batch and the shared `remoteResultFromDetails` tail; #47528 and 26 other upstream commits are elsewhere in the file. |
| 48 | `apps/server/src/git/GitWorkflowService.ts` | kept-compatible | `resolveRemoteStatusRepository` and `remoteStatuses` passthrough. |
| 49 | `apps/server/src/http.test.ts` | kept-compatible | Loom's `assetCacheControl` cases beside #48474's rewrite. |
| 50 | `apps/server/src/http.ts` | kept-compatible | Loom's override still keys on the default `private, max-age=3600` that `assetResponseHeaders` sets (l.134); #48474's ETag/304 path and upstream's own `file-preview` no-cache (l.288) do not change that header, so mutable assets still revalidate and media keeps `no-store`. |
| 51 | `apps/server/src/keybindings.test.ts` | kept-compatible | Loom's default-key table and no-collision check pass with #49032's Cmd+Enter and #49707's Ctrl+Enter added (ran: 17/17). |
| 52 | `apps/server/src/mcpApps/McpAppRequests.test.ts` | kept-compatible | `RuntimePolicyV2` mock for Loom's quiet wake. |
| 53 | `apps/server/src/process/externalLauncher.ts` | kept-compatible | Loom's client-launched Zed (`LOOM_ZED_SSH_HOST`) in `buildAvailableEditors` and `resolveEditorLaunch`; #48801's file-manager change is in the `commands === null` arm below Loom's `continue`. |
| 54 | `apps/server/src/project/ProjectService.deletion.test.ts` | kept-compatible | Loom's layers. |
| 55 | `apps/server/src/project/ProjectService.test.ts` | kept-compatible | Loom's "routes autoPull into the auto-pull policy" case on upstream's kept harness. |
| 56 | `apps/server/src/project/ProjectSetupScriptRunner.test.ts` | kept-compatible | `NodeServices.layer` for Loom's breadcrumb. |
| 57 | `apps/server/src/pullRequest/PullRequestWatchService.ts` | kept-compatible | DL-471's `thread.workstream === undefined` clause intact (l.144); #47519's call ordering wraps it without changing it. |
| 58 | `apps/server/src/relay/AgentAwarenessRelay.ts` | kept-compatible | Loom events filtered before the switch. |
| 59 | `apps/server/src/secrets/SecretCheck.test.ts` | kept-compatible | `retractUsageLimits` stub. |
| 60 | `apps/server/src/serverSettings.ts` | kept-compatible | The embedder key redaction sits inside #47948's new `redactMcpServerSecrets(...)` wrapper, and every settings path to a client (`ws.ts` l.2486, 3693, 3712, 4632, including #48486's sparse reply) goes through this function. |
| 61 | `apps/server/src/terminal/Manager.startup.test.ts` | kept-compatible | Expects Loom's `node_modules/.bin` prefix (ran, green). |
| 62 | `apps/server/src/terminal/Manager.test.ts` | kept-compatible | Loom's optional subscription and PATH expectations in cases #49319 kept. |
| 63 | `apps/server/src/vcs/GitVcsDriverCore.ts` | kept-compatible, note | Foreign-home guard inside upstream's restructured `createWorktree` (l.8971), `removeWorktree` (l.9802), `pruneWorktrees` (l.9882). Loom's batch reads (`for-each-ref`, `config`, `rev-list`) never run `git status`, so #49270 and #49958 (status reads that rewrote the index and woke its watcher) do not reach them, and every git call gets `GIT_OPTIONAL_LOCKS=0` from `executeGit` (l.1555). #49422's branch-picker filter does not drop Loom's refs (`follow-ups.md` row 12); the batch never sets #47608's `refsRevision` (row 13). Loom's realpath `resolveGitCommonDir` replaces upstream's cached `resolveRepositoryPaths` lookup, as it did at the base; upstream now calls it from `readBranchPickerRefs` on every ref snapshot (one extra `git rev-parse` per snapshot on Loom; nice-to-have). |
| 64 | `apps/server/src/vcs/VcsStatusBroadcaster.ts` | kept-compatible | Loom's repository-batch poller publishes through upstream's new `publishChange` (via `updateCachedRemoteStatus`), so #47624's revision filter covers it. A folder initialised with `git init` in a terminal registers a poller keyed by its cwd with `repository: null`, and the batch falls back to per-cwd `remoteStatus` once upstream's head watch has loaded its local status, so it does reach Loom's poller (unbatched until its next subscription). Status-poll pull still guarded (l.808). |
| 65 | `apps/server/src/workspace/WorkspaceEntries.test.ts` | adapted (DL-3053) | `TestClock` import restored by S1; Loom's two `locateFiles` cases pass (ran, green). |
| 66 | `apps/server/src/workspace/WorkspaceEntries.ts` | kept-compatible | `locateFiles` marks the index used, as #38585's idle rule needs. |
| 67 | `apps/server/src/workspace/WorkspaceFileSystem.ts` | kept-compatible, note | Workspace-relative `readFile` is upstream's code with Loom's per-request cap, so it got #49193's byte count (`truncated ? stat.size : offset`). Loom's `readTextFromRealPath`, used only by the read-only out-of-workspace read, is an older copy (already at the base): one `read` call, lenient UTF-8, `byteLength: stat.size`, plain `realpath` (not #46695's FUSE fallback). Harmless for a read-only chip preview on Linux; its doc comment ("shared by workspace-relative and absolute reads") is stale (nice-to-have). |
| 68 | `apps/server/src/workspace/WorkspaceSearchIndex.ts` | kept-compatible | `locateFiles` calls `finder.glob` directly; #49564's symlink matching lives in upstream's own glob search path, so chip lookup still ignores symlinked files, as before. |

## provider packages (13)

| # | File | Disposition | Note |
| ---: | --- | --- | --- |
| 69 | `packages/provider-core/src/server/ProviderAdapter.ts` | kept-compatible | `linkedSender` and `loom` on the turn message (#642), `loom` on open-session input; #47208 added `message` to the fork input (D1's other half), #47943 the gateway fields. |
| 70 | `packages/provider-core/src/server/notification.ts` | kept-compatible | DL-613's early return for a Loom control wake; #45877 changed two lines below it. |
| 71 | `packages/provider-core/src/server/snapshot.ts` | kept-compatible | `retractUsageLimits` on `ManagedServerProvider`; B.4 kept its `published` rule (DL-3057). |
| 72 | `packages/provider-core/src/server/textGenerationPrompts.ts` | kept-compatible | Loom's emergent-goal prompt appended after upstream's title prompt; #48762 changed the PR prompt only. |
| 73 | `packages/provider-core/src/server/usageLimits.test.ts` | kept-compatible | Loom's cases on the file #49319 cut. |
| 74 | `packages/provider-core/src/server/usageLimits.ts` | kept-compatible | `removeUsageLimitWindows` and `keepOnSilentProbe`; #46363 un-exported `needsUsageAccessLimits`, which no Loom file imports. |
| 75 | `packages/provider-opencode/src/server/OpenCodeRuntime.ts` | kept-compatible | Comment only. |
| 76 | `packages/provider-pi/src/server/adapter.ts` | kept-compatible, note | Upstream's four hunks (#49258's Plan-mode refusal at l.533 and l.3706, #49136's `viewedImagePreviewPath` at l.1591, #49083's `canResumeAfterRestart: true` at l.3642) sit beside Loom's lines without touching them: the background-job pin (`loomJobs.running > 0`, l.3649), the MCP App capture before `piToolOutput`, the resume sanitiser. `canResumeAfterRestart` is read only by `idleTimeoutFor` (Loom's composer keeps 30 minutes, DL-3052; §8.1 row 1 not yet ruled) and by the linked-environment reopen, which pi reaches only on a linked environment change, so it does not race Loom's quiet wake. No Loom thread uses Plan mode (§4.5). |
| 77 | `packages/provider-pi/src/server/driver.ts` | kept-compatible | Bundled-pi resolution and prompt templates; #39361's `awaitEnrichmentOnRefresh` is one line beside them. |
| 78 | `packages/provider-pi/src/server/mcpExtensionSource.ts` | kept-compatible | The generated extension still runs: `mcpExtensionSource.test.ts` and `.loom.test.ts` evaluate the source (ran: 22/22). DL-905's strip (l.2, l.696 to 703), the hidden-tools env and alias guard (l.535 to 566), Loom's tool prose from `_meta` and `node:http` `post()` intact beside #49258's `tool_call` gate and its `node:os`/`node:url` imports. |
| 79 | `packages/provider-pi/src/server/mcpInjection.ts` | kept-compatible | Loom's composed prompt, skills, extensions, templates and env sit after the user's launch args, which #48856/#48349 now parse keeping a trailing escaped space. |
| 80 | `packages/provider-pi/src/settings.ts` | kept-compatible | Pi enabled by default (DL-84, §8.2) and the bundled-pi description; #48349 changed `launchArgs` to an untrimmed string. |
| 81 | `packages/provider-testing/src/fakeCli.ts` | kept-compatible | `process.execPath` in both launchers; #46363 removed `execScriptSource`. |

## contracts (6)

| # | File | Disposition | Note |
| ---: | --- | --- | --- |
| 82 | `packages/contracts/src/baseSchemas.ts` | kept-compatible | `NonNegativeNumber`, `GoalId`, `GoalTaskId`. |
| 83 | `packages/contracts/src/clientRpcPermissions.ts` | kept-compatible | Loom's hub-login and deploy guards beside #47948's MCP-server guards. |
| 84 | `packages/contracts/src/composerContext.ts` | kept-compatible | `mdxAnchor` on review comments; #48838 raised preview-annotation limits elsewhere. |
| 85 | `packages/contracts/src/index.ts` | kept-compatible | Loom's five re-exports, including #642's `loomLink.loom.ts`; #35910 added `readAloud` exports. |
| 86 | `packages/contracts/src/keybindings.ts` | kept-compatible | Loom's tab commands and `notifications.dismissAll` in `STATIC_KEYBINDING_COMMANDS`; #49032 added its command beside them. |
| 87 | `packages/contracts/src/rpc.ts` | kept-compatible | Loom's three file RPCs and `...LoomWsRpcs` in `WsRpcGroup`; #47948's new RPCs land in the same group and both server maps (rows 1, 4). |

## shared (7)

| # | File | Disposition | Note |
| ---: | --- | --- | --- |
| 88 | `packages/shared/src/keybindings.ts` | kept-compatible | DL-2670's order holds (Loom's `mod+alt+[`/`]` above upstream's `ctrl+alt+[`/`]`, l.84 to 92); #48486's keybinding-override wire format reads `DEFAULT_KEYBINDINGS`, which includes Loom's rows. |
| 89 | `packages/shared/src/mcpApp.ts` | kept-compatible | `isPiMcpToolName`; #49267 changed bridge binding elsewhere. |
| 90 | `packages/shared/src/serverSettings.ts` | kept-compatible | Loom's patch arms (allow-list model fields, presets, embedder key keep, `providerFailover` shallow merge); #48754's Antigravity default change is in other arms. |
| 91 | `packages/shared/src/shell.test.ts` | kept-compatible | Loom's five `withLocalNodeModulesBin` cases. |
| 92 | `packages/shared/src/shell.ts` | kept-compatible | `withLocalNodeModulesBin` uses `readEnvPath`, `sanitizePathEntry` and `trimPathEntry`, which #48870 kept. |
| 93 | `packages/shared/src/usageLimits.test.ts` | adapted (S2a, `f88aca2ec9`) | Upstream's new pooled-columns fixture lacked Loom's required `login`; S2a added `login: null`. |
| 94 | `packages/shared/src/usageLimits.ts` | kept-compatible, note | Loom's `login` field, dead-login filter (l.~466, l.~673) and alerts beside #49811's Antigravity regrouping. Pull 17's open nice-to-have still stands: `unlinkedUsageSources` (l.1110) returns nothing when any source has an error, without filtering to `kind === "cliproxy"` (pull 17 `clean-overlap-review.md` item 1; matters only once an HTTP quota source exists). |

## root/config (7)

| # | File | Disposition | Note |
| ---: | --- | --- | --- |
| 95 | `knip.jsonc` | kept-compatible | Loom's entries, ignores and the three Pi-only-registry package blocks (#646's `verify-mobile-app.ts` among them) beside #44630's docs-site entries. |
| 96 | `packages/source-control-github/src/server/GitHubIssueTracker.test.ts` | kept-compatible | Loom's not-found case for a PR number read as an issue; the client's matching line is upstream's #49353 now (DL-3055), and the case still describes the behaviour. |
| 97 | `patches/@pierre__diffs@1.7.0-beta.4.patch` | kept-compatible | Loom's `VirtualizedFileDiff.js` anchor hunk prepended to #48057's patch; it applies (`vp i`, DL-3032). |
| 98 | `scripts/lib/cli-external-packages.test.ts` | kept-compatible | Loom's root-closure allowance beside #49319's cut. |
| 99 | `scripts/lib/cli-external-packages.ts` | kept-compatible | Loom's embedder externals; #50119's minify change is elsewhere. |
| 100 | `third-party-licenses.config.json` | kept-compatible | Loom's notices (bundled pi, onnxruntime, sharp-libvips, …) beside #47914's libghostty entries; no duplicate names. |
| 101 | `vite.config.ts` | kept-compatible | The jsdom allow-list (12 entries) is used only to exclude Loom's jsdom tests from two lint rules; the tests get jsdom from their own `// @vitest-environment jsdom` line, which #45941's single-file runs honour (ran `apps/web/src/loom/chatPathScan.test.ts` from the root: 8/8). Loom's English-only i18n exemptions sit in the same list as #45941's `apps/mobile-nitro/src/**`. Format ignores and the workstream-registration lint carve-out intact. |

## docs (10)

| # | File | Disposition | Note |
| ---: | --- | --- | --- |
| 102 | `docs/README.md` | kept-compatible | Loom's index lines. |
| 103 | `docs/operations/00_development.md` | adapted (DL-3035) | `check:changed` line without "i18n catalogs", marked; Loom's git-prerequisite and port-scoped home paragraphs intact. |
| 104 | `docs/user/html-renders.md` | kept-compatible | Pi in the MCP Apps list and the quiet-restart sentence; #49265's local-image line is elsewhere. |
| 105 | `docs/user/keybindings.md` | kept-compatible | Loom's "Move between changes in a file" section; #49707 rewrote "Common composer shortcuts" above it. |
| 106 | `docs/user/providers-claude.md` | kept-compatible | Loom's meter sentence and pooled-router section; #49783's Welcome-page install text is elsewhere. |
| 107 | `docs/user/providers-pi.md` | kept-compatible | Meter sentence; #49258's Plan-mode line is elsewhere. |
| 108 | `docs/user/remote-access.md` | kept-compatible | #642's cross-machine threads section sits under "Link another environment" after upstream's bullets and before "Read a linked machine's threads"; its "each direction is its own link" agrees with upstream's "Links are one-way (tick **Also link … back** for two-way)". |
| 109 | `docs/user/source-control.md` | kept-compatible | Loom's review, authorship and query sections; DL-471's sentence after upstream's watch bullet. |
| 110 | `docs/user/thread-sidebar.md` | kept-compatible | Loom's search section replaces upstream's one palette bullet, whose current text is what Loom's hunk removes; #47234's move-to-project text is elsewhere. |
| 111 | `docs/user/usage.md` | kept-compatible | Loom's hub-login section; #46363's Grok rename is elsewhere. |

## §3.2's extra reads

| Read | Disposition | Note |
| --- | --- | --- |
| `apps/server/src/orchestration-v2/ProviderSessionManager.ts` (conflicted, Gate 1's): #47943's gateway lines beside Loom's #633 panel-wake lines | kept-compatible | The gateway wraps the MCP credential's tool list in `prepareMcpSession` (l.843, l.884), downstream of Loom's capability set, Loom-child subagent rule and query-thread client (l.785 to 880), and is off by default (`mcpGatewayEnabled: false`). Loom's panel wake is the idle timer's `mcpAppWakeIdleMs ?? idleTimeoutMs ?? idleTimeoutFor(...)` (l.1965, l.2039), cleared by a real turn (l.2317); the gateway touches neither. |
| Pi sender-note skip in `ProviderTurnStartService.ts` and `ProviderTurnControlService.ts` (§8.2) | kept-compatible, note | Intact at `ProviderTurnStartService.ts` l.1454 to 1458 and `ProviderTurnControlService.ts` l.466 to 469; each is the only `withMessageSenderNote` call in its file. Correction to §8.2: upstream did not change `ProviderTurnControlService.ts` this week (`git diff 46f558a487 4cf5a21959` is empty for it), so it is not "touched"; only its test is in Appendix C. |
| `ThreadSettlementService.ts` snooze order (§6.14) | loom behaviour changed (DL-3015) | Row 21. |
| `server.ts`'s two pipes at 20 steps (§6.23) | kept-compatible, note | Row 25. |

## Summary

**111 files + 4 extra reads.** Files: kept-compatible 106 (8 with a note) · adapted 3 (`WorkspaceEntries.test.ts` DL-3053, `00_development.md` DL-3035, `usageLimits.test.ts` by S2a) · loom behaviour changed 1 (`ThreadSettlementService.ts`, DL-3015) · **DEFECT 1 (D1, `ProviderTurnStartService.ts`, already fixed by S2a in `f88aca2ec9`)**. Extra reads: kept-compatible 3 (2 with a note), loom behaviour changed 1 (the same snooze order). No Loom line dropped or altered by the merge. Nothing is left for Gate 2's fixes session from this half.

### Nice-to-have (not merge work)

- `apps/server/src/workspace/WorkspaceFileSystem.ts` `readTextFromRealPath`: the out-of-workspace read is an older copy of the read loop (one `read`, lenient UTF-8, plain `realpath`); its doc comment says it is shared with the workspace read, which it no longer is. Either reuse `readFile`'s loop or fix the comment.
- `apps/server/src/vcs/GitVcsDriverCore.ts` `resolveGitCommonDir`: Loom's realpath version spawns `git rev-parse` each call, where upstream's reads a cache; upstream now calls it on every branch-picker ref snapshot. Check whether upstream's `resolveGitCommonDirOutput` already canonicalises, and drop Loom's hunk if so.
- `apps/server/src/diagnostics/ProcessResourceMonitor.ts` and `apps/server/src/server.ts` l.238: Loom lines with no `// loom:` marker (pre-existing); move the monitor's helper into a `.loom.ts` module.
- `packages/shared/src/usageLimits.ts` `unlinkedUsageSources`: pull 17's open item (filter to `kind === "cliproxy"` hubs).
- `08-pre-rulings.md` §8.2: `ProviderTurnControlService.ts` is not touched upstream this week.

Already tracked elsewhere, not repeated: Loom's baseline refs in the branch-picker snapshot (`follow-ups.md` row 12), `refsRevision` on the batch (row 13), the foreign-home guard on `copyCheckpointRefIfUnchanged` and `saveIndexRefresh` (S2a's §6.21 list).
