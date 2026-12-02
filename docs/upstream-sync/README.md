# Upstream sync

How Loom pulls from upstream T3 Code, and the record of every pull. Documents
are numbered in the order they were written.

- **01–15**: the first full merge onto upstream: history, fork deltas, drift,
  conflict surface, strategy (`05-strategy.md`), and the reviews that gated it.
- **16 onward**: one runbook per cadence pull, plus a few topic documents a
  pull spun off (`22-migration-lane-split-plan.md` for the two migration
  ledgers, `23-sidebar-v2-rehome.md` for the `// loom:` marking convention).
- **`pull7-tools/`, `pull9-tools/`**: the merge tooling each runbook's tooling
  section names (`hx.py`, `sideresolve.py`, `unmarkedsweep.sh`, `remeasure.sh`,
  `dangling.py`, …). `unmarkedsweep.sh` also gates `pnpm ship`.
- **`UPSTREAM_BASE`**: the upstream commit the last pull merged; the next pull
  diffs from here.

## A pull's runbook

From pull 12 (`37-…`) on, a runbook is a directory, not a file. The latest is
[`42-cadence-pull-17-20261130/`](42-cadence-pull-17-20261130/); a new pull's S0
starts from its shape:

```
NN-cadence-pull-<n>-<date>/
  README.md               status, layout, contents, and the sequencing section:
                          one row per session with the files it reads
  00-headline.md …        one file per numbered section, prefixed by its number
  a-….md, b-….md …        one file per appendix
  b01-….md … b13-….md     from pull 16: Appendix B's zone files, a resolution per conflict hunk
  tools/                  from pull 16: the measurement scripts Appendix A runs
  decision-log.md         the ledger: one table, a row per decision, cited as DL-nnnn
  s3-record.md, s4-record.md, deploy.md     session records and deploy notes
  clean-overlap-review.md, clean-overlap-zones.md   Gate 2's tables and zone lists
```

A session reads its row in the README and the files that row names, and greps
`decision-log.md` rather than reading it whole. Code and docs cite ledger rows
by number (`DL-1404`), never by path. Markdown here is excluded from `vp fmt`,
which would pad every table column to its widest cell; keep table cells
unpadded (`| a | b |`).

Section 8.1, the questions for Carl, has one row per agent tool that upstream
added or renamed since `UPSTREAM_BASE`, offering withhold or expose and saying
which of the two happens with no edit. Include the tools that land in
a toolkit Loom already withholds: they are hidden without any edit, which is
how pull 14's three environment-link tools were hidden without Carl ever
seeing them. The command below prints each tool name upstream added (`>`) or
dropped (`<`) beside its toolkit file; `UPSTREAM_WITHHELD_TOOLS` in
`apps/server/src/mcp/toolkits/workstream/families.ts` says whether that
toolkit is withheld. When it prints no `>` line, §8.1 says so.

```
tools() { git grep -o 'Tool\.make([^,]*' "$1" -- apps/server/src/mcp/toolkits ':!*.test.ts' | cut -d: -f2-; }
diff <(tools "$(cat docs/upstream-sync/UPSTREAM_BASE)") <(tools upstream/main) | grep '^[<>]'
```

A pull that touches `apps/server/src/serviceLauncher.ts`, `cloud/serviceProtocol.ts`,
`cloud/selfUpdate.ts` or `cloud/pinnedRuntime.ts` runs
`vp test run apps/server/src/loom/deploy/launcherSeam.test.ts`: Loom's deploy leans on those
files without editing them (`deploy/README.md`).

The history of a runbook from before it was split is under its old file name:
`git log -- docs/upstream-sync/39-cadence-pull-14-20261101.md`.
