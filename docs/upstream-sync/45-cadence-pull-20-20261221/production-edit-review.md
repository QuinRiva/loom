Status: complete

# Review of the integration tracks' production edits (cadence pull 20)

Reviewer: thread `thread:mcp:538a6b2b-e192-43b6-82cd-ec4dd3560bff:workstream-scaffold:0ccab9f6-661d-4fb0-aea6-0f3019058abd:4`. Subject: every line S2a and S2b changed after the merge commit `be24fd3e40b`, read at `75ea1578706` against `origin/main` `afeeac241a2` (Loom) and upstream `a2c6aa2394b`. The one question asked of each: did making a check or a test pass change what runs in production?

**Verdict: no defects.** No production behaviour differs from `origin/main`'s Loom behaviour or from upstream's intended behaviour without a `DL-` row that names it. Nothing was silenced: the diff adds no `oxlint-disable`, `@ts-expect-error`, `.skip` or new cast (the two `as unknown as` lines are re-pointed type names of existing casts in test files).

## 1. The session composer (§6.13), first

- `apps/server/src/orchestration-v2/runtimeLayer.ts` is **untouched** by both tracks (`git diff be24fd3e40b..HEAD` is empty for it). `Layer.provide(LoomSessionComposerLive)` sits at l.481: below `Layer.provide(ResourceCleanupService.layer…)` (l.477) and above `Layer.provideMerge(layerLeaves)` (l.482), DL-3745's order. `LoomSessionComposerLive` is provided nowhere else in `apps/server/src` outside tests; `layerProviderSessionManagerProvided` (l.155) is reached only through `layerCore` and `layerProduction`, as §6.13 says.
- `server.ts` is untouched by both tracks.
- `apps/server/src/orchestration-v2/runtimeLayer.loom.test.ts`: the diff against `origin/main` is the three type names, `CodexProviderCapabilities` and its module, and the `layerNoTaskFolders` path (§6.13's re-point exactly). The test still builds the real `RuntimeLayer.layerProduction` and its single case and assertions are byte-identical. **Run green on this tree by this review** (`vp test run src/orchestration-v2/runtimeLayer.loom.test.ts` from `apps/server`: 1 file, 1 test, pass).

## 2. Completeness of the tracks' lists

`git diff be24fd3e40b..HEAD --stat -- . ':!*.test.*' ':!*.story.*' ':!*testkit*'` names 29 code files outside `docs/` and `recaps/`. Every one is in a track report or a `DL-` row except one:

- `apps/server/benchmarks/WireTransferBenchmarkLayers.integration.ts` (S2a, commit `2ea40832baf`): not in S2a's report or named in a DL row. It is the wire-transfer benchmark's service layer, imported only by `wireTransferBenchmark.integration.test.ts`. The edit adds Loom's `retractUsageLimits`, `loginStart`/`loginFinish` stubs and wraps one stub in `Effect.fn`, the same pattern DL-4211 records for upstream's other test kits. No production effect; a record gap only (DL-4275).

The stat's exclusions also hide four test kits and four stories that changed (`loomOrchestratorLayer.ts`, `mcpHttp.testkit.ts`, `apps/server/testkit/PullRequestFixtures.ts`, `mcpBridge.testkit.ts`; `DelegatedTasks`, `ProviderTurnStart`, `SteeringAndStop`, `ThreadFork` stories). None is imported by production code (the only non-test `src` importers of a test kit are `seedWorkstream.ts`, dev-only, and `McpSessionRegistry.ts`, whose import predates this pull).

S2a's report says "ten production files"; its table lists eleven (the five comment files counted as one row). Counting slip, nothing missing.

## 3. Dispositions

**A. Logic changed; behaviour checked against `origin/main` and upstream: 12 files, all OK.**

| File | Track, DL | What runs now | Finding |
|---|---|---|---|
| `apps/server/src/orchestration-v2/ThreadSettlementService.ts` l.297, l.305 | S2a, DL-4204 | A finished root settles at its outcome time when no linked PR is open or never synced and its PR is known not to be open | OK. On `origin/main` the early `return null` for any link without a snapshot fired before Loom's rule, so `!hasUnfinishedLink` reproduces it exactly. `?? pullRequest` is needed, not cosmetic: upstream's `?? input.pullRequest` would hand Loom's `undefined` (lookup pending) to `pullRequestSettles`. One difference that is not S2a's: see §4 |
| `apps/server/src/orchestration-v2/Orchestrator.ts` l.20157 | S2a, DL-4209 | The sender of a steer cut by Stop is told: "Your steer to thread X may not have been delivered: Stop ended its turn before the agent confirmed reading it, though the agent may already have acted on it: "<steer>"" | OK. Every clause is true and it names no tool. `t3_thread_read`/`t3_thread_send` stay out of pi's text; the other two agent-facing strings that name `t3_thread_read` (`apps/server/src/orchestration-v2/NotificationMailbox.ts` l.31, gated on `prefersMessageReferences`, which only Codex sets; `apps/server/src/mcp/toolkits/project/handlers.ts` l.302, present on `origin/main` at l.314) were not touched by either track and predate this pull or do not reach pi |
| `apps/server/src/mcp/toolkits/workstream/handlers/linked.ts` l.68 to 76 | S2a, DL-4203 | `orElseSucceed(() => undefined)` now covers the repository resolver as well as the project read | OK. Upstream's resolver now fails when Git stalls; on `origin/main` it returned `null`, so "no hint" is the old outcome. A Git process is a genuine boundary and the hint is optional |
| `apps/server/src/project/ProjectService.ts` l.299, l.319, l.1063 | S2a, DL-4205 | `listPage` reads auto-pull from the project's settings, as `hydrate` does | OK. Same value as `origin/main`; upstream's no-folder-sync saving in `listPage` kept |
| `apps/server/src/cli/loomMigrate.loom.ts` l.205 | S2a, DL-4208 | `loom-migrate` skips copying migration 161's bucket table | OK. Migration 161's insert, update and delete triggers on turn items rebuild it as the rows land, as for the two count tables beside it |
| `packages/provider-pi/src/server/mcpExtension.ts` l.10, l.266 | S2a, DL-4207 | `NodeHttp.request` via a namespace import | OK. Pi loads this file as source from its cache (`mcpExtensionSource.ts` l.118 to 126); a namespace import of `node:http` resolves the same, and the VM test kit supplies `NodeHttp` |
| `apps/web/src/components/DiffPanel.tsx` l.93, l.266 to 270, l.349 to 350, l.412, l.1067 | S2b, DL-4234 | The isolated child's removed-checkout note and the per-child "Written by" scope read the shell through two module-level selectors | OK on both counts. `useQuietThreadShellSelector` is `useAtomValue(quietThreadShellAtom(ref), select)`, so each re-renders when its one value (a branch or a title, or `null`) changes, and upstream's narrow `useThreadWorkspace` read stays the only other shell read. The conditions are `origin/main`'s, moved into the selectors |
| `apps/web/src/components/ChatView.tsx` l.3105, `apps/web/src/loom/ArchivedThreadStatusLine.tsx` | S2b, DL-4233 | The archived line owns its `useNowMinute()` clock | OK. "Archived N ago" still re-renders each minute, and `ChatView` does not regain the minute clock upstream removed from it |
| `apps/web/src/components/files/projectFilesQueryState.ts` l.347, l.369 | S2b, DL-4236 | Loom's absolute file and folder queries take `useMessages()` | OK. The same pattern as upstream's three queries in the file (l.229, l.260, l.291) |
| `apps/web/src/components/chat/ThreadNow.tsx` l.13, l.134 | S2b, DL-4240 | The sync-status diagnostic renders `threadErrorText(syncError, m)` | OK, and a real fix: `useThreadError` now returns a `ThreadSyncError`, which rendered as a React child would throw. `threadErrorText` returns `detail` or the generic sync text, which is what `origin/main` showed as a string |
| `apps/mobile/src/features/threads/ThreadDetailScreen.tsx` l.526 to 533 | S2b, DL-4238 | "Show where it was dispatched" runs inside `ThreadTimelineFeed`, on the feed it builds | OK, wired for real threads. Upstream passes `selectedThreadFeed` only from the new-task draft (`NewTaskDraftScreen.tsx` l.1111, `[]`); every real thread renders `ThreadTimelineFeed` (l.1919). The thread key there (`scopedThreadKey(feedProps.environmentId, feedProps.threadId)`) is the same key `requestDispatchJump` writes (`workstreamNavigation.loom.ts` l.198) and the screen's message jump reads; `feedProps` carries the same `historyControls` and `contentPresentation`. Its unmount cleanup cannot drop a pending jump early: `showContent` is never passed, so the feed stays mounted for the thread |

**B. Comment, import or type only; nothing runs differently: 11 files, all OK.** `packages/provider-pi/src/server/adapter.ts`, `apps/server/src/loom/economics/UsageLedgerReactor.ts`, `apps/server/src/scheduledTasks/ScheduledTaskService.ts`, `apps/server/src/orchestration-v2/ProjectionStore.ts` (DL-4207, PR numbers out of comments); `apps/server/src/mcp/OrchestratorMcpService.ts` (DL-4206, unused type import); `apps/web/src/loom/ControlDigestCard.tsx` (DL-4235, prop typed as the `ProviderMentionSkill` it passes straight to `ChatMarkdown`); `apps/web/src/composer-logic.ts`, `apps/web/src/loom/conversationJump.ts`, `apps/web/src/loom/context-viz/timeline/timelineWheel.ts`, `apps/web/src/loom/documentViewer/main.tsx`, `apps/web/src/components/diffs/AnnotatableCodeView.tsx` (DL-4232). Each comment edit is inside a Loom block; no upstream line changed.

**C. Dev tooling, test infrastructure or a CI figure; not the running app: 6 files, all OK.** `apps/web/scripts/lint-plan.mjs` (DL-4230: `gt-react` aliased to `gt-react/testing`, upstream's own unit-test alias; the document linter's output on `recaps/pull19-rulings/recap.mdx` is byte-for-byte S0's, so documents agents lint render as before); `apps/web/src/preview/fixtures.tsx` (DL-4237); `apps/server/src/dev/seedWorkstream.ts` (DL-4217, renames only, run for real); `apps/server/src/provider/agentContextBudget.json` (DL-4216); `oxlint-plugin-t3code/legacy-mock-soup-allowlist.loom.json` (DL-4201, four test files); `apps/server/benchmarks/WireTransferBenchmarkLayers.integration.ts` (unlisted, §2).

Total: 29 files; 0 defects.

## 4. Judgement calls the brief named, and what each holds

- **When a finished root settles.** S2a's edit keeps `origin/main` exactly for the unfinished-link test. One difference reaches Loom's finished-root rule from the merge itself, not from S2a: upstream's `latestOwnedPullRequest` lets only a link the thread owns decide (`created`, `manual`, a review target, or its branch's PR), and falls back to the branch lookup otherwise (`needsPullRequestLookup`, which the merge wired into Loom's `awaitsLookup`). So a finished root whose only links are merged or closed PRs it does not own now waits for one branch lookup, and stays in active work if its own branch has an open PR; on `origin/main` the latest of those links decided. A link the thread made or created counts as owned (`manual`, as `Orchestrator.ts` l.1166 writes, or `created`), so a Loom root reaches this only when every link is one it did not make, such as a `stack` layer `PullRequestSyncReactor.ts` l.647 adds. It is upstream's intended ownership rule applied to Loom's, and it matches Loom's own comment ("otherwise it waits for the branch lookup"). Recorded, not a defect (DL-4276).
- **The dropped-steer text (#58220).** True and tool-free (§3 A).
- **The phone's dispatch jump.** Wired for real threads (§3 A).
- **DiffPanel and the archived line on upstream's narrowed reads.** Both update on their data and neither re-widens a read (§3 A).
- **Test edits that touch production timing or cost**, read because a test bent to pass can hide a production change:
  - DL-4215 (`ProjectSetupScriptRunner.test.ts`, 1 s to 5 s): the runner subscribes to the terminal manager (`ProjectSetupScriptRunner.ts` l.367, l.436), which opens Loom's no-viewer latch (`terminal/Manager.ts` l.4353), so setup scripts are swept in production; the change shifts a tick phase, not whether the sweep runs. S2a's reading holds.
  - DL-4211's `UsageService.test.ts` cache case, run with pi off: upstream's new Usage-page cache may not cover pi's transcript scan. `origin/main` had no such cache, so nothing regressed; whether pi misses upstream's saving is `follow-ups.md` row 58, already open.

## 5. What this review could not judge

- Live behaviour: the phone's dispatch jump (§9 phone check 13), the archived line ticking, the sync-status diagnostic during a real resync, and the finished-root settlement on real data were read, not run. S4's journeys are where they are run.
- The full suites: not run here (S3 is running them in this tree); only the composer guard was run.

## Decision rows

| DL | Subject | Record |
|---|---|---|
| DL-4275 | Review of the integration tracks' production edits | 29 code files changed after `be24fd3e40b` (to `75ea1578706`): 12 logic, 11 comment/type, 6 tooling or test infra; 0 defects; no suppressions. `runtimeLayer.ts` untouched, composer at l.481, guard re-pointed only and green. One file changed and unlisted by its track: `apps/server/benchmarks/WireTransferBenchmarkLayers.integration.ts` (S2a, benchmark stubs, DL-4211's pattern), no production effect |
| DL-4276 | A finished Loom root's PR check now follows upstream's ownership rule | From the merge, not S2a: a finished root whose links are all terminal and none owned waits for its branch lookup instead of settling on the latest link. Upstream's intended rule; links a thread made count as owned, so only links it did not make (a `stack` layer, say) reach it. No change |
