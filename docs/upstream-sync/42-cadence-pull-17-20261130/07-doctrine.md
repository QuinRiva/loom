## 7. Resolution doctrine

Doctrine §4.3 (`05-strategy.md`): where upstream now expresses the same
functionality, upstream's mechanism is the baseline and Loom's variant is
deleted. Otherwise upstream wins verbatim and Loom's seam is re-applied behind
`// loom:`. The per-hunk application is in the nine Appendix B zone files;
this section holds what every S1 session needs to read first.

### 7.1 The rules, as they apply this pull

`tools/hunks.py` counts 228 hunks: 214 `c` (both sides have content), 10 `o`
(upstream's side empty), 2 `B` (Loom's side empty), 2 `A`. 13 of the `c`
hunks are `pnpm-lock.yaml`. About 101 need a read of both sides; the rest are
one-line unions or a side taken whole. 53 hunks outside the lockfile have a
side of 20 lines or more.

- **The kind of a hunk is not its rule.** This pull's named cases:
  - **`o` hunks that are upstream moves or deletions:** `ThreadRouteScreen.tsx`
    117/0 (upstream inlined `renderThreadRouteBody`, #43024);
    `ThreadFilesRouteScreen.tsx` hunk 2 19/0 (#40631 moved `fileQuery`);
    `useThreadActionMenu.ts` 43/0 (#40742 split the menu; a move, Loom's lines
    go to both new halves); `FilePreviewPanel.tsx` hunk 5 35/0;
    `cliproxyApi.ts` hunk 2 and `cliproxyApi.test.ts` hunks 11 and 13 (the
    Antigravity reader #43026 deleted); `apps/web/vite.config.ts` hunk 1
    (`NodeFSP`, whose only user upstream deleted); `knip.jsonc` hunk 1. Before
    keeping any line of an `o` or `A` hunk, grep upstream's blob (`git show
    :3:<path>`) for each non-`loom` code line: a line upstream deleted is
    dropped; one it moved gets Loom's change at its new home (Appendix D).
  - **`B` hunks that would declare something twice:**
    `VcsStatusBroadcaster.ts` hunk 2 (`makeRemoteRefreshLoop`, the same
    duplicate as pull 16: drop upstream's side); `FileMarkdownPreview.tsx`
    hunk 2 (B.7 says which).
  - **Hunks git paired wrongly:** `SidebarThreadRow.tsx` hunk 4 (upstream's
    Done arm against Loom's Waiting arm); `migrate-dev-db.ts` hunk 3 (two
    renames of the same header, plus an edit at trial l.466).
  - **Hunks whose Loom side no longer compiles** because upstream removed an
    import or a local the base lines need: `TimelineUserMessageRow.tsx`,
    `UserMessageContextChips.tsx`, `MessagesTimeline.tsx` hunk 2,
    `TimelineAssistantRows.tsx`, `MarkdownThreadLink.tsx` (B.6), and
    `apps/web/vite.config.ts` hunk 2 (a deleted export).
- **Rule U** (union): two unrelated edits on the same lines; both, Loom's
  lines marked. Most hunks.
- **Rule D** (re-apply onto upstream's shape): upstream restructured the
  region. Resolve to upstream's side, re-apply Loom's delta for the region
  from `git diff a09738fb43 origin/main -- <file>` where the code now sits,
  then confirm per file that every `loom`-bearing line of `origin/main`'s
  version is present in the resolved file or named in a DL row. This pull's
  heaviest: `SidebarThreadRow.tsx` (and its six edits A to F outside the
  hunks), `CommandPaletteThreadItems.tsx` (whole file), `FilePreviewPanel.tsx`,
  `thread-list-v2-items.tsx` hunk 2, `cliproxyApi.ts` hunk 3,
  `CheckpointService.ts`, `cli/config.ts`, the user docs.
- **Superseded:** upstream now does what a Loom hunk did; Loom's variant is
  deleted with a DL row. The list is at the end of §8.2.
- **Rule T** (tests): pull 13 §5.2's five rules
  ([`../38-cadence-pull-13-20261025/05-test-prune.md`](../38-cadence-pull-13-20261025/05-test-prune.md)).
  Keep Loom cases that guard Loom behaviour and compile on upstream's
  harness; take upstream's new tests beside them; drop a Loom test of
  something upstream deleted or superseded. Named this pull: upstream's
  33-line query-plan test in `ThreadSearch.test.ts` (dropped, as in pull 16:
  it plans over the index 1065 removed); the Antigravity tests; the legacy
  `thread:` id test (#607 item 3, S2a).
- **Rule C** (React Compiler): no `useMemo`/`useCallback` in a web file
  (DL-1273).
- **Rule I18N:** a Loom string inside an upstream component is wrapped like
  its neighbours; Loom-only files stay English and excluded (DL-2023).
- **Rule E:** write Loom's line with upstream's new names where upstream
  renamed something inside a hunk (§5.2 lists this pull's renames).
- **Model-read text:** where a hunk carries prose an agent reads (tool
  descriptions, prompt blocks, `AGENTS.md`), upstream's own prose is taken as
  written and Loom's is left as it is. The exceptions are DL-905's strip and
  `AGENTS.md`, which resolves to `HEAD`'s text with five path renames (§8.2).

### 7.2 How S1 works on one uncommitted merge

S1 is one merge and one merge commit, resolved by a lead (opening and
closing) and two lane coders in parallel on disjoint files (§2.1 says why).
The merge stays uncommitted while the lanes work. Pull 16 ran this with six
lanes and lost nothing; the rules are unchanged:

**The lead opens.** In this worktree: confirm `origin/main` is still
`6e259b0826` (if it moved, merge it in first, never rebase, DL row); `df -h /
/mnt/fast` (§12); run the merge command (§1); confirm `git diff --name-only
--diff-filter=U` equals the 108 paths of Appendix B (a path in no zone stops
S1 and goes to the orchestrator); resolve B.1 (the manifests,
`pnpm-workspace.yaml`, `knip.jsonc`, both `vite.config.ts` files);
`git checkout --theirs pnpm-lock.yaml`; `vp i` until a pass leaves the
lockfile unchanged. Then the lanes start.

**A lane coder:**

- edits only the paths of its zones (Appendix B) and the unmarked files §7.3
  assigns to it; anything else it finds broken goes in its hand-back for S2;
- **never runs a git command that writes the index or the tree**: no `git
  add`, `rm`, `checkout`, `restore`, `stash`, `reset`, `merge`, `commit`.
  Reading is free: `git show :1:<path>` (base), `:2:` (Loom), `:3:`
  (upstream), `git diff a09738fb43 origin/main -- <path>`. To take a side
  whole: `git show :3:<path> > <path>`, or `sideresolve.py`, which rewrites
  the file and nothing else;
- when a file is done: no marker left (`rg -n '^(<<<<<<<|=======|>>>>>>>)'`),
  `node docs/upstream-sync/pull7-tools/parsesweep.mjs <files>` clean,
  `vp fmt <files>`, and for a Rule D file the per-file `loom`-line check;
- copies each finished file to `.artifacts/pull17-s1/resolved/<path>` (the
  working tree is the only copy of the work until the lead commits);
- writes its decision-log rows to `.artifacts/pull17-s1/dl-<lane>.md` in its
  own number range (§11), not into `decision-log.md`;
- does not run installs, typecheck or tests (the tree is half-merged);
- hands back: files resolved, new files created, unmarked files edited, DL
  rows, anything left for S2.

**The lead closes** when both lanes have handed back: resolves B.2 (the docs,
`AGENTS.md`, `README.md`; the three upstream-deleted docs `git rm`ed after
their Loom lines are re-homed); marker sweep over the whole tree;
`parsesweep.mjs` over every changed TS file; `dangling.py`; regenerates
`apps/web/src/routeTree.gen.ts`; `vp i` again if a manifest changed; stages
every resolved, edited and new file; `vp fmt` on what it staged; the unmarked
sweep gate against `origin/main` evaluated against the new base (DL-921's
method); `Migrations.ts` byte-identical to upstream's; appends the lanes' DL
rows to `decision-log.md`; commits once (`--no-verify`); checks the commit has
the two parents of §1; removes the trial worktree and
`.artifacts/pull17-s1/resolved/`; then runs `vp run typecheck` per package and
records the counts for S2 (observed, not gated).

If a lane's work is lost (a tree-writing command ran after all), the lead
restores that lane's files from `.artifacts/pull17-s1/resolved/` and the
lane's unfinished paths with `git checkout -m -- <path>`, which re-creates
their conflict markers, and adds a DL row.

**Sequenced fallback.** If the orchestrator would rather not run concurrent
writers, the same four briefs run in sequence: lead opening, server lane,
client lane, lead closing. Nothing else changes.

### 7.3 Cross-lane contracts and unmarked files

Lanes are disjoint by file, not by meaning. Each row is a resolution two
sessions must agree on, or a file with no conflict marker that S1 edits and
that therefore needs an owner.

| Subject | Sessions | The agreement |
| --- | --- | --- |
| Thread search projects (#44705, §6.16) | server lane (B.3), client lane (B.9) | The server drops Loom's `Omit` in `ThreadSearch.ts` (upstream's rename removed the collision); the client keeps upstream's `projectIds` line and deletes `projectIds` from Loom's `threadSearchFilterInput` and its `Pick` in `packages/client-runtime/src/state/loom/threadSearch.ts`. Two DL rows, one per lane. Behaviour is unchanged |
| Loom's row badges on upstream's row layout (§6.6) | client lane (B.8 and B.9) | Web: rollup and goal pills inside the Provider item; phone: a one-prop Loom slot on `ThreadRowLines` before the pull request item, the waiting question through upstream's `error` prop. Same look as today under the default layout, on both |
| Settlement (§6.1) | server lane, then S2a | `ThreadSettlementService.ts`'s four hunks are unions; nothing in S1 implements the ruling. S2a writes the guard (or the ruled alternative) in `Orchestrator.loom.ts` and the test |
| Docs that describe code (§6.9) | lead (B.2), server lane (B.3, B.5) | The dev-home paragraph re-homed into `00_development.md` holds only if `dev-runner.ts` and `migrate-dev-db.ts` keep DL-1500 and DL-1608's behaviour (B.5 keeps it); the "exact phrase" search sentence (#37700) in a user doc goes in only if Loom's own index honours quoted phrases; nothing in B.3 makes it do so, so the sentence stays out and the question is a follow-up; `source-control.md`'s marked sentence that a Loom thread watches its own PR matches `PullRequestWatchService.ts` l.119 (merged silently) |
| Usage web view | server lane (B.4) | `apps/web/src/components/usage/UsageLimitsPooled.tsx` is a web file in the server lane's zone because its hunk is the usage hub's; the client lane does not touch it. `accountHue` stays exported |
| Exports Loom-only files import from conflicted files | every lane | `accountHue` (`UsageLimitsPooled.tsx`), `snapshotRightPanel` (`rightPanelStore.ts`), `loomEnvironmentSnapshotAtom` and `shelllessThreads` (`state/threads.ts`), the four `UsageLimitSourceLogin*` (`providerUsageLimits.ts`), twelve query, handoff and retro schemas (`contracts/src/server.ts`), `T3_LOOM_HIDDEN_TOOLS_ENV` (`mcpExtensionSource.ts`). All present in the trial; a lane that takes a side whole re-checks its names |
| Manifests | lead | The lead resolves every manifest before `vp i`; lanes do not edit `package.json` |
| **Unmarked edits: server lane** | server lane | `apps/server/src/cli/config.ts` trial l.391 to l.392 (upstream's `normalizeServerCwdArgument` form, else `rawCwd` is declared twice); `apps/server/src/vcs/VcsStatusBroadcaster.ts` l.868 (`readLocalStatusRefSnapshot` → `readStatusRefreshRefs`); `apps/server/scripts/migrate-dev-db.ts` l.466 (header back to `selectKeptSlice`) and l.401 (`--drop-resumable` defaults to `$T3CODE_HOME`, marked); `apps/server/src/usage/UsageLimitSources.ts` listing block (`{ ...read, accounts: read.accounts.map(…) }`) and `enabledSource` (refuse non-`cliproxy`, marked); `packages/provider-pi/src/server/adapter.ts` `idle` check (`loomJobs.running === 0`, marked); `IdAllocator.ts` `deriveId` for #44863's id. All but the last sit in files the lane already resolves |
| **Unmarked edits: client lane** | client lane | `apps/web/src/components/editorIcons.ts` (new upstream file: Loom's `zed-remote` entry after `zed`, marked); `packages/client-runtime/src/modelSearch.ts` and its test (merged silently, **does not compile**: take upstream's files whole, Superseded); `apps/web/src/components/files/mdx-plan/planDocument.ts` (`documentBaseDir`, `lastSeparator + 1`); `apps/web/src/rightPanelStore.ts` about l.439 (`++lastFileRevealRequestId` in `upsertFileSurface`); `FilePreviewPanel.tsx` about l.1700 (`truncatedReadShown`, the first notice); `FileBrowserPanel.tsx` about l.615 and `treeExpansion.ts` (folder memory narrowed to Changed only); `SidebarThreadRow.tsx` edits A to F (B.8); `apps/mobile/src/features/threads/WorkstreamBadge.loom.tsx` and `ShelllessSearchResultRow.loom.tsx` (`font-mono` for the deleted `THREAD_LIST_V2_MONO_FONT`); `apps/mobile/src/features/layout/workspace/AndroidWorkspaceSidebar.android.tsx` l.99 (`selectedTab`); `packages/client-runtime/src/state/loom/threadSearch.ts` (above) |
| **Unmarked edits: lead** | lead | `docs/operations/00_development.md` and `docs/operations/04_observability.md` (new upstream files: Loom's re-homed lines, marked, B.2); `docs/internals/glossary.md` rewritten as Loom-only; `README.md` the trademark sentence if Carl rules it before the close (§8.1); `routeTree.gen.ts` regenerated |
| Everything else unmarked | S2 | Named in each zone file's "Left for the integration tracks" |

### 7.4 New upstream files and directories: take verbatim

Migrations 109 to 120 and their tests; `apps/server/src/workflows/` and
`apps/server/src/mcp/toolkits/workflow/` (classified in `families.ts` by S2a,
not edited); `apps/server/src/peer/handoff/`; the issue-tracker packages
(`packages/issue-tracker-jira` and the Linear and Jira Service Management
additions); the source-control package additions; `apps/web/src/workflows/`
and the mobile Workflows tab; `apps/web/src/components/editorIcons.ts` (plus
Loom's one marked entry, §7.3); `scripts/metrics/` and the `report:server`,
`report:client`, `mobile:metrics` scripts; `skills/t3-workflows/` (no
`pi_global`, so `installPiSkills` does not link it); `TRADEMARK.md`;
`.coderabbit.config.ts`; the numbered `docs/internals/` and
`docs/operations/` pages (plus the lead's marked lines in two of them); the
translation catalogues, Polish among them; `patches/effect@4.1.6.patch` and
the re-cut Expo, Clerk and React Native patches; `.repos/` (merges clean).

### 7.5 What Gate 1 reads

Gate 1 is **one reviewer** this pull (§2.2), read-only on the merge commit. In
every zone file the rows whose last column says **reads** are theirs: 64 rows
across B.1 to B.9. On top of those, each of these is read whatever its row
says:

- **A scripted sweep first:** every `loom` line on `origin/main` in the 108
  paths and the §7.3 unmarked files is present in the merge or named in a DL
  row; every line upstream added to those files is present or named in a DL
  row or a zone-file reason (pull 16's Gate 1 method).
- **Server:** `CheckpointService.ts` (the range used only when `diffBaseRef
  === previousCheckpointRef`); `cli/config.ts` (no duplicate `rawCwd`);
  `ThreadSettlementService.ts` (unions only; nothing implements the
  settlement ruling yet); `ProviderSessionManager.ts` (Loom's idle override
  on `idleTimeoutFor`; capability set unchanged); `cliproxyApi.ts` hunk 3 and
  `UsageLimitSources.ts` (one carry-forward mechanism; the listing block and
  `enabledSource`); `adapter.ts` (the `idle` term; the resume sanitiser and
  background-job pin kept); `mcpExtensionSource.ts` (#41779's lines kept,
  Loom's snippet lines marked, no `ORCHESTRATION_INSTRUCTIONS` or
  `PULL_REQUEST_LINKING` in the file, the withheld-tool check before the
  alias logic); `PullRequestWatchService.ts` l.119 (DL-471);
  `VcsStatusBroadcaster.ts` (no duplicate `makeRemoteRefreshLoop`; l.868
  renamed); `GitVcsDriverCore.ts` (#627's lines; hunk 2's braces);
  `migrate-dev-db.ts` (no duplicate `pruneSnapshot`, no re-added
  `ensureNotInUse`, the `$T3CODE_HOME` default); `Migrations.ts`
  byte-identical; `AGENTS.md` (`git diff HEAD -- AGENTS.md` is exactly five
  path lines).
- **Client:** `SidebarThreadRow.tsx` (all 13 hunks and edits A to F; the
  Done arm present; no undefined Loom variable); `Sidebar.tsx` (one `<ul>`,
  no `TooltipProvider`); `CommandPaletteThreadItems.tsx`;
  `useThreadActionMenu.ts` (Loom's lines in both halves of the split);
  `FilePreviewPanel.tsx` hunks 3 and 5 to 10 (hunk 10's
  `.file-preview-virtualizer` selector); `rightPanelStore.ts` (version 17, the
  reveal counter); `FileBrowserPanel.tsx` hunk 2 (a semicolon, not a comma);
  `OpenInPicker.tsx` with `editorIcons.ts`; `modelSearch.ts` (upstream's
  file); `MessagesTimeline.tsx` hunk 2; `thread-list-v2-items.tsx` hunk 2 and
  `ThreadRouteScreen.tsx` (the 117 lines gone, the Loom prop moved); the
  three mobile compile fixes.

Gate 1 also checks: 0 markers; the three upstream-deleted docs are gone and
their Loom lines are in `00_development.md`, `04_observability.md` and the
Loom-only glossary; every Superseded deletion of §8.2 made in S1 has its DL
row; no Loom-only file was edited beyond §7.3's list.
