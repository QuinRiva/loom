## 5. Toolchain, Node, migrations and the launcher

Nothing in the toolchain moves this pull, and the host needs no step before
the deploy. What does change is the first boot: thirty-six upstream
migrations where pull 19 had four, on a database the running release cannot
open again afterwards (§5.5, [`deploy.md`](deploy.md)). The launcher's
protocol stays 4 and nothing on the host updates by itself (§5.6).

### 5.1 Toolchain

Nothing moves. Read from root `package.json` and `pnpm-workspace.yaml` at `$B`, `HEAD` and `$U`:

| Item | `$B` | `HEAD` | `$U`, trial | Notes |
| --- | --- | --- | --- | --- |
| Node (`engines.node`) | 26.14.0 | 26.14.0 | 26.14.0 | no `.node-version` at any ref; the host already runs v26.14.0 |
| pnpm (`packageManager`) | 12.26.0 | 12.26.0 | 12.26.0 | the host's `pnpm -v` is 12.26.0 |
| vite-plus | 1.9.0 | 1.9.0 | 1.9.0 | oxlint and oxfmt ride it |
| Vite core | 8.4.0 | 8.4.0 | 8.4.0 | catalog `vite` |
| `@vitest/browser` | 5.1.2 | 5.1.2 | 5.1.2 | |
| `@effect/tsgo` | 0.76.2 | 0.76.2 | 0.76.2 | |
| knip | 6.53.0 | 6.53.0 | 6.53.0 | |
| **Effect** | 4.2.0 | 4.2.0 | **4.2.0** | the Slack bridge links the release's `effect` and `@t3tools/contracts`; its 21 contract names and six method keys all exist in the trial; nothing to do |
| pi | none | 1.10.0 (catalog, patched) | 1.10.0 (`provider-pi` devDependency, #61862) | same version; Loom's catalog, patch and runtime dependency stay (§5.2) |

Manifest version moves this week are dependencies, not tools: alchemy 2.0.0-beta.88 with `@alchemy.run/aws` (#56694, #56763), `@clerk/*` (#55499), General Translation 12.0.0-samsara.21 across the board (#54122), Nitro UI 0.6.1 (#56676), electron 44.12.2 (`apps/desktop` only), `expo-camera` 58.0.14 (`apps/mobile`, #56216), and `culori`, `jszip`, `@pierre/icons` (#58484).

**New workspace packages.** `packages/terminal-ghostty` (#58484, the Ghostty terminal moved out of `apps/web`; source only, bundled by the web build) and `infra/state-key` (#56763, upstream's own infrastructure; installs with `infra/*`, never built by Loom). The deploy still builds the server and web only (`t3`'s build depends on `@t3tools/web#build`, `$U` `apps/server/vite.config.ts` l.96 to 99).

**The install stops on a duplicate key (DL-4008).** `pnpm-workspace.yaml` merges without a marker but holds `allowBuilds.protobufjs: false` twice: Loom's (trial l.29, for pi's transitive SDKs) and upstream's (l.35, #61862, now that upstream depends on pi). `yaml` reports "Map keys must be unique at line 35" and `js-yaml` "duplicated mapping key (35:3)", so `vp i` cannot read the workspace. The lead's first edit deletes Loom's line, and with it Loom's inert `"@google/genai": false` and its three-line comment (l.14 to 17; `@google/genai` 3.6.1 has no install script). B.1 has the parse check.

**New root scripts.** `dev:fake-github` (an upstream dev tool) and `html-render:generate`, which bundles `packages/shared/src/htmlRender/*.{css,js}` into the committed `assets.generated.ts` (#57576, #61881). Neither `build`, `check` nor the deploy's build runs it; `check:changed` runs it as `--check` when `@t3tools/shared` is affected, and it passes on the merged tree because Loom never edited those sources. `check`, `check:changed`, `build`, `test`, `prepare` and the pre-commit hook are unchanged.

### 5.2 Patches

**53 entries, 53 files.** The resolved `pnpm-workspace.yaml` names 53 patch files and `patches/` holds exactly those (`comm -3` empty); keep it so. Upstream changed 16 files under `patches/` this week, none of them one Loom edits:

| Patch | Whose | Version in the trial | Status |
| --- | --- | --- | --- |
| `@earendil-works__pi-coding-agent@1.10.0.patch` | Loom's | 1.10.0 | byte-identical to `HEAD`; upstream now pins the same pi (type-only, `provider-pi` devDependency, #61862), so the patch applies to the one resolved pi. Lockfile hash stays `6a567671…`. The workspace keeps Loom's catalog pair and patch entry (B.1 hunks @41, @311); upstream's devDependency line is deleted (DL-4009) |
| `@ff-labs__fff-node@0.11.0.patch` | upstream's file, Loom's `globAsync` edit | 0.11.0 | byte-identical to `HEAD`, untouched upstream; hash stays `669e640e…` |
| `@pierre__diffs@1.7.0-beta.4.patch` | upstream's file, two Loom edits | 1.7.0-beta.4 | byte-identical to `HEAD`, untouched upstream; hash stays `ae28dd3e…` |
| `infra/pi-patches/` 0002 to 0004 | Loom's | pi 1.10.0 | untouched; 0001 retired by #733 on `origin/main` |
| `nitro-ui-{cli,dev,renderer}@0.6.1` (renamed), `nitro-ui-navigation@0.6.1` (rewritten), `nitro-ui-bundler@0.6.1`, `nitro-ui-runtime@0.6.1` (new) | upstream's | 0.6.1 | #56676; `apps/mobile-nitro` only, but every install applies them |
| `@clerk__expo-native-components@1.1.3`, `@alchemy.run__test@2.0.0-beta.88` (renamed); `alchemy@2.0.0-beta.85` (deleted) | upstream's | as named | #55499, #56694 |
| `expo-camera@58.0.14`, `@pierre__trees@1.0.0` (new) | upstream's | as named | #56216 (phone camera), #59329 (right-to-left names in the file tree) |
| `node-pty`, `micromark-extension-llm-math`, `app-builder-lib`, `react-native-image-viewing` (modified) | upstream's | unchanged versions | upstream's hashes win in the lockfile |

After the lead's `vp i`, Loom's three hashes equal `HEAD`'s (B.1 step 13 has the check).

### 5.3 Node and pnpm

No change and no host step. `engines.node` is 26.14.0 and `packageManager` pnpm@12.26.0 at `$B`, `HEAD` and `$U`; the host has run Node 26.14.0 since pull 19 (`node -v` v26.14.0, `pnpm -v` 12.26.0 on 22 Dec). Every session, S3 included, runs on the host's active Node; S3 records `node -v`. The home Loom's version guard (`deploy/home/move-to-loom-deploy.sh`) sees the same versions as last pull.

### 5.4 Dependencies the deploy installs

- **About 0.9 GB of new packages** for linux x64 (148 versions not in `HEAD`'s lockfile; 1.75 GB across all platforms; npm `dist.unpackedSize`). The largest: `@cloudflare/workerd-linux-64` 1.20261117.1 (162 MB, a bump of an installed package), `@distilled.cloud/aws` (159 MB) and `@alchemy.run/aws` (61 MB) for `infra/state-key`, `nitro-hermes` 0.6.1 (147 MB) and `nitro-networking` 0.6.1 (60 MB) for `apps/mobile-nitro`, `@distilled.cloud/cloudflare` rc.23 (63 MB). The deploy's `pnpm install --frozen-lockfile` fetches them once into the shared store on `/`, hard-linked into each release; the APK build's install fetches them once into its own store on `/mnt/fast`. None is loaded by the server.
- **No model or binary downloads.** No new `allowBuilds: true` entry; `onnxruntime-node` stays 1.31.1 (already in the store); electron 44.12.2's binary is fetched only by `ensure:electron`.
- **`expo-camera` 58.0.14** enters the phone app's native build with a patch (#56216); the mobile section owns what it changes in the APK.
- **Network:** nothing new; the install already reaches the npm registry.

### 5.5 Migrations 138 to 173 on the cockpit's database

`Migrations.ts` and all 36 new files are byte-identical to upstream's in the trial. One existing file changed: 134, paging order only (#58296); the cockpit's data matches a fresh install's. Each upstream migration runs in its own transaction with an `Upgrading database (n of 36)` line (`, long step` on 139, 149, 153, 161, 163, 165, 168 and on step 1 when the prefetch runs); then Loom's lane runs 1078 in one batch with "Loom migrations ran successfully".

Cockpit, 22 Dec: ledgers `effect_sql_migrations` **137**, `loom_sql_migrations` **1077**. `statev2.sqlite` is 6.8 GB plus a 128 MB WAL, `auto_vacuum` incremental, free list empty.

**DL-1251's check** (does a migration drop, alter or backfill anything a fork migration created or Loom runtime reads?): clean on all 36. The one Loom reader that breaks is `loom-migrate`'s import, on 161's new table (DL-4041, S2a: the table joins `TRIGGER_MAINTAINED_TABLES` in `apps/server/src/cli/loomMigrate.loom.ts`, because it is `WITHOUT ROWID` and kept by triggers). Two notes on what does not break:
- 163's CJK index stays (DL-4042). It has no Loom reader, like 069's index that 1065 dropped, but it costs almost nothing here: one message of 181,726 has CJK pairs; the thread triggers' condition costs about 15 µs per thread update (26,571 thread events in the last day). Loom's search trigger fires only `OF payload_json, streaming`, which 163's update never touches, and 1065 drops only 069's names, so a fresh install keeps 163's table as the cockpit will.
- Every `INDEXED BY` in the merged code (74 names) exists on the cockpit or is created by 138 to 173.

| # | PR | What it does | Table, cockpit rows | First-boot cost |
| --- | --- | --- | --- | --- |
| 138 `ActiveShellIndexDelegatedFrom` | #55451 | drop and recreate 098's active-shell index with `delegatedFrom` keys | threads, 9,350 | under 0.5 s |
| 139 `TurnItemFoldPlanningIndexes` | #55491, #57964 | two partial covering indexes on turn items (window by ordinal, fold by run), one on nodes `(node_id, root_node_id)` | turn items 752,232 (3.0 GB); nodes 595,638 | **the big one**: replay 31 s cold, 5.5 s warm, plus about 0.45 GB of index written |
| 140 `LimitRecoveryWakeIndex` | #55500 | partial expression index | threads | under 0.5 s |
| 141 `PendingHandoffIndex` | #55565 | partial index | threads | under 0.5 s |
| 142 `ThreadWorktreeLookupIndex` | #55612 | expression index on `worktreePath` | threads | under 0.5 s |
| 143 `IssueThreadIndex` | #55662 | partial index | threads | under 0.5 s |
| 144 `ScheduledTaskSendMode` | #52176 | `ADD COLUMN send_mode TEXT NOT NULL DEFAULT 'queue'`, `last_run_queued` | scheduled tasks, 4 | instant |
| 145 `SubagentResultTransferIndex` | #55819 | partial index | context transfers, 292 | instant |
| 146 `EffectOutboxPruneIndex` | #55953 | partial index | effect outbox, 1,973 | instant |
| 147 `WorkflowStepThreadIndex` | #55934 | partial index | workflow steps, 0 | instant |
| 148 `HomeWidgets` | #56206 | create `home_widgets` | new | instant |
| 149 `HomeWidgetInlineWorkOutput` | #56597, #57964, #57982, #58234, #59936 | backfill `inline_work_output = 1` for widget calls since 15 Dec | turn items; 0 match | 0.1 s |
| 150 `ActiveThreadGroupIndex` | #57981 | expression index | threads | under 0.5 s |
| 151 `WebhookTaskDueIndex` | #58020 | index | webhook pending, 0 | instant |
| 152 `GuestShareLookupIndex` | #58310 | expression index | threads | under 0.5 s |
| 153 `RunUpdatedEventIndex` | #58328 | partial index on `run.updated` events | events, 56,521 to 71,832 (102 MB) | 0.1 s read |
| 154 `WorkflowRunsByWorkflowIndex` | #58323 | index | workflow runs, 0 | instant |
| 155 `WorkflowExpiryIndexes` | #58437 | two indexes | workflow mail and signals, 0 | instant |
| 156 `WorkflowRunningStepIndex` | #58476 | partial index | workflow steps, 0 | instant |
| 157 `FreshContextRunIndex` | #58483 | partial index | runs, 17,051 | under 0.2 s |
| 158 `WorkflowRunsParentWaitIndex` | #58485 | drop `workflow_runs_parent`, create `(parent_run_id, parent_wait)` | workflow runs, 0 | instant |
| 159 `LiveRunForkIndex` | #58492 | partial expression index | threads | under 0.5 s |
| 160 `ProjectSettledThreadsIndex` | #58487 | covering expression index | threads | under 0.5 s |
| 161 `TimelineHistoryReadIndexes` | #58816 | create `orchestration_v2_projection_turn_item_ordinal_buckets` (`WITHOUT ROWID`), backfill from turn items, three triggers on turn items, an index on run attempts | turn items; about 21,100 bucket rows; run attempts 17,120 | about 1 s |
| 162 `LegacyCommandReceiptsIndex` | #59633 | partial index | command receipts, 139,651 | under 0.5 s |
| 163 `ThreadMessageCjkSearch` | #59700 | `ADD COLUMN cjk_bigrams`, contentless FTS5 `orchestration_v2_message_cjk_search`, five triggers, backfill of messages with CJK letters | messages, 181,726 (302 MB); 1 gets pairs | 1.3 to 1.6 s |
| 164 `ProviderThreadNativeIdIndex` | #59796 | covering partial index | provider threads, 9,048 | under 0.2 s |
| 165 `ProviderTurnUsageIndex` | #60009 | expression index | provider turns, 16,940 | under 0.2 s |
| 166 `PendingMergeBackTransferIndex` | #60161 | partial index | context transfers, 292 | instant |
| 167 `RemoteDelegatedTaskIndex` | #60226 | partial index | subagents, 0 | instant |
| 168 `TurnPlanningIndexes` | #60257 | `ADD COLUMN model_anchor`, backfill completed runs (correlated lookup of each run's prompt through `message_ordinal_idx`), five triggers on runs and turn items, three indexes on runs | runs 17,051 (15,831 set) | 1 to 4 s |
| 169 `LiveWindowReadIndexes` | #60515 | eight indexes | run attempts 17,120, provider turns 16,940, checkpoints 21,759 | under 1 s |
| 170 `TaskFolderBaseBranch` | #60870 | `ADD COLUMN base_branch` | task folders, 0 | instant |
| 171 `DeletedThreadWorktreeIndex` | #61087 | partial index | threads | under 0.5 s |
| 172 `PullRequestWatchCandidateIndex` | #61170 | partial index | threads | under 0.5 s |
| 173 `RemoteResultIndex` | #60670 | partial expression index | subagents, 0 | instant |
| Loom 1078 `ClearLooksWedgedFlags` | Loom #701 | drop `needs_guidance` from threads whose flag came from the retired check | `loom_thread_workstream`; 4 match | instant |

**Estimate: 20 to 60 s; budget 90 s**, inside the runner's 240 s start limit, which also covers about 7 s of boot. Before step 1 the server reads the file into cache (`migrationPrefetch`, four `dd` readers, because 139 is pending): 15 to 20 s cold, then 139 reads warm. Index sorts spill to `SQLITE_TMPDIR` (`/dev/shm` on the cockpit, RAM) under upstream's `temp_store = FILE`. The database grows by about 0.5 GB. Hand-off to listening: **about 1 to 2 minutes** (`deploy.md` item 7, with what happens past the limit).

**Old code on the new schema (DL-4039):** `8124321` refuses (#54688) before writing; rollback is through the deploy tools only (`deploy.md` item 12).

**Loom's ledger and upstream's gate (DL-3513, DL-4017, DL-4040).** The S1 platform lane puts Loom's both-ledgers clause on upstream's new `temp_store = FILE` block (DL-4017). This first boot runs both lanes because upstream's ledger is behind, so it does not prove the gate (DL-4040). §10 boot 3 does (a home at 173 / 1077 reaches 1078), and so, unchecked, does the deploy's own trial start. #721 item 4 stays open.

**Does this pull need a fork migration?** No. Loom's head is 1078 (#701, already on `main`). Open #708 is held until the pull ships and then takes 1079.

### 5.6 The launcher seam

The protocol stays 4: `SERVICE_LAUNCHER_PROTOCOL = 4`, `SupportedLauncherProtocol = 3 | 4` (`$U` `apps/server/src/cloud/serviceProtocol.ts` l.6 to 9). `launcherSeam.test.ts`'s pin holds, and the deploy is an ordinary `loom-deploy deploy` under the installed launcher.

Upstream's changes this week (sixteen first-parent commits over `serviceLauncher.ts`, `selfUpdate.ts`, `pinnedRuntime.ts`, `serviceProtocol.ts`, `serviceLauncherClient.ts`, `servicePreflight.ts`):
- **Long migrations** (#59933): the server sends `{type: "migrating"}` every minute while migrating, and a current launcher restarts its trial deadline on each one. The context gains `waitsForMigrations`. Both are optional; the protocol number is unchanged.
- **A preflight refusal** (#59972): a database below migration 139 and over 32 GiB is refused under a launcher that does not wait for migrations. The cockpit is 6.3 GiB and passes. After this deploy it is past 139, so the check never applies again.
- **Backups:**
  - taken while the old server still answers (`startOnlineDatabaseBackup`; reflinked first on btrfs and XFS, #60023);
  - waiting out other processes and keeping WAL commits (#58112, #58198);
  - restored safely while another process holds the file (#58013);
  - after a failure, kept as `<id>.retained` until the next update request (#57965);
  - refused when they cannot fit in btrfs metadata (#59121).
- **Hourly staging of the newest server** (#55829), symlinked homes (#61339), and IPC sends that ignore a disconnected child (#59600).

What Loom's deploy imports, all present with the same names at `$U` and in the trial, with no conflict marker in any of these files:
- `runner.ts`: `decodeServiceLauncherChildMessage`, `decodeServiceLauncherContext`, `decodeServiceLauncherParentMessage`, `SERVICE_LAUNCHER_CONTEXT_ENV`, `ServiceUpdateRecord`.
- `cli.ts`: `decodeServiceState`, `parseServiceState`, `SERVICE_LAUNCHER_PROTOCOL`, `writeServiceState`.
- `store.ts`: `SERVICE_STATE_FILE`.
- `LoomDeploy.ts`: `ServerSelfUpdate`, `resolveServiceLauncherMode`.
- `launcherSeam.test.ts`: `prunePinnedRuntimes`, `Launcher`, `readServiceState`, `writeServiceState`.

The one exception is `decodeServiceState`, still unexported at `$U`. Pull 18's re-export survives in the trial (`serviceProtocol.ts` l.254 to 255, `// loom: exported; loom-deploy reads the launcher state file`): an automatic merge, nothing for S1 to do.

**Loom's runner and `migrating`.** The new server sends `migrating` to the runner, its parent under Loom. The runner decodes it and ignores it, so its own 240 s start limit (`deploy.json` `startTimeoutSeconds`) still applies. That is enough at this pull's estimate (§5.5). Restarting the runner's timer on `migrating` is a follow-up.

**None of the new launcher code runs at this switch.**
- The running launcher is pull 16's (PID 1588, from `20261125-035828-ef40088`, removed on 7 Dec), carried in memory as at the last three switches. The new code starts at the next `loom-cockpit` restart.
- Under it, the online backup shortens the outage. Loom's kept copies stay intact: the runner hard-links the published backup into `kept/<id>` before acceptance, and the launcher still discards its own copy after commit.
- Upstream's hourly staging runs inside Loom's server but stages nothing: no upstream version is above Loom's `100.*`, and downloads would go to the dead `T3CODE_RELEASE_BASE_URL`.
- Upstream's runtime prune looks only in `~/.t3/cockpit/runtime/versions/`, whose entries are all links into `~/loom-releases/releases/`, and it skips links, so it cannot touch Loom's releases or kept copies.
- The hourly check is left as shipped (DL-4050).
- Provider CLI auto-update (#55152) is off by default.
- The Node binary the service runs is unchanged: `~/.n/bin/node`, v26.14.0.

`launcherSeam.test.ts`: all twelve cases hold by reading; S3 runs it.

**Merged PR #699** (on `main`, rides along) makes release clean-up keep the running launcher's folder. That folder is already gone, so this deploy's clean-up is unchanged.
