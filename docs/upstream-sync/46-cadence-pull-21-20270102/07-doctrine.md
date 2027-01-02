## 7. Resolution doctrine

Doctrine §4.3 (`05-strategy.md`): where upstream now expresses the same
functionality, upstream's mechanism is the baseline and Loom's variant is
deleted. Otherwise upstream wins verbatim and Loom's seam is re-applied behind
`// loom:`. The per-hunk application is in the Appendix B zone files; this
section holds what every S1 session and the Gate 1 reviewer read first.

**This week the work that decides whether Loom loses something is outside the
conflict markers, and it has a new kind.** Earlier pulls lost behaviour where
upstream *moved* code to another file. This week upstream's speed work also
**narrowed what feeds a Loom line without touching the line**: a query that
now selects fewer fields, a write that now happens before the commit, a list
that lost the entries a Loom check walks, a prop no longer passed down. The
Loom line still compiles and gets less to work with. The zone files found
about forty such places and wrote each as an "Unmarked files" entry with a
proof; 121 edits outside markers in all, besides Appendix D's (§7.3).

### 7.1 The rules, as they apply this pull

`tools/hunks.py` counts 436 hunks in 211 paths: 372 `c` (both sides have
content), 52 `o` (upstream's side empty), 10 `B` (Loom's side empty), 2 `A`.
36 are `pnpm-lock.yaml`. Two paths are UD (Loom edited, upstream deleted):
`packages/contracts/src/index.ts` and
`apps/web/src/components/settings/ProviderInstanceCard.tsx`.

- **The kind of a hunk is not its rule, and a hunk's file is often not where
  its code lives now.** Before keeping or dropping any line of an `o`, `A` or
  `B` hunk, grep upstream's tree (`git grep -n '<line>' acf6a7af00 -- apps
  packages`) for each non-`loom` code line: a line upstream deleted is
  dropped; one it moved gets Loom's change at its new home. Appendix D's D.5
  is the index of this week's moves. The largest: the phone's thread-list
  code (Loom's side of `apps/mobile/src/features/threads/threadList.ts`
  @323, 688 lines against none) now lives in
  `packages/client-runtime/src/state/threadListLayout.ts`, shared with
  upstream's second phone app. That file stays upstream's whole; Loom's rules
  are kept on the phone's side, as a wrapper in `threadList.ts`, an import in
  `useThreadList.ts` that has no marker, and the flag in the row (DL-4710,
  B.10).
- **For every Loom line outside a marker in a file you resolve, ask what feeds
  it.** Find the query, parameter, prop or list the line reads, and compare it
  at the base and the target (`git diff a2c6aa2394 acf6a7af00 -- <the file
  that builds it>`). B.3's five cases are the model: Loom's tables written
  before the command commits (#69647), the settlement sweep dropping the field
  that says a root was opened (#60811), the start-of-run snapshot skipped when
  one is inherited (#69638), a fork's source read empty (#63958), a steer
  joined into the first prompt without its author label (#62428).
- **Most one-line conflicts at the top of a file are the contracts barrel**
  (#64051). The resolution is upstream's import lines, with each name Loom
  added imported from the module that declares it; B.9 has the table "Where
  each Loom contract name lives". Loom's own contract modules are the subpaths
  `@t3tools/contracts/<file without .ts>` (`orchestrationV2.loom`, `rpc.loom`,
  `loomLink.loom`, `composerContext.loom`, `contextUsage.loom`, `plan`,
  `settings.loom`). **A lane fixes the imports of the files it resolves; it
  does not touch Loom-only files' barrel imports**, which the lead's rewriter
  handles at the close (Appendix D).
- **Write Effect imports in the namespace form** in anything you write:
  `import * as SqlClient from "effect/sql/SqlClient"`, never `import {
  SqlClient } from "effect/sql"` (#64050 made it a lint error).
- **Rule U** (union): two unrelated edits on the same lines; both, Loom's
  lines marked `// loom: <why>`. Order matters where the zone row says so:
  `ScheduledTaskService.ts`'s seven hunks put two columns at one place, and a
  different order in two of them stores each value in the other's column
  (B.5).
- **Rule D** (re-apply on upstream's shape): take upstream's side, re-apply
  Loom's delta for the region from `git diff
  a2c6aa2394b46c8830c8734fe9123af3617a30bf origin/main -- <file>` where the
  code now sits, then confirm per file that every `loom`-bearing line of
  `origin/main`'s version is present in the resolved file or named in a DL
  row.
- **Rule E** (rename): Loom's line written with upstream's new names.
- **Superseded:** upstream now does what a Loom hunk did; Loom's variant is
  deleted with a DL row saying what Carl would notice, which must be nothing.
  This pull: Loom's exports of the terminal path patterns (DL-4553), the
  sub-thread watch-ending parameter (DL-4554), `ThreadStatusLabel`'s export
  (B.8), upstream's load-error line in `ThreadNow.tsx` (DL-4655), one browser
  test case upstream's own reading-position memory now satisfies (DL-4683),
  and pull 20's correction to the package test command (DL-4557).
- **Convergence is merge work only where Carl sees no change.** Carl's
  DL-3816 is a lean, not a standing ruling: "Should we just make them
  consistent - a number of differences like this are just me developing a
  semantically similar concept prior to upstream developing it, and having
  slight different approaches". A convergence that changes what he sees or
  removes a behaviour is a `follow-ups.md` row or a row in §8.1, not merge
  work. **Before choosing between options for a Loom hunk in an upstream
  file, ask whether a change in a Loom-only file would remove the carry.**
  This week's cases: the `!` thread menu as web-only wrappers (DL-4650), the
  Markdown preview's links in one new Loom file (DL-4652), the tab strip's dot
  in Loom's own `ThreadTabsStrip.tsx` (B.8).
- **Perf-driven narrowing is not put back.** Where upstream narrowed a
  subscription, split a component or trimmed a query for speed, Loom's line
  reads what it needs another way (its own atom, a wider read only for Loom's
  rows, one more field in the narrowed select). Restoring the wide read
  compiles and silently undoes upstream's fix.
- **Captains stay off and are taken as shipped** (DL-4512). Upstream's new
  "captains" feature has code on upstream's side of 24 hunks in 18 files.
  Take it, keep Loom's lines beside it, wire nothing to it. Where both
  features exempt their own child threads from the same rule (a sub-thread
  may not watch a pull request), **both tests are kept together** (DL-4511:
  `ProviderSessionManager.ts`, `PullRequestWatchService.ts`,
  `Orchestrator.ts`).
- **Rule T** (tests), sparing, as pull 20 wrote it. Carl, DL-3817: "I never
  *intentionally* wrote those test files - so we should consider whether those
  test files are actually valuable."
  1. A Loom line that only makes an upstream case build or pass on Loom goes with that case: if upstream deleted the case, drop the line; if upstream rewrote it, re-add the line once, on upstream's new harness.
  2. Never `Layer.mock`, `vi.mock` or a `Proxy` in an upstream test file (upstream's mock ban). A stand-in is a real Loom layer where one exists cheaply, else `Layer.succeed(Tag, { …at most two members… } as never)`.
  3. A Loom test case in a block upstream deletes or thins is kept only if it is the only test of a Loom behaviour **and** clears the keep bar in `docs/internals/15_testing.md` ("What to test"). Otherwise it goes and nothing replaces it.
  4. A kept case stays in place while its upstream file survives; it moves to a Loom-only `*.loom.test.ts` only when its upstream file is gone or upstream's file is taken whole (this pull: `composer-logic.loom.test.ts`, DL-4656).
  5. Every drop of the only test of a Loom behaviour is named in a DL row with what still checks it. A test an earlier runbook names may be gone on purpose: do not restore it.
  6. A proof that the merge kept a Loom behaviour need not be a permanent test: the scripted proofs are that.
  PR #727 (the cut of Loom's own tests) has not landed and will not before the ship (§2.4); the zone files carry no clauses for it.
- **Rule C** (React Compiler): no `useMemo` or `useCallback` added to a web
  file.
- **Rule I18N:** a Loom string inside an upstream component takes its
  neighbours' current form; Loom-only files stay English and excluded. The 22
  translation catalogues each conflict on the same three lines (Loom's "Waiting
  for an earlier call" beside two lines upstream deleted): B.8's script keeps
  Loom's line in all of them, web and phone.
- **Keybindings.** Carl, DL-3786: "I'm really not attached to loom's keybinds
  … we should just accept upstream keybind changes." Upstream's are taken;
  pull 20's ordering fix (DL-4020) still applies, with one new upstream line
  (DL-4617).
- **Model-read text:** upstream's prose is taken as written in upstream's
  files, Loom's left as it is, and `AGENTS.md` stays Loom's (B.2). **A
  sentence that tells a pi agent to call a tool Loom withholds loses that
  instruction and keeps its fact**: three new injected notes this week
  (DL-4513, DL-4551, DL-4552; §4.4 has the replacement text). They sit in
  files with no marker.
- **The foreign-home guard goes on every new upstream function that writes
  with Git.** Loom refuses to let Git touch a working directory that belongs
  to another Loom home. Four new writers this week skip it, none in a
  conflict: `markCheckpointScope` and `saveIndex` (`CheckpointStore.ts`,
  DL-4550), `removeKeepingHead` (`GitVcsDriverCore.ts`, DL-4612),
  `undoStoppedRemoval` (`worktreeRemoval.ts`, DL-4613).

### 7.2 How S1 works on one uncommitted merge

S1 is one merge and one merge commit, resolved by a lead (opening and
closing) and five lane coders on disjoint files, three working at a time
(§2.1). The merge stays uncommitted while the lanes work. **S1 runs nothing
heavy except the lead's install**: no check, no test, no build on the
half-merged tree.

**Who writes to git.** Only the lead runs a git command that writes the index,
the tree or refs. Nobody runs `git stash`, `git merge --abort`, `git reset` or
a branch switch in this worktree while the merge is open. Whoever writes the
rulings document for Carl runs no git write while the merge is open, and the
closing lead does not stage that document's directory under `recaps/` (§1).

**The lead opens** with B.1's fifteen ordered steps ("The S1 lead's opening,
in order"), then starts the packages, core and chat lanes, and starts the
server and sidebar lanes as the first two hand back.

**A lane coder:**

- edits only the conflicted paths of its zones (Appendix B), the entries of
  its zone files' "Unmarked files" sections, and the rows of Appendix D's D.2
  that name its lane. Anything else it finds broken goes in its hand-back;
- **never runs a git command that writes the index or the tree.** Reading is
  free: `git show :1:<path>` (base), `:2:` (Loom), `:3:` (upstream). To take
  a side whole: `git show :3:<path> > <path>`, or `python3
  docs/upstream-sync/pull7-tools/sideresolve.py theirs <path>` (or `ours`).
  A UD path is resolved by writing its Loom lines at their new home and
  leaving the file for the lead's `git rm`;
- never edits `pnpm-lock.yaml` or a manifest, and **never runs anything
  heavy** (§13): no `vp` command but `vp fmt <the files it touched>`;
- resolves each file from its zone rows, **then** compares its result with
  the scratch resolution S0's research thread made for that zone
  (`.artifacts/pull21-measure/resolved/<key>/`, gitignored: `core`,
  `servplat`, `pi`, `webchat`, `panelspkgs`, `sidebar`, `mobiledocs`,
  `deploy`; each holds its resolved files and the script that made them).
  Those copies were made by script from the same rows to test them. S0
  overlaid all eight on a copy of the trial, ran the two rewriters, and ran
  every check there: no marker left in any of the 211 paths, all 365 proofs
  `ok`, Appendix E's script at 216 of 217 (the one is `UPSTREAM_BASE`, which
  S3 advances), no undeclared name (`.artifacts/pull21-measure/assembled/`;
  Appendix A has the command). So the rows of the eleven zone files are
  consistent with each other. They were never type-checked, formatted or
  run. **The zone row decides.** A difference the coder
  cannot explain is a DL row and a line in the hand-back, which Gate 1 reads.
  The scratch copies are a check on the coder's work, not a source to copy
  from: a file copied without reading its rows carries whatever the research
  thread got wrong straight into the merge;
- when its files are done: no marker left; `$R/tools/proofs.sh <its zone
  files>` prints no `BAD` line; `vp fmt <files>`;
- writes its decision-log rows to `.artifacts/pull21-s1/dl-<lane>.md` in its
  own range (packages DL-4750 to DL-4769, core DL-4770 to DL-4789, chat
  DL-4790 to DL-4809, server DL-4810 to DL-4829, sidebar DL-4830 to DL-4849);
  never into `decision-log.md`;
- hands back: the conflicted files resolved; new files created; unmarked
  files edited; the UD paths for the lead's `git rm`; Rule T keeps and drops;
  its differences from the scratch copy; its DL rows; what it leaves for the
  integration tracks.

**Order inside each lane.** Packages: B.9's contracts first (the other lanes'
import rows name its modules), then the rest of B.9, then B.10 with the
thread-list wrappers (its edit E2 has no marker). Core: `Orchestrator.ts`,
`ProjectionStore.ts` and `ProviderSessionManager.ts` while fresh, then B.3's
unmarked edits U1 to U22 in order, then the mechanical files. Chat: B.6's
composer and Markdown edits, then B.7. Server: B.5's `Sqlite.ts` and the
Git guards first, then B.4, then B.3's tests. Sidebar: the provider pages,
then `Sidebar.tsx` and the search results, then the rest and the catalogues.

**If a lane runs short of context** it hands back what is done and names what
is not; the lead starts a second thread on the remaining zone file (chat: B.7;
server: B.4 or B.3's tests; packages: B.10). The count of working lanes stays
at three. **The fallback for a lane that cannot finish** is the reverse
order for the files it has left: copy the scratch file in, then read every
hunk of it against its row and both sides (`git show :2:` and `:3:`), and
say in the hand-back which files were done that way. Gate 1 reads those
files whole.

**The lead closes** after the last lane hands back, in this order: B.2;
Appendix D's D.2 proofs (its four rows that no zone file lists are the
lanes', and the lead confirms them) and D.3's block; **the two rewriters** (`node
$R/tools/contractsbarrel.mjs . --write`, then `node $R/tools/effectbarrels.mjs
. --write`, with D.1's proof greps; they run only now because they touch
about 590 files, some of which lanes were editing); `vp fmt` on what they
changed; `git rm` and `git mv` per Appendix D; `tools/proofs.sh` over every
zone file, Appendix E's script, `tools/names.cjs`; the stage (everything but
the rulings directory); the lanes' DL rows appended to `decision-log.md`; one
merge commit, `--no-verify`; the document linter; the first measured pass
(§13); the trial worktree removed.

### 7.3 Cross-lane contracts and unmarked edits

**Unmarked edits, by owner.** Each is written out in the named file with the
trial line, the exact edit and its proof. The zone file is the authority;
this table is the count and the pointer.

| Owner | Where they are listed | Count | The ones that compile when forgotten |
| --- | --- | ---: | --- |
| S1 lead, opening | B.1 "Unmarked files" | 4 | `vite.package.config.ts` must load Loom's `agentEnv.loom.ts`, or tests run from an agent's shell sign commits as the agent (DL-4534) |
| S1 packages lane | B.9 "Unmarked files" (9 places in 5 files); B.10 "Unmarked files" | B.9: 9; B.10: 7 | "Sign in required" moved to a new function in `connection/driver.ts` (DL-4670); a goal edit saved during the phone's fast start (DL-4671); the fast start's saved rows read without a schema, which crashes a workstream screen opened just after launch (DL-4672); the import in `useThreadList.ts` without which flagged threads that are still running move to Working (B.10 E2, DL-4710); search lead order on the phone (DL-4691, B.10 E5 and E6) |
| S1 core lane | B.3 "Unmarked files", U1 to U22 | 22 | U1 to U5, U7, U11, U12 (the README's row names them); U8, U19 to U22 are the injected notes |
| S1 chat lane | B.6 "Unmarked files" (18); B.7 "Unmarked files" (13 places in 5 files) | 31 | the `!` menu's continuation (DL-4650); links in a rendered Markdown file (DL-4652); bare file names (DL-4653); typing in a changed file's comparison lost on save (DL-4681, `FileChangeView.tsx`); `.mdx` files from the pop-up's own file tree (DL-4682) |
| S1 server lane | B.4 "Unmarked files" (7); B.5 "Unmarked files" (19, in 13 files) | 26 | the four Git writers' guards; the live-home refusal in `serverCommand.ts` (DL-4611); the three Git-status faults (DL-4614 to DL-4616); the 8 MB plan limit (DL-4618); the file-chip lookup keeping the index alive (DL-4619); the terminal tab's running command (DL-4620); pi's spend counted once (DL-4631) and `managedProvider.ts`'s third argument (DL-4636) |
| S1 sidebar lane | B.8 "Unmarked files" (14, in 11 files) | 14 | Loom's archived-thread and sub-thread rows drawn in upstream's new `sidebar/SidebarSearchResults.tsx` (B.8's SB-2); the provider page's switch and bulk buttons; search lead order (DL-4691) |
| S1 lead, closing | B.2 "Unmarked files" (8); Appendix D's D.1 (the rewriters) and D.7 (the closing checklist) | 8 | upstream's "Dev state" section, merged silently into `00_development.md` and wrong for Loom (DL-4719) |
| The lanes, from Appendix D alone | D.2's four rows that no zone file lists | 4 | **`LoomLinkClient.ts` (server lane): the server does not start without it** (D.2a); `WorkstreamLivenessSweep.ts` (core lane); `OpenQuestionsRail.tsx` and `threadMention.ts` (chat lane). The closing lead confirms all four with D.2's proofs before the rewriters run |
| Integration tracks | each zone file's "Left for the integration session" | n/a | nothing silent is left to them by design |

**Cross-lane contracts.** A lane may rely on these without reading the other
lane's zone file; the lane named on the left must deliver them.

| Delivered by | Relied on by | Contract |
| --- | --- | --- |
| lead, opening | every lane | `packages/contracts/package.json` exports the seven Loom subpaths and keeps a root only as `src/slackBridge.loom.ts` (DL-4535, DL-4536). `packages/client-runtime/package.json` exports `./composer-editor/trigger-continuation` (upstream's) and keeps `./reference-links` and `./state/loom/*`. `provider-copilot` stays a dependency of `apps/server` |
| packages (B.9) | every lane | the names in B.9's table "Where each Loom contract name lives": among them the three `Project…Error` classes and `maxBytes` on both read inputs (`project.ts`), Loom's wider `OrchestrationThreadSearchSource`, `matchedThreadId` and `matchedThreadTitle` (`threadSearch.ts`), `PI_DEFAULT_MODEL` (`model.ts`), the four `UsageLimitSourceLogin…` types, `TAB_JUMP_KEYBINDING_COMMANDS`, `createdFrom` beside `promptAuthorThreadId` (`scheduledTask.ts`). `settings.ts` takes upstream's seven new settings at upstream's defaults, drops the three upstream dropped, and its "disabled by default" list gains `githubCopilot` and never `pi` (DL-4521, DL-84) |
| packages (B.9) | chat | `packages/terminal-ghostty/src/links.ts` is upstream's whole file, so `chatPathScan.ts` must use `extractTerminalLinks` in the same merge, dropping overlapping matches and cutting `#fragment` from the name (DL-4553, DL-4654) |
| packages (B.9, B.10) | chat, sidebar | `homeShellRow.ts` stores Loom's `workstream` field whole (DL-4672); the phone's list rules stay in the phone's own files and `threadListLayout.ts` has no Loom line (DL-4710) |
| core (B.3) | server | `Orchestrator.ts` @6359 makes the same exemption as `PullRequestWatchService.ts` @171 and `ProviderSessionManager.ts` l.1037: a thread with a workstream row, or whose parent is a captain, may watch its own pull request (DL-4511). `ScheduledTaskUpsertWithAuthor` stays exported from `ScheduledTaskService.ts` |
| core (B.3) | server (pi) | `ProviderTurnStartService.ts` keeps sending `inlineContextLength` as the length of what precedes the user's text, and adds nothing in front; pi's adapter corrects it for Loom's label and notes (DL-4630). `ProviderRuntimeRecoveryService.ts` @1123 keeps both sides, and pi's adapter keeps both lines at its "compacting" rejection (Loom's stash write and upstream's `pending` status): together they stop a steer being delivered twice after a restart (DL-4602) |
| core (B.3) | server (B.5), chat | `ContextHandoffService.ts` keeps `sourceThreadId` as a Loom field and `Orchestrator.ts` passes it for a side chat (DL-4597, the same edit as DL-4621) |
| server (B.4) | sidebar | for Loom's bundled pi the server reports no update it can run and no command, so the rebuilt provider page offers no update or uninstall (B.8 relies on it; no Loom edit in the page) |
| server (B.5) | packages, chat | `WorkspaceFileSystem.ts` honours `maxBytes` with upstream's new `encoding` (DL-4618) |
| chat (B.6, B.7) | sidebar, packages | `rightPanelStore.ts` keeps `snapshotRightPanel`, `restoreRightPanel`, `followDocumentToAuthor` and `openFileAbsolute`; its storage version stays 18 and `diffPanelStore.ts`'s stays 5. `FilePreviewPanel.tsx` @1857 passes upstream's pieces inside Loom's frame and nothing more |
| sidebar (B.8) | packages (B.10) | the catalogue script in B.8 is the one script for all 22 catalogues |
| every lane | lead, closing | no step is added to the three provide chains that sit at exactly 20 steps (`server.ts` at the routes and at the runtime core; `ws.ts` l.5560): a new layer goes into an existing group (B.3) |
| every lane | lead, closing | no migration query names `idx_orch_events_stream_sequence`, which upstream's migration 185 drops (§5.5) |

### 7.4 New upstream files: take verbatim, with these exceptions

New upstream files and directories are taken as upstream wrote them: the
captains code (`orchestration-v2/captain.ts`, `mcp/captainTools.ts`, the
`CaptainReplyReactor`, the web and phone captain UI), `packages/provider-copilot`,
the provider settings pages, the telemetry tiers, Wrapped, migrations 174 to
192 (§5.5), and the rest. **The exceptions are new upstream files that must
receive Loom lines**, because the code under a Loom line moved into them
(the phone's shared list file is deliberately not one of them: DL-4710):

| New upstream file | Loom lines it receives | Owner | DL |
| --- | --- | --- | --- |
| `apps/web/src/components/settings/ProviderInstanceDetail.tsx` | the 13 Loom lines of the deleted provider card ("show only selected models") | sidebar | DL-4561, DL-4562 |
| `apps/web/src/components/sidebar/SidebarSearchResults.tsx` | Loom's archived-thread and sub-thread result rows | sidebar | B.8, SB-2 |
| `vite.package.config.ts` | Loom's `agentEnv.loom.ts` test setup | lead, opening | DL-4534 |
| `apps/web/src/components/files/FilePreviewDialog.tsx` | `.mdx` documents chosen in the pop-up's file tree go to the side panel | chat | DL-4682 |
| `packages/client-runtime/src/platform/homeShellRow.ts` | Loom's fields in the phone's saved first-frame rows | packages | DL-4672 |

And two new Loom-only files are created: `apps/web/src/loom/linkFileMarkdown.ts`
(DL-4652) and `apps/web/src/composer-logic.loom.test.ts` (DL-4656), both the
chat lane's; and `packages/contracts/src/slackBridge.loom.ts` (DL-4536), the
lead's.

### 7.5 What Gate 1 runs and reads

Gate 1 is one reviewer and runs nothing heavy. In six pulls, reading every
marked row found nothing that compiled; what has been lost was always outside
the rows. So the gate runs the proofs and reads where proofs cannot reach.

**Runs, in order** (all light; seconds each):

1. **The tree check** (§13): the files that differ from the mechanical merge
   are Appendix B's 211 paths, the unmarked edits §7.3 counts, the files the
   two rewriters changed (`git diff --stat` shows only import lines in them)
   and the files a DL row names. Any other file was edited by hand with no
   record.
2. **`$R/tools/proofs.sh`**: every zone file's scripted proofs, 365 checks.
   On the merge commit none may print `BAD` or `FAIL`. (On the unresolved
   trial 210 of them fail, which is how S0 knew each bites; on S0's overlay
   of the research threads' scratch resolutions, with the rewriters run, all
   365 pass.)
3. **Appendix E's script**: 217 checks of the standing rulings. A failure is a
   defect unless a DL row of S1 explains it. The expected counts are already
   those the zone files' resolutions give (Appendix E's introduction lists
   the thirteen S0 corrected), so on the merge commit only `UPSTREAM_BASE`
   should fail, which S3 advances.
4. **`tools/names.cjs`** over every file the merge commit changed against
   `HEAD^1`: no undeclared name.
5. `git grep` for a marker, and D.1's two proof greps for the rewriters.

**Reads:**

1. **Every unmarked edit a zone file marks `reads`**, in the resolved file,
   not in the zone file: the edit is there, and the Loom line it feeds now
   gets what it needs. B.3's U1 to U5, U7, U11 and U12 first.
2. **The five new upstream files of §7.4**, whole, and the phone's wrappers
   in `threadList.ts` with `useThreadList.ts`'s import (DL-4710).
3. **Each lane's stated differences from the scratch resolutions**, and any
   file where the lane says it departed from a zone row.
4. **The three joint sub-thread and captain tests** (DL-4511), side by side.
5. **`Sqlite.ts`**: Loom's clause in both branches, and the page-cache line in
   the server branch only (DL-4610).
6. **`runtimeLayer.ts`** around Loom's session composer (untouched by S1 by
   design: confirm the diff against the mechanical merge is empty).
7. **Rows marked `reads` whose proof is a count that could be met by the
   wrong line** (each zone file says which; the reviewer samples a third of
   the rest, weighted to the files with the most hunks).

A verdict is `clean`, `fixed_inline` (a fix of a line or two, with a DL row in
DL-4850 to DL-4859) or `needs_rework` naming the lane. Gate 1 does not wait
for the first measured pass and does not read its output: type errors are the
integration tracks'.
