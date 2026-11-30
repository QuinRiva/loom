## 3. Surface sizing, by zone (measured in S0)

Measured on `6e259b0826` (`origin/main`) against `46f558a487`, merge-base
`a09738fb43`, in the trial worktree with pull 9's tools (`classify.py`,
`automerged.py`, `dangling.py`, `zones.py`) and this runbook's
[`tools/`](tools/). Captures: `.artifacts/pull17-measure/` (gitignored;
Appendix A). The orchestrator's numbers (2,067 / 108 / 228 / 1,132) are
confirmed; where its premises did not hold, the section that uses them says
so (layout commands do not stall agents' worktrees, §6.2; workflows' "mail
sender" is a signal buffer, not email, §4.4).

| Item | Value | Note |
| --- | ---: | --- |
| Upstream commits since base | 2,067 | all first-parent; 1,883 `fix` (web 623, server 561, shared 164, mobile 124, client-runtime 114), 88 `feat` (web 27, server 12, scripts 12, mobile 10), 43 `perf` (server 24), 25 `test`, 13 `chore`, 6 `docs`, 4 `ci`, 3 `refactor`, 1 `revert` (#45685 undoes #44642, Claude-only, net zero) |
| Upstream files changed (without `.repos/`) | 3,288 | 593 added, 65 deleted, 17 renamed, 2,613 modified; +302,331/−57,011 |
| Of the +302k | | source 134.9k (of which about 20k is benchmark and scenario scripts under `scripts/metrics` and `scripts/scenarios` that never ship); tests 117.6k; translation catalogues 32.0k (19k one new Polish catalogue); config, CI and assets 7.5k; docs and skills prose +4.3k/−15.6k (upstream pruned its internal docs); lockfile 2.4k; generated 2.3k; recorded fixtures 1.4k |
| Source and tests by app | | server 38k / 58k; web 38k / 28k; packages 23k / 21k (client-runtime 5.8k source, shared 4.8k, Jira 1.6k); mobile 12k / 4k; desktop 3k / 3.5k |
| Biggest upstream commits (app files) | | #42671 one shared tooltip (149), #41330 docs prune (101), #38882 durable workflows (90), #44775 continue on another machine (81), #38884 workflows on web and mobile (77), #42386 layout command approvals (71), #43840 mobile fonts (70), #44713 machine load warnings (67) |
| Loom PRs since pull 16 landed | 15 (#614 to #629) | 172 files, +13,826/−1,999 (§6.19) |
| Both sides changed | 337 | 108 conflicted + 229 merged silently |
| Conflicted paths | 108 (105 UU, 3 UD) | UD: `docs/internals/glossary.md`, `docs/operations/development.md`, `docs/operations/observability.md`, deleted upstream by #41330 and modified by Loom (§6.9) |
| Conflict hunks | 228 | 214 `c`, 10 `o`, 2 `B`, 2 `A`; 13 are `pnpm-lock.yaml`; about 101 need a read of both sides; 53 non-lockfile hunks have a side of 20 lines or more |
| `loom:` lines in conflicted files | 1,132 | |
| Edits outside any marker that S1 makes | about 25 | §7.3 |
| Silently merged files | 229 | 227 with a `loom` line; 1,162 `loom` lines merged = 1,162 at `HEAD`; all 7,861 non-blank Loom-added lines present |
| Silently merged files that do not compile or call a removed name | 4 | `AndroidWorkspaceSidebar.android.tsx`, `client-runtime/modelSearch.ts`, `VcsStatusBroadcaster.test.ts`, and the `readLocalStatusRefSnapshot` line outside the markers in `VcsStatusBroadcaster.ts` (Appendix C, §7.3) |
| "Lost" Loom-side exports | 3 files / 6 names, all false | every one is upstream's own name, removed or renamed by upstream; one live caller, on Loom's side of `MessagesTimeline.tsx` hunk 2 (Appendix D) |
| Loom-only files with a broken import | 2 real | `THREAD_LIST_V2_MONO_FONT` in two mobile files; 17 more are code inside an eval fixture's strings |
| Loom dependencies the merge drops silently | 0 | (pull 16: 2) |
| New lint findings on Loom code; files to reformat | 0; 2 | measured with the target's oxlint 1.94 and oxfmt 0.79 (§5.2) |
| New upstream agent tools | 5 | all withheld by construction or by one line in `families.ts` (§4) |
| New upstream migrations | 12 (109 to 120) | under a second on the cockpit's database; none touches a Loom object (§5.5) |
| Cockpit database | 5.47 GB plus WAL | ledgers 108 / 1072 on 30 Nov |

### 3.1 Conflicted paths by zone

Appendix B's index carries the table (paths, hunks, both-sides reads, sides
of 20 lines or more, `loom:` lines per zone) and the per-path hunk shapes.
In short:

| Zone | S1 session | Paths | Hunks | Both sides | Character |
| --- | --- | ---: | ---: | ---: | --- |
| B.1 config, toolchain | lead, opening | 10 | 26 | 3 | lockfile 13 (take upstream's); `apps/web/vite.config.ts` ×3 (an upstream deletion, a deleted export, an input-shape merge); the rest one-line unions |
| B.2 docs, `AGENTS.md` | lead, closing | 15 | 23 | 12 | `AGENTS.md` is `HEAD` plus five paths; three UD docs re-homed; user docs onto #43206's shape |
| B.3 server core | server lane | 16 | 24 | 9 | `CheckpointService.ts` (a silent P3-17 break), `cli/config.ts` (an edit outside its marker), settlement unions, `ProviderSessionManager.ts` idle override |
| B.4 providers, pi, usage | server lane | 15 | 41 | 15 | `cliproxyApi.test.ts` 15 hunks of one repeated edit; `cliproxyApi.ts` hunk 3 Rule D; three silent edits (listing block, `enabledSource`, `idle`) |
| B.5 VCS, projects, dev | server lane | 11 | 21 | 10 | `GitVcsDriverCore.ts` 205/326 union; `VcsStatusBroadcaster.ts` duplicate declaration and a rename outside the markers; `migrate-dev-db.ts` mis-paired headers |
| B.6 web chat | client lane | 13 | 21 | 11 | five hunks whose Loom side no longer compiles; `OpenInPicker.tsx`'s list moved to `editorIcons.ts`; `modelSearch.ts` superseded |
| B.7 web panels | client lane | 9 | 27 | 15 | `FilePreviewPanel.tsx` ×10 (hunk 10's silent scroll break), four edits outside hunks, #607 items 1 and 2 |
| B.8 web sidebar | client lane | 8 | 28 | 21 | `SidebarThreadRow.tsx` ×13 onto the customisable row, plus six edits outside the hunks; `CommandPaletteThreadItems.tsx` whole-file Rule D |
| B.9 client, mobile | client lane | 11 | 17 | 5 | `thread-list-v2-items.tsx` hunk 2 (150/3) onto the configurable row; two `o` hunks that are moves; three compile fixes in unmarked files |

### 3.2 Silently merged overlap (Gate 2's input)

229 files that both sides changed merged without a marker; 227 carry a line
mentioning `loom`, 1,162 in total, all present. 264 of Loom's 965 hunks in
these files sit within 15 lines of an upstream hunk, in 126 files. Appendix C
lists every file by zone, the silent breaks, the 25 most likely to be wrong
in meaning, and the four Gate 2 groups (about 57 files and 290 `loom` lines
each; a two-reviewer split is also given). Beyond Appendix C's read-first
lists, Gate 2 reads: `loom/review/ReviewSnapshotService.ts` against #41362
(§6.15); where Loom's HTTP routes mount against #41747's body limit (§6.20);
the pi sender-note skip in `ProviderTurnStartService.ts` and
`ProviderTurnControlService.ts` (§8.2); `packages/shared/src/keybindings.ts`
for the terminal-cycling overlap (§6.20).
