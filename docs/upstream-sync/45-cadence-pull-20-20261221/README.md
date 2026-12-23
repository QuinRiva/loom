---
manager_sessions:
  - id: 01a29aac-05e9-77f3-ba22-12440fd611e9
    name: Pull 20 runbook (S0)
    role: plan
    authored_at: 2026-12-22T00:07:55.602Z
---

# 45: Cadence pull 20 (base `349fb6fb16` → upstream `main` `a2c6aa2394`, 2026-12-21)

**Status: S4's fourth and last pass done (22 Dec) on `14eabebaf76`; `origin/main` unmoved. No code changed. Nothing run in any pass shows a Loom behaviour lost. Pass 4 ran the subagent banner and comments on a child's MDX, `/handoff`, the PR watch, the 45-file diff, inline edits with comments and pull 18's two regressions clean (`s4-record.md`, DL-4323 to DL-4328). Two existing limits are new rows for Carl, both identical on `origin/main`: a dispatch jump stops at the top of a long tool group (row 63), and a child's question alerts late and without its header (row 64). Not run before the ship: the phone list (row 1); C17, which needs the desktop app, and I4's first stage (row 61); I1 (row 62). Next: the final catch-up and `main` check, then the shipper on Carl's word. Later sessions replace this line with their state.**


This is the runbook for pull 20, in pull 19's shape (doc 44): the merge is
resolved by a lead and, this time, **four** lane coders (the orchestration
core; pi with the server tests; web; the server platform with the shared
packages and the phone), and the later sessions follow pull 19's
orchestrator's review of what earned its cost (§2.2). One row is new and
standing: a review of what the integration tracks changed outside tests and
comments, the session that found pull 19's worst defect.

This page carries the status, the session plan (§9, below, with the files
each session reads) and the contents; every other section is its own file
named by its section number, so §6 is `06-seams.md`. Seams in §6 are cited by
their titles. The decision log (§11) is `decision-log.md`, one table every
session appends to: grep it for a `DL-` number or a path rather than reading
it whole. Where a section file and a later row disagree, the row wins.
Everything left for after the merge is a row in `follow-ups.md`, and the
post-deploy session's procedure is "After the merge" in
[`../README.md`](../README.md).

Carl's words that started it, in full: "Start this week's upstream pull".
Everything else here is measured from the trial merge, the two trees and
read-only queries of the cockpit database and host. S0's research files stay
on disk in this worktree for the whole pull
(`.artifacts/pull20-measure/findings/`, gitignored) as supporting evidence;
no instruction a session needs lives only there.

**Who reads what first.** Carl: §0 and the table in §8.1. An S1 coder: its
row below, §1, §7, then its zone files. A gate reviewer: its row below.

---

## Contents

- [0. Headline](00-headline.md)
- [1. Topology and invariants](01-topology.md)
- [2. Departures from pull 19's shape: how S1 is cut, which sessions stay, PR #727](02-departures.md)
- [3. Surface sizing, by zone](03-sizing.md)
- [4. Agent tools and prompt text](04-agent-tools.md)
- [5. Toolchain, Node, migrations and the launcher](05-toolchain-migrations.md)
- [6. Seams, read and recorded](06-seams.md)
- [7. Resolution doctrine: the rules, S1's mechanics, cross-lane contracts and unmarked edits, what Gate 1 runs and reads](07-doctrine.md)
- [8. Pre-rulings: the rows for Carl, the rulings carried, the open issues](08-pre-rulings.md)
- 9. Sequencing: sessions, order, definition of done (below), and [verification: S4's journeys in two passes, the `/preview` pass, the phone checks](09-verification.md)
- [10. Gate and audit checklist for the end state, with S3's boots](10-gate-checklist.md)
- [11. Decision log (coders append here)](decision-log.md)
- [12. Risks](12-risks.md)
- [13. Tooling notes](13-tooling.md)
- [Appendix A: reproduce the sizing](a-reproduce-sizing.md)
- [Appendix B: file-to-zone partition (139 conflicted paths)](b-conflict-partition.md), and the zone files:
  [B.1 config](b01-config-toolchain.md) ·
  [B.2 docs, `AGENTS.md`, evals](b02-docs.md) ·
  [B.3 server core and wire, with its tests](b03-server-core.md) ·
  [B.4 providers, pi and usage](b04-providers-pi.md) ·
  [B.5 server platform](b05-server-platform.md) ·
  [B.6 web chat](b06-web-chat.md) ·
  [B.7 web panels](b07-web-panels.md) ·
  [B.8 web sidebar and routes](b08-web-sidebar-settings.md) ·
  [B.9 contracts, shared, client-runtime](b09-packages.md) ·
  [B.10 mobile](b10-mobile-desktop.md)
- [Appendix C: silently merged overlap (240 files), with the known breaks Gate 2 is told up front and the open-PR table](c-silent-overlap.md)
- [Appendix D: where a Loom hunk or import moves this pull, the lead's closing checklist, and the expected type errors](d-rehoming.md)
- [Appendix E: every standing ruling, and where pull 20 restates, amends or retires it](e-rulings-coverage.md)
- [S2's lint conformance procedure](s2-lint-conformance.md)
- [For deploy](deploy.md)
- [Follow-ups](follow-ups.md)
- [`tools/`](tools/): the measurement scripts and Gate 2's four sweeps
- S3 record, S4 record, the two clean-overlap reviews, the production-edit review, `eval-summary.md`: written by those sessions

## 9. Sequencing: sessions, order, definition of done

Order: S0 → S1 lead opens → S1 core, pi, web and platform lanes in parallel →
S1 lead closes (the one merge commit) → Gate 1 (one reviewer) → S2a, S2b and
Gate 2 (two read-only reviewers) in parallel, Gate 2's defects fixed by the
track that owns the file → S3 (first a catch-up merge of `origin/main`, then
the final full run) with the review of the integration tracks' production
edits in parallel → the hand-back eval and S4's first pass in parallel →
S4's second pass → final catch-up merge and `git ls-remote` check → shipper
on Carl's word → the post-deploy session. The orchestrator sends Carl the
§8.1 rows as a short rulings batch as soon as this runbook passes its gate;
only row 1 (PR #727's order) has a deadline, and it has a default (§8.1).
Whoever writes that rulings document records Carl's answers in the decision
log (DL-4330 to DL-4349) and runs no git write while the merge is open (§1).

Every session reads §1 first and greps the decision log for its files.
Anything a session leaves for after the merge is a row in
[`follow-ups.md`](follow-ups.md): what it is in words a reader outside the
pull can follow, where it came from, and what it needs. A session that leaves
nothing adds no row. Run anything over a couple of minutes under `bg_start`.
Before an install, a build or a slice, `df -h / /mnt/fast` and stop under 15
GB free on `/` (§12). Read `subscription_usage` before launching S1's lanes,
S2's tracks and the eval (§12). **"Types are clean" is `vp run check` (the
tree) or `vp run check <paths>` (part of it); `vp run typecheck` does not
exist and plain `vp check` stops on an unknown plugin.** Suites run from the
package directory (§13). Every session runs on the host's active Node,
26.14.0, which is what the merged tree asks for: no prefix (§5.1). No session
fetches `upstream` (§1).

Each task below has one owner. Where a zone file, an appendix and this table
seem to give a task to two sessions, this table and §7.3 decide.

| Session | Reads | Delivers | Definition of done |
| --- | --- | --- | --- |
| S0: substrate (this) | Writes every file here | This runbook; measurement; DL-4000 to DL-4069 | Signed; gate-reviewed |
| S1 lead, opening | §1 [`01-topology.md`](01-topology.md), §2.1 and §2.3 [`02-departures.md`](02-departures.md), §5.1 to §5.4 [`05-toolchain-migrations.md`](05-toolchain-migrations.md), §7.1 and §7.2 [`07-doctrine.md`](07-doctrine.md), §8.2 "Merge mechanics" [`08-pre-rulings.md`](08-pre-rulings.md), [`b-conflict-partition.md`](b-conflict-partition.md), [B.1](b01-config-toolchain.md) (it ends with the ordered steps), §12 | `df -h / /mnt/fast`; `git fetch origin`, then `git ls-remote origin refs/heads/main` equals `git rev-parse origin/main`; `origin/main` still `afeeac241a2` or merged in (never rebased), and **if PR #727 has landed, the trial worktree is re-made and the conflict set is checked against `.artifacts/pull20-measure/pr727/unmerged.txt`** (125 paths) instead; the merge command (§1) in this worktree; the conflict set checked against Appendix B; **the duplicate `allowBuilds.protobufjs` key and Loom's inert `@google/genai` entry deleted, and pi's doubled line in `packages/provider-pi/package.json` deleted, before any install** (DL-4008, DL-4009); B.1 resolved (`pnpm-workspace.yaml`, the four `package.json` files, `vite.config.ts` with Loom's English-only exclusions moved into `untranslatedCopy.excludeFiles` (DL-4010), `knip.jsonc`, `scripts/dev-runner.ts`); `git checkout --theirs pnpm-lock.yaml`; `vp i` until unchanged | The lockfile is stable on a second `vp i`; Loom's three patches (pi, `@ff-labs/fff-node`, `@pierre/diffs`) keep their lockfile hashes (B.1's `diff`); no marker in B.1's paths; B.1's two-grep proof for `vite.config.ts` prints 4 and 1; `git diff --name-only --diff-filter=U` still lists Appendix B's other paths and no other; §10's lines for this session; a DL row (DL-4070 to DL-4089) for any difference. Then the lanes start |
| S1 core lane (B.3's 18 source paths) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.3](b03-server-core.md) up to "Tests in this zone"; §4 [`04-agent-tools.md`](04-agent-tools.md); in [`06-seams.md`](06-seams.md) the group "Server: persistence, orchestration, the wire" and "Loom's session composer at the production root" first | Every conflicted source path of B.3 resolved per its rows (`ws.ts` first: upstream's per-group layers with Loom's 36 lines back in five places, DL-4022); §7.3's "Unmarked edits: core lane" made (among them `HomeWidgetToolkit` into `families.ts`, DL-4011; the `checkWhenIdle` fifth argument, DL-4023; `t3 goal` and `t3 loom-migrate` as lazy CLI entries, DL-4024; the sender note on upstream's `session` input, DL-4025; the hand-off pointer lines, DL-4043; the foreign-home guard on the checkpoint prepare, DL-4054); finished files copied to `.artifacts/pull20-s1/resolved/`; DL rows in `.artifacts/pull20-s1/dl-core.md` (DL-4090 to DL-4109) | No marker in its paths; `parsesweep.mjs` clean on them; `vp fmt` on them; §7.5's scripted proofs for its files print what they must; the per-file `loom`-line check for every Rule D file; no git command that writes the index or tree; every departure from a zone file is a DL row; the hand-back lists resolved, new and unmarked-edited files, and what it leaves for S2a |
| S1 pi lane (B.4; B.3's 15 test paths) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.4](b04-providers-pi.md), [B.3](b03-server-core.md) from "Tests in this zone"; §4; in [`06-seams.md`](06-seams.md) the group "Pi, providers, usage and agent tools" and "Upstream's test tree moved under Loom's tests"; Rule T: §7.1 and [pull 13 §5.2](../38-cadence-pull-13-20261025/05-test-prune.md) | **First, the port of Loom's nine edits into `packages/provider-pi/src/server/mcpExtension.ts`** (DL-4012: the file merged with no Loom line; taking upstream's side of the old file's hunk compiles and drops withheld tools, Loom's tool prose, the empty system-prompt hook and the long-call transport). Then B.4's rows (`adapter.ts`: DL-4013, DL-4014; `driver.ts`: DL-4015, pi must still spawn from Loom's bundled copy; usage: the three Loom jobs kept), B.3's test rows (most are "take upstream's"; the two Loom cases kept in `serverRuntimeStartup.test.ts`; Loom's `Layer.mock` lines per DL-4046), and §7.3's "Unmarked edits: pi lane" (the "V2" rename of DL-4016 in Loom production files, `UsageLedgerReactor.ts`'s guard, `ProviderInstanceRegistryHydration.ts`); finished files copied aside; DL rows in `.artifacts/pull20-s1/dl-pi.md` (DL-4110 to DL-4129) | As the core lane, plus §7.5's proofs for `mcpExtension.ts`; the hand-back lists the UD paths for the lead's `git rm`, the test keeps made, each named drop of an only test (DL-4047), and what it leaves for S2a |
| S1 web lane (B.6, B.7, B.8) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.8](b08-web-sidebar-settings.md), [B.7](b07-web-panels.md), [B.6](b06-web-chat.md); in [`06-seams.md`](06-seams.md) the groups "Web: workstreams, sidebar, settings" and "Web: chat, panels, voice", and "Two doubled imports stop the web build" | Starts with B.8 and **writes `apps/web/src/loom/threadShells.ts` first** (DL-4026; B.8's LI-1), then B.7, then B.6. Every conflicted path resolved per its rows; §7.3's "Unmarked edits: web lane" made (among them the two doubled imports, DL-4053; the `!` menu wrapper, DL-4028; the narrow subscriptions, DL-4029; the three marked exports in `packages/terminal-ghostty/src/links.ts`, DL-4031; the Diff comment box, DL-4032; the sidebar status and search re-homes, DL-4035, DL-4036, and side threads in the project sort, DL-4037; the relative-time re-points, DL-4027; `fileChangeViewFixtures.tsx`, DL-4016; the conversation jump across history gaps); finished files copied aside; DL rows in `.artifacts/pull20-s1/dl-web.md` (DL-4130 to DL-4159) | As the core lane, plus B.8's `loom`-line script on its twelve files and §7.5's web proofs; the hand-back names `apps/web/src/terminal-links.ts` for the lead's `git rm` |
| S1 platform lane (B.5, B.9, B.10) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.9](b09-packages.md), [B.5](b05-server-platform.md), [B.10](b10-mobile-desktop.md); §5.5; in [`06-seams.md`](06-seams.md) the groups "Shared packages" and "Phone and desktop", and "Loom's migrations still run once upstream's are current" | Starts with B.9 (the contracts the others lean on) and **the five Loom edits in `packages/client-runtime/src/state/environmentShells.ts`** (DL-4021: applied bottom-up; `loom` count 0 in `shell.ts` and 19 in the new file). Then B.5 (`Sqlite.ts`'s gate inside upstream's `temp_store` block, DL-4017, Gate 1 reads; the guard inside `saveIndexRefresh`, DL-4018; upstream's batched ref deletion, DL-4019; keybindings, DL-4020) and B.10 (the phone's status wrappers and search item kinds on upstream's names, DL-4038; the six compile breaks outside markers; the flag icons, DL-4035); §7.3's "Unmarked edits: platform lane" (among them the two test-kit lines in `packages/client-runtime/testkit/` and `apps/server/testkit/ProviderReplayHarness.ts` l.22); finished files copied aside; DL rows in `.artifacts/pull20-s1/dl-platform.md` (DL-4160 to DL-4189) | As the core lane, plus B.10's rename grep printing `0` (it prints `97` on the trial) and `openMarkdownLink` declared once; the hand-back names the UD and AU paths and the `git mv` for the lead |
| S1 lead, closing | §7.2, §7.3 (the lead's lists), [B.2](b02-docs.md) with its before-and-after blocks, [`d-rehoming.md`](d-rehoming.md)'s closing checklist, §10's lines for this session | B.2's hunks (`AGENTS.md` as `HEAD`'s whole file: `git show HEAD:AGENTS.md > AGENTS.md`, DL-4044; the two user docs and `evals/README.md` as unions); the `git rm` of the eight UD paths and the AU story and the `git mv` Appendix D's checklist names; everything staged **except the rulings directory** (§1); the lanes' DL rows appended; **one merge commit** (`--no-verify`); `node apps/web/scripts/lint-plan.mjs recaps/pull19-rulings/recap.mdx; echo "exit $?"`; the trial worktree and `.artifacts/pull20-s1/resolved/` removed; `vp run check` once, observed and recorded | `git diff --check` clean outside `patches/`; 0 markers; `parsesweep.mjs` clean; Appendix D's closing checklist ticked; `unmarkedsweep.sh` gate clean vs `origin/main` evaluated against the new base (DL-921's method); `Migrations.ts` byte-identical to upstream's; `git diff HEAD~1 -- AGENTS.md` is empty; the commit has the two parents of §1; the document linter's exit code and the first `vp run check` counts by package and rule in DL rows (not gated) |
| Gate 1 (one reviewer) | §7.1, §7.3, §7.5 [`07-doctrine.md`](07-doctrine.md); every zone file's "reads" rows; [`d-rehoming.md`](d-rehoming.md)'s moves index and checklist; [`e-rulings-coverage.md`](e-rulings-coverage.md)'s "intact only if" column; S1's DL rows; §13's `merge-tree` check | Read-only review of the merge commit, in §7.5's order: the `merge-tree` tree check, the scripted proofs, then the "reads" rows, the whole-file moves first (`mcpExtension.ts`, `environmentShells.ts`, the phone's `threadList.ts`, `ws.ts`, `Sqlite.ts`) | `clean` / `fixed_inline` / `needs_rework` naming the session. Covers §7.5's list |
| S2a: server track | [`s2-lint-conformance.md`](s2-lint-conformance.md); §4; §5.5; in [`06-seams.md`](06-seams.md) the groups "Checks, tests and the install", "Server: …" and "Pi, …"; §8.2; "Left for the integration tracks" in B.1 to B.5 and B.9; [`d-rehoming.md`](d-rehoming.md)'s expected type errors (server) and the server re-point table; §10's S2a lines | In order: the four Loom harness paths onto Loom's mock list (DL-4046); the three shared Loom test harnesses re-pointed at upstream's moved test tree (`loomOrchestratorLayer.ts` is imported by 42 Loom tests); a first `vp run check` count, recorded; then the re-point table over Loom's server tests and test kits, **`apps/server/src/dev/seedWorkstream.ts`** (S4's seed needs it), `registration.test.ts` (28 tools), the list in `families.test.ts`, `usage.test.ts` @109, `TRIGGER_MAINTAINED_TABLES` in `loomMigrate.loom.ts` with its test (DL-4041), upstream's stories on Loom's orchestrator, the one-off proof run of the sender-note story before its file's removal stands, `agentContextBudget.json` re-measured; `vp run check` clean on `apps/server`, `packages/contracts`, `packages/shared`, `packages/provider-*`, `scripts`, `evals` and the root config. **Gate 2s's defects**, each with the tests beside it. **It does not move production wiring to make a test pass**: Loom's session composer sits where it sits in `layerProduction`'s provide chain for a reason the code does not show (§6, "Loom's session composer at the production root"), and `runtimeLayer.loom.test.ts` is re-pointed, never weakened | `vp run check <its paths>` exit 0; the suites §10 names for it pass (budget an hour for the server suite with `loom-bin` off `PATH`); `runtimeLayer.loom.test.ts` passes with its three imports re-pointed and its assertions unchanged; a DL row (DL-4200 to DL-4229) with the first count, the re-measured budget, and one per production file it edited, saying why |
| S2b: client track (may split: web; phone with client-runtime) | [`s2-lint-conformance.md`](s2-lint-conformance.md) (after S2a's first step); in [`06-seams.md`](06-seams.md) the groups "Shared packages", "Web: …" and "Phone and desktop"; [`d-rehoming.md`](d-rehoming.md)'s expected type errors (client); "Left for the integration tracks" in B.6 to B.10; [`09-verification.md`](09-verification.md)'s `/preview` pass; §10's S2b lines | `vp run check` clean on `apps/web`, `apps/mobile`, `packages/client-runtime`, `apps/desktop` and `packages/terminal-ghostty` (the web lane's three marked exports live there, DL-4031), with `apps/mobile-nitro` run and recorded (a failure of upstream's own is a DL row, not an edit); the client S2 lists of B.6 to B.10; Loom-only client tests re-pointed; `vp run lint:mobile`; the document linter's fix, first, if S1's run failed; **the `/preview` screenshot pass**. **Gate 2c's defects**, each with the tests beside it | `vp run check <its paths>` exit 0; `reactCompilerCoverage.test.ts` passes; the suites §10 names for it pass; screenshots attached to its report; a DL row (DL-4230 to DL-4259) per production file it edited, saying why |
| Gate 2 ×2: clean-overlap review (parallel with S2, read-only) | §3.2 [`03-sizing.md`](03-sizing.md); Appendix C [`c-silent-overlap.md`](c-silent-overlap.md): its "Known breaks" tables first, then its table for the reviewer (2s: 119 files; 2c: 121); §8.2 and [`e-rulings-coverage.md`](e-rulings-coverage.md) for the files that carry a standing ruling; every zone file's "Silently merged files … Gate 2 should read" | Gate 2s reruns Appendix C's four sweeps from `tools/` and records the result in its file, which 2c reads; then each reviewer writes **its own file**, `clean-overlap-review-2s.md` or `clean-overlap-review-2c.md`, first line `Status: in progress` then `Status: complete`: a disposition per file (OK, OK with a note, DEFECT with the line and the reason), reading first the files where a `perf` commit rewrote a function a Loom line lives in. A break listed in Appendix C with its session named is not a new DEFECT. **Each reviewer notifies the S2 track that owns a defect directly** (2s to S2a, 2c to S2b) | Every file of its table has a disposition; every DEFECT is a task for S2a (2s) or S2b (2c) |
| Review of the integration tracks' production edits (new standing row; parallel with S3, read-only) | S2a's and S2b's reports and DL rows; `git diff <merge commit>..HEAD --stat -- . ':!*.test.*' ':!*.story.*' ':!*testkit*'`; §6, "Loom's session composer at the production root"; [`e-rulings-coverage.md`](e-rulings-coverage.md); [the review that found pull 19's defect](../44-cadence-pull-19-20261214/decision-log.md) (DL-3745) | Reads every production line S2a and S2b changed outside tests and comments, asking of each: did making a check or a test pass change what runs in production? **First: `apps/server/src/orchestration-v2/runtimeLayer.ts` and `runtimeLayer.loom.test.ts`.** The composer's wiring must still sit where §6 says (below the cleanup provide, above `layerLeaves`), with no second place that builds the session manager, and the guard test must assert what it asserted on `origin/main`. Then every layer, provide chain, default and guard either track touched. Writes `production-edit-review.md` here, first line `Status:` | Every production file either track edited has a disposition; a defect goes to the track that made the edit, with a test; DL rows DL-4275 to DL-4284 |
| S3: integrate (the final full run) | §10 [`10-gate-checklist.md`](10-gate-checklist.md) with "S3's boots", §12 [`12-risks.md`](12-risks.md), §13 [`13-tooling.md`](13-tooling.md), §5.5 and §5.6, [`deploy.md`](deploy.md), Appendix C's open-PR table; writes `s3-record.md` | **First step: the catch-up merge** (`git fetch origin`; `origin/main` merged in, never rebased; a semantic check of any PR that touches a file the pull resolved; no duplicate Loom migration id; `vp run check` on what it brought; a DL row, "nothing to merge" included). Then: disk check; fresh install on `/` (every `node_modules` deleted; `vp i` until unchanged); `vp fmt` then `vp run check` (whole tree, timed); `vp run knip:check`; `vp run check:changed HEAD` on a one-file change; `pnpm build` and the deploy's own build line, timed; full `vp test` from each package directory for server, shared, contracts, provider-core, provider-pi, client-runtime, web (unit and browser), mobile, desktop, `@t3tools/scripts` and `@t3tools/evals`, timed, with no relay or stage variable set (§13); audits (`unmarkedsweep.sh --report`, `lostdecls.py`, `whatismissing.sh`); **the boots of §10** (the slice cut with the **running release's** `migrate-dev-db` under `/mnt/fast/pull20/`, timed and scaled to the full database as §10 says; a fresh empty home; **a home at 173 / 1077 that must reach 1078**, the only proof of DL-3513 this pull (DL-4040); the running release `8124321` on the migrated slice, which passes when it **refuses** and leaves the file unchanged (DL-4039); `launcherSeam.test.ts`); `pnpm ship --merge-only --dry-run` shows one `vp run check` gate; `UPSTREAM_BASE` advanced to `a2c6aa2394b46c8830c8734fe9123af3617a30bf`; §10 filled; `deploy.md`'s S3 slots filled, **with the scaled migration time and, if it is over 120 s, the line telling Carl to raise `startTimeoutSeconds` before deploying** | All green from a fresh install; the only tolerated failures are the two host-only `PeerLinks.test.ts` cases, each named; a test that fails under load and passes alone is rerun alone and recorded; `/mnt/fast/pull20/` deleted |
| Hand-back eval (after S3, parallel with S4's first pass) | [`../README.md`](../README.md) "Before the shipper"; `evals/README.md` Cost; `evals/loom-handback/README.md`; §6, "The hand-back eval has 55 cases", which carries the base requests, the stale check, the regeneration recipe and the header of `eval-summary.md` | In S3's installed tree at S3's final commit, `subscription_usage` read first; if the S1 lead's document-linter run failed, only after S2b's fix. Step 0: the stale check of the base requests. Step 1, the request diff: `cd evals && pnpm loom-handback --requests-only --out "$PWD/runs/pull-20-requests"`, then `diff -rq` against the base dump. Step 2: `cd evals && pnpm loom-handback --out runs/pull-20` (the eval's default model; never a Fable `--model`, no `--agents-md`). Step 3: `eval-summary.md` in this directory: the header filled in, then the run's `summary.md` verbatim | `eval-summary.md` committed with every header line filled and the request diff recorded case by case; no `error` rows in the run's `results.ndjson`; the 41 cases pull 19 ran compared with [its summary](../44-cadence-pull-19-20261214/eval-summary.md) (41 of 41); the 14 newer cases recorded as baseline, with the six that fail or flap by design in this mode named (DL-4045); a DL row (DL-4300 to DL-4304) with the cost and wall time. Estimated at about $35 and 15 to 25 minutes (pull 19: $22, under 10). **A changed verdict leads to:** a case that passed last pull and fails now is rerun alone at `--samples 20`; one that still fails is traced to the week's change and fixed in the pull or left as a `follow-ups.md` row |
| S4, first pass: agent-run smoke (and its fixes) | [`09-verification.md`](09-verification.md); §6; §10; [pull 19's S4 record](../44-cadence-pull-19-20261214/s4-record.md); writes `s4-record.md` | On S3's tree: one `Replay (dev)` turn first; then pass 1's journeys on a seeded dev-verify instance, the ones that prove this pull's silent-loss risks first; fixes for what fails, with a reviewer only if a fix touches an upstream file. Anything it reports to Carl about a key or a switch says whether it was run | Pass 1's list run or each unrun journey named with why; `deploy.md`'s S4 slots filled; DL rows (DL-4305 to DL-4329) |
| S4, second pass | As the first pass, plus the catch-up merge's DL row and `s4-record.md` so far | On the caught-up tree: what pass 1 left; the journeys neither of pull 19's passes ran; a spot-check of what the catch-up merge brought; **the phone list on the emulator only if Carl has run the nested-virtualisation script by then** (§8.1 row 6); otherwise the phone list is a `follow-ups.md` row for the post-deploy session | Every journey of §9 has a result or a named owner; `s4-record.md` complete |
| Final catch-up and `main` check (standing, DL-3003) | §1, §10 `catch-up`, `main` | Immediately before the shipper: `git fetch origin`; merge `origin/main` if it moved (the same checks as S3's first step, and the tests beside what it touched); then `git ls-remote origin refs/heads/main` equals the merged `origin/main` | A DL row (DL-4350 to DL-4359); no gap between the check and the shipper |
| Shipper | [`deploy.md`](deploy.md) | First `git diff --cached` is empty (§1); then `pnpm ship --merge-only -m "<the PR title>" --summary "<one line on what someone using Loom gets>" --kind noticeable` on Carl's word (the ship refuses without `--summary` and `--kind`; pull 19's merge commit shows the form) | PR merged, branch deleted. The deploy is Carl's, with `deploy.md` |
| Post-deploy (a new thread on `main`; the orchestrator schedules it when the shipper reports the merge, or runs it when Carl says he has deployed) | [`follow-ups.md`](follow-ups.md), §8.3, [`deploy.md`](deploy.md), [`09-verification.md`](09-verification.md)'s phone checks; "After the merge" in [`../README.md`](../README.md) | What `deploy.md` says happens at and after the switch, read back from the live install, read-only; an outcome for every `follow-ups.md` row; comments or issues for open items; `recaps/pull-20-post-deploy/recap.mdx` for Carl, as a PR | Every check has a result or a named owner; no open item is recorded only in the runbook, a thread or a task tree; Carl has the document |

### What each later session costs, and what would change the plan

- **Sizes.** S1 is about 2.4 of pull 15's S1 in sequence and 0.7 wall-clock
  (§2.1); its lanes are each under one pull-15 S1, with more work outside the
  markers than any recent pull (§7.3). S2a carries more than pull 19's: the
  moved test tree under Loom's tests and test kits, the mock ban's new reach,
  the dev seed. S2b carries about the same as last pull.
- **If `vp run check` after S1 reports far more than the estimates** (the
  type errors of this week's moves are a floor from static reading, not a
  measurement: Appendix D; pull 19 estimated about 150 findings and met 509),
  S2a and S2b record the count first and suppress with a reason anything
  whose fix would change behaviour, each named in a DL row (§12).
- **If a lane runs short of context,** §7.2 names the split.
- **If Carl says "ship it" on PR #727 before S1 opens** (§8.1 row 1), the
  lead merges `origin/main` first; the zone files' "if #727 has landed"
  clauses say what changes. After S1 has opened, #727 waits until the pull
  has shipped.
- **If S3's scaled migration time is over 120 s,** `deploy.md` tells Carl to
  raise the release runner's start limit before he deploys; nothing else changes.
