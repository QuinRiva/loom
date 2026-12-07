## S3 record: the final full run (2026-12-07 20:38 to 22:00)

Thread `thread:mcp:7405ccc4-76f2-4137-b2bb-7e04225cbfa1:workstream-scaffold:2fda648e-df3e-46c8-bc3c-ec79165b9123:4`.
Decision rows DL-3215 to DL-3220 and DL-3270. Branch `t3/weekly-upstream-pull-1` at `906b21af85` when the run began (merge `f80c281480`); `origin/main` `1ccf5ef2b5`, already the merge's second parent, so the catch-up merge had nothing to merge (DL-3270). No other thread wrote the tree during the run.

**Host.** Node 26.13.1, pnpm 12.14.0, Vite+ 1.8.0, 16 cores, 62 GB RAM. Load 5 to 31 from other threads; the web browser suite pushes it past 25 by itself. **Environment:** every test suite ran with the agent shell's `LOOM_*`, `T3*` and `PI_*` variables unset and `loom-bin` off `PATH` (pull 17's `cleanenv.sh`); every boot ran under `env -i HOME PATH T3CODE_NO_BROWSER=1`. Scripts and logs are in the gitignored `.artifacts/pull18-s3/`.

| Gate | Command | Result |
| --- | --- | --- |
| disk | `df -h / /mnt/fast` | `/` 80 GB free before the install, 79 GB before the build, 96 GB at the end; `/mnt/fast` 79 GB, 75 GB at the slices' peak, 79 GB after deleting `/mnt/fast/pull18/`. Never near §12's 15 GB stop |
| fresh install | 56 `node_modules` outside `.repos/`, `.artifacts/` and `.t3/` deleted; `vp i` ×3 | exit 0 each: 61 s (2,188 packages from the store), then 1 s and 1 s ("Lockfile is up to date"); `pnpm-lock.yaml` sha256 `1fe737b3…85439` before and after each |
| typecheck | `vp run typecheck` | **exit 0, 45/45 packages**, 0 cache hits, 53 s. `apps/mobile-nitro` included, with no generated file (DL-3171) |
| fmt | `vp fmt` | exit 0, 1 s; changed nothing |
| check | `vp check` | exit 0, 29 s: **0 errors**, 61 warnings. 48 are in files identical to `4cf5a21959`; 13 are in four Loom-touched files (`CommandPalette.tsx` and `thread-list-v2-items.tsx` on the phone, `terminal/Manager.ts`, `paletteSearch.ts`), each on a line upstream's file also has (React Compiler memo notices, a character class, a loop condition) |
| knip | `vp run knip:check` | exit 1, 49 s: `sidebarHostedThreadIds` unused. Fixed (DL-3215), then **exit 0**, 13 s |
| check:changed | `vp run check:changed HEAD` on the one-file fix | **exit 0**, 11 s: format, lint, knip, typecheck (2 packages), react compiler; **no i18n step**. Without a ref it compares with `origin/main` and so checks all 6,708 files the merge changed, which is not the one-file check §10 asks for |
| build | `pnpm build` | **exit 0, 54 s**, 10 tasks (docs, web, marketing, server, desktop), nothing cached |
| build, server and web | `pnpm exec vp run --no-cache --filter t3 build` | **exit 0, 37 s** (web, then server) |
| build, docs alone | `pnpm exec vp run --no-cache --filter @t3tools/docs build` | exit 0, 10 s |
| sweep | `unmarkedsweep.sh`; `--report` | `UPSTREAM_BASE` advanced to `4cf5a21959a864e427b32ad3c3f442f25f49942c`. Gate vs `1ccf5ef2b5`: clean. Report vs `4cf5a21959`: clean; the one thin file `packages/shared/src/DrainableWorker.test.ts`, as in pulls 14 to 17 (DL-3217) |
| lost | `lostdecls.py origin/main 4cf5a21959`; `whatismissing.sh` | 246 files. 496 Loom-side names, all upstream removals or un-exports since `46f558a487`; **0 Loom-added names lost**; 2 upstream-side names, both Loom's earlier drops (DL-3217) |
| ledger | `cmp`; `LoomMigrations.ts` | `Migrations.ts` byte-identical to `4cf5a21959`'s; `LoomMigrations.ts` head 1073. Boots below (DL-3218) |
| launcher | `vp test run src/loom/deploy/launcherSeam.test.ts` | **12/12**, protocol 4, launcher context unset |
| bridge | scratch copy, `tsx`, `tsc`, a live client | Loads with no missing export; `tsc --noEmit` exit 0 against the merged contracts and Effect 4.2.0; its `LoomClient` created and renamed a thread on a merged server (DL-3219) |

### Test suites

| Suite | Files / tests | Result | Time |
| --- | --- | --- | --- |
| `apps/server` | 667 / 7,425 | **exit 0**: 7,420 pass, 5 skipped. `GitVcsDriverCore.test.ts` passes with `loom-bin` off `PATH`; `GitManager.test.ts`'s #609 case did not fail with `LOOM_THREAD_ID` unset | **55 min** (S2a 52.7; pull 17 92) |
| `packages/shared` | 133 / 1,215 | exit 0 (2 skipped) | 10 s |
| `packages/contracts` | 26 / 164 | exit 0 | 3 s |
| `provider-core` | 22 / 141 | exit 0 | 11 s |
| `provider-pi` | 16 / 188 | exit 0 | 6 s |
| `provider-acp-registry` | 9 / 61 | exit 0 | 4 s |
| `client-runtime` | 209 / 1,774 | exit 0 | 22 s |
| `@t3tools/scripts` | 35 / 154 | exit 0 (1 skipped); S2a's three slow-host timeouts did not recur | 9 s |
| `apps/web` unit + browser | 630 / 4,992 | exit 1: **5 fail** (below) | 3 min 34 s |
| `apps/mobile` unit + react | 286 / 2,344 | exit 0 | 2 min 20 s |
| `apps/desktop` | 125 / 644 | exit 0 | 21 s |

**The web failures (DL-3216).** Run at load 18 to 31. Issue #609's pair: `DocumentViewerApp.browser.test.tsx` "draws a real plan at phone width…" and `DocumentViewerApp.network.browser.test.tsx` "draws a document without a single network request or socket". Three more, each a timeout under load: `Sidebar.search.browser.test.tsx` "keeps the search query and results after opening a result" (locator timeout), `useInlineActionConfirm.browser.test.tsx` "keeps a blocked enable-auto-merge action reachable without arming or performing it" (a 593 ms click timeout, then its spy assertion), `SecretSourceInput.browser.test.tsx` "rejects a reference 1Password cannot read" (15 s test timeout). Those three files re-run once, alone, at load 16: **6/6 pass**. They belong to #609's whole-browser-suite row.

### The boots (DL-3218)

**The slice.** As in pull 17, the merged checkout's `migrate-dev-db` migrates its snapshot, so the boot slice was cut read-only by the running release's own script: `node ~/loom-releases/releases/20261203-085338-974b059/apps/server/scripts/migrate-dev-db.ts --source ~/.t3/cockpit/userdata/statev2.sqlite --base-dir /mnt/fast/pull18/slice-old --projects 20 --threads-per-project 100`. It read the live database (6,023,200,768 B plus a 134 MB WAL) in 189 s and wrote **2,123,599,872 B**: 2,280 threads in ten projects, 17,187 events, `effect_sql_migrations` 120, `loom_sql_migrations` 73 rows to 1073. The merged checkout's `vp run migrate-dev-db --base-dir /mnt/fast/pull18/slice-merged --projects 5 --threads-per-project 10` also ran (6 s, 133 MB), applying 121 to 133 to its snapshot with the thirteen progress lines, so S4's tool works. Each boot home held a copy of the slice and nothing else. Boot-to-HTTP is spawn to the first 200 on `/.well-known/t3/environment` by `curl`; "cold" means the copy's pages were evicted with `posix_fadvise(DONTNEED)` first. Every server was stopped with SIGTERM by the PID captured at spawn.

| Boot | Result |
| --- | --- |
| merged build, first boot of a copy, cold, load 6 | migrations from 2.7 s; **thirteen `Upgrading database (n of 13)` lines**; the twelve before 133 0.26 s, **133 6.81 s**; ledgers 133 / 1073, no new `loom_sql_migrations` row; "Listening" 10.6 s; **HTTP 12.5 s** |
| merged build, first boot of a fresh copy, warm (just copied), load 5 | the twelve 0.09 s, **133 1.33 s**; "Listening" 10.0 s; **HTTP 10.9 s** |
| `974b059` on the migrated copy | **HTTP 9.7 s**. One warning, "Database migration history diverges from this build", naming 121 to 133 "(unknown to this build)"; three warnings that it ignores `keybindings.json` entry 55 (`mod+enter` → `composer.sendAndNextThread`, which the merged build added, #49032); no error |
| merged build, second boot of the same copy | HTTP 7.7 s; `stored: 180` embeddings |
| **merged build, fresh empty home** | migrations 1 to 133 and 1001 to 1073 in 0.84 s; **HTTP 9.0 s**; `effect_sql_migrations` 133 rows to 133, `loom_sql_migrations` 73 rows 1001 to 1073, 15 `loom_ts_*` triggers, 13 `workflow_*` tables, **no `orchestration_v2_message_search%` object**; the only triggers on `orchestration_v2_projection_threads` are Loom's three `loom_ts_threads_*`. Booted again, the Slack bridge's `LoomClient` (bearer from `t3 auth session issue`) created a project and a thread and renamed it; the row reads back `S3 fresh thread, renamed`, `titleRenamed` 1 |

**Per migration, s (cold / warm):** 121 0.014 / 0.009 · 122 0.004 / 0.004 · 123 0.005 / 0.004 · 124 0.070 / 0.017 · 125 0.005 / 0.004 · 126 0.009 / 0.006 · 127 0.120 / 0.019 · 128 0.017 / 0.012 · 129 0.003 / 0.004 · 130 0.004 / 0.003 · 131 0.002 / 0.003 · 132 0.004 / 0.003 · **133 6.811 / 1.326**.

**What 133 means for the cockpit.** On the slice it read 7,245 candidate items (43 MB) and rewrote none; a cold `count(*)` of the same rows alone takes 7.2 s, so the cold figure is disk reads. The live database has 14,281 candidates (93 MB, §5.5), about twice as many: expect about 3 s if the launcher's fresh copy is still in the page cache (62 GB RAM, 51 GB of it cache today) and up to about 15 s if not. Either is well inside the 240 s limit; S0's "30 to 40 s of handover" stands.

**Size.** 2,123,599,872 B before; 2,125,381,632 B (+1.7 MB) after the first migrating boot (the new indexes of 124, 127 and 128).

**Every slice boot tries to wake workstream threads, and the foreign-home guard refuses.** The merged build logged 32 refused `provider-turn.start` effects (workstream-attention wakes) and `974b059` 15 on the same data, each "refused: this server's home does not own that checkout (foreign-home guard)". The slice carries no outbox rows; the wakes are made at boot from the copied workstream state. No pi process started. Not a regression: the running release does the same.

### Fixed here

- `apps/web/src/components/Sidebar.logic.loom.ts`: `sidebarHostedThreadIds` no longer exported, so knip passes (DL-3215, `3cebcb6749`).
- `docs/upstream-sync/UPSTREAM_BASE` at `4cf5a21959` (DL-3217).
- `deploy.md`: the S3 slots of items 2, 4, 5, 6 and 11, and the bridge risk cleared (DL-3220).

Nothing else needed fixing: no failure points at the merge.

### For S4 and the deploy

- **The two build times for §8.1 row 5:** `pnpm build` 54 s, the server-and-web build 37 s, from a fresh install with nothing cached. `deploy.json` is unchanged.
- **`check:changed` needs a ref on this branch.** With none it compares against `origin/main` and runs everything for the merge's 6,708 files; `vp run check:changed HEAD` checks only uncommitted work.
- **The merged `vp run migrate-dev-db` works** (applies 121 to 133 to its snapshot). A dev instance on a cockpit slice logs about 30 refused wake turns at boot; that is the foreign-home guard doing its job, not a stuck server.
- **The first boot of a fresh slice no longer waits on re-embedding** (pull 17's DL-2695): it answered HTTP at 10.9 to 12.5 s and the embedder reported ready after.
- **After `back`, the old release warns about the `composer.sendAndNextThread` keybinding** on every boot; harmless.
- **Time a boot with `curl`**, as pull 17 advised.
- `/mnt/fast/pull18/` (slices, boot homes, the bridge scratch copy) is deleted.
