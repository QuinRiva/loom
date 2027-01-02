## 5. Toolchain, Node, migrations and the launcher

Written in S0 on 2 Jan 2027, on sloth. Four things matter before a session runs anything:
upstream now wants Node 26.15.1, which no process on sloth runs, so each command of this pull
puts a private copy first on its path (5.3); Effect, Vite+ and the type checker all move (5.1);
the first boot runs nineteen upstream migrations and Loom's 1079, all small here (5.5); and the
launcher's protocol stays 4, so the deploy is an ordinary one (5.6).

### 5.1 Toolchain

Read from root `package.json` and `pnpm-workspace.yaml` at each ref.

| Item | `$B` | `origin/main` | `$U` and trial | What it means here |
| --- | --- | --- | --- | --- |
| Node, root `engines.node` | 26.14.0 | 26.14.0 | **26.15.1** | #62945, for Node's December security fixes. 5.3 |
| Node, `apps/server` `engines.node` | `^22.16 \|\| ^23.11 \|\| >=24.10` | the same | **`^24.24 \|\| >=26.15`** | #68529. Sloth's 26.13.1 and the cockpit's 26.14.0 both fall outside it. 5.3 says why both still run it |
| pnpm | 12.26.0 | 12.26.0 | 12.26.0 | sloth has 12.26.0, a native program that needs no Node of its own |
| Vite+ | 1.9.0 | 1.9.0 | **1.12.0** | #65247. Brings Oxlint 1.99.0 (from 1.96.0) and TypeScript's native checker at 7.1.0 (from its beta). The `vp` on sloth's path is a global 1.9.0; it installs, then the worktree's own 1.12.0 does everything else |
| Vite core | 8.4.0 | 8.4.0 | **8.4.5000** | with Vite+ |
| Oxfmt | 0.81.0 | 0.81.0 | 0.81.0 | upstream pins it under Vite+ 1.12.0, so nothing reformats |
| Vitest, `@vitest/browser` | 5.1.2 | 5.1.2 | 5.1.2 | |
| Type checker and Effect rules, `@effect/tsgo` | 0.76.2 | 0.76.2 | **0.80.0** | the same rule names, some reporting more; B.1 lists the rule changes and counts |
| knip | 6.53.0 | 6.53.0 | 6.53.0 | same patch |
| Effect | 4.2.0 | 4.2.0 | **4.2.2** | #64888. `effect` and `@effect/platform-node-shared` only; the other `@effect/*` packages stay 4.2.0 and a new `@effect/sql-d1` 4.2.1 serves `infra/status` |
| pi | 1.10.0 (type only) | **1.11.0** (catalog, patched) | 1.10.0 (type only) | Loom is ahead of upstream. Upstream's pin is deleted so that one pi resolves (DL-4537) |
| Playwright | 1.64.1 | 1.64.1 | 1.64.1 | newly patched; the headless Chrome version does not move |

Other version moves are dependencies: General Translation 12.0.0 stable (#59024), Cursor SDK 1.7.0 (#63729), BetterOffice 0.8.0, `ffi-rs` 1.3.7, `claude-agent-sdk` 0.3.326, Electron 44.13.3 (desktop only). `@clerk/backend` leaves the tree (#63131).

**New workspace packages:** `packages/provider-copilot` (GitHub Copilot through its SDK, #64534), `packages/source-control-bitbucket-data-center` (#64339), `infra/status` (upstream's status page, never built by Loom). The deploy still builds the server and web client only: `t3`'s `build` task is `node scripts/cli.ts build` after `@t3tools/web#build`, as before.

**Package tests changed shape.** Every package now gets its `test` command from a shared file, `vite.package.config.ts`, not from `package.json`. Run `vp test run` in the package directory. The old `--config ../../vite.config.ts --dir .` form in last week's suite list is obsolete.

### 5.2 Patches

The merged workspace names **63 patch files** and `patches/` holds exactly those 63. Ten are new, twelve changed and three were re-cut for a new version this week, all upstream's except the one conflict. Loom's three still match the versions that resolve; B.1 has the table and the resolution of the one conflicted patch.

### 5.3 Node

#### Where the pin lives

| Place | What it does on another version |
| --- | --- |
| root `package.json` `engines.node`, exact `26.15.1` | nothing stops. `pnpm install` has been run with this pin unmet on sloth twice: releases `8124321` and `2ef05e5` both pin 26.14.0 and were installed and built here on 26.13.1 |
| `apps/server/package.json` `engines.node`, `^24.24 \|\| >=26.15` | the same kind of field, on a workspace package. Also read by the desktop app when it starts a server over SSH or in WSL, which Loom does not use |
| `apps/server/vite.config.ts` and `apps/server/scripts/cli.ts` | **refuse**, but only when building upstream's single-file executable (`T3CODE_PACK_EXE`). Neither Loom's deploy nor this pull does |
| `.github/actions/setup-ci-deps`, `.github/workflows/release-desktop.yml` | read the root pin; nothing to edit |
| `deploy/home/move-to-loom-deploy.sh` | **refuses** on any difference, but it is the one-time script that moved sloth onto `loom-deploy` on 3 Dec. Nothing runs it again |

There is no `.node-version`, `.nvmrc` or `devEngines` at any ref. The one check the server itself made at start (that `node:sqlite` was new enough) was removed by #68529, so **no code in the merged server looks at the Node version**.

#### What sloth has

| Node | Where | Who uses it |
| --- | --- | --- |
| 26.13.1 (with pnpm 12.26.0) | `~/.local/share/loom-home/node-v26.13.1-linux-x64/`, an unpacked official tarball | the Loom service, `loom-deploy` and every release build: `path` in `~/loom-releases/deploy.json`, `PATH` in `loom-home.service` |
| 26.7.0 | `~/.nvm/versions/node/v26.7.0/`, nvm's default | agent shells: first on their path |
| 22.17.1 (nvm), 20.18.1 (`/usr/bin/node`), 24.22.3 (Vite+'s own) | | nothing in this pull |

`fnm`, `volta`, `mise` and `n` are not installed. The global Vite+ is set to use the Node it finds on the path (`nodeShimMode: system_first`), so it follows the recipe below.

#### The recipe

A private unpacked tarball, put first on the path of each command and nowhere else. It was chosen over `nvm install` because nvm would put 26.15.1 beside the version agent shells share and invite its becoming the default. Nothing of the machine's changes: no profile, no default, no file outside `~/.cache/loom-pull21/`.

One-time setup, **already done on 2 Jan** (35 MB down, 233 MB unpacked):

```sh
mkdir -p ~/.cache/loom-pull21 && cd ~/.cache/loom-pull21
curl -fsSLO https://nodejs.org/dist/v26.15.1/node-v26.15.1-linux-x64.tar.xz
curl -fsSLO https://nodejs.org/dist/v26.15.1/SHASUMS256.txt
grep ' node-v26.15.1-linux-x64.tar.xz$' SHASUMS256.txt | sha256sum -c -
tar -xJf node-v26.15.1-linux-x64.tar.xz
```

Every command of the pull that runs `node`, `pnpm`, `vp` or `git commit` (the commit hook runs `vp`) starts with the prefix, because each tool call is a new shell:

```sh
export PATH="$HOME/.cache/loom-pull21/node-v26.15.1-linux-x64/bin:$PATH"; <command>
```

Tried, with its output:

```
node-v26.15.1-linux-x64.tar.xz: OK
$ export PATH="$HOME/.cache/loom-pull21/node-v26.15.1-linux-x64/bin:$PATH"; node -v; pnpm -v
v26.15.1
12.26.0
$ docs/upstream-sync/46-cadence-pull-21-20270102/tools/heavy.sh deploy-node-probe 256M bash -c 'node -v; command -v node pnpm vp'
v26.15.1
/home/quinriva/.cache/loom-pull21/node-v26.15.1-linux-x64/bin/node
/home/quinriva/.local/share/loom-home/node-v26.13.1-linux-x64/bin/pnpm
/home/quinriva/.local/bin/vp
```

A later call without the prefix still printed `v26.7.0`, and the service's Node is untouched. pnpm comes from the service's folder further down the path and is the pinned version. After the install, the worktree's own `node_modules/.bin` supplies `vp` 1.12.0. When the pull is finished, `rm -rf ~/.cache/loom-pull21` removes everything.

A session that wants to see what the **deploy** will do uses the service's Node instead: `PATH="$HOME/.local/share/loom-home/node-v26.13.1-linux-x64/bin:/usr/local/bin:/usr/bin:/bin"`, the exact `path` of `deploy.json`.

#### Will the release start on 26.13.1?

Yes, by reading; S3 proves it. The package manager warns and goes on (the two releases above), no code checks the version, no package in upstream's lockfile excludes 26.13.1 (every `engines` field was compared), and 26.13.1 has the same SQLite (3.54.1) and module ABI (147) as 26.15.1. A search of upstream's server and packages finds no use of the calls Node added in 26.14 (`mkstemp`, `crc32c`, a child process's `timedOut`).

What is true is that upstream no longer tests or supports it, and that 26.15.0 is a security release: four fixes rated high (two in TLS, one in HTTP/2, one in reading PEM files). So the deploy does not need a newer Node, and moving the service to 26.15.1 is worth doing soon, as a separate act that is Carl's to approve. `deploy.md` carries the line and the steps.

### 5.4 What the install and the deploy fetch

Upstream's lockfile has 167 package versions that `origin/main`'s has not, **73 of them for this machine** (eight are pi 1.10.0, which Loom does not install). The large ones by kind: Oxlint, Vite+ and `tsrs` binaries, the Cursor and Claude SDKs, BetterOffice, `koffi` and the Copilot SDK. Sizes were not read. They go once into the shared store under `~/.local/share/pnpm` and are hard-linked from there. Nothing in `allowBuilds` became `true`, and no model or browser is downloaded by an install.

Later downloads, on first use: reading aloud fetches a new `audio.cpp` build on its first playback (#60974). The server's headless Chrome does not change.

### 5.5 Migrations 174 to 192, and Loom's 1079

**Ledgers.** Sloth, read in place on 2 Jan: `effect_sql_migrations` **173**, `loom_sql_migrations` **1078**. `origin/main` is at 173 and 1079, `$U` at 192. `Migrations.ts` and every migration file in the trial are byte-identical to upstream's. Three older files changed in their import lines only (064, 133 and a helper). Every number from 174 to 192 is used.

**Sloth's database:** 1.71 GB and a 65 MB write-ahead log, 4 KB pages, incremental auto-vacuum, no free pages.

**The check that matters most (DL-1251): does a migration drop, change or backfill something a Loom migration made or Loom code reads?** Clean on all nineteen. Four points were looked at closely:

- **180 rebuilds the message-search triggers, including those of a table Loom dropped** (1065 removed upstream's `orchestration_v2_message_search`). It asks first whether each table exists, so on an existing Loom database it rebuilds only the CJK index's five triggers. On a fresh database it runs before Loom's lane, and 1065 then drops the table and the same five trigger names. Without that guard, every message write would have failed.
- **185 drops `idx_orch_events_stream_sequence`.** `origin/main`'s `ThreadFind.ts` l.414 names that index in a query, and a query naming a missing index fails only when it runs. Loom never edited that file, so it merges as upstream's, which names another index. Every index the trial's code names with `INDEXED BY` (84 names) exists on sloth or is created by 174 to 192; proof below.
- **181 and 188 rewrite `search_text` on messages.** Loom's own search trigger fires only on `payload_json` and `streaming`, so it does not run.
- **178 adds `created_from_json` to `scheduled_tasks`**, the thread whose agent scheduled the task. Loom's 1075 added `prompt_author_thread_id` to the same table, the thread whose agent last wrote the prompt. Both stay; whether Loom still needs its own is a follow-up.

Cost classes: **I** index only, **C** a new column or table, **R** reads a whole large table, **W** rewrites rows.

| # | PR | What it does | Table, rows on sloth | Loom also touches it? | Class, first-boot cost on sloth |
| --- | --- | --- | --- | --- | --- |
| 174 `DeletedThreadIndex` | #62764 | partial index for the storage clean-up | threads, 1,310 (53 deleted) | no | I, instant |
| 175 `RunProviderInstanceIndex` | #62802 | index `(thread_id, provider_instance_id)` | runs, 4,816 | no | I, instant (192 rebuilds it) |
| 176 `WorkflowStepThreadIndexes` | #62716 | rebuilds the active-thread and settled-thread indexes with a workflow-step column | threads | no (no Loom migration names either index) | I, under 0.1 s |
| 177 `ProviderAutoUpdateReleases` | #62932 | new table | new | no | C, instant |
| 178 `ScheduledTaskCreatedFrom` | #62957 | `ADD COLUMN created_from_json` | scheduled tasks, 10 | **same table as 1075**, another column | C, instant |
| 179 `ContextHandoffWindowIndex` | #63652 | expression index holding the small part of each handoff | context handoffs, 15 | no | I, instant |
| 180 `ScopedMessageSearchThreadTriggers` | #57494 | drops and recreates search triggers | messages and threads, triggers only | **1065 dropped half of them**; guarded, above | C, instant |
| 181 `RefreshEscapeSearchText` | #58028 | re-reads messages that hold escapes or a stored search text, rewrites those that differ | messages, 15,442 (111 candidates) | 1062's triggers sit on the table and do not fire | R W, 0.1 s |
| 182 `WorkflowStepMessage` | #64395 | `ADD COLUMN message_id` | workflow steps, 0 | no | C, instant |
| 183 `DeletedThreadCleanupClaims` | #65508 | `ADD COLUMN deleted_thread_cleanup`, marks pending clean-ups, partial index | effect outbox, 3,997 (none pending) | no | C I, instant |
| 184 `LatestAuthoredMessageIndex` | #65709 | partial index on messages a person wrote | messages (1,722 match) | no | R I, 0.1 s |
| 185 `FewerEventIndexWrites` | #65096 | drops one event index, rebuilds another as partial | events, 38,423 (3,866 match) | no | I, 0.2 s |
| 186 `ResumingMessageIndex` | #65919 | partial index | messages (3,303 match) | no | R I, 0.1 s |
| 187 `RunningNativeSubagentIndex` | #65590 | partial index | subagents, 0 | no | I, instant |
| 188 `RefreshMultilineInlineCodeSearchText` | #65889 | re-reads every message with a backtick in JavaScript, rewrites those that differ | messages (6,979 candidates, 22 MB) | as 181 | R W, about 1 s: **the largest** |
| 189 `SharedSessionSubagentIndexes` | #66278 | rebuilds two indexes with one more column | provider threads, 1,280; subagents, 0 | no | I, instant |
| 190 `LaunchNotices` | #67080 | new table | new | no | C, instant |
| 191 `SubagentThreadIndex` | #68366 | index | subagents, 0 | no | I, instant |
| 192 `RunInstanceExecutionOrder` | #69051 | rebuilds 175's index with four more columns | runs, 4,816 | no | I, instant |
| Loom 1079 `LoomHumanSteps` | Loom #759 | new table `loom_human_steps`, two indexes | new | its own | C, instant |

**Estimate for sloth: 2 to 5 seconds, and it is an estimate.** It rests on two things: the scans behind 181, 184, 186 and 188, run read-only on the live file (0.04 to 0.07 s each, in a warm cache), and last week's 36 migrations on this machine, heavier ones, whose ledger times run from 04:52:09 to 04:52:10 on 23 Dec (the file was then half its present size). Because 185 is pending, the server first reads the whole file into the page cache with four `dd` processes; on a cold cache add a second or two. The runner's limit is 240 s.

**Estimate for the cockpit: 25 to 45 seconds, budget 90.** From last week's sizes there (7 GB, 182,000 messages, 90,000 events): about 15 to 20 s to read the file in, and message scans about twelve times sloth's. Nobody in this pull can measure it.

**Does this pull need a Loom migration? No** (DL-4541). Loom's head stays 1079 and the next free number is **1080** (open PR #708 still uses 1074, which is taken).

**Two things a resolution must keep, both in `persistence/Sqlite.ts` (zone b05).** Upstream split the setup into a CLI branch and a server branch. Loom's clause that also opens the gate when only a Loom migration is pending (DL-3513) now belongs in **both**, and the CLI's `runMigrationsAsOwner` must call Loom's two-lane runner. With only the server branch done, a CLI command would work against a database that still lacks Loom's newest table.

Checks:

```sh
U=acf6a7af00a8fcd76aad98a350a33bca03e21563
git show $U:apps/server/src/persistence/Migrations.ts | cmp - apps/server/src/persistence/Migrations.ts      # nothing
for f in $(git diff --name-only a2c6aa2394 $U -- apps/server/src/persistence/Migrations | grep -v '\.test\.ts'); do git show $U:$f | cmp - $f; done      # nothing
git grep -n 'idx_orch_events_stream_sequence' -- apps/server/src ':!apps/server/src/persistence/Migrations'      # nothing
git grep -n 'hasPendingLoomMigrations()' -- apps/server/src/persistence/Sqlite.ts      # the call must reach both branches' conditions
```

**Sloth has no `sqlite3` command.** Last week's read-backs use it. Here the same query runs through Python, read-only and in place:

```sh
python3 -c "import sqlite3,os,sys; c=sqlite3.connect('file:'+os.path.expanduser('~/.t3/loom-home/userdata/statev2.sqlite')+'?mode=ro',uri=True); [print(*r) for r in c.execute(sys.argv[1])]" "SELECT (SELECT MAX(migration_id) FROM effect_sql_migrations), (SELECT MAX(migration_id) FROM loom_sql_migrations)"
```

It prints `173 1078` today.

### 5.6 The launcher seam

Twenty-one upstream commits touch it. **The protocol stays 4** (`SERVICE_LAUNCHER_PROTOCOL`, and `SupportedLauncherProtocol` is still `3 | 4`), so an ordinary `loom-deploy deploy` holds on both machines. Every name Loom's deploy imports (`runner.ts`, `cli.ts`, `store.ts`, `LoomDeploy.ts`, `launcherSeam.test.ts`) exists at the same place in the trial. The only Loom edit in the area, the exported `decodeServiceState` in `cloud/serviceProtocol.ts`, merged by itself and keeps its `// loom:` comment (trial l.282).

What changed, and what it does to Loom:

- **Updates are refused under a launcher whose rollback is unsafe (#60715, #64576, #64658).** The new release's preflight looks at the launcher process and refuses if it is older than upstream's 17 Dec nightly or cannot be identified. This is the one change that could have blocked a Loom deploy, and by reading it does not. Sloth's launcher tells its server that it waits for migrations, and the preflight then skips the whole check. An older launcher (the cockpit's, if it has not restarted) reaches the check, which on Linux reads the second word of the parent's command line; for Loom that is the path of `bin.mjs`, so it concludes that no service launcher is asking and passes. If it ever did read a version, Loom's `100.*` sorts above the limit. The trial start does not exercise this; the first switch does, and a refusal there is a called-off deploy with Loom still up.
- **A rollback without room for the database waits instead of ending the service (#65392)**, a copy no longer starts again when the database shrank (#63498), and the copy's start and end are now logged (#63687): "Backing up the database before the update", "Copied the database in N s".
- **Hourly staging of upstream's newest server now happens only on a machine that was awake 22 hours in two of the last three days (#62756).** Sloth and the cockpit both are, so nothing changes: no upstream version sorts above `100.*`, and the download address in the service file leads nowhere.
- **Refused releases are remembered and shown to clients (#66385).** Loom offers none.
- Windows, macOS and btrfs fixes. Neither machine uses them.

**Which launcher is running.** On sloth: release `2ef05e5`'s, since the machine restarted on 28 Dec, so last week's launcher code (the copy taken while the old server still answers, the deadline that waits for migrations) carries this switch. The new launcher starts at the next restart of `loom-home`. On the cockpit: last week it was still pull 16's; not known since.

`launcherSeam.test.ts` pins the protocol number and drives the real launcher; S3 runs it.

### 5.7 The running release and a migrated database

**Still one way, and still through `loom-deploy` only.** Both machines run `2ef05e5`. Its server checks the ledger before it writes anything and stops at an id it does not know: "This T3 Code build does not support database migration 192_RunInstanceExecutionOrder. Its latest migration is 173." (`apps/server/src/persistence/Migrations.ts` l.594 to 599 in the release; the same code refused, untouched, when tested last week). `loom-deploy back` and the launcher's own put-back restore the copy of the database taken at the switch, so neither meets this; everything written in Loom since the switch is lost. Upstream's change this week is only that the message no longer comes with a stack trace.
