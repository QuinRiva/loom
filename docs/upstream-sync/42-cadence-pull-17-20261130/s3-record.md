## S3 record: the final full run (2026-11-30 22:49 to 2026-12-01 01:00)

Thread `thread:mcp:4bbb33f6-ca90-43ab-ba6a-c3f3d5c72ee1:workstream-scaffold:b6a9a3bd-8746-4a28-a566-c636020c8909:7`.
Decision rows DL-2690 to DL-2699. Branch `t3/weekly-upstream-pull` at `1e012df8cd` when the run began (merge `d75e019bf7`, catch-up merge `26934cf820`); `origin/main` `d1e6b2a54e`, already merged in. No other thread wrote the tree during the run.

**Host.** Node 26.13.1, pnpm 12.14.0, Vite+ 1.8.0. Load average 5 to 26 throughout: other threads were busy, and the web suite pushes it past 20 by itself. **Environment:** every test suite ran with the agent shell's `LOOM_*`, `T3*` and `PI_*` variables unset (among them `T3_SERVICE_LAUNCHER_CONTEXT`, which the launcher tests read) and `loom-bin` off `PATH`; the script is `.artifacts/pull17-s3/cleanenv.sh`. Every boot ran under `env -i HOME PATH T3CODE_NO_BROWSER=1`.

| Gate | Result |
| --- | --- |
| disk | `/` 102 GB free before the install, 101 GB before the build, 82 GB at the end (other threads); `/mnt/fast` 85 GB before the slices, 85 GB after deleting them. Never near §12's 15 GB stop |
| fresh install | 45 `node_modules` outside `.repos/`, `.artifacts/` and `.t3/` deleted; `vp i` 58 s (+1,905 packages from the store), then 3 s and 2 s ("Lockfile is up to date"; the usual `+4` and `e2e` notice); `pnpm-lock.yaml` sha256 `e056a8bc0bfc194f766cde60bf5042eac34c16d0eadf4b4c0ec3dfeca28e239c` before and after each |
| typecheck | `vp run typecheck`: **44/44 exit 0**, 0 cache hits, 50 s |
| fmt and check | `vp fmt` re-wrapped two files, whitespace only, committed (`929014891b`, DL-2690). `vp check`: 0 errors, 32 warnings, all upstream's (31 in files byte-identical to `46f558a487`, 1 an upstream line of `ProjectionStore.ts`) |
| knip | `vp run knip:check`: green |
| build | `pnpm build` 8/8, 43 s |
| sweep | `UPSTREAM_BASE` advanced to `46f558a487060d83b64b0415d1900e8199e7dfe2`. Gate vs `d1e6b2a54e`: clean. `--report` vs `46f558a487`: clean; the one thin file, `packages/shared/src/DrainableWorker.test.ts` (228 lines, 2 markers), as in pulls 14 to 16 (DL-2697) |
| lost | `lostdecls.py origin/main 46f558a487`: 44 files, 2 under `.repos/`. 54 Loom-side names in 40 files, all upstream removals, moves or un-exports since `a09738fb43`; 3 upstream-side names, all Loom's earlier deliberate drops; **0 Loom-added names lost**. `whatismissing.sh` (refs re-pointed to `46f558a487` and `origin/main`) places each (DL-2691) |
| ledger | `Migrations.ts` byte-identical to `46f558a487`'s; `LoomMigrations.ts` head 1072. Boots on a slice below (DL-2694) |
| launcher | `launcherSeam.test.ts` at protocol 4: **12/12** |
| bridge | all 21 contract names and the 6 `WS_METHODS` keys `~/loom-slack-bridge/src` uses exist in the merged `packages/contracts` |
| tests: `apps/server` | 685 files / 11,688 tests: **11,672 pass, 15 skipped, 1 fail**, 92 min (files run one at a time; load 8 to 18). The fail is `AntigravityInstallation.test.ts` "…16 KiB kernel" (`expected 'cancelled' to be 'failed'`): test and source byte-identical to upstream, fails the same on Loom `main`, pull 16's DL-2326 (DL-2693). `GitVcsDriverCore.test.ts` passes with `loom-bin` off `PATH`; with it on, its "turns hooks off for a Git that reads no configuration…" times out at 240 s (412/413), DL-2627's host hang |
| tests: packages | shared 130 / 2,644 (2,639 pass, 5 skipped) · contracts 36 / 251 · provider-core 24 / 318 · provider-pi 16 / 306 · client-runtime 207 / 2,969 · `@t3tools/scripts` 50 / 461 (460 pass, 1 skipped) · provider-acp-registry 8 / 113: all pass. S2a's `scripts` timeouts and its acp-registry "keeps a local agent's reported version…" did not recur (DL-2692) |
| tests: `apps/web` | unit + browser (Chromium) 769 files / 9,204 tests. Run 1 (load 16 to 26): **14 fail in 10 files**, 7 min. Run 2 (load 6 rising to 25): **4 fail**, 5 min 40 s. All host load (DL-2696), below |
| tests: `apps/mobile` | unit + react 364 / 4,040: all pass, 3 min 44 s |

**The web failures, checked.** Run 1: `ChatView` (1), `ChatView.handoffCompaction` (3), `PullRequestDetailPanel.permissions`, `HtmlRenderFrame`, `MarkdownCopy`, `DocumentViewerApp` phone width, `CloudVoiceConfiguration`, `KeybindingsSettings` (3), `ProviderModelsSection`, `TelemetryExportSettings`: five 15 s test timeouts, six Playwright locator timeouts, a missing "Copied" button, `HtmlRenderFrame`'s measured height and `DocumentViewerApp`'s 1 s wait. The ten files alone at load 10: 80/81, the one failure `DocumentViewerApp` phone width; that file and `DocumentViewerApp.network` alone, twice: 10/10. Run 2: both `DocumentViewerApp` tests (follow-up 53, issue #609; they fail the same on `main`, pull 16's record), `PullRequestCodeTab` "keeps a later test file folded…" and `KeybindingsSettings` "filters actions and allows additional shortcuts…" (15 s timeouts). Those two alone at load 17 to 23, twice: 28/28, 1.2 s and 3.0 to 3.8 s; on Loom `main` at load 12 the `KeybindingsSettings` case takes 2.2 s. No failure recurs outside a whole-suite run except the two `DocumentViewerApp` tests, which are #609's.

### The ledger boots (DL-2694, DL-2695)

**The slice.** `vp run migrate-dev-db` on the merged checkout runs `runMigrations` on its snapshot, so its slice arrives at 120 and the boot has nothing to run. The slice was therefore cut by the running release's own script, read-only on the release: `node ~/loom-releases/releases/20261125-035828-ef40088/apps/server/scripts/migrate-dev-db.ts --base-dir /mnt/fast/pull17/slice-old --projects 20 --threads-per-project 100`. It read the live database (5,717,057,536 B plus a 33 MB WAL at 22:52; 8,193 threads; 108 / 1072) and wrote **2,302,824,448 B**: 2,494 threads in ten projects, 38,285 events, `effect_sql_migrations` 108 / max 108, `loom_sql_migrations` 72 / max 1072. Each boot home held a copy of it and nothing else (no settings, no secrets). Boot-to-HTTP is spawn to the first 200 on `/.well-known/t3/environment`; "cold" means the copy's pages were evicted with `posix_fadvise(DONTNEED)` first. Every server was stopped with SIGTERM by the PID captured at spawn and exited on its own within half a second. The merged checkout's `migrate-dev-db` was also run on the live source (5 × 10: 165.5 MB, applies 109 to 120 itself), so S4's tool works on the merged tree.

| Boot | Result |
| --- | --- |
| merged build, first boot, a home no build had used, cold, load 11.5 | migrations at 5.8 s, **0.17 s** for the twelve, twelve `Upgrading database (n of 12)` lines; "Listening" 8.4 s; **HTTP 26.2 s** (DL-2695) |
| the same again on a fresh copy, cold, load 17.6 | migrations 0.17 s; "Listening" 9.7 s; **HTTP 33.3 s** |
| merged build, second boot of the migrated copy | HTTP 7.4 s |
| `ef40088`, first boot of a second copy, still at 108 | "Listening" 7.8 s, "server is ready" 12.0 s |
| **merged build, first boot on that release-used home**, cold, load 4.8 | migrations at 3.5 s, **0.10 s** for the twelve; "Listening" 4.2 s; **HTTP 8.1 s** |
| **`ef40088` on the migrated copy** | **HTTP 5.6 s**; one warning, "Database migration history diverges from this build", naming 109 to 120 "(unknown to this build)"; four "ignoring invalid keybinding entry" warnings each for `terminal.previous` and `terminal.next`, which the merged build had added to the home's `keybindings.json`; no error |
| merged build, empty home | migrations 1 to 120 in 0.47 s; HTTP **5.3 s**; `effect_sql_migrations` 120 rows to 120, `loom_sql_migrations` 72 rows 1001 to 1072, 15 `loom_ts_*` triggers, 11 `workflow_*` tables, no `orchestration_v2_message_search*` object |

**Per migration, s (cold, unused home / release-used home):** 109 0.013 / 0.011 · 110 0.013 / 0.008 · **111 0.067 / 0.035** · 112 0.007 / 0.004 · 113 0.006 / 0.004 · 114 0.007 / 0.004 · 115 0.007 / 0.005 · 116 0.009 / 0.005 · 117 0.008 / 0.005 · 118 0.006 / 0.003 · 119 0.018 / 0.011 · 120 0.007 / 0.003. Against the deploy's 240 s budget the slowest boot was 33 s, on a home the cockpit's is not.

**Size.** 2,302,824,448 B before; **2,303,029,248 B** (+204,800 B, 50 pages) after the first migrating boot, no WAL after a clean stop. On the release-used copy (2,304,815,104 B after the release's boot) migrating added nothing. The cockpit's 5.7 GB file will grow by kilobytes.

**Why the first boot of a fresh slice answers late (DL-2695).** On a home no build has used, `thread-search.embedder.ready` reports `stored: 0` although the slice carries 321 embeddings (the copy renumbers rowids), and the server re-embeds them in-process before it answers HTTP: 17 to 23 s between "Listening" and the first 200. The release's first boot on such a home embeds after it answers. Once a build has booted the home, `stored: 321` and the merged build answers in 8.1 s. The cockpit's 1,096 embeddings are its own, so the deploy does not take this path. The slices, the boot homes and `/mnt/fast/pull17/` were deleted; the boot logs and timer are in the gitignored `.artifacts/pull17-s3/boots/`.

### Fixed here

- `apps/mobile/src/lib/filePreview.test.ts`, `evals/loom-handback/grade.ts`: `vp fmt`'s re-wrap committed (DL-2690, `929014891b`).
- `docs/upstream-sync/UPSTREAM_BASE` at `46f558a487` (DL-2697).
- `deploy.md`: the S3 slots of items 5, 6 and 12, the cleared-risks note, and item 2 and the headline naming #631 and #632 as riding along (DL-2698, the orchestrator's request).

Nothing in the code needed fixing: no failure points at the merge.

### For S4 and the deploy

- **The first boot of a fresh `migrate-dev-db` slice answers HTTP only after about 30 s** while it re-embeds the slice's threads (DL-2695); the dev server is not stuck. A second boot answers in about 7 s.
- **#631 and #632 ride with the deploy** unless Carl deploys `main` first; `back` removes them too (`deploy.md` item 2). The orchestrator puts them to Carl with the ship decision.
- **After `back`, the old release warns about `terminal.previous` and `terminal.next`** in `keybindings.json` once per boot; harmless.
- **Time a boot with `curl`, not Node's `fetch`:** a `fetch` probe never saw a 200 from the `ef40088` server where `curl` did (cause not read).
- Each boot of a cockpit slice engages the foreign-home guard (265 recorded worktree paths), so resumes and auto-pulls are refused, as in pull 16.
- Re-run the web browser project on a quiet host before shipping if one is available: every web failure here was a timeout under load or #609's pair, but a quiet green run is the proof (as pull 16's DL-2326).
