## Appendix D: where a Loom hunk or import moves this pull

Upstream moved, renamed, deleted or un-exported the code under these Loom
lines. Each row names the new home and the edit. A row whose Loom line sits
in a file with no conflict marker is the kind that is lost silently; §7.3
assigns each to a lane (server lane: `apps/server` and server packages; web
lane: `apps/web`; phone and packages lane: `apps/mobile`, `apps/desktop`,
`packages/contracts`, `packages/shared`, `packages/client-runtime`).
Everything not listed stays in its file (Rule U or in-file Rule D, in the
zone files).

**What the rename list says.** Upstream's 27 renames in range (`git diff -M
--name-status 46f558a487 4cf5a21959`, `R` rows) are this week's move of
phone logic into shared packages (#49141 and siblings: `resume-thread.ts`,
`threadActivity.ts`, `guestShareAvailability.ts`, `messageTimestamp.ts`,
`projectFaviconColorScheme.ts`, the pull-request filter and review-draft
modules), `apps/web/src/state/revisionedQuery.ts` into client-runtime
(#46714), `sidebarRowPreviewThreads.ts` into client-runtime (#48707), two
testkit fixtures (`grok_output.ts` to `shared_output.ts`), the Grok usage
reader into `apps/server/src/usage/grokTranscriptUsage.ts` (#46363), and four
patch files (version bumps). **None is a file Loom modified.** Four of them
are imported by a Loom file or a Loom-side conflict line (D.1). Every other
importer of an old path is an upstream file upstream rewrote, or a base test
Loom never touched that the merge deletes with its module
(`renamed-importers.sh`, Appendix A).

**What the un-export sweep says.** #49319 (`c4c0b716c2e`) deleted about
21,000 tests and then dropped `export` from names whose only importers were
those tests. Two such names are imported by Loom-only files from files Loom
never edited, so the merge takes upstream's text silently (D.1, rows 7 and 8).
`imports.py` (Appendix A) found no other Loom-only file importing a name the
merged tree lacks, apart from the moves below; `conflict_imports.py` ran the
same name check over every Loom-added import line in the 174 conflicted
files' Loom side and found two more (D.1, rows 3 and 9) plus the Loom-added
exports listed in D.2.

### D.1 Into a different name or file

| # | Loom's lines (`origin/main`) | Moves to | Why | Who |
| ---: | --- | --- | --- | --- |
| 1 | `apps/web/src/loom/review/AuthorCard.tsx` l.37 and `apps/web/src/loom/review/useLoomAuthorship.ts` l.13 (Loom-only): `import { revisionedQuery } from "../../state/revisionedQuery";` | `import { revisionedQuery } from "@t3tools/client-runtime/state/revisionedQuery";` (exports key `./state/revisionedQuery`, client-runtime `package.json` l.259 at `U`). Same signature (`revisionedQuery<A>(query, revision, options)`); upstream added `workingTreeStatusRevision` and `branchChangesStatusRevision` beside it | #46714 moved the module into client-runtime so the phone shares it; `apps/web/src/state/revisionedQuery.ts` is gone | S1 web lane (B.7 lists the same edit) |
| 2 | `apps/web/src/loom/CacheFuelRing.tsx` l.25 and l.192, `apps/web/src/loom/CacheHoverBlock.tsx` l.12 and l.151, `apps/web/src/loom/GoalThreadsSection.tsx` l.12 and l.27 (Loom-only): `import { resolveSidebarThreadStatus } from "../components/Sidebar.logic";` | `import { resolveThreadListStatus } from "@t3tools/client-runtime/state/thread-status";` and the three calls renamed `resolveThreadListStatus(thread)`. Same rules in the same order as the base function (`threadStatus.ts` l.52 to l.86 at `U`), plus upstream's new `remoteWorking` reading as `"working"`; the status union has the same twelve values, so Loom's `=== "working"`, `"approval"`, `"input"` comparisons hold. `SidebarThreadSummary` is now `EnvironmentThreadShell` (`apps/web/src/types.ts` l.109), which the input type picks from | #48707 moved the sidebar's status model into client-runtime for the phone; `Sidebar.logic.ts` (conflicted, B.8) no longer has the function on either side | S1 web lane |
| 3 | Loom's reshaped call in `apps/web/src/components/sidebar/SidebarThreadRow.tsx` (conflicted, B.8; trial l.925 to l.927): `shouldRecedeSidebarThread({ … })` | `shouldRecedeThreadListRow({ … })`, which upstream's side already imports at l.105 from `@t3tools/client-runtime/state/thread-status`; keep Loom's surrounding condition | same (#48707) | S1 web lane (B.8) |
| 4 | Loom side of `apps/web/src/components/files/projectFilesQueryState.ts` hunk 1 (conflicted, B.7, trial l.22): the base line `import { revisionedQuery } from "~/state/revisionedQuery";` | upstream's `@t3tools/client-runtime/state/revisionedQuery` import (trial l.28), then Loom's MDX read-budget lines | same as row 1 | S1 web lane (B.7 hunk 1) |
| 5 | `apps/mobile/src/features/workstream/dispatchJump.loom.ts` l.8 (Loom-only): `import type { ThreadFeedEntry } from "../../lib/threadActivity";` | `import type { ThreadFeedEntry } from "@t3tools/client-runtime/work-log/thread-feed";` (upstream's own phone files import it so, e.g. `thread-feed-item-size.ts`). The type gains an optional `historyEndOrdinal`; the fields Loom reads (`type`, `createdAt`, `message.id`) are unchanged | #49141 moved `apps/mobile/src/lib/threadActivity.ts` to `packages/client-runtime/src/work-log/threadFeed.ts` | S1 phone and packages lane (B.10 lists the same edit) |
| 6 | Loom side of `apps/mobile/src/features/threads/ThreadRouteScreen.tsx` (conflicted, B.10; trial l.141): the base line `import { resumeThread } from "./resume-thread";` | upstream's `import { resumeThread } from "@t3tools/client-runtime/state/resume-thread";` (trial l.143) | #49141 moved `resume-thread.ts` to `packages/client-runtime/src/state/resumeThread.ts` (exports key `./state/resume-thread`) | S1 phone and packages lane (B.10) |
| 7 | `apps/server/src/loom/deploy/cli.ts` l.19, l.564, l.930 and `apps/server/src/loom/deploy/launcherSeam.test.ts` l.22, l.300 (Loom-only): `decodeServiceState` from `../../cloud/serviceProtocol.ts` | stays; restore `export` on `function decodeServiceState` in `apps/server/src/cloud/serviceProtocol.ts` (trial l.246) with `// loom: loom-deploy reads the launcher state file` (`deploy.md` agrees). Copying the decoder into Loom's module would fork the launcher protocol's schema | #49319 un-exported it after deleting its test importer; Loom never edited the file, so this merges silently and only typecheck finds it | S1 server lane |
| 8 | `apps/server/src/loom/review/ReviewSnapshotService.ts` l.591 (Loom-only): `storageCleanupActivityAt` from `../../storageCleanup.ts` | stays; restore `export` on `function storageCleanupActivityAt` in `apps/server/src/storageCleanup.ts` (trial l.228) with `// loom: review snapshots age by the storage-cleanup activity clock` | same (#49319); Loom never edited the file | S1 server lane |
| 9 | Loom side of `apps/mobile/src/features/files/WorkspaceFilePreviewError.tsx` (conflicted, B.10): `import { MISSING_FILE_ACCESS_MESSAGE } from "@t3tools/client-runtime/state/assets";` (l.1) and its use for `reason === "missing-file-access"` (l.62) | drop the import; write ``gt`This connection cannot read host files. Pair again with a new link to view it.` `` in place of the constant, upstream's catalogued wording for the same state (`ThreadMarkdownImage.tsx` l.329 at `U`). Loom's two `gt("There is no file at {path}.", { path: props.path })` lines in the same file become ``gt`There is no file at ${{ path: props.path }}.` `` (GT v12, Appendix C) | #49319 deleted the constant from `assets.ts` (silently merged); upstream's screens inline the string | S1 phone and packages lane (B.10; B.9 notes it) |
| 10 | Loom side of `apps/server/src/provider/builtInDrivers.ts` hunk 1 (conflicted, B.4): `import { GrokDriver } from "@t3tools/provider-grok/server";` | nowhere: delete it (B.4 hunk 1). The Pi-only registry and the usage-reader list stay | #46363 deleted the whole `@t3tools/provider-grok` package | S1 server lane (B.4) |
| 11 | `apps/server/src/workspace/WorkspaceEntries.test.ts` l.700 to l.706 and `packages/client-runtime/src/state/assets.test.ts` l.158, l.167 (silently merged): `TestClock` and `Cause` | stay; re-add the two imports #49319 removed with upstream's deleted tests (Appendix C, Silent breaks) | #49319 | S1 server lane; S1 phone and packages lane |

### D.2 Onto a restructured region of the same file (Rule D with a map)

Listed because a later edit there must know the new shape.

| File | Loom's block | Its place in upstream's new shape |
| --- | --- | --- |
| `apps/server/src/orchestration-v2/ThreadSettlementService.ts` (silent) | the finished-root rule and settle-blocker filter | before upstream's relocated `isSnoozed` check (#46857), so snooze no longer holds a finished Loom root (Appendix C, OK with a note) |
| `apps/server/src/vcs/GitVcsDriverCore.ts` (silent) | the foreign-home guard on `createWorktree` | inside the inner `createWorktree` (trial l.8962 to l.8981), which now follows #47694's `updateWorktreeSubmodules` helper; verified first after upstream's option-like ref checks |
| `apps/server/src/orchestration-v2/CheckpointService.ts` (silent) | Loom's `refs/t3/loom-baseline/…` writes | `CHECKPOINT_REFS_PREFIX` moved to `apps/server/src/vcs/VcsDriver.ts` (#49422) and the branch picker now filters only that prefix; Loom's prefix is not filtered (follow-up) |
| Six conflicted files whose Loom-side exports Loom-only files import (`imports.py`'s 21 names): `projectFilesQueryState.ts` (`useProjectAbsoluteDirectoryQuery`, `useProjectAbsoluteFileQuery`), `reviewCommentContext.ts` (`LineReviewCommentContext`, `MdxAnchorReviewCommentContext`), `rightPanelStore.ts` (`snapshotRightPanel`), `terminal-links.ts` (`FILE_PATH_PATTERN`, `URL_PATTERN`, `trimClosingDelimiters`), `packages/contracts/src/server.ts` (twelve Loom query and draft schemas), `packages/shared/src/String.ts` (`slugify`) | all Loom-added exports (none at the base or at `U`; `trimClosingDelimiters` exists upstream unexported, #47222/#47426 changed its body) | stay in place: each zone's resolution keeps Loom's `export`. `conflict_imports.py` adds the same kind for Loom-side imports inside conflicted files: `filePath.ts` (`isMdxDocumentFile`, `workspaceFileReadInput`), `threadListV2.ts` (`threadListV2SearchShelllessItems`, `threadListV2WithSearchSubRows`), `cliproxyApi.ts` (`carriedAccounts`, `CliproxyAuthFile`, `trafficUsageLimits`), `SidebarThreadRow.tsx` (`RelativeTimeLabel`), `reviewCommentContext.ts` (`formatReviewCommentContext`, `parseReviewCommentMessageSegments`), `packages/contracts/src/model.ts` (`PI_DEFAULT_MODEL`), `scripts/dev-runner.ts` (`resolveRequestedPort`): all Loom-added, kept by the zone resolutions |

### Manifests

`imports.py`'s 17 "strict" rows (a Loom-only file imports a package its own
workspace manifest at `U` does not declare) are all Loom's own dependency
lines in `apps/server/package.json`, `apps/web/package.json` (both
conflicted, B.1) and `evals/package.json` (merged); every one is present in
the trial tree (B.1 checked all 190 Loom-added manifest lines). The 10
"bare-missing" rows are not this pull's: `@earendil-works/pi-ai`
(`PiMcpApps.contract.test.ts`) is declared nowhere at `HEAD` either and
resolves through pi's own install; `@acme/bank` and the 20 relative
specifiers in `evals/loom-handback/cases.ts` are text inside eval cases, not
imports; `src` in `apps/web/src/preview/fixtures.tsx` is a fixture string.

### `dangling-imports.json`, the other entries

Not Loom's: the five `apps/mobile-nitro` entries are template or generated
paths in upstream's new trial app; `apps/server/src/workflows/WorkflowRuntime.test.ts`,
`apps/web/src/bundledDev.test.ts` and `packages/client-runtime/src/diffFileOrder.test.ts`
build those paths as strings; `packages/effect-codex-app-server/scripts/generate.ts`
writes `schema.gen.ts`; `apps/mobile/src/features/layout/workspace/workspace-tabs-state.test.ts`
l.203 is upstream's own `vi.mock` of `PullRequestFilterMenuContext`, a module
upstream deleted (Loom never touched the file; upstream's to fix).

### Upstream deletions

483 upstream `D` rows. Loom modified exactly seven of them, all tests, each a
modify/delete conflict a zone rules on (Rule T at file level):
`apps/server/src/binCli.test.ts` and `apps/server/src/cli/feedback.test.ts`
(B.3), `ComposerPendingUserInputPanel.direction.browser.test.tsx` (B.6),
`IntegrationsSettings.browser.test.tsx`,
`LabsSettingsPanel.scope.browser.test.tsx` and `UsageProviderChart.test.ts`
(B.8), `apps/mobile/src/features/files/ThreadFilesRouteScreen.test.tsx`
(B.10). Of the other deletions, 454 are files Loom still carries untouched
(`loom-only-imports.md`), which the merge deletes, rightly; the one non-test
helper #49319 deleted, `apps/server/src/testUtils/fakeWsl.ts`, is imported
only by upstream lines of two conflicted tests (`AssetAccess.test.ts`,
`WorkspaceFileSystem.test.ts`), whose Loom-added lines do not use it. What
still names a deleted or moved file after the merge is in D.1.
