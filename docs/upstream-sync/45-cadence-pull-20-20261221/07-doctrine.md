## 7. Resolution doctrine

Doctrine §4.3 (`05-strategy.md`): where upstream now expresses the same
functionality, upstream's mechanism is the baseline and Loom's variant is
deleted. Otherwise upstream wins verbatim and Loom's seam is re-applied behind
`// loom:`. The per-hunk application is in the ten Appendix B zone files
(B.3's test rows, owned by the S1 pi lane, under its "Tests in this zone");
this section holds what every S1 session and the Gate 1 reviewer read first.
This week the work that decides whether Loom loses something is mostly
**outside** the conflict markers: upstream moved whole files and functions,
and S1 makes 118 edits outside the markers, against about 45 last pull
(§7.3), most of them following a Loom line to where its code went.

### 7.1 The rules, as they apply this pull

`tools/hunks.py` counts 325 hunks in 139 paths: 296 `c` (both sides have
content), 24 `o` (upstream's side empty), 4 `B` (Loom's side empty), 1 `A`.
42 are `pnpm-lock.yaml`. Of the other 283, 82 are in 48 test paths (tests,
stories, test kits, benchmarks), 8 paths are UD (Loom edited, upstream deleted
or moved) and 1 is AU (§2.1).

- **The kind of a hunk is not its rule, and a hunk's file is often not where
  its code lives now.** Before keeping or dropping any line of an `o`, `A` or
  `B` hunk, grep upstream's tree (`git grep -n '<line>' a2c6aa2394 -- apps
  packages`) for each non-`loom` code line: a line upstream deleted is
  dropped; one it moved gets Loom's change at its new home. Appendix D's
  moves index (D.0) and its "moved carrying Loom lines" tables (D.2a to D.2c)
  are the index. This pull's named cases:
  - **`o` hunks that are moves:** `ws.ts` o@2337 (177/0), o@3524 (997/0) and
    the 669/1 `c@2685` (#56170 split one handler layer into per-group
    `layer…WsRpc` builders in the same file; Loom's 36 lines go back in five
    places, DL-4022), and o@7169 (Loom's handler-layer merge, with
    `connection.session` for `session`); `Sidebar.logic.ts` o@1487 (55/0:
    project sorting moved to `apps/web/src/hooks/useSidebarProjectGroups.ts`,
    #57149; Loom's side-thread rule follows to its l.77, DL-4037);
    `composer-logic.ts` o@130 and o@270 (the trigger detector moved to
    `packages/shared/src/composerTrigger.ts`, #57744; Loom keeps a web-only
    wrapper, DL-4028); `ChatView.tsx` o@1421 (the preview-state read moved out
    of `ChatView`, #57049; Loom's hook reads it itself, DL-4029);
    `ScheduledTaskService.ts` o@2288 (keep Loom's five author lines, drop the
    ten base lines upstream moved).
  - **`c` hunks that are whole-file moves** (below, "Whole-file moves"):
    `mcpExtensionSource.ts` c@177 (757/5), `shell.ts` c@30 (1,320/3).
  - **`o` hunks that are deletions:** the test `o` hunks (Rule T below:
    `CheckpointService.test.ts` o@569, `ProjectionControlReads.test.ts`
    o@255, `ws.test.ts` o@5140 and o@5491); `CheckpointDiffQuery.test.ts`
    o@154 (Superseded by upstream's fixture default).
  - **`B` hunks:** `OrchestratorMcpService.ts` B@65 (take upstream's two
    imports); `mcpExtensionSource.test.ts` B@8 (Loom's empty side wins: the two
    upstream imports feed only the prompt-section `describe` that DL-905 drops);
    two lockfile hunks (the lockfile is upstream's whole).
  - **The one `A` hunk:** `Orchestrator.ts` @8813 (26/3): Loom's 24 lines,
    then upstream's three reworded comment lines; drop Loom's two base
    comment lines.
- **Whole-file moves (new this pull).** Six times upstream moved the code
  under Loom's lines to a new home that carries none of them and no marker:
  four new files, the phone's renamed status module and `ws.ts`'s new
  builders. In each, **taking upstream's side of the conflict is right and
  compiles**, and the Loom lines must then be written at the new home by
  hand, marked. Mostly nothing fails if they are not (only `ws.ts`'s moved
  handlers and `environmentShells.ts`'s item routing break the type pass), so
  each has a scripted proof in §7.5 and a Gate 1 read.

  | Moved | New home | Loom lines to re-apply | DL | Lane |
  | --- | --- | --- | --- | --- |
  | pi's MCP extension, a template string in `packages/provider-pi/src/server/mcpExtensionSource.ts` (#61862) | `packages/provider-pi/src/server/mcpExtension.ts` | nine edits: the empty `before_agent_start`, withheld tools staying hidden, Loom's per-tool prose, `post()` over `node:http` (B.4's port row) | DL-4012 | pi |
  | the body of `packages/client-runtime/src/state/shell.ts` (#57524) | `packages/client-runtime/src/state/environmentShells.ts` | five edits (a) to (e), bottom-up; `loom` count 19 there and 0 in `shell.ts` (B.9) | DL-4021 | platform |
  | the phone's status aliases in `threadListV2.ts`, renamed `threadList.ts` (#55593) | the same file, on upstream's names | Loom's wrappers export upstream's names; search items `"list-search-…"` (B.10) | DL-4038 | platform |
  | the composer trigger detector in `apps/web/src/composer-logic.ts` (#57744) | `packages/shared/src/composerTrigger.ts` | none there: Loom's `!` stays a web-only wrapper in `composer-logic.ts` (B.6's wrapper text) | DL-4028 | web |
  | `apps/web/src/terminal-links.ts` (#58484; UD) | `packages/terminal-ghostty/src/links.ts` | three marked `export`s; `chatPathScan.ts` imports the package (B.7) | DL-4031 | web |
  | `ws.ts`'s single `layerWsRpc` body (#56170) | per-group `layer…WsRpc` builders in `ws.ts` | 36 lines in five places (B.3, "Unmarked files") | DL-4022 | core |

- **Rule U** (union): two unrelated edits on the same lines; both, Loom's
  lines marked. Most of B.1, B.2, B.9 and the phone's renamed-file hunks.
- **Rule D** (re-apply onto upstream's shape): resolve to upstream's side,
  re-apply Loom's delta for the region from `git diff
  349fb6fb16e912613cc789b375b16a283e10d3db origin/main -- <file>` where the
  code now sits, then confirm per file that every `loom`-bearing line of
  `origin/main`'s version is present in the resolved file or named in a DL
  row. This pull's heaviest: the six whole-file moves above;
  `ProviderSessionManager.ts` hunks 2 and 3 (`checkWhenIdle`'s fifth
  argument, DL-4023); `CheckpointRestoreSafety.ts` (Loom's isolated-child
  exemption into upstream's `isStoppedPeer`); `driver.ts` in `provider-pi`
  (`config: effectiveConfig` inside the lazy `create`, DL-4015); `adapter.ts`
  hunks 2 to 5; `Sqlite.ts` (DL-4017); `keybindings.ts` (DL-4020);
  `SidebarThreadRow.tsx` (Loom's flag inside `resolveSidebarThreadStatus`,
  DL-4035); `Sidebar.tsx`'s search hunks (DL-4036); `AnnotatableCodeView.tsx`
  (DL-4032); the phone's `threadList.ts`, `HomeScreen.tsx` and
  `ThreadNavigationSidebar.tsx`.
- **Superseded:** upstream now does what a Loom hunk did; Loom's variant is
  deleted with a DL row. This pull: `allowBuilds` entries (DL-4008);
  `loomTokens` by `turnTokenUsage` (DL-4014); Loom's lock-retry
  `deleteCheckpointRefs` (DL-4019); Loom's `senderNote` flag and the
  `linkedSender` lines in `ThreadLaunchService.ts` (DL-4025); the phone's
  "Asked N ago" by `askedAgo` (DL-4027); Loom's copy of the diff draft box
  (DL-4032); `documentBaseDir` (DL-4033); `setActiveSearchResultIndex` and
  `moveSearchHighlight` (DL-4036); `data-loom-keys` by `aria-keyshortcuts`
  (DL-4052); the `icon: null` carry for Loom's flags (DL-4035); and test
  stand-ins upstream's harness now provides (B.3 test rows, B.4). The list
  with reasons is at the end of §8.2.
- **Convergence is merge work only where Carl sees no change.** Carl's
  DL-3816 is a lean, not a standing ruling: "Should we just make them
  consistent - a number of differences like this are just me developing a
  semantically similar concept prior to upstream developing it, and having
  slight different approaches". S1 converges on upstream only where what Carl
  sees does not change, or where upstream's replacement is plainly equal and
  the Loom lines sit inside a conflict anyway (B.4's `UsageLimitSources.ts`
  hunk 3, B.5's `GitVcsDriver.ts` hunk 2, B.7's `FileMarkdownPreview.tsx`).
  A convergence that changes what he sees or removes a behaviour is a
  `follow-ups.md` row ("Carl's call" or "Agent work"), not merge work (the
  P3-17 start-of-run baseline against #61232, the open-questions rail against
  the reverted question card, DL-4030). **Before choosing between options for
  a Loom hunk in an upstream file, ask whether a change in a Loom-only file
  would remove the carry**, as Carl did last pull: this week DL-4029
  (`ThreadMention.tsx` and `previewAnnotationPicks.ts` read their own atoms,
  so `ChatView` and `MarkdownThreadLink.tsx` carry almost nothing) and
  DL-4026 (a Loom-only `threadShells.ts` instead of a re-added upstream
  export) are that move.
- **Perf-driven narrowing is not put back (new this pull).** 729 of the
  week's commits are `perf`. Where upstream narrowed a subscription, Loom's
  caller reads its own atoms and the old wide subscription is not restored to
  make Loom's line compile: `MarkdownThreadLink.tsx` keeps upstream's
  `useThreadLinkShellSummary` and `ThreadMention` reads status, project and
  role through atoms (DL-4029); the preview-annotation gate selects its own
  tab (DL-4029); `ControlDigestRow.tsx` takes upstream's
  `useQuietThreadShells()` while only `workstreamState.ts` and
  `GoalTasksPanel.tsx` read every shell through the new Loom-only
  `apps/web/src/loom/threadShells.ts` (DL-4026); `OpenInPicker.tsx` l.106
  reads `remoteEditorSshHost` through a selector (DL-4053). Re-adding the
  wide read compiles and silently undoes upstream's fix.
- **Rule T** (tests), sparing this pull (DL-4047, the ten lines below; §6,
  "Rule T meets upstream's story rewrite and mock ban" applies them). Carl,
  DL-3817: "I never *intentionally* wrote those test files - so we should
  consider whether those test files are actually valuable." It folds pull 13
  §5.2, DL-3512, DL-3817 and PR #727's README text, and retires DL-3512's "a
  Loom case that is the only test of a Loom behaviour is never dropped"
  whether or not #727 has merged (DL-4007: #727 lands before S1 opens or
  after the pull ships, never between). B.3's tests hold four Loom cases:
  two kept, two dropped with #727.
  1. A Loom line that only makes an upstream case build or pass on Loom (a stand-in service, a Loom field in a fixture, a Loom data rule such as migration 1018's one active project per root) goes with that case: if upstream deleted the case, drop the line; if upstream rewrote it, re-add the line once, on upstream's new harness.
  2. Re-add a stand-in as a real Loom layer where one exists cheaply (`LoomStore.layer` over the test's SQLite, `ProviderHealthRegistryLive`), else as `Layer.succeed(Tag, { …at most two members… } as never)` or `Effect.provideService(Tag, {} as never)`. Never `Layer.mock`, `vi.mock` or a `Proxy` in an upstream test file: upstream emptied its server allowlist and bans stub bags of three or more no-op members (#55477, #56221; DL-4046).
  3. Put one stand-in at the file's shared harness point (`layerNoTrackedFolders`, `layerStartupDependencies`, `makeLayerConfigSources`), not one per case.
  4. A Loom test case in a block upstream deletes or thins is kept only if it is the only test of a Loom behaviour **and** clears the keep bar in `docs/internals/15_testing.md` ("What to test"). Otherwise it goes and nothing replaces it.
  5. Where PR #727 has judged a case, its verdict is the answer (keep or cut) whether or not #727 has merged: resolve the conflicted file to #727's end state.
  6. A kept case stays in place while its upstream file survives; it moves to a Loom-only `*.loom.test.ts` (or a `*.loom.story.ts` under `apps/server/stories/`) only when its upstream file is gone.
  7. Every drop of the only test of a Loom behaviour is named in a DL row with what still checks it, if anything. A test an earlier runbook names may be gone on purpose: point the row at a check that exists; do not restore the test.
  8. A kept case that compiles as a unit is written in S1 by the lane that owns the file (B.3's tests: the S1 pi lane). A case that needs upstream's harness or a story is S2a's; the lane leaves `// loom: <case> re-homes in S2a (<file>)` where it was.
  9. A UD test file is `git rm`'d by the S1 lead, closing, after the S1 keeps from it are written; re-pointing its Loom importers is S2a's.
  10. A proof that the merge kept a Loom behaviour need not be a permanent test: run it once (a temporary story or test), record the result in a DL row, delete it.
- **The mock ban reaches tests S1 resolves (DL-4046).** Upstream's
  `t3code/no-mock-soup-in-tests` now covers test kits and Proxy and stub-bag
  doubles (#56221), and its server allowlist is empty (#55477). No upstream
  file goes on Loom's list. A Loom `Layer.mock` in an upstream test is
  replaced, in the zone row's session, by the real Loom layer over the test's
  database, or by `Layer.succeed(Tag, { … } as never)` with at most two
  no-op members and no `Effect.die`, or dropped under Rule T. Owners of all
  32 such lines on `origin/main`: `s2-lint-conformance.md`'s table (S1 pi
  lane for B.3's tests and B.4; S1 platform lane for the benchmarks; S2a for
  `CheckpointRollbackService.taskFolder.test.ts` l.126). A new Loom test
  follows the ban.
- **Rule C** (React Compiler): no `useMemo`/`useCallback` in a web file
  (DL-1273). None of this pull's web resolutions adds one.
- **Rule I18N:** General Translation moved to `12.0.0-samsara.21` with
  catalogue order kept (#54122) and the global `m` resolver is gone from web
  and phone `i18n/messages.ts`. A Loom string inside an upstream component
  takes its neighbours' current form (`msg()`, `` gt({ context })`…` ``,
  `<T>`, all unchanged); a component reads `useMessages()`, a plain function
  `mSource`. Loom-only files stay English and excluded, now through
  `untranslatedCopy.excludeFiles` in the root `vite.config.ts` (DL-4010); a
  Loom file the web lane re-homes outside those globs gets its path added
  there by the web lane. §6, "General Translation samsara.21 and Loom's
  strings".
- **Rule E:** write Loom's line with upstream's new names (Appendix D.0 is
  the table): `ProviderAdapterV2*` → `ProviderAdapter*`, `makePiAdapterV2` →
  `makePiAdapter`, `PiAdapterV2Driver` → `PiAdapterDriver`, the fake's
  `makePiAdapter` → `makeFakePiAdapter`, `CodexProviderCapabilitiesV2` →
  `CodexProviderCapabilities` in `CodexAdapterSupport.ts` (DL-4016); drivers
  from the `…/server/driver` subpaths (#50768); `./cli/server.ts` →
  `./cli/serverCommand.ts`, `cli` → `runCliWith` (#57461); the phone's
  `…V2…` and `"v2-…"` names → `…` and `"list-…"` (DL-4038);
  `formatRelativeTimeLabel(iso, resolve, nowMs?)` from
  `@t3tools/client-runtime/relative-time` (DL-4027); keybinding late
  defaults → `add`/`match`/`replaceWith` (DL-4020); the phone's
  `onMarkdownLinkPress` → `openMarkdownLink` (#60694); server test kits →
  `apps/server/testkit/` (#55708, #55682).
- **Keybindings.** Carl, DL-3786: "I'm really not attached to loom's
  keybinds - I have in never requested or set a specific keybind (other then
  ctrl/cmd+enter on the composer). So generally speaking, unless there's
  something serious that I should be aware of, we should just accept upstream
  keybind changes." Upstream's keybindings are taken; Loom #665's ordering is
  rebuilt on upstream's renamed fields and its raw-entry write-back
  (DL-4020). Escape in an empty message box now stops a running turn
  (DL-4051, taken as shipped; read, not run, until S4). A clash is a question
  for Carl only if it breaks a Loom surface.
- **Model-read text:** upstream's prose is taken as written, Loom's left as
  it is. `AGENTS.md` is `HEAD`'s whole file (`git show HEAD:AGENTS.md >
  AGENTS.md`, DL-4044), because upstream's "Hit every surface" lead-in merged
  silently at trial l.98. The pi extension's tool prose moves with the port
  (DL-4012), unchanged. `ContextHandoffService.ts`'s two new hand-off
  pointers lose the `t3_thread_read` recipe (DL-4043): the two appends at
  trial l.456 and l.461 become `[Reply <id>: from <source>]` and `[Thread
  <id>: from <source>]`, marked, as B.3 writes them. That is the planner's
  form, not an early return at the top of the function (the code after it
  would be unreachable).

### 7.2 How S1 works on one uncommitted merge

S1 is one merge and one merge commit, resolved by a lead (opening and
closing) and four lane coders in parallel on disjoint files (§2.1): core
(B.3's source), pi (B.4 and B.3's tests), web (B.6 to B.8) and platform (B.5,
B.9, B.10). The merge stays uncommitted while the lanes work. Pulls 16, 18
and 19 ran this shape and lost nothing. **S1 runs no check on the half-merged
tree**: no `vp run check`, no tests, no installs beyond the lead's.

**Who writes to git.** Only the lead runs a git command that writes the
index, the tree or refs. Nobody runs `git stash`, `git merge --abort`, `git
reset` or a branch switch in this worktree while the merge is open. **Whoever
writes the rulings document for Carl runs no git write while the merge is
open**, and the closing lead does not stage that document's directory under
`recaps/` (§1).

**The lead opens** in this worktree, before any lane starts, with B.1's
ordered steps ("The S1 lead's opening, in order", each with its command): the
disk check; `git fetch origin`, then `git ls-remote origin refs/heads/main`
equals `git rev-parse origin/main` and `git cat-file -t
a2c6aa2394b46c8830c8734fe9123af3617a30bf` prints `commit` (no fetch of
`upstream`; if `origin/main` moved, merge it in, never rebase, with a DL row
in DL-4070 to DL-4089); **if PR #727 has landed** (DL-4007), the trial worktree
is re-made from the new `origin/main` with §1's merge command and the
conflict set is checked against `.artifacts/pull20-measure/pr727/unmerged.txt`
(125 paths), after which every zone row's "if #727 has landed" clause
applies; the merge command (§1); `git diff --name-only --diff-filter=U -- .
':!.repos' | wc -l` prints 139 (125 with #727; a path in no zone stops S1);
**the two unmarked manifest edits before any install** (DL-4008, DL-4009)
and the YAML parse; B.1's hunks, marker-free; the manifest, patch and marker
checks; `git checkout --theirs pnpm-lock.yaml`; `vp i` under `bg_start` until
two passes leave the lockfile's `sha256sum` unchanged; the lockfile checks;
`git add` of B.1's files and the lockfile. Then `mkdir -p
.artifacts/pull20-s1/resolved`, a read of `subscription_usage`, and the four
lanes start.

**A lane coder:**

- edits only the conflicted paths of its zones (Appendix B) and the
  unmarked edits §7.3 lists under its name; anything else it finds broken
  goes in its hand-back, for the session that owns its directory (Appendix
  D's opening paragraph lists them);
- **never runs a git command that writes the index or the tree**: no `git
  add`, `rm`, `mv`, `checkout`, `restore`, `stash`, `reset`, `merge`,
  `commit`. Reading is free: `git show :1:<path>` (base), `:2:` (Loom),
  `:3:` (upstream), `git diff 349fb6fb16e912613cc789b375b16a283e10d3db
  origin/main -- <path>`. To take a side whole: `git show :3:<path> >
  <path>`, or `python3 docs/upstream-sync/pull7-tools/sideresolve.py theirs
  <path>` (or `ours`), which rewrites the file and nothing else. A UD path is
  resolved by writing its S1 keeps to their new home and leaving the file for
  the lead's `git rm`; a file to be renamed is edited in place at its old
  path for the lead's `git mv`;
- never edits `pnpm-lock.yaml` or a manifest; a lane that needs a dependency
  change asks the lead, who re-runs `vp i` until the lockfile is stable;
- when a file is done: no marker left (`rg -n '^(<<<<<<<|=======|>>>>>>>)'
  <file>`), `node docs/upstream-sync/pull7-tools/parsesweep.mjs <files>`
  clean, `node docs/upstream-sync/45-cadence-pull-20-20261221/tools/oxcsweep.mjs
  . <list-file>` clean (it sees a binding declared twice, which
  `parsesweep.mjs` does not: this pull's two doubled imports), `vp fmt
  <files>`, and for a Rule D file the per-file `loom`-line check of §7.1;
  these run only once a file is resolved;
- copies each finished file to `.artifacts/pull20-s1/resolved/<path>` (the
  working tree is the only copy of the work until the lead commits);
- writes its decision-log rows to `.artifacts/pull20-s1/dl-<lane>.md`
  (`core`, `pi`, `web`, `platform`) in its own range: core DL-4090 to
  DL-4109, pi DL-4110 to DL-4129, web DL-4130 to DL-4159, platform DL-4160 to
  DL-4189; never into `decision-log.md`;
- hands back: the conflicted files resolved; new files created; unmarked
  files edited (by §7.3's lines); the UD paths for the lead's `git rm` and
  any `git mv`; Rule T keeps made, keeps left to S2a with their destination,
  and only-test drops named; its DL rows; what it leaves for the integration
  tracks, each item naming its one owner.

**The order inside each lane** (the README's session table repeats it):

- **Core lane:** `ws.ts` first (DL-4022: upstream's per-group layers, then
  Loom's 36 lines in five places), then `Orchestrator.ts`,
  `ProjectionStore.ts`, `ProviderSessionManager.ts` (it resolves hunk 1 and
  hands the file to the pi lane for l.289, §7.3), the rest of B.3's source,
  then its unmarked edits.
- **Pi lane:** the port into `mcpExtension.ts` first, while the old string's
  757 lines are fresh in its context (DL-4012), then `mcpExtensionSource.ts`'s
  three hunks, `adapter.ts` and `driver.ts`, the rest of B.4, then B.3's test
  rows, the "V2" rename in Loom production files, and last
  `ProviderSessionManager.ts` l.289 once the core lane's copy of that file
  is in `.artifacts/pull20-s1/resolved/`.
- **Web lane:** B.8 first, and within it **`apps/web/src/loom/threadShells.ts`
  first** (DL-4026, B.8's LI-1, which B.6 and B.7 cite), then the two
  doubled imports (DL-4053, without which nothing in the web bundle builds),
  then the rest of B.8, B.7, B.6.
- **Platform lane:** B.9 first, the contracts the other lanes compile
  against, and the five edits in `environmentShells.ts` (DL-4021); then B.5
  (`Sqlite.ts` DL-4017, `saveIndexRefresh` DL-4018, DL-4019, DL-4020); then
  B.10, ending with the phone leftover-name recipe (must print 0).

**Splitting the web lane.** It is the heaviest lane (0.68 of pull 15's S1,
42 unmarked edits, three zone files of about 115 KB). If its context
runs short, or the orchestrator prefers it from the start, it splits at a
zone boundary: web lane A takes B.8 then B.7 (with `threadShells.ts`, LI-1,
LI-2 and the terminal-link exports), web lane B takes B.6 (with
`fileChangeViewFixtures.tsx`). They share no file; the right panel width
(DL-4034: `ChatView.tsx` in B, `rightPanelWidth.ts` in A) and the
`MissingWorkspaceWarning` props are §7.3 rows. DL rows: A keeps DL-4130 to
DL-4144, B takes DL-4145 to DL-4159; `dl-web-a.md` and `dl-web-b.md`.

**The lead closes** when all four lanes have handed back:

1. B.2: `git show HEAD:AGENTS.md > AGENTS.md` (DL-4044), then the two user
   docs and `evals/README.md` as unions.
2. The `git rm` of the nine paths and the one `git mv` of Appendix D.7 rows
   15 and 16, after the keeps from them are written (the commands are in
   D.7; they write and were not run in S0).
3. Marker sweep over the tree (§7.5 proof 54); `parsesweep.mjs` and
   `oxcsweep.mjs` over every changed TypeScript file; Appendix D.7's
   checklist, rows 1 to 13 (each a proof the owning lane made its edits).
4. `apps/web/src/routeTree.gen.ts`: nothing to regenerate (D.5). `vp i`
   again only if a manifest changed.
5. Stage by name, from the lanes' hand-back lists (`git add
   --pathspec-from-file=<list>`), never the rulings document's directory;
   then `git status --porcelain -- . ':!.repos'` shows no unstaged or
   untracked path except that directory. `vp fmt` on what it staged.
6. The unmarked sweep gate (`docs/upstream-sync/pull7-tools/unmarkedsweep.sh`)
   against `origin/main`, evaluated against the new base (DL-921's method);
   `apps/server/src/persistence/Migrations.ts` byte-identical to upstream's
   (proof 27).
7. Append the lanes' DL rows to `decision-log.md` (they stay in their
   ranges).
8. **One merge commit**, `git commit --no-verify`; `git rev-parse HEAD^1
   HEAD^2` prints the branch's pre-merge tip and
   `a2c6aa2394b46c8830c8734fe9123af3617a30bf`.
9. `node apps/web/scripts/lint-plan.mjs recaps/pull19-rulings/recap.mdx;
   echo "exit $?"` and record the exit code (`13-tooling.md`; on
   `origin/main` it prints `0 error(s), 1 warning(s)` and exits 0). A
   failure is S2b's first item and the hand-back eval waits for its fix.
10. After the commit: `python3
    docs/upstream-sync/45-cadence-pull-20-20261221/tools/imports.py "$PWD"
    /tmp/imports-after.md` (D.7 row 14: only the 24 eval rows and S2's D.1
    rows may remain).
11. Remove the trial worktree (`git worktree remove --force
    /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial`) and
    `.artifacts/pull20-s1/resolved/`.
12. Run `vp run check` once and record the counts by package and rule for
    S2. Observed, not gated: the mock ban, S2a's re-point table and Appendix
    D.8's expected errors are all still open at this point.

If a lane's work is lost (a tree-writing command ran after all), the lead
restores that lane's files from `.artifacts/pull20-s1/resolved/`, re-creates
the conflict markers of its unfinished paths with `git checkout -m --
<path>`, and adds a DL row.

**Sequential fallback.** If the orchestrator would rather not run concurrent
writers, the same six briefs run in sequence: lead opening, platform lane
(the contracts first), core lane, pi lane (after the core lane, so
`ProviderSessionManager.ts` is already resolved), web lane, lead closing.
Nothing else changes.

### 7.3 Cross-lane contracts and unmarked files

Lanes are disjoint by file, not by meaning. Each row of the table is a
resolution two sessions must agree on: **46 contracts**. The lists after it
are every edit with no conflict marker that the merge needs, by the one
session that makes it: **150 edits**, of which **118 are S1's** (lead,
opening 2; core lane 13; pi lane 20; web lane 42; platform lane 30; lead,
closing 11), **29 S2a's** and **3 S2b's**. Most of S1's follow a Loom line to code upstream
moved (Appendix D). The detail of each edit (the
exact lines) is in the zone file or appendix named; trial line numbers move
as hunks resolve.

| Subject | Sessions | The agreement |
| --- | --- | --- |
| Lockfile and manifests (DL-1220) | lead, opening; every lane | Lanes never edit `pnpm-lock.yaml` or a manifest. The lead leaves pi once in `packages/provider-pi/package.json`, in `dependencies` as `catalog:` (DL-4009), with upstream's `typebox` 1.3.27 kept; `mcpExtension.ts` imports pi through that entry. A manifest change after the stable `vp i` means another install, run by the lead |
| Loom's export keys in `packages/client-runtime/package.json` (19) and `packages/shared/package.json` (12) | lead, opening; platform lane | Every Loom key stays beside upstream's new ones (upstream removed none); a Loom module the platform lane moves keeps its key, or the platform lane edits the lead's line in the same pass |
| `apps/web/package.json`'s new dependency | lead, opening; web lane | The lead keeps upstream's `"@t3tools/terminal-ghostty": "workspace:*"` beside Loom's `@tabler/icons-react` and `jsdom`; `chatPathScan.ts`'s import depends on it (DL-4031) |
| `knip.jsonc`'s pi ignore | lead, opening; S2a | S1 keeps Loom's `ignoreDependencies: ["@earendil-works/pi-coding-agent"]`; S2a deletes it only if knip reports it unused |
| Translation-lint exclusions (DL-4010) | lead, opening; web lane; S2b | Loom's comment and eleven globs live in `untranslatedCopy.excludeFiles`; proof: 4 and 1 (§7.5 proofs 5, 6). A Loom file the web lane re-homes outside the globs gets its path added there by the web lane |
| The Slack bridge's contract names | platform lane; post-deploy | The 21 `packages/contracts` names and six `WS_METHODS` keys the bridge imports survive B.9 (§5.1; S0's evidence: `.artifacts/pull20-measure/findings/cfg.md` §2.1); the bridge fails at start if one is gone |
| Pi's per-thread idle release (DL-4023) | core lane; pi lane | The core lane adds `loomIdleMs?` as `checkWhenIdle`'s fifth parameter (Loom's last, so upstream's three-argument calls are untouched) and passes `entry.mcpAppWakeIdleMs ?? entry.idleTimeoutMs` in upstream's re-arm call. The pi lane leaves `adapter.ts`'s `idleTimeoutMs: PI_IDLE_CACHE_WARMING_MS` as upstream wrote it; Loom's per-thread value stays in `sessionComposerLive.ts` l.356 |
| The pi sender note (DL-4025, DL-2074) | core lane; pi lane; lead, closing; S2a | The core lane makes `restartSteerPrompt.ts` read `input.session.driver === "pi"` and drops `senderNote` from it and from `ProviderTurnStartService.ts`. The lead `git rm`s `apps/server/stories/sender-note.loom.story.ts`; S2a recreates it once from `origin/main` (the recipe in B.3's test rows), runs it (pi: the prompt alone; Codex: upstream's note then the prompt), records the result in a DL row and deletes it |
| `ProviderSessionManager.ts` l.289 (DL-4016) | core lane; pi lane | The core lane resolves the hunk and copies the file to `resolved/`; then the pi lane writes `ProviderAdapter.ProviderAdapterSessionRuntime` on any Loom line still naming `…V2SessionRuntime` (nothing to do if the core lane kept upstream's last line, which already has the new name). D.7 row 1 proves it |
| `initialMessage.loom` beside `linkedSender` (DL-4025) | core lane; platform lane | B.9 unions both optional fields on `thread.create`'s `initialMessage`, Loom's first. B.3's `ThreadLaunchService.ts` takes upstream's `linkedSender` lines and keeps Loom's `loom` lines |
| `HomeWidgetToolkit` withheld (DL-4011) | core lane; S2a | The core lane imports it and adds it to `UPSTREAM_WITHHELD_TOOLS` in `families.ts`, with no `CAPABILITIES` entry. S2a adds it to `families.test.ts`'s hand list only if #727 has not removed that case |
| `T3_LOOM_HIDDEN_TOOLS_ENV` after #61862 (DL-4012) | pi lane; core lane | The pi lane keeps the constant exported from `mcpExtensionSource.ts`, adds `LOOM_HIDDEN_TOOLS_ENV` to `piMcpConfig` (hunk @109) and has `mcpExtension.ts` read it; the core lane's `loom/prompt/sessionComposerLive.ts` l.77 import is unchanged |
| Loom methods stay out of upstream's split ws groups (DL-4022) | core lane; pi lane | `ws.ts` adds Loom's methods only in `Ws.layer` (o@7169's merge); `ws.test.ts` takes upstream's `Ws.AuthAccessWsRpcGroup` and the rest with no `omit(LOOM_WS_METHODS)` |
| The provider-exhaustion overlay in the config stream (DL-4022) | core lane; S2a | `layerServerConfigWsRpc` binds `providerHealthRegistry` and keeps Loom's overlay at hunk @2555 (do not rename `registryProviders` back); S2a adds `ProviderHealthRegistryLive` to `ws.test.ts`'s `makeLayerConfigSources` |
| `layerCore` carries Loom's layers | core lane; pi lane; S2a | `runtimeLayer.ts` keeps `LoomStore.layer` and `ServerEnvironment.layerIdentity` in `layerCore`; every story, replay and `serverRuntimeStartup.test.ts`'s harness lean on it |
| Loom's session composer at the production root | S2a; the review of the integration tracks' production edits | S2a re-points `runtimeLayer.loom.test.ts`'s three imports and runs it green; the reviewer re-reads `runtimeLayer.ts` l.474 to 487 and `server.ts` l.716 to 739 on the final tree (§6, "Loom's session composer at the production root") |
| `binCli.ts` and the CLI tests (DL-4024) | core lane; S2a | `t3 goal` and `t3 loom-migrate` become lazy descriptors whose `name` equals the command's own; S2a re-points `goal.test.ts` and `loomMigrate.loom.test.ts` to `runCliWith(args, { version: "0.0.0" })` unless #727 deleted them; S3 runs both `--help`s on the built tree |
| `ThreadSearch.test.ts` follows `ThreadSearch.ts` | core lane; pi lane | Loom's search stays `ThreadSearch.loom.ts`, so the pi lane takes Loom's line and drops upstream's two index blocks; if the core lane converges `ThreadSearch.ts` on upstream's index instead, it says so in its hand-back and the pi lane takes upstream's 112 lines |
| Foreign-home guards (DL-81) | core lane; platform lane | Core: `refuseForeignHomeCwd` first in `CheckpointStore.prepareProjectCheckpoint` (DL-4054) and `serverRuntimeStartup.ts`'s own guard before the startup pull. Platform: the guard inside `saveIndexRefresh` (DL-4018) and `GitWorkflowService.autoPullDefaultBranch`'s guard (B.5 union); nothing for it in `GitVcsDriver.ts`. Together they cover every Git write a seeded dev server's status polls and composer make |
| Loom's extra `GitWorkflowService` members in test stubs | platform lane; S2a | `makeTestWorkflowService` in `VcsStatusBroadcaster.test.ts` gets the three marked stubs (S1); any other Loom stub of the full service that fails is S2a's |
| The migration gate (DL-3513, DL-4017) | platform lane; S3 | `Sqlite.ts`: Loom's `cache_size`, upstream's `journal_size_limit`, then `if (latest < BUILD_MIGRATION_HEAD \|\| (yield* hasPendingLoomMigrations())) { // loom: both ledgers` around upstream's `temp_store = FILE` and `migrate`, then upstream's `MEMORY`. `Migrations.ts`, `Migrations/134_*` and `138` to `173` byte-identical to upstream's. S3's boot of a home at 173 / 1077 is the proof (DL-4040) |
| First-boot `keybindings.json` write (DL-4020) | platform lane; S4 (§9 J1) | `keybindings.ts` keeps upstream's `match`/`add`/`replaceWith` late defaults and raw-entry write-back with #665's order; §9 J1 shows the two effort rules appended to the cockpit's file and nothing else moved |
| Loom's `Layer.mock` lines in upstream tests (DL-4046) | pi lane; platform lane; S2a | No upstream file goes on Loom's mock list. The platform lane writes `transferBudgetV2.integration.test.ts` hunk 2's stand-in as `Layer.succeed(LoomThreadConsult, { subscribeLive: Effect.succeed(Stream.empty) } as never)`, not the row's `Layer.mock`; the pi lane uses one `layerNoLoomWorkstream` per checkpoint suite; owners of all 32 lines in `s2-lint-conformance.md` |
| The "V2" rename (#55591, DL-4016) | pi lane; web lane; S2a | The pi lane renames every Loom production use under `apps/server` and `packages/provider-*` (plus Loom's side of `McpAppRequests.test.ts` l.167, l.219, a B.3 test hunk); the web lane `fileChangeViewFixtures.tsx`; S2a dev code, test kits and Loom-only tests with one `sed` (Appendix D.1a), skipping files that exist at `a2c6aa2394` |
| `layerEnvironmentIdentity` leaves the UD test kit | pi lane; lead, closing | The pi lane inlines it in `ProjectionControlReads.test.ts` first; the lead `git rm`s `ProviderTurnStartService.testkit.ts` after (D.7 row 15). S2a re-points its four Loom importers |
| `loom: true` on the shell subscription (DL-4021) | platform lane | `loom: true` is re-applied in `environmentShells.ts`'s `omission` (edit e) and added to `SHELL_WIRE_FLAGS` in `packages/client-runtime/testkit/story/Shell.ts` together, or neither: `ShellSync.story.ts` asserts the flags `exact`ly |
| `environmentShells.ts` line numbers (DL-4021) | platform lane; Gate 1; Gate 2c | B.9's trial lines are the reference: imports after @9 and @39, the `goals` clause at @339 (condition opens @333), the item routing after @607, `loom: true` first in `omission` at @1183; applied bottom-up (e, d, c, b, a) |
| The four client-runtime UD tests (DL-4047) | lead, closing | All four `git rm`'d; the drops of the only tests of the hub-login and Deploy grants and of DL-3230's goal-only persist are named in B.9's DL rows; `Shell.ts`'s `loom: true` and `FakeHost.ts`'s `remoteEditorSshHost` replace what they carried |
| B.10's kept phone test (DL-4038) | platform lane; lead, closing | The platform lane edits `threadListV2.loom.test.ts` in place at its old path; then the lead's one `git mv` to `threadList.loom.test.ts` (D.7 row 16) |
| Relative times (DL-4027) | web lane; platform lane | Both import from `@t3tools/client-runtime/relative-time` and pass a resolver; the web text is B.8's LI-2 (all four Loom web callers and `CommandPalette.tsx` @2342); the phone's question card takes upstream's `askedAgo` through `<RelativeTime>` |
| The `!` trigger stays web-only (DL-4028) | web lane; platform lane | `packages/shared/src/composerTrigger.ts` gains no `thread` kind and no `loom` line; the web wrapper in `composer-logic.ts` calls shared's detector first |
| Loom's flag icons (DL-4035) | web lane; platform lane | One mapping on both clients: `needs_guidance`, `awaiting_acceptance` (and on web `brief-needed`) take upstream's "Needs you" glyph (web `action`, phone `person.crop.circle.badge.exclamationmark.fill`); `error` the Failed glyph (`failed`, `exclamationmark.circle.fill`); `awaiting_orchestrator` the Waiting glyph (`waiting`, `circle.dashed.inset.filled`). Words and amber unchanged; web override inside `resolveSidebarThreadStatus` after its connection check |
| `useThreadShells` replacement (DL-4026) | web lane | One Loom-only `apps/web/src/loom/threadShells.ts` exporting `useThreadShells(enabled = true)` over `environmentThreadShells.threadShellsAtom` (all shells, live, tag-hidden included), written once in B.8's LI-1, read by `workstreamState.ts` and `GoalTasksPanel.tsx`; `ControlDigestRow.tsx` takes upstream's `useQuietThreadShells()` (B.6 edit 5) |
| `state/threads.ts` exports | web lane | `shelllessThreads` and `loomEnvironmentSnapshotAtom` stay; `environmentThreadShells` keeps `threadShellsAtom`, `quietThreadShellAtom`, `threadShellAtom`, `environmentThreadIndexAtom` (read by `MarkdownThreadLink.tsx`, `ThreadMention.tsx` and LI-1) |
| Right panel width (DL-4034) | web lane (B.6 `ChatView.tsx`, B.7 `rightPanelWidth.ts`) | `ChatView.tsx` passes `widthStorageKey={settings.sharedPanelWidth ? undefined : loomPanelWidthKey}`; `ChatRightPanel.tsx` accepts `undefined` as #53406 does; `useCarriedPanelWidth(undefined)` returns `PREVIEW_PANEL_DEFAULT_WIDTH` and writes nothing |
| `MissingWorkspaceWarning` props (#59996, DL-3521) | web lane (B.6, B.8) | `ChatView.tsx` passes both `canLeaveProject` and `workstreamRoot`; the dialog shows "Continue without project" only when `canLeaveProject && !workstreamRoot` |
| Terminal link exports (DL-4031) | web lane; lead, closing | The web lane writes the three marked exports in `packages/terminal-ghostty/src/links.ts` and re-points `chatPathScan.ts`; B.9 does not touch the package file; the lead `git rm`s `apps/web/src/terminal-links.ts` |
| The two doubled imports (DL-4053) | web lane; Gate 2c | Loom's line goes in both `OpenInPicker.tsx` and `FilePreviewPanel.tsx`; `OpenInPicker.tsx` l.106 becomes a selector in the same edit |
| Upstream's `/fork` beside Loom's composer commands (DL-4049) | web lane; Gate 1 | `ChatView.tsx` keeps upstream's `forkLatest`/`onForkLatest` through its three hunks; `useComposerMenuItems.ts` keeps `slash:fork` and Loom's `/handoff` and `/retro`; `useComposerSend.ts` keeps Loom's intercept after upstream's `isForkComposerCommand` branch |
| `source-control.md` "Show Git actions" | web lane; lead, closing | The section and its two links stay while the web lane keeps #57973 (Git actions hidden by default), as no zone row withholds it; if the web lane's hand-back says it withheld it, the lead deletes them |
| `providers-claude.md` "Background compaction" | pi lane; lead, closing | The line stays while #56224's Labs setting is in the merged tree |
| The document linter and the hand-back eval | lead, closing; S2b; the eval session | The lead runs the linter on the merge commit (S0 baseline: exit 0, 0 errors, 1 warning). Exit 0: nothing waits. A failure is S2b's first item, and the eval starts only after S2b's fix |
| `seedWorkstream.ts` and the dev seed | S2a; S4 | S2a makes `apps/server/src/dev/seedWorkstream.ts` compile against the moved harness (`vp run check apps/server/src/dev/seedWorkstream.ts` clean) before S4 runs `vp run dev:seed` |
| No retired Loom line returns | every S1 lane; Gate 1 | The `loom-bg-job` filter (DL-3793), `thread_fork` in pi's adapter (#731), `documentBaseDir` (DL-4033) and the `OptionRadio` re-home (DL-4030) stay out of the merge commit, even where an older Loom side still carries them |
| Gate 2's known breaks | S1 lanes; S2a; S2b; Gate 2 | Appendix C's "Known breaks" tables and Appendix D.8 are the closed list: an error listed there with its session named is not a new DEFECT; a D.8 row owned by an S1 lane that still stands is S1's miss, routed to S2a (server) or S2b (client) |

#### Unmarked edits: lead, opening (2; B.1)

- `pnpm-workspace.yaml` l.14 to 17 and l.29: delete Loom's pi-SDK comment, `"@google/genai": false` and Loom's `protobufjs: false`, **before any install** (DL-4008).
- `packages/provider-pi/package.json` l.58: delete upstream's `"@earendil-works/pi-coding-agent": "1.10.0",` from `devDependencies`, **before any install** (DL-4009).

#### Unmarked edits: core lane (13; B.3 "Unmarked files")

- `apps/server/src/ws.ts` l.2308: `providerHealthRegistry` and `sql` bindings in `layerServerConfigWsRpc` (DL-4022).
- `apps/server/src/ws.ts` l.6609: Loom's three DL-89 handlers after `projectsReadFile` in `RemainingWsRpcGroup.of` (DL-4022).
- `apps/server/src/ws.ts` l.6864: the DT-59 comment above `vcsRemoveWorktree` (DL-4022).
- `apps/server/src/orchestration-v2/ProjectionStore.ts` l.9779 to 9781: `'%"attachmentId"%'` joins `hasRenderMarker` (B.3 hunk 4).
- `apps/server/src/orchestration-v2/ThreadSettlementService.ts` l.518 to 523: `awaitsLookup` becomes `needsPullRequestLookup` plus the branch filter (B.3).
- `apps/server/src/binCli.ts` l.140: `goalCommand` and `loomMigrateCommand` in `LoadedCliSubcommand` (DL-4024).
- `apps/server/src/binCli.ts` l.248: lazy `goal` and `loom-migrate` descriptors (DL-4024).
- `apps/server/src/scheduledTasks/ScheduledTaskService.ts` l.2181: `saveTaskInTx` input typed `ScheduledTaskUpsertWithAuthor` (B.3).
- `apps/server/src/mcp/toolkits/workstream/families.ts` l.10: import `HomeWidgetToolkit` (DL-4011).
- `apps/server/src/mcp/toolkits/workstream/families.ts` l.167: `HomeWidgetToolkit` in `UPSTREAM_WITHHELD_TOOLS` (DL-4011).
- `apps/server/src/orchestration-v2/ContextHandoffService.ts` l.456 and l.461: the Reply and Thread pointers lose the `t3_thread_read` recipe, marked (DL-4043).
- `apps/server/src/checkpointing/CheckpointStore.ts` l.166: `refuseForeignHomeCwd("CheckpointStore.prepareProjectCheckpoint", cwd)` first in `prepareProjectCheckpoint` (DL-4054).
- `apps/server/src/orchestration-v2/restartSteerPrompt.ts` l.71: `input.session.driver === "pi"` replaces `input.senderNote === false` (DL-4025).

#### Unmarked edits: pi lane (20; B.4 "Unmarked files", B.3 "Tests in this zone")

- `packages/provider-pi/src/server/mcpExtension.ts`: the port of Loom's nine edits, marked (DL-4012; B.4's port row).
- `packages/provider-pi/src/server/adapter.ts` l.2763 to 2767: no `return` after `loomHooks.toolCallWriting(...)` (DL-4013).
- `packages/provider-pi/src/server/adapter.ts` l.1568: `else` becomes `else if (phase !== "stream")` (B.4 row "edit @1568").
- `packages/provider-pi/src/server/adapter.ts` l.375 to 382, l.2855 to 2861, l.4642: delete `loomTokens` (DL-4014).
- `apps/server/src/loom/economics/UsageLedgerReactor.ts` l.35: treat `usageStatus === "unavailable"` as no usage (DL-4014).
- `apps/server/src/provider/ProviderInstanceRegistryHydration.ts` l.36: import from `@t3tools/provider-acp-registry/server/driver` (D.3 row 2).
- `packages/provider-pi/src/server/mcpApps.loom.ts` l.130, 136, 145, 225: drop `V2` from the four `ProviderAdapter.ProviderAdapterV2…` names (DL-4016).
- `apps/server/src/mcpApps/McpAppWake.loom.ts` l.46: `ProviderAdapterSessionRuntime` (DL-4016).
- `packages/provider-pi/src/server/loomAdapterHooks.loom.ts` l.2, l.5: `PiAdapter` in the comments (DL-4016).
- `apps/server/src/orchestration-v2/ProviderSessionManager.ts` l.289: `ProviderAdapter.ProviderAdapterSessionRuntime`, after the core lane's hunk (DL-4016; §7.3 row).
- `apps/server/src/usage/UsageLimitSources.test.ts` l.69 to 74: Loom's `ServerConfig.layerTest(…)` in `layerUsageTestEnv` (B.4 hunks 2 to 8).
- `apps/server/src/orchestration-v2/CheckpointCaptureService.test.ts` l.94 and l.1043 to 1045: one `layerNoLoomWorkstream` in `layerNoTrackedFolders`, the old `Layer.mock` gone (DL-4046).
- `apps/server/src/orchestration-v2/CheckpointService.test.ts` l.99 to 101: the same (DL-4046).
- `apps/server/src/orchestration-v2/ProjectionControlReads.test.ts` l.35: inline `layerEnvironmentIdentity` (its UD test kit goes).
- `apps/server/src/orchestration-v2/ProjectionControlReads.test.ts` l.324 to 327: Loom's plans-row insert replaces the obsolete transcript insert (hunk 1 row).
- `apps/server/src/ws.test.ts` l.41: delete `LOOM_WS_METHODS` (hunk 1 row).
- `apps/server/src/mcpApps/McpAppRequests.test.ts` l.30: delete the `RuntimePolicy` import.
- `apps/server/src/orchestration-v2/ShellStream.test.ts` l.105 to 128: delete the Loom case #727 cuts (DL-4047).
- `apps/server/src/serverRuntimeStartup.test.ts` l.474 to 481: delete "uses the Pi default model…" (#727's verdict, DL-4047).
- `apps/server/src/serverRuntimeStartup.test.ts` l.464 to 469: `LoomStore.layer` and the `WorkstreamDispatcher` stand-in in `layerStartupDependencies`'s final `Layer.mergeAll` (hunk 3 row).

#### Unmarked edits: web lane (42; B.6, B.7, B.8 "Unmarked files")

- `apps/web/src/loom/threadShells.ts` (new): `useThreadShells(enabled = true)` over `environmentThreadShells.threadShellsAtom`, written first (DL-4026; B.8 LI-1).
- `apps/web/src/loom/workstreamState.ts` l.18: import `useThreadShells` from `./threadShells` (LI-1).
- `apps/web/src/components/GoalTasksPanel.tsx` l.27: import it from `../loom/threadShells` (LI-1).
- `apps/web/src/loom/ControlDigestRow.tsx` l.13, l.55: upstream's `useQuietThreadShells()` from `~/state/entities` (LI-1).
- `apps/web/src/components/chat/OpenInPicker.tsx` l.44, l.106: delete Loom's doubled `useAtomValue` import; read `remoteEditorSshHost` through a selector (DL-4053).
- `apps/web/src/components/files/FilePreviewPanel.tsx` l.76: delete Loom's doubled `type ReactNode` (DL-4053).
- `apps/web/src/components/Sidebar.tsx` @4116, @4140: Loom's row `onHighlight`s call `highlightSearchResult(index, false)` (DL-4036; SB-1).
- `apps/web/src/components/Sidebar.tsx` @4088: `threadSearchRows.length > 0` (DL-4036; SB-2).
- `apps/web/src/loom/sidebarGoalActions.ts` l.41: forward `options?: { minWidth: number }` to `api.contextMenu.show` (SB-3).
- `apps/web/src/components/Sidebar.logic.loom.ts` l.20: `loomTopStatus` returns upstream icons for all five reasons (DL-4035; SR-1).
- `apps/web/src/components/sidebar/SidebarThreadRow.tsx` @840: Loom's flag arm after the connection check in `resolveSidebarThreadStatus` (DL-4035; SR-2).
- `apps/web/src/components/sidebar/SidebarThreadRow.tsx` @875: `pendingSince` on `ThreadTopStatusLabel` (SR-3).
- `apps/web/src/components/Sidebar.logic.ts` @49: delete the `sidebarTopLevelThreads` import (SL-1).
- `apps/web/src/hooks/useSidebarProjectGroups.ts` l.16, l.77: `sidebarTopLevelThreads(rawThreads)`, marked, and its import (DL-4037; SL-2).
- `apps/web/src/hooks/useThreadActionMenu.ts` @58: delete the `readHasLoomChildren` import (TAM-1).
- `apps/web/src/components/CommandPaletteThreadItems.tsx` @335: `formatRelativeTimeLabel(match.updatedAt, messages)` (DL-4027; CP-1).
- `apps/web/src/loom/ArchivedThreadStatusLine.tsx` l.7, l.24: relative time from `@t3tools/client-runtime/relative-time` with a resolver (DL-4027; LI-2).
- `apps/web/src/loom/SpendTableView.tsx` l.11, l.150: the same (LI-2).
- `apps/web/src/loom/review/AuthorCard.tsx` l.41, l.115, l.342: the same; `rowOf` gains a `messages` parameter (LI-2).
- `apps/web/src/loom/threadSearchPaletteItems.tsx` l.15, l.67 and `apps/web/src/components/CommandPalette.tsx` @2342: `messages` passed in (LI-2).
- `apps/web/src/components/files/FilePreviewPanel.tsx` l.183, l.1562: the `.mdx` renderer's `baseDir` from `fileMarkdownBaseDir` (DL-4033).
- `apps/web/src/components/files/mdx-plan/planDocument.ts` l.5, l.29 to 34: delete `documentBaseDir` and its import (DL-4033).
- `apps/web/src/components/diffs/AnnotatableCodeView.tsx` l.318: MDX-anchor guard in upstream's early exit (DL-4032).
- `apps/web/src/components/diffs/AnnotatableCodeView.tsx` l.359: `comment.kind !== "line" ||` first in the `commentsByFilePath` filter (DL-4032).
- `apps/web/src/components/diffs/AnnotatableCodeView.tsx` l.427: the edit flag in `versionInput` (B.7 hunk 4).
- `apps/web/src/components/diffs/AnnotatableCodeView.tsx` l.527: the card's Comment hands its question to `draftTextStore` (DL-4032).
- `apps/web/src/components/diffs/AnnotatableCodeView.tsx` l.592: line selection locks once commenting (DL-4032).
- `apps/web/src/reviewCommentContext.ts` l.548: `RelocationRecord.result` is `LineReviewCommentContext | null` (B.7).
- `packages/terminal-ghostty/src/links.ts` l.47 to 49, l.249, l.396: Loom's comment and three marked exports (DL-4031).
- `apps/web/src/loom/chatPathScan.ts` l.2: import from `@t3tools/terminal-ghostty/links` (DL-4031).
- `apps/web/src/loom/documentViewer/main.tsx` l.8, l.12: `import "~/i18n/initializeI18n";`, the call deleted (#54122).
- `apps/web/src/loom/rightPanelWidth.ts`: `useCarriedPanelWidth(storageKey: string | undefined)` (DL-4034).
- `apps/web/src/composer-logic.ts` l.15: import shared's detector as `detectSharedComposerTrigger` and its type as `SharedComposerTrigger` (DL-4028; B.6 hunk 1).
- `apps/web/src/components/chat/MarkdownThreadLink.tsx` l.90 to 98, l.172 to 184: `useThreadLinkShellSummary`; render `ThreadMention` from a ref (DL-4029; B.6 edit 1).
- `apps/web/src/loom/ThreadMention.tsx` l.195 to 225: drop the `thread` prop; read status, project and role through atoms (DL-4029; B.6 edit 2).
- `apps/web/src/loom/previewAnnotationPicks.ts` l.44 to 53: `usePreviewSurfaceAnnotating` selects the tab itself (DL-4029; B.6 edit 3).
- `apps/web/src/loom/review/FileChangeView.tsx` l.633: `aria-keyshortcuts="[ ]"` for `data-loom-keys="[]"` (DL-4052).
- `apps/web/src/loom/context-viz/timeline/timelineWheel.ts` (new): `origin/main`'s deleted `timelineMinimapWheel.ts`, one import re-pointed (B.6 edit 6).
- `apps/web/src/loom/context-viz/timeline/Rail.tsx` l.11: import `forwardWheelToTimeline` from `./timelineWheel` (B.6 edit 6).
- `apps/web/src/loom/conversationJump.ts` l.69 to 72: fill history gaps before landing a jump (#54974; B.6 edit 10).
- `apps/web/src/preview/fileChangeViewFixtures.tsx` l.16, l.73: `ClaudeAdapter.ts` for `ClaudeAdapterV2.ts`; without it `/preview` does not load (DL-4016).
- `apps/web/src/lib/composerContextRecords.test.ts` l.12: import `formatInlineContextReference` from `@t3tools/client-runtime/composer-editor/inline-context-references` (#58484; B.6 edit 11).

#### Unmarked edits: platform lane (30; B.5, B.9, B.10 "Unmarked files")

- `packages/client-runtime/src/state/environmentShells.ts` @1183: `loom: true as const` first in `omission` (DL-4021, edit e; apply e to a, bottom-up).
- `packages/client-runtime/src/state/environmentShells.ts` after @607: Loom's 20 item-routing lines from `origin/main`'s `shell.ts` l.601 to 620 (edit d).
- `packages/client-runtime/src/state/environmentShells.ts` @339: the `snapshot.goals` clause closing the skip-persist condition (edit c).
- `packages/client-runtime/src/state/environmentShells.ts` after @39: Loom's three store imports (edit b).
- `packages/client-runtime/src/state/environmentShells.ts` after @9: Loom's three `isLoom…ShellStreamItem` imports (edit a).
- `packages/client-runtime/testkit/FakeHost.ts` @428: `remoteEditorSshHost: null, // loom:` after `availableEditors: [],` (B.9).
- `packages/client-runtime/testkit/story/Shell.ts` @81: `loom: true, // loom:` in `SHELL_WIRE_FLAGS` (B.9, with DL-4021).
- `apps/server/src/vcs/GitVcsDriverCore.ts` l.5086: the foreign-home guard as the first line of `saveIndexRefresh`, returning `false` (DL-4018).
- `apps/server/src/vcs/GitVcsDriver.ts` l.3454 to 3456: delete Loom's unmarked comment above `deleteCheckpointRefs:` (DL-4019).
- `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` l.80 to 125: three marked Loom stubs in `makeTestWorkflowService` (B.5).
- `apps/server/src/vcs/VcsStatusBroadcaster.test.ts` l.199: delete the `remoteStatusReusedDetails` line (#58044).
- `apps/server/src/pullRequest/PullRequestWatchService.test.ts` l.183 to 189: a `getThreadShell` override spreading `options.workstream` (DL-471).
- `apps/server/src/assets/AssetAccess.test.ts` l.169 to 192: the `storedScreenshotItem` event (B.5).
- `apps/server/testkit/ProviderReplayHarness.ts` l.22: specifier `"../src/environment/ServerEnvironment.ts"` (#55708).
- `apps/server/benchmarks/WireTransferBenchmarkLayers.integration.ts` l.513: `resolveRemoteStatusRepository: () => Effect.succeed(null), // loom:` (B.5).
- `apps/server/benchmarks/WireTransferBenchmarkLayers.integration.ts` l.777: Loom's stub block and nine imports, moved from the test file (B.5).
- `apps/server/src/background/KeepAwake.ts` l.152 to 153 and `holdUnlessRefused`: drop the two `export`s, only if #727 has not landed (B.5).
- `apps/mobile/src/features/threads/threadList.ts` @58 to @65: alias client-runtime's status names as `resolveUpstream…` / `UpstreamThreadListStatus` (DL-4038; B.10 edit 1).
- `apps/mobile/src/features/threads/threadList.ts` @614 to @623: `"v2-search-…"` becomes `"list-search-…"` (DL-4038).
- `apps/mobile/src/features/threads/thread-list-items.tsx` @47, @1643: alias Loom's import as `resolveUpstreamThreadListRowStatus` and use it for emphasis (DL-4038; B.10 edit 2).
- `apps/mobile/src/features/threads/thread-list-items.tsx` l.56, l.2499: `formatCompactRelativeTime(pendingQuestion.since, m)` (DL-4027).
- `apps/mobile/src/features/threads/thread-list-items.tsx` l.271 to 298: Loom's four flag entries take upstream's filled glyphs (DL-4035; B.10 edit 7).
- `apps/mobile/src/features/threads/ThreadFeed.tsx` @4177: rename Loom's split body to `openMarkdownLinkTarget` and its four calls (B.10 edit 3).
- `apps/mobile/src/features/threads/PendingUserInputCard.tsx` l.29, l.137 to 141, l.255 to 258: `<RelativeTime … sentence={askedAgo} />` (DL-4027; B.10 edit 4).
- `apps/mobile/src/features/threads/ShelllessSearchResultRow.loom.tsx` l.10, l.85: `<RelativeTime timestamp={match.updatedAt} />` (DL-4027).
- `apps/mobile/src/features/threads/ShelllessSearchResultRow.loom.tsx` l.11: `./thread-list-row-appearance` (DL-4038).
- `apps/mobile/src/features/threads/SubThreadSearchResultRow.loom.tsx` l.13: `./thread-list-row-appearance` (DL-4038).
- `apps/mobile/src/features/threads/WorkstreamBadge.loom.tsx` l.27: `./thread-list-row-appearance` (DL-4038).
- `apps/mobile/src/features/home/HomeScreen.tsx` @602 to @620, @842, @856: Loom's joined list and renderers on upstream's names (DL-4038; B.10 Home hunk 4).
- `apps/mobile/src/features/threads/threadListV2.loom.test.ts` l.11 to 15: import `buildThreadListItems`, `resolveThreadListRowStatus`, `resolveThreadListStatus` from `./threadList` and rename the four calls, in place (Rule T keep; the lead's `git mv` follows).

#### Unmarked edits: lead, closing (11; B.2, D.7 rows 15 and 16)

- `AGENTS.md` l.98: back to `HEAD`'s lead-in, by taking `HEAD`'s whole file (DL-4044).
- `git rm` of `apps/server/src/orchestration-v2/ProjectSettingsUpgrade.integration.test.ts` (UD).
- `git rm` of `apps/server/src/orchestration-v2/ProviderTurnStartService.testkit.ts` (UD; after the pi lane's inline).
- `git rm` of `apps/server/src/serverRuntimeStartup.autoPull.test.ts` (UD).
- `git rm` of `apps/server/stories/sender-note.loom.story.ts` (AU; S2a's one-off proof recreates it later).
- `git rm` of `apps/web/src/terminal-links.ts` (UD; DL-4031).
- `git rm` of `packages/client-runtime/src/rpc/session.test.ts` (UD).
- `git rm` of `packages/client-runtime/src/state/commandPermissions.test.ts` (UD; not conflicted if #727 landed).
- `git rm` of `packages/client-runtime/src/state/shell-sync.test.ts` (UD).
- `git rm` of `packages/client-runtime/src/state/wireEfficiency.test.ts` (UD).
- `git mv apps/mobile/src/features/threads/threadListV2.loom.test.ts apps/mobile/src/features/threads/threadList.loom.test.ts` (DL-4038).

#### Unmarked edits: S2a (29; after the merge commit)

- `oxlint-plugin-t3code/legacy-mock-soup-allowlist.loom.json`: add `loomOrchestratorLayer.ts`, `handlers.testkit.ts`, `mcpHttp.testkit.ts`, `runtimeLayer.loom.test.ts`; drop entries for deleted files (DL-4046; `s2-lint-conformance.md` step 1).
- `apps/server/src/loom/testkit/loomOrchestratorLayer.ts` l.39, 42, 45, 121: V2 names, `CodexAdapterSupport.ts`, the moved fixtures (DL-4016; re-point table).
- `apps/server/src/mcp/toolkits/workstream/mcpHttp.testkit.ts` l.61, l.149: `HandoffTestkit.layerUnused` gone (D.1 row 18).
- `apps/server/src/mcp/toolkits/workstream/handlers/handlers.testkit.ts`: what `vp run check` names after step 1 (`s2-lint-conformance.md` step 2).
- `apps/server/src/dev/seedWorkstream.ts` l.63, 66 to 68, 72: `CodexProviderCapabilities` from `CodexAdapterSupport.ts`, `ProviderAdapter`, `ProviderAdapterEvent`, `../../testkit/ProviderReplayHarness.ts` (DL-4016).
- `apps/server/src/orchestration-v2/runtimeLayer.loom.test.ts` l.18 to 22, l.66, l.70: `ProviderAdapter*` types, `CodexProviderCapabilities`, `layerNoTaskFolders` from `../../testkit/ProviderTurnStartFixtures.ts` (the composer guard).
- `apps/server/src/orchestration-v2/Orchestrator.loom.steerFollowUp.test.ts`: V2 names and moved imports (re-point table).
- `apps/server/src/orchestration-v2/ProviderSessionManager.loom.test.ts`: the same; plus one long-cache idle case through `requestIdleRelease` if none survives (B.3 S2).
- `apps/server/src/orchestration-v2/ThreadDeletion.loom.test.ts`: the same (gone if #727 landed).
- `apps/server/src/mcpApps/McpAppWake.loom.test.ts` l.60, 70, 114: V2 names through the namespace (gone if #727 landed).
- `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts`: new names, `PiDriver` from `@t3tools/provider-pi/server/driver`, the hooks case opens a session (B.4).
- `packages/provider-pi/src/server/adapter.loom.test.ts` l.12, l.49: `makeFakePiAdapter`, `ProviderAdapterEvent` (DL-4016).
- `packages/provider-pi/src/server/mcpExtensionSource.loom.test.ts` l.43 to 48: load through `mcpExtensionScript` from `./mcpBridge.testkit.ts` (B.4).
- `apps/server/src/loom/projection/loomProjection.test.ts` and `apps/server/src/persistence/ToolOutputImageReclaim.loom.test.ts`: `../../testkit/ProjectionReplay.ts` (unless #727 deleted the second).
- `apps/server/src/loom/workstream/consult.test.ts` and `apps/server/src/mcp/toolkits/workstream/capabilities.test.ts`: `apps/server/testkit/PullRequestFixtures.ts` (D.1 row 17).
- `apps/server/src/git/GitWorkflowService.loom.test.ts` and `apps/server/src/workspace/restoreMissingWorktree.loom.test.ts`: `layerRealGit` from `ProviderTurnStartFixtures.ts`, unless #727 deleted them (named drops).
- `apps/server/src/cli/goal.test.ts` l.22 and `apps/server/src/cli/loomMigrate.loom.test.ts` l.25: `runCliWith(args, { version: "0.0.0" })`, unless #727 deleted them (DL-4024).
- `apps/server/src/orchestration-v2/CheckpointRollbackService.taskFolder.test.ts` l.126: `Layer.mock(LoomStore.LoomStoreV2)` becomes `Layer.succeed(LoomStore.LoomStoreV2, { getWorkstream: () => Effect.succeed(null) } as never)` (DL-4046; `s2-lint-conformance.md` step 4).
- `apps/server/src/mcp/toolkits/workstream/registration.test.ts` l.156, 192, 264: 29 tools to 28 (#731).
- `apps/server/src/mcp/toolkits/workstream/families.test.ts` l.10, l.130 to 142: `HomeWidgetToolkit` in the hand list, only if #727 has not landed (DL-4011).
- `apps/server/src/cli/usage.test.ts` l.109: `remoteEditorSshHost: null, // loom:` (B.9).
- `apps/server/src/ws.test.ts`: `provideLoomShellServices` at each shell-stream call site the check names; `ProviderHealthRegistryLive` in `makeLayerConfigSources` (DL-4022).
- `apps/server/src/provider/AgentContextBudget.test.ts`: `loomToolkitServiceStubs()` in upstream's harness (B.4).
- `apps/server/src/provider/agentContextBudget.json`: re-measured from that test's failing assertion (DL-1654).
- `apps/server/src/cli/loomMigrate.loom.ts` l.202 to 205: `"orchestration_v2_projection_turn_item_ordinal_buckets"` in `TRIGGER_MAINTAINED_TABLES`, with its test (DL-4041).
- `apps/server/stories/sender-note.loom.story.ts`: recreated from `origin/main`, run once, deleted, result in a DL row (DL-4025, DL-4047).
- `apps/server/src/vcs/VcsStatusBroadcaster.test.ts`, `WorkspaceEntries.test.ts`, `WorkspaceFileSystem.test.ts`, `keybindings.test.ts`: the Loom cases #727 deletes, only if #727 has not landed (B.5; named drops).
- `knip.jsonc` l.210 to 211: delete the pi `ignoreDependencies` only if knip reports it unused.
- `apps/server/src/orchestration-v2/runtimeLayer.test.ts` l.79: compiles once `loomOrchestratorLayer.ts` does (Appendix C).

#### Unmarked edits: S2b (3; after the merge commit)

- `apps/web/src/markdown/wordsHast.test.ts` l.473 to 505: `changeRequest: { provider, url, autolinks }` as upstream's own case (#23501; gone if #727 landed).
- `apps/web/src/loom/ThreadMention.test.ts`: follows the web lane's `ThreadMention.tsx` edit, only if #727 has not landed (B.6).
- The document linter's fix, first, only if the lead's run fails (B.2).

**Everything else unmarked is S2's**, named in each zone file's "Left for the
integration tracks", in [`s2-lint-conformance.md`](s2-lint-conformance.md)
and in Appendix D.8's expected type errors.

### 7.4 New upstream files and directories: take verbatim

New this week, taken as upstream wrote them (checked with `git ls-tree -r -d` at the two commits; S0's evidence:
`.artifacts/pull20-measure/findings/cfg.md` §2.7 and `findings/sweep.md`): two
workspace packages, `packages/terminal-ghostty` (#58484: the Ghostty terminal
out of `apps/web`, source only, bundled through `apps/web`'s import) and
`infra/state-key` (#56763: upstream's state secrets; installs with `infra/*`,
never built or run by Loom); migrations **138 to 173** and the tests of 161
and 163 (§5.5; migration 163's CJK index stays as shipped, DL-4042);
`apps/server/{testkit,stories,replays,benchmarks}` (#55708, #55682: the
moved test tree); `apps/server/src/mcp/toolkits/homeWidgets/` (withheld by
DL-4011, no edit inside); `apps/server/src/policy/fixtures/`;
`packages/client-runtime/{testkit,stories,benchmarks}` and
`src/composerEditor/` (#57011, #58484); `packages/shared/src/htmlRender/`
with its generated `assets.generated.ts` (#57576; D.5);
`apps/web/src/components/recentThreads/` (the Ctrl+Tab switcher, which reads
`resolveSidebarThreadStatus` and so shows Loom's flags through SR-2);
`evals/prompt-suggestions/` (S2a type-checks it); `infra/relay/{stories,
testkit}` and two relay migrations; `apps/mobile/assets/splash` and
`welcome-motion`; `apps/mobile-nitro/` additions (inert for Loom's build;
S2b records it); `.github/actions/build-nitro-android`;
`vite.i18n-audit.config.ts`; the translation catalogues; `.repos/` (merges
clean). Upstream's `legacy-mock-soup-allowlist.json` stays upstream's, with
no Loom path (DL-4046).

**The exceptions: new upstream files that must receive Loom lines.** Git
added each with none of Loom's lines, so the lane writes them by hand, each
`// loom:`-marked, and §7.5 proves each:

- `packages/provider-pi/src/server/mcpExtension.ts` (#61862): the nine-edit
  port (pi lane, DL-4012).
- `packages/client-runtime/src/state/environmentShells.ts` (#57524): edits
  (a) to (e) (platform lane, DL-4021).
- `packages/terminal-ghostty/src/links.ts` (#58484): three exports (web
  lane, DL-4031).
- And three new upstream test files that take one Loom stand-in each so
  Loom's production shape type-checks (platform lane):
  `packages/client-runtime/testkit/FakeHost.ts`,
  `packages/client-runtime/testkit/story/Shell.ts` and
  `apps/server/benchmarks/WireTransferBenchmarkLayers.integration.ts`.

`apps/web/src/hooks/useSidebarProjectGroups.ts` (SL-2) and
`apps/server/testkit/ProviderReplayHarness.ts` (l.22) are not new: they
existed at the base, one as an upstream-only file and one moved by Git with
Loom's lines in it.

### 7.5 What Gate 1 reads

Gate 1 is **one reviewer** (§2.2), read-only on the merge commit, in this
order. The total is **139 "reads" rows** across B.1 to B.10 and B.3's test
rows (each zone file's opening paragraph states its count): B.1 4, B.2 1,
B.3 source 25, B.3 tests 12, B.4 16, B.5 10, B.6 18, B.7 9, B.8 20, B.9 3,
B.10 21. Last pull had 104; more of this pull's resolutions compile while
dropping a Loom behaviour, and most have a one-line proof, so the reviewer
runs the proofs first and reads second.

**Step 1, the tree check** (`13-tooling.md`; after the merge commit only, not
run in S0):

```sh
TREE=$(git -c merge.renameLimit=30000 merge-tree --write-tree --no-messages HEAD^1 HEAD^2 | head -1)
git diff --name-only "$TREE" HEAD -- . ':!.repos'
```

It must list only the 139 paths of Appendix B, §7.3's unmarked files and the
files a DL row names. Anything else was edited by hand outside S1's brief. Run
on pull 19's merge commit as a check of the recipe, it listed 170 paths.

**Step 2, the scripted proofs.** From the worktree root, after the merge
commit. Each command was run once as written in the trial worktree
(`/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial`, read-only,
22 Dec); "Trial" is what it printed there, before the merge, and "After" is
what it must print. Two longer recipes are cited by step: B.1 step 6 (the
`pnpm-workspace.yaml` parse; run from the S0 root on the trial's file it
exits 1, its first line "Map keys must be unique at line 35, column 3:") and
B.1 step 9 (the manifest check; in the trial it exits 1: four unparsable
conflicted manifests and pi in two sections of `packages/provider-pi/package.json`);
after, both exit 0 with no output. A proof that fails names the lane that
owns its row. In the table `\|` stands for a pipe (type `|`); every regex with alternation in it is extended (`-E`), so the typed command works as written.

| # | Proof | Command (from the worktree root, after the merge commit) | Trial | After |
| ---: | --- | --- | --- | --- |
| 1 | One `protobufjs` key (DL-4008) | `grep -c 'protobufjs' pnpm-workspace.yaml` | 3 | 1 |
| 2 | Pi listed once (DL-4009) | `grep -c '"@earendil-works/pi-coding-agent"' packages/provider-pi/package.json` | 2 | 1 |
| 3 | Workspace and manifests parse | B.1 steps 6 and 9 | exit 1, exit 1 | exit 0, exit 0 |
| 4 | Loom's three patch hashes are `HEAD`'s | B.1 step 13, first check (`P=…; diff …`) | one extra line (the conflicted lockfile lists `@pierre/diffs` twice), exit 1 | no output, exit 0 |
| 5 | Loom's exclusions inside `untranslatedCopy` (DL-4010) | `sed -n '/^export const untranslatedCopy/,/^};/p' vite.config.ts \| grep -c loom` | 0 | 4 |
| 6 | One translation-lint override (DL-4010) | `grep -c '"t3code/no-untranslated-copy"' vite.config.ts` | 2 | 1 |
| 7 | `AGENTS.md` is `HEAD`'s (DL-4044) | `grep -c 'Surface Parity' AGENTS.md`; and `git diff HEAD~1 -- AGENTS.md` (after only) | 1 | 0; empty |
| 8 | B.2's unions keep Loom's lines | `grep -c loom docs/user/providers-claude.md docs/user/source-control.md evals/README.md` | 2, 10, 6 | 2, 10, 6 |
| 9 | Checkpoint prepare guarded (DL-4054; D.7 row 12) | `git grep -n -A3 'const prepareProjectCheckpoint' -- apps/server/src/checkpointing/CheckpointStore.ts \| grep refuseForeignHomeCwd \| wc -l` | 0 | 1 |
| 10 | Widget tools withheld (DL-4011) | `grep -c 'HomeWidgetToolkit' apps/server/src/mcp/toolkits/workstream/families.ts` | 0 | 2 |
| 11 | No `t3_thread_read` recipe in hand-offs (DL-4043) | `grep -c 't3_thread_read(' apps/server/src/orchestration-v2/ContextHandoffService.ts` | 2 | 0 |
| 12 | Sender note reads the driver (DL-4025) | `grep -c 'input.session.driver === "pi"' apps/server/src/orchestration-v2/restartSteerPrompt.ts`; `git grep -n 'senderNote' -- apps/server/src \| wc -l` | 0; 3 | 1; 0 |
| 13 | Pi's per-thread idle value passed (DL-4023) | `grep -c 'entry.mcpAppWakeIdleMs ?? entry.idleTimeoutMs' apps/server/src/orchestration-v2/ProviderSessionManager.ts` | 1 (trial l.2187, Loom's side of hunk 3) | 1, inside upstream's `checkWhenIdle(` call (read the line) |
| 14 | `t3 goal`, `t3 loom-migrate` lazy (DL-4024) | `grep -cE 'name: "goal"\|name: "loom-migrate"' apps/server/src/binCli.ts` | 0 | 2 |
| 15 | Settlement lookup follows upstream | `grep -c 'needsPullRequestLookup(thread) &&' apps/server/src/orchestration-v2/ThreadSettlementService.ts` | 0 | 1 |
| 16 | No old CLI server path (D.7 row 10) | `git grep -n -E '"\./cli/server\.ts"' -- apps/server/src \| wc -l` | 1 | 0 |
| 17 | Retired and Superseded pi lines gone (DL-3793, DL-4014) | `grep -cE 'loom-bg-job\|loomTokens' packages/provider-pi/src/server/adapter.ts` | 14 | 0 |
| 18 | Heartbeat no longer returns early (DL-4013) | `grep -A1 'loomHooks.toolCallWriting' packages/provider-pi/src/server/adapter.ts \| grep -c 'return;'` | 1 | 0 |
| 19 | Pi extension carries Loom's lines (DL-4012) | `grep -c loom packages/provider-pi/src/server/mcpExtension.ts` | 0 | at least 15 (B.4's edits (a) to (i): 15 lines containing `loom`) |
| 20 | No T3 prompt text for pi (DL-905, DL-4012) | `grep -cE 'ORCHESTRATION_INSTRUCTIONS\|PULL_REQUEST_LINKING\|BROWSER_INSTRUCTIONS' packages/provider-pi/src/server/mcpExtension.ts packages/provider-pi/src/server/mcpExtensionSource.ts` | 3, 6 | 0, 0 |
| 21 | Withheld tools reach the extension (D.7 row 2) | `git grep -n 'LOOM_HIDDEN_TOOLS' -- packages/provider-pi/src/server/mcpExtension.ts packages/provider-pi/src/server/mcpExtensionSource.ts` | three lines, all in `mcpExtensionSource.ts` | the `piMcpConfig` key, and its read in `mcpExtension.ts` |
| 22 | Usage ledger ignores empty pi turns (DL-4014) | `grep -c 'usageStatus === "unavailable"' apps/server/src/loom/economics/UsageLedgerReactor.ts` | 0 | 1 |
| 23 | No V2 adapter name in Loom production code (D.7 row 1) | `git grep -n -E '\bProviderAdapterV2[A-Za-z]*\b\|\bmakePiAdapterV2\b\|\bPiAdapterV2Driver\b\|\bCodexProviderCapabilitiesV2\b\|Adapters/(Codex\|Claude)AdapterV2\.ts' -- apps packages ':!*.test.ts' ':!*.testkit.ts' ':!apps/server/src/loom/testkit' ':!apps/server/src/dev' \| wc -l` | 8 | 0 |
| 24 | Drivers from the `/driver` subpaths (D.7 row 8) | `git grep -n -E 'provider-acp-registry/server"\|\{ PiDriver[^}]*\} from "@t3tools/provider-pi/server"' -- apps/server/src ':!*.test.ts' \| wc -l` | 2 | 0 |
| 25 | Migration gate on both ledgers (DL-3513, DL-4017) | `grep -n 'BUILD_MIGRATION_HEAD \|\| (yield\* hasPendingLoomMigrations())' apps/server/src/persistence/Sqlite.ts` | one line, l.133 (Loom's side) | one line, inside upstream's `temp_store = FILE` block |
| 26 | Index swap guarded inside `saveIndexRefresh` (DL-4018; D.7 row 13) | `git grep -n -A8 'const saveIndexRefresh = ' -- apps/server/src/vcs/GitVcsDriverCore.ts \| grep -c refuseForeignHomeSideEffect` | 0 | 1 |
| 27 | Upstream's migration list untouched | `git diff --quiet a2c6aa2394b46c8830c8734fe9123af3617a30bf -- apps/server/src/persistence/Migrations.ts && echo same` | same | same |
| 28 | Loom's ledger head | `grep -oE 'Migration10[0-9]{2}\b' apps/server/src/persistence/LoomMigrations.ts \| sort -u \| tail -1` | Migration1078 | Migration1078, or the head a catch-up brought |
| 29 | Moved harness import fixed (D.7 row 9) | `git grep -n '"../../environment/ServerEnvironment.ts"' -- apps/server/testkit \| wc -l` | 1 | 0 |
| 30 | One `useAtomValue` import (DL-4053) | `grep -c '^import { useAtomValue } from "@effect/atom-react"' apps/web/src/components/chat/OpenInPicker.tsx` | 2 | 1 |
| 31 | One `type ReactNode` (DL-4053) | `grep -c 'type ReactNode' apps/web/src/components/files/FilePreviewPanel.tsx` | 2 | 1 |
| 32 | `!` trigger in web only (DL-4028; D.7 row 4) | `git grep -n '"thread"' -- apps/web/src/composer-logic.ts \| wc -l`; `git grep -n -i 'loom' -- packages/shared/src/composerTrigger.ts \| wc -l` | 2; 0 | at least 1 (the Loom kind); 0 |
| 33 | Terminal link exports re-homed (DL-4031; D.7 row 5) | `git grep -n -B1 -E 'export (const\|function) (URL_PATTERN\|FILE_PATH_PATTERN\|trimClosingDelimiters)' -- packages/terminal-ghostty/src/links.ts \| grep -c loom`; `git grep -n '~/terminal-links' -- apps/web/src \| wc -l` | 0; 1 | 3; 0 |
| 34 | Web Loom-only imports re-homed (D.7 row 6) | `git grep -n -E '~/terminal-links\|timelineMinimapWheel\|ClaudeAdapterV2\|initializeI18n\(\)\|formatRelativeTimeLabel[^;]*timestampFormat\|formatRelativeTimeLabel\([^)]*undefined\|useThreadShells } from "(\.\./\|~/)state/entities"' -- apps/web/src \| wc -l`; `git grep -n 'export function useThreadShells' -- apps/web/src/loom/threadShells.ts \| wc -l` | 13; 0 | 0; 1 |
| 35 | `useThreadShells` callers (DL-4026; B.8 LI-1) | `rg -n 'useThreadShells\b' apps/web/src` | 6 lines in `workstreamState.ts`, `ControlDigestRow.tsx`, `GoalTasksPanel.tsx` | only `loom/threadShells.ts`, `workstreamState.ts`, `GoalTasksPanel.tsx` |
| 36 | Sidebar search on upstream's names (DL-4036; B.8 SB-2) | `rg -n 'threadSearchResultKeys\|setActiveSearchResultIndex\|moveSearchHighlight\|threadSearchResults\b' apps/web/src/components/Sidebar.tsx \| wc -l` | 15 | 0 |
| 37 | Relative time re-pointed (DL-4027; B.8 LI-2) | `rg -n 'from "[^"]*timestampFormat"' apps/web/src/loom \| rg formatRelativeTimeLabel \| wc -l` | 4 | 0 |
| 38 | `data-loom-keys` gone (DL-4052) | `git grep -n 'data-loom-keys' -- apps/web/src \| wc -l` | 3 | 0 |
| 39 | `documentBaseDir` gone (DL-4033) | `git grep -n documentBaseDir -- apps/web/src \| wc -l` | 6 | 0 |
| 40 | Side threads in the project sort (DL-4037; D.7 row 11) | `git grep -n 'loom' -- apps/web/src/hooks/useSidebarProjectGroups.ts \| wc -l` | 0 | 2 |
| 41 | Loom's flags have icons (DL-4035) | `grep -c 'icon: null' apps/web/src/components/Sidebar.logic.loom.ts` | 1 | 0 |
| 42 | Right panel storage version | `grep -n 'RIGHT_PANEL_STORAGE_VERSION =' apps/web/src/rightPanelStore.ts` | `= 18` | `= 18` |
| 43 | Composer records test re-pointed | `grep -c 'inline-context-references' apps/web/src/lib/composerContextRecords.test.ts` | 0 | 1 |
| 44 | Conversation jump fills gaps | `grep -c 'onLoadGap' apps/web/src/loom/conversationJump.ts` | 0 | at least 1 |
| 45 | Shell state moved with Loom's lines (DL-4021; D.7 row 3) | `grep -ci loom packages/client-runtime/src/state/shell.ts packages/client-runtime/src/state/environmentShells.ts` | 19, 0 | 0, 19 |
| 46 | Story wire flag (DL-4021) | `grep -c 'loom: true' packages/client-runtime/testkit/story/Shell.ts` | 0 | 1 |
| 47 | Fake host config | `grep -c 'remoteEditorSshHost' packages/client-runtime/testkit/FakeHost.ts` | 0 | 1 |
| 48 | Phone on upstream's names (DL-4038) | B.10's leftover-name recipe (its fenced block under "Left for the integration tracks"; it carries a BRE `\(…\|…\)` that a table cannot show) | 97 | 0 |
| 49 | `openMarkdownLink` declared once (B.10 edit 3) | `grep -c 'const openMarkdownLink = (' apps/mobile/src/features/threads/ThreadFeed.tsx` | 2 | 1 |
| 50 | Phone imports re-homed (D.7 row 7) | `git grep -n -E 'from "[^"]*(/threadListV2\|thread-list-v2-row-appearance\|use-thread-list-v2-shelf-preferences)"\|\{ relativeTime \}' -- apps/mobile/src ':!*.test.ts' \| wc -l` | 9 | 0 |
| 51 | Phone flags take upstream's glyph (DL-4035) | `grep -c 'person.crop.circle.badge.exclamationmark.fill' apps/mobile/src/features/threads/thread-list-items.tsx` | 1 | 3 |
| 52 | Kept phone test renamed (D.7 row 16) | `git ls-files apps/mobile/src/features/threads/ \| grep -c 'threadList.loom.test.ts'` | 0 | 1 |
| 53 | UD and AU paths removed (D.7 row 15) | `git status --porcelain -- . ':!.repos' \| grep -cE '^(UD\|AU\|DU\|UA\|DD\|AA)'` | 9 | 0 |
| 54 | No conflict marker | `git grep -n -E '^(<<<<<<<\|>>>>>>>)( \|$)' -- . ':!.repos' \| wc -l` | 650 (in 130 files) | 0 (`origin/main` and upstream both print 0) |

Then the `loom`-line sweep of pull 16's
method: every `loom` line on `origin/main` in the 139 paths and §7.3's
unmarked files is present in the merge or named in a DL row; every line
upstream added to those files is present, or named in a DL row or a
zone-file reason.

**Step 3, the silent losses that compile, read first.** Each compiles and
loses a Loom behaviour if resolved wrong; a proof shows the edit was made, not
that it is right. Read these before the other rows, the whole-file moves
first: `mcpExtension.ts` (DL-4012), `environmentShells.ts` (DL-4021), the
phone's `threadList.ts` (DL-4038), `ws.ts`'s per-group layers (DL-4022),
`useSidebarProjectGroups.ts` (DL-4037); then `Sqlite.ts` (DL-4017),
`saveIndexRefresh` (DL-4018), `CheckpointStore.ts` (DL-4054), pi's
`driver.ts` (DL-4015), `adapter.ts` @2763 and hunk 3 (DL-4013, DL-4014),
`UsageLedgerReactor.ts`, `ProviderSessionManager.ts` (DL-4023),
`ThreadSettlementService.ts`, `ContextHandoffService.ts` (DL-4043),
`families.ts` (DL-4011), `orchestrationV2.ts`, `settings.ts`,
`composer-logic.ts` (DL-4028), `MarkdownThreadLink.tsx` with
`ThreadMention.tsx` and `previewAnnotationPicks.ts` (DL-4029),
`MessagesTimeline.tsx`, `SidebarThreadRow.tsx` SR-2 (DL-4035), `Sidebar.tsx`
hunks 7 and 8, `DiffPanel.tsx`, `AnnotatableCodeView.tsx` (DL-4032), LI-1
(DL-4026), and the phone's `HomeScreen.tsx`, `ThreadNavigationSidebar.tsx`
and `PendingUserInputCard.tsx`. What each loses is in Step 4.

**Step 4, every "reads" row, by zone**, with what a wrong resolution looks
like. The rows themselves hold the resolution.

- **B.1 (4):** `package.json` @14 (dropping Loom's three scripts loses `vp
  run dev:seed`); `vite.config.ts` @381 (upstream's line alone lets tests
  commit with an agent's trailers) and @912 (DL-4010: Loom's inline block
  puts Loom's English back in the audit; upstream's alone gives 1,257 lint
  errors); `scripts/dev-runner.ts` @839 (`input.port` reverses Loom's
  busy-port fallback).
- **B.2 (1):** `AGENTS.md` @100 with l.98 (`git diff HEAD~1 -- AGENTS.md` not
  empty means an upstream line came in).
- **B.3 source (25):** `Orchestrator.ts` hunk 2 (an open question that does
  not block holds the thread, or Loom's base reset lines duplicate
  upstream's), hunk 3, the `A` hunk (the sidecar veto lost), hunk 4 (a
  queued Loom control message no longer rides the steer) and hunk 5 (steers
  past an earlier queued Loom message, DL-663); `ProjectionStore.ts` hunks 1
  (consult cards' work groups deferred), 2 (a non-blocking question holds
  the run), 3 (one undecodable row fails the read), 4 with the
  `hasRenderMarker` edit (a deleted thread's tool images stay on disk) and 5
  (the sidecar join's columns or order lost, DL-1650); `ws.ts` hunk 4 (renaming
  `registryProviders` back drops the exhaustion overlay from the first
  config; the other moved lines fail to compile if missed); `ProviderSessionManager.ts` hunks 2 and 3
  (DL-4023); `ProviderTurnStartService.ts` and `restartSteerPrompt.ts`
  (DL-4025: the environment id or the pi skip lost);
  `ThreadSettlementService.ts` with `awaitsLookup` (Loom's "lookup pending"
  disagrees with the lookup); `CheckpointRestoreSafety.ts` hunks 2 and 3 (an
  isolated child's restore refused); `binCli.ts` hunk 1 with the descriptor
  edit (both commands vanish, or `name` does not match); `handlers.ts`
  (upstream's `writes` refuses a scheduled task Loom's `workstream`
  capability allows); `ThreadLaunchService.ts` hunk 3 (a scheduled fire into
  a new thread loses its author); `ProviderRuntimeRecoveryService.ts` @816
  (cancels a stashed steer pi already took); `PullRequestWatchReactor.ts`
  @995 (ends a shipper child's PR watch, DL-474); `ProjectionStore.ts`'s
  `hasRenderMarker` and `ThreadSettlementService.ts`'s `awaitsLookup` are two
  of the three marked unmarked edits, `binCli.ts` the third.
- **B.3 tests (12):** `ws.test.ts` hunk 8 (Loom methods leak into a split
  group) and the merged 1018 adaptation (two active projects on one root);
  `ProjectionControlReads.test.ts` hunks 1 and 2 (the plans row or the
  machine names lost); `ThreadSearch.test.ts` hunk 1 (follows B.3's
  `ThreadSearch.ts` call); `ShellStream.test.ts` hunk 1 (the #727 cut not
  made); `serverRuntimeStartup.test.ts` hunks 2 and 3 and the merged
  foreign-home case (the data-loss guard's only test, and DL-85's fallback
  assertion); the `ProviderTurnStartService.testkit.ts` UD (removed before
  its keep is inlined); the sender-note AU (removed without S2a's proof);
  `shell-sync.test.ts` UD (removed without `Shell.ts`'s `loom: true`).
- **B.4 (16):** `adapter.ts` hunks 2 (calls pi's exit cleared stay open), 3
  (DL-4014), 4 (a pi quota error no longer becomes `usage_limit`), 5 (panel
  notes re-sent on every steer) and the edit @2763 (DL-4013); `driver.ts`
  (DL-4015); `mcpExtensionSource.ts` hunks 1 to 3 and the port row
  (DL-4012: without the port pi gets T3's orchestration, PR-linking and
  browser text, sees Loom's withheld tools, loses Loom's tool prose, and long
  `consult_thread` calls die at pi's five-minute header timeout); `managedProvider.ts` @4 and `usageLimits.ts` @210 (Loom's
  optional fields, or the silent-probe check after upstream's clear);
  `UsageLimitSources.ts` hunks 3 and 4 (the one publish line, and Loom's
  ungated loop, are as the rows give them); `UsageLimitSources.test.ts`
  hunk 5 (the three Loom cases dropped and named); the
  `UsageLedgerReactor.ts` guard.
- **B.5 (10):** `Sqlite.ts` (DL-4017); `DatabaseMaintenance.ts` @400 (thread
  search points at the wrong rows after Reclaim, issue #598; no test catches
  it); `GitVcsDriverCore.ts` hunks 2 (a pre-push failure's detail), 4
  (Loom's private refs reach the branch picker) and 5 (DL-4018);
  `GitVcsDriver.ts` hunk 2 (DL-4019, with the unmarked comment gone);
  `GitWorkflowService.ts` @544 (the auto-pull guard); `keybindings.ts` @616
  (DL-4020: #665's order or the raw-entry write lost); `KeepAwake.ts` hunk 2
  (Loom's latch); `ThreadWorkspaceService.ts` @215 (the move refusal for
  workstream roots).
- **B.6 (18):** `ChatMarkdown.tsx` hunks 1 (signed `.mdx` links stop
  following their author), 3 (a bare filename becomes a live chip) and 5 (a
  stale cached parse); `ChatView.tsx` hunks 1 (re-adding the import undoes
  #57049) and 3 (DL-4034); `ComposerPendingUserInputPanel.tsx` (a folded
  question shows raw markdown); `MarkdownThreadLink.tsx` hunks 1 (copied
  links open the hosted app) and 2 with unmarked edits 1 and 2 (DL-4029);
  `MessagesTimeline.tsx` hunks 1 to 3; `composerFocusRedirect.ts` with
  `FileChangeView.tsx` (`[` and `]` type into the composer, DL-4052);
  `composer-logic.ts` hunks 1 to 3 (deleting `thread` from
  `ComposerCommandMenu.tsx` l.444 to compile removes the `!` menu); unmarked
  edit 3 (`previewAnnotationPicks.ts`).
- **B.7 (9):** `DiffPanel.tsx` hunks 1 to 3 (upstream's classes name a
  container Loom removed; the "Written by" toggle lost);
  `AnnotatableCodeView.tsx` hunks 1, 4, 5 and 6 (inline editing off, the
  card never learns the selection, Loom's copy of the draft box back);
  `FileMarkdownPreview.tsx` hunk 2 (DL-4033); `terminal-links.ts` (exports
  not re-homed, DL-4031).
- **B.8 (20):** `Sidebar.tsx` hunks 2, 3, 6 (Enter on a recent search, Loom's
  rows in the keyboard order), 7 with SB-3 (Goal ▸ dropped) and 8 (the
  hosted app's address copied); `SidebarThreadRow.tsx` hunks 2 to 4 and 6
  (the status chain, `pendingSince`, the rail's `relative`) with SR-1 to
  SR-3 (DL-4035); `CommandPaletteThreadItems.tsx` hunk 2 (the project chip);
  `useThreadActionMenu.ts` hunk 2, `threadWorkspace.ts` and
  `ThreadWorkspaceDialog.tsx` hunk 3 (a root can be moved, or "Continue
  without project" shows on a root); `Sidebar.logic.ts` @1487 with SL-2
  (DL-4037); LI-1 (DL-4026: `threadShellsAtom`, not the visible or quiet
  atoms).
- **B.9 (3):** `shell.ts` hunk 2 with the five `environmentShells.ts` edits
  (DL-4021: without `loom: true` every goal tree is empty, without the
  `goals` clause a goal-only edit is not cached; only the item routing fails
  the type pass); `orchestrationV2.ts` (Loom's `initialMessage` field);
  `settings.ts` (Loom's spread).
- **B.10 (21):** `threadList.ts` hunks 1 to 3 and 5 with edit 1 (DL-4038:
  upstream's re-export compiles and every Loom flag leaves phone rows, flagged
  threads landing on the Working shelf);
  `thread-list-items.tsx` hunks 2 (a root offered "Move") and 3 (Loom's
  entries in the row tokens) with edit 2; `HomeScreen.tsx` hunks 3, 4, 6, 7;
  `ThreadNavigationSidebar.tsx` hunks 3 and 7; `ThreadFeed.tsx` hunks 4
  (`renderedText` declared twice) and 5 (Loom's relative-path lookup first)
  with edit 3; `CommandPalette.tsx` hunks 2 and 3 (the project chip);
  `ThreadDetailScreen.tsx` (the workstream breadcrumb);
  `PendingUserInputCard.tsx` (edit 4, DL-4027).

Gate 1 also checks: every Superseded deletion of §8.2 made in S1 has its DL
row; no Loom-only file was edited beyond §7.3's lists; the five rows of §7.3
whose owner is "every S1 lane" or "Gate 1" hold; the document linter's exit
code and the first `vp run check` counts are recorded (§7.2).

**Step 5, the verdict.** `clean`: every proof prints its "After" value and
no read finds a wrong resolution. `fixed_inline`: a slip whose fix the zone
row states exactly (a line, an import, a count), made by Gate 1 in its own
commit on top of the merge commit (never an amend), with a DL row in DL-4190
to DL-4199. `needs_rework`: anything else, naming the S1 session whose row
it is (core, pi, web or platform lane, or the lead) and the row; that session
fixes it in a commit on top, and Gate 1 re-runs the proofs it touched.
