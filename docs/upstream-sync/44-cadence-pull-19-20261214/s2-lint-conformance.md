## S2 lint conformance (DL-3508, DL-3509)

The procedure S2a and S2b follow, in order, after the merge commit (§6.1 to §6.3 say why). S2a goes first on step 1, because the allowlist covers eight files on S2b's paths.

Run on the committed merge, from the repo root. The tool lives at `docs/upstream-sync/44-cadence-pull-19-20261214/tools/rewrite-effect-diagnostics.py`. It is a dry run unless given `--write`. The counts below come from a dry run on the trial merge. Effect-rule and type-aware counts are estimates, because no installed binary could run those rules before the merge.

Track paths:
- S2a: `apps/server packages/contracts packages/shared 'packages/provider-*' scripts evals vite.config.ts oxlint-plugin-t3code`
- S2b: `apps/web apps/mobile apps/mobile-nitro packages/client-runtime apps/desktop`

## S2a

1. **Mock allowlist (DL-3508), first, because it covers S2b's 8 files too.** Create `oxlint-plugin-t3code/legacy-mock-soup-allowlist.loom.json`: a JSON array formatted like upstream's `legacy-mock-soup-allowlist.json` (two-space indent, one path per line, sorted, trailing newline). Its contents are the 39 paths below, also kept as [`tools/loom-mock-soup-allowlist.json`](tools/loom-mock-soup-allowlist.json). Then edit root `vite.config.ts` in two places:
   - **After the upstream import at l.7** (`import legacyMockSoupAllowlist from …`), add:
     ```ts
     // loom: Loom's tests that predate upstream's mock ban (DL-3508)
     import loomMockSoupAllowlist from "./oxlint-plugin-t3code/legacy-mock-soup-allowlist.loom.json" with { type: "json" };
     ```
   - **In the override commented "Ban vi.mock / vi.doMock / Layer.mock …"** (trial l.602), change `excludeFiles: legacyMockSoupAllowlist,` to:
     ```ts
     excludeFiles: [...legacyMockSoupAllowlist, ...loomMockSoupAllowlist], // loom: DL-3508
     ```

   A Loom case that S1 re-homed under DL-3512 into a new `*.loom.test.ts` follows the ban. If it cannot be written without a mock, add its file to the Loom list and name it in the session's DL row.

   The 39 paths: 4 under `apps/mobile/src` (S2b), 31 under `apps/server/src` (S2a), 4 under `apps/web/src` (S2b).
   ```json
   [
     "apps/mobile/src/features/files/MdxDocumentView.loom.test.tsx",
     "apps/mobile/src/features/threads/ControlCard.loom.test.tsx",
     "apps/mobile/src/features/workstream/workstreamNavigation.loom.test.ts",
     "apps/mobile/src/state/composerDraftContextRecord.loom.test.ts",
     "apps/server/src/loom/baseline.test.ts",
     "apps/server/src/loom/deploy/LoomDeploy.test.ts",
     "apps/server/src/loom/deploy/launcherSeam.test.ts",
     "apps/server/src/loom/economics/RerouteSweep.test.ts",
     "apps/server/src/loom/economics/SubscriptionUsageHistory.test.ts",
     "apps/server/src/loom/handoff/handoff.test.ts",
     "apps/server/src/loom/http/loomAgentRoutes.test.ts",
     "apps/server/src/loom/link/consultRegistry.test.ts",
     "apps/server/src/loom/link/crossing.test.ts",
     "apps/server/src/loom/orchestration/dispatcher/dispatcher.pass.test.ts",
     "apps/server/src/loom/orchestration/dispatcher/isolatedLaunch.test.ts",
     "apps/server/src/loom/orchestration/dispatcher/quiescenceRail.test.ts",
     "apps/server/src/loom/orchestration/dispatcher/snoozeRail.test.ts",
     "apps/server/src/loom/orchestration/redrive.test.ts",
     "apps/server/src/loom/prToolkit.test.ts",
     "apps/server/src/loom/projection/LoomGoalBroadcast.test.ts",
     "apps/server/src/loom/projection/loomProjection.test.ts",
     "apps/server/src/loom/query/documentAuthor.test.ts",
     "apps/server/src/loom/query/documentQuery.test.ts",
     "apps/server/src/loom/recovery/loomRecoveryPolicy.test.ts",
     "apps/server/src/loom/workstream/consult.test.ts",
     "apps/server/src/loom/wsMethods.test.ts",
     "apps/server/src/mcp/toolkits/workstream/handlers/notifyConsult.test.ts",
     "apps/server/src/mcp/toolkits/workstream/handlers/spawn.test.ts",
     "apps/server/src/mcp/toolkits/workstream/handlers/stagedRoots.test.ts",
     "apps/server/src/mcp/toolkits/workstream/registration.test.ts",
     "apps/server/src/mcpApps/McpAppWake.loom.test.ts",
     "apps/server/src/orchestration-v2/ProviderSessionManager.loom.test.ts",
     "apps/server/src/project/ProjectSetupScriptRunner.loom.test.ts",
     "apps/server/src/provider/SubscriptionUsagePoller.test.ts",
     "apps/server/src/scheduledTasks/ScheduledTaskService.loom.test.ts",
     "apps/web/src/components/chat/ComposerPendingUserInputPanel.loom.browser.test.tsx",
     "apps/web/src/components/files/projectFilesQueryState.mdx.loom.test.ts",
     "apps/web/src/loom/verifiedFileChips.browser.test.tsx",
     "apps/web/src/preview/fixtures.test.tsx"
   ]
   ```
2. **Rewrite the suppressions (DL-3509).**
   - **Dry run:** `python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/rewrite-effect-diagnostics.py apps/server packages/contracts packages/shared 'packages/provider-*' scripts evals`. Expect `101 rewritten (56 without a reason), 0 unmatched`, in 85 files. Each open PR that has landed adds to this: #708 adds 6.
   - **Write:** run the same command with `--write`.
   - **Leave the lint plugin alone.** `oxlint-plugin-t3code/` holds three regex literals and upstream's test fixture, which the tool skips or reports as unmatched; do not edit them.
3. **Add the 56 reasons.** List them with `git grep -n -E '// oxlint-disable(-next-line)? effecttsgo/' -- <S2a paths> | grep -v -- ' -- '`. A few already have an explaining comment on the line directly above, which the rule accepts; `vp run check` names the rest. Write ` -- <why the Node or global API is right here>`, or put an own-line comment directly above the directive.
   - **Merge runs of file-level lines.** Where a file opens with several of them, such as `apps/server/src/loom/deploy/cli.ts` l.1-5, `deploy/runner.ts`, `deploy/mobile.ts` and the `apps/server/src/dev/*.ts` scripts, merge them into one comma-separated directive with one reason.
   - **Keep the `loom` marker.** Where the original line was in an upstream file, keep the marker in the reason (`apps/server/src/orchestration-v2/CheckpointService.ts` l.19 already says `-- loom: …`). `packages/contracts/src/project.ts` l.604 and l.680 take upstream's reason from l.411: `-- loom: derives \`message\` from the other fields so callers do not pass it`.
4. **Fix the two `require-error-cause` lines.** Both files merge silently, and the reason matches upstream's own suppression at `UsageLimitSources.ts` l.413.
   - **`apps/server/src/usage/UsageLimitSources.ts`:** above l.444 (`Effect.mapError(() => new UsageLimitSourceError({ detail: "Could not read hub settings." })),`), add `// oxlint-disable-next-line t3code/require-error-cause -- loom: RPC wire error with no cause field; clients show only this detail`.
   - **`apps/server/src/usage/cliproxyApi.ts`:** add the same directive above l.658 (`() => new UsageLimitSourceError({ detail: "The hub could not return an auth file." }),`).
5. **Run `vp run check <S2a paths>`.** It cannot run before the merge, so these expectations are estimates:
   - **Unused directives:** about 10 (upstream found 71 of its 636 stale). Delete each, or drop the one rule it names from a multi-rule directive.
   - **`effecttsgo/nested-effect-gen-yield`:** up to 40 lines (estimate). The largest groups are 5 in `apps/server/src/cli/loomMigrate.loom.ts`, 4 in `apps/server/src/persistence/LoomMigrations.test.ts` and 2 in `apps/server/src/loom/recovery/loomRecoveryPolicy.ts`. Inline the inner generator's statements. Where it has early returns, bind it to a named const, as upstream did in `ProviderTurnStartService.ts`.
   - **`effecttsgo/for-loop-push-to-for-each`:** up to 8 (estimate). Use `Effect.forEach`.
   - **`effecttsgo/promise-all-in-effect`:** about 1, at `apps/server/src/orchestration-v2/embedding/vertex.loom.ts` l.76 (inside `Effect.tryPromise`). Either suppress it with a reason, as upstream did in `WorkspaceEntries.ts`, or move it to `Effect.forEach(…, { concurrency: "unbounded" })`. The second changes failure behaviour: one failure interrupts the rest.
   - **Type-aware `typescript/*` rules and type errors:** a few at most (estimate).
   - **`t3code/no-mock-soup-in-tests`:** 0 after step 1, except Loom lines in upstream test files that the `servertests` zone resolves.
6. **Re-run `vp run check <S2a paths>` until it exits 0.** Then `git grep -n '@effect-diagnostics' -- '*.ts' '*.tsx' ':!.repos'` should print only four lines, all in `oxlint-plugin-t3code/rules/`.

## S2b

1. **Wait for S2a's step 1.** Its allowlist covers S2b's 8 mocking test files. Without it, `vp run check` reports them.
2. **Rewrite the suppressions.**
   - **Dry run:** `python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/rewrite-effect-diagnostics.py apps/web apps/mobile apps/mobile-nitro packages/client-runtime apps/desktop`. Expect `5 rewritten (3 without a reason), 0 unmatched`, in 3 files: `apps/web/src/components/files/mdx-plan/blockSchemaDoc.test.ts` l.1, `apps/web/vite.config.ts` l.2, and `packages/client-runtime/src/state/loom/workstreamNodes.ts` l.356, l.366, l.390.
   - **Write:** run the same command with `--write`.
3. **Add the 3 reasons**, using the same `git grep` as S2a's step 3 on S2b's paths.
4. **Run `vp run check <S2b paths>`.** Expect about 0 to 1 unused directives. The client override turns off `global-console|date|fetch|random|timers` for `apps/web` and `apps/mobile`, so a suppression of those there would be unused; none of the five is one of them. Expect no Effect-rule estimates on these paths, and type-aware hits only in low single digits. Fix, or suppress with a reason, until it exits 0.

## Both tracks

- **Before and after timings.** Pull 18 recorded 53 s for `vp run typecheck` and 11 s for `vp run check:changed`. Upstream timed `vp run check` at 62 s for the whole tree. Record what `vp run check <track paths>` takes here.
- **The definition of done is `vp run check <track paths>` exit 0.** No step uses `vp run typecheck`, `vp check` or `vp lint`: all three fail after the merge.
