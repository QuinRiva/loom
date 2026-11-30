## Appendix B.5: VCS, projects, workspace and dev tooling (11 files, 21 hunks, 101 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

Pull 16's rulings for these files hold and are not re-opened: Loom's per-repository batched git status (DL-1614, DL-2102), upstream's primary-remote default-branch cache in place of Loom's (DL-2101: the trial has exactly one `defaultBranchCache` and `STATUS_DEFAULT_BRANCH_CACHE_TTL` is defined), the foreign-home guard on checkpoints and worktrees (DL-2105), the dev-instance home (DL-2108) and `task_folders` as per-instance (DL-2106). Loom PR #627's stacked-branch base (`resolveUpstreamBase` and its two call sites in `findBaseBranchForNoUpstream`, trial `GitVcsDriverCore.ts` 2756 to 2828) merged silently and is intact.

### Paths in this zone
- `apps/server/scripts/migrate-dev-db.ts` · 4 hunks · 23 `loom:` lines · [9/1c·L2] [6/70c] [3/5c·L1] [1/1c]
- `apps/server/src/checkpointing/CheckpointStore.ts` · 1 hunk · 8 `loom:` lines · [1/1A·L1]
- `apps/server/src/project/ProjectSetupScriptRunner.ts` · 1 hunk · 13 `loom:` lines · [2/1c·L2]
- `apps/server/src/project/RepositoryIdentityResolver.test.ts` · 1 hunk · 2 `loom:` lines · [23/28c]
- `apps/server/src/vcs/GitVcsDriver.ts` · 2 hunks · 3 `loom:` lines · [7/12c] [4/67c·L1]
- `apps/server/src/vcs/GitVcsDriverCore.ts` · 3 hunks · 16 `loom:` lines · [205/326c·L4] [10/23c·L1] [2/2c]
- `apps/server/src/vcs/VcsStatusBroadcaster.ts` · 2 hunks · 16 `loom:` lines · [18/1c·L1] [0/84B]
- `apps/server/src/workspace/WorkspaceEntries.ts` · 1 hunk · 3 `loom:` lines · [5/1c·L1]
- `apps/server/src/workspace/WorkspaceSearchIndex.ts` · 1 hunk · 5 `loom:` lines · [8/1c·L1]
- `packages/shared/src/DrainableWorker.test.ts` · 1 hunk · 2 `loom:` lines · [222/20c·L2]
- `scripts/dev-runner.test.ts` · 4 hunks · 10 `loom:` lines · [1/3c] [1/1c] [1/3c] [2/2c]

### Per-hunk doctrine

#### `apps/server/src/vcs/GitVcsDriver.ts` (2 hunks, 3 `loom:` lines)
Upstream #43027 ("skip local status refreshes for unrelated Git ref changes") renamed the driver's `readLocalStatusRefSnapshot` to `readStatusRefreshRefs` (the core's function is now `readBranchPickerRefs`, same body plus a truncated-output check) and added `readStatusPoll`. #41697, #42555 and #42634 publish Git LFS objects from a capture's private storage; #42476 lets a capture reuse a per-thread index.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @439 | 7/12c | #43027 `readStatusRefreshRefs`, `readStatusPoll` | `statusDetailsRemoteBatch` (the repository batch, DL-1614), then base text: the `readLocalStatusRefSnapshot` member and two doc lines | U + E | Loom's four `statusDetailsRemoteBatch` lines, then upstream's twelve lines whole. Drop Loom's `/** Refs, HEAD and shallow boundaries… */`, `readonly readLocalStatusRefSnapshot…` and `/** Includes worktree paths…` lines: they are base text upstream renamed, not Loom's. The rename reaches three silent call sites (see `VcsStatusBroadcaster.ts` below and §S2). | reads |
| 2 @1364 | 4/67c | #41697/#42555/#42634 LFS publish block | 4-line comment: capture runs against a private index, never `.git/index` | U | Upstream's block first, then Loom's comment directly above `const commitEnv`, where it still describes `GIT_INDEX_FILE: tempIndexPath`. Since #42476 that index may be seeded from a kept per-thread copy, but it is still never `.git/index`, so the comment stays true. | no |

#### `apps/server/src/vcs/GitVcsDriverCore.ts` (3 hunks, 16 `loom:` lines)
Upstream #43027 adds `readStatusInputs` and `readStatusPoll` (a narrow "input stamp" so an idle poll re-reads local status only when the refs that feed it move) at the spot where Loom's batch function sits. #31293 refuses worktrees from an ancestor repository.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3218 | 205/326c | #43027 `readStatusInputs`, `readStatusPoll` | `readStatusDetailsRemoteBatch`, the whole repository batch (DL-1614, DL-2235's `hasPrimaryRemote`) | U | Both, whole: Loom's 205 lines then upstream's 326 (two independent `const` declarations inside `makeGitVcsDriverCore`). Every helper Loom's batch calls is still defined in the merged file: `executeGitWithStableDiagnostics`, `isNonRepositoryGitStderr`, `isMissingGitCwdError`, `listRemoteNames`, `parseRemoteRefWithRemoteNames`, `statusRemoteRefreshCache`/`StatusRemoteRefreshCacheKey`, the single `defaultBranchCache` (keyed by `gitCommonDir`), `aheadCountCache`, `parseUpstreamTrack`, `NON_REPOSITORY_REMOTE_STATUS_DETAILS`. Nothing to rename. | reads |
| 2 @6916 | 10/23c | #31293 refuse a worktree from an untracked subfolder of an ancestor repository | `createWorktree` refuses a foreign home's checkout (foreign-home guard) | U | Loom's block first, **closed with its own `});` and `}`**, then upstream's `const prefix = …` block, which uses the shared `});` and `}` after the markers. Loom's refusal comes first so no git command runs in a repository this home does not own. | reads |
| 3 @8209 | 2/2c | #43027 service members | `statusDetailsRemoteBatch`, `readLocalStatusRefSnapshot` | U + E | `statusDetailsRemoteBatch,` then upstream's `readStatusPoll,` and `readStatusRefreshRefs: readBranchPickerRefs,`. Drop `readLocalStatusRefSnapshot,`: no such function exists in the merged file. | no |

Silently merged in this file: all 16 `loom:` lines survive. One thing to know and leave: Loom's batch reads a branch's recorded base only from `branch.<b>.gh-merge-base` (upstream's legacy key, trial 3320 to 3342), while upstream has written `t3-merge-base` and `t3-merge-base-ref` since before pull 16. That predates this pull (§S5 follow-ups).

#### `apps/server/src/vcs/VcsStatusBroadcaster.ts` (2 hunks, 16 `loom:` lines)
#43027 changed `readRemoteStatus` to return `{ remote, inputStamp, refreshedLocal }` and moved the per-folder poller onto the input stamp. #42365, #44815, #44994 and #41309 (terminal commits, soft resets and reconnect bursts refresh status) merged silently.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1044 | 18/1c | #43027 destructures `readRemoteStatus` | In `refreshRemoteAndLocalTotals`, a cwd with a repository poller reads through its batch (DL-1614, pull 16's hunk 5) | U + E | Loom's first seventeen lines with `workflow.readLocalStatusRefSnapshot(cwd)` written `workflow.readStatusRefreshRefs(cwd)`, then upstream's `const { remote: remoteRead } = yield* readRemoteStatus(cwd, { refreshUpstream });` in place of Loom's last line (`const remoteRead = yield* readRemoteStatus(…)` no longer type-checks). | reads |
| 2 @1157 | 0/84B | #43027 edits the per-folder `makeRemoteRefreshLoop` | none: Loom replaced it with the repository loop | B (duplicate declaration) | **Drop upstream's side**, as pull 16 did (DL-2102 hunk 7). It is a second `makeRemoteRefreshLoop`; `retainRemotePoller` calls Loom's (trial 907). With it goes the only caller that passes `inputsAtLocalRead`, so `readStatusPoll` is unused on Loom's poller path (§S5 follow-ups). | reads |

Unmarked edit S1 must make in this file: trial line 868, inside Loom's `refreshRepositoryRemoteStatus` (already under a `// loom:` comment), change `workflow.readLocalStatusRefSnapshot(entry.cwd)` to `workflow.readStatusRefreshRefs(entry.cwd)`. `GitWorkflowService` (merged silently) now exposes only the new name.

#### `apps/server/src/checkpointing/CheckpointStore.ts` (1 hunk, 8 `loom:` lines)
#43745 documents `captureCheckpoint`'s return value on the line where Loom documents its index isolation.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @96 | 1/1A | #43745 one-line JSDoc on `captureCheckpoint` | one-line JSDoc: capture cannot touch the real index (`docs/architecture/checkpoint-git-isolation.md`) | U | One JSDoc block, not two (only the last of two adjacent blocks attaches): `/**`, upstream's sentence, Loom's `loom:` sentence as written, `*/`. | no |

The four `refuseForeignHomeCwd` guards (capture, head capture, restore, delete) merged silently and are intact.

#### `apps/server/src/project/ProjectSetupScriptRunner.ts` (1 hunk, 13 `loom:` lines)
#44351 and #45827 (a successful setup or settle script's terminal closes) made upstream import `Fiber` itself. #30773 runs setup scripts when a removed worktree is restored; Loom's foreign-home refusal and readiness breadcrumb (`t3code-setup-state.json`) sit on the shared run path and cover it.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @16 | 2/1c | #44351/#45827 `Fiber` import | `Fiber` and `FileSystem` imports, both marked `breadcrumb` | U, part Superseded | Upstream's `import * as Fiber from "effect/Fiber";`, then Loom's `import * as FileSystem from "effect/FileSystem"; // loom: breadcrumb`. Loom's marker on the `Fiber` line goes because upstream now carries that import; the file's `loom:` count drops from 13 to 12 (name it in the DL row). | no |

#### `apps/server/src/workspace/WorkspaceEntries.ts` and `WorkspaceSearchIndex.ts` (1 hunk each, 3 and 5 `loom:` lines)
#43969 limits rescans after agent turns with a `"passive"` refresh mode.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `WorkspaceEntries.ts` 1 @119 | 5/1c | #43969 `refresh(cwd, mode?: "passive")` | `locateFiles` for chat file chips | U | Upstream's `refresh` line, then Loom's four `locateFiles` lines with their comment. | no |
| `WorkspaceSearchIndex.ts` 1 @155 | 8/1c | #43969 `refresh(mode?: "passive")` | `locateFiles` | U | Upstream's `refresh` line, then Loom's seven lines. The implementations merged silently (trial 1317 and 1569); DL-2109's synchronous `finder.glob` wrap is unchanged. | no |

#### `apps/server/scripts/migrate-dev-db.ts` (4 hunks, 23 `loom:` lines)
#41280 adds `--drop-resumable` (`dropResumableFamilies`, used by upstream's new `scripts/metrics/server/server-metrics.ts` on a copied database), factors `resumableThreadIds` out of `pruneSnapshot`, and turns the recovery-kind list into a record that fails typecheck when a kind is missing. #44369 provides `NodeCrypto.layerDigest` at the entry point (merged silently).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @23 | 9/1c | #41280 `import * as HostProcess` | `threadSearchIndex.loom.ts` and `threadTreeSlice.loom.ts` imports | U minus a duplicate | Loom's nine lines; drop upstream's line. Loom already imports `HostProcess` at trial line 9 (`// loom: $T3CODE_HOME default`), so taking upstream's would declare it twice. | no |
| 2 @136 | 6/70c | #41280 re-adds `ServerRuntimeState`, `decodeServerRuntimeState`, `isProcessAlive`, `ensureNotInUse`; adds the six-kind `RECOVERY_KIND_SET` | base's four-kind `RECOVERY_KINDS` (no Loom change; it conflicts because Loom moved `ensureNotInUse` out of this file) | Take upstream, minus a duplicate | Take only upstream's `// Every kind startup recovery resumes…` comment, `RECOVERY_KIND_SET` and `RECOVERY_KINDS`. Drop upstream's four helpers from `const ServerRuntimeState` through the closing `});` of `ensureNotInUse`: Loom's copies live in `threadTreeSlice.loom.ts` (imported at hunk 1, raising `ThreadTreeServerRunningError`, which `migrate-dev-db.test.ts:621` asserts), and the `MigrateDevDb*Error` classes upstream's copies construct are not defined in the merged file. Drop Loom's four-kind list. Effect: Loom's dev seed now also leaves out threads with pending restart continuations and unread steers, which its four-kind list missed. | reads |
| 3 @334 | 3/5c | #41280 renames `pruneSnapshot`'s head to `export const resumableThreadIds` | Loom renamed the same head to `selectKeptSlice` | D | Git paired the two renamed headers. Take upstream's side here (the doc comment and `export const resumableThreadIds = Effect.fn("resumableDevDbThreadIds")(function* () {`); the body below the markers is upstream's. **Then** at trial line 466 replace `const pruneSnapshot = Effect.fn("pruneDevDbSnapshot")(function* (input: RunMigrateDevDbInput) {` with Loom's two `// loom: reads unqualified table names…` comment lines and `const selectKeptSlice = Effect.fn("selectDevDbKeptSlice")(function* (input: RunMigrateDevDbInput) {`. That function's body is Loom's selection, already merged with upstream's `resumableThreadIds()` call. Without this the file declares `pruneSnapshot` twice (466 and 531) and `selectKeptSlice`, called at 282 and 538, is undefined. | reads |
| 4 @835 | 1/1c | #41280 `dropResumable` flag | `root` flag (`--root`) | U | `({ projects, threadsPerProject, baseDir, source, root, dropResumable }) =>` | no |

Unmarked edit S1 must make in this file: `dropResumableFamilies` refuses only `~/.t3/userdata/statev2.sqlite` (trial 401: `options.sharedHome ?? path.join(NodeOS.homedir(), ".t3")`). On the cockpit the live database is `$T3CODE_HOME` (`~/.t3/cockpit`), and the rest of this file already follows Loom's rule (trial 649 to 653). Change line 401's default to `(yield* HostProcess.Environment).T3CODE_HOME || path.join(NodeOS.homedir(), ".t3")`, marked `// loom: $T3CODE_HOME is the live home`. Upstream's tests pass `sharedHome` explicitly, so they are unaffected. `--drop-resumable` deletes rows in place; today only upstream's metrics script calls it, on a copy, but without the change it would not refuse the cockpit's live database.

#### `scripts/dev-runner.test.ts` (4 hunks, 10 `loom:` lines)
#43582 takes a lock in the dev home's state directory so a second runner on the same home stops; its tests moved every home into a temporary worktree and scope each run. #43585 and #45075 change port scanning. `scripts/dev-runner.ts` merged silently with all 17 `loom` lines; the lock lands in `<T3CODE_HOME>/userdata`, which for Loom is the port-scoped `<base>/dev-instances/<port>`, so each instance locks its own home.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @10 | 1/3c | #43582/#45075 imports | `assert, describe, it` | T | Upstream's three lines (`afterAll`, `ByteSize`, `Cause` are used by upstream's tests). | no |
| 2 @1022 | 1/1c | homes now under the temp worktree `root` | expects the port-scoped home (DL-1500) | T | `assert.equal(home, devInstance(path.join(path.resolve(root), "explicit-home")));` | no |
| 3 @1084 | 1/3c | `Environment, {}` plus `Effect.scoped` (each run releases the lock) | `Environment, environment` (the ambient `T3CODE_HOME` seed case) | T | `Effect.provideService(HostProcess.Environment, environment),`, then upstream's comment and `Effect.scoped,`. | no |
| 4 @1144 | 2/2c | ambient home under `root`, `.pipe(Effect.scoped)` | expects the port-scoped home | T | `assert.equal(home, devInstance(path.resolve(ambientHome)));` then `}).pipe(Effect.scoped),` | no |

#### The two other test files

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `RepositoryIdentityResolver.test.ts` 1 @251 | 23/28c | #41756 a login embedded in a remote URL stays out of the identity | memoised top-level lookup test | T | Both: Loom's test, then upstream's. The resolver still runs `rev-parse --show-toplevel` through `ProcessRunner` (trial `RepositoryIdentityResolver.ts:277`) and `make({ cacheCapacity })` exists, so Loom's test compiles. | no |
| `DrainableWorker.test.ts` 1 @130 | 222/20c | #43520 each item runs in its own trace | two bounded-capacity tests, then the whole `describe("makeCoalescingWorker")` block | T | Upstream's test belongs inside `describe("makeDrainableWorker")`. Read `:2:` and `:3:`: Loom's two capacity tests, then upstream's trace test, then the `});` closing `makeDrainableWorker`'s describe, then Loom's `// loom: coalescing trigger worker…` describe whole. Do not resolve line by line: the shared closing lines after the markers close the last coalescing test. | no |

### Silently merged files in this zone Gate 2 should read
- `apps/server/src/orchestration-v2/ThreadLaunchService.ts` and `apps/server/src/mcp/WorktreeMcpService.ts`: #42386 skips the project's setup script (Loom's `bootstrap-worktree.sh`) for a worktree an agent asked for from a thread below Full access. Every Loom thread and scheduled task on the cockpit runs Full access, so nothing changes today (findings, seam 1).
- `apps/server/src/git/GitWorkflowService.ts`: the batch plumbing (`remoteStatuses`, `resolveRemoteStatusRepository`, `statusDetailsRemoteBatch`) is present; `readLocalStatusRefSnapshot` is now `readStatusRefreshRefs`.
- `apps/server/src/vcs/GitVcsDriverCore.ts` 2756 to 2828: Loom #627's `resolveUpstreamBase` and both call sites.
- `apps/server/src/workspace/TaskFolders.ts`: #42386's layout-command approval runs only for projects whose `t3.json` declares `worktreeLayout`; none on the cockpit does.
- `scripts/dev-runner.ts`: the #43582 lock and #43585/#45075 port scanning beside Loom's port derivation, busy-port fallback and seeding (all 17 `loom` lines present).

### Unmarked files S1 must edit
- `apps/server/src/vcs/VcsStatusBroadcaster.ts` line 868 (in a conflicted file, outside the markers): `readLocalStatusRefSnapshot` to `readStatusRefreshRefs`.
- `apps/server/scripts/migrate-dev-db.ts` line 466 (rename the header to `selectKeptSlice`, hunk 3) and line 401 (the `$T3CODE_HOME` default), both outside the markers.

### Left for the integration tracks (S2)
- `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` lines 1068 and 1482: Loom's batch-test mocks of `GitWorkflowService` set `readLocalStatusRefSnapshot`; rename to `readStatusRefreshRefs` and add `readStatusPoll: () => Effect.succeed(null)` where the layer is a full `GitWorkflowService` mock.
- Typecheck `apps/server` for any other `GitWorkflowService` or `GitVcsDriver` mock in Loom tests that lacks `readStatusRefreshRefs`, `readStatusPoll` or `pushHooks` (#42535 adds a required driver member).
- Run `migrate-dev-db.test.ts` (upstream's three `dropResumableFamilies` cases beside Loom's `--root` and guard cases) and `dev-runner.test.ts`.
