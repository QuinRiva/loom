## Appendix B.5: server platform: login, database, Git, files, schedules (21 files, 35 hunks)

Read with section 7 (the rules), section 8 (the rulings) and [`e-rulings-coverage.md`](e-rulings-coverage.md). Written from a read of both sides of every hunk in the trial merge; "@line" and "l." numbers are lines of the mid-merge trial file and move as hunks resolve, so **within a file apply the edits from the bottom up**, or find the quoted text.

**Owner: the S1 server lane** (with B.4 and B.3's tests), which also owns the unmarked edits below. **21 paths, 35 hunks, 19 unmarked edits in 13 files. Gate 1 reads 17 hunk rows and 11 of the edits**, each with a proof in "Scripted proofs".

Every resolution and every edit in this file was applied to a scratch copy of the trial files by script. The copies parse as TypeScript, every name they import from the contracts package exists in the module named, no import is unused, and the proofs print the values given. Nothing was type-checked or run.

What is not mechanical. Each of these compiles when done wrong:

1. **`Sqlite.ts`: Loom's database migrations need their clause in two places now, and one of them has no test (DL-4610).** Upstream split the set-up into a part for `t3` commands and a part for the server. The existing Loom test reaches only the first. An edit below adds the missing test.
2. **`serverCommand.ts`: the check that stops two servers sharing one database has moved out from under its marker (DL-4611).** Loom's side of the hunk is the old function body. Upstream's new body is clean text above the marker, and it lacks Loom's option. Taking upstream's side alone loses the check.
3. **`VcsStatusBroadcaster.ts`: three silent faults around Loom's one-poller-per-repository (DL-4614 to DL-4616).** Upstream now starts the local read and the remote read together, keeps the branch picker's refresh stamp in a map Loom never fills, and looks pollers up by folder where Loom files them by repository.
4. **`WorkspaceFileSystem.ts`: the 8 MB limit for plan documents (DL-4618).** Loom's line now sits in a function whose parameter has the same name, so the file does not parse. Deleting the line fixes that and cuts plans off at 1 MB. It has to move one function down.
5. **Terminals: the running-command label would stop updating (DL-4620).** Loom pauses a process scan when nobody watches a terminal. Upstream moved viewers to a second list that Loom's check does not look at. The file has no conflict.
6. **Git in a folder that belongs to another Loom (DL-4550, DL-4612, DL-4613).** Four new upstream functions write there without asking Loom's guard: two in `CheckpointStore.ts`, one in `GitVcsDriverCore.ts`, one in `worktreeRemoval.ts`.

Standing rulings that hold and are not re-opened: both migration histories run when either is behind (DL-3513, DL-4563); one Git status poller per repository (DL-1614); the foreign-home guard (DL-81, DL-2105, DL-3145); upstream's keybindings with Loom's ordering fix (DL-3786, DL-4020); a workstream root does not move project (DL-3252, DL-4567); a Loom child may watch its own pull request (DL-471, DL-4511); the keep-awake latch.

### Paths in this zone

- `apps/server/src/auth/RpcAuthorization.ts` · 1 hunk · [8/11c@30]
- `apps/server/src/auth/SessionStore.ts` · 1 hunk · [2/3c@10]
- `apps/server/src/background/KeepAwake.ts` · 1 hunk · [33/2c@164]
- `apps/server/src/checkpointing/CheckpointStore.ts` · 1 hunk · [1/1c@1] · edits 1, 2
- `apps/server/src/cli/config.ts` · 1 hunk · [1/1c@28]
- `apps/server/src/cli/serverCommand.ts` · 1 hunk · [38/2c@86] · edit 3
- `apps/server/src/keybindings.ts` · 1 hunk · [19/9c@688]
- `apps/server/src/observability/RpcInstrumentation.ts` · 1 hunk · [6/2c@1]
- `apps/server/src/persistence/DatabaseMaintenance.ts` · 1 hunk · [1/1c@26]
- `apps/server/src/persistence/Migrations/066_RepairClientSettlementTimestamps.test.ts` · 1 hunk · [3/1c@376]
- `apps/server/src/persistence/Sqlite.ts` · 2 hunks · [1/8c@113] [20/33c@152]
- `apps/server/src/policy/ManagedPolicy.test.ts` · 1 hunk · [2/0o@12] · edit 4
- `apps/server/src/project/ThreadWorkspaceService.ts` · 1 hunk · [10/16c@231]
- `apps/server/src/pullRequest/PullRequestWatchService.test.ts` · 1 hunk · [13/10c@2]
- `apps/server/src/pullRequest/PullRequestWatchService.ts` · 1 hunk · [6/10c@171]
- `apps/server/src/relay/AgentAwarenessRelay.ts` · 1 hunk · [3/3c@7]
- `apps/server/src/scheduledTasks/ScheduledTaskService.ts` · 7 hunks · [1/1c@294] [3/3c@530] [1/1c@691] [1/1c@742] [1/1c@856] [1/1c@888] [1/1c@2741]
- `apps/server/src/serverSettings.test.ts` · 2 hunks · [8/0o@12] [18/17c@546] · edits 5, 6
- `apps/server/src/vcs/GitVcsDriverCore.ts` · 3 hunks · [11/30c@3843] [2/2c@5434] [6/49c@13233] · edit 7
- `apps/server/src/vcs/VcsStatusBroadcaster.ts` · 3 hunks · [10/1c@825] [16/6c@1283] [3/14c@1386] · edits 9 to 12
- `apps/server/src/workspace/WorkspaceFileSystem.ts` · 3 hunks · [13/2c@43] [1/1c@682] [7/36c@1023] · edits 13, 14

Also touched, with no marker: `vcs/worktreeRemoval.ts`, `workspace/WorkspaceEntries.ts`, `terminal/Manager.ts`, and the tests `persistence/Sqlite.test.ts`, `workspace/foreignHomeGuard.loom.test.ts`, `vcs/VcsStatusBroadcaster.test.ts`.

### Per-hunk doctrine

#### `apps/server/src/persistence/Sqlite.ts` (2 hunks)

#61921 ("open SQLite without server workers or stat1 wipes") gave `t3` commands their own set-up: no worker threads, no change of journal mode unless they migrate. #64302 added incremental clean-up of free pages for a new database. Loom's delta is a 128 MB page cache, the two-history migration runner (`runForkAwareMigrations`) and the clause that also runs it when only a Loom migration is pending (`hasPendingLoomMigrations`, whose definition merged silently at l.80 to 94). The page cache goes in the server part only: a `t3` command is short-lived and upstream now keeps it light. `lastSetup.migrated` stays upstream's: it feeds telemetry only.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @113 | 1/8c | #61921, #64302 | `yield* runForkAwareMigrations(); // loom: both ledgers` | D (DL-4563) | Upstream's eight lines, with the last, `yield* runMigrations();`, replaced by Loom's line | **reads** (Loom's side alone compiles and loses upstream's journal mode for a new database) |
| 2 @152 | 20/33c | #61921, #64302 | the cache pragma; the clause; base text | D (DL-4563, DL-4610) | Upstream's 33 lines, then the three changes in the block below. Nothing else of Loom's side: the rest is base text upstream indented | **reads** |

Hunk 2, the three changes to upstream's side:

```ts
      if (cli) {
        // loom: both ledgers, as the server arm below (DL-3513)
        if (latest < BUILD_MIGRATION_HEAD || (yield* hasPendingLoomMigrations())) {
          yield* sql`PRAGMA temp_store = FILE;`;
          yield* migrate;
        } else {
          // … upstream's wal_autocheckpoint lines, unchanged
        }
        yield* sql`PRAGMA temp_store = MEMORY;`;
      } else {
        // … upstream's auto_vacuum, journal_mode and checkpoint_fullfsync lines, unchanged
        // loom: 128MB page cache (negative = KiB). The DB grew past 2GB; a real cache keeps
        // hot pages resident so synchronous reads avoid disk.
        yield* sql`PRAGMA cache_size = -131072;`;
        // PASSIVE checkpoints retain peak WAL size until the last connection closes.
        yield* sql.unsafe(`PRAGMA journal_size_limit = ${WAL_SIZE_LIMIT_BYTES};`);
        // loom: both ledgers; upstream's head alone would stop Loom's migrations once it is current (DL-3513)
        if (latest < BUILD_MIGRATION_HEAD || (yield* hasPendingLoomMigrations())) {
          // … upstream's body to the end of the block, unchanged
```

#### `apps/server/src/cli/serverCommand.ts` (1 hunk)

#66394 wrapped the whole function in a pipe so that the server's log goes to standard output and every other command's to standard error; #63185 loads the server's modules later. Git paired Loom's old body against the two lines that close the new one. The new body is the clean text at l.38 to 85.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @86 | 38/2c | #66394, #63185 | the old body of `runServerCommand`, with Loom's `refuseWhenHomeIsLive: true` and its two-line comment | D, re-home (DL-4611) | Upstream's two lines. **Then edit 3**, which puts Loom's option on the call at l.63 | **reads** |

#### `apps/server/src/keybindings.ts` (1 hunk)

#63808 (Ctrl+Tab after upgrading) makes the start-up sync announce what it added, because the sync now runs after clients may have loaded. DL-4020's ordering fix still applies: `replacements`, the names it uses and the raw entries are all unchanged this week (DL-4617).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @688 | 19/9c | #63808 | defaults keep their own order when written back | U (DL-4020, DL-4617) | Loom's 19 lines, then upstream's last line, `        yield* reloadAndEmitIfChanged;`, before the clean `}`. Nothing else of upstream's side | **reads** (without that line an open window misses the new shortcuts) |

#### `apps/server/src/project/ThreadWorkspaceService.ts` (1 hunk)

#70332 lets a side chat whose folder is gone carry on without a project. Upstream's #70440 now moves a thread's sub-threads with it; Loom keeps its refusal for workstream roots this pull (DL-4567).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @231 | 10/16c | #70332 | a root with Loom sub-threads may not leave its project | U (DL-4567) | Loom's ten lines, a line `      }` to close Loom's `if`, then upstream's 16 lines. The clean `}` after the marker closes upstream's | **reads** |

#### `apps/server/src/pullRequest/PullRequestWatchService.ts` and its test (2 hunks)

#67294 (captains) lets a captain's threads watch pull requests. The features thread ruled that both exemptions stay (DL-4511, section 4.3).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| service 1 @171 | 6/10c | #67294 | `thread.workstream === undefined` in the condition | U (DL-4511) | Loom's first five lines (`if (` to `) {`), then upstream's lines 2 to 10 (`const { parentThreadId }` to the `parent?.captain == null` line). Loom's own `return yield* new …` line goes: upstream's last line replaces it. The clean `}` closes the `if` | **reads** |
| test 1 @2 | 13/10c | #64051 | `LoomThreadShellFields` in the import | E | Upstream's ten lines, and after the `@t3tools/contracts/orchestrationV2` import: `import type { LoomThreadShellFields } from "@t3tools/contracts/orchestrationV2.loom"; // loom: DL-471` | no |

The Loom case "lets a Loom child watch its own pull request" is outside the marker and is kept: it is the only test of the exemption.

#### `apps/server/src/scheduledTasks/ScheduledTaskService.ts` (7 hunks)

**One cause for all seven.** #62957 added a column, `created_from_json` (the thread a task was made from), at exactly the place where Loom's 1075 had added `prompt_author_thread_id` (the thread whose agent last wrote the prompt). Two columns, both kept (DL-4625). **Every hunk: Loom's side, then upstream's side.** The order matters only between hunks 5 and 6, the column list and the value list of one SQL insert: with the two in different orders it compiles and stores each in the other's column. Keep Loom first in both.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @294 | 1/1c | #62957 | the row type's field | U | Loom's line, then upstream's | no |
| 2 @530 | 3/3c | #62957 | row to task | U | Loom's three lines, then upstream's three | **reads** |
| 3 @691 | 1/1c | #62957 | first `SELECT` | U | Loom's line, then upstream's | **reads** |
| 4 @742 | 1/1c | #62957 | second `SELECT` | U | Loom's line, then upstream's | **reads** |
| 5 @856 | 1/1c | #62957 | `INSERT` columns | U | Loom's line, then upstream's | **reads** |
| 6 @888 | 1/1c | #62957 | `INSERT` values | U | Loom's line, then upstream's | **reads** |
| 7 @2741 | 1/1c | #62957 | the saved task | U | Loom's line, then upstream's | **reads** |

#### `apps/server/src/vcs/GitVcsDriverCore.ts` (3 hunks)

About seventy upstream commits. Behind the hunks: #66084 (Windows skips private refs), #66803 (interrupted index refreshes leave no files), #70493 and #69792 (pruning forgets one named worktree, not every missing one). Loom's delta is the guard, the filter that keeps Loom's own hidden refs out of the branch picker's change check, and the repository batch, which merged silently.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3843 | 11/30c | #66084 | `filterLoomPrivateRefs(…)` around the listing | D (DL-4626) | Replace upstream's first two lines (`const visibleRefs =` and the one under it) with `      const visibleRefs = filterLoomPrivateRefs(` / `        scope \|\| includeRootRefs ? result.stdout : filterPrivateCheckpointRefs(result.stdout),` / `      ); // loom`. Then upstream's other 28 lines. Loom's `symbolic-ref` lines are base text | **reads** |
| 2 @5434 | 2/2c | #66803 | the guard line | U | Loom's first line (`if (yield* refuseForeignHomeSideEffect("GitVcsDriver.saveIndexRefresh", cwd)) return false; …`), then upstream's two. Loom's `nowSec` line goes: upstream uses `now` again below | **reads** |
| 3 @13233 | 6/49c | #70493 | the guard: two comment lines and the `if` | U | Loom's first three lines, then upstream's 49. Loom's `git worktree prune` call is base text and goes | **reads** |

#### `apps/server/src/vcs/VcsStatusBroadcaster.ts` (3 hunks)

Upstream reads one folder at a time. Loom has one poller per repository that serves all its worktrees in one Git call, filed under the repository's Git folder. #63435 starts the local and remote reads together, #69758 and #63174 re-read a folder after a checkout, #64440 settles a race over ahead counts. DL-4614 to DL-4616.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @825 | 10/1c | #64440 | wakes the repository's poller after a branch change | D, re-home (DL-4616) | Upstream's line. Loom's block moves to a wrapper (edit 11): upstream's watch on `HEAD` now calls this function too, and a wake there fetches from the network after every `git switch` in a terminal | **reads** |
| 2 @1283 | 16/6c | #63435 | a folder with a poller reads through the batch | D (DL-4614) | Loom's first 15 lines (to the `}` closing `if (repositoryKey) {`), then upstream's six; Loom's last line, the old `readRemoteStatus` call, goes. Directly under `if (repositoryKey) {` add: `            // loom: upstream now starts that local read beside this one, and the batch keys off its branch` / `            yield* localReady ?? Effect.void;` | **reads** (without it Refresh can answer for the branch just left, or with no remote at all on a first read) |
| 3 @1386 | 3/14c | #63174 | a comment about poller keys | Superseded | Upstream's 14 lines. Loom's comment describes code that is no longer under it; the same note stands at the poller's own gate | no |

#### `apps/server/src/workspace/WorkspaceFileSystem.ts` (3 hunks)

#62524 (typing no longer overwrites an agent's change) and #65284 (a full disk keeps the old file) split reading and writing into helpers. Loom's delta is reading files and folders outside a workspace, and the 8 MB limit for `.mdx` plans. DL-4618.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @43 | 13/2c | #62524 | the plan limit and `resolveReadMaxBytes` | U | Loom's 13 lines, then upstream's two | no |
| 2 @682 | 1/1c | #62524 | the same line with a marker | Superseded | Upstream's line: the limit is now a parameter. **Edit 13 is what keeps Loom's behaviour** | no (the edit is read) |
| 3 @1023 | 7/36c | #62524, #65284 | two extra names in the returned object | U | Upstream's 36 lines without the last (`return WorkspaceFileSystem.of({ getMetadata, readFile, writeFile });`), then Loom's seven | no |

#### The small ones (12 hunks)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `RpcAuthorization.ts` 1 @30 | 8/11c | #64051 | `LOOM_WS_METHODS` | E | Upstream's 11 lines, and after the `@t3tools/contracts/rpc` import: `import { LOOM_WS_METHODS } from "@t3tools/contracts/rpc.loom"; // loom: 3d-3 — seam 21` | no |
| `SessionStore.ts` 1 @10 | 2/3c | #64051 | `Cause` | E | Upstream's three lines, then `import * as Cause from "effect/Cause"; // loom:` | no |
| `KeepAwake.ts` 1 @164 | 33/2c | #65590 | the latch: 31 lines | U | Loom's side without its last two lines (`// Background work …` and `const pendingBackgroundWork …`, base text), then upstream's two (`backgroundWork`, which also counts native subagents). Nothing moved | no (either side alone fails the type check) |
| `CheckpointStore.ts` 1 @1 | 1/1c | #64051 | `VcsUnsupportedOperationError` | E | Upstream's line, then `import { VcsUnsupportedOperationError } from "@t3tools/contracts/vcs"; // loom: foreign-home refusal`. Edits 1 and 2 | no |
| `cli/config.ts` 1 @28 | 1/1c | #62720 | `resolveGitWorktreePath` import | U | Both lines, Loom's first | no |
| `RpcInstrumentation.ts` 1 @1 | 6/2c | #64051 | `LOOM_WS_METHODS` | E | Upstream's two lines, then `import { LOOM_WS_METHODS } from "@t3tools/contracts/rpc.loom"; // loom: seam 21` | no |
| `DatabaseMaintenance.ts` 1 @26 | 1/1c | #69780 | `rebuildThreadSearchIndex` import | U | Both lines. The call is at l.414, unconflicted; proof 26 covers it, since no test does (DL-3794) | no |
| `066_…test.ts` 1 @376 | 3/1c | #63604 | `runLoomMigrations()` before the rebuild | U | Loom's first line, then upstream's `assert.isTrue((yield* rebuild).valid);`. Loom's other two are base text | no |
| `ManagedPolicy.test.ts` 1 @12 | 2/0o | #64051 | `LoomServerSettingsFields` | E | Upstream's empty side. Edit 4 | no |
| `AgentAwarenessRelay.ts` 1 @7 | 3/3c | #64051 | `isLoomEventType` | E | Upstream's three lines, and after the first: `import { isLoomEventType } from "@t3tools/contracts/orchestrationV2.loom"; // loom:` | no |
| `serverSettings.test.ts` 1 @12 | 8/0o | #64051 | the codex model table | E | Upstream's empty side. Edit 5 | no |
| `serverSettings.test.ts` 2 @546 | 18/17c | #67642 | the fallback takes codex's model, because Loom's default is pi | D | Upstream's 17 lines, with `model: DEFAULT_SERVER_SETTINGS.textGenerationModelSelection.model,` replaced by `// loom: the fork's default selection is pi's model; the codex fallback takes codex's.` and `model: DEFAULT_TEXT_GENERATION_MODEL_BY_PROVIDER[ProviderDriverKind.make("codex")],` | no |

### Unmarked files

Edits outside any conflict marker. **R** marks one Gate 1 reads.

| # | File, trial line | Edit | Why |
| --- | --- | --- | --- |
| 1 **R** | `checkpointing/CheckpointStore.ts` l.250 | First line of `markCheckpointScope`'s body: `yield* refuseForeignHomeCwd("CheckpointStore.markCheckpointScope", input.cwd); // loom:` | It writes a ref (DL-4550). Its one caller ignores failures |
| 2 **R** | same, l.303 | First line of `saveIndex`'s body: `yield* refuseForeignHomeCwd("CheckpointStore.saveIndex", cwd); // loom: no index copy in a foreign home's .git` | It makes a folder in `.git`, before and regardless of the capture that is refused. The function already turns a failure into "nothing to put back" |
| 3 **R** | `cli/serverCommand.ts` l.63 | Replace the one-line `resolveServerConfig` call with the block under this table | DL-4611 |
| 4 | `policy/ManagedPolicy.test.ts` after l.23 | `import { LoomServerSettingsFields } from "@t3tools/contracts/settings.loom"; // loom:` | used at l.596 |
| 5 | `serverSettings.test.ts` after l.5 | `import { DEFAULT_TEXT_GENERATION_MODEL_BY_PROVIDER } from "@t3tools/contracts/model"; // loom:` | hunk 2 |
| 6 | same, after l.2849 | `        ...loomAllowList, // loom:` as the first line of the expected object | #62067's new case compares a model preference exactly, and Loom's has two more fields (DL-4624) |
| 7 **R** | `vcs/GitVcsDriverCore.ts` after l.12841 (`const args = ["symbolic-ref", …]` in `removeKeepingHead`) | the block under this table | New this week (#67982). It deletes, then rewrites, the note of what a removed worktree had checked out, in a repository another Loom may own. Storage clean-up and task folders call it (DL-4612) |
| 8 **R** | `vcs/worktreeRemoval.ts` after l.15 and l.139 | `import { refuseForeignHomeSideEffect } from "../workspace/foreignHomeGuard.loom.ts"; // loom:`; then after `if (aside === null) return;`: `  // loom: on a copied database this folder, and the removal in progress, are another home's` / `  if (yield* refuseForeignHomeSideEffect("WorktreeRemoval.undoStoppedRemoval", worktreePath))` / `    return;` | New this week (#65303). Starting a turn moves files back into a worktree whose removal stopped, before it checks whose worktree it is (`restoreMissingWorktree.ts` l.457). A removal still running in the other Loom looks the same (DL-4613) |
| 9 **R** | `vcs/VcsStatusBroadcaster.ts` after l.1043 | `          // loom: upstream's per-folder reads take their stamp from here; no Loom poll passes through them` / `          if (refsRevision !== undefined) polledRefsRevisions.set(entry.cwd, refsRevision);` | Otherwise the first re-read after a turn drops the stamp that tells an open branch picker to reload (DL-4615) |
| 10 **R** | same, l.1627 | `(yield* SynchronizedRef.get(pollersRef)).has(cwd) \|\|` becomes `(yield* Ref.get(repositoryKeyByCwdRef)).has(cwd) \|\| // loom: pollers are keyed by repository` | By folder it is always false for a Git checkout, and #69758's fix (a branch switched during the first read gets its pull request) is lost (DL-4616) |
| 11 **R** | same, l.823, l.2021, l.2028 | Delete l.823 (`const previousRefName = … // loom:`). Put the wrapper under this table before `return VcsStatusBroadcaster.of({`. In that object `refreshLocalStatus,` becomes `refreshLocalStatus: refreshLocalStatusAndWake, // loom: wakes the repository poller (DL-1614)` | hunk 1 (DL-4616). It also takes Loom's lines out of upstream's function, so this hunk does not come back next week |
| 12 | same, l.1234 to 1268 | Delete `const refreshRemoteStatus = …` whole, and one blank line | Its callers were upstream's poller, which Loom replaces, and a function upstream rewrote. Unused, it fails lint |
| 13 **R** | `workspace/WorkspaceFileSystem.ts` l.611 to 614, l.861 | Delete the two-line Loom comment, `const maxBytes = resolveReadMaxBytes(input.maxBytes);` and the blank line from `readTarget`. In `readFile`, put that comment above the last line and make it `return yield* readTarget(input, target, resolveReadMaxBytes(input.maxBytes));` | DL-4618. Left where it is, it is a second `maxBytes` in one scope. It would also override the limit a save compares with |
| 14 | same, l.6 to 8 | Move `ProjectListAbsoluteDirectoryInput`, `ProjectListAbsoluteDirectoryResult` and `ProjectReadAbsoluteFileInput` from the `@t3tools/contracts/filesystem` import to the `@t3tools/contracts/project` one, each with `// loom:` | Git left them in the wrong import |
| 15 **R** | `workspace/WorkspaceEntries.ts` l.981 to 983 | `normalizeWorkspaceRoot(input.cwd)` becomes `normalizeWorkspaceRoot(input.cwd, "paths"); // loom: a chip lookup is a use, like search`; keep the `indexKey` line; delete the `markSearched(…)` line | #67884 (`c9ac575f71`) deleted `markSearched`: the second argument now records the use, and the folder's identity. Not superseded: with only the line deleted, looking up file chips no longer keeps the index alive (DL-4619) |
| 16 **R** | `terminal/Manager.ts` l.4162, after l.4510 | The condition becomes `if (terminalEventListeners.size === 0 && sessionEventListeners.size === 0) {`. In `subscribeSession`, after `listeners.add(listener);`: `      sessionStarted.openUnsafe(); // loom: viewers listen per session now; the first wakes the sweep` | #65911 (`addb96da5d`) moved viewers to `sessionEventListeners`. Only setup scripts still use the first list (DL-4620) |
| 17 | `persistence/Sqlite.test.ts` before l.203 | the test under this table | The server part of `Sqlite.ts` has no test otherwise (DL-4610) |
| 18 | `workspace/foreignHomeGuard.loom.test.ts` l.94 | `driver.pruneWorktrees({ cwd: repo, path: owned.worktree.path });`, then the four lines under this table | The call needs a path now; the new lines test edit 7 |
| 19 | `vcs/VcsStatusBroadcaster.test.ts` after l.1625 and before l.1894 | `        repositoryBatch: true, // loom: only the repository batch stamps refsRevision`, and `        repositoryBatch: true, // loom: pollers are keyed by repository, not by folder` | Two upstream cases. The first waits for a stamp that only the batch gives and **would hang**; with the line it also tests edits 9 and 11. The second tests edit 10 |

Edit 3:

```ts
    // loom: two servers on one database corrupt live state; `resolveServerConfig` refuses before
    // it touches the home (`serve` included), and upstream's ownership lock covers migration (DL-87).
    const config = yield* resolveServerConfig(flags, logLevel, {
      ...options,
      selectAutomaticPort,
      refuseWhenHomeIsLive: true,
    });
```

Edit 7:

```ts
    // loom: this rewrites `refs/t3/removed-worktrees/` in a repository another home may own
    if (yield* refuseForeignHomeSideEffect("GitVcsDriver.removeKeepingHead", input.path)) {
      return yield* new GitCommandError({
        ...gitCommandContext({ operation, cwd: input.path, args }),
        detail: FOREIGN_HOME_REFUSAL_DETAIL,
      });
    }
```

Edit 11:

```ts
  // loom: only a genuine branch change makes the repository batch's cached remote row wrong (it keys
  // off the local refName), so only that wakes the poller (DL-1614). The HEAD watch calls
  // `refreshLocalStatus` itself: it reads its own remote without a fetch, and a wake would fetch.
  const refreshLocalStatusAndWake: VcsStatusBroadcaster["Service"]["refreshLocalStatus"] =
    Effect.fn("VcsStatusBroadcaster.refreshLocalStatusAndWake")(function* (rawCwd) {
      const cwd = yield* withFileSystem(normalizeCwd(rawCwd));
      const previousRefName = (yield* getCachedStatus(cwd))?.local?.value.refName ?? null;
      const local = yield* refreshLocalStatus(rawCwd);
      if (local.refName !== previousRefName) {
        const repositoryKey = (yield* Ref.get(repositoryKeyByCwdRef)).get(cwd);
        const poller = repositoryKey
          ? (yield* SynchronizedRef.get(pollersRef)).get(repositoryKey)
          : undefined;
        if (poller) yield* Queue.offer(poller.wake, undefined);
      }
      return local;
    });
```

Edit 17:

```ts
  // loom: the server's setup has a gate of its own since upstream #61921; the case above covers only the CLI's.
  it.effect("a server start applies a pending Loom migration when upstream's ledger is current", () =>
    Effect.gen(function* () {
      const head = Math.max(...loomMigrationEntries.map(([id]) => id));
      yield* migrateTo(undefined, head - 1);
      assert.equal(yield* latestRecordedLoomMigrationId, head - 1);

      yield* Effect.void.pipe(Effect.provide(SqlitePersistence.layerConfig));

      assert.equal(yield* latestRecordedLoomMigrationId, head);
    }).pipe(Effect.provide(layerT3Home)),
  );
```

Edit 18:

```ts
        const kept = yield* driver
          .removeKeepingHead({ path: owned.worktree.path, branch: null }, Effect.void)
          .pipe(Effect.flip);
        assert.include(kept.detail ?? "", "foreign-home guard");
```

### Left for the integration session

- **Tests to run first:** `Sqlite.test.ts`, `VcsStatusBroadcaster.test.ts`, `foreignHomeGuard.loom.test.ts`, `serverSettings.test.ts`, `ScheduledTaskService.loom.test.ts`, `PullRequestWatchService.test.ts`, `WorkspaceEntries.test.ts`, `terminal/Manager.test.ts`. The case "keeps a watched cwd's snapshot until its last subscriber leaves" fails if edit 9 is missing.
- **No test covers** hunk 2 of `VcsStatusBroadcaster.ts`, edit 8 or edit 16. Their proofs are all there is.
- **The boot that proves Loom's migrations run** is below.
- Not settled by reading: whether the merged `t3` bundle still logs "Loom migrations ran successfully" on standard output for a server and standard error for a command, as #66394 reads.

**The boot proof.** Edit 17 checks the rule in the test suite. The boot checks the built server and a `t3` command. It needs no copy of live data: an empty home does, and costs seconds where a slice took 174 s to cut last week. Run it through `tools/heavy.sh` (section 13), after the build.

```sh
cd "$(git rev-parse --show-toplevel)"; R=docs/upstream-sync/46-cadence-pull-21-20270102
H=$(mktemp -d ~/.cache/loom-pull21/ledger.XXXX); PORT=14921    # any free port: ss -H -ltn "sport = :$PORT" prints nothing
heads() { python3 -c "import sqlite3,sys; c=sqlite3.connect('file:'+sys.argv[1]+'/userdata/statev2.sqlite?mode=ro',uri=True); print(*c.execute('SELECT (SELECT MAX(migration_id) FROM effect_sql_migrations),(SELECT MAX(migration_id) FROM loom_sql_migrations)').fetchone())" "$H"; }
rewind() { python3 -c "import sqlite3,sys; c=sqlite3.connect(sys.argv[1]+'/userdata/statev2.sqlite'); c.execute('DROP TABLE loom_human_steps'); c.execute('DELETE FROM loom_sql_migrations WHERE migration_id=1079'); c.commit()" "$H"; }
run() { label=$1; shift; "$R/tools/heavy.sh" "$label" 3G env -i HOME="$HOME" PATH="$HOME/.local/share/loom-home/node-v26.13.1-linux-x64/bin:/usr/bin:/bin" T3CODE_NO_BROWSER=1 T3CODE_AUTO_BOOTSTRAP_PROJECT_FROM_CWD=false node apps/server/dist/bin.mjs "$@"; }
```

`--base-dir` is required: a server started inside a worktree otherwise uses that worktree's own home and ignores `T3CODE_HOME`. Stop each server by the process id you captured, or by the owner of `$PORT` after checking its folder.

| Step | Command | Must show |
| --- | --- | --- |
| 1 | `run ledger-1 serve --base-dir "$H" --port $PORT &`, until `/.well-known/t3/environment` answers 200; stop it; `heads` | `192 1079` |
| 2 | with the server stopped, `rewind; heads` | `192 1078`: upstream current, one Loom migration behind |
| 3, the command part | `run ledger-2 auth session list --base-dir "$H"; heads` | `192 1079`, and "Loom migrations ran successfully" with `1079_LoomHumanSteps`. **Fail:** the command works and `heads` still prints `192 1078` |
| 4, the server part | `rewind; heads` (`192 1078`), then step 1's command again; stop it; `heads` | `192 1079`, and the same log line. **Fail:** it answers 200 with `192 1078` and no such line. That is the silent failure this guards against |
| 5 | `rm -rf "$H"` | |

If a later Loom migration lands first, rewind that one instead. To repeat it on real data, `vp run migrate-dev-db --base-dir "$H"` runs only upstream's migrations: with the live ledgers at 173 and 1078 (read 2 Jan) it gives `192 1078`. Once sloth runs a build with 1079 it gives `192 1079`, which proves nothing without a rewind. The deploy's own trial start takes this same path (`deploy.md` item 5), so reading the trial database's ledger there would be the first live proof.

### Silently merged files in this zone the overlap review should read

- **`terminal/Manager.ts`**: edit 16. Loom's other terminal lines (the worktree's own tools first on the path) still receive every argument, l.2145 and l.3776.
- **`workspace/WorkspaceEntries.ts`**: edit 15, the only Loom line there that used something upstream removed.
- **`vcs/GitVcsDriver.ts`** (2,543 lines changed): Loom has types, two members and a comment here. Check the comment at the checkpoint capture ("every capture command below runs against this throwaway index") against #50132, which now keeps capture indexes between turns.
- **`git/GitManager.ts`**: Loom split the tail of `readRemoteStatus` into `remoteResultFromDetails` (l.2027). Upstream did not change that tail this week. Read, no edit.
- **`git/GitWorkflowService.ts`**: Loom's guard is still the first statement of `autoPullDefaultBranch` (l.577). Read, no edit.
- **`checkpointing/CheckpointDiffQuery.ts`**: upstream rewrote the function around Loom's start-of-run baseline. The baseline still feeds the comparison (l.541 to 560). A new early return above it (`repositoriesAlone("from")`) replaces an error that was there before. Read, no edit.
- **`workspace/restoreMissingWorktree.ts`**: the disk-space check still runs before any checkout is made again, including #67982's new "what it had" path. Edit 8 covers the function called above it.
- **`assets/AssetAccess.ts`** and **`project/ProjectService.ts`**: every return still carries Loom's `mutable` mark; both project listings still read auto-pull from settings. Read, no edit.

### Scripted proofs

`tools/proofs.sh` runs this block from the root of the tree to judge; it also runs by itself. It takes about a second and prints one line a check, `ok` or `BAD`. Of the 29 checks, **on the scratch resolution 29 are `ok` and 0 `BAD`; on the unresolved trial 8 are `ok` and 21 `BAD`**. With upstream's side everywhere and no unmarked edit, the plausible wrong answer, 2 are `ok` and 27 `BAD`.

```bash
S=apps/server/src
p() { w=$1; l=$2; shift 2; [ "$*" = "$w" ] && echo "ok   $l" || echo "BAD  $l: want $w, got $*"; }
p 0 '0 every hunk: no conflict marker in this zone' $(for f in auth/RpcAuthorization auth/SessionStore background/KeepAwake checkpointing/CheckpointStore cli/config cli/serverCommand keybindings observability/RpcInstrumentation persistence/DatabaseMaintenance persistence/Migrations/066_RepairClientSettlementTimestamps.test persistence/Sqlite policy/ManagedPolicy.test project/ThreadWorkspaceService pullRequest/PullRequestWatchService.test pullRequest/PullRequestWatchService relay/AgentAwarenessRelay scheduledTasks/ScheduledTaskService serverSettings.test vcs/GitVcsDriverCore vcs/VcsStatusBroadcaster workspace/WorkspaceFileSystem; do grep -c '^<<<<<<< ' $S/$f.ts; done | grep -vc '^0$')
p '2' '1 Sqlite.ts 2: Loom clause in both parts' $(grep -c 'if (latest < BUILD_MIGRATION_HEAD || (yield\* hasPendingLoomMigrations())) {' $S/persistence/Sqlite.ts)
p '0' '2 Sqlite.ts 2: no bare check left' $(grep -c 'if (latest < BUILD_MIGRATION_HEAD) {' $S/persistence/Sqlite.ts)
p '3' '3 Sqlite.ts 1: command migration keeps both sides' $(sed -n '/const runMigrationsAsOwner = /,/Effect.scoped/p' $S/persistence/Sqlite.ts | grep -c 'runForkAwareMigrations()\|auto_vacuum = INCREMENTAL\|journal_mode = WAL')
p '1' '4 Sqlite.ts 2: page cache in the server part' $(grep -A12 'journal_mode = WAL;`;$' $S/persistence/Sqlite.ts | grep -c 'cache_size = -131072')
p '1' '5 serverCommand.ts 1, edit 3: a second server is refused' $(grep -A4 'const config = yield\* resolveServerConfig(flags, logLevel, {' $S/cli/serverCommand.ts | grep -c 'refuseWhenHomeIsLive: true')
p '0' '6 serverCommand.ts 1, edit 3: no call without the option' $(grep -c '{ \.\.\.options, selectAutomaticPort });' $S/cli/serverCommand.ts)
p '1' '7 keybindings.ts 1: new shortcuts are announced' $(grep -A1 'writeConfigAtomically(nextConfig.map' $S/keybindings.ts | grep -c 'reloadAndEmitIfChanged')
p '2' '8 ThreadWorkspaceService.ts 1: both sides' $(grep -c 'cannot move with it\|const recoverToScratch =' $S/project/ThreadWorkspaceService.ts)
p '1' '9 PullRequestWatchService.ts 1: both exemptions, nested' $(sed -n '/thread.workstream === undefined/,/PullRequestWatchFromSubagentError/p' $S/pullRequest/PullRequestWatchService.ts | grep -c 'parent?.captain == null')
p '27 27 True True' '10 ScheduledTaskService.ts 5, 6: columns line up with values' "$(python3 - <<'PY'
import re
s=open('apps/server/src/scheduledTasks/ScheduledTaskService.ts').read()
a=s.index('INSERT INTO scheduled_tasks ('); b=s.index('SELECT',a); e=s.index('WHERE ${requireExisting',b)
row=lambda t:[l for l in (re.sub(r'\s*-- .*','',x).strip().rstrip(',') for x in t.split('\n')) if l]
c=[l for l in row(s[a:b])[1:] if l!=')']; v=row(s[b:e])[1:]; pair=dict(zip(c,v))
print(len(c),len(v),'promptAuthorThreadId' in pair.get('prompt_author_thread_id',''),'createdFrom' in pair.get('created_from_json',''))
PY
)"
p '4 3 2' '11 ScheduledTaskService.ts 2, 3, 4, 7: both columns read back' $(grep -c 'prompt_author_thread_id, -- loom' $S/scheduledTasks/ScheduledTaskService.ts; grep -c '^ *created_from_json,$' $S/scheduledTasks/ScheduledTaskService.ts; grep -c 'promptAuthorThreadId: row.prompt_author_thread_id\|{ promptAuthorThreadId }), // loom' $S/scheduledTasks/ScheduledTaskService.ts)
p '1' '12 GitVcsDriverCore.ts 1: Loom refs filtered' $(grep -A1 'filterLoomPrivateRefs($' $S/vcs/GitVcsDriverCore.ts | grep -c 'scope || includeRootRefs')
p '2' '13 GitVcsDriverCore.ts 2: guard on the index refresh' $(sed -n '/const saveIndexRefresh = /,/const cachedRefresh = /p' $S/vcs/GitVcsDriverCore.ts | grep -c 'refuseForeignHomeSideEffect\|const now = yield')
p '2' '14 GitVcsDriverCore.ts 3: guard on the prune' $(sed -n '/const pruneWorktrees: /,/const forget = /p' $S/vcs/GitVcsDriverCore.ts | grep -c 'refuseForeignHomeSideEffect\|const parent = yield')
p '1' '15 edit 7: guard in removeKeepingHead' $(sed -n '/const removeKeepingHead: /,/const head = /p' $S/vcs/GitVcsDriverCore.ts | grep -c refuseForeignHomeSideEffect)
p '1' '16 edit 8: guard in undoStoppedRemoval' $(sed -n '/export const undoStoppedRemoval/,/const root = /p' $S/vcs/worktreeRemoval.ts | grep -c refuseForeignHomeSideEffect)
p '9' '17 edits 1, 2: guard on all nine checkpoint writes' $(grep -c 'yield\* refuseForeignHomeCwd(' $S/checkpointing/CheckpointStore.ts)
p '2' '18 edits 1, 2: guard before Git is asked' $(grep -A1 'refuseForeignHomeCwd("CheckpointStore.\(markCheckpointScope\|saveIndex\)"' $S/checkpointing/CheckpointStore.ts | grep -c 'yield\* resolveCheckpoints(')
p '1' '19 VcsStatusBroadcaster.ts 2: batch waits for the local read' $(grep -A2 'if (repositoryKey) {$' $S/vcs/VcsStatusBroadcaster.ts | grep -c 'yield\* localReady ?? Effect.void;')
p '1' '20 edit 9: batch fills the reload stamp' $(grep -c 'polledRefsRevisions.set(entry.cwd, refsRevision)' $S/vcs/VcsStatusBroadcaster.ts)
p '0' '21 edit 10: pollers looked up by repository' $(grep -c 'get(pollersRef)).has(cwd)' $S/vcs/VcsStatusBroadcaster.ts)
p '1 0' '22 VcsStatusBroadcaster.ts 1, edit 11: wake moved to the wrapper' $(grep -c 'refreshLocalStatus: refreshLocalStatusAndWake,' $S/vcs/VcsStatusBroadcaster.ts; sed -n '/  const refreshLocalStatus: /,/^  });/p' $S/vcs/VcsStatusBroadcaster.ts | grep -c 'poller.wake')
p '1 0' '23 WorkspaceFileSystem.ts 2, edit 13: plan limit' $(grep -c 'readTarget(input, target, resolveReadMaxBytes(input.maxBytes))' $S/workspace/WorkspaceFileSystem.ts; grep -c 'const maxBytes = resolveReadMaxBytes' $S/workspace/WorkspaceFileSystem.ts)
p '1 0' '24 edit 15: chip lookup counts as a use' $(grep -A4 '"WorkspaceEntries.locateFiles",' $S/workspace/WorkspaceEntries.ts | grep -c 'normalizeWorkspaceRoot(input.cwd, "paths")'; grep -c 'markSearched' $S/workspace/WorkspaceEntries.ts)
p '1 1' '25 edit 16: terminal scan sees both lists' $(grep -c 'terminalEventListeners.size === 0 && sessionEventListeners.size === 0' $S/terminal/Manager.ts; sed -n '/  const subscribeSession = (/,/^    });/p' $S/terminal/Manager.ts | grep -c 'sessionStarted.openUnsafe()')
p '1' '26 DatabaseMaintenance.ts 1: thread search rebuilt' $(grep -A3 'yield\* rebuildMessageSearch(sql);' $S/persistence/DatabaseMaintenance.ts | grep -c 'yield\* rebuildThreadSearchIndex;')
p '2' '27 KeepAwake.ts 1: latch' $(grep -c 'holdUnlessRefused' $S/background/KeepAwake.ts)
p '1' '28 edit 17: server-part test exists' $(grep -c 'a server start applies a pending Loom migration' $S/persistence/Sqlite.test.ts)
```

The values behind the lines. "Dropped" is upstream's side everywhere and no unmarked edit. "Trial" is the unresolved file; where it equals "correct", only check 0 shows that the hunk is open. All three columns are from runs on 2 Jan.

| # | What it proves | Correct | Dropped | Trial |
| --- | --- | --- | --- | --- |
| 0 | no conflict marker left in this zone's files | `0` | `0` | `21` |
| 1 | Loom's clause in both parts of `Sqlite.ts` | `2` | `0` | `1` |
| 2 | no bare check left | `0` | `2` | `2` |
| 3 | a command's migration keeps both sides | `3` | `2` | `3` |
| 4 | the page cache, in the server part | `1` | `0` | `0` |
| 5 | a second server is refused | `1` | `0` | `1` |
| 6 | no call without that option | `0` | `1` | `1` |
| 7 | new shortcuts reach open windows | `1` | `0` | `0` |
| 8 | a root stays put; a side chat recovers | `2` | `1` | `2` |
| 9 | both pull request exemptions, nested | `1` | `0` | `0` |
| 10 | a task's two new columns line up with their values | `27 27 True True` | `26 26 False True` | `30 30 True True` |
| 11 | and are read back | `4 3 2` | `1 3 0` | `4 3 2` |
| 12 | Loom's refs stay out of the branch picker's check | `1` | `0` | `0` |
| 13 | guard: index refresh, with upstream's `now` | `2` | `1` | `2` |
| 14 | guard: prune, on upstream's new body | `2` | `1` | `2` |
| 15 | guard: edit 7 | `1` | `0` | `0` |
| 16 | guard: edit 8 | `1` | `0` | `0` |
| 17 | guard: every checkpoint write | `9` | `7` | `7` |
| 18 | guard: edits 1 and 2, before Git is asked | `2` | `0` | `0` |
| 19 | the batch waits for the local read | `1` | `0` | `0` |
| 20 | edit 9 | `1` | `0` | `0` |
| 21 | edit 10 | `0` | `1` | `1` |
| 22 | edit 11: wired, and gone from upstream's function | `1 0` | `0 0` | `0 1` |
| 23 | edit 13 | `1 0` | `0 1` | `0 1` |
| 24 | edit 15 | `1 0` | `0 1` | `0 1` |
| 25 | edit 16, both halves | `1 1` | `0 0` | `0 0` |
| 26 | thread search is rebuilt after a clean-up (R51) | `1` | `1` | `1` |
| 27 | the keep-awake latch | `2` | `1` | `2` |
| 28 | the server part's test exists | `1` | `0` | `0` |

Appendix E's check R111 expects four `refuseForeignHomeSideEffect("` lines in `GitVcsDriverCore.ts`. With edit 7 the number is **5**. Its other counts for this zone's files hold on the resolved copies.
