## 3. Surface sizing, by zone (measured in S0)

Measured on `70ca769739` (`origin/main`) against `acf6a7af00`, merge-base
`a2c6aa2394`, in the trial worktree, with pull 9's tools and this runbook's
[`tools/`](tools/). Captures: `.artifacts/pull21-measure/` (gitignored;
Appendix A). The orchestrator's numbers before S0 (3,153 commits, 211
conflicted paths, about 400 hunks outside the lockfile, about 282 silent
overlaps) are confirmed; it counted 32 test paths where this table counts 34,
because stories, test kits and the benchmark are included here.

| Item | Value | Note |
| --- | ---: | --- |
| Upstream commits since base | 3,153 | all first-parent; 2,604 `fix` (server 685, web 673, mobile 158, shared 153, mobile-nitro 116, desktop 112), 353 `perf` (server 178, web 42), 99 `feat`, 26 `ci`, 20 `test`, 17 `refactor`, 14 `docs`, 14 `chore`, 3 `revert`. Pull 20: 3,269; pull 19: 2,040 |
| Upstream files changed | 7,202 | +510,126/−456,031; nothing under `.repos/` this week. Pull 20: 5,716 files, +437k/−214k |
| What the diff is made of | | source +291.1k/−102.8k in 4,925 files; tests +120.1k/−33.1k in 1,704; translation catalogues +61.7k/−245.5k in 44 (a format change); generated code +20.1k/−61.7k in 22; config, CI and assets +11.8k/−4.7k; lockfile +1.9k/−1.2k; fixtures, docs |
| Biggest upstream commits (files) | | #64051 the contracts barrel removed (4,184), #64050 Effect sub-barrel imports banned (1,354), #62970 dead code and duplicate copies removed (340), #67294 captains (257), #70499 phone cold launch (184), #65586 provider settings rebuilt (174), #62568 right-to-left text (135), #68584 phone Environments (117), #64534 GitHub Copilot provider (114), #56412 telemetry tiers (110), #56858 Wrapped 2026 (104) |
| Loom merges since pull 20's own | 13 (#739 to #760) | twelve are not yet in either machine's running release (`deploy.md` item 2) |
| Both sides changed | 493 | 211 conflicted + 282 merged silently |
| Conflicted paths | 211 (209 UU, 2 UD) | UD: `packages/contracts/src/index.ts` (the barrel) and `apps/web/src/components/settings/ProviderInstanceCard.tsx` (the provider card), both deleted upstream and edited by Loom |
| Conflict hunks | 436 | 372 `c`, 52 `o`, 10 `B`, 2 `A`; 36 are `pnpm-lock.yaml`, leaving 400. 75 of the 400 have a side of 20 lines or more |
| Of the conflicted paths, tests | 34 paths, 45 hunks | tests, stories, test kits, one benchmark. Pull 20: 48 paths, 82 hunks |
| Translation catalogues | 22 paths, 22 hunks | one identical three-line hunk each; one script (B.8) |
| Hunks that are only the contracts import line | about 40 | a one-line conflict at the top of a file; the 39 conflicted files that import the barrel |
| `loom:` lines in conflicted files | 1,859 | pull 20: 1,381 |
| Rows Gate 1 would read | 150, and 61 of the unmarked edits | pull 20: 139. This pull the gate runs the proofs and reads a subset (§7.5) |
| Scripted proofs | 365 checks in eleven zone files | on the unresolved trial 210 fail; on S0's overlay of all eight scratch resolutions on a copy of the trial (253 files changed, then the two rewriters: 509 and 75 files) all 365 hold, no marker is left, Appendix E's script is at 216 of 217, and no name is undeclared. Nothing there was type-checked |
| Edits outside any marker that S1 makes | 121 in the zone files, plus Appendix D's rows for Loom-only files | lead 4 (B.1) and 8 (B.2), core 22, server 26, chat 31, sidebar 14, packages 16. Pull 20: 118. About forty are reads upstream narrowed under an untouched Loom line (§6) |
| Files rewritten by the two import rewriters | 512 and 74 on the trial; 509 and 75 on the overlaid tree | every rewritten name exists where it now points; a second run changes nothing; on the trial 39 and 6 conflicted files are skipped for the lanes (Appendix D) |
| New upstream files that must receive Loom lines | 5 | §7.4 |
| Silently merged files | 282 | 279 with a `loom` line; 1,098 `loom` lines merged against 1,098 at `HEAD`; every one of the 6,959 non-blank lines Loom added is present |
| Silent breaks found by scans | 5 undeclared names, 4 imports of the deleted barrel | each owned (Appendix C, "Known breaks") |
| Loom-only files with a broken import | 507 importing the barrel (the rewriter's); 7 for another reason | Appendix D, D.2: among them `LoomLinkClient.ts`, which would stop the server from starting |
| Loom dependencies the merge drops | 0 | all 201 Loom-added manifest lines are in the trial (B.1) |
| Lint | 508 Loom-only files importing the contracts root and 71 using an Effect sub-barrel (both rewritten by script); newer Oxlint reports more under the same rule names, not countable by reading | B.1, [`s2-integration.md`](s2-integration.md) |
| New upstream agent tools | 4, all in tool sets Loom already withholds | no edit (§4, §8.1 rows 6 to 9) |
| New upstream migrations | 19 (174 to 192) | none touches anything a Loom migration made; an estimated 2 to 5 s on sloth, 25 to 45 s on the cockpit (§5.5). Loom's own 1079 runs at the same boot |
| Sloth | release `20261223-044951-2ef05e5`, ledgers 173 / 1078, database 1.71 GB | the cockpit is not readable from sloth; its `cockpit-live` branch names the same commit |

### 3.1 Conflicted paths by zone

[`b-conflict-partition.md`](b-conflict-partition.md) has the table and every
path with its hunk shapes. In short:

| Zone | S1 session | Paths | Hunks | Proofs | Character |
| --- | --- | ---: | ---: | ---: | --- |
| B.1 config | lead, opening | 14 | 16 (and the lockfile's 36) | 29 | the manifests and the `@pierre/diffs` patch written by two scripts; the contracts root kept as `slackBridge.loom.ts`; `vite.package.config.ts` with no marker |
| B.2 docs | lead, closing | 13 | 26 | 29 | `AGENTS.md` and `README.md` stay Loom's whole; upstream's shorter user guide taken, Loom's sections put back |
| B.3 server core, source | core lane | 20 | 58 | 41 | ten hunks in `Orchestrator.ts` beside captains' code; 22 unmarked edits, eight of which compile when forgotten |
| B.3 server core, tests | server lane | 12 | 17 | 5 | almost all "take upstream's"; no Loom test case dropped |
| B.4 providers, pi, usage | server lane | 15 | 39 | 32 | `adapter.ts` ×15; three traps outside or against the markers (DL-4630, DL-4631, DL-4636) |
| B.5 server platform | server lane | 21 | 35 | 29 | `Sqlite.ts`'s two branches; four Git writers without Loom's guard; the Git-status poller; 19 unmarked edits in 13 files |
| B.6 web chat | chat lane | 25 | 46 | 43 | the `!` menu, Markdown links, file-link split, `ThreadNow.tsx`; 18 unmarked edits |
| B.7 web panels | chat lane | 11 | 34 | 37 | `DiffPanel.tsx` ×10 from two causes; the comparison save; the pop-up |
| B.8 web sidebar, settings, routes | sidebar lane | 36 | 62 | 45 | the deleted provider card; search results in a new component; 11 catalogues by script |
| B.9 contracts, shared, client-runtime, terminal | packages lane | 19 | 29 | 33 | the table of where each Loom contract name lives; `threadLinks.ts` onto upstream's parser; the phone's fast start |
| B.10 mobile | packages lane | 25 | 38 | 41 | the thread list's wrappers kept on the phone's side (DL-4710); 11 catalogues by the same script |

### 3.2 Silently merged overlap (the overlap reviewers' input)

282 files both sides changed merged without a marker. Appendix C lists every
file with its reading rank, the known breaks each reviewer is told up front,
and the two halves: **server** (`apps/server`, packages other than
`client-runtime`, `scripts`, `evals`, root config, docs: 135 files, 543 `loom`
lines) and **client** (`apps/web`, `apps/mobile`, `apps/desktop`,
`packages/client-runtime`: 147 files, 555 lines). Of the 1,024 Loom hunks in
them, 120 in 79 files have an upstream change within six lines below the
import block; the zone files name 66 files for a specific read. Every file is
read (§2.3).
