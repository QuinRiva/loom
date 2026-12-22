## S3 record: the final full run (2026-12-22 14:19 to 15:49 AEDT)

Thread `thread:mcp:538a6b2b-e192-43b6-82cd-ec4dd3560bff:workstream-scaffold:0ccab9f6-661d-4fb0-aea6-0f3019058abd:5`. Decision rows DL-4285 to DL-4291. Branch `t3/weekly-upstream-pull-2` at `75ea1578706` when the run began; the production-edit review committed its file during it (`006ba7343f0`, docs only); S3 committed one fix (`aa19f519de8`, DL-4286) and these records.

**Result: green from a fresh install**, apart from three host-only failures named below: the two `PeerLinks.test.ts` host-name cases (DL-3748) and upstream's WSL install case in `DesktopCliCommand.test.ts`, which fails identically on a clean checkout of `a2c6aa2394b` (DL-4287). **The full database's first-boot migrations come to about 46 s (upper bound 68 s), under the 120 s line: Carl changes nothing before deploying.** Boot 3 reached 173 / 1078 from 173 / 1077, and the running release refused the migrated slice and left it byte-identical.

**Host and environment.** 16 cores, 62 GB RAM, load 1.5 to 7 from other threads. The host's Node v26.14.0, pnpm 12.26.0, Vite+ 1.9.0. Suites ran with `loom-bin` off `PATH` and every `LOOM_*`, `T3*` and `PI_*` variable unset, and with `RELAY_LIVE_URL`, `RELAY_LIVE_DEPLOY`, `ALCHEMY_STAGE` and `STAGE` absent (`.artifacts/pull20-s3/suites.sh`). Logs are in `.artifacts/pull20-s3/` (gitignored).

| Gate | Command | Result |
| --- | --- | --- |
| catch-up | `git fetch origin`; `git ls-remote origin refs/heads/main` | `origin/main` = `afeeac241a2` both ways, already the merge's first parent: **nothing to merge**; #727 not landed. The eval's stale check (§6.8) prints nothing; `LoomMigrations.ts` head `[1078,`, no duplicate id. Fetched again at 15:49: unchanged (DL-4285) |
| disk | `df -h / /mnt/fast /dev/shm` | `/` 223 GB free at the start, 222 GB at the end; `/mnt/fast` 74 GB, 65 GB at the boots' peak (8.7 GB under `/mnt/fast/pull20/`), **74 GB after deleting it** (deleted); `/dev/shm` empty throughout |
| fresh install | 57 `node_modules` outside `.repos/`, `.artifacts/`, `.t3/` deleted (27 s); `vp i` ×2 | exit 0: **30 s**, then 2 s; `pnpm-lock.yaml` sha256 `dbee8091…3014ad8` before and after both. One `onnxruntime-node` (1.31.1); 77 patched package folders; no `ERR_PNPM`. pnpm lists two packages "awaiting approval" (`blume`, `e2e`), informational |
| fmt | `vp fmt` | exit 0, 1.0 s; changed nothing (10,603 files) |
| check | `vp run check` (whole tree) | **exit 0, 57.3 s** (final run, on `aa19f519de8`): 10,603 files formatted; no warning, lint error or type error in 10,036 files (47.8 s); `astro check` 44 files, 0 errors |
| knip | `vp run knip:check` | first run **exit 1**: three unused exports, each left by a deliberate test drop; un-exported (DL-4286); **then exit 0, 40.5 s** |
| check:changed | `vp run check:changed HEAD` with one export line appended to `packages/shared/src/advertisedEndpoint.ts` (reverted after) | steps: format, check (48.5 s), knip, **HTML preview assets: pass (1.1 s)**, astro check, tests beside the file (2 files, 3 tests); **no i18n step**. Exit 1 only because knip flagged the probe's own new export, as it should |
| build | `pnpm build` | **exit 0, 49 s**, 10 tasks, 0 cache hits |
| build, deploy line | `pnpm exec vp run --no-cache --filter t3 build` | **exit 0, 34 s** |
| route-tree | `git diff --quiet -- apps/web/src/routeTree.gen.ts` | exit 0 |
| cli-lazy | `node apps/server/src/bin.ts goal --help`; `… loom-migrate --help` | both exit 0; `list show create update task` and `export import verify` |
| doclint | `node apps/web/scripts/lint-plan.mjs recaps/pull19-rulings/recap.mdx` | **exit 0**, 0 errors, 1 warning, 89,013 bytes (S0's baseline) |
| ledger | `migrations-identical`'s two commands | both print nothing (`Migrations.ts` and 134 to 173 byte-identical to `a2c6aa2394b`); `git log --first-parent 8124321d47a..origin/main -- …Migrations …LoomMigrations.ts` names only #701's merge `166a500408f` |
| sweep | `unmarkedsweep.sh`; `--report` | `UPSTREAM_BASE` advanced to `a2c6aa2394b46c8830c8734fe9123af3617a30bf`. Gate vs `afeeac241a2`: **clean** (284 s). Report vs the new base: **clean**; the one thin file `packages/shared/src/DrainableWorker.test.ts` (245 lines, 2 markers), as in pulls 14 to 19 |
| lost | `lostdecls.py origin/main a2c6aa2394b…` | 148 files. Of the names `origin/main` exported and the merge does not, 340 were declared at the old base `349fb6fb16` (upstream's removals and renames). **5 Loom-added names lost, each deliberate:** `KeepAwakeInhibitorExited` and `holdUnlessRefused` (export dropped with their only test, DL-4161), `documentBaseDir` (DL-4033), `getAutoBootstrapThreadModelSelection` and `oauthCallbackBody` (export dropped after their tests' named drops, DL-4286). Upstream-side: `messageHitsQuery` (module-local on `origin/main` too) and `olderSettledTitleCandidatesQuery` (DL-4286). `loomTokens` (DL-4014) and the diff draft box (DL-4032) were never top-level exports, so the script does not list them. `whatismissing.sh` hard-codes pull 7's revisions; not run (DL-4288) |
| launcher | boot 5 | **12/12** in 18.6 s; `SERVICE_LAUNCHER_PROTOCOL = 4`; `decodeServiceState` still exported under its `// loom:` comment (l.254, l.255) |
| ship gate | `pnpm ship --merge-only --dry-run -m … --summary … --kind noticeable` | one `Gate: vp run check` step, no `vp check` or `vp run typecheck`; the real gate's steps all pass on this tree: `agentContextLimits.json` equal to `origin/main`'s, `vp run check`, the sweep, and the two agent-context tests (in the server suite) |

### Test suites

| Suite | Files / tests | Result | Time |
| --- | --- | --- | --- |
| `apps/server` (`vp test run` from its directory) | 705 / 8,077 | exit 1: **8,056 pass**, 19 skipped, **2 fail**, both host-only (below) | **66.5 min** (S2a 63; estimate 47 to 55). Its first 8 minutes overlapped the other suites below and a scratch install |
| `packages/shared` | 142 / 1,948 | exit 0 (3 skipped) | 11 s |
| `packages/contracts` | 27 / 189 | exit 0 | 2 s |
| `packages/provider-core` | 26 / 169 | exit 0 | 4 s |
| `packages/provider-pi` | 18 / 214 | exit 0 | 6 s |
| `@t3tools/scripts` | 37 / 168 | exit 0 (1 skipped) | 9 s |
| `packages/client-runtime` | 232 / 2,057 | exit 0 | 29 s |
| `apps/web` unit | 421 / 5,615 | exit 0 | 82 s |
| `apps/web` browser | 245 / 1,321 | **exit 0, in one pass** | 116 s |
| `apps/mobile` unit + react | 290 / 2,551 | exit 0 | 163 s |
| `apps/desktop` | 128 / 751 | exit 1: 749 pass, 1 skipped, **1 fail**, host-only (below) | 17 s |
| `@t3tools/evals` | 10 / 175 | exit 0 | 16 s |

The shared packages run with `--config ../../vite.config.ts --dir .` (`../vite.config.ts` for `scripts` and `evals`), as each package's own `test` script does (DL-4218); web, mobile and desktop with their `test` scripts' projects. Nothing failed under load, so nothing was rerun alone.

**Tolerated failures, by name:**
1. `apps/server/src/peer/PeerLinks.test.ts` "reaches a peer by host name while unseen slow names are held and more names queue": upstream's case links to `localhost.`, which this host does not resolve (DL-3748; pull 19's follow-up 43).
2. `apps/server/src/peer/PeerLinks.test.ts` "reaches a peer saved under a host name while other peers' names do not resolve": same cause.
3. `apps/desktop/src/app/DesktopCliCommand.test.ts` "in WSL-only mode installs t3 in the distro, where it follows the backend's runtime": `onPath` false where it expects true. The install script asks the host user's real login shell (`getent passwd` → `/bin/bash -l`) for `PATH`, and this host's `/etc/profile` resets `PATH`, dropping the test's `~/.local/bin`. A clean checkout of `a2c6aa2394b`, installed beside this worktree and run with its own `vp`, fails the same case the same way (1 failed, 6 passed); the checkout was removed after (DL-4287).

### Boots

Every boot ran `env -i HOME PATH T3CODE_NO_BROWSER=1 T3CODE_HOME=<home> T3CODE_PORT=<port> SQLITE_TMPDIR=/dev/shm T3CODE_AUTO_BOOTSTRAP_PROJECT_FROM_CWD=false node <bin.mjs> serve` with the home as working directory (DL-4290), PID captured at spawn and stopped by SIGTERM to that PID (`.artifacts/pull20-s3/boot.py`). Each logged "T3 home …, chosen by T3CODE_HOME".

**The slice.** Cut at 14:21 by the running release's own tool, `node ~/loom-releases/releases/20261217-115828-8124321/apps/server/scripts/migrate-dev-db.ts --source ~/.t3/cockpit/userdata/statev2.sqlite --base-dir /mnt/fast/pull20/slice-old --projects 20 --threads-per-project 100`: 174 s, exit 0, "Migrations: already current"; **2.11 GB, 137 / 1077**. `/mnt/fast` is root-owned, so `/mnt/fast/pull20/` was made with `sudo mkdir` and `chown` first (DL-4290).

| Rows | Slice | Live, 22 Dec 14:21 | Live ÷ slice |
| --- | --- | --- | --- |
| turn items | 238,662 | 758,558 | 3.18 |
| nodes | 221,617 | 605,603 | 2.73 |
| messages | 27,109 | 182,026 | 6.71 |
| runs | 6,792 | 17,120 | 2.52 |
| threads | 2,087 | 9,370 | 4.49 |
| events | 17,712 | 90,152 | 5.09 |
| file | 2.11 GB | 7.01 GB + 128 MB WAL, 137 / 1077 | 3.32 |

| # | Boot | Result |
| --- | --- | --- |
| 1 | merged `apps/server/dist/bin.mjs` on a copy of the slice, **cold** (copy fsynced, pages evicted with `posix_fadvise(DONTNEED)`), then a second fresh copy **warm** | **Pass.** 36 lines `Upgrading database (n of 36…)`, "Migrations ran successfully", "Loom migrations ran successfully" naming `1078_ClearLooksWedgedFlags`; **173 / 1078**; the five objects of `deploy.md` item 7 present; `scheduled_tasks` has `send_mode` and `last_run_queued`, `task_folders` has `base_branch`. Migrations **8.88 s cold, 8.95 s warm** (per migration below). While the steps ran, `curl -H 'Accept: text/html' /` got **503 with the "Finishing update" holding page**; after the last step, 503 "Starting…" without it until ready; then 200. Spawn to `Listening` 13.8 s cold, 11.8 s warm; **spawn to the first 200 on `/.well-known/t3/environment` 26.6 s cold, 12.9 s warm**. The foreign-home guard logged its refusals (11 cold) as it should on a copied database |
| 2 | merged build on a **fresh empty home** | **Pass.** Upstream lane 1 to 173 then Loom's 1001 to 1078 (78 rows), 0.77 s in all; **173 / 1078**; `orchestration_v2_message_cjk_search` with its shadow tables and 5 triggers present, **no `orchestration_v2_message_search` object**; first 200 at 3.8 s. Booted again, a project added with `t3 project add`, a bearer from `t3 auth session issue`, and over the WebSocket `orchestration.dispatchCommand` `thread.create` then `thread.metadata.update` (a temporary script on the merged contracts, deleted after): the projection row reads back **"S3 fresh thread, renamed"**, `titleRenamed` 1 |
| 3 | **173 / 1077 home → merged build** (DL-3513, DL-4040) | Home prepared with the merged checkout's own `vp run migrate-dev-db --source ~/.t3/cockpit/userdata/statev2.sqlite --base-dir /mnt/fast/pull20/gate --projects 5 --threads-per-project 10` (9 s; it applied 138 to 173 and no Loom id): read **173 / 1077** before the boot. The boot ran no upstream step and logged "Loom migrations ran successfully" `[ '1078_ClearLooksWedgedFlags' ]`; **173 / 1078**; first 200 at 3.2 s. **Pass: Loom's lane runs when upstream's ledger is current** |
| 4 | **`8124321`'s server on a fresh copy of boot 1's migrated slice** (DL-4039) | **Pass.** Exit code **1** after 4.5 s, logging `MigrationError: This T3 Code build does not support database migration 173_RemoteResultIndex. Its latest migration is 137. Start the build that wrote the database or update to a release that includes this migration.`; no HTTP answer at any poll; the copy's sha256 **`8ada925c…cc2002` before and after** |
| 5 | `launcherSeam.test.ts` | 12/12 (table above) |

**Per migration, seconds** (only those over 0.02 s in either run; the rest are 0.003 to 0.02 s each):

| Step | Cold | Warm |
| --- | --- | --- |
| 138, with the cache prefetch on the cold run | 6.020 | 0.146 |
| 139 `TurnItemFoldPlanningIndexes` | 2.114 | 8.055 |
| 149 | 0.024 | 0.025 |
| 160 | 0.032 | 0.033 |
| 161 `TimelineHistoryReadIndexes` | 0.107 | 0.105 |
| 163 `ThreadMessageCjkSearch` | 0.209 | 0.207 |
| 165 | 0.025 | 0.025 |
| 168 `TurnPlanningIndexes` | 0.137 | 0.138 |
| 169 | 0.041 | 0.041 |
| all 36 upstream | 8.88 | 8.95 |
| Loom 1078 | 0.005 | 0.005 |

On the cold run the prefetch read the 2.1 GB copy (about 5.9 s) and 139 then built from cache; on the warm run the server skipped the prefetch and 139 itself took 8 s. Both runs total about 9 s.

**The full-file figure (§10's formula).** Each migration's cold seconds times live over slice rows of the table it scans (turn items for 139, 149 and 161; messages for 163; runs for 157 and 168; events for 153; threads for the thread indexes; the rest as measured), with 138 taken warm and the prefetch's 5.87 s scaled by file size (×3.32, 19.5 s, matching S0's 15 to 20 s for a cold file): **29.8 s, ×1.4 = 41.7 s.** S0's live read-side replay plus writes is 46 s, so the figure is **46 s**. Taking each migration's slower run instead (139 at 8.06 s warm scales to 25.6 s) gives an upper bound of **48.7 s, ×1.4 = 68.2 s**. **Under 120 s either way: nothing for Carl to do before deploying.** Adding the cold slice's boot around the migrations (3 s before them and 15 s from the last step to ready, not scaled) puts spawn to ready at about 65 to 90 s of the runner's 240 s.

### What S3 fixed

- `aa19f519de8` (DL-4286): knip's three unused exports. `getAutoBootstrapThreadModelSelection` (`serverRuntimeStartup.ts`) back to upstream's module-local `const`; `oauthCallbackBody` (`UsageLimitSources.ts`, Loom's) made module-local; `olderSettledTitleCandidatesQuery` (`ThreadSearch.ts`, upstream's) made module-local with a `// loom:` line. Each was exported only for a test the pull dropped by ruling. No behaviour changes.

### Rows

DL-4285 to DL-4291; `follow-ups.md` row 59 (the desktop WSL case).
