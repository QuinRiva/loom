## 1. Topology and invariants

- **Branch:** `t3/weekly-upstream-pull`, the orchestrator's worktree
  (`/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-dd2c7245b10b7270`). It
  carries this runbook commit on top of `origin/main` `6e259b0826`.
- **First parent of the merge:** the branch tip after S0 (this runbook
  commit), whose first-parent line is `origin/main`
  `6e259b08269f760cf5f2671446a2db43ae6ca7b8` (PR #629, 26 Nov). The cockpit
  runs `20261125-035828-ef40088` (PR #627), two Loom PRs behind: #628 (docs
  only) and #629 (bundled pi 1.5.1 → 1.6.1). Both ride with this pull unless
  Carl deploys `main` first (§8.1). If `origin/main` moves before S1 opens,
  merge it in (never rebase) and add a DL row; re-run the sizing only if a
  merged PR touches a conflicted path. After S1 commits, a later `main` comes
  in as a catch-up merge before S3 (DL-2430's precedent).
- **Second parent:** `upstream/main` pinned at
  `46f558a487060d83b64b0415d1900e8199e7dfe2` (2026-11-29 21:20 −0800,
  "fix(web): duplicating a theme seeds the copy name in the UI language
  (#45856)", `v0.1.14-nightly.20261130.5465-29`). Upstream moves about 300
  commits a day; hold the pin (DL-902's precedent) unless a later commit
  touches a Loom seam S1 would otherwise resolve twice.
- **Merge-base:** `a09738fb435120d08707db0142ca55b3b7b5c7ec` =
  `UPSTREAM_BASE` (verified with `git merge-base`; pull 16's target).
- **Never rebased.** The branch lands with `pnpm ship --merge-only`.
- **Merge command:**
  `git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff 46f558a487060d83b64b0415d1900e8199e7dfe2`.
  It is run once, by the S1 lead, in this worktree.
- **One merge, one merge commit (§2, §7.2).** The merge stays uncommitted
  while S1 resolves. Only the S1 lead runs git commands that write the index
  or the tree. Nobody runs `git stash`, `git merge --abort`, `git reset` or a
  branch switch in this worktree while S1 is open.
- **Migration lanes:** `apps/server/src/persistence/Migrations.ts`
  auto-merges and must be byte-identical to upstream's (§5.5 checks it in the
  trial). Upstream adds **109 to 120**. Loom's lane on `origin/main` and on the
  cockpit runs to **1072 `LoomThreadCodeQuery`** (the cockpit's ledgers read
  108 / 1072 on 30 Nov). This pull adds no fork migration unless §5.5 says
  otherwise.
- **Every Loom hunk in an upstream file carries `// loom:`.** `pnpm ship`
  enforces it (`docs/upstream-sync/pull7-tools/unmarkedsweep.sh`). Files that
  cannot carry a marker are listed in §8.2.
- **The trial-merge worktree**
  `/home/Carl/.t3/cockpit/worktrees/loom/t3-32f62bb7-pull17-trial` (a `git
  worktree` of this repo on a detached `origin/main`, mid-merge) is
  measurement-only: S1 merges in _this_ worktree, and the lead removes the
  trial worktree (`git worktree remove --force <path>`) once S1 has
  committed. Until then it is the reference every zone file's "@line" numbers
  point at.
- **No installs before the lead's lockfile step.** vite-plus 1.8.0, Effect
  4.1.6 and the new packages arrive with upstream's `pnpm-lock.yaml`; `vp i`
  after `git checkout --theirs pnpm-lock.yaml` and B.1's manifest lines is
  the first install on the merged tree (DL-1220). The worktree's current
  `node_modules` cannot typecheck or lint the merged tree and proves nothing
  about it.
- **Captures** are in `.artifacts/pull17-measure/` in this worktree
  (gitignored; Appendix A reproduces them). The measurement scripts are this
  runbook's [`tools/`](tools/), pull 16's with the commit ids read from
  `BASE` and `UP` environment variables.
