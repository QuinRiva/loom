## 10. Gate and audit checklist for the end state

Each line names the one session that ticks it and what "done" means. A
session appends its measured result after the last `·` when it ticks the box.
Lines are grouped by session in the order sessions meet them. The per-hunk
proofs are not repeated here: they are the "Scripted proofs" block of each
zone file, run all at once by `tools/proofs.sh`, and Appendix E's script for
the standing rulings. `R` is this runbook's directory, `W` is
`$R/tools/heavy.sh`, the wrapper (B.5's boot block uses `H` for a home
directory, so the two never share a name); every command that runs `node`, `pnpm` or `vp` carries
§13's Node prefix (the wrapper adds it itself). Commands marked "after the
merge" need the merged tree or an install and were not run by S0.

### S1 lead, opening

- [x] **preflight** · `free -g` shows at least 6 GB available; `git fetch origin main`; `git ls-remote origin refs/heads/main` and `git rev-parse origin/main` print the same sha (2 Jan: `70ca769739…`); `git cat-file -t acf6a7af00a8fcd76aad98a350a33bca03e21563` prints `commit`; `node -v` under the prefix prints `v26.15.1` · 11 GB available; both print `70ca769739`; v26.15.1
- [x] **conflict-set** · after §1's merge command, `git diff --name-only --diff-filter=U | sort | diff - <(sort .artifacts/pull21-measure/unmerged.txt)` prints nothing (211 paths; 2 UD) · 211, 2 UD
- [x] **b01** · B.1's ordered steps 6 to 12 done and its proofs print their values; no marker in B.1's paths · done, every file as the scratch resolution
- [x] **contracts-root** · `packages/contracts/src/index.ts` is gone and `src/slackBridge.loom.ts` exists; the `exports` map holds the seven Loom subpaths and the root (DL-4535, DL-4536) · done
- [x] **lockfile** · `git checkout --theirs pnpm-lock.yaml`, then `$W s1-install 5G vp i` until two passes print the same `sha256sum pnpm-lock.yaml`; B.1 step 14's four checks (after the merge) · stable on the second pass, `d902351155fc…` (DL-4730, DL-4731)
- [x] **lanes-ready** · `mkdir -p .artifacts/pull21-s1/check`; `subscription_usage` read; packages, core and chat lanes launched; server and sidebar as slots free · done

### S1 lanes (each lane, for its own zone files)

- [x] **packages** · B.9 then B.10 resolved; `$R/tools/proofs.sh $R/b09-packages.md $R/b10-mobile.md` prints no `BAD` line; the phone's list rules are in `apps/mobile/src/features/threads/threadList.ts` and `thread-list-items.tsx`, and `threadListLayout.ts` has no Loom line (DL-4710) · 33 and 41 `ok`
- [x] **core** · B.3's 20 source paths resolved and its 22 unmarked edits made; `$R/tools/proofs.sh $R/b03-server-core.md` prints 41 `ok` (trial: 12 `ok`, 29 `BAD`) · 42 `ok`, one proof added (DL-4732)
- [x] **chat** · B.6 and B.7 resolved; `$R/tools/proofs.sh $R/b06-web-chat.md $R/b07-web-panels.md` prints no `BAD` line (trial: 28 and 21 fail) · 43 and 37 `ok`, one proof corrected (DL-4791)
- [x] **server** · B.4, B.5 and B.3's tests resolved; `$R/tools/proofs.sh $R/b04-providers-pi.md $R/b05-server-platform.md $R/b03-tests.md` prints no `BAD` or `FAIL` line · 33, 29 and 5 `ok`
- [x] **sidebar** · B.8 resolved; `$R/tools/proofs.sh $R/b08-web-sidebar-settings.md` prints no `BAD` line · 45 `ok` after the lead's `git rm`
- [x] **each lane's hand-back** · resolved, new and unmarked-edited files listed; every difference from the scratch resolution (§7.2) explained; `vp fmt` run on the files it touched; no git write · DL-4750 to DL-4833

### S1 lead, closing

- [x] **b02** · B.2's hunks resolved; `AGENTS.md` is Loom's file with B.2's lines only · done; `AGENTS.md` and `README.md` are Loom's, unchanged
- [x] **appendix-d** · every row of Appendix D's D.2 made by its owner or by the lead (the Loom-only files upstream's moves broke: `LoomLinkClient.ts` first, which otherwise stops the server from starting) · seven `ok`; D.3 prints nothing
- [x] **rewriters** · `node $R/tools/contractsbarrel.mjs . --write` then `node $R/tools/effectbarrels.mjs . --write`; D.1's proof greps print their values (no import of the contracts root outside `slackBridge.loom.ts`; no Effect sub-barrel import); a second run of each changes nothing (trial: 512 and 74 files rewritten, 0 not rewritable) · 509 and 74; second run 0
- [x] **proofs** · `$R/tools/proofs.sh` (every zone file) prints no `BAD` or `FAIL` line; Appendix E's script fails only on rows a DL row explains · 366 `ok`; Appendix E 216 of 217 (`UPSTREAM_BASE`, S3's)
- [x] **names** · `git diff --name-only HEAD | node --max-old-space-size=900 $R/tools/names.cjs .` prints nothing unexplained (trial, silently merged files only: five undeclared names, each an unmarked edit of a zone file) · two lines, both upstream's (DL-4734)
- [x] **markers** · `git grep -lE '^(<<<<<<<|>>>>>>>) ' -- . ':!docs/upstream-sync' ':!patches'` prints nothing; `git diff --check` clean outside `patches/` · clean
- [x] **ledger** · `cmp <(git show acf6a7af00a8fcd76aad98a350a33bca03e21563:apps/server/src/persistence/Migrations.ts) apps/server/src/persistence/Migrations.ts` prints nothing; `grep -c '^  \[10[0-9][0-9],' apps/server/src/persistence/LoomMigrations.ts` unchanged from `origin/main` (head 1079) · identical; 79 entries
- [x] **commit** · everything staged except the rulings directory; one merge commit, `--no-verify`, with §1's two parents; `git diff --cached` empty after it · `9341d460b3`
- [x] **sweep** · `docs/upstream-sync/pull7-tools/unmarkedsweep.sh` clean against `origin/main` evaluated on the new base (light; pull 20: 284 s) · clean after DL-4736 (94 s)
- [x] **doclint** · `node apps/web/scripts/lint-plan.mjs recaps/pull20-rulings/recap.mdx; echo "exit $?"` exits 0 (after the merge) · exit 0
- [x] **first-pass** · §13's loop: eleven package checks and this runbook's `tools/` through the wrapper, each output saved under `.artifacts/pull21-s1/check/`; a DL row with, per package, the error count by rule, the seconds and the peak memory (not gated) · DL-4737
- [x] **trial-removed** · `git worktree remove --force /home/quinriva/.t3/loom-home/worktrees/loom/t3-a8aeb433-pull21-trial` · done

### Gate 1 (nothing heavy)

- [x] **tree** · §13's `merge-tree` check: the files changed against the mechanical merge are Appendix B's 211 paths, §7.3's unmarked edits, the rewriters' files and the files a DL row names · 777 files differ: Appendix B's 211, 519 whose imports alone changed, and 47 others, each a zone-file edit, an Appendix D row, a rewriter edit or a DL row
- [x] **proofs** · `$R/tools/proofs.sh` and Appendix E's script rerun on the merge commit · 366 `ok`; Appendix E 216 of 217 (`UPSTREAM_BASE`, S3's); no marker; both rewriters 0 left; `names.cjs` over the 777 prints only the known unused test import
- [x] **reads** · §7.5's list read; a verdict · clean (DL-4850)

### Integration tracks

- [x] **server-clean** · server track: the last saved check of `packages/contracts`, `shared`, `provider-core`, `provider-pi`, `scripts`, `evals` and `apps/server` each exits 0, within three runs a package or with a DL row · 0 errors in all seven; `apps/server` on its 2nd check, `provider-pi` rerun once, the other five from the first pass, unedited since (DL-4860)
- [x] **composer** · server track: `grep -n 'LoomSessionComposerLive' apps/server/src/orchestration-v2/runtimeLayer.ts` shows the provide between the cleanup provide and `Layer.provideMerge(layerLeaves)` (trial: l.486 between l.482 and l.487), and nowhere else outside tests; `runtimeLayer.loom.test.ts` passes with its assertions unchanged · l.486 between l.482 and l.487; the test passes, assertions unchanged
- [x] **link** · server track: `src/loom/link/crossing.test.ts` passes (it covers Appendix D's `LoomLinkClient.ts` fix; the first test to run) · passes; one expectation gained upstream's `receiverLabel` (DL-4866)
- [x] **sqlite-both-branches** · server track: B.5's new test for the server branch of `Sqlite.ts` written and passing (DL-4610) · written in S1; passes
- [x] **budget** · server track: `agentContextBudget.json`'s third value re-measured (DL-4524) and `agentContextLimits.json` not raised above `origin/main`'s · 68,170 (DL-4865); limits unchanged
- [x] **client-clean** · client track: the last saved check of `packages/client-runtime`, `apps/web`, `apps/mobile` and `apps/desktop` each exits 0; `vp run lint:mobile` once; `reactCompilerCoverage.test.ts` passes · all four exit 0 and the coverage test passes; `lint:mobile` cannot run on sloth (no `ktlint` or `detekt`), CI runs it (DL-4890)
- [x] **overlap** · both overlap reviews read `Status: complete`; every DEFECT fixed by its track with a test · three defects, each fixed with a test (DL-4861, DL-4895, DL-4896)
- [x] **production-edits** · `production-edit-review.md` reads `Status: complete`; every production file either track edited has a disposition · clean; one follow-up (DL-4936)

### S3, in this order (every heavy step through the wrapper; times and peaks copied from `heavy.log`)

- [x] **catch-up** · `git fetch origin`; `origin/main` merged in if it moved (never rebased); a DL row either way; no duplicate Loom migration id · nothing to merge (DL-4945)
- [x] **install** · `$W s3-install 5G vp i`; `git status --short pnpm-lock.yaml` prints nothing · 3 s; unchanged
- [x] **final-pass** · the loop below: every workspace checked, in thirteen runs whose paths together are the whole tree; each exits 0 · one whole-tree check in place of the thirteen (DL-4990): exit 0 before the suites and again on the final tree, 46 s, 5.3 GiB
- [x] **knip** · `$W s3-knip 6G vp run knip:check` exits 0, or its findings fixed and the owning package's check rerun once (pull 20: three unused exports) · exit 0, twice
- [x] **build** · the deploy's own line on the service's Node: `PATH="$HOME/.local/share/loom-home/node-v26.13.1-linux-x64/bin:/usr/local/bin:/usr/bin:/bin" LOOM_PULL_NODE=/nonexistent $W s3-build 6G pnpm exec vp run --no-cache --filter t3 build` exits 0 (`LOOM_PULL_NODE=/nonexistent` keeps the wrapper from putting 26.15.1 in front) · exit 0 on v26.13.1, 51 s, 4.8 GiB at most
- [x] **suites** · each suite once, from its package directory, `VITEST_MAX_WORKERS=4`, smallest first: `packages/contracts`, `provider-core`, `provider-pi`, `shared`, `scripts`, `evals`, `packages/client-runtime`, `apps/desktop`, `apps/web` (unit, then browser), `apps/mobile`, then `apps/server` under `bg_start`. No relay or stage variable set (§13). Pull 20's sizes on the cockpit: server 705 files in 66 minutes on 16 cores; the other eleven about 8 minutes together. Nobody has timed them here: record each · all twelve green after the fixes; the server suite 14 min 16 s; table in `s3-record.md`
- [x] **host-only** · a failure is tolerated only when named with its proof: the two `PeerLinks.test.ts` host-name cases and the desktop WSL case failed on the cockpit for the host's reasons (pull 20's follow-up 59); whether they fail on sloth is not known · one file, the desktop `libsecret` helper; none of the cockpit's three fail here (DL-4953)
- [x] **audits** · `unmarkedsweep.sh` and `unmarkedsweep.sh --report`; `python3 docs/upstream-sync/pull7-tools/lostdecls.py origin/main acf6a7af00a8fcd76aad98a350a33bca03e21563`: every Loom-added name lost is one a DL row drops on purpose · both sweeps clean; 7 Loom-added names gone, each by an existing ruling
- [x] **boot-slice** · "S3's boots", boot A · passes: 192 / 1079, 0.91 s of migrations, first 200 at 5.4 s
- [x] **boot-ledger** · "S3's boots", boot B · passes: 192 / 1079 through the command and through the server
- [x] **bridge-root** · light: `node -p 'require("./packages/contracts/package.json").exports["."]'` prints `./src/slackBridge.loom.ts`, and from a scratch folder linked to the merged checkout `node --input-type=module -e 'import("@t3tools/contracts").then(m => console.log(Object.keys(m).length))'` prints a count and no error, as the cockpit's Slack bridge imports it (`deploy.md` item 9; DL-4536) · the path prints; 2,649 names
- [x] **base** · `docs/upstream-sync/UPSTREAM_BASE` holds `acf6a7af00a8fcd76aad98a350a33bca03e21563` · done
- [x] **deploy-slots** · `deploy.md`'s **S3:** slots filled · filled

```sh
# S3's final pass: thirteen runs whose paths together are every workspace and the root. Not run by S0.
R=docs/upstream-sync/46-cadence-pull-21-20270102; W=$R/tools/heavy.sh; mkdir -p .artifacts/pull21-s3/check
g1="packages/contracts packages/shared"
g2="packages/provider-core packages/provider-pi packages/provider-testing packages/effect-acp packages/effect-codex-app-server"
g3="$(ls -d packages/provider-* | grep -vE 'provider-(core|pi|testing)$' | tr '\n' ' ')"
g4="$(ls -d packages/source-control-* packages/issue-tracker-* packages/secret-provider-* packages/ssh packages/tailscale packages/audio-cpp | tr '\n' ' ')"
g5="packages/client-runtime packages/terminal-ghostty"
g6="scripts evals oxlint-plugin-t3code infra"
g7="apps/desktop"; g8="apps/marketing apps/docs"; g9="apps/mobile"; g10="apps/mobile-nitro"; g11="apps/web"; g12="apps/server"
g13="$(git ls-files | cut -d/ -f1 | sort -u | grep -vxE 'apps|packages|scripts|evals|oxlint-plugin-t3code|infra|\.repos' | tr '\n' ' ')"
# coverage: every workspace directory is in exactly one group (prints nothing when it is)
comm -3 <(ls -d apps/* packages/* | sort) <(echo $g1 $g2 $g3 $g4 $g5 $g7 $g8 $g9 $g10 $g11 $g12 | tr ' ' '\n' | grep -E '^(apps|packages)/' | sort)
i=0; for g in "$g1" "$g2" "$g3" "$g4" "$g5" "$g6" "$g7" "$g8" "$g9" "$g10" "$g11" "$g12" "$g13"; do i=$((i+1))
  $W "s3-final-$i" 8G vp run check $g > .artifacts/pull21-s3/check/g$i.txt 2>&1; echo "g$i exit $?"; done
```

Use for each group the cap its packages needed in the integration tracks'
last runs. If a group of small packages is refused or killed, split it in
two; never widen one. A non-zero exit goes back to the track that owns the
package, and only that group is rerun.

### Hand-back eval, S4, final catch-up, shipper, post-deploy

- [x] **eval** · `eval-summary.md` committed; no `error` rows; verdicts compared with pull 20's; cost and wall time in a DL row · no case that passed in pull 20 fails; $51, 19 min 29 s (DL-4965, DL-4966)
- [x] **s4** · §9's list run on one dev server through the wrapper; each unrun journey named with why and who can run it; the server stopped; `s4-record.md` written · all pass; one fix (DL-4970); three rows for after the merge (34 to 36)
- [ ] **catch-up-final** · `git fetch origin`; merge if `main` moved, with that package's check and the tests beside; `git ls-remote origin refs/heads/main` equals the merged `origin/main` ·
- [ ] **ship** · every other thread idle, no dev server; `git diff --cached` empty; `free -g`; `$W ship <cap> pnpm ship --merge-only …` under `bg_start`; on a refusal or a memory kill: stop and report (§8.1 row 1) ·
- [ ] **post-deploy** · on sloth: `deploy.md`'s sloth lines read back; an outcome for every `follow-ups.md` row; one issue for what only the cockpit can read; the recap PR; `~/.cache/loom-pull21/` deleted ·

### S3's boots

Both boots run the **built** server (`apps/server/dist/bin.mjs`, from the
**build** line above) through the wrapper, on the service's Node 26.13.1,
which is what the deploy will use; together they are the proof that the
release starts on that Node (§5.3). Stop each server by the process id
captured at its start. Homes live under `~/.cache/loom-pull21/` and are
deleted at the end.

- **Boot A: the first boot on real data.** Cut a slice of sloth's live
  database with the **running** release's own tool, so that it is at the old
  ledgers (173 and 1078) and the merged build has everything to do:
  `$W s3-slice 3G node ~/loom-releases/current/apps/server/scripts/migrate-dev-db.ts --source ~/.t3/loom-home/userdata/statev2.sqlite --base-dir ~/.cache/loom-pull21/slice --projects 20 --threads-per-project 100`
  (read-only on the live file; the merged tree's `migrate-dev-db` would run
  upstream's migrations itself and leave the boot nothing to prove). Start
  that command with the service's path in front and
  `LOOM_PULL_NODE=/nonexistent`, as the **build** line does, so the running
  release's tool runs on its own Node. Then boot the merged build on the
  slice with B.5's `run` helper, which already uses the service's Node: `run
  s3-slice-boot serve --base-dir ~/.cache/loom-pull21/slice --port $PORT`. **Pass:** the log shows nineteen upstream steps
  (`174` to `192`), "Migrations ran successfully", and "Loom migrations ran
  successfully" naming `1079`; the ledgers read 192 and 1079 (B.5's `heads`
  one-liner); `/.well-known/t3/environment` answers 200. **Record:** seconds
  per migration over 0.02 s, spawn to the first 200, and the slice's row
  counts beside the live file's, for `deploy.md` item 6: sloth's own figure
  is a measurement; the cockpit's is sloth's slice scaled by row counts and
  stays an estimate, because nobody here can read the cockpit's database.
- **Boot B: Loom's ledger runs when upstream's is already current.** B.5,
  "The boot proof": an empty home, booted once (192 and 1079), its Loom
  ledger wound back one step, then the `t3` command path and the server path
  each made to bring it forward again. **Pass:** `192 1079` after each, with
  "Loom migrations ran successfully" in the log. **Fail:** the server answers
  200 with `192 1078`. This is the only proof of the rule in this pull: the
  deploy itself cannot show it, because upstream's own nineteen migrations
  open the gate regardless. It also stands in for the empty-home boot earlier
  pulls ran separately.

Not run this pull (§2.3): the old release against the migrated database
(§5.7 reads the refusal in the code), and `launcherSeam.test.ts` on its own
(it runs inside the server suite; the launcher protocol stays 4, §5.6).
