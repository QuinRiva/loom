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
  changes), and `rewrite-effect-diagnostics.py` (S2's scripted rewrite of
  Loom's Effect suppression comments, §6.1; a dry run by default, `--write`
  edits). The measurement tools read `BASE` and `UP` from the environment and
  default to this pull's commits (`4cf5a21959`, `349fb6fb16`). Appendix A has
  the command lines.
- **Reading a conflict.** `python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/peek.py . <path> 40`
  in the merging worktree; `git show :1:<path>` (base), `:2:` (Loom), `:3:`
  (upstream); `git diff 4cf5a21959 origin/main -- <path>` for Loom's whole
  delta in a file (the merge-base is an upstream commit, so Loom's side of a
  conflict is the entire fork delta there, not recent work); `git log
  --first-parent --format='%h %s' 4cf5a21959..349fb6fb16 -- <path>` for the
  upstream commits behind a hunk.
- **A Loom case in a test upstream deleted (Rule T, §7.1).** `git show
  fe5a0bc67ca -- <path>` and `git show 9f49fdc79b6 -- <path>` show what the
  story-testing commits removed from one file; `git log -S '<case name>'
  origin/main -- <path>` finds the Loom PR that added a case. The zone files
  name every keep, its destination and its session; a kept case whose whole
  file upstream deleted goes into a Loom-only `*.loom.test.ts`.
- **Code upstream moved to another file.** An `o` hunk is not a deletion until
  `git grep -n '<a distinctive line>' 349fb6fb16 -- apps packages` says the
  code is gone. Appendix D's second table is the index of this week's moves.
- **Taking a side without touching the index** (lane coders): `python3
  docs/upstream-sync/pull7-tools/sideresolve.py theirs <path>` (or `ours`)
  resolves every hunk of a file to one side in place; `git show :3:<path> >
  <path>` takes upstream's whole file. `git checkout --theirs` and `git rm`
  are the lead's.
- **`pnpm-lock.yaml`:** delete the duplicate `allowBuilds` key and add the
  override first (B.1), `git checkout --theirs pnpm-lock.yaml`, apply B.1 to
  the manifests, then `vp i` until unchanged. Never hand-merge it.
- **The check command (new this pull, §6.1).** `vp run check` checks the
  whole tree in one pass: format, lint, TypeScript errors, the Effect rules
  and the marketing site's `astro check`. `vp run check <paths>` checks part
  of it (package directories or files). Types only: `vp exec effect-tsgo vp
  check --no-fmt --no-lint`. **`vp run typecheck` no longer exists, and plain
  `vp check` and `vp lint` stop with `Unknown plugin: 'effecttsgo'`.** Root
  scripts are not task-cached, so every run is a full pass (upstream timed 62
  s on 16 cores; S3 records Loom's). `vp run check:changed` runs the same
  check on the packages a change affects. `vp run knip:check` is unchanged.
  The pre-commit hook now runs typed lint on staged files; merge commits are
  `--no-verify`.
- **A suppression comment** is `// oxlint-disable-next-line <plugin>/<rule>
  -- reason` for a line or `// oxlint-disable <plugin>/<rule> -- reason` to
  the end of the file; Effect rules are `effecttsgo/<rule-in-kebab-case>`.
  `@effect-diagnostics` comments are errors now.
- **The document linter:** `node apps/web/scripts/lint-plan.mjs <file.mdx>`
  from the worktree root (also `vp run --filter @t3tools/web lint:plan`).
  Exit 0 means the document lints and renders. S1's close runs it on
  `recaps/pull18-rulings/recap.mdx`, which passed on `origin/main` with 0
  errors and 2 warnings on 14 Dec (DL-3004 restated).
- **Gate 1's tree check:** `git merge-tree --write-tree --no-messages
  HEAD^1 HEAD^2` recomputes the merge the lead started from (conflicted files
  with their markers); `git diff --name-only <that tree> HEAD` must list only
  the 131 paths of Appendix B, §7.3's unmarked edits and the files a DL row
  names. It proves nothing outside them was edited by hand.
- **The hand-back eval:** `cd evals && pnpm loom-handback --out runs/pull-19`
  (§9's row; `evals/README.md`). `--requests-only` builds the requests without
  a model call, for the diff against `origin/main`'s.
- **The cockpit database** is `~/.t3/cockpit/userdata/statev2.sqlite` (size in
  §5.5). Query it in place, read-only: `sqlite3
  "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "…"`. No session
  needs a full copy this pull. S3's boot slice is cut with the **running
  release's** `migrate-dev-db` (`~/loom-releases/current`), not the merged
  tree's: the merged tool migrates its own snapshot and leaves the boot
  nothing to do (§5.5). The host `sqlite3` CLI predates trigram FTS5; use
  Node's SQLite to inspect FTS tables.
- **Disk.** `df -h / /mnt/fast` before every install, build and slice (§12).
  A fresh install stays on `/`: the pnpm store is there and files are
  hard-linked from it, so an install on `/mnt/fast` copies the whole tree.
- **Node.** `n` manages Node under `~/.n`, and it is not on an agent shell's
  `PATH`: call it as `N_PREFIX=~/.n /opt/conda/bin/n`. Only S3 runs on
  26.14.0. If the host is still on 26.13.1 when S3 starts: `N_PREFIX=~/.n
  /opt/conda/bin/n download 26.14.0` once, then each S3 command as
  `N_PREFIX=~/.n /opt/conda/bin/n exec 26.14.0 <command>` (§5.3, DL-3531).
  Every other session runs on the host's active Node.
  `pnpm` is a corepack shim and fetches 12.26.0 by itself on first use in the
  merged tree.
- **Fetching.** `git fetch origin` is short and safe in the foreground. Any
  fetch of `upstream` runs under `bg_start` and is followed by `find "$(git
  rev-parse --git-common-dir)/refs" -name '*.lock'` (§1, DL-3503); S1 does not
  need one.
- **Dev servers and verification.** `vp run dev` in this worktree uses its
  own `.t3` home; the dev-verify recipe (`docs/dev-site-testing.md`) and the
  `/preview` harness (`docs/web-component-preview.md`) are how S2b and S4
  take their screenshots. Stop what you start, by the PID you tracked. S4
  does not press the composer's microphone on a dev instance: on `localhost`
  that starts a 731 MB model download (§6.60).
- **Long runs.** Anything over a couple of minutes (S3's suites, `vp i` from
  empty, the eval) runs under `bg_start` and is waited on with `bg_wait`;
  pull 18's server suite took 52.7 minutes with `loom-bin` off `PATH`.
- **Subscription.** Read `subscription_usage` before launching S1's lanes,
  S2's tracks and the eval run (§12).
