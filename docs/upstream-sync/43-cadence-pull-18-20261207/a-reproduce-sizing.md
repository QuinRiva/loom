## Appendix A: reproduce the sizing

Run from this worktree's root unless a line says otherwise. `T` is the
mid-merge trial worktree (read-only), `O` the capture directory, `R` this
runbook's directory. Numbers after `#` are what S0 measured on 7 Dec 2026;
live counts drift. The research threads' scratch scripts are under
`.artifacts/pull18-measure/scratch/<key>/` and their findings under
`.artifacts/pull18-measure/findings/` (both gitignored); every command that
produced a number the runbook uses is below or in a research block after it.

```sh
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial
O=.artifacts/pull18-measure
R=docs/upstream-sync/43-cadence-pull-18-20261207
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
export BASE=$B UP=$U                                          # read by tools/*.py

git fetch origin && git fetch upstream
git merge-base HEAD $U                                        # 46f558a487060d83b64b0415d1900e8199e7dfe2 (= UPSTREAM_BASE)
git rev-list --count --first-parent $B..$U                    # 2018 (all first-parent)
git log -1 --format='%H %ci %s' $U                            # 4cf5a21959… 2026-12-06 21:15:45 -0800 fix(client-runtime): highlight Bash &> and &>> … (#50376)
git -c diff.renameLimit=30000 diff --shortstat $B $U -- . ':!.repos'   # 6599 files, +877434/−626832
python3 $R/tools/composition.py $O > $O/composition.md       # catalogues +359,755/−165,429 · tests +134,995/−388,792 · source +326,543/−58,344 (apps/mobile-nitro 146,339) · vendored +31,488 · config 11,227 · generated 7,677 · lockfile 4,832 · docs +801/−296
git log --first-parent --format='%h %ad %s' --date=short $B..$U > $O/upstream-log.txt
git log --first-parent --format=%h $B..$U | while read c; do echo "$(git diff --name-only $c^1 $c -- . ':!.repos' | wc -l) $c $(git log -1 --format=%s $c)"; done | sort -rn | head -50 > $O/upstream-biggest.txt
#   #49319 2,491 files (21k tests deleted) · #49141 1,197 (apps/mobile-nitro) · #46460 1,170 (General Translation v12)
git log --first-parent --format=%s $B..$U | sed -E 's/^([a-z]+)(\(([^)]*)\))?!?:.*/\1 \3/' | sort | uniq -c | sort -rn | head   # fix 1831, perf 85, feat 50, test 29, chore 15, docs 5

# The trial merge (the orchestrator ran it; S0 only read it). A scratch worktree on a detached origin/main:
#   git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff $U
(cd $T && git rev-parse HEAD MERGE_HEAD)                      # 1ccf5ef2b5… 4cf5a21959…
(cd $T && git diff --name-only --diff-filter=U | wc -l)       # 174
(cd $T && git status --porcelain | grep -E '^(UD|DU|AA|UA|AU|DD)')   # 7 UD, all tests
cmp <(git show $U:apps/server/src/persistence/Migrations.ts) $T/apps/server/src/persistence/Migrations.ts   # identical

# Captures against the mid-merge worktree (pull 9's tools write into $O; cwd = $T, $O absolute):
(cd $T && A=$OLDPWD/$O && P=$OLDPWD/docs/upstream-sync/pull9-tools \
  && git rev-parse HEAD > $A/ours.txt && echo $U > $A/theirs.txt && git merge-base HEAD $U > $A/base.txt \
  && git -c diff.renameLimit=30000 diff --name-status $B $U > $A/upstream-namestatus.txt \
  && git -c diff.renameLimit=30000 diff --name-status $B HEAD > $A/loom-namestatus.txt \
  && git status --porcelain=v2 > $A/status-v2.txt && git ls-files -u > $A/ls-files-u.txt \
  && python3 $P/classify.py $A && python3 $P/automerged.py $A && python3 $P/dangling.py $A && python3 $P/zones.py $A > $A/zones.md)
#   -> conflicted 174; both-modified automerged 223; lost-ours 26 files (Appendix C, D); dangling 14 files (Appendix D)
python3 $R/tools/hunks.py $T $O                               # 174 files, 365 hunks: 261 c / 99 o / 4 B / 1 A -> $O/hunks.json, hunks.md
python3 $R/tools/peek.py $T <path> 40                         # both sides of each hunk of one file
python3 $O/assign/zones.py                                    # the zone partition: 174 paths, each in exactly one of b01..b10 -> $O/assign/assignment.json
python3 $O/assign/partition.py                                # Appendix B's index table and per-zone path lists
python3 - <<'PY'                                              # tests vs source among conflicted paths
import json,re
h=json.load(open('.artifacts/pull18-measure/hunks.json'))
loom={l.split('\t')[2].strip():int(l.split('\t')[1]) for l in open('.artifacts/pull18-measure/conflicts-markers-loom.txt')}
t=[p for p in h if re.search(r'\.test\.|/test/',p)]; s=[p for p in h if p not in t and p!='pnpm-lock.yaml']
S=lambda ps:(len(ps),sum(len(h[p]) for p in ps),sum(loom.get(p,0) for p in ps),sum(1 for p in ps for x in h[p] if x['kind']=='o'))
print('tests',S(t),'source',S(s))   # tests (77 paths, 122 hunks, 326 loom, 89 o) · source (96, 202, 1054, 10)
print(sum(1 for p in h if p!='pnpm-lock.yaml' for x in h[p] if max(x['ours'],x['theirs'])>=20))   # 139 hunks with a side of 20+ lines (38 in source)
PY
python3 $R/tools/overlap.py $O $T                             # 223 files; 1194 loom lines merged = 1194 at HEAD; 0 differ; 7111 Loom-added lines, 0 missing
python3 $R/tools/imports.py $T $O/loom-only-imports.md        # Loom-only 1262 (808 Loom's own); 30 broken; 10 bare-missing; 17 strict (Appendix D)
bash $R/tools/prdigest.sh $O '#634'                           # 9 PRs (#640, #642, #644 to #650), 146 files, +14341/−805; pull 17's merge is ac68ac210a
readlink ~/loom-releases/current                              # …/20261203-085338-974b059 (#649)
node apps/web/scripts/lint-plan.mjs recaps/pull17-rulings/recap.mdx   # 0 errors, 3 warnings on origin/main (the known-good document S1's close re-runs)
df -h / /mnt/fast                                             # / 90 % (148 G free); /mnt/fast 60 % (80 G free)
```

The research threads' own command lists follow, one block per area, as they
wrote them.

### cfg


```bash
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial; S=.artifacts/pull18-measure/scratch/cfg

# Hunks (8 + 41 lockfile)
for p in package.json apps/server/package.json apps/web/package.json packages/shared/package.json apps/web/vite.config.ts pnpm-workspace.yaml; do python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T $p 40; done
grep -n "pnpm-lock" .artifacts/pull18-measure/hunks.md

# Patches and workspace, both sides
git diff $B HEAD --stat -- patches pnpm-workspace.yaml; git diff $B HEAD -- pnpm-workspace.yaml
git diff --stat $B $U -- patches pnpm-workspace.yaml; git diff $B $U -- pnpm-workspace.yaml
git diff $B:patches/effect@4.1.6.patch $U:patches/effect@4.2.0.patch
grep -oE 'patches/[^ ]+\.patch' $T/pnpm-workspace.yaml | sort -u   # vs (cd $T && ls patches/*.patch): only the 0.4.8 Clerk line (Loom's base text) lacks a file

# Effect 4.2.0 tarballs (registry download to scratch, not installed) and patch dry-runs
for p in effect @effect/vitest @effect/platform-node-shared; do n=$(basename $p); curl -sfL -o $S/$n-4.2.0.tgz "https://registry.npmjs.org/$p/-/$n-4.2.0.tgz"; done
(cd $S/effect && patch -p1 --dry-run < ../effect.patch); (cd $S/vitest && patch -p1 --dry-run < ../vitest.patch); (cd $S/platform-node-shared && patch -p1 --dry-run < ../pns.patch)
python3 (inline) # export-name diff of dist/**/*.d.ts, 4.1.6 store copy vs 4.2.0 -> $S/effect-removed-exports.txt
grep -n "exitStatus\|ExitStatus\|export const makeHandle" $S/effect/src/process/ChildProcessSpawner.ts
grep -n "readonly addTool" -A14 node_modules/.pnpm/effect@4.1.6*/node_modules/effect/src/ai/McpServer.ts $S/effect/src/ai/McpServer.ts

# #47767's own changes, then the same APIs in Loom-only code
git show --stat 42dbf4debc8; git show 42dbf4debc8 -- apps/server/src/mcp/McpHttpServer.ts apps/server/src/policy/managedLimits.ts apps/server/src/process/NonBlockingSpawner.ts
git diff --name-only --diff-filter=A $B HEAD > $S/loom-added.txt     # 1,536 files
grep -E '\.(ts|tsx)$' $S/loom-added.txt | xargs grep -lE 'makeHandle|InputRequired|instanceof McpSchema\.|ENOTDIR|\.type === "input"'
git diff -U0 $B HEAD -- '*.ts' '*.tsx' | grep -E '^\+\+\+|^\+.*(makeHandle\(|isRunning:)'

# Slack bridge
cat ~/loom-slack-bridge/package.json ~/loom-slack-bridge/scripts/link-contracts.ts
ls -la ~/loom-bridge-releases/current/node_modules/effect ~/loom-bridge-releases/current/node_modules/@t3tools/
systemctl --user show loom-slack-bridge -p WorkingDirectory,ExecStart
grep -rhoE 'from "effect[^"]*"' ~/loom-bridge-releases/current/src   # then each member name checked in $S/effect/dist
# contract names and WS_METHODS keys the bridge imports, checked in $T/packages/contracts/src (21 + 6, 0 missing)

# Toolchain
for r in $B HEAD $U; do git show $r:package.json | grep -nE '"node"|packageManager|"knip"|tsgo'; git show $r:pnpm-workspace.yaml | grep -nE 'vite-plus|vitest'; done
git diff $B $U -- vite.config.ts; git diff --name-status $B $U -- oxlint-plugin-t3code | grep -v test.ts
git diff $B $U -- oxlint-plugin-t3code ':!*.test.ts'
git grep -nE "\{[^}]*\b(platform|arch)\b[^}]*\}\s*=\s*(globalThis\.)?process\b" -- '*.ts' '*.tsx' ':!.repos'
git grep -nE 'import \* as [A-Za-z]+ from "effect/Schema"' -- '*.ts' '*.tsx' ':!.repos' | grep -v 'as Schema from'

# Scripts
git diff $B $U -- package.json apps/marketing/package.json; git show $U:apps/marketing/vite.config.ts; git show $U:apps/docs/package.json
git grep -nE "knip:check:(files|exports|all)|report:renders"
grep -noE '(vp run|vpr|pnpm( run| exec)?|npm run) [a-z:@./-]+' scripts/ship.ts docs/upstream-sync/pull7-tools/unmarkedsweep.sh scripts/bootstrap-worktree.sh deploy/* apps/server/src/loom/deploy/*.ts
cat ~/loom-releases/deploy.json

# Test policy
git show --stat=200 --format= c4c0b716c2e | grep -vE "\.test\."; git show c4c0b716c2e -- .github/workflows/ci.yml knip.jsonc packages/provider-fx/package.json packages/provider-kiro/package.json
git show c5579fe5d7c -- AGENTS.md docs/internals/15_testing.md .github/pull_request_template.md .github/scripts/test-delta.cjs
gh run list --repo QuinRiva/loom --workflow pr-size.yml --limit 3

# Dependencies and silent drops
python3 $S/removed-deps.py $B $U
for f in $(git ls-files '*package.json' pnpm-workspace.yaml | grep -v '^\.repos/'); do git diff -U0 $B HEAD -- $f | grep '^+[^+]' | sed 's/^+\s*//;s/,$//' | while IFS= read -r k; do grep -qF -- "$k" $T/$f || echo "MISSING $f: $k"; done; done   # 190 lines, 0 missing
grep -rlE "provider-grok" $T/apps $T/packages --include=*.ts --include=*.tsx --include=*.json
git show $U:apps/mobile-nitro/package.json; git show $U:apps/mobile-nitro/vite.config.ts; git ls-tree -r --name-only $U apps/mobile-nitro | wc -l

# Host and issues
df -h / /mnt/fast; du -sh ~/.local/share/pnpm/store/v11
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh issue view 607 609 --repo QuinRiva/loom
for f in apps/server/src/provider/AntigravityInstallation.test.ts packages/shared/src/nodeRuntime.test.ts scripts/build-npm-launcher.test.ts apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.test.ts apps/server/src/git/GitManager.test.ts; do git show $U:$f | grep -c '<case name>'; done
```

### docs


```sh
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial; B=46f558a487; U=4cf5a21959
python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T AGENTS.md 40   # and README.md, docs/user/composer.md
# Loom side resolved over the trial file vs Loom's blob (empty diff = no silent merges)
awk '/^<<<<<<< /{s=1;next} /^\|\|\|\|\|\|\| /{s=2;next} /^=======$/{s=3;next} /^>>>>>>> /{s=0;next} s==0||s==1' AGENTS.md > ours-res; git show :2:AGENTS.md | diff - ours-res
git diff $B $U -- AGENTS.md README.md
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- AGENTS.md README.md docs/user/composer.md
git ls-tree --name-only $B apps/; git ls-tree --name-only $U apps/
git show --stat=300 --format= b4b58d231cb; git show b4b58d231cb -- docs/internals/14_i18n.md oxlint-plugin-t3code/rules/no-untranslated-copy.ts apps/web/package.json apps/web/vite.config.ts
git grep -n -E '\bgt\("' $U -- apps/web/src apps/mobile/src | grep -v test | wc -l          # 0
grep -rn -E '\bgt\("' apps/web/src apps/mobile/src packages/client-runtime/src apps/desktop/src   # in $T, then classified by conflict region with awk
grep -rlE 'msg\("[^"]*",[ ]*\{' …; grep … '\$context'; grep … '<Plural'                    # same classifier
git diff $B HEAD -- apps packages | grep '^+' | grep -cF 'gt("Deploy Loom'                 # each outside line is a Loom addition
curl -s https://registry.npmjs.org/gt-react/12.0.0-samsara.15   # then the gt-i18n and @generaltranslation/react-core tarballs, read-only, for the type declarations
git show HEAD:apps/web/src/i18n/translations/en.json | grep -cF '"Deploy Loom"'; git show $U:apps/web/src/i18n/translations/en.json | grep -cF '"Deploy Loom"'
git diff --stat $B HEAD -- 'apps/*/src/i18n/translations/*'                                # empty
cat apps/web/gt.config.json; git show $U:scripts/i18n-check.ts; git show c60c07ab2a1 -- scripts/check-changed.ts scripts/check-changed.test.ts
git show $U:scripts/check-changed.test.ts | grep -n i18n; git log --first-parent --oneline c60c07ab2a1..$U -- scripts/check-changed.test.ts
sed -n 640,672p vite.config.ts                                                              # in $T: the exclusion block
git show f2d53fd1494 --stat; git diff $B HEAD -- <each of its 8 files>
comm -12 <(sort -u unmerged.txt) <(git show --name-only --format= b4b58d231cb | sort)       # 46 conflicted
python3 (silent-overlap.json ∩ b4b58d231cb files)                                            # 64 silent
git show --stat 26e8ab6fa96; git show 26e8ab6fa96 -- apps/marketing/package.json apps/marketing/scripts/copy-docs.mjs apps/marketing/vite.config.ts docs/user/README.md knip.jsonc
cat apps/docs/package.json apps/docs/blume.config.ts
grep -n '"build"' package.json; sed -n 40,55p deploy/README.md; grep -n build deploy/first-install.sh
python3 -c 'import json;print(json.load(open("/home/Carl/loom-releases/deploy.json")).get("build"))'   # None
git show $U:.github/workflows/ci.yml | grep -n 'run:'
grep -rn 't3\.codes/docs' . ; git diff $B $U -- apps/web/src apps/mobile/src packages | grep '^+' | grep -E 'blob/main/docs|t3\.codes/docs'
git diff --stat $B $U -- skills .agents docs/internals docs/operations; git diff --stat $B HEAD -- skills .agents docs/internals docs/operations
git diff --stat $B HEAD -- docs/user; git diff $B $U -- docs/user/*.md docs/README.md docs/operations/00_development.md
gh issue view 597 --repo QuinRiva/loom; gh issue view 604 --repo QuinRiva/loom; gh issue list --repo QuinRiva/loom --label post-pull --state open
ls -la ~/.t3/cockpit/userdata/statev2.sqlite
```

### server


```bash
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial
for f in <zone files>; do python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T $f 80; done
python3 .artifacts/pull18-measure/scratch/server/titles.py $T <test file>   # test titles and loom lines per hunk
python3 .artifacts/pull18-measure/scratch/server/near.py <silent files>      # upstream hunks within 6 lines of a loom line
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- <path>
(cd $T && git show :1:<path>; git show :2:<path>; git show :3:<path>)   # per-test base/upstream/ours presence, grep -cF "<title>"
for f in <10 source files>; do a=$(git -C $T show :2:$f | grep -ci loom); b=$(grep -v '^[<=>]\{7\}' $T/$f | grep -ci loom); echo "$f $a $b"; done
git show f2da69d4fd0 -- apps/server/src/orchestration-v2/WireProjection.ts
git grep -n "DeferredWorkMode\|deferWork" $U -- apps/server/src packages/contracts/src/environmentHttp.ts
git grep -n "canResumeAfterRestart" $U -- packages apps/server/src; git grep -n canResumeAfterRestart $B -- packages/provider-pi
git show a36b40bdb0e -- apps/server/src/orchestration-v2/ProviderSessionManager.ts
diff <(git show $B:packages/contracts/src/rpc.ts | grep -oE '^\s+[a-zA-Z0-9]+: "[a-zA-Z0-9.:_-]+"' | sort) <(git show $U:packages/contracts/src/rpc.ts | grep -oE '^\s+[a-zA-Z0-9]+: "[a-zA-Z0-9.:_-]+"' | sort)
diff <(git show $B:packages/contracts/src/environmentHttp.ts | grep -oE 'HttpApiEndpoint\.(get|post|put|patch|delete)\("[a-zA-Z]+"' | sort) <(git show $U:… same)
diff <(git show $B:packages/contracts/src/orchestrationV2.ts | grep -oE '(type|kind): Schema.Literal\("[a-z._-]+"\)' | sort -u) <(git show $U:… same)
git log --format='%h %ad %s' --date=short $B..$U -- 'apps/server/src/persistence/Migrations/12[6-9]*'
git show b429a6bc754 88df74df7af b77fb7ebacb 2bfbbbca770 ff26e6a6321 ef74b8d8c63 193196e071e
git log --first-parent --format='%h %s' $B..$U -G"getSettlementCandidates|settlementCandidates" -- apps/server/src/orchestration-v2/ProjectionStore.ts
rg -n '"reasoning"|"checkpoint"|type === "subagent"|\.filesTotal|item\.files\b|promptOmitted|textOmitted' apps/web/src/loom apps/server/src/loom packages/contracts/src/*loom*
rg -n "ScheduledTaskService|scheduled_tasks|scheduled-task-message" apps/server/src/loom
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select title, schedule_json, thread_mode, last_run_status, run_count from scheduled_tasks;"
sqlite3 "file:…?mode=ro" "select count(*) from projection_projects where scripts_json like '%runOnSettle\":true%';"
sqlite3 "file:…?mode=ro" "select count(*) from loom_thread_workstream w join orchestration_v2_projection_threads t on t.thread_id=w.thread_id where w.parent_thread_id is null and w.outcome is not null and json_extract(t.payload_json,'\$.snoozedUntil') is not null and t.archived_at is null and coalesce(json_extract(t.payload_json,'\$.settledOverride'),'') != 'settled';"
sqlite3 "file:…?mode=ro" "select count(*), sum(json_extract(payload_json,'\$.snoozedUntil') > strftime('%Y-%m-%dT%H:%M:%fZ','now')) from orchestration_v2_projection_threads where archived_at is null and deleted_at is null and json_extract(payload_json,'\$.snoozedUntil') is not null and coalesce(json_extract(payload_json,'\$.settledOverride'),'') != 'settled';"
gh issue list --repo QuinRiva/loom --label post-pull --state open --json number,title
```

### providers


```bash
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- packages/provider-pi apps/server/src/provider/Drivers/Pi
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/server/src/usage packages/provider-core/src/server/managedProvider.ts packages/provider-core/src/server/usageLimits.ts apps/server/src/provider/builtInDrivers.ts apps/server/src/provider/agentContextBudget.json
git diff $B $U -- apps/server/src/usage/cliproxyApi.ts apps/server/src/usage/UsageLimitSources.ts packages/provider-core/src/server/managedProvider.ts
for c in b2f1868feff fcad47a7ae5 a6a6e3ce704 a36b40bdb0e c5bbe5b3b04 a289e490834 23cddb531e8 9b85186ca9c 42dbf4debc8 c4d445b8c25; do git show --stat $c -- packages/provider-pi apps/server/src/provider/Drivers/Pi; done
git show a36b40bdb0e -- apps/server/src/orchestration-v2/ProviderSessionManager.ts packages/provider-pi/src/server/adapter.test.ts
git show --name-status --format= 2576936451f   # intersected with: git diff --name-only $B origin/main
git show --stat b375db6849a; git show b375db6849a -- apps/web/src/components/chat/ProviderStatusBanner.tsx apps/server/src/serverRuntimeStartup.ts
git show c4d445b8c25 -- packages/provider-core/src/server/maintenanceResolver.ts packages/provider-core/src/server/ProviderLatestVersions.ts packages/provider-pi/src/server/driver.ts
gh pr view 39361 --repo pingdotgg/t3code --json body
python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T <path> 400   # each of the 17 paths
python3 .artifacts/pull18-measure/scratch/providers/classify.py $T <test path>          # Loom-side test names vs base (:1:) and upstream (:3:)
git -C $T show :1:<path> | grep -c "<test name>"; git -C $T show :3:<path> | grep -c "<test name>"
grep -n "loomJobs\|canResumeAfterRestart\|interactionMode === \"plan\"\|sanitiser\|reportingResume" $T/packages/provider-pi/src/server/adapter.ts
grep -n "loom\|isAlias\|message_end\|isBuiltinTool" $T/packages/provider-pi/src/server/mcpExtensionSource.ts
grep -n 'BUILTIN_PATH_PREFIX =' node_modules/.pnpm/@earendil-works+pi-coding-agent@1.6.1*/node_modules/@earendil-works/pi-coding-agent/dist/core/source-info.js
npm view @earendil-works/pi-coding-agent version   # 1.8.0 on 7 Dec
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select interaction_mode, runtime_mode, provider_instance_id, count(*), max(updated_at) from orchestration_v2_projection_threads group by 1,2,3"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "
with t as (select thread_id, started_at, lag(completed_at) over (partition by thread_id order by started_at) prev_end
           from orchestration_v2_projection_provider_turns where started_at > '2026-11-30'),
g as (select thread_id, (julianday(started_at)-julianday(prev_end))*1440 gap from t where prev_end is not null)
select case when gap<2 then 'a <2m' when gap<5 then 'b 2-5m' when gap<30 then 'c 5-30m' when gap<120 then 'd 30-120m' else 'e >2h' end b,
       count(*), sum((select retention from loom_thread_cache c where c.thread_id=g.thread_id)='short'),
       sum((select retention from loom_thread_cache c where c.thread_id=g.thread_id)='long')
from g group by b"
# a <2m 414 (62 short, 352 long); b 2-5m 220 (48, 172); c 5-30m 457 (93, 364); d 30-120m 152 (40, 112); e >2h 90 (28, 62)
python3 -c "import json; d=json.load(open('$HOME/.t3/cockpit/userdata/settings.json')); print(list(d['providerInstances']), [v['kind'] for v in d['usageLimitSources'].values()])"
gh issue view 600|610|639|607 --repo QuinRiva/loom
```

### vcs


```sh
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial
P=docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py
grep -n "B.5" -A20 .artifacts/pull18-measure/assign/partition.md
for p in <the 15 zone paths>; do git log --first-parent --format='%h %ad %s' --date=short $B..$U -- $p; done
python3 $P $T <path> 400        # every zone file; outputs kept in .artifacts/pull18-measure/scratch/vcs/
(cd $T; git show :1:<path>; git show :2:<path>; git show :3:<path>)   # test names: grep -cF "<name>" per stage
(cd $T; for p in <zone paths>; do echo "$p $(git show :2:$p | grep -ci loom) $(grep -ci loom $p)"; done)
git diff $B origin/main -- apps/server/src/project/ProjectService.ts apps/server/src/assets/AssetAccess.ts apps/server/src/vcs/GitVcsDriver.ts
git diff $B $U -- apps/server/src/vcs/VcsStatusBroadcaster.ts
git show afbb61924f4 -- apps/server/scripts/migrate-dev-db.ts          # #47856
git show cb1ea9a2133 --stat; git show cb1ea9a2133 -- docs/user/thread-sidebar.md packages/contracts/src/orchestrationV2.ts apps/server/src/orchestration-v2/Orchestrator.ts apps/server/src/orchestration-v2/ProviderTurnStartService.ts apps/web/src/components/ChatView.tsx
git show $U:apps/server/src/project/ThreadWorkspaceService.ts
git grep -n "ThreadWorkspaceService\|threadsMoveWorkspace\|thread.workspace.move" $U -- apps/server/src packages
git show 7c5298b96a4 --stat; git show 7c5298b96a4 -- packages/client-runtime/src/filePreview.ts apps/web/src/components/files/readBoundedDocument.ts   # #49470
git show b87b8aa91d8 -- scripts/dev-runner.ts apps/web/vite.config.ts scripts/lib/dev-share.ts   # #46519
git show 9865bccaa41 -- apps/server/src/vcs/GitVcsDriverCore.ts       # #49875
git show 59d84c03d62 -- apps/server/src/checkpointing/CheckpointStore.ts apps/server/src/vcs/VcsDriver.ts   # #48231
git show 9f28d61c0d7 -- apps/server/src/project/ProjectSetupScriptRunner.ts apps/server/src/orchestration-v2/ThreadLaunchService.ts apps/server/src/mcp/WorktreeMcpService.ts   # #49254
git diff --name-status $B $U -- apps/server/src/persistence/Migrations/
for n in 121_… 133_…; do git show $U:apps/server/src/persistence/Migrations/$n.ts | grep -iE "CREATE|ALTER|DROP|UPDATE"; done
git show $U:apps/server/scripts/migrate-dev-db.ts | sed -n 205,240p
git show $U:apps/server/src/workflows/WorkflowEngine.ts | grep -n "cluster\|Storage"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select name from sqlite_master where type='table' and (name like 'workflow%' or name like 'cluster%' or name like 'pending_settle%' or name like '%pull_request%' or name like 'scheduled%');"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*) from workflow_runs; select max(migration_id) from effect_sql_migrations;"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select json_extract(payload_json,'\$.lineage.relationshipToParent') r, count(*) from orchestration_v2_projection_threads where json_extract(payload_json,'\$.lineage.parentThreadId') is not null group by r;"
gh issue view 639 --repo QuinRiva/loom; gh issue view 609 --repo QuinRiva/loom --comments
cat /home/Carl/.t3/cockpit/caches/loom-bin/git; which -a git
grep -n "localhost\|127.0.0.1" docs/dev-site-testing.md
```

### webchat


```bash
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-4225b23f5cbea7ff
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial; B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
awk '/^### B.6/,/^### B.7/' .artifacts/pull18-measure/assign/partition.md
for f in <each B.6 path>; do python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T $f 60 3; done
git -C $T log --first-parent --format='%h %ad %s' --date=short $B..$U -- <path>
git -C $T show :1:<path> / :2:<path> / :3:<path>
git diff $B origin/main -- apps/web/src/components/chat/ThreadNow.tsx apps/web/src/components/ThreadNotificationCoordinator.tsx apps/web/src/components/ThreadRouteView.tsx apps/web/src/modelSelection.ts apps/web/src/components/chat/ComposerPendingUserInputPanel.direction.browser.test.tsx
git show 498a3b6d772 -- apps/web/src/components/chat/ThreadNow.tsx apps/web/src/components/chat/MessagesTimeline.tsx
git show 0e82795b8dc -- apps/web/src/components/ChatMarkdown.tsx
git show 17a92a4adf4 --stat; git show 17a92a4adf4 -- apps/web/src/components/chat/MessagesTimeline.tsx apps/web/src/components/ChatMarkdown.tsx apps/web/src/components/chat/TimelineWorkGroupRows.tsx
git show 2f3d2946f5e --stat
git show dd0f472a53c --stat; git show dd0f472a53c -- apps/web/src/components/chat/MessagesTimeline.tsx apps/web/src/components/chat/MessagesTimeline.logic.ts apps/web/src/components/ChatView.tsx packages/contracts/src/orchestrationV2.ts
git show $U:apps/server/src/orchestration-v2/threadHistoryPaging.ts | sed -n 603,720p
git show $U:apps/server/src/orchestration-v2/ProjectionStore.ts | sed -n 4180,4262p
git show f2da69d4fd0 --stat; git show f2da69d4fd0 -- apps/server/src/orchestration-v2/WireProjection.ts packages/contracts/src/orchestrationV2.ts packages/contracts/src/environmentHttp.ts apps/server/src/ws.ts packages/client-runtime/src/state/threads.ts
rg -n "turnItems|VisibleTurnItems|deferredWork|\.messages\b|Omitted" apps/web/src/loom packages/client-runtime/src/state/loom
rg -n "type === \"reasoning\"|\"checkpoint\"|\.files\b|\.subagents\b|\.result\b|subagent" apps/web/src/loom packages/client-runtime/src/state/loom
sed -n 1,200p $T/apps/web/src/loom/conversationJump.ts; sed -n 2195,2250p $T/apps/web/src/components/chat/MessagesTimeline.tsx
grep -n "renderChip\|className\|mediaSource" apps/web/src/loom/verifiedFileChips.tsx
git show origin/main:apps/web/src/components/ChatMarkdown.tsx | grep -n "const fileLinkChip = (" -A8
git -C $T grep -n -A12 "export function isUserAuthoredReviewComment" $U -- packages apps
git -C $T show 8ca12d08137 --stat; git -C $T show 3983cff73cf -- apps/web/src/reviewCommentContext.ts
git grep -n "parseReviewCommentMessageSegments" origin/main -- apps packages
git log --format='%h %ad %an %s' --date=short -S "<case name>" origin/main -- apps/web/src/reviewCommentContext.test.ts
for n in <case names>; do git -C $T show :1:<test> | grep -c "$n"; git -C $T show :3:<test> | grep -c "$n"; done
git -C $T show c607f13fb47 --format=%B -s
git -C $T show :3:apps/web/src/terminal-links.ts | grep -n "trimClosingDelimiters(\|emphasis"
grep -rln 'gt("' $T/apps/web/src --include=*.tsx --include=*.ts
grep -n "loom" $T/apps/web/src/components/chat/useComposerSend.ts $T/apps/web/src/components/chat/ComposerPendingUserInputPanel.tsx $T/apps/web/src/components/chat/ThreadRelationshipsControl.tsx $T/apps/web/src/components/chat/useThreadLifecycle.tsx $T/apps/web/src/components/chat/ChatComposer.tsx
sed -n 568,576p $T/packages/contracts/src/settings.ts
git -C $T show 1b9a7d73b98 -- docs/user/composer.md docs/user/keybindings.md; git -C $T show 874e0ee0c85 --stat
git -C $T grep -l "ChangedFilesTree\|onOpenTurnDiff" $U -- apps/web/src
gh issue list --repo QuinRiva/loom --label post-pull --state open --limit 50 --json number,title
gh issue view 599|601|606|608 --repo QuinRiva/loom --json body
git -C $T grep -n "Read it in full" $U -- packages
```

Commands the two child researchers used are listed in their scratch files' Commands sections.

### panels


```bash
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
for f in <the 16 B.7 paths>; do python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T $f 80; done
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/web/src/rightPanelStore.ts apps/web/src/components/files/FilePreviewPanel.tsx apps/web/src/components/DiffPanel.tsx apps/web/src/components/files/FileBrowserPanel.tsx apps/web/src/reopenClosedView.ts apps/web/src/closedViewStore.ts apps/web/src/components/RightPanelTabs.tsx apps/web/src/state/queries.ts
git log --format='%h %s' -S'RIGHT_PANEL_STORAGE_VERSION = 17' $B..$U -- apps/web/src/rightPanelStore.ts   # 99d4addcab7 (#49105)
git show 99d4addcab7 -- apps/web/src/rightPanelStore.ts
git show df9b1ab6c86 -- apps/web/src/components apps/web/src/rightPanelStore.test.ts      # #49834
git show 7c5298b96a4 -- apps/web/src/components/files/{FilePreviewPanel,LargeFilePreview,LargeTextViewer,PreviewImage,PreviewImageContent,readBoundedDocument}.tsx packages/client-runtime/src/filePreview.ts   # #49470
git show 5113a690983 -- apps/web/src/components/files/FilePreviewPanel.tsx apps/web/src/components/files/AttachmentFilePreview.tsx   # #47797
git show a4398040038 -- apps/web/src/components/DiffPanel.tsx packages/client-runtime/src/state/review.ts packages/contracts/src/git.ts packages/contracts/src/review.ts   # #48480
git show 4ec6dbaef1e 3e1c47bef29 1cd2de92718 4bc422f01a1 95d01956890 02373d69578
git diff $B origin/main -- apps/web/src/components/DiffPanel.tsx apps/web/src/state/queries.ts apps/web/src/components/RightPanelTabs.tsx
git show $U:apps/web/src/components/files/PreviewImageContent.tsx | grep -n onError
git show $U:apps/web/src/components/files/largeTextProtocol.ts | grep MAX_BYTES
git grep -n "DOCUMENT_READ_MAX_BYTES\|maxBytes" origin/main -- apps packages
git grep -n "omitWorkingTreeFiles" $U -- packages apps/web/src apps/mobile/src
git grep -n "workingTree\b.*files\|workingTree?\.files" origin/main -- apps/web/src apps/mobile/src packages/client-runtime/src
git grep -n "gt(\"" $U -- apps/web/src            # none left upstream
git show $U:apps/web/src/components/DiffPanel.tsx | grep -n "diff-header\|repositorySections.length"   # #638
git show $B:apps/web/src/components/DiffPanel.tsx | grep -n "diff-header\|repositorySections.length"
git diff --stat $B $U -- 'patches/@pierre__diffs@1.7.0-beta.4.patch'; git show {origin/main,$U}:pnpm-workspace.yaml | grep pierre   # #611
git diff $B $U -- apps/web/src/components/files/FilePreviewPanel.tsx | grep '^@@'   # DL-2700 region untouched
git show 2dd2925076 -- apps/web/src/components/files/FilePreviewPanel.tsx            # DL-2700, DL-2701
for f in DiffPanel.tsx files/FilePreviewPanel.tsx files/FileBrowserPanel.tsx; do comm -23 <(git show origin/main:apps/web/src/components/$f | grep -i loom | sed 's/^[ \t]*//' | sort -u) <(grep -i loom $T/apps/web/src/components/$f | sed 's/^[ \t]*//' | sort -u); done   # empty: every loom line present
git show $B:<test file> | grep -c "<case name>"; git log --format='%h %s' -S"<case name>" origin/main -- <test file>   # Loom vs upstream test cases
git show $U:apps/web/src/components/preview/PreviewView.browser.test.tsx | grep -n "import\|function view\|pickElement"
git show $U:apps/web/src/diffPanelStore.ts | grep -n "version:"; git show d0efc66a0ef -- apps/web/src/diffPanelStore.ts
gh issue view 611 --repo QuinRiva/loom; gh issue view 638 --repo QuinRiva/loom; gh issue view 607 --repo QuinRiva/loom; gh issue view 639 --repo QuinRiva/loom
gh issue list --repo QuinRiva/loom --label post-pull --state open
```

### sidebar


```sh
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-4225b23f5cbea7ff
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
sed -n '/### B.8/,/### B.9/p' .artifacts/pull18-measure/assign/partition.md
for f in <each B.8 path>; do python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T $f 60; done
for f in <each B.8 path>; do git log --first-parent --format='%h %ad %s' --date=short $B..$U -- $f; done
git diff $B origin/main -- apps/web/src/components/Sidebar.tsx   # and each zone file
python3 .artifacts/pull18-measure/scratch/sidebar/loomlines.py <zone files>   # Loom loom-lines missing from merged text
git show $U:packages/client-runtime/src/state/threadList.ts
(cd $T && rg -n "filterSidebarV2VisibleThreads|isTopLevelRow|sidebarHostedThreadIds|filterVisibleThreadListThreads|partitionThreadList" apps packages)
(cd $T && rg -n 'gt\("' apps/web/src); git grep -n '\$context' $U -- apps/web/src apps/mobile/src packages
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select w.role, count(*), sum(t.archived_at is null) from loom_thread_workstream w join orchestration_v2_projection_threads t on t.thread_id=w.thread_id where w.role in ('document-query','handoff-drafter') group by w.role;"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*) from peer_environment_links; select count(*) from auth_pairing_links; select count(*) from orchestration_v2_projection_subagents;"
python3 -c 'import json;print(sorted(json.load(open("/home/Carl/.t3/cockpit/userdata/settings.json"))))'
python3 - <<'EOF'   # keybindings.json order of terminal, tab and enter rules
import json; r=json.load(open('/home/Carl/.t3/cockpit/userdata/keybindings.json'))
[print(i,x) for i,x in enumerate(r) if 'enter' in x.get('key','') or x['command'].startswith(('tab.','terminal.previous','terminal.next'))]
EOF
ls ~/.t3/cockpit/userdata/secrets; hostname; cat /etc/machine-info
grep -oE "relayUrl[^,]{0,80}" /home/Carl/loom-releases/releases/20261203-085338-974b059/apps/server/dist/client/assets/publicConfig-IhKsIM72.js
git show b338d3de251 --stat; git show e8112509ad3; git show 31eda1ce8a2 --stat; git show 8623a6c9c60 -- packages/client-runtime/src/connection/registry.ts docs/user/remote-access.md
git show 370da66dec8 -- docs/user/remote-access.md docs/internals/06_t3-connect.md; git show 575f8ef55f7 --stat
git show 31b54575f6b -- packages/shared/src/keybindings.ts; git show af3aa4fb8ab -- apps/web/src/keybindings.ts; git show 874e0ee0c85 -- docs/user/keybindings.md
git diff $B $U -- apps/server/src/keybindings.ts
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/server/src/peer/ apps/server/src/auth packages/client-runtime/src/connection
(cd $T && rg -n -i workflow apps/web/src -g '!*.test.*' -g '!components/workflows/**' -g '!i18n/**')
gh issue list --repo QuinRiva/loom --label post-pull --state open; gh issue view 637; gh issue view 635; gh issue view 639
```

### packages


```bash
O=.artifacts/pull18-measure; T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
# every hunk, both sides
for p in $(sed -n '170,194p' $O/assign/partition.md | sed -E 's/^- `([^`]+)`.*/\1/'); do python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T $p 400; done
# upstream commits per path
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- <path>
# every loom line of origin/main present in the trial file (non-test files)
python3 - <path>  # set(strip(l) for l in trial) ⊇ {strip(l) for l in git show origin/main:<path> if 'loom' in l}
# un-exported names and their importers
cd $T; git show $B:<file> | grep -n <name>; git show $U:<file> | grep -n <name>; git grep -n <name> -- apps packages; git grep -n <name> origin/main -- apps packages
git log --format='%h %s' -S'<name>' $B..$U -- <file>
# tests: which cases are base, upstream, Loom
git show :1:<test> | grep -c "<case>"; git show :3:<test> | grep -c "<case>"
# shell input stored per attempt, compact flags
sed -n 1160,1260p $T/packages/client-runtime/src/state/shell.ts; sed -n 736,800p $T/packages/client-runtime/src/state/shell.ts
git show 005e2656983 -- packages/client-runtime/src/state/shell.ts
# exhaustive lists over the thread row
git grep -n "satisfies Record<Exclude<keyof\|satisfies ShellWirePolicy" -- packages/contracts/src
sed -n 2703,2781p $T/packages/contracts/src/orchestrationV2.ts; sed -n 890,960p $T/apps/server/src/orchestration-v2/ShellStream.ts
# Schema strips excess keys on encode and decode (run in the S0 worktree)
cd apps/server && node -e 'const S=require("effect/Schema");const P=S.Struct({a:S.optionalKey(S.Number)});console.log(JSON.stringify(S.encodeUnknownSync(P)({a:1,extra:2})),JSON.stringify(S.decodeUnknownSync(P)({a:1,extra:2})))'
# → {"a":1} {"a":1}
# client RPC group derives the shell decoder from the Base union
cat $T/packages/client-runtime/src/rpc/clientGroup.ts
# search scope rename and Loom's chip spreads
git show 7183ecbaaae -- packages/client-runtime/src/state/threadSearch.ts
git grep -n "Switches.filters\|filters.projectIds\|projectIds:" -- apps/web/src apps/mobile/src packages/client-runtime/src ':!*.test.*'
# #640 dependencies
git show 19fea37474c -- packages/client-runtime/src/state/loom/deploy.ts packages/client-runtime/src/state/loom/goalCommands.ts
git diff $B $U -- packages/client-runtime/src/rpc/client.ts packages/client-runtime/src/connection/driver.ts packages/client-runtime/src/connection/model.ts
# opt-in wire flags
git diff $B $U -- packages/contracts/src/orchestrationV2.ts packages/contracts/src/environmentHttp.ts packages/contracts/src/rpc.ts packages/contracts/src/server.ts | grep '^+' | grep -i 'Literal(true)\|compact\|defer\|accept'
git show 31b54575f6b -- packages/contracts/src/settings.ts
gh issue list --repo QuinRiva/loom --label post-pull --state open
```

### mobile


```sh
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-4225b23f5cbea7ff
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial
P=docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py

# every hunk, both sides
for f in $(grep -A21 '^### B.10' .artifacts/pull18-measure/assign/partition.md | grep -o '`[^`]*`' | tr -d '`'); do python3 $P $T $f 60 3; done
# Loom's delta and upstream's commits per file
git diff $B origin/main -- <path>; git log --first-parent --format='%h %ad %s' --date=short $B..$U -- <path>
git -C $T show :3:<path>        # upstream's blob, e.g. useThreadListSearchMatches.ts, queries.ts, threadListV2.ts
# moves behind the dangling imports
git show -M --name-status --format= faa07394bd2 | grep -v '^A	apps/mobile-nitro' | grep -E '^(D|R)'
git show $U:packages/client-runtime/package.json | grep -n -E 'resume-thread|work-log/thread-feed'
git log --oneline --all -- 'apps/mobile/src/features/pull-requests/PullRequestFilterMenuContext*'
# shared status model
git show $U:packages/client-runtime/src/state/threadStatus.ts
git show $U:packages/client-runtime/src/state/threadList.ts | sed -n 205,262p
git -C $T grep -n resolveThreadListV2RowStatus -- apps/mobile/src
# Nitro
git log -1 --format=%B faa07394bd2; git show --stat faa07394bd2 | head -90
gh pr view 49141|49508|49328|48707|49717|49756|49806 --repo pingdotgg/t3code --json title,body
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/mobile-nitro
git ls-tree --name-only $U .github/workflows/ | grep -i -E 'mobile|nitro|release|eas'
git show $U:pnpm-workspace.yaml | sed -n 1,10p; git show $U:apps/mobile-nitro/vite.config.ts; git show $U:apps/mobile-nitro/.gitignore
git ls-tree -r -l $U apps/mobile-nitro | awk '$5 ~ /\.(ts|tsx)$/ {s+=$4; n++} END {print n, s}'
git ls-tree -r --name-only $U apps/mobile-nitro | grep -cE '\.test\.tsx?$'
for pr in 48707 49717 49756 49806 47914 47842 35910 45130 47191 50269 49814 48714 49659 45139 49810; do …; done   # files per app per PR
git log --first-parent --oneline $B..$U -- 'patches/nitro-*' | wc -l
# Loom's phone footprint
git diff --stat $B HEAD -- apps/mobile | tail -1
git diff --numstat $B HEAD -- apps/mobile | awk '$3 ~ /\.loom\./ {a+=$1; n++} END {print n, a}'
git diff --numstat $B HEAD -- packages/client-runtime/src/state/loom | awk '{a+=$1;n++} END {print n, a}'
# native inputs and the APK build
git diff $B $U -- apps/mobile/package.json
git diff --stat $B $U -- apps/mobile/modules apps/mobile/plugins apps/mobile/app.config.ts apps/mobile/deps | tail -30
sed -n 1,520p apps/server/src/loom/deploy/mobile.ts
loom-deploy status
python3 -c "import json;print(json.load(open('/home/Carl/loom-releases/deploy.json'))['mobile'])"
grep -n '^\[apk-build\|BUILD SUCCESSFUL\|actionable tasks' /mnt/fast/loom-deploy/mobile/build.log
cat /home/Carl/.t3/cockpit/userdata/mobile-app.json
grep -n -i 'row 9\|phone\|APK' /home/Carl/.t3/cockpit/userdata/workstream-reports/thread_mcp_ba674c7e-8846-4b2a-940d-75bcf7860db7_workstream-spawn_2f0579dc-f154-4f13-b876-fa0e19b3a4ea.md
# Carl's phone use (read-only)
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "SELECT substr(client_user_agent,1,120), client_label, last_connected_at FROM auth_sessions WHERE revoked_at IS NULL AND client_device_type='mobile' ORDER BY last_connected_at DESC LIMIT 4;"
# settle paths
grep -n 'case "thread\.\|loomSettleBlockers(' apps/server/src/orchestration-v2/Orchestrator.ts
# issues
gh issue view 604 --repo QuinRiva/loom; gh issue view 635 --repo QuinRiva/loom
gh issue list --repo QuinRiva/loom --label post-pull --state open
```

### migrations


```bash
U=4cf5a21959a864e427b32ad3c3f442f25f49942c; B=46f558a487060d83b64b0415d1900e8199e7dfe2; T=../t3-a0a3cd60-pull18-trial
D="file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro"
git show $U:apps/server/src/persistence/Migrations.ts | cmp - $T/apps/server/src/persistence/Migrations.ts   # nothing
git ls-tree --name-only $U apps/server/src/persistence/Migrations/ | grep -E '/1(2[1-9]|3[0-3])_'
for f in …121..133…; do git show $U:$f; git log --first-parent --format='%h %ad %s' --date=short $B..$U -- $f | tail -1; done
git show $U:apps/server/src/orchestration-v2/messageSearchIndex.ts
git show $B:apps/server/src/orchestration-v2/messageSearchIndex.ts | grep -n TRIGGER   # 3 triggers; $U: 5
git show $U:apps/server/src/orchestration-v2/toolOutputImageBytes.ts
sed -n '/export const runAllMigrations/,/^});/p' $T/apps/server/src/persistence/LoomMigrations.ts   # upstream lane, then fork lane
node -e '…in-memory: trigger writing a dropped table; UPDATE / RENAME / DROP COLUMN fail, INSERT / ADD COLUMN pass…'   # SQLite 3.54.1
sqlite3 "$D" "SELECT MAX(migration_id) FROM effect_sql_migrations; SELECT MAX(migration_id) FROM loom_sql_migrations;"   # 120, 1073
ls -la ~/.t3/cockpit/userdata/statev2.sqlite*; df -h / /mnt/fast ~/.t3/cockpit/userdata; mount | grep -E 'fast|sdb1|sda '
sqlite3 "$D" "SELECT name,type,tbl_name FROM sqlite_master WHERE name LIKE '%message_search%' OR name='idx_orch_command_receipts_sequence'"
sqlite3 "$D" "SELECT name, tbl_name FROM sqlite_master WHERE type='trigger'"
sqlite3 "$D" "SELECT COUNT(*) FROM agent_feedback; … workflow_runs; workflow_run_references; scheduled_tasks; orchestration_v2_projection_threads; orchestration_v2_projection_runs; orchestration_command_receipts; orchestration_v2_projection_turn_items; orchestration_events"
sqlite3 "$D" "SELECT name, COUNT(*), SUM(pgsize), SUM(payload) FROM dbstat WHERE name='<t>' AND aggregate=TRUE"   # scratch/migrations/dbstat.txt
sqlite3 "$D" "SELECT type, COUNT(*), SUM(LENGTH(payload_json)) FROM orchestration_v2_projection_turn_items GROUP BY type"
sqlite3 "$D" "SELECT COUNT(*), SUM(LENGTH(payload_json)), MAX(LENGTH(payload_json)) FROM orchestration_v2_projection_turn_items WHERE type='dynamic_tool' AND instr(payload_json,'image')>0 AND json_valid(payload_json)"   # 14280|93002485|741418
sqlite3 "$D" "SELECT COUNT(DISTINCT ti.rowid) FROM orchestration_v2_projection_turn_items ti, json_tree(ti.payload_json,'\$.output') jt WHERE ti.type='dynamic_tool' AND instr(ti.payload_json,'image')>0 AND json_valid(ti.payload_json) AND jt.key IN ('data','blob','base64') AND jt.type='text' AND LENGTH(jt.atom)>=64"   # 0
sqlite3 "$D" "…same over orchestration_events (133's WHERE)…"   # 0
node .artifacts/pull18-measure/scratch/migrations/time133.mjs   # {"turnItems":{"pages":72,"rows":14281,"withBody":0,"ms":1688..2239},"events":{"rows":11,"ms":92}}
sqlite3 "$D" "SELECT COUNT(*), SUM(json_type(payload_json,'\$.pullRequests[0]') IS NOT NULL) FROM orchestration_v2_projection_threads WHERE deleted_at IS NULL"   # 8400|212
sqlite3 "$D" "EXPLAIN QUERY PLAN SELECT command_id FROM orchestration_command_receipts WHERE aggregate_kind='thread' AND aggregate_id IN ('x')"
rg -n "orchestration_command_receipts|result_sequence" $T/apps/server/src
git diff $B $U -- apps/server/src/serviceLauncher.ts apps/server/src/cloud/serviceProtocol.ts apps/server/src/cloud/pinnedRuntime.ts
rg -n "decodeServiceState|SERVICE_LAUNCHER_PROTOCOL" $T/apps/server/src/loom
loom-deploy status --json; cat ~/loom-releases/deploy.json; tail -5 ~/loom-releases/deploy-history.jsonl
P=$(systemctl --user show -p MainPID --value loom-cockpit); ps -o lstart= -p $P; tr '\0' ' ' </proc/$P/cmdline; uptime -s
cat ~/.t3/cockpit/runtime/service-state.json; readlink ~/loom-releases/current
journalctl --user -u loom-cockpit --since "2026-12-01 21:00" | grep -E 'loom-runner|Upgrading database|Listening on|handing off'
systemctl --user cat loom-slack-bridge; ls -la ~/loom-bridge-releases/current/node_modules/@t3tools
rg … "from \"@t3tools/contracts\"" ~/loom-bridge-releases/current/src   # 21 names; WS_METHODS.* 6 keys; all present in $T/packages/contracts
git show $r:pnpm-workspace.yaml | grep effect   # 4.1.6 (origin/main) -> 4.2.0 ($U, #47767)
git log --first-parent --format='%h %ad %s' --date=short 974b0599ecf..origin/main   # #650 only
git show --stat 974b0599ecf^2; git ls-remote origin cockpit-live main
git show origin/t3/pull-17-post-deploy-readback:recaps/pull-17-post-deploy/recap.mdx
gh issue view 613 --repo QuinRiva/loom --json body,comments; gh issue view 639 --repo QuinRiva/loom --json body
du -sh /mnt/fast/loom-deploy/*; free -g
```

### tools


```
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
tools() { git grep -o 'Tool\.make([^,]*' "$1" -- apps/server/src/mcp/toolkits ':!*.test.ts' | cut -d: -f2-; }; diff <(tools $B) <(tools $U)
all() { git grep -h -o 'Tool\.make("[^"]*"\|Tool\.make([A-Za-z_.]*' "$1" -- apps packages ':!*.test.ts' ':!*.test.tsx' | sort; }; diff <(all $B) <(all $U) && echo SAME; all $U | wc -l
git grep -n 'Tool\.make\|Toolkit\.make\|addTool(' $U -- apps packages ':!*.test.ts' | grep -v apps/server/src/mcp/toolkits
git diff --name-status $B $U -- apps/server/src/mcp | grep -v '^M'
git diff $B $U -- apps/server/src/mcp/toolkits/*/tools.ts
git diff $B $U -- packages/contracts/src ':!*.test.ts' | grep -n '^[-+].*description'
for c in 8b88237213b 797fc4471c1 a3ec5c2e55c 2fa9cfc8104 d7a0bf6323f; do git show $c -- apps/server/src/provider/agentContextBudget.json | grep '^[-+] '; done
git show $U:docs/user/tools.md
git grep -n 'mcpServers\|McpProviderSessionTools\|\.tools\b\|disabledSkills' origin/main -- packages/provider-pi ':!*.test.ts'
grep -n 'mcpSession' packages/provider-pi/src/server/mcpInjection.ts
git show $U:apps/server/src/orchestration-v2/ProviderSessionManager.ts | grep -n -i 'gateway'
git diff $B $U -- packages/contracts/src/settings.ts | grep -n -A6 gateway
python3 (key names only) over ~/.t3/cockpit/userdata/settings.json, ~/.claude.json mcpServers keys; grep -n '^\[mcp_servers' ~/.codex/config.toml
grep -n 'withMessageSenderNote\|loom' $T/apps/server/src/orchestration-v2/ProviderTurnStartService.ts $T/apps/server/src/orchestration-v2/ProviderTurnControlService.ts
grep -n 'ORCHESTRATION_INSTRUCTIONS\|PULL_REQUEST_LINKING\|loom' $T/packages/provider-pi/src/server/mcpExtensionSource.ts
git diff $B $U -- packages/provider-pi/src/server/mcpExtensionSource.ts packages/provider-pi/src/server/adapter.ts packages/provider-pi/src/server/mcpInjection.ts
git diff $B $U -- packages/provider-core/src/server/attachmentPrompt.ts packages/provider-core/src/server/runtimeInstructions.ts packages/provider-core/src/server/orchestrationInstructions.ts packages/provider-core/src/server/textGenerationPrompts.ts
git diff $B $U -- packages/shared/src/composerContextReferences.ts
git diff --name-status $B $U -- apps/server/src/persistence/Migrations | grep -v test
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- apps/server/src/workflows apps/server/src/mcp/toolkits/workflow
git grep -l 'pi_global: *true' origin/main -- skills/; git diff $B $U -- skills/ .agents/ AGENTS.md
grep -n 'WorkflowToolkit\|PULL_REQUESTS = \|UPSTREAM_WITHHELD_TOOLS = ' $T/apps/server/src/mcp/toolkits/workstream/families.ts
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select interaction_mode, runtime_mode, count(*), sum(updated_at > datetime('now','-14 days')) from orchestration_v2_projection_threads group by 1,2;"
gh issue list --repo QuinRiva/loom --label post-pull --state open --limit 50 --json number,title
```

### search


```sh
B=46f558a487060d83b64b0415d1900e8199e7dfe2; U=4cf5a21959a864e427b32ad3c3f442f25f49942c
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial
git log --first-parent --format='%h %ad %s' --date=short $B..$U -- '*hreadSearch*' '*essageSearch*' '*thread_search*' '*hread-search*' '*ThreadListSearch*' '*recentSearch*'
grep -iE 'search' .artifacts/pull18-measure/upstream-log.txt
git show --stat cd5733feec3 2d5730fe152 7183ecbaaae
git show cd5733feec3 -- packages/contracts apps/server/src/orchestration-v2/http.ts apps/server/src/orchestration-v2/threadHistoryPaging.ts packages/client-runtime/src/state/threadCommands.ts packages/client-runtime/src/state/threadHistoryHttp.ts apps/web/src/components/ChatView.tsx apps/web/src/components/chat/useThreadFindNavigation.ts apps/web/src/components/chat/citationProcedure.ts apps/mobile/src/features/threads/ThreadFeed.tsx apps/mobile/src/features/threads/ThreadRouteScreen.tsx
git show 7183ecbaaae -- apps/server/src/orchestration-v2/messageSearchIndex.ts apps/server/src/persistence/Migrations.ts packages/client-runtime/src/state/threadSearch.ts packages/client-runtime/src/state/threadList.ts packages/shared/src/paletteSearch.ts apps/web/src/components/Sidebar.tsx apps/web/src/state/queries.ts apps/mobile/src/features/threads/useThreadListSearchMatches.ts apps/mobile/src/features/threads/threadListV2.ts apps/mobile/src/state/queries.ts apps/web/src/components/CommandPalette.logic.ts apps/web/src/components/CommandPaletteThreadItems.tsx apps/web/src/components/CommandPalette.tsx
git show 2d5730fe152 -- apps/web/src/components/Sidebar.tsx apps/web/src/components/sidebar/SidebarThreadHeader.tsx apps/web/src/searchQueryHistoryStore.ts packages/client-runtime/src/searchQueryHistory.ts apps/mobile/src/features/home/useThreadSearchHistory.ts apps/mobile/src/features/home/HomeRouteScreen.tsx
git show 17fc05cd9b4 -- apps/web/src/components/CommandPalette.logic.ts packages/shared/src/paletteSearch.ts
git show $U:apps/server/src/persistence/Migrations/130_CleanMessageSearchIndex.ts
git show $U:apps/server/src/orchestration-v2/messageSearchIndex.ts
git show $U:packages/shared/src/paletteSearch.ts | grep -n 'export function rankMessageMatches' -A 75
git diff $B $U -- apps/server/src/orchestration-v2/ThreadSearch.ts
git diff $B origin/main -- apps/server/src/orchestration-v2/ThreadSearch.ts
git grep -n 'orchestration_v2_message_search' $U -- apps packages
git grep -n 'createMessageSearchTriggers\|recreateMessageSearchTriggers\|rebuildMessageSearch' $U -- apps packages
git grep -n 'messageHitsQuery' $U -- apps
sed -n 360,480p $T/apps/server/src/orchestration-v2/ThreadSearch.ts; sed -n 560,1060p $T/apps/server/src/orchestration-v2/ThreadSearch.ts
sed -n 100,260p $T/packages/client-runtime/src/state/threadSearch.ts
sed -n 1290,1360p $T/apps/web/src/components/Sidebar.tsx; sed -n 1490,1800p $T/apps/web/src/components/Sidebar.tsx
sed -n 705,745p $T/apps/web/src/components/ChatView.tsx
python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T apps/mobile/src/features/threads/useThreadListSearchMatches.ts 60
python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T apps/web/src/components/CommandPalette.logic.ts 30
python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py $T apps/web/src/state/queries.ts 4
grep -rn 'ThreadSearch\.layer\|ThreadSearchLoom' $T/apps/server/src --include=*.ts
grep -n 'rebuildThreadSearchIndex\|rebuildMessageSearch' $T/apps/server/src/persistence/DatabaseMaintenance.ts
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "SELECT json_extract(payload_json,'\$.lineage.relationshipToParent'), (json_extract(payload_json,'\$.lineage.rootThreadId') = thread_id), archived_at IS NOT NULL, deleted_at IS NOT NULL, json_type(payload_json,'\$.delegatedFrom'), json_extract(payload_json,'\$.handoff.state'), json_extract(payload_json,'\$.lineage.sideChat'), json_extract(payload_json,'\$.lineage.workflowStep'), count(*) FROM orchestration_v2_projection_threads GROUP BY 1,2,3,4,5,6,7,8 ORDER BY 9 DESC;"
sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "SELECT type, name FROM sqlite_master WHERE name LIKE 'orchestration_v2_message_search%' OR name LIKE 'loom_thread_search%'; SELECT max(migration_id) FROM effect_sql_migrations; SELECT migration_id,name FROM loom_sql_migrations WHERE migration_id = 1065;"
node .artifacts/pull18-measure/scratch/search/dangling-trigger.mjs
gh issue view 598 --repo QuinRiva/loom; gh issue view 604 --repo QuinRiva/loom; gh issue list --repo QuinRiva/loom --label post-pull --state open
```

### overlap


```bash
# inputs and totals
python3 -c "import json;d=json.load(open('.artifacts/pull18-measure/silent-overlap.json'));print(len(d),sum(len(r['missing']) for r in d),sum(len(r['lost']) for r in d),sum(len(r['gained']) for r in d),sum(r['added'] for r in d),sum(r['head'] for r in d))"
git diff -M --name-status 46f558a487 4cf5a21959 > .artifacts/pull18-measure/scratch/overlap/up-ns-M.txt
git diff --name-only 46f558a487 HEAD   # Loom-changed files, intersected with R and D rows
# scans (all under .artifacts/pull18-measure/scratch/overlap/)
python3 near_all.py            # Loom hunks, near-upstream counts
python3 orphans.py; python3 orphans2.py; python3 undeclared.py; python3 undeclared2.py
git grep -h -o -w -E '[A-Za-z_][A-Za-z0-9_]{4,}' <rev> -- '*.ts' '*.tsx' '*.mts' '*.mjs' ':!.repos' | sort -u   # B.tokens, U.tokens; then globalorphans.py
python3 dupes.py; python3 pipes.py
python3 lostdecls.py
python3 conflict_imports.py    # runs tools/imports.py, then checks Loom-added imports in conflicted files' stage 2
bash renamed-importers.sh; bash ri2.sh
python3 cuttests.py            # Loom cases in silently merged test files #49319 cut
bash testcounts.sh             # files and case lines per area at B, U, HEAD, trial
python3 tables.py              # Appendix C tables
# point checks
git show 46f558a487:apps/server/src/workspace/WorkspaceEntries.test.ts | grep -n TestClock
git show 46f558a487:packages/client-runtime/src/state/assets.test.ts | grep -n "import.*Cause"
git log --first-parent --format='%h %s' -S'TestClock' 46f558a487..4cf5a21959 -- apps/server/src/workspace/WorkspaceEntries.test.ts
git grep -c MISSING_FILE_ACCESS_MESSAGE <rev> -- apps packages
git grep -c -E '\b(msg|gt)\("[^"]*\{[A-Za-z]+\}[^"]*",' <rev> -- apps/web/src apps/mobile/src
git show 4cf5a21959:apps/server/src/orchestration-v2/ThreadSettlementService.ts | sed -n 185,200p
git log --first-parent --format='%h %s' -S'Snooze defers inactivity settlement only' 46f558a487..4cf5a21959
git for-each-ref refs/t3/ --format='%(refname)' | cut -d/ -f1-3 | sort | uniq -c; git show-ref --head | wc -c
git show --name-status --format= c4c0b716c2e | awk '$1=="D"{print $2}' | grep -vE '\.test\.(ts|tsx)$'
git grep -n fakeWsl HEAD -- apps packages
for n in 640 642 644 645 646 647 648 649 650; do c=$(git log --first-parent --format=%H --grep="Merge pull request #$n " origin/main | head -1); git diff --name-only $c^1 $c | grep -Fxf .artifacts/pull18-measure/both-modified-automerged.txt; done
gh issue list --repo QuinRiva/loom --label post-pull --state open --limit 50 --json number,title
```
