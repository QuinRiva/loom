## Appendix A: reproduce the sizing

Run from this worktree's root unless a line says otherwise. `T` is the
mid-merge trial worktree (read-only), `O` the capture directory, `R` this
runbook's directory. Numbers after `#` are what S0 measured on 22 Dec 2026;
live counts drift. The research threads' scratch scripts are under
`.artifacts/pull20-measure/scratch/<key>/`, their findings under
`.artifacts/pull20-measure/findings/` and their second-round fragments under
`.artifacts/pull20-measure/frag/<key>/` (all gitignored; what the runbook
needs from them is copied into it). Every command that produced a number the
runbook uses is below or in a research block after it.

```sh
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
O=.artifacts/pull20-measure
R=docs/upstream-sync/45-cadence-pull-20-20261221
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
export BASE=$B UP=$U                                          # read by tools/*.py

git rev-parse origin/main HEAD                                # afeeac241a29… afeeac241a29… (no fetch of upstream: DL-4003)
git cat-file -t $U                                            # commit (the pin is in the object store)
find "$(git rev-parse --git-common-dir)/refs" -name '*.lock'  # nothing
git merge-base HEAD $U                                        # 349fb6fb16e912613cc789b375b16a283e10d3db (= UPSTREAM_BASE)
git rev-list --count --first-parent $B..$U                    # 3269 (all first-parent)
git log -1 --format='%H %ci %s' $U                            # a2c6aa2394… 2026-12-21 14:04:00 -0800 fix(terminal-ghostty): link the path after an Elixir diagnostic's └─ marker (#62455)
git diff --shortstat $B $U -- . ':!.repos'                    # 5716 files, +436680/−213771
python3 $R/tools/composition.py $O > $O/composition.md       # source +194,149/−69,980 (3,123 files) · tests +150,485/−83,056 (1,259) · generated +59,698/−53,217 (13) · config, CI, assets +15,020/−4,103 (834) · catalogues +13,311/−2,375 (33) · lockfile +2,147/−805 · fixtures +1,256 · docs +614
# commit types (composition.md): fix 2370, perf 729, feat 75, test 53, chore 16, refactor 11, revert 7
# The orchestrator captured these before S0 with $O/measure.sh (kept beside the captures):
#   pins.txt, merge-output.txt, unmerged.txt, status-porcelain.txt (33,038 lines, 18,846 of them renames under .repos/alchemy-effect),
#   conflicts-markers-loom.txt (markers, `loom:` lines, path), upstream-log.txt, upstream-biggest.txt, raw-diff-shortstat.txt,
#   migrations.txt, tools-diff.txt, pnpm-workspace-diff.txt, root-package-diff.txt, launcher-node.txt, loom-merges-since-pull19.txt
#   #54122 811 files · #56676 807 · #55708 519 · #58484 226 · #55591 194 · #50768 144 · #61881 112 · #55091 108 · #57524 84 · #56206 83

# The trial merge (the orchestrator ran it; S0 only read it). A git worktree on a detached origin/main:
#   git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff $U
(cd $T && git rev-parse HEAD MERGE_HEAD)                      # afeeac241a29… a2c6aa2394…
(cd $T && git diff --name-only --diff-filter=U | wc -l)       # 139
grep -E '^(UD|DU|AU|UA|AA|DD) ' $O/status-porcelain.txt       # 8 UD, 1 AU (130 UU)
cmp <(git show $U:apps/server/src/persistence/Migrations.ts) $T/apps/server/src/persistence/Migrations.ts   # identical

# Captures against the mid-merge worktree (pull 9's tools write into $O; cwd = $T, $O absolute). `.repos/` is filtered out first:
(cd $T && A=$OLDPWD/$O && P=$OLDPWD/docs/upstream-sync/pull9-tools \
  && git rev-parse HEAD > $A/ours.txt && echo $U > $A/theirs.txt && git merge-base HEAD $U > $A/base.txt \
  && git -c diff.renameLimit=30000 diff --name-status $B $U -- . ':!.repos' > $A/upstream-namestatus.txt \
  && git -c diff.renameLimit=30000 diff --name-status $B HEAD -- . ':!.repos' > $A/loom-namestatus.txt \
  && git status --porcelain=v2 > $A/status-v2-full.txt && grep -v ' \.repos/\|\t\.repos/' $A/status-v2-full.txt > $A/status-v2.txt \
  && git ls-files -u > $A/ls-files-u.txt \
  && python3 $P/classify.py $A && python3 $P/automerged.py $A && python3 $P/dangling.py $A && python3 $P/zones.py $A > $A/zones.md)
#   -> conflicted 139; both-modified automerged 240; lost-ours 8 files (all upstream's own names: Appendix C); dangling 37 files, 52 specifiers (Appendix D)
python3 $R/tools/hunks.py $T $O                               # 139 files, 325 hunks: 296 c / 24 o / 4 B / 1 A -> $O/hunks.json, hunks.md
python3 $R/tools/peek.py $T <path> 40                         # both sides of each hunk of one file
python3 $O/assign/zones.py                                    # the zone partition: 139 paths, each in exactly one of b01..b10 -> $O/assign/assignment.json, partition.md
python3 $O/assign/partition.py                                # Appendix B's index table and per-zone path lists -> $R/b-conflict-partition.md, and the lane sizes
#   tests (tests, stories, test kits, benchmarks) 48 paths, 82 hunks · source and config 91 paths, 201 hunks, 1,127 loom lines
#   87 non-lockfile hunks have a side of 20+ lines (43 in source); 106 have both sides at 5 lines or fewer
#   lane sizes in pull-15 units, max((hunks − 0.5 × test `o` hunks)/121, loom lines/701):
#   core (b03 source) 18 paths / 43 hunks / 279 lines = 0.40 · pi (b04 + b03 tests) 29 / 69 / 261 = 0.54 · web (b06 to b08) 37 / 76 / 477 = 0.68 · platform (b05, b09, b10) 42 / 79 / 291 = 0.64
python3 $R/tools/overlap.py $O $T                             # 240 files; 1217 loom lines merged vs 1216 at HEAD; 1 differs (the word "Bloom" in packages/shared/src/paletteSearch.ts); 7411 Loom-added lines, 0 missing
python3 $R/tools/imports.py $T $O/loom-only-imports.md        # Loom-only 1211 (839 Loom's own); 75 "broken" (51 real: §13); 10 bare-missing; 18 strict; shared broken 4 (Appendix C, D)
bash $R/tools/prdigest.sh $O '#718' > $O/prdigest.md          # the first row is pull 19's own merge (#718, 239de67bd3e); then 14 merges, #723 to #733
loom-deploy status --json                                     # running 20261217-115828-8124321, sha 8124321d47a, version 100.20261217.1, launcher protocol 4, phase live
node -v; pnpm -v                                              # v26.14.0; 12.26.0
df -h / /mnt/fast                                             # / 85 % (223 G free); /mnt/fast 62 % (74 G free)
git worktree list | wc -l                                     # 182
gh issue list --repo QuinRiva/loom --label post-pull --state open --limit 50 --json number,title,updatedAt -q '.[]|"#\(.number)\t\(.updatedAt[0:10])\t\(.title)"' > $O/post-pull-issues.txt   # 9
gh pr list --repo QuinRiva/loom --state open --limit 60 --json number,title,headRefName,updatedAt,mergeable -q '.[]|"#\(.number)\t\(.updatedAt[0:10])\t\(.mergeable)\t\(.headRefName)\t\(.title)"' > $O/open-prs.txt   # 18

# PR #727 (seam: the test cut). Path intersection, then a second trial merge in its own worktree, removed at the end:
git fetch origin t3/audit-loom-test-value                     # d7c9d6fc5e7; merge-base with origin/main c8eebc68084
git diff --name-status origin/main...origin/t3/audit-loom-test-value > $O/pr727-namestatus.txt   # 393: 125 D, 267 M, 1 A
cut -f2- $O/pr727-namestatus.txt | tr '\t' '\n' | sort -u > /tmp/p727.txt
comm -12 /tmp/p727.txt <(sort $O/unmerged.txt) | wc -l        # 29 conflicted paths touched
comm -12 /tmp/p727.txt <(sort $O/both-modified-automerged.txt) | wc -l   # 28 silently merged files touched
bash $O/pr727/trial727.sh                                     # origin/main + #727, then the target: 125 paths / 311 markers / 1294 loom lines; 118 UU, 7 UD; worktree removed
comm -23 <(sort $O/unmerged.txt) <(sort $O/pr727/unmerged.txt)   # the 14 paths that vanish; none appears

# Recipes the sessions are told to run, each run once by S0 as written:
node apps/web/scripts/lint-plan.mjs recaps/pull19-rulings/recap.mdx; echo "exit $?"   # 0 error(s), 1 warning(s); exit 0
git -c merge.renameLimit=30000 merge-tree --write-tree --no-messages 702bc22d063^1 702bc22d063^2 | head -1   # Gate 1's tree check, on pull 19's merge: 854a7441c19d…; diff --name-only against the commit lists 170 paths
# Gate 1 "reads" rows per zone file (each zone file's opening paragraph states its count):
for f in $R/b0*.md $R/b10*.md; do printf '%s %s\n' "$f" "$(grep -c -E '\|\s*\**reads\**[^|]*\|\s*$' $f)"; done
# §8.2 citations (run after any edit to a zone file; each bold title must be a bullet of §8.2):
grep -n '§8\.2' $R/*.md
python3 $O/assemble.py seams                                  # rebuilds 06-seams.md from the second-round fragments (S0 only)
```

The research threads' own command lists follow, one block per area, as they
wrote them in the first round. Their keys: `cfg` config and toolchain; `lint`
lint, checks and strings; `docs` docs, `AGENTS.md` and the eval; `server`
B.3's source; `servertests` the test tree move and B.3's tests; `providers`
B.4, pi and usage; `tools` agent tools and MCP; `platform` B.5; `deploy`
migrations, launcher and host; `webchat` B.6; `panels` B.7; `sidebar` B.8;
`packages` B.9; `mobile` B.10; `overlap` Appendix C; `rehome` Appendix D;
`rulings` §8.2 and Appendix E; `carry` earlier pulls' leftovers; `featA`
waiting-on-you, groups and widgets; `featB` fork, voice, updates and
offloading; `sweep` the whole upstream log. Where a zone file or appendix
still names one of these keys, it means that area's section of this runbook.

### cfg

```
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
# toolchain at three refs
for r in $B HEAD $U; do git show $r:package.json | grep -nE '"(node|packageManager|vite-plus|@effect/tsgo|knip)"'; git cat-file -e $r:.node-version 2>/dev/null && echo has || echo none; git show $r:pnpm-workspace.yaml | grep -nE '^\s+"?(vite-plus|vite|effect|@effect/vitest|@vitest/browser|@earendil-works/[a-z-]+)"?:'; done
git grep -n 'earendil' $U -- '*package.json' pnpm-workspace.yaml ':!.repos'
git show 048a7c04933 -- pnpm-workspace.yaml packages/provider-pi/package.json apps/server/vite.config.ts
# hunks
python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T <path> 40
# resolved workspace parse
python3 .artifacts/pull20-measure/scratch/cfg/resolve-ws.py $T/pnpm-workspace.yaml .artifacts/pull20-measure/scratch/cfg/pnpm-workspace.resolved.yaml
node -e 'const Y=require("./node_modules/.pnpm/node_modules/yaml");const d=Y.parseDocument(require("fs").readFileSync(process.argv[1],"utf8"));for(const e of d.errors)console.log(e.message.split("\n")[0]);process.exit(d.errors.length?1:0)' <file>
# Loom-added manifest lines present, duplicate keys (scratch/cfg/manifests.py)
python3 .artifacts/pull20-measure/scratch/cfg/manifests.py $T
# cross-section duplicates and patch references (the B.1 step 9 recipes, run on origin/main: exit 0, no output)
# pnpm accepts a dependency in two sections (scratch project, pnpm 12.26.0)
pnpm install --lockfile-only --offline   # in a two-file scratch project; deleted after
# patches
(cd $T && git status --porcelain -- patches/)
for p in '@earendil-works__pi-coding-agent@1.10.0.patch' '@ff-labs__fff-node@0.11.0.patch' '@pierre__diffs@1.7.0-beta.4.patch'; do cmp <(git show HEAD:patches/$p) $T/patches/$p; done
git diff --stat $B $U -- 'patches/@pierre*' 'patches/@ff-labs*' 'patches/@earendil*' infra/pi-patches
P="^  '@(earendil-works/pi-coding-agent|ff-labs/fff-node|pierre/diffs)@[^']+': [0-9a-f]{64}$"; diff <(git show afeeac241a2:pnpm-lock.yaml | grep -E "$P") <(git show $U:pnpm-lock.yaml | grep -E "$P")
# install scripts of pi's transitive SDKs
node -p "require('./node_modules/.pnpm/protobufjs@7.6.6/node_modules/protobufjs/package.json').scripts"
# root scripts B / HEAD / U (node script over the three package.json blobs)
# html-render
git show $U:scripts/generate-html-render.ts | head -60; git grep -n 'html-render' $U -- .github scripts/check-changed.ts
git diff --stat $B HEAD -- packages/shared/src/htmlRender.ts packages/shared/src/htmlRender.test.ts
# workspaces
git ls-tree -r --name-only <ref> -- apps packages infra evals scripts oxlint-plugin-t3code | grep -E '^(apps|packages|infra)/[^/]+/package.json$|^apps/mobile-nitro/Modules/[^/]+/package.json$|^(evals|scripts|oxlint-plugin-t3code)/package.json$'
# new packages and sizes
git show <ref>:pnpm-lock.yaml | awk '/^packages:/{p=1;next} /^snapshots:/{p=0} p && /^  [^ ]/{sub(/:$/,"");gsub(/\x27/,"");print $1}' | sort -u
curl -s "https://registry.npmjs.org/<name>/<version>"   # dist.unpackedSize, os, cpu
df -h / /mnt/fast; cat ~/loom-releases/deploy.json
# Slack bridge
ls -la ~/loom-slack-bridge/node_modules/@t3tools ~/loom-slack-bridge/node_modules/effect
# PR #727
git diff origin/main...origin/t3/audit-loom-test-value -- vite.config.ts knip.jsonc scripts/dev-runner.ts oxlint-plugin-t3code/legacy-mock-soup-allowlist.loom.json
grep -cxF <path> .artifacts/pull20-measure/pr727/unmerged.txt
# conflict count (trial): 139
(cd $T && git diff --name-only --diff-filter=U -- . ':!.repos' | wc -l)
```

---

### lint

```sh
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial; S=.artifacts/pull20-measure/scratch/lint
git diff --stat $B $U -- oxlint-plugin-t3code vite.config.ts package.json scripts/check-changed.ts scripts/lint-staged.ts .github tsconfig.effect.json knip.jsonc .vite-hooks
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- oxlint-plugin-t3code vite.config.ts package.json scripts/check-changed.ts scripts/lint-staged.ts .github/workflows/ci.yml knip.jsonc tsconfig.effect.json tsconfig.base.json
git diff $B $U -- vite.config.ts package.json knip.jsonc; git diff $B origin/main -- vite.config.ts
git diff $B $U -- apps/desktop/vite.config.ts apps/mobile-nitro/vite.config.ts apps/mobile/vite.config.ts apps/server/vite.config.ts apps/web/vite.config.ts packages/client-runtime/vite.config.ts
git show $U:oxlint-plugin-t3code/rules/no-mock-soup-in-tests.ts; git diff $B $U -- oxlint-plugin-t3code/rules/no-unscoped-has.ts
gh pr view 56221 --repo pingdotgg/t3code --json body; gh pr view 54122 …; gh pr view 57524 …
python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T vite.config.ts 60
grep -n -E 'loom|MockSoup|untranslatedCopy' $T/vite.config.ts
# upstream rule sources run against Loom's files (read-only lint with a scratch config)
git show $U:oxlint-plugin-t3code/rules/no-mock-soup-in-tests.ts > $S/plugin/rules/no-mock-soup-in-tests.ts   # likewise no-unscoped-has.ts, utils.ts; plugin/node_modules -> oxlint-plugin-t3code/node_modules
vp lint -c $S/oxlintrc.json --format json $(cat $S/loom-only-testish.txt) > $S/mock-loomonly.json          # 230 files, 224 findings
(cd $T && vp lint -c $S/oxlintrc.json --format json $(cat $S/trial-clean.txt)) > $S/mock-trial-clean.json  # 101 files
vp lint -c $S/oxlintrc.json --format json <45 conflicted/UD/moved files, origin/main versions> > $S/mock-head-conf.json
vp lint -c $S/oxlintrc-has.json --format json apps/web/src apps/mobile/src packages/client-runtime/src apps/desktop/src packages/shared/src   # 5,291 files, 2 upstream hits
vp lint -c $S/oxlintrc-i18n.json --format json <Loom's 11 excluded globs + every *.loom.ts(x)>                                          # 1,257 in 147 files
bash $S/grep-estimate.sh    # R1 64, R2 1, R3 32 (the grep form of the same counts)
git show $U:oxlint-plugin-t3code/legacy-mock-soup-allowlist.json | grep -c '"apps/server/'   # 0
git diff origin/main...origin/t3/audit-loom-test-value -- vite.config.ts oxlint-plugin-t3code apps/mobile/vite.config.ts AGENTS.md
gh issue view 719 --repo QuinRiva/loom
git grep -n -E 'vp run typecheck|vp run tc\b|pnpm typecheck|vp check\b|vp lint\b|vi\.mock|Layer\.mock' origin/main -- AGENTS.md .t3code/roles .agents/skills docs/operations scripts evals skills roles
grep -n -E 'vp check|vp run typecheck' ~/pi-craft/plugins/pi-craft/skills/platform-update/SKILL.md
git diff $B $U -- apps/web/src/i18n/messages.ts apps/web/src/i18n/initializeI18n.ts apps/mobile/src/i18n/messages.ts
git diff -U0 $B origin/main -- apps/web/src apps/mobile/src packages/client-runtime/src | grep -E 'msg\(|useMessages|<T>|gt\(|i18n/messages'
grep -n 'Goal tasks\|resolve: MessageResolver = \|i18n/messages' $T/apps/web/src/components/RightPanelTabs.tsx apps/web/src/components/RightPanelTabs.tsx
git show $U:apps/server/vite.config.ts; git show $U:vite.config.ts | sed -n '/^  test: {/,/^  },/p'
```

### docs

```sh
B=349fb6fb16e912613cc789b375b16a283e10d3db U=a2c6aa2394b46c8830c8734fe9123af3617a30bf T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
git diff $B $U -- AGENTS.md
git diff $B origin/main -- AGENTS.md
git log --format='%h %ad %s' --date=short $B..$U -- AGENTS.md
git show 57313e34df5 --stat
for f in AGENTS.md docs/user/providers-claude.md docs/user/source-control.md evals/README.md; do python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T $f 60; done
timeout 20 gh pr checks 726 --repo QuinRiva/loom
grep -n -i 'template\|--body\|body' scripts/ship.ts
cat apps/server/src/loom/prompt/agentContextLimits.json; git show $U:apps/server/src/provider/agentContextBudget.json
git -C $T show HEAD:AGENTS.md | diff - <(git show origin/main:AGENTS.md) && echo same; git show HEAD:AGENTS.md | wc -c
git diff --stat=200 $B $U -- .agents CLAUDE.md .t3code .claude .cursor .macroscope .coderabbit.config.ts skills
git ls-tree $U CLAUDE.md; git ls-tree origin/main CLAUDE.md
git diff $B $U -- docs/internals/15_testing.md docs/internals/01_architecture.md docs/operations/00_development.md
git diff $B $U -- docs/user/providers-claude.md docs/user/source-control.md evals/README.md
# every Loom-added line of a silently merged doc present in the trial:
for f in docs/operations/00_development.md docs/user/composer.md docs/user/keybindings.md docs/user/remote-access.md docs/user/thread-sidebar.md docs/user/tools.md docs/user/usage.md evals/package.json; do git diff $B origin/main -- $f | grep '^+' | grep -v '^+++' | sed 's/^+//' | grep -v '^\s*$' | while IFS= read -r l; do grep -qxF -- "$l" $T/$f || echo "MISSING $f"; done; done
git diff --stat=150 $B $U -- evals
git log --format='%h %s' 239de67bd3e..origin/main -- evals/loom-handback
cd evals && pnpm loom-handback --requests-only --out "$PWD/../.artifacts/pull20-measure/scratch/docs/handback-requests-head"    # twice; then:
diff -rq .artifacts/pull20-measure/scratch/docs/handback-requests-head/requests .artifacts/pull20-measure/scratch/docs/handback-requests-head-2/requests
git diff --stat afeeac241a2 origin/main -- evals skills .t3code/roles apps/server/src/loom apps/server/src/mcp/toolkits/workstream apps/server/src/provider/Drivers/Pi packages/shared/src packages/provider-core/src/server/handoffBudget.ts 'apps/server/src/orchestration-v2/ContextHandoff*.ts' pnpm-workspace.yaml patches apps/web/src/components/files/mdx-plan apps/web/scripts/lint-plan.mjs
git diff $B $U -- packages/provider-core/src/server/handoffBudget.ts packages/shared/src/composerContextReferences.ts apps/server/src/orchestration-v2/ContextHandoffDelivery.ts
git log -S't3_thread_read(${source})' --format='%h %ad %s' --date=short $B..$U -- apps/server/src/orchestration-v2/ContextHandoffService.ts
diff <(git show origin/main:apps/server/src/orchestration-v2/ContextHandoffService.ts | sed -n '/export function makeSideChatContext/,/^}/p') <(sed -n '/export function makeSideChatContext/,/^}/p' $T/apps/server/src/orchestration-v2/ContextHandoffService.ts)
grep -rn 't3_thread_read' --include=*.ts $T/apps/server/src $T/packages/*/src | grep -v test | grep -i loom
vp fmt --check .artifacts/pull20-measure/scratch/docs/{providers-claude,source-control,evals-README}.resolved.md
```

### server

```
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial; B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T <path> 200 8
# loom lines kept, per file (Loom HEAD vs trial without marker lines)
cd $T; for f in <18 source paths>; do h=$(git show afeeac241a2:$f | grep -ci loom); t=$(grep -v '^\(<<<<<<<\|=======\|>>>>>>>\)' $f | grep -ci loom); echo "$h $t $f"; done
git -C $T diff -U0 $B afeeac241a2 -- apps/server/src/ws.ts            # Loom's whole ws.ts delta (144+/29-)
python3 .artifacts/pull20-measure/scratch/server/resolve.py $T/apps/server/src/ws.ts theirs > .artifacts/pull20-measure/scratch/server/ws-theirs.ts   # then: which Loom-added lines are absent (36)
diff <(git -C $T show afeeac241a2:apps/server/src/orchestration-v2/runtimeLayer.ts) $T/apps/server/src/orchestration-v2/runtimeLayer.ts
git -C $T log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/server/src/orchestration-v2/runtimeLayer.ts
git grep -n 'loom:' origin/main -- apps/server/src/orchestration-v2 apps/server/src/ws.ts | cut -d: -f2 | sort | uniq -c
python3 .artifacts/pull20-measure/scratch/server/perfnear.py <files>   # perf commits deleting text within 6 lines of a Loom line
git log --first-parent --format='%h %ad %s' --date=short $B..$U -S'<token>' -- <file>   # needsPullRequestLookup, turnStartRef, isRenderInRuns, activeLimitsOnly, requestIdleRelease, linkedSender, ...
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "EXPLAIN QUERY PLAN SELECT t.thread_id, w.thread_id IS NOT NULL AS loom_row, (json_array_length(w.attention) > 0 OR w.outcome IS NULL) AS loom_keep, w.goal_id AS loom_goal_id FROM orchestration_v2_projection_threads t INDEXED BY orchestration_v2_projection_threads_active_shell_idx LEFT JOIN loom_thread_workstream w ON w.thread_id = t.thread_id WHERE t.deleted_at IS NULL AND t.archived_at IS NULL ORDER BY t.updated_at ASC, t.thread_id ASC;"
git grep -n 'reportsSteerAcceptance' -- packages apps/server/src
git grep -ln 'ProviderRegistry\.of(' -- 'apps/server/src/**/*.loom.*' 'apps/server/src/loom/**' 'apps/server/src/dev/**'
for b in t3/audit-loom-test-value t3/audit-goalcli t3/thread-delete-full-reach; do git diff --name-only origin/main...origin/$b; done
timeout 25 gh issue view 719 --repo QuinRiva/loom
git diff 0f90596fd6c^1 0f90596fd6c --stat; git diff 166a500408f^1 166a500408f --stat; git diff d6adeae7e5e^1 d6adeae7e5e --stat   # #700, #701, #714
```
Not runnable before the merge: `node apps/server/src/bin.ts goal --help` and `node apps/server/src/bin.ts loom-migrate --help` (S3).

### servertests

```
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial; S=.artifacts/pull20-measure/scratch/servertests
git diff --diff-filter=D --name-only $B $U -- . ':!.repos' > $S/updel.txt     # 239
(cd $T; while read f; do [ -e "$f" ] && echo "$f"; done < $OLDPWD/$S/updel.txt)   # the 8 UD paths
(cd $T; git status --porcelain -- . ':!.repos' | cut -c1-2 | sort | uniq -c)
git diff -M --name-status $B $U -- apps/server packages/client-runtime infra packages/provider-core packages/provider-pi > $S/ns-server.txt
grep -E '^R' $S/ns-server.txt | grep -v '/fixtures/' | grep -Ei 'story|testkit|replay|integration|bench'
for d in stories replays testkit benchmarks; do git ls-tree -r --name-only $U -- apps/server/$d | wc -l; done
git ls-tree -r --name-only $U | grep -c '\.story\.ts$'      # 32 (13 server, 14 client-runtime, 5 relay)
git show $B:packages/provider-core/src/server/ProviderAdapter.ts | grep -oE '^export (type |interface |class |const |function )?[A-Za-z0-9_]+' | sort > /tmp/pa.B   # same for $U, then diff
git show $U:packages/provider-pi/src/server.ts; git show $U:packages/provider-pi/src/server/fakePi.testkit.ts | grep -n '^export'
git show $U:oxlint-plugin-t3code/rules/no-mock-soup-in-tests.ts      # TEST_FILE_PATTERN, classifyServiceDoubleBag
while read p; do git show $U:oxlint-plugin-t3code/legacy-mock-soup-allowlist.json | grep -c "\"$p\""; done < $S/mypaths.txt   # all 0
git show $U:vite.config.ts | sed -n 596,612p; sed -n 628,642p $T/vite.config.ts
(cd $T; git ls-files -- '*.testkit.ts' '*/testkit/*.ts') | while read f; do grep -c 'Layer\.mock\|vi\.mock\|vi\.doMock\|new Proxy' $T/$f; done
(cd $T; git grep -nE 'orchestration-v2/testkit/|orchestration-v2/story/|ProviderTurnStartService\.testkit|ThreadHandoff\.testkit|Adapters/CodexAdapterV2|ProviderAdapterV2|makePiAdapterV2|PiAdapterV2Driver|CodexProviderCapabilitiesV2|from "\.\./binCli\.ts"' -- apps/server packages ':!*.md')
python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T <path> 40     # every conflicted test path
awk '/^<<<<<<< /{s=1} /^=======/{if(s)s=2} /^>>>>>>> /{s=0} /loom/{print NR, (s==1?"IN-L":(s==2?"IN-U":"OUT")), $0}' $T/<path>
git diff $B origin/main -- <path>; git log --first-parent --format='%h %ad %s' --date=short $B..$U -- <path>
git diff origin/main origin/t3/audit-loom-test-value -- <path>; grep -P "\t<path>$" .artifacts/pull20-measure/pr727-namestatus.txt
git show origin/t3/audit-loom-test-value:recaps/loom-test-cut/recap.mdx; git diff origin/main origin/t3/audit-loom-test-value -- docs/upstream-sync/README.md
sed -n '/^## Upstream deletions Loom still carries/,$p' .artifacts/pull20-measure/loom-only-imports.md | grep -oE '^\| `[^`]+` \| (untouched|modified)' | sed -E 's/^\| `([^`]+)` \| (.*)/\1 \2/' > $S/carried372.txt
while read f st; do git cat-file -e $B:"$f" && echo y || echo n; git cat-file -e $U:"$f" && echo y || echo n; [ -e "$T/$f" ] && echo y || echo n; done < $S/carried372.txt   # 364 ynn, 8 yny
for r in $B $U origin/main; do files=$(git ls-tree -r --name-only $r -- apps/server | grep -E '\.(test|story)\.[cm]?tsx?$'); for f in $files; do git cat-file -p $r:$f; done | wc -l; done
(cd $T; git ls-files -- apps/server | grep -E '\.(test|story)\.[cm]?tsx?$' | xargs cat | wc -l)     # 413,663
git diff --stat origin/main origin/t3/audit-loom-test-value -- apps/server | tail -1
git show $U:infra/relay/stories/LiveStage.e2e.test.ts | grep -n 'skipIf\|ENABLED'
for b in t3/thread-delete-full-reach t3/sidebar-row-subthread-goal-items t3/restore-usage-poller-start t3/prune-upstream-covered-carries t3/trace-file-retention-fix t3/retarget-testing-doc-telemetry; do git diff --name-only origin/main...origin/$b; done
```

### providers

```sh
# Run from the S0 worktree unless a cd says otherwise.
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
B=349fb6fb16e912613cc789b375b16a283e10d3db
U=a2c6aa2394b46c8830c8734fe9123af3617a30bf

# 1. Every loom line of origin/main's file present in the trial (0 missing for each; rerun on the resolved files in S1)
for f in packages/provider-pi/src/server/adapter.ts packages/provider-pi/src/server/driver.ts packages/provider-core/src/server/managedProvider.ts packages/provider-core/src/server/usageLimits.ts apps/server/src/usage/UsageLimitSources.ts apps/server/src/provider/builtInDrivers.ts apps/server/src/usage/cliproxyApi.ts packages/provider-core/src/server/handoffBudget.ts packages/provider-pi/src/server/status.ts packages/provider-pi/src/server/rpc.ts packages/provider-core/src/server/ProviderAdapter.ts packages/provider-pi/src/server/mcpInjection.ts apps/server/src/provider/ProviderInstanceRegistryHydration.ts; do a=$(git show origin/main:$f | grep loom | sed 's/^ *//' | sort -u); b=$(grep loom $T/$f | sed 's/^ *//' | sort -u); echo "== $f missing: $(comm -23 <(echo "$a") <(echo "$b") | wc -l)"; done

# 2. Hunks and upstream commits per file
python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T packages/provider-pi/src/server/adapter.ts 30
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- packages/provider-pi | cat
git diff --stat $B $U -- packages/provider-pi | tail -1

# 3. V2 names left in Loom production code (run in the trial, and in S1 after the renames: expect only B.3's ProviderSessionManager.ts line before its hunk is resolved)
cd $T && git grep -n -E 'ProviderAdapterV2|makePiAdapterV2|PiAdapterV2Driver|PiAdapterV2DriverEnv|PiProviderCapabilitiesV2|CodexAdapterV2|CodexProviderCapabilitiesV2|ClaudeAdapterV2' -- apps packages ':!*.test.ts' ':!*.test.tsx' ':!**/testkit/**'; git grep -n -E 'ProviderAdapterV2|CodexAdapterV2' -- apps/server/src/loom/testkit

# 4. Named imports from @t3tools/provider-* that no longer resolve (script in scratch)
python3 .artifacts/pull20-measure/scratch/providers/pkgimports.py $T | sort

# 5. The #714 block that returns before #58583's branches
grep -n 'toolCallWriting\|toolcall_start\|toolcall_delta\|toolcall_end' $T/packages/provider-pi/src/server/adapter.ts

# 6. Human-typed messages in the last 7 days by thread kind (cockpit, read-only)
DB="file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro"
sqlite3 "$DB" "select coalesce(json_extract(t.payload_json,'\$.lineage.relationshipToParent'),'root') r, t.default_provider, count(*), count(distinct m.thread_id) from orchestration_v2_projection_messages m join orchestration_v2_projection_threads t using(thread_id) where m.role='user' and json_extract(m.payload_json,'\$.createdBy')='user' and json_extract(m.payload_json,'\$.creationSource') in ('web','mobile') and m.created_at > datetime('now','-7 days') group by 1,2;"

# 7. Context size at those root turns, and the week's recorded spend
sqlite3 "$DB" "with h as (select m.thread_id, m.created_at from orchestration_v2_projection_messages m join orchestration_v2_projection_threads t using(thread_id) where m.role='user' and json_extract(m.payload_json,'\$.createdBy')='user' and json_extract(m.payload_json,'\$.creationSource') in ('web','mobile') and json_extract(t.payload_json,'\$.lineage.relationshipToParent') is null and t.default_provider='pi' and m.created_at > datetime('now','-7 days')), u as (select (select json_extract(p.payload_json,'\$.tokenUsage.usedTokens') from orchestration_v2_projection_provider_turns p where p.thread_id=h.thread_id and p.started_at >= h.created_at order by p.started_at limit 1) used from h) select count(*), count(used), avg(used), (select used from u where used is not null order by used limit 1 offset (select count(used)/2 from u)) median, max(used) from u;"
sqlite3 "$DB" "select json_extract(r.payload_json,'\$.modelSelection.model') model, count(*) from orchestration_v2_projection_messages m join orchestration_v2_projection_threads t using(thread_id) join orchestration_v2_projection_runs r on r.run_id=m.run_id where m.role='user' and json_extract(m.payload_json,'\$.createdBy')='user' and json_extract(m.payload_json,'\$.creationSource') in ('web','mobile') and json_extract(t.payload_json,'\$.lineage.relationshipToParent') is null and t.default_provider='pi' and m.created_at > datetime('now','-7 days') group by 1 order by 2 desc;"
sqlite3 "$DB" "select count(*), sum(cost_usd) from loom_usage_ledger where created_at > datetime('now','-7 days');"

# 8. Usage-limit failures and upstream continuations, 30 days
sqlite3 "$DB" "select count(*), count(distinct thread_id), sum(json_extract(payload_json,'\$.failure.resetAt') is null) from orchestration_v2_projection_turn_items where type='error' and json_extract(payload_json,'\$.failure.class')='usage_limit' and updated_at > datetime('now','-30 days');"
sqlite3 "$DB" "select count(*) from orchestration_v2_projection_runs where json_extract(payload_json,'\$.usageLimitContinuationOfRunId') is not null and json_extract(payload_json,'\$.requestedAt') > datetime('now','-30 days');"

# 9. Settings the cockpit does not set (prints key names and values only, no secrets)
python3 -c "import json;d=json.load(open('$HOME/.t3/cockpit/userdata/settings.json'));[print(k, d.get(k,'<absent>')) for k in ['promptSuggestionsEnabled','autoUpdateProviders','enableProviderUpdateChecks','backgroundCompactionEnabled','sourceControlHosts']]"

# 10. The cockpit's pi version advisory
python3 -c "import json;d=json.load(open('$HOME/.t3/cockpit/caches/pi.json'));print(json.dumps(d.get('versionAdvisory') or d.get('snapshot',{}).get('versionAdvisory')))"

# 11. pi-ai prices for the models in use
d=$(readlink -f apps/server/node_modules/@earendil-works/pi-ai); python3 -c "import json;d=json.load(open('$d/dist/providers/data/anthropic.json'))['anthropic-messages'];[print(k,m.get('cost')) for k,m in d.items() if k in ('chat:claude-opus-5-5','chat:claude-fable-5-2')]"

# 12. The #727 cut in this zone's files
git diff origin/main...origin/t3/audit-loom-test-value -- apps/server/src/usage/UsageLimitSources.test.ts apps/server/src/usage/cliproxyApi.test.ts apps/server/src/provider/ProviderRegistry.test.ts | grep -E '^-\s*it(\.effect)?(\.each)?\(' 
```

### tools

```sh
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
# 1. README tool sweep (three > lines, no < line)
tools() { git grep -o 'Tool\.make([^,]*' "$1" -- apps/server/src/mcp/toolkits ':!*.test.ts' | cut -d: -f2-; }
diff <(tools $B) <(tools $U) | grep '^[<>]'
# 2. quoted Tool.make names, apps and packages (99, 102)
for r in $B $U; do git grep -h -o -E 'Tool\.make\("[a-z_0-9]+"' $r -- apps packages ':!*.test.ts' ':!*.test.tsx' | sort | wc -l; done
# 3. toolkit directories (18, 19)
for r in $B $U; do git ls-tree --name-only $r apps/server/src/mcp/toolkits/ | wc -l; done
# 4. the flag and the registration
git show $U:packages/shared/src/FeatureFlags.ts | grep -n home_widgets
git grep -n "layerHomeWidgetToolkit\|homeWidgets }" $U -- apps/server/src/mcp/McpHttpServer.ts
# 5. the cockpit does not set the flag (0, 0)
grep -c T3CODE_FEATURE_FLAGS ~/.config/systemd/user/loom-cockpit.service ~/.config/loom-cockpit.env
# 6. tool description and schema diffs
git diff $B $U -- 'apps/server/src/mcp/toolkits/*/tools.ts'
git diff $B $U -- packages/contracts/src/orchestratorMcp.ts packages/contracts/src/scheduledTask.ts | grep -E '^[-+]' | grep -i description
# 7. evals that reach the changed tools
for t in write_pull_request_guides read_pull_request_guide schedule_task list_scheduled_tasks delete_scheduled_task sendMode; do echo "$t: $(git grep -l "$t" $U -- evals | cut -c42- | tr '\n' ' ')"; done
# 8. send mode default and migrations
git show 4466d167b62 -- apps/server/src/scheduledTasks/ScheduledTaskService.ts | grep -n 'mode: "queue"\|boundMode'
for f in 144_ScheduledTaskSendMode 148_HomeWidgets 149_HomeWidgetInlineWorkOutput 151_WebhookTaskDueIndex; do git show $U:apps/server/src/persistence/Migrations/$f.ts; done
# 9. cockpit scheduled tasks and migration 149's reach (read-only)
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select task_id, enabled, json_extract(schedule_json,'\$.type'), thread_id is not null, thread_mode from scheduled_tasks"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*) from orchestration_v2_projection_turn_items where thread_id in (select thread_id from orchestration_v2_projection_threads where updated_at >= '2026-12-15') and updated_at >= '2026-12-15' and type='dynamic_tool' and inline_work_output=0 and payload_json like '%\"toolName\":\"%t3_widget_set\"%';"
# 10. cockpit settings keys
python3 -c "import json;d=json.load(open('$HOME/.t3/cockpit/userdata/settings.json'));print({k: k in d for k in ['agentFeedback','mcpServers','mcpGatewayEnabled','disabledAgentMcpServers','promptSuggestionsEnabled']})"
# 11. pi feedback text and runtime instructions
git grep -n "buildRuntimeInstructions\|AGENT_FEEDBACK" $U -- packages/provider-pi apps/server/src ':!*.test.ts'
# 12. Loom-only files unchanged in the trial
cd $T && for f in apps/server/src/mcp/toolkits/workstream/{registration,authorisation,families,families.test,defs}.ts apps/server/src/loom/prompt/sessionComposerLive.ts; do git diff --quiet origin/main -- $f && echo "same $f"; done; cd -
# 13. #720 branch files touched by this pull (only docs/user/tools.md)
git diff --stat $B $U -- packages/provider-pi/src/server/mcpInjection.ts packages/provider-core/src/server/mcpSession.ts docs/user/tools.md
# 14. withheld names in this thread's pi env (72 [] today; 75 and three widget names after the merge, researcher role)
python3 -c "import os,json; n=json.loads(os.environ['T3_LOOM_HIDDEN_TOOLS']); print(len(n), [x for x in n if 'widget' in x])"
```

### platform

```bash
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
P="python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T"
$P apps/server/src/persistence/Sqlite.ts 40   # and every other B.5 path
(cd $T && cmp apps/server/src/persistence/Migrations.ts <(git show $U:apps/server/src/persistence/Migrations.ts) && echo MIGRATIONS_IDENTICAL)
(cd $T && git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/server/src/persistence/Sqlite.ts apps/server/src/persistence/Migrations.ts)
(cd $T && git show f307d7f1332 -- apps/server/src/persistence/Sqlite.ts)
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select max(migration_id) from effect_sql_migrations; select max(migration_id) from loom_sql_migrations;"   # 137, 1077
(cd $T && grep -n 'BUILD_MIGRATION_HEAD || (yield\* hasPendingLoomMigrations())' apps/server/src/persistence/Sqlite.ts)
(cd $T && grep -n 'refuseForeignHomeSideEffect("GitVcsDriver.saveIndexRefresh"' apps/server/src/vcs/GitVcsDriverCore.ts)
(cd $T && grep -n 'filterLoomPrivateRefs(' apps/server/src/vcs/GitVcsDriverCore.ts)
(cd $T && for f in apps/server/src/vcs/GitVcsDriver.ts apps/server/src/git/GitManager.ts apps/server/src/git/GitWorkflowService.ts apps/server/src/vcs/VcsDriver.ts apps/server/src/checkpointing/CheckpointStore.ts; do echo "== $f"; diff <(git show $B:$f | grep -oE '^\s+readonly [a-zA-Z]+:' | sort -u) <(git show $U:$f | grep -oE '^\s+readonly [a-zA-Z]+:' | sort -u); done)
(cd $T && git diff $B $U -- packages/shared/src/keybindings.ts | grep '^[-+]' | grep -v '^+++\|^---')
(cd $T && git diff $B origin/main -- packages/shared/src/keybindings.ts packages/contracts/src/keybindings.ts | grep '^[-+]')
cat ~/.t3/cockpit/userdata/keybindings-migrations
(cd $T && python3 - <<'EOF'
import json,re
src=open('packages/shared/src/keybindings.ts').read()
start=src.index('export const DEFAULT_KEYBINDINGS'); end=src.index('];',start)
cmds=set(re.findall(r'command: "([^"]+)"',src[start:end]))
carl=json.load(open('/home/Carl/.t3/cockpit/userdata/keybindings.json'))
print(len(carl), sorted(cmds-set(r['command'] for r in carl)))
EOF
)
git diff --shortstat origin/main...origin/t3/audit-loom-test-value -- apps/server/src/vcs/VcsStatusBroadcaster.test.ts   # and the other #727 files
git diff origin/main...origin/t3/audit-loom-test-value -- apps/server/src/keybindings.test.ts | grep -E '^[-+]\s*(it(\.effect)?\(|describe\()'
git diff --name-only origin/main...origin/t3/trace-file-retention-fix   # and t3/thread-delete-full-reach, t3/restore-usage-poller-start, t3/retarget-testing-doc-telemetry, t3/prune-upstream-covered-carries
gh issue view 607 --repo QuinRiva/loom; gh issue view 612 --repo QuinRiva/loom --comments; gh issue view 721 --repo QuinRiva/loom
gh issue view 598 --repo QuinRiva/loom --json state,title; gh pr view 670 --repo QuinRiva/loom --json state,title,mergedAt
cat /proc/pressure/memory /proc/pressure/cpu /proc/pressure/io; nproc; free -g; uptime; df -h /
(cd $T && git show eab4a27cb23 --stat; git show eab4a27cb23 -- apps/server packages/contracts packages/client-runtime/src/state/peerLinks.ts)
python3 .artifacts/pull20-measure/scratch/platform/near.py 6 <silently merged paths>   # upstream hunks within N lines of a loom line
```

### deploy

```bash
# ledgers, sizes, counts (live file, read-only)
DB="file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro"
sqlite3 "$DB" "SELECT MAX(migration_id), COUNT(*) FROM effect_sql_migrations; SELECT MAX(migration_id), COUNT(*) FROM loom_sql_migrations; PRAGMA page_size; PRAGMA page_count; PRAGMA freelist_count"
sqlite3 "$DB" "SELECT name, SUM(pgsize)/1048576.0 AS mb FROM dbstat GROUP BY name ORDER BY mb DESC LIMIT 60"   # 93 s cold
sqlite3 "$DB" "SELECT 'turn_items',count(*) FROM orchestration_v2_projection_turn_items UNION ALL SELECT 'messages',count(*) FROM orchestration_v2_projection_messages UNION ALL SELECT 'runs',count(*) FROM orchestration_v2_projection_runs UNION ALL SELECT 'threads',count(*) FROM orchestration_v2_projection_threads UNION ALL SELECT 'events',count(*) FROM orchestration_events"
sqlite3 "$DB" "SELECT cid,name FROM pragma_table_info('orchestration_v2_projection_turn_items')"   # inline_work_output after payload_json
sqlite3 "$DB" "SELECT sql FROM sqlite_master WHERE name='loom_ts_messages_au'"
# read-only replay of 139/149/153/161/163/165/168 (twice: cold then warm)
node .artifacts/pull20-measure/scratch/deploy/replay.mjs
# 1078's match count
sqlite3 "$DB" "SELECT count(*) FROM loom_thread_workstream WHERE instr(attention, '\"needs_guidance\"') > 0 AND EXISTS (SELECT 1 FROM loom_thread_history h WHERE h.event_id = json_extract(loom_thread_workstream.attention_episodes, '\$.needs_guidance') AND h.command_id LIKE 'server:workstream-wake-deferred:%')"
# INDEXED BY names vs the cockpit plus 138..173's new indexes (prints nothing)
U=a2c6aa2394b46c8830c8734fe9123af3617a30bf; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
git grep -h -o "INDEXED BY [a-z_0-9]*" $U -- apps packages | sed 's/.*INDEXED BY //' | sort -u > idx_u.txt
grep -rhoE "INDEXED BY [a-z_0-9]+" $T/apps $T/packages --include=*.ts | sed 's/.*INDEXED BY //' | sort -u > idx_t.txt
sqlite3 "$DB" "SELECT name FROM sqlite_master WHERE type='index'" | sort > idx_cockpit.txt
for f in $(git ls-tree --name-only $U apps/server/src/persistence/Migrations/ | grep -E '/1(3[8-9]|[4-6][0-9]|7[0-3])_' | grep -v test); do git show $U:$f; done | grep -oE "CREATE INDEX (IF NOT EXISTS )?[a-z_0-9]+" | awk '{print $NF}' | sort -u > idx_new.txt
cat idx_t.txt idx_u.txt | sort -u | comm -23 - <(sort -u idx_cockpit.txt idx_new.txt)
comm -12 idx_new.txt idx_cockpit.txt   # only orchestration_v2_projection_threads_active_shell_idx (138 drops it first)
# migration files identical to upstream in the trial (prints "identical", no "diff" lines)
cd $T; git show $U:apps/server/src/persistence/Migrations.ts | cmp - apps/server/src/persistence/Migrations.ts && echo identical
for n in $(seq 138 173); do f=$(ls apps/server/src/persistence/Migrations/ | grep "^${n}_" | grep -v test); git show $U:apps/server/src/persistence/Migrations/$f | cmp -s - apps/server/src/persistence/Migrations/$f || echo "diff $f"; done
# authorship and edits of each new migration; 134's edit
B=349fb6fb16e912613cc789b375b16a283e10d3db
git log --format='%h %ad %s' --date=short $B..$U -- apps/server/src/persistence/Migrations/134_RefreshLinkLabelSearchText.ts apps/server/src/persistence/Migrations/139_TurnItemFoldPlanningIndexes.ts apps/server/src/persistence/Migrations/149_HomeWidgetInlineWorkOutput.ts
git diff $B $U -- apps/server/src/persistence/Migrations/134_RefreshLinkLabelSearchText.ts
# old release's refusal of unknown migrations
git show 8124321d47a:apps/server/src/persistence/Migrations.ts | grep -n "does not support database migration"
for r in 881948a 349fb6fb16 239de67; do echo "$r: $(git show $r:apps/server/src/persistence/Migrations.ts | grep -c 'does not support database migration')"; done
# launcher
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/server/src/serviceLauncher.ts apps/server/src/cloud/selfUpdate.ts apps/server/src/cloud/pinnedRuntime.ts apps/server/src/cloud/serviceProtocol.ts apps/server/src/cloud/serviceLauncherClient.ts apps/server/src/cloud/servicePreflight.ts
git diff $B $U -- apps/server/src/cloud/serviceProtocol.ts apps/server/src/cloud/selfUpdate.ts apps/server/src/cloud/pinnedRuntime.ts
git grep -n "LATEST_DEADLINE_BREAKING_MIGRATION_ID\|waitsForMigrations\|type: \"migrating\"" $U -- apps packages
for n in decodeServiceLauncherChildMessage decodeServiceLauncherContext decodeServiceLauncherParentMessage SERVICE_LAUNCHER_CONTEXT_ENV ServiceUpdateRecord parseServiceState SERVICE_LAUNCHER_PROTOCOL SERVICE_STATE_FILE resolveServiceLauncherMode prunePinnedRuntimes; do echo "$n $(git grep -c "export .*\b$n\b" $U -- apps/server/src/cloud apps/server/src/serviceLauncher.ts | wc -l)"; done
P=$(systemctl --user show -p MainPID --value loom-cockpit); ps -o lstart= -p $P; tr '\0' ' ' </proc/$P/cmdline
systemctl --user cat loom-cockpit | grep -i "env\|tmp\|Exec"
loom-deploy status
journalctl --user -u loom-cockpit --since "2026-12-15 20:49" --until "2026-12-15 20:51" --no-pager | grep -iE "handing|server started|Listening|Upgrading|Running database|Migrations ran"
journalctl --user -u loom-cockpit --since "2026-12-17 23:00" --until "2026-12-17 23:05" --no-pager | grep -iE "handing|server started|Listening"
df -h / /mnt/fast /dev/shm; free -g
# rides along
git log --first-parent --format='%h %ad %s' --date=short 8124321d47a..origin/main
for m in 166a500408f d6adeae7e5e b25b6ad214c 734d9f9824b c8eebc68084 afeeac241a2; do git diff --stat $m^1 $m | tail -15; done
# keybindings (Carl's file has 110 rules; prints the escape rule and the two Shift+bracket rules)
git diff $B $U -- packages/shared/src/keybindings.ts | grep "^[-+]" | grep -i "key:\|command"
python3 -c "import json;d=json.load(open('$HOME/.t3/cockpit/userdata/keybindings.json'));print(len(d));[print(r) for r in d if r['command'] in ('composer.decreaseEffort','composer.increaseEffort','thread.next','thread.previous','thread.recent.next','thread.recent.previous','thread.stop') or 'tab' in r['key']]"
# open PRs' files
for b in t3/thread-delete-full-reach t3/restore-usage-poller-start t3/audit-loom-test-value; do git diff --name-only origin/main...origin/$b | grep -E "Migrations/|LoomMigrations|loom/deploy|Sqlite.ts"; done
```

---

### webchat

```bash
# 1. Every loom line of origin/main's version is present in the trial file (A.6-1)
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
for f in $(python3 -c "import json;print(' '.join(json.load(open('../t3-42fbcd96-8790e70c2a81d0da/.artifacts/pull20-measure/assign/assignment.json'))['b06']))"); do python3 - "$f" <<'EOF'
import sys,subprocess
f=sys.argv[1]
head=subprocess.run(['git','show','afeeac241a2:'+f],capture_output=True,text=True).stdout.splitlines()
ts=set(l.strip() for l in open(f).read().splitlines())
miss=[l.strip() for l in head if 'loom' in l and l.strip() not in ts]
print(f,'HEAD loom',sum('loom' in l for l in head),'missing',len(miss))
EOF
done

# 2. Both sides of each hunk
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial apps/web/src/composer-logic.ts 100

# 3. Upstream commits behind a hunk line
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
git log --first-parent --format='%h %s' 349fb6fb16..a2c6aa2394 -S"type ComposerTriggerKind," -- apps/web/src/composer-logic.ts

# 4. lostdecls names: where they are now
git grep -n "environmentContextRecord\|useAcknowledgeThreadWoke" a2c6aa2394 -- apps packages | head
grep -rn "useAcknowledgeThreadWoke" apps packages --include=*.ts --include=*.tsx | head

# 5. No new caller of a side-open path in upstream's added web lines (A.6-5)
git diff 349fb6fb16 a2c6aa2394 -- apps/web/src ':!*.test.*' | grep '^+' | grep -n 'openSideThread\|openLinkedThreadRead'

# 6. Region-owned keys: upstream's mechanism and its age
grep -n "function isKeyClaimedInPath" -A10 apps/web/src/components/chat/composerFocusRedirect.ts
git log --format='%h %ad %s' --date=short -S"isKeyClaimedInPath" a2c6aa2394 -- apps/web/src/components/chat/composerFocusRedirect.ts | tail -1
git log --format='%h %ad %s' --date=short -S"data-loom-keys" afeeac241a2 -- apps/web/src | tail -1

# 7. The composer wrapper against upstream's detector (A.6-7). The trial's packages/shared/package.json
#    is mid-conflict, so the detector is copied to scratch with its two imports stubbed.
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
S=$PWD/.artifacts/pull20-measure/scratch/webchat
git show a2c6aa2394:packages/shared/src/composerTrigger.ts > $S/composerTrigger.ts
git show a2c6aa2394:packages/shared/src/markdownLinks.ts | sed -n 1277p > $S/markdownLinks.ts
echo 'export const parseMarkdownFileLink = (_: string) => null;' >> $S/markdownLinks.ts
echo 'export const trimMessageText = (s: string) => s.trim();' > $S/model.ts
echo '{"type":"module"}' > $S/package.json
cd $S && node wrap.test.mts   # wrap.test.mts holds the B.6 wrapper and the inputs listed in §2.1

# 8. Re-home of the wheel forwarder, dry run into scratch
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
git show 349fb6fb16:apps/web/src/components/chat/timelineMinimapWheel.ts | sed 's#from "./timelineScrollTarget"#from "~/components/chat/timelineScrollTarget"#' | head -3

# 9. Keybinding defaults changed this week
git diff 349fb6fb16 a2c6aa2394 -- packages/shared/src/keybindings.ts | grep '^[-+]'
grep -n -i -B1 -A2 "enter\|thread.stop" ~/.t3/cockpit/userdata/keybindings.json | head -40

# 10. Open PRs touching this zone
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
for b in t3/audit-loom-test-value t3/file-browser-direct-download t3/mermaid-mdx-fence-render t3/sidebar-row-subthread-goal-items; do echo "== $b"; git diff --name-only origin/main...origin/$b | grep -E "apps/web/src/(components/(ChatMarkdown|ChatView|chat/)|composer|lib/composerContext|loom/)"; done

# 11. Moves behind the broken Loom-only imports
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
grep -n "export function formatRelativeTimeLabel" -A4 packages/client-runtime/src/relativeTime.ts
grep -n "export function useQuietThreadShells" apps/web/src/state/entities.ts
ls apps/server/src/orchestration-v2/Adapters/ClaudeAdapter.ts
```

### panels

```sh
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T apps/web/src/components/diffs/AnnotatableCodeView.tsx 60
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/web/src/components/DiffPanel.tsx
git log --first-parent --diff-filter=D --format='%h %s' $B..$U -- apps/web/src/terminal-links.ts
git show -M --name-status --format= da1c492a3c9 | grep -i terminal-link
git diff $B origin/main -- apps/web/src/terminal-links.ts apps/web/src/components/diffs/AnnotatableCodeView.tsx apps/web/src/components/files/FileMarkdownPreview.tsx
git diff $B $U -- apps/web/src/components/diffs/AnnotatableCodeView.tsx apps/web/src/rightPanelStore.ts apps/web/src/components/files/FileBrowserPanel.tsx
git show $U:packages/terminal-ghostty/src/links.ts | grep -n 'URL_PATTERN =\|FILE_PATH_PATTERN =\|function trimClosingDelimiters'
git show $U:apps/web/package.json | grep -n terminal-ghostty
(cd $T && for s in 1 2 3; do git show :$s:apps/web/src/rightPanelStore.ts | grep -n 'STORAGE_VERSION ='; done)
(cd $T && git show :3:apps/web/src/components/files/FileMarkdownPreview.tsx | grep -c -i loom)   # 0
(cd $T && git grep -n documentBaseDir -- apps/web/src)
grep -c '@container/diff-refs' $T/apps/web/src/components/DiffPanel.tsx   # 0
.artifacts/pull20-measure/scratch/panels/loomcheck.sh $(cat .artifacts/pull20-measure/scratch/panels/silent-files.txt)   # prints nothing
python3 .artifacts/pull20-measure/scratch/panels/dupimports.py $(grep -E '\.(ts|tsx)$' .artifacts/pull20-measure/both-modified-automerged.txt)
git grep -n 'comparePullRequestsByRecency\|isReservedThemeId' $U -- apps packages
git show 259b0c0f769 -- apps/web/src/components/ChatView.tsx apps/web/src/components/chat/ChatRightPanel.tsx packages/contracts/src/settings.ts
git show 2becd985706 -- apps/web/src/components/chat/threadDetailsItems.ts docs/user/source-control.md
git show 56c4cb9403f -- apps/server/src/terminal/Manager.ts docs/user/terminal.md
git show --name-status --format= 2a770ded18f -- . ':!.repos'
git show b61591cda42 -- apps/server/src/orchestration-v2/pullRequestWatch.ts
git show 666a16d6bcb -- apps/web/src/timestampFormat.ts apps/web/src/components/DiffPanel.tsx
git show $U:packages/client-runtime/src/relativeTime.ts | sed -n 94,102p
git grep -n 'initializeI18n' $U -- apps/web/src
git diff --stat origin/main...origin/t3/audit-loom-test-value -- apps/web/src/components/preview/PreviewView.browser.test.tsx apps/web/src/rightPanelStore.test.ts apps/web/src/components/DiffPanel.browser.test.tsx
git diff --name-only origin/main...origin/t3/file-browser-direct-download
gh issue view 607 --repo QuinRiva/loom --comments
```

`loomcheck.sh` prints every line of `origin/main`'s copy of a file that contains `loom` and is missing (trimmed) from the trial file; `dupimports.py` lists a name imported twice in one file of the trial (its `driver.test.ts` hits are template strings, false positives).

### sidebar

```sh
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T apps/web/src/components/Sidebar.tsx 30
python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T apps/web/src/components/sidebar/SidebarThreadRow.tsx 70
for f in <the 12 zone paths>; do git log --first-parent --format='%h %ad %s' --date=short $B..$U -- $f; done
git show 07d005265ed -- apps/web/src/components/Sidebar.tsx            # #58774
git show 16abd434201 -- apps/web/src/state/threadWorkspace.ts apps/web/src/components/chat/ThreadWorkspaceDialog.tsx apps/web/src/hooks/useThreadActionMenu.ts   # #59996
git grep -n 'resolveSidebarThreadStatus\|ThreadTopStatusLabel\|resolveThreadStatusPresentation\|TopStatusIcon' $U -- apps/web/src
git grep -n -B2 -A14 'threadCanChangeProject' $U -- packages/client-runtime/src/state/peerLinks.ts
git show $U:apps/web/src/hooks/useSidebarProjectGroups.ts                # #57149
git show $U:packages/client-runtime/src/threadRowLayout.ts | sed -n 23,90p
git show $U:packages/shared/src/sidebarRowLayout.ts | head -60
git diff origin/main...origin/t3/sidebar-row-subthread-goal-items -- apps/web/src/components/sidebar/SidebarThreadRow.tsx packages/client-runtime/src/threadRowLayout.ts apps/web/src/components/settings/SidebarRowLayoutRow.tsx
git log --format='%h %ad %s' --date=short -S useAcknowledgeThreadWoke $B..$U -- apps/web/src
git log --format='%h %ad %s' --date=short -S useThreadShells $B..$U -- apps/web/src/state/entities.ts
git show 666a16d6bcb --stat; git show $U:packages/client-runtime/src/relativeTime.ts | sed -n 90,104p
git show $U:apps/web/src/i18n/messages.ts | grep -n export
git diff $B $U -- packages/contracts/src/settings.ts | grep -E '^\+  [a-zA-Z]+: '
python3 .artifacts/pull20-measure/scratch/sidebar/loomlines.py
# in $T:
rg -n 'threadSearchResultKeys|setActiveSearchResultIndex|moveSearchHighlight|threadSearchResults\b' apps/web/src/components/Sidebar.tsx | wc -l   # 15 before resolution, 0 after
rg -n useAcknowledgeThreadWoke apps packages                     # empty
rg -n 'useThreadShells\b' apps/web/src
rg -n 'from "[^"]*timestampFormat"' apps/web/src/loom | rg formatRelativeTimeLabel   # 4 before LI-2, 0 after
rg -n 'v2-row' apps/web/src                                       # only row hunk 6's Loom side
grep -n 'clearThreadSearch\b\|changeThreadSearch(' apps/web/src/components/Sidebar.tsx
grep -rn 'configuredHostedAppUrl\|shareOrigin()' apps/web/src --include=*.ts --include=*.tsx | grep -v test
grep -n 'loom' apps/web/src/components/settings/ArchivedThreadsPanel.tsx apps/web/src/components/settings/SettingsPanels.tsx apps/web/src/components/settings/settingsSearch.ts apps/web/src/components/settings/useAvailableSettingsSearchItems.ts
gh issue view 607 --repo QuinRiva/loom; gh issue view 719 --repo QuinRiva/loom
```

### packages

```
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
for f in packages/contracts/src/orchestrationV2.ts packages/contracts/src/settings.ts packages/client-runtime/src/connection/driver.ts packages/contracts/src/server.test.ts packages/client-runtime/src/state/assets.test.ts; do python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T $f 40; done
for f in packages/contracts/src/orchestrationV2.ts packages/contracts/src/settings.ts packages/client-runtime/src/connection/driver.ts packages/client-runtime/src/state/shell.ts packages/contracts/src/server.test.ts packages/client-runtime/src/state/assets.test.ts; do n=0; m=0; while IFS= read -r l; do n=$((n+1)); grep -qF -- "$(echo "$l" | sed 's/^[[:space:]]*//')" $T/$f || m=$((m+1)); done < <(git show origin/main:$f | grep -i 'loom'); echo "$f: $n loom-bearing lines, $m missing"; done
git diff $B origin/main -- packages/client-runtime/src/state/shell.ts
git show origin/main:packages/client-runtime/src/state/shell.ts | grep -ci loom        # 19
grep -ci loom $T/packages/client-runtime/src/state/environmentShells.ts                 # 0 in the trial; 19 after S1's edits
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- packages/client-runtime/src/state/shell.ts
git show --stat=200 --format='%h %s' -M da1c492a3c9 -- . ':!.repos'
git show --stat=200 --format='%h %s' -M 37a5312ce85 -- packages
git show --stat=200 --format='%h %s' 666a16d6bcb -- . ':!.repos'
git diff --stat $B origin/main -- $(awk -F'\t' '$1 ~ /^R/ && $3 ~ /^packages\/(contracts|shared|client-runtime)\// {print $2}' .artifacts/pull20-measure/upstream-namestatus.txt)   # empty: Loom edited no moved file
git diff $B $U -- packages/contracts/src/rpc.ts | grep '^[-+]'
git diff -U2 $B $U -- packages/contracts/src/orchestrationV2.ts
git diff $B $U -- packages/contracts/src/orchestrationV2ShellWire.ts | grep '^[-+]'
for f in server.ts settings.ts orchestrationV2.ts scheduledTask.ts environment.ts environmentHttp.ts provider.ts pullRequest.ts review.ts sourceControl.ts; do git diff $B $U -- packages/contracts/src/$f | grep '^-' | grep -v '^---'; done
git diff $B $U -- packages/contracts/src/settings.ts | grep -E '^[-+]  [a-zA-Z]+[:,]|^[-+]export const|^@@'
for k in hostRequestNotificationsEnabled notificationsOnlyWhenNeeded sharedPanelWidth openThreadsAtLastUserMessage sidebarRowLayoutSetAt sidebarThreadGroupTint broadcastMode autoUpdateProviders eagerMcpServers defaultSidebarRowLayout codexMcpToolApprovals INDEFINITE_SNOOZE_UNTIL; do echo "$k: $(git log --first-parent --reverse --format='%s' -S"$k" $B..$U -- packages/contracts/src/settings.ts | head -1)"; done
git grep -n 'ORCHESTRATION_PROTOCOL_VERSION_TEXT.*=' $B $U origin/main -- packages/contracts/src
(cd ~/loom-slack-bridge && readlink -f node_modules/@t3tools/contracts && grep -rnE 'from "@t3tools/contracts' --include=*.ts --exclude-dir=node_modules .)
for pkg in client-runtime shared; do comm -23 <(git show $B:packages/$pkg/package.json | python3 -c "import json,sys; print('\n'.join(json.load(sys.stdin)['exports']))" | sort) <(git show $U:packages/$pkg/package.json | python3 -c "import json,sys; print('\n'.join(json.load(sys.stdin)['exports']))" | sort); done   # empty
(cd $T && for n in ASSET_URL_MAX_IN_FLIGHT projectFaviconResource resolveAssetUrl releaseThreadOpen; do git grep -n "\b$n\b" -- apps packages; done)
(cd $T && git grep -n -E 'formatRelativeTimeLabel|\brelativeTime\b' -- apps/web/src apps/mobile/src | grep import | grep -v 'client-runtime/relative-time')
(cd $T && for f in $(git grep -l 'keybindingsConfigPath:' -- apps packages ':!*.md'); do r=$(grep -c remoteEditorSshHost $f); k=$(grep -c 'keybindingsConfigPath:' $f); [ "$r" -lt "$k" ] && echo "$(git status --short -- $f | cut -c1-2) $f"; done)
git diff origin/main...origin/t3/audit-loom-test-value -- packages/client-runtime/src/state/assets.test.ts packages/client-runtime/src/state/commandPermissions.test.ts packages/client-runtime/src/state/shell-sync.test.ts
git diff --name-only origin/main...origin/t3/sidebar-row-subthread-goal-items | grep '^packages/'
python3 -c "import json,os; d=json.load(open(os.path.expanduser('~/.t3/cockpit/userdata/settings.json'))); print('agentFeedback' in d)"   # False
```

### mobile

```bash
# zone, hunks and Loom-only breaks
O=.artifacts/pull20-measure; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
grep -n -A12 '### b10' $O/assign/partition.md
grep -n -i 'mobile\|desktop' $O/loom-only-imports.md $O/silent-overlap.md
for f in features/home/HomeScreen.tsx features/keyboard/CommandPalette.tsx features/threads/ThreadDetailScreen.tsx features/threads/ThreadFeed.tsx features/threads/ThreadNavigationSidebar.tsx features/threads/ThreadWorkspaceSheet.tsx features/threads/thread-list-items.tsx features/threads/threadList.ts lib/filePreview.test.ts; do python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T apps/mobile/src/$f 80; done
(cd $T && git status --short -- apps/mobile apps/desktop | grep -v '^[MA] ')
for f in ...; do git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/mobile/src/$f; done
git log --first-parent --follow --format='%h %ad %s' --date=short $B..$U -- apps/mobile/src/features/threads/thread-list-items.tsx
# stages
(cd $T && git show :1:<path>; git show :2:<path>; git show :3:<path>)
# old names outside markers
(cd $T && awk '/^<<<<<<< /{c=1} !c && /V2|v2-|v2[A-Z]|loom/ {print NR": "$0} /^>>>>>>> /{c=0}' apps/mobile/src/features/home/HomeScreen.tsx)
# duplicate declarations and imports in the merged files (Loom side kept, upstream side dropped)
(cd $T && grep -c 'const openMarkdownLink = (' apps/mobile/src/features/threads/ThreadFeed.tsx)   # 2
(cd $T && grep -n 'resolveThreadListRowStatus' apps/mobile/src/features/threads/thread-list-items.tsx)
git log --first-parent --format='%h %s' -S'useStableCallback(openMarkdownLink)' $B..$U -- apps/mobile/src/features/threads/ThreadFeed.tsx
# relativeTime
git show 666a16d6bcb -- apps/mobile/src/lib/time.ts apps/mobile/src/components/RelativeTime.tsx
git show $U:packages/client-runtime/src/relativeTime.ts
(cd $T && grep -rn 'relativeTime\b' apps/mobile/src --include=*.ts --include=*.tsx | grep -v test)
# status classification
git show $U:packages/client-runtime/src/state/threadStatus.ts | sed -n 1,140p
git grep -n -A14 'export function rowAttentionOf' origin/main -- packages/client-runtime/src/state/loom/rollup.ts
git grep -n 'needsUserAction' $U -- apps/server/src packages/contracts/src packages/client-runtime/src
# widgets, Nitro, workflows
for c in 6209a302bbe f74c4815887 c03c95b240e; do git show --name-only --format= $c | grep -v '^\.repos'; done
git show $U:packages/shared/src/FeatureFlags.ts | grep -n 'Config\.'
git show $U:apps/mobile-nitro/README.md | head -20
git show $U:.github/workflows/mobile-nitro-cd.yml | head -50
git diff $B $U -- .github/workflows/release.yml | grep '^[-+]' | grep -i 'nitro\|mobile'
git show $U:.github/workflows/mobile-eas-production.yml | grep -n 'apps/mobile\|working-directory'
git log --first-parent --format='%h' $B..$U -- apps/mobile-nitro | wc -l; git log --first-parent --format='%h' $B..$U -- apps/mobile | wc -l
# native
git diff $B $U -- apps/mobile/package.json apps/mobile/app.config.ts
git diff --stat $B $U -- apps/mobile/modules
git diff --name-status $B $U -- patches
grep -n -i 'expo\|react-native\|clerk' $O/pnpm-workspace-diff.txt
git grep -n 'ORCHESTRATION_PROTOCOL_VERSION\s*=' $U origin/main -- packages
git show $U:scripts/mobile-native-static-check.ts | grep -n 'swiftlint\|ktlint\|detekt'
# open PRs and issues
for b in t3/sidebar-row-subthread-goal-items t3/audit-loom-test-value; do git diff --name-only origin/main...origin/$b -- apps/mobile apps/desktop; done
gh issue view 721 --repo QuinRiva/loom; gh issue view 652 --repo QuinRiva/loom; gh issue view 613 --repo QuinRiva/loom
# desktop
git diff $B origin/main -- apps/desktop
# the leftover-name recipe (B.10), run in $T: prints 97 today, 0 after S1
grep -rnE 'ListV2|list-v2|"v2-|v2-search|v2ScopedProjectGroup|v2ListEmpty|v2ProjectTitleByProjectKey|relativeTime \} from "\.\./\.\./lib/time"' apps/mobile/src --include=*.ts --include=*.tsx | grep -vc '^[^:]*:[0-9]*:\(<<<<<<<\|>>>>>>>\)'
```

### overlap

```bash
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
O=.artifacts/pull20-measure; S=$O/scratch/overlap; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
python3 $S/near.py $O $T 6                       # Loom hunks near upstream changes, blame-attributed
node $S/fnranges.mjs $T $(grep -E '\.(ts|tsx)$' $O/both-modified-automerged.txt) > $S/fnranges.json
python3 $S/perfmeet.py                           # perf commits inside a Loom hunk's function
(cd $S && python3 dupes.py; python3 imports.py; python3 pipes.py; python3 bothadded.py; python3 orphans.py)
node docs/upstream-sync/pull7-tools/parsesweep.mjs $(grep -E '\.(ts|tsx|mts|mjs)$' $O/both-modified-automerged.txt | sed "s#^#$T/#")
node $S/oxcsweep.mjs $(grep -E '\.(ts|tsx|mts|mjs)$' $O/both-modified-automerged.txt | sed "s#^#$T/#")
node $S/oxcsweep.mjs $(cat $S/all-loom-touched.txt)
node $S/astdupes.mjs $(grep -E '\.(ts|tsx|mts|mjs)$' $O/both-modified-automerged.txt | sed "s#^#$T/#")
python3 $S/dupkeys.py $T apps/server/package.json evals/package.json packages/provider-pi/package.json third-party-licenses.config.json
python3 $S/lostdecls.py; python3 $S/lostimporters.py; python3 $S/nsimports.py; python3 $S/localorphans.py
git grep -n -w '<name>' a2c6aa2394 -- apps packages        # where a lost name went
git log --first-parent --format='%h %s' 349fb6fb16..a2c6aa2394 --grep='^perf' -- <file>
while IFS=$'\t' read n date state br title; do git diff --name-only origin/main...origin/$br -- . ':!.repos'; done < $O/open-prs.txt
gh pr view <n> --repo QuinRiva/loom --json headRefOid,changedFiles
python3 $S/gen20.py                               # the Appendix C tables (reads notes.json)
```

### rehome

```
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
git -c diff.renameLimit=30000 diff --name-status -M $B $U -- . ':!.repos' > .artifacts/pull20-measure/scratch/rehome/up-ns-M.txt
grep '^R' .artifacts/pull20-measure/scratch/rehome/up-ns-M.txt | grep -v 'testkit/fixtures/' | grep -v 'patches'
python3 .artifacts/pull20-measure/scratch/rehome/nsscan2.py > .artifacts/pull20-measure/scratch/rehome/nsscan2.tsv   # Loom imports vs $B/$U export lists, renames followed
python3 .artifacts/pull20-measure/scratch/rehome/anchors.py > .artifacts/pull20-measure/scratch/rehome/anchors.tsv   # loom-line anchors missing at $U
(cd $T && python3 /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da/.artifacts/pull20-measure/scratch/rehome/outside.py useThreadShells,formatRelativeTimeLabel,relativeTime,ThreadListV2ListItem,makePiAdapterV2)   # gone names outside conflict markers
git show 666a16d6bcb -- apps/web/src/timestampFormat.ts apps/mobile/src/lib/time.ts
git show $U:packages/client-runtime/src/relativeTime.ts | grep -n -A6 '^export'
git show c731ea32359 -- apps/web/src/state/entities.ts
git show 1de2f522e79 --stat; git show $U:apps/web/src/components/chat/timelineScrollTarget.ts | grep -n export
git show --stat --format=%s 048a7c04933; git show $U:packages/provider-pi/src/server/mcpExtensionSource.ts | sed -n 100,134p
git show $U:packages/provider-pi/src/server/mcpExtension.ts | grep -n '^import\|piMcpConfig\.'
git show HEAD:packages/client-runtime/src/state/shell.ts | grep -n loom
git show $U:apps/web/src/composer-logic.ts | grep -n 'composerTrigger'
git show $U:packages/terminal-ghostty/src/links.ts | grep -n 'URL_PATTERN = \|FILE_PATH_PATTERN = \|function trimClosingDelimiters'
git show $U:packages/provider-acp-registry/src/server/driver.ts | grep -n '^export'
git grep -n 'CodexProviderCapabilities' $U -- apps/server | head
git show $U:apps/server/src/ws.ts | grep -n 'WS_METHODS.projectsReadFile\]\|^export const layer[A-Za-z]*'
(cd $T && awk '/^<<<<<<<|^=======|^>>>>>>>/{print NR": "$0}' apps/web/src/components/CommandPaletteThreadItems.tsx)
git diff $B HEAD -- apps/web/src/components/CommandPaletteThreadItems.tsx | grep -n formatRelativeTimeLabel
git log --oneline --first-parent $B..$U -S'windowLimitsModel' -- packages/shared/src/usageLimits.ts
git diff --name-only $B HEAD -- packages/shared/src/htmlRender packages/shared/scripts 'apps/*/src/i18n/translations/*'
python3 -c "import json,os; d=json.load(open('oxlint-plugin-t3code/legacy-mock-soup-allowlist.loom.json')); print([p for p in d if not os.path.exists(p)])"   # in $T: [] (no allowlisted path moved)
# D.7 checklist rows 1 to 11 and 13, each run once as written in $T (counts recorded in D.7)
```

Scratch: `.artifacts/pull20-measure/scratch/rehome/` (`nsscan2.py`, `anchors.py`, `outside.py`, their `.tsv` outputs, `up-ns-M.txt`).

### rulings

```sh
# setup
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
O=.artifacts/pull20-measure
# classification and trial greps (every trial line in Appendix E)
python3 $O/scratch/rulings/cls.py <path>...
cat $O/scratch/rulings/spec{1,2,3,4}.txt > $O/scratch/rulings/all.txt
python3 $O/scratch/rulings/chk.py $O/scratch/rulings/all.txt > $O/scratch/rulings/all.out
grep '\[L@' $O/scratch/rulings/all.out
# pull 19 §8.2 bullet count: prints 133, of which 7 are the section's own header lists, so 126 rulings bullets
awk '/^### 8.2/{on=1} /^### 8.3/{on=0} on' docs/upstream-sync/44-cadence-pull-19-20261214/08-pre-rulings.md | grep -c '^- '
# Carl's rulings
grep -nE '^\| DL-37(8[5-9]|9[0-4])|^\| DL-381[0-8]' docs/upstream-sync/44-cadence-pull-19-20261214/decision-log.md
# Loom manifest lines kept (197 of 197)
B=349fb6fb16e912613cc789b375b16a283e10d3db
for f in $(git diff --name-only $B origin/main -- '*package.json' pnpm-workspace.yaml ':!.repos'); do git diff $B origin/main -- $f | grep '^+' | grep -v '^+++' | sed 's/^+//;s/^[[:space:]]*//;s/,$//' | while IFS= read -r s; do [ -n "$s" ] && { grep -qF -- "$s" $T/$f || echo "MISS $f: $s"; }; done; done
# upstream migrations and their triggers
grep -n 'CREATE TRIGGER' $T/apps/server/src/orchestration-v2/messageSearchIndex.ts
git diff 349fb6fb16 a2c6aa2394 -- apps/server/src/persistence/Migrations/134_RefreshLinkLabelSearchText.ts
# re-home evidence
grep -n 'omission\|loom: true' $T/packages/client-runtime/src/state/shell.ts $T/packages/client-runtime/src/state/environmentShells.ts
timeout 20 git grep -n 'sortSidebarV2ProjectGroups' a2c6aa2394 -- apps/web/src
grep -n 'untranslatedCopy' $T/vite.config.ts
grep -n 'HomeWidget' $T/apps/server/src/mcp/McpHttpServer.ts $T/apps/server/src/mcp/toolkits/workstream/families.ts
# allow list
git diff afeeac241a2^1 afeeac241a2 -- docs/upstream-sync/unmarkedsweep.allow
# Loom PRs since pull 19
git log --first-parent --format='%h %ad %s' --date=short 239de67bd3e..origin/main -- . ':!.repos'
# #727's reach
grep -E 'loom.test|loom.story|legacy-mock|IdAllocator|vite.config' $O/pr727-namestatus.txt
# phone app watch
for d in apps/mobile-nitro apps/mobile; do echo "$d $(git log --first-parent --format=%h 349fb6fb16..a2c6aa2394 -- $d | wc -l)"; done
# deploy build and t3#build
grep -n '"build"' -A8 ~/loom-releases/deploy.json; git show a2c6aa2394:apps/server/vite.config.ts | grep -n 'build: {' -A2
# emulator
ls /dev/kvm; which adb
```

`$T` paths in this section are read-only greps; every command above was run once as written from the S0 worktree root.

### carry

```bash
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
O=.artifacts/pull20-measure; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
for n in 607 612 613 635 636 652 719 720 721; do gh issue view $n --repo QuinRiva/loom --json title,body,comments,state --jq '"# \(.title)\n\(.body)\n" + ([.comments[] | "--- \(.createdAt)\n\(.body)"] | join("\n"))' > $O/scratch/carry/iss-$n.md; done
$O/scratch/carry/cls.sh <path>…        # where a path stands in the trial, following renames
git ls-tree --name-only origin/main infra/pi-patches/
git log --first-parent --format='%h %s' 239de67bd3e..origin/main
for m in cb7e11c40fc 915bf314ab6 8124321d47a d6adeae7e5e b25b6ad214c 734d9f9824b afeeac241a2; do git diff $m^1 $m -- . ':!.repos' ':!recaps' ':!explainers'; done
grep -n "loomHumanStopRaise\|dispatchThreadStop\b" $T/apps/server/src/orchestration-v2/Orchestrator.ts
grep -n "isPiCompactRefusal\|emitCompaction(turn, compaction, \"failed\"" $T/packages/provider-pi/src/server/adapter.ts
getent hosts localhost.; echo "exit $?"
grep -n "vp check\|typecheck" /home/Carl/pi-craft/plugins/pi-craft/skills/platform-update/SKILL.md
(cd $T && git show :3:AGENTS.md | grep -n "vi.mock")
git diff $B $U -- apps/server/src/preview/PreviewBrowser.ts | grep VERSION
git show $U:.github/workflows/mobile-eas-production.yml | grep -n "working-directory\|apps/mobile"
git show $U:.github/workflows/mobile-nitro-cd.yml | grep -n -i "nitrotrial"
ls /opt/android-sdk; ls ~/.android/avd; ls -la /dev/kvm; grep -c -E "vmx|svm" /proc/cpuinfo; command -v emulator adb
uptime -s; P=$(systemctl --user show -p MainPID --value loom-cockpit); ps -o lstart= -p $P; tr '\0' ' ' </proc/$P/cmdline
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "SELECT MAX(migration_id) FROM effect_sql_migrations; SELECT MAX(migration_id) FROM loom_sql_migrations;"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "SELECT thread_id, count(*), min(requested_at), max(completed_at) FROM orchestration_v2_projection_runs WHERE thread_id LIKE '%f76c69e9-788b-414d-b9b0-117a079863d8%' OR thread_id LIKE '%e9cad2c0-6400-4276-a562-441d4eefc366%' GROUP BY thread_id;"
git rev-parse --short=11 t3/pi-use-settings-mcp-servers; git ls-remote origin 'refs/heads/t3/pi-use*'
git diff --name-only $(git merge-base origin/main t3/pi-use-settings-mcp-servers) t3/pi-use-settings-mcp-servers -- . ':!.repos'
for n in 732 727 717 708 705 698 688 681 679 676 672 669 491 489 488 477 465 423; do gh pr view $n --repo QuinRiva/loom --json number,headRefName,headRefOid,updatedAt,mergeable; done
for b in <each PR branch>; do git diff --name-only origin/main...origin/$b -- . ':!.repos'; git rev-list --count $(git merge-base origin/main origin/$b)..origin/main; done
grep -n "toHaveLength(29)\|exactly the 29" apps/server/src/mcp/toolkits/workstream/registration.test.ts
grep -n "<<<<<<<" $T/apps/server/src/persistence/Sqlite.ts; python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/peek.py $T apps/server/src/persistence/Sqlite.ts 40
grep -n "rebuildThreadSearchIndex\|rebuildMessageSearch" $T/apps/server/src/persistence/DatabaseMaintenance.ts
grep -n "tab.previous\|terminal.previous" $T/packages/shared/src/keybindings.ts
grep -i -E "escape" $O/upstream-log.txt | grep -i -E "stop|turn|composer"
```

Consults (read-only): the emulator goal thread, the merge-list thread and the side-chat assessment thread; questions and answers quoted in §2.5, §8 and §2.7.

### featA

```sh
U=a2c6aa2394b46c8830c8734fe9123af3617a30bf; B=349fb6fb16e912613cc789b375b16a283e10d3db; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
git show 344aed3f47a -- packages/client-runtime/src/state/threadStatus.ts packages/client-runtime/src/state/threadExecution.ts apps/web/src/components/sidebar/SidebarThreadRow.tsx
git show $U:packages/client-runtime/src/state/threadStatus.ts
git grep -n 'needsUserAction' $U -- apps packages ':!*.test.*'
git grep -l 'pendingBackgroundTasks' $U -- apps/server/src/orchestration-v2/Adapters ':!*.test.*'
git show origin/main:packages/client-runtime/src/state/loom/rollup.ts
git show origin/main:apps/web/src/components/Sidebar.logic.loom.ts
grep -n -E 'loomAttention|^<<<<<<<|^>>>>>>>|"action"' $T/apps/web/src/components/sidebar/SidebarThreadRow.tsx
git grep -n -E 'resolveSidebarThreadStatus|ThreadTopStatusLabel' $U -- apps/web/src ':!*.test.*'
grep -n 'rowAttentionOf' $T/apps/web/src/components/Sidebar.tsx
grep -n -E 'rowAttentionOf|resolveThreadListV2' $T/apps/mobile/src/features/threads/threadList.ts
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select (parent_thread_id is null), attention, count(*) from loom_thread_workstream where attention<>'[]' and deleted_at is null and archived_at is null group by 1,2"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(distinct c.root_thread_id) from loom_thread_workstream c join orchestration_v2_projection_threads r on r.thread_id=c.root_thread_id where c.parent_thread_id is not null and c.deleted_at is null and c.archived_at is null and c.outcome is null and (c.attention like '%awaiting_acceptance%' or c.attention like '%needs_guidance%') and r.archived_at is null and coalesce(json_extract(r.payload_json,'\$.settledOverride'),'') <> 'settled'"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select json_extract(payload_json,'\$.providerInstanceId'), count(*) from orchestration_v2_projection_threads where deleted_at is null and json_extract(payload_json,'\$.updatedAt') > '2026-12-01' group by 1"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*) from orchestration_v2_projection_threads where json_extract(payload_json,'\$.group') is not null"
git show $U:packages/contracts/src/settings.ts | grep -n 'threadGroupsEnabled: Schema.Boolean'
git show $U:packages/shared/src/FeatureFlags.ts | grep -n 'home_widgets'
grep -c -i FEATURE_FLAGS ~/.config/loom-cockpit.env ~/.config/systemd/user/loom-cockpit.service || true
git show $U:apps/server/src/mcp/McpHttpServer.ts | grep -n -A6 'layerHomeWidgetToolkit ='
git show $U:docs/user/home-screen-widgets.md
git show e98af325044 -- apps/server/src/mcp/toolkits/theme/tools.ts docs/user/appearance.md
git show 704a041d1c2 -- packages/client-runtime/src/state/threadGroups.ts apps/mobile/src/features/threads/threadGroupActions.ts docs/user/thread-sidebar.md
sed -n 60,100p $T/apps/server/src/mcp/toolkits/workstream/families.test.ts
git diff --name-only origin/main...origin/t3/sidebar-row-subthread-goal-items
```

### featB

```sh
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
O=.artifacts/pull20-measure; B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
grep -i -E 'fork|side.?chat|sidechat' $O/upstream-log.txt
grep -i -E 'voice|dictat|speech|audio|record|transcri|whisper|microphone|read aloud|cohere|minimap' $O/upstream-log.txt
grep -i -E 'guest|invite' $O/upstream-log.txt
grep -E '#55091|#56328|#57213|#50877|#61216|#58229|#55829|#55152|#55742|#46872|#61647|#57681|#60929|#57906|#55968' $O/upstream-log.txt
git log --format='%h %ad %s' --date=short origin/main -- recaps/side-chat-vs-query
git show -s --format='%h %an %ad%n%B' cb7fe1b6638 cdc54b55886 b25b6ad214c
git grep -n -i 'thread_fork' origin/main -- apps packages
git show --stat aafbbc2b53d; git show aafbbc2b53d -- docs/user/composer.md packages/shared/src/composerTrigger.ts apps/web/src/components/chat/useComposerMenuItems.ts packages/client-runtime/src/state/composerDispatch.ts
grep -n -E 'command: "|id: "slash:|loom' $T/apps/web/src/components/chat/useComposerMenuItems.ts
grep -n -E 'forkAvailable|forkLatest|ForkLatest|isForkComposerCommand' $T/apps/web/src/components/chat/{ChatComposer,useComposerSend,useComposerMenuItems}.ts* $T/apps/web/src/components/ChatView.tsx
grep -rn -i -E '"[a-z.]*(fork|side)[a-z.]*"' $T/packages/contracts/src/keybindings.ts
git show 28218e1b04e -- docs/user/voice-input.md apps/web/src/speech/voiceConsent.ts apps/web/src/components/settings/VoiceSettingsPanel.tsx
grep -n -B3 -A12 'supportsAudioInput' $T/apps/web/src/components/chat/ChatComposer.tsx; grep -rn -i audio $T/packages/provider-pi/src --include=*.ts
for r in $B $U; do git grep -n -A2 'DEFAULT_SPEECH_MODEL_ID =' $r -- apps/server packages; done
git show $U:apps/server/src/speech/catalog.json | head -30
grep -n -B2 -A10 'DEFAULT_READ_ALOUD_SETTINGS' $T/packages/contracts/src/readAloud.ts
git show a45382b2800 -- apps/web/src/components/chat/minimapAudioSync.ts
tailscale serve status; ls ~/.t3/cockpit/userdata/speech
sed -n 300,380p $T/apps/server/src/cloud/selfUpdate.ts; sed -n 55,80p $T/apps/server/src/cloud/selfUpdate.ts
grep -n -B2 -A10 'resolveGithubToken =' $T/apps/server/src/cli/update.ts; grep -n 'CLI_RELEASE_REPOSITORY =' $T/packages/shared/src/cliRelease.ts
git show origin/main:apps/server/src/loom/deploy/LoomDeploy.ts | sed -n 170,270p
git grep -n -i -E 'packageJson.version|"version"|100\.' origin/main -- apps/server/src/loom/deploy/*.ts deploy
loom-deploy status
systemctl --user show loom-cockpit -p Environment | tr ' ' '\n' | grep -c -E '^(GH_TOKEN|GITHUB_TOKEN)='
systemctl --user show-environment | grep -c -E '^(GH_TOKEN|GITHUB_TOKEN)='
journalctl --user -u loom-cockpit --since "-2d" --no-pager | grep -c -E 'Server update ready to install|Could not stage a server update'
git show --stat 994926253ad d0a441939af 0502a07aa87
git diff $B $U -- docs/user/updating.md
git show d0a441939af -- apps/web/src/components/sidebar/useUpdateEverything.ts apps/web/src/components/sidebar/updateEverything.logic.ts
git show 0502a07aa87:apps/web/index.html | grep -n -B3 -A12 'const readMigrationProgress'
sed -n 1,123p $T/apps/server/src/provider/ProviderAutoUpdate.ts; cat $T/packages/provider-pi/src/server/maintenance.ts | head -60
git diff $B $U -- packages/contracts/src/settings.ts | grep -i -E '^\+.*(update|guest|broadcast|hostRequest)'
git show eab4a27cb23 -- apps/web/src/components/sidebar/SidebarHostPressureWarning.tsx packages/client-runtime/src/state/peerLinks.ts packages/contracts/src/orchestrationV2.ts
sed -n 30,175p $T/apps/web/src/components/sidebar/SidebarHostPressureWarning.tsx
sed -n 230,310p $T/apps/server/src/resourceTelemetry/HostResources.ts
grep -n -A15 'export const canMoveThreadsAtom' $T/apps/web/src/state/threadHandoff.ts
git grep -n -i -E 'workstream|loom' origin/main -- apps/server/src/peer/handoff
cat /proc/pressure/memory /proc/pressure/cpu /proc/pressure/io; free -g; df -h /
git show $U:apps/server/src/persistence/Migrations/152_GuestShareLookupIndex.ts
git grep -n 'guestSharingEnabled' $B -- packages/contracts/src
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*) from orchestration_v2_projection_threads where json_valid(payload_json) and json_extract(payload_json,'$.guestShare.id') is not null"   # 0
ls ~/.t3/cockpit/userdata/secrets | grep -v '^dpop-proof'
git show 53c57ea05bd -- packages/contracts/src/settings.ts apps/web/src/components/settings/LabsSettingsPanel.tsx
git show 8295a8a2392 -- docs/user/remote-access.md packages/contracts/src/settings.ts apps/web/src/components/settings/SettingsPanels.tsx
git show 292901010e0 -- apps/server/src/sourceControl/builtInDrivers.ts; sed -n 65,140p $T/packages/source-control-tanstack-source/src/server/TanStackSourceSourceControlProvider.ts; which src
git diff $B $U -- docs/user/secrets.md
sed -n 320,345p $T/apps/server/src/secrets/SecretRequests.ts; grep -rn -A12 'export const pastedSecretReference' $T/packages/client-runtime/src/secretRequest.ts
```

The settings keys were read with a small Python walk over `~/.t3/cockpit/userdata/settings.json` that prints only keys matching update, voice, share, link, guest and similar (values not reproduced here beyond the booleans quoted).

### sweep

```sh
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da
O=.artifacts/pull20-measure; B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
grep -cE '^\S+ \S+ (feat|revert)' $O/upstream-log.txt                       # 82
grep -E '^\S+ \S+ perf' $O/upstream-log.txt | awk 'NR%24==0' | cut -c38-200 # the 30-line perf sample
git log --first-parent --no-renames --numstat --format='@%h %s' $B..$U -- . ':!.repos' > $O/scratch/sweep/numstat.txt
git show --numstat --format= d38f7ac52a4                                     # the generated schemas
for s in 0bfb0baf933 70073fc4b02 63e468df078 da1c492a3c9 68e94006ff8; do git show --shortstat --format='%h %s' $s -- . ':!.repos'; done
git diff $B $U -- packages/contracts/src/settings.ts
for r in $B $U; do git show $r:apps/web/src/components/settings/LabsSettingsPanel.tsx | grep -nE 'searchableSetting\("|<[A-Z][A-Za-z]+Row'; done
git diff $B $U -- packages/shared/src/keybindings.ts | grep -E '^[-+]' | grep -E 'key|command'
git show 2becd985706 -- apps/web/src/components/chat/threadDetailsItems.ts
git show $U:packages/provider-pi/src/server/adapter.ts | sed -n 3510,3575p
git show $U:packages/provider-core/src/server/promptSuggestion.ts | sed -n 1,45p
git show origin/main:apps/server/src/mcp/toolkits/workstream/families.ts | sed -n 145,172p
git grep -n 'buildRuntimeInstructions\|agentFeedback' $U -- packages/provider-pi/src
git show $U:apps/server/src/mcp/McpHttpServer.ts | sed -n 1655,1662p
for n in 141_PendingHandoffIndex 143_IssueThreadIndex 145_SubagentResultTransferIndex 157_FreshContextRunIndex 159_LiveRunForkIndex 166_PendingMergeBackTransferIndex 167_RemoteDelegatedTaskIndex 170_TaskFolderBaseBranch 173_RemoteResultIndex; do git show $U:apps/server/src/persistence/Migrations/$n.ts; done
git log --oneline $B --grep='#53321\|#53322'                                # pull 19 merged them
grep -n 'loom\|notificationsOnlyWhenNeeded' /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial/apps/web/src/components/ThreadNotificationCoordinator.tsx
jq 'keys' ~/.t3/cockpit/userdata/settings.json
grep -nE 'ctrl\+shift\+[,.]|ctrl\+tab' ~/.t3/cockpit/userdata/keybindings.json   # no output
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*), sum(length(payload_json))/1e6 from orchestration_v2_projection_messages;"   # 181722|226.8
```
