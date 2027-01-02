# 46: Cadence pull 21 (base `a2c6aa2394` → upstream `main` `acf6a7af00`, 2027-01-02)

**Status: S1 done (2 Jan). Merge commit `9341d460b3`; all 366 scripted proofs pass; the first measured pass took 91 seconds and peaked at 4.6 GiB (DL-4737). Next: Gate 1, then the two integration tracks, which work from `.artifacts/pull21-s1/check/`.**

This is the runbook for pull 21. It is the first pull run on **sloth**, a
22 GB machine shared with the house's services, and not on the cockpit VM, so
its shape differs from pull 20's (doc 45) in how anything heavy runs: one
heavy command at a time, each in its own memory-capped cgroup, checks a
package at a time and never per edit, the full test suites once, the
whole-tree check once and only inside the ship (§2, §13). The merge itself is
larger than last week's: 211 conflicted paths, resolved by a lead and five
lane coders, three at a time.

This page carries the status, the session plan (§9, below, with the files
each session reads and every heavy run the plan contains) and the contents;
every other section is its own file named by its section number, so §6 is
`06-seams.md`. The decision log (§11) is `decision-log.md`, one table every
session appends to: grep it for a `DL-` number or a path rather than reading
it whole. Where a section file and a later row disagree, the row wins.
Everything left for after the merge is a row in `follow-ups.md`, and the
post-deploy session's procedure is "After the merge" in
[`../README.md`](../README.md).

Carl's words that started it, in full: "The t3 code weekly upstream pull. Can
you proceed in that. But on this machine we're memory constrained so reduce
how frequent VP check and that sort of thing runs". Everything else here is
measured from the trial merge, the two trees, and read-only queries of sloth's
own database and host. The research threads' findings stay on disk in this
worktree for the whole pull (`.artifacts/pull21-measure/findings/`,
gitignored), with the scratch resolutions they tested their rows on
(`.artifacts/pull21-measure/resolved/`; overlaid together on a copy of the
trial they leave no marker and pass all 365 scripted proofs, §7.2); no instruction a session needs lives
only there.

**Who reads what first.** Carl: §0 and the table in §8.1. An S1 coder: its
row below, §1, §13's "Heavy commands", §7, then its zone files. A gate
reviewer: its row below.

---

## Contents

- [0. Headline](00-headline.md)
- [1. Topology and invariants](01-topology.md)
- [2. Departures from pull 20's shape: how S1 is cut, how heavy commands run, which standing steps survive, PR #727](02-departures.md)
- [3. Surface sizing, by zone](03-sizing.md)
- [4. Agent tools and prompt text](04-agent-tools.md)
- [5. Toolchain, Node, migrations and the launcher](05-toolchain-migrations.md)
- [6. Seams, read and recorded](06-seams.md)
- [7. Resolution doctrine: the rules, S1's mechanics, cross-lane contracts and unmarked edits, what Gate 1 runs and reads](07-doctrine.md)
- [8. Pre-rulings: the rows for Carl, the rulings carried, the open issues](08-pre-rulings.md)
- 9. Sequencing: sessions, order, heavy runs, definition of done (below), and [verification: S4's one live pass and what cannot be reached from sloth](09-verification.md)
- [10. Gate and audit checklist for the end state, with S3's boots](10-gate-checklist.md)
- [11. Decision log (coders append here)](decision-log.md)
- [12. Risks](12-risks.md)
- [13. Tooling notes, with the heavy-command wrapper](13-tooling.md)
- [Appendix A: reproduce the sizing](a-reproduce-sizing.md)
- [Appendix B: file-to-zone partition (211 conflicted paths)](b-conflict-partition.md), and the zone files:
  [B.1 config](b01-config-toolchain.md) ·
  [B.2 docs, `AGENTS.md`, evals](b02-docs.md) ·
  [B.3 server core and wire](b03-server-core.md), [its tests](b03-tests.md) ·
  [B.4 providers, pi and usage](b04-providers-pi.md) ·
  [B.5 server platform](b05-server-platform.md) ·
  [B.6 web chat](b06-web-chat.md) ·
  [B.7 web panels](b07-web-panels.md) ·
  [B.8 web sidebar, settings, routes](b08-web-sidebar-settings.md) ·
  [B.9 contracts, shared, client-runtime, terminal](b09-packages.md) ·
  [B.10 mobile](b10-mobile.md)
- [Appendix C: silently merged overlap (282 files), with the known breaks and the open-PR table](c-silent-overlap.md)
- [Appendix D: where a Loom hunk or import moves this pull, the two import rewriters, and the expected type errors](d-rehoming.md)
- [Appendix E: every standing ruling, with a check for each and its state in this merge](e-rulings-coverage.md)
- [For deploy](deploy.md)
- [Follow-ups](follow-ups.md)
- [The integration tracks: how they work on this machine](s2-integration.md)
- [`tools/`](tools/): the heavy-command wrapper, the measurement scripts, the proof runner, the scans and the two import rewriters
- S3 record, S4 record, the two overlap reviews, the production-edit review, `eval-summary.md`: written by those sessions

## 9. Sequencing: sessions, order, heavy runs, definition of done

Order: S0 → S1 lead opens → S1 lanes, three at a time (packages, core and
chat first; server and sidebar as slots free) → S1 lead closes (the two
import rewriters, the one merge commit, the first measured pass) → Gate 1
(one reviewer, nothing heavy) → the two integration tracks with the two
overlap reviewers beside them (read-only), each defect fixed by the track
that owns the file → S3 (a catch-up merge of `origin/main`, then the final
full run) with the review of the tracks' production edits beside it
(read-only) → the hand-back eval → S4's one live pass → final catch-up merge
and `git ls-remote` check → shipper on Carl's word → the post-deploy session
on sloth. The orchestrator sends Carl the §8.1 rows as a short rulings batch
as soon as this runbook passes its gate; no row blocks S1. Whoever writes
that rulings document records Carl's answers in the decision log (DL-4990 to
DL-5009) and runs no git write while the merge is open (§1).

**Rules every session works under** (§1, §13):

- **Anything heavy goes through `tools/heavy.sh`**, one at a time across the
  pull, and long runs under `bg_start`. Heavy is: an install, any `vp run
  check`, knip, a build, any `vp test`, a server boot, a dev server, the eval,
  `pnpm ship`. A session that bypasses the wrapper can lose its own turn to a
  memory kill, or push the machine far enough that Loom or a house service is
  killed instead.
- **Checks run a package at a time, at the end of a batch of fixes.** Work
  from the saved output of the last run; three runs a package in the
  integration tracks, a fourth is a DL row.
- **Node 26.15.1 by the path prefix of §13** on every command that runs
  `node`, `pnpm`, `vp` or `git commit` (the wrapper adds it itself).
- **At most four threads working at once**, the session's lead included.
- Every session reads §1 first and greps the decision log for its files.
  Anything left for after the merge is a row in
  [`follow-ups.md`](follow-ups.md). Read `subscription_usage` before
  launching S1's lanes, the integration tracks and the eval. No session
  fetches `upstream`, and nobody runs `git log -S`, `-G` or `-p` over the
  week's range (§13).

Each task below has one owner. Where a zone file, an appendix and this table
seem to give a task to two sessions, this table and §7.3 decide.

| Session | Reads | Delivers | Definition of done |
| --- | --- | --- | --- |
| S0: substrate (this) | Writes every file here | This runbook; the trial merge; DL-4500 to DL-4729 | Committed; gate-reviewed |
| S1 lead, opening | §1 [`01-topology.md`](01-topology.md), §2.1 [`02-departures.md`](02-departures.md), §5.1 to §5.4 [`05-toolchain-migrations.md`](05-toolchain-migrations.md), §7.1 and §7.2 [`07-doctrine.md`](07-doctrine.md), §13 [`13-tooling.md`](13-tooling.md), [`b-conflict-partition.md`](b-conflict-partition.md), [B.1](b01-config-toolchain.md) (it ends with the ordered steps), §12 | `free -g` (at least 6 GB available before the install); `git fetch origin`, then `git ls-remote origin refs/heads/main` equals `git rev-parse origin/main`; `origin/main` still `70ca769739` or merged in (never rebased); the merge command (§1) in this worktree; the conflict set checked against Appendix B (211 paths, 2 UD); B.1 by its ordered steps: the manifests and the `@pierre/diffs` patch written by its two scripts, `packages/contracts/src/index.ts` kept as `slackBridge.loom.ts` with the seven Loom subpaths added (DL-4535, DL-4536), `git checkout --theirs pnpm-lock.yaml`, then **`vp i` through the wrapper until the lockfile is unchanged**; `mkdir -p .artifacts/pull21-s1`; the first three lanes launched | The lockfile is stable on a second `vp i`; B.1's proofs print their values; no marker in B.1's paths; `git diff --name-only --diff-filter=U` lists Appendix B's other paths and no other; §10's lines for this session; a DL row (DL-4730 to DL-4749) for any difference |
| S1 packages lane (B.9, then B.10) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.9](b09-packages.md), [B.10](b10-mobile.md); in [`06-seams.md`](06-seams.md) the group "Shared packages and the phone" | Starts with B.9's contracts, which the other lanes lean on. Every conflicted path resolved per its rows and every entry of the two files' "Unmarked files" made, among them **the phone's thread-list rules kept on the phone's side**: the wrappers in `threadList.ts`, the import in `useThreadList.ts` that has no marker, and the flag in the row (DL-4710); DL rows in `.artifacts/pull21-s1/dl-packages.md` (DL-4750 to DL-4769) | No marker in its paths; `tools/proofs.sh` on its two zone files prints no `BAD` line; `vp fmt` on the files it touched; no git command that writes the index or tree; every departure from a zone file is a DL row; the hand-back lists resolved, new and unmarked-edited files, each file where its result differs from the scratch resolution (§7.2) and why, and what it leaves for the integration tracks |
| S1 core lane (B.3's 20 source paths) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.3](b03-server-core.md); §4 [`04-agent-tools.md`](04-agent-tools.md); in [`06-seams.md`](06-seams.md) the group "Server core" | Every conflicted source path of B.3 resolved per its rows, and **all 22 of its unmarked edits, of which U1 to U5, U7, U11 and U12 are the ones that compile when forgotten**: Loom's own tables written inside the commit (U1), a finished root settling when opened (U2), a message this build cannot read (U3), forking an imported thread (U4, U5), a steer during worktree set-up keeping its author label (U7), a thread's diff not showing a sibling's edits (U11, U12). The joint sub-thread and captain block in `ProviderSessionManager.ts` (DL-4511); the three injected notes that name a withheld tool (DL-4513); **Appendix D's row for `WorkstreamLivenessSweep.ts`, which no zone file lists**; DL rows in `.artifacts/pull21-s1/dl-core.md` (DL-4770 to DL-4789) | As the packages lane; `tools/proofs.sh` on `b03-server-core.md` prints 41 `ok` (on the trial 29 are `BAD`); no provide chain in `server.ts` or `ws.ts` passes 20 steps (three sit at exactly 20) |
| S1 chat lane (B.6, B.7) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.6](b06-web-chat.md), [B.7](b07-web-panels.md); in [`06-seams.md`](06-seams.md) the group "Web: chat and panels" | Every conflicted path resolved per its rows and every entry of the two "Unmarked files" sections made, among them: the `!` thread menu after upstream moved the step that follows detection (DL-4650), `#123` and bare paths in a rendered Markdown file (DL-4652), bare file names finding their file (DL-4653), the two undeclared names in `MarkdownThreadLink.tsx` and `composerDraftStore.ts`, `ChatHeader.tsx`'s `onOpenThread`, and the file-link split: `.mdx` documents to the side panel, other files by upstream's setting (DL-4515); **Appendix D's rows for `OpenQuestionsRail.tsx` and `threadMention.ts`, which no zone file lists**; DL rows in `.artifacts/pull21-s1/dl-chat.md` (DL-4790 to DL-4809) | As the packages lane; `tools/proofs.sh` on its two zone files prints no `BAD` line |
| S1 server lane (B.4, B.5, B.3's tests) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.4](b04-providers-pi.md), [B.5](b05-server-platform.md), [`b03-tests.md`](b03-tests.md); §4; §5.5; in [`06-seams.md`](06-seams.md) the groups "Pi, providers, usage" and "Server platform"; Rule T in §7.1 | Every conflicted path resolved per its rows and every "Unmarked files" entry made, among them: Loom's migration clause in **both** branches of `Sqlite.ts` (DL-4563, DL-4610); the foreign-home guard on upstream's four new Git writers (DL-4550, DL-4612, DL-4613); the live-home refusal that moved above its marker in `serverCommand.ts` (DL-4611); the three Git-status faults around Loom's poller (DL-4614 to DL-4616); in pi's adapter the history length (DL-4630), the spend counted once (DL-4631) and the third argument in `managedProvider.ts` (DL-4636); **Appendix D's D.2a, `LoomLinkClient.ts`, which no zone file lists and without which the server does not start**; DL rows in `.artifacts/pull21-s1/dl-server.md` (DL-4810 to DL-4829) | As the packages lane; `tools/proofs.sh` on its three zone files prints no `BAD` line; the hand-back names every Loom test case kept or dropped |
| S1 sidebar lane (B.8) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.8](b08-web-sidebar-settings.md); in [`06-seams.md`](06-seams.md) the group "Web: sidebar and settings" | Every conflicted path resolved per its rows and every "Unmarked files" entry made, among them: every Loom line of the deleted `ProviderInstanceCard.tsx` re-homed in upstream's new provider pages (DL-4561, DL-4562), `useAvailableSettingsSearchItems.ts`'s missing import, and the eleven web translation catalogues by B.8's script; DL rows in `.artifacts/pull21-s1/dl-sidebar.md` (DL-4830 to DL-4849) | As the packages lane; `tools/proofs.sh` on `b08-web-sidebar-settings.md` prints no `BAD` line |
| S1 lead, closing | §7.2, §7.3 (the lead's lists), [B.2](b02-docs.md), [`d-rehoming.md`](d-rehoming.md) (the two rewriters and the closing checklist), §13 "The first measured pass", §10's lines for this session | After the last lane hands back: B.2's hunks (`AGENTS.md` stays Loom's); **`tools/contractsbarrel.mjs --write` then `tools/effectbarrels.mjs --write`**, with their proof greps; `vp fmt` on what they changed; the `git rm` and `git mv` Appendix D's checklist names; `tools/proofs.sh` (every zone file) and Appendix E's script; `tools/names.cjs` over the silently merged and conflicted files; everything staged **except the rulings directory** (§1); the lanes' DL rows appended; **one merge commit** (`--no-verify`); the document linter (§13); **the first measured pass** (§13: eleven package checks and this runbook's `tools/` through the wrapper, each output saved under `.artifacts/pull21-s1/check/`); the trial worktree removed | `git diff --check` clean outside `patches/`; 0 markers; `proofs.sh` prints no `BAD`; Appendix E's script fails only on rows a DL row explains; `names.cjs` prints nothing unexplained; `unmarkedsweep.sh` clean against `origin/main` evaluated on the new base; `Migrations.ts` byte-identical to upstream's; `git diff HEAD~1 -- AGENTS.md` shows only B.2's lines; the commit has the two parents of §1; a DL row with the linter's exit code and, per package, the first pass's error count by rule, its seconds and its peak memory from `heavy.log` (not gated) |
| Gate 1 (one reviewer; **runs nothing heavy**) | §7.1, §7.3, §7.5 [`07-doctrine.md`](07-doctrine.md); [`e-rulings-coverage.md`](e-rulings-coverage.md)'s introduction and its rows not met on `main`; [`d-rehoming.md`](d-rehoming.md); S1's DL rows; §13's tree check | Read-only review of the merge commit, in §7.5's order: the `merge-tree` tree check; `tools/proofs.sh`; Appendix E's script; then a read of the rows §7.5 lists: this week's moves and narrowed reads, every unmarked edit a zone file marks **reads**, and each lane's stated differences from the scratch resolutions | `clean` / `fixed_inline` / `needs_rework` naming the session. It does not read every marked row (§2.3) |
| Integration, server track (S2a) | [`s2-integration.md`](s2-integration.md); the saved first pass for `packages/contracts`, `shared`, `provider-core`, `provider-pi`, `scripts`, `evals`, `apps/server`; §4; §5.5; "Left for the integration session" in B.1, B.3, B.4, B.5, B.9; [`d-rehoming.md`](d-rehoming.md)'s expected type errors (server); §10's lines | Works from the saved files, not from a check of its own: the type and lint errors of its packages, Loom's server tests and test kits re-pointed, the new lint findings (§6), the one new test for the server branch of `Sqlite.ts` (DL-4610) and the one for DL-4630, `agentContextBudget.json` re-measured (DL-4524). **After each batch, that package's check once, through the wrapper; then only the test files beside what it changed.** The server overlap reviewer's defects, each with the tests beside it. **It does not move production wiring to make a test pass**: Loom's session composer sits where it sits in `runtimeLayer.ts`'s production chain for a reason the code does not show (§6), and `runtimeLayer.loom.test.ts` is re-pointed, never weakened | Each of its packages' checks exits 0 on its last run, within three runs a package or with a DL row; `runtimeLayer.loom.test.ts` passes with its assertions unchanged; **no full suite**; a DL row (DL-4860 to DL-4889) with the counts and one per production file it edited, saying why |
| Integration, client track (S2b) | [`s2-integration.md`](s2-integration.md); the saved first pass for `packages/client-runtime`, `apps/web`, `apps/mobile`, `apps/desktop`; "Left for the integration session" in B.6 to B.10; [`d-rehoming.md`](d-rehoming.md)'s expected type errors (client); §10's lines | The same for its packages, and `packages/terminal-ghostty` if B.9 left anything there; Loom-only client tests re-pointed; `vp run lint:mobile` once, through the wrapper; the document linter's fix, first, if S1's run failed. The client overlap reviewer's defects. **No `/preview` screenshot pass** (§2.3) | Each of its packages' checks exits 0 on its last run, within three runs or with a DL row; `reactCompilerCoverage.test.ts` passes; a DL row (DL-4890 to DL-4919) per production file it edited, saying why |
| Overlap review ×2 (beside the tracks; read-only; **runs nothing heavy**) | Appendix C [`c-silent-overlap.md`](c-silent-overlap.md): "Known breaks" first, then its table in rank order (server half: 135 files; client half: 147); §8.2 and [`e-rulings-coverage.md`](e-rulings-coverage.md) for the files that carry a standing ruling | The server reviewer reruns Appendix C's scans on the merged tree (light) and records them in its file, which the client reviewer reads; then each writes **its own file**, `clean-overlap-review-2s.md` or `clean-overlap-review-2c.md`, first line `Status: in progress` then `Status: complete`: a disposition per file (OK, OK with a note, DEFECT with the line and the reason). **For each Loom line, it also asks what feeds it**: the query, prop or list the line reads, compared at the base and the target, because this week upstream narrowed reads under Loom lines without touching them (§6). A break Appendix C already lists with its owner is not a new DEFECT. **Each reviewer notifies the track that owns a defect directly** | Every file of its table has a disposition; every DEFECT is a task for the track that owns the file |
| Review of the integration tracks' production edits (beside S3; read-only) | The two tracks' reports and DL rows; `git diff <merge commit>..HEAD --stat -- . ':!*.test.*' ':!*.story.*' ':!*testkit*'`; §6, "Loom's session composer"; [`e-rulings-coverage.md`](e-rulings-coverage.md) | Reads every production line the tracks changed outside tests and comments, asking of each: did making a check or a test pass change what runs in production? **First: `apps/server/src/orchestration-v2/runtimeLayer.ts` and `runtimeLayer.loom.test.ts`.** Then every layer, provide chain, default, guard and suppression either track touched. Writes `production-edit-review.md` here, first line `Status:` | Every production file either track edited has a disposition; a defect goes to the track that made the edit, with a test; DL rows DL-4935 to DL-4944 |
| S3: integrate (the final full run; every step through the wrapper, in this order) | §10 [`10-gate-checklist.md`](10-gate-checklist.md) with "S3's boots", §12, §13, §5.5 to §5.7, [`deploy.md`](deploy.md), Appendix C's open-PR table; writes `s3-record.md` | **The catch-up merge first** (`git fetch origin`; `origin/main` merged in, never rebased; a semantic check of any PR that touches a file the pull resolved; no duplicate Loom migration id; a DL row, "nothing to merge" included). Then: `vp i` once, lockfile unchanged; **the final pass, a package at a time, over every workspace** (§10 has the loop: its union is the whole tree); `vp run knip:check` once; **the deploy's own build line, on the service's Node 26.13.1** (§5.3); **each suite once, from its package directory, `VITEST_MAX_WORKERS=4`**, smallest first and the server suite last under `bg_start`; the audits (`unmarkedsweep.sh` and its `--report`, `lostdecls.py`; both light); **the two boots of §10**, on the built server under Node 26.13.1: a slice cut by the *running* release's `migrate-dev-db`, booted by the merged build, with the nineteen upstream migrations and Loom's 1079 timed; and the boot that proves Loom's ledger runs when upstream's is already current (B.5, "The boot proof"); `UPSTREAM_BASE` advanced to `acf6a7af00a8fcd76aad98a350a33bca03e21563`; §10 filled; `deploy.md`'s slots filled. **Not run** (§2.3): a fresh install from deleted `node_modules`, the whole-tree check, `check:changed`, the all-apps build, the empty-home boot, the old release against the new database, a ship dry run | All green; a failure that is the host's and not the tree's is named with the proof (the same test on `origin/main`'s code, or upstream's); a test that fails under load and passes alone is rerun alone and recorded; every heavy run's seconds and peak memory copied from `heavy.log` into `s3-record.md`; the boot homes deleted |
| Hand-back eval (after S3's suites; one run) | [`../README.md`](../README.md) "Before the shipper"; `evals/README.md` Cost; `evals/loom-handback/README.md`; pull 20's [`eval-summary.md`](../45-cadence-pull-20-20261221/eval-summary.md) and §6.8 of its `06-seams.md` for the stale check and the header | In S3's tree at S3's final commit, `subscription_usage` read first, through the wrapper: the stale check of the base requests; the request diff (`--requests-only`, no model call) against `origin/main`'s; then `cd evals && pnpm loom-handback --out runs/pull-21` on the eval's default model; `eval-summary.md` here: the header filled in, then the run's `summary.md` verbatim | `eval-summary.md` committed; no `error` rows; verdicts compared with pull 20's; a case that passed last pull and fails now is rerun alone at `--samples 20` before anyone acts; a DL row (DL-4965 to DL-4969) with cost and wall time. Pull 20's run cost $45 and 19.5 minutes |
| S4: one live pass (after the eval; it holds the heavy lock while its dev server runs) | [`09-verification.md`](09-verification.md); §6; §10; writes `s4-record.md` | On S3's tree: `vp run dev` through the wrapper; one `Replay (dev)` turn first; then §9's list, the journeys that prove this pull's silent-loss risks first; fixes for what fails go to the track that owns the file, with that package's check and the tests beside the fix. The phone list is not run (no emulator on sloth): it is a `follow-ups.md` row | §9's list run, or each unrun journey named with why and who can run it; `deploy.md`'s S4 slots filled; the dev server stopped and the lock released; DL rows (DL-4970 to DL-4989) |
| Final catch-up and `main` check | §1, §10 | Immediately before the shipper: `git fetch origin`; merge `origin/main` if it moved (the same checks as S3's first step, that package's check and the tests beside what it touched); then `git ls-remote origin refs/heads/main` equals the merged `origin/main` | A DL row (DL-5010 to DL-5019); no gap between the check and the shipper |
| Shipper | [`deploy.md`](deploy.md); §12, "The ship's whole-tree check" | With every other thread of the pull idle and no dev server running: `git diff --cached` is empty (§1); `free -g`; then, under `bg_start`, `tools/heavy.sh ship <cap> pnpm ship --merge-only -m "<the PR title>" --summary "<one line on what someone using Loom gets>" --kind noticeable`, on Carl's word. The ship runs the pull's one whole-tree check. The cap is at least 12G, so the wrapper needs 13 GiB available and **refuses without running anything when there is less: on 2 Jan sloth had 10 to 11**. If the wrapper refuses or the check is killed for memory: **stop, change nothing, and report**; §8.1 row 1 says what happens next | PR merged, branch deleted. The deploy is Carl's, with `deploy.md` |
| Post-deploy (a new thread on `main`, **on sloth**; the orchestrator schedules it when the shipper reports the merge, or runs it when Carl says he has deployed) | [`follow-ups.md`](follow-ups.md), §8.3, [`deploy.md`](deploy.md) ("What each machine can confirm afterwards"); "After the merge" in [`../README.md`](../README.md) | What `deploy.md` says happens at and after the switch, read back from **sloth's** install, read-only; an outcome for every `follow-ups.md` row, pull 20's open rows included (its own post-deploy session left no trace: §8.3); everything only the cockpit can read on one issue naming the cockpit as its reader; `recaps/pull-21-post-deploy/recap.mdx` for Carl, as a PR; `~/.cache/loom-pull21/` deleted | Every check has a result or a named owner; no open item is recorded only in the runbook, a thread or a task tree; Carl has the document |

### Heavy runs: every one the plan contains, and who runs it

| # | Session | Heavy run | Times | Cap to start from |
| ---: | --- | --- | --- | --- |
| 1 | S1 lead, opening | `vp i` | 2 (until the lockfile is unchanged) | 5G |
| 2 | S1 lead, closing | the first measured pass: `vp run check <package>` for eleven packages and this runbook's `tools/`, saved | 12, once each | 8G |
| 3 | Integration, server track | `vp run check <package>` after a batch of fixes | at most 3 a package over 7 packages | 8G |
| 4 | Integration, server track | `vp test run <the test files beside its changes>` | as batches end | 6G, 4 workers |
| 5 | Integration, client track | `vp run check <package>` after a batch of fixes | at most 3 a package over 4 packages | 8G |
| 6 | Integration, client track | `vp test run <files>`; `vp run lint:mobile` | as batches end; once | 6G, 4 workers |
| 7 | S3 | `vp i` | 1 | 5G |
| 8 | S3 | the final pass: `vp run check <paths>` over every workspace in groups | 13, once each | 8G |
| 9 | S3 | `vp run knip:check` | 1 | 6G |
| 10 | S3 | the deploy's build line | 1 | 6G |
| 11 | S3 | each test suite, from its package directory | 12 suites, once each | 6G, 4 workers |
| 12 | S3 | two boots of the built server, and the running release's `migrate-dev-db` for the slice | 3 | 3G |
| 13 | Eval | `pnpm loom-handback` (`--requests-only`, then the run) | 1 each | 4G |
| 14 | S4 | `vp run dev` for the live pass; beside it, by the one `HEAVY_UNDER` exception (§13), a second server that must be refused | 1, held for the pass; 1 short | 6G; 1G |
| 15 | Final catch-up | the check of the packages a catch-up touched, and the tests beside | 0 unless `main` moved | 8G |
| 16 | Shipper | `pnpm ship --merge-only` (the whole-tree check, the unmarked-line sweep, the two agent-context tests) | 1 | all that is available, at least 12G |

Nobody else runs anything heavy: not the lanes, not Gate 1, not the overlap
reviewers, not the production-edit review, not the post-deploy session. Pull
20, for comparison, ran the whole-tree check at every one of these points
and between them, the full server suite twice, two builds, a fresh install,
two dev servers for a screenshot pass and four live passes.

### What each later session costs, and what would change the plan

- **Sizes.** S1 is about 3.2 of pull 15's S1 in sequence (§2.1); every lane is
  under 0.8. The integration tracks carry two mechanical loads new this week,
  both done by script before they start (the two import rewriters), and
  upstream's newer Oxlint, which reports more under existing rule names
  (§6).
- **If the first measured pass is killed at its cap** on `apps/server` or
  `apps/web` twice, the pull stops at the merge commit and the orchestrator
  decides (§12): the per-package check is the floor this plan stands on.
- **If the first pass reports far more than expected**, the tracks record the
  count first and suppress with a reason anything whose fix would change
  behaviour, each named in a DL row.
- **If a lane runs short of context**, §7.2 names the split.
- **If `origin/main` moves before S1 opens**, the lead merges it first; only a
  PR touching a conflicted path needs the sizing re-run (Appendix C's table).
- **If the ship's whole-tree check cannot complete on sloth**, nothing is
  bypassed: §8.1 row 1 and §12.
- **If S3's migration time on sloth's slice scales to more than 120 s for the
  cockpit**, `deploy.md` tells Carl to raise the release runner's start limit
  before he deploys there; nothing else changes.
