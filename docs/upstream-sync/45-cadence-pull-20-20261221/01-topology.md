## 1. Topology and invariants

- **Branch:** `t3/weekly-upstream-pull-2`, the orchestrator's worktree
  (`/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da`). It
  carries this runbook commit on top of `origin/main` `afeeac241a2`.
- **First parent of the merge:** the branch tip after S0 (this runbook
  commit), whose first-parent line is `origin/main`
  `afeeac241a29c95f49a21fe42bc2441e5df76edd` (PR #733, 22 Dec). **The cockpit
  does not run that commit.** It runs release `20261217-115828-8124321` (sha
  `8124321d47a`, launcher `100.20261217.1`, protocol 4; `loom-deploy status
  --json`, 22 Dec), which is six Loom merges behind: #701, #714, #731, #726,
  #699 and #733 are on `main` and not deployed, so this pull's deploy carries
  them ([`deploy.md`](deploy.md)). If `origin/main` moves before S1 opens,
  merge it in (never rebase) and add a DL row; re-run the sizing only if a
  merged PR touches a conflicted path. **PR #727 is the one known case**
  (§2.3): if Carl ships it before S1 opens, the lead merges `origin/main`
  first, re-makes the trial worktree with §1's merge command, and the
  conflict set is the 125 paths of `.artifacts/pull20-measure/pr727/` (the
  zone files mark the 14 paths that vanish and the three whose marker count
  changes).
- **Second parent:** upstream `main` pinned at
  `a2c6aa2394b46c8830c8734fe9123af3617a30bf` (2026-12-21 14:04 −0800,
  "fix(terminal-ghostty): link the path after an Elixir diagnostic's └─ marker
  (#62455)"). Upstream moves about 450 commits a day this week and had moved
  past the pin ten minutes after it was taken; hold the pin (DL-902's
  precedent) unless a later commit touches a Loom seam S1 would otherwise
  resolve twice.
- **Merge-base:** `349fb6fb16e912613cc789b375b16a283e10d3db` =
  `UPSTREAM_BASE` (pull 19's target; verified with `git merge-base HEAD
  a2c6aa2394b46c8830c8734fe9123af3617a30bf`).
- **Never rebased.** The branch lands with `pnpm ship --merge-only`.
- **Merge command:**
  `git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff a2c6aa2394b46c8830c8734fe9123af3617a30bf`.
  It is run once, by the S1 lead, in this worktree.
- **Nobody fetches `upstream` (DL-3503, restated).** The pinned commit is in
  the object store (`git cat-file -t a2c6aa2394b46c8830c8734fe9123af3617a30bf`
  prints `commit`) and the lead merges the SHA, not the ref. A fetch of
  `upstream` killed mid ref-update on 14 Dec left 210 stale `refs/**/*.lock`
  files in the shared `.git`, after which every fetch exited 0 while the ref
  stayed stale. `git fetch origin` is short and safe in the foreground; any
  other fetch runs under `bg_start` and is followed by `find "$(git rev-parse
  --git-common-dir)/refs" -name '*.lock'` (expect nothing). **The S1 lead's
  opening compares `git ls-remote origin refs/heads/main` with `git rev-parse
  origin/main` before it merges**, so a stale local ref cannot become the
  first parent.
- **One merge, one merge commit (§2, §7.2).** The merge stays uncommitted
  while S1 resolves. Only the S1 lead runs git commands that write the index
  or the tree. Nobody runs `git stash`, `git merge --abort`, `git reset` or a
  branch switch in this worktree while S1 is open. **Whoever writes the
  rulings document for Carl runs no git write while the merge is open, and
  the closing lead does not stage that directory** (pull 19's index held an
  empty blob for the runbook's `README.md` at ship time, cause unknown; the
  shipper's brief therefore also checks `git diff --cached` is empty before
  it ships).
- **Catch-up merges are standing steps (DL-3003, restated).** `origin/main`
  moved during pulls 17, 18 and 19. This pull has two: a catch-up merge of
  `origin/main` as S3's first step, and a final catch-up plus a `git ls-remote
  origin refs/heads/main` check immediately before the shipper. Each is a
  merge, never a rebase, with a semantic check of any PR that touches a file
  the pull resolved (Appendix C's open-PR table says where to look).
- **Migration lanes:** `apps/server/src/persistence/Migrations.ts`
  auto-merges and is byte-identical to upstream's in the trial (`cmp`).
  Upstream adds **138 to 173** (thirty-six) and edits 134, which the cockpit
  has already run (§5.5). Loom's lane on `origin/main` runs to **1078
  `ClearLooksWedgedFlags`**, which the cockpit has not yet run. Whether this
  pull adds or edits a fork migration is §5.5's to say; a Loom PR that needs
  a number during the pull (open PR #708) takes 1079 or later and the
  catch-up merge checks for a duplicate id.
- **Every Loom hunk in an upstream file carries `// loom:`.** `pnpm ship`
  enforces it (`docs/upstream-sync/pull7-tools/unmarkedsweep.sh`). Files that
  cannot carry a marker are listed in §8.2.
- **The trial-merge worktree**
  `/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial` (a `git
  worktree` of this repo on a detached `origin/main` `afeeac241a2`, mid-merge)
  is measurement-only: S1 merges in _this_ worktree, and the lead removes the
  trial worktree (`git worktree remove --force <path>`) once S1 has
  committed. Until then it is the reference every zone file's "@line" numbers
  point at. In pulls 18 and 19 the real merge's conflicted files were
  byte-identical to the trial's apart from the `>>>>>>>` label, so the line
  numbers held.
- **`.repos/` is noise in every listing.** Upstream moved a vendored
  reference this week: 18,846 of the trial's 33,038 status lines are renames
  under `.repos/alchemy-effect`. Nothing there is Loom's. Any command that
  walks the staged set or the rename list carries `-- . ':!.repos'`
  (Appendix A's captures do).
- **No installs before the lead's lockfile step.** The merged tree's
  dependencies arrive with upstream's `pnpm-lock.yaml`; `vp i` after `git
  checkout --theirs pnpm-lock.yaml` and B.1's manifest lines is the first
  install on the merged tree (DL-1220). The worktree's current `node_modules`
  cannot type-check or lint the merged tree and proves nothing about it.
- **"Types are clean" is `vp run check`** (the tree) or `vp run check
  <paths>` (part of it). `vp run typecheck` does not exist, and plain `vp
  check` and `vp lint` stop on an unknown plugin (DL-3507, restated). S1 runs
  no check on the half-merged tree; the lead's close runs it once after the
  commit and records the counts, not gated.
- **Suites run from the package directory.** `vp test run <dir>` from the
  repo root matches by substring and collects gitignored scratch copies under
  `.artifacts/`.
- **The document linter is checked at S1's close (DL-3004, restated):** `node
  apps/web/scripts/lint-plan.mjs recaps/pull19-rulings/recap.mdx` straight
  after the merge commit. On `origin/main` on 22 Dec it exits 0 with 0 errors
  and 1 warning.
- **Disk is no longer the first constraint.** `/` has 223 GB free (85% used;
  it was 44 GB at the end of pull 19) and `/mnt/fast` 74 GB. Every session
  still runs `df -h / /mnt/fast` before an install, a build or a slice and
  stops under 15 GB free on `/` (§12).
- **Captures** are in `.artifacts/pull20-measure/` in this worktree
  (gitignored; Appendix A reproduces them). The measurement scripts are this
  runbook's [`tools/`](tools/), pull 19's with `BASE` and `UP` defaulting to
  this pull's commits.
