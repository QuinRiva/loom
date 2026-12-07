## 1. Topology and invariants

- **Branch:** `t3/weekly-upstream-pull-1`, the orchestrator's worktree
  (`/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-4225b23f5cbea7ff`). It
  carries this runbook commit on top of `origin/main` `1ccf5ef2b5`.
- **First parent of the merge:** the branch tip after S0 (this runbook
  commit), whose first-parent line is `origin/main`
  `1ccf5ef2b5d49059b2c8c8f2cc61c4901ac25687` (PR #650, 4 Dec). The cockpit
  runs `20261203-085338-974b059` (PR #649, launcher `100.20261203.2`), one
  Loom PR behind: #650 (a goal handed off into a plain folder starts in that
  folder; 4 files, no migration). It rides with this pull unless Carl deploys
  `main` first (§8.2, DL-2725 restated). If `origin/main` moves before S1 opens, merge it in
  (never rebase) and add a DL row; re-run the sizing only if a merged PR
  touches a conflicted path.
- **Second parent:** `upstream/main` pinned at
  `4cf5a21959a864e427b32ad3c3f442f25f49942c` (2026-12-06 21:15 −0800,
  "fix(client-runtime): highlight Bash &> and &>> redirections as shellscript
  instead of PowerShell (#50376)"). Upstream moves about 300 commits a day;
  hold the pin (DL-902's precedent) unless a later commit touches a Loom seam
  S1 would otherwise resolve twice.
- **Merge-base:** `46f558a487060d83b64b0415d1900e8199e7dfe2` =
  `UPSTREAM_BASE` (pull 17's target; verified with `git merge-base`).
- **Never rebased.** The branch lands with `pnpm ship --merge-only`.
- **Merge command:**
  `git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff 4cf5a21959a864e427b32ad3c3f442f25f49942c`.
  It is run once, by the S1 lead, in this worktree.
- **One merge, one merge commit (§2, §7.2).** The merge stays uncommitted
  while S1 resolves. Only the S1 lead runs git commands that write the index
  or the tree. Nobody runs `git stash`, `git merge --abort`, `git reset` or a
  branch switch in this worktree while S1 is open.
- **Catch-up merges are standard steps, not contingencies (DL-3003).**
  `origin/main` moved twice during pull 17, the second time after Carl said to
  ship (DL-2740, DL-2742). This pull has two fixed rows in §9: a catch-up merge
  of `origin/main` before S3, and a final catch-up plus a `git ls-remote origin
  refs/heads/main` check immediately before the shipper. Each is a merge, never
  a rebase, with a semantic check of any PR that touches a file the pull
  resolved.
- **Migration lanes:** `apps/server/src/persistence/Migrations.ts`
  auto-merges and is byte-identical to upstream's in the trial (`cmp`).
  Upstream adds **121 to 133**. Loom's lane on `origin/main` runs to **1073
  `LoomUsageReadings`**. This pull adds no fork migration unless §5.5 says
  otherwise.
- **Every Loom hunk in an upstream file carries `// loom:`.** `pnpm ship`
  enforces it (`docs/upstream-sync/pull7-tools/unmarkedsweep.sh`). Files that
  cannot carry a marker are listed in §8.2.
- **The trial-merge worktree**
  `/home/Carl/.t3/cockpit/worktrees/loom/t3-a0a3cd60-pull18-trial` (a `git
  worktree` of this repo on a detached `origin/main`, mid-merge) is
  measurement-only: S1 merges in _this_ worktree, and the lead removes the
  trial worktree (`git worktree remove --force <path>`) once S1 has
  committed. Until then it is the reference every zone file's "@line" numbers
  point at.
- **No installs before the lead's lockfile step.** Effect 4.2.0 and the new
  packages arrive with upstream's `pnpm-lock.yaml`; `vp i` after `git checkout
  --theirs pnpm-lock.yaml` and B.1's manifest lines is the first install on
  the merged tree (DL-1220). The worktree's current `node_modules` cannot
  typecheck or lint the merged tree and proves nothing about it.
- **The document linter is checked at S1's close (DL-3004).** In pull 17,
  `apps/web/scripts/lint-plan.mjs` stopped resolving a package through
  upstream's new `tsconfig` paths and nobody noticed until a document needed
  linting. S1's close runs it on a known-good document straight after the
  merge commit (§9).
- **Captures** are in `.artifacts/pull18-measure/` in this worktree
  (gitignored; Appendix A reproduces them). The measurement scripts are this
  runbook's [`tools/`](tools/), pull 17's with `BASE` and `UP` defaulting to
  this pull's commits.
