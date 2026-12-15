## S3 record: the final full run (2026-12-14 19:41 to 21:00 AEDT)

Thread `thread:mcp:f76c69e9-788b-414d-b9b0-117a079863d8:workstream-scaffold:2d1f821f-36b8-410e-a64c-eb6332863723:4`. Decision rows DL-3745 to DL-3751. Branch `t3/next-upstream-pull-round` at `38f6571cecd` when the run began; one fix committed during it (`e7c8ecdb16b`, DL-3745). No other thread wrote the tree.

**Result: green from a fresh install**, apart from the two host-only `PeerLinks.test.ts` cases named below, after one production fix the run found (the pi session composer, DL-3745).

**Host and environment.** 16 cores, 62 GB RAM, load 3 to 18 from other threads. Every merged-tree command ran under the downloaded Node 26.14.0 with §5.3's recipe (`N_PREFIX=~/.n /opt/conda/bin/n exec 26.14.0 …`, `node -v` → **v26.14.0**), pnpm 12.26.0 (corepack), Vite+ 1.9.0, with the agent shell's `LOOM_*`, `T3*` and `PI_*` variables unset and `loom-bin` off `PATH` (`.artifacts/pull19-s3/n26.sh`). Carl then ruled "upgrade now"; the host's own `~/.n/bin/node` became v26.14.0 at 20:44, while the server suite was running (it had started under the recipe, so nothing changed for it). The first boot of the running release (`881948a`, 20:09) ran on the host's 26.13.1; it was booted again at 20:44 on 26.14.0, the Node a roll-back now runs on (DL-3747). Every boot ran under `env -i HOME PATH T3CODE_NO_BROWSER=1 T3CODE_HOME T3CODE_PORT`. Scripts and logs are in the gitignored `.artifacts/pull19-s3/`.

| Gate | Command | Result |
| --- | --- | --- |
| catch-up | `git fetch origin`; `git ls-remote origin refs/heads/main` | `origin/main` = `881948a2578`, already the branch's base: **nothing to merge** (DL-3746). The four small fixes (#670, #673, #682, #685) did not land; Carl is still resolving them |
| disk | `df -h / /mnt/fast` | `/` 47 GB free before the install, 45 to 48 GB through the builds and runs, **45 GB at the end**; `/mnt/fast` 77 GB, 69 GB at the boots' peak, 77 GB after deleting `/mnt/fast/pull19/` (deleted). Never near §12's 15 GB stop |
| fresh install | 55 `node_modules` outside `.repos/`, `.artifacts/`, `.t3/` deleted; `vp i` ×3 | exit 0 each: **64 s** (2,163 packages, 100% from the store), then 1.4 s and 1.3 s; `pnpm-lock.yaml` sha256 `0f95bcc6…fb6a10` before and after each. One `onnxruntime-node` (1.31.1) under `node_modules/.pnpm`; the four `nitro-ui-*@0.4.0` patches applied; no patch error |
| fmt | `vp fmt` | exit 0, 1.2 s; changed nothing |
| check | `vp run check` (whole tree) | **exit 0, 57.5 s**: 10,201 files formatted; no warning, lint error or type error in 9,684 files; `astro check` 44 files, 0 errors. `apps/mobile-nitro` included and clean |
| knip | `vp run knip:check` | **exit 0**, 86 s |
| check:changed | `vp run check:changed HEAD~1` (DL-3745's two TS files plus the base pointer) | **exit 0**, 1 min 45 s: format, check, knip, graphql, astro, tests beside the change (3 files); **no i18n step** |
| build | `pnpm build` | **exit 0, 46 s**, 10 tasks, 0 cache hits |
| build, deploy line | `pnpm exec vp run --no-cache --filter t3 build` | **exit 0, 36 s** |
| sweep | `unmarkedsweep.sh`; `--report` | `UPSTREAM_BASE` advanced to `349fb6fb16e912613cc789b375b16a283e10d3db`. Gate vs `881948a2578`: clean. Report vs the new base: clean; the one thin file `packages/shared/src/DrainableWorker.test.ts`, as in pulls 14 to 18 (DL-3749) |
| lost | `lostdecls.py origin/main 349fb6fb16` | 79 files. 140 Loom-side names were declared at `4cf5a21959`, so upstream removed or un-exported them (26 still named in their file, 114 gone). **4 Loom-added names lost, each deliberate:** `OptionRadio` (export dropped; `OpenQuestionsRail.tsx` keeps its own, §7.3 web lane), `ArchiveSearchInput` (DL-3522), `LoomClientSettingsPatchFields` (DL-3523), provider-pi `UPDATE` (now upstream's `PiMaintenanceResolver`, DR-11). 2 upstream-side names, `MigrateDevDbServerRunningError` and `messageHitsQuery`, absent or module-local on `origin/main` too, as in pull 18. `whatismissing.sh` hard-codes pull 7's revisions, so its output was not used (DL-3749) |
| ledger | `cmp`; `LoomMigrations.ts` | `Migrations.ts` byte-identical to `349fb6fb16`'s; `LoomMigrations.ts` head 1077, no duplicate id |
| launcher | boot 5 | **12/12**, protocol 4; `decodeServiceState` still exported with its `// loom:` comment |
| ship gate | `pnpm ship --merge-only --dry-run -m … --summary … --kind noticeable` | one `Gate: vp run check` step, no `vp check` or `vp run typecheck`; the real gate's steps (check, sweep, the two agent-context tests) all passed in this run |

### Test suites

| Suite | Files / tests | Result | Time |
| --- | --- | --- | --- |
| `apps/server` (from its directory) | 703 / 7,216 | exit 1: **7,197 pass**, 17 skipped, **2 fail**, both host-only (below) | **42.5 min** (S2a 44.8; pull 18 55) |
| `packages/shared` | 134 / 1,467 | exit 0 (2 skipped) | 10 s |
| `packages/contracts` | 27 / 171 | exit 0 | 2 s |
| `provider-core` | 24 / 157 | exit 0 | 3 s |
| `provider-pi` | 19 / 211 | exit 0 | 5 s |
| `@t3tools/scripts` | 35 / 158 | exit 0 (1 skipped) | 9 s |
| `packages/client-runtime` | 213 / 1,986 | exit 0 | 22 s |
| `apps/web` unit | 419 / 4,674 | exit 0 | 75 s |
| `apps/web` browser | 232 / 1,018 | **exit 0, in one pass** at load 18 | 101 s |
| `apps/mobile` unit + react | 288 / 2,397 | exit 0 | 147 s |
| `apps/desktop` | 128 / 678 | exit 0 | 18 s |

Each package ran from its own directory, so the gitignored scratch copies under `.artifacts/pull19-measure/scratch/` were not collected. The client suites ran before DL-3745, which touches only `apps/server`.

**Tolerated failures (DL-3748).** `src/peer/PeerLinks.test.ts` "reaches a peer saved under a host name while other peers' names do not resolve" and "reaches a peer by host name while unseen slow names are held and more names queue": upstream cases that link to `localhost.` with the trailing dot, which this host does not resolve (`getent hosts localhost.` exits 2); `follow-ups.md` row 43, issue #609's table. The `GitVcsDriverCore` "hooks off" case named in the brief's correction (it fails in an agent shell until #685's shim fix is deployed) **passed here**, because `loom-bin` was off `PATH`; it stays a named host failure for any run that keeps the shim. None of the three browser tests that failed once under load in S2b (`BrowserDocumentFrame`, `MessagesTimeline` "stays at the end…", `DocumentViewerApp.network`) failed, nor any of pull 18's three.

**Also confirmed:** DL-3537's flush is in `ProjectionStore.ts` (two marked lines above `applyLoomProjectionEvent(sql, event)`) and `loom/projection` and the `Orchestrator.loom.*` tests pass in the server suite; `Sqlite.test.ts`'s Loom case passes.

### The composer fix (DL-3745)

The reviewer of the integration tracks' edits found that DL-3688's move put `Layer.provide(LoomSessionComposerLive)` above `Layer.provide(ResourceCleanupService.layer…)` in `layerProduction`. The cleanup provide is built first and builds the session manager, which reads the composer reference at build time and so took the empty default. Confirmed and fixed here:
- **Red then green.** New `apps/server/src/orchestration-v2/runtimeLayer.loom.test.ts` builds the real `layerProduction` (services it needs only when a feature runs are dying stubs; no `vi.mock` or `Layer.mock`), opens one session through a recording adapter and asserts the live composer's catch-up template arrives. On `38f6571cecd`: **fails**, `promptTemplates` `[]`. With the provide moved below the cleanup provide: **passes**. The 38 replay-harness files, `runtimeLayer.test.ts` and `ProviderSessionManager*.test.ts` pass (598 tests); the full server suite above ran after the fix.
- **On the built server.** A fresh home with an empty `HOME` (so pi had no credentials and no model could answer) and a pi thread started by `t3 thread start … --provider pi --model default`: the trace records `sessionComposerLive.compose` (with `launchIdentity`, `composeIdentity`, `checkoutOf`) under `ProviderTurnStartService.start`, and the run failed 75 ms after starting, with no model call. Only the session manager calls the composer, so the span proves the manager holds the live one. The live smoke session still checks a real pi turn's role and skills.

### The boots (DL-3750)

**The slice.** Cut read-only by the running release's own script: `node ~/loom-releases/releases/20261209-025312-881948a/apps/server/scripts/migrate-dev-db.ts --source ~/.t3/cockpit/userdata/statev2.sqlite --base-dir /mnt/fast/pull19/slice-old --projects 20 --threads-per-project 100`: 147 s, **1,902,895,104 B**, 2,042 threads in ten projects, 16,945 events, ledgers **133 / 1077**. The merged checkout's `vp run migrate-dev-db --source … --base-dir /mnt/fast/pull19/slice-merged --projects 5 --threads-per-project 10` applied 134 to 137 to its snapshot with the four progress lines (13 s, 157 MB), so S4's tool works; it needs `--source` once `T3CODE_HOME` is unset. Boot-to-HTTP is spawn to the first 200 on `/.well-known/t3/environment`; every server was stopped with SIGTERM by its captured PID.

**Every boot spent about 25 s reading `PATH` from the login shell** before migrating (`os-jank.ts`; `/bin/bash -il` with Carl's profile does not return on this host). The cockpit's own 9 Dec boot logged the same probes, so it is not the merge's. With an empty `HOME` the merged build listened 2 s after spawn. Times below include the probe.

| # | Boot | Result |
| --- | --- | --- |
| 1 | merged build, slice copy, **cold** (pages evicted, `fincore` 0 B) | four `Upgrading database (n of 4)` lines: **134 3.10 s, 135 0.005 s, 136 0.103 s, 137 0.004 s**; ledgers **137 / 1077**, no new Loom row; the three indexes gone; `gate_script` present; claim index on `(status, available_at, created_at, effect_id)`; HTTP 34.6 s. The local embedder (onnxruntime-node 1.31.1) embedded 325 messages; the next boot of the same copy reported **`stored: 325`** (HTTP 27.3 s) |
| 1 | merged build, fresh copy, **warm** | 134 0.218 s, 135 0.005 s, 136 0.031 s, 137 0.004 s; the same schema checks; HTTP 27.6 s |
| 2 | merged build, **fresh empty home** | upstream lane 1 to 137 (134 included) then Loom 1001 to 1077 in 0.5 s; **137 / 1077**; no `orchestration_v2_message_search%` object; HTTP 27.1 s. Booted again, a thread created over the WebSocket (`orchestration.dispatchCommand` `thread.create`, then `thread.metadata.update`) reads back **"S3 fresh thread, renamed"** |
| 3 | **a home at 137 / 1076** (prepared with `runAllMigrations({ toLoomMigrationInclusive: 1076 })` from `apps/server`; read 137 / 1076, no `isolation` column) | "Loom migrations ran successfully: 1077_LoomThreadIsolation"; ledgers **137 / 1077**, `loom_thread_workstream.isolation` present; HTTP 26.7 s. The DL-3513 gate works on the built server |
| 4 | **`881948a`** on the slice migrated by boot 1 | Node 26.13.1: HTTP 30.6 s; Node 26.14.0: HTTP 29.6 s. Only warning beyond the foreign-home guard's: "Database migration history diverges from this build", naming 134 to 137 "(unknown to this build)"; no error; read 96 stored embeddings |
| 5 | `launcherSeam.test.ts`, launcher context unset | **12/12** at protocol 4 (19 s) |

**Every slice boot tries to wake workstream threads, and the foreign-home guard refuses**: 32 refused `provider-turn.start` effects on the merged build and the same 32 on `881948a`, as in pull 18. No pi process started.

### Fixed here

- `apps/server/src/orchestration-v2/runtimeLayer.ts`: the composer provide below the cleanup provide; `runtimeLayer.loom.test.ts` new (DL-3745, `e7c8ecdb16b`).
- `docs/upstream-sync/UPSTREAM_BASE` at `349fb6fb16` (DL-3749).
- `deploy.md`: item 1 (Node done), the S3 slots of items 2, 3, 5, 6 and 11, and the risks (DL-3747, DL-3750).

### For S4, the eval and the deploy

- **S4:** one pi turn with a role (any Loom child) should show the role overlay and skills in the launched session; the boot above proves the composer runs, not what a real model receives. Expect about 30 refused wake turns at boot on a cockpit slice (the foreign-home guard), and about 25 s of `PATH` probing before a dev server listens unless its `HOME` profile is fast.
- **The eval** runs in this installed tree at the commit that carries this record.
- **The deploy:** nothing rides along (`origin/main` = `881948a` at 19:41); Node is already 26.14.0; the install is about a minute and the build 36 s; the four migrations take seconds; budget 30 to 60 s of handover, most of it the login-shell probes. `/mnt/fast/pull19/` is deleted.
