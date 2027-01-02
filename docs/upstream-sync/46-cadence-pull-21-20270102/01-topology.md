## 1. Topology and invariants

- **Machine:** sloth (192.168.0.210; 12 threads, 22 GB shared with the house's
  services, swap full). Pulls 12 to 20 ran on the cockpit VM, which sloth
  cannot reach. Nothing in an earlier runbook about the cockpit's paths,
  database, `/mnt/fast`, `/opt/conda/bin/n` or the emulator applies here.
- **Branch:** `t3/weekly-update-runbook`, the orchestrator's worktree
  (`/home/quinriva/.t3/loom-home/worktrees/loom/t3-a8aeb433-7b70ddd1f79c8966`).
  It carries this runbook commit on top of `origin/main` `70ca769739`.
- **First parent of the merge:** the branch tip after S0 (this runbook
  commit), whose first-parent line is `origin/main`
  `70ca76973934c08c5d68617caec9ae8d3182c478` (PR #756, 30 Dec). **Neither
  machine runs that commit.** Sloth runs release `20261223-044951-2ef05e5`
  (commit `2ef05e5958`, PR #739, the first merge after pull 20's; the
  `cockpit-live` branch pointed at the same commit on 2 Jan), twelve Loom merges behind `main`, so this pull's deploy carries
  those too ([`deploy.md`](deploy.md)). If `origin/main` moves before S1
  opens, merge it in (never rebase) and add a DL row; re-run the sizing only
  if a merged PR touches a conflicted path (Appendix C's open-PR table says
  which open PRs would).
- **Second parent:** upstream `main` pinned at
  `acf6a7af00a8fcd76aad98a350a33bca03e21563` (2027-01-01 15:03 −0800,
  "fix(web): renaming a thread in the narrow sidebar keeps focus on its row
  (#70826)"). Hold the pin unless a later upstream commit touches a Loom seam
  S1 would otherwise resolve twice.
- **Merge-base:** `a2c6aa2394b46c8830c8734fe9123af3617a30bf` =
  `UPSTREAM_BASE` (pull 20's target; `git merge-base HEAD acf6a7af00…` prints
  it). 3,153 upstream commits, all first-parent.
- **Never rebased.** The branch lands with `pnpm ship --merge-only`.
- **Merge command:**
  `git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff acf6a7af00a8fcd76aad98a350a33bca03e21563`.
  Run once, by the S1 lead, in this worktree. On the trial it took two
  seconds.
- **Nobody fetches `upstream`.** The orchestrator added the remote and fetched
  it on 2 Jan; the pinned commit is in the object store (`git cat-file -t
  acf6a7af00a8fcd76aad98a350a33bca03e21563` prints `commit`) and the lead
  merges the SHA, not the ref. **This clone is partial** (`blob:none` on both
  remotes): git downloads a missing file's content on first read, which needs
  no action, and a history search that reads every version of every file
  (`git log -S`, `-G`, `-p`) is forbidden (§13). `git fetch origin` is short
  and safe. **The S1 lead's opening compares `git ls-remote origin
  refs/heads/main` with `git rev-parse origin/main` before it merges.**
- **One merge, one merge commit (§2, §7.2).** The merge stays uncommitted
  while S1 resolves. Only the S1 lead runs git commands that write the index
  or the tree. Nobody runs `git stash`, `git merge --abort`, `git reset` or a
  branch switch in this worktree while S1 is open; every worktree of this
  clone shares one `.git`. Whoever writes the rulings document for Carl runs
  no git write while the merge is open, the closing lead does not stage that
  directory, and the shipper checks `git diff --cached` is empty before it
  ships (pull 19's index held an empty blob for the runbook's `README.md` at
  ship time).
- **Heavy commands run one at a time, through `tools/heavy.sh`** (§13). This
  is an invariant of the pull, not advice: an uncapped heavy command can end
  the turn of the thread that ran it, or push the machine far enough into
  memory pressure that Loom or a house service is killed instead.
- **Node 26.15.1 by a path prefix** on every command that runs `node`, `pnpm`,
  `vp` or `git commit` (§5.3, §13). The machine's own Node versions are not
  touched.
- **Catch-up merges are standing steps.** `origin/main` moved during pulls 17,
  18 and 19. This pull has two: a catch-up merge of `origin/main` as S3's
  first step, and a final catch-up plus a `git ls-remote origin
  refs/heads/main` check immediately before the shipper. Each is a merge,
  never a rebase, with a semantic check of any PR that touches a file the pull
  resolved, and the per-package check and the tests beside what it brought.
- **Migration lanes:** `apps/server/src/persistence/Migrations.ts` merges
  without a conflict and is byte-identical to upstream's in the trial.
  Upstream adds **174 to 192** (nineteen). Loom's lane on `origin/main` runs
  to **1079**; sloth's live database records 173 / 1078, so the first boot
  after the deploy runs the nineteen and Loom's 1079. This pull adds no Loom
  migration (§5.5); a Loom PR that needs a number during the pull takes 1080
  or later, and each catch-up merge checks for a duplicate id.
- **Every Loom hunk in an upstream file carries `// loom:`.** `pnpm ship`
  enforces it (`docs/upstream-sync/pull7-tools/unmarkedsweep.sh`). Files that
  cannot carry a marker are listed in §8.2.
- **The trial-merge worktree**
  `/home/quinriva/.t3/loom-home/worktrees/loom/t3-a8aeb433-pull21-trial` (a
  `git worktree` of this clone on a detached `origin/main` `70ca769739`,
  mid-merge, no install) is measurement-only: S1 merges in _this_ worktree,
  and the lead removes the trial (`git worktree remove --force <path>`) once
  S1 has committed. Until then it is the reference every zone file's "@line"
  numbers point at. In pulls 18 to 20 the real merge's conflicted files were
  byte-identical to the trial's apart from the `>>>>>>>` label.
- **`.repos/` is quiet this week**: the trial's status has no entry under it.
- **No installs before the lead's lockfile step.** This worktree has no
  `node_modules` at all (no setup script ran here). The first `vp i`, after
  `git checkout --theirs pnpm-lock.yaml` and B.1's manifests, is the first
  install on the merged tree.
- **"Types are clean" is `vp run check <paths>`**, a package at a time (§13).
  S1 runs no check on the half-merged tree. The whole-tree `vp run check`
  runs once, inside the ship.
- **Suites run from the package directory**, once, in S3, with few workers;
  before S3 a session runs only the test files beside what it changed.
- **The document linter is checked at S1's close**, after the first install:
  `node apps/web/scripts/lint-plan.mjs recaps/pull20-rulings/recap.mdx`.
  Upstream's translation changes broke it in pull 20 (DL-4080), and a broken
  linter blocks every plan and recap.
- **Captures** are in `.artifacts/pull21-measure/` in this worktree
  (gitignored; Appendix A reproduces them), with the research threads'
  findings under `findings/`. No instruction a session needs lives only
  there.
