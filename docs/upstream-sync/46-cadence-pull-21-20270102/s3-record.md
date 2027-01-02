## S3 record: the one full run (2 January 2027, 13:42 to 14:45, sloth)

Thread `thread:mcp:5451bce5-f412-4f66-b85d-9a7a5b36b408:workstream-scaffold:pull21-main-graph:7`. Decision rows DL-4945 to DL-4954. The run began at `97e84443e7`; its code commits are `47efad5751`, `132028819a` and `78ac0e5a2d`.

**Result: green, with one test file tolerated as the host's.** The checks, the build and both boots pass. The suites found two speed-ups of upstream's that Loom had silently switched off, both fixed, and no other fault in what runs. First-boot migrations took 0.91 s on two thirds of sloth's data.

### Gates

| Gate | Result |
| --- | --- |
| catch-up | nothing to merge; `origin/main` is `70ca769739` |
| install | `vp i` 3 s; lockfile unchanged |
| whole-tree check | exit 0 at the start (43 s) and on the final tree (46 s, 10,862 files, no error or warning) |
| knip | exit 0 both times |
| the deploy's build line, Node 26.13.1 | exit 0, 50 s and 51 s. The second build holds every production change; only tests and test kits changed after it |
| marker sweep, and `--report` on the new base | clean; one thin file, `DrainableWorker.test.ts`, as in earlier pulls |
| lost declarations | 7 Loom-added names gone, each by an existing ruling (DL-4553, DL-4696, DL-4710, DL-4736) |
| ledger | `Migrations.ts` and every migration file byte-identical to upstream's; Loom's head 1079 |
| zone-file proofs; Appendix E | no `BAD` line; E's three misses were marker counts S3's own test hunks raised, corrected |
| Slack bridge root | loads on 26.13.1, 2,649 names |
| `vp run lint:mobile` | **not run.** Sloth has no `ktlint` or `detekt`, and GitHub Actions is disabled on the repository, so nothing else runs it. Accepted by the orchestrator: Loom changes no Kotlin or Swift file against upstream |

### Suites

Each ran once from its package directory; a failure was rerun as its own file. "First run" is before the fixes.

| Suite | Files / tests | First run | After | Seconds | Peak MiB |
| --- | --- | --- | --- | ---: | ---: |
| `packages/contracts` | 27 / 199 | pass | | 4 | 567 |
| `packages/provider-core` | 26 / 180 | pass | | 4 | 570 |
| `packages/provider-pi` | 18 / 253 | pass | | 7 | 1,162 |
| `packages/shared` | 147 / 2,116 | pass | pass, rerun whole after DL-4952 | 20 | 818 |
| `scripts` | 36 / 171 | pass | | 14 | 940 |
| `evals` | 11 / 200 | pass | | 16 | 1,799 |
| `packages/client-runtime` | 286 / 2,600 | 4 fail | pass | 61 | 1,239 |
| `apps/desktop` | 133 / 840 | 1 file fails | tolerated | 37 | 1,336 |
| `apps/web` unit | 419 / 5,353 | 1 fails | pass | 160 | 2,009 |
| `apps/web` browser | 250 / 1,627 | killed at 6G with 4 workers; then 3 fail | pass | 309, in three shards of 2 workers | 4,562 |
| `apps/mobile` | 293 / 2,823 | 2 fail | pass | 119 | 5,823 |
| `apps/server` | 725 / 9,528 | 22 fail | pass | **856** | 3,788 |

Also run, because Loom changes them: `effect-codex-app-server`, `provider-acp-registry`, `source-control-github`, `oxlint-plugin-t3code` and `infra/relay` pass; `provider-testing` and `provider-opencode` pass after a test fix each (DL-4952).

**Tolerated:** `apps/desktop/scripts/browser-secret-native.test.mjs`. It compiles a helper against `libsecret`, whose development files sloth lacks. The file is upstream's, unchanged, and fails the same way on a clean checkout of `acf6a7af00`.

**How the server's 22 were judged.** They failed the same way alone. A clean checkout of upstream beside this worktree passed all of its own cases on this machine (255 of 255), which rules out the host. Loom's `IdAllocator.ts`, copied alone into that checkout, reproduced 12 of them. Each cause is in DL-4950 and DL-4951. The checkout is removed.

### Production files S3 changed

| File | Change |
| --- | --- |
| `apps/server/src/loom/orchestration/dispatcher/isolatedLaunch.ts` | A sub-thread stopped, resumed, then cut by a restart is relaunched (DL-4946) |
| `packages/client-runtime/src/platform/shellCacheDecoding.ts` | Cached rows take upstream's fast reader again (DL-4947) |
| `apps/mobile/src/features/home/HomeScreen.tsx`, `features/threads/useFilteredThreadSearch.loom.ts` | The phone's Home screen is compiled again (DL-4949) |

### Boots, on the built server and Node 26.13.1

**The slice** was cut by the running release's own tool in 33 s, peaking at its 3 GiB cap: 1.17 GB, ledgers 173 and 1078.

| Rows | Slice | Live |
| --- | ---: | ---: |
| turn items | 119,277 | 170,706 |
| nodes | 114,848 | 164,364 |
| messages | 10,567 | 15,623 |
| runs | 3,467 | 4,858 |
| threads | 983 | 1,334 |
| events | 34,102 | 59,463 |
| file | 1.17 GB | 1.84 GB |

- **Boot A, the slice, pages evicted first: pass.** Nineteen steps, then `1079_LoomHumanSteps`; ledgers 192 and 1079; 185's index gone and the four new objects present. **0.91 s** from the first step to Loom's last; first 200 at 5.4 s; peak 2.0 GiB. The foreign-home guard refused to start real agents on the copy, as it should.
- **Seconds over 0.02:** 174 with the read-ahead 0.35; 175 0.03; 176 0.07; 181 0.11; 184 0.02; 185 0.08; 186 0.03; 188 0.15.
- **Scaled.** Sloth's live file: under 2 s. The cockpit: about 27 s, 38 s with a margin. That is these figures times its row counts of 22 Dec (7 s) plus the 19.5 s pull 20 measured there for reading the file in. It is an estimate; the line that would need action is 120 s.
- **Boot B, an empty home: pass.** 192 and 1079 at first boot, first 200 at 3.3 s, no `orchestration_v2_message_search` object. Wound back to 192 and 1078, `t3 auth session list` and then a server start each brought it to 192 and 1079 and logged the migration.

Both homes are deleted.

### Heavy runs

| Label | Cap | Exit | Seconds | Peak MiB |
| --- | --- | ---: | ---: | ---: |
| s3-install | 5G | 0 | 3 | 793 |
| s3-final | 8G | 0 | 43 | 5223 |
| s3-knip | 6G | 0 | 32 | 2433 |
| s3-build | 6G | 0 | 50 | 4945 |
| s3-suite-contracts | 6G | 0 | 4 | 567 |
| s3-suite-provider-core | 6G | 0 | 4 | 570 |
| s3-suite-provider-pi | 6G | 0 | 7 | 1162 |
| s3-suite-shared | 6G | 0 | 20 | 798 |
| s3-suite-isolated | 4G | 1 | 10 | 750 |
| s3-suite-scripts | 6G | 0 | 14 | 940 |
| s3-suite-isolated | 4G | 1 | 11 | 740 |
| s3-suite-evals | 6G | 0 | 16 | 1799 |
| s3-suite-isolated-red | 4G | 1 | 7 | 683 |
| s3-suite-client-runtime | 6G | 1 | 61 | 1239 |
| s3-isolated-check | 4G | 0 | 12 | 1327 |
| s3-suite-desktop | 6G | 1 | 37 | 1336 |
| s3-suite-isolated | 4G | 0 | 11 | 742 |
| s3-suite-web-unit | 6G | 1 | 160 | 2009 |
| s3-suite-client-runtime-fix | 4G | 0 | 1 | 376 |
| s3-suite-web-browser | 6G | 137 | 114 | at the cap |
| s3-check-cr | 6G | 0 | 3 | 851 |
| s3-suite-mobile | 6G | 1 | 119 | 5823 |
| s3-suite-web-browser-1 | 6G | 1 | 92 | 4492 |
| s3-suite-web-fix | 5G | 0 | 31 | 1982 |
| s3-suite-web-browser-2 | 6G | 0 | 106 | 4482 |
| s3-suite-mobile-fix | 6G | 0 | 52 | 4991 |
| s3-suite-web-browser-3 | 6G | 0 | 111 | 4562 |
| s3-suite-web-fix2 | 5G | 0 | 13 | 1473 |
| s3-check-clients | 6G | 1 | 5 | 1257 |
| s3-check-clients | 6G | 0 | 5 | 1263 |
| s3-suite-mobile-fix | 6G | 0 | 50 | 4693 |
| s3-build-2 | 6G | 0 | 51 | 4653 |
| s3-slice | 3G | 0 | 33 | 3072 |
| s3-slice-boot | 3G | 0 | 9 | 2043 |
| s3-ledger-1 | 3G | 0 | 7 | 530 |
| s3-ledger-2 | 3G | 0 | 0 | 97 |
| s3-ledger-3 | 3G | 0 | 5 | 439 |
| s3-suite-server | 6G | 1 | 856 | 3788 |
| s3-suite-server-rerun | 6G | 1 | 135 | 2740 |
| s3-upstream-install | 5G | 0 | 10 | 3131 |
| s3-upstream-baseline | 6G | 1 | 16 | 1482 |
| s3-upstream-baseline | 6G | 0 | 74 | 2194 |
| s3-upstream-probe | 6G | 1 | 60 | 1948 |
| s3-suite-stories | 6G | 1 | 83 | 2595 |
| s3-suite-prw | 4G | 0 | 6 | 628 |
| s3-suite-prw | 4G | 0 | 10 | 725 |
| s3-suite-server-fix | 6G | 0 | 160 | 2968 |
| s3-check-server-tests | 6G | 0 | 8 | 1545 |
| s3-suite-server-harness | 6G | 0 | 129 | 4762 |
| s3-suite-effect-codex-app-server | 6G | 0 | 3 | 519 |
| s3-suite-provider-testing | 6G | 1 | 1 | 238 |
| s3-suite-provider-acp-registry | 6G | 0 | 6 | 776 |
| s3-suite-provider-opencode | 6G | 1 | 124 | 1218 |
| s3-suite-source-control-github | 6G | 0 | 7 | 789 |
| s3-suite-oxlint-plugin-t3code | 6G | 0 | 10 | 685 |
| s3-suite-relay | 6G | 0 | 27 | 3605 |
| s3-upstream-libsecret | 3G | 1 | 2 | 599 |
| s3-suite-provider-testing | 4G | 0 | 2 | 199 |
| s3-suite-opencode-fix | 4G | 0 | 2 | 376 |
| s3-suite-provider-testing | 4G | 0 | 2 | 202 |
| s3-suite-shared-2 | 4G | 0 | 20 | 818 |
| s3-final-2 | 8G | 0 | 46 | 5377 |
| s3-knip-2 | 6G | 0 | 18 | 1997 |

One was killed for memory, `s3-suite-web-browser`, alone and at its cap. `s3-upstream-baseline` exited 1 the first time because it ran with this worktree's `vp`.
