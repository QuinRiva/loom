---
manager_sessions:
  - id: 01a24f05-e5fe-76cd-9c7a-8af1092e507a
    name: Pull 18 runbook (S0)
    role: plan
    authored_at: 2026-12-07T06:58:11.574Z
---

# 43: Cadence pull 18 (base `46f558a487` → `upstream/main` `4cf5a21959`, 2026-12-07)

**Status: built and proved, awaiting Carl's word to ship (7 Dec). Merge commit `f80c281480`, both Gate 1 reviewers clean; S2a and S2b green; Gate 2's two defects fixed; S3 green from a fresh install (`s3-record.md`); S4's journeys pass with one fix, reviewed clean (`s4-record.md`). Carl has not yet ruled on §8.1; the build follows each row's recommendation.**

This is the runbook for pull 18, in pull 17's shape (doc 42) with one more S1
lane: the merge is resolved by a lead and three lane coders (server; web;
phone with the shared packages), and the later sessions follow pull 17's
orchestrator's review of what earned its cost (§2.2).

This page carries the status, the session plan (§9, below, with the files
each session reads) and the contents; every other section is its own file
named by its section number, so §6.4 is in `06-*.md`. The decision log (§11)
is `decision-log.md`, one table every session appends to: grep it for a `DL-`
number or a path rather than reading it whole. Where a section file and a
later row disagree, the row wins. Everything left for after the merge is a row
in `follow-ups.md`, and the post-deploy session's procedure is "After the
merge" in [`../README.md`](../README.md).

Carl's words that started it, in full: "kick of the weekly upstream pull".
Everything else here is measured from the trial merge, the two trees and
read-only queries of the cockpit database and host.

**Who reads what first.** Carl: §0 and the table in §8.1. An S1 coder: its
row below, §7, then its zone files. A gate reviewer: its row below.

---

## Contents

- [0. Headline](00-headline.md)
- [1. Topology and invariants](01-topology.md)
- [2. Departures from pull 17's shape: how S1 is cut, which sessions stay](02-departures.md)
- [3. Surface sizing, by zone](03-sizing.md)
- [4. Agent tools and prompt text](04-agent-tools.md)
- [5. Toolchain, Node and migrations](05-toolchain-migrations.md)
- [6. Seams, read and recorded](06-seams.md)
- [7. Resolution doctrine: the rules, S1's mechanics, cross-lane contracts and unmarked edits, Gate 1's list](07-doctrine.md)
- [8. Pre-rulings: the rows for Carl, the rulings carried, the open issues](08-pre-rulings.md)
- 9. Sequencing: sessions, order, definition of done (below)
- [10. Gate and audit checklist for the end state](10-gate-checklist.md)
- [11. Decision log (coders append here)](decision-log.md)
- [12. Risks](12-risks.md)
- [13. Tooling notes](13-tooling.md)
- [Appendix A: reproduce the sizing](a-reproduce-sizing.md)
- [Appendix B: file-to-zone partition (174 conflicted paths)](b-conflict-partition.md), and the zone files:
  [B.1 config](b01-config-toolchain.md) ·
  [B.2 docs and `AGENTS.md`](b02-docs.md) ·
  [B.3 server core and wire](b03-server-core.md) ·
  [B.4 providers, pi, usage](b04-providers-usage.md) ·
  [B.5 VCS, projects, dev](b05-vcs-project-dev.md) ·
  [B.6 web chat](b06-web-chat.md) ·
  [B.7 web panels](b07-web-panels.md) ·
  [B.8 web sidebar and settings](b08-web-sidebar-settings.md) ·
  [B.9 contracts, shared, client-runtime](b09-packages.md) ·
  [B.10 mobile and desktop](b10-mobile-desktop.md)
- [Appendix C: silently merged overlap (223 files)](c-silent-overlap.md)
- [Appendix D: where a Loom hunk or import moves this pull](d-rehoming.md)
- [For deploy](deploy.md)
- [Follow-ups](follow-ups.md)
- [`tools/`](tools/): the measurement scripts
- S3 record, S4 record, clean-overlap review: written by those sessions

## 9. Sequencing: sessions, order, definition of done

Order: S0 → S1 lead opens → S1 server, web, and phone and packages lanes in
parallel → S1 lead closes (the one merge commit) → Gate 1 (one reviewer) →
S2a, S2b and Gate 2 (two read-only reviewers) in parallel, Gate 2's fixes made
by whichever S2 track finishes last → catch-up merge of `origin/main` → S3
(the final full run) → S4 (and its fixes) → final catch-up merge and `git
ls-remote` check → shipper on Carl's word → the post-deploy session. The
orchestrator sends Carl the §8.1 rows as a short rulings batch as soon as this
runbook passes its gate; nothing waits on them except the deploy note of row
5. Every session reads §1 first and greps the decision log for its files.
Anything a session leaves for after the merge is a row in
[`follow-ups.md`](follow-ups.md): what it is in words a reader outside the
pull can follow, where it came from, and what it needs. A session that leaves
nothing adds no row. Run anything over a couple of minutes under `bg_start`;
read `subscription_usage` before launching S1's lanes and S2's tracks (§12).

| Session | Reads | Delivers | Definition of done |
| --- | --- | --- | --- |
| S0: substrate (this) | Writes every file here; the "After the merge" section of `../README.md` | This runbook; measurement; DL-3000 to DL-3020 | Signed; gate-reviewed |
| S1 lead, opening | §1 [`01-topology.md`](01-topology.md), §2.1 [`02-departures.md`](02-departures.md), §5.2 and §5.4 [`05-toolchain-migrations.md`](05-toolchain-migrations.md), §7 [`07-doctrine.md`](07-doctrine.md), §8.2 [`08-pre-rulings.md`](08-pre-rulings.md), [`b-conflict-partition.md`](b-conflict-partition.md), [B.1](b01-config-toolchain.md), §12 | `df -h / /mnt/fast` (§12); `origin/main` still `1ccf5ef2b5` or merged in; the merge command (§1) in this worktree; the conflict set checked against Appendix B; B.1 resolved (manifests, `pnpm-workspace.yaml`, `apps/web/vite.config.ts`) and `scripts/check-changed.ts`'s i18n line (§7.3); `git checkout --theirs pnpm-lock.yaml`; `vp i` until unchanged | The lockfile is stable on a second `vp i`; no marker in B.1's paths; `git diff --name-only --diff-filter=U` still lists the 174 paths of Appendix B and no other; a DL row for any difference. Then the lanes start |
| S1 server lane (B.3, B.4, B.5) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.3](b03-server-core.md), [B.4](b04-providers-usage.md), [B.5](b05-vcs-project-dev.md); §4.6 [`04-agent-tools.md`](04-agent-tools.md); §5.5; §6.1 to §6.4, §6.14, §6.18, §6.21, §6.24 [`06-seams.md`](06-seams.md); Rule T: [pull 13 §5.2](../38-cadence-pull-13-20261025/05-test-prune.md) | Every conflicted path of B.3 to B.5 resolved per its zone file's rows, the Rule T keeps re-homed; §7.3's "Unmarked edits: server lane" made (the 1065 trigger drops, the two `export`s, `sessionComposerLive.ts`, the three `exitStatus` lines, `WorkspaceEntries.test.ts`, the dev-runner banner); finished files copied to `.artifacts/pull18-s1/resolved/`; DL rows in `.artifacts/pull18-s1/dl-server.md` (DL-3050 to DL-3079) | No marker in its paths; `parsesweep.mjs` clean on them; `vp fmt` on them; the per-file `loom`-line check for every Rule D file; no git command that writes the index or tree; every departure from a zone file is a DL row; the hand-back lists resolved, new and unmarked-edited files, UD paths for the lead's `git rm`, and what it leaves for S2 |
| S1 web lane (B.6, B.7, B.8) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.6](b06-web-chat.md), [B.7](b07-web-panels.md), [B.8](b08-web-sidebar-settings.md); §6.4 to §6.7, §6.15 to §6.17, §6.20 [`06-seams.md`](06-seams.md); Rule T | Every conflicted path of B.6 to B.8 resolved per its zone file's rows; §7.3's "Unmarked edits: web lane" made (sidebar edits A to D, preview tabs in `upsertFileSurface`, `verifiedFileChips.tsx`, the Loom-only importers' renames, every GT v12 rewrite in `apps/web`); finished files copied aside; DL rows in `.artifacts/pull18-s1/dl-web.md` (DL-3080 to DL-3109) | As the server lane, plus `rg -n 'gt\("' apps/web/src` empty. Starts with B.8, then B.7 |
| S1 phone and packages lane (B.9, B.10) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.9](b09-packages.md), [B.10](b10-mobile-desktop.md); §6.4 to §6.9 [`06-seams.md`](06-seams.md); Rule T | Every conflicted path of B.9 and B.10 resolved per its zone file's rows; §7.3's "Unmarked edits: phone and packages lane" made (the shell lists and flag, the search chip field, `paletteSearch.ts`, the phone search split and status wrappers, `dispatchJump.loom.ts`, GT v12 in `apps/mobile`); finished files copied aside; DL rows in `.artifacts/pull18-s1/dl-phone.md` (DL-3110 to DL-3129) | As the server lane, plus `rg -n 'gt\("' apps/mobile/src` empty. Starts with B.9 (the contracts the others lean on) |
| S1 lead, closing | §7.2, §7.3 (the lead's row), [B.2](b02-docs.md), §10 `markers`, `doclint`, `rule-d`, `unmarked`, `superseded`, `agents-md`, `docs`, `sweep` | B.2's hunks (`AGENTS.md` as `HEAD` plus one fact, `README.md` as `HEAD`); `00_development.md` l.73; `docs/dev-site-testing.md`'s `127.0.0.1`; the seven UD paths `git rm`ed; `routeTree.gen.ts` regenerated; everything staged; the lanes' DL rows appended; **one merge commit** (`--no-verify`); `lint-plan.mjs` on `recaps/pull17-rulings/recap.mdx`; the trial worktree and `.artifacts/pull18-s1/resolved/` removed; `vp run typecheck` per package observed and recorded | `git diff --check` clean outside `patches/`; 0 markers; `parsesweep.mjs` clean; `dangling.py` 0 outside known false positives; `unmarkedsweep.sh` gate clean vs `origin/main` evaluated against the new base (DL-921's method); `Migrations.ts` byte-identical; `git diff HEAD~1 -- AGENTS.md` is the one fact line; the commit has the two parents of §1; the document linter's exit code and the typecheck counts per package in DL rows (not gated) |
| Gate 1 (one reviewer) | §7.1, §7.3, §7.5 [`07-doctrine.md`](07-doctrine.md); every zone file's "reads" rows; S1's DL rows; §13's `merge-tree` check | Read-only review of the merge commit, starting with the `merge-tree` check and the scripted `loom`-line sweep of §7.5 | `clean` / `fixed_inline` / `needs_rework` naming the session. Covers §7.5's list and all 114 "reads" rows |
| S2a: server track | §4.6; §5.5; §6.1 to §6.4, §6.14, §6.18, §6.21 [`06-seams.md`](06-seams.md); §8.1 (row 1), §8.2; "Left for the integration tracks" in B.1, B.3, B.4, B.5, B.9 (server-side packages); §10 `ledger-fix`, `deploy-seam`, `tools`, `prompt-text`, `idle`, `settlement`, `usage`, `pi`, `vcs`, `agents-md` | `apps/server`, `packages/*` (server side), `scripts`, `evals` typecheck 0; the zone files' S2 lists (kept-test re-points, `LoomLinkClient.ts`'s peer-error matches and `crossing.test.ts`, the foreign-home guards on `copyCheckpointRefIfUnchanged` and `saveIndexRefresh`, `PER_INSTANCE_TABLES`); §8.1 row 1 if ruled differently; `agentContextBudget.json` re-measured; `agentContextLimit.test.ts` against the merged `AGENTS.md`; lint conformance for server and packages. If it finishes after S2b: Gate 2's fixes (below) | Owned packages typecheck 0 (exit code); `vp lint apps/server packages scripts evals` 0 errors; the suites §10 names for it pass; a DL row with the re-measured budget |
| S2b: client track (may split: web; phone with client-runtime) | §6.4 to §6.9, §6.15 to §6.17, §6.20 [`06-seams.md`](06-seams.md); [`d-rehoming.md`](d-rehoming.md); "Left for the integration tracks" in B.6 to B.10; §8.1 (row 4); §10 `doclint` (if it failed), `shell`, `search`, `sidebar`, `panels`, `mobile`, `screens` | `apps/web`, `apps/mobile`, `apps/mobile-nitro` (recorded), `packages/client-runtime`, `apps/desktop` typecheck 0; the client S2 lists of B.6 to B.10; the GT v12 leftovers; the two-case `threadListV2.loom.test.ts`; `vp run lint:mobile`; **the `/preview` screenshot pass below**. If it finishes after S2a: Gate 2's fixes | Typecheck 0; `vp lint apps/web/src apps/mobile/src packages/client-runtime apps/desktop` 0 errors; `reactCompilerCoverage.test.ts` passes; the suites §10 names for it pass; screenshots attached to its report |
| Gate 2 ×2: clean-overlap review (parallel with S2, read-only) | §3.2 [`03-sizing.md`](03-sizing.md), Appendix C [`c-silent-overlap.md`](c-silent-overlap.md) (its table says which files 2s and 2c read first), every zone file's "Silently merged files … Gate 2 should read"; writes `clean-overlap-review.md` | A disposition per file (doc 29's method) for the 223 silently merged files and §3.2's extra reads | Disposition table per file; every DEFECT a task for the S2 track that finishes last |
| Gate 2's fixes (folded into the last S2 track) | `clean-overlap-review.md`; the DL rows it cites; both S2 tracks' commits | Each DEFECT fixed with a marked line where it is in an upstream file, and the tests beside it run; a DEFECT S2 already fixed is skipped with a DL row | Every DEFECT closed or a DL row saying why not; no separate review |
| Catch-up merge (standing, DL-3003) | §1 | `git fetch origin`; `origin/main` merged in, never rebased; a semantic check of any PR that touches a file the pull resolved | A DL row (DL-3270+), "nothing to merge" included; tests beside the touched files pass |
| S3: integrate (the final full run) | §10 [`10-gate-checklist.md`](10-gate-checklist.md), §12 [`12-risks.md`](12-risks.md), §13 [`13-tooling.md`](13-tooling.md), §5.5, [`deploy.md`](deploy.md); writes `s3-record.md` | Disk check; fresh install (every `node_modules` deleted; `vp i` until unchanged); `vp run typecheck` (all); `vp fmt` then `vp check`; `vp run knip:check`; `vp run check:changed` on a one-file change (no i18n step); `pnpm build`, timed, with what `apps/docs` adds; full `vp test` for server, shared, contracts, provider-core, provider-pi, client-runtime, web (unit and browser), mobile, `@t3tools/scripts`, timed; audits (`unmarkedsweep.sh --report`, `lostdecls.py`, `whatismissing.sh`); **the three boots of §10 `ledger`** (a `migrate-dev-db` slice under `/mnt/fast/pull18/`, a fresh empty home, `974b059` on the migrated slice); `launcherSeam.test.ts`; the Slack bridge's scratch load against the merged build (`deploy.md` risks); `UPSTREAM_BASE` advanced; §10 filled; `deploy.md`'s S3 slots filled | All green from a fresh install; the only tolerated failures are the host ones of issue #609, each named; the slice deleted |
| S4: agent-run smoke (and its fixes) | §6, §10; [pull 17's S4 record](../42-cadence-pull-17-20261130/s4-record.md) for the base journeys; writes `s4-record.md` | Pull 17's base journeys on a seeded dev-verify instance and the journeys below; fixes for what fails, with a reviewer only if a fix touches an upstream file | Passes, or a list of what does not with DL rows; `deploy.md` amended |
| Final catch-up and `main` check (standing, DL-3003) | §1, §10 `main` | Immediately before the shipper: `git fetch origin`; merge `origin/main` if it moved (a semantic check of any PR touching a resolved file, the tests beside it); then `git ls-remote origin refs/heads/main` equals the merged `origin/main` | A DL row; no gap between the check and the shipper |
| Shipper | [`deploy.md`](deploy.md) | `pnpm ship --merge-only` on Carl's word | PR merged, branch deleted. The deploy is Carl's, with `deploy.md` |
| Post-deploy (a new thread on `main`; the orchestrator schedules it when the shipper reports the merge, or runs it when Carl says he has deployed) | [`follow-ups.md`](follow-ups.md), §8.3, [`deploy.md`](deploy.md); "After the merge" in [`../README.md`](../README.md) | What `deploy.md` says happens at and after the switch, read back from the live install, read-only; an outcome for every `follow-ups.md` row; comments or issues for open items; `recaps/pull-18-post-deploy/recap.mdx` for Carl, as a PR | Every check has a result or a named owner; no open item is recorded only in the runbook, a thread or a task tree; Carl has the document |

### S2b's `/preview` screenshot pass

The harness is `docs/web-component-preview.md`; fixtures are in
`apps/web/src/preview/fixtures.tsx`. One screenshot per fixture, compared by
eye with the same fixture on `origin/main`:

- Chat markdown and chips (GT v12 rewrites and `verifiedFileChips.tsx`'s new
  `spoken` slot): `chat-markdown`, `thread-mention`,
  `scanned-path-verification`, `file-chip-states` (the missing-file chip in
  particular), `skill-token-chips`, `user-message`, `pending-user-input`.
- MDX documents: "MDX plan document", `mdx-markdown-rendered`,
  `mdx-wide-blocks`, `mdx-scrolling-table`, "Document author line", "Query
  affordance and pins" (`AuthorCard.tsx`'s `revisionedQuery` import moved).
- Review: "Whole-file change view".
- Workstream: the workstream graph fixtures, the goal tasks panel, the consult
  cards, "Context diagnostics", the subscription meter.
- Sidebar: the sidebar badge and fuel-ring fixtures (`CacheFuelRing.tsx` and
  `CacheHoverBlock.tsx` now read `resolveThreadListStatus`).
- If the harness has no fixture for a full Loom sidebar row or a phone surface,
  S4's journeys and Carl's phone pass cover it.

### S4's journeys added this pull

On a seeded dev-verify instance (`docs/dev-site-testing.md`, now with
`127.0.0.1`; `vp run dev:seed`) unless a line says otherwise:

1. **Fresh home.** A dev instance started with `--no-seed` boots, creates a
   thread and renames it (proves §6.2's fix end to end).
2. **Sidebar rows on the shared model.** A document-query side thread appears
   once, under its host row; a handoff drafter is not a row; a thread flagged
   "Needs guidance" or "Awaiting acceptance" sits in the inbox with its Loom
   label, not on the Working shelf; the seeded root "Deliver the workstream
   fixture" shows its rollup and goal count; a waiting question shows under
   its title.
3. **Live row fields and goals.** Ask a non-blocking question from a child:
   the root's row updates without a reload; edit a goal task: the sidebar
   updates; reload: goals still show.
4. **Search.** The palette's project chip narrows message hits on web; a
   sidebar content hit on an old message in a long thread jumps straight to it
   with "Load skipped activity" above; the recent-searches menu recalls a
   query with the switches off; sub-thread and archived switches still add
   their rows.
5. **Files and Diff panel.** A single click in the Files tree opens an italic
   tab the next click replaces, double-click keeps it; a chat file link opens a
   kept tab; pull 17's B.7 journeys (DL-2700's read-only file returns to its
   line after a thread switch; DL-2701's large `.md` table bleeds); the Diff
   panel's "Since your message" shows the interval diff, not the branch diff;
   a saved right-panel layout from `origin/main` loads (storage version 18).
6. **Chat.** Handoff and promotion receipts, the archived-root status line, a
   held-thread mention, a control message's author label, an unanchored inline
   code chip, a `!` thread match in the composer menu: each as on
   `origin/main`; a missing-file chip renders without a stray class.
7. **Pi.** A new pi root's T3 tool list matches `origin/main`'s; one live
   turn loads a tool through `tool_search`, does a rewind and reads an image;
   `workstream_spawn` end to end; a pi thread idle for 3 minutes still has its
   process (the 30-minute release, §8.1 row 1).
8. **Settings.** Settings → Tools opens and lists no MCP servers for pi; Labs
   shows MCP gateway and Workflows off; Voice → Read aloud off; Cmd/Ctrl+Enter
   in an idle thread sends and moves to the next thread.
9. **`loom-deploy` from the merged tree:** `launcherSeam.test.ts` is S3's; S4
   only confirms `node apps/server/src/loom/deploy/cli.ts --help` (or the
   cheapest read-only verb) loads.
10. **Base journeys** from pull 17's S4 record: cold-shell, rollup, search,
    ask, stop, clear, visibility, children, settlement (a handed-back child
    settles, one without an outcome does not).
11. **Mobile** cannot be run by an agent on this host; it rests on typecheck,
    `lint:mobile`, the unit tests and Carl's phone after the APK deploy
    (`follow-ups.md` row 1).
