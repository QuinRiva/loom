## Appendix A: reproduce the sizing

Run from this worktree's root unless a line says otherwise. `T` is the
mid-merge trial worktree (read-only), `O` the capture directory, `R` this
runbook's directory. Numbers after `#` are what S0 measured on 30 Nov 2026;
live counts drift. The research threads' scratch scripts are under
`.artifacts/pull17-measure/scratch/<key>/` (gitignored); every command that
produced a number the runbook uses is below.

```sh
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial
O=.artifacts/pull17-measure
R=docs/upstream-sync/42-cadence-pull-17-20261130
B=a09738fb435120d08707db0142ca55b3b7b5c7ec; U=46f558a487060d83b64b0415d1900e8199e7dfe2
export BASE=$B UP=$U                                          # read by tools/*.py

git fetch origin && git fetch upstream
git merge-base HEAD $U                                        # a09738fb435120d08707db0142ca55b3b7b5c7ec
git rev-list --count --first-parent $B..$U                    # 2067 (all first-parent)
git log -1 --format='%H %ci %s' $U                            # 46f558a487… 2026-11-29 21:20:04 -0800 fix(web): duplicating a theme … (#45856)
git describe --tags $U                                        # v0.1.14-nightly.20261130.5465-29-g46f558a487
git -c diff.renameLimit=30000 diff --shortstat $B $U -- . ':!.repos'   # 3288 files, +302331/−57011
git -c diff.renameLimit=30000 diff --name-status $B $U -- . ':!.repos' | cut -c1 | sort | uniq -c   # 593 A / 65 D / 2613 M / 17 R
python3 $R/tools/composition.py $O > $O/composition.md       # source 134,864 · tests 117,579 · catalogues 31,963 · config 7,537 · docs +4,279/−15,550 · lockfile 2,374 · generated 2,346 · fixtures 1,389
git log --first-parent --format='%h %ad %s' --date=short $B..$U > $O/upstream-log.txt

# The trial merge (the orchestrator ran it; S0 only read it). A scratch worktree on a detached origin/main:
#   git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff $U
(cd $T && git rev-parse HEAD MERGE_HEAD)                      # 6e259b0826… 46f558a487…
(cd $T && git diff --name-only --diff-filter=U | wc -l)       # 108
(cd $T && git status --porcelain | grep -E '^(UD|DU|AA|UA|AU|DD)')   # the 3 UD docs

# Captures against the mid-merge worktree (pull 9's tools write into $O; cwd = $T, $O absolute):
(cd $T && A=$OLDPWD/$O && P=$OLDPWD/docs/upstream-sync/pull9-tools \
  && git rev-parse HEAD > $A/ours.txt && echo $U > $A/theirs.txt && git merge-base HEAD $U > $A/base.txt \
  && git -c diff.renameLimit=30000 diff --name-status $B $U > $A/upstream-namestatus.txt \
  && git -c diff.renameLimit=30000 diff --name-status $B HEAD > $A/loom-namestatus.txt \
  && git status --porcelain=v2 > $A/status-v2.txt && git ls-files -u > $A/ls-files-u.txt \
  && python3 $P/classify.py $A && python3 $P/automerged.py $A && python3 $P/dangling.py $A && python3 $P/zones.py $A > $A/zones.md)
#   -> conflicted 108; both-modified automerged 229; lost-ours 3 files (all upstream's own names, Appendix D); dangling 6 files / 18 specifiers (fixtures' strings and one real: cliproxyApi.ts -> antigravityUsageLimits.ts)
python3 $R/tools/hunks.py $T $O                               # 108 files, 228 hunks: 214 c / 10 o / 2 A / 2 B -> $O/hunks.json, hunks.md
python3 $R/tools/peek.py $T <path> 40                         # both sides of each hunk of one file
python3 - <<'PY'                                              # non-lockfile hunks with a side >= 20 lines: 53
import json;h=json.load(open('.artifacts/pull17-measure/hunks.json'))
print(sum(1 for p,hs in h.items() if p!='pnpm-lock.yaml' for x in hs if max(x['ours'],x['theirs'])>=20))
PY
python3 $O/assign/zones.py                                    # the zone partition: 108 paths, each in exactly one of b01..b09 -> $O/assign/assignment.json
python3 $R/tools/overlap.py $O $T                             # 229 files; 1162 loom lines merged = 1162 at HEAD; 0 differ; 7861 Loom-added lines, 0 missing
python3 $R/tools/imports.py $T $O/loom-only-imports.md        # Loom-only 786 (773 Loom's own); 19 broken (17 eval-fixture strings, 2 real: THREAD_LIST_V2_MONO_FONT)
bash $R/tools/prdigest.sh $O '#595'                           # 15 PRs (#614-#629), 172 files, +13826/−1999; pull 16's merge is b9d92b0df7
readlink ~/loom-releases/current                              # …/20261125-035828-ef40088 (#627)

# Cockpit (read-only, in place)
DB="file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro"
sqlite3 "$DB" "SELECT MAX(migration_id) FROM effect_sql_migrations; SELECT MAX(migration_id) FROM loom_sql_migrations;"   # 108 ; 1072
ls -la ~/.t3/cockpit/userdata/statev2.sqlite*; df -h / /mnt/fast   # 5,463,527,424 bytes + 33 MB WAL; / 92-93 % (111-127 G free); /mnt/fast 85 G free
```

The research threads' own command lists follow, one block per area, as they
wrote them. Their findings files are in `.artifacts/pull17-measure/findings/`
(gitignored).

### cfg


```bash
B=a09738fb435120d08707db0142ca55b3b7b5c7ec; U=46f558a487060d83b64b0415d1900e8199e7dfe2
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial; S=.artifacts/pull17-measure/scratch/cfg

# Hunks (26; 13 lockfile)
grep -nE "package.json|vite.config|knip|pnpm-" .artifacts/pull17-measure/hunks.md
for p in apps/server/package.json apps/web/package.json evals/package.json knip.jsonc package.json packages/client-runtime/package.json pnpm-workspace.yaml vite.config.ts apps/web/vite.config.ts; do python3 docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py $T $p 40; done

# Silent drops: every Loom-added line of every manifest of HEAD, present in the trial? (154 lines, 0 missing)
for f in $(git ls-files '*package.json' pnpm-workspace.yaml); do git diff -U0 $B HEAD -- $f | grep '^+[^+]' | sed 's/^+\s*//;s/,$//' | while IFS= read -r k; do grep -qF -- "$k" $T/$f || echo "MISSING $f: $k"; done; done
# Dependencies upstream removed from a manifest (2: @napi-rs/keyring server, @effect/platform-node mobile), then Loom importers (0)
python3 $S/removed-deps.py $B $U    # per manifest: dependency keys at $B absent at $U
git show $U:pnpm-workspace.yaml | grep -nE "^  (unified|remark-gfm|remark-parse):"     # Loom catalog: refs resolve
grep -oE 'patches/[^ ]+\.patch' $T/pnpm-workspace.yaml | sort -u                       # vs ls $T/patches
git diff --stat $B HEAD -- patches                                                      # Loom edits 2 patches: pi 1.6.1, @pierre/diffs (+14)

# Toolchain versions
npm view vite-plus@1.4.0 dependencies --json ; npm view vite-plus@1.8.0 dependencies --json   # oxlint 1.89->1.94, oxfmt 0.74->0.79, tsgolint->tsrs, vitest 5.0.5->5.1.1
git diff $B $U -- vite.config.ts oxlint-plugin-t3code tsconfig.effect.json package.json knip.jsonc
git show $U:package.json | grep -n '"node"'; node --version                             # 26.13.1 / v26.13.1

# Lint and format with the target's binaries, run exactly as vp runs them
#   env captured from a live `vp lint` (/proc/<oxlint pid>/environ): JS_RUNTIME_*, NODE_PACKAGE_MANAGER, NODE_PATH, OXLINT_TSGOLINT_PATH, VP_RESOLVING_CONFIG_METADATA=1, VP_VERSION
(cd $S/ox194 && npm install --ignore-scripts --no-package-lock oxlint@1.94.0 oxfmt@0.79.0)  # + shim node_modules/vite-plus exporting resolveConfigFromFile
OXD=$(ls -d node_modules/.pnpm/oxlint@1.89*/node_modules/oxlint)
bash -c "source $S/oxlint-env.sh; node $OXD/bin/oxlint --format=unix --report-unused-disable-directives"                           # calibration: 17 warnings, 0 errors (= vp lint)
bash -c "source $S/oxlint-env.sh; VP_VERSION=1.8.0 node $S/ox194/node_modules/oxlint/bin/oxlint --format=unix --report-unused-disable-directives"   # 27: 12 new, all upstream files fixed by #42489
bash -c "source $S/oxfmt-env.sh; node $(ls -d node_modules/.pnpm/oxfmt@0.74*/node_modules/oxfmt)/bin/oxfmt --list-different"     # calibration: 0
bash -c "source $S/oxfmt-env.sh; VP_VERSION=1.8.0 node $S/ox194/node_modules/oxfmt/bin/oxfmt --list-different"                   # 18 files
#   per file: oxfmt --stdin-filepath <f> < <f> | diff -U0 <f> -, changed old lines ∩ `git diff -U0 $B HEAD` added lines -> 2 Loom files (grade.ts 5, filePreview.test.ts 5)
git show --stat ea63274413                                                                # #42489's 51 files

# Effect 4.1.6
git show $U:.repos/effect/packages/effect/CHANGELOG.md | sed -n '1,/^## 4.1.5/p'
git diff --name-only --diff-filter=A $B HEAD -- '*.ts' '*.tsx' | xargs grep -nE "toCode|Match\.(type|tags|discriminator|literals)|catchReasons|Stream\.merge\("
git show $U:patches/effect@4.1.6.patch | wc -l                                            # 4085

# report:renders
git diff --name-status $B $U -- scripts/render-metrics.ts scripts/render-metrics.test.ts apps/web/test/renderScenarios.renders.tsx   # all D
rg -n "report:renders|render-metrics" . ~/.pi/agent/skills ~/pi-craft/plugins            # only the deleted files and package.json

# Dev proxy
git diff $B $U -- packages/shared/src/devProxy.ts apps/web/vite.config.ts; git show --stat b20d7c5c7b
grep -n "changeOrigin\|devProxyTarget =" $T/apps/web/vite.config.ts                       # 435 false ; 241 VITEST guard

# Vitest 5.1.1 userEvent + fake timers on Loom lines (0)
for f in $(git diff --name-only $B HEAD -- '*.browser.test.ts*'); do git diff -U0 $B HEAD -- $f | grep '^+[^+]' | grep -E 'userEvent|fakeTimers'; done

# docs/internals renames hitting Loom links (cross-zone)
git diff --name-status -M $B $U -- docs/internals | awk '$1 ~ /^(D|R)/{print $2}' | while read p; do git grep -l -F "$p" HEAD -- . ':!docs/upstream-sync' ':!.repos'; done
```

### docs


```sh
B=a09738fb435120d08707db0142ca55b3b7b5c7ec; U=46f558a487060d83b64b0415d1900e8199e7dfe2
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial
# hunks and loom-line counts per file
grep -n -E "AGENTS.md|README.md|docs/|evals/README" .artifacts/pull17-measure/hunks.md
# both sides of each hunk
python3 docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py $T <path> 80
# silently merged lines: resolve every hunk to Loom's side and diff against HEAD
python3 .artifacts/pull17-measure/scratch/docs/ours.py $T/AGENTS.md ours | diff <(git show HEAD:AGENTS.md) -
# Loom's delta in each file
git diff $B HEAD -- docs/internals/glossary.md docs/operations/development.md docs/operations/observability.md docs/user/ docs/README.md evals/README.md
# upstream commits behind the files
git log --format='%h %ad %s' --date=short $B..$U -- AGENTS.md README.md docs/README.md evals/README.md docs/internals docs/operations docs/user/<file>.md
# the pruning PR
git show --stat=200 780db269df; git show 780db269df -- .coderabbit.config.ts
# every deleted or renamed doc (51)
git diff --name-status -M $B $U -- docs AGENTS.md README.md evals/README.md CONTRIBUTING.md SECURITY.md | grep -v '^M'
# links into them in the merged tree
while read p; do git -C $T grep -n -F "$(basename $(dirname $p))/$(basename $p)" -- . ':!pnpm-lock.yaml' ':!docs/upstream-sync' | grep -v "^$p:"; done < .artifacts/pull17-measure/scratch/docs/gone.txt
# links outside the repo
grep -rn "internals/glossary\|operations/development\|internals/overview" ~/pi-craft/plugins/pi-craft/skills ~/.pi/agent/skills/ ~/.pi/agent/roles
# no CodeRabbit/Macroscope on Loom
gh api repos/QuinRiva/loom/pulls/629/reviews; gh api repos/QuinRiva/loom/commits/6e259b0826/check-runs
# Loom's sql-span wrapper still wired
git -C $T grep -n "sqlStatementSpans" ; git show 6c1e423d0e --stat
# issue #604
gh issue view 604 --repo QuinRiva/loom
```

### server

All run from the worktree with `B=a09738fb435120d08707db0142ca55b3b7b5c7ec`, `U=46f558a487060d83b64b0415d1900e8199e7dfe2`, `T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial`, `DB="file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro"`.

- Hunks: `python3 docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py $T <path> 50`; shapes from `.artifacts/pull17-measure/hunks.md`.
- `loom:` lines (196): `for f in <16 paths>; do git show HEAD:$f | grep -c "loom:"; done`.
- `loom` lines survive the silent merge: `git show HEAD:$f | grep -c loom` against `grep -c loom $T/$f`, per file, equal for all 16 and for `ProjectionStore.ts` (47 = 47; `diff` of the stripped lines is empty).
- Upstream commits per file: `git log --format='%h %ad %s' --date=short $B..$U -- <path>`.
- Loom children's lineage: `sqlite3 "$DB" "select json_extract(t.payload_json,'$.lineage.relationshipToParent'), count(*) from loom_thread_workstream w join orchestration_v2_projection_threads t on t.thread_id=w.thread_id where w.parent_thread_id is not null group by 1"` → `subagent|6949`.
- Task records for Loom children: `sqlite3 "$DB" "select count(*), sum(exists(select 1 from orchestration_v2_projection_subagents s where s.child_thread_id=w.thread_id)) from loom_thread_workstream w where w.parent_thread_id is not null"` → `6949|0`.
- Children that settle on the first sweep: the `kids`/`lr` query (unsettled, unarchived, unpinned children with a live parent; latest run status; active run; `awaiting_orchestrator`; unfinished child; outcome) grouped by those columns; ended-run, unblocked rows sum to 250 (233 completed, 8 interrupted, 2 cancelled and 1 failed with an outcome; 4 completed and 2 interrupted without one).
- Failed child runs: `sqlite3 "$DB" "select substr(r.completed_at,1,7), count(*), count(distinct r.thread_id) from orchestration_v2_projection_runs r join loom_thread_workstream w on w.thread_id=r.thread_id where w.parent_thread_id is not null and r.status='failed' group by 1 order by 1 desc"` → `2026-11|34|14`; last 7 days `2|1`.
- Legacy ids: `sqlite3 "$DB" "select count(*), sum(length(thread_id)=39 AND thread_id LIKE 'thread:%'), sum(thread_id like 'thread:provider:%'), sum(thread_id like 'thread:subagent:%') from orchestration_v2_projection_threads"` → `8138|0|0|0`.
- Peer links: `sqlite3 "$DB" "select count(*) from peer_environment_links"` → `0`; setting: `python3 -c "import json; print('linkedEnvironmentsEnabled' in json.load(open('$HOME/.t3/cockpit/userdata/settings.json')))"` → `False`.
- Index still present upstream: `git show $U:apps/server/src/orchestration-v2/ProjectionStore.ts | grep -o "INDEXED BY [a-z_0-9]*" | sort | uniq -c`, and the migrations 109 to 120 grepped for `DROP INDEX` (only `workflow_runs_status`).

### providers


```
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial; B=a09738fb435120d08707db0142ca55b3b7b5c7ec; U=46f558a487
# zone counts (15 files, 41 hunks, 188 loom lines, 10 big hunks)
python3 - <<'EOF'  # reads assign/assignment.json (b04), hunks.json, conflicts-markers-loom.txt
EOF
python3 docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py $T <path> 80 3
git log --format='%h %ad %s' --date=short $B..$U -- <path>
git -C $T show :1:/:2:/:3:apps/server/src/usage/cliproxyApi.ts | grep -c 'antigravity\|platform\|Digest\|unreadProviders'
awk '/^<<<<<<< /{c=1} {if(!c && ($0 ~ /readAll\(|\.readAccounts\(/)) print NR": "$0} /^>>>>>>> /{c=0}' $T/apps/server/src/usage/cliproxyApi.test.ts
grep -c 'applyUsageLimits:' / 'retractUsageLimits' $T/apps/server/src/provider/ProviderRegistry.test.ts   # 20 / 18
git grep -n -i pressure $U -- apps/server/src packages
git grep -n 'disabledSkills\|McpProviderSessionTools\|toolOverrides' $U -- packages/provider-pi
git show $U:packages/provider-pi/src/server/adapter.ts | grep -o 'type: "[a-z_]*"' | sort -u   # same set at $B
grep -rl -- prepareLoadout|hiddenDeclarations|registerMcpServer|"model-only" node_modules/.pnpm/@earendil-works+pi-coding-agent@1.6.1*/…/dist
python3 -c '…' ~/.t3/cockpit/userdata/settings.json   # providerInstances: pi only, no usageAccess
find ~/.claude/projects ~/.codex/sessions ~/.pi/agent/sessions -newermt 2026-11-01 -type f | wc -l   # 5, 3, 2000+
cat /proc/pressure/{memory,cpu,io}; df -h ~/.t3
```

### vcs

```
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial; B=a09738fb43; U=46f558a487
# hunks
grep -A1 '<path>' .artifacts/pull17-measure/hunks.md
python3 docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py $T <path> 400
# loom: lines (101 total)
for f in <the 11 paths>; do grep -c "loom:" $T/$f; done
# upstream commits per file
git log --format='%h %ad %s' --date=short $B..$U -- <path>
# rename knock-on
grep -rn "readLocalStatusRefSnapshot" $T/apps $T/packages --include=*.ts
# cockpit (read-only)
DB="file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro"
sqlite3 "$DB" "select runtime_mode, interaction_mode, json_extract(payload_json,'$.createdBy'), count(*) from orchestration_v2_projection_threads where deleted_at is null group by 1,2,3"
sqlite3 "$DB" "select created_by, runtime_mode, interaction_mode, json_extract(workspace_strategy_json,'$.type'), count(*) from scheduled_tasks group by 1,2,3,4"
sqlite3 "$DB" "select title, scripts_json from projection_projects where deleted_at is null"
for d in $(sqlite3 "$DB" "select workspace_root from projection_projects where deleted_at is null"); do [ -f $d/t3.json ] && grep -c worktreeLayout $d/t3.json; done
```

### webchat


```sh
B=a09738fb435120d08707db0142ca55b3b7b5c7ec; U=46f558a487060d83b64b0415d1900e8199e7dfe2
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial
# hunks and shapes
grep -E "ChatMarkdown.tsx|ChatView.tsx|GitActionsControl|chat/(ComposerFooterControls|MarkdownThreadLink|MessagesTimeline|ModelPickerContent|OpenInPicker|TimelineAssistantRows|TimelineUserMessageRow|UserMessageContextChips)\.tsx|composer-logic.test|reviewCommentContext.test" .artifacts/pull17-measure/hunks.md
python3 docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py $T <path> 140
# 168 loom: lines (per file, trial)
for f in <13 paths>; do grep -c "loom:" $T/$f; done
# upstream commits per file
git log --format='%h %ad %s' --date=short $B..$U -- <path>
# tooltip API unchanged; Loom-only tooltip imports
git diff $B $U -- apps/web/src/components/ui/tooltip.tsx
rg -n 'ui/tooltip"' apps/web/src/loom; git diff --name-only --diff-filter=A $B HEAD -- apps/web/src | grep -v '^apps/web/src/loom/' | xargs rg -l 'ui/tooltip"'
rg -c "<Tooltip\b" <those 27 files>      # 32
# changed-files card dependants
rg -n "ChangedFilesTree|ChangedFilesCard|assistantTurnDiffSummary|onOpenTurnDiff|checkpointFileTotals|changedFileTotals" apps packages
git diff $B HEAD --stat -- apps/web/src/uiStateStore.ts apps/web/src/components/chat/useRightPanelActions.ts apps/web/src/components/chat/ChangedFilesTree.tsx …
# cards per week on the cockpit
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*), sum(json_array_length(json_extract(payload_json,'\$.files'))>0) from orchestration_v2_projection_checkpoints where captured_at >= '2026-11-23' and run_id is not null;"   # 2030 | 338
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(distinct thread_id) from orchestration_v2_projection_checkpoints where captured_at >= '2026-11-23' and run_id is not null and json_array_length(json_extract(payload_json,'\$.files'))>0;"   # 170
# lost declaration
git grep -n resolveTimelineMinimapHitStripWidth $B -- apps/web; git grep -n resolveTimelineMinimapHitStripWidth HEAD -- apps; git grep -n resolveTimelineMinimapHitStrip $U -- apps
# modelSearch duplicate
sed -n 1,30p $T/packages/client-runtime/src/modelSearch.ts; git diff $B HEAD -- packages/client-runtime/src/modelSearch.ts packages/client-runtime/src/modelSearch.test.ts
# PR bodies
gh pr view 41317 --repo pingdotgg/t3code --json body; gh pr view 42671 --repo pingdotgg/t3code --json body; gh issue view 601 --repo QuinRiva/loom
```

### panels

```
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial
B=a09738fb435120d08707db0142ca55b3b7b5c7ec; U=46f558a487060d83b64b0415d1900e8199e7dfe2
# zone paths
python3 -c "import json;a=json.load(open('.artifacts/pull17-measure/assign/assignment.json'));print('\n'.join(k for k,v in a.items() if v=='b07'))"
# hunks and both sides
grep -n -E "DiffPanel|AnnotatableCodeView|FileBrowserPanel|FileMarkdownPreview|FilePreviewPanel|PreviewView|rightPanelStore" .artifacts/pull17-measure/hunks.md
python3 docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py $T <path> 120
# loom: lines per file (201 total)
for f in <paths>; do grep -c "loom:" $T/$f; done
# upstream commits per file
git log --format='%h %ad %s' --date=short $B..$U -- <path>
# version unchanged upstream
git show $B:apps/web/src/rightPanelStore.ts | grep -n "RIGHT_PANEL_STORAGE_VERSION ="; git show $U:apps/web/src/rightPanelStore.ts | grep -n "RIGHT_PANEL_STORAGE_VERSION ="
# #44008 / #40631 files Loom touches
for f in $(git show --name-only --format= 0404f700e8) $(git show --name-only --format= fb4558d77d); do git diff --quiet $B HEAD -- $f || echo $f; done
# upstream position memory and scroller structure
git show 54627d3d3f --stat; cat $T/apps/web/src/components/files/previewPosition.ts
sed -n 40,130p $T/apps/web/src/components/files/ReadOnlySourcePreview.tsx
# #41505 fix and its test
git show 7997916673
```

### sidebar


```sh
W=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-dd2c7245b10b7270; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial
B=a09738fb435120d08707db0142ca55b3b7b5c7ec; U=46f558a487060d83b64b0415d1900e8199e7dfe2
# zone paths and per-file hunks / in-hunk loom lines
python3 -c "import json;a=json.load(open('$W/.artifacts/pull17-measure/assign/assignment.json'));print([k for k,v in a.items() if v=='b08'])"
python3 -c "import json;h=json.load(open('$W/.artifacts/pull17-measure/hunks.json'));[print(p,len(h[p]),sum(x['loom'] for x in h[p])) for p in ['apps/web/src/components/sidebar/SidebarThreadRow.tsx','apps/web/src/components/Sidebar.tsx','apps/web/src/components/CommandPaletteThreadItems.tsx','apps/web/src/components/CommandPalette.tsx','apps/web/src/components/Sidebar.logic.ts','apps/web/src/hooks/useThreadActionMenu.ts','apps/web/src/hooks/useThreadActionMenu.test.ts','apps/web/src/state/threads.ts']]"
# the 118: loom: lines in Loom's version of each file
for p in <the 8 paths>; do git -C $T show :2:$p | grep -c 'loom:'; done   # 41 29 18 11 8 5 4 2
# both sides of each hunk
python3 $W/docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py $T <path> 200 3
# upstream commits behind the area; the row-layout PR
git log --format='%h %ad %s' --date=short $B..$U -- <the 8 paths>
git show --stat 3952ee33ec; git show $U:packages/client-runtime/src/threadRowLayout.ts
# what removed the diff count, the hover popup, the tooltip provider
git log --format='%h %s' -S latestRunDiff $B..$U -- apps/web/src/components/sidebar/SidebarThreadRow.tsx
git log --format='%h %s' -S ThreadHoverCardTrigger $B..$U -- apps/web/src/components/sidebar/SidebarThreadRow.tsx
# Loom's own delta in the row
git -C $T show :1:apps/web/src/components/sidebar/SidebarThreadRow.tsx > base.tsx; git -C $T show :2:… > loom.tsx; diff base.tsx loom.tsx
# pi never reports background subagents
grep -n pendingBackgroundTasks $W/packages/provider-pi/src/server/adapter.ts
# upstream test that needs show() synchronous
git -C $T show :3:apps/web/src/hooks/useThreadActionMenu.test.ts | sed -n 200,216p
```

### client


```
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial; B=a09738fb435120d08707db0142ca55b3b7b5c7ec; U=46f558a487060d83b64b0415d1900e8199e7dfe2
grep -E "<zone paths>" .artifacts/pull17-measure/hunks.md                     # 17 hunks and shapes
grep -E "<zone paths>" .artifacts/pull17-measure/conflicts-markers-loom.txt   # 92 loom lines (column 2)
python3 docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py $T <path> 160 4
git -C $T show :3:apps/mobile/src/features/threads/ThreadRouteScreen.tsx | grep -n "renderThreadRouteBody\|<ThreadHeader"   # 0 / 1: inlined
git -C $T show :3:apps/mobile/src/features/files/ThreadFilesRouteScreen.tsx | grep -n "const fileQuery"                       # moved to 740
git -C $T diff $B $U -- apps/mobile/src/features/threads/thread-list-v2-row-appearance.ts                                      # MONO_FONT removed (#43840)
git -C $T diff $B $U -- apps/mobile/src/features/layout/workspace/AndroidWorkspaceSidebar.android.tsx                          # workspace -> selectedTab (#45789)
git -C $T diff --stat $B $U -- apps/mobile/package.json apps/mobile/app.config.ts apps/mobile/modules apps/mobile/plugins apps/mobile/deps   # 40 files, native
# Loom-added lines present in the trial file: for each file, `git diff $B 6e259b0826 -- <f> | grep '^+'` checked as substrings of $T/<f> (0 missing in all zone and both-modified mobile/client-runtime files)
# Export-name collisions: `git diff $B <side> -- packages/contracts/src packages/client-runtime/src packages/shared/src | grep '^+export'` for Loom (437) and upstream (362); intersection empty
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*) from peer_environment_links;"   # 0
```
Scratch: `.artifacts/pull17-measure/scratch/client/stale.py`.

### agents


```sh
B=a09738fb435120d08707db0142ca55b3b7b5c7ec U=46f558a487060d83b64b0415d1900e8199e7dfe2
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial
# Tool.make sweep (literal names): 122 at B, 132 at U; 10 new, 5 in tests
for r in $B $U; do git grep -n -o 'Tool.make("[a-z_0-9]*"' $r -- apps packages | sed "s/^$r://" | sort > toolmake-${r:0:7}.txt; done
diff <(sed 's/.*Tool.make("//;s/"//' toolmake-a09738f.txt|sort) <(sed 's/.*Tool.make("//;s/"//' toolmake-46f558a.txt|sort)
git grep -n 'Tool\.make(' $U -- apps packages | grep -v 'Tool.make("'          # constant-named: html_render, send_to_user, tool_search
git grep -n -E '\.addTool\(|new McpSchema\.Tool\(' $U -- apps packages | grep -v test   # tool_call at McpHttpServer.ts l.1676
git grep -n -E 'export const \w+ = Toolkit\.make' $U -- apps/server/src/mcp/toolkits     # new: WorkflowToolkit
# top-level description changes (6) and adds/removes
python3 .artifacts/pull17-measure/scratch/agents/descs.py
git diff $B $U -- apps/server/src/mcp/toolkits/preview/tools.ts packages/contracts/src/previewAutomation.ts
# workflows
git log --first-parent --oneline $B..$U -- apps/server/src/workflows apps/web/src/components/workflows apps/mobile/src/features/workflows packages/client-runtime/src/workflows.ts packages/contracts/src/workflow.ts apps/server/src/mcp/toolkits/workflow apps/server/src/cli/workflow.ts | wc -l   # 69
git show $U:packages/contracts/src/settings.ts | grep -n workflowsEnabled
git grep -n -i 'needs you' $U -- apps/web/src apps/mobile/src packages/client-runtime/src
# prompt text
git diff $B $U -- packages/provider-core/src/server/orchestrationInstructions.ts packages/provider-pi/src/server/mcpExtensionSource.ts packages/shared/src/composerContextReferences.ts
grep -n -E 'ORCHESTRATION_INSTRUCTIONS|PULL_REQUEST_LINKING' $T/packages/provider-pi/src/server/mcpExtensionSource.ts
grep -rn withMessageSenderNote $T/apps/server/src --include=*.ts | grep -v test
# budget
for r in $B HEAD $U; do git show $r:apps/server/src/provider/agentContextBudget.json; done
python3 docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py $T apps/server/src/provider/AgentContextBudget.test.ts 30
for r in $B HEAD $U; do git show $r:AGENTS.md | wc -c; done
```

### deploy


```
B=a09738fb435120d08707db0142ca55b3b7b5c7ec U=46f558a487060d83b64b0415d1900e8199e7dfe2 T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial
DB="file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro"
git diff --name-status $B $U -- apps/server/src/persistence/
git show $U:apps/server/src/persistence/Migrations.ts | cmp - $T/apps/server/src/persistence/Migrations.ts
git show $U:apps/server/src/persistence/Migrations/1{09..20}_*.ts   # read each
grep -n "10[0-9][0-9]" apps/server/src/persistence/LoomMigrations.ts | tail
sqlite3 "$DB" "select max(migration_id),count(*) from effect_sql_migrations; select max(migration_id),count(*) from loom_sql_migrations;"
sqlite3 "$DB" "select name from sqlite_master where name like '%workflow%' or name like 'cluster%' or name like '%issue_tracker%' or name like '%layout%'"
sqlite3 "$DB" "select count(*) from orchestration_v2_projection_run_attempts; select status,count(*) from orchestration_v2_projection_run_attempts group by status; select count(*) from orchestration_v2_projection_threads; select count(*) from peer_environment_links; select count(*) from issue_tracker_bindings;"
# deleted-thread purge volume: temp table of deleted_at IS NOT NULL threads, then count rows per DELETED_THREAD_CONTENT_TABLES table
# children the new settlement arm admits: live subagent-lineage threads, live unsettled parent, latest run status grouped
ls -la ~/.t3/cockpit/userdata/statev2.sqlite*; df -h / /mnt/fast ~/.t3/cockpit/userdata; du -sh /mnt/fast/loom-deploy/*
git log --format='%h %ad %s' --date=short $B..$U -- apps/server/src/serviceLauncher.ts apps/server/src/cloud/{serviceProtocol,selfUpdate,pinnedRuntime,serviceLauncherClient}.ts
systemctl --user show -p MainPID,ActiveEnterTimestamp loom-cockpit; tr '\0' ' ' </proc/<pid>/cmdline; ls -l /proc/<pid>/exe
cat ~/.t3/cockpit/runtime/service-state.json; loom-deploy status --json
systemctl show -p ManagedOOMMemoryPressure user@1001.service; systemctl is-active systemd-oomd
git grep -n VERSION $B HEAD $U -- apps/server/src/preview/PreviewBrowser.ts; ls ~/.t3/cockpit/tools/chrome-headless-shell/linux64
git diff $B $U -- pnpm-workspace.yaml apps/mobile/package.json; git grep -n '"node"' HEAD $U -- package.json
cat ~/loom-slack-bridge/scripts/link-contracts.ts; ls -la ~/loom-bridge-releases/current/node_modules/{effect,@t3tools}
journalctl --user -u loom-cockpit --since "2026-11-23 22:24" --until "2026-11-23 22:30" | grep -E "handing off|server started|progress|Listening"
gh issue view 607 --repo QuinRiva/loom --comments; gh issue list --repo QuinRiva/loom --label post-pull --state open
```

### overlap


```
# setup
B=a09738fb435120d08707db0142ca55b3b7b5c7ec U=46f558a487 T=/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial
# text survival (silent-overlap.json): 229 files, missing/lost/gained totals
python3 -c "import json;r=json.load(open('.artifacts/pull17-measure/silent-overlap.json'));print(len(r),sum(len(x['missing']) for x in r),sum(len(x['lost']) for x in r),sum(len(x['gained']) for x in r),sum(x['added'] for x in r))"
# Loom hunks near upstream hunks (965 / 264 / 126), per file and per zone
python3 .artifacts/pull17-measure/scratch/overlap/near_all.py
# one file's Loom hunks with the upstream hunks near them
python3 .artifacts/pull17-measure/scratch/overlap/near.py <path> 15
# orphan scan: identifiers on Loom-added lines that upstream removed from the same file
python3 .artifacts/pull17-measure/scratch/overlap/orphans.py
# namespace-import members and import("…").Name types in Loom-only files (extends imports.py)
python3 .artifacts/pull17-measure/scratch/overlap/nsimports.py
# who uses each lost export, at base, HEAD, upstream and in the trial tree
git grep -l "\b<name>\b" HEAD -- apps packages; git grep -l "\b<name>\b" $U -- apps packages
# upstream renames and deletions against Loom's modifications
grep -P "^(R|D)" .artifacts/pull17-measure/upstream-namestatus.txt   # 17 R, 65 D
# Loom PRs since pull 16 against the silent and conflicted sets
git log --first-parent --reverse --format='%h %s' b9d92b0df7..HEAD | while read -r m rest; do git diff --name-only "$m^1" "$m" | sort -u | comm -12 - <(sort -u .artifacts/pull17-measure/both-modified-automerged.txt); done
# deleted upstream files still named anywhere in the trial tree
grep -rln "<basename>" $T/apps $T/packages $T/scripts $T/evals $T/package.json $T/knip.jsonc
```

### digest


```
B=a09738fb435120d08707db0142ca55b3b7b5c7ec U=46f558a487060d83b64b0415d1900e8199e7dfe2
git log --first-parent --format='@@%h %s' --name-only $B..$U > scratch/digest/commit-files.txt   # 2067 commits
awk '$1=="M"{print $2}' loom-namestatus.txt | sort -u > scratch/digest/loom-modified.txt          # 435
git grep -l loom HEAD -- $(cat scratch/digest/loom-modified.txt) > scratch/digest/loom-marked.txt  # 428
# per-commit overlap: scratch/digest/per-commit.txt, compact.txt (688 commits touch a marked file)
git log --first-parent --format='%h %s' $B..$U -- packages/provider-pi                            # 18
git diff --stat $B HEAD -- packages/provider-pi                                                   # 29 files +1718/-253
git diff --numstat $B $U -- '*/i18n/translations/*'                                               # pl.json 13289 + 5871
git diff --numstat $B $U -- scripts evals | awk ...                                               # metrics 11021, scenarios 5679
git grep -hoE 'Tool\.make\(\s*"[a-z0-9_]+"' {$B,$U} -- apps/server/src/mcp/toolkits                # 91 -> 96 tools
git show $U:packages/provider-pi/src/server/adapter.ts | grep supportsNativeResume                # false
git show $U:apps/server/src/orchestration-v2/ProjectionStore.ts | grep -n 'A pinned or long-lived parent'
git diff 7235d1b449^ 8190a7f309 -- <six Claude files>                                             # empty
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select json_extract(payload_json,'$.lineage.relationshipToParent'), count(*) from orchestration_v2_projection_threads where created_at>'2026-11-20' group by 1"   # subagent 494
sqlite3 ...?mode=ro "select count(*) from orchestration_v2_projection_subagents"                  # 0 rows (origin grouping empty)
sqlite3 ...?mode=ro "select count(*) from orchestration_v2_projection_threads where deleted_at is not null"   # 97
```
