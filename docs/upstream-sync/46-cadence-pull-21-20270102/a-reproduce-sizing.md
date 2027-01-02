## Appendix A: reproduce the sizing

Run from this worktree's root unless a line says otherwise. `T` is the
mid-merge trial worktree (read-only), `O` the capture directory (gitignored),
`R` this runbook's directory. Numbers after `#` are what S0 measured on sloth
on 2 Jan 2027. Nothing here needs an install except the two oxc scans, which
borrow the running release's copy of the parser. None of it is heavy (§13).

```sh
T=/home/quinriva/.t3/loom-home/worktrees/loom/t3-a8aeb433-pull21-trial
O=.artifacts/pull21-measure
R=docs/upstream-sync/46-cadence-pull-21-20270102
B=a2c6aa2394b46c8830c8734fe9123af3617a30bf; U=acf6a7af00a8fcd76aad98a350a33bca03e21563
export BASE=$B UP=$U                                          # read by tools/*.py

git rev-parse origin/main HEAD                                # 70ca76973934… twice
git ls-remote origin refs/heads/main                          # 70ca76973934…
git cat-file -t $U                                            # commit (the pin is in the object store; nobody fetches upstream)
find "$(git rev-parse --git-common-dir)/refs" -name '*.lock'  # nothing
git merge-base HEAD $U                                        # a2c6aa2394… (= UPSTREAM_BASE)
git rev-list --count --first-parent $B..$U                    # 3153 (all first-parent)
git log -1 --format='%H %ci %s' $U                            # acf6a7af00… 2027-01-01 15:03:28 -0800 fix(web): renaming a thread in the narrow sidebar keeps focus on its row (#70826)
git diff --shortstat $B $U -- . ':!.repos'                    # 7202 files, +510126/−456031
git log --first-parent --format='%h %s' $B..$U > $O/upstream-log.txt
sed -E 's/^[0-9a-f]+ ([a-z0-9]+)(\(([^)]*)\))?!?:.*/\1/' $O/upstream-log.txt | sort | uniq -c | sort -rn   # fix 2604, perf 353, feat 99, ci 26, test 20, refactor 17, docs 14, chore 14, revert 3
python3 $R/tools/composition.py $O > $O/composition.md       # source +291,107/−102,765 (4,925 files) · tests +120,075/−33,139 (1,704) · translation catalogues +61,674/−245,462 (44) · generated +20,110/−61,749 (22) · config, CI, assets +11,768/−4,674 (181) · lockfile +1,872/−1,236 · fixtures +1,839/−2,824 · docs +1,681/−4,182
# files per commit, without reading file contents (a partial clone: --shortstat would download every version)
git log --first-parent --format='@%h %s' --name-only $B..$U -- . ':!.repos' | awk '/^@/{if(s)print n"\t"s; s=substr($0,2); n=0; next} NF{n++} END{print n"\t"s}' | sort -rn > $O/upstream-biggest.txt
#   #64051 contracts barrel removed 4,184 · #64050 Effect sub-barrel lint 1,354 · #62970 dead code removed 340 · #67294 captains 257 · #70499 mobile cold launch 184 · #65586 provider settings 174 · #62568 right-to-left text 135 · #68584 mobile Environments 117 · #64534 Copilot provider 114 · #56412 telemetry tiers 110 · #56858 Wrapped 104

# The trial merge: a git worktree on a detached origin/main, made and merged by S0 (2 s; the object store already held the files)
git worktree add --detach $T 70ca76973934c08c5d68617caec9ae8d3182c478
(cd $T && git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff $U)   # exit 1; output in $O/merge-output.txt
(cd $T && git diff --name-only --diff-filter=U > $OLDPWD/$O/unmerged.txt && git status --porcelain > $OLDPWD/$O/status-porcelain.txt)
wc -l < $O/unmerged.txt                                       # 211
grep -E '^(UD|DU|AU|UA|AA|DD) ' $O/status-porcelain.txt       # 2 UD: apps/web/src/components/settings/ProviderInstanceCard.tsx, packages/contracts/src/index.ts (209 UU)
grep -c ' \.repos/' $O/status-porcelain.txt                   # 0: nothing under .repos/ this week
cmp <(git show $U:apps/server/src/persistence/Migrations.ts) $T/apps/server/src/persistence/Migrations.ts   # identical

# Captures against the mid-merge worktree (pull 9's tools write into $O; cwd = $T, $O absolute)
(cd $T && A=$OLDPWD/$O && P=$OLDPWD/docs/upstream-sync/pull9-tools \
  && git rev-parse HEAD > $A/ours.txt && echo $U > $A/theirs.txt && git merge-base HEAD $U > $A/base.txt \
  && git -c diff.renameLimit=30000 diff --name-status $B $U -- . ':!.repos' > $A/upstream-namestatus.txt \
  && git -c diff.renameLimit=30000 diff --name-status $B HEAD -- . ':!.repos' > $A/loom-namestatus.txt \
  && git status --porcelain=v2 > $A/status-v2-full.txt && grep -v ' \.repos/\|\t\.repos/' $A/status-v2-full.txt > $A/status-v2.txt \
  && git ls-files -u > $A/ls-files-u.txt \
  && python3 $P/classify.py $A && python3 $P/automerged.py $A && python3 $P/dangling.py $A && python3 $P/zones.py $A > $A/zones.md)
#   -> conflicted 211; both-modified automerged 282; lost-ours 10 files (Appendix C)
python3 $R/tools/hunks.py $T $O                               # 211 files, 436 hunks: 372 c / 52 o / 10 B / 2 A -> $O/hunks.json, hunks.md (36 hunks are pnpm-lock.yaml)
python3 $R/tools/peek.py $T <path> 40                         # both sides of each hunk of one file
python3 $O/assign/zones.py                                    # 211 paths, each in exactly one of b01..b10 -> $O/assign/assignment.json
python3 $O/assign/partition.py                                # Appendix B's index and the lane sizes -> $R/b-conflict-partition.md
#   tests (tests, stories, test kits, benchmarks) 34 paths, 45 hunks · 22 translation catalogues, one identical 3-line hunk each
#   lane sizes in pull-15 units: core 0.48 · server 0.74 · chat 0.76 · sidebar 0.41 · packages 0.46 · lead 0.13 opening
python3 $R/tools/overlap.py $O $T                             # 282 files; 1,098 loom lines merged vs 1,098 at HEAD; 0 files differ; 6,959 Loom-added lines, 0 missing
python3 $R/tools/near.py $O $T                                # 1,024 Loom hunks; 120 with an upstream change within 6 lines, in 79 files; rank H 37 / M 73 / L 172 -> $O/near.json, near.md
python3 $O/assign/appendixc.py > $O/appendixc-tables.md       # Appendix C's two tables, with the zone files' pointers folded in
python3 $R/tools/imports.py $T $O/loom-only-imports.md        # Loom-only 982 (894 Loom's own); 554 "broken": 519 the contracts root (507 files), 31 fixture strings in evals/*/cases.ts, 4 real (Appendix D); 4 Loom-added root imports in silently merged files; 28 names in 12 conflicted files that Loom-only files import
OXC_ROOT=$HOME/loom-releases/current node $R/tools/oxcsweep.mjs $T    # swept 273 | errors 0
OXC_ROOT=$HOME/loom-releases/current node $R/tools/astdupes.mjs $T    # files 273 | hits 0
python3 $R/tools/nsimports.py $T > $O/nsimports.txt           # files 1167, hits 106: span names and test-kit method lists, read by hand (Appendix C)
python3 $R/tools/localorphans.py $T > $O/localorphans.txt     # 3 lines (Appendix C)
(cd $T && git grep -lE "from \"@t3tools/contracts\"|import\(\"@t3tools/contracts\"\)" -- . ':!.repos' ':!docs' ':!plans' ':!recaps' ':!explainers' | wc -l)   # 550 files still import the contracts root: 39 conflicted, 4 silently merged, 507 Loom-only
(cd $T && git grep -lE "^import (type )?\{[^}]*\} from \"effect(/[a-z]+)*\";?$" -- apps packages scripts evals oxlint-plugin-t3code | wc -l)   # 82 files with an Effect sub-barrel import in the trial

# The whole runbook tested at once: every scratch resolution overlaid on a copy of the trial, the two rewriters, every proof
bash $O/assign/assemble.sh                                    # 253 files changed by the eight scratch resolutions; markers left in 0 files; contractsbarrel rewritten 509, effectbarrels 75, second runs 0;
                                                              # proofs: 365 ok, 0 not ok (b01 29, b02 29, b03 41 and 5, b04 33, b05 29, b06 43, b07 37, b08 45, b09 33, b10 41); Appendix E 217 checks, 1 not met (UPSTREAM_BASE); names: nothing
(cd $T && ../t3-a8aeb433-7b70ddd1f79c8966/$R/tools/proofs.sh | grep -E '^b')   # on the unresolved trial: 155 ok, 210 not ok

# Loom's own week, open PRs, open post-pull issues
git log --first-parent --oneline a23313f1bf..origin/main | wc -l      # 13 merges since pull 20's own (#738): #739 … #760
git log --first-parent --oneline 2ef05e5958..origin/main | wc -l      # 12 not yet in sloth's running release
gh pr list --repo QuinRiva/loom --state open --limit 80 --json number,title,headRefName,updatedAt,mergeable -q '.[]|"#\(.number)\t\(.updatedAt[0:10])\t\(.mergeable)\t\(.headRefName)\t\(.title)"' > $O/open-prs.txt   # 16
gh issue list --repo QuinRiva/loom --label post-pull --state open --limit 50 --json number,title,updatedAt -q '.[]|"#\(.number)\t\(.updatedAt[0:10])\t\(.title)"' > $O/post-pull-issues.txt   # 8
# PR #727 (the cut of Loom's own tests): open, and GitHub reports it conflicting with main
git diff --name-status origin/main...origin/t3/audit-loom-test-value > $O/pr727-namestatus.txt   # 374: 124 D, 249 M, 1 A
git merge-tree --write-tree --name-only --no-messages origin/main origin/t3/audit-loom-test-value | tail -n +2 | wc -l   # 19 paths conflict with main today
#   it touches 17 of this pull's conflicted paths and 29 silently merged files

# This machine
free -g                                                       # 22 total, 11 available; swap 7 of 7 used
nproc                                                         # 12
systemctl --user show loom-home.service -p OOMPolicy -p MemoryMax    # OOMPolicy=stop, MemoryMax=infinity
$R/tools/heavy.sh probe-ok 512M git rev-parse --short HEAD    # the wrapper's six probes are in §13; heavy.log has their lines
export PATH="$HOME/.cache/loom-pull21/node-v26.15.1-linux-x64/bin:$PATH"; node -v   # v26.15.1 (without the prefix: v26.7.0)
cat ~/loom-releases/deploy.json; readlink ~/loom-releases/current   # the service's Node 26.13.1 path; release 20261223-044951-2ef05e5
df -h /                                                       # 742 GB free
git worktree list | wc -l                                     # 10 with the trial
```

The research threads' findings are `O/findings/<key>.md`, one per area, each
ending with the commands behind its numbers: `features` (upstream's week for
the user, agent tools, captains), `deploy` (config, toolchain, migrations, the
deploy), `carry` (pull 20's outcomes, standing rulings), `core`, `servplat`,
`pi`, `webchat`, `panelspkgs`, `sidebar`, `mobiledocs` (the zone files), and
`codemod` (the two import rewriters). What the runbook needs from them is
copied into it.
