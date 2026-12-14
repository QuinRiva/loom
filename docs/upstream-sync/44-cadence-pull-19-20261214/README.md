---
manager_sessions:
  - id: 01a2729b-1ad8-74d8-8e4b-8a323338f057
    name: Pull 19 runbook (S0)
    role: plan
    authored_at: 2026-12-14T04:58:22.511Z
---

# 44: Cadence pull 19 (base `4cf5a21959` → `upstream/main` `349fb6fb16`, 2026-12-14)

**Status: built and proved, awaiting Carl's word to ship (14 Dec). Merge commit `702bc22d063`, Gate 1 clean; S2a and S2b green; Gate 2 found three compile-only defects, fixed; a review of the integration tracks' edits found Loom's session composer unwired on the production root, fixed with a test (DL-3745); S3 green from a fresh install (`s3-record.md`); the hand-back eval's baseline is 41 of 41 (`eval-summary.md`); S4's two live passes pass, with one upstream behaviour recorded for Carl (Escape in the message box never stops a turn, `follow-ups.md` row 44); `origin/main` `08228f123a5` merged in (DL-3800). Carl ruled on §8.1 (DL-3785 to DL-3794): Node 26.14.0 is on the host, and Loom's background-job messages are no longer marked for display, which replaced DL-3518's filter.**

This is the runbook for pull 19, in pull 18's shape (doc 43): the merge is
resolved by a lead and three lane coders, cut this time by coupling (the
orchestration core with pi; web; the server platform with the shared packages
and the phone), and the later sessions follow pull 18's orchestrator's review
of what earned its cost (§2.2), plus one new step: the hand-back eval runs once
on the merged branch before the shipper.

This page carries the status, the session plan (§9, below, with the files
each session reads) and the contents; every other section is its own file
named by its section number, so §6.4 is in `06-*.md`. The decision log (§11)
is `decision-log.md`, one table every session appends to: grep it for a `DL-`
number or a path rather than reading it whole. Where a section file and a
later row disagree, the row wins. Everything left for after the merge is a row
in `follow-ups.md`, and the post-deploy session's procedure is "After the
merge" in [`../README.md`](../README.md).

Carl's words that started it, in full: "Kick off the next round of upstream
pulls". Everything else here is measured from the trial merge, the two trees
and read-only queries of the cockpit database and host.

**Who reads what first.** Carl: §0 and the table in §8.1. An S1 coder: its
row below, §7, then its zone files. A gate reviewer: its row below.

---

## Contents

- [0. Headline](00-headline.md)
- [1. Topology and invariants](01-topology.md)
- [2. Departures from pull 18's shape: how S1 is cut, which sessions stay](02-departures.md)
- [3. Surface sizing, by zone](03-sizing.md)
- [4. Agent tools and prompt text](04-agent-tools.md)
- [5. Toolchain, Node, migrations and the launcher](05-toolchain-migrations.md)
- [6. Seams, read and recorded (74)](06-seams.md)
- [7. Resolution doctrine: the rules, S1's mechanics, cross-lane contracts and unmarked edits, Gate 1's list](07-doctrine.md)
- [8. Pre-rulings: the rows for Carl, the rulings carried, the open issues](08-pre-rulings.md)
- 9. Sequencing: sessions, order, definition of done (below), and [verification: the `/preview` pass, S4's journeys, the phone checks](09-verification.md)
- [10. Gate and audit checklist for the end state, with S3's boots](10-gate-checklist.md)
- [11. Decision log (coders append here)](decision-log.md)
- [12. Risks](12-risks.md)
- [13. Tooling notes](13-tooling.md)
- [Appendix A: reproduce the sizing](a-reproduce-sizing.md)
- [Appendix B: file-to-zone partition (131 conflicted paths)](b-conflict-partition.md), and the zone files:
  [B.1 config](b01-config-toolchain.md) ·
  [B.2 docs and `AGENTS.md`](b02-docs.md) ·
  [B.3 server core and wire](b03-server-core.md) ·
  [B.4 providers and pi](b04-providers-pi.md) ·
  [B.5 server platform](b05-server-platform.md) ·
  [B.6 web chat](b06-web-chat.md) ·
  [B.7 web panels](b07-web-panels.md) ·
  [B.8 web sidebar and settings](b08-web-sidebar-settings.md) ·
  [B.9 contracts, shared, client-runtime](b09-packages.md) ·
  [B.10 mobile and desktop](b10-mobile-desktop.md)
- [Appendix C: silently merged overlap (233 files), with the known breaks Gate 2 is told up front](c-silent-overlap.md)
- [Appendix D: where a Loom hunk or import moves this pull, and the expected type errors](d-rehoming.md)
- [Appendix E: every pull 18 standing ruling, and where pull 19 restates or retires it](e-rulings-coverage.md)
- [S2's lint conformance procedure](s2-lint-conformance.md)
- [For deploy](deploy.md)
- [Follow-ups](follow-ups.md)
- [`tools/`](tools/): the measurement scripts, the suppression rewrite and Loom's mock allowlist
- S3 record, S4 record, the two clean-overlap reviews, `eval-summary.md`: written by those sessions

## 9. Sequencing: sessions, order, definition of done

Order: S0 → S1 lead opens → S1 core, web and platform lanes in parallel → S1
lead closes (the one merge commit) → Gate 1 (one reviewer) → S2a, S2b and
Gate 2 (two read-only reviewers) in parallel, Gate 2's defects fixed by the
track that owns the file → S3 (first a catch-up merge of `origin/main`, then
the final full run) → the hand-back eval and S4 in parallel → final catch-up
merge and `git ls-remote` check → shipper on Carl's word → the post-deploy
session. The orchestrator sends Carl the §8.1 rows as a short rulings batch as
soon as this runbook passes its gate; nothing waits on them. Every session
reads §1 first and greps the decision log for its files. Anything a session
leaves for after the merge is a row in [`follow-ups.md`](follow-ups.md): what
it is in words a reader outside the pull can follow, where it came from, and
what it needs. A session that leaves nothing adds no row. Run anything over a
couple of minutes under `bg_start`. Before an install, a build or a slice,
`df -h / /mnt/fast` and stop under 15 GB free on `/` (§12). Read
`subscription_usage` before launching S1's lanes, S2's tracks and the eval
(§12). **"Types are clean" is `vp run check` (the tree) or `vp run check
<paths>` (part of it); `vp run typecheck` no longer exists (§6.1, DL-3507).**
Only S3 runs on Node 26.14.0: if the host is still on 26.13.1 when it starts,
S3 downloads the version and runs each command under it with §5.3's recipe (a
bare `n exec 26.14.0` fails in an agent shell). Every other session runs on
the host's active Node (DL-3531).

| Session | Reads | Delivers | Definition of done |
| --- | --- | --- | --- |
| S0: substrate (this) | Writes every file here | This runbook; measurement; DL-3500 to DL-3539 | Signed; gate-reviewed |
| S1 lead, opening | §1 [`01-topology.md`](01-topology.md), §2.1 [`02-departures.md`](02-departures.md), §5.1 to §5.4 [`05-toolchain-migrations.md`](05-toolchain-migrations.md), §6.5 and §6.6 [`06-seams.md`](06-seams.md), §7 [`07-doctrine.md`](07-doctrine.md), §8.2 "Merge mechanics" [`08-pre-rulings.md`](08-pre-rulings.md), [`b-conflict-partition.md`](b-conflict-partition.md), [B.1](b01-config-toolchain.md), §12 | `df -h / /mnt/fast`; `origin/main` still `881948a257` or merged in; no fetch of `upstream` (§1); the merge command (§1) in this worktree; the conflict set checked against Appendix B; **the duplicate `allowBuilds` key deleted and the `onnxruntime-node` override added before any install** (DL-3510, DL-3511); B.1 resolved (`package.json`, `apps/web/package.json`, `apps/mobile/vite.config.ts`, the `@pierre/diffs` patch, `scripts/check-changed.ts` with its i18n line, `cli-external-packages.test.ts`); `git checkout --theirs pnpm-lock.yaml`; `vp i` until unchanged | The lockfile is stable on a second `vp i` and lists one `onnxruntime-node`; no marker in B.1's paths; `git diff --name-only --diff-filter=U` still lists Appendix B's other paths and no other; §10 `workspace`, `lockfile`, `manifests`; a DL row for any difference. Then the lanes start |
| S1 core lane (B.3, B.4) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.3](b03-server-core.md) (with its tests section), [B.4](b04-providers-pi.md); §4 [`04-agent-tools.md`](04-agent-tools.md); §6.4, §6.10 to §6.25 [`06-seams.md`](06-seams.md); Rule T: [pull 13 §5.2](../38-cadence-pull-13-20261025/05-test-prune.md) | Every conflicted path of B.3 and B.4 resolved per its zone file's rows; §7.3's "Unmarked edits: core lane" made (`checkWhenIdle`, `restartSteerPrompt.ts`, the V1 consult pass, the two restored exports, the `finalizeTurn` filter, the background-job filter, the import re-points); the four S1 test keeps and `adapter.loom.test.ts`; finished files copied to `.artifacts/pull19-s1/resolved/`; DL rows in `.artifacts/pull19-s1/dl-core.md` (DL-3570 to DL-3599) | No marker in its paths; `parsesweep.mjs` clean on them; `vp fmt` on them; the per-file `loom`-line check for every Rule D file; no git command that writes the index or tree; every departure from a zone file is a DL row; the hand-back lists resolved, new and unmarked-edited files, the UD paths for the lead's `git rm`, the test keeps made and the five left to S2a, and what it leaves for S2 |
| S1 web lane (B.6, B.7, B.8) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.6](b06-web-chat.md), [B.7](b07-web-panels.md), [B.8](b08-web-sidebar-settings.md); §6.40 to §6.59 [`06-seams.md`](06-seams.md) | Every conflicted path of B.6 to B.8 resolved per its zone file's rows; §7.3's "Unmarked edits: web lane" made (the `openSideThread` guard, the copy hook and palette, `canMoveThreadWorkspace`, the archive edits, the doubled import, the review-comment card, `OptionRadio`, the three Escape handlers, the Diff panel renames, `RevisionImage`, the type follow-ups); finished files copied aside; DL rows in `.artifacts/pull19-s1/dl-web.md` (DL-3600 to DL-3629) | As the core lane, plus `rg -n 'gt\("' apps/web/src` empty and `rg -n 'configuredHostedAppUrl' apps/web/src` listing only `hostedPairing.ts`, `ChatMarkdown.tsx` and `loom/shareOrigin.ts`. Starts with B.8, then B.7 |
| S1 platform lane (B.5, B.9, B.10) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.5](b05-server-platform.md), [B.9](b09-packages.md), [B.10](b10-mobile-desktop.md); §5.5; §6.9, §6.26 to §6.39, §6.61 to §6.65 [`06-seams.md`](06-seams.md) | Every conflicted path of B.5, B.9 and B.10 resolved per its zone file's rows; §7.3's "Unmarked edits: platform lane" made (the migration gate, the auto-pull guard and poller edits, `migrate-dev-db.ts`, `LoomLinkClient.ts`, the settings patch, `threadLinks.ts` l.96 to 97, the desktop test); finished files copied aside; DL rows in `.artifacts/pull19-s1/dl-platform.md` (DL-3630 to DL-3659) | As the core lane, plus `rg -n 'gt\("' apps/mobile/src` empty. Starts with B.9 (the contracts the others lean on), then B.5 |
| S1 lead, closing | §7.2, §7.3 (the lead's lists), §6.7, [B.2](b02-docs.md) with its before-and-after blocks, §10 `markers`, `doclint`, `agents-md`, `gate-commands`, `docs`, `rehome-checklist`, `sweep`, `first-check` | B.2's hunks (`AGENTS.md` as `HEAD` plus four command lines; `README.md` as `HEAD`; the three docs); **the gate-command edits of DL-3507** (`scripts/ship.ts` and its test, the shipper role, two skills, the operations docs), with the `llm-instruction-change` skill loaded; the six UD paths `git rm`ed; `routeTree.gen.ts` regenerated; everything staged; the lanes' DL rows appended; **one merge commit** (`--no-verify`); `lint-plan.mjs` on `recaps/pull18-rulings/recap.mdx`; the trial worktree and `.artifacts/pull19-s1/resolved/` removed; `vp run check` once, observed and recorded | `git diff --check` clean outside `patches/`; 0 markers; `parsesweep.mjs` clean; `dangling.py` 0 outside known false positives; Appendix D's closing checklist ticked; `unmarkedsweep.sh` gate clean vs `origin/main` evaluated against the new base (DL-921's method); `Migrations.ts` byte-identical; `git diff HEAD~1 -- AGENTS.md` is the four lines; the commit has the two parents of §1; the document linter's exit code and the first `vp run check` counts by package and rule in DL rows (not gated) |
| Gate 1 (one reviewer) | §7.1, §7.3, §7.5 [`07-doctrine.md`](07-doctrine.md); every zone file's "reads" rows; [`d-rehoming.md`](d-rehoming.md)'s second table and checklist; [`e-rulings-coverage.md`](e-rulings-coverage.md)'s "intact only if" rows; S1's DL rows; §13's `merge-tree` check | Read-only review of the merge commit, starting with the `merge-tree` check and the scripted `loom`-line sweep of §7.5 | `clean` / `fixed_inline` / `needs_rework` naming the session. Covers §7.5's list and the 104 "reads" rows |
| S2a: server track | [`s2-lint-conformance.md`](s2-lint-conformance.md); §4; §5.5; §6.1 to §6.4, §6.9 to §6.30 [`06-seams.md`](06-seams.md); §8.2; "Left for the integration tracks" in B.1 to B.5 and B.9 (server-side packages); [`d-rehoming.md`](d-rehoming.md)'s expected type errors (server); §10's S2a lines | First: Loom's mock allowlist and its marked `excludeFiles` line (DL-3508). Then: the suppression rewrite on its paths with reasons written (DL-3509); `vp run check` clean on `apps/server`, `packages/contracts`, `packages/shared`, `packages/provider-*`, `scripts`, `evals` and the root config; the five harness-bound test re-homes and the two `PullRequestWatchReactor.test.ts` rows (DL-3512); upstream's 23 story files on Loom's orchestrator, each failure resolved by Rule T; the projection flush (DL-3537); the conditional deletion of Loom's short idle value (DL-3514); the link tests (DL-3525); the foreign-home guard on this week's new checkout writes if B.5 names any; `agentContextBudget.json` re-measured; `agentContextLimit.test.ts` against the merged `AGENTS.md`; `pnpm ship --dry-run` lists one `vp run check` gate step. **Gate 2s's defects**, each with the tests beside it | `vp run check <its paths>` exit 0; the suites §10 names for it pass (expect the server suite at about 53 min with `loom-bin` off `PATH`); `git grep -n '@effect-diagnostics'` on its paths prints only upstream's rule fixtures; a DL row with the re-measured budget and one per story case changed |
| S2b: client track (may split: web; phone with client-runtime) | [`s2-lint-conformance.md`](s2-lint-conformance.md) (after S2a's step 1); §6.36 to §6.65 [`06-seams.md`](06-seams.md); [`d-rehoming.md`](d-rehoming.md)'s expected type errors (client); "Left for the integration tracks" in B.6 to B.10; [`09-verification.md`](09-verification.md)'s `/preview` pass; §10's S2b lines | The suppression rewrite on its paths; `vp run check` clean on `apps/web`, `apps/mobile`, `packages/client-runtime`, `apps/desktop`, with `apps/mobile-nitro` recorded (a failure of upstream's own is a DL row, not an edit); the client S2 lists of B.6 to B.10; `vp run lint:mobile`; the doc linter's fix if S1's run failed; **the `/preview` screenshot pass**. **Gate 2c's defects**, each with the tests beside it | `vp run check <its paths>` exit 0; `reactCompilerCoverage.test.ts` passes; the suites §10 names for it pass (web unit about 79 s, browser about 116 s, mobile about 191 s, client-runtime about 24 s); screenshots attached to its report |
| Gate 2 ×2: clean-overlap review (parallel with S2, read-only) | §3.2 [`03-sizing.md`](03-sizing.md); Appendix C [`c-silent-overlap.md`](c-silent-overlap.md): its "Known breaks" tables first, then its table for the reviewer (2s: 128 files; 2c: 105); §8.2 and [`e-rulings-coverage.md`](e-rulings-coverage.md) for the files that carry a standing ruling; every zone file's "Silently merged files … Gate 2 should read" | Each reviewer writes **its own file**, `clean-overlap-review-2s.md` or `clean-overlap-review-2c.md`, first line `Status: in progress` then `Status: complete`: a disposition per file (doc 29's method: OK, OK with a note, DEFECT with the line and the reason). A break listed in Appendix C with its session named is not a new DEFECT | Every file of its table has a disposition; every DEFECT is a task for S2a (2s) or S2b (2c) |
| S3: integrate (the final full run) | §10 [`10-gate-checklist.md`](10-gate-checklist.md) with "S3's boots", §12 [`12-risks.md`](12-risks.md), §13 [`13-tooling.md`](13-tooling.md), §5.3 to §5.6, [`deploy.md`](deploy.md), Appendix C's open-PR table (§6.73); writes `s3-record.md` | **First step: the catch-up merge** (`git fetch origin`; `origin/main` merged in, never rebased; a semantic check of any PR that touches a file the pull resolved; no duplicate Loom migration id; the rewrite tool and `vp run check` on what it brought; a DL row, "nothing to merge" included). Then: disk check; Node per §5.3 (26.14.0, by the host's active Node or the `n exec` recipe); fresh install on `/` (every `node_modules` deleted; `vp i` until unchanged; one `onnxruntime-node`); `vp fmt` then `vp run check` (whole tree, timed); `vp run knip:check`; `vp run check:changed HEAD` on a one-file change (no i18n step); `pnpm build` and the deploy's own build line, timed; full `vp test` for server, shared, contracts, provider-core, provider-pi, client-runtime, web (unit and browser), mobile, desktop, `@t3tools/scripts`, timed; audits (`unmarkedsweep.sh --report`, `lostdecls.py`, `whatismissing.sh`); **the five boots of §10** (the slice cut with the running release's `migrate-dev-db` under `/mnt/fast/pull19/`; a fresh empty home; **a home at 137 / 1076 that must reach 1077**; `881948a` on the migrated slice; `launcherSeam.test.ts`); `pnpm ship --merge-only --dry-run` shows one `vp run check` gate; `UPSTREAM_BASE` advanced; §10 filled; `deploy.md`'s S3 slots filled | All green from a fresh install; the only tolerated failures are the host ones of issue #609, each named (none if #685 landed); `/mnt/fast/pull19/` deleted |
| Hand-back eval (new; after S3, parallel with S4) | [`../README.md`](../README.md) "Before the shipper"; `evals/README.md` Cost; `evals/loom-handback/README.md`; §6.8 [`06-seams.md`](06-seams.md) | In S3's installed tree at S3's final commit, `subscription_usage` read first. Step 1, the request diff: `cd evals && pnpm loom-handback --requests-only --out "$PWD/runs/pull-19-requests"`, then `diff -rq` against `origin/main`'s 41 requests (S0's dump at `.artifacts/pull19-measure/scratch/docs/handback-requests-head/requests`, gitignored; if it is gone, §6.8 gives the command that regenerates it from `881948a257`). Step 2: `cd evals && pnpm loom-handback --out runs/pull-19` (the eval's default model, never a Fable `--model`). Step 3: `eval-summary.md` in this directory: §6.8's header, then the run's `summary.md` verbatim | `eval-summary.md` committed with its header filled in and the request diff's result recorded; no `error` rows in the run's `results.ndjson`; any failing case named in the header as baseline (there is no earlier summary to compare with); a DL row (DL-3760+) with the cost and wall time the run printed. Estimated at about 1,500 model calls and 10 to 20 minutes. **A changed verdict leads to:** nothing this pull (it is the baseline), unless the request diff is not empty: then each differing case is rerun alone at `--samples 20`, and one that fails is traced to the week's change and fixed in the pull or left as a `follow-ups.md` row |
| S4: agent-run smoke (and its fixes) | [`09-verification.md`](09-verification.md); §6, §10; [pull 18's S4 record](../43-cadence-pull-18-20261207/s4-record.md) for the base journeys; writes `s4-record.md` | One `Replay (dev)` turn first (DL-3535); pull 18's base journeys and this pull's groups A to M on a seeded dev-verify instance; fixes for what fails, with a reviewer only if a fix touches an upstream file | Passes, or a list of what does not with DL rows; `deploy.md` amended |
| Final catch-up and `main` check (standing, DL-3003) | §1, §10 `catch-up`, `main` | Immediately before the shipper: `git fetch origin`; merge `origin/main` if it moved (the same checks as S3's first step, and the tests beside what it touched); then `git ls-remote origin refs/heads/main` equals the merged `origin/main` | A DL row (DL-3800+); no gap between the check and the shipper |
| Shipper | [`deploy.md`](deploy.md) | `pnpm ship --merge-only` on Carl's word | PR merged, branch deleted. The deploy is Carl's, with `deploy.md` |
| Post-deploy (a new thread on `main`; the orchestrator schedules it when the shipper reports the merge, or runs it when Carl says he has deployed) | [`follow-ups.md`](follow-ups.md), §8.3, [`deploy.md`](deploy.md), [`09-verification.md`](09-verification.md)'s phone checks; "After the merge" in [`../README.md`](../README.md) | What `deploy.md` says happens at and after the switch, read back from the live install, read-only; an outcome for every `follow-ups.md` row; comments or issues for open items; `recaps/pull-19-post-deploy/recap.mdx` for Carl, as a PR | Every check has a result or a named owner; no open item is recorded only in the runbook, a thread or a task tree; Carl has the document |

### What each later session costs, and what would change the plan

- **Sizes.** S1 is about 2.0 of pull 15's S1 in sequence and 0.9 wall-clock
  (§2.1). S2a carries more than pull 18's: the allowlist, about 85 files of
  suppression rewrites with 56 reasons to write, the Effect-rule findings
  (estimated at about 50 lines, unmeasured), four new test files and the
  story triage. S2b is lighter than pull 18's (three files of rewrites, the
  type follow-ups, the `/preview` pass).
- **If `vp run check` after S1 reports far more than the estimates** (the new
  Effect and type-aware rules could not be run before the merge), S2a and S2b
  record the count first and suppress with a reason anything whose fix would
  change behaviour, each named in a DL row (§12).
- **If the web lane or the core lane runs short of context,** §7.2 names the
  split.
- **If Carl says "ship it" on the four small PRs before S1** (§8.1), the lead
  merges `origin/main` first; the zone files' "if #N has landed" clauses say
  what changes.
