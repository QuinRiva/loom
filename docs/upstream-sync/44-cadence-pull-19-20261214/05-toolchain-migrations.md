## 5. Toolchain, Node, migrations and the launcher

### 5.1 Toolchain

Every version that moves, read from root `package.json` and `pnpm-workspace.yaml` at `$B`, `HEAD` and `$U` (`HEAD` equals `$B` on every row):

| Item | Before (`$B`, `HEAD`) | After (`$U`, trial) | PR | Notes |
| --- | --- | --- | --- | --- |
| vite-plus | 1.8.0 | 1.9.0 | #50493 | catalog `vite-plus`; oxlint and oxfmt move with it |
| Vite core | `@voidzero-dev/vite-plus-core@8.3.8001` | `@8.4.0` | #50493 | catalog `vite` |
| `@vitest/browser` | 5.1.1 | 5.1.2 | #50493 | override and patch (renamed, content identical); `@vitest/browser-playwright` 5.1.2 in `apps/web` |
| Node (`engines.node`) | 26.13.1 | 26.14.0 | #50496 | host step in §5.3 |
| pnpm (`packageManager`) | 12.14.0 | 12.26.0 | #50495 | corepack fetches it, §5.3 |
| `@effect/tsgo` | 0.67.1 | 0.76.2 | #53347 | root devDependency; the type check now runs inside the lint pass (`effect-tsgo vp check`, DL-3507) |
| knip | 6.34.0 | 6.53.0 | #50551 | patch replaced by a smaller one (§5.2) |
| Nitro UI (`nitro-ui-*`, `nitro-hermes`, `nitro-mmkv`, `nitro-networking`) | 0.3.0 | 0.4.0 | #50512 | `apps/mobile-nitro` only; patches in §5.2 |
| `oxc-transform-react` | `~0.152.0` | `~0.156.0` | #50522 | `apps/web` devDependency (B.1 hunk @123) |
| micromark | `micromark-core-commonmark` 2.0.3, `micromark-extension-gfm-footnote` 2.1.0 (unpinned) | same versions, now pinned in `overrides` and patched | #54811 | a long run of `]` froze the parser; Loom's MDX chain already resolved these versions, so it gets the fix with no version move |
| **Effect** | 4.2.0 | **4.2.0** | none | unchanged, `effect@4.2.0` patch unchanged; the Slack bridge (which links the live release's `effect` and `@t3tools/contracts`) needs nothing, and all 21 contract names and 6 method keys it imports exist in the trial |

**New workspace dependencies.** `onnxruntime-node` 1.31.1 in `apps/server` (#53104, the dictation clean-up) and `pg` 8.23.1 in `infra/relay` (#50703); §5.4 has sizes. No new workspace package: `apps/mobile-nitro/bundler` (#50646) is a source folder, not a package.

**The install stops on a duplicate key (DL-3510).** `pnpm-workspace.yaml` merged without a marker but holds `allowBuilds.onnxruntime-node: false` twice: Loom's (trial l.29 to 31, thread-search embedder, `67e2374a4d8`) and upstream's (l.35 to 36, #53104). `js-yaml` reports "duplicated mapping key (36:3)" and `yaml` "Map keys must be unique at line 36", so `vp i` cannot read the workspace. The lead's first edit deletes Loom's three lines; upstream's line has the same value.

**Two `onnxruntime-node` builds cannot share one process (DL-3511).** Loom's local thread-search embedder (`@huggingface/transformers` 4.3.0 in `apps/server`) pins `onnxruntime-node` 1.30.0 exactly; so does every transformers release up to 4.4.0-next.1. Upstream's clean-up worker loads 1.31.1. Both native bindings link `libonnxruntime.so.1` by that name (`readelf -d`), so whichever loads first is the only runtime the process gets. Measured with the real 1.30.0 install and the 1.31.1 registry build and a 65-byte identity model: either order fails the second load with `version 'VERS_1.31.1' not found` (or the 1.30 equivalent), in the main thread and in a worker. Nothing crashes: the clean-up reports failed and leaves the transcript as is, or thread search falls back to word matching. Carl's cockpit embeds through Vertex and never loads 1.30.0; fresh installs, dev instances and S3 slices default to `local` (`packages/contracts/src/settings.loom.ts` l.164 to 167). The lead adds, under `overrides` after the `@types/hast` override: `# loom: @huggingface/transformers pins onnxruntime-node 1.30.0 and the dictation clean-up (#53104) loads 1.31.1; both name libonnxruntime.so.1, so one process can load only one. Transformers uses only InferenceSession and Tensor.` then `"@huggingface/transformers>onnxruntime-node": 1.31.1`. Transformers calls only `InferenceSession` and `Tensor` (`transformers.node.mjs` l.12613, l.12698). After `vp i`, `ls node_modules/.pnpm | grep onnxruntime-node` lists only 1.31.1, and S3's fresh-home boot reports stored embeddings. Delete the override once a transformers release depends on 1.31 or later.

**vite-plus 1.9.0 withholds `*_TOKEN` and `GITHUB_*` from cached tasks** (#50493: `apps/marketing/vite.config.ts` now passes `GITHUB_TOKEN` through `untrackedEnv`, `scripts/lib/cached-tests.ts` passes `GITHUB_ACTIONS` and `GITHUB_STEP_SUMMARY`). Checked by `git grep` of Loom's task definitions and scripts: no Loom task reads a token variable. Not checked exhaustively: a Loom test that reads `GH_TOKEN` or similar under a cached `vp test` run would see it unset. Its oxfmt also prints `if (!(` … `))` on one line (#50493 reformatted `antigravityCallback.ts`), so S2's `vp fmt` reformats Loom files with that shape.

### 5.2 Patches

**50 entries, 50 files.** `patches/` holds 48 files at `HEAD`, 49 at `$U` and 50 in the trial (`$U`'s plus Loom's pi patch). Every trial `patchedDependencies` entry names a file that exists and every file is named (`comm` of the two lists is empty); keep it so after the lead's edits. `vp run check:changed` runs its unused-patch check whenever a dependency file changes.

| Patch | Whose | Version in the trial | Status |
| --- | --- | --- | --- |
| `@earendil-works__pi-coding-agent@1.6.1.patch` | Loom's (added) | 1.6.1, unchanged | byte-identical to `HEAD`; applies as on the cockpit today. Open PR #698 retires one of its parts |
| `@ff-labs__fff-node@0.11.0.patch` | upstream's file, Loom's `globAsync` edit (`4e4c83b5027`, #608) | 0.11.0, unchanged | byte-identical to `HEAD`; upstream did not touch it. The lockfile hash is Loom's (`669e640e…`) and `vp i` re-derives it |
| `@pierre__diffs@1.7.0-beta.4.patch` | upstream's file, two Loom edits | 1.7.0-beta.4, unchanged | the one conflicted patch (B.1), resolved below |
| `knip@6.53.0.patch` (was `knip@6.34.0.patch`) | upstream's | 6.53.0 | #50551 shrank it to the config-reload fix |
| `@vitest__browser@5.1.2.patch` (was 5.1.1) | upstream's | 5.1.2 | renamed, content identical |
| `micromark-core-commonmark@2.0.3.patch`, `micromark-extension-gfm-footnote@2.1.0.patch` | upstream's, new | as named | #54811 |
| `nitro-ui-cli`, `-renderer`, `-navigation` `@0.4.0` (were 0.3.0), `nitro-ui-dev@0.4.0` (new); `nitro-ui-bundler@0.3.0` deleted | upstream's | 0.4.0 | #50512, #50550; the bundler patch is now a bundler plugin (#50646) |
| `@legendapp/list`, `@muse-code/sdk`, `@react-native-menu/menu`, `electron-updater`, `micromark-extension-llm-math` | upstream's, re-cut | unchanged versions | upstream's hashes win in the lockfile |

**`@pierre/diffs`.** Loom carries two edits in upstream's patch: the `dist/components/VirtualizedFileDiff.js` section (pull 16, `3e54f68fa22`: anchor the viewport before an edit session's measured rows are dropped, so Escape does not make the view jump) and one hunk in the `dist/editor/editor.js` section (#665, `ff595b08f1c`, issue #611: closing the find panel returns focus to the file text, so the next key no longer lands in the chat composer). The second merged without a marker (trial l.331). #51939 adds a `dist/components/web-components.js` section (one stylesheet per document and an `adoptedCallback`, so a diff moved into a pop-out window keeps its styles). Both sides inserted a new section at the top of the file. Resolution: Loom's section (trial l.2 to 15), then upstream's (l.17 to 62), the three marker lines deleted. Dry-run against the registry tarball of `@pierre/diffs@1.7.0-beta.4`: `patch -p1 --dry-run` patches all 8 files with every hunk exact (no offset, no fuzz) and `git apply --check` is clean; `capturePendingLayoutAnchor` and the find panel's `getHostElement` exist in that tarball. The lockfile gets a hash that is neither side's; `vp i` applying the patch without error is S1's proof.

### 5.3 Node 26.13.1 → 26.14.0, pnpm 12.14.0 → 12.26.0

`package.json` `engines.node` moves to 26.14.0 (#50496) and `packageManager` to pnpm@12.26.0 (#50495). There is no `.node-version` at `$U` or in the trial. Upstream's reason is `node:sqlite` fixes in 26.14 (busy or locked backup steps retry; result rows share one object shape; bindings are no longer cleared before each run). No code at `$U` needs a 26.14-only API. Loom's own direct `node:sqlite` callers (`apps/server/src/loom/deploy/cli.ts` l.598, `apps/server/src/loom/economics/ProxyLogReader.ts`, `routerLogSeed.ts`) bind every parameter on each call, so the binding change does not reach them.

**Nothing enforces either version locally.** pnpm 12.14.0 installs a project whose `engines.node` is 26.14.0 with exit 0 and no warning (scratch probe); 12.26.0 was not tried, because it would need a download. Vite+'s local CLI runs on "the Node.js runtime already active in your shell" (`node_modules/vite-plus/docs/guide/local-cli.md` l.5); its managed runtime belongs to the global CLI's shims, which this host does not have.

**This host is the cockpit machine.** Node comes from `n` (`~/.n/bin/node` v26.13.1; 26.14.0 is not on disk). The deploy config (`~/loom-releases/deploy.json` `path`), the cockpit unit's `PATH` and the bridge put `~/.n/bin` first, and no release pins or downloads its own Node: `deploy/runtime/t3` execs `node` from `PATH`. So `N_PREFIX=~/.n /opt/conda/bin/n 26.14.0` moves S3, the deploy's build and every new shell at once. Running services take it at their next start: the server at the deploy's switch, the bridge when the deploy restarts it, the launcher at the next `loom-cockpit` restart. `N_PREFIX=~/.n /opt/conda/bin/n 26.13.1` reverses it. The ruling is Carl's (§8.1, "Node 26.14.0 on this host"). The recommended answer is pull 16's (DL-2414, "Upgrade the host now"): one command before S3. 

**Who runs on which Node (DL-3531).** Only S3 needs 26.14.0: its final full run and boots are the proof the deploy rests on. The S1 lead's `vp i`, S2a's and S2b's checks and tests, the eval and S4 run on the host's active Node, whatever it is; nothing refuses 26.13.1, the lockfile does not depend on Node, and S3 repeats every check and suite anyway.

**The command, if Carl has not ruled when S3 starts** (pull 16's recipe, DL-2323). `n` is not on an agent shell's `PATH` (it is `/opt/conda/bin/n`, on `PATH` only in a login shell), and without `N_PREFIX` it looks under `/usr/local`, where nothing is installed; a bare `n exec 26.14.0 …` fails with "command not found" or "not in downloads cache". So:

1. Once, after `df -h /`: `N_PREFIX=~/.n /opt/conda/bin/n download 26.14.0`. It fetches the version into `~/.n/n/versions/node/` (about 200 MB) without changing the active Node; `N_PREFIX=~/.n /opt/conda/bin/n rm 26.14.0` removes it.
2. Then every S3 command as `N_PREFIX=~/.n /opt/conda/bin/n exec 26.14.0 <command>` (the install, `vp run check`, knip, the builds, every suite, the boots of the merged tree). `n exec` puts that Node first on `PATH` for the command and its children. The boot of the running release's server (`881948a`) uses the host's active Node, as the cockpit does.
3. S3 records `N_PREFIX=~/.n /opt/conda/bin/n exec 26.14.0 node -v` (v26.14.0) in `s3-record.md`.

Checked on 14 Dec with the version that is on disk: `N_PREFIX=~/.n /opt/conda/bin/n exec 26.13.1 node -v` prints v26.13.1, and the same command without `N_PREFIX` fails with "not in downloads cache". If Carl has ruled "upgrade" before S3, the orchestrator runs `N_PREFIX=~/.n /opt/conda/bin/n 26.14.0` once and S3 needs no prefix; S3 still records `node -v`.

**pnpm needs no step.** `~/.n/bin/pnpm` is corepack 0.36.0's shim. It follows the checkout's `packageManager` and downloads `pnpm@12.26.0` into `~/.cache/node/corepack` on first use, without a prompt (it prompts only when `COREPACK_ENABLE_DOWNLOAD_PROMPT` is `1`). Its cache already holds 10.24.0 to 12.14.0 from earlier bumps. `vp i` keeps its own copy under `~/.local/share/vite-plus/package_manager/pnpm`.

**The home Loom.** `deploy/home/move-to-loom-deploy.sh` l.190 to 199 refuses unless the machine's Node and pnpm equal the release's exactly. Once `cockpit-live` carries this pull, a home machine not yet moved onto loom-deploy needs 26.14.0 and 12.26.0 first. Whether the move has happened was not verified.

### 5.4 Dependencies the deploy installs

- **`onnxruntime-node` 1.31.1**, a dependency of `apps/server` (#53104, dictation transcript clean-up). Tarball 115,391,311 B, 307,626,018 B unpacked (prebuilt binaries for every platform). Its postinstall (CUDA providers on linux-x64) is off in `allowBuilds`. The deploy fetches the tarball once into the shared pnpm store on `/`, hard-linked into each release, and once into the APK build's own store on `/mnt/fast`, since that install covers the whole workspace. The server loads it only in a worker when English dictation is cleaned on the server. That first use downloads a 26,975,342 B model from GitHub into `userdata/speech/cleanup/tagger-3`. The cockpit has no local speech model (`userdata/speech` is absent), so neither happens there. The two `onnxruntime-node` builds in one process are §5.1's.
- **`pg` 8.23.1**, a dependency of `infra/relay` (upstream's relay deploy). It installs with the workspace (`infra/*`): 100 KB of JavaScript, never loaded by the server.
- **Network:** nothing new. The install already reaches the npm registry; corepack's pnpm 12.26.0 is the one extra fetch.

### 5.5 Migrations 134 to 137 on the cockpit's database

`Migrations.ts` is byte-identical to upstream's in the trial (`cmp` prints nothing). It gains four entries; no existing migration is edited (`git diff --stat $B $U -- apps/server/src/persistence/Migrations ':!*13[4-7]*'` is empty). Each runs in its own transaction with an `Upgrading database (n of 4)` line.

Cockpit, 14 Dec 14:42: ledgers `effect_sql_migrations` **133**, `loom_sql_migrations` **1077** (1074 to 1077 arrived with `881948a` on 9 Dec). `statev2.sqlite` is 6,680,981,504 bytes plus a 134 MB WAL, `auto_vacuum` incremental, `sqlite_stat1` empty.

**DL-1251's check** (does a migration touch a table, index or trigger that a fork migration created or dropped, or that Loom runtime reads?): clean on all four.
- **134** writes only upstream's `search_text` column (from 081). Loom's search index (`loom_thread_search`, `apps/server/src/persistence/threadSearchIndex.loom.ts`) indexes raw `$.text`, and its message update trigger fires on `UPDATE OF payload_json, streaming` (l.136), so 134 fires no Loom trigger. Upstream's message-search triggers and table have been gone on the cockpit since 1065.
  - On a fresh database, 134 runs on an empty table before 1065, which then drops 069 and 130's objects as today.
  - Loom's index needs no refresh to match.
- **135** adds `scheduled_tasks.gate_script` beside Loom 1075's `prompt_author_thread_id`. The column order differs between the cockpit and a fresh database. The one positional copy in Loom (`threadTreeSlice.loom.ts` l.194, `INSERT … SELECT *`) clears `scheduled_tasks` rather than copying it (l.97).
- **136**'s three indexes are named by no Loom SQL and no `INDEXED BY`. An `INDEXED BY` on a dropped index is a hard error, so all 37 indexes named that way anywhere in `origin/main`'s server and packages were checked: each exists at `$U`.
- **137**'s index is upstream's own.
- No new table.

| # | PR | What it does | Cockpit rows / size | First-boot cost |
| --- | --- | --- | ---: | --- |
| 134 `RefreshLinkLabelSearchText` | #52612 | recompute `search_text` for settled messages whose text holds `](`, paging by `message_id`, 500 a page; update only those that differ | 179,253 messages (307.6 MB); 4,020 candidates; 49 rewritten | **0.7 s warm, 5.8 s cold** (read-only replay of its exact query and transform) |
| 135 `ScheduledTaskGateScript` | #50365 | `ADD COLUMN gate_script TEXT` on `scheduled_tasks` | 2 | instant |
| 136 `DropUnusedNodeAndTurnItemIndexes` | #54682 | drop `orchestration_v2_projection_nodes_parent_idx`, `…_nodes_provider_turn_idx`, `…_turn_items_provider_turn_idx` | 30.8 + 38.4 + 40.1 MB of index over 560,188 nodes and 712,019 turn items | under a second warm (each index walks in 0.02 to 0.03 s warm); a few seconds cold. 109 MB goes to the free list; `DatabaseStorage.ts`'s `incremental_vacuum` reclaims it later |
| 137 `EffectClaimIndex` | #55270 | recreate `orchestration_v2_effect_outbox_claim_idx` on `(status, available_at, created_at, effect_id)` | 4,787 rows, 3.4 MB | instant |

**136's plans.** `EXPLAIN QUERY PLAN` on a schema-only copy of the live database, before and after the drop (empty `sqlite_stat1`, so the schema alone decides).
- **Changes:** only upstream's pending-question lookup by provider turn (`$U` `ProjectionStore.ts` l.7655). It moves from `turn_items_provider_turn_idx` to `turn_items_thread_type_idx (thread_id, type, status)`, as #54682 intends.
- **Unchanged:** Loom's turn-item and node queries:
  - `LoomStore.ts` l.669 to 699 and l.761;
  - `ReviewAuthorship.ts` l.449;
  - `RerouteSweep.ts` l.74;
  - `loomMigrate.loom.ts` l.358 to 370.

**137's plan.** The claim query becomes a covering index search with no temporary B-tree (before: `USE TEMP B-TREE FOR LAST 2 TERMS OF ORDER BY`).

**All four take about 1 to 6 s.** Expect about 30 to 40 s of handover, as on 7 Dec (32 s from hand-off to listening, with thirteen upstream migrations). The 9 Dec switch took 105 s because it also ran Loom's 1074 to 1077.

**Does S3 need a full copy?** No. 134's cost is measured in place, and nothing else scales with the database. S3 boots three times (§10 `ledger`):
- a `migrate-dev-db` slice at 133 / 1077;
- **a fresh empty home**, where 134 runs before 1065;
- `881948a`'s build on the migrated slice, to prove old code started by hand still starts.

**Loom's ledger after upstream's gate (DL-3513).** Upstream's #54688 runs migrations only while its own ledger is behind (trial `Sqlite.ts` l.137). The cockpit's first boot after this deploy runs both lanes, because upstream's ledger is at 133. From then on, a deploy that brings only a Loom migration would skip it until the platform lane's edit gates on Loom's ledger too. `Sqlite.test.ts`'s Loom case and S3's boot of a home at 137 / 1076 prove the edit.

**Does this pull need a fork migration?** No. Loom's head stays 1077. Open PRs #701 and #716 add `1078_ClearLooksWedgedFlags.ts`. #708 adds `1074_LoomDeletedThreadCleanups.ts`, a number already taken by `1074_LoomConsultInlineWorkOutput.ts`, and must be renumbered before it lands. Whichever lands before the catch-up adds a Loom migration to first boot (`deploy.md` item 6).

### 5.6 The launcher seam

The protocol stays 4: `SERVICE_LAUNCHER_PROTOCOL = 4` and `SupportedLauncherProtocol = 3 | 4` (`$U` `apps/server/src/cloud/serviceProtocol.ts` l.6 to 13). So `apps/server/src/loom/deploy/launcherSeam.test.ts`'s pin (l.676) holds, and the deploy is an ordinary `loom-deploy deploy` under the installed launcher.

Upstream's changes this week:
- **`pinnedRuntime.ts`** (+131):
  - trickle downloads reconnect (#52014);
  - `pointServicePathAtRuntime` repoints a launcher's PATH entries under `runtime/versions` (#51345);
  - `findPosixLaunchers` returns every `t3` launcher, not the first (#51339);
  - symlinked and junctioned T3 homes (#52834, #51323, #54173, #54192).
- **`serviceProtocol.ts`**: `serviceStateHasPendingUpdate` takes an optional protocol (#54027).
- **`serviceLauncher.ts`**: a lint header (#53486); three log helpers exported (#52096); the database backup is renamed to `<id>.staging` before deletion (#54316).
- **`serviceLauncherClient.ts`**: adds `capLegacyLauncherLog`.

What Loom's deploy imports, all present with the same shape at `$U` and in the trial, with no conflict marker in any of these files:
- `runner.ts`: `decodeServiceLauncherChildMessage`, `decodeServiceLauncherContext`, `decodeServiceLauncherParentMessage`, `SERVICE_LAUNCHER_CONTEXT_ENV`, `ServiceUpdateRecord`.
- `cli.ts`: `decodeServiceState`, `parseServiceState`, `SERVICE_LAUNCHER_PROTOCOL`, `writeServiceState`.
- `store.ts`: `SERVICE_STATE_FILE`.
- `LoomDeploy.ts`: `ServerSelfUpdate` (`selfUpdate.ts` unchanged in range), `resolveServiceLauncherMode`.
- `launcherSeam.test.ts`: `prunePinnedRuntimes`, `Launcher`, `readServiceState`.

The one exception is `decodeServiceState`, still unexported at `$U` as at `$B`. Pull 18's re-export survives in the trial (`serviceProtocol.ts` l.246 to 247, `// loom: exported; loom-deploy reads the launcher state file`): an automatic merge, nothing for S1 to do.

**None of the new launcher code runs at this switch.**
- The running launcher is pull 16's (PID 1588, started at the 1 Dec reboot, from `20261125-035828-ef40088`, a folder removed on 7 Dec). It carried the 9 Dec switch from memory and will carry this one the same way.
- Upstream's new launcher code starts at the next `loom-cockpit` restart. Under it, the `.staging` rename leaves Loom's kept copies intact: `runner.ts` l.110 to 133 hard-links the backup's files into `kept/<id>` before acceptance, and the rename stays on the same file system.
- `pointServicePathAtRuntime` (`$U` `server.ts` l.1112) is a no-op on the cockpit: the service's PATH has no `runtime/versions` entry.
- The pinned-runtime downloads never run, because `T3CODE_RELEASE_BASE_URL` is a dead address.
- The Node binary the service runs is unchanged: `~/.n/bin/node` (§5.3).

**Open PR #699** (release clean-up spares the running launcher's folder) edits only Loom files the merge does not touch (`loom/deploy/cli.ts`, `store.ts`, `store.test.ts`, `deploy/systemd/loom-cockpit.service`). It can land before or after the pull with no catch-up work.
