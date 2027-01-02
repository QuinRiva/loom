## Appendix C: silently merged overlap (282 files)

Both sides changed these since the base (`a2c6aa2394`) and git merged them
without a marker. **Who reads it and how:** two read-only reviewers, a server
half and a client half, beside the integration tracks and after the merge
commit. Each writes **its own file**, whose first line is `Status: in
progress` until it is done and `Status: complete` after:
`clean-overlap-review-2s.md` and `clean-overlap-review-2c.md`. Each gives
every file in its table a disposition: **OK**, **OK with a note**, or
**DEFECT**, with the line and the reason. A DEFECT goes straight to the
integration track that owns the file (server half to the server track, client
half to the client track). **The reviewers run nothing heavy**: they read, and
run the light scans at the end of this appendix.

**Nothing was lost as text.** The merged files hold 1,098 lines mentioning
`loom` against 1,098 at `HEAD`, file by file, and all 6,959 non-blank lines
Loom added to these files are present (`tools/overlap.py`). A silent merge can
still be wrong in meaning, in three ways this week:

1. **A name one side removed that the other still uses.** Five, all found by
   `tools/names.cjs` and each an unmarked edit of a zone file (Known breaks).
2. **A Loom import of the deleted contracts root.** Four files; the closing
   lead's rewriter fixes them.
3. **A read upstream narrowed under a Loom line it did not touch** (§6). No
   scan finds these. The server core's research thread found its five by
   asking, for each Loom line outside a marker, what feeds it: the query, the
   parameter, the prop or the list it reads, compared at the base and the
   target. **Ask that of every Loom line in your table**, starting with the
   files where a `perf` commit touched the file (the `perf` column).

### How to read a file

For each file: `git diff acf6a7af00a8fcd76aad98a350a33bca03e21563 HEAD -- <file>`
shows what Loom carries over upstream (the Loom hunks); `git diff HEAD^1 HEAD
-- <file>` shows what the merge brought over Loom (upstream's week). For each
Loom hunk:

- Is the code around it still what the Loom line assumes (names, order,
  early returns, the branch it sits in)?
- **What feeds it?** Follow each value the Loom line reads one step back. If
  it comes from a function, query or component upstream changed this week,
  read that change (`git log --first-parent --format='%h %s' a2c6aa2394..acf6a7af00 -- <that file>`,
  then `git show <commit> -- <that file>`; never `git log -S`).
- Does upstream now do the same thing itself nearby, making the Loom line a
  second copy?
- Does a standing ruling name the file? (`grep -n '<file name>' e-rulings-coverage.md`.)

The rank orders the reading, not its depth: **H** an upstream change within
six lines of a Loom hunk (below the import block) in a file a `perf` or
`refactor` commit touched, a file a zone names, or `loom` lines × churn of
2,000 or more; **M** any other near change, or a product of 500 or more;
**L** the rest. Pull 20's one silent crash was in a file nothing had flagged,
so every file is read.

### Known breaks: already found, already owned (not new DEFECTs)

| File | Break | Owner, and where the edit is |
| --- | --- | --- |
| `apps/server/src/workspace/WorkspaceEntries.ts` l.983 | `markSearched` is undeclared: upstream deleted it (#67884) | S1 server lane; B.5 "Unmarked files" edit 15 (DL-4619) |
| `apps/web/src/components/chat/ChatHeader.tsx` l.499 | `onOpenThread` is undeclared (#62957 removed the prop) | S1 chat lane; B.6 U11 |
| `apps/web/src/components/chat/MarkdownThreadLink.tsx` l.37 | `configuredHostedAppUrl` is undeclared: an upstream line whose import Loom had removed | S1 chat lane; B.6 U12 |
| `apps/web/src/composerDraftStore.ts` l.2719 | `DeepMutable` is undeclared | S1 chat lane; B.6 U13 |
| `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` l.77 | `useAtomValue` is undeclared | S1 sidebar lane; B.8 AS-1 |
| `apps/server/src/usage/cliproxyApi.test.ts`, `apps/web/src/components/chat/UserMessageReviewCommentCard.tsx`, `packages/client-runtime/src/state/orchestrationV2Projection.ts`, `packages/provider-core/src/server/ProviderAdapter.ts` | a Loom-added import of the deleted `@t3tools/contracts` root | S1 lead, closing; `tools/contractsbarrel.mjs` |
| `apps/server/src/terminal/Manager.ts` | Loom's process scan checks a list viewers have left (#65911): terminal tabs stop showing the running command | S1 server lane; B.5 (DL-4620) |
| `apps/server/src/orchestration-v2/ContextHandoffService.ts` | `sourceThreadId` deleted upstream (#60660): a side chat's hand-off no longer names the thread to ask | S1 core lane; B.3 U16 (DL-4597) |
| `apps/server/src/orchestration-v2/pullRequestWatch.ts`, `NotificationMailbox.ts`, `apps/server/src/mcp/toolkits/pullRequests/tools.ts` | new injected notes that tell an agent to call a tool Loom withholds | S1 core lane; B.3 U19 to U22 (DL-4513, DL-4551, DL-4552) |
| `apps/server/src/orchestration-v2/EventSink.ts` (upstream only) with `ProjectionStore.ts` | Loom's tables written before the commit (#69647) | S1 core lane; B.3 U1 (DL-4593) |
| `apps/server/src/orchestration-v2/CheckpointService.ts` around `hasInheritedBaseline` | Loom's start-of-run snapshot skipped (#69638) | S1 core lane; B.3 U11, U12 (DL-4592) |
| `apps/server/src/vcs/worktreeRemoval.ts` | a new function moves files into a worktree before its owner is checked | S1 server lane; B.5 (DL-4613) |
| `apps/web/src/components/files/FileChangeView.tsx` | a save with no published draft writes nothing (#62524) | S1 chat lane; B.7 (DL-4681) |
| `apps/mobile/src/features/threads/useThreadListSearchMatches.ts` l.126, `apps/mobile/src/features/keyboard/CommandPalette.tsx` l.738 | Loom's search key disables upstream's "best match first" | S1 packages lane; B.10, from B.8's findings (DL-4691) |
| `apps/server/src/loom/link/LoomLinkClient.ts` (Loom-only, not in the 282) | reads an object upstream removed, as the file loads | Appendix D, D.2a |

**Lost declarations.** In ten silently merged files, a name Loom's side
exported is gone from the merged file because upstream removed or renamed it
(`.artifacts/pull21-measure/lostdecls-automerged.txt`):
`readServerSettingsFileFailure` (`serverSettings.ts`), `ThreadGroupDestination`
and `threadGroupDestinations` (`Sidebar.logic.ts`), `promptLinkRepositoryOf`,
six names in `pullRequestDetail.logic.ts`, two in `pullRequestList.logic.ts`,
`useHasMcpGatewayEnvironment`, `renameTheme`, `viewedImageMarkdownSource`,
`isWholeNameMatch`, `ShellEnvironmentReader`. All are upstream's own names, moved or removed by upstream together with
their users (the remaining uses in the trial are in upstream's own files).
Appendix D compared every name Loom-only files import against every upstream
module that changed: none of these is imported by a Loom-only file.

### The scans, on the trial (rerun by the server reviewer on the merged tree)

| Scan | What it finds | Trial | A clean run on the merged tree |
| --- | --- | --- | --- |
| `tools/names.cjs` | undeclared names, duplicate declarations, unused imports, one file at a time | the five Known breaks above | nothing |
| `tools/oxcsweep.mjs` | a binding declared twice, bad syntax | swept 273, errors 0 | errors 0 |
| `tools/astdupes.mjs` | duplicate object keys, `case` labels, interface members | files 273, hits 0 | hits 0 |
| `tools/nsimports.py` | `X.Name` through `import * as X` where the target lacks `Name` | 106 hits: 104 are span names and test-kit method lists inside strings; 2 real, both `LoomLinkClient.ts` (D.2a) | no `LoomLinkClient.ts` line; the rest read once |
| `tools/localorphans.py` | a Loom line using a local name upstream removed | 3 lines, all in Known breaks | nothing |

```bash
T=.                      # the merged worktree; before the merge commit: the trial worktree
L=HEAD^1                 # Loom's side; before the merge commit: HEAD
D=docs/upstream-sync/46-cadence-pull-21-20270102/tools
LIST=.artifacts/pull21-measure/both-modified-automerged.txt
node --max-old-space-size=900 $D/names.cjs "$PWD" < $LIST          # about 3 minutes, one file at a time
node $D/oxcsweep.mjs $T; node $D/astdupes.mjs $T                   # with no install here: OXC_ROOT=$HOME/loom-releases/current in front
python3 $D/nsimports.py $T $L; python3 $D/localorphans.py $T $L
```

### Open Loom PRs against the pull

Files are against each branch's own starting point; every branch is in the
object store. A PR that lands on `main` mid-pull reaches the branch through a
catch-up merge, which reads the files named here.

| PR | Conflicted paths touched | Silently merged files touched | Decision, and what a catch-up would meet |
| --- | ---: | ---: | --- |
| #727 cut Loom's own tests | 17 | 29 | **Waits until the pull has shipped** (§2.4). It conflicts with `main` today in 19 paths, so it cannot land unnoticed. 41 of the 249 files it edits import the contracts root, so its rebase meets the import rewrite too |
| #423 download workspace files | 4 | 3 | Held. `DiffPanel.tsx`, `FileBrowserPanel.tsx`, `FilePreviewPanel.tsx` (B.7), `MessagesTimeline.tsx` (B.6) |
| #705 sidebar row items | 1 | 0 | Held. `SidebarThreadRow.tsx` (B.8) |
| #681 dev-server notes | 1 | 0 | Held. `AGENTS.md` (B.2), which the merge keeps as Loom's |
| #708 Delete reaches Loom's records | 0 | 3 | Held. `doctor.ts`, `EffectWorker.ts`, `runtimeLayer.ts`; it takes Loom migration 1080 |
| #753 evals on Opus 5.6 | 1 | 0 | Free to land before S1 opens: `evals/README.md` (B.2) only; if it lands later, the closing lead's B.2 row already reads both |
| #717, #688, #679, #676, #672, #669, #489, #488, #477, #465 | 0 | 0 | Free to land: nothing from this pull |

### Every file, by reviewer and reading order

Columns: **`loom`** lines mentioning `loom` in Loom's blob; **Loom hunks** of
the upstream-to-merged diff; **near** how many of them have an upstream change
within six lines, below the import block, and at which trial lines; **churn**
upstream lines added plus deleted; **`perf`** upstream `perf` commits that
touched the file. Generated by `tools/overlap.py`, `tools/near.py` and
`.artifacts/pull21-measure/assign/appendixc.py` (Appendix A).

#### Server half (2s): `apps/server`, packages other than `client-runtime`, `scripts`, `evals`, root config, docs

135 files, 543 `loom` lines, 533 Loom hunks: 34 H, 47 M, 54 L.

| # | Rank | File | `loom` | Loom hunks | near | near at trial lines | churn | `perf` | Note |
| ---: | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | --- |
| 1 | H | `apps/server/src/orchestration-v2/ContextHandoffService.ts` | 4 | 4 | 3 | 536, 541, 768 | 358 | 3 | read named by B.3 tests; a `refactor` commit touched it |
| 2 | H | `apps/server/src/terminal/Manager.ts` | 14 | 13 | 2 | 2154, 3785 | 220 | 2 |  |
| 3 | H | `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` | 13 | 13 | 2 | 130, 149 | 206 | 4 |  |
| 4 | H | `apps/server/src/orchestration-v2/ThreadSearch.ts` | 8 | 8 | 2 | 127, 536 | 232 | 1 | a `refactor` commit touched it |
| 5 | H | `packages/provider-core/src/server/ProviderAdapter.ts` | 5 | 3 | 2 | 141, 674 | 192 | 1 | Loom's line imports the deleted contracts root: rewritten by `contractsbarrel.mjs` at S1's close |
| 6 | H | `apps/server/src/orchestration-v2/http.ts` | 3 | 3 | 2 | 118, 124 | 90 | 2 |  |
| 7 | H | `apps/server/src/orchestration-v2/ProviderSessionManager.test.ts` | 6 | 12 | 1 | 2850 | 1813 | 6 |  |
| 8 | H | `apps/server/src/vcs/GitVcsDriver.ts` | 2 | 4 | 1 | 407 | 2543 | 8 |  |
| 9 | H | `apps/server/src/git/GitManager.ts` | 6 | 5 | 1 | 5391 | 439 | 8 | a `refactor` commit touched it |
| 10 | H | `apps/server/src/project/ProjectService.ts` | 13 | 11 | 1 | 1162 | 149 | 1 |  |
| 11 | H | `packages/contracts/src/server.ts` | 11 | 5 | 1 | 1358 | 133 | 0 | read named by B.9 |
| 12 | H | `apps/server/src/checkpointing/CheckpointDiffQuery.ts` | 8 | 3 | 1 | 539 | 164 | 0 | read named by B.3 |
| 13 | H | `apps/server/src/orchestration-v2/ProjectionMaintenance.test.ts` | 3 | 2 | 1 | 462 | 404 | 0 | a `refactor` commit touched it |
| 14 | H | `packages/provider-pi/src/server/rpc.ts` | 8 | 4 | 1 | 419 | 128 | 0 | read named by B.4, B.9 |
| 15 | H | `apps/server/src/git/GitManager.test.ts` | 2 | 2 | 1 | 878 | 387 | 5 |  |
| 16 | H | `apps/server/src/orchestration-v2/legacy/LegacyV1ThreadImporter.ts` | 20 | 15 | 1 | 83 | 32 | 1 |  |
| 17 | H | `packages/shared/src/model.ts` | 2 | 2 | 1 | 16 | 221 | 0 | read named by B.9 |
| 18 | H | `apps/server/src/orchestration-v2/ShellStream.test.ts` | 3 | 4 | 1 | 557 | 98 | 2 |  |
| 19 | H | `apps/server/src/persistence/Sqlite.test.ts` | 8 | 6 | 1 | 179 | 25 | 1 |  |
| 20 | H | `packages/provider-core/src/server/notification.ts` | 4 | 2 | 1 | 269 | 46 | 0 | read named by B.4; a `refactor` commit touched it |
| 21 | H | `docs/user/remote-access.md` | 1 | 1 | 1 | 71 | 129 | 0 | read named by B.2 |
| 22 | H | `packages/contracts/src/model.ts` | 4 | 4 | 1 | 173 | 23 | 0 | read named by B.9 |
| 23 | H | `packages/provider-core/src/server/usageLimits.ts` | 4 | 4 | 1 | 211 | 15 | 0 | read named by B.4 |
| 24 | H | `docs/user/keybindings.md` | 1 | 1 | 1 | 19 | 56 | 0 | read named by B.2 |
| 25 | H | `docs/user/usage.md` | 1 | 1 | 1 | 47 | 34 | 0 | read named by B.2 |
| 26 | H | `apps/server/testkit/PullRequestFixtures.ts` | 1 | 1 | 1 | 96 | 13 | 2 |  |
| 27 | H | `packages/contracts/src/orchestrationV2ShellWire.ts` | 2 | 1 | 1 | 133 | 4 | 0 | read named by B.9 |
| 28 | H | `docs/user/prompt-links.md` | 1 | 1 | 1 | 43 | 4 | 0 | read named by B.2 |
| 29 | H | `package.json` | 1 | 4 | 1 | 72 | 4 | 1 |  |
| 30 | H | `apps/server/src/orchestration-v2/ProjectionStore.test.ts` | 1 | 1 | 0 |  | 9969 | 25 | a `refactor` commit touched it |
| 31 | H | `apps/server/src/provider/ProviderRegistry.test.ts` | 16 | 25 | 0 |  | 555 | 0 |  |
| 32 | H | `apps/server/src/vcs/GitVcsDriverCore.test.ts` | 3 | 3 | 0 |  | 2105 | 9 | a `refactor` commit touched it |
| 33 | H | `apps/server/src/usage/UsageService.test.ts` | 4 | 5 | 0 |  | 856 | 1 |  |
| 34 | H | `apps/server/src/orchestration-v2/Orchestrator.control-reads.test.ts` | 1 | 1 | 0 |  | 2628 | 17 | a `refactor` commit touched it |
| 35 | M | `apps/server/src/orchestration-v2/runtimeLayer.ts` | 11 | 10 | 3 | 149, 164, 360 | 7 | 0 |  |
| 36 | M | `apps/server/src/assets/AssetAccess.ts` | 9 | 13 | 2 | 314, 1227 | 80 | 0 |  |
| 37 | M | `apps/server/src/cloud/ManagedEndpointRuntime.ts` | 3 | 3 | 1 | 638 | 129 | 0 |  |
| 38 | M | `apps/server/stories/ProviderTurnStart.story.ts` | 1 | 1 | 1 | 708 | 378 | 0 |  |
| 39 | M | `apps/server/src/workspace/restoreMissingWorktree.ts` | 3 | 3 | 1 | 476 | 120 | 0 |  |
| 40 | M | `apps/server/src/orchestration-v2/ProjectionSettlement.test.ts` | 1 | 1 | 1 | 363 | 313 | 0 |  |
| 41 | M | `apps/server/benchmarks/transferBudgetV2.integration.test.ts` | 7 | 3 | 1 | 170 | 44 | 0 |  |
| 42 | M | `apps/server/src/orchestration-v2/ContextHandoffDelivery.ts` | 2 | 2 | 1 | 108 | 115 | 0 |  |
| 43 | M | `apps/server/benchmarks/wireTransferBenchmark.integration.test.ts` | 2 | 1 | 1 | 196 | 95 | 0 |  |
| 44 | M | `apps/server/src/persistence/DatabaseMaintenance.test.ts` | 1 | 2 | 1 | 348 | 124 | 0 |  |
| 45 | M | `packages/provider-core/src/server/textGenerationPrompts.ts` | 2 | 1 | 1 | 571 | 30 | 0 |  |
| 46 | M | `packages/shared/src/String.ts` | 1 | 1 | 1 | 3 | 49 | 0 |  |
| 47 | M | `apps/server/src/mcp/McpInvocationContext.ts` | 1 | 1 | 1 | 28 | 47 | 0 |  |
| 48 | M | `packages/provider-core/src/server/usageLimits.test.ts` | 2 | 2 | 1 | 132 | 17 | 0 |  |
| 49 | M | `apps/server/src/orchestration-v2/CheckpointService.test.ts` | 4 | 3 | 0 |  | 361 | 1 |  |
| 50 | M | `apps/server/src/orchestration-v2/PullRequestWatchReactor.test.ts` | 2 | 2 | 0 |  | 712 | 0 |  |
| 51 | M | `apps/server/src/workspace/WorkspaceEntries.ts` | 6 | 3 | 0 |  | 213 | 1 |  |
| 52 | M | `apps/server/src/orchestration-v2/Adapters/AcpAdapter.test.ts` | 1 | 1 | 0 |  | 1217 | 3 | a `refactor` commit touched it |
| 53 | M | `apps/server/src/serverRuntimeStartup.test.ts` | 7 | 4 | 0 |  | 159 | 0 |  |
| 54 | M | `apps/server/src/orchestration-v2/CheckpointRollbackService.ts` | 4 | 3 | 0 |  | 258 | 1 |  |
| 55 | M | `apps/server/src/terminal/Manager.test.ts` | 8 | 9 | 0 |  | 124 | 0 |  |
| 56 | M | `apps/server/src/workspace/WorkspaceSearchIndex.ts` | 4 | 4 | 0 |  | 248 | 2 |  |
| 57 | M | `apps/server/src/mcp/McpHttpServer.ts` | 2 | 2 | 0 |  | 400 | 1 | a `refactor` commit touched it |
| 58 | M | `apps/server/src/git/GitWorkflowService.ts` | 9 | 9 | 0 |  | 81 | 1 |  |
| 59 | M | `apps/server/src/orchestration-v2/CheckpointRollbackService.taskFolder.test.ts` | 2 | 2 | 0 |  | 318 | 0 |  |
| 60 | M | `apps/server/src/storageCleanup.ts` | 1 | 2 | 0 |  | 569 | 2 |  |
| 61 | M | `apps/server/src/orchestration-v2/ContextHandoffService.test.ts` | 3 | 3 | 0 |  | 182 | 2 |  |
| 62 | M | `apps/server/src/assets/AssetAccess.test.ts` | 7 | 12 | 0 |  | 75 | 1 |  |
| 63 | M | `packages/contracts/src/rpc.ts` | 12 | 8 | 0 |  | 42 | 0 | read named by B.9 |
| 64 | M | `apps/server/src/serverSettings.ts` | 1 | 1 | 0 |  | 348 | 0 | read named by B.9 |
| 65 | M | `packages/shared/src/shell.ts` | 1 | 1 | 0 |  | 330 | 3 | read named by B.9 |
| 66 | M | `packages/provider-core/src/server/handoffBudget.ts` | 2 | 2 | 0 |  | 162 | 1 | read named by B.3 tests, B.4 |
| 67 | M | `packages/shared/src/serverSettings.ts` | 5 | 3 | 0 |  | 60 | 0 | read named by B.9 |
| 68 | M | `packages/shared/src/toolOutput.ts` | 5 | 5 | 0 |  | 60 | 0 | read named by B.9 |
| 69 | M | `packages/shared/src/paletteSearch.ts` | 2 | 1 | 0 |  | 92 | 1 | read named by B.9 |
| 70 | M | `apps/server/src/provider/ProviderInstanceRegistryHydration.ts` | 11 | 9 | 0 |  | 8 | 0 | read named by B.4 |
| 71 | M | `apps/server/scripts/migrate-dev-db.ts` | 27 | 34 | 0 |  | 3 | 0 | read named by B.1 |
| 72 | M | `packages/provider-core/src/server/IdAllocator.ts` | 8 | 35 | 0 |  | 5 | 0 | read named by B.4 |
| 73 | M | `apps/server/src/binCli.ts` | 5 | 3 | 0 |  | 5 | 0 | read named by B.3 |
| 74 | M | `packages/contracts/src/providerUsageLimits.ts` | 3 | 3 | 0 |  | 6 | 0 | read named by B.9 |
| 75 | M | `packages/provider-core/src/server/snapshot.ts` | 2 | 1 | 0 |  | 8 | 0 | read named by B.4 |
| 76 | M | `packages/provider-pi/src/server/textGeneration.ts` | 4 | 5 | 0 |  | 3 | 0 | read named by B.4 |
| 77 | M | `docs/user/providers-pi.md` | 1 | 1 | 0 |  | 4 | 0 | read named by B.2 |
| 78 | M | `packages/provider-pi/src/server/fakePi.testkit.ts` | 1 | 1 | 0 |  | 4 | 0 | read named by B.4 |
| 79 | M | `packages/contracts/src/clientRpcPermissions.ts` | 3 | 2 | 0 |  | 1 | 0 | read named by B.9 |
| 80 | M | `docs/user/html-renders.md` | 2 | 2 | 0 |  | 1 | 0 | read named by B.2 |
| 81 | M | `third-party-licenses.config.json` | 0 | 2 | 0 |  | 21 | 0 | read named by B.1; a `refactor` commit touched it |
| 82 | L | `packages/provider-pi/src/server/adapter.test.ts` | 1 | 1 | 0 |  | 474 | 1 |  |
| 83 | L | `apps/server/stories/SteeringAndStop.story.ts` | 1 | 1 | 0 |  | 468 | 0 |  |
| 84 | L | `apps/server/src/orchestration-v2/ThreadSettlementService.test.ts` | 5 | 3 | 0 |  | 93 | 0 |  |
| 85 | L | `apps/server/src/orchestration-v2/CheckpointRestoreSafety.test.ts` | 2 | 2 | 0 |  | 223 | 1 |  |
| 86 | L | `packages/shared/src/shell.test.ts` | 2 | 2 | 0 |  | 186 | 3 |  |
| 87 | L | `packages/shared/src/usageLimits.test.ts` | 5 | 5 | 0 |  | 72 | 1 |  |
| 88 | L | `apps/server/src/project/ProjectService.test.ts` | 6 | 5 | 0 |  | 59 | 1 |  |
| 89 | L | `apps/server/src/project/ProjectSetupScriptRunner.ts` | 21 | 12 | 0 |  | 14 | 0 | a `refactor` commit touched it |
| 90 | L | `packages/provider-pi/src/server/mcpExtensionSource.test.ts` | 5 | 4 | 0 |  | 55 | 1 |  |
| 91 | L | `packages/provider-acp-registry/src/server/driver.test.ts` | 2 | 1 | 0 |  | 131 | 0 |  |
| 92 | L | `apps/server/src/process/externalLauncher.ts` | 3 | 4 | 0 |  | 67 | 1 |  |
| 93 | L | `apps/server/src/orchestration-v2/EffectWorker.ts` | 1 | 1 | 0 |  | 198 | 1 |  |
| 94 | L | `apps/server/src/orchestration-v2/http.test.ts` | 2 | 2 | 0 |  | 81 | 1 |  |
| 95 | L | `apps/server/src/provider/AcpRegistrySessions.test.ts` | 1 | 1 | 0 |  | 153 | 1 | a `refactor` commit touched it |
| 96 | L | `apps/server/src/project/ProjectService.deletion.test.ts` | 3 | 2 | 0 |  | 50 | 0 | a `refactor` commit touched it |
| 97 | L | `apps/server/src/project/RepositoryIdentityResolver.test.ts` | 2 | 3 | 0 |  | 71 | 3 |  |
| 98 | L | `packages/provider-core/src/server/managedProvider.test.ts` | 2 | 2 | 0 |  | 71 | 0 | a `refactor` commit touched it |
| 99 | L | `apps/server/src/cli/doctor.ts` | 2 | 2 | 0 |  | 64 | 0 |  |
| 100 | L | `apps/server/src/keybindings.test.ts` | 1 | 5 | 0 |  | 124 | 1 |  |
| 101 | L | `apps/server/src/http.ts` | 1 | 2 | 0 |  | 106 | 0 |  |
| 102 | L | `packages/source-control-github/src/server/GitHubIssueTracker.test.ts` | 1 | 1 | 0 |  | 106 | 1 |  |
| 103 | L | `apps/server/src/textGeneration/TextGeneration.test.ts` | 1 | 1 | 0 |  | 91 | 0 |  |
| 104 | L | `apps/server/src/orchestration-v2/boundedSnapshotTransport.test.ts` | 3 | 3 | 0 |  | 30 | 0 |  |
| 105 | L | `apps/server/src/provider/AgentContextBudget.test.ts` | 6 | 3 | 0 |  | 15 | 0 |  |
| 106 | L | `apps/server/src/process/externalLauncher.test.ts` | 1 | 1 | 0 |  | 88 | 1 |  |
| 107 | L | `apps/server/src/mcpApps/McpAppRequests.ts` | 6 | 6 | 0 |  | 13 | 1 |  |
| 108 | L | `apps/server/src/persistence/Migrations.test.ts` | 1 | 1 | 0 |  | 77 | 2 |  |
| 109 | L | `apps/server/src/mcp/toolkits/orchestrator/handlers.ts` | 2 | 2 | 0 |  | 34 | 2 |  |
| 110 | L | `apps/server/src/http.test.ts` | 2 | 2 | 0 |  | 32 | 0 |  |
| 111 | L | `apps/server/src/secrets/SecretCheck.test.ts` | 1 | 1 | 0 |  | 61 | 0 | a `refactor` commit touched it |
| 112 | L | `apps/server/src/usage/cliproxyApi.test.ts` | 15 | 17 | 0 |  | 4 | 0 | Loom's line imports the deleted contracts root: rewritten by `contractsbarrel.mjs` at S1's close |
| 113 | L | `apps/server/src/orchestration-v2/CheckpointRestoreSafety.ts` | 7 | 4 | 0 |  | 8 | 1 |  |
| 114 | L | `apps/server/src/orchestration-v2/legacy/LegacyV1Cutover.integration.test.ts` | 3 | 2 | 0 |  | 15 | 1 |  |
| 115 | L | `apps/server/src/mcp/McpSessionRegistry.test.ts` | 8 | 4 | 0 |  | 5 | 0 |  |
| 116 | L | `apps/server/src/orchestration-v2/ThreadDeletion.ts` | 2 | 2 | 0 |  | 17 | 0 |  |
| 117 | L | `apps/server/src/orchestration-v2/ThreadDeletion.test.ts` | 1 | 1 | 0 |  | 33 | 0 |  |
| 118 | L | `apps/server/src/cloud/serviceProtocol.ts` | 1 | 1 | 0 |  | 32 | 0 |  |
| 119 | L | `apps/server/src/cli/usage.test.ts` | 1 | 1 | 0 |  | 29 | 1 |  |
| 120 | L | `apps/server/src/feedback/FeedbackReport.ts` | 5 | 1 | 0 |  | 5 | 0 |  |
| 121 | L | `packages/provider-opencode/src/server/OpenCodeRuntime.ts` | 1 | 1 | 0 |  | 21 | 0 |  |
| 122 | L | `apps/server/src/mcp/McpSessionRegistry.ts` | 4 | 3 | 0 |  | 5 | 0 |  |
| 123 | L | `apps/server/src/project/ProjectSetupScriptRunner.test.ts` | 1 | 1 | 0 |  | 19 | 0 |  |
| 124 | L | `packages/shared/src/projectSettings.test.ts` | 2 | 2 | 0 |  | 9 | 0 |  |
| 125 | L | `apps/server/src/orchestration-v2/RunCompletionReads.test.ts` | 1 | 1 | 0 |  | 16 | 0 |  |
| 126 | L | `apps/server/src/orchestration-v2/ProviderEventIngestor.test.ts` | 1 | 1 | 0 |  | 9 | 0 |  |
| 127 | L | `apps/server/src/persistence/initializeV2Database.test.ts` | 3 | 2 | 0 |  | 2 | 0 |  |
| 128 | L | `packages/provider-core/src/server/IdAllocator.test.ts` | 2 | 2 | 0 |  | 3 | 0 |  |
| 129 | L | `packages/provider-pi/src/server/textGeneration.test.ts` | 2 | 1 | 0 |  | 2 | 0 |  |
| 130 | L | `apps/server/src/mcp/AgentMcpServers.test.ts` | 1 | 1 | 0 |  | 3 | 0 |  |
| 131 | L | `packages/effect-codex-app-server/src/replay.ts` | 1 | 1 | 0 |  | 3 | 0 |  |
| 132 | L | `apps/server/src/terminal/Manager.startup.test.ts` | 1 | 1 | 0 |  | 2 | 0 |  |
| 133 | L | `apps/server/testkit/fixtures/pi_compaction/output.ts` | 1 | 4 | 0 |  | 2 | 0 |  |
| 134 | L | `apps/server/testkit/fixtures/simple/pi_output.ts` | 1 | 1 | 0 |  | 2 | 0 |  |
| 135 | L | `packages/contracts/src/orchestrationV2ShellWire.test.ts` | 1 | 1 | 0 |  | 2 | 0 |  |

#### Client half (2c): `apps/web`, `apps/mobile`, `apps/desktop`, `packages/client-runtime`

147 files, 555 `loom` lines, 491 Loom hunks: 18 H, 54 M, 75 L.

| # | Rank | File | `loom` | Loom hunks | near | near at trial lines | churn | `perf` | Note |
| ---: | --- | --- | ---: | ---: | ---: | --- | ---: | ---: | --- |
| 1 | H | `apps/web/src/components/chat/ModelPickerContent.tsx` | 6 | 6 | 4 | 96, 99, 638, 676 | 64 | 1 |  |
| 2 | H | `apps/web/src/components/chat/ChatHeader.tsx` | 11 | 7 | 3 | 80, 109, 253 | 69 | 1 |  |
| 3 | H | `apps/web/src/components/chat/MessagesTimeline.logic.ts` | 12 | 8 | 2 | 188, 292 | 389 | 1 |  |
| 4 | H | `apps/web/src/components/DiffPanel.browser.test.tsx` | 11 | 8 | 1 | 817 | 483 | 0 |  |
| 5 | H | `apps/web/src/components/chat/useComposerSend.ts` | 12 | 10 | 1 | 1951 | 215 | 0 |  |
| 6 | H | `apps/web/src/components/ChatMarkdown.browser.test.tsx` | 12 | 14 | 1 | 1039 | 176 | 0 | a `refactor` commit touched it |
| 7 | H | `apps/web/src/components/pullRequest/PullRequestCodeTab.tsx` | 1 | 1 | 1 | 1320 | 681 | 2 |  |
| 8 | H | `packages/client-runtime/src/state/server.test.ts` | 1 | 1 | 1 | 54 | 265 | 1 |  |
| 9 | H | `apps/mobile/src/features/files/AttachmentDocumentBody.tsx` | 5 | 3 | 1 | 47 | 35 | 0 | read named by B.10 |
| 10 | H | `apps/web/src/components/pullRequest/pullRequestDetail.logic.test.ts` | 2 | 2 | 1 | 540 | 54 | 0 | a `refactor` commit touched it |
| 11 | H | `apps/web/src/routes/__root.tsx` | 7 | 3 | 1 | 230 | 10 | 2 |  |
| 12 | H | `apps/mobile/src/lib/filePreview.test.ts` | 4 | 4 | 1 | 205 | 15 | 1 |  |
| 13 | H | `apps/mobile/src/features/files/AttachmentFileScreen.tsx` | 1 | 1 | 1 | 313 | 52 | 0 | read named by B.10 |
| 14 | H | `packages/client-runtime/src/state/archivedThreads.ts` | 1 | 1 | 1 | 35 | 18 | 0 | read named by B.9 |
| 15 | H | `apps/web/src/components/files/filePreviewMode.ts` | 1 | 1 | 1 | 21 | 7 | 0 | read named by B.7 |
| 16 | H | `apps/web/src/index.css` | 35 | 9 | 0 |  | 169 | 3 |  |
| 17 | H | `apps/web/src/components/chat/MessagesTimeline.browser.test.tsx` | 4 | 3 | 0 |  | 820 | 2 |  |
| 18 | H | `packages/client-runtime/src/work-log/threadFeed.ts` | 5 | 3 | 0 |  | 507 | 1 | read named by B.9 |
| 19 | M | `apps/web/src/routeTree.gen.ts` | 0 | 22 | 15 | 73, 329, 333, 379, 383, 432, 436, 486 | 21 | 0 |  |
| 20 | M | `apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx` | 17 | 16 | 3 | 266, 279, 1285 | 57 | 0 |  |
| 21 | M | `apps/mobile/src/features/threads/useThreadListSearchMatches.ts` | 5 | 4 | 3 | 43, 81, 113 | 72 | 0 |  |
| 22 | M | `apps/web/src/components/chat/MarkdownFileLink.tsx` | 4 | 5 | 3 | 63, 95, 511 | 48 | 0 |  |
| 23 | M | `apps/web/src/state/threads.ts` | 5 | 3 | 2 | 94, 135 | 60 | 0 |  |
| 24 | M | `apps/web/src/components/composerContextPresentation.tsx` | 13 | 13 | 2 | 489, 502 | 18 | 0 |  |
| 25 | M | `apps/web/src/components/chat/ZoomableImage.tsx` | 15 | 11 | 2 | 56, 90 | 13 | 0 |  |
| 26 | M | `apps/web/src/components/ui/sidebar.tsx` | 3 | 3 | 2 | 872, 1092 | 52 | 0 |  |
| 27 | M | `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` | 3 | 3 | 2 | 77, 109 | 40 | 0 |  |
| 28 | M | `apps/mobile/src/features/threads/PendingUserInputCard.tsx` | 4 | 3 | 1 | 214 | 388 | 0 |  |
| 29 | M | `apps/web/src/components/chat/chatViewSend.ts` | 6 | 4 | 1 | 458 | 85 | 0 |  |
| 30 | M | `apps/web/src/composerDraftStore.ts` | 1 | 1 | 1 | 2716 | 296 | 0 |  |
| 31 | M | `apps/web/src/components/sidebar/SidebarChrome.tsx` | 6 | 5 | 1 | 261 | 35 | 0 |  |
| 32 | M | `apps/web/src/components/chat/ChatHeader.browser.test.tsx` | 3 | 2 | 1 | 47 | 42 | 0 |  |
| 33 | M | `apps/web/src/components/settings/ProviderSettingsPanel.environment.browser.test.tsx` | 1 | 1 | 1 | 246 | 117 | 0 |  |
| 34 | M | `packages/client-runtime/src/connection/presentation.ts` | 3 | 3 | 1 | 27 | 35 | 0 |  |
| 35 | M | `apps/web/src/components/promptLinks/copyPromptLink.ts` | 2 | 3 | 1 | 38 | 21 | 0 |  |
| 36 | M | `apps/web/src/editorPreferences.ts` | 2 | 3 | 1 | 155 | 15 | 0 |  |
| 37 | M | `apps/web/src/components/chat/TimelineV2EventRow.tsx` | 4 | 2 | 1 | 93 | 5 | 0 |  |
| 38 | M | `apps/web/src/pendingUserInput.test.ts` | 1 | 1 | 1 | 26 | 18 | 0 |  |
| 39 | M | `apps/web/src/components/chat/providerIconUtils.ts` | 1 | 1 | 1 | 9 | 4 | 0 |  |
| 40 | M | `apps/web/src/components/pullRequest/pullRequestDetail.logic.ts` | 7 | 9 | 0 |  | 234 | 1 | a `refactor` commit touched it |
| 41 | M | `packages/client-runtime/src/work-log/presentation.ts` | 4 | 3 | 0 |  | 361 | 0 | read named by B.9 |
| 42 | M | `apps/web/src/components/ChatView.browser.test.tsx` | 1 | 1 | 0 |  | 1416 | 4 | a `refactor` commit touched it |
| 43 | M | `apps/web/src/rightPanelStore.test.ts` | 11 | 7 | 0 |  | 98 | 1 | read named by B.7 |
| 44 | M | `apps/web/src/components/usage/UsageLimitsPooled.tsx` | 7 | 9 | 0 |  | 131 | 0 | read named by B.8, B.10 |
| 45 | M | `apps/mobile/src/Stack.tsx` | 4 | 2 | 0 |  | 163 | 0 | read named by B.10 |
| 46 | M | `apps/web/src/lib/composerContextRecords.ts` | 15 | 16 | 0 |  | 37 | 0 |  |
| 47 | M | `apps/mobile/src/state/thread-task-permissions.test.ts` | 4 | 4 | 0 |  | 128 | 2 | a `refactor` commit touched it |
| 48 | M | `packages/client-runtime/src/state/orchestrationV2Projection.ts` | 2 | 2 | 0 |  | 124 | 2 | Loom's line imports the deleted contracts root: rewritten by `contractsbarrel.mjs` at S1's close; read named by B.9 |
| 49 | M | `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` | 3 | 3 | 0 |  | 82 | 1 | read named by B.10 |
| 50 | M | `apps/mobile/src/features/usage/UsageLimitsPooled.tsx` | 4 | 5 | 0 |  | 44 | 0 | read named by B.8, B.10 |
| 51 | M | `apps/web/src/components/RightPanelTabs.browser.test.tsx` | 2 | 2 | 0 |  | 88 | 0 | read named by B.7 |
| 52 | M | `packages/client-runtime/src/state/assets.ts` | 2 | 3 | 0 |  | 79 | 1 | read named by B.9 |
| 53 | M | `packages/client-runtime/src/workspaceBasenameLookup.ts` | 1 | 1 | 0 |  | 144 | 1 | read named by B.9 |
| 54 | M | `apps/web/src/hooks/useThreadActions.ts` | 3 | 2 | 0 |  | 44 | 0 | read named by B.8 |
| 55 | M | `apps/mobile/vite.config.ts` | 2 | 1 | 0 |  | 58 | 3 | read named by B.1, B.10 |
| 56 | M | `apps/mobile/src/features/files/ZipArchiveView.tsx` | 1 | 1 | 0 |  | 108 | 1 | read named by B.10 |
| 57 | M | `apps/web/vite.config.ts` | 4 | 5 | 0 |  | 22 | 1 | read named by B.1, B.10 |
| 58 | M | `packages/client-runtime/src/state/models.ts` | 1 | 1 | 0 |  | 69 | 1 | read named by B.9 |
| 59 | M | `apps/web/src/components/settings/KeybindingsSettings.logic.ts` | 2 | 2 | 0 |  | 27 | 0 | read named by B.8 |
| 60 | M | `packages/client-runtime/src/state/projectCommands.ts` | 2 | 1 | 0 |  | 25 | 0 | read named by B.9 |
| 61 | M | `apps/mobile/app.config.ts` | 6 | 3 | 0 |  | 8 | 1 | read named by B.10 |
| 62 | M | `packages/client-runtime/src/state/threadRequests.ts` | 2 | 2 | 0 |  | 24 | 0 | read named by B.9 |
| 63 | M | `apps/web/src/hooks/useActiveCopyReferenceTarget.ts` | 3 | 3 | 0 |  | 14 | 0 | read named by B.8 |
| 64 | M | `apps/mobile/src/lib/composerContext.ts` | 1 | 1 | 0 |  | 35 | 1 | read named by B.10 |
| 65 | M | `apps/mobile/src/components/ComposerContextSheet.tsx` | 2 | 1 | 0 |  | 11 | 0 | read named by B.10 |
| 66 | M | `apps/mobile/src/components/ui/AppSymbol.android.tsx` | 2 | 2 | 0 |  | 11 | 0 | read named by B.10 |
| 67 | M | `apps/mobile/src/features/home/HomeRouteScreen.tsx` | 1 | 1 | 0 |  | 22 | 1 | read named by B.10 |
| 68 | M | `apps/web/src/routes/_chat.index.tsx` | 5 | 4 | 0 |  | 3 | 0 | read named by B.8 |
| 69 | M | `packages/client-runtime/src/providerClients.ts` | 1 | 2 | 0 |  | 11 | 0 | read named by B.9 |
| 70 | M | `apps/mobile/src/features/files/preload-workspace-file.ts` | 2 | 2 | 0 |  | 4 | 0 | read named by B.10 |
| 71 | M | `apps/mobile/src/features/files/WorkspaceFilePreviewError.tsx` | 3 | 3 | 0 |  | 2 | 0 | read named by B.10 |
| 72 | M | `apps/mobile/src/features/files/filePath.ts` | 3 | 2 | 0 |  | 2 | 0 | read named by B.10 |
| 73 | L | `apps/web/src/components/chat/OpenInPicker.tsx` | 4 | 3 | 0 |  | 106 | 0 | a `refactor` commit touched it |
| 74 | L | `apps/web/src/components/chat/MarkdownCodeBlock.tsx` | 11 | 12 | 0 |  | 30 | 1 |  |
| 75 | L | `apps/web/src/markdown/wordsHast.test.ts` | 3 | 2 | 0 |  | 108 | 0 | a `refactor` commit touched it |
| 76 | L | `apps/web/src/components/chat/QueuedRunsControl.tsx` | 3 | 3 | 0 |  | 105 | 0 |  |
| 77 | L | `apps/web/src/components/chat/ComposerCommandMenu.tsx` | 1 | 1 | 0 |  | 266 | 1 |  |
| 78 | L | `apps/web/src/components/Sidebar.logic.ts` | 2 | 2 | 0 |  | 131 | 0 |  |
| 79 | L | `apps/web/src/components/chat/TimelineWorkEntryRow.tsx` | 2 | 2 | 0 |  | 126 | 1 |  |
| 80 | L | `apps/web/src/components/chat/timelineMinimapItems.ts` | 3 | 4 | 0 |  | 83 | 0 | a `refactor` commit touched it |
| 81 | L | `apps/web/src/components/ui/toast.tsx` | 7 | 6 | 0 |  | 31 | 0 |  |
| 82 | L | `apps/web/src/hooks/useSettings.test.ts` | 4 | 2 | 0 |  | 54 | 0 |  |
| 83 | L | `packages/client-runtime/src/state/threadSearch.test.ts` | 2 | 2 | 0 |  | 103 | 0 |  |
| 84 | L | `apps/web/src/components/chat/useComposerContextImport.ts` | 3 | 3 | 0 |  | 66 | 0 |  |
| 85 | L | `apps/web/src/components/chat/TimelineWorkGroupRows.tsx` | 7 | 7 | 0 |  | 27 | 1 |  |
| 86 | L | `apps/web/src/components/chat/ComposerPendingUserInputPanel.navigation.browser.test.tsx` | 4 | 2 | 0 |  | 43 | 1 |  |
| 87 | L | `apps/web/src/components/ChatView.logic.test.ts` | 1 | 1 | 0 |  | 158 | 0 |  |
| 88 | L | `apps/web/src/hooks/useThreadActionMenu.test.ts` | 5 | 2 | 0 |  | 29 | 0 |  |
| 89 | L | `apps/web/src/keybindings.test.ts` | 5 | 2 | 0 |  | 27 | 0 |  |
| 90 | L | `apps/web/src/components/pullRequest/PullRequestDetailPanel.tsx` | 1 | 1 | 0 |  | 127 | 2 |  |
| 91 | L | `apps/web/src/session-logic.ts` | 2 | 2 | 0 |  | 60 | 2 |  |
| 92 | L | `apps/mobile/src/features/settings/SettingsAboutRouteScreen.tsx` | 2 | 2 | 0 |  | 55 | 0 |  |
| 93 | L | `apps/web/src/components/chat/ThreadRelationshipsControl.tsx` | 1 | 1 | 0 |  | 108 | 1 |  |
| 94 | L | `apps/web/src/components/chat/useThreadLifecycle.tsx` | 1 | 1 | 0 |  | 108 | 0 |  |
| 95 | L | `apps/web/src/components/chat/MarkdownThreadLink.tsx` | 8 | 10 | 0 |  | 13 | 0 |  |
| 96 | L | `apps/web/src/modelSelection.test.ts` | 11 | 11 | 0 |  | 9 | 0 |  |
| 97 | L | `apps/web/src/reviewCommentContext.test.ts` | 4 | 4 | 0 |  | 24 | 1 |  |
| 98 | L | `apps/web/src/components/settings/SettingsSidebarNav.tsx` | 2 | 2 | 0 |  | 47 | 0 |  |
| 99 | L | `apps/web/src/reopenClosedView.test.ts` | 3 | 3 | 0 |  | 29 | 0 |  |
| 100 | L | `apps/web/src/components/chat/useComposerContextImport.browser.test.tsx` | 4 | 4 | 0 |  | 21 | 0 |  |
| 101 | L | `apps/web/src/contextMenuFallback.ts` | 1 | 1 | 0 |  | 83 | 0 |  |
| 102 | L | `packages/client-runtime/testkit/FakeHost.ts` | 1 | 1 | 0 |  | 79 | 1 |  |
| 103 | L | `apps/desktop/src/settings/DesktopClientSettings.test.ts` | 2 | 1 | 0 |  | 39 | 0 |  |
| 104 | L | `apps/web/src/components/chat/ChatMarkdownMedia.tsx` | 6 | 6 | 0 |  | 12 | 0 |  |
| 105 | L | `apps/web/src/components/CommandPalette.composition.browser.test.tsx` | 1 | 1 | 0 |  | 71 | 1 |  |
| 106 | L | `apps/web/src/components/pullRequest/pullRequestList.logic.ts` | 1 | 1 | 0 |  | 68 | 2 |  |
| 107 | L | `apps/web/src/components/chat/ExpandedImagePreview.tsx` | 6 | 4 | 0 |  | 11 | 0 |  |
| 108 | L | `apps/web/src/components/usage/UsagePage.tsx` | 2 | 2 | 0 |  | 32 | 0 |  |
| 109 | L | `apps/web/src/components/chat/AssistantCitationCommentEditor.tsx` | 5 | 3 | 0 |  | 12 | 0 |  |
| 110 | L | `packages/client-runtime/src/state/fileMetadata.test.ts` | 3 | 2 | 0 |  | 19 | 0 |  |
| 111 | L | `apps/web/src/components/chat/ComposerPendingUserInputPanel.browser.test.tsx` | 1 | 1 | 0 |  | 56 | 0 |  |
| 112 | L | `packages/client-runtime/src/state/threadRequests.test.ts` | 1 | 1 | 0 |  | 56 | 1 |  |
| 113 | L | `apps/web/src/components/ChatMarkdown.permissions.browser.test.tsx` | 3 | 3 | 0 |  | 17 | 0 |  |
| 114 | L | `apps/web/src/closedViewStore.ts` | 4 | 2 | 0 |  | 10 | 0 |  |
| 115 | L | `apps/web/src/state/threadWorkspace.ts` | 3 | 3 | 0 |  | 13 | 0 |  |
| 116 | L | `apps/web/src/components/chat/useMultipleModelSend.ts` | 2 | 2 | 0 |  | 19 | 0 |  |
| 117 | L | `packages/client-runtime/testkit/story/Shell.ts` | 2 | 1 | 0 |  | 19 | 0 |  |
| 118 | L | `apps/web/src/lib/sideChatPane.ts` | 2 | 2 | 0 |  | 18 | 0 |  |
| 119 | L | `apps/web/src/components/settings/ProviderModelsSection.browser.test.tsx` | 1 | 2 | 0 |  | 35 | 0 |  |
| 120 | L | `apps/web/src/types.ts` | 1 | 1 | 0 |  | 31 | 0 |  |
| 121 | L | `apps/web/src/components/chat/useComposerSelection.browser.test.tsx` | 2 | 1 | 0 |  | 14 | 0 |  |
| 122 | L | `apps/web/src/hooks/usePreviewPanelInlineSize.ts` | 1 | 1 | 0 |  | 28 | 0 |  |
| 123 | L | `apps/web/src/themePalette.ts` | 1 | 1 | 0 |  | 25 | 0 |  |
| 124 | L | `apps/mobile/src/state/queries.debounce.test.tsx` | 1 | 1 | 0 |  | 22 | 0 |  |
| 125 | L | `apps/web/src/components/settings/ArchivedThreadsPanel.tsx` | 10 | 10 | 0 |  | 2 | 0 |  |
| 126 | L | `apps/web/src/reopenClosedView.ts` | 1 | 1 | 0 |  | 17 | 0 |  |
| 127 | L | `apps/web/src/markdown-links.ts` | 8 | 6 | 0 |  | 2 | 0 |  |
| 128 | L | `apps/mobile/src/lib/composerContext.test.ts` | 1 | 1 | 0 |  | 15 | 0 |  |
| 129 | L | `apps/web/src/components/chat/UserMessageReviewCommentCard.tsx` | 7 | 6 | 0 |  | 2 | 0 | Loom's line imports the deleted contracts root: rewritten by `contractsbarrel.mjs` at S1's close |
| 130 | L | `apps/web/src/components/chat/preparingComposerImages.ts` | 1 | 1 | 0 |  | 11 | 0 |  |
| 131 | L | `apps/mobile/src/features/review/reviewCommentSelection.ts` | 2 | 1 | 0 |  | 5 | 0 |  |
| 132 | L | `apps/web/src/hooks/useSidebarProjectGroups.ts` | 2 | 2 | 0 |  | 5 | 0 |  |
| 133 | L | `apps/web/src/shortcuts/commandPaletteCommands.ts` | 2 | 2 | 0 |  | 5 | 0 |  |
| 134 | L | `apps/web/src/closedViewStore.test.ts` | 1 | 1 | 0 |  | 9 | 0 |  |
| 135 | L | `apps/web/src/components/ReopenClosedViewShortcut.browser.test.tsx` | 1 | 1 | 0 |  | 8 | 0 |  |
| 136 | L | `apps/web/src/editorPreferences.test.ts` | 1 | 1 | 0 |  | 7 | 0 |  |
| 137 | L | `apps/web/src/state/npmRelease.test.ts` | 1 | 1 | 0 |  | 7 | 0 |  |
| 138 | L | `apps/web/src/components/chat/ChatRightPanel.tsx` | 3 | 3 | 0 |  | 2 | 0 |  |
| 139 | L | `apps/web/src/hooks/useCopyToClipboard.test.ts` | 2 | 2 | 0 |  | 3 | 0 |  |
| 140 | L | `packages/client-runtime/src/connection/presentation.test.ts` | 3 | 3 | 0 |  | 2 | 0 |  |
| 141 | L | `apps/web/src/components/composerContextActions.ts` | 2 | 2 | 0 |  | 2 | 0 |  |
| 142 | L | `apps/web/src/components/chat/SkillInlineText.tsx` | 1 | 1 | 0 |  | 3 | 0 |  |
| 143 | L | `apps/mobile/src/features/review/reviewCommentSelection.test.ts` | 1 | 1 | 0 |  | 2 | 0 |  |
| 144 | L | `apps/web/src/components/chat/compaction.logic.ts` | 1 | 1 | 0 |  | 2 | 0 |  |
| 145 | L | `apps/web/src/components/editorIcons.ts` | 1 | 1 | 0 |  | 2 | 0 |  |
| 146 | L | `packages/client-runtime/src/sideThread.test.ts` | 1 | 1 | 0 |  | 2 | 0 |  |
| 147 | L | `apps/web/src/components/ui/table.tsx` | 0 | 1 | 0 |  | 15 | 0 |  |

