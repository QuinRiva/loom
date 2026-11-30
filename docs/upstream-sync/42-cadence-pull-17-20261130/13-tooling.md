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
  changes). Pull 16's copies hard-coded pull 16's commits; these read `BASE`
  and `UP` from the environment and default to this pull's. Appendix A has
  the command lines.
- **Reading a conflict.** `python3 docs/upstream-sync/42-cadence-pull-17-20261130/tools/peek.py . <path> 40`
  in the merging worktree; `git show :1:<path>` (base), `:2:` (Loom), `:3:`
  (upstream); `git diff a09738fb43 origin/main -- <path>` for Loom's whole
  delta in a file (the merge-base is an upstream commit, so Loom's side of a
  conflict is the entire fork delta there, not recent work); `git log
  --format='%h %s' a09738fb43..46f558a487 -- <path>` for the upstream commits
  behind a hunk.
- **Taking a side without touching the index** (lane coders): `python3
  docs/upstream-sync/pull7-tools/sideresolve.py theirs <path>` (or `ours`)
  resolves every hunk of a file to one side in place; `git show :3:<path> >
  <path>` takes upstream's whole file. `git checkout --theirs` is the lead's.
- **`pnpm-lock.yaml`:** `git checkout --theirs pnpm-lock.yaml`, apply B.1 to
  the manifests, then `vp i` until unchanged. Never hand-merge it.
- **`vp run typecheck`** is the typecheck command (`effect-tsgo tsrs
  --noEmit` per package, cached per package). `vp lint <paths>` for a scoped
  lint. Pre-commit lints staged files and runs knip; merge commits are
  `--no-verify`.
- **The cockpit database** is `~/.t3/cockpit/userdata/statev2.sqlite` (5.46
  GB plus WAL on 30 Nov). Query it in place, read-only: `sqlite3
  "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "…"`. The one full
  copy is S3's: `sqlite3 -readonly <live> "VACUUM INTO
  '/mnt/fast/pull17/statev2.sqlite'"`, run with `bg_start`, deleted
  afterwards. The host `sqlite3` CLI predates trigram FTS5; use Node's
  SQLite to inspect FTS tables.
- **Disk.** `df -h / /mnt/fast` before every install and copy (§12).
- **Node.** `n` manages Node under `~/.n`; the host is on 26.13.1 since 23 Nov
  (DL-2414).
- **Dev servers and verification.** `vp run dev` in this worktree uses its
  own `.t3` home; the dev-verify recipe (`docs/dev-site-testing.md`) and the
  `/preview` harness (`docs/web-component-preview.md`) are how S2b and S4
  take their screenshots. Stop what you start, by the PID you tracked.
