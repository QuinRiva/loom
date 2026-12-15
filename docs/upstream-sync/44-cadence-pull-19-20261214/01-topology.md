## 1. Topology and invariants

- **Branch:** `t3/next-upstream-pull-round`, the orchestrator's worktree
  (`/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-4593b14fcd476d6f`). It
  carries this runbook commit on top of `origin/main` `881948a257`.
- **First parent of the merge:** the branch tip after S0 (this runbook
  commit), whose first-parent line is `origin/main`
  `881948a25780d6a212425786f727a87840d9bba7` (PR #715, 9 Dec). **The cockpit
  runs exactly that commit**: release `20261209-025312-881948a`, launcher
  `100.20261209.1`, protocol 4 (`loom-deploy status --json`, 14 Dec). Nothing
  is waiting to ride along at S0; about forty Loom PRs are open and
  `origin/main` will move during the pull (§6.73 lists the ones that touch the
  merge surface). If `origin/main` moves before S1 opens, merge it in (never
  rebase) and add a DL row; re-run the sizing only if a merged PR touches a
  conflicted path.
- **Second parent:** `upstream/main` pinned at
  `349fb6fb16e912613cc789b375b16a283e10d3db` (2026-12-14 00:24 −0300,
  "fix(web): average weekly accounts in one thread details row (#55339)").
  Upstream moves about 300 commits a day; hold the pin (DL-902's precedent)
  unless a later commit touches a Loom seam S1 would otherwise resolve twice.
- **Merge-base:** `4cf5a21959a864e427b32ad3c3f442f25f49942c` =
  `UPSTREAM_BASE` (pull 18's target; verified with `git merge-base`).
- **Never rebased.** The branch lands with `pnpm ship --merge-only`.
- **Merge command:**
  `git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff 349fb6fb16e912613cc789b375b16a283e10d3db`.
  It is run once, by the S1 lead, in this worktree.
- **The local `upstream/main` ref is checked before the merge (DL-3503).** A
  fetch of `upstream` killed mid ref-update on 14 Dec left 210 stale
  `refs/**/*.lock` files in the shared `.git`, after which every fetch exited
  0 while leaving `upstream/main` stale. The locks are gone and the ref is
  right at S0 (`git rev-parse upstream/main` = the pin). The S1 lead does not
  need to fetch `upstream` at all (the pinned commit is in the object store:
  `git cat-file -t 349fb6fb16e912613cc789b375b16a283e10d3db` prints `commit`)
  and merges the SHA, not the ref. Any fetch of `upstream` in this pull runs
  under `bg_start`, never under a short foreground timeout, and is followed by
  `find "$(git rev-parse --git-common-dir)/refs" -name '*.lock'` (expect
  nothing).
- **One merge, one merge commit (§2, §7.2).** The merge stays uncommitted
  while S1 resolves. Only the S1 lead runs git commands that write the index
  or the tree. Nobody runs `git stash`, `git merge --abort`, `git reset` or a
  branch switch in this worktree while S1 is open.
- **Catch-up merges are standing steps (DL-3003, restated).** `origin/main`
  moved during pulls 17 and 18. This pull has two: a catch-up merge of
  `origin/main` as S3's first step, and a final catch-up plus a `git ls-remote
  origin refs/heads/main` check immediately before the shipper. Each is a
  merge, never a rebase, with a semantic check of any PR that touches a file
  the pull resolved (§6.73's table says where to look).
- **Migration lanes:** `apps/server/src/persistence/Migrations.ts`
  auto-merges and is byte-identical to upstream's in the trial (`cmp`).
  Upstream adds **134 to 137**. Loom's lane on `origin/main` runs to **1077
  `LoomThreadIsolation`**. Whether this pull adds or edits a fork migration is
  §5.5's to say.
- **Every Loom hunk in an upstream file carries `// loom:`.** `pnpm ship`
  enforces it (`docs/upstream-sync/pull7-tools/unmarkedsweep.sh`). Files that
  cannot carry a marker are listed in §8.2.
- **The trial-merge worktree**
  `/home/Carl/.t3/cockpit/worktrees/loom/t3-c3220eba-pull19-trial` (a `git
  worktree` of this repo on a detached `origin/main`, mid-merge) is
  measurement-only: S1 merges in _this_ worktree, and the lead removes the
  trial worktree (`git worktree remove --force <path>`) once S1 has
  committed. Until then it is the reference every zone file's "@line" numbers
  point at. In pull 18 the real merge's conflicted files were byte-identical
  to the trial's apart from the `>>>>>>>` label, so the line numbers held.
- **No installs before the lead's lockfile step.** The new toolchain
  (vite-plus, the lint plugins, the new packages) arrives with upstream's
  `pnpm-lock.yaml`; `vp i` after `git checkout --theirs pnpm-lock.yaml` and
  B.1's manifest lines is the first install on the merged tree (DL-1220). The
  worktree's current `node_modules` cannot type-check or lint the merged tree
  and proves nothing about it. **Node moves this pull** (§5.3): S1's install and
  S2's checks run on the host's active Node; S3's final run is the one that
  must be on 26.14.0.
- **"Types are clean" has a new command this pull (§6.1).** Upstream dropped
  the root `typecheck` script and the per-package tasks; every definition of
  done in this runbook names the command §6.1 establishes, not `vp run
  typecheck`.
- **The document linter is checked at S1's close (DL-3004, restated):** `node
  apps/web/scripts/lint-plan.mjs` on a known-good document straight after the
  merge commit (§7.2 names the document).
- **Disk is the first constraint (§12).** `/` was 96% used with 68 GB free at
  S0 (152 GB at pull 18's start); every session runs `df -h / /mnt/fast`
  before an install or a build and stops at the floor §12 names.
- **Captures** are in `.artifacts/pull19-measure/` in this worktree
  (gitignored; Appendix A reproduces them). The measurement scripts are this
  runbook's [`tools/`](tools/), pull 18's with `BASE` and `UP` defaulting to
  this pull's commits.
