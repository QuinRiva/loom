# 42: Pull 17 clean-overlap semantic review (Gate 2)

The 229 files both sides changed since the merge-base `a09738fb43` that git merged **without** a
conflict marker (Appendix C, `c-silent-overlap.md`), plus the read-first and extra reads Appendix C's
"Gate 2's four reviewers" table names. Each was read three ways: upstream's change
(`a09738fb43..46f558a487`), Loom's hunks before the merge (`a09738fb43..6e259b0826`) and what Loom
carries on top of upstream at the branch tip, and dispositioned **n/a / kept-compatible / adapted /
DEFECT / loom behaviour changed** (plus Superseded where Loom's hunk is now upstream's), as in docs
29, 39, 40 and 41. Four read-only reviewers split the list by zone (Gate 2a to 2d) and ran alongside
S2; each wrote its own section, joined here.

**Result: 6 defects in 229 rows (49 + 64 + 55 + 61), no Loom line lost.** Five were compile or test
breaks S2a and S2b had already fixed when Gate 2's fixes session started (skipped with DL-2673); one
was a real defect only reading or a test run could find, fixed by that session (DL-2670):

| Gate | File | What a user would see | How it was closed |
| --- | --- | --- | --- |
| 2b, 2d (D1) | `packages/shared/src/keybindings.ts` | On a Linux or Windows client with a terminal focused, Ctrl+Alt+[ or ] switched the centre thread tab instead of cycling terminals (#30664), because Loom's `mod+alt+[`/`]` rules sat below upstream's and the last matching rule wins | Loom's tab block moved above upstream's terminal rules, marked (`d48e6eb5c3`); upstream's test passes unchanged |
| 2b | `scripts/dev-runner.ts` | Nothing (compile break: `resolveRequestedPort` did not declare `NetListenError`) | S2a, `83f04b17b7` (DL-2626) |
| 2b | `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` | Nothing (test mocks of a renamed method) | S2a, `83f04b17b7` (DL-2626) |
| 2b | `apps/server/src/usage/UsageLimitSources.test.ts` | Nothing (upstream's new test lacked Loom's `ServerConfig`) | S2a, `83f04b17b7` (DL-2626) |
| 2b | `packages/shared/src/usageLimits.test.ts` | Nothing (upstream's new fixture lacked Loom's `login`) | S2a, `83f04b17b7` (DL-2626) |
| 2d (D2) | `apps/web/src/components/settings/AddProviderInstanceDialog.environment.browser.test.tsx` | Nothing (upstream's new case clicks a Codex-only button; pi leads Loom's list) | S2b, `68418c26c6` (DL-2645) |

Superseded, deleted: Loom's `projectAutoPullOverrides` write in `ProjectService.ts` (Gate 2b row 41),
now upstream's `saveProjectSettings` (S2a, `1e44e245ef`, DL-2611). Gate 2a's one open extra read, the
`settleView` guard, landed as final under Carl's ruling (S2a, `8950654b45`, DL-2614, DL-2721).

Loom behaviour changed, all three already Carl's rulings: Loom children settle when their own run
ends, with Loom's guard that a child that has not handed back does not (#43558; DL-2721); deleting a
thread purges its conversation, and through Loom's cascade its children's (#42119; DL-2720); Usage
shows upstream's one-time access question, hiding Loom's top-thread spend until it is answered
(#43948; DL-2723).

---

## Clean-overlap semantic review, Gate 2a: server core, MCP and persistence (49 files + 7 extra reads)

Refs: base `a09738fb43`, loom `6e259b0826`, upstream `46f558a487`, merge `d75e019bf7`, read at branch tip `ab4ef4814c` (the merge, the rulings recap and S2b's first web commit; no integration commit had touched a server file). Re-checked at `83f04b17b7` (S2a's typecheck commit): of the 49 files it touches only `ws.test.ts`, the row 42 adaptation below.
Reviewer: thread `thread:mcp:4bbb33f6-ca90-43ab-ba6a-c3f3d5c72ee1:workstream-scaffold:b6a9a3bd-8746-4a28-a566-c636020c8909:2`, read-only (`git`, `rg`, the read tool, S1's per-package typecheck log in `.artifacts/pull17-s1/close/tc/apps_server.log`; no tests, installs or servers).

**Machine check.** For every file, the sorted `+`/`-` lines of `a09738fb43..6e259b0826` (what Loom added) were compared with those of `46f558a487..ab4ef4814c` (what the branch carries over upstream). **All 49 are byte-identical**: the merge carried every Loom hunk unchanged and no integration commit had edited one. Lines mentioning `loom` (case-sensitive) total 288 at the read commit, Appendix C's figure, and each file's count equals `origin/main`'s. No Loom line was lost. At `83f04b17b7` `ws.test.ts` differs by S2a's three marked adaptations (row 42); the other 48 are still identical.

**Typecheck.** S1's close log has exactly one of the 49 files with errors: `ws.test.ts`, three upstream cases (l.653, 2077, 2170 at the read commit) that build the shell stream or `layerWsRpc` without Loom's services. S2a fixed all three in `83f04b17b7` with Loom's own two test idioms (row 42). Every other file, including the five non-test sources here, typechecks; so does the code that reaches upstream's one new layer requirement in this zone (`ProjectionStore.layer` now needs `Digest`, #44369), outside the tests S2a provided it to.

**Totals (49 zone files):** n/a 0 · kept-compatible 46 · adapted 1 · DEFECT 0 · loom behaviour changed 2 (both already rows for Carl: DL-2507 children's settlement, DL-2515 deleted-thread purge).
**Extra reads (7):** kept-compatible 6 · open 1 (the `settleView` guard DL-2507 recommends is not in the tree at either commit read).

### Seams that needed thought

**Children's settlement (#43558, §6.1, DL-2507): loom behaviour changed, the guard not yet in.** The merged `getSettlementCandidates` (`ProjectionStore.ts`, read commit l.9215 to l.9246) admits a `subagent` child once its latest run is terminal and no task record of it is running or undelivered. Loom children have no task record, so for them the arm reads "the run ended". In `ThreadSettlementService.ts` they then pass `(automaticSettlementEnabled || isDelegatedAppThread(thread))` whatever the settings and take the early `settleThread` path (l.419), which dispatches `thread.auto-settle` at once with no PR lookup. Loom's `loomSettleBlockers` still runs first, but `settleView` (`Orchestrator.loom.ts` l.424) blocks only "awaiting its orchestrator" and "an unfinished sub-thread"; the "no outcome, no auto-settle" clause §8.1 recommends is not there at `ab4ef4814c` or `83f04b17b7`. Until S2a adds it, the runbook's consequence stands exactly: about 250 finished children settle on the first sweep, and a failed or usage-limited child can be settled before `errorResume` or the reroute sweep reaches it. I checked one consequence the runbook does not name and it does **not** happen: a shipper child waiting on its PR watch is not settled out from under the watch, because a watched link is a pending background task (`pullRequestWatchTasks`, `packages/shared/src/orchestrationV2PendingBackgroundWork.ts` l.332) and `isAutoSettlementCandidate` refuses any thread holding one (`ThreadSettlementService.ts` l.199). So `PullRequestWatchReactor`'s `endsWithoutRead` "settled" branch never meets a still-watching Loom child.

**Open questions against upstream's new reads (`ProjectionStore.ts`).** The 11 `status = 'pending'` runtime-request reads at the base are the same 11 upstream ships (upstream added none this week; its two new `'pending'` literals are task `completion_delivery_state`), and Loom's two shell subqueries make 13 at the read commit, as at `origin/main`. Loom's `$.loom.blocking` filter sits on the same five, `threadShellFromProjection` still filters `isOpenQuestion`, and the one source of shell rows (`selectShellThreadRows`, l.8647) still selects `pending_question_header` and `open_questions_json`; no second shell-row query exists for `decodeLoomOpenQuestions` to meet without its column. Message decoding: the three `decodeMessageRows` sites and the four single-row or upstream-owned `decodeMessagePayload` sites are as at `origin/main`. #44341/#44369's pull-request sweep (`getThreadsWithPullRequests`) reads thread payloads only and gains a digest cache; nothing Loom filters. Loom's `applyLoomProjectionEvent` still runs inside the apply transaction after upstream's timeline-index invalidation and thread-touch flush (both at the base), and `applyToProjection`'s early return for Loom events still follows `base`.

**Sender note against Loom's author label (DL-2074, read in both files).** Turn start (`ProviderTurnStartService.ts` l.1325 to l.1333) and steer (`ProviderTurnControlService.ts` l.455 to l.463) both skip `withMessageSenderNote` when the session's driver is `pi`, and both still pass `loom: message.loom` to the adapter (l.2791; l.486). Upstream's rewrite of `start` (#44172 fresh-session recovery, #30773 setup scripts on restore) added no other path that builds the provider text: the auth-command probe at l.897 composes text without a note, and the turn's text is still `userText` from the one skipped site. The steer-declined follow-up in `EffectWorker.ts` (l.425, the file's one `message.dispatch`) carries `loom` (Loom's l.464), so a declined steer re-sent as a queued turn keeps its author label and gets no note.

**Run-less fork source (`ProviderTurnStartService.ts` l.1766 to l.1873).** Upstream's #30044 and #44172 edits sit around Loom's run-less branch without touching it: a V1-imported source finds its provider thread through `runlessForkSourceProviderThread`, is never "busy", attempts pi's native fork, and on failure returns a `ProviderTurnStartError` before `readForkHistoryItems` would dereference `sourceRun`. Coherent.

**Shell stream (`ShellStream.ts`) against #45565's command receipts.** Upstream marks eleven thread events as acknowledging a command (settle, snooze, pin, reorder and so on) so an optimistic client update clears even when nothing changed. Loom's own thread actions are Loom domain events, not on that list, and Loom's three keep rules (`keepsLoomChildInColdShell`, `inLiveLoomGoal`, `keepsLoomEntryInColdShell`) and the step-boundary publish rule sit in functions upstream did not touch. A Loom root's settle, snooze and pin are upstream's events, so they get the receipt fix too.

**MCP capabilities (`McpSessionRegistry.ts`, `McpInvocationContext.ts`, `OrchestratorMcpService.ts`, `orchestrator/handlers.ts`).** Upstream's registry change is a span attribute on `resolve`; `issue` still grants exactly the requested set, so a Loom thread keeps `["workstream", "pull-requests"]`. `withRuntimeModeCeiling` (#39489) now records the ceiling on a scope with no client; a consult fork's read-only client takes the unchanged client branch. The service has the same four `requireCapability` and eight `loadCaller` sites as `origin/main`, the four scheduling ones with `SCHEDULING_CAPABILITIES`, and the open-question exemption on `wakesCaller` (l.3925). Upstream's new orchestrator tool (`t3_thread_handoff`) and the new `hiddenFromThreads`/`linkedCallersOnly` predicates do not reach Loom's scheduling arms; `writesWithCapability` is upstream's helper, unchanged.

**Exhaustive method maps.** All 28 `LOOM_WS_METHODS` keys appear once in `RpcAuthorization.ts` and once in `RpcInstrumentation.ts`, as do Loom's three out-of-workspace file methods; both maps are `satisfies Record<WsRpcMethod, …>` and typecheck. No Loom method was added this week. Upstream's new escalation (#41886, a secret answer by reference) decodes only `secretsAnswerRequest`.

**Run completion before checkpoint capture (#41362, §6.15).** No Loom code reads a turn's checkpoint when a run completes. `ReviewSnapshotService` captures its own snapshot when a human-authored message is first written (or when a preparing worktree is released), from `ReviewSnapshotReactor`, never from a run event or a turn checkpoint; the liveness sweep passes `checkpointSource: null`; the dispatcher's wakes read no diff. Nothing to tolerate.

**Loom's HTTP routes against the 1 MiB body limit (#41747, §6.20).** `layerApiBodyLimit` is a non-global router middleware provided only to `HttpApiBuilder.layer(EnvironmentHttpApi)` (`server.ts` l.956). `LoomAgentHttpLive` (and the deploy and APK routes it carries) is merged beside `McpHttpServer.layer`, outside that builder, so it keeps the platform default.

**Deleted-thread purge beside DL-74 (`ThreadDeletion.ts`, DL-2515): loom behaviour changed, Carl's row.** Loom's DL-74 change (a deleted thread unbinds every session; only a non-stopped one gets the detach effect) is untouched, and upstream appends a `thread-content.purge` effect to every plan. Through Loom's cascade delete a deleted root now purges its children's conversations as well. That is §8.1's deleted-thread row, already Carl's; nothing in the merge to change.

### Per-file dispositions

| # | file | upstream change consumed by loom | disposition | note |
| --- | --- | --- | --- | --- |
| 1 | `apps/server/src/persistence/Migrations.test.ts` | #37209 migration progress assertions | kept-compatible | Loom's `< 1000` filter is on the file-registration test; the progress test runs upstream's `runMigrations` only. |
| 2 | `apps/server/src/persistence/Migrations/066_RepairClientSettlementTimestamps.test.ts` | `NodeCrypto.layerDigest` for `ProjectionStore.layer` (#44369) | kept-compatible | `runLoomMigrations()` before the rebuild intact. |
| 3 | `apps/server/src/persistence/initializeV2Database.test.ts` | same | kept-compatible | Loom's ledger-table seed (DL-177) intact. |
| 4 | `apps/server/src/auth/RpcAuthorization.ts` | handoff, workflows, tools-list, layout-command scopes; secret-reference escalation (#41886) | kept-compatible | See "Exhaustive method maps". |
| 5 | `apps/server/src/cli/doctor.ts` | `prepareDirectories: !dryRun` (#44031); plural fix | kept-compatible | `Command.withSubcommands([reclaimToolImagesCommand])` still chained after the handler. |
| 6 | `apps/server/src/cli/feedback.test.ts` | trace-line plural case | kept-compatible | `isLoomCommand` filter unchanged; no upstream command matches it. |
| 7 | `apps/server/src/cli/server.ts` | `fnUntraced`, `stopOnLauncherLoss`, `normalizeServerCwdArgument` | kept-compatible | `refuseWhenHomeIsLive: true` still passed in `runServerCommand`, which `runDefaultServerCommand` still reaches. |
| 8 | `apps/server/src/observability/RpcInstrumentation.ts` | handoff, workflows, tools-list, layout aggregates | kept-compatible | All 28 Loom aggregates present. |
| 9 | `apps/server/src/orchestration-v2/CheckpointCaptureService.test.ts` | #41685 Stop cases, #41362 | kept-compatible | Every layer that builds `CheckpointService` still has the `LoomStoreV2` mock; typecheck clean. Expectations follow S1's `CheckpointService.ts`; S2 runs it. |
| 10 | `apps/server/src/orchestration-v2/CheckpointRollbackService.taskFolder.test.ts` | #42316 index-refresh race | kept-compatible | |
| 11 | `apps/server/src/orchestration-v2/CheckpointService.test.ts` | #43745 steered-message reuse | kept-compatible | `layerNoLoomWorkstream` in both layer sets. |
| 12 | `apps/server/src/orchestration-v2/DelegatedCompletionDelivery.test.ts` | #31357 new file body | kept-compatible | Generation sort before the `map` intact. |
| 13 | `apps/server/src/orchestration-v2/EffectWorker.ts` | provider-account handoff detach (#30647), `ProjectionMaintenance` | kept-compatible | One `message.dispatch` re-send, still carrying `loom`. |
| 14 | `apps/server/src/orchestration-v2/Orchestrator.control-reads.test.ts` | #44133 cases | kept-compatible | Loom's two re-points to plan rows unchanged; no new corrupt-message case here. |
| 15 | `apps/server/src/orchestration-v2/ProjectSettingsUpgrade.integration.test.ts` | #30773 (2 lines) | kept-compatible | |
| 16 | `apps/server/src/orchestration-v2/ProjectionControlReads.test.ts` | layer digest | kept-compatible | |
| 17 | `apps/server/src/orchestration-v2/ProjectionStore.ts` | #43558 subagent settlement arm; #44369 PR-sweep decode cache and `Digest`; #30044 fork history | **loom behaviour changed** (DL-2507, Carl's row) | Loom's lines intact and still meaning what they did (see "Open questions"). The behaviour change is upstream's arm; the recommended `settleView` guard is S2a's and not in at either commit read. |
| 18 | `apps/server/src/orchestration-v2/ProviderEventIngestor.test.ts` | layer digest | kept-compatible | `retractUsageLimits` stub and the attachment-file test intact. |
| 19 | `apps/server/src/orchestration-v2/ProviderEventIngestor.ts` | `failureItemId` on the failure item (#41255) | kept-compatible | Four `turn-item.updated` sites as before; `persist` is on the provider-output one. |
| 20 | `apps/server/src/orchestration-v2/ProviderRuntimeRecoveryService.ts` | #44771 roster de-duplication; `handoff_request` exclusion | kept-compatible | The `mirroredRun` read and its clause (DL-2401/2402) sit outside both edits. |
| 21 | `apps/server/src/orchestration-v2/ProviderTurnStartService.test.ts` | #30773 cases | kept-compatible | The pi sender-note `.each` and the harness `driver` field intact. |
| 22 | `apps/server/src/orchestration-v2/ProviderTurnStartService.ts` | #44172 fresh-session recovery, #30773, #30044 | kept-compatible | See "Sender note" and "Run-less fork source". |
| 23 | `apps/server/src/orchestration-v2/PullRequestWatchReactor.ts` | lint-only bump (#42489) | kept-compatible | DL-474 exemption intact; a watching Loom child is never settled (see the settlement seam). |
| 24 | `apps/server/src/orchestration-v2/RestartContinuation.test.ts` | #44771 cases | kept-compatible | DL-1708 case intact. |
| 25 | `apps/server/src/orchestration-v2/RestartContinuation.ts` | remote delegated tasks app-owned (#42069) | kept-compatible | `withStashedSteer` wraps the same text. |
| 26 | `apps/server/src/orchestration-v2/RunCompletionReads.test.ts` | layer digest | kept-compatible | |
| 27 | `apps/server/src/orchestration-v2/ShellStream.test.ts` | #45565 receipt case; delegated-task count case | kept-compatible | Loom's `stored` helper takes a payload object; upstream's new cases do not call it. |
| 28 | `apps/server/src/orchestration-v2/ShellStream.ts` | #45565 `acknowledgesCommand` | kept-compatible | See "Shell stream". |
| 29 | `apps/server/src/orchestration-v2/ThreadDeletion.test.ts` | `thread-content.purge` in the effect list | kept-compatible | Loom's `[]` session expectation (DL-74) and upstream's purge row coexist. |
| 30 | `apps/server/src/orchestration-v2/ThreadDeletion.ts` | #42119 `thread-content.purge` | **loom behaviour changed** (DL-2515, Carl's row) | See "Deleted-thread purge". |
| 31 | `apps/server/src/orchestration-v2/ThreadManagementService.ts` | #41860 child stop, #43357 explicit queue, #42092, output owed | kept-compatible | Loom's `thread.spawn`/`thread.fork.prepare` hydration precedes the switch; no new upstream command reaches it. |
| 32 | `apps/server/src/orchestration-v2/ThreadSettlementService.test.ts` | #43558, #44363, #41116 cases; `PendingSettleScripts` | kept-compatible | `loomWorkstreams` harness and the finished-root blocks intact; the mock returns `null` workstreams to upstream's cases, so they run as upstream wrote them. Expectations follow S1's service; S2 runs it. |
| 33 | `apps/server/src/orchestration-v2/boundedSnapshotTransport.test.ts` | layer digest | kept-compatible | |
| 34 | `apps/server/src/orchestration-v2/http.test.ts` | #30836 streamed thread snapshot | kept-compatible | `LoomStore.layer` still merged for the shell route. |
| 35 | `apps/server/src/orchestration-v2/http.ts` | #30836 thread snapshot streamed | kept-compatible | Loom's goals ride the shell snapshot route, which upstream did not change. |
| 36 | `apps/server/src/orchestration-v2/legacy/LegacyV1Cutover.integration.test.ts` | layer digest | kept-compatible | |
| 37 | `apps/server/src/orchestration-v2/runtimeLayer.test.ts` | #38882 workflows and 15 new cases | kept-compatible | One new `seedProject` call, with its own root (`/tmp/runtime-layer-queued-interrupt-project`); every repeated root is Loom-era. |
| 38 | `apps/server/src/orchestration-v2/runtimeLayer.ts` | #38882 workflow layers | kept-compatible | Loom's `LoomStore` and session-composer layers beside them; typecheck clean. |
| 39 | `apps/server/src/orchestration-v2/testkit/OrchestratorScenario.ts` | #41362 | kept-compatible | `isLoomCommand` early return first. |
| 40 | `apps/server/src/serverRuntimeStartup.autoPull.test.ts` | `BackgroundPolicy` mock | kept-compatible | |
| 41 | `apps/server/src/serverRuntimeStartup.test.ts` | `BackgroundPolicy` mock | kept-compatible | Pi bootstrap and foreign-home auto-pull cases intact. |
| 42 | `apps/server/src/ws.test.ts` | #45565 shell resume case; #42386 two layout-command cases | adapted (S2a, `83f04b17b7`) | At the read commit the three upstream cases did not compile: the shell case lacked Loom's shell services and the two layout cases built `RpcServer` over the whole `WsRpcGroup`. S2a gave them `provideLoomShellServices` and `WsRpcGroup.omit(...LOOM_WS_METHODS)`, each marked, as Loom's other cases do. |
| 43 | `apps/server/src/mcp/McpInvocationContext.ts` | `runtimeModeCeiling`, `toolExposure`, `hiddenFromThreads`, `linkedCallersOnly` | kept-compatible | `"workstream"` still in `ALL_MCP_CAPABILITIES`. |
| 44 | `apps/server/src/mcp/McpSessionRegistry.ts` | `routineSpan` on `resolve` (#43209) | kept-compatible | Requested-set capabilities and the consult client unchanged; `issueActiveMcpCredential` compiles. |
| 45 | `apps/server/src/mcp/OrchestratorMcpService.test.ts` | #39489 and other cases | kept-compatible | |
| 46 | `apps/server/src/mcp/OrchestratorMcpService.ts` | 19 commits (#42135 secret cards, #39489 modes, …) | kept-compatible | See "MCP capabilities". |
| 47 | `apps/server/src/mcp/toolkits/core.test.ts` | #39489 cases | kept-compatible | |
| 48 | `apps/server/src/mcp/toolkits/orchestrator/handlers.ts` | `t3_thread_handoff` (#44774) | kept-compatible | Withheld from Loom threads by `families.ts`; Loom's two `writesWithCapability` arms intact. |
| 49 | `apps/server/src/mcp/toolkits/thread/tools.ts` | `ProviderRegistry` dependency on `t3_thread_configure` | kept-compatible | Loom's `Struct.omit` and `source` union intact; `ThreadToolkit` is withheld from Loom threads. |

**Extra reads.**

| # | file | why read | disposition | note |
| --- | --- | --- | --- | --- |
| E1 | `apps/server/src/orchestration-v2/ProviderTurnControlService.ts` | pi sender-note skip on steer (§8.2, `04-agent-tools.md` §4.5) | kept-compatible | See "Sender note". |
| E2 | `apps/server/src/orchestration-v2/ThreadSettlementService.ts` (conflicted; read with row 17) | how a Loom child reaches `thread.auto-settle` under #43558 | kept-compatible | Loom's blockers and `loomFinishedRootAt` at all three sites; PR-watch hold confirmed. |
| E3 | `apps/server/src/orchestration-v2/Orchestrator.loom.ts` `settleView` | DL-2507's recommended guard | **open** | Not in the tree at `ab4ef4814c` or `83f04b17b7`; S2a's, per §8.1. **Closed:** S2a wrote it as final under Carl's ruling DL-2721, with its test (`8950654b45`, DL-2614). |
| E4 | `apps/server/src/loom/review/ReviewSnapshotService.ts` and `ReviewSnapshotReactor.ts` | #41362 (§6.15) | kept-compatible | See "Run completion". |
| E5 | `apps/server/src/server.ts` l.942 to l.975 | #41747 body limit (§6.20) | kept-compatible | See "HTTP routes". |
| E6 | `apps/server/src/mcp/McpToolAccess.ts` | Loom's `writesWithCapability` arms | kept-compatible | Upstream's file (+19 lines, `writesOwnerWork`); Loom has no line in it. |
| E7 | `packages/shared/src/orchestrationV2PendingBackgroundWork.ts` | whether a watched PR holds settlement | kept-compatible | `pullRequestWatchTasks` turns every active watch into a pending task. |

`packages/shared/src/keybindings.ts`, which §3.2 also names, is in the shared zone (Gate 2b).

**For the smoke test (S4), because reading cannot settle it:**

- After S2a lands the `settleView` guard: a child whose run fails (kill its pi) stays unsettled and gets its one error-resume; a child that handed back with `workstream_submit` settles within a minute. Before the guard the first would be settled and stall.
- A shipper child that called `watch_pull_request` and ended its turn stays unsettled while the watch is on, and is woken when its checks finish.
- Steer a running pi root from the composer, `notify_thread` a running child, and let a scheduled task fire on pi: each model input has one Loom author line and no `[T3 Code: …]` note.
- A non-blocking `ask_user_question` on a child: the parent's `delegate_task`/wait still wakes when the child completes, the child's settlement is not held by it, and the root's row lists the open question.
- Pin, unpin and snooze a Loom root twice in a row from the sidebar: no action stays pending (#45565 on Loom rows).

---

## Clean-overlap semantic review, Gate 2b: server other, provider packages, contracts, shared and root config (64 files + read-first and extra reads)

Refs: base `a09738fb43`, loom `6e259b0826` (`origin/main`), upstream `46f558a487`, merge `d75e019bf7`, read at branch tip `ab4ef4814c` (the merge plus the rulings recap and S2b's MDX-linter fix; no S2a commit yet). S2a had an uncommitted edit to `scripts/dev-runner.ts` l.766 in the worktree while I read (row 23); I read the committed blob.
Reviewer: thread `thread:mcp:4bbb33f6-ca90-43ab-ba6a-c3f3d5c72ee1:workstream-scaffold:b6a9a3bd-8746-4a28-a566-c636020c8909:3`, read-only (`git`, `rg`, the read tool, two targeted test runs: Loom's five tests in `GitVcsDriverCore.test.ts`, and upstream's terminal-cycling test in `apps/web/src/keybindings.test.ts`).

**Machine check.** For each of the 64 files of row 2b, the sorted `+`/`-` lines of `a09738fb43..6e259b0826` (what Loom added) were compared with those of `46f558a487..ab4ef4814c` (what the branch carries over upstream). **All 64 are byte-identical**: no integration commit has touched this zone yet, and no Loom line was lost or reshaped. `loom` lines (case-sensitive, as Appendix C counts them): 305 at `6e259b0826`, 305 at the merge, 305 at `ab4ef4814c`. S1's typecheck logs (`.artifacts/pull17-s1/close/tc/`, DL-2526) give the compile state: four of this zone's files fail typecheck, all on S2a's lists already (rows 23, 48, 50, 63). The fifth defect (row 59) compiles and is the one only reading, or a test run, finds.

**Totals (64 files):** n/a 1 · kept-compatible 57 · Superseded (delete) 1 · adapted 0 · DEFECT 5 · loom behaviour changed 0.

Of the 5 DEFECTs, 4 are compile breaks already named in DL-2526 and the zone files' S2 lists (S2a fixes them; the fixes session skips them with a row). One is new: Loom's thread-tab shortcuts silently take `ctrl+alt+[`/`]` from upstream's new terminal cycling on Linux and Windows, the opposite of what §6.20 and §8.2 record.

### Seams that needed thought

**Terminal cycling against Loom's thread-tab shortcuts (DEFECT, `packages/shared/src/keybindings.ts`).** #30664 adds `ctrl+alt+[`/`]` → `terminal.previous`/`next` with `when: "terminalFocus && !isMac"` (l.78-79), and `cmd+shift+[`/`]` on the Mac. Loom's `mod+alt+[`/`]` → `tab.previous`/`next` (no `when`) sits a few lines **below** it (l.84-85). On Linux and Windows `mod` is Ctrl, so both rules match the same key, and `resolveShortcutCommand` (`apps/web/src/keybindings.ts` l.197) walks the bindings from the end, so the **later** rule wins: Loom's. The runbook says the reverse ("upstream's `ctrl+alt+[`/`]` while a terminal is focused on Linux and Windows takes precedence over Loom's", §8.2 l.187; §6.20 "shadows Loom's tab switching there"). Confirmed by running upstream's own test at `ab4ef4814c`: `vp test run src/keybindings.test.ts -t "uses terminal cycling shortcuts"` fails with `Expected: "terminal.previous"  Received: "tab.previous"` (l.718). **Who hits it:** anyone on a Linux or Windows client (browser or desktop) with focus in a terminal who presses Ctrl+Alt+[ or ] to move between terminals, a shortcut upstream's keybindings doc now advertises. **What they see:** the centre thread tab changes instead, and the terminal they were typing in is swapped out from under them. Mac users are unaffected (Cmd+Alt+[ and Cmd+Shift+[ do not collide). How often: only on a non-Mac client, and only when someone uses the new shortcut. Typecheck cannot see it; S2b's web test run would show the failing test, and the risk is that it gets "fixed" by editing upstream's test. **Fix (Loom lines only, one hunk):** move Loom's tab block (the three-line comment, `mod+alt+[`, `mod+alt+]` and the `TAB_JUMP_KEYBINDING_COMMANDS` spread) above upstream's `{ key: "ctrl+alt+[", command: "terminal.previous", … }` line, for example directly after `{ key: "mod+w", command: "terminal.close", when: "terminalFocus" }`. In a focused terminal on Linux and Windows upstream's rule then wins; everywhere else Loom's tab rule still matches, as no earlier rule uses `mod+alt+[`/`]`/digits (only `mod+alt+b` and `mod+alt+e`). The `scriptBindingsAtChatNewCutoff` helper in `apps/server/src/keybindings.test.ts` derives its count from the defaults, so it follows the move. Then upstream's test passes unchanged.

**The four compile breaks (DEFECT, all already on S2a's lists).**
- `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` l.1068 and l.1482: Loom's two `Layer.mock(GitWorkflowService)` calls still name `readLocalStatusRefSnapshot`, which #43027 removed (TS2353). Fix as Appendix C and DL-2548 say: rename both to `readStatusRefreshRefs` (and add `readStatusPoll: () => Effect.succeed(null)` where the test reaches the single-repository refresh). Read-only check: `GitWorkflowService` still exposes `readRefSnapshot` and `upstreamDivergence`, so the mocks' other lines stay. Whether the batch test at l.1397 (which mocks no ref reads) passes depends on S1's `refreshRepositoryRemoteStatus` (l.866 reads `readStatusRefreshRefs` only when `refsAtLocalRead` is set); S2a's run decides.
- `apps/server/src/usage/UsageLimitSources.test.ts` l.121: upstream's new "publishes validated HTTP quotas as display-only accounts" does not provide `ServerConfig`/`FileSystem`/`Path`, which Loom's `UsageLimitSources.make` needs for the hub-login record (TS377004). Fix as B.4's S2 list says: add Loom's marked `ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(Layer.provideMerge(NodeServices.layer))` to that test's provide list.
- `packages/shared/src/usageLimits.test.ts` l.1161: upstream's new rounding-order case builds `LimitAccount` literals without Loom's required `login` field (TS2345). **Not in any zone file's S2 list**, only in DL-2526's count. Fix: `login: null, // loom: hub login` in that object literal, as Loom's own two fixtures in the file do.
- `scripts/dev-runner.ts` l.766: Loom's `resolveRequestedPort` declares error type `never`, but `checkPort` now fails with `NetListenError` (#45075). S2a's uncommitted edit changes the declared error to `NetService.NetListenError`, which is the right fix in meaning too: a port the OS reserves (`EACCES`/`EPERM`) already comes back as "busy" through upstream's `probePortSkippingReserved`, so Loom's busy-port fallback scans on as before, and any other listen error now stops the runner as upstream's own offset scan does.

**Superseded autoPull write (`apps/server/src/project/ProjectService.ts` l.721-736).** Confirmed as Appendix C says. Upstream's `saveProjectSettings` (#42128) now writes `defaultAutoPull` into the project's `projectSettingsOverrides` entry under the commit lock, only when the command commits (`onCommitted`). Loom's block then writes `projectAutoPullOverrides`, which `translateLegacyProjectOverridePatch` (`packages/shared/src/serverSettings.ts` l.319) folds into the same entry key, merging over the current entry, so nothing is wiped and the value is the same. The effect today is one extra settings write and change broadcast per autoPull change, and a repeated write when a retried command did not commit. **Delete Loom's 16-line block** and the now-unused `"update-project-settings"` operation literal (l.131). Keep Loom's read path (`hydrate` → `resolveProjectSettings(...).defaultAutoPull`), its removal of the projection's `autoPull` write, and Loom's test "routes autoPull into the auto-pull policy" (`ProjectService.test.ts`). That test is the proof: it asserts the entry is exactly `{ defaultAutoPull: false }` and the policy reads it, which upstream's write alone satisfies (create carries no scripts, so `saveProjectSettings` writes nothing at create). The goal soft-delete on project delete is separate from #42128 and stays.

**Span sampling and Loom's statement-span filter (`Observability.ts`, DL-2505).** Composed as the runbook says: `withoutSqlStatementSpans` wraps `heapAttribution.tracer`, which wraps upstream's local file tracer, now built with `sampleRoutineSpans` (#43209). A `sqlite` span is dropped before it reaches the sampler or the OTLP delegate; every other span is sampled by upstream's rule. `sqlStatementSpans.loom.ts` uses only `Tracer.make`/`NativeSpan`, which #43209 did not change. Kept.

**Asset cache control and #42999/#44381 (`AssetAccess.ts`, `http.ts`).** `ResolvedAsset.mutable` is a required field, so typecheck enforces it on every `kind: "file"` return, and the seven in `resolveAsset` carry it (attachments and native app icons `false`, everything workspace-backed or theme-backed `true`). Upstream's new link-out-of-root path in `finalizeWorkspaceFileAsset` issues an absolute single-file claim; that claim resolves through the `media-file-exact` arm, which is `mutable: true`. Upstream's `projectFaviconAsset` re-check now returns `null` before Loom's `mutable: true` return, which is fine. In `http.ts` Loom's `layerAssetRoute` map still replaces only the default `private, max-age=3600` (= `assetCacheControl(false)`): upstream's media `no-store`, its file-preview `no-cache` and its 413 for an oversized MCP app pass through unchanged.

**Contracts: names and maps.** No `LOOM_WS_METHODS` value collides with any of the 269 `WS_METHODS`/`ORCHESTRATION_V2_WS_METHODS` values (checked by value after upstream's workflows, handoff, layout-command and tools methods). Loom's four `CLIENT_GUARDED_RPC_SCOPES` entries stay; upstream's new special cases in `clientRpcRequiredScopes` (peer link pairing, guest share, secret source) inspect only upstream methods. `settings.loom.ts`'s fields share no name with upstream's new `mcpServers`, `disabledSkills`, `workflowsEnabled`, `workflowSkippedRunsKept`, `htmlPreviewWidth`, `threadDetailsOrder` or `sidebarRowLayout`, so the spreads cannot be overridden silently. The Pi-first defaults (`textGenerationModelSelection`, `DEFAULT_DISABLED_PROVIDER_DRIVERS`, `DEFAULT_ENABLED_DEFAULT_INSTANCES`, `autoResumeLimitedThreads: true`) are untouched by #45175, whose per-thread defaults are MCP servers and skills only, not a provider or model. `packages/contracts` typechecks clean, so the new `export *` lines (`agentTools`, `milestones`, `workflow`) collide with no Loom export.

**`packages/shared/package.json`.** 185 export keys, none duplicated (a JSON duplicate would silently keep the last); every `./src/…` target exists at `ab4ef4814c`, Loom's eight included.

**Hub-login helpers against HTTP quota sources (`packages/shared/src/usageLimits.ts`).** Upstream now restricts its own "unreadable hub" checks to `kind === "cliproxy"` (`unreadableHub`). Loom's `unlinkedUsageSources` still treats any source's `error` as a failed hub (`hubs.some((hub) => hub.error)`), so a failing HTTP quota source would hide the "usage source matches no account" notice. Loom's `loginAlerts`/`hubAccountLogin` iterate `accounts`, which is empty for an HTTP source, so they are unaffected. No HTTP source exists on the cockpit; this is Appendix C row 8's follow-up and stays one. The server side's guard (`enabledSource` refuses a non-cliproxy source, B.4) is in place at `UsageLimitSources.ts` l.398.

**dev-runner lock and Loom's port-scoped homes.** #43582's lock lands in `env.T3CODE_HOME/userdata` (`baseDir/dev` when the home is unset). Loom sets `T3CODE_HOME` to `<base>/dev-instances/<port>` for every mode but desktop, and deletes it only for desktop on the live `~/.t3`, so the lock is per instance and two dev servers in one worktree still run (Appendix C row 25 holds). The seed (`prepareFirstStart`) runs after the lock with the same port-scoped home.

**#627's stacked-branch compare test against S1's `GitVcsDriverCore.ts` union.** Ran Loom's five tests in `GitVcsDriverCore.test.ts` (stack compare, three batch-status cases, tracking-ref fallback) at `ab4ef4814c`: 5 passed. The silent hunk in that file (`created.failure.detail` regex) reads upstream's unchanged detail prefix.

**Pi text generation (#42602) and Loom's dialog cancel (`textGeneration.ts`).** Loom's `extension_ui_request` cancel `continue`s before the `message_end` read, so upstream's `turnError` capture still sees every assistant `message_end`; a failed response is now rejected as upstream intends, with Loom's shorter detail. The bundled-pi `binaryPath` reaches upstream's new `npmCacheDir` maintenance call through `effectiveConfig` (`driver.ts`).

**Extra reads the runbook gives Gate 2 (§3.2, §6.15, §6.20).** Loom's HTTP routes (`LoomAgentHttpLive`, `LoomDeployLive`) mount outside `HttpApiBuilder.layer(EnvironmentHttpApi)`, the only layer `ServerHttp.layerApiBodyLimit` is provided to (`server.ts` l.944-956, l.976, l.1028), so #41747's 1 MiB limit does not reach them. `loom/review/ReviewSnapshotService.ts` captures its own refs through `CheckpointStore.captureCheckpoint` and never reads a run's checkpoint at completion, so #41362 (run completes before its checkpoint lands) cannot race it. The children's-settlement change (§6.1, DL-2507) lives in `ProjectionStore.ts`/`Orchestrator.loom.ts`, Gate 2a's and S2a's files, and is not read here.

### Per-file dispositions

| # | file | upstream change consumed by loom | disposition | note / fix |
| --- | --- | --- | --- | --- |
| 1 | `packages/contracts/src/baseSchemas.ts` | #41274 `GitRefName`; `ForwardCompatibleOptional` drops unreadable keys | kept-compatible | `NonNegativeNumber`, `GoalId`, `GoalTaskId` untouched. |
| 2 | `packages/contracts/src/clientRpcPermissions.ts` | workflows, handoff, layout-command scopes; `clientRpcRequiredScopes` special cases | kept-compatible | Loom's hub-login and deploy entries unchanged; the special cases name only upstream methods. |
| 3 | `packages/contracts/src/composerContext.test.ts` | #43378 whitespace-preserving paths case | kept-compatible | Loom's exact-optional encode case unaffected. |
| 4 | `packages/contracts/src/composerContext.ts` | #43378 `sectionId`/`filePath`/`path` to `NonEmptyString` | kept-compatible | `mdxAnchor` and the exact-optional note sit beside it. |
| 5 | `packages/contracts/src/editor.ts` | #41610 `?windowId=_blank` on folder links | kept-compatible | `zed-remote`, `isClientLaunchEditor`, `zedRemoteEditorUrl` unaffected. |
| 6 | `packages/contracts/src/index.ts` | `agentTools`, `milestones`, `workflow` exports | kept-compatible | Typecheck clean, so no `export *` ambiguity. |
| 7 | `packages/contracts/src/keybindings.ts` | #30664 `terminal.previous`/`next` | kept-compatible | Command list only; the collision is in row 59. |
| 8 | `packages/contracts/src/model.ts` | #39489 `role: "mode"` on option descriptors | kept-compatible | `PI_DEFAULT_MODEL` and Pi-first maps unchanged. |
| 9 | `packages/contracts/src/project.ts` | #44381 `readOnly` on `ProjectReadFileResult` | kept-compatible | Loom's absolute read returns the same result type without `readOnly`; its surface is read-only anyway. |
| 10 | `packages/contracts/src/rpc.ts` | #38882 workflows, #44774 handoff, layout commands, tools list (about 25 methods) | kept-compatible | No value collision (seam above); `...LoomWsRpcs` and the three file-chip RPCs still in the group. |
| 11 | `packages/contracts/src/settings.ts` | #45175 MCP servers and skills; `htmlPreviewWidth`; HTTP usage sources; script-scope rules | kept-compatible | No field name shared; Pi-first defaults intact (seam above). |
| 12 | `packages/provider-core/src/server/ProviderAdapter.ts` | `failureItemId`, `refusedBeforePrompt`, `nativeTurnKept`, `awaitClosed`; `providerTurns` dropped from the snapshot | kept-compatible | Loom's `loom` turn-message and open-session fields unchanged; `provider-pi` typechecks, so nothing Loom read `providerTurns`. |
| 13 | `packages/provider-core/src/server/textGenerationPrompts.ts` | #26946 `producedBy` credit | kept-compatible | Loom's emergent-goal prompt is a separate function. |
| 14 | `packages/provider-core/src/server/usageLimits.ts` | #43948 `withUsageAccess`, `needsUsageAccessLimits` | kept-compatible | `removeUsageLimitWindows`, `keepOnSilentProbe` unchanged. |
| 15 | `packages/provider-opencode/src/server/OpenCodeRuntime.ts` | #44902 attachment media types, command-list abort | n/a | Loom's line is a comment; OpenCode is not maintained here. |
| 16 | `packages/provider-pi/src/server/adapter.test.ts` | +712 lines of churn | kept-compatible | Loom's `loom-jobs` and mid-shell cases unchanged. |
| 17 | `packages/provider-pi/src/server/driver.ts` | #42693 `npmCacheDir` | kept-compatible | Uses `effectiveConfig.binaryPath`, Loom's bundled pi. |
| 18 | `packages/provider-pi/src/server/mcpBridge.testkit.ts` | #41779 alias schema counting | kept-compatible | `httpRequest` stub and `loomHiddenTools` beside it. |
| 19 | `packages/provider-pi/src/server/mcpExtensionSource.test.ts` | #44902 image relabel, alias cases | kept-compatible | Upstream's new cases assert tool exposure, not orchestration prompt sections, so DL-905's retirement holds. |
| 20 | `packages/provider-pi/src/server/textGeneration.test.ts` | #42602 failed-response case | kept-compatible | |
| 21 | `packages/provider-pi/src/server/textGeneration.ts` | #42602 `turnError` rejects failed responses | kept-compatible | Seam above. |
| 22 | `packages/source-control-github/src/server/GitHubIssueTracker.test.ts` | #41795 issue statuses | kept-compatible | Loom's PR-number-as-issue case unchanged. |
| 23 | `scripts/dev-runner.ts` | #43582 lock, #43585/#45075 port probe can fail with `NetListenError` | **DEFECT** (compile; S2a, uncommitted at read) | `resolveRequestedPort` declares `never`; fix: `NetService.NetListenError` (S2a's edit). Lock per instance (seam above). **Closed by S2a** (`83f04b17b7`, DL-2626; skip row DL-2673). |
| 24 | `third-party-licenses.config.json` | #44001 BetterOffice notices | kept-compatible | Valid JSON; no package listed twice. |
| 25 | `apps/server/integration/transferBudgetV2.integration.test.ts` | #44369 shared thread read | kept-compatible | `loom: true` opt-in and Loom layers unchanged. |
| 26 | `apps/server/scripts/migrate-dev-db.test.ts` | #41280 server-metrics cases | kept-compatible | Loom's outbox fixture is not a recovery kind; `ThreadTreeServerRunningError` expectation stands (DL-2543). |
| 27 | `apps/server/src/assets/AssetAccess.test.ts` | #44381 linked folders, #42999 sandbox by type | kept-compatible | Loom's stored-screenshot case unaffected. |
| 28 | `apps/server/src/assets/AssetAccess.ts` | #42999, #44381, Windows realpath fallback | kept-compatible | Seam above. |
| 29 | `apps/server/src/binCli.ts` | #38882 `workflowCommand` | kept-compatible | |
| 30 | `apps/server/src/cloud/ManagedEndpointRuntime.ts` | #42830 force-kill a relay client | kept-compatible | Loom's two `Cause.pretty` lines unchanged. |
| 31 | `apps/server/src/git/GitManager.test.ts` | #26946 PR writer credit; #42535 push hooks | kept-compatible | Loom's fork-PR batch case and codex fallback expectation unchanged. |
| 32 | `apps/server/src/git/GitManager.ts` | #42535 push-hook approval; #26946 `producedBy` | kept-compatible | `readRemoteStatus` still shares `remoteResultFromDetails` with Loom's batch; upstream touched neither. |
| 33 | `apps/server/src/git/GitWorkflowService.ts` | #43027 `readStatusRefreshRefs`, `readStatusPoll` | kept-compatible | Loom's `resolveRemoteStatusRepository` and `remoteStatuses` beside the renamed members. |
| 34 | `apps/server/src/http.test.ts` | #41985 WSL readiness proof | kept-compatible | |
| 35 | `apps/server/src/http.ts` | #42999 one type answer; #41747 body limit | kept-compatible | Seam above. |
| 36 | `apps/server/src/observability/Observability.ts` | #43209 routine span sampling | kept-compatible | DL-2505; seam above. |
| 37 | `apps/server/src/process/externalLauncher.test.ts` | #45588, #45419 cases | kept-compatible | |
| 38 | `apps/server/src/process/externalLauncher.ts` | `launchProcess` with `waitForExit`; WSL browser fallback | kept-compatible | `zed-remote` still refused before any launch and listed only with `LOOM_ZED_SSH_HOST`. |
| 39 | `apps/server/src/project/ProjectService.deletion.test.ts` | #42119 history purge | kept-compatible | |
| 40 | `apps/server/src/project/ProjectService.test.ts` | #42128 actions saved, tracked-folder realpaths | kept-compatible | Loom's autoPull test is the proof for row 41's deletion. |
| 41 | `apps/server/src/project/ProjectService.ts` | #42128 `saveProjectSettings` under `onCommitted` | **Superseded (delete)** | Delete Loom's 16-line `projectAutoPullOverrides` write and the `"update-project-settings"` literal (seam above). **Closed by S2a** (`1e44e245ef`, DL-2611; skip row DL-2673). |
| 42 | `apps/server/src/project/ProjectSetupScriptRunner.test.ts` | #30773 setup on restore | kept-compatible | |
| 43 | `apps/server/src/pullRequest/PullRequestWatchService.test.ts` | #41414 addressed project | kept-compatible | DL-471 case unchanged. |
| 44 | `apps/server/src/pullRequest/PullRequestWatchService.ts` | #41414 `pullRequests.addressedProject` | kept-compatible | `requireThread` still reads the sidecar-joined shell, so `thread.workstream` is there. |
| 45 | `apps/server/src/relay/AgentAwarenessRelay.ts` | `thread.tool-overrides-updated` case | kept-compatible | Loom's early return precedes the switch. |
| 46 | `apps/server/src/serverSettings.test.ts` | #45175 359 lines of MCP-server cases | kept-compatible | No new case asserts the provider defaults Loom changed. |
| 47 | `apps/server/src/terminal/Manager.test.ts` | #41420 and others | kept-compatible | |
| 48 | `apps/server/src/usage/UsageLimitSources.test.ts` | #41291 HTTP quota test | **DEFECT** (compile; S2a, B.4 list) | Add Loom's `ServerConfig.layerTest(…)` to that test. **Closed by S2a** (`83f04b17b7`, DL-2626; skip row DL-2673). |
| 49 | `apps/server/src/vcs/GitVcsDriverCore.test.ts` | 16 upstream commits | kept-compatible | Loom's five tests pass at `ab4ef4814c`. |
| 50 | `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` | #43027 rename, #44994 reftable refresh | **DEFECT** (compile; S2a, DL-2548) | Rename the two `readLocalStatusRefSnapshot` mocks. **Closed by S2a** (`83f04b17b7`, DL-2626; skip row DL-2673). |
| 51 | `apps/server/src/workspace/WorkspaceEntries.test.ts` | #44381 cases | kept-compatible | Loom's `locateFiles` cases, including pull 16's index-use proof. |
| 52 | `apps/server/src/workspace/WorkspaceFileSystem.test.ts` | #44381 linked folders | kept-compatible | |
| 53 | `apps/server/src/workspace/WorkspaceFileSystem.ts` | #44381 reads through links out of the root, `readOnly` | kept-compatible | `maxBytes` cap and `truncated` sit beside upstream's `readOnly`; absolute read and listing untouched. |
| 54 | `packages/shared/package.json` | ten new exports, two dependencies | kept-compatible | Seam above. |
| 55 | `packages/shared/src/DrainableWorker.ts` | #43520 each item starts its own trace | kept-compatible | See nice-to-have 3. |
| 56 | `packages/shared/src/String.ts` | #45574 flag-safe `truncate` | kept-compatible | `slugify` separate. |
| 57 | `packages/shared/src/composerContextReferences.test.ts` | #43638 fenced examples | kept-compatible | |
| 58 | `packages/shared/src/composerContextReferences.ts` | #43638 fences skipped; marker `&lt;` escaping; environment chip names `t3_thread_handoff` | kept-compatible | Loom's inline thread link goes through the same occurrence scan, so fenced links stay literal; the environment text is §8.2's "taken as shipped". |
| 59 | `packages/shared/src/keybindings.ts` | #30664 terminal cycling; `mod+alt+e` | **DEFECT** | Loom's later `mod+alt+[`/`]` wins over upstream's `ctrl+alt+[`/`]` in a focused terminal on Linux and Windows; upstream's test fails. Fix: move Loom's tab block above upstream's terminal rules (seam above). **Fixed** by Gate 2's fixes (`d48e6eb5c3`, DL-2670): upstream's test passes unchanged. |
| 60 | `packages/shared/src/shell.test.ts` | #28106 empty PATH components | kept-compatible | |
| 61 | `packages/shared/src/shell.ts` | #28106, Windows registry scopes | kept-compatible | `withLocalNodeModulesBin` keeps inherited entries verbatim (DL-2246), consistent with #28106's "empty component is the cwd". |
| 62 | `packages/shared/src/toolOutput.ts` | #43308 PR summary fields | kept-compatible | Loom's `attachmentId` image path untouched. |
| 63 | `packages/shared/src/usageLimits.test.ts` | rounding-order pool case | **DEFECT** (compile; DL-2526 only) | `login: null, // loom: hub login` in the case's `LimitAccount` literal (l.1161). **Closed by S2a** (`83f04b17b7`, DL-2626; skip row DL-2673). |
| 64 | `packages/shared/src/usageLimits.ts` | #41291 HTTP sources, #43026 Antigravity removal, compensated sums | kept-compatible | HTTP-source note (seam above; Appendix C row 8 follow-up). |

### Nice-to-have (not merge work)

1. `unlinkedUsageSources` (`packages/shared/src/usageLimits.ts`): judge only `kind === "cliproxy"` hubs, as upstream's `unreadableHub` now does. Matters only once an HTTP quota source exists.
2. `apps/server/src/loom/textGeneration/piOneShot.ts` (Loom-only, used by the emergent-goal reactor and handoff de-duplication) does not do what #42602 now does for upstream's pi text generation: it never reads `stopReason: "error"` on `message_end`, so text a failed pi response streamed before erroring is accepted. The goal drafter decodes JSON, so a garbled reply usually fails decode anyway. Port the three-line `turnError` check when convenient.
3. `makeCoalescingWorker` (`packages/shared/src/DrainableWorker.ts`, Loom's): #43520 gave each `makeDrainableWorker` item its own trace by omitting `Tracer.ParentSpan`; Loom's coalescing passes still run under the span the worker was built in, so its passes nest under a long-lived layer span in traces. Cosmetic in traces; one `Effect.updateContext(Context.omit(Tracer.ParentSpan))` on `process`.

### For the smoke-test session (reading could not settle these)

- After row 59's fix, on a Linux (or Windows) client: focus a terminal with two terminals open and press Ctrl+Alt+[ and Ctrl+Alt+]: the terminals cycle and the thread tab stays. With focus in the chat, the same keys switch thread tabs. On a Mac client, Cmd+Alt+[ still switches thread tabs in and out of a terminal.
- After row 41's deletion: toggle a project's "Automatically pull" in Settings on and off; it holds after a reload, and the status poll stops pulling when it is off.
- `VcsStatusBroadcaster.test.ts` whole file after S2a's rename: the batch test at l.1397 mocks no ref reads, and whether S1's repository refresh reaches them there only a run shows.
- Two `vp run dev` in one worktree (different ports): both start, each with its own lock under `.t3/dev-instances/<port>/userdata`; a busy `--port` still falls back to scanning with `requestedPort=…(busy, scanned instead)` in the `[dev-runner]` line.

---

## Clean-overlap semantic review, Gate 2c: web chat, web sidebar, mobile, desktop (55 files + 3 extra reads)

Refs: base `a09738fb43`, loom `6e259b0826`, upstream `46f558a487`, merge `d75e019bf7`, reviewed at
branch tip `ab4ef4814c` (the merge plus the rulings recap and S2b's MDX-linter fix, neither touching
a file below).
Reviewer: thread `thread:mcp:4bbb33f6-ca90-43ab-ba6a-c3f3d5c72ee1:workstream-scaffold:b6a9a3bd-8746-4a28-a566-c636020c8909:4`,
read-only (`git`, `rg`, the read tool; no tests, installs or servers). While I read, S2a and S2b had
uncommitted edits in the working tree; one was in this set
(`BackgroundWorkDetails.browser.test.tsx`, row 25). By the time I finished, S2b had committed it
(`de505633f7`, two lines in that file and no other file of this set) and S2a had committed
`83f04b17b7` (no file of this set). Every other read is of `ab4ef4814c`, unchanged since for these
files.

**Machine check.** For all 55 files of row 2c, the sorted `+`/`-` lines of
`a09738fb43..6e259b0826` (Loom's delta) were compared with those of `46f558a487..HEAD` (Loom's delta as
the branch carries it). 54 carry Loom's hunks byte-identical. The one that differs is
`AndroidWorkspaceSidebar.android.tsx`, where the merge commit made Appendix C's prescribed compile fix
(`workspace.state.selectedTab` → `selectedTab`). Lines mentioning `loom`: 288 at `origin/main`, 288 at
`HEAD`, equal in every file. No Loom line was lost. The S1-close typecheck logs
(`.artifacts/pull17-s1/close/tc/`) show one error in these files, upstream's new test case in
`BackgroundWorkDetails.browser.test.tsx` (DL-2526, S2b's list); `apps/mobile` and `apps/desktop` are 0.
`decision-log.md` has no row on any of these files beyond §8.2's standing rulings, which all hold here
(DL-1725's hidden star toast and DT-67's title keep in `useComposerSend.ts`, DL-2413's workstream
clause in `ThreadRelationshipsControl.tsx`, DL-2400's `shell?.source` in `useThreadLifecycle.tsx`).

**Totals (55 files):** n/a 0 · kept-compatible 53 · adapted 2 · DEFECT 0 · loom behaviour changed 0.
**Extra reads (3):** kept-compatible 2 · n/a 1.

No defect. The only break in this set, the Android sidebar, was fixed in the merge commit; the only
other compile error was a test case upstream added, which S2b fixed in `de505633f7`. One cosmetic seam
(row 39) and two carried-over nice-to-haves from pull 16 are listed below; none is merge work.

### Seams that needed thought

**The Android workstream pane (`AndroidWorkspaceSidebar.android.tsx`, adapted).** #45789 replaced the
whole `useWorkspaceTabs()` object with `useWorkspaceTabControls()` plus a `selectedTab` selector, so
Loom's gate on the workstream pane no longer compiled. The merge commit's line reads the selector
upstream declares at l.34, so the pane mounts under the same condition as before (the threads tab is
selected) and the component now re-renders only on the tab, which is the point of #45789. Only a
phone or tablet can show that the pane still covers the threads column (smoke list).

**Phone search against #44705's project scoping (`HomeScreen.tsx`, `keyboard/CommandPalette.tsx`,
`state/queries.ts`; Appendix C rows 10 and 11).** Both surfaces call Loom's `useFilteredThreadSearch`,
which passes the surface's picker as `projectIds` and lets a project chip in the switches override it.
Since DL-2576 dropped `projectIds` from `threadSearchFilterInput`, the request carries the project set
once, through upstream's line, so the project switch is not applied twice. In the palette, the chip's
`chipProjectIds` also filters the title rows locally; the server applies the same set to message hits,
so titles and messages narrow alike. Loom's `key` on `useThreadSearch`'s result (the scope the matches
were fetched under) is what `nextShownOrder` and the row-mount effect read; upstream's own change to
this hook (#45343) is in `useBranches`, not here. #44947's sidebar order and #44775's "Continue on
another machine" action touch only the project and action items, never Loom's shell-less items or
sub-thread rows. Upstream's #42576 row layout reaches `ThreadListV2Row` only; Loom's shell-less and
sub-thread search rows keep their fixed look (Appendix D, expected).

**The timeline's work-log continuity beside Loom's receipts (`MessagesTimeline.logic.ts`, Appendix C
row 7).** #44037 marks a work-log row `continuesWorkLog` when the next row in
`deriveMessagesTimelineRows`' output is also a work-log row, and `isRowUnchanged` now compares the flag
first. Loom's handoff and promotion receipts are spliced in afterwards (`insertLoomTimelineRows`,
`MessagesTimeline.tsx` l.805), so a receipt that lands between two tool rows sits under a row drawn as
continuing into the next one. It is spacing only, and rare (a promotion waits for the next human
message, and a handoff receipt lands mid-turn only when `/handoff` is sent while tools run). Kept
compatible, nice-to-have N1. The Loom arms of `isRowUnchanged` sit after upstream's flag check, so
they still compare by reference. `nativeIds` stays required on `work-toggle`, so any new constructor of
that row would fail typecheck.

**Chip clicks that re-check the file (`MarkdownFileLink.tsx`, read first).** #43833 added Download to
the chip's context menu (behind upstream's own per-chip `useFileMetadata` directory check) and
`openContextMenuFromKeyboard` on the chip; #42671 moved its tooltip to the shared one. Loom's
`onVerifyBeforeOpen` wraps only the primary open (editor, integrated browser or file preview), all
three of which still go through `open()`. The base lines Loom replaced are unchanged upstream, so
nothing upstream added to the click is lost. Download and the keyboard menu do not re-check, which is
right: neither opens the file in the app.

**The archived-root wait beside #42048's unreachable state (`ThreadRouteView.tsx`, read first).**
`resolveThreadRouteRenderState` returns `unreachable` before it can return `missing`, and Loom
overrides only `missing` (to `loading`, while `useAwaitingShelllessThread` fetches an archived root's
own shell). The home-redirect effect reads the overridden state, as before. A thread on an environment
the app has no connection to therefore shows upstream's "Thread unavailable" card; an archived root
still loads instead of redirecting home.

**Phone link taps (`ThreadFeed.tsx`, read first).** Loom's relative-path lookup
(`unanchoredFileLink`, `lookUpMessageFile`) runs before upstream's link body, which Loom split off as
`openMarkdownLink`. Upstream's twelve commits to the file this week do not touch the link body or
`findFileLinkTarget` (#45835 only inlines a timestamp). #44080's `~/` handling lives in a new
`resolveMarkdownFileLinkPath` for Markdown previews, not in the feed. #41317 removed the changed-files
card and its `onOpenTurnDiff` prop; Loom's control-card early return, bubble labels and tint, and the
three-argument `onLinkPress` merged around it without referring to it. #44775's `HandoffRequestCard`
is a separate entry type.

**The composer (`ChatComposer.tsx`, `useComposerSend.ts`, read first).** Loom's meter, Compact button
and `/handoff`/`/retro` slash items sit beside upstream's compaction props (`compactBeforeSendTokens`,
`hideCompactToggle`, `keepFullHistory`), and none share a name. Loom's menu-open rule (the `!` thread
menu closes when nothing matches) still feeds `composerSuggestionsVisible`, which #42183 now passes to
`DeferredComposerCommandMenuLayer` as `open`. In `useComposerSend`, the `/handoff` and `/retro`
intercept still runs after every early return and before the first side effect of a turn send
(`/feedback`, the side-chat path and queued edits all return earlier or come later, as at
`origin/main`). DL-1725 (no star toast), DT-67 (a workstream thread keeps its title) and the
send-time `pinTab` are intact.

**Image width in documents against #42921 (`ChatMarkdownMedia.tsx`, read first).** Upstream added a
separate `frameStyle` for the loading frame. With dimensions known it is the same `style` Loom
uncaps, so an `.mdx` document's image still fills its column. While loading it falls back to
`unsizedImageFrameStyle`, which caps at 30rem only when `maxHeightRem` differs from 30, and Loom's
`max-w-full` class still applies. No visible difference.

**The two silent behaviour changes `02-departures.md` names for Gate 2.** Both are server-side, and
neither has a Loom line in these files. Children's settlement (#43558, §6.1) changes what the
sidebar rollup counts as unsettled. That rollup is in `SidebarThreadRow.tsx`, a conflicted file, and
no file here reads settlement. Run completion before checkpoint capture (#41362, §6.15) has no client
reader: no Loom web or phone code reads a checkpoint (`rg checkpoint apps/web/src/loom
apps/mobile/src/features/workstream` finds nothing), and Loom's
`ThreadNotificationCoordinator` lines key on `workstream.parentThreadId`, not on a run's checkpoint.

### Per-file dispositions

| # | file | upstream change consumed by loom | disposition | note / fix |
| --- | --- | --- | --- | --- |
| 1 | `apps/desktop/src/preview/Manager.ts` | #41708 POST bodies for new-tab form submissions; `annotating` on attach | kept-compatible | Loom's `!event.isSameDocument` guard on the pick session's `did-start-navigation` is untouched; upstream's change is in the window-open handler. |
| 2 | `apps/desktop/src/preview/Manager.test.ts` | form-submission and annotation cases | kept-compatible | Loom's same-document step sits inside the subframe case, as before. |
| 3 | `apps/desktop/src/settings/DesktopClientSettings.test.ts` | #42576 `sideThreadOpenTarget`/row-layout fixture lines | kept-compatible | `contextWindowMeterEnabled` and `autoOpenWorkstreamPanel` are Loom fields (`settings.loom.ts`); the fixture spreads the defaults. |
| 4 | `apps/mobile/app.config.ts` | #43840 Meslo fonts, widget resize, 2.4.0 | kept-compatible | `loomBuild`, the conditional `REQUEST_INSTALL_PACKAGES` and `extra.loomBuild` intact; nothing else in `android` sets `permissions`. |
| 5 | `apps/mobile/src/components/ComposerContextSheet.tsx` | #44937 chip image previews stay closed; translation | kept-compatible | Loom's `mdxAnchor` arm comes before the pull-request and diff arms; labels already wrapped (DL-2303). |
| 6 | `apps/mobile/src/components/ui/AppSymbol.android.tsx` | #43840 font symbols | kept-compatible | `tray` maps to `IconInbox`; no duplicate key. |
| 7 | `apps/mobile/src/features/files/AttachmentDocumentBody.tsx` | #43320 partial-file notice inset | kept-compatible | Loom's `.mdx` branch needs `!content.truncated`, so a cut-short `.mdx` still falls to source under upstream's notice. |
| 8 | `apps/mobile/src/features/files/AttachmentFileScreen.tsx` | #44588 locale sizes | kept-compatible | `onViewSource` still calls the screen's `setRendered`. |
| 9 | `apps/mobile/src/features/files/ZipArchiveView.tsx` | #44008 password-protected previews | kept-compatible | `onViewSource` passed in the same component. |
| 10 | `apps/mobile/src/features/files/ZipArchiveView.test.tsx` | #44008 cases | kept-compatible | `MdxDocumentView.loom` mock. |
| 11 | `apps/mobile/src/features/files/filePath.ts` | #44080 `resolveMarkdownFileLinkPath` (`~/` in Markdown previews) | kept-compatible | `isMdxDocumentFile` is `/\.mdx$/i` (pull 16's defect stays fixed); `workspaceFileReadInput` unaffected. |
| 12 | `apps/mobile/src/features/home/HomeRouteScreen.tsx` | #45789 tab controls | kept-compatible | `handleSelectThread` takes a `Pick` so an archived hit opens; its upstream callers pass full shells. |
| 13 | `apps/mobile/src/features/home/HomeScreen.tsx` | #45828 shared snooze presets; #42576 `rowLayout`; #45789 tab selector | kept-compatible | See "Phone search". N2 (search copy) carries over from pull 16. |
| 14 | `apps/mobile/src/features/keyboard/CommandPalette.tsx` | #44947 sidebar-ordered projects; #44775 "Continue on another machine" | kept-compatible | See "Phone search". `choose` (fold rows) and `runResult`'s search target are unchanged in meaning. |
| 15 | `apps/mobile/src/features/layout/workspace/AndroidWorkspaceSidebar.android.tsx` | #45789 removed `workspace`, added `selectedTab` | adapted | Merge commit `d75e019bf7`: `selectedTab === "threads"` (Appendix C's fix). See the first seam. |
| 16 | `apps/mobile/src/features/review/reviewCommentSelection.ts` | #44544 locale ranges | kept-compatible | `mdxAnchor` records still skipped in the inline-comment parse. |
| 17 | `apps/mobile/src/features/threads/ThreadDetailScreen.tsx` | #43024 fewer commits on thread switch; handoff card; triage scope | kept-compatible | `useDispatchJump` reads `contentPresentationKind === "ready"` and `historyControls`, both still as upstream's message jump reads them. |
| 18 | `apps/mobile/src/features/threads/ThreadFeed.tsx` | #41317 changed-files card removed; #44775 handoff card; #45835 | kept-compatible | See "Phone link taps". |
| 19 | `apps/mobile/src/features/usage/UsageLimitsPooled.tsx` | #41291 HTTP quota cards | kept-compatible | Empty state requires `loginAlerts.length === 0` and `quotaSources.length === 0` (Appendix C row 9 holds). |
| 20 | `apps/mobile/src/lib/filePreview.test.ts` | #43840 harness | kept-compatible | Loom's `locateFiles` mock and lookup sequencing ride the harness. |
| 21 | `apps/mobile/src/state/queries.ts` | #45343 branch picker (another hook) | kept-compatible | Loom's short-word rule and `key` intact; see "Phone search". |
| 22 | `apps/mobile/vite.config.ts` | many new react tests | kept-compatible | Both Loom test files exist and stay in `reactTests`. |
| 23 | `apps/web/src/components/ChatMarkdown.browser.test.tsx` | #44900 table copy and others | kept-compatible | Loom's verify stub and the scanned-path cases are test-only. |
| 24 | `apps/web/src/components/ChatMarkdown.permissions.browser.test.tsx` | #44452 port-forwarded localhost links | kept-compatible | Loom's metadata stub precedes upstream's spies. |
| 25 | `apps/web/src/components/chat/BackgroundWorkDetails.browser.test.tsx` | #44393 new case "offers to open a subagent running in a linked environment" | adapted (S2b) | Loom made `threadRef` required on `ThreadNow`; upstream's new case lacked it (TS2741 at l.145, DL-2526). S2b's `de505633f7` adds the marked `threadRef` line, matching Loom's two other cases. Nothing for Gate 2's fixes session. |
| 26 | `apps/web/src/components/chat/ChatComposer.tsx` | #43162, #42183 deferred menu layer, #44881 stash, #45418 | kept-compatible | See "The composer". |
| 27 | `apps/web/src/components/chat/ChatHeader.tsx` | #42671 shared tooltip; `contextMenuSourceOf` | kept-compatible | `readRouteThread` reaches `useThreadActionMenu`; Loom's header chips sit after upstream's `GuestShareIndicator`; `SubscriptionMeterChip` reads `useSidebarVisibility`, still exported. |
| 28 | `apps/web/src/components/chat/ChatHeader.browser.test.tsx` | one case | kept-compatible | |
| 29 | `apps/web/src/components/chat/ChatMarkdownMedia.tsx` | #42921 `pending`, `frameStyle` | kept-compatible | See "Image width". |
| 30 | `apps/web/src/components/chat/ComposerCommandMenu.tsx` | #43505 tooltips close on scroll | kept-compatible | Loom's `thread` label in the exhaustive listbox map. |
| 31 | `apps/web/src/components/chat/ComposerPendingUserInputPanel.tsx` | #43703 `isEditableFocused` digit guard | kept-compatible | Loom's no-auto-submit on the last question sits in `handleOptionSelection`, which the shortcut path also calls. |
| 32 | `apps/web/src/components/chat/ComposerPendingUserInputPanel.browser.test.tsx` | #43703 case | kept-compatible | `blocking: true` fixture. |
| 33 | `apps/web/src/components/chat/MarkdownCodeBlock.tsx` | #43101 `canWrap && wrapped` | kept-compatible | Both Shiki arms still render the decorated `div`s. |
| 34 | `apps/web/src/components/chat/MarkdownFileLink.tsx` | #43833 Download, keyboard context menu; #42671 | kept-compatible | See "Chip clicks". |
| 35 | `apps/web/src/components/chat/MarkdownThreadLink.browser.test.tsx` | #43669 CSV copy | kept-compatible | |
| 36 | `apps/web/src/components/chat/ThreadRelationshipsControl.tsx` | #42671 shared tooltip | kept-compatible | DL-2413's `workstream == null` clause intact (§8.2). |
| 37 | `apps/web/src/components/chat/TimelineV2EventRow.tsx` | #44775 `HandoffRequestCard` | kept-compatible | The consult check sits after every request card, before the lifecycle row. N3 (alias names) carries over. |
| 38 | `apps/web/src/components/chat/TimelineWorkEntryRow.tsx` | #41210 Google verification; `inspectorHasDetail` | kept-compatible | `RowFigure` before the chevron, as before. |
| 39 | `apps/web/src/components/chat/MessagesTimeline.logic.ts` | #44037 `continuesWorkLog`; #42876 hit strip; #41317 | kept-compatible (note) | See "work-log continuity"; N1. The renamed hit-strip helper is S1's (B.6), not a Loom line here. |
| 40 | `apps/web/src/components/chat/TimelineWorkGroupRows.tsx` | #41242 Cursor step | kept-compatible | `useSyncLayout` still exported by Legend List; `figure` required on `WorkGroupHeader`. |
| 41 | `apps/web/src/components/chat/composerFocusRedirect.ts` | #45145 audio/video controls | kept-compatible | `data-loom-keys` check still first. |
| 42 | `apps/web/src/components/chat/timelineMinimapItems.ts` | #42575 surrogate-safe preview; footnotes | kept-compatible | `createdBy` still on `ChatMessage` (`types.ts` l.83) and set in `session-logic.ts` l.674 (optional, so checked by hand). |
| 43 | `apps/web/src/components/chat/useComposerSend.ts` | twelve commits (#43385, #44541, #42386…) | kept-compatible | See "The composer". |
| 44 | `apps/web/src/components/chat/usePendingThreadRequests.ts` | #43380 skippable questions | kept-compatible | Split runs before the active input; the rail answers through the unsplit list. |
| 45 | `apps/web/src/components/chat/useThreadLifecycle.tsx` | #24917 triage offline | kept-compatible | `sideThreadKindOf(shell?.source)` intact (§8.2). |
| 46 | `apps/web/src/components/composerContextPresentation.tsx` | #42671 | kept-compatible | `kind === "line"` narrowing before PR metadata and the diff. |
| 47 | `apps/web/src/composerDraftStore.ts` | #44657 image drawing; `workspaceExplicit` | kept-compatible | Loom's `DeepMutable` cast on `reviewComments` unchanged. |
| 48 | `apps/web/src/composerDraftStore.test.ts` | #44657 cases | kept-compatible | DL-1720 case and `kind: "line"` fixture. |
| 49 | `apps/web/src/session-logic.ts` | #29705 task lists; `handoff_request` standalone | kept-compatible | Consults stay standalone events. |
| 50 | `apps/web/src/components/CommandPalette.composition.browser.test.tsx` | #44930 | kept-compatible | `key` in the search mock. |
| 51 | `apps/web/src/components/CommandPalette.logic.ts` | #42889 add-project from a draft; session counter | kept-compatible | `source` in `BuildThreadActionItemsThread`; `isListedThread` filter; content-match type covers Loom sources. |
| 52 | `apps/web/src/components/ThreadNotificationCoordinator.tsx` | #41518 desktop audio unlock | kept-compatible | Child-completion skip and question header unchanged. |
| 53 | `apps/web/src/components/ThreadRouteView.tsx` | #42048 `unreachable` | kept-compatible | See "archived-root wait". |
| 54 | `apps/web/src/components/sidebar/SidebarChrome.tsx` | #42671; #44713/#45273 host pressure warning | kept-compatible | `SubscriptionMeter` above the utility row. |
| 55 | `apps/web/src/routes/__root.tsx` | #42671 `SharedTooltipProvider`; new dialog hosts | kept-compatible | `/preview`'s `preview` gate state falls to `<Outlet />` before any host mounts; Loom's three hosts sit inside the shared tooltip provider with upstream's. |
| E1 | `apps/web/src/components/ChatMarkdown.tsx` `a` override (conflicted file; silently merged region, B.6's list) | #44452 port-forwarded links; #43525 | kept-compatible | #624's pull-request-first path (`referenceCandidateUrl`, `confirmBeforeOpen`) precedes the issue preview, with the issue as `onOpenFallback`. Gate 1 owns the file. |
| E2 | `apps/web/src/uiStateStore.ts` (B.6's list) | #41317 dropped per-turn folder expansion | n/a | Loom has no line in it. |
| E3 | Client side of §6.1 and §6.15 | #43558 children's settlement; #41362 completion before capture | kept-compatible | See the last seam. |

### Nice-to-have (not merge work)

- **N1.** `MessagesTimeline.logic.ts` / `loom/loomTimelineRows.ts`: after `insertLoomTimelineRows`
  splices a receipt in, clear `continuesWorkLog` on the row above it (one line in the splice). Spacing
  only, and rare.
- **N2 (pull 16's N1, still open).** Phone Home search empty states still say "Searching thread
  messages…" and 'Looking for "x" in messages.' (`HomeScreen.tsx` l.802), while Loom's search reads
  titles, reports, purposes and goals; the iPad sidebar says "Searching threads…".
- **N3 (pull 16's F1, still open).** `loom/consultTool.ts` matches only `mcp__t3-code__consult_thread`;
  a consult made through pi's hidden `mcp__t3_code__` alias renders as an ordinary tool row.

### For the smoke-test session (reading could not settle these)

An agent cannot run the phone app on this host, so the first group is for Carl's phone or tablet:

1. **Android tablet or foldable (sidebar layout):** open a workstream from a thread header; the
   workstream pane covers the threads column, bar included, and goes when you go back (row 15's fix).
2. **Phone Home search:** type a word, flip the sub-threads and archived chips and pick a project in
   the filter; results narrow, an archived root opens, a sub-thread row opens its thread, and
   clearing the field resets the chips.
3. **Phone or iPad keyboard palette:** the project chip narrows both thread titles and message hits;
   a fold row unfolds in place.
4. **Phone thread feed:** a reply with a relative file link whose file is not at the root opens the
   file (or says not found) after the lookup spinner; control-plane cards (hand-backs) render as
   cards; no "N changed files" card appears under replies (ruled removal).
5. **Phone Usage page:** a failing hub login shows the red banner above the pools.
6. **Phone attachments:** an attached `.mdx` renders as a document; "View source" switches to source.

Web and desktop, which an agent can drive:

7. **Web timeline:** a thread whose handoff receipt landed between two tool rows (N1) looks right
   enough; consult cards and receipts show under `hideAll`/`zen`.
8. **Web file chips:** delete a file a chip names, then click the chip: it reports the file gone
   rather than opening an empty panel. The context menu offers Download for a file, not a folder.
9. **Web routes:** an archived root opened by URL loads (not redirected home); a thread link to an
   environment with no connection shows "Thread unavailable".
10. **Web composer:** `/handoff …` and `/retro` are intercepted; the context meter and its Compact
    button show for pi; the `!` menu closes when nothing matches.
11. **Desktop app only:** pick an element in a preview, then trigger a hash change; the pick and its
    note survive.

---

## Clean-overlap semantic review, Gate 2d: web panels and other web files, client-runtime (61 files + 6 extra reads)

Refs: base `a09738fb43`, loom `6e259b0826` (`origin/main`), upstream `46f558a487`, merge `d75e019bf7`; read at `ce0ae41912`. None of the 61 files (nor `packages/shared/src/keybindings.ts`) changed in the integration commits up to `83f04b17b7` (`ab4ef4814c`, `de505633f7`, `83f04b17b7`), so every row holds at that tip.
Reviewer: thread `thread:mcp:4bbb33f6-ca90-43ab-ba6a-c3f3d5c72ee1:workstream-scaffold:b6a9a3bd-8746-4a28-a566-c636020c8909:5`, read-only (`git`, `rg`, the read tool; two single-test runs to confirm the two defects below; no installs, servers or full runs).

**Machine check.** For each of the 61 files of row 2d (Appendix C's client-runtime and web-panels/other tables), the sorted `+`/`-` lines of `a09738fb43..6e259b0826` (Loom's delta) were compared with those of `46f558a487..HEAD` (Loom's delta as the branch carries it). 59 are byte-identical. The 2 that differ are `packages/client-runtime/src/modelSearch.ts` and `modelSearch.test.ts`, both taken whole from upstream under DL-2572 (upstream's #42041 does Loom's slug search; Loom's 4 `loom` lines go with it). `loom` lines: 281 at `6e259b0826`, 277 at `HEAD` (the same 4), equal in every other file and in the working tree. No Loom line was lost.

**Totals (61 zone files):** n/a 1 · kept-compatible 55 · adapted 2 · DEFECT 2 · loom behaviour changed 1.
**Extra reads (6):** kept-compatible 4 · adapted 1 · DEFECT 1 (the source of the first zone DEFECT, in Gate 2b's file).

The two silent behaviour changes `02-departures.md` names for Gate 2 (children's settlement, §6.1; run completion before checkpoint capture, §6.15) live in server files (Gate 2a); no file of this row reads either.

### Defects

| # | File and line | What a user or agent sees | Fix |
| --- | --- | --- | --- |
| D1 | `packages/shared/src/keybindings.ts` l.85 to 86 (Loom's `tab.previous`/`tab.next` defaults), seen in `apps/web/src/keybindings.test.ts` l.718 | On Linux and Windows, with the terminal focused, `Ctrl+Alt+[`/`]` switches the centre thread tab instead of cycling terminals, so upstream's new terminal cycling (#30664) never works there. The runbook says the opposite will happen (§8.2 pre-ruling, §6.20, and `00-headline.md` l.103 tell Carl "cycles terminals instead of switching tabs"). Upstream's test "uses terminal cycling shortcuts without changing bracket history shortcuts" fails: `expected 'tab.previous' to equal 'terminal.previous'` (run here). | Move Loom's two traversal rules, with their comment, above upstream's `terminal.previous`/`terminal.next` lines (l.78 to 79). `resolveShortcutCommand` takes the last matching rule (`apps/web/src/keybindings.ts` l.208), so upstream's `terminalFocus && !isMac` rule then wins in a focused terminal and Loom's wins everywhere else; macOS is unaffected (`cmd+shift+[` there). `chat.new` stays below both (l.126), so `scriptBindingsAtChatNewCutoff` in the server test counts the same. **Fixed** by Gate 2's fixes (`d48e6eb5c3`, DL-2670). |
| D2 | `apps/web/src/components/settings/AddProviderInstanceDialog.environment.browser.test.tsx` l.317 | Nobody: a test-only break. Upstream's new case "advances the identity step on Enter only when the instance ID is valid" (#45541) clicks "Configure manually", which only renders when Codex is the selected driver; pi leads Loom's driver list, so the button is absent and the case fails (run here: `button Configure manually: expected undefined to be defined`). | `await configureCodexManually();` (Loom's existing helper, l.131), marked, as Loom's two other callers already do. **Closed by S2b** (`68418c26c6`, DL-2645). |

### Loom behaviour changed

- `apps/web/src/components/usage/UsagePage.tsx` (#43948): while any enabled provider's usage-access question is unanswered, the whole Usage body is upstream's question, so Loom's `TopThreadSpend` (which threads spent the window) is hidden until Carl answers once. Already §8.1's usage-access row; the merge implements it as written. Nothing to fix.

### Seams that needed thought

**Terminal cycling against Loom's thread-tab traversal (D1).** The runbook assumed upstream's terminal binding would win in a focused terminal. It does not: both rules match `Ctrl+Alt+[` on Linux (`mod` is `ctrl`), the `when` of upstream's rule is true, and the resolver walks the list from the end, where Loom's rule sits seven lines lower. `isTerminalCycleShortcut` (`keybindings.ts` l.409) and `useChatShortcuts` therefore never see `terminal.previous`, and `useThreadTabKeyboard` (window capture, `terminalFocus` passed in but not in Loom's rule's `when`) switches the tab. The file belongs to Gate 2b; it is reported here because the failing test and the resolver are in this row.

**Right panel: Loom's tab kinds beside #43946 (multi-select), #42722 (hidden add menu) and the `mod+t` new-surface menu (Appendix C #12).** Loom's Goal tasks entry and `loomSurfaceActions` are in both action lists (`RightPanelTabs.tsx` l.418 to 452 and l.1341 to 1374). `canAddSurface` is `addSurfaceActions.some(available)`, so Loom's entries count toward showing the menu, and the new shortcut menu reads the same list through `surfaceShortcutActionForKey`; the letters (B T F D G P L M, Loom's W and C, S) do not collide. Multi-select close goes through `useRightPanelSurfaceClose.closeSurfaces` and the store's single `closeSurfaces` path, which `closeSurface` also delegates to, so a Loom tab closes and is remembered for reopen exactly as a single close does; `reopenClosedView.ts` keeps Loom's `dir` arm before `default`. Drag is generic (`dragDisabled` reads only `onMoveSurfaces` and device rename). An out-of-workspace file tab reopens through the `file` arm with its absolute path as `relativePath`, which `FilePreviewPanel` reads in place (l.1490), so it reopens correctly.

**Thread search: Loom's switches beside #44705 project scoping (`threadSearch.test.ts`, web `state/queries.ts`).** After DL-2576 the request carries `projectIds` from upstream's line only (`threadSearch.ts` l.157); Loom's `threadSearchFilterInput` adds the switches (`titlesOnly` and the rest) without it. Upstream's expectation at l.149 to 160 (`query`, `olderSettledBefore`, `projectIds`, `environmentLabel`, `titlesOnly: true`) is what that code sends under Loom's `titlesOnly` key, and l.165's message-only case sends `{ query, projectIds }`. `useThreadSearch` keys shown rows on the key the results were fetched under; upstream's only change to `queries.ts` is the branch picker's settled refs (#45343), 100 lines away.

**Review comments as a kind union (`reviewCommentContext.ts`, `pullRequestDetail.logic.ts`, `composerContextRecords.ts`, `PullRequestDetailPanel.tsx`).** Every upstream construction since the base (#44088's Fix handoff remark, #45468's upward-drag selection, #42863's range label) either goes through `buildDiffReviewComment`, which sets `kind: "line"`, or is a literal that the required `kind` makes typecheck reject; S2b's web typecheck is at zero. `restoreDiffReviewCommentRange` and `buildReviewCommentRenderablePatch` return early for an MDX anchor before reading upstream's new `selection` handling. `isPlainPullRequestContext` and the composer dedupe read `pullRequest` only on a `line` context.

**Connection driver (#43674, #44365).** Loom's reclassified expired-session error is a `ConnectionBlockedError` with no `hop`, so upstream's new `relayRefused` split puts it in `blocked`, as before; the reclassification only runs for a primary target without an HTTP authorisation, which has one route and no route checks, so upstream's "never answered" demotion cannot set it aside. `isHostCredentialRefusal` still needs `hop === "server"`, so the route is not listed as refused, and `presentConnectionState` still turns `reason: "authentication"` into `needsSignIn`.

**Client projection (`orchestrationV2Projection.ts`, #44789, #44819).** Upstream now keeps the orchestrator's `updatedAt` for reorders and PR refreshes and stops bumping it for a PR-link refresh. Loom's early return for Loom events still sits after `base` and before the switch, so Loom events keep bumping activity time as Loom decided; upstream's new `restoreCachedProjectionVisibility` is a separate entry point Loom's events never reach.

**`wordsHast.ts` (Appendix C #23).** The reference-link split still runs after the change-request autolinks inside `linkText`, so a `#12` that a forge links keeps the forge's URL (Loom's test asserts it), and authored links and inline code stay untouched. The prose-path pass is still the last step after sanitising, chip punctuation and text direction; a preview (`extensions.preview`) returns before it, as at `6e259b0826`. Upstream's 17 commits (#43801 chunked footnotes, #42238 and #45192 CJK punctuation, the over-indented list fixes) all run before Loom's two steps and change nothing they read. The `@pierre/words/core` linter break is `ab4ef4814c`'s.

**Settings models (`ProviderModelsSection.tsx`, `ProviderSettingsPanel.tsx`, `ProviderInstanceCard.tsx`).** Upstream's three commits are #42671's tooltip, the Esc handling of #42076/#41686 and the Enter save of #45539; Loom's allow-list mode (the effective hidden set, the row toggles, Select and Deselect matches, the mode switch) reads the same `visibleModels`/`isFiltering` the filter now clears on Esc. The whole-map patch spreads every other instance's preferences, including any field #45175 adds.

**`terminal-links.ts` (Appendix C #21).** Upstream's five commits add position patterns (MSBuild `(12,3)`, .NET `:line 29`, pdb, Maven, PHP) and a `toPosition` helper in the terminal parser; `FILE_PATH_PATTERN`, `URL_PATTERN` and `trimClosingDelimiters`, the three Loom exports `loom/chatPathScan.ts` imports, are unchanged. A chat path with one of the new suffixes links to the file without the line, as Appendix C says.

**`index.css` (#623).** Upstream's 10 commits touch the T3 Chat light inline-code rule, contrast tokens, workflow keyframes, the HTML preview width, file-chip selection (#41582, #41949), the RTL markdown fences (#42064) and the find panel inset. None of them touches a selector Loom's bleed budget, `.chat-scanned-path-link`, the table `max-content` width or the fork-only MDX block (which #623's split-diff widening is in) depends on.

### Per-file dispositions

| # | file | upstream change consumed by loom | disposition | note / fix |
| --- | --- | --- | --- | --- |
| 1 | `packages/client-runtime/src/connection/driver.ts` | #43674 never-answered demotion, `relayRefused`; #44365 | kept-compatible | See "Connection driver". |
| 2 | `packages/client-runtime/src/connection/presentation.ts` | #32135 MCP URLs | kept-compatible | `needsSignIn` still read by `connectionStatusText`; every web and mobile caller goes through it. |
| 3 | `packages/client-runtime/src/connection/presentation.test.ts` | #32135 cases | kept-compatible | |
| 4 | `packages/client-runtime/src/modelSearch.ts` | #42041 slug search | adapted (DL-2572) | Superseded; upstream's file whole. The slug now ranks after name, provider and driver, and is no longer in the combined text, so a query mixing a slug fragment with another word (`vertex 20251101`) no longer matches. Small. |
| 5 | `packages/client-runtime/src/modelSearch.test.ts` | #42041 | adapted (DL-2572) | Loom's slug case dropped for upstream's ID case (Rule T). |
| 6 | `packages/client-runtime/src/rpc/client.ts` | #38884 workflow subscription tags | kept-compatible | Loom's `subscribeDeploy`/`subscribeMobileApp` stay in the type union. |
| 7 | `packages/client-runtime/src/rpc/session.test.ts` | #44713, #44784, #41672 | kept-compatible | Fixture line. |
| 8 | `packages/client-runtime/src/state/models.ts` | #44775, #44794, #25471, #42014, #41242 | kept-compatible | 3d-3 title condition intact in `presentThreadShell`. |
| 9 | `packages/client-runtime/src/state/orchestrationV2Projection.ts` | #44789, #44819, #41766, #45175 | kept-compatible | See "Client projection". |
| 10 | `packages/client-runtime/src/state/projectCommands.ts` | #43463 `readFile` `staleTimeMs: 0` | kept-compatible | Loom's `readAbsoluteFile` keeps 30 s; its only readers are the staged brief cards, so staleness does not matter. |
| 11 | `packages/client-runtime/src/state/server.test.ts` | config-stream cases | kept-compatible | Fixture line. |
| 12 | `packages/client-runtime/src/state/threadRequests.ts` | #43049 visible-character rewrite, #42535 | kept-compatible | `blocking` is a required field, so any new construction would fail typecheck; set in the questions branch. |
| 13 | `packages/client-runtime/src/state/threadRequests.test.ts` | #43049 cases | kept-compatible | |
| 14 | `packages/client-runtime/src/state/threadSearch.test.ts` | #44705 project scope | kept-compatible | See "Thread search". |
| 15 | `packages/client-runtime/src/workspaceBasenameLookup.ts` | #44231, #42305, #41767 | kept-compatible | Loom's `export` on `stripRepeatedWorkspacePrefix` only. |
| 16 | `apps/web/src/components/DiffPanel.browser.test.tsx` | #45446, #44556, #42851 | kept-compatible | Loom's three mock lines sit beside upstream's. |
| 17 | `apps/web/src/components/ReopenClosedViewShortcut.browser.test.tsx` | #42875, #42745 | kept-compatible | Reveal-field fixtures. |
| 18 | `apps/web/src/components/RightPanelTabs.tsx` | #43946 multi-select, #42722, #42671, #41674 | kept-compatible | See "Right panel". |
| 19 | `apps/web/src/components/ThreadStatusIndicators.tsx` | #42576, #43222, #42671 | kept-compatible | `export` on `ThreadStatusLabel`; its props unchanged. |
| 20 | `apps/web/src/components/preview/PreviewView.browser.test.tsx` | #45846 picture-in-picture | kept-compatible | #45846 removes the mini-player toggle only; Loom's remount case reads the annotation pick. |
| 21 | `apps/web/src/components/pullRequest/PullRequestCodeTab.tsx` | #45415, #45023, #43986 and five more | kept-compatible | `word-alt` and the 10k cap match `DiffWorkerPoolProvider.tsx` l.74. |
| 22 | `apps/web/src/components/pullRequest/PullRequestDetailPanel.tsx` | 14 commits (#42582 the largest) | kept-compatible | `kind === "line"` guard on the dedupe. |
| 23 | `apps/web/src/components/pullRequest/pullRequestDetail.logic.ts` | #44088, #44457, #44125 and more | kept-compatible | See "Review comments". |
| 24 | `apps/web/src/components/pullRequest/pullRequestDetail.logic.test.ts` | same | kept-compatible | |
| 25 | `apps/web/src/components/pullRequest/pullRequestList.logic.ts` | #45604, #44138, #43918 and more | kept-compatible | Loom's `Set` lookup inside `matchesPullRequestFilters`, unchanged in meaning. |
| 26 | `apps/web/src/components/settings/AddProviderInstanceDialog.environment.browser.test.tsx` | #45541 Enter on the identity step | **DEFECT** (D2) | Test-only. `configureCodexManually()` at l.317. **Closed by S2b** (`68418c26c6`, DL-2645; skip row DL-2673). |
| 27 | `apps/web/src/components/settings/ArchivedThreadsPanel.tsx` | #41539 chunked rows | kept-compatible | `useArchiveMembershipRefresh` reads the same snapshots and refresh. |
| 28 | `apps/web/src/components/settings/IntegrationsSettings.browser.test.tsx` | #42480 | kept-compatible | Fixture line. |
| 29 | `apps/web/src/components/settings/ProviderInstanceCard.tsx` | #45526, #43948, #44023, #42671 | kept-compatible | Allow-list props pass through. |
| 30 | `apps/web/src/components/settings/ProviderModelsSection.tsx` | #42671, #42076, #41686 | kept-compatible | See "Settings models". |
| 31 | `apps/web/src/components/settings/ProviderModelsSection.browser.test.tsx` | #45539, #42076 | kept-compatible | Loom's default props in the shared `section()` helper. |
| 32 | `apps/web/src/components/settings/ProviderSettingsPanel.tsx` | #35021, #42671 | kept-compatible | Whole-map patch. |
| 33 | `apps/web/src/components/settings/ProviderSettingsPanel.environment.browser.test.tsx` | #44023 inline update, #42392 | kept-compatible | Upstream's new case names its instance (`targetInstanceId: codexId`), so the pi default does not move it. |
| 34 | `apps/web/src/components/settings/SettingsPanels.tsx` | #41663 HTML preview width, #44428, #41262 | kept-compatible | Loom's restore defaults and rows sit beside upstream's new keys. |
| 35 | `apps/web/src/components/settings/settingsSearch.ts` | #43729, #43987 translated-title ranking and eight more | kept-compatible | Loom's two items keep their `id`s, which `LoomDeployRow.tsx` and `ContextVizSettingsRows.tsx` register; the deploy gate is still in `filterAvailableSettingsSearchItems`. |
| 36 | `apps/web/src/components/settings/settingsSearch.test.ts` | new cases | kept-compatible | `searchSettings("update track")` stays empty: "track" matches no Loom term. |
| 37 | `apps/web/src/components/ui/sidebar.tsx` | #45026, #29546 drag to hide | kept-compatible | Visible-scrollbar hunk; the drag gesture does not read the scrollbar. |
| 38 | `apps/web/src/components/ui/toast.tsx` | #42671 | kept-compatible | Clear-all footer reads `limited`, `height`, `offsetY`, all still present. |
| 39 | `apps/web/src/components/usage/UsagePage.tsx` | #43948 usage access, #45512, #41726 | **loom behaviour changed** (§8.1) | `TopThreadSpend` behind the access question until answered; `window` is still the usage window. |
| 40 | `apps/web/src/composer-logic.ts` | #43302 `isWhitespace` is `/\s/` | kept-compatible | Loom's `!` trigger uses the same helper, so it now also opens after a CJK or no-break space. Benign. |
| 41 | `apps/web/src/contextMenuFallback.ts` | #44775, #29771, #41674 | kept-compatible | `target` icon key unique. |
| 42 | `apps/web/src/diffPanelStore.ts` | #44746 | kept-compatible | No upstream version bump; Loom's v5 migrate stands. |
| 43 | `apps/web/src/hooks/useThreadActions.ts` | #24917, #44035 offline settle | kept-compatible | `archiveThread`'s `thread` fallback unchanged. |
| 44 | `apps/web/src/index.css` | 10 commits | kept-compatible | See "`index.css`". |
| 45 | `apps/web/src/keybindings.test.ts` | #30664, #33801, #43181, #24034 | **DEFECT** (D1) | Upstream's terminal cycling case fails; the cause is Loom's rule order in `packages/shared/src/keybindings.ts` (E6). Loom's own case passes. **Fixed** with D1 (`d48e6eb5c3`, DL-2670). |
| 46 | `apps/web/src/keybindings.ts` | #43383, #43181, #30664, #24034 | kept-compatible | Loom's tab helpers are separate from the thread helpers; the resolver is unchanged in order. |
| 47 | `apps/web/src/lib/composerContextRecords.ts` | #43076 trim before "…" | kept-compatible | |
| 48 | `apps/web/src/lib/composerContextRecords.test.ts` | #43076 | kept-compatible | |
| 49 | `apps/web/src/markdown/wordsHast.ts` | 17 commits | kept-compatible | See "`wordsHast.ts`". |
| 50 | `apps/web/src/markdown/wordsHast.test.ts` | 18 commits | kept-compatible | |
| 51 | `apps/web/src/modelSelection.test.ts` | #43780 runtime catalogs keep a stored model | kept-compatible | `pi` was already a runtime-catalog driver; Loom's DL-913 cases unchanged. |
| 52 | `apps/web/src/pendingUserInput.test.ts` | #43380 | kept-compatible | |
| 53 | `apps/web/src/reopenClosedView.ts` | #42875, #42745 | kept-compatible | `dir` arm before `default`. |
| 54 | `apps/web/src/reopenClosedView.test.ts` | #44517 | kept-compatible | |
| 55 | `apps/web/src/reviewCommentContext.ts` | #45468, #42863 | kept-compatible | See "Review comments". |
| 56 | `apps/web/src/routeTree.gen.ts` | #38884 workflow routes | n/a | Regenerated, byte-identical (DL-2524). |
| 57 | `apps/web/src/shortcuts/commandPaletteCommands.ts` | #42757, #42279 | kept-compatible | `notifications.dismissAll` handler. |
| 58 | `apps/web/src/state/queries.ts` | #45343 | kept-compatible | See "Thread search". |
| 59 | `apps/web/src/terminal-links.ts` | #44703, #44650, #43626, #43295, #43088 | kept-compatible | See "`terminal-links.ts`". |
| 60 | `apps/web/src/themePalette.ts` | #45426 | kept-compatible | Reserved ids still skip the server config. |
| 61 | `apps/web/test/fakeEnvironment.ts` | #44784, #43058, #42275 | kept-compatible | Fixture line. |
| E1 | `apps/web/src/components/files/ChunkedMarkdown.tsx` (b07 read list) | now renders every rendered `.md` preview | kept-compatible | Every piece and the footnotes go through `FileMarkdownPreview`, which sets `imageBaseDir` from Loom's `documentBaseDir`; `FilePreviewPanel.tsx` l.1380 wraps it in `BleedFrame`. |
| E2 | `apps/web/src/components/files/ReadOnlySourcePreview.tsx` (b07) | code view structure | kept-compatible | Its scroller carries `file-preview-virtualizer` (l.151), which `FilePreviewPanel.tsx` l.754 and l.780 look up. |
| E3 | `apps/web/src/components/files/previewPosition.ts` (b07) | per-thread position memory | kept-compatible | Runs beside Loom's remembered scroll; whether the two agree on a remount is S4's (B.7). |
| E4 | `apps/web/src/loom/review/treeExpansion.ts` (b07) | Changed-only narrowing | adapted (DL-2575) | Doc comment rewritten in `de505633f7`. |
| E5 | `apps/web/src/components/files/rememberedScroll.loom.ts` (b07) | #44517 one reveal counter | kept-compatible | Comment at l.69 ("a recreated file tab restarts its reveal ids at 1") is stale; the cleanup is harmless. |
| E6 | `packages/shared/src/keybindings.ts` (Gate 2b's file; §3.2's terminal-cycling read) | #30664 `ctrl+alt+[`/`]` in a focused terminal off macOS | **DEFECT** (D1) | Move Loom's `tab.previous`/`tab.next` rules above l.78. **Fixed** (`d48e6eb5c3`, DL-2670). |

### Nice-to-have (not merge work)

- N1. `apps/web/src/components/files/rememberedScroll.loom.ts` l.69: the comment's reason ("restarts its reveal ids at 1") no longer holds under #44517's single counter. The cleanup still matters for a different reason (a closed tab's remembered position should not outlive it), so reword rather than delete.
- N2. The runbook text for terminal cycling (§6.20, §8.2, `00-headline.md` l.103) is true only after D1's fix; if the fix coder chose the other way (Loom's tab switching wins everywhere), those three lines would need correcting instead.

### For the smoke test (S4), because reading cannot settle it

1. After D1's fix, on a Linux or Windows client: focus the terminal drawer with two terminals open, press `Ctrl+Alt+[`/`]`: the terminals cycle and the thread tab stays. Click into the chat: the same keys switch thread tabs. On macOS, `Cmd+Alt+[`/`]` switches tabs with the terminal focused too.
2. Right panel in a workstream thread: open Workstream, Goal tasks and an out-of-workspace folder (`dir`) tab, shift-select two and close them together, then `Mod+Shift+T` twice: each comes back. Press `Mod+T` with the panel open: the menu lists Goal tasks, Workstream and Context, and `G`, `W`, `C` open them.
3. Usage page: answer the usage-access question once; the top-thread spend list appears under the overview on the cost tab.
4. Settings, pi's models: turn on "Show only selected models", filter, "Select matches", press Esc (the filter clears and Settings stays open), and confirm the picker shows only the selected models.
5. Thread search with one project switched on and a two-letter query that matches message text: results come back scoped to that project (the request carries `projectIds` once).
