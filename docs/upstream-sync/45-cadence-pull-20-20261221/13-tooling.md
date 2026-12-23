## 13. Tooling notes

Every command here was run once as written in an agent shell on 22 Dec, from
this worktree's root, unless its line says it cannot run before the merge.
`R` is this runbook's directory, `T` the trial worktree:

```sh
R=docs/upstream-sync/45-cadence-pull-20-20261221
T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial
B=349fb6fb16e912613cc789b375b16a283e10d3db; U=a2c6aa2394b46c8830c8734fe9123af3617a30bf
```

- **Tools.** `docs/upstream-sync/pull7-tools/` (`sideresolve.py`, `hx.py`,
  `union.py`, `parsesweep.mjs`, `unmarkedsweep.sh`, `lostdecls.py`,
  `whatismissing.sh`), `docs/upstream-sync/pull9-tools/` (`remeasure.sh`,
  `classify.py`, `automerged.py`, `dangling.py`, `zones.py`), and this
  runbook's [`tools/`](tools/): `hunks.py` (hunk shapes of every conflicted
  file), `peek.py` (both sides of each hunk of one file, capped), `imports.py`
  (Loom-only files' imports against a merged tree), `overlap.py` (silently
  merged files with `loom` counts and churn), `composition.py` (what a diff's
  added lines are made of), `prdigest.sh` (Loom PRs against upstream's
  changes), and Appendix C's four sweeps (`oxcsweep.mjs`, `astdupes.mjs`,
  `nsimports.py`, `localorphans.py`: names declared twice, names used through
  a namespace that is no longer exported, local names upstream removed). The
  measurement tools read `BASE` and `UP` from the environment and default to
  this pull's commits (`349fb6fb16`, `a2c6aa2394`). Appendix A has the command
  lines.
- **`imports.py` under-reports and over-reports.** Of its 75 "broken imports
  in Loom-only files", 51 are real and 24 are fixture strings in
  `evals/*/cases.ts`; and it cannot see a name reached through a namespace
  import (`ProviderAdapter.ProviderAdapterV2…`), which `nsimports.py` finds.
  Appendix D's list is the closed one.
- **Reading a conflict.** `python3 $R/tools/peek.py . <path> 40` in the
  merging worktree (`python3 $R/tools/peek.py $T <path> 40` before the
  merge); `git show :1:<path>` (base), `:2:` (Loom), `:3:` (upstream); `git
  diff $B origin/main -- <path>` for Loom's whole delta in a file (the
  merge-base is an upstream commit, so Loom's side of a conflict is the
  entire fork delta there, not recent work); `git log --first-parent
  --format='%h %s' $B..$U -- <path>` for the upstream commits behind a hunk.
- **Code upstream moved to another file.** An `o` hunk is not a deletion until
  `git grep -n '<a distinctive line>' $U -- apps packages` says the code is
  gone. Appendix D's second table is the index of this week's moves, and it
  is long: check it before resolving any hunk whose upstream side is short or
  empty.
- **A Loom case in a test upstream deleted or moved (Rule T, §7.1).** `git log
  -S '<case name>' origin/main -- <path>` finds the Loom PR that added a
  case; `git diff origin/main...origin/t3/audit-loom-test-value -- <path>`
  shows what open PR #727 does to the file. The zone files name every keep,
  its destination and its session.
- **Taking a side without touching the index** (lane coders): `python3
  docs/upstream-sync/pull7-tools/sideresolve.py theirs <path>` (or `ours`)
  resolves every hunk of a file to one side in place; `git show :3:<path> >
  <path>` takes upstream's whole file. `git checkout --theirs`, `git rm` and
  `git mv` are the lead's.
- **`pnpm-lock.yaml`:** make B.1's two edits first (the duplicate
  `allowBuilds.protobufjs` key, the doubled pi line), `git checkout --theirs
  pnpm-lock.yaml`, apply B.1 to the manifests, then `vp i` until unchanged.
  Never hand-merge it. B.1 ends with the ordered steps.
- **The check command.** `vp run check` checks the whole tree in one pass:
  format, lint, TypeScript errors, the Effect rules and the marketing site's
  check. `vp run check <paths>` checks part of it (package directories or
  files). **`vp run typecheck` does not exist, and plain `vp check` and `vp
  lint` stop with `Unknown plugin: 'effecttsgo'`.** Root scripts are not
  task-cached, so every run is a full pass (about a minute on this host last
  pull). `vp run check:changed` runs the same check on the packages a change
  affects, plus the i18n and generated-file steps. `vp run knip:check` and
  `vp run lint:mobile` are unchanged. The pre-commit hook runs typed lint on
  staged files; merge commits are `--no-verify`.
- **Tests run from the package directory:** `cd apps/server && vp test run
  src/<file>`. From the repo root `vp test run <dir>` matches by substring
  and collects gitignored scratch copies under `.artifacts/`. Never `vpr test
  -- <dir>` (the path becomes passthrough and the whole suite runs).
- **A suppression comment** is `// oxlint-disable-next-line <plugin>/<rule>
  -- reason` for a line or `// oxlint-disable <plugin>/<rule> -- reason` to
  the end of the file; Effect rules are `effecttsgo/<rule-in-kebab-case>`.
- **The document linter:** `node apps/web/scripts/lint-plan.mjs
  recaps/pull19-rulings/recap.mdx; echo "exit $?"` from the worktree root.
  Exit 0 means the document lints and renders; on `origin/main` it prints `0
  error(s), 1 warning(s)` and exits 0. S1's close runs exactly this line
  (DL-3004 restated).
- **Gate 1's tree check:** `git -c merge.renameLimit=30000 merge-tree
  --write-tree --no-messages HEAD^1 HEAD^2 | head -1` prints the tree of the
  merge the lead started from (conflicted files with their markers; about 2
  s); `git diff --name-only <that tree> HEAD -- . ':!.repos'` must list only
  the 139 paths of Appendix B, §7.3's unmarked edits and the files a DL row
  names. It proves nothing outside them was edited by hand. Run on pull 19's
  merge commit `702bc22d063` as a check of the recipe, it lists 170 paths.
- **The hand-back eval:** `cd evals && pnpm loom-handback --out runs/pull-20`
  (§9's row; `evals/README.md`). `--requests-only` builds the requests without
  a model call, for the diff against `origin/main`'s (§6 gives the baseline
  and how to regenerate it).
- **The cockpit database** is `~/.t3/cockpit/userdata/statev2.sqlite` (size in
  §5.5). Query it in place, read-only: `sqlite3
  "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "…"`. No session
  needs a full copy this pull. S3's boot slice is cut with the **running
  release's** `migrate-dev-db` (`~/loom-releases/current`), not the merged
  tree's: the merged tool migrates its own snapshot and leaves the boot
  nothing to do. The host `sqlite3` CLI predates trigram FTS5; use Node's
  SQLite to inspect FTS tables.
- **Disk.** `df -h / /mnt/fast` before every install, build and slice; stop
  under 15 GB free on `/` (§12). A fresh install stays on `/`: the pnpm store
  is there and files are hard-linked from it, so an install on `/mnt/fast`
  copies the whole tree.
- **Node.** The host's active Node is 26.14.0 and the merged tree asks for
  the same (§5.1): every session runs on it with no prefix. (Should a later pull need another version, the form is
  `N_PREFIX=~/.n /opt/conda/bin/n exec <version> <command>`, DL-3531.)
- **Fetching.** `git fetch origin` is short and safe in the foreground. No
  session fetches `upstream` (§1). Any other long fetch runs under `bg_start`
  and is followed by `find "$(git rev-parse --git-common-dir)/refs" -name
  '*.lock'` (expect nothing).
- **A PR's file list** is `git diff --name-only
  origin/main...origin/<branch>`; `gh pr view --json files` caps at 100.
- **Dev servers and verification.** `vp run dev` in this worktree uses its
  own `.t3` home; the dev-verify recipe (`docs/dev-site-testing.md`) and the
  `/preview` harness (`docs/web-component-preview.md`) are how S2b and S4
  take their screenshots. `Replay (dev)` gives free turns on a Loom dev
  server (since Loom #703), so S4's first turn and most journeys need no
  paid model. Stop what you start, by the PID you tracked. S4 does not press
  the composer's microphone on a dev instance: on `localhost` that starts a
  731 MB model download.
- **Never set these in a test run:** `RELAY_LIVE_URL`, `RELAY_LIVE_DEPLOY`,
  `ALCHEMY_STAGE`, `STAGE`. `RELAY_LIVE_DEPLOY=1` deploys a real relay stack
  (upstream's new live relay suite, #56590).
- **Long runs.** Anything over a couple of minutes (S3's suites, `vp i` from
  empty, the eval) runs under `bg_start` and is waited on with `bg_wait`;
  budget an hour for the server suite with `loom-bin` off `PATH` (pull 19:
  42.5 minutes; this week's server test code is about 11% larger and more of
  it runs on real SQLite and Git).
- **Subscription.** Read `subscription_usage` before launching S1's lanes,
  S2's tracks and the eval run (§12).
