## 7. Resolution doctrine

Doctrine §4.3 (`05-strategy.md`): where upstream now expresses the same
functionality, upstream's mechanism is the baseline and Loom's variant is
deleted. Otherwise upstream wins verbatim and Loom's seam is re-applied behind
`// loom:`. The per-hunk application is in the ten Appendix B zone files; this
section holds what every S1 session needs to read first.

### 7.1 The rules, as they apply this pull

`tools/hunks.py` counts 263 hunks: 221 `c` (both sides have content), 33 `o`
(upstream's side empty), 7 `B` (Loom's side empty), 2 `A`. 33 are
`pnpm-lock.yaml`. 43 of the other 230 are in tests.

- **The kind of a hunk is not its rule, and this week a hunk's file is not
  always where its code lives.** Before keeping or dropping any line of an
  `o`, `A` or `B` hunk, grep upstream's tree (`git grep -n '<line>'
  349fb6fb16 -- apps packages`) for each non-`loom` code line: a line
  upstream deleted is dropped; one it moved gets Loom's change at its new
  home. Upstream split several files this week, so the new home is often a
  file with no conflict marker at all (Appendix D's second table is the
  index). This pull's named cases:
  - **Hunks whose code moved to another file, so Loom's lines follow it:** `ProviderTurnStartService.ts`
    hunk 2 (the turn-start prompt moved to `restartSteerPrompt.ts`, #54670:
    Loom's pi sender-note skip and machine-named mentions follow it, DL-3515);
    `ChatView.tsx` @2884 and `CommandPalette.tsx` hunk 4 (the copy-link target
    moved to `useActiveCopyReferenceTarget.ts`, #52141: `shareOrigin()` follows
    it, DL-3520); the review-comment card in `UserMessageContextChips.tsx`
    (moved to `UserMessageReviewCommentCard.tsx`, #49477); `MarkdownFileLink.tsx`
    (Loom's stale-chip re-check moves into upstream's `handlePrimaryClick`).
  - **`o` hunks that are deletions:** `packages/contracts/src/settings.ts`
    100/0 (the client settings patch became a type, #54323: drop the hunk,
    DL-3523); the six UD test files and the large test `o` hunks (Rule T
    below); `apps/desktop/src/preview/Manager.ts` (Superseded by #50615).
  - **`B` hunks:** `VcsStatusBroadcaster.ts` hunk 3, 0/123 (upstream's
    per-folder poll loop: **dropped**, Loom's one poller per repository
    stands, DL-3528); `rightPanelStore.ts` hunk 2 (do not take upstream's
    second `let lastFileRevealRequestId`); `mcpExtensionSource.ts` hunk 4;
    `ProviderOrchestrationAdapterInfrastructure.test.ts`.
  - **Hunks git paired wrongly or that are less than they look:**
    `ProviderSessionManager.ts` hunk 1, 131/22 (everything after the marker is
    upstream's body: upstream's function plus four Loom edits);
    `ThreadLaunchService.ts` 94/88 (a lint re-indent, #53347: Loom's whole
    delta is six spread lines); `threadLinks.ts` hunk 1 (git kept Loom's array
    below the marker with the old bare-link pattern: two upstream fixes are
    lost unless trial l.96 to 97 are edited too).
  - **Hunks whose resolution compiles while dropping a Loom behaviour:**
    §7.5's list. All are Gate 1 reads.
- **Rule U** (union): two unrelated edits on the same lines; both, Loom's
  lines marked. Most source hunks: 104 of the 230 have both sides at five
  lines or fewer.
- **Rule D** (re-apply onto upstream's shape): resolve to upstream's side,
  re-apply Loom's delta for the region from `git diff 4cf5a21959 origin/main --
  <file>` where the code now sits, then confirm per file that every
  `loom`-bearing line of `origin/main`'s version is present in the resolved
  file or named in a DL row. This pull's heaviest: `ArchivedThreadsPanel.tsx`,
  `SidebarThreadRow.tsx` hunk 2 (onto `resolveThreadStatusPresentation`),
  `DiffPanel.tsx` hunk 1 (onto the `threadRef` prop), `FilePreviewPanel.tsx`,
  `LegacyV1ThreadImporter.ts` (onto the paged transcript importer),
  `ProviderSessionManager.ts` hunks 1 to 3, `adapter.ts` hunks 3 to 7,
  `migrate-dev-db.ts` (`rootIsCopied` on `memberIsVisible`), `keybindings.ts`,
  the five phone hunks of B.10.
- **Superseded:** upstream now does what a Loom hunk did; Loom's variant is
  deleted with a DL row. The list is at the end of §8.2.
- **Rule T** (tests), sharpened for upstream's story-testing rewrite
  (DL-3512, §6.4): pull 13 §5.2's rules
  ([`../38-cadence-pull-13-20261025/05-test-prune.md`](../38-cadence-pull-13-20261025/05-test-prune.md))
  and pull 18's sharpening stand: **a Loom line in a test block upstream
  deleted is kept when it is the only test of a Loom behaviour; otherwise it
  goes with upstream's block.** A Loom behaviour is a `loom:`-marked case or
  one a Loom PR added (`git log -S '<case name>' origin/main -- <path>`).
  **New this pull: a keep has one of two speeds.** Where the kept case
  compiles without upstream's harness (a unit test against the real function,
  or a case kept in place in a surviving file), **S1** re-homes it. Where it
  needs upstream's rebuilt `ProviderReplayHarness` or a story, **S2a**
  re-homes it, because S1 runs no check and a harness-bound test cannot be
  written blind; the zone file names it, its destination and the behaviour,
  and the lane leaves the deleted file for the lead's `git rm`. A kept case
  from a file upstream deleted whole goes to a Loom-only `*.loom.test.ts`,
  which does not conflict next pull. **No Loom case that is the only test of
  a Loom behaviour is dropped**; B.3's tests section lists the nine (four for
  S1, five for S2a) and what goes with upstream's blocks. A new Loom test
  follows upstream's mock ban; Loom's 39 existing mocking test files are
  grandfathered (DL-3508).
- **Rule C** (React Compiler): no `useMemo`/`useCallback` in a web file
  (DL-1273).
- **Rule I18N** (General Translation v12, unchanged from pull 18): a Loom
  string inside an upstream component is wrapped like its neighbours in v12's
  tagged form; Loom-only files stay English and excluded (DL-2023, DL-2416).
  The trial holds no retired `gt("…")` call.
- **Rule E:** write Loom's line with upstream's new names where upstream
  renamed something. This pull: `routeThreadRef` → `threadRef` in
  `DiffPanel.tsx` (with the review-follow redeclared, B.7); `idleTimeoutFor`
  → `checkWhenIdle` (DL-3514); `PeerLinks.enabled` → `PeerLinks.disabled`
  (DL-3525); `hostedAppUrl` gone in favour of the copy hook (DL-3520);
  `limitRecoveryCommand` now in `usageLimitRecovery.ts`; `RpcInstrumentation`
  as a namespace import in `ws.ts`; `@effect-diagnostics` comments in a
  conflict hunk written in upstream's `oxlint-disable … effecttsgo/…` form;
  **`vp run typecheck` → `vp run check` in every Loom gate and instruction
  (DL-3507)**; and restoring `export` on an upstream name a Loom file imports
  when upstream un-exported it (`deriveProviderThread`,
  `ThreadSettlementServiceV2`; a deleted upstream name is inlined or
  re-pointed, not restored).
- **Model-read text:** upstream's own prose is taken as written (§4) and
  Loom's is left as it is, with one exception this pull: the command rename
  of DL-3507, a fact, in `AGENTS.md` (four lines), the shipper role and two
  skills. The lead loads the `llm-instruction-change` skill before making
  those edits, and Gate 1 reads the wording against B.2's before-and-after
  blocks. `AGENTS.md` otherwise resolves to `HEAD` (B.2).

### 7.2 How S1 works on one uncommitted merge

S1 is one merge and one merge commit, resolved by a lead (opening and
closing) and three lane coders in parallel on disjoint files (§2.1). The merge
stays uncommitted while the lanes work. Pulls 16 and 18 ran this and lost
nothing; the rules are unchanged:

**The lead opens.** In this worktree: `git fetch origin` and confirm
`origin/main` is still `881948a257` (if it moved, merge it in first, never
rebase, DL row, and read Appendix C's open-PR table for what the PR meets);
`git cat-file -t 349fb6fb16e912613cc789b375b16a283e10d3db` prints `commit`
(no fetch of `upstream`, §1); `df -h / /mnt/fast` (§12); run the merge command
(§1); confirm `git diff --name-only --diff-filter=U` equals the 131 paths of
Appendix B (a path in no zone stops S1 and goes to the orchestrator); **delete
Loom's duplicate `allowBuilds.onnxruntime-node` lines from
`pnpm-workspace.yaml` and add the `onnxruntime-node` override (DL-3510,
DL-3511; B.1) before any install**; resolve B.1's manifests and scripts;
`git checkout --theirs pnpm-lock.yaml`; `vp i` until a pass leaves the
lockfile unchanged. Then the lanes start.

**A lane coder:**

- edits only the paths of its zones (Appendix B) and the unmarked files §7.3
  assigns to it; anything else it finds broken goes in its hand-back for S2;
- **never runs a git command that writes the index or the tree**: no `git
  add`, `rm`, `checkout`, `restore`, `stash`, `reset`, `merge`, `commit`.
  Reading is free: `git show :1:<path>` (base), `:2:` (Loom), `:3:`
  (upstream), `git diff 4cf5a21959 origin/main -- <path>`. To take a side
  whole: `git show :3:<path> > <path>`, or `sideresolve.py`, which rewrites
  the file and nothing else. A UD path is resolved by writing its S1 keeps to
  their new home and leaving the deleted file for the lead's `git rm`;
- when a file is done: no marker left (`rg -n '^(<<<<<<<|=======|>>>>>>>)'`),
  `node docs/upstream-sync/pull7-tools/parsesweep.mjs <files>` clean,
  `vp fmt <files>`, and for a Rule D file the per-file `loom`-line check;
- copies each finished file to `.artifacts/pull19-s1/resolved/<path>` (the
  working tree is the only copy of the work until the lead commits);
- writes its decision-log rows to `.artifacts/pull19-s1/dl-<lane>.md` in its
  own number range (§11), not into `decision-log.md`;
- does not run installs, `vp run check` or tests (the tree is half-merged);
- hands back: files resolved, new files created, unmarked files edited, UD
  paths to `git rm`, Rule T keeps made and those left to S2a, DL rows,
  anything left for S2.

**The lead closes** when all three lanes have handed back: resolves B.2 (the
docs, `AGENTS.md`, `README.md`) and makes the gate-command edits of DL-3507
(B.2's list: `scripts/ship.ts`, the shipper role, the two skills, the
operations docs), with the `llm-instruction-change` skill loaded; `git rm`s
the six UD paths; marker sweep over the whole tree; `parsesweep.mjs` over
every changed TS file; `dangling.py`; regenerates
`apps/web/src/routeTree.gen.ts` (no upstream route changed this week; keep
`/preview`); `vp i` again if a manifest changed; stages every resolved, edited
and new file; `vp fmt` on what it staged; the unmarked sweep gate against
`origin/main` evaluated against the new base (DL-921's method);
`Migrations.ts` byte-identical to upstream's; appends the lanes' DL rows to
`decision-log.md`; commits once (`--no-verify`); checks the commit has the two
parents of §1; **runs `node apps/web/scripts/lint-plan.mjs
recaps/pull18-rulings/recap.mdx` and records its exit code (0 expected)**;
removes the trial worktree and `.artifacts/pull19-s1/resolved/`; then runs
`vp run check` once and records the error counts by package and rule for S2
(observed, not gated: the mock ban, the suppression rewrite and Appendix D's
expected type errors are all still open at this point).

If a lane's work is lost (a tree-writing command ran after all), the lead
restores that lane's files from `.artifacts/pull19-s1/resolved/` and the
lane's unfinished paths with `git checkout -m -- <path>`, which re-creates
their conflict markers, and adds a DL row.

**Sequenced fallback.** If the orchestrator would rather not run concurrent
writers, the same five briefs run in sequence: lead opening, platform lane
(the contracts first), core lane, web lane, lead closing. Nothing else
changes.

**Splitting the web lane.** It is the heaviest session (about 0.85 of pull
15's S1, about 20 unmarked edits, three zone files of about 100 KB). If its
context runs short, or the orchestrator prefers it from the start, it splits
at a zone boundary: web lane A takes B.8 then B.7 (sidebar, archive, the copy
hook and move helper, panels), web lane B takes B.6 (chat, the
`openSideThread` guard, the review-comment card). The two share no file; the
copy-link contract (§7.3) is made in B.8 and B.6 only drops a line for it. DL
rows: A keeps DL-3600 to DL-3614, B takes DL-3615 to DL-3629.

**Splitting the core lane.** If B.3's judgement hunks run long, B.4 (the pi
packages) moves to a second session; the idle-release and sender-note
contracts (§7.3) are written out so the two can work apart. DL rows: B.3 keeps
DL-3570 to DL-3584, B.4 takes DL-3585 to DL-3599.

### 7.3 Cross-lane contracts and unmarked files

Lanes are disjoint by file, not by meaning. Each row of the first table is a
resolution two sessions must agree on. The lists after it are every file with
no conflict marker that S1 edits, by owner: about 45 edits, more than half of
them a Loom line following code upstream moved (Appendix D). The detail of
each edit (the exact lines) is in the zone file or appendix named.

| Subject | Sessions | The agreement |
| --- | --- | --- |
| Pi's idle release (DL-3514, §6.11) | core lane (B.3 and B.4), S2a | B.3 adds a marked fourth parameter `loomIdleMs?: number` to `checkWhenIdle` in `ProviderSessionManager.ts` (trial l.741 to 746), read before `options.idleTimeoutMs` and `runtime.idleTimeoutMs`; `scheduleIdleReleaseInternal` passes `entry.mcpAppWakeIdleMs ?? entry.idleTimeoutMs` (hunks at l.2162 and l.2241); the pin-deferred path takes upstream's `return "retry"`; thread unloads call it without the parameter. B.4 keeps upstream's 30 minutes in the adapter and leaves `sessionComposerLive.ts`'s per-thread values (30 minutes short, 2 hours long) as they are. S2a deletes Loom's short value as Superseded by #50837 only if `sessionComposerLive.test.ts` still asserts 30 minutes without it |
| Pi's sender-note skip and machine-named mentions (DL-3515, §6.10) | core lane (B.3), platform lane (B.9), Gate 1 | `restartSteerPrompt.ts` gains two marked inputs: the environment id passed to `projectComposerContextForProvider`, and a flag from `session.driver !== "pi"` that skips `withMessageSenderNote`. `ProviderTurnStartService.ts` passes both and drops Loom's old block (hunk `o@1753`); the steer path in `ProviderTurnControlService.ts` l.442 to 451 stays as merged. B.9 keeps Loom's optional `environmentId?: EnvironmentId` parameter and its filter in `packages/shared/src/composerContextReferences.ts` (trial l.502, l.511), which upstream's signature lacks |
| Loom threads' MCP capability set | core lane (B.3), Gate 1, S2a | `ProviderSessionManager.ts` hunk 1 keeps Loom's `["workstream", "pull-requests"]` (plus `preview`, `device`, `background-wait` when on), not upstream's `orchestration, worktree, pull-requests, issues`, which would hide every Loom workstream tool. S2a's `registration.test.ts` and `agentContextLimit.test.ts` serve `/mcp` with that set |
| Pi's prompt block (DL-3517, DL-905) | core lane (B.4), Gate 1 | `mcpExtensionSource.ts` keeps Loom's `before_agent_start` (no injected text); upstream's browser, orchestration and PR-linking constants and imports go; its skill-punctuation imports, the `T3_MCP_BROWSER_TOOLS_ENV` export (read by `mcpInjection.ts`) and the compaction and fast-mode additions stay. If the extension string loses upstream's new commands the extension fails to load in every pi thread |
| Loom's services reach upstream's stories (§6.4) | core lane (B.3 source and its tests), S2a | `runtimeLayer.ts` keeps `LoomSessionComposerLive`, `LoomStore.layer` (×2) and `ServerEnvironment.layerIdentity` (×2) among the layers `layerCore` builds. `testkit/ProviderReplayHarness.ts` takes upstream's side in all four hunks and drops `configureMcp: false` (option deleted, #53427). Upstream's 23 story files (124 cases) then run on Loom's orchestrator for the first time; S2a resolves what fails there by Rule T |
| Test keeps and their sessions (DL-3512) | core lane, S2a, lead closing | The core lane writes the four S1 keeps (`pendingSteering.test.ts`'s DL-1708 unit case; the new `CheckpointRestoreSafety.loom.test.ts`; the two kept in place in `ProviderSessionManager.test.ts` and `ThreadSettlementService.test.ts`) and the new `adapter.loom.test.ts` (three re-homed pi tests and #655's two refused-Compact rows, found by content); if it runs short on `adapter.loom.test.ts`, S2a writes it from B.4's rows. S2a writes the four harness-bound files. The lead `git rm`s the six UD paths |
| `deriveProviderThread` and `ThreadSettlementServiceV2` exports | core lane, S2a | S1 restores each `export` with a marked line (`IdAllocator.ts` l.250, `ThreadSettlementService.ts` l.273); S2a does not edit the Loom tests' imports (`IdAllocator.loom.test.ts`, `loom/prToolkit.test.ts`) |
| Foreign-home guard on automatic pulls (DL-3528, §6.26) | platform lane (B.5), core lane (B.3) | The platform lane puts the guard inside `GitWorkflowService.autoPullDefaultBranch` (result union gains `"foreign-home"`); `VcsStatusBroadcaster.ts` hunk 2 takes upstream's body with no guard of its own. B.3 keeps `refuseForeignHomeSideEffect("autoPullProjects.pullCurrentBranch", cwd)` before the startup pull in `serverRuntimeStartup.ts` hunk @237 (redundant with the inner one, kept) |
| `Replay (dev)` allowance | core lane (B.3) | `ProviderSessionManager.ts` l.3765 to 3790, outside B.3's markers, stays untouched when hunk @3831 is resolved (that hunk keeps Loom's compose block and drops `openedWithLinkedEnvironments`); S4 relies on it (DL-3535) |
| The migration gate (DL-3513, §6.9) | platform lane (B.5), Gate 1, S2a, S3 | `Sqlite.ts` l.137 reads ``if (latest < BUILD_MIGRATION_HEAD \|\| (yield* hasPendingLoomMigrations())) yield* migrate; // loom: both ledgers``, as B.5 and Appendix D.1 both write it; S2a keeps `Sqlite.test.ts`'s Loom case; S3 proves it on the built server |
| First-boot keybindings rewrite (§6.28) | platform lane (B.5), S4 | `apps/server/src/keybindings.ts` @601 keeps upstream's `replaceAlongsideWith` path (#54942) and Loom #665's ordering; upstream's new test takes Loom's order (S2a). Upstream's Usage shortcuts then outrank Loom's tab jumps 3 and 4 on a Mac's Usage page only (accepted, `follow-ups.md`) |
| Linked environments always on (DL-3525, §6.31) | platform lane (B.5), core lane (B.3), S2a | The platform lane edits `apps/server/src/loom/link/LoomLinkClient.ts` (code and strings). The core lane drops `openedWithLinkedEnvironments` from `ProviderSessionManager.ts` hunk @3831. S2a removes the retired key from `crossing.test.ts` and `capabilities.test.ts` and rebuilds "nothing crosses while links are off" on a policy-built machine. No session restores `linkedEnvironmentsEnabled` |
| An expired browser sign-in (§6.39) | platform lane (B.9), Gate 1 | `packages/client-runtime/src/connection/driver.ts` hunk @361: upstream's block with its bearer `catchIf`, and Loom's `reclassifyEstablishmentFailure` catch on `opened.ready` inside it. Dropping Loom's catch compiles and leaves an expired browser on a reconnecting spinner |
| The settings patch is a type (DL-3523, §6.36) | platform lane (B.9), S2a | Nothing decodes `ClientSettingsPatch` as a schema; `LoomClientSettingsPatchFields` is deleted |
| Thread links (§6.38) | platform lane (B.9), web lane | `parseThreadLinkHref(href, appOrigins = [])` is upstream's signature; Loom's page-origin prefix check runs first inside it; `setPageThreadLinkOrigin` stays exported for `apps/web/src/loom/shareOrigin.ts`; trial l.96 to 97 take upstream's bare-link look-ahead |
| Copied thread links (DL-3520, §6.43) | web lane (B.6, B.8), Gate 1 | No `thread` object passed to the copy hook carries `hostedAppUrl`: B.6 drops `ChatView.tsx` @16's `shareOrigin` import and @2883's line, B.8 drops `CommandPalette.tsx` hunk 4's. B.8's edits D and E put `shareOrigin()` in `useActiveCopyReferenceTarget.ts` (l.166, l.264) and the palette's "Copy thread link" (@656) |
| Loom children open by navigation (DL-3519, §6.42) | web lane (B.6 edit, B.7 panel), platform lane (B.10, follow-up only) | B.6 adds the one marked guard at the top of `openSideThread` in `apps/web/src/lib/sideChatPane.ts`; it is the only exemption for the activity banner and the Subagents panel. `useThreadLifecycle.tsx` @531 keeps Loom's `sideThreadKindOf(shell?.source)` with upstream's `lineage?.` and does not try to exempt the banner by itself. B.7 keeps upstream's Subagents surface with no Loom filter (DL-3526). The phone's Agents sheet is as shipped; a child opening beside its root on a wide layout is a phone check |
| Loom children in the Subagents list (DL-3526, §8.1) | web lane, platform lane, S2b | One ruling for both clients: web and phone read the same `descendantSubagentsAtom` in `packages/client-runtime/src/state/threadShell.ts`. If Carl rules "hide", the filter goes there once, not in either app |
| Move refusal for workstream roots (DL-3521, §6.45) | web lane (B.6, B.8) | The refusal lives in `canMoveThreadWorkspace` (`apps/web/src/state/threadWorkspace.ts`, B.8 edit C); `Sidebar.tsx` hunk 4 takes upstream's call; `useThreadActionMenu.ts` keeps its merged inline copy; `ChatView.tsx` keeps its own `useHasLoomChildren` gate. The server refusal (`ThreadWorkspaceService.ts`) is unchanged |
| Right-panel props | web lane (B.6 `ChatView.tsx`, B.7 `RightPanelTabs.tsx`) | `RightPanelTabs` and `RightPanelEmptyState` accept Loom's `onAddTasks`, `loomSurfaceActions`, `deviceAvailable={false}` and upstream's `onAddSubagents`, `subagentsAvailable`, `subagentsStatus`; `ChatView` passes all of them plus `serverThreadRef` |
| The Diff panel's `threadRef` (§6.58) | web lane (B.6, B.7), Gate 1 | The prop is the panel's own thread. Inside `DiffPanel.tsx` the prop is destructured as `routedThreadRef` and `threadRef` is redeclared as the review it follows (`useReviewFollow(routedThreadRef).threadRef`). Writing `const routedThreadRef = threadRef` compiles and shows the root's turns under a child's label |
| The review-comment union | web lane (B.6, B.7) | Loom's `line \| mdx-anchor` union stays in `reviewCommentContext.ts`; upstream's new readers of `selection`, `diff` and `fenceLanguage` narrow on `kind === "line"` (`composerContextPresentation.tsx` l.453 to 456, `UserMessageReviewCommentCard.tsx`, `AnnotatableCodeView.tsx`); `buildFileReviewComment` keeps `kind: "line"` |
| Image previews (DL-3524, §6.59) | web lane (B.7), platform lane (B.9) | The Superseded call rests on `keepUnchangedFile` in `packages/client-runtime/src/state/assets.ts`, which B.9 leaves as upstream's (its `assets.test.ts` row changes only an import) |
| Thread action menu input | web lane (B.6, B.8) | `useThreadActionMenu.ts` keeps both `readRouteThread` (Loom) and `shortcutLabel` (#53166); `ChatHeader.tsx` @236 passes both. B.8 takes upstream's rebuilt `buildSidebarThreadMenuItems` wrapped in Loom's Goal ▸ submenu |
| Thread groups, taken whole (DL-3526, §6.40) | web lane (B.8), core lane (B.3), platform lane (B.9, B.10) | Every zone keeps upstream's group code as it is: `thread.group.set`, fork grouping and `group: "keep"` in the shell wire (B.3); `threadGroupsEnabled` default false (B.9); the outline row with Loom's badges in the `agents` token and Loom's `rowAttentionOf` clause beside upstream's `!grouped.group` (B.8); the phone list (B.10). No `loom:` hunk for groups; Loom's `thread.spawn` gains no grouping |
| Row pills while #705 waits | platform lane (B.10), web lane (B.8) | `thread-list-v2-items.tsx` @3144 and `SidebarThreadRow.tsx` both carry `main`'s current pills; #705 rebases once after the pull |
| One `onnxruntime-node` build (DL-3511) | lead opening, S2a, S3 | The override in `pnpm-workspace.yaml` is the only fix. Nobody pins `apps/server`'s `onnxruntime-node` back to 1.30.0 or edits `third-party-licenses.config.json` for it |
| Lockfile and manifests (DL-1220) | lead, every lane | Lanes never edit `pnpm-lock.yaml` or a manifest; a lane needing a dependency change asks the lead, who re-runs `vp i` until the lockfile is stable |
| Root scripts and the gates (DL-3507) | lead opening (B.1), lead closing (B.2) | B.1 resolves `package.json` @40 keeping `"loom-evals"` and dropping `"lint"`; no root `typecheck` or `tc` comes back. `scripts/check-changed.ts` @619 keeps Loom's two `runI18n = false` lines (DL-2416, DL-3013) on upstream's `affectedDirs`/`checkPaths`, dropping Loom's `filters` and `typecheckWorkers`. B.2's four `AGENTS.md` lines, `docs/operations/00_development.md`'s line (upstream's without "i18n catalogs, ", plus Loom's marker) and the gate-command edits assume exactly that |
| Docs that describe code | lead closing (B.2), platform lane (B.5), web lane (B.8) | `docs/user/diagnostics.md` takes upstream's sentence then Loom's polkit sentence because B.5 keeps #53574's keep-awake hold for pull request watches beside Loom #668's latch. `docs/user/thread-sidebar.md` takes upstream's **Copy reference** line because B.8 takes upstream's menu with **Copy link** and **Copy other** |
| Suppression comments (DL-3509) | platform lane, S2a, S2b | Only `WorkspaceFileSystem.test.ts` hunk 1 is resolved in S1 (Loom's `// loom:` line, then upstream's `oxlint-disable effecttsgo/node-builtin-import -- …` line); every other `@effect-diagnostics` comment is left for S2's scripted rewrite, not hand-edited in S1 |
| The mock allowlist (DL-3508) | S2a, S2b | S2a creates `oxlint-plugin-t3code/legacy-mock-soup-allowlist.loom.json` (39 files, 8 of them on S2b's paths) and the marked `excludeFiles` line before S2b runs `vp run check`. Loom lines in upstream test files are B.3's and B.5's, not added to the list |
| `apps/mobile-nitro` in the check | S2b, lead closing | No Loom edit inside the app. A failure of upstream's own is recorded in a DL row; a failure caused by Loom's shared code is fixed in the shared package (DL-3171's precedent) |
| Gate 2's known breaks | S1 lanes, S2a, S2b, Gate 2 | Appendix C's two "Known breaks" tables and Appendix D's last section are the closed list: an error listed there with its session named is not a new DEFECT; any other build or type error on a Loom line is |
| The pi Settings → Tools branch (Carl's ruling 3) | that goal's own catch-up; core lane | The unmerged branch shares only `packages/provider-pi/src/server/mcpInjection.ts`, adjacent to #31540's lines. Whichever lands second keeps both sides |

**Unmarked edits: lead, opening** (B.1)

- `pnpm-workspace.yaml` l.29 to 31: delete Loom's `allowBuilds.onnxruntime-node` line and its two comment lines, keeping `protobufjs: false` (DL-3510). **Before any install.**
- `pnpm-workspace.yaml` after l.218 (the `@types/hast` override): add the marked `"@huggingface/transformers>onnxruntime-node": 1.31.1` override (DL-3511).

**Unmarked edits: core lane** (B.3, B.4)

- `apps/server/src/orchestration-v2/ProviderSessionManager.ts` l.741 to 746: `loomIdleMs` on `checkWhenIdle` (DL-3514).
- `apps/server/src/orchestration-v2/restartSteerPrompt.ts` (upstream-only file): the `environmentId?` and `senderNote?` inputs; pass both from `ProviderTurnStartService.ts` l.1772 (DL-3515).
- `apps/server/src/orchestration-v2/legacy/LegacyV1ThreadImporter.ts` l.95, l.423, l.846 to 851 and after the loop: `earlier_consults` on `TranscriptRow`; `ordinal` and `imported` on `listConsults`; upstream's `(message) =>` lines restored; the consult pass (B.3).
- `apps/server/src/orchestration-v2/ThreadSettlementService.ts` l.273: `export` restored on `class ThreadSettlementServiceV2`, marked; trial l.13 to 14 of its test: Loom's two unused imports deleted.
- `apps/server/src/loom/economics/RerouteSweep.test.ts` and `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts`: import `limitRecoveryCommand` from `usageLimitRecovery.ts` (#47946).
- `apps/server/src/loom/steering/pendingSteering.test.ts`: the DL-1708 unit case; `apps/server/src/orchestration-v2/CheckpointRestoreSafety.loom.test.ts` (new): the isolated-child cases, verbatim (DL-3512).
- `packages/provider-pi/src/server/adapter.ts` l.2367: `finalizeTurn` ends only the calls upstream's `openTools` no longer tracks (B.4 hunk 3 row; §6.16); l.2772: two marked lines skipping `customType === "loom-bg-job"` in `message_end` (DL-3518).
- `packages/provider-pi/src/server/adapter.test.ts` near l.2903: upstream's first failed-compact row's `error` becomes `"No model selected"`, marked; `adapter.loom.test.ts` (new): the three re-homed Loom tests and #655's two rows.
- `packages/provider-pi/src/server/maintenance.loom.test.ts` l.15: import `PiMaintenanceResolver as PI_UPDATE` from `./maintenance.ts` (B.4's `driver.ts` row keeps DR-11's behaviour).
- `packages/provider-core/src/server/IdAllocator.ts` l.250: `export function deriveProviderThread(`, marked.
- `apps/server/src/provider/ProviderOrchestrationAdapterInfrastructure.test.ts` l.1: the unused `NodeCrypto` import deleted.

**Unmarked edits: web lane** (B.6, B.7, B.8)

- `apps/web/src/lib/sideChatPane.ts` l.82: the guard at the top of `openSideThread` (navigate when `readThreadShell(input.threadRef)?.source.workstream != null`) and its marked import (DL-3519; B.6).
- `apps/web/src/hooks/useActiveCopyReferenceTarget.ts` l.14, l.166, l.264 and `apps/web/src/components/CommandPalette.tsx` l.123, l.656: `shareOrigin()` replaces `configuredHostedAppUrl()` (DL-3520; B.8 edits D and E).
- `apps/web/src/state/threadWorkspace.ts` l.91 to 99: `canMoveThreadWorkspace` takes `id` and refuses a thread with Loom children (DL-3521; B.8 edit C); `Sidebar.tsx` l.329: the unused `readHasLoomChildren` import deleted.
- `apps/web/src/components/settings/ArchivedThreadsPanel.tsx` (l.44 to 47, l.120 and the `filteredGroups` loop) and `apps/web/src/loom/ArchiveSearchInput.tsx`: Loom's duplicate imports and query state deleted, `archiveRowsOf` nesting inside upstream's filter, the Loom file kept only for `focusArchiveSearch` (DL-3522; B.8 edits F and G).
- `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` l.4: Loom's duplicate `useAtomValue` import deleted; **the web build fails without it** (B.8 edit H).
- `apps/web/src/components/chat/UserMessageReviewCommentCard.tsx` l.29 to 72 (new upstream file): the prop narrowed to `LineReviewCommentContext`, the `queryThreadId` prop and the `PromotedFromQuery` block, marked; `UserMessageContextChips.tsx` l.52, l.91, l.583 to 587: the matching import and call changes (B.6).
- `apps/web/src/components/composerContextPresentation.tsx` l.453 to 456: `fenceLanguage` read only on the `line` arm, marked (B.6).
- `apps/web/src/loom/verifiedFileChips.tsx` l.43 to 48, l.134 to 176: `fileLinkChip`'s fifth parameter `linkLabel` forwarded (B.6).
- `apps/web/src/components/chat/MarkdownFileLink.tsx` l.358 to 370: Loom's click-time re-verify inside upstream's `handlePrimaryClick` (B.6 @393).
- `apps/web/src/loom/openQuestions/OpenQuestionsRail.tsx` l.14: `OptionRadio` becomes a local function (upstream deleted it; B.6 @429).
- `apps/web/src/components/files/mdx-plan/blocks/questionRefs.tsx` l.196, `apps/web/src/components/files/mdx-plan/annotation/MdxPlanAnnotationLayer.tsx` l.1286, `apps/web/src/loom/context-viz/growth/GrowthView.tsx` l.77: `preventDefault` when Escape is consumed (DL-3527).
- `apps/web/src/components/DiffPanel.tsx` l.301 (destructure `threadRef: routedThreadRef`) and l.494, 1031, 1047, 1048, 1167, 1372, 1523, 1524, 2057 (Loom's `routeThreadRef` becomes `threadRef`) (B.7 hunk 1).
- `apps/web/src/components/files/FilePreviewPanel.tsx` l.79, l.315, l.328 to 335, l.346 on: upstream's `<PreviewImage key={imageUrl} …>`, `RevisionImage` and the `useWorkspaceMutationRefresh` import deleted (DL-3524).
- `apps/web/src/reviewCommentContext.ts` l.532 to 535 and `apps/web/src/components/diffs/AnnotatableCodeView.tsx` l.21 to 24, 54, 188, 231 to 236: `LineReviewCommentContext` for relocation and drafts (B.7).
- `apps/web/src/diffPanelStore.ts` l.270 to 292: `migrateDiffPanelState` carries `defaultScope` (`?? "branch"`); `apps/web/src/loom/review/useLoomChangeMarks.ts` l.142: `selectThreadDiffPanelSelection(state, threadRef)` (#53158).
- `apps/web/src/loom/chatPathScan.ts` l.41: `trimClosingDelimiters(raw, "")`; `apps/web/src/components/files/FileMarkdownPreview.tsx` l.9 to 15: `fileMarkdownBaseDir` returns `documentBaseDir(relativePath, cwd)` (B.7).

**Unmarked edits: platform lane** (B.5, B.9, B.10)

- `apps/server/src/persistence/Sqlite.ts` l.77 to 91 (rename `hasPendingForkAwareMigrations` to `hasPendingLoomMigrations`, drop its `hasPendingMigrations()` line) and l.137 (the gate on both ledgers) (DL-3513).
- `apps/server/src/git/GitWorkflowService.ts` l.99 to 105 and l.524 to 545: the foreign-home guard at the top of `autoPullDefaultBranch`; `apps/server/src/vcs/VcsStatusBroadcaster.ts` l.45, l.56 to 57, l.1120 and its test l.43: the unused import and constant deleted, Loom's batch call wrapped in upstream's routine-span annotation (DL-3528).
- `apps/server/scripts/migrate-dev-db.ts` l.195 to 199: `rootIsCopied` rebuilt on `memberIsVisible` (B.5 hunk @173).
- `apps/server/src/loom/link/LoomLinkClient.ts` l.28 to 29, l.59, l.96, l.105: `links.disabled !== undefined`, `LINKED_ENVIRONMENTS_OFF_HERE` deleted in favour of upstream's sentence, `UPSTREAM_OFF_THERE` becomes `"The linked environment has linked environments turned off"` (DL-3525).
- `packages/contracts/src/settings.ts` l.22, `settings.loom.ts` l.104 and l.129 to 136, `settings.loom.test.ts` l.7, l.16, l.89 to 91: `LoomClientSettingsPatchFields` and its decode removed (DL-3523).
- `packages/shared/src/threadLinks.ts` l.96 to 97: upstream's bare-link comment and look-ahead with `TRAILING_PUNCTUATION` (B.9 hunk 1 row).
- `apps/desktop/src/preview/Manager.test.ts` l.2146 and l.2201: upstream's test title restored and Loom's same-document block deleted, Superseded by #50615 with `Manager.ts` (B.10).

**Unmarked edits: lead, closing** (B.2's list and before-and-after blocks; DL-3507)

- `AGENTS.md` l.7 (with the three lines inside the conflict @136); `scripts/ship.ts` l.239 to 250 (two gate steps become one `vp run check` step) and `scripts/ship.test.ts` l.48 to 53; `.t3code/roles/shipper.md` l.1; `skills/ship/SKILL.md` l.24 to 25; `skills/workstream-review-gate/SKILL.md` l.56 to 57; `docs/operations/shipping.md` l.73, l.103 to 104; `docs/operations/platform-update.md` l.333, l.385 to 386; `docs/operations/prompt-prune-watchlist.md` l.63 to 64, l.83, l.92 to 93; `infra/pi-patches/README.md` l.212, l.254.
- `git rm` of the six UD paths; `routeTree.gen.ts` regenerated.

**Everything else unmarked is S2's**, named in each zone file's "Left for the integration tracks" and in [`s2-lint-conformance.md`](s2-lint-conformance.md): the allowlist and the suppression rewrite (DL-3508, DL-3509); the two `require-error-cause` lines (`UsageLimitSources.ts` l.444, `cliproxyApi.ts` l.658); `NodeCrypto.layerSecureRandom` beside `IdAllocator.layer` in five Loom-only test files; `PiDriver.defaultConfig()` in `PiAdapterV2.loom.test.ts` l.705; the projection flush (DL-3537); the five harness-bound test re-homes and the two `PullRequestWatchReactor.test.ts` rows (l.656, l.908); the link tests (DL-3525); `VcsStatusBroadcaster.test.ts` l.1341 and l.1384; `keybindings.test.ts`; `IdAllocator.test.ts`'s recovery-key asserts; `agentContextBudget.json` re-measured (S2a); `DiffPanel.browser.test.tsx` l.584 to 680, `FilePreviewPanel.browser.test.tsx` l.875 to 905, `modelSelection.test.ts` l.405 to 410 (S2b).

### 7.4 New upstream files and directories: take verbatim

Migrations 134 to 137 and 134's test; `apps/server/src/orchestration-v2/story/` and its specs (§6.4); `apps/server/src/orchestration-v2/restartSteerPrompt.ts` and `usageLimitRecovery.ts` (then DL-3515's edit and the import re-points); `apps/web/src/hooks/useActiveCopyReferenceTarget.ts`, `apps/web/src/components/chat/UserMessageReviewCommentCard.tsx`, `ThreadSubagentsPanel.tsx` and the pop-out window code (then the web lane's edits above); the thread-groups code on every client; `scripts/lint-staged.ts`; `oxlint-plugin-t3code/`'s new rules and `legacy-mock-soup-allowlist.json` (upstream's 607 paths, untouched; Loom's list is its own file); the renamed knip and `@vitest/browser` patches and the two micromark patches; the translation catalogues; `docs/user/custom-frontends.md`; `apps/mobile-nitro/` (inert for Loom's build, §6.62); `.repos/` (merges clean).

### 7.5 What Gate 1 reads

Gate 1 is **one reviewer** (§2.2), read-only on the merge commit. In every zone
file the rows whose last column says **reads** are theirs: 104 rows
across B.1 to B.10 (each zone file's opening paragraph states its count). On
top of those, whatever their rows say:

- **Two scripted checks first:** (1) the `merge-tree` check (§13): `git diff
  --name-only $(git merge-tree --write-tree --no-messages HEAD^1 HEAD^2) HEAD`
  lists only Appendix B's paths, §7.3's unmarked files and files a DL row
  names; (2) the `loom`-line sweep: every `loom` line on `origin/main` in the
  131 paths and the §7.3 unmarked files is present in the merge or named in a
  DL row; every line upstream added to those files is present or named in a
  DL row or a zone-file reason (pull 16's method).
- **Breaks before anything runs:** `pnpm-workspace.yaml` has one
  `allowBuilds.onnxruntime-node` key and the marked override (DL-3510,
  DL-3511); `useAvailableSettingsSearchItems.ts` imports `useAtomValue` once.
- **Silent losses that compile, server:** `Sqlite.ts` l.137 (the gate reads
  both ledgers, DL-3513); `ProviderSessionManager.ts` (`checkWhenIdle`'s
  fourth parameter and what is passed to it, DL-3514; Loom's capability set
  in hunk 1; the Replay allowance untouched); `restartSteerPrompt.ts` and
  `ProviderTurnStartService.ts` hunk 2 (the pi sender-note skip and the
  environment id, DL-3515); `ThreadSettlementService.ts` hunks 1 to 3 (Loom's
  `isDelegatedAppThread` still compiles and silently drops #53006);
  `ThreadLaunchService.ts` (the six Loom spread lines present); `LegacyV1ThreadImporter.ts` (the consult pass and Loom-origin authorship on
  the paged importer); `adapter.ts` hunk 3 and l.2367 (`finalizeTurn` ends
  only the calls pi's exit cleared), hunks 4 to 7, and l.2772 (the
  background-job filter, DL-3518); `textGeneration.ts` (Loom's `return`
  became `break`); `mcpExtensionSource.ts` hunks 1, 3 and 4 (DL-3517: no
  injected text, upstream's compaction and fast-mode additions intact);
  `IdAllocator.ts` hunk 1 (Loom's `deriveId` lines, upstream's
  `pendingProviderThread`, `deriveProviderThread` exported);
  `driver.ts` in `provider-pi` (DR-11: Loom's bundled pi still offers no
  "Update now"); `VcsStatusBroadcaster.ts` (upstream's poll loop absent, the
  sampling line on Loom's poller) and `GitWorkflowService.ts` (the
  foreign-home guard inside `autoPullDefaultBranch`); `keybindings.ts` @601
  (both #665's order and #54942's replacement); `migrate-dev-db.ts`
  (`rootIsCopied` on `memberIsVisible`, no second `PROVIDER_SESSIONS_TABLE`);
  `DatabaseMaintenance.ts` (Loom's search rebuild inside upstream's `rewrite`
  block, issue #598); `LoomLinkClient.ts` (DL-3525).
- **Silent losses that compile, shared packages:**
  `composerContextReferences.ts` (the `environmentId` parameter kept);
  `connection/driver.ts` (both sign-in probes); `threadLinks.ts` hunk 1 and
  l.96 to 97; `settings.ts` (the 100-line hunk dropped and every standing
  default of §8.2 still at its line).
- **Silent losses that compile, web:** `sideChatPane.ts` (the guard at the top
  of `openSideThread`, DL-3519); `useActiveCopyReferenceTarget.ts` l.166 and
  l.264 and `CommandPalette.tsx` @656 (`shareOrigin()`, DL-3520);
  `threadWorkspace.ts` (`canMoveThreadWorkspace` refuses a root with
  children, DL-3521); `DiffPanel.tsx` hunk 1 (the prop destructured as
  `routedThreadRef`, `threadRef` redeclared from `useReviewFollow`); the six
  B.6 hunks of §6.56 (the control-message sender in
  `TimelineUserMessageRow.tsx`, hand-off and promotion receipts in
  `MessagesTimeline.tsx`, the stale-chip re-check in `MarkdownFileLink.tsx`,
  `useThreadLifecycle.tsx` hunk 1, the consult card in
  `TimelineV2EventRow.tsx`, the `@` guard beside `!` matching in
  `composer-logic.ts`); `UserMessageReviewCommentCard.tsx` (the
  `queryThreadId` link); `Sidebar.tsx` hunks 1, 3 and 4;
  `SidebarThreadRow.tsx` hunks 1 and 2 (Loom's status chain on
  `resolveThreadStatusPresentation`; a lost connection still outranks Loom's
  label); all five `ArchivedThreadsPanel.tsx` hunks and edit F (nesting
  inside upstream's filter, DL-3522); `modelSelection.ts` hunks 1 to 3;
  `FilePreviewPanel.tsx` (`RevisionImage` gone and upstream's keep in its
  place, DL-3524: accept, or name the zone file's fallback).
- **Silent losses that compile, phone:** the five B.10 re-applications (the
  question card's "Asked N ago" line, the workstream breadcrumb under the
  thread header, the sub-thread and goal-task pills on a row, the
  failing-login banner on the Usage page, the palette's project chip).
- **Model-read text:** `git diff HEAD~1 -- AGENTS.md` (against the first
  parent) is exactly the four lines of B.2; the shipper role, the two skills
  and `scripts/ship.ts` read as B.2's after-blocks; `README.md` unchanged; no
  other role, skill or Loom tool prose changed.
- **Tests:** the four S1 keeps of §6.4 present; `adapter.loom.test.ts` holds
  the three re-homed pi tests and #655's two rows, or the hand-back says S2a
  writes it; the five harness-bound keeps are named for S2a in the lead's
  hand-back, not silently dropped; the six UD paths removed.
- **Unchanged by rule:** `Migrations.ts` byte-identical to upstream's;
  `LoomMigrations.ts` head still 1077 (or the head a catch-up merge brought);
  `families.ts` and `families.test.ts` untouched; `rightPanelStore.ts`'s
  storage version still 18.

Gate 1 also checks: 0 markers; every Superseded deletion of §8.2 made in S1 has
its DL row; no Loom-only file was edited beyond §7.3's lists; the document
linter's exit code and the first `vp run check` counts are recorded (§7.2).

