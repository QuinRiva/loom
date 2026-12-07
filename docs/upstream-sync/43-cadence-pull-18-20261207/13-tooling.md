## 13. Tooling notes

- **Tools.** `docs/upstream-sync/pull7-tools/` (`sideresolve.py`, `hx.py`,
  `union.py`, `parsesweep.mjs`, `unmarkedsweep.sh`, `lostdecls.py`,
  `whatismissing.sh`), `docs/upstream-sync/pull9-tools/` (`remeasure.sh`,
  `classify.py`, `automerged.py`, `dangling.py`, `zones.py`), and this
  runbook's [`tools/`](tools/): `hunks.py` (hunk shapes of every conflicted
  file), `peek.py` (both sides of each hunk of one file, capped), `imports.py`
  (Loom-only files' imports against a merged tree), `overlap.py` (silently
  merged files with `loom` counts and churn), `composition.py` (what a diff's
  added lines are made of), `prdigest.sh` (Loom PRs against upstream's
  changes). They read `BASE` and `UP` from the environment and default to this
  pull's commits (`46f558a487`, `4cf5a21959`). Appendix A has the command
  lines.
- **Reading a conflict.** `python3 docs/upstream-sync/43-cadence-pull-18-20261207/tools/peek.py . <path> 40`
  in the merging worktree; `git show :1:<path>` (base), `:2:` (Loom), `:3:`
  (upstream); `git diff 46f558a487 origin/main -- <path>` for Loom's whole
  delta in a file (the merge-base is an upstream commit, so Loom's side of a
  conflict is the entire fork delta there, not recent work); `git log
  --first-parent --format='%h %s' 46f558a487..4cf5a21959 -- <path>` for the
  upstream commits behind a hunk.
- **A Loom case in a test upstream deleted (Rule T, §7.1).** `git show
  c4c0b716c2e -- <path>` shows what #49319 removed from one file; `git log -S
  '<case name>' origin/main -- <path>` finds the Loom PR that added a case.
  Re-home a kept case into the surviving file on upstream's harness, with its
  `// loom:` marker; a kept case whose whole file upstream deleted goes into a
  Loom-only `*.loom.test.ts` beside the source file.
- **Taking a side without touching the index** (lane coders): `python3
  docs/upstream-sync/pull7-tools/sideresolve.py theirs <path>` (or `ours`)
  resolves every hunk of a file to one side in place; `git show :3:<path> >
  <path>` takes upstream's whole file. `git checkout --theirs` and `git rm`
  are the lead's.
- **`pnpm-lock.yaml`:** `git checkout --theirs pnpm-lock.yaml`, apply B.1 to
  the manifests, then `vp i` until unchanged. Never hand-merge it.
- **`vp run typecheck`** is the typecheck command (`effect-tsgo tsrs
  --noEmit` per package, cached per package). `vp lint <paths>` for a scoped
  lint. `vp run knip:check` now runs `node scripts/knip-check.ts`.
  Pre-commit lints staged files and runs knip; merge commits are
  `--no-verify`.
- **The document linter:** `node apps/web/scripts/lint-plan.mjs <file.mdx>`
  from the worktree root (also `vp run --filter @t3tools/web lint:plan`).
  Exit 0 means the document lints and renders. S1's close runs it on
  `recaps/pull17-rulings/recap.mdx`, which passed on `origin/main` (DL-3004).
- **Gate 1's tree check:** `git merge-tree --write-tree --no-messages
  HEAD^1 HEAD^2` recomputes the merge the lead started from (conflicted files
  with their markers); `git diff --name-only <that tree> HEAD` must list only
  the 174 paths of Appendix B, §7.3's unmarked edits and the files a DL row
  names. It proves nothing outside them was edited by hand (pull 17's Gate 1
  found it cheap and worth keeping).
- **The cockpit database** is `~/.t3/cockpit/userdata/statev2.sqlite` (size in
  §5.5). Query it in place, read-only: `sqlite3
  "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "…"`. A full copy
  is S3's only if §5.5 asks for one: `sqlite3 -readonly <live> "VACUUM INTO
  '/mnt/fast/pull18/statev2.sqlite'"`, run with `bg_start`, deleted
  afterwards. The host `sqlite3` CLI predates trigram FTS5; use Node's
  SQLite to inspect FTS tables.
- **Disk.** `df -h / /mnt/fast` before every install and copy (§12).
- **Node.** `n` manages Node under `~/.n` (§5.3).
- **Dev servers and verification.** `vp run dev` in this worktree uses its
  own `.t3` home; the dev-verify recipe (`docs/dev-site-testing.md`) and the
  `/preview` harness (`docs/web-component-preview.md`) are how S2b and S4
  take their screenshots. Stop what you start, by the PID you tracked.
- **Long runs.** Anything over a couple of minutes (S3's suites, a `VACUUM
  INTO`, `vp i` from empty) runs under `bg_start` and is waited on with
  `bg_wait`; pull 17's server suite took 92 minutes.
