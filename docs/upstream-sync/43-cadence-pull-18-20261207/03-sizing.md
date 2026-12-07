## 3. Surface sizing, by zone (measured in S0)

Measured on `1ccf5ef2b5` (`origin/main`) against `4cf5a21959`, merge-base
`46f558a487`, in the trial worktree with pull 9's tools (`classify.py`,
`automerged.py`, `dangling.py`, `zones.py`) and this runbook's
[`tools/`](tools/). Captures: `.artifacts/pull18-measure/` (gitignored;
Appendix A). The orchestrator's numbers (2,018 / 174 / 365 / 1,380) are
confirmed; where its premises did not hold, the section that uses them says so
(the Effect MCP patch is upstream's, §6.10; the database is 5.88 GB and 133
rewrites nothing on it, §5.5; the tool grep was right, §4.1; #49470 has no
server side, §6.16; the APK never reuses a native build, §6.9).

| Item | Value | Note |
| --- | ---: | --- |
| Upstream commits since base | 2,018 | all first-parent; 1,831 `fix` (web 763, server 419, shared 150, mobile 116, client-runtime 82), 85 `perf` (server 56), 50 `feat`, 29 `test`, 15 `chore`, 5 `docs` |
| Upstream files changed (without `.repos/`) | 6,599 | 1,641 added, 481 deleted, 4,450 modified, 27 renamed; +877,434/−626,832 |
| What the diff is made of | | translation catalogues +359.8k/−165.4k (the General Translation v12 move, #46460, rewrote every catalogue); tests +135.0k/−388.8k (#49319 deleted about 21,000 tests); source +326.5k/−58.3k, of which 146.3k is the new trial phone app `apps/mobile-nitro` (#49141); vendored third-party source in `apps/mobile` 31.5k (libghostty-vt); config, CI and assets 11.2k; generated 7.7k; lockfile 4.8k; docs and skills +0.8k/−0.3k |
| Source added by app | | web 45.2k; server 44.2k; packages 37.0k (client-runtime 21.6k, shared 6.7k, contracts 3.3k); mobile 23.2k; mobile-nitro 146.3k; desktop 1.7k |
| Biggest upstream commits (files outside `.repos/`) | | #49319 21k tests deleted (2,491), #49141 mobile-nitro (1,197), #46460 GT v12 (1,170), #46363 Grok SDK (175), #35910 read aloud (148), #49354 pinned environments (95), #47914 iOS terminal (94), #47948 MCP servers in Settings (92), #45877 tool call details (85), #47767 Effect 4.2.0 (78), #47234 move threads between projects (69) |
| Loom PRs since pull 17 merged | 9 (#640, #642, #644 to #650) | 146 files, +14,341/−805 (§6.23) |
| Both sides changed | 397 | 174 conflicted + 223 merged silently |
| Conflicted paths | 174 (167 UU or AA, 7 UD) | UD: seven test files Loom edited and #49319 deleted (§6.1) |
| Conflict hunks | 365 | 261 `c`, 99 `o`, 4 `B`, 1 `A`; 41 are `pnpm-lock.yaml`; 89 of the 99 `o` hunks are in tests; 139 non-lockfile hunks have a side of 20 lines or more (38 of them in source files) |
| Of the conflicted paths, tests | 77 paths, 122 hunks, 326 `loom:` lines | source: 96 paths, 202 hunks, 1,054 `loom:` lines |
| `loom:` lines in conflicted files | 1,380 | |
| Edits outside any marker that S1 makes | about 45 | §7.3 |
| Silently merged files | 223 | 221 with a `loom` line; 1,194 `loom` lines merged = 1,194 at `HEAD`; all 7,111 non-blank Loom-added lines present |
| Silent breaks (merged text that does not compile or calls a removed name) | 7, plus 2 outside the 223 | Appendix C, §6.24 |
| Silent losses that compile | at least 6 | the shell flag and fields (§6.4), the search project chip (§6.5), the web sidebar's two rules and the phone's attention labels (§6.6), pi's idle release (§6.3); each a Gate 1 read with its fix in a zone file |
| "Lost" Loom-side declarations | 26 files, all upstream's own names | one live Loom importer: `MISSING_FILE_ACCESS_MESSAGE` (§6.24) |
| Loom-only files with a broken import | 30 specifiers | Appendix D: the real ones are `decodeServiceState`, `storageCleanupActivityAt`, `revisionedQuery` (2), `threadActivity`, the sidebar status renames (3) |
| Loom dependencies the merge drops silently | 0 | all 190 Loom-added manifest lines present |
| New lint findings on Loom code | 0 by rule reading | no new rule; two widened rules hit no Loom code (§6.10) |
| New upstream agent tools | 0 | §4 |
| New upstream migrations | 13 (121 to 133) | about 2 to 3 s on the cockpit's database; one meets a fork migration on fresh databases only (§5.5, §6.2) |
| Cockpit database | 5.88 GB plus 44 MB WAL | ledgers 120 / 1073 on 7 Dec |

### 3.1 Conflicted paths by zone

Appendix B's index carries the table (paths, tests, hunks, `o` hunks, sides
of 20 lines or more, `loom:` lines, UD per zone) and the per-path hunk shapes.
In short:

| Zone | S1 session | Paths | Hunks | Character |
| --- | --- | ---: | ---: | --- |
| B.1 config | lead, opening | 7 | 49 | lockfile 41 (take upstream's); `apps/web/vite.config.ts` (Loom's Vitest guard Superseded by upstream's `mode !== "test"`); manifests unions |
| B.2 docs | lead, closing | 3 | 6 | `AGENTS.md` is `HEAD` plus one fact; `README.md` is `HEAD` |
| B.3 server core | server lane | 24 | 45 | the shell stream's re-applications (§6.4); `ws.ts`; `terminal/Manager.ts`'s no-viewer gate onto upstream's latch; 14 tests, three kept |
| B.4 providers, pi, usage | server lane | 17 | 42 | `managedProvider.ts` hunks 4 and 5 onto #39361; `cliproxyApi.ts` hunk 3 keeps #46617's no-redirect line; `UsageLimitSources.ts` hunk 2 must not bring back `keepLastGoodReadings`; 12 tests, six kept |
| B.5 VCS, projects, dev | server lane | 15 | 27 | `dev-runner.ts` and `127.0.0.1`; `ProjectSetupScriptRunner.ts` keeps `commandWritten`; `AssetAccess.ts` re-applies `mutable: false`; 8 tests, four kept |
| B.6 web chat | web lane | 30 | 43 | six hunks that compile while dropping a Loom behaviour (§6.15); `reviewCommentContext.ts`'s 196/0 kept |
| B.7 web panels | web lane | 16 | 52 | `rightPanelStore.ts` ×11 onto preview tabs, version 18; `DiffPanel.tsx` ×9 (#48480's retained preview); `FilePreviewPanel.tsx` ×10 |
| B.8 web sidebar, settings | web lane | 17 | 29 | `Sidebar.tsx` ×9 onto #48707 and #47191, edits A to D outside the hunks |
| B.9 contracts, shared, client-runtime | phone and packages lane | 25 | 30 | `shell.ts` hunk 2 (`loom: true` in `omission`); the two exhaustive shell lists; the search chip's scope field |
| B.10 mobile, desktop | phone and packages lane | 20 | 42 | the phone search split, the attention wrappers, `ThreadNavigationSidebar.tsx` ×7, `CommandPalette.tsx` ×6 |

### 3.2 Silently merged overlap (Gate 2's input)

223 files that both sides changed merged without a marker; 221 carry a line
mentioning `loom`, 1,194 in total, all present, and every non-blank line Loom
added to them is present. Appendix C lists every file by zone, the silent
breaks, the 26 lost-declaration entries, the 25 files most likely to be wrong
in meaning, the 11 touched by this week's Loom PRs, the Loom test cases in
files #49319 cut, and the two Gate 2 groups (2s server, packages, config and
docs: 111 files, 695 `loom` lines; 2c clients: 112 files, 499). Beyond
Appendix C's read-first lists, Gate 2 reads: `ProviderSessionManager.ts`'s
gateway lines beside Loom's #633 panel-wake lines (§4); the pi sender-note skip
in `ProviderTurnStartService.ts` and `ProviderTurnControlService.ts` (§8.2);
`ThreadSettlementService.ts` for the snooze order (§6.14); `server.ts`'s two
layer pipes at Effect's 20-step limit (§6.23).
