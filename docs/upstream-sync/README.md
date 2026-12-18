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
[`44-cadence-pull-19-20261214/`](44-cadence-pull-19-20261214/); a new pull's S0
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
  follow-ups.md           everything left for after the merge: one table, a row per item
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

**Rule T: a Loom test case in a test upstream deletes or thins.** The case is
kept (in place, or re-homed to a `*.loom.test.ts`) only if it is the only test
of a Loom behaviour **and** clears the keep bar in
[`docs/internals/15_testing.md`](../internals/15_testing.md), "What to test".
Otherwise it goes with upstream's block and nothing replaces it. Pull 13 §5.2's
other rules ([`05-test-prune.md`](38-cadence-pull-13-20261025/05-test-prune.md))
stand; the behaviours its rule 3 names are examples, not cases that clear the
bar.

This replaces "No Loom case that is the only test of a Loom behaviour is
dropped" (DL-3011, DL-3512; pull 19's §7.1 and its §8.2 bullet "Rule T
(amended)"), under which pull 19 kept nine cases: the next S0 retires that
bullet by name. The reason is the keep bar, not a ruling of Carl's; his word
covers only the two paths of pull 19's `follow-ups.md` row 32, the thread
settlement worker and a restart-continuation retry, whose lost upstream tests
he called "exactly the sort of tests that *should* have been removed". Loom's
own tests were cut to the same bar in December 2026
(`recaps/loom-test-cut/recap.mdx`), so a test an earlier
runbook or `DL-` row names may be gone on purpose: point the row at a check
that exists; do not restore the test.

Before the shipper, a pull runs the whole hand-back eval once on its merged
branch, on the eval's default model (`cd evals && pnpm loom-handback --out
runs/pull-<n>`), and copies that run's `summary.md` into the runbook directory
as `eval-summary.md`. This is the one untargeted eval run Loom makes: every
other change runs only the cases it reaches (`evals/README.md`, Cost), and the
pull is where a week of Loom merges and upstream's text meet. Compare the
verdicts with the previous pull's `eval-summary.md`; the first pull to run it
has none and records the baseline. Some cases fail on unchanged text, so a case
that passed last pull and fails now is rerun alone at `--samples 20` before
anyone acts on it. One that still fails is rerun on the week's merges to find
the change, then fixed in the pull or left as a row in `follow-ups.md`.

The history of a runbook from before it was split is under its old file name:
`git log -- docs/upstream-sync/39-cadence-pull-14-20261101.md`.

### After the merge: `follow-ups.md` and the post-deploy session

A pull's sequence used to end at the shipper, and what it left for later stayed
in whichever file its session wrote it in: pull 15's sat unread in eight files
until an audit a fortnight later. So every runbook carries one list and one
last session, whether or not the runbook S0 starts from has them.

**`follow-ups.md` is the one list.** Whatever a session leaves for after the
merge is a row there, and other files only cite the row: a finding S0 needs no
ruling on, a gate review's follow-up, a journey S4 could not run live, a check
only the live install can answer, a call that is Carl's once he has used the
change. S0's own follow-ups are rows too; §8.3 only cites them (pull 17 kept a
second list in §8.3 and three items were counted twice). A row says what the
item is in words a reader outside the pull can follow, where it came from
(session, `DL-` number or file) and what it needs: a check after the deploy,
Carl's call, or agent work. A session that leaves nothing adds no row. S0 tells
every session this in the sequencing section, beside the line about the
decision log.

**The post-deploy session is the last row of the sequencing table**, after the
shipper. Its row reads `follow-ups.md`, `deploy.md` and this section.

- **Start.** When the shipper reports the merge, the pull's orchestrator
  schedules the session before it finishes (`schedule_task`): a `once` task for
  the next morning, `bindToCurrentThread: false`, titled `Pull <n> post-deploy`,
  with a prompt that says the orchestrator set it, not Carl, and names the
  runbook directory, the merge commit and this section. It runs as a new thread
  on a fresh worktree of `main`, so it needs none of the pull's own threads
  (pulls 12 and 13's were archived on ship day). `once`, because a one-time task
  whose hour passes while the VM sleeps runs on wake and a `fixed_time` one is
  skipped. If Carl says he has deployed before it fires, in any thread, the
  session runs then and the pending task is deleted (`list_scheduled_tasks`,
  `delete_scheduled_task`) so it does not run twice.
- **Is the deploy live.** The deploy is Carl's and may not have happened. The
  release contains the merge when `git merge-base --is-ancestor <merge>
  <sha>` succeeds for the `sha` of `loom-deploy status --json`; read the checks
  once its `phase` is `live`. During the five-minute watch the launcher update
  reads `pending` and becomes `committed` at the end, which is normal. If the
  release does not contain the merge, the session schedules itself for the next
  morning and stops with a plain reply (not a `workstream_submit`, which would
  mark it done). That is the only reason to reschedule.
- **Checks, read-only.** Read back from the live install what `deploy.md` says
  happens at and after the switch, and run the check rows. A check that waits
  on an event (Carl installing the phone app, answering a prompt, a message
  sent during a switch) or needs a device this host lacks is reported as not
  read, with what to read, what a pass looks like and who can read it; all of
  one pull's go on one `post-pull` issue, and each session re-reads earlier
  pulls' unread-check issues and closes those that pass. Where a check must be
  read from the server's trace file soon after an event, say how long the file
  currently holds and ask Carl in the recap to tell a thread right after the
  event. To tell a host reboot from a deliberate restart, compare the
  launcher's start time with `uptime -s`. Journal times are local and
  `loom-deploy` times UTC: convert to one.
- **An outcome for every row**, with its evidence: done, moot, dropped or open.
  An item whose only effect is on threads from before the pull is dropped
  without asking (Carl, reviewing pull 15's leftovers: "all the stuff here
  that's trying to support "old" threads, or backport stuff to threads I'm never
  going to touch, is safe to drop"). Every open `post-pull` issue the runbook
  says the pull fixes or changes is re-checked and gets a comment saying what
  changed.
- **An issue for each open item worth acting on**, filed with the
  `report-loom-issue` skill (`--needs-design` when the call is Carl's) and then
  labelled `post-pull`. Before filing, search threads (`thread_search`) and
  open issues for work already under way, and point there instead. An item that
  belongs to an open `post-pull` issue is a comment on it with the evidence;
  small agent-work items from one pull go in one issue; an earlier pull's issue
  is closed only when every item in it is fixed, with the evidence. Not a task
  in the pull's goal: that tree is archived with the goal, which is how pulls 12
  and 13 lost theirs. The board is public, so a live credential or other
  security gap goes to Carl in the document instead. An open item the session
  recommends dropping or accepting as it is gets no issue: unanswered, the
  recommendation stands.
- **One decision document for Carl** (`mdx-visual-recap`,
  `recaps/pull-<n>-post-deploy/recap.mdx`, signed with role `recap`): what
  needs him first, each with a recommendation and its issue; then the check
  results; the done, moot and dropped rows folded, so he can see nothing was
  lost. The previous pull's post-deploy recap is the shape and size to aim for.
  It goes out as a PR (`pnpm ship --pr-only`, after `git add`: `pnpm ship`
  refuses untracked files), linked to the thread, and merges on Carl's "ship
  it" once his answers to its cards are written into it, so the committed
  record carries his rulings. A prompt the orchestrator wrote is not his word
  to ship.

The work splits well into two children: one reads the live install (the
`deploy.md` items and earlier pulls' unread-check issues), the other gives the
rows their outcomes and files the issues, each named the issues it owns.

Done when every check has a result or a named owner, every row has an outcome,
no open item is recorded only in the runbook, a thread or a task tree, and Carl
has the document. His answers are applied to the issues when they come; what he
approves is ordinary Loom work from its issue.

**The next pull's S0** reads `gh issue list --label post-pull --state open`,
which holds every earlier pull's leftovers and not only the last one's. An issue
whose files the merge conflicts in or rewrites becomes merge work in the zone
that owns the file, with a `follow-ups.md` row to close it after the deploy; the
rest stay issues and are not copied into the runbook.
