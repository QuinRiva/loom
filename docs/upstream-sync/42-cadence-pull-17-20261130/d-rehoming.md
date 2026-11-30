## Appendix D: where a Loom hunk moves this pull

Upstream moved, renamed or deleted the code or document under these Loom
lines. Each row names the new home. A row whose new home is a file with no
conflict marker is the kind that is lost silently; §7.3 assigns each to a
lane. Everything not listed stays in its file (Rule U or in-file Rule D, in
the zone files).

**What the rename list says.** Upstream's 17 renames in range
(`upstream-namestatus.txt` `R` rows) are two terminal fonts, ten patch files
(version bumps), and five `docs/internals/` pages renumbered by #41330. None
is a file Loom modified, and no Loom-only source file imports any of them
(`imports.py`, plus a namespace-import and `import("…")` scan that found
nothing it missed: `.artifacts/pull17-measure/scratch/overlap/nsimports.py`).
The moves that matter are code moves inside a file or between files that git
records as edits, found by the orphan scan (Appendix A: an identifier on a
Loom-added line that the base has and upstream's blob does not).

### D.1 Into a different name or file

| Loom's lines (`origin/main`) | Moves to | Why | Who |
| --- | --- | --- | --- |
| `docs/internals/glossary.md`: three Loom sections, "Loom side threads", "Loom diff authorship", "Loom deploys" (with their `<!-- loom: … -->` markers) | **stays at `docs/internals/glossary.md` as a Loom-owned file** holding only Loom's three sections and a pointer to upstream's `00_glossary.md` (B.2's deleted-files table gives the text). Not appended to `00_glossary.md`: texts agents read name the old path (`AGENTS.md`, the in-repo `cold-reader` skill, pi-craft's `domain-modeling` skill, which tells agents to write terms there), and a Loom-owned file never conflicts again (DL-2504) | #41330 pruned `docs/internals/` and renumbered what it kept; the old file is deleted upstream (modify/delete) | S1 lead (B.2) |
| `docs/operations/development.md`: the host git 2.41 prerequisite (#329); the port-scoped dev home and unguarded seed (DL-1500, DL-1608) | `docs/operations/00_development.md`: the git note under "First checkout"; the dev-home paragraph replaces the seeding half of upstream's "State and ports" bullet (l.43), which still states the 500 MiB guard and `<worktree>/.t3/userdata` that Loom replaced | same (#41330) | S1 lead, closing (B.2) |
| `docs/operations/observability.md`: `sqlite` statement spans are opt-in (`T3CODE_TRACE_SQL_STATEMENTS`) | `docs/operations/04_observability.md`, beside upstream's new routine-span sampling paragraph, exactly as B.2's "Unmarked files" gives it. §8.2 keeps Loom's opt-in this pull (DL-2505): upstream's sampler keeps every slow statement span, and the trace window is already the cockpit's binding limit (issue #612) | same (#41330); the seam is #43209 | S1 lead (B.2) |
| Links in Loom text to deleted pages: `AGENTS.md` l.154 (`docs/operations/development.md#reusable-dev-credential`) and l.269 (`docs/internals/overview.md`, `docs/internals/glossary.md`); `README.md` l.91 and l.119 | `docs/operations/00_development.md#reusable-dev-credential`; `docs/internals/01_architecture.md`; `docs/internals/glossary.md` unchanged (the Loom glossary keeps its path, row above). B.2 lists the five `AGENTS.md` path edits exactly | same | S1 lead (B.2; both files are conflicted; a path fix, not a prose change) |
| Loom-only docs naming deleted pages: `docs/design/change-review-intent.md` l.104 (`docs/internals/overview.md`, "Turn completion and checkpoints"); `skills/cold-reader/SKILL.md` l.34 (`docs/internals/glossary.md`) | `01_architecture.md` (check the section survived the prune); the skill's glossary path stays valid because the Loom glossary keeps its path | same | nothing in the pull: the design doc is history and keeps its old path |
| `apps/mobile/src/features/threads/ShelllessSearchResultRow.loom.tsx` l.11 and l.86, `WorkstreamBadge.loom.tsx` l.28, l.104, l.165, and Loom's PR-label line inside `thread-list-v2-items.tsx` conflict hunk 2 (trial l.1776): `THREAD_LIST_V2_MONO_FONT` (`"Menlo"`) as `style={{ fontFamily }}` | `font-mono` in the `className`, no `style`, as upstream did to its own rows | #43840 deleted the constant: the monospace font is now a user setting (`font-mono` follows it) | S1 client lane (B.9) (the conflict hunk plus the two Loom-only files, one rename) |
| `apps/mobile/src/features/layout/workspace/AndroidWorkspaceSidebar.android.tsx` l.99: `workspace.state.selectedTab` | `selectedTab`, from upstream's `useWorkspaceTabsSelector` in the same component | #45789 removed `const workspace = useWorkspaceTabs()!` | S1 client lane (B.9) (unmarked file) |
| `apps/server/src/vcs/VcsStatusBroadcaster.ts` l.868 (merged outside the markers): Loom's batch port of the ref-snapshot skip calls `workflow.readLocalStatusRefSnapshot(entry.cwd)`; `VcsStatusBroadcaster.test.ts` l.1068 and l.1482 mock it | `workflow.readStatusRefreshRefs(entry.cwd)`, the name upstream's own single-repository refresh uses for the same read (`VcsStatusBroadcaster.ts` at `U` l.786); the two test mocks renamed and given `readStatusPoll` by S2a (B.5 gives both) | #43027 renamed `readLocalStatusRefSnapshot` in `GitWorkflowService`, `GitVcsDriver` and the core | S1 server lane (B.5) |
| Loom's side of `apps/web/src/components/chat/MessagesTimeline.tsx` hunk 2: `resolveTimelineMinimapHitStripWidth(viewportWidth, contentWidth)` | upstream's `resolveTimelineMinimapHitStrip(sideGutter)` lines; Loom's `publishTimelineAvailableWidth` block kept after them | #42876 renamed and reshaped the helper (`MessagesTimeline.logic.ts` lost the old export; `lostdecls-automerged.txt`) | S1 client lane (B.6) |
| Loom's side of `apps/server/src/usage/cliproxyApi.ts` hunk 1: the import of `antigravityAccountFingerprint`, `antigravitySummaryWindows`, `antigravityUserAgent` from `../provider/antigravityUsageLimits.ts` | nowhere: drop it, keep Loom's `makeUsageLimits` and `cliproxyLogin` imports | #43026 deleted the module (Antigravity limits are no longer read); no merged line uses the three names | S1 server lane (B.4) |
| Loom's side of the root `package.json` conflict: `"report:renders": "node scripts/render-metrics.ts"` | nowhere: upstream's `report:server` / `report:client` / `mobile:metrics` replace it | #43058 deleted `scripts/render-metrics.ts` | S1 lead, opening (B.1) |

### D.2 Onto a restructured region of the same file (Rule D with a map)

Silently merged; listed because a later edit there must know the new shape.

| File | Loom's block | Its place in upstream's new shape |
| --- | --- | --- |
| `apps/server/src/project/ProjectService.ts` | the `projectAutoPullOverrides` write on update | now duplicates upstream's `saveProjectSettings(input.projectId, input)` (#42128), which writes `defaultAutoPull` into the same project entry: Superseded (Appendix C) |
| `apps/web/src/components/chat/MessagesTimeline.logic.ts` | Loom's receipt rows in the row union | upstream computes `continuesWorkLog` inside `deriveMessagesTimelineRows` (#44037); Loom inserts its rows later, in `MessagesTimeline.tsx`, so the flag is computed without them (follow-up) |
| `apps/server/src/orchestration-v2/ProviderTurnStartService.ts` | run-less fork source; pi's author label | inside upstream's reshaped `start` and its new `recoveryRecords` / worktree-restore paths (#44172, #30773); merged in place, verified |

### Upstream deletions

65 upstream `D` rows. Loom modified exactly three of them, the three
modify/delete docs above (`glossary.md`, `development.md`,
`observability.md`); the merge leaves Loom's version in the tree and S1 deletes
it after re-homing per D.1. The other 62 Loom carries untouched, so the merge
deletes them, rightly: 13 source files (`imports.py`'s "Upstream deletions
Loom still carries" list: Clerk's token store, Antigravity usage limits,
`checkpointUntrackedBlobs.ts`, `ChangedFilesTree.tsx`, and the render
benchmark harness), two mobile dependency tarballs,
`apps/mobile/scripts/measure-renders.mts`, 43 docs pages (#41330; 46 docs
deletions less Loom's three) and three patch files superseded by version
bumps. What still names a deleted file after the merge is in D.1 (the
`cliproxyApi.ts` import, the `report:renders` script, the doc links); a grep of
the trial tree for every deleted source file's name finds nothing else.
`apps/web/test/fakeEnvironment.ts`'s four "lost" exports
(`emitTerminalMetadata`, `emitVcsStatus`, `isThreadSubscribed`, `runningRun`)
are upstream's own, removed with their only user `appScenarios.renders.tsx`
(#43058); nothing of Loom's uses them.
