## Appendix B.5: server platform: persistence, VCS, workspace, terminal, assets (23 files, 37 hunks, 126 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

**Owner: the S1 platform lane** (B.5, B.9 and B.10; it also owns unmarked edits under `apps/server/src/{persistence,vcs,git,workspace,terminal,background,assets,project,pullRequest,loom/link}`, `apps/server/src/keybindings*` and `apps/server/{testkit,stories,benchmarks,scripts}`). Its decision-log rows go to `.artifacts/pull20-s1/dl-platform.md` (DL-4160 to DL-4189). Gate 1 reads **10** rows in this file (hunk and file rows; no unmarked edit is a read).

PR #727 (Loom's test cut) lands before S1 opens or after the pull ships, never between (DL-4007). Rows below are written against the current trial and resolve to #727's end state either way; each row whose hunk disappears or changes with #727 says so.

Fourteen of the 23 paths are tests, stories or benchmarks; seven of them (`KeepAwake.test.ts`, `keybindings.test.ts`, `terminal/Manager.test.ts`, `GitVcsDriverCore.test.ts`, `WorkspaceEntries.test.ts`, `WorkspaceFileSystem.test.ts`, `stories/sender-note.loom.story.ts`) vanish if PR #727 lands first. Where #727 deletes the Loom case a hunk carries, the row below drops it **whether or not #727 has landed** (DL-3817; #727 is the audit Carl's ruling set off), and names the drop where it is the only test of a Loom behaviour (DL-3512). Upstream moved most server tests off `Layer.mock` this week (#55751, #55781, #55886, #55924: real services or a `makeTest…` stub with every member), so several Loom hunks are Loom's extra stub on upstream's old mock and re-point onto the new harness.

What is not mechanical and Gate 1 must read closely:

- **`Sqlite.ts`, the migration gate (DL-3513, DL-4017).** Loom's marked `if (latest < BUILD_MIGRATION_HEAD || (yield* hasPendingLoomMigrations())) yield* migrate; // loom: both ledgers` is now inside a conflict with upstream's #57965 block, which runs migrations with `temp_store = FILE` and sets `MEMORY` after. Taking upstream's side compiles and silently stops Loom's migrations once upstream's ledger is current; Loom's own test "does not apply a pending Loom migration to a T3 home a running server owns" (`Sqlite.test.ts` l.159, merged silently, intact) is the regression test. The exact lines are in the row. This deploy does not prove the clause live (DL-4040): the cockpit's upstream ledger is behind, so upstream's own condition opens the gate; S3's boot of a home at 173 / 1077 is the proof.
- **`GitVcsDriverCore.ts` hunk 5, the foreign-home guard on the index swap (pull 18, DL-3145; DL-4018).** Upstream rewrote the status read (#57432, #59341, #60956, #59373) and now calls `saveIndexRefresh` from two places, neither guarded. The guard moves inside `saveIndexRefresh` itself, which covers both. Dropping it compiles.
- **`GitVcsDriverCore.ts` hunk 4.** On Git 2.45+ upstream now lists refs with `for-each-ref --exclude` for its own checkpoint refs and skips the text filter; Loom's `refs/t3/loom-baseline` and `refs/t3/loom-review` refs would then reach the branch picker's change detection again (Loom `7724cd3930f`). Dropping it compiles.
- **`GitVcsDriver.ts` hunk 2, superseded (DL-4019).** Upstream's batched `deleteCheckpointRefs` (#56786) replaces Loom's single transaction with lock retry. Taking it is a named behaviour change (below), and an **unmarked Loom comment above the markers** must go with it.
- **`keybindings.ts` (DL-4020).** Upstream renamed the late-default fields (`rule`/`alongside`/`replaceAlongsideWith` became `add`/`match`/`replaceWith`) and now writes back the raw file entries so extra fields survive (#57904, #57905). Loom #665's sort must be rebuilt on both. Taking either side alone compiles only after renames, and loses one of the two silently.
- **`DatabaseMaintenance.ts`.** As last pull: dropping Loom's one line compiles and leaves thread search pointing at the wrong rows after every Reclaim or `t3 doctor` (issue #598). PR #670, which would have tested it, was closed unmerged, so nothing fails if it goes.
- **`KeepAwake.ts`, `GitWorkflowService.ts`, `ThreadWorkspaceService.ts`.** Each a Loom guard beside an upstream change; dropping it compiles.

Standing rulings for these files hold and are not re-opened: the two-lane migration ledger (doc 22, DL-148, R10), the per-repository Git status poller (DL-1614, DL-3528; Appendix E, R141, on DL-3816), the foreign-home guard on pulls, checkpoints, worktrees, setup scripts and the index swap (DL-81, DL-188, DL-2105, DL-3145, DL-3528), Loom #665's keybinding order (R106), Cmd/Ctrl+Enter in the composer (R105, Carl's one shortcut, untouched this week), Loom #668's polkit latch, move-to-project refusal for workstream roots (C2, DL-3252).

### Paths in this zone
- `apps/server/benchmarks/transferBudgetV2.integration.test.ts` · 2 hunks · 7 `loom:` lines · c@71:4/1 c@255:14/5
- `apps/server/benchmarks/wireTransferBenchmark.integration.test.ts` · 1 hunk · 12 `loom:` lines · c@946:471/23
- `apps/server/src/assets/AssetAccess.test.ts` · 3 hunks · 7 `loom:` lines · c@217:12/1 c@904:18/19 c@950:12/12
- `apps/server/src/assets/AssetAccess.ts` · 1 hunk · 9 `loom:` lines · c@67:2/2
- `apps/server/src/background/KeepAwake.test.ts` · 1 hunk · 1 `loom:` line · c@66:30/42 · gone if #727 lands first
- `apps/server/src/background/KeepAwake.ts` · 2 hunks · 4 `loom:` lines · c@162:41/2 c@387:1/11
- `apps/server/src/git/GitWorkflowService.ts` · 1 hunk · 7 `loom:` lines · c@544:4/4
- `apps/server/src/keybindings.test.ts` · 1 hunk · 4 `loom:` lines · c@315:42/35 · gone if #727 lands first
- `apps/server/src/keybindings.ts` · 1 hunk · 1 `loom:` line · c@616:20/11
- `apps/server/src/persistence/DatabaseMaintenance.ts` · 1 hunk · 2 `loom:` lines · c@400:1/4
- `apps/server/src/persistence/Migrations/066_RepairClientSettlementTimestamps.test.ts` · 1 hunk · 2 `loom:` lines · c@369:1/2
- `apps/server/src/persistence/Sqlite.ts` · 1 hunk · 8 `loom:` lines · c@124:9/8
- `apps/server/src/project/ProjectSetupScriptRunner.test.ts` · 1 hunk · 1 `loom:` line · c@152:8/3
- `apps/server/src/project/ThreadWorkspaceService.ts` · 1 hunk · 2 `loom:` lines · c@215:10/2
- `apps/server/src/pullRequest/PullRequestWatchService.test.ts` · 3 hunks · 4 `loom:` lines · c@7:1/6 o@136:8/0 c@219:54/2
- `apps/server/src/terminal/Manager.test.ts` · 1 hunk · 5 `loom:` lines · c@1403:61/3 · gone if #727 lands first
- `apps/server/src/vcs/GitVcsDriver.ts` · 2 hunks · 4 `loom:` lines · c@47:3/1 c@3459:19/28
- `apps/server/src/vcs/GitVcsDriverCore.test.ts` · 1 hunk · 6 `loom:` lines · c@7258:161/20 · gone if #727 lands first
- `apps/server/src/vcs/GitVcsDriverCore.ts` · 5 hunks · 20 `loom:` lines · c@86:7/1 c@2196:5/2 c@2210:1/1 c@3515:2/22 c@5499:11/93
- `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` · 5 hunks · 14 `loom:` lines · o@168:3/0 c@222:25/20 c@326:25/50 c@916:19/22 c@2173:17/25
- `apps/server/src/workspace/WorkspaceEntries.test.ts` · 1 hunk · 2 `loom:` lines · c@9:1/1 · gone if #727 lands first
- `apps/server/src/workspace/WorkspaceFileSystem.test.ts` · 1 hunk · 3 `loom:` lines · o@1:4/0 · gone if #727 lands first
- `apps/server/stories/sender-note.loom.story.ts` · AU (added by Loom at a path upstream's move also claims) · 1 `loom:` line · gone if #727 lands first

### Per-hunk doctrine

#### `apps/server/src/persistence/Sqlite.ts` (1 hunk, 8 `loom:` lines)
Upstream #57965 (keep rollback backups and reduce migration memory use) moved `temp_store = MEMORY` after the migration and runs the migration itself with `temp_store = FILE` ("Index builds sort the entire history"). Loom's side is base's `temp_store` block plus two Loom things: the 128 MB `cache_size` pragma and the DL-3513 gate clause. #57461 (lazy migrations) changed only `Migrations.ts`, which is byte-identical to upstream's in the trial (`cmp`); Loom's ledger (`LoomMigrations.ts`, 1001 to 1078, static imports) still runs after upstream's inside `runForkAwareMigrations` (reconcile, upstream lane, Loom lane) and is untouched. `hasPendingLoomMigrations` (trial l.82 to 92) merged silently and is already the slimmed helper pull 19 prescribed.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @124 | 9/8c | #57965 `temp_store = FILE` around `migrate`, `MEMORY` after | `cache_size` (two comment lines and the pragma); base's `temp_store = MEMORY` with its two comments; `journal_size_limit`; the DL-3513 gate | D (DL-3513, DL-4017) | Write, in order: Loom's two `// loom: 128MB page cache…` comment lines and `yield* sql\`PRAGMA cache_size = -131072;\`;`; upstream's `// PASSIVE checkpoints…` comment and `journal_size_limit` line; then `if (latest < BUILD_MIGRATION_HEAD \|\| (yield* hasPendingLoomMigrations())) { // loom: both ledgers`, upstream's two body lines (`// Index builds sort…`, `yield* sql\`PRAGMA temp_store = FILE;\`;`), `yield* migrate;`, `}`, and upstream's `yield* sql\`PRAGMA temp_store = MEMORY;\`;`. Drop Loom's copy of base's `temp_store = MEMORY` and its two comments (upstream moved it below). Check: `grep -n 'BUILD_MIGRATION_HEAD \|\| (yield\* hasPendingLoomMigrations())' apps/server/src/persistence/Sqlite.ts` prints one line. | reads |

#### `apps/server/src/persistence/DatabaseMaintenance.ts` (1 hunk, 2 `loom:` lines)
Upstream #57002 (offline compaction ~7.6x faster with staged `VACUUM INTO` and bulk pruning) added a loop that reclaims the pages the FTS5 rebuild frees. Loom's line rebuilds Loom's thread-search index after `VACUUM` renumbers the rowids it encodes (doc 38 §4.4, issue #598). Its import (trial l.25) merged silently.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @400 | 1/4c | #57002 `incremental_vacuum(4096)` loop | `yield* rebuildThreadSearchIndex; // loom: doc 38 §4.4` | U | Loom's line first, then upstream's four (the loop then also reclaims what Loom's rebuild frees). No test catches its loss (#670 closed unmerged). | reads |

#### `apps/server/src/persistence/Migrations/066_RepairClientSettlementTimestamps.test.ts` (1 hunk, 2 `loom:` lines)
Upstream #55891 migrates to head before the test rebuilds projections. Loom's line runs Loom's lane too, because the rebuild writes Loom's sidecar tables.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @369 | 1/2c | #55891 `// A rebuild always runs on the full schema…` and `yield* runMigrations();` | `yield* runLoomMigrations(); // loom: the rebuild writes Loom's sidecar tables` | T: keep (makes an upstream test pass on Loom) | Upstream's two lines, then Loom's line (Loom's lane after upstream's, as at boot). Not `runAllMigrations`: its reconciliation refuses this ledger (upstream rows 33 to 66, no Loom table). | no |

#### `apps/server/src/vcs/GitVcsDriverCore.ts` (5 hunks, 20 `loom:` lines)
Upstream: #56389 (pushes stopped by a pre-push hook say so; `prePush?.failedDetail()`), #56870 (branch-picker refs read with `for-each-ref --include-root-refs` on Git 2.45+, trace-tolerant), and the status rewrite (#57432 hash once, #59341 skip redundant index copies, #60956 use the repository's own `core.fsmonitor`, #59373 WSL drive indexes refreshed in the background). Loom: the foreign-home guard import, stderr in unclassified failure details (`65eed8aaafe`), Loom's private refs filtered from branch-picker change detection (`7724cd3930f`), and the guard on the index swap (pull 18, `a57dda2185f`, DL-3145).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @86 | 7/1c | #59373 `windowsMountFor` import | `foreignHomeGuard.loom.ts` import (with its two comment lines) and `filterLoomPrivateRefs` import | U | Loom's seven lines, then upstream's one. | no |
| 2 @2196 | 5/2c | #56389 `const detail = prePush?.failedDetail() ?? null;` and the `"push_hook_failed"` reason | `reason`, the two `// loom:` comment lines, `baseDetail`, `stderr` | D | Upstream's two lines; then Loom's two comment lines; `const baseDetail = options.fallbackErrorDetail ?? detail ?? gitFailureDetail(reason);`; Loom's `const stderr = …` line. Drop Loom's `const reason = classifyGitFailure(result.stderr);`. A pre-push failure is classified, so it keeps upstream's redacted detail. | reads |
| 3 @2210 | 1/1c | #56389 `detail: options.fallbackErrorDetail ?? detail ?? gitFailureDetail(reason),` | `detail: stderr.length > 0 ? \`${baseDetail} git stderr: ${stderr}\` : baseDetail, // loom:` | D | Loom's line (it reads hunk 2's `baseDetail`). | no |
| 4 @3515 | 2/22c | #56870: trace-tolerant failure check; `visibleRefs = includeRootRefs ? result.stdout : filterPrivateCheckpointRefs(…)` | `filterLoomPrivateRefs(filterPrivateCheckpointRefs(…))` | E | Upstream's twenty lines up to and including `}` after `return null;`, then `const visibleRefs = filterLoomPrivateRefs(includeRootRefs ? result.stdout : filterPrivateCheckpointRefs(result.stdout)); // loom` (format it). Drop Loom's `if (…) return null;`. Upstream's `--exclude` covers only its own checkpoint refs, so Loom's filter must apply on both branches. | reads |
| 5 @5499 | 11/93c | #59373, #57432, #59341, #60956: background drive refresh, `refreshOnNextRead`, the combined status read | base's `Effect.all([…])` tail with the guarded `saveIndexRefresh(cwd, path.resolve(cwd, indexPath))` | D (DL-3145, DL-4018) | Upstream's 93 lines only. Then the unmarked edit below puts the guard inside `saveIndexRefresh` (trial l.5079), so both of upstream's callers (l.5491 drive refresh, l.5540 status read) are covered. Gate 1 checks `grep -n 'refuseForeignHomeSideEffect("GitVcsDriver.saveIndexRefresh"' apps/server/src/vcs/GitVcsDriverCore.ts` prints one line, inside that function. | reads |

#### `apps/server/src/vcs/GitVcsDriver.ts` (2 hunks, 4 `loom:` lines)
Upstream #56786 (batch git checkpoint deletes) deletes refs with `update-ref --stdin -z` in batches of 4,096 and falls back to one `update-ref -d` per ref when a batch fails (a lock, an invalid ref), and #53260/#59340 moved the gitlink probe into a shared `hasGitlinks` helper (trial l.1221, identical to Loom's inline copy). Loom's version (`aa09f335f62`, fan-in lock contention) is one transaction retried with `GIT_LOCK_RETRY`, so a failure surfaces as a revert failure.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @47 | 3/1c | #56786 `quoteGitPatchPath, unquoteGitPatchPath` import | `// loom: git lock retry, batched remote status.`, `GIT_LOCK_RETRY` import, the old `quoteGitPatchPath` import | Superseded (follows hunk 2) | Upstream's line only. `GIT_LOCK_RETRY` has no other use in this file once hunk 2 takes upstream's; `gitLockRetry.ts` stays (`ReviewSnapshotService.ts` l.420 uses it). | no |
| 2 @3459 | 19/28c | #56786 batched delete with per-ref fallback; `hasGitlinks(input.cwd)` | one `update-ref --stdin` transaction with `.pipe(Effect.retry(GIT_LOCK_RETRY)); // loom: one atomic transaction` and an inline `hasGitlinks` | Superseded (DL-4019) | Upstream's 28 lines only. Also delete Loom's **unmarked** three-line comment directly above `deleteCheckpointRefs:` (trial l.3454 to 3456, "One atomic `--stdin` transaction: …"); upstream has none there. A convergence Carl does not see, with the Loom lines inside the conflict. Named trade (DL-4019): a ref still locked after the batch and its one per-ref retry now survives silently instead of being retried twice more and reported as a revert failure. Loom's side also duplicates upstream's `hasGitlinks` helper (trial l.1221) inline. | reads |

#### `apps/server/src/git/GitWorkflowService.ts` (1 hunk, 7 `loom:` lines)
Upstream #59373 (Git status in WSL on a repository cloned with Git for Windows) reads the local status with `fullStatCheck: true` inside `autoPullDefaultBranch`. Loom's side is pull 19's DL-3528 guard at the top of that body.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @544 | 4/4c | #59373 `statusDetailsLocal(cwd, { includeNumstat: false, fullStatCheck: true })` | the DL-3528 guard (comment, `if (…refuseForeignHomeSideEffect…)`, `return "foreign-home" as const;`), then base's status read | U | Loom's three guard lines, then upstream's four. Drop Loom's one-line `statusDetailsLocal` call. | reads |

#### `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` (5 hunks, 14 `loom:` lines)
Upstream #55886 moved this file off `Layer.mock` onto `makeTestWorkflowService(overrides)` (trial l.80), a full `GitWorkflowService` with every upstream member stubbed; #58044 dropped the `remoteStatusReusedDetails` and `beforeInvalidate` harness fields. Loom's service has three members upstream's does not (`resolveRemoteStatusRepository`, `remoteStatuses`, `refsGeneration`, `GitWorkflowService.ts` l.77 to 97), so `makeTestWorkflowService` must stub them (unmarked edit below). `VcsStatusBroadcaster.ts` itself merged silently (two small upstream commits, #58044 and #55533; Loom's 24 lines intact).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @168 | 3/0o | none (neighbour lines) | `refsGeneration?` and `repositoryBatch?` harness fields | U | Loom's three lines (used by hunk 2's overrides and by the `repositoryBatch: true` lines at trial l.591 and l.1468). | no |
| 2 @222 | 25/20c | #55886 `Layer.succeed(…, makeTestWorkflowService({ localStatus… }))` | `Layer.mock(…)` with Loom's three batch members, then base's `localStatus` | T, E | Upstream's twenty lines, with Loom's overrides inserted as the first entries of the `makeTestWorkflowService({` object: `// loom: the repository batch`, `resolveRemoteStatusRepository: () => Effect.succeed(state.repositoryBatch ? { gitCommonDir: "/repo/.git", repositoryCwd: "/repo" } : null),`, `remoteStatuses: (input, options) => Effect.forEach(input.entries, ({ cwd }) => remoteStatus({ cwd }, options)),`, `refsGeneration: () => Effect.sync(() => state.refsGeneration ?? 1),`. | no |
| 3 @326 | 25/50c | #55886 inline `remoteStatus`, `invalidate*`, `headPath` | base's tail with Loom's `remoteStatus,` shorthand and `beforeInvalidate` | T | Upstream's fifty lines only. Loom's shared `remoteStatus` helper above (trial l.188 to 205) stays for hunk 2's `remoteStatuses`; see unmarked edits for its one dead line. | no |
| 4 @916 | 19/22c | #55886 `makeTestWorkflowService({…})` for the auto-pull test | `Layer.mock` with `resolveRemoteStatusRepository: () => Effect.succeed(null)` | T | Upstream's 22 lines only (the null default now comes from `makeTestWorkflowService`). | no |
| 5 @2173 | 17/25c | #55886 the same for the interrupt test | `Layer.mock` with the same null member | T | Upstream's 25 lines only. | no |

Outside the hunks, Loom's three repository-batch tests (trial l.1183 to 1360: "polls all subscribed worktrees from one repository batch", "keeps turn-completion local refreshes off the repo batch cadence", "a fetch that moves refs moves the repository batch's refs revision") still use `Layer.mock`. #727 deletes them; S2a deletes the same three if #727 has not landed (named drop: with `GitVcsDriverCore.test.ts` below, the repository batch, DL-1614, is left with no test of its own).

#### `apps/server/src/keybindings.ts` (1 hunk, 1 `loom:` line)
Upstream #59119 (Ctrl+Tab cycles threads in sidebar order) replaced a `thread.recent.next` desktop default from #36480 with `thread.next`, and restructured the late defaults as `{ id, match, add?, replaceWith? }`; #57904 and #57905 write back the file's raw entries (`runtimeConfig.entries`) so extra fields a user added survive. Loom #665 sorts persisted defaults into `DEFAULT_KEYBINDINGS` order with custom rules after them (R106, DL-2670).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @616 | 20/11c | #59119, #57905 `replacements`, raw-entry `updatedConfig`, write when anything was added or replaced | #665 `defaultOrder`, `rank`, sorted `nextConfig`, write when the order changed (on pull 19's field names) | D, E (DL-4020) | Loom's two comment lines; upstream's `const replacements = matchedDefaults.filter(…);` (its three lines); Loom's `defaultOrder` and `rank`; upstream's `// With no issues every entry decoded…` comment; then `const nextConfig = [...defaultsToAppend.map((rule) => ({ rule, raw: rule as unknown })), ...customConfig.map((entry, index) => { const replaceWith = replacements.find((late) => isSameKeybindingRule(entry, late.match))?.replaceWith; return replaceWith ? { rule: replaceWith, raw: replaceWith as unknown } : { rule: entry, raw: runtimeConfig.entries[index] }; })].toSorted((left, right) => rank(left.rule) - rank(right.rule));` and `if (nextConfig.some(({ rule }, index) => rule !== customConfig[index])) {` / `yield* writeConfigAtomically(nextConfig.map(({ raw }) => raw));`; the shared `}` closes it (format it). Drop Loom's `appendedReplacements` and `updatedConfig` (old field names) and upstream's `if (defaultsToAppend.length > 0 \|\| replacements.length > 0) {` (Loom's condition covers it). Upstream's alone loses #665; Loom's alone does not compile, and a rename-only fix drops the raw-entry write. | reads |

#### `apps/server/src/keybindings.test.ts` (1 hunk, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @315 | 42/35c | #59119 "moves the saved Ctrl+Tab defaults to sidebar order only once" | #665 "orders persisted defaults like a fresh install and keeps custom rules last" | T (as #727) | Upstream's 35 lines only. Named drop: the only test of #665's order. Upstream's test passes under Loom's sort by reading (upsert appends, the sort is stable, and both custom rules rank last), not run. | no |

#### `apps/server/src/background/KeepAwake.ts` (2 hunks, 4 `loom:` lines)
Upstream #56144 (native Windows keep-awake) wraps the subprocess hold as `holdSubprocess` and a new `holdOnce` that tries the Windows API first; #55152 split `pendingBackgroundWork` out of `hasActiveWork`. Upstream still retries a refused inhibitor forever (back-off capped at ten minutes, a warning each time); Loom #668 (`af7aeac79df`) latches off after a polkit refusal, which is what the cockpit's systemd user service gets. Not superseded, so the union below. Converging (drop the latch, turn "Keep awake while agents work" off on the cockpit) would remove a behaviour, so it is a `follow-ups.md` row ("Carl's call"), not merge work.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @162 | 41/2c | #55152 `// Background work …` and `const pendingBackgroundWork = (sql) => sql\`` | `POLICY_REFUSAL`, `isPolicyRefusal`, `holdUnlessRefused` (33 lines with the trailing blank), then base's eight-line head of `hasActiveWork` | U | Loom's first 33 lines (trial l.163 to 195), then upstream's two. Drop Loom's last eight (l.196 to 203: base's `hasActiveWork` head, which upstream moved below `pendingBackgroundWork`). | no |
| 2 @387 | 1/11c | #56144 `const holdOnce = Effect.gen(…)` (Windows first, then `holdSubprocess`) and `const hold = holdOnce.pipe(retryWithBackoff(…), Effect.ignore);` | `const hold = yield* holdUnlessRefused(holdOnce); // loom: a policy refusal is not retried` | D | Upstream's seven `holdOnce` lines, then Loom's line. Drop upstream's four-line `const hold = …`. | reads |

#### `apps/server/src/background/KeepAwake.test.ts` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @66 | 30/42c | #56144 `describe("holdWindowsSleepInhibitorNative")` | #668's `describe("KeepAwake.holdUnlessRefused")` | T (as #727) | Upstream's 42 lines only. Named drop: the only test of the polkit latch. If #727 has landed, this hunk is gone and the file is already in this state; if not, also take #727's two `KeepAwake.ts` lines (unmarked edits). | no |

#### `apps/server/src/assets/AssetAccess.ts` (1 hunk, 9 `loom:` lines)
Upstream #55894 reads image dimensions from the open file (`readImageDimensionsFromHeader`, `readImageDimensionsFromOpenFile`); `readMediaFileHeader` is no longer exported from `MediaFile.ts` (trial l.115). Loom's `readFileRevision` versions image and PDF previews by file changes (used at trial l.628).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @67 | 2/2c | #55894 the two dimension readers | `readFileRevision, // loom: non-HTML preview revision`, `readMediaFileHeader` | U | Loom's `readFileRevision` line, then upstream's two. Drop `readMediaFileHeader` (not exported; TS2459). | no |

#### `apps/server/src/assets/AssetAccess.test.ts` (3 hunks, 7 `loom:` lines)
Upstream #55924 replaced the mocked orchestrator with a real one seeded through `layerOrchestrator` (trial l.154 to 211). Loom's mock answered a third item, `storedScreenshotItem`, for Loom's test "serves a tool image whose bytes ingest stored as an attachment file" (trial l.290, kept by #727).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @217 | 12/1c | #55924 `layerNoRepositoryIdentities` | `Layer.mock(Orchestrator.OrchestratorV2)({ getTurnItem … storedScreenshotItem … })` | T, E | Upstream's line only; the stored item is seeded instead (unmarked edit below). | no |
| 2 @904 | 18/19c | #55924 "versions media by file changes rather than by re-signing" (media only) | Loom's `it.effect.each(["media-file", "workspace-file"])` head | T (as #727) | Upstream's 19 lines. Named drop: the PDF and image preview case of the file revision (#727 makes the same cut). | no |
| 3 @950 | 12/12c | #55924 the same test's tail (`fs.utimes`) | Loom's tail (`NodeFSP.utimes`, `path.extname`) | T | Upstream's twelve lines. | no |

#### `apps/server/src/project/ThreadWorkspaceService.ts` (1 hunk, 2 `loom:` lines)
Upstream #59996 (side chats stay in their original project) refuses moving a side chat to another project. Loom (`d0a5a408206`, C2/DL-3252) refuses moving a workstream root that has sub-threads.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @215 | 10/2c | #59996 side-chat refusal | the sub-thread refusal | U | Upstream's two lines and a closing `}`, then Loom's ten; the shared `}` closes Loom's. Upstream's first: it needs no database read. | reads |

#### `apps/server/src/project/ProjectSetupScriptRunner.test.ts` (1 hunk, 1 `loom:` line)
Upstream #55781 rebuilt the harness on real services; the runner is now built with `layerNode` (`NodeServices.layer` and `NodeCrypto.layer`, trial l.293). Git aligned Loom's old runner block with upstream's `TerminalManager.makeWithOptions` provision.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @152 | 8/3c | #55781 `Layer.succeedContext(nodeContext)`, `ProcessRunner.layer`, `SpawnExecutableResolution` | base's runner layers plus `NodeServices.layer, // loom: the runner's breadcrumb (DL-73) acquires FileSystem/Path` | Superseded | Upstream's three lines. The breadcrumb's `FileSystem`/`Path` come from `layerNode` at l.293. | no |

#### `apps/server/src/pullRequest/PullRequestWatchService.test.ts` (3 hunks, 4 `loom:` lines)
Upstream #55751 runs this suite on a real orchestrator (`observedOrchestrator`, trial l.183) and a real pull request service harness. Loom's test "lets a Loom child watch its own pull request" (trial l.469, DL-471's only test, R31) needs the thread shell's `workstream` field, which its old mock spread in.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @7 | 1/6c | #55751 contract imports | `type LoomThreadShellFields, // loom: DL-471` | U | Upstream's six lines, then Loom's. | no |
| 2 @136 | 8/0o | #55751 deleted `holdProject` and `holdReadsUntil` | `workstream?` option, then base's two hold options | T | Loom's first line (`readonly workstream?: …`) only; the other seven are base lines upstream deleted with the mocked service. | no |
| 3 @219 | 54/2c | #55751 `observedOrchestrator`, `prHarness.layer` | base's `Layer.mock` orchestrator (with Loom's `workstream` spread) and pull request service | T, E | Upstream's two lines. The `workstream` spread moves into `observedOrchestrator` (unmarked edit below). | no |

#### Tests that follow #727

If #727 has landed, these five hunks do not exist (the files already hold #727's end state, which these resolutions reproduce).

| File | Hunk | Shape | Upstream PR | Loom side | Resolution |
| --- | --- | --- | --- | --- | --- |
| `apps/server/src/terminal/Manager.test.ts` | 1 @1403 | 61/3c | #55472 `nativeWindowsHost` | "runs no process-table query for a running shell until something subscribes" | Upstream's three lines. Named drop: the only test of Loom's subprocess-sweep latch (`Manager.ts` l.4027 and l.4353, intact). |
| `apps/server/src/vcs/GitVcsDriverCore.test.ts` | 1 @7258 | 161/20c | #59239 "distinguishes actual branches named like Git's porcelain markers" | five repository-batch driver tests (DL-1614) | Upstream's twenty lines. Named drop (see the broadcaster note). |
| `apps/server/src/workspace/WorkspaceEntries.test.ts` | 1 @9 | 1/1c | #55886 the same `TestClock` import | the import with `// loom: the locateFiles refresh case` | Upstream's line. Loom's `locateFiles` cases (l.979 on) are #727's to delete. |
| `apps/server/src/workspace/WorkspaceFileSystem.test.ts` | 1 @1 | 4/0o | #55886 deleted the file's `node:fs/promises` use | header comment, suppression, `NodeFSP` import, blank | Drop all four (`NodeFSP` has no other use in the trial file). |
| `apps/server/stories/sender-note.loom.story.ts` | AU | | #55708 lifted `stories/` to the server root | DL-2074's re-homed story (pull 19 DL-3673) | Drop, named (Rule T, DL-4047; #727 deletes it): the S1 lead, closing, runs `git rm` on it. S2a writes it back once with `import { Story, Thread } from "../testkit/story/Story.ts";`, runs it as a one-off proof of `restartSteerPrompt.ts`'s pi sender-note skip (conflicted again this pull, B.3), and deletes it (recipe in B.3's row for the file). |

#### Benchmarks

| File | Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `apps/server/benchmarks/transferBudgetV2.integration.test.ts` | 1 @71 | 4/1c | #55924 `ProviderReplayHarness` import | four Loom imports | U | Loom's four, then upstream's. | no |
| same | 2 @255 | 14/5c | #55924 `).pipe(Layer.provideMerge(layerDb), Layer.provideMerge(…NodeServices…)); };` | base's provide chain plus the Loom service block (`// loom: ws goal surface`) | E, DL-4046 | Upstream's five lines, with Loom's block as the first argument of `.pipe(`: `// loom: ws goal surface; cache touches ride the same tail`, `Layer.provideMerge(Layer.mergeAll(LoomGoalBroadcast.layer, LoomCacheBroadcast.layer, LoomStore.layer, <consult>)),`, with `<consult>` written without `Layer.mock` (DL-4046; `s2-lint-conformance.md` step 4's order): `Layer.succeed(LoomThreadConsult, LoomThreadConsult.of({ ask: …, cancel: () => Effect.succeed(false), subscribeLive: Effect.succeed(Stream.empty) }))`, `ask` failing with the service's own `LoomConsultError`. `layerDb` below it provides `LoomStore`'s SQL. Drop base's `ProjectStore`, mocked `ProjectService`, `layerEnrichment`, `layerPersistence` lines. | no |
| `apps/server/benchmarks/wireTransferBenchmark.integration.test.ts` | 1 @946 | 471/23c | #55924 `makeWireBenchmarkServicesLayer({…})` (`WireTransferBenchmarkLayers.integration.ts`) | base's inline layers plus Loom's stubs (trial l.1292 to 1307) and `resolveRemoteStatusRepository: () => Effect.succeed(null)` (l.1077) | E | Upstream's 23 lines. Loom's stubs and member move to the new layers file (unmarked edit below); then delete the nine Loom imports at l.103 to 111 of the test file (unused). `loom: false` at l.190 stays. | no |

### Silently merged files in this zone Gate 2 should read

- `apps/server/src/persistence/Sqlite.test.ts`: Loom's gate test (l.159) and the fork-ledger cases (l.101 to 130) merged beside upstream's move off worker mocks (#55924). The l.159 test fails if the Sqlite row is resolved to upstream's side.
- `apps/server/src/persistence/Migrations.ts`: byte-identical to upstream's at `$U` (`cmp`). Migrations now load lazily (#57461) and run one transaction each (#57965); upstream's "migrations started/finished" log lines and the desktop's progress count only upstream's lane, so Loom's lane runs after the "finished" line. Harmless for a quick Loom migration; a slow one would look like a hang to the desktop's readiness wait.
- `apps/server/src/vcs/VcsStatusBroadcaster.ts` (24 `loom:` lines intact): #58044 caches the compact local status per snapshot object in a `WeakMap`; Loom's batch builds new remote objects and never mutates a local snapshot, so it holds.
- `apps/server/src/storageCleanup.ts` (19 upstream commits): no new write path; the worktree, admin-dir and checkpoint-ref removals are base's, on the same guarded paths pull 19 read. Loom's exported `storageCleanupActivityAt` (l.253) is intact.
- `apps/server/src/workspace/restoreMissingWorktree.ts`: Loom's disk-floor check (l.424) is still on the only re-creation branch after #58922.
- `apps/server/src/project/ProjectSetupScriptRunner.ts` (21 `loom:` lines): #59602 passes `expectedPid` to `closeIdle`, next to Loom's breadcrumb (l.775); the breadcrumb's write is unchanged.
- `apps/server/src/pullRequest/PullRequestWatchService.ts`: DL-471's line (l.161) intact after #59534.
- `apps/server/src/checkpointing/CheckpointStore.ts` (B.3's conflicted file): upstream's new `prepareProjectCheckpoint` (#57169, called from `ws.ts` l.3440 while a user composes) has no foreign-home guard. It creates `<git common dir>/t3-checkpoint-prep-*/` (a scratch `index` and an empty `worktree` folder) inside the project's repository, runs `read-tree` into that index and removes the folder when it finishes; a server killed mid-prepare leaves the folder behind in that repository. On a dev server seeded from the cockpit that repository is Carl's live checkout, so the S1 core lane adds one `refuseForeignHomeCwd("CheckpointStore.prepareProjectCheckpoint", cwd)` line, as B.3 states (DL-4054); its failure is swallowed by the function's own `Effect.ignore`.

### Unmarked files S1 must edit

All the platform lane's.
- `apps/server/src/vcs/GitVcsDriverCore.ts`, first line of `saveIndexRefresh`'s generator (trial l.5086, before `const nowSec`): `if (yield* refuseForeignHomeSideEffect("GitVcsDriver.saveIndexRefresh", cwd)) return false; // loom: the index swap writes into another home's checkout (DL-3145)`. `false` reports "refreshed, not reused", so neither caller schedules another refresh.
- `apps/server/src/vcs/GitVcsDriver.ts` l.3454 to 3456: delete Loom's unmarked comment above `deleteCheckpointRefs:` (hunk 2's row).
- `apps/server/src/vcs/VcsStatusBroadcaster.test.ts`: in `makeTestWorkflowService` (l.80 to 125), before `...overrides,`: `// loom: the repository batch (DL-1614)`, `resolveRemoteStatusRepository: () => Effect.succeed(null),`, `remoteStatuses: () => unimplemented("remoteStatuses"),`, `refsGeneration: () => Effect.succeed(1),`. In Loom's `remoteStatus` helper, delete l.199 (`state.remoteStatusReusedDetails?.push(…)`; the field left the state type with #58044).
- `apps/server/src/pullRequest/PullRequestWatchService.test.ts`, `observedOrchestrator` (l.183 to 189): add `getThreadShell: (id) => engine.getThreadShell(id).pipe(Effect.map((shell) => shell === null \|\| options.workstream === undefined ? shell : { ...shell, workstream: options.workstream })), // loom: DL-471`.
- `apps/server/src/assets/AssetAccess.test.ts`, `layerOrchestrator`'s `events` (l.169 to 192): a third `turn-item.updated` event for `storedScreenshotItem` (`id: EventId.make("event:tool-screenshot-stored")`, its `threadId` and `startedAt`, `payload: storedScreenshotItem`), with `// loom: ingest stores tool image bytes as an attachment file`.
- `apps/server/testkit/ProviderReplayHarness.ts` l.22 (merged silently, moved by #55708): the Loom import's specifier `"../../environment/ServerEnvironment.ts"` becomes `"../src/environment/ServerEnvironment.ts"` (keep its `// loom:`).
- `apps/server/benchmarks/WireTransferBenchmarkLayers.integration.ts`: in `stageGitAndEnrichment`'s `GitWorkflowService.of({ ...base,` (l.513) add `resolveRemoteStatusRepository: () => Effect.succeed(null), // loom: no repository batch`; in the final `Layer.mergeAll(` (l.777) add Loom's stub block from the test file (the `// loom: Ws.layer serves Loom's methods too…` comment, `LoomStoreV2`, `LoomGoalBroadcast`, `LoomThreadConsult`, `LoomCacheBroadcast`, `ProviderHealthRegistry`, `LoomDeploy`, `LoomUsageLedger`, `ReviewAuthorship`, `ReviewSnapshotService`) and its nine imports, each `// loom:`. The file is outside the mock ban's file pattern (`.integration.ts`, not `.test.ts`), so the five `Layer.mock` stubs move as they are; a single Loom-only layer of the real ws services would replace them and the same stubs in `ws.test.ts`, an option S0 raised and no session's task this pull (S0's evidence: `.artifacts/pull20-measure/findings/lint.md` §2.2.1).
- `apps/server/src/background/KeepAwake.ts`, only if #727 has not landed: #727's two edits (drop `export` and the `// loom: exported for KeepAwake.test.ts.` line on `KeepAwakeInhibitorExited`, l.152 to 153; drop `export` on `holdUnlessRefused`), since the test that imported them is dropped.

### Left for the integration tracks (S2a)
- Run `vp test run apps/server/src/persistence/Sqlite.test.ts apps/server/src/persistence/DatabaseMaintenance.test.ts apps/server/src/persistence/Migrations/066_RepairClientSettlementTimestamps.test.ts apps/server/src/vcs/VcsStatusBroadcaster.test.ts apps/server/src/vcs/GitVcsDriverCore.test.ts apps/server/src/vcs/GitVcsDriver.test.ts apps/server/src/keybindings.test.ts apps/server/src/background/KeepAwake.test.ts apps/server/src/assets/AssetAccess.test.ts apps/server/src/pullRequest/PullRequestWatchService.test.ts apps/server/src/project/ProjectSetupScriptRunner.test.ts apps/server/src/terminal/Manager.test.ts apps/server/src/workspace/WorkspaceFileSystem.test.ts apps/server/src/workspace/WorkspaceEntries.test.ts apps/server/benchmarks/transferBudgetV2.integration.test.ts apps/server/benchmarks/wireTransferBenchmark.integration.test.ts`. The two benchmarks run in the default suite.
- If #727 has not landed: delete the Loom cases #727 deletes in this zone's files outside the hunks (the three broadcaster batch tests, `WorkspaceEntries.test.ts`'s `locateFiles` block, `WorkspaceFileSystem.test.ts`'s Loom blocks, `keybindings.test.ts`'s two other Loom cases), and re-point or delete the Loom-only tests whose imports moved: `apps/server/src/persistence/ToolOutputImageReclaim.loom.test.ts` imports `../orchestration-v2/testkit/ProjectionReplay.ts`, now `../../testkit/ProjectionReplay.ts` (#55708; #727 deletes the file). #727 also deletes `GitWorkflowService.loom.test.ts` (pull 19's only test of the foreign-home auto-pull refusal) and `restoreMissingWorktree.loom.test.ts`: named drops.
- Mock ban (DL-4046): after S1 no `Layer.mock` is left on a Loom line in this zone's test files (the broadcaster's hunks re-point onto `makeTestWorkflowService`, `transferBudgetV2`'s is rewritten, and Loom's three broadcaster batch tests outside the hunks are deleted with #727 or by S2a as above).
- Types: `vp run check apps/server`.
