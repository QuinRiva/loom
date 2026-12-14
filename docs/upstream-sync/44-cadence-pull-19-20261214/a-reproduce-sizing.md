## Appendix A: reproduce the sizing

Run from this worktree's root unless a line says otherwise. `T` is the
mid-merge trial worktree (read-only), `O` the capture directory, `R` this
runbook's directory. Numbers after `#` are what S0 measured on 14 Dec 2026;
live counts drift. The research threads' scratch scripts are under
`.artifacts/pull19-measure/scratch/<key>/`, their findings under
`.artifacts/pull19-measure/findings/` and their second-round fragments under
`.artifacts/pull19-measure/frag/<key>/` (all gitignored; what the runbook
needs from them is copied into it). Every command that produced a number the
runbook uses is below or in a research block after it.

```sh
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
O=.artifacts/pull19-measure
R=docs/upstream-sync/44-cadence-pull-19-20261214
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db
export BASE=$B UP=$U                                          # read by tools/*.py

git rev-parse upstream/main origin/main HEAD                  # 349fb6fb16… 881948a257… 881948a257… (no fetch of upstream: DL-3503)
find "$(git rev-parse --git-common-dir)/refs" -name '*.lock'  # nothing
git merge-base HEAD $U                                        # 4cf5a21959a864e427b32ad3c3f442f25f49942c (= UPSTREAM_BASE)
git rev-list --count --first-parent $B..$U                    # 2040 (all first-parent)
git log -1 --format='%H %ci %s' $U                            # 349fb6fb16… 2026-12-14 00:24:24 -0300 fix(web): average weekly accounts in one thread details row (#55339)
git -c diff.renameLimit=30000 diff --shortstat $B $U -- . ':!.repos'   # 3683 files, +242537/−164961
python3 $R/tools/composition.py $O > $O/composition.md       # source +127,199/−36,601 (2,436 files) · tests +89,439/−120,991 (1,008) · catalogues +11,487/−2,655 · config 10,076 · lockfile +2,231/−2,565 · generated 1,320 · docs +505/−161
# The orchestrator captured these before S0 (the same commands as pull 18's Appendix A):
#   upstream-log.txt, upstream-biggest.txt, merge-output.txt, unmerged.txt, status-porcelain.txt,
#   conflicts-markers-loom.txt (markers, `loom:` lines, path), migrations.txt, tools-diff.txt,
#   pnpm-workspace-diff.txt, root-package-diff.txt
#   #53486 610 files · #53347 140 · #51939 128 · #53761 117 · #51000 100 · #49751 78 · #52140 74
# commit types (composition.md): fix 1775, perf 120, feat 88, test 31, chore 13, refactor 7, docs 3, ci 2

# The trial merge (the orchestrator ran it; S0 only read it). A git worktree on a detached origin/main:
#   git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff $U
(cd $T && git rev-parse HEAD MERGE_HEAD)                      # 881948a257… 349fb6fb16…
(cd $T && git diff --name-only --diff-filter=U | wc -l)       # 131
(cd $T && git status --porcelain | awk '{print $1}' | sort | uniq -c)   # 125 UU, 6 UD (all server tests), 3224 M, 295 A, 27 D, 6 R
cmp <(git show $U:apps/server/src/persistence/Migrations.ts) $T/apps/server/src/persistence/Migrations.ts   # identical

# Captures against the mid-merge worktree (pull 9's tools write into $O; cwd = $T, $O absolute):
(cd $T && A=$OLDPWD/$O && P=$OLDPWD/docs/upstream-sync/pull9-tools \
  && git rev-parse HEAD > $A/ours.txt && echo $U > $A/theirs.txt && git merge-base HEAD $U > $A/base.txt \
  && git -c diff.renameLimit=30000 diff --name-status $B $U > $A/upstream-namestatus.txt \
  && git -c diff.renameLimit=30000 diff --name-status $B HEAD > $A/loom-namestatus.txt \
  && git status --porcelain=v2 > $A/status-v2.txt && git ls-files -u > $A/ls-files-u.txt \
  && python3 $P/classify.py $A && python3 $P/automerged.py $A && python3 $P/dangling.py $A && python3 $P/zones.py $A > $A/zones.md)
#   -> conflicted 131; both-modified automerged 233; lost-ours 9 files, 14 names (Appendix C, D); dangling 11 files, 19 specifiers, 1 real (Appendix D)
python3 $R/tools/hunks.py $T $O                               # 131 files, 263 hunks: 221 c / 33 o / 2 A / 7 B -> $O/hunks.json, hunks.md
python3 $R/tools/peek.py $T <path> 40                         # both sides of each hunk of one file
python3 $O/assign/zones.py                                    # the zone partition: 131 paths, each in exactly one of b01..b10 -> $O/assign/assignment.json, partition.md
python3 $O/assign/partition.py                                # Appendix B's index table and per-zone path lists -> $R/b-conflict-partition.md
#   zones.py's table: tests 34 paths (6 UD), 43 hunks, 131 loom lines · source and config 96 paths, 187 hunks, 1,137 loom lines
#   57 non-lockfile hunks have a side of 20+ lines (34 in source); 104 have both sides at 5 lines or fewer
#   lane sizes in pull-15 units, max((hunks − 0.5 × test `o` hunks)/121, loom lines/701):
#   core (b03, b04) 39 paths / 74 hunks / 411 lines = 0.59 · web (b06 to b08) 42 / 90 / 598 = 0.85 · platform (b05, b09, b10) 38 / 55 / 240 = 0.45
python3 $R/tools/overlap.py $O $T                             # 233 files; 1366 loom lines merged = 1366 at HEAD; 0 differ; 7885 Loom-added lines, 0 missing
python3 $R/tools/imports.py $T $O/loom-only-imports.md        # Loom-only 865 (832 Loom's own); 26 broken; 10 bare-missing; 17 strict (Appendix D)
bash $R/tools/prdigest.sh $O '#650'                           # the first row is pull 18's own merge (#651, 714a00d47f); then 28 merges, #654 to #715
git log --first-parent --oneline 714a00d47f..HEAD | wc -l     # 28
loom-deploy status --json                                     # running 20261209-025312-881948a, version 100.20261209.1, launcher protocol 4, phase live
node -v; pnpm -v                                              # v26.13.1; 12.14.0
df -h / /mnt/fast                                             # / 96 % (64 to 68 G free); /mnt/fast 61 % (77 G free)
git worktree list | wc -l                                     # 198
# Gate 1 "reads" rows per zone file (each zone file's opening paragraph states its count):
for f in $R/b0*.md $R/b10*.md; do printf '%s %s\n' "$f" "$(grep -c -E '\|\s*\**reads\**[^|]*\|\s*$' $f)"; done
# §8.2 citations (run after any edit to a zone file; each bold title must be a bullet of §8.2):
rg -n '§8\.2' $R/*.md
python3 $O/assemble-seams.py                                  # rebuilds 06-seams.md from the second-round fragments (S0 only)
```

The research threads' own command lists follow, one block per area, as they
wrote them in the first round. Their keys: `cfg` config and toolchain; `lint`
the lint and type check rebuild; `docs` docs, `AGENTS.md` and the eval;
`server` B.3's source; `servertests` story testing and B.3's tests;
`providers` B.4 and usage; `tools` agent tools and MCP; `platform` B.5;
`deploy` migrations, launcher and host; `webchat` B.6; `panels` B.7; `sidebar`
B.8; `packages` B.9; `mobile` B.10; `overlap` Appendix C; `rehome` Appendix D;
`rulings` §8.2 and Appendix E; `carry` earlier pulls' leftovers; `featA`
thread groups and subagents; `featB` linked environments and voice; `sweep`
the whole upstream log. Where a zone file or appendix still names one of these
keys, it means that area's section of this runbook.

### cfg

```bash
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial; S=.artifacts/pull19-measure/scratch/cfg

# Hunks
for p in package.json apps/web/package.json apps/mobile/vite.config.ts scripts/check-changed.ts scripts/lib/cli-external-packages.test.ts; do python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T $p 40; done
sed -n 1,70p "$T/patches/@pierre__diffs@1.7.0-beta.4.patch"; grep -n "pnpm-lock" .artifacts/pull19-measure/hunks.md
awk '/^<<<<<<< /{...} ' $T/pnpm-lock.yaml   # both sides of the 33 lockfile hunks, first 140 chars

# Loom and upstream deltas, PRs behind them
git diff $B origin/main -- package.json pnpm-workspace.yaml scripts/check-changed.ts scripts/lib/cli-external-packages*.ts apps/web/package.json "patches/@pierre__diffs@1.7.0-beta.4.patch" "patches/@ff-labs__fff-node@0.11.0.patch"
git diff $B $U -- package.json pnpm-workspace.yaml scripts/check-changed.ts scripts/lib/cli-external-packages.test.ts apps/web/package.json "patches/@pierre__diffs@1.7.0-beta.4.patch"
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- <each path>
git show 67f96926f10 d06407a42c3 d33531669dc ec00ae17585 -- package.json; git show b3afee69482 --stat; git show 9f2673ff58e --stat
git log -1 ff595b08f1c; git log --first-parent origin/main --ancestry-path ff595b08f1c..origin/main | tail -1   # PR #665

# Toolchain at three refs, host
for r in $B HEAD $U; do git show $r:package.json | grep -nE '"node"|packageManager|"knip"|tsgo'; git show $r:pnpm-workspace.yaml | grep -nE 'vite-plus|vitest|effect:|nitro-ui'; done
node -v; pnpm -v; which node pnpm vp; vp --version; ls ~/.n/n/versions/node/; ls -la ~/.n/bin/pnpm; ls ~/.cache/node/corepack/v1/pnpm/
cat ~/loom-releases/deploy.json

# Workspace file: duplicate key, patch references, Loom lines
node -e '<js-yaml load>' $T/pnpm-workspace.yaml; node -e '<yaml parseDocument errors>' $T/pnpm-workspace.yaml
grep -oE 'patches/[^ "]+\.patch' $T/pnpm-workspace.yaml | sort -u | comm -3 - <(ls $T/patches/*.patch | sort)
git diff --name-status $B origin/main -- patches; git diff --name-status -M $B $U -- patches
for f in $(git diff --name-only $B origin/main -- '*package.json' pnpm-workspace.yaml); do git diff -U0 $B origin/main -- $f | grep -E '^\+[^+]' | sed 's/^+//' | while read l; do grep -qxF -- "$l" $T/$f || echo MISSING; done; done
python3 (json object_pairs_hook over every trial package.json outside .repos)   # 0 duplicates

# Patch dry-runs (registry tarballs in $S, deleted after)
grep -vE '^(<<<<<<< |=======$|>>>>>>> )' "$T/patches/@pierre__diffs@1.7.0-beta.4.patch" > $S/pierre-resolved.patch
curl -sfL https://registry.npmjs.org/@pierre/diffs/-/diffs-1.7.0-beta.4.tgz | tar -xz -C $S/pierre --strip-components=1
(cd $S/pierre && patch -p1 --dry-run --verbose < ../pierre-resolved.patch); (copy outside the repo) git apply --check pierre-resolved.patch
grep -rn capturePendingLayoutAnchor $S/pierre/dist; grep -rn getHostElement $S/pierre/dist
cmp <(git show HEAD:patches/@earendil-works__pi-coding-agent@1.6.1.patch) $T/patches/@earendil-works__pi-coding-agent@1.6.1.patch   # and fff-node

# onnxruntime coexistence
grep -A8 '"dependencies"' node_modules/.pnpm/@huggingface+transformers@4.3.0*/node_modules/@huggingface/transformers/package.json
curl -sf https://registry.npmjs.org/@huggingface%2Ftransformers   # onnxruntime-node pin of 4.2.0..4.4.0-next.1
readelf -d node_modules/.pnpm/onnxruntime-node@1.30.0/node_modules/onnxruntime-node/bin/napi-v6/linux/x64/*   # NEEDED/SONAME libonnxruntime.so.1
curl -sfL -o $S/ort-1.31.1.tgz https://registry.npmjs.org/onnxruntime-node/-/onnxruntime-node-1.31.1.tgz   # linux-x64 files extracted, + onnxruntime-common 1.31.1
python3 (hand-encoded 65-byte Identity ONNX model) > $S/id.onnx
node $S/both.cjs 1.30.0 | 1.31.1 | 1.30.0,1.31.1 | 1.31.1,1.30.0; node $S/worker.cjs   # second load: "version `VERS_1.31.1' not found" / reverse
grep -n 'onnx_node_default\|ONNX\.' .../transformers/dist/transformers.node.mjs   # InferenceSession, Tensor only
python3 (settings.json threadSearchEmbedding keys); sed -n 160,170p packages/contracts/src/settings.loom.ts

# Slack bridge
cat ~/loom-slack-bridge/package.json ~/loom-slack-bridge/scripts/link-contracts.ts
ls -la ~/loom-bridge-releases/current ~/loom-bridge-releases/current/node_modules/@t3tools/ ~/loom-bridge-releases/current/node_modules/effect
systemctl --user show loom-slack-bridge -p WorkingDirectory,ExecStart
python3 (names imported from @t3tools/contracts in src/**, checked for export in $T/packages/contracts/src)   # 21/21
grep -rnE "^\s+(dispatchCommand|launchThread|subscribeThread|subscribeShell|assetsPersistChatAttachments|subscribeServerConfig):" $T/packages/contracts/src

# New packages, build
diff <(git ls-tree --name-only $B apps/ packages/ infra/ apps/mobile-nitro/Modules/) <(git ls-tree --name-only $U ...)
sed -n 75,110p $T/apps/server/vite.config.ts; git grep -nE '"typecheck"|typecheck:' $U -- '*/package.json' '*vite.config.ts'

# Callers of removed scripts
git grep -nE '(pnpm|vp run|vpr) (lint|typecheck|tc)\b' HEAD -- ':!.repos' ':!docs/upstream-sync'; grep -rnE ... ~/.pi/agent/skills .t3code scripts deploy docs/operations AGENTS.md

# Disk
pnpm store path; du -sh node_modules; du -sh --apparent-size node_modules; du -sh ~/.local/share/pnpm/store/v11 node_modules; stat -c '%h' <a store-linked file>; df -h / /mnt/fast

# Issues and PRs
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open
for n in <open PRs>; do gh pr view $n --json files -q '.files[].path' | grep -E '<zone paths>'; done; gh pr diff 685; gh pr diff 693
```

### lint

```sh
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial; S=.artifacts/pull19-measure/scratch/lint
git show --stat 67f96926f10 d33531669dc d06407a42c3
git show d06407a42c3 -- package.json vite.config.ts AGENTS.md .github/workflows/ci.yml .github/workflows/release.yml scripts/check-changed.ts docs/operations/00_development.md
git show 67f96926f10 -- package.json AGENTS.md vite.config.ts tsconfig.effect.json oxlint-plugin-t3code/ docs/operations/00_development.md
git show d33531669dc -- tsconfig.effect.json package.json vite.config.ts
gh pr view 53461 --repo pingdotgg/t3code --json body; gh pr view 53486 …; gh pr view 53347 …
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- vite.config.ts '.oxlintrc*' oxlint-plugin-t3code package.json .github/workflows
git grep -n '"typecheck"' $U -- '*package.json'; git show $U:package.json
git diff --name-status $B $U -- oxlint-plugin-t3code; git diff $B $U -- vite.config.ts
git diff $B HEAD -- vite.config.ts oxlint-plugin-t3code tsconfig.effect.json; git diff --name-status $B HEAD -- .github
grep -n -E 'loom|DOM_TEST_ENVIRONMENT_ALLOWLIST|typeAware|typeCheck|effecttsgo" as never' $T/vite.config.ts
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T <path> 40   # package.json, scripts/check-changed.ts, apps/web/package.json, AGENTS.md
vp lint --format json > $S/head-lint.json                      # HEAD, 75 s, 61 warnings
git diff --name-only --diff-filter=A $B HEAD -- . ':!.repos' ':!docs/upstream-sync' > $S/loom-only-files.txt
git diff $B HEAD -U0 -- . ':!.repos' ':!docs' ':!*.md' ':!*.mdx' | grep '^+' | grep -v '^+++'   # suppression counts by form
# upstream's new rule sources copied from $U into $S/plugin, node_modules symlinked to oxlint-plugin-t3code/node_modules
vp lint -c $S/oxlintrc.json --format json $(cat $S/loom-only-code.txt) > $S/new-rules.json
vp lint -c $S/oxlintrc.json --format json > $S/new-rules-all.json   # whole tree, attributed to Loom-only / Loom line / upstream line
echo '{"plugins":["typescript","effecttsgo"]}' > $S/effplugin.json; vp lint -c $S/effplugin.json scripts/ship.ts   # Unknown plugin: 'effecttsgo'
vp run nonexistent-task-xyz                                     # Task "…" not found, exit 1
(cd $T && python3 $S/rewrite-effect-diagnostics.py > $S/rewrite-dryrun-trial.txt)   # 107 rewritten, 59 without a reason
grep -c -E 'yield\* Effect\.gen\(' <Loom-only ts files>; grep -n -E 'Promise\.(all|race)\(' <Loom-only Effect files>
python3 (schema.json defaults for the newly listed Effect rules, node_modules/@effect/tsgo 0.67.1)
git grep -n -E 'vp run typecheck|run typecheck|vpr typecheck|\btypecheck\b' HEAD -- . ':!.repos' ':!docs/upstream-sync' ':!pnpm-lock.yaml'
grep -rn -E 'vp run typecheck|vp check' ~/.pi/agent ~/pi-craft/plugins/pi-craft
gh run list --repo QuinRiva/loom --workflow ci.yml --limit 5
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open --json number,title,files
```

### docs

```sh
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
git diff $B $U -- AGENTS.md README.md package.json
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- AGENTS.md README.md docs/operations/00_development.md docs/user/diagnostics.md docs/user/thread-sidebar.md
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T AGENTS.md 60   # and README.md, 00_development.md, diagnostics.md, thread-sidebar.md
# in $T, per zone file: Loom side resolved vs :2:
awk '/^<<<<<<< /{s=1;next} /^\|\|\|\|\|\|\| /{s=2;next} /^=======$/{s=3;next} /^>>>>>>> /{s=0;next} s==0||s==1' AGENTS.md | diff <(git show :2:AGENTS.md) -
git show :2:AGENTS.md | wc -c; cat apps/server/src/loom/prompt/agentContextLimits.json
git grep -n -E 'vp run typecheck|`vp check`|vp check --fix|\bvp lint\b' -- ':!docs/upstream-sync' ':!.repos' ':!plans' ':!recaps' ':!explainers'
git show fe5a0bc67ca -- vite.config.ts; git show $U:oxlint-plugin-t3code/rules/no-mock-soup-in-tests.ts
git diff --stat $B $U -- .agents skills docs/internals docs/operations evals .t3code; git diff --stat $B origin/main -- .agents skills docs/internals docs/operations evals .t3code
git diff --stat $B $U -- docs/user; git diff --stat $B origin/main -- docs/user; git diff --name-status $B $U -- docs
# Loom-added docs/user lines present in the trial: for each file, every '+' line of git diff $B 881948a257 grepped -F in $T
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- scripts/i18n-check.ts apps/web/gt.config.json docs/internals/14_i18n.md scripts/check-changed.ts
rg -n 'gt\("' apps/web/src apps/mobile/src   # in $T: 0
gh pr view 673|460|681|470 --repo QuinRiva/loom --json mergeable,files; gh pr diff <n> --repo QuinRiva/loom
gh pr list --repo QuinRiva/loom --state open --json number,title,files; gh issue list --repo QuinRiva/loom --label post-pull --state open
node .artifacts/pull19-measure/scratch/docs/count.mts   # from evals/: cases 41, samples 226
cd evals && node loom-handback/run.ts --requests-only --out <abs>/.artifacts/pull19-measure/scratch/docs/handback-requests-head   # twice, diff -rq identical
# recorded runs: results.ndjson of t3-9af7af17…/evals/runs/orch-v3-opus and t3-e9ef5b5a…/evals/runs/full-branch (attempts, steps, tokens)
node apps/web/scripts/lint-plan.mjs recaps/pull18-rulings/recap.mdx   # exit 0, 0 errors, 2 warnings
# lint-plan import closure: python walk of relative and ~/ imports from the six mdx-plan entry modules, intersected with git diff --name-only $B $U -- apps/web/src
```

### server

```bash
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
# 10.1 hunks and history
for f in apps/server/src/orchestration-v2/{Orchestrator,ProviderSessionManager,ProviderTurnStartService,ShellStream,ThreadLaunchService,ThreadSearch,ThreadSettlementService,runtimeLayer}.ts apps/server/src/orchestration-v2/legacy/LegacyV1ThreadImporter.ts apps/server/src/{ws,serverRuntimeStartup}.ts apps/server/src/cli/server.ts apps/server/src/mcp/OrchestratorMcpService.ts apps/server/src/scheduledTasks/ScheduledTaskService.ts; do python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T $f 200 4; git log --first-parent --format='%h %ad %s' --date=short $B..$U -- $f; done
for f in <14 source files>; do a=$(git -C $T show :2:$f | grep -ci loom); b=$(grep -v '^[<=>]\{7\}' $T/$f | grep -ci loom); echo "$f $a $b"; done
git diff $B origin/main -- apps/server/src/orchestration-v2/{ThreadLaunchService,ThreadSettlementService}.ts apps/server/src/orchestration-v2/legacy/LegacyV1ThreadImporter.ts
git diff $B $U -- apps/server/src/orchestration-v2/ThreadSettlementService.ts
git show 4d71cffd005 7eb91c3ad81 f0ecceace46 -- apps/server/src/orchestration-v2/ProviderSessionManager.ts
git show d360771169c^1..d360771169c -- apps/server/src/orchestration-v2/ProviderSessionManager.ts   # Loom #703
git show 00506e68f1c b5e4247f4b9 -- apps/server/src/orchestration-v2/legacy/LegacyV1ThreadImporter.ts
git show $U:apps/server/src/orchestration-v2/restartSteerPrompt.ts
git log -S<name> --format='%h %s' $B..$U -- <file>   # for: configureMcp, checkWhenIdle, idleTimeoutFor, withMessageSenderNote, messageSearchText, DEFAULT_WAIT_TIMEOUT_MS = 30_000, export class ThreadSettlementServiceV2, queued-run.reorder, startupFailureChanges, PI_IDLE_CACHE_WARMING_MS, OrchestratorSteerBlockedByQuestionError
(cd $T && git show :1:<f> | grep -n …; git show :3:<f> | grep -n …)   # base/upstream presence of the moved lines (runtimeLayer, OrchestratorMcpService, ThreadSearch, ws.ts providerStatuses)
# 10.2 seams
git show --stat 938877db152 200e36b997b 918983ef16e 1e53a999a12 1e37ea4d893 755b2db10ff
git show 938877db152 -- apps/server/src/orchestration-v2/{Orchestrator,ProjectionStore,EventSink,ProviderCommitBatch,ProviderEventIngestor}.ts apps/server/src/ws.ts
git show 200e36b997b -- apps/server/src/orchestration-v2/{Orchestrator,ProviderTurnStartService}.ts
git show 918983ef16e -- apps/server/src/binCli.ts apps/server/src/orchestration-v2/http.ts apps/server/src/relay/*.ts apps/server/src/cloud/CloudLink.ts packages/provider-core/src/server/IdAllocator.ts apps/server/src/cli/update.ts apps/server/src/textGeneration/TextGenerators.ts
git grep -n -E 'IdAllocator.*layer|FetchHttpClient|NodeCrypto|layerDigest|SecureRandom' origin/main -- 'apps/server/src/loom/' 'apps/server/src/**/*.loom.ts' apps/server/src/server.ts apps/server/src/serverRuntimeStartup.ts
git grep -n -E 'FetchHttpClient|NodeCrypto|SecureRandom' $U -- apps/server/src/server.ts apps/server/src/binCli.ts apps/server/src/serverRuntimeStartup.ts
git show 1e53a999a12 -- packages/shared/src/keybindings.ts packages/client-runtime/src/state/threadCommands.ts docs/user/keybindings.md
git show $U:packages/client-runtime/src/operations/commands.ts | sed -n 1050,1072p; sed -n 2191,2210p apps/web/src/components/ChatView.tsx
grep -n threadStop apps/server/src/environment/ServerEnvironment.ts
git show 1e37ea4d893 -- apps/server/src/scheduledTasks/ScheduledTaskService.ts; git show 755b2db10ff -- apps/server/src/mcp/OrchestratorMcpService.ts
git grep -n 'ThreadSettlementServiceV2\b' origin/main -- apps/server/src
# 10.3 cockpit (read-only)
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*), sum(transcript_imported_at is null), sum(transcript_imported_at is not null), max(transcript_imported_at) from orchestration_v2_legacy_imports;"   # 4340|0|4340|2026-10-07T13:13:09.695Z
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*) from orchestration_v2_projection_threads where archived_at is not null;"   # 2303
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select m.role, count(*) from orchestration_v2_projection_threads t join orchestration_v2_projection_messages m on m.thread_id=t.thread_id where t.archived_at is not null and m.created_at > t.archived_at group by 1;"   # no rows
# 10.4 wire
diff <(git show $B:packages/contracts/src/rpc.ts | grep -oE '^\s+[a-zA-Z0-9]+: "[a-zA-Z0-9.:_-]+"' | sort) <(git show $U:packages/contracts/src/rpc.ts | grep -oE '^\s+[a-zA-Z0-9]+: "[a-zA-Z0-9.:_-]+"' | sort)   # + issuesSummaries
diff <(git show $B:packages/contracts/src/environmentHttp.ts | grep -oE 'HttpApiEndpoint\.(get|post|put|patch|delete)\("[a-zA-Z]+"' | sort) <(git show $U:packages/contracts/src/environmentHttp.ts | grep -oE 'HttpApiEndpoint\.(get|post|put|patch|delete)\("[a-zA-Z]+"' | sort)   # none
diff <(git show $B:packages/contracts/src/orchestrationV2.ts | grep -oE '(type|kind): Schema.Literal\("[a-z._-]+"\)' | sort -u) <(git show $U:packages/contracts/src/orchestrationV2.ts | grep -oE '(type|kind): Schema.Literal\("[a-z._-]+"\)' | sort -u)   # + thread.group.set
git diff --stat $B $U -- packages/contracts/src/{rpc,orchestrationV2,orchestrationV2ShellWire,environmentHttp,server}.ts
# 10.5 open PRs and issues
for n in 700 701 714 716 671 717 708 679 670; do gh pr diff $n --repo QuinRiva/loom --name-only; done
gh pr view 708 --repo QuinRiva/loom --json mergeable,headRefName,updatedAt
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open
ls apps/server/src/persistence/Migrations/ | grep -E '^10[0-9]{2}_' | tail -6
```

### servertests

```bash
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
grep -iE 'story|stories|prune|mock|test' .artifacts/pull19-measure/upstream-log.txt
git show --stat fe5a0bc67ca 9f49fdc79b6 d16324bb0b5 5e0bf72c0bf
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/server/src/orchestration-v2/<file>
git diff $B HEAD -- apps/server/src/orchestration-v2/<file>
git show $U:oxlint-plugin-t3code/rules/no-mock-soup-in-tests.ts
git show $U:vite.config.ts | sed -n 540,600p
git show $U:oxlint-plugin-t3code/legacy-mock-soup-allowlist.json
git diff --name-only --diff-filter=A $B HEAD -- '*.test.ts' '*.test.tsx' '*.spec.ts' '*.story.ts'
git show HEAD:<file> | grep -cE '\bvi\.(mock|doMock)\('   # and Layer\.mock, vi\.fn, vi\.spyOn
git diff $B HEAD -- <modified test> | grep -E '^\+' | grep -cE '\b(vi\.(mock|doMock)|Layer\.mock)\('
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T <path> 40
python3 .artifacts/pull19-measure/scratch/servertests/titles.py <path> [rev]      # test titles per file
python3 .artifacts/pull19-measure/scratch/servertests/imports.py  <file-list>     # Loom-only test imports vs $U
python3 .artifacts/pull19-measure/scratch/servertests/imports2.py <file-list>     # @t3tools subpath imports vs $U
bash .artifacts/pull19-measure/scratch/servertests/counts.sh                       # file and case counts at B, HEAD, U
git log --first-parent -S'<case name>' --format='%h %s' HEAD -- <path>
git show $U:apps/server/src/orchestration-v2/story/{Story,Runner,StubAdapter,Match}.ts
git show $U:apps/server/src/orchestration-v2/testkit/ProviderReplayHarness.ts | sed -n 280,433p
git show $U:apps/server/src/orchestration-v2/PullRequestWatchReactor.test.ts | sed -n 640,912p
gh issue view 598 --repo QuinRiva/loom; gh pr view 670 --repo QuinRiva/loom; gh pr diff 670 --repo QuinRiva/loom
(cd scratch/pr670 && patch -p1 --dry-run < ../pr670.diff)                          # trial copies of the two files
gh issue view 609 --repo QuinRiva/loom; gh pr diff 685 --repo QuinRiva/loom --name-only; (cd scratch/pr685 && patch -p1 --dry-run -f < ../pr685.diff)
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open
for n in <open PRs>; do gh pr diff $n --repo QuinRiva/loom --name-only; done
```

### providers

```sh
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-4593b14fcd476d6f
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial; B=4cf5a21959; U=349fb6fb16
P=docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py
for f in packages/provider-pi/src/server/{adapter,adapter.test,mcpExtensionSource,mcpExtensionSource.test,driver,rpc,textGeneration}.ts packages/provider-core/src/server/{IdAllocator,ProviderAdapter}.ts apps/server/src/provider/agentContextBudget.json apps/server/src/provider/ProviderOrchestrationAdapterInfrastructure.test.ts; do python3 $P $T $f 60; done
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- packages/provider-pi packages/provider-core
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/server/src/usage apps/server/src/provider
git log --format='%h %s' $B..origin/main -- packages/provider-pi/src/server/adapter.ts
git show 0708252364d -- apps/server/src/orchestration-v2/ProviderSessionManager.ts packages/provider-core/src/server/ProviderAdapter.ts packages/provider-pi/src/server/adapter.ts
(cd $T && git show :3:apps/server/src/orchestration-v2/ProviderSessionManager.ts | sed -n 700,760p)
git log --first-parent --format='%h %s' -S checkWhenIdle $B..$U -- apps/server/src/orchestration-v2/ProviderSessionManager.ts
git show 600d3dde51e -- packages/provider-pi/src/server/adapter.ts
git show af524659ee4 -- packages/provider-pi/src/server/adapter.ts
git diff $B origin/main -- packages/provider-core/src/server/IdAllocator.ts
git diff $B $U -- packages/provider-core/src/server/IdAllocator.ts
git show 14ecb95065d -- apps/server/src/orchestration-v2/Orchestrator.ts packages/provider-core/src/server/IdAllocator.test.ts
git show f3cf2824dc3 -- packages/provider-pi/src/server/mcpExtensionSource.ts
git show d33531669dc -- packages/provider-pi/src/server/textGeneration.ts
git show 7c2aab93e2e -- packages/shared/src/usageMerge.ts apps/server/src/usage/usageScanCache.ts apps/web/src/components/usage/usageBreakdown.ts apps/server/src/provider/Drivers/claudeUsage.ts
git show 243ff439fa0 -- packages/contracts/src/settings.ts apps/web/src/components/usage/UsageLimits.tsx apps/web/src/components/settings/SettingsPanels.tsx
git show 349fb6fb16 -- apps/web/src/components/usage/UsageLimitsPooled.tsx apps/web/src/components/chat/ThreadDetailsUsage.logic.ts
git show cbacaf9f697 -- packages/shared/src/usageLimits.ts
git diff $B $U -- apps/server/src/usage/UsageLimitSources.ts apps/server/src/usage/UsageService.ts apps/server/src/usage/usageAggregation.ts apps/server/src/usage/usageTranscriptReader.ts
git diff --name-status --diff-filter=AD $B $U -- packages/provider-* apps/server/src/provider apps/server/src/usage
(cd $T && git show origin/main:packages/provider-pi/src/server/adapter.ts | grep loom | sed 's/^ *//' | sort -u > /tmp/a; grep loom packages/provider-pi/src/server/adapter.ts | sed 's/^ *//' | sort -u > /tmp/b; comm -23 /tmp/a /tmp/b)
(cd $T && grep -n "^<<<<<<<\|^=======\|^>>>>>>>\|fails a compact Pi rejects\|completes a compact Pi refuses" packages/provider-pi/src/server/adapter.test.ts)
(cd $T && grep -rn "IdAllocator\.layer\b" --include=*.ts apps/server/src packages | grep -i loom)
(cd $T && grep -rn "\.defaultConfig()" --include=*.ts apps/server/src | grep -i loom)
find ~/.pi/agent/sessions -name '*.jsonl' -mtime -7 | xargs grep -h -o '"customType":"loom-bg-job"' | wc -l
gh pr list --repo QuinRiva/loom --state open --json number,title,files --limit 30
gh issue list --repo QuinRiva/loom --label post-pull --state open --json number,title
```

### tools

```sh
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
git diff $B $U -- apps/server/src/mcp/toolkits/*/tools.ts apps/server/src/mcp/toolkits/*/input.ts
for r in $B $U; do git ls-tree -r --name-only $r -- apps packages | grep -E '\.tsx?$' | grep -v -E '\.test\.|testkit' | xargs -I{} git grep -h -o -E 'Tool\.make\(("[a-z_0-9]+"|[A-Za-z_]+)' $r -- {} | sort; done  # 100 vs 102
diff <(git grep -h -o -E '"t3_[a-z_0-9]+"' $B -- apps/server/src/mcp ':!*.test.ts' | sort -u) <(git grep -h -o -E '"t3_[a-z_0-9]+"' $U -- apps/server/src/mcp ':!*.test.ts' | sort -u)
diff <(git ls-tree -d --name-only $B apps/server/src/mcp/toolkits/) <(git ls-tree -d --name-only $U apps/server/src/mcp/toolkits/)
git grep -n 'addTool(' $B -- apps/server/src/mcp/McpHttpServer.ts; git grep -n 'addTool(' $U -- apps/server/src/mcp/McpHttpServer.ts
git show 755b2db10ff; git show --stat 60e30d5237a; git show $U:apps/server/src/mcp/McpInvocationContext.ts | grep -n -A6 'hiddenWhileThreadGroupsOff\|hiddenFromThreads'
cmp $T/apps/server/src/mcp/toolkits/workstream/families.ts <(git show origin/main:apps/server/src/mcp/toolkits/workstream/families.ts)
cmp $T/apps/server/src/mcp/toolkits/workstream/registration.ts <(git show origin/main:apps/server/src/mcp/toolkits/workstream/registration.ts)
grep -n "LoomToolkitRegistrationLive\|loom" $T/apps/server/src/mcp/McpHttpServer.ts
git show $U:apps/server/src/auth/McpOAuth.ts | grep -n -A8 'capabilities: new Set'
sed -n 835,1000p $T/apps/server/src/orchestration-v2/ProviderSessionManager.ts
git show 1e37ea4d893
git diff $B $U -- packages/contracts/src/orchestratorMcp.ts packages/contracts/src/scheduledTask.ts
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T apps/server/src/scheduledTasks/ScheduledTaskService.ts 40
grep -n "gate_script\|prompt_author_thread_id\|gateScript\|promptAuthorThreadId" $T/apps/server/src/scheduledTasks/ScheduledTaskService.ts
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*), sum(enabled), sum(webhook_token is not null) from scheduled_tasks"
git diff $B $U -- packages/provider-pi/src/server/mcpExtensionSource.ts packages/provider-pi/src/server/mcpInjection.ts
git diff $B origin/main -- packages/provider-pi/src/server/mcpExtensionSource.ts
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T packages/provider-pi/src/server/mcpExtensionSource.ts 6
git diff $B $U -- packages/provider-core/src/server/runtimeInstructions.ts packages/provider-core/src/server/orchestrationInstructions.ts apps/server/src/provider/agentContextBudget.json
git show $U:apps/server/src/orchestration-v2/restartSteerPrompt.ts
sed -n 1725,1800p $T/apps/server/src/orchestration-v2/ProviderTurnStartService.ts
grep -n -B3 -A3 withMessageSenderNote $T/apps/server/src/orchestration-v2/ProviderTurnControlService.ts
git diff $B $U -- packages/provider-core/src/server/textGenerationPrompts.ts packages/provider-core/src/server/threadTitleContext.ts
git diff $B $U -- apps/server/src/mcp/toolkits/pullRequests/handlers.ts packages/shared/src/htmlRender.ts packages/contracts/src/pullRequest.ts packages/contracts/src/device.ts
git log --first-parent --format='%h %s' $B..$U -S'<string>' -- <paths>   # snoozedUnwatchNext, PullRequestLocalFailure, html path text, OrchestratorMcpModelSelection, "Lists omit it unless"
git diff $B $U -- evals/mcp-tool-use/cases/*.ndjson evals/thread-titles/cases.ts evals/pr-content
git show 50fa02dd911 --stat; git show f19f5594bbd --stat; git show a39ddcb5dfe --stat
git grep -n -l "mcpStartupFailure\|McpStartupFailure\|McpSignInNotice" $U -- apps/server/src packages ':!*.test.ts'
git show af524659ee4 -- packages/provider-pi/src/server/adapter.ts; git show $U:packages/provider-pi/src/server/adapter.ts | sed -n 2415,2440p
git grep -n "mcpGatewayEnabled:\|threadGroupsEnabled:" $U -- packages/contracts/src/settings.ts
git show $U:docs/user/tools.md | sed -n 70,90p
git log --first-parent --format='%h %s' $B..$U | grep -i -E 'mcp|tools page'
python3 -c "import json;d=json.load(open('$HOME/.t3/cockpit/userdata/settings.json'));print(sorted(d))"
gh pr list --repo QuinRiva/loom --state all --search "Settings Tools"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select text, done from loom_goal_tasks where goal_id='goal:a4a23dfb-7832-4752-8c6f-976ca5d13c89'"
git log --oneline origin/main..t3/pi-use-settings-mcp-servers; git ls-remote origin t3/pi-use-settings-mcp-servers
git diff --stat $(git merge-base origin/main t3/pi-use-settings-mcp-servers) t3/pi-use-settings-mcp-servers
gh pr view 50385 --repo pingdotgg/t3code --json state,title,mergedAt
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open
for n in <open PRs>; do gh pr view $n --repo QuinRiva/loom --json files --jq '.files[].path'; done
```

Consulted [Pi reads Settings Tools servers](t3-thread://v1/thread:mcp:6b6efc22-c71c-4a4c-af76-bdf68f650041:goal_handoff:81e13318-026d-4ccb-aaf3-235ba8a6b753): "is the build finished and what is it waiting on; does pull 19's `mcpInjection.ts` change or #53387 change anything?" Answer: "The build is finished and is waiting only on Carl saying 'ship it' … Expect a textual conflict to resolve by keeping both, not a semantic one … If upstream now shows post-turn notices itself, the hold is probably redundant … I have not read #53387, so I can't say whether it covers notices before the first turn." (It does not: `adapter.ts` @U l.2435.)

### platform

```sh
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial; B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db
grep -n "b05" -A40 .artifacts/pull19-measure/assign/partition.md
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T <each zone path> 40
cd $T; git diff $B origin/main -- <path>; git diff $B $U -- <path>
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- <path>
git show :3:apps/server/src/persistence/Sqlite.ts | sed -n 60,110p
grep -rn "hasPendingMigrations" apps/server/src packages
git log --format='%h %s' -S'latest < BUILD_MIGRATION_HEAD' $B..$U -- apps/server/src/persistence/Sqlite.ts
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "SELECT migration_id, name FROM effect_sql_migrations ORDER BY migration_id DESC LIMIT 5; SELECT migration_id, name FROM loom_sql_migrations ORDER BY migration_id DESC LIMIT 5; PRAGMA auto_vacuum; PRAGMA journal_mode; PRAGMA page_count; PRAGMA freelist_count;"
git show $U:apps/server/src/persistence/Migrations.ts | grep -oE '^\s*\[[0-9]+, "[A-Za-z0-9_]+"'  # diffed against the cockpit's effect_sql_migrations: identical for 1..133
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "SELECT COUNT(*), SUM(length(payload_json)) FROM orchestration_v2_projection_messages WHERE streaming = 0 AND payload_json LIKE '%](%'; SELECT COUNT(*) FROM orchestration_v2_effect_outbox;"   # 4019|10609063, 4774
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "SELECT name, COUNT(*) FROM dbstat WHERE name IN ('orchestration_v2_projection_nodes_parent_idx','orchestration_v2_projection_nodes_provider_turn_idx','orchestration_v2_projection_turn_items_provider_turn_idx','orchestration_v2_effect_outbox_claim_idx') GROUP BY name;"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "SELECT name FROM sqlite_master WHERE name='orchestration_v2_projection_provider_threads_pending_tasks_idx';"
python3 (Carl's keybindings.json against the command sets in git show $U: and origin/main:packages/shared/src/keybindings.ts)
cat ~/.t3/cockpit/userdata/keybindings-migrations; ls ~/.config/systemd/user/; cat ~/.t3/cockpit/runtime/service-state.json
git show --stat b8d02186f1b; git show --stat 9a0bb3da59f; git show 9a0bb3da59f -- apps/server/src/orchestration-v2/ThreadLaunchService.ts apps/server/src/project/WorktreeSetupTracker.ts packages/contracts/src/worktreeSetup.ts
gh api graphql -f query='{ repository(owner:"QuinRiva",name:"loom"){ mergeQueue(branch:"main"){ url } autoMergeAllowed } }'
grep -n "merge" scripts/ship.ts
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open
gh pr view <n> --repo QuinRiva/loom --json files  # for every open PR
gh pr diff 670 --repo QuinRiva/loom; gh pr view 703 --repo QuinRiva/loom --json body
grep -n "migrate-dev-db\|slice" docs/upstream-sync/43-cadence-pull-18-20261207/s3-record.md
git diff $B $U --stat -- scripts/ apps/server/src/dev/ apps/server/scripts/ packages/shared/src/devHome.ts apps/web/vite.config.ts
```

### deploy

```bash
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db; T=../t3-c3220eba-pull19-trial
D="file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro"
# migrations
for n in 134_RefreshLinkLabelSearchText 135_ScheduledTaskGateScript 136_DropUnusedNodeAndTurnItemIndexes 137_EffectClaimIndex; do git show $U:apps/server/src/persistence/Migrations/$n.ts; git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/server/src/persistence/Migrations/$n.ts; done
git diff --stat $B $U -- apps/server/src/persistence/Migrations ':!*13[4-7]*'          # empty
git show $U:apps/server/src/persistence/Migrations.ts | cmp - $T/apps/server/src/persistence/Migrations.ts   # identical
sqlite3 "$D" "SELECT MAX(migration_id) FROM effect_sql_migrations; SELECT MAX(migration_id) FROM loom_sql_migrations; SELECT name,tbl_name FROM sqlite_master WHERE type='trigger'"   # 133, 1077
sqlite3 "$D" "SELECT name,sql FROM sqlite_master WHERE name IN ('orchestration_v2_projection_nodes_parent_idx','orchestration_v2_projection_nodes_provider_turn_idx','orchestration_v2_projection_turn_items_provider_turn_idx','orchestration_v2_effect_outbox_claim_idx')"
sqlite3 "$D" "SELECT COUNT(*) FROM orchestration_v2_projection_messages; SELECT name,COUNT(*),SUM(pgsize) FROM dbstat WHERE name IN (…tables and the four indexes…) GROUP BY name"   # 3 min
sqlite3 "$D" "PRAGMA auto_vacuum; PRAGMA page_size; SELECT COUNT(*) FROM orchestration_v2_effect_outbox; SELECT COUNT(*) FROM sqlite_stat1; PRAGMA table_info(scheduled_tasks)"
# 134 replay: upstream's messageSearchIndex.ts and packages/shared + contracts at $U via git archive into scratch, node_modules linked to the S0 install
git archive $U packages/shared packages/contracts apps/server/src/orchestration-v2/messageSearchIndex.ts | tar -x -C .artifacts/pull19-measure/scratch/deploy/u
node .artifacts/pull19-measure/scratch/deploy/u/apps/server/replay134.mjs   # {"pages":9,"rows":4020,"changed":49,"wasNull":0,"sqlMs":5576,"jsMs":180,"totalMs":5756}; warm: totalMs 664
# 136/137 plans on a schema-only copy (sqlite_stat1 is empty, so plans depend on schema alone)
sqlite3 "$D" ".schema" > scratch/deploy/schema.sql; sqlite3 scratch/deploy/schema.db < scratch/deploy/schema.sql
sqlite3 scratch/deploy/schema.db < scratch/deploy/eqp136.sql > eqp-before.txt; (drop the three) … > eqp-after.txt; diff   # only upstream's provider-turn question query changes
for q in "SELECT count(*) FROM orchestration_v2_projection_nodes INDEXED BY …parent_idx" …; do time sqlite3 "$D" "$q"; done   # 0.02-0.03 s warm
rg -n "parent_node_id|provider_turn_id" apps/server/src packages --glob '*.ts'; git diff $B origin/main -- apps/server/src/orchestration-v2/ProjectionStore.ts | grep '^+.*\(parent_node_id\|provider_turn_id\)'   # none
rg -o --no-filename "INDEXED BY [a-z_0-9]+" apps/server/src packages | sort | uniq -c; for each: git grep -n <idx> $U -- apps/server/src/persistence | grep -i "create\|drop"
rg -n "scheduled_tasks|SELECT \*" apps/server/src/persistence/threadTreeSlice.loom.ts apps/server/src/cli/loomMigrate.loom.ts
# launcher
git diff --stat $B $U -- apps/server/src/cloud/ apps/server/src/serviceLauncher.ts; git diff $B $U -- apps/server/src/cloud/serviceProtocol.ts apps/server/src/cloud/pinnedRuntime.ts apps/server/src/serviceLauncher.ts
rg -n 'from "(\.\./)+(cloud|serviceLauncher)' apps/server/src/loom/deploy/*.ts
for n in decodeServiceState parseServiceState SERVICE_LAUNCHER_PROTOCOL …; do git show $U:apps/server/src/cloud/serviceProtocol.ts | grep -n "^export.*\b$n\b"; grep -n "^export.*\b$n\b" $T/apps/server/src/cloud/serviceProtocol.ts; done
git grep -n "pointServicePathAtRuntime" $U -- apps/server/src
loom-deploy status --json; cat ~/loom-releases/deploy.json; tail -3 ~/loom-releases/deploy-history.jsonl
P=$(systemctl --user show -p MainPID --value loom-cockpit); ps -o pid,lstart,args -p $P; pstree -p $P; tr '\0' '\n' </proc/$P/environ | grep -E '^PATH=|^T3'
for p in <runner> <server>; do tr '\0' ' ' </proc/$p/cmdline; readlink /proc/$p/exe; done; systemctl --user cat loom-cockpit
journalctl --user -u loom-cockpit --since "2026-12-08 00:51" --until "2026-12-08 00:58" | grep -E "handing off|server started|Listening on|Upgrading database"
journalctl --user -u loom-cockpit --since "2026-12-09 13:54:30" --until "2026-12-09 14:00" | grep -E "handing off|server started|Listening on|migrations ran"
gh pr view 699 --repo QuinRiva/loom --json files,body
# host
for r in origin/main $U; do git show $r:package.json | grep -A3 '"engines"\|"packageManager"'; done; git log --first-parent $B..$U -S'"node": "26.14.0"' -- package.json; gh pr view 50496 --repo pingdotgg/t3code --json body
node -v; which node pnpm; pnpm -v; readlink -f ~/.n/bin/pnpm; ls ~/.n/n/versions/node ~/.cache/node/corepack/v1/pnpm ~/.local/share/vite-plus/package_manager/pnpm
grep -n COREPACK_ENABLE_DOWNLOAD_PROMPT ~/.n/lib/node_modules/corepack/dist/lib/corepack.cjs
cd scratch/deploy/engines && printf '{"name":"engines-probe","private":true,"engines":{"node":"26.14.0"},"packageManager":"pnpm@12.14.0"}' > package.json && COREPACK_ENABLE_NETWORK=0 pnpm install --offline   # exit 0, no warning
sed -n 185,200p deploy/home/move-to-loom-deploy.sh
# phone and wire
git diff --stat $B $U -- apps/mobile/package.json 'apps/mobile/app.config.*' apps/mobile/modules apps/mobile/plugins; git diff $B $U -- apps/mobile/app.config.ts
diff <(git show $B:packages/contracts/src/rpc.ts | grep -oE '^\s+[a-zA-Z0-9]+: "[a-zA-Z0-9.:_/-]+"' | sort) <(git show $U:… same)   # + issues.summaries
diff <(git show origin/main:packages/contracts/src/orchestrationV2.ts | grep -oE '^\s+[a-zA-Z]+: "orchestration\.[a-zA-Z.]+"' | sort) <(grep … $T/packages/contracts/src/orchestrationV2.ts | sort)   # identical
sed -n 140,215p apps/server/src/loom/deploy/mobile.ts
# onnxruntime-node, pg
git grep -n "onnxruntime-node\|\"pg\":" $U -- 'apps/*/package.json' 'packages/*/package.json' 'infra/*/package.json'
npm view onnxruntime-node@1.31.1 dist.unpackedSize; curl -s -r 0-0 -D - -o /dev/null https://registry.npmjs.org/onnxruntime-node/-/onnxruntime-node-1.31.1.tgz | grep -i content-range   # 307626018; 115391311
npm view pg@8.23.1 dist.unpackedSize   # 102632
git show $U:apps/server/src/speech/cleanup/CleanupTagger.ts | sed -n 25,40p; ls ~/.t3/cockpit/userdata/speech   # absent
# disk
df -h / /mnt/fast ~/.t3/cockpit/userdata; du -sh ~/.local/share/pnpm/store
cd ~/loom-releases/releases && for r in *; do du -sh $r; done; du -shc .; du -sh --exclude=node_modules 20261209-025312-881948a; du -sh /mnt/fast/loom-deploy/*
# first boot
git diff $B $U -- packages/shared/src/keybindings.ts apps/server/src/keybindings.ts; sed -n 395,425p ~/.t3/cockpit/userdata/keybindings.json
git diff $B $U -- packages/contracts/src/settings.ts | grep -E "^[-+]\s+[a-zA-Z]+: "
git ls-remote origin main cockpit-live   # both 881948a
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open; gh pr view <n> --json files
```

### webchat

```bash
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial; B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db
grep -n -A20 "### b06" .artifacts/pull19-measure/assign/partition.md
for f in <the 16 paths>; do python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T $f 200; done
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- <each path>
git -C $T show :1:<path> | :2: | :3:   # base, Loom, upstream blobs per hunk
git diff d88becb0c7a^1 d88becb0c7a -- apps/web/src/components/ChatView.tsx apps/web/src/components/chat   # #655; likewise 287f38db0cb (#686), a75089801d9 (#692), 6535a2212f2 (#712)
git show 1e53a999a12 -- packages/shared/src/keybindings.ts apps/web/src/components/chat/useChatShortcuts.ts docs/user/keybindings.md
git show 50631219dd8 -- apps/web/src/components/chat/TimelineUserMessageRow.tsx apps/web/src/components/chat/UserMessageContextChips.tsx apps/web/src/components/chat/UserMessageReviewCommentCard.tsx apps/web/src/lib/composerContextRecords.ts packages/client-runtime/src/userMessage.ts
git show 4d7841ae2ed -- apps/web/src/components/chat/TimelineV2EventRow.tsx apps/web/src/components/chat/MessagesTimeline.tsx
python3 -c "import json; d=json.load(open('/home/Carl/.t3/cockpit/userdata/keybindings.json')); print([r for r in d if 'stop' in r['command'] or r['key']=='escape'])"
sed -n 520,600p $T/apps/server/src/keybindings.ts
git log --format='%h %ad %s' --date=short -S'Effect.succeed("steer")' $B -- packages/contracts/src/settings.ts
git -C $T grep -n "sideThreadKindOf(" ; git grep -n "shareOrigin()" 881948a257 -- apps/web/src
grep -rn '"Escape"' $T/apps/web/src/loom $T/apps/web/src/components/files/mdx-plan
grep -n "isFileQuoteReviewComment" -A6 $T/packages/shared/src/reviewCommentFormat.ts
grep -n "id: \"" $T/apps/web/src/preview/fixtures.tsx $T/apps/web/src/preview/loomPreviewGroups.tsx
gh issue list --repo QuinRiva/loom --label post-pull --state open
gh pr list --repo QuinRiva/loom --state open; gh pr view <n> --json files; gh pr diff 682; gh pr diff 423
```

### panels

```bash
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-4593b14fcd476d6f
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial; B=4cf5a21959; U=349fb6fb16
grep -n -A20 '### b07' .artifacts/pull19-measure/assign/partition.md
for f in apps/web/src/components/RightPanelTabs.tsx apps/web/src/components/DiffPanel.tsx apps/web/src/components/DiffPanel.browser.test.tsx apps/web/src/components/files/FilePreviewPanel.tsx apps/web/src/rightPanelStore.ts apps/web/src/closedViewStore.ts apps/web/src/components/chat/RightPanelSurfaceContent.tsx apps/web/src/state/queries.ts apps/web/src/components/diffs/AnnotatableCodeView.tsx apps/web/src/components/files/FileBrowserPanel.tsx apps/web/src/components/files/FileMarkdownPreview.tsx apps/web/src/components/preview/PreviewView.tsx apps/web/src/reviewCommentContext.ts apps/web/src/terminal-links.ts; do python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T $f 40; done
grep -i 'pop' .artifacts/pull19-measure/upstream-log.txt | grep -iv 'popover'
git show --stat 194c0fba615; git show --stat f301016c743; git show f301016c743 -- apps/web/src/rightPanelStore.ts apps/web/src/components/chat/RightPanelSurfaceContent.tsx apps/web/src/components/RightPanelTabs.tsx docs/internals/10_web-ui.md
git show $U:apps/web/src/threadPopoutStore.ts | head -150
git grep -n 'threadPopoutsSupported\|threadPopoutWindowsEnabled' $U -- apps/web/src packages/contracts/src/settings.ts
cd $T; for s in 1 2 3; do git show :$s:apps/web/src/rightPanelStore.ts | grep -n 'kind: "\|RIGHT_PANEL_STORAGE_VERSION ='; done
grep -n 'lastFileRevealRequestId\|subagentsKey\|toggleVisibility\|toggle' apps/web/src/rightPanelStore.ts
grep -rnE 'getState\(\)\.toggle\(|store\.toggle\(' apps/web/src
git show --stat be899a31940; git show $U:apps/web/src/hooks/useActiveCopyReferenceTarget.ts
sed -n '/export function resolveActiveReferenceCopyTarget/,/^}/p' apps/web/src/lib/copyThreadReference.ts
git grep -n 'mod+shift+c' $B origin/main $U -- packages/shared/src/keybindings.ts
grep -n -B2 -A3 'mod+shift+c' ~/.t3/cockpit/userdata/keybindings.json
git show --stat db982ed7f4d; grep -i subagent .artifacts/pull19-measure/upstream-log.txt
grep -n 'proactivePanelsEnabled' apps/web/src/hooks/useProactivePanels.ts packages/contracts/src/settings.ts
git show $U:apps/web/src/components/ChatView.tsx | grep -n 'onAddSubagents\|subagentsSurfaceAvailable'
git show :1:apps/web/src/components/DiffPanel.tsx | grep -c routeThreadRef; git show :2:… | grep -c routeThreadRef; git show :3:… | grep -c '\bthreadRef\b'
grep -n 'routedThreadRef\|routeThreadRef\|\bthreadRef\b' apps/web/src/components/DiffPanel.tsx
git show origin/main:apps/web/src/loom/review/useReviewFollow.ts
git log --format='%h %ad %s' --date=short --since=2026-12-07 origin/main -- apps/web/src/components/DiffPanel.tsx
git show 48492b3ef00 -- apps/web/src/components/DiffPanel.tsx; git log -S'@container/diff-refs' $B..$U -- apps/web/src/components/DiffPanel.tsx
git show 50ab01ebad2 -- apps/web/src/components/files/FilePreviewPanel.tsx apps/web/src/components/files/FilePreviewPanel.browser.test.tsx
git show $U:packages/client-runtime/src/state/assets.ts | sed -n 130,200p; git log -S'function keepUnchangedFile' $U -- packages/client-runtime/src/state/assets.ts
git log -S'function RevisionImage' origin/main -- apps/web/src/components/files/FilePreviewPanel.tsx
git grep -n 'fileMarkdownBaseDir' $U -- apps/web/src; git show origin/main:apps/web/src/components/files/mdx-plan/planDocument.ts | grep -n -A6 'documentBaseDir'
grep -n 'relocateDiffReviewComment\|restoreDiffReviewCommentRange\|isFileReviewSectionId' -r apps/web/src packages
sed -n 449,470p apps/web/src/components/composerContextPresentation.tsx
grep -n 'version\|migrate\|defaultScope' apps/web/src/diffPanelStore.ts; git show $U:apps/web/src/diffPanelStore.ts | grep -n 'version:\|defaultScope'
grep -n 'URL_PATTERN\|FILE_PATH_PATTERN\|trimClosingDelimiters' apps/web/src/loom/chatPathScan.ts
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/web/src/terminal-links.ts
for p in previewPosition rememberedScroll fileTreeExpansion; do git log --oneline $B..$U -- apps/web/src/components/files/$p*; done
grep -nE 'createPortal\(|window\.addEventListener|document\.addEventListener|window\.getSelection' apps/web/src/components/files/mdx-plan/annotation/MdxPlanAnnotationLayer.tsx
grep -n 'id: "' apps/web/src/preview/fixtures.tsx apps/web/src/preview/loomPreviewGroups.tsx
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open
gh pr view 682 --repo QuinRiva/loom --json files; gh pr view 676 …; gh pr view 705 …; gh issue view 607 --repo QuinRiva/loom
```

### sidebar

```
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-4593b14fcd476d6f
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
grep -n -A15 '### b08' .artifacts/pull19-measure/assign/partition.md
for f in <the 12 paths>; do python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T $f 100 4; done
for f in <the 12 paths>; do git log --first-parent --format='%h %ad %s' --date=short $B..$U -- $f; done
python3 .artifacts/pull19-measure/scratch/sidebar/loomlines.py <the 12 paths and the silently merged files in §Gate 2>
(cd $T; git show :1:<path>; git show :2:<path>; git show :3:<path>)   # base / Loom / upstream
git diff $B origin/main -- apps/web/src/components/settings/ArchivedThreadsPanel.tsx apps/web/src/modelSelection.ts
git show 3d4851999c2 -- apps/web/src/components/settings/ArchivedThreadsPanel.tsx
git show 985671cf742 -- apps/web/src/components/settings/LabsSettingsPanel.tsx packages/contracts/src/settings.ts apps/mobile/src/persistence/mobile-preferences.ts apps/mobile/src/features/settings/ThreadSettingsSections.tsx
git show 90c52d93adf -- packages/shared/src/paletteSearch.ts packages/client-runtime/src/state/threadSearch.ts apps/server/src/orchestration-v2/ThreadSearch.ts
git show 75a3c00484f -- apps/web/src/modelSelection.ts
git show $U:apps/web/src/state/threadWorkspace.ts | sed -n 85,100p
git diff a75089801d9^1 a75089801d9 | grep -n 'HasLoomChildren'          # PR #692
git grep -n 'HasLoomChildren\|hasLoomChildren' origin/main -- apps packages
git show origin/main:apps/web/src/components/CommandPalette.tsx | sed -n 575,600p
git blame -L 285,285 origin/main -- apps/web/src/modelSelection.ts
grep -rn 'configuredHostedAppUrl\|hostedAppUrl' $T/apps/web/src --include=*.ts --include=*.tsx | grep -v test
grep -rn 'threadChipCopyTarget(\|resolveActiveReferenceCopyTarget(' $T/apps/web/src $T/apps/mobile/src $T/packages
grep -rn 'labsWarningAccepted' $T/apps/web/src $T/apps/mobile/src $T/packages | grep -v test
git diff $B origin/main -- apps/web/src/components/settings | grep -n -i labs
python3 -c "import json;d=json.load(open('/home/Carl/.t3/cockpit/userdata/settings.json'));print({k:v for k,v in d.items() if 'nabled' in k})"
git diff --stat $B $U -- apps/web/src/components/settings apps/web/src/routes
git diff $B $U -- apps/web/src/components/settings/settingsSearch.ts apps/web/src/components/settings/LabsSettingsPanel.tsx apps/web/src/components/settings/SettingsSidebarNav.tsx packages/contracts/src/settings.ts
git log --first-parent --format='%h %s' $B..$U -- apps/web/src/components/settings apps/web/src/routes/_chat.settings.tsx
git diff $B $U -- packages/client-runtime/src/state/threadList.ts
gh pr view 705 --repo QuinRiva/loom --json title,body; gh pr diff 705 --repo QuinRiva/loom --name-only; gh pr diff 705 --repo QuinRiva/loom
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open
for p in <each open PR>; do gh pr diff $p --repo QuinRiva/loom --name-only | grep -E '<zone paths>'; done
grep -n '<path>' .artifacts/pull19-measure/status-porcelain.txt .artifacts/pull19-measure/both-modified-automerged.txt .artifacts/pull19-measure/silent-overlap.md .artifacts/pull19-measure/lostdecls-automerged.txt
```

### packages

```bash
B=4cf5a21959; U=349fb6fb16; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
grep -n -A12 "### b09" .artifacts/pull19-measure/assign/partition.md
for p in packages/contracts/src/settings.ts packages/contracts/src/composerContext.ts packages/contracts/src/model.ts packages/shared/src/threadLinks.ts packages/shared/src/composerContextReferences.ts packages/shared/src/String.ts packages/client-runtime/src/connection/driver.ts packages/client-runtime/src/state/orchestrationV2Projection.ts packages/client-runtime/src/state/threadSearch.ts packages/client-runtime/src/state/assets.test.ts packages/client-runtime/src/state/shell-sync.test.ts; do python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T $p 40; done
# upstream commits per file
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- <path>
# Loom's delta per file
git diff $B origin/main -- <path>
# settings: upstream field changes, and the deleted patch
git diff $B $U -- packages/contracts/src/settings.ts | grep -v '^ '
git show 97e2fa51f35 --stat
(cd $T && git grep -n "ClientSettingsPatch\b" -- apps packages; git grep -n LoomClientSettingsPatchFields)
# key-by-key check that the patch struct is covered by ClientSettingsSchema (python over the trial file; 91 keys, 0 missing)
# standing rulings in the trial
(cd $T && grep -n "autoResumeLimitedThreads\|followUpBehavior\|LoomModelPreferenceFields\|PI_DEFAULT_MODEL\|\"cursor\", " packages/contracts/src/settings.ts; grep -n contextWindowMeterEnabled packages/contracts/src/settings.loom.ts; grep -n LoomModelPreferenceFields packages/shared/src/serverSettings.ts)
python3 -c "import json;d=json.load(open('$HOME/.t3/cockpit/userdata/settings.json'));print(sorted(d))"
# loom-line presence check, origin/main vs trial, nine non-test files
for f in <nine files>; do git show origin/main:$f | grep -i loom | while IFS= read -r l; do grep -qF -- "$l" $T/$f || echo "MISSING $f: $l"; done; done
# lost declarations
for n in EnvironmentRpcRequestObservation EnvironmentRpcRequestObserver InvalidAssetCollectionKeyError messagePhrase; do git grep -n "$n" origin/main -- packages apps; git grep -n "$n" $U -- packages apps; (cd $T && git grep -n "$n" -- packages apps); done
git log --format='%h %ad %s' --date=short -S InvalidAssetCollectionKeyError $B..$U
git log --format='%h %ad %s' --date=short -S "export class EnvironmentRpcRequestObserver" $B..$U
git log --format='%h %ad %s' --date=short -S "export function messagePhrase(" $B..$U
# wire
diff <(git show $B:packages/contracts/src/rpc.ts | grep -oE '^\s+[a-zA-Z0-9]+: "[a-zA-Z0-9.:_-]+"' | sort) <(git show $U:packages/contracts/src/rpc.ts | grep -oE '^\s+[a-zA-Z0-9]+: "[a-zA-Z0-9.:_-]+"' | sort)
diff <(git show $B:packages/contracts/src/environmentHttp.ts | grep -oE 'HttpApiEndpoint\.(get|post|put|patch|delete)\("[a-zA-Z]+"' | sort) <(git show $U:packages/contracts/src/environmentHttp.ts | grep -oE 'HttpApiEndpoint\.(get|post|put|patch|delete)\("[a-zA-Z]+"' | sort)
diff <(git show $B:packages/contracts/src/orchestrationV2.ts | grep -oE '(type|kind): Schema.Literal\("[a-z._-]+"\)' | sort -u) <(git show $U:packages/contracts/src/orchestrationV2.ts | grep -oE '(type|kind): Schema.Literal\("[a-z._-]+"\)' | sort -u)
git diff $B $U -- packages/contracts/src/orchestrationV2ShellWire.ts packages/contracts/src/rpc.ts
(cd $T && grep -n "openQuestions\|workstream\|group\|latestRunQuiet" packages/contracts/src/orchestrationV2ShellWire.ts; grep -n "OrchestrationV2ThreadShellPatch = \|openQuestions\|workstream:\|satisfies Record<Exclude" packages/contracts/src/orchestrationV2.ts; grep -n "loom: true\|const omission" packages/client-runtime/src/state/shell.ts)
# keybindings
git diff $B $U -- packages/shared/src/keybindings.ts packages/contracts/src/keybindings.ts
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- packages/shared/src/keybindings.ts packages/contracts/src/keybindings.ts
git show be899a31940 --stat; git show 4480110b575 -- apps/web/src/keybindings.ts apps/web/src/components/chat/useChatShortcuts.ts
python3 -c "import json;d=json.load(open('$HOME/.t3/cockpit/userdata/keybindings.json'));print(len(d));print([r for r in d if r['key'] in ('escape','mod+alt+3','mod+alt+4','mod+shift+3','mod+shift+4','mod+shift+c','mod+shift+g') or 'stop' in r['command']])"
(cd $T && sed -n 95,140p apps/server/src/keybindings.ts; sed -n 490,630p apps/server/src/keybindings.ts)
# links and copy origin
git show e67464b51d9 -- packages/shared/src/threadLinks.ts apps/web/src/components/ChatMarkdown.tsx
(cd $T && git grep -n -e setPageThreadLinkOrigin -e appOrigins -- apps/web/src apps/mobile/src packages; git grep -n "hostedAppUrl" -- apps/web/src; git grep -n "shareOrigin()" -- apps/web/src)
# search ranking
git show 90c52d93adf -- packages/shared/src/paletteSearch.ts packages/client-runtime/src/state/threadSearch.ts apps/server/src/orchestration-v2/ThreadSearch.ts
(cd $T && git grep -n "rankSearchGroups\|scoreThreadSearch" -- apps/web/src apps/mobile/src packages apps/server/src)
# composer context and file quotes
git show --stat 50631219dd8; git show 50631219dd8 -- packages
(cd $T && grep -n "export function isFileQuoteReviewComment" -A6 packages/shared/src/reviewCommentFormat.ts; sed -n 75,95p apps/web/src/components/files/mdx-plan/reviewChoices.ts)
# linked environments
git grep -n "linkedEnvironmentsEnabled" origin/main -- apps packages
(cd $T && git grep -n "linkedEnvironmentsEnabled\|isUnconfiguredDefaultInstanceEnabled" -- apps packages; git grep -n "Linked environments is off\|offThere" -- apps/server/src)
# issues and PRs
gh issue list --repo QuinRiva/loom --label post-pull --state open --limit 50
gh pr list --repo QuinRiva/loom --state open --limit 30
for n in <open PR numbers>; do gh pr view $n --repo QuinRiva/loom --json files -q '.files[].path' | grep -E '^packages/(contracts|shared|client-runtime)/'; done
gh issue view 637 --repo QuinRiva/loom
```

### mobile

```bash
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
for p in apps/desktop/src/preview/Manager.ts apps/mobile/src/features/keyboard/CommandPalette.tsx apps/mobile/src/features/threads/PendingUserInputCard.tsx apps/mobile/src/features/threads/ThreadHeader.tsx apps/mobile/src/features/threads/thread-list-v2-items.tsx apps/mobile/src/features/threads/thread-search-match.tsx apps/mobile/src/features/threads/threadListV2.ts apps/mobile/src/features/usage/UsageLimitsPooled.tsx apps/mobile/src/state/queries.ts; do python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T $p 40; git log --first-parent --format='%h %ad %s' --date=short $B..$U -- $p; git diff $B origin/main -- $p; done
(cd $T && git show :3:apps/mobile/src/features/threads/PendingUserInputCard.tsx && git show :3:apps/mobile/src/features/threads/ThreadHeader.tsx && git show :3:apps/mobile/src/features/threads/thread-search-match.tsx)
git show 27619955e16 -- apps/desktop/src/preview/Manager.test.ts; git log -S'settling here orphaned' origin/main -- apps/desktop/src/preview/Manager.ts
git show dff5f401200 -- apps/mobile/src/features/threads/ThreadHeader.tsx
git show 12de944f251 -- packages/client-runtime/src/state/threadListV2.ts apps/mobile/src/features/threads/threadListV2.ts apps/mobile/src/persistence/mobile-preferences.ts
git show c4ee2abc326 -- docs/user/thread-sidebar.md; git show --stat c4ee2abc326 00788552c86 0eba1f173cd 8076a0da1a7 d51a0e8ac4a 5f21365eea1 4d7841ae2ed db982ed7f4d
git show $U:packages/client-runtime/src/state/threadShell.ts | sed -n 1125,1210p; git show $U:apps/mobile/src/features/threads/ThreadAgentsSheet.tsx | sed -n 55,140p
grep -n -E 'canMoveWorkspace|workstreamRoot|move-workspace' $T/apps/mobile/src/features/threads/thread-list-v2-items.tsx $T/apps/mobile/src/features/keyboard/CommandPalette.tsx $T/apps/mobile/src/features/threads/ThreadWorkspaceSheet.tsx
git diff --stat $B $U -- apps/mobile/app.config.ts apps/mobile/eas.json apps/mobile/package.json apps/mobile/modules
git diff --name-only $B $U -- apps/mobile | grep -E 'gradle|Podfile|podspec|expo-module.config|fingerprint|plugins/'
git diff $B $U -- pnpm-workspace.yaml apps/mobile/package.json apps/mobile/app.config.ts
git grep -l onnxruntime $U -- apps packages scripts
sed -n 45,110p apps/server/src/loom/deploy/mobile.ts; cat docs/operations/loom-android-apk.md; sed -n 28,40p ~/loom-releases/deploy.json
git diff --shortstat $B $U -- apps/mobile-nitro apps/mobile packages/client-runtime
git log --first-parent --oneline $B..$U -- apps/mobile-nitro | wc -l; git log --first-parent --oneline $B..$U -- apps/mobile | wc -l
git diff --stat $B $U -- .github apps/mobile-nitro/package.json apps/mobile/eas.json apps/mobile/package.json scripts
git log --first-parent $B..$U --format='%h %s' | grep -i -E 'release|testflight|store|nitro|eas'
git show $U:.github/workflows/mobile-nitro-cd.yml | grep -n -i -E 'android|testflight|bundle'; git show $U:.github/workflows/mobile-eas-production.yml | grep -n working-directory
git show $U:vite.config.ts | grep -n -i 'nitro\|typeAware\|typeCheck'; git show $U:package.json | grep -n -E '"(build|check|lint|test)'
for r in $B $U; do git ls-tree -r --name-only $r -- apps/mobile-nitro | grep -cE '\.tsx?$'; done
git diff --stat $B origin/main -- apps/desktop apps/mobile
git show --stat 7198bdf27ea 03e252428eb 194c0fba615; git show $U:docs/user/custom-frontends.md
git diff $B $U -- packages/contracts/src/orchestrationV2.ts packages/contracts/src/rpc.ts packages/contracts/src/orchestrationV2ShellWire.ts
for r in $B $U; do git show $r:packages/contracts/src/orchestrationV2.ts | grep -o -E 'Literal\("(thread|project|run|turn|node|goal)\.[a-z._]+"\)' | sort -u; done
git diff $B $U -- packages/client-runtime/src/state/threadStatus.ts apps/mobile/src/components/ui/AppBar.types.ts
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open; gh pr view 705 --json files,mergeable; gh pr diff 705
```

### overlap

```sh
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial; O=.artifacts/pull19-measure; S=$O/scratch/overlap
python3 $S/near.py $O $T 6                       # near.json: Loom/upstream hunks in trial lines, blame-attributed
python3 $S/orphans.py                            # identifiers on Loom lines removed from upstream's whole tree
python3 $S/imports.py                            # named imports in the 233 resolved against trial exports
python3 $S/dupes.py                              # bindings imported or declared twice
python3 $S/bothadded.py                          # lines both sides added to one file
python3 $S/pipes.py                              # Effect .pipe calls with 18+ steps
python3 $S/lh.py <path> [from] [to]              # Loom's hunks over upstream, trial lines
python3 $S/gen.py                                # risk marks, reading order, tables
# duplicate keys: python json object_pairs_hook over the six JSON files; yaml SafeLoader with a duplicate check
node -e "require('./node_modules/.pnpm/yaml@2.9.0/node_modules/yaml').parse(require('fs').readFileSync('$T/pnpm-workspace.yaml','utf8'))"
(cd $S/pnpmtest && cp $T/pnpm-workspace.yaml . && echo '{"name":"x","version":"0.0.0","private":true}' > package.json && pnpm ls --depth -1)
while read f _ names; do for n in $(echo "$names" | tr -d "[]',:"); do
  git show 4cf5a21959:$f | grep -c "\b$n\b"; git show HEAD:$f | grep -c "\b$n\b"; git show 349fb6fb16:$f | grep -c "\b$n\b"
  git grep -n -w "$n" 349fb6fb16 -- apps packages; rg -n -w "$n" $T/apps $T/packages --glob '!node_modules'
  git grep -n -w $n HEAD -- apps packages; git log --first-parent --format='%h %s' -S"$n" 4cf5a21959..349fb6fb16 -- apps packages
done; done < <(sed 's/ lost-ours: / x /' $O/lostdecls-automerged.txt)
git log --first-parent --format='%h %s' 714a00d47f7..HEAD   # Loom PRs since #651's merge
git diff --name-only <merge>^1 <merge> | grep -Fxf $O/both-modified-automerged.txt
gh pr list --repo QuinRiva/loom --state open --limit 60 --json number,title,headRefName,updatedAt
gh pr diff <n> --repo QuinRiva/loom --name-only | grep -Fxf $O/unmerged.txt     # and both-modified-automerged.txt
gh issue list --repo QuinRiva/loom --label post-pull --state open
git diff -U0 4cf5a21959 349fb6fb16 -- <files importing ReviewCommentContext> | grep -E '\.(fenceLanguage|diff|startIndex|endIndex|selection|pullRequest)\b'
git show 938877db152 --stat; git show 2640f12349c -- apps/server/src/vcs/GitVcsDriverCore.ts
```

### rehome

```
B=4cf5a21959; U=349fb6fb16; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
grep -E '^(R|D)' .artifacts/pull19-measure/upstream-namestatus.txt | grep -v -E '\.test\.|/Vendor/|i18n/translations'
git diff --name-status -M $B $U | cut -c1 | sort | uniq -c
git grep -n -F '<stem>' HEAD -- . ':!.repos' ':!pnpm-lock.yaml' ':!**/i18n/translations/*'
python3 .artifacts/pull19-measure/scratch/rehome/sigs.py          # exports dropped + declaration diffs, sigs.json
python3 .artifacts/pull19-measure/scratch/rehome/moves.py         # upstream-deleted blocks beside Loom hunks, moves.txt
python3 .artifacts/pull19-measure/scratch/rehome/moves2.py        # conflict hunks whose code lives elsewhere at U, moves2.txt
python3 .artifacts/pull19-measure/scratch/rehome/conflict_imports.py  # Loom-added imports on Loom's side of conflicts (re-runs imports.py)
git show --stat 918983ef16e; git show 918983ef16e -- apps/server/src/binCli.ts packages/provider-core/src/server/IdAllocator.ts
git grep -n 'FetchHttpClient.layer\|NodeCrypto.layer\b' $U -- apps/server/src/server.ts apps/server/src/binCli.ts
git log -S'export class ThreadSettlementServiceV2' --format='%h %s' $B..$U -- apps/server/src/orchestration-v2/ThreadSettlementService.ts
git log -S'export function deriveProviderThread' --format='%h %s' $B..$U -- packages/provider-core/src/server/IdAllocator.ts
git diff $B $U -- apps/server/src/peer/PeerLinks.ts
git show $U:apps/web/src/diffPanelStore.ts | grep -n -A6 'export function selectThreadDiffPanelSelection'
git show $U:apps/web/src/hooks/useActiveCopyReferenceTarget.ts | sed -n 155,170p
grep -rn 'configuredHostedAppUrl()\|shareOrigin()' $T/apps/web/src --include=*.ts --include=*.tsx
git show $U:apps/web/src/state/threadWorkspace.ts | sed -n 91,99p; git show $U:apps/web/src/components/Sidebar.tsx | sed -n 1978,1992p
git show $U:apps/server/src/persistence/Sqlite.ts | grep -n -A22 'const runMigrationsAsOwner'; grep -n 'yield\* migrate' $T/apps/server/src/persistence/Sqlite.ts
git show $U:apps/server/src/orchestration-v2/testkit/ProviderReplayHarness.ts | sed -n 278,404p
while read f _ rest; do …; done < .artifacts/pull19-measure/lostdecls-automerged.txt   # base vs HEAD vs U vs trial counts, users
git ls-tree $U apps/web/src/routeTree.gen.ts; git log --first-parent $B..$U -- apps/web/src/routeTree.gen.ts
```

### rulings

```bash
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
.artifacts/pull19-measure/scratch/rulings/st.sh <path> '<pattern>'   # status + trial lines, for every path cited
git show origin/t3/pull-18-post-deploy-recap:docs/upstream-sync/43-cadence-pull-18-20261207/decision-log.md | grep -n 'DL-325'
git show origin/t3/pull-18-post-deploy-recap:recaps/pull-18-post-deploy/recap.mdx
cat ~/loom-releases/deploy.json
gh pr view 692|684|660|664|665|698|705|708 --repo QuinRiva/loom --json state,mergedAt
git diff --stat a75089801d^1 a75089801d -- . ':!.repos'
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T <path> <n>   # ProviderTurnStartService, DatabaseMaintenance, ThreadSettlementService, SidebarThreadRow, textGeneration, settings, README
git -C $T show 95b847df762 -- apps/server/src/orchestration-v2/ProviderTurnStartService.ts   # #54670 moves the sender note
git -C $T show 0708252364d    # #50837 pi idle 30 min
git -C $T show df7d04718ba -- packages/shared/src/keybindings.ts   # #54942 mod+alt+3/4
git -C $T log --oneline --first-parent $B..$U -S'onnxruntime-node' -- pnpm-workspace.yaml
git -C $T show $U:package.json | grep -n typecheck; git -C $T show $U:apps/server/package.json | grep -n typecheck
git -C $T grep -n 'withMessageSenderNote' $U -- apps packages
git -C $T grep -l 'useCanMoveThreadWorkspace' $B|$U -- apps packages
git -C $T grep -n 'nitrotrial' $U -- apps/mobile-nitro
git diff --stat $B origin/main -- apps/mobile-nitro
grep -n 'CREATE TRIGGER' $T/apps/server/src/persistence/threadSearchIndex.loom.ts
```

### carry

```bash
gh issue list --repo QuinRiva/loom --label post-pull --state open --limit 50
gh issue view <n> --repo QuinRiva/loom --json number,title,body,comments,updatedAt   # 597 598 601 607 609 612 613 635 636 652
gh pr list --repo QuinRiva/loom --state open --limit 80 --json number,title,headRefName,updatedAt,createdAt,isDraft,mergeable,reviewDecision,labels,baseRefName
gh pr diff <n> --repo QuinRiva/loom --name-only            # every open PR
gh pr view <n> --repo QuinRiva/loom --json number,title,body,comments,reviews,commits,updatedAt,mergeStateStatus,baseRefOid,headRefOid
gh pr view <n> --repo QuinRiva/loom --json number,state,title,mergedAt   # 657 665 689 691 692 660 684 667
gh issue view <n> --repo QuinRiva/loom --json number,state,closedAt,title   # 653 605 659 602 600 610 611 615 637 639 638 604 599 596 603 606 608
git show origin/t3/pull-18-post-deploy-recap:recaps/pull-18-post-deploy/recap.mdx
git diff origin/main...origin/t3/pull-18-post-deploy-recap -- docs/upstream-sync/43-cadence-pull-18-20261207/
git ls-tree -r --name-only origin/t3/pull-17-post-deploy-readback recaps
git show origin/t3/pull-17-post-deploy-readback:recaps/pull-17-post-deploy/recap.mdx
git log --first-parent --format='%h %s' 1ccf5ef2b5d..origin/main      # the 28 merges
git diff --name-only <merge>^1 <merge> ; git diff -U3 <merge>^1 <merge> -- <file>   # per merged PR, hunks scanned for `loom`
python3 (scratch/carry/merged/scan.py)                    # per-PR upstream-file hunks, marked or not
bash docs/upstream-sync/pull7-tools/unmarkedsweep.sh --report
git merge-file -p <pr-version> <main-version> <trial-version>   # in scratch/carry/mf, open PRs' silent files
python3 scratch/carry/prhunk.py <pr> <path>               # open PR hunks against trial conflict blocks
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T <path> 40   # AGENTS.md, DatabaseMaintenance.ts, ComposerPendingUserInputPanel.tsx, cli-external-packages.test.ts, scripts/check-changed.ts
git show origin/main:apps/server/src/persistence/LoomMigrations.ts | grep -oE "10[0-9]{2}_[A-Za-z]+"
git show 349fb6fb16:apps/server/src/persistence/Migrations/13{4,5,6,7}_*.ts
git diff 4cf5a21959 349fb6fb16 -- apps/server/src/orchestration-v2/messageSearchIndex.ts apps/server/src/persistence/Migrations.ts
git log --first-parent --format='%h %ad %s' --date=short 4cf5a21959..349fb6fb16 -- <path>   # sidebar rows, ProjectionMaintenance.ts, serviceLauncher.ts, observability
git log --first-parent 4cf5a21959..349fb6fb16 -S'mod+alt+3' -- packages/shared/src/keybindings.ts
git show 349fb6fb16:.github/workflows/mobile-eas-production.yml | grep -n "apps/mobile"
git grep -h PRODUCT_BUNDLE_IDENTIFIER 349fb6fb16 -- apps/mobile-nitro/ios
systemctl --user show -p MainPID --value loom-cockpit; ps -o lstart= -p <pid>; tr '\0' ' ' </proc/<pid>/cmdline; uptime -s
loom-deploy status --json
jq -c 'paths | map(tostring) | join(".")' ~/.t3/cockpit/userdata/settings.json | grep -i usageAccess
git ls-remote origin refs/heads/main        # 881948a257, unchanged
```

Not verified: whether Carl has run either phone list; whether his hub accounts survived the Usage answer; the trace window today (#612); whether #670's test still drives upstream's restructured `compact` (its three-way merge is clean, but upstream added repair preconditions before the rewrite; S2 runs it).

### featA

```sh
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-4593b14fcd476d6f
B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial
grep -i group .artifacts/pull19-measure/upstream-log.txt
grep -i -E 'subagent|lineage|inspector' .artifacts/pull19-measure/upstream-log.txt
git show --stat 60e30d5237a; git show --stat db982ed7f4d; git show --stat 4d7841ae2ed
git show 60e30d5237a -- packages/contracts/src/orchestrationV2.ts packages/contracts/src/settings.ts packages/contracts/src/environment.ts packages/contracts/src/orchestrationV2ShellWire.ts packages/contracts/src/orchestratorMcp.ts apps/server/src/orchestration-v2/ProjectionStore.ts
git show $U:apps/server/src/orchestration-v2/threadGroups.ts
git show $U:apps/server/src/mcp/spawnGroup.ts
git show $U:apps/server/src/orchestration-v2/Orchestrator.ts | sed -n '4490,4530p;4955,5010p;6850,6900p'
git show $U:apps/server/src/mcp/toolkits/thread/tools.ts; git show $U:apps/server/src/mcp/toolkits/thread/handlers.ts | grep -n t3_thread_group -A30
git show origin/main:apps/server/src/mcp/toolkits/workstream/handlers/spawn.ts | sed -n 85,140p
git show origin/main:apps/server/src/orchestration-v2/Orchestrator.loom.ts | sed -n 530,580p
git show $U:packages/contracts/src/orchestrationV2.ts | sed -n '240,265p;695,715p'
git show $U:packages/client-runtime/src/state/threadSubagents.ts | sed -n '367,400p;505,610p;725,760p'
git show db982ed7f4d -- apps/web/src/components/ChatView.logic.ts apps/web/src/hooks/useProactivePanels.ts apps/web/src/rightPanelStore.ts apps/web/src/components/chat/ThreadActivityBanners.tsx
git show origin/main:apps/web/src/components/chat/useThreadLifecycle.tsx | grep -n sideThreadKindOf -A14
git show origin/main:packages/client-runtime/src/sideThread.ts
git diff --stat $B $U -- packages/client-runtime/src/sideThread.ts
git diff --stat $B origin/main -- packages/client-runtime/src/state/threadShell.ts apps/web/src/lib/sideChatPane.ts apps/web/src/components/chat/ThreadActivityBanners.tsx
(cd $T && sed -n 2425,2490p apps/web/src/components/ChatView.tsx; sed -n 82,100p apps/web/src/lib/sideChatPane.ts; sed -n 925,945p apps/web/src/components/chat/ThreadSubagentsPanel.tsx; sed -n 520,545p apps/web/src/components/chat/useThreadLifecycle.tsx; sed -n 960,975p apps/web/src/components/chat/ThreadRelationshipsControl.tsx; sed -n 1130,1182p packages/client-runtime/src/state/threadShell.ts; sed -n 200,300p packages/client-runtime/src/state/threadList.ts; sed -n 2449,2515p apps/web/src/components/Sidebar.tsx; sed -n 2040,2145p apps/web/src/components/sidebar/SidebarThreadRow.tsx; sed -n 160,190p apps/web/src/components/settings/LabsSettingsPanel.tsx; grep -n -i "status" apps/web/src/components/sidebar/SidebarThreadGroup.tsx; sed -n 111,136p apps/mobile/src/features/threads/ThreadAgentsSheet.tsx; grep -n -i group docs/user/thread-sidebar.md)
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T apps/web/src/components/Sidebar.tsx 40
DB="file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro"
sqlite3 "$DB" "select count(*) from orchestration_v2_projection_threads where deleted_at is null and json_extract(payload_json,'\$.lineage.relationshipToParent')='subagent';"   # 7756
sqlite3 "$DB" "select count(*) from orchestration_v2_projection_threads where json_extract(payload_json,'\$.group') is not null;"   # 0
sqlite3 "$DB" "select count(*) from loom_thread_workstream where deleted_at is null and parent_thread_id is null;"   # 1222 roots
sqlite3 "$DB" "select count(*) from loom_thread_workstream where deleted_at is null and parent_thread_id is not null;"   # 7754 children
sqlite3 "$DB" "select count(distinct parent_thread_id) from loom_thread_workstream where deleted_at is null and parent_thread_id is not null;"   # 948 parents
sqlite3 "$DB" "select count(*) from loom_thread_workstream w join orchestration_v2_projection_threads t using(thread_id) where w.parent_thread_id is not null and w.deleted_at is null and coalesce(json_extract(t.payload_json,'\$.lineage.relationshipToParent'),'') <> 'subagent';"   # 0
sqlite3 "$DB" "select origin, provider, count(*) from orchestration_v2_projection_subagents group by 1,2;"   # no rows
sqlite3 "$DB" "select count(*) from loom_thread_workstream where parent_thread_id is not null and created_at > datetime('now','-7 days');"   # 526 children in 7 days, under 95 parents
python3 -c "import json,os;d=json.load(open(os.path.expanduser('~/.pi/agent/settings.json')));print([p for p in d['packages'] if 'subagent' in json.dumps(p)])"
python3 -c "import json,os;d=json.load(open(os.path.expanduser('~/.t3/cockpit/userdata/settings.json')));print([k for k in d if 'roup' in k])"
gh issue list --repo QuinRiva/loom --label post-pull --state open
gh pr list --repo QuinRiva/loom --state open; gh pr view 705 --repo QuinRiva/loom --json files
```

### featB

```bash
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-4593b14fcd476d6f
O=.artifacts/pull19-measure; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial; B=4cf5a21959; U=349fb6fb16
grep -i -E 'link|relay|connect|pair|environment' $O/upstream-log.txt | head -200
grep -i -E 'voice|dictat|mic\b|microphone|speech|transcri|read aloud|whisper|parakeet|onnx|record' $O/upstream-log.txt
git show --stat 7eb91c3ad81; git show 7eb91c3ad81 -- packages/contracts/src/settings.ts apps/server/src/peer/PeerLinks.ts apps/server/src/mcp/McpHttpServer.ts apps/server/src/policy/ManagedPolicy.ts packages/client-runtime/src/linkRequest.ts apps/server/src/peer/PeerClientPairing.ts apps/server/src/peer/linkThreadHttp.ts
python3 -c "…walk settings.json, print keys matching link|labs|relay|connect|voice|…, redacting token/secret/key/password…"
grep -rn "links\.enabled\|linkedEnvironmentsEnabled" $T/apps/server/src $T/apps/web/src $T/packages/*/src
cd $T; git show $U:apps/server/src/peer/PeerMcpClient.ts | sed -n 80,145p; git diff $B $U -- apps/server/src/peer/PeerMcpClient.ts
git grep -n "no longer accepts this link\|has Linked environments turned off\|did not answer at\|transportFailure" $U -- apps/server/src
git diff --name-status $B $U -- apps/server/src/mcp/toolkits; git ls-tree --name-only $U apps/server/src/mcp/toolkits/
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" ".tables"
sqlite3 -header "file:…?mode=ro" "select environment_id, label, urls_json, access, linked_at, expires_at, last_reached_at, fenced from peer_environment_links"
sqlite3 -header "file:…?mode=ro" "select method, client_device_type, client_surface, count(*), sum(revoked_at is null and expires_at > now) live, max(last_connected_at) from auth_sessions group by 1,2,3"
sqlite3 -header "file:…?mode=ro" "select method, client_device_type, client_os, client_app_version, issued_at, expires_at, last_connected_at, revoked_at from auth_sessions where client_device_type='mobile' or method like 'dpop%'"
ls ~/.t3/cockpit/userdata/secrets | sed 's/[0-9a-f]\{8,\}/<hex>/g'; grep -n "RELAY_URL_SECRET =\|CLOUD_LINKED_USER_ID =" apps/server/src/cloud/config.ts
git show --stat 25330c81fa7 4cf87ce0301 3520bf5c447 919deb01856 af19583c254 0eba1f173cd
git show 3520bf5c447 -- apps/server/src/auth/EnvironmentAuth.ts apps/server/src/auth/http.ts packages/contracts/src/auth.ts packages/contracts/src/environment.ts docs/internals/06_t3-connect.md
git show 919deb01856 -- apps/server/src/auth/EnvironmentAuth.ts apps/server/src/auth/SessionStore.ts packages/contracts/src/environmentHttp.ts packages/client-runtime/src/connection/driver.ts
grep -rn "SET expires_at\|expires_at = " apps/server/src/auth
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T packages/client-runtime/src/connection/driver.ts 12
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T apps/server/src/orchestration-v2/ProviderSessionManager.ts 4
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T apps/web/src/components/chat/ChatComposer.tsx 15
python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py $T scripts/lib/cli-external-packages.test.ts 10
git log --first-parent --format='%h %s' $B..$U -- apps/server/src/cli/pair* apps/server/src/auth/ scripts/dev-runner.ts; git diff $B $U -- apps/server/src/cli/pair.ts
git show --stat ac3f6a0d955 ced6b8caa8a
timeout 10 tailscale serve status
grep -o 'clerkPublishableKey:[^,]\{0,60\}' ~/loom-releases/current/apps/web/dist/assets/publicConfig-*.js
git show $U:apps/mobile/src/features/cloud/publicConfig.ts; git show $U:apps/mobile/app.config.ts | grep -n -i "clerk\|relay"
sed -n 1,60p docs/operations/loom-android-apk.md; python3 (redacted print of ~/loom-releases/deploy.json and userdata/mobile-app.json)
git show $U:docs/user/voice-input.md; git diff $B $U -- docs/user/voice-input.md
git show --stat b68218e5e95 c1932304d27 2eca90e084b c85d66e7093 b3afee69482
git show b68218e5e95 -- apps/web/src/state/clientHostEnvironment.ts apps/web/src/speech/useEnvironmentSpeechInput.ts
git show 2eca90e084b -- apps/web packages/client-runtime docs
git show $U:apps/web/src/speech/useEnvironmentSpeechInput.ts | sed -n 130,180p; … | sed -n 610,640p
git show $U:apps/web/src/components/chat/ChatComposer.tsx | sed -n 2255,2302p; … | sed -n 2400,2450p
grep -n "offerSetup\|inlineSetup" apps/web/src/components/chat/ChatComposer.tsx ($T and S0)
git show $U:apps/server/src/speech/cleanup/CleanupTagger.ts | sed -n 25,45p; git show $U:apps/server/src/speech/cleanup/runtime.ts | head -80
git show $U:apps/server/src/speech/SpeechService.ts | sed -n 285,315p; git show $U:apps/server/src/speech/catalog.json | sed -n 1,30p
git show $U:packages/contracts/src/settings.ts | grep -n "speechModelUnloadTimeout" -A2
timeout 30 npm view onnxruntime-node@1.31.1 dist.unpackedSize dist.fileCount dependencies scripts.postinstall
du -sh node_modules/.pnpm/onnxruntime-node@1.30.0/ ~/loom-releases/current/node_modules/.pnpm/onnxruntime-node@1.30.0/
find ~/loom-releases/current/node_modules/.pnpm/onnxruntime-node@1.30.0 -type f -size +1M -printf '%n %s %p\n'
du -sh ~/loom-releases/releases/*/node_modules; pnpm store path; df -h /; free -g; nproc
node -e "js-yaml 4.3.2 load / yaml 2.9.0 parse of $T/pnpm-workspace.yaml"
ls ~/.t3/cockpit/userdata/ (no speech folder); python3 (threadSearchEmbedding.provider from settings.json)
grep -rln "useTextFieldSpeech\|useEnvironmentSpeechInput\|ComposerSpeech" $T/apps/web/src
python3 (voice and link commits intersected with silent-overlap.md and ls-files-u.txt)
git diff $B origin/main -- apps/web/src/components/chat/ComposerFooterControls.tsx apps/server/src/auth/SessionStore.ts apps/server/src/relay/AgentAwarenessRelay.ts apps/server/src/mcp/McpHttpServer.ts
git show $U:apps/server/src/peer/PeerLinks.testkit.ts | sed -n 195,215p; git show $U:apps/server/src/peer/PeerForwarding.test.ts | sed -n 525,550p
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open
for n in <open PRs>; do gh pr view $n --repo QuinRiva/loom --json files -q '.files[].path'; done
```

### sweep

```bash
O=.artifacts/pull19-measure; S=$O/scratch/sweep; B=4cf5a21959a864e427b32ad3c3f442f25f49942c; U=349fb6fb16e912613cc789b375b16a283e10d3db
awk '{sha=substr($1,1,9); $1="";$2=""; print sha substr($0,2)}' $O/upstream-log.txt > $S/log.txt
grep -E '^\S+ feat' $S/log.txt
git log --first-parent --name-only --format='@@%h %s' $B..$U -- . ':!.repos' > $S/commitfiles.txt
awk -F'\t' '$1 ~ /^M|^R/ {print $NF}' $O/loom-namestatus.txt | sort -u > $S/loom-mod.txt
git grep -c 'loom:' origin/main -- . ':!.repos' | sed 's/^origin\/main://' > $S/loommarks.txt
python3 $S/overlap.py; python3 $S/cluster.py
git diff $B $U -- packages/contracts/src/settings.ts packages/contracts/src/model.ts
git diff $B $U -- packages/shared/src/keybindings.ts apps/server/src/keybindings.ts
diff <(git ls-tree --name-only $B packages/ apps/) <(git ls-tree --name-only $U packages/ apps/)
git show 0708252364d 945f7001e 1af53402f 279a47dbf fa870f609 3d4851999 1483454ef c67f103ea c9412447f04 f3cf2824d 1ec2e036c22 013b4b8d2 335a33ed7 200e36b99 a99e9f5ea 3b2dd8159 72a0d164e 14ecb9506 81734545b 780715e38 221c0da51 29426f3f6 b394924a9 bf3d21f6fd0
git grep -n -E 'provider_thread_id|provider_turn_id' origin/main -- apps/server/src
git grep -n -E 'node:run:|run-attempt:|derive\.rootNode' origin/main -- apps/server/src/loom '*.loom.ts'
grep -n 'configuredHostedAppUrl()\|shareOrigin' $T/apps/web/src/components/ChatView.tsx $T/apps/web/src/components/CommandPalette.tsx $T/apps/web/src/hooks/useActiveCopyReferenceTarget.ts
grep -n '^<<<<<<<\|^=======\|^>>>>>>>' $T/packages/provider-pi/src/server/mcpExtensionSource.ts
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*),min(migration_id),max(migration_id) from effect_sql_migrations"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select substr(title,1,40),thread_mode,last_run_status,run_count from scheduled_tasks"
for n in 717 716 714 708 705 701 700 699 682 679 671 670 676; do gh pr view $n --repo QuinRiva/loom --json files -q '.files[].path'; done
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh pr list --repo QuinRiva/loom --state open
```

Also checked, for seam 19: the cockpit's `effect_sql_migrations` rows 1 to 133 match the target manifest name for name. The new `checkMigrations` refusal in `Sqlite.ts` and `DatabaseMaintenance.ts` (#54688) therefore passes on Carl's database. Loom's lane is a separate ledger (`loom_sql_migrations`, `LoomMigrations.ts` l.95), which that check does not read.
