## 3. Surface sizing, by zone (measured in S0)

Measured on `afeeac241a2` (`origin/main`) against `a2c6aa2394`, merge-base
`349fb6fb16`, in the trial worktree with pull 9's tools (`classify.py`,
`automerged.py`, `dangling.py`, `zones.py`) and this runbook's
[`tools/`](tools/). Captures: `.artifacts/pull20-measure/` (gitignored;
Appendix A). The orchestrator's headline numbers (3,269 / 139 / 325 / 1,381;
130 UU, 8 UD, 1 AU) are confirmed; where its premises did not hold, DL-4006
lists them and the section that uses each says so.

| Item | Value | Note |
| --- | ---: | --- |
| Upstream commits since base | 3,269 | all first-parent; 2,370 `fix` (web 746, server 652, shared 211, mobile-nitro 112, mobile 110, client-runtime 85, terminal-ghostty 77, desktop 62), 729 `perf` (web 241, server 234, shared 74, client-runtime 52), 75 `feat`, 53 `test`, 16 `chore`, 11 `refactor`, 7 `revert`. Pull 19: 2,040; pull 18: 2,018 |
| Upstream files changed (without `.repos/`) | 5,716 | +436,680/−213,771. Pull 19 was 3,683 files, +243k/−165k; pull 18 6,599 files, +877k/−627k |
| What the diff is made of | | source +194.1k/−70.0k in 3,123 files; tests +150.5k/−83.1k in 1,259 files (about 65k is the test each fix ships, about 74k is 53 commits moving upstream's suites off hand-built mocks onto real runtimes); generated code and schemas +59.7k/−53.2k in 13 files (one perf commit, #57312); config, CI and assets +15.0k in 834 files; translation catalogues +13.3k/−2.4k; lockfile +2.1k/−0.8k; fixtures 1.3k; docs and skills +0.6k |
| Source added by app | | packages 56.3k (client-runtime 30.8k, shared 9.6k, terminal-ghostty 2.2k, provider-acp 2.0k, source-control-github 1.8k, provider-opencode 1.7k, provider-pi 1.6k, contracts 1.1k, provider-core 1.0k); server 58.5k; web 31.2k; mobile-nitro 25.0k; mobile 14.1k; desktop 2.4k |
| Biggest upstream commits (files outside `.repos/`) | | #54122 translation tooling (811), #56676 the second phone app's UI kit (807), #55708 the server test tree lifted (519), #58484 shared client code into packages (226), #55591 "V2" dropped from adapters (194), #50768 lazy provider loading (144), #61881 embedded HTML into source files (112), #55091 models hear recordings (108), #57524 client state as keyed services (84), #56206 Home Screen widgets (83) |
| Loom merges since pull 19 merged | 14 (#723 to #733) | seven touch a file upstream also changed (§6, "Loom's own week"); six are not yet deployed |
| Both sides changed | 379 | 139 conflicted + 240 merged silently |
| Conflicted paths | 139 (130 UU, 8 UD, 1 AU) | UD: seven tests or test kits upstream's test-tree moves deleted, and `apps/web/src/terminal-links.ts` (moved to a package, DL-4031). AU: Loom's one story, at a path upstream's directory move also claims |
| Conflict hunks | 325 | 296 `c`, 24 `o`, 4 `B`, 1 `A`; 42 are `pnpm-lock.yaml`, leaving 283. 87 of the 283 have a side of 20 lines or more (43 of them in source files); 106 have both sides at 5 lines or fewer |
| Of the conflicted paths, tests | 48 paths (7 UD, 1 AU), 82 hunks, 254 `loom:` lines | source and config: 91 paths, 201 hunks, 1,127 `loom:` lines. Pull 19: 34 test paths with 43 hunks; 96 source paths with 187 hunks and 1,137 lines. **The source work inside the markers is pull 19's size; the test work is twice it, and almost all of it is "take upstream's"** |
| `loom:` lines in conflicted files | 1,381 | |
| With PR #727 landed first | 125 paths / 311 markers / 1,294 `loom:` lines | 14 paths vanish (13 tests and the story), none appears, three test files change marker count (§2.3, DL-4007) |
| Gate 1 "reads" rows | 139 | pull 19: 104; pull 18: 114; pull 17: 64. §7.5 has the count per zone and the scripted proofs that go first |
| Edits outside any marker that S1 makes | 118 | §7.3 (lead 13, core 13, pi 20, web 42, platform 30), and 32 more for S2; pull 19 had about 45. Upstream moved whole files this week and Loom's lines must follow them (Appendix D) |
| Whole-file moves where upstream's side compiles and drops Loom's behaviour | 5 | pi's MCP extension, the client shell state, the composer trigger, the terminal link patterns, one test-kit layer (Appendix D, D.2a); with the phone's status wrappers and `ws.ts`'s per-group layers, the first reads of Gate 1 |
| Silently merged files | 240 | 237 with a `loom` line; 1,217 `loom` lines merged against 1,216 at `HEAD` (the one extra is the word "Bloom" in an upstream comment); every non-blank line Loom added to them (7,411) is present |
| Silent breaks (merged text that does not install or build) | 4 | the duplicate `allowBuilds.protobufjs` key (`vp i` stops), pi listed twice in one manifest, and two doubled imports that stop the web build (DL-4008, DL-4009, DL-4053; Appendix C) |
| "Lost" Loom-side declarations | 8 files, all upstream's own names | 13 Loom files use the renamed `ProviderAdapterV2*` names (DL-4016); the other seven files' names were moved and re-exported upstream, with no Loom importer (Appendix C) |
| Loom-only files with a broken import | 51 real (of the tool's 75) | plus the namespace uses and the importers of two deleted test kits the tool cannot see; Appendix D's D.1 is the closed list, each with one owner |
| Loom dependencies the merge drops silently | 0 | all 197 Loom-added lines in the seven `package.json` files and `pnpm-workspace.yaml` Loom touched are present (Appendix A) |
| Lint | 97 mock-ban findings on Loom code, all server side | measured by running upstream's rule (§6, "Upstream's mock ban now covers test kits, and its server allowlist is empty"); 65 clear with four paths on Loom's list; no new lint rule this week; the type errors of the moves are a floor from static reading (Appendix D, D.8) |
| New upstream agent tools | 3, in a new toolkit; **not** withheld with no edit | one line in `families.ts` withholds them (DL-4011; §4, §8.1) |
| New upstream migrations | 36 (138 to 173), and an edit to 134 | 29 only add indexes; an estimated 20 to 60 s on the cockpit's 6.8 GB database, almost all of it migration 139 reading 3.0 GB of turn-item payloads; none meets a fork migration (§5.5) |
| Cockpit | release `20261217-115828-8124321`, launcher `100.20261217.1`, protocol 4 | ledgers 137 / 1077 on 22 Dec; six Loom merges behind `main` |

### 3.1 Conflicted paths by zone

Appendix B's index carries the table (paths, tests, hunks, sides of 20 lines
or more, `loom:` lines, UD or AU, and the paths gone with #727 per zone) and
the per-path hunk shapes. In short:

| Zone | S1 session | Paths | Hunks | Character |
| --- | --- | ---: | ---: | --- |
| B.1 config | lead, opening | 9 | 53 | lockfile 42 (take upstream's); the duplicate `protobufjs` key and pi's doubled manifest line before the first install; `vite.config.ts`'s English-only exclusions into upstream's new constant; `dev-runner.ts` one renamed field |
| B.2 docs | lead, closing | 4 | 5 | `AGENTS.md` is `HEAD`'s whole file (one upstream line merged silently outside the hunks); three unions |
| B.3 server core, source | core lane | 18 | 43 | `ws.ts` ×7 (upstream's per-group layers, Loom's 36 lines back in five places); `Orchestrator.ts` ×5 and `ProjectionStore.ts` ×5 mostly unions; five resolutions that compile and drop a Loom behaviour (the idle release's fifth argument, the settlement lookup, the isolated-child restore exemption, the lazy CLI entries, the tool-image marker) |
| B.3 server core, tests | pi lane | 15 | 34 | `ws.test.ts` ×14 with no Loom case in it; four Loom cases in all, two kept; 3 UD |
| B.4 providers, pi, usage | pi lane | 14 | 35 | the extension port outside the markers (DL-4012); `adapter.ts` ×5 with two fights outside them (DL-4013, DL-4014); `driver.ts` (DL-4015); usage converges with three Loom jobs kept |
| B.5 server platform | platform lane | 23 | 37 | `Sqlite.ts`'s migration gate inside upstream's new block; the foreign-home guard into `saveIndexRefresh`; upstream's batched ref deletion; keybindings on renamed fields; 14 test paths, 7 gone with #727 |
| B.6 web chat | web lane | 12 | 24 | the `!` menu as a wrapper; thread mentions and the preview gate on their own atoms; the question card back to radios; nine unmarked edits |
| B.7 web panels | web lane | 13 | 20 | the Diff comment box onto upstream's store; `terminal-links.ts` moved to a package; the narrow Diff header kept; the storage version stays 18 |
| B.8 web sidebar, routes | web lane | 12 | 32 | `Sidebar.tsx` ×10 (eight from upstream's inline recent searches); row status into upstream's shared helper; Goal ▸, copied links and the Move refusal each compile if dropped |
| B.9 contracts, shared, client-runtime | platform lane | 10 | 7 | `shell.ts` is a whole-file move: five edits in `environmentShells.ts`; two contract unions; 4 UD tests dropped |
| B.10 mobile | platform lane | 9 | 35 | the status wrappers onto upstream's names; six compile breaks outside the markers; about 25 old "v2" names in Loom lines |

### 3.2 Silently merged overlap (Gate 2's input)

240 files that both sides changed merged without a marker; 237 carry a line
mentioning `loom`, 1,216 in total, all present, and every non-blank line Loom
added to them is present. Appendix C lists every file with its risk mark,
reviewer and reading order, the silent breaks, the lost-declaration table, the
known breaks and expected type errors each reviewer is told up front, and the
two Gate 2 groups: **2s** (server, packages other than client-runtime, config
and docs: 119 files, 580 `loom` lines, 35 marked high risk) and **2c**
(clients: 121 files, 636 lines, 2 marked defect and 31 high risk). Pull 19
was 128 / 105 and two reviewers were enough. This week has 729 `perf`
commits; in 30 of the 240 files one of them changed the function holding a
Loom hunk, and Appendix C ranks those first. Beyond Appendix C's read-first
lists, Gate 2 reads: `ContextHandoffService.ts` (DL-4043);
`runtimeLayer.ts` around the session composer (§6, "Loom's session composer
at the production root"); `PendingUserInputCard.tsx` on the phone (DL-4027);
`FilePreviewPanel.tsx`'s six upstream lines beside Loom's MDX branch; the new
`DelegateLaunches.ts` throttle, which now governs Loom's workstream children
after a usage limit (§6, "Upstream's throttle on delegated launches now
governs Loom's children").
