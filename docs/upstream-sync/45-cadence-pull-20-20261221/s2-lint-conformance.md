## S2 lint conformance (DL-3508, DL-4046, DL-4010)

The procedure S2a and S2b follow, in order, after the merge commit. It is short this pull: the gate (`vp run check`), the toolchain and the suppression syntax did not change, and no new rule was registered. Two existing rules got stricter, and only one of them reaches Loom's code:

- **`t3code/no-mock-soup-in-tests` (#56221, plus #55477 and ten sibling migrations).** It now covers every `*.testkit.*` file and every file under a `testkit/` directory, and reports Proxy service doubles and hand-rolled stub bags as well as `vi.mock`, `vi.doMock` and `Layer.mock`. Upstream's allowlist (`oxlint-plugin-t3code/legacy-mock-soup-allowlist.json`) has no `apps/server` entry left. Loom's own list (DL-3508) still works: the trial keeps its import and spread (`vite.config.ts` l.9, l.639). DL-4046 is this pull's ruling.
- **`t3code/no-unscoped-has` (#62373)** also reports `:not(:empty)`-style variants. No Loom line meets it.

Run on the committed merge, from the repo root. The counts below were measured before the merge by running upstream's rule sources over `origin/main` and the trial (S0's evidence: `.artifacts/pull20-measure/findings/lint.md` §2.2). Type-error counts are estimates. S2a writes its rows in DL-4200 to DL-4229, S2b in DL-4230 to DL-4259.

Track paths (leave the glob unquoted so the shell expands it; pull 19's quoted `'packages/provider-*'` reached no package, DL-3678):
- S2a: `apps/server packages/contracts packages/shared packages/provider-* packages/effect-codex-app-server packages/source-control-github scripts evals oxlint-plugin-t3code vite.config.ts vite.i18n-audit.config.ts`
- S2b: `apps/web apps/mobile packages/client-runtime apps/desktop packages/terminal-ghostty` (exit 0), and `apps/mobile-nitro` run separately and recorded: a failure of upstream's own there is a DL row, not an edit

The definition of done for each track is `vp run check <track paths>` exit 0. No step uses `vp run typecheck`, plain `vp check` or `vp lint` (DL-3507).

## S2a

1. **Extend Loom's mock list (DL-4046).** Upstream's wider rule now lints four existing Loom harness files that predate it. Add them to `oxlint-plugin-t3code/legacy-mock-soup-allowlist.loom.json`. The same command drops entries whose file S1 or PR #727 deleted:
   ```sh
   node -e 'const fs=require("fs");const [p,...add]=process.argv.slice(1);const out=[...new Set([...JSON.parse(fs.readFileSync(p,"utf8")),...add])].filter((f)=>fs.existsSync(f)).sort();fs.writeFileSync(p,JSON.stringify(out,null,2)+"\n");console.log(out.length)' \
     oxlint-plugin-t3code/legacy-mock-soup-allowlist.loom.json \
     apps/server/src/loom/testkit/loomOrchestratorLayer.ts \
     apps/server/src/mcp/toolkits/workstream/handlers/handlers.testkit.ts \
     apps/server/src/mcp/toolkits/workstream/mcpHttp.testkit.ts \
     apps/server/src/orchestration-v2/runtimeLayer.loom.test.ts
   ```
   Expect `44` (or `27` if #727 landed first; fewer if S1 deleted a listed test). Dry-run on a copy, `vp fmt --check` clean. This clears 65 findings: `mcpHttp.testkit.ts` 51, `handlers.testkit.ts` 9, `loomOrchestratorLayer.ts` 4, and the Proxy double at `runtimeLayer.loom.test.ts` l.199. That file is the only test of the composer catch-up fix from pull 19's S3. Check the wiring is still there: `grep -n 'loomMockSoupAllowlist' vite.config.ts` prints the import and the `excludeFiles: [...legacyMockSoupAllowlist, ...loomMockSoupAllowlist], // loom: DL-3508` line.

   **Nothing else goes on Loom's list. In particular, no upstream file does:** that would exempt upstream's future lines in the file from a ban upstream keeps at zero for `apps/server`.
2. **Fix the three shared Loom test harnesses before counting anything.** Pull 19's estimate missed by 205 type errors from one family; one line in `apps/server/src/loom/testkit/loomOrchestratorLayer.ts` cleared about 190 of them (DL-3678). The three harnesses are S2a's this pull (the planner's ruling on test kits S1 cannot compile):
   - `loomOrchestratorLayer.ts`, imported by 42 Loom test files. It imports three things upstream moved or renamed: `CodexAdapterV2.ts`, `ProviderAdapterV2` (DL-4016), and `ProviderTurnStartService.testkit.ts` (UD, `git rm`ed by the lead's closing; upstream's home is `apps/server/testkit/ProviderTurnStartFixtures.ts`, re-point table in Appendix D.1a).
   - `mcpHttp.testkit.ts` and `handlers.testkit.ts`, which serve 18 more.

   Run `vp run check apps/server/src/loom/testkit apps/server/src/mcp/toolkits/workstream`. Fix what it reports with upstream's new names (Rule E). Re-run until those two directories are clean.
3. **Count: run `vp run check <S2a paths>`.** It cannot run before the merge. Expect:
   - **`t3code/no-mock-soup-in-tests`:** at most 4, if S1 resolved the zone rows as written (table below): `CheckpointRollbackService.taskFolder.test.ts` l.126 (S2a's); `transferBudgetV2.integration.test.ts`'s `LoomThreadConsult` line (0 if the platform lane wrote the narrow form); and `VcsStatusBroadcaster.test.ts`'s two repository-batch tests (0 if #727 landed).
   - **Type errors from the moves:** 0 in production files (S1's, by lane); in Loom-only tests and test kits (S2a's), up to Appendix D.1a's re-point table. `loom-only-imports.md` lists 75 rows, but 24 of them are fixture text inside `evals/loom-handback/cases.ts` and `evals/review-adjudication/cases.ts`, not imports. Leave those alone.
   - **Type errors of other families:** not estimable before the merge. One candidate: `ProviderSessionManager.ts` now requires `ProviderInstallationGate`. `runtimeLayer.ts` provides it, and Loom's harness builds on `RuntimeLayer.layer`, so it is probably covered (not verified).
   - **`t3code/no-low-value-comments`:** about 10, for PR numbers inside new `loom:` comments, at pull 19's rate. Reword each.
   - **Unused directives and Effect rules:** low single digits. The rules and their severities are unchanged since pull 19's S2a left these paths clean.
4. **Fix the remaining mock lines (DL-4046).** Use the first of these that works:
   1. **The real Loom layer** over the test's own database.
   2. **`Layer.succeed(Tag, { … } as never)`** holding only the members the test reaches: at most two no-ops, and no `Effect.die` or `unused*` member. The rule passes this form; the zone rows below use it.
   3. **Drop the Loom line** and the case it served under Rule T (DL-3817), named in a DL row.

   S2a's own line is `apps/server/src/orchestration-v2/CheckpointRollbackService.taskFolder.test.ts` l.126 (a silent merge). Replace `Layer.mock(LoomStore.LoomStoreV2)({ getWorkstream: () => Effect.succeed(null) } as never), // loom:` with `Layer.succeed(LoomStore.LoomStoreV2, { getWorkstream: () => Effect.succeed(null) } as never), // loom: CheckpointService reads a thread's workstream (P3-17)`. This is the same stand-in B.3's rows give `CheckpointService.test.ts` and `CheckpointCaptureService.test.ts`, so the three checkpoint suites share one form.
5. **Re-run `vp run check <S2a paths>` until it exits 0.** Then `git grep -n '@effect-diagnostics' -- '*.ts' '*.tsx' ':!.repos'` still prints only the four lines in `oxlint-plugin-t3code/rules/`.

### Who resolves each of the 32 Loom `Layer.mock` lines in upstream tests

Every line on `origin/main` that upstream's emptied server allowlist now reports, with the zone row that resolves it and the session that owns that row:

| File (Loom lines) | Zone row | Owner | Outcome |
|---|---|---|---|
| `apps/server/src/ws.test.ts` (10) | B.3 (tests), hunks 4, 5, 13, 14 | S1 pi lane | T drop or Superseded. `ProviderHealthRegistryLive` (a real layer) is what S2a adds if a config stream needs it |
| `orchestration-v2/CheckpointCaptureService.test.ts` (4) | B.3 (tests), hunks 1 to 3 | S1 pi lane | one `layerNoLoomWorkstream = Layer.succeed(…, { getWorkstream } as never)` |
| `orchestration-v2/CheckpointService.test.ts` (2) | B.3 (tests), hunks 2, 3 | S1 pi lane | the same |
| `serverRuntimeStartup.test.ts` (1) | B.3 (tests), hunk 3 | S1 pi lane | `Layer.succeed(WorkstreamDispatcher, { runPass: Effect.void } as never)` |
| `serverRuntimeStartup.autoPull.test.ts` (1, UD) | B.3 (tests), file row | S1 lead, closing (`git rm`) | re-homed into the row above |
| `mcpApps/McpAppRequests.test.ts` (1) | B.3 (tests), hunk 1 | S1 pi lane | Superseded: upstream's harness provides `RuntimePolicyV2` |
| `provider/AgentContextBudget.test.ts` (2) | `b04-providers-pi.md`, `AgentContextBudget.test.ts` hunk 1 | S1 pi lane | Superseded: upstream builds both services. `loomToolkitServiceStubs()` lives in `mcpHttp.testkit.ts`, which step 1 lists |
| `usage/UsageLimitSources.test.ts` (2) | `b04-providers-pi.md` hunk 5 | S1 pi lane | T drop with Loom's three cases (#727 drops them too) |
| `vcs/VcsStatusBroadcaster.test.ts` (2) | `b05-server-platform.md`, the note under its table | S2a, only if #727 has not landed | the three repository-batch tests are deleted (named drop) |
| `benchmarks/wireTransferBenchmark.integration.test.ts` (5) | `b05-server-platform.md` benchmarks row and unmarked edit | S1 platform lane | the stubs move to `WireTransferBenchmarkLayers.integration.ts`, which is outside the rule's files (not a test, not under `testkit/`); no lint finding |
| `benchmarks/transferBudgetV2.integration.test.ts` (1) | `b05-server-platform.md` hunk 2 | S1 platform lane | write `Layer.succeed(LoomThreadConsult, { subscribeLive: Effect.succeed(Stream.empty) } as never)` instead of the row's `Layer.mock(LoomThreadConsult)(…)`: the row asked this file to decide, and the narrow form passes |
| `orchestration-v2/CheckpointRollbackService.taskFolder.test.ts` (1) | step 4 above; `c-silent-overlap.md` | S2a | `Layer.succeed`, as above |

## S2b

1. **Check the English-only exclusions landed in the right place (DL-4010; DL-2023, DL-2416).** Upstream moved the `no-untranslated-copy` override into an exported `untranslatedCopy` constant, which `vite.i18n-audit.config.ts` also reads. The S1 lead's opening resolves `vite.config.ts` hunk @912 by moving Loom's comment and 11 globs into `untranslatedCopy.excludeFiles`. Confirm:
   ```sh
   sed -n '/^export const untranslatedCopy/,/^};/p' vite.config.ts | grep -c loom   # 4
   grep -c '"t3code/no-untranslated-copy"' vite.config.ts                        # 1
   ```
   The trial prints `0` and `2` before resolution. If the first prints 0, the exclusions were dropped: `vp run check` then reports 1,257 `no-untranslated-copy` errors in 147 Loom files. Do not wrap Loom's strings; put the lines back in the constant, in a row in S2b's range.
2. **Run `vp run check <S2b paths>`.** S2b needs nothing from S2a's step 1: no S2b file is newly flagged by the mock ban, and the `no-unscoped-has` tightening finds 0 Loom lines. Expect:
   - **Type errors in Loom production files:** 0. They are S1's: the web lane fixes `apps/web` (including `apps/web/src/loom/documentViewer/main.tsx`, where `initializeI18n` is no longer exported and the file needs `import "~/i18n/initializeI18n";` and no call), and the platform lane fixes `apps/mobile` and `packages/client-runtime`.
   - **Type errors in Loom-only client tests:** S2b's.
   - **Type errors where Loom reaches below client-runtime's atoms:** possible. #57524 rebuilt the client state engines (DL-4021); 37 Loom-only files import a module it rewrote, and the atom API is unchanged per the PR. Not estimable before the merge.
   - **`no-low-value-comments`:** about 5.
3. **Strings.** A Loom string inside an upstream component follows its neighbours' form, which samsara.21 did not change:
   - in a component: `` gt({ context: "…" })`…` `` or `<T>…</T>`;
   - in a helper: `msg("…")`, resolved through the caller's `useMessages()`.

   Never import `m` from `i18n/messages`: it is gone on web and mobile, along with `getActiveLocale`, `setActiveLocale`, `getCurrentMessages` and `onCurrentMessagesChange`. Loom-only files stay English and excluded.
4. **Re-run until `vp run check <S2b paths>` exits 0.** Record `apps/mobile-nitro` only (no Loom lines).

## Both tracks

- **Timings.** Pull 19 measured 12 to 21 s per `vp run check <S2a paths>` run, 28 s for S2b, and 66 s for the whole tree. Record this pull's in the track's DL row.
- **Suites (for S3).** The list is unchanged plus one: add `@t3tools/evals` (`cd evals && vp test run --config ../vite.config.ts --dir .`, 9 files, 2 of them Loom's). `apps/server` collects Loom's `src/**/*.loom.test.ts` and anything under `apps/server/stories/` through the root include. `packages/client-runtime` now also collects its 14 `stories/**/*.story.ts`.
- **Instruction text.** No live Loom instruction names a failing check command (`AGENTS.md` l.7 and `docs/operations/00_development.md` l.77 name `vp check`/`vp lint` only to say they fail). The one left is outside the repository: pi-craft's `platform-update` skill l.64. The post-deploy session opens that pi-craft PR (#719 item 3); no S2 edit.
