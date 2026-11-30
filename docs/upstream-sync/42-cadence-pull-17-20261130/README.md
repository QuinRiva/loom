---
manager_sessions:
  - id: 01a22b0f-2253-74f9-bf72-2433081cff25
    name: Pull 17 runbook (S0)
    role: plan
    authored_at: 2026-11-30T06:59:00.350Z
---

# 42: Cadence pull 17 (base `a09738fb43` → `upstream/main` `46f558a487`, 2026-11-30)

**Status: S0 written (runbook, measurement, DL-2500 to DL-2515); awaiting its gate. S1 can start under the recommended answers of §8.1; no row blocks it.**

This is the runbook for pull 17, in pull 16's shape (doc 41) with a smaller
cut: S1 is one merge resolved by a lead and two lane coders (server; client)
instead of six, and the later sessions that found nothing in pull 16 are cut
or merged (§2.2).

This page carries the status, the session plan (§9, below, with the files
each session reads) and the contents; every other section is its own file
named by its section number, so §6.4 is in `06-*.md`. The decision log (§11)
is `decision-log.md`, one table every session appends to: grep it for a `DL-`
number or a path rather than reading it whole. Where a section file and a
later decision-log row disagree, the row wins. Session records are written by
their sessions (`s3-record.md`, `s4-record.md`); Gate 2's review is
`clean-overlap-review.md`.

Carl's words that started it, in full: "Proceed with the weekly pull of
upstream." Everything else here is measured from the trial merge, the two
trees and read-only queries of the cockpit database.

**Who reads what first.** Carl: §0 and the table in §8.1. An S1 coder: its
row below, §7, then its zone files. A gate reviewer: its row below.

---

## Contents

- [0. Headline](00-headline.md)
- [1. Topology and invariants](01-topology.md)
- [2. Departures from pull 16's shape: how S1 is cut, which sessions stay](02-departures.md)
- [3. Surface sizing, by zone](03-sizing.md)
- [4. Agent tools and prompt text; durable workflows beside Loom's workstreams](04-agent-tools.md)
- [5. Toolchain, Node and migrations](05-toolchain-migrations.md)
- [6. Seams, read and recorded](06-seams.md)
- [7. Resolution doctrine: the rules, S1's mechanics, cross-lane contracts and unmarked edits, Gate 1's list](07-doctrine.md)
- [8. Pre-rulings: the rows for Carl, the rulings carried, follow-ups](08-pre-rulings.md)
- 9. Sequencing: sessions, order, definition of done (below)
- [10. Gate and audit checklist for the end state](10-gate-checklist.md)
- [11. Decision log (coders append here)](decision-log.md)
- [12. Risks](12-risks.md)
- [13. Tooling notes](13-tooling.md)
- [Appendix A: reproduce the sizing](a-reproduce-sizing.md)
- [Appendix B: file-to-zone partition (108 conflicted paths)](b-conflict-partition.md), and the zone files:
  [B.1 config and toolchain](b01-config-toolchain.md) ·
  [B.2 docs and `AGENTS.md`](b02-docs.md) ·
  [B.3 server core](b03-server-core.md) ·
  [B.4 providers, pi, usage](b04-providers-usage.md) ·
  [B.5 VCS, projects, dev](b05-vcs-project-dev.md) ·
  [B.6 web chat](b06-web-chat.md) ·
  [B.7 web panels](b07-web-panels.md) ·
  [B.8 web sidebar](b08-web-sidebar.md) ·
  [B.9 contracts, client, mobile](b09-client-mobile.md)
- [Appendix C: silently merged overlap (229 files)](c-silent-overlap.md)
- [Appendix D: where a Loom hunk moves this pull](d-rehoming.md)
- [For deploy](deploy.md)
- [Follow-ups](follow-ups.md)
- [`tools/`](tools/): the measurement scripts
- S3 record, S4 record, clean-overlap review: written by those sessions

## 9. Sequencing: sessions, order, definition of done

Order: S0 → S1 lead opens → S1 server lane and client lane in parallel → S1
lead closes (the one merge commit) → Gate 1 (one reviewer) → S2a, S2b and
Gate 2 (four read-only reviewers) in parallel → Gate 2's fixes → a catch-up
merge of `origin/main` if it moved → S3 (the final full run) → S4 (and its
fixes) → shipper on Carl's word → the post-deploy session. The orchestrator
sends Carl the §8.1 rows as a short rulings batch as soon as this runbook
passes its gate; S2a needs the settlement row before it writes the guard.
Every session reads §1 first and greps the decision log for its files.
Anything a session leaves for after the merge is a row in
[`follow-ups.md`](follow-ups.md): what it is in words a reader outside the
pull can follow, where it came from, and what it needs. A session that
leaves nothing adds no row.

| Session | Reads | Delivers | Definition of done |
| --- | --- | --- | --- |
| S0: substrate (this) | Writes every file here | This runbook; measurement; DL-2500 to DL-2515 | Signed; gate-reviewed |
| S1 lead, opening | §1 [`01-topology.md`](01-topology.md), §2.1 [`02-departures.md`](02-departures.md), §5.2 and §5.4 [`05-toolchain-migrations.md`](05-toolchain-migrations.md), §7 [`07-doctrine.md`](07-doctrine.md), §8.2 [`08-pre-rulings.md`](08-pre-rulings.md), [`b-conflict-partition.md`](b-conflict-partition.md), [B.1](b01-config-toolchain.md), §12 | `df -h / /mnt/fast` (§12); `origin/main` still `6e259b0826` or merged in; the merge command (§1) in this worktree; the conflict set checked against Appendix B; B.1 resolved (manifests, `pnpm-workspace.yaml`, `knip.jsonc`, both `vite.config.ts`); `git checkout --theirs pnpm-lock.yaml`; `vp i` until unchanged | The lockfile is stable on a second `vp i`; no marker in B.1's paths (left unstaged until the close); `git diff --name-only --diff-filter=U` still lists the 108 paths of Appendix B and no other; a DL row for any difference. Then the lanes start |
| S1 server lane (B.3, B.4, B.5) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.3](b03-server-core.md), [B.4](b04-providers-usage.md), [B.5](b05-vcs-project-dev.md); §4.5 [`04-agent-tools.md`](04-agent-tools.md); §6.1, §6.2, §6.4, §6.5, §6.7, §6.14, §6.15, §6.18 [`06-seams.md`](06-seams.md); Rule T: [pull 13 §5.2](../38-cadence-pull-13-20261025/05-test-prune.md) | Every conflicted path of B.3 to B.5 resolved per its zone file's rows; §7.3's "Unmarked edits: server lane" made; finished files copied to `.artifacts/pull17-s1/resolved/`; DL rows in `.artifacts/pull17-s1/dl-server.md` (DL-2540 to DL-2569) | No marker in its paths; `parsesweep.mjs` clean on them; `vp fmt` on them; the per-file `loom`-line check for every Rule D file; no git command that writes the index or tree; every departure from a zone file is a DL row; the hand-back lists resolved, new and unmarked-edited files and what it leaves for S2 |
| S1 client lane (B.6, B.7, B.8, B.9) | §7 whole, §8.2, [`d-rehoming.md`](d-rehoming.md), [B.6](b06-web-chat.md), [B.7](b07-web-panels.md), [B.8](b08-web-sidebar.md), [B.9](b09-client-mobile.md); §5.1; §6.6, §6.10 to §6.12, §6.16, §6.17 [`06-seams.md`](06-seams.md); Rule T | Every conflicted path of B.6 to B.9 resolved per its zone file's rows; §7.3's "Unmarked edits: client lane" made (B.8's edits A to F, `modelSearch.ts`, `editorIcons.ts`, the three mobile compile fixes among them); finished files copied aside; DL rows in `.artifacts/pull17-s1/dl-client.md` (DL-2570 to DL-2599) | As the server lane. Starts with B.8, the heaviest zone, while it is fresh |
| S1 lead, closing | §7.2, §7.3 (the lead's row), [B.2](b02-docs.md), §8.1 (the trademark row), §10 `markers`, `rule-d`, `unmarked`, `superseded`, `agents-md`, `docs`, `sweep` | B.2's hunks, `AGENTS.md` as `HEAD` plus five paths, the Loom glossary, the re-homed lines in `00_development.md` and `04_observability.md`, the three UD docs `git rm`ed; the README trademark sentence if ruled; `routeTree.gen.ts` regenerated; everything staged; the lanes' DL rows appended; **one merge commit** (`--no-verify`); the trial worktree and `.artifacts/pull17-s1/resolved/` removed; `vp run typecheck` per package observed and recorded | `git diff --check` clean outside `patches/`; 0 markers; `parsesweep.mjs` clean; `dangling.py` 0 outside known false positives; `unmarkedsweep.sh` gate clean vs `origin/main` evaluated against the new base (DL-921's method); `Migrations.ts` byte-identical; `git diff HEAD~1 -- AGENTS.md` per B.2; the commit has the two parents of §1; typecheck counts per package in a DL row (not gated) |
| Gate 1 (one reviewer) | §7.1, §7.3, §7.5 [`07-doctrine.md`](07-doctrine.md); every zone file's "reads" rows; S1's DL rows | Read-only review of the merge commit, starting with the scripted `loom`-line sweep of §7.5 | `clean` / `fixed_inline` / `needs_rework` naming the session. Must cover §7.5's list and all 64 "reads" rows |
| S2a: server track | §4.2, §4.5 [`04-agent-tools.md`](04-agent-tools.md); §5.5; §6.1, §6.7, §6.15, §6.18 [`06-seams.md`](06-seams.md); §8.1 (the settlement row), §8.2; "Left for the integration tracks" in B.3, B.4, B.5; §10 `tools`, `prompt-text`, `settlement`, `checkpoint`, `usage`, `pi`, `vcs`, `agents-md` | `apps/server`, `packages/*` (server side), `scripts`, `evals` typecheck 0; `families.ts` and its test (`WorkflowToolkit`); **the settlement ruling's guard and test, and `prToolkit.test.ts` re-pointed**; #607 item 3's arm and test removed; `ProjectService.ts`'s auto-pull write removed (Superseded); the usage and pi test re-points of B.4; the VCS mocks of B.5; `agentContextBudget.json` re-measured; `agentContextLimit.test.ts` against the merged `AGENTS.md`; lint conformance for server and packages | Owned packages typecheck 0 (exit code); `vp lint apps/server packages scripts evals` 0 errors; the suites §10 names for it pass; a DL row with the tool lists as shipped and the re-measured budget |
| S2b: client track (may be split: web; mobile with client-runtime) | §5.1; §6.6, §6.10 to §6.12, §6.16, §6.17 [`06-seams.md`](06-seams.md); [`d-rehoming.md`](d-rehoming.md); "Left for the integration tracks" in B.6 to B.9; §10 `panels`, `sidebar`, `mobile`, `screens` | `apps/web`, `apps/mobile`, `packages/client-runtime`, `apps/desktop` typecheck 0; the client test re-points of B.6 to B.9 (`rightPanelStore.test.ts`'s reveal id, #41505's test, #44374's restore test, `useThreadActionMenu` "Mark unread"); `vp run lint:mobile`; **the `/preview` screenshot pass below** | Typecheck 0; `vp lint apps/web/src apps/mobile/src packages/client-runtime apps/desktop` 0 errors; `reactCompilerCoverage.test.ts` passes; the suites §10 names for it pass; screenshots attached to its report |
| Gate 2 ×4: clean-overlap review (parallel with S2, read-only) | §3.2 [`03-sizing.md`](03-sizing.md), Appendix C [`c-silent-overlap.md`](c-silent-overlap.md) (its table says which files each of 2a to 2d reads first), every zone file's "Silently merged files … Gate 2 should read"; writes `clean-overlap-review.md` | A disposition per file (doc 29's method) for the 229 silently merged files and §3.2's extra reads | Disposition table per file; every DEFECT a task for the fixes session |
| Gate 2's fixes (one coder, after S2 and Gate 2) | `clean-overlap-review.md`; the DL rows it cites; S2a's and S2b's commits (a DEFECT S2 already fixed is skipped with a DL row) | Each DEFECT fixed with a marked line where it is in an upstream file, and the tests beside it run | Every DEFECT closed or a DL row saying why not; no separate review (§2.2) |
| Catch-up merge (only if `origin/main` moved) | §1; DL-2430's precedent | `origin/main` merged in, never rebased; a semantic check of any PR that touches a file the pull resolved | A DL row (DL-2740+); tests beside the touched files pass |
| S3: integrate (the final full run) | §10 [`10-gate-checklist.md`](10-gate-checklist.md), §12 [`12-risks.md`](12-risks.md), §13 [`13-tooling.md`](13-tooling.md), §5.5, [`deploy.md`](deploy.md); writes `s3-record.md` | Disk check; fresh install (every `node_modules` deleted; `vp i` until unchanged); `vp run typecheck` (all); `vp fmt` then `vp check`; `vp run knip:check`; `pnpm build`; full `vp test` for server, shared, contracts, provider-core, provider-pi, client-runtime, web (unit and browser), mobile, `@t3tools/scripts`; audits (`unmarkedsweep.sh --report`, `lostdecls.py`, `whatismissing.sh`); **the ledger boots of §10 `ledger` on a `migrate-dev-db` slice under `/mnt/fast/pull17/`**, the running release booting on the migrated slice, a fresh-home boot; `launcherSeam.test.ts`; `UPSTREAM_BASE` advanced; §10 filled; `deploy.md`'s S3 slots filled | All green from a fresh install; the only tolerated failures are the host ones of issue #609, each named; the slice deleted |
| S4: agent-run smoke (and its fixes) | §6, §10; [pull 16's S4 record](../41-cadence-pull-16-20261122/s4-record.md) for the base journeys; writes `s4-record.md` | Pull 16's base journeys on a seeded dev-verify instance and the journeys below; fixes for what fails, with a reviewer only if a fix touches an upstream file | Passes, or a list of what does not with DL rows; `deploy.md` amended |
| Shipper | [`deploy.md`](deploy.md) | `pnpm ship --merge-only` on Carl's word | PR merged, branch deleted. The deploy is Carl's, with `deploy.md` |
| Post-deploy (a new thread on `main`; the orchestrator schedules it when the shipper reports the merge, or when Carl says he has deployed) | [`follow-ups.md`](follow-ups.md), §8.3, [`deploy.md`](deploy.md); "After the merge" in [`../README.md`](../README.md) | What `deploy.md` says happens at and after the switch, read back from the live install, read-only; an outcome for every `follow-ups.md` row and every §8.3 item; a `post-pull` issue for each open item worth acting on; `recaps/pull-17-post-deploy/recap.mdx` for Carl | Every check has a result or a named owner; no open item is recorded only in the runbook, a thread or a task tree; Carl has the document |

### S2b's `/preview` screenshot pass

The harness is `docs/web-component-preview.md`; fixtures are in
`apps/web/src/preview/fixtures.tsx`. One screenshot per fixture, compared by
eye with the same fixture on `origin/main`:

- Chat markdown (the shared tooltip, #42671, and the chips beside it):
  `wide-table`, `file-chip-table`, `code-blocks` (upstream's code-block
  preview, #43101), `inline-code-file-links`, `prose-and-code-path-links` and
  its `-streaming` twin, `thread-mention`, `file-chip-states`,
  `skill-token-chips`. Hover one Loom chip and one upstream link: one tooltip
  each, none doubled.
- `user-message` (including `user-wide-table`) and `pending-user-input`
  (`UserMessageContextChips.tsx` and `TimelineUserMessageRow.tsx` were
  rebuilt on upstream's shape).
- MDX documents: "MDX plan document", `mdx-markdown-rendered`,
  `mdx-wide-blocks`, `mdx-scrolling-table`, "Document author line", "Query
  affordance and pins"; one with an `<Image>` whose document sits at the
  worktree root (#41505 through `documentBaseDir`).
- Review: "Whole-file change view" (`loom-file-change-view`).
- Workstream: `workstream-graph*`, "Loom goal tasks panel", the consult-card
  fixtures, "Context diagnostics" (`loom-context-viz-*`).
- If the harness has no fixture for a Loom sidebar row, S4's dev-verify
  pass covers it (journey 3).

### S4's journeys added this pull

On a seeded dev-verify instance (`docs/dev-site-testing.md`; `vp run
dev:seed`) unless a line says otherwise:

1. **Tools.** A new pi root's tool list holds none of `t3_workflow`,
   `t3_mcp_servers_read`, `t3_mcp_server_update`, `t3_thread_handoff`,
   `t3_thread_import`, and the nine base PR tools as before; one workstream
   tool call end to end from pi (Effect's patched MCP server); a shipper
   child's `watch_pull_request` is accepted.
2. **Settlement** (under the ruling): a child that handed back settles within
   a minute; a child left without an outcome stays unsettled; its root's
   badge reads as on `origin/main`.
3. **Sidebar rows**, screenshot against `origin/main`: the seeded root
   "Deliver the workstream fixture" shows its rollup and goal count; a root
   with a waiting question shows the question header and its wait age; a root
   with unsettled children reads Waiting, an unread finished one Done; the
   cache ring; no `+N −N`. In Settings → Appearance → Sidebar thread rows,
   move Provider to the title line: the pills follow it. A sidebar search:
   opening a result leaves the list open, for an archived root and a
   sub-thread row too. Cmd+K on an open thread offers settle and snooze.
4. **Files.** B.7's six-step scroll journey (code, a log, an `.mdx`, a
   read-only file from another worktree: each returns to its place after a
   thread switch; Show changes and Edit land on the same line). Folder memory:
   in Everything, open folders survive a reload; in Changed only, a marked
   file's folders open. A `.md` over 1 MB renders to its end, a wide table
   still bleeds.
5. **Chat.** No changed-files card under a reply; a file chip, a thread
   mention and a `#N` PR link work; Open in lists "Zed (remote)".
6. **Usage.** Usage shows the one-time Pi question; after Allow, history and
   cost read; Usage → Limits lists the hub's accounts; the dev
   `settings.json` still holds `providerInstances.pi.usageSources`.
7. **Pi.** One live turn that loads a tool through `tool_search`, does a
   rewind and reads an image; pull 16's journey 9a (a steer before a restart
   is answered once).
8. **Checkpoint.** Two threads in one worktree: a Loom thread's "changes in
   this run" excludes the other thread's edit (P3-17, §6.15).
9. **Base journeys** from pull 16's S4 record: cold-shell, rollup, search,
   ask, stop, clear, visibility (Hide all and Zen), children (a Loom child
   from Thread details navigates; an annotation on its report reaches it).
10. **Mobile** cannot be run by an agent on this host; it rests on typecheck,
    `lint:mobile`, the unit tests and Carl's phone after the APK deploy.
