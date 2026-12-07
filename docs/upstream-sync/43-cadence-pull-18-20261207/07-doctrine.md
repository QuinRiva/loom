## 7. Resolution doctrine

Doctrine §4.3 (`05-strategy.md`): where upstream now expresses the same
functionality, upstream's mechanism is the baseline and Loom's variant is
deleted. Otherwise upstream wins verbatim and Loom's seam is re-applied behind
`// loom:`. The per-hunk application is in the ten Appendix B zone files; this
section holds what every S1 session needs to read first.

### 7.1 The rules, as they apply this pull

`tools/hunks.py` counts 365 hunks: 261 `c` (both sides have content), 99 `o`
(upstream's side empty), 4 `B` (Loom's side empty), 1 `A`. 41 of the `c` hunks
are `pnpm-lock.yaml`. 89 of the 99 `o` hunks are in test files.

- **The kind of a hunk is not its rule.** Before keeping any line of an `o`,
  `A` or `B` hunk, grep upstream's blob (`git show :3:<path>`) for each
  non-`loom` code line: a line upstream deleted is dropped; one it moved gets
  Loom's change at its new home (Appendix D). This pull's named cases:
  - **Test `o` hunks** (89): upstream deleted the block (Rule T below).
  - **`o` hunks in source that are not deletions:** `reviewCommentContext.ts`
    196/0 is Loom's own union schema and parser (keep it; drop only the base
    `interface DiffReviewLine`, which #47431 deleted); `Sidebar.logic.ts` 41/0
    is upstream's move of `filterSidebarV2VisibleThreads` into client-runtime
    (Loom's rules re-home, B.8); `threadListV2.ts` hunk 1 and
    `CommandPalette.tsx` (mobile) hunk 1 (B.10); `terminal/Manager.ts` 11/0
    (the loop Loom's no-viewer `ps` gate lived in was replaced by a latch: the
    gate re-homes, B.3); `http.ts` hunk 2; `UsageLimitSources.ts` hunk 1;
    `cliproxyApi.ts` hunk 1; `ThreadNow.tsx` hunk 3 (B.6).
  - **`B` hunks:** `migrate-dev-db.ts` 0/32 (take only upstream's
    `MigrateDevDbDestinationBusyError`; drop the resurrected
    `MigrateDevDbServerRunningError`, B.5); `UsageLimitSources.ts` hunk 2
    (upstream's side would bring back `keepLastGoodReadings`, which DL-2081
    deleted, B.4); `ProviderRegistry.test.ts` hunk 7; `Sidebar.tsx` hunk 8.
  - **Hunks git paired wrongly:** `DiffPanel.tsx` hunk 8 (upstream's
    empty-Turn-submenu guard against Loom's menu entries, B.7).
  - **Hunks whose resolution compiles while dropping a Loom behaviour:** the
    six B.6 hunks of §6.15, `shell.ts` hunk 2 (§6.4), `client-runtime
    threadSearch.ts` hunk 1 (§6.5), `Sidebar.tsx` hunk 2 (§6.6), the phone
    search and status hunks (B.10), `DiffPanel.tsx` hunk 2. All Gate 1 reads.
- **Rule U** (union): two unrelated edits on the same lines; both, Loom's
  lines marked. Most source hunks.
- **Rule D** (re-apply onto upstream's shape): resolve to upstream's side,
  re-apply Loom's delta for the region from `git diff 46f558a487 origin/main --
  <file>` where the code now sits, then confirm per file that every
  `loom`-bearing line of `origin/main`'s version is present in the resolved
  file or named in a DL row. This pull's heaviest: `Sidebar.tsx` (and edits A
  to D), `rightPanelStore.ts` (preview tabs into `upsertFileSurface`),
  `DiffPanel.tsx`, `FilePreviewPanel.tsx`, `ShellStream.ts`,
  `terminal/Manager.ts`, `managedProvider.ts` hunks 4 and 5,
  `ThreadNavigationSidebar.tsx`, `HomeScreen.tsx`, `threadListV2.ts`,
  `useThreadListSearchMatches.ts`.
- **Superseded:** upstream now does what a Loom hunk did; Loom's variant is
  deleted with a DL row. The list is at the end of §8.2.
- **Rule T** (tests): pull 13 §5.2's rules
  ([`../38-cadence-pull-13-20261025/05-test-prune.md`](../38-cadence-pull-13-20261025/05-test-prune.md)),
  sharpened for upstream's deletion of 21,000 tests (§6.1): **a Loom line in a
  test block upstream deleted is kept, and re-homed onto upstream's surviving
  harness, when it is the only test of a Loom behaviour; otherwise it goes
  with upstream's block.** A Loom behaviour is a `loom:`-marked case or one a
  Loom PR added (`git log -S '<case name>' origin/main -- <path>`). A kept
  case whose whole file upstream deleted (a UD path) moves to a Loom-only
  `*.loom.test.ts` beside the source file. Each zone file's Rule T table names
  every keep and drop; §6.1 lists the keeps. Upstream's tests over its own
  message index stay dropped (DL-2615, DL-2239).
- **Rule C** (React Compiler): no `useMemo`/`useCallback` in a web file
  (DL-1273).
- **Rule I18N (amended for General Translation v12, §6.7):** a Loom string
  inside an upstream component is wrapped like its neighbours, **in v12's
  tagged form** (`` gt`Text` ``, `` ${{ name }} ``, `` gt({ context: "…" })`Text` ``);
  no `gt("…")`, `gt("…", { … })`, `$context` or two-argument `msg("…", { … })`
  survives in an upstream file. Loom-only files stay English and excluded
  (DL-2023, DL-2416).
- **Rule E:** write Loom's line with upstream's new names where upstream
  renamed something inside a hunk. This pull: `projectIds` →
  `projectIdsByEnvironment` for a surface's picker (not the Loom chip, §7.3),
  `resolveSidebarThreadStatus` → `resolveThreadListStatus`,
  `shouldRecedeSidebarThread` → `shouldRecedeThreadListRow`,
  `filterSidebarV2VisibleThreads` → `filterVisibleThreadListThreads`,
  `gitStatusQuery.data` → `gitStatusData` in `DiffPanel.tsx`, and restoring
  `export` on an upstream name a Loom file imports when upstream un-exported it
  only because its tests went (`decodeServiceState`,
  `storageCleanupActivityAt`).
- **Model-read text:** upstream's own prose is taken as written (§4.5) and
  Loom's is left as it is. `AGENTS.md` resolves to `HEAD` plus one fact (B.2).

### 7.2 How S1 works on one uncommitted merge

S1 is one merge and one merge commit, resolved by a lead (opening and
closing) and three lane coders in parallel on disjoint files (§2.1). The merge
stays uncommitted while the lanes work. Pull 16 ran this with six lanes and
lost nothing; the rules are unchanged:

**The lead opens.** In this worktree: `git fetch origin` and confirm
`origin/main` is still `1ccf5ef2b5` (if it moved, merge it in first, never
rebase, DL row); `df -h / /mnt/fast` (§12); run the merge command (§1);
confirm `git diff --name-only --diff-filter=U` equals the 174 paths of
Appendix B (a path in no zone stops S1 and goes to the orchestrator); resolve
B.1 (the manifests, `pnpm-workspace.yaml`, `apps/web/vite.config.ts`) and the
`check:changed` line (§7.3) once `vp run i18n:check` has been run on the
merged tree and recorded in DL-3013; `git checkout --theirs pnpm-lock.yaml`;
`vp i` until a pass leaves the lockfile unchanged. Then the lanes start.

**A lane coder:**

- edits only the paths of its zones (Appendix B) and the unmarked files §7.3
  assigns to it; anything else it finds broken goes in its hand-back for S2;
- **never runs a git command that writes the index or the tree**: no `git
  add`, `rm`, `checkout`, `restore`, `stash`, `reset`, `merge`, `commit`.
  Reading is free: `git show :1:<path>` (base), `:2:` (Loom), `:3:`
  (upstream), `git diff 46f558a487 origin/main -- <path>`. To take a side
  whole: `git show :3:<path> > <path>`, or `sideresolve.py`, which rewrites
  the file and nothing else. A UD path is resolved by writing the kept Loom
  cases to their new home and leaving the deleted file for the lead's `git rm`;
- when a file is done: no marker left (`rg -n '^(<<<<<<<|=======|>>>>>>>)'`),
  `node docs/upstream-sync/pull7-tools/parsesweep.mjs <files>` clean,
  `vp fmt <files>`, and for a Rule D file the per-file `loom`-line check;
- copies each finished file to `.artifacts/pull18-s1/resolved/<path>` (the
  working tree is the only copy of the work until the lead commits);
- writes its decision-log rows to `.artifacts/pull18-s1/dl-<lane>.md` in its
  own number range (§11), not into `decision-log.md`;
- does not run installs, typecheck or tests (the tree is half-merged);
- hands back: files resolved, new files created, unmarked files edited, UD
  paths to `git rm`, DL rows, anything left for S2.

**The lead closes** when all three lanes have handed back: resolves B.2 (the
docs, `AGENTS.md`, `README.md`) and the lead's §7.3 edits; `git rm`s the seven
UD paths once their kept cases are re-homed; marker sweep over the whole tree;
`parsesweep.mjs` over every changed TS file; `dangling.py`; regenerates
`apps/web/src/routeTree.gen.ts`; `vp i` again if a manifest changed; stages
every resolved, edited and new file; `vp fmt` on what it staged; the unmarked
sweep gate against `origin/main` evaluated against the new base (DL-921's
method); `Migrations.ts` byte-identical to upstream's; appends the lanes' DL
rows to `decision-log.md`; commits once (`--no-verify`); checks the commit has
the two parents of §1; **runs `node apps/web/scripts/lint-plan.mjs
recaps/pull17-rulings/recap.mdx` and records its exit code (0 expected;
DL-3004)**; removes the trial worktree and `.artifacts/pull18-s1/resolved/`;
then runs `vp run typecheck` per package and records the counts for S2
(observed, not gated).

If a lane's work is lost (a tree-writing command ran after all), the lead
restores that lane's files from `.artifacts/pull18-s1/resolved/` and the
lane's unfinished paths with `git checkout -m -- <path>`, which re-creates
their conflict markers, and adds a DL row.

**Sequenced fallback.** If the orchestrator would rather not run concurrent
writers, the same five briefs run in sequence: lead opening, server lane, web
lane, phone and packages lane, lead closing. Nothing else changes.

**Splitting the web lane.** It is the heaviest session (about 0.9 of pull
15's S1, about 20 unmarked edits, three zone files of about 100 KB). If its
context runs short, or the orchestrator prefers it from the start, it splits
at a zone boundary: web lane A takes B.8 then B.7 (sidebar, panels and their
unmarked edits), web lane B takes B.6 (chat) and the GT v12 grep gate for
`apps/web`. The two share no file; the `useThreadSearch` contract (§7.3) sits
in B.7 and is read by B.8, so lane A holds both. DL rows: A keeps DL-3080 to
DL-3094, B takes DL-3095 to DL-3109.

### 7.3 Cross-lane contracts and unmarked files

Lanes are disjoint by file, not by meaning. Each row is a resolution two
sessions must agree on, or a file with no conflict marker that S1 edits and
that therefore needs an owner.

| Subject | Sessions | The agreement |
| --- | --- | --- |
| Search project chip (#47191, §6.5; DL-3012) | phone and packages lane (B.9, B.10), web lane (B.8) | The chip keeps its own Loom scope field: B.9 adds `projectIds` to `ThreadSearchFilterScopeFields` and `threadSearchFilterInput` in `packages/client-runtime/src/state/loom/threadSearch.ts`, and in `threadSearch.ts` hunk 1 puts upstream's `envProjectIds` line first and Loom's `...threadSearchFilterInput(scope)` after it (the chip overrides a picker), dropping the base `scope.projectIds` line. The web palette's `...filters` needs no change. B.8's `Sidebar.tsx` hunk 4 takes upstream's `projectIdsByEnvironment` for its own picker. B.10's re-application converts the chip to `projectIdsByEnvironment` inside `useFilteredThreadSearch.loom.ts`; both forms reach every environment's request. S0 reconciled four researchers' proposals into this one (the search researcher's "rename Loom's filter" is not taken: it would touch every web caller) |
| One message search per phone list surface (§6.5) | phone and packages lane (B.10) | `useFilteredThreadSearch.loom.ts` split three ways and one optional `loomScope` input on upstream's `useThreadListSearchMatches`, as B.10's "Re-application" writes it |
| The shell's `loom: true` and Loom's row fields (§6.4) | phone and packages lane (B.9), server lane (B.3) | B.9 puts `loom: true` in `shell.ts`'s `omission` object and names `openQuestions` and `workstream` in `OrchestrationV2ThreadShellPatch` and `THREAD_SHELL_WIRE_POLICY` (`"empty-array"`, `"keep"`). B.3 changes nothing in `diffThreadShell`; `ws.ts` keeps honouring `loom: true` on the compact and delta paths. Never satisfy the exhaustive lists by excluding Loom's fields |
| Row status on the shared thread list (§6.6) | web lane (B.8), phone and packages lane (B.10) | Both clients keep Loom's attention rule (`rowAttentionOf`, `packages/client-runtime/src/state/loom/rollup.ts`) above upstream's status: web through `partitionThreadList`'s arguments and `Sidebar.logic.loom.ts` (edits A to D); phone through the two wrappers and the `isWorking` guard in `threadListV2.ts` and `thread-list-v2-items.tsx` |
| Pi's idle release (§6.3, §8.1 row 1) | server lane (B.3, B.4) | B.4 keeps upstream's `canResumeAfterRestart: true`; B.3 makes the `sessionComposerLive.ts` edit (30 minutes for every short-retention pi launch). A different ruling is one line in S2a |
| `apps/web/vite.config.ts` dev proxy (B.1; DL-3014) | lead | Loom's `process.env.VITEST` guard (DL-1700) is Superseded by upstream's `mode !== "test"` (#46738, trial l.536); take upstream's three-argument `resolveDevProxyTarget`. The VCS researcher's note to keep the guard is overruled |
| `MISSING_FILE_ACCESS_MESSAGE` (§6.24) | phone and packages lane (B.9, B.10), web lane (B.6) | B.9 does not restore the export; B.10's `WorkspaceFilePreviewError.tsx` resolves onto upstream's rewritten component or inlines the sentence; B.6's `ChatMarkdown.browser.test.tsx` hunk 3 drops upstream's deleted "host media" case that names it |
| Read-aloud dependencies | lead (B.1), web lane (B.6) | `apps/server/package.json` unions upstream's `@breezystack/lamejs`, `katex`, `koffi`, `speech-rule-engine`, `@t3tools/audio-cpp` with Loom's `@earendil-works/pi-coding-agent` and `google-auth-library`; B.6 fixes `verifiedFileChips.tsx` for `fileLinkChip`'s `spoken` parameter |
| Grok removed (#46363) | lead (B.1), server lane (B.4) | B.1 takes upstream's removal of `@t3tools/provider-grok`; B.4 drops the `GrokDriver` import and keeps the Pi-only registry |
| MCP gateway beside pi panels | server lane (B.3) | `ProviderSessionManager.ts` keeps upstream's gateway lines (`routeThroughGateway`, `gatewaySignInRequiredFor`, `forgetThread`, `revokeCredential`) beside Loom's #633 panel-wake idle lines |
| Settle scripts | server lane (B.5, B.3) | B.5 keeps `commandWritten` in `ProjectSetupScriptRunner.ts` hunk 1; silently merged `ThreadSettlementService.ts` l.887 reads it |
| Thread search hooks | web lane (B.7, B.8) | `useThreadSearch` (`state/queries.ts`) keeps Loom's `key` and two-letter predicate and gains upstream's `isSettled`; callers in `CommandPaletteThreadItems.tsx` and `Sidebar.tsx` read both |
| `ChatView.tsx` props | web lane (B.6 for B.7) | Keep `onKeepFile={keepFileSurfaceStable}` and `onAttachFile` (trial l.4712) |
| Model selection tests | web lane (B.6, B.8) | `modelSelection.test.ts` keeps its `loom:` "hidden default" case; B.8 drops the duplicate in `ProjectDefaultsSettings.logic.test.ts` on that basis |
| Docs that describe code | lead (B.2), server lane (B.5), web lane (B.6) | `AGENTS.md`'s one fact names `apps/mobile-nitro` (B.10 keeps the app as shipped); `docs/user/composer.md`'s `!` sentence stands while B.6 keeps the `!` thread menu; `docs/dev-site-testing.md` flips to `127.0.0.1` because B.5 takes #46519 |
| **Unmarked edits: lead** | lead | Opening: `scripts/check-changed.ts` l.619 to 621, `// loom: off. Loom's wrapped strings never enter the GT catalogs (DL-2416), so gt generate --check fails on every Loom tree.` then `const runI18n = false;`. Closing: `AGENTS.md` (`HEAD` plus the one fact, B.2); `docs/operations/00_development.md` l.73 (drop "i18n catalogs, " and append `<!-- loom: i18n step off in check:changed (DL-2416) -->`); `docs/dev-site-testing.md` l.105 to 134 (open the pairing URL exactly as printed, now `127.0.0.1`; the example lines follow); `routeTree.gen.ts` regenerated; the seven UD paths `git rm`ed |
| **Unmarked edits: server lane** | server lane | `apps/server/src/persistence/Migrations/1065_DropUpstreamMessageSearch.ts` (two `DROP TRIGGER IF EXISTS` lines first, §6.2); `apps/server/src/cloud/serviceProtocol.ts` l.246 `export function decodeServiceState` and `apps/server/src/storageCleanup.ts` `export … storageCleanupActivityAt`, each with a `// loom:` comment; `apps/server/src/loom/prompt/sessionComposerLive.ts:323` and `cacheRetention.loom.ts` (§6.3); `exitStatus` in `PiAdapterV2.loom.test.ts` l.156 and l.1220 and `packages/provider-pi/src/server/status.loom.test.ts` l.40 (B.1's table); `apps/server/src/workspace/WorkspaceEntries.test.ts` (`TestClock` import back); `scripts/dev-runner.ts` l.896 to 898 (banner hosts to `127.0.0.1`) and l.411 to 416 deleted (Superseded) with its two tests |
| **Unmarked edits: web lane** | web lane | `apps/web/src/loom/verifiedFileChips.tsx` (`spoken` parameter); `ChatView.tsx` l.4084 (`threadRef` to `ThreadSyncStatus`); `ThreadNow.tsx` l.117, l.124; `apps/web/src/loom/chatPathScan.ts` l.41 (`""` emphasis); `rightPanelStore.ts` l.443 to 446 (`"workflow-run"` excluded) and l.535 to 566 (`upsertFileSurface` takes `tabMode`); `FilePreviewPanel.tsx` l.324 to 331, l.1708; `DiffPanel.tsx` l.472, l.678; `apps/web/src/loom/review/AuthorCard.tsx` l.37 and `useLoomAuthorship.ts` l.13 (`revisionedQuery` from client-runtime); `apps/web/src/diffPanelStore.ts` (`migrateDiffPanelState` returns `gitRepositoryPathByThreadKey`); `PreviewView.browser.test.tsx` (`act`, `annotation()`); `Sidebar.logic.loom.ts`, `Sidebar.logic.ts`, `Sidebar.tsx` @1758, `SubThreadSearchResultRow.tsx` (edits A to D); `CacheFuelRing.tsx`, `CacheHoverBlock.tsx`, `GoalThreadsSection.tsx` (`resolveThreadListStatus`); GT v12 in every `apps/web` file: `ChatView.tsx` 4152, `ChatComposer.tsx` 4681, `CommandPalette.tsx` 1974 and 1987, `CommandPaletteThreadItems.tsx` 296, `SidebarThreadRow.tsx` 1012, `ProviderModelsSection.tsx` 421, 424, 492, `toast.tsx` 763, `KeybindingsSettings.logic.ts` 593, and any other: `rg -n 'gt\("' apps/web/src` finds none |
| **Unmarked edits: phone and packages lane** | phone and packages lane | `packages/contracts/src/orchestrationV2.ts` and `orchestrationV2ShellWire.ts` (§6.4); `packages/client-runtime/src/state/loom/threadSearch.ts` (the chip field); `packages/contracts/src/project.ts` @583, @630, @661; `packages/shared/src/composerContextReferences.test.ts` @12; `packages/shared/src/paletteSearch.ts` (`rankMessageMatches`' constraint widened to `readonly source?: string; // loom: Loom's index sends eight sources`); `packages/client-runtime/src/state/assets.test.ts` (`Cause` import back); `apps/mobile/src/features/workstream/dispatchJump.loom.ts` l.8; `useFilteredThreadSearch.loom.ts`, `useThreadListSearchMatches.ts`, `threadListV2.ts` @423, `thread-list-v2-items.tsx` @1248 to 1255 (B.10); GT v12 in `apps/mobile` `CommandPalette.tsx` @710, `ComposerContextSheet.tsx` @296 to 308, `PendingUserInputCard.tsx` @130, and any other: `rg -n 'gt\("' apps/mobile/src` finds none |
| Everything else unmarked | S2 | Named in each zone file's "Left for the integration tracks" |

### 7.4 New upstream files and directories: take verbatim

Migrations 121 to 133 and their tests; `apps/mobile-nitro/` (inert for Loom,
§6.8); `apps/docs/` (Blume, §6.19); `packages/audio-cpp/` and the read-aloud
code (§6.17); the MCP servers settings page and gateway
(`apps/server/src/mcp/` additions, Settings → Tools, §6.11); the workflows
workspace (#48616); `packages/client-runtime/src/state/threadList.ts`,
`thread-status`, `revisionedQuery`, `resumeThread`, `work-log/threadFeed.ts`
(moves Loom code re-points to, Appendix D); `packages/shared/src/reviewCommentFormat.ts`;
the translation catalogues; `patches/effect@4.2.0.patch` and the renamed
`@effect/vitest` and `@effect/platform-node-shared` patches, the Clerk and
`nitro-ui-*` patches; `.github/scripts/test-delta.cjs` (inert on Loom);
`.repos/` (merges clean).

### 7.5 What Gate 1 reads

Gate 1 is **one reviewer** (§2.2), read-only on the merge commit. In every zone
file the rows whose last column says **reads** are theirs: 114 rows across B.1
to B.10. On top of those, whatever their rows say:

- **Two scripted checks first:** (1) the `merge-tree` check (§13): `git diff
  --name-only $(git merge-tree --write-tree --no-messages HEAD^1 HEAD^2) HEAD`
  lists only Appendix B's paths, §7.3's unmarked files and files a DL row
  names; (2) the `loom`-line sweep: every `loom` line on `origin/main` in the
  174 paths and the §7.3 unmarked files is present in the merge or named in a
  DL row; every line upstream added to those files is present or named in a
  DL row or a zone-file reason (pull 16's method).
- **The silent losses that compile:** `client-runtime/src/state/shell.ts`
  (`loom: true` in `omission`); `orchestrationV2.ts` and
  `orchestrationV2ShellWire.ts` (Loom's two fields named, not excluded);
  `client-runtime/src/state/threadSearch.ts` and `state/loom/threadSearch.ts`
  (the chip field, line order); `Sidebar.tsx` hunk 2 and edits A to D (side
  threads nest, flagged threads stay in the inbox); `threadListV2.ts` @423 and
  `thread-list-v2-items.tsx` (the phone wrappers); `useThreadListSearchMatches.ts`
  (one search per surface); `sessionComposerLive.ts` (30 minutes); the six B.6
  hunks of §6.15; `DiffPanel.tsx` hunk 2 and l.678.
- **Fresh-install and deploy breakers:** `1065_DropUpstreamMessageSearch.ts`
  (two new trigger drops first); `serviceProtocol.ts` (`decodeServiceState`
  exported, marked); `storageCleanup.ts`.
- **Server:** `ShellStream.ts` (cold-shell keep, goal items, step boundaries
  in `isSubagentTranscriptEvent`); `terminal/Manager.ts` (no-viewer gate on the
  latch); `managedProvider.ts` hunks 4 and 5; `cliproxyApi.ts` hunk 3
  (#46617's no-redirect line kept); `UsageLimitSources.ts` hunk 2 (no
  `keepLastGoodReadings`); `builtInDrivers.ts` (Pi-only, no `GrokDriver`);
  `ProviderSessionManager.ts` (gateway lines beside #633's);
  `ProjectSetupScriptRunner.ts` (`commandWritten` kept); `migrate-dev-db.ts`
  (one busy error); `AssetAccess.ts` (`mutable: false`); `Migrations.ts`
  byte-identical; `AGENTS.md` (`git diff HEAD -- AGENTS.md` is the one fact
  line) and `README.md` (`git diff HEAD -- README.md` empty).
- **Client:** `rightPanelStore.ts` (version 18, preview tabs inside
  `upsertFileSurface`, `workflow-run` excluded); `FilePreviewPanel.tsx` hunk 4
  (`useClientSettings` above the `.mdx` return); `DiffPanel.tsx` hunk 8 (the
  mis-paired arm); `reviewCommentContext.ts` (the 196/0 kept);
  `verifiedFileChips.tsx`; `rg -n 'gt\("' apps/web/src apps/mobile/src` empty.
- **Tests:** every Rule T keep of §6.1 present and compiling on upstream's
  harness; no Loom test silently dropped that a zone file says to keep; the
  seven UD paths removed and their kept cases re-homed.

Gate 1 also checks: 0 markers; every Superseded deletion of §8.2 made in S1 has
its DL row; no Loom-only file was edited beyond §7.3's list; the document
linter's exit code is recorded (§7.2).
