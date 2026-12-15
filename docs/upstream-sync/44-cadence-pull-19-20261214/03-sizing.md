## 3. Surface sizing, by zone (measured in S0)

Measured on `881948a257` (`origin/main`) against `349fb6fb16`, merge-base
`4cf5a21959`, in the trial worktree with pull 9's tools (`classify.py`,
`automerged.py`, `dangling.py`, `zones.py`) and this runbook's
[`tools/`](tools/). Captures: `.artifacts/pull19-measure/` (gitignored;
Appendix A). The orchestrator's headline numbers (2,040 / 131 / 263 / 1,268,
125 UU and 6 UD) are confirmed; where its premises did not hold, DL-3506 lists
them and the section that uses each says so.

| Item | Value | Note |
| --- | ---: | --- |
| Upstream commits since base | 2,040 | all first-parent; 1,775 `fix` (web 813, server 368, shared 161, client-runtime 83, mobile 79, mobile-nitro 60, desktop 38), 120 `perf` (server 55), 88 `feat`, 31 `test`, 13 `chore`, 7 `refactor`, 3 `docs`, 2 `ci` |
| Upstream files changed (without `.repos/`) | 3,683 | 295 added, 33 deleted, 3,349 modified, 6 renamed; +242,537/−164,961. Pull 18 was 6,599 files, +877k/−627k; pull 17 3,288 files |
| What the diff is made of | | source +127.2k/−36.6k in 2,436 files; tests +89.4k/−121.0k in 1,008 files (the story-testing rewrite, §6.4: #53201 and #53528 delete about 45k lines of mock-heavy tests and add stories); translation catalogues +11.5k/−2.7k; config, CI and assets +10.1k (most of it the lint allowlists and rule config of §6.1); lockfile +2.2k/−2.6k; generated 1.3k; docs and skills +0.5k/−0.2k. No single commit dominates as pull 18's three did |
| Source added by app | | server 40.7k; web 32.6k; packages 20.1k (client-runtime 6.2k, shared 2.8k, provider-acp 2.2k, provider-testing 1.9k, provider-pi 1.6k, contracts 1.0k); mobile 10.7k; mobile-nitro 15.7k; desktop 3.1k |
| Biggest upstream commits (files outside `.repos/`) | | #53486 Effect rules in Oxlint (610), #53347 three lint rules (140), #51939 pop-outs open files and diffs (128), #53761 crypto and HTTP layers at the program root (117), #51000 thread groups (100), #49751 subagents panel (78), #52140 linked environments out of Labs (74), #49694 thread pop-outs (72), #52099 quote file lines (70), #53201 story testing (69), #53461 type check in the lint pass (64) |
| Loom merges since pull 18 merged | 28 (#654 to #715) | §6.72 digests the ones that touch a file upstream also changed |
| Both sides changed | 364 | 131 conflicted + 233 merged silently |
| Conflicted paths | 131 (125 UU, 6 UD) | UD: six server tests Loom edited and upstream's story-testing rewrite deleted (§6.4) |
| Conflict hunks | 263 | 221 `c`, 33 `o`, 2 `A`, 7 `B`; 33 are `pnpm-lock.yaml`, leaving 230. 57 of the 230 have a side of 20 lines or more (34 of them in source files); 104 have both sides at 5 lines or fewer |
| Of the conflicted paths, tests | 34 paths (6 UD), 43 hunks, 131 `loom:` lines | source and config: 96 paths, 187 hunks, 1,137 `loom:` lines. Pull 18: 77 test paths with 122 hunks; 96 source paths with 202 hunks and 1,054 lines. **The source work is pull 18's size; the test work is a third of it** |
| `loom:` lines in conflicted files | 1,268 | |
| Gate 1 "reads" rows | 104 | pull 18: 114; pull 17: 64 |
| Edits outside any marker that S1 makes | about 45 | §7.3; the most since pull 16, because upstream split files this week and Loom lines must follow them (Appendix D) |
| Silently merged files | 233 | 230 with a `loom` line; 1,366 `loom` lines merged = 1,366 at `HEAD`; all 7,885 non-blank Loom-added lines present |
| Silent breaks (merged text that does not install, build or compile) | 3, plus 1 outside the 233 | the duplicate `allowBuilds` key (`vp i` stops), a doubled import (the web build stops), one type error, and upstream's moved review-comment card (Appendix C) |
| Silent losses that compile | about 30 | §7.5 lists them; each a Gate 1 read with its fix in a zone file |
| "Lost" Loom-side declarations | 9 files, 14 names, all upstream's own | no live Loom importer (Appendix C, D) |
| Loom-only files with a broken import | 26 specifiers | Appendix D's closed list of expected type errors |
| Loom dependencies the merge drops silently | 0 | all 197 Loom-added manifest lines present |
| Lint | 106 suppression comments to rewrite in 88 files; 39 Loom test files meet the mock ban | §6.1; S2's largest item |
| New upstream agent tools | 2, both withheld with no edit | §4, §8.1 |
| New upstream migrations | 4 (134 to 137) | about 1 to 6 s on the cockpit's database; none meets a fork migration (§5.5) |
| Cockpit | release `20261209-025312-881948a`, launcher `100.20261209.1`, protocol 4 | ledgers 133 / 1077 on 14 Dec |

### 3.1 Conflicted paths by zone

Appendix B's index carries the table (paths, tests, hunks, sides of 20 lines
or more, `loom:` lines, UD per zone) and the per-path hunk shapes. In short:

| Zone | S1 session | Paths | Hunks | Gate 1 reads | Character |
| --- | --- | ---: | ---: | ---: | --- |
| B.1 config | lead, opening | 7 | 39 | 2 | lockfile 33 (take upstream's); the duplicate `allowBuilds` key and the `onnxruntime-node` override outside any marker; `check-changed.ts` keeps Loom's i18n line on upstream's single check step |
| B.2 docs | lead, closing | 5 | 5 | 3 | `AGENTS.md` is `HEAD` plus four command lines (§6.1); the gate-command edits in Loom-only files ride with it |
| B.3 server core | core lane | 28 | 50 | 24 | 14 source files, about 10 hunks needing judgement: the idle release on `checkWhenIdle`, the sender note's move to `restartSteerPrompt.ts`, the V1 importer; 14 test paths of which 6 UD (Rule T: 4 keeps in S1, 5 re-homes in S2a, none dropped) |
| B.4 providers and pi | core lane | 11 | 24 | 17 | `adapter.ts` ×7 (the `finalizeTurn` filter, the background-job filter); `IdAllocator.ts`; `mcpExtensionSource.ts` (DL-905 against browser guidance); Loom's pi tests move to `adapter.loom.test.ts` |
| B.5 server platform | platform lane | 18 | 27 | 9 | `Sqlite.ts`'s migration gate (outside the hunks); `VcsStatusBroadcaster.ts` drops upstream's 123-line poll loop; `keybindings.ts`; `migrate-dev-db.ts`; `LoomLinkClient.ts` unmarked |
| B.6 web chat | web lane | 16 | 33 | 17 | six hunks that compile while dropping a Loom behaviour; the review-comment card and `OptionRadio` re-homes; the `openSideThread` guard |
| B.7 web panels | web lane | 14 | 30 | 5 | `DiffPanel.tsx` hunk 1 (review-follow on `threadRef`); `RevisionImage` Superseded; 24 of 30 are unions or one-line renames |
| B.8 web sidebar, settings | web lane | 12 | 27 | 14 | `ArchivedThreadsPanel.tsx` ×5 (upstream's search, Loom's nesting); `SidebarThreadRow.tsx` onto upstream's status presentation; the copy hook and the move helper outside the hunks |
| B.9 contracts, shared, client-runtime | platform lane | 11 | 13 | 8 | `settings.ts`'s 100-line hunk is a deletion; `threadLinks.ts` hunk 1 hides two upstream fixes; `driver.ts` keeps both sign-in probes |
| B.10 mobile, desktop | platform lane | 9 | 15 | 5 | five hunks where a Loom block goes back into upstream's reshaped code; `Manager.ts` Superseded |

### 3.2 Silently merged overlap (Gate 2's input)

233 files that both sides changed merged without a marker; 230 carry a line
mentioning `loom`, 1,366 in total, all present, and every non-blank line Loom
added to them is present. Appendix C lists every file with its risk mark,
reviewer and reading order, the silent breaks, the lost-declaration table, the
known breaks and expected type errors each reviewer is told up front, and the
two Gate 2 groups: **2s** (server, packages, config and docs: 128 files, 788
`loom` lines, 37 marked defect or high risk) and **2c** (clients: 105 files,
578 lines, 22 marked). Pull 18 was 111 / 695 and 112 / 499 and two reviewers
were enough. Beyond Appendix C's read-first lists, Gate 2 reads:
`ProjectionStore.ts` for upstream's deferred writes beside Loom's sidecar hook
(DL-3537, §6.12); `ThreadActivityBanners.tsx` and `ThreadSubagentsPanel.tsx`
against DL-3519; `PullRequestWatchReactor.test.ts`'s two moved cases;
`server.ts`'s two layer pipes, still at Effect's 20-step limit.
