## 6. Seams, read and recorded (89)

Every place this week's upstream meets something of Loom's, with file-level
evidence from the trial merge and both trees. Each seam says what upstream
did, what Loom has there, how they meet (the trap, if there is one), what
Carl sees, which rule or decision-log row resolves it and in which one
session, and what checks it. A seam is cited elsewhere in the runbook by its
title. Anything about a key, a switch or a default that nobody has run yet
is marked "read, not run": S4 runs it (§9), and until then it is a reading
of the code.

The seams that carry the most risk, in the order a cold reader should take
them: "Pi's MCP extension is now a real file, and Loom's edits must be ported
into it"; "The client's shell state moved to a new file without Loom's
lines"; "The phone's thread list drops "V2", and Loom's flags ride on the new
names"; "Loom's session composer at the production root"; "Loom's migrations
still run once upstream's are current"; "The WebSocket handlers split into
per-group layers"; "Upstream's test tree moved under Loom's tests"; "The
install stops on a duplicate `protobufjs` key"; "Two doubled imports stop the
web build"; "Prompt suggestions now run for pi, on by default"; "First boot
runs thirty-six upstream migrations and Loom's 1078".

---

**Checks, tests and the install**

### 6.1 The install stops on a duplicate `protobufjs` key

**Upstream.** #61862 (21 Dec) made upstream depend on pi and added `allowBuilds.protobufjs: false` to `pnpm-workspace.yaml` for pi's transitive `protobufjs` (it declares a `postinstall`).

**Loom.** Loom added the same `protobufjs: false` when it bundled pi, with `"@google/genai": false` and a three-line comment (trial l.14 to 17, l.29).

**How they meet.** The file merges without a marker and holds `protobufjs` twice (trial l.29 and l.35). `yaml` reports "Map keys must be unique at line 35" and `js-yaml` "duplicated mapping key (35:3)" (measured on the trial file with both hunks resolved), so `vp i` cannot read the workspace. This is pull 19's `onnxruntime-node` trap with a new key. `@google/genai` 3.6.1, the only version in either lockfile, declares no install script, so its entry is inert.

**What Carl sees.** Nothing.

**Resolved by.** DL-4008: the S1 lead, opening, deletes Loom's l.14 to 17 and l.29 before any install (B.1 "Unmarked files S1 must edit", row 1). Loom's `allowBuilds` delta becomes zero.

**Checked by.** B.1 step 6's `yaml` parse (exit 0); `vp i` itself; Gate 2s reads the file.

### 6.2 No toolchain or Node change this pull

**Upstream.** None of Node 26.14.0, pnpm 12.26.0, vite-plus 1.9.0 (Vite core 8.4.0), `@vitest/browser` 5.1.2, `@effect/tsgo` 0.76.2, knip 6.53.0 or Effect 4.2.0 moves between `$B` and `$U`; no `.node-version` at any ref. Dependency moves only: alchemy beta.88, `@clerk/*`, General Translation 12.0.0-samsara.21, Nitro UI 0.6.1, electron 44.12.2 (desktop), `expo-camera` (phone).

**Loom.** Same versions at `HEAD`. The host runs Node v26.14.0 and pnpm 12.26.0. The Slack bridge links the release's `effect` and `@t3tools/contracts`; its 21 imported names and six `WS_METHODS` keys exist in the trial.

**How they meet.** No trap. Two new workspace packages install with every `vp i`: `packages/terminal-ghostty` (the terminal moved out of `apps/web`, #58484; bundled by the web build) and `infra/state-key` (upstream infrastructure, #56763; never built by Loom). The deploy still builds only `t3` and its `@t3tools/web#build` dependency.

**What Carl sees.** Nothing. No host step.

**Resolved by.** Nothing to resolve; §5.1 records the table.

**Checked by.** S3 records `node -v`; S3's fresh install.

### 6.3 The HTML preview assets step in `check:changed`

**Upstream.** #57576 added `vp run html-render:generate`, which bundles `packages/shared/src/htmlRender/*.{css,js}` into the committed `assets.generated.ts`; #61881 widened the move. `check:changed` runs it with `--check` when `@t3tools/shared` is affected (trial `scripts/check-changed.ts` l.690 to 691); upstream's CI too.

**Loom.** Loom never edited `packages/shared/src/htmlRender*`. `check:changed`'s i18n switch (DL-3013) is intact at l.650 to 651.

**How they meet.** Not a step of `build`, `vp run check` or the deploy's build, so nothing new to run; the `--check` passes while those sources match upstream's. A lane that edits them regenerates.

**What Carl sees.** Nothing.

**Resolved by.** No edit.

**Checked by.** S3's one-file `vp run check:changed HEAD` run on a file under `packages/shared`: an "HTML preview assets" step that passes, and no i18n step.

### 6.4 Upstream's mock ban now covers test kits, and its server allowlist is empty

**Upstream.** #56221 widened `t3code/no-mock-soup-in-tests` from `*.{test,spec,story}.*` to every `*.testkit.*` file and every file under a `testkit/` directory. It now also reports Proxy service doubles and hand-rolled stub bags (`Effect.die` or `unused*` members, or three or more all-no-op members). #55477 and ten sibling PRs moved every server suite onto real layers: upstream's `oxlint-plugin-t3code/legacy-mock-soup-allowlist.json` has 432 entries and none under `apps/server`. No rule was added, and `vp run check` means what it did (`package.json`, `lint.options` and the toolchain are unchanged).

**Loom.** DL-3508's own list (`legacy-mock-soup-allowlist.loom.json`, 40 paths) and its marked spread merge silently (trial `vite.config.ts` l.9, l.639). Measured by running upstream's rule source over `origin/main` and the trial, the merged tree reports 97 findings, all on S2a's paths:
- 64 in three Loom test kits: `mcpHttp.testkit.ts`, `handlers.testkit.ts`, `loom/testkit/loomOrchestratorLayer.ts`.
- 1 Proxy double in `runtimeLayer.loom.test.ts`.
- 32 Loom `Layer.mock` lines in 12 upstream server test files.

The stub-bag half finds nothing outside files already on Loom's list. S2b: 0.

**How they meet.** S1 cannot run the check, so a Loom `Layer.mock` it carries verbatim into an upstream test fails only at S2. The zone rows already rewrite or drop all but two of the 32.

**What Carl sees.** Nothing in the product. Agents writing tests meet a stricter ban.

**Resolved by.** DL-4046:
- S2a step 1 adds the four Loom harness paths to Loom's list.
- A Loom line in an upstream test becomes the real Loom layer, then a narrow `Layer.succeed(Tag, { … } as never)`, else is dropped under Rule T.
- No upstream file goes on Loom's list.
- Each of the 32 lines has one owner in `s2-lint-conformance.md`'s table (S1 pi lane for B.3's tests and B.4, S1 platform lane for the benchmarks, S2a for `CheckpointRollbackService.taskFolder.test.ts` l.126).

**Checked by.** S2a's `vp run check <S2a paths>` with no `no-mock-soup-in-tests` error; §10 `mock-allowlist`.

### 6.5 Loom's English-only screens must stay out of the translation lint

**Upstream.** #58982 moved the `no-untranslated-copy` override into an exported `untranslatedCopy` constant in `vite.config.ts`, which the new `vite.i18n-audit.config.ts` also reads for `vp run i18n:untranslated`.

**Loom.** Loom's 11 exclusion globs (DL-2023, DL-2416) sit in the conflict block `vite.config.ts` hunk @912 (Loom 31 lines, upstream 1).

**How they meet.** Taking upstream's one line drops the exclusions: `vp run check` then reports 1,257 errors in 147 Loom files (measured with the rule over those globs). Keeping Loom's inline block passes the check but leaves the audit counting Loom's screens.

**What Carl sees.** Nothing, if resolved right.

**Resolved by.** DL-4010, the S1 lead's opening: upstream's `untranslatedCopy,` at the override, and Loom's comment and globs inside the constant's `excludeFiles`.

**Checked by.** Gate 1 reads it. S2b's two greps print 4 and 1.

### 6.6 General Translation samsara.21 and Loom's strings

**Upstream.** #54122 moved the GT packages to `12.0.0-samsara.21` (catalogue order kept). It removed the non-React resolver `m` from web and mobile `i18n/messages.ts`, `getActiveLocale`, `setActiveLocale`, `getCurrentMessages` and `onCurrentMessagesChange`. `initializeI18n` is now a side-effect import, and helpers default to `mSource`.

**Loom.** Loom's strings inside upstream components use `msg()`, `` gt({ context })`…` `` and `<T>`, which are unchanged (each more common at `$U` than at `$B`). No Loom line uses a removed API except `apps/web/src/loom/documentViewer/main.tsx` l.8 and l.12. Loom has no catalogue entries, and `runI18n = false` merges silently (trial `scripts/check-changed.ts` l.650-651).

**How they meet.** Example: `RightPanelTabs.tsx`'s `return resolve(msg("Goal tasks"));` is unchanged, while upstream's frame around it moves from `m` to `mSource`.

**What Carl sees.** Nothing on Loom's screens (English-only). Read, not run.

**Resolved by.** The S1 web lane, in `documentViewer/main.tsx`: `import "~/i18n/initializeI18n";` and no call (Appendix D.1 row 5).

**Checked by.** S2b's `vp run check`; S3's build and boots, the first run of the GT compiler.

### 6.7 `AGENTS.md` is Loom's whole file again

**Upstream.** One commit, #61098 (`57313e34df5`): six changes to `AGENTS.md` (the "Hit every surface" lead-in now asks for a PR **Surfaces** section read by a `Surface Parity` review check; every client including `apps/mobile-nitro` in the same PR; a new **Shared logic** rule; an **Agents** clause; Nitro "will supersede" `apps/mobile`; an area-table row for `docs/internals/18_client-parity.md`), plus the PR template section, a Macroscope check and the new internals page.

**Loom.** A Loom-owned file (`docs/upstream-sync/unmarkedsweep.allow` l.18), trimmed by #726; pull 19's `vp run check` lines are in `HEAD`. 25,998 bytes against the 27,082 limit `apps/server/src/loom/prompt/agentContextLimit.test.ts` enforces.

**How they meet.** Two marked hunks (@100, @198), both Loom's side verbatim, and one line outside them: the lead-in at trial l.98 merged silently. Resolving only the markers keeps it. `pnpm ship --body` never uses the PR template, and no Surface Parity check runs on Loom's repo, so the line would tell every Loom agent to fill in a section nothing reads. No command or path Loom's text names moved.

**What Carl sees.** Nothing: agents read the same instructions.

**Resolved by.** DL-4044: `git show HEAD:AGENTS.md > AGENTS.md` (B.2). S1 lead, closing.

**Checked by.** Gate 1 reads `AGENTS.md`; `git diff HEAD~1 -- AGENTS.md` is empty on the merge commit; S2a runs `agentContextLimit.test.ts`.

### 6.8 The hand-back eval has 55 cases

**Upstream.** Nothing it reads: no request carries an upstream tool description or `AGENTS.md` text. Upstream changed four modules the request builder imports (`ContextHandoffService.ts`, `ContextHandoffDelivery.ts`, `handoffBudget.ts`, `composerContextReferences.ts`) only on paths the case fixtures do not exercise. The 13 document cases run `apps/web/scripts/lint-plan.mjs`, which loads web code upstream reworked.

**Loom.** Pull 19 ran 41 cases. #723 added 14 (13 `home-` root cases and `production-feature-brief`) with `--agents-md`; #731 changed `grade.ts`.

**How they meet.** The pull runs without `--agents-md`, so four `home-` cases fail and two flap by design (the no-note runs `sloth-a1` to `sloth-a3`). Unnamed, they read as regressions. Expected request diff: the 13 document cases, in their byte-count lines only.

**What Carl sees.** Nothing; it draws about $35 from the shared subscription pool (estimated, not measured).

**Resolved by.** DL-4045; the README's hand-back eval row and the `eval-summary.md` header below. The eval session.

**Checked by.** `eval-summary.md`'s header names the six by-design cases and the request diff.

**The base requests** (55 files, from `origin/main` `afeeac241a2`; written in S0 twice, byte-identical, 56 s each, no model call):

```sh
cd evals && pnpm loom-handback --requests-only --out "$PWD/../.artifacts/pull20-measure/scratch/docs/handback-requests-head"
```

**Stale check** (run in S0 against `origin/main`: prints nothing). Replace `origin/main` with the `origin/main` commit S3's catch-up merged:

```sh
git diff --stat afeeac241a2 origin/main -- evals skills .t3code/roles apps/server/src/loom apps/server/src/mcp/toolkits/workstream apps/server/src/provider/Drivers/Pi packages/shared/src packages/provider-core/src/server/handoffBudget.ts 'apps/server/src/orchestration-v2/ContextHandoff*.ts' pnpm-workspace.yaml patches apps/web/src/components/files/mdx-plan apps/web/scripts/lint-plan.mjs
```

**Regenerating the base** if the check prints anything or the scratch directory is gone (not run in S0, which adds no worktrees; `<base>` is `afeeac241a2`, or the `origin/main` commit S3 merged when the check printed something):

```sh
git worktree add ../t3-pull20-eval-base <base> && cd ../t3-pull20-eval-base && vp i && cd evals && pnpm loom-handback --requests-only --out "$PWD/runs/head-requests"
# use ../t3-pull20-eval-base/evals/runs/head-requests/requests as the left side of step 1's diff, then:
cd /home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da && git worktree remove ../t3-pull20-eval-base
```

**The header of `eval-summary.md`**

```markdown
# Hand-back eval: pull 20

- **Command:** `cd evals && pnpm loom-handback --out runs/pull-20`
- **Branch and commit:** `t3/weekly-upstream-pull-2` at `<sha>` (S3's final commit, after the catch-up merge of `origin/main` `<sha>`)
- **Date, wall time:** `<YYYY-MM-DD>`, `<n>` minutes
- **Model:** `claude-opus-5-5` at effort high; simulator `claude-sonnet-5-5`; 55 cases, `<n>` decided samples by default; no `--agents-md`
- **Drawn:** `<the run's closing usage line: dollars at pi's prices and the five accounts' windows>`
- **Request diff against the merge's first parent (`<sha>`; S0's dump at `afeeac241a2` unless re-dumped):** `<no file differs | each differing case by id, and what differs: "render byte counts only" or the change named>`
- **Comparison with pull 19 (`../44-cadence-pull-19-20261214/eval-summary.md`, 41 of 41 passed):** `<the 41 cases: same verdicts | each case whose verdict changed, its --samples 20 rerun, and what it was traced to>`
- **New since pull 19 (baseline, no earlier verdict):** the 14 cases #723 added (13 `home-` cases and `production-feature-brief`). By design without `--agents-md` (the no-note runs `sloth-a1` to `sloth-a3`): `home-small-dashboard-open`, `home-risky-zigbee-move`, `home-after-go-zigbee` and `home-after-go-heating` fail; `home-small-display-refinement` and `home-small-photo-sorter-fix` flap; `home-mid-sync-job` and `home-mid-panel-drawer` record only. This run: `<ids and pass counts>`.
- **Failing cases:** `<ids and pass counts outside the six above, or "none">`. A case whose request did not change fails by chance on unchanged text; it is rerun alone at `--samples 20` before anyone acts.

<the run's summary.md, verbatim, below this line>
```

### 6.9 Upstream's test tree moved under Loom's tests

**Upstream.** #55682 then #55708 lifted `stories/`, `replays/`, `testkit/` and `benchmarks/` from `apps/server/src/orchestration-v2/` and `apps/server/integration/` to the `apps/server` root: the harness is `apps/server/testkit/` (`ProviderReplayHarness.ts`, `ProjectionReplay.ts`, `PullRequestFixtures.ts`, `ProviderTurnStartFixtures.ts`, `story/`), 23 story files became 13 PascalCase ones under `apps/server/stories/`, and the provider replays are `apps/server/replays/*.replay.test.ts`. #55591 dropped "V2" from adapter names (`ProviderAdapterV2*` to `ProviderAdapter*`, `CodexAdapterV2.ts` to `CodexAdapter.ts` with `CodexProviderCapabilities` in `CodexAdapterSupport.ts`, `makePiAdapterV2` to `makePiAdapter`, `PiAdapterV2Driver` to `PiAdapterDriver`, `PiDriver` only from `@t3tools/provider-pi/server/driver`). `ProviderTurnStartService.testkit.ts` (#55682) and `ThreadHandoff.testkit.ts` (#55858) are deleted.

**Loom.** 18 Loom-only test files and test kits, `apps/server/src/dev/seedWorkstream.ts` and `apps/server/src/loom/testkit/loomOrchestratorLayer.ts` (imported by about 42 Loom tests) import the old paths or names. `loom-only-imports.md` misses the four importers of the UD `ProviderTurnStartService.testkit.ts` and the namespace-qualified `ProviderAdapter.ProviderAdapterV2*` uses.

**How they meet.** Nothing compiles until re-pointed; S1 runs no check, so this is S2a's first pass. The harness APIs are unchanged except `ProviderTurnStartFixtures.layer`, which is now real isolated SQLite and Git rather than mocks, and `layerUnused`, which is gone.

**What Carl sees.** Nothing.

**Resolved by.** DL-4016: S2a applies the re-point table (Appendix D.1a: one `sed` over 11 files, nine path edits, five hand edits). The S1 pi lane renames the two production files with the same `sed`. Loom's own story is dropped (see "Rule T meets upstream's story rewrite").

**Checked by.** `vp run check apps/server packages/provider-pi` (S2a), then the `apps/server` suite; S4's first `vp run dev:seed` proves `seedWorkstream.ts`.

### 6.10 Rule T meets upstream's story rewrite and mock ban

**Upstream.** #55477, #55849, #55897, #55924 and six siblings took every `apps/server` test off the mock allowlist and onto real layers and stories; #56221 bans stub bags and extends the ban to `*.testkit.*` and `**/testkit/**`. `ws.test.ts` went from 323 `Layer.mock` calls to none.

**Loom.** B.3's 15 test paths carry 80 `loom:` lines; only four are Loom test cases, all in `serverRuntimeStartup.test.ts` and `ShellStream.test.ts`. The rest are stand-ins (Loom's `LoomStoreV2` for `CheckpointService`, the four shell-goal services for `subscribeOrchestrationV2Shell`, the workstream dispatcher at boot) and data adaptations (1018's one project per root, `decodeMessageRows`). Three Loom-only test kits and one Proxy double newly fall under the ban.

**How they meet.** Taking upstream's side compiles in most hunks and silently loses a Loom adaptation in four; keeping Loom's side brings back `Layer.mock`, a lint error.

**What Carl sees.** Nothing.

**Resolved by.** DL-4047 (Rule T, ten lines) and DL-4046. The S1 pi lane resolves B.3's test rows ("Tests in this zone", 12 Gate 1 reads): take upstream, re-add each stand-in once at the file's harness point as a real layer or a one-member `Layer.succeed`. Kept: the foreign-home guard on the boot pull and DL-85's pi fallback assertion. Dropped and named, as PR #727 judges them: the pi-default case, the subagent step-boundary case, `sender-note.loom.story.ts` (after one proof run by S2a), the hub-login and Deploy grant hints, DL-3230's goal-only save. S2a adds four paths to Loom's mock list.

**Checked by.** Gate 1 reads; S2a's `vp run check apps/server` and the suite; S2a runs `vp test run stories replays` from `apps/server` (13 story files, about 171 cases, on Loom's `layerCore`).

### 6.11 The server suite runs longer

**Upstream.** Server test code grew from 333,546 lines at `$B` to 371,089 at `$U`, and most suites now build real SQLite, Git and the production `layerCore` instead of mocks.

**Loom.** The trial's `apps/server` tests are 413,663 lines (708 files), against about 373,000 on `origin/main`, where pull 19's run took 42.5 minutes.

**How they meet.** Expect about 47 to 55 minutes; PR #727 first would save about 3. `infra/relay/stories/LiveStage.e2e.test.ts` is skipped unless `RELAY_LIVE_URL` or `RELAY_LIVE_DEPLOY=1` is set, and `RELAY_LIVE_DEPLOY=1` deploys and destroys a real relay stack. The two `PeerLinks.test.ts` host-name cases still dial `localhost.`, which this host does not resolve.

**What Carl sees.** Nothing.

**Resolved by.** S3 budgets an hour for the server suite, runs with `loom-bin` off `PATH` and `RELAY_LIVE_URL`, `RELAY_LIVE_DEPLOY`, `ALCHEMY_STAGE`, `STAGE` unset, and tolerates the two `PeerLinks` failures (DL-3748).

**Checked by.** S3's record.

### 6.12 Broken imports and the closed list of expected type errors

**Upstream.** "V2" dropped from adapter names (#55591), lazy loading split modules (#50768: `CodexProviderCapabilities` now in `CodexAdapterSupport.ts`, `PiDriver` and `AcpRegistryDriver` only from `/server/driver`), relative times moved with a new argument order (#61429), `useThreadShells` deleted (#56276), the harness lifted to `apps/server/testkit/` (#55708, #55682).

**Loom.** `imports.py` reports 75 broken imports in Loom-only files: 51 real, 24 are paths inside eval case text (`evals/*/cases.ts`). A blob-level sweep adds what it cannot see: namespace uses `ProviderAdapter.ProviderAdapterV2*` in two production `.loom.ts` files, the importers of UD files, and one Loom call outside the markers of a conflicted file (`CommandPaletteThreadItems.tsx` trial l.335, the old `formatRelativeTimeLabel` order).

**How they meet.** Production files are S1's by directory; a Loom production file that does not compile is never left for S2. Tests and test kits are S2a's (server) and S2b's (client), except B.10's kept phone test, which compiles as a unit and is the platform lane's.

**What Carl sees.** Nothing; these are compile fixes. The phone's "Asked N ago" becomes upstream's "asked 5m ago" (DL-4027; read, not run).

**Resolved by.** Appendix D.1 and D.3 (one owner per row; the server test rows are D.1a's re-point table); DL-4016, DL-4026, DL-4027, DL-4031, DL-4038.

**Checked by.** Appendix D.8 is the closed list for Gate 2s and 2c: S1-owned rows must be absent, S2a and S2b rows are expected, anything else is new. It is a floor from static reading, not a measurement.


---

**Server: persistence, orchestration, the wire**

### 6.13 Loom's session composer at the production root

**Upstream.** Four lines changed in `apps/server/src/orchestration-v2/runtimeLayer.ts` (#56301 `DelegateLaunches.layer`, #21583 `AgentSourceControlEnvironment.layer`, #56414, #60673 `layerCommandReceiptStoreProvided` in `layerProduction`'s `mergeAll`). The lazy-loading PRs (#50768, #57461, #59040) touch neither this file nor `server.ts` l.716, and pi's adapter is not lazy.

**Loom.** `Layer.provide(LoomSessionComposerLive)` at trial l.481 (comment l.478 to 480): below `Layer.provide(ResourceCleanupService.layer…)` (l.477), which builds scheduled tasks, thread management and the session manager, and above `Layer.provideMerge(layerLeaves)` (l.482). That is DL-3745's order. The file merged without a marker.

**How they meet.** The order is invisible in the code: `LoomSessionComposer` is a `Context.Reference` with an empty default, so a provide above the cleanup one compiles and leaves every pi thread with no role, skills or Loom idle times, silently (pull 19, DL-3745). No upstream change this week adds a provide above it or a second builder of the session manager (`layerProviderSessionManagerProvided`, l.155, is reached only through `layerCore` and `layerProduction`; the replay harness keeps the empty composer by design).

**What Carl sees.** Nothing, if the order holds. If it breaks: every pi thread launches without its role overlay, skills or long-cache idle times, with no error (read, not run).

**Resolved by.** No S1 edit. S2a re-points the guard `apps/server/src/orchestration-v2/runtimeLayer.loom.test.ts`, which fails to compile on three imports: the `ProviderAdapterV2*` types become `ProviderAdapter`, `ProviderAdapterOpenSessionInput`, `ProviderAdapterSessionRuntime` (#55591, DL-4016); `CodexProviderCapabilitiesV2` from `./Adapters/CodexAdapterV2.ts` becomes `CodexProviderCapabilities` from `./Adapters/CodexAdapterSupport.ts`; `layerNoTaskFolders` comes from `../../testkit/ProviderTurnStartFixtures.ts`. Re-pointed, it still guards: it builds the real `layerProduction`, opens one session through a recording adapter and asserts the live composer's catch-up template arrived. S2a runs it green, not skipped (#727 keeps the file). Whether `layerProduction` gained a requirement the test does not provide is for `vp run check` (not verified).

**Checked by.** The review of the integration tracks' production edits re-reads `runtimeLayer.ts` l.474 to 487 and every line either integration track changed in `runtimeLayer.ts` or `server.ts` l.716 to 739, and confirms the guard ran green on the final tree. §9 F1 (pass 1): a spawned child's `prompt-debug` capture carries its role overlay and skills.

### 6.14 The WebSocket handlers split into per-group layers

**Upstream.** #56170 moved `ws.ts`'s single handler layer into seven `layer…WsRpc` functions built from `pickServerWsRpcGroup(TAGS)`, plus `RemainingWsRpcGroup` inside `layerWsRpc`; `loadServerConfig` takes `loadOptions`; `RpcSerialization.layerJson` moved onto the socket effect.

**Loom.** Seam 21 (Loom's methods in `layerLoomWsRpc`), the provider exhaustion overlay and status fold, DL-89's out-of-workspace file chips (`projectsReadAbsoluteFile`, `projectsListAbsoluteDirectory`, `projectsLocateFiles`), project reference links.

**How they meet.** Upstream's side of hunks 3, 5 and 6 is empty (177, 669 and 997 Loom lines, almost all base text that moved). Taking it drops exactly 36 Loom lines. They re-home in five places:
- `serverWsRpcs` over `UpstreamServerWsRpcGroup`;
- `providerHealthRegistry` and a new `sql` binding in `layerServerConfigWsRpc`;
- the DL-89 handlers in `RemainingWsRpcGroup.of`;
- the Loom layer merge on `connection.session`.

All but the overlay fail to compile if missed. Renaming `registryProviders` back to make upstream's line compile silently drops the overlay from the first config.

**What Carl sees.** Nothing different if resolved: usage-limit marks on provider cards, file chips outside the workspace and Loom's ws methods keep working (read, not run).

**Resolved by.** DL-4022; B.3's `ws.ts` rows and two unmarked edits. S1 core lane.

**Checked by.** Gate 1 reads hunk 4 (the overlay). S2a's `vp run check apps/server`; §9 I1 (a usage-limited provider card shows its mark) and C11 (a chat file chip outside the workspace opens), both pass 1.

### 6.15 The settlement lookup and Loom's "lookup pending"

**Upstream.** #55550 now looks up a thread's PR when it has no visible link, or when every link is closed and none is the thread's own (`needsPullRequestLookup`).

**Loom.** `awaitsLookup` (`ThreadSettlementService.ts` trial l.518 to 523, #527) is base's old filter. It marks "lookup pending" so a finished Loom root waits for its PR state before it settles.

**How they meet.** Taking either side alone compiles. Loom's then disagrees with the lookup: a root whose only links are someone else's closed PRs settles as "no PR" before its lookup runs.

**What Carl sees.** Unchanged if resolved (read, not run).

**Resolved by.** Keep `.filter(awaitsLookup)` and redefine `awaitsLookup` as `needsPullRequestLookup(thread) &&` the branch filter (Rule E; unmarked edit). S1 core lane.

**Checked by.** Gate 1 reads the hunk and the edit; S2a runs the finished-root settle cases.

### 6.16 Lazy CLI subcommands and `t3 goal`, `t3 loom-migrate`

**Upstream.** #57461 loads each `t3` subcommand only when its name is on the command line (type-only imports, `LazySubcommandDescriptor` entries). `export const cli` is gone; `cli/server.ts` became `cli/serverCommand.ts`, and Loom's DL-87 guard rode the rename (l.53 to 58).

**Loom.** `t3 goal` (DT-26) and `t3 loom-migrate`, eager imports in `binCli.ts`.

**How they meet.** Taking upstream's side compiles and both commands disappear.

**What Carl sees.** Both commands keep working, and the CLI starts faster (read, not run).

**Resolved by.** DL-4024: two type imports, two `LoadedCliSubcommand` members, two descriptors named exactly `goal` and `loom-migrate`. S1 core lane. If #491 lands first, the goal lines go.

**Checked by.** Gate 1 reads hunk 1. S3: `node apps/server/src/bin.ts goal --help` and `node apps/server/src/bin.ts loom-migrate --help` print their subcommands (not runnable before the merge).

### 6.17 Scheduled tasks bound to a thread

**Upstream.** #52176 adds a per-task send mode (`queue`, or `auto`: join a running turn when `unattendedSteerAllowed` permits), migration 144 with default `queue`, and a "queued" last-run status.

**Loom.** Scheduled fires carry their prompt's author (`loom.promptAuthorThreadId`, #691); `schedule_task`'s update arm is `writesWithCapability`, so pi threads may edit their own tasks.

**How they meet.**
- The `ScheduledTaskService.ts` hunk keeps Loom's five author lines; `saveTaskInTx`'s input becomes `ScheduledTaskUpsertWithAuthor` (unmarked edit).
- The handlers hunk keeps `writesWithCapability` with upstream's `sendMode` field. Upstream's `writes` compiles and refuses pi.
- Scheduled fires carry no `loom.origin`, so Loom's steered tier does not catch them.

**What Carl sees.** Every existing task is delivered as today: queued behind a running turn, or started at once on an idle thread. A new opt-in "send mode" appears on tasks bound to a thread, off by default, on web and phone (read, not run).

**Resolved by.** B.3's `ScheduledTaskService.ts` and `handlers.ts` rows plus one unmarked edit. S1 core lane.

**Checked by.** Gate 1 reads the handlers row. §9 H1 (pass 2): a scheduled task bound to a busy pi thread queues and names its author.

### 6.18 Scheduled tasks gain a send mode that changes nothing by default

**Upstream.** #52176: a one-thread task can steer a turn that never ends. `sendMode` is `queue` (wait for the turn, then start one) or `auto` ("Steer or start"); only one-thread tasks that continue the conversation use it (`scheduledTaskEffectiveSendMode`). Migration 144 adds `send_mode` (default `'queue'`) and `last_run_queued`; 151 indexes webhook deliveries.

**Loom.** Loom's author label (PR #691) rides on the send (`ScheduledTaskService.ts` trial l.1603, l.1645). `notify_thread` is Loom's own dispatch, not a scheduled send. The post-deploy session's task is `once`, new thread.

**How they meet.** Before, the service sent with the literal `"queue"`; existing rows get `queue`. Pi supports steering, so `auto` would steer a pi turn; an unread `auto` steer that is re-sent loses Loom's fields (issue #719 item 2; not verified).

**What Carl sees.** Settings → Scheduled tasks: "Delivery" (Queue default, Steer or start) on one-thread tasks and "Queued" while a run waits; web, desktop, both phone apps. His four tasks stay on Queue and fire as before. Read, not run.

**Resolved by.** Taken as shipped (a DL row in S0's range); `ScheduledTaskService.ts` `o@2288` is B.3's.

**Checked by.** §9 H1 (pass 2): Settings → Scheduled tasks shows Delivery: Queue on the bound tasks.

### 6.19 Loom's migrations still run once upstream's are current

**Upstream.** #57965 now runs migrations only inside `if (latest < BUILD_MIGRATION_HEAD) { … }`, with `PRAGMA temp_store = FILE` during the run and `MEMORY` after (`apps/server/src/persistence/Sqlite.ts`). #57461 made upstream's migrations load lazily; `Migrations.ts` is byte-identical to upstream's in the trial (`cmp`).

**Loom.** A second ledger, `loom_sql_migrations` (1001 to 1078, `LoomMigrations.ts`, untouched), run after upstream's by `runForkAwareMigrations`. Pull 19's DL-3513 widened the gate with `|| (yield* hasPendingLoomMigrations())`; that line is now inside the conflict (trial l.124 to 133).

**How they meet.** Taking upstream's side compiles and silently stops every later Loom migration once upstream's ledger is current. Loom's side carries a stale copy of base's `temp_store = MEMORY` line.

**What Carl sees.** Nothing (read, not run). This deploy runs upstream 138 to 173 and Loom's 1078 in one boot; because upstream's ledger is behind, its own condition opens the gate, so the Loom clause is not exercised (DL-4040).

**Resolved by.** DL-4017: Loom's clause on upstream's block, the stale line dropped; exact lines in B.5's Sqlite row. S1 platform lane.

**Checked by.** Gate 1 reads the row (`grep -n 'BUILD_MIGRATION_HEAD || (yield\* hasPendingLoomMigrations())' apps/server/src/persistence/Sqlite.ts` prints one line); S2a runs `Sqlite.test.ts` (Loom's case at l.159 fails without the clause); S3 boots a home at 173 / 1077 and reads 1078 in `loom_sql_migrations`.

### 6.20 The foreign-home guard on Git's index refresh

**Upstream.** The Git status rewrite (#57432, #59341, #60956, #59373) now calls `saveIndexRefresh` from two places in `apps/server/src/vcs/GitVcsDriverCore.ts`: the background refresh for Windows drive mounts (trial l.5491) and the combined status read (l.5540). Neither is guarded.

**Loom.** Pull 18 guarded the one call site that existed (DL-3145): a dev server seeded from the cockpit must not rewrite the index of Carl's live checkouts. That call site is base code inside hunk 5, which upstream replaced.

**How they meet.** Taking upstream's 93 lines drops the guard and compiles.

**What Carl sees.** Nothing on the cockpit; protects his live checkouts from a seeded dev server's status polls.

**Resolved by.** DL-4018: upstream's 93 lines, and one marked line at the top of `saveIndexRefresh` (trial l.5086) that returns `false` when the guard refuses. S1 platform lane.

**Checked by.** Gate 1 reads hunk 5's row (`grep -n 'refuseForeignHomeSideEffect("GitVcsDriver.saveIndexRefresh"' apps/server/src/vcs/GitVcsDriverCore.ts` prints one line, inside that function).

### 6.21 Upstream's batched checkpoint-ref deletion replaces Loom's

**Upstream.** #56786 deletes checkpoint refs with `update-ref --stdin -z` in batches of 4,096 and falls back to one `update-ref -d` per ref when a batch fails (`apps/server/src/vcs/GitVcsDriver.ts`).

**Loom.** One `update-ref --stdin` transaction retried with `GIT_LOCK_RETRY` (`aa09f335f62`), failing loudly as a revert failure; and an unmarked three-line comment above the markers (trial l.3454 to 3456).

**How they meet.** Both do the same job inside one conflict. Loom's side also duplicates upstream's `hasGitlinks` helper.

**What Carl sees.** Nothing. The trade: a ref still locked after the batch and its one per-ref retry now survives silently.

**Resolved by.** DL-4019: upstream's side; Loom's import and unmarked comment deleted. S1 platform lane.

**Checked by.** Gate 1 reads the row; S2a runs `GitVcsDriver.test.ts`.

### 6.22 Keybinding defaults keep Loom's order on upstream's new fields

**Upstream.** #59119 restructured late defaults (`match`, `add`, `replaceWith`); #57904 and #57905 write back the file's raw entries so extra fields survive. New default keys: Ctrl+Shift+comma and period (reasoning effort, #55478), Ctrl+Tab and Ctrl+Shift+Tab (desktop app, #59119). #57270 and #56430 add commands with no key.

**Loom.** #665 sorts persisted defaults into `DEFAULT_KEYBINDINGS` order with custom rules last (R106, DL-2670). Loom's keys: Mod+Alt+[ ], Mod+Alt+1..9, Mod+Shift+Backspace. None collides with the new ones; Cmd/Ctrl+Enter in the composer (R105) is unchanged.

**How they meet.** Loom's side uses pull 19's field names and writes decoded rules; upstream's alone loses #665.

**What Carl sees.** At first start his file goes from 110 to 112 rules (the two effort shortcuts) and is rewritten once. Ctrl+Tab does nothing for him in the desktop app, because his file already binds next and previous thread (read, not run).

**Resolved by.** DL-4020 (DL-3786): B.5's keybindings row. S1 platform lane.

**Checked by.** Gate 1 reads the row; S2a runs `keybindings.test.ts`; §9 J1 and J2 (pass 1); post-deploy reads the rule count (§9 E9).

### 6.23 This deploy does not prove Loom's migration gate

**Upstream.** Since #54688 the server migrates only while its own ledger is behind. Lazy loading (#57461) and `temp_store = FILE` (#57965) now sit in that block.

**Loom.** DL-3513 adds Loom's ledger to the gate (trial `Sqlite.ts` l.133, a conflict @124).

**How they meet.** At this deploy upstream's ledger is behind (137 < 173), so its own clause opens the gate and 1078 runs regardless. The Loom clause is exercised only by a home at upstream-head / Loom-behind. The deploy's own trial start makes exactly that home (the new `migrate-dev-db` migrates the upstream lane only) but checks only that the server answers.

**What Carl sees.** Nothing.

**Resolved by.** DL-4017 (S1 platform lane: the clause goes on upstream's new block); DL-4040.

**Checked by.** `Sqlite.test.ts` (S2a); S3's `ledger-gate` boot (173 / 1077 reaches 1078); #721 item 4 stays open with its pass line reworded (post-deploy session).

### 6.24 Migration 163's CJK message index stays

**Upstream.** #59700: a `cjk_bigrams` column on messages, a contentless FTS5 table `orchestration_v2_message_cjk_search`, three triggers on messages, and two on threads that fire when a thread's searchability flips (`messageSearchIndex.ts` l.446 to 525).

**Loom.** Loom searches through `loom_thread_search`; 1065 dropped 069's trigram index because it tokenised every finished message for no reader. 1065 drops only 069's names.

**How they meet.** No conflict: Loom's message trigger fires only `OF payload_json, streaming`, and 163 writes only `cjk_bigrams`. Measured on the live file: 1 of 181,726 messages has CJK pairs; the message triggers stop at a null check; the thread triggers' condition costs about 15 µs per thread update (all 9,350 rows timed read-only), with 26,571 thread events in the last day, so well under a second of writer time a day.

**What Carl sees.** Nothing.

**Resolved by.** DL-4042: left as upstream ships it, with no Loom migration.

**Checked by.** S3's fresh-home boot (`orchestration_v2_message_cjk_search` present, no `orchestration_v2_message_search` object).

### 6.25 `loom-migrate` and migration 161's bucket table

**Upstream.** #58816 adds `orchestration_v2_projection_turn_item_ordinal_buckets`, a `WITHOUT ROWID` table kept by three triggers on turn items.

**Loom.** `apps/server/src/cli/loomMigrate.loom.ts` imports a thread tree table by table. It reads each with `SELECT rowid …` (l.1208) and skips only `TRIGGER_MAINTAINED_TABLES` (l.202 to 205).

**How they meet.** The new table has a `thread_id`, so the import includes it. But it has no rowid, and its rows already exist once the turn items are inserted, so importing a tree into an upgraded home fails, in one transaction (read, not run).

**What Carl sees.** Nothing unless a thread tree is moved between homes; then the move fails cleanly.

**Resolved by.** DL-4041: the table joins `TRIGGER_MAINTAINED_TABLES`. S2a.

**Checked by.** `loomMigrate.loom.test.ts` (S2a), unless #727 has deleted it; then the edit is checked by reading at Gate 2s.

### 6.26 Upstream's workflows stay off and withheld

**Upstream:** Workflows are durable TypeScript scripts in `~/.t3/workflows/`. They chain agent steps, code steps, schedules, webhooks, issue and PR triggers, and approvals, checkpointing after each step (`docs/user/workflows.md`). This week brought 40 workflow titles: #55581 keeps the web Definitions editor's open tabs across servers; the rest are run-engine fixes and migrations 147 and 154 to 158, which are indexes only. The feature predates pull 19.

**Loom:** `apps/server/src/mcp/toolkits/workstream/families.ts` l.166 to 167 on `origin/main` withholds `WorkflowToolkit` from Loom threads ("Pull 17 §4"). Carl's `settings.json` has no `workflowsEnabled` key.

**How they meet:** They don't. `workflowsEnabled` still defaults to false (`packages/contracts/src/settings.ts` l.1620 at `$U`). The MCP server hides workflow tools while it is off (`apps/server/src/mcp/McpHttpServer.ts` l.340 at `$U`). The idea overlaps Loom's gates and reviewer loops, but upstream's is a fixed script, not a thread graph an agent builds, and the two share no code.

**What Carl sees:** nothing. Settings → Labs → Workflows is still there, off (read, not run).

**Resolved by:** nothing to do. The five index migrations run at first start like the other 31.

**Checked by:** a post-deploy read that `workflowsEnabled` is still absent or false in `settings.json`.

### 6.27 The delegation, merge-back and remote-task migrations are indexes only

**Upstream:** These migrations are `CREATE INDEX IF NOT EXISTS` on tables and payload fields that existed before pull 19:

- 141: pending hand-offs
- 143: issue-linked threads
- 145: `subagent_result` transfers
- 157: `/clear` runs
- 159: run forks
- 166: pending `merge_back` transfers
- 167 and 173: remote delegated tasks and their results

They come from perf commits such as #60161 and #60226. Migration 170 adds `task_folders.base_branch` for #60870. Of the 36 upstream migrations (138 to 173), only 144, 148/149, 163 and 170 add a column or table.

**Loom:** Upstream's delegation surface (`delegate_task`, `t3_thread_launch`, merge-back) is a second way to do what `workstream_spawn` does, but it is not new this week. `families.ts` l.151 to 172 withholds `OrchestratorToolkit`, `ThreadToolkit` and `EnvironmentToolkit` from Loom threads.

**How they meet:** No new feature and no new tool reach a pi thread. About 90 delegation fix titles reach pi only through model-read text, which §4 and B.4 cover.

**What Carl sees:** nothing new. Startup takes longer while the indexes build (read, not run).

**Resolved by:** nothing to do. Handover time is in "deploy".

**Checked by:** S3's boot of a home at 173.


---

**Pi, providers, usage and agent tools**

### 6.28 Upstream now pins the pi Loom bundles

**Upstream.** #61862 moves pi's MCP extension into a type-checked `packages/provider-pi/src/server/mcpExtension.ts` and adds `"@earendil-works/pi-coding-agent": "1.10.0"` (with `typebox` 1.3.27) to `provider-pi`'s `devDependencies`. No catalog entry, no patch.

**Loom.** Loom's catalog pins pi and pi-ai at 1.10.0 (#729), patches it (`patches/@earendil-works__pi-coding-agent@1.10.0.patch`, byte-identical to `HEAD`), and lists it as a runtime dependency of `apps/server`, `provider-pi` and `evals`; `bundledPi.loom.ts` resolves the bundled copy at run time.

**How they meet.** Same version, so no version dispute and Loom's patch applies to the one resolved pi (lockfile hash `6a567671…`, as today). The silently merged `packages/provider-pi/package.json` lists pi in `dependencies` (Loom's `catalog:`, l.51) and `devDependencies` (upstream's `1.10.0`, l.58). pnpm 12.26.0 accepts that (scratch probe: `dependencies` wins), but upstream's exact pin would drift from the catalog at Loom's next pi bump.

**What Carl sees.** Nothing; pi stays 1.10.0 with Loom's patches.

**Resolved by.** DL-4009: the S1 lead, opening, deletes upstream's devDependency line before the first install. The workspace keeps Loom's catalog pair and patch entry (B.1 hunks @41, @311, comment reworded). The extension's Loom lines are the S1 pi lane's (DL-4012).

**Checked by.** B.1 step 9's manifest check (no package in two sections); step 13's patch-hash `diff` against `HEAD`.

### 6.29 Hand-offs to pi would point at `t3_thread_read` again

**Upstream.** #55802 and #58239 add `withContextSources` to `apps/server/src/orchestration-v2/ContextHandoffService.ts` (trial l.434 to 466, merged silently). A user message carrying a Reply or thread chip gains `[Reply <id>: t3_thread_read({…})]` or `[Thread <id>: t3_thread_read({…})]` on every fork delta and full hand-off (l.578, l.656).

**Loom.** Loom withholds `t3_thread_read` from pi (DL-752) and strips the recipe at four marked sites since QuinRiva/loom#599 (`ContextHandoffDelivery.ts` l.73 and l.80, `handoffBudget.ts` l.375, `composerContextReferences.ts` l.512).

**How they meet.** No conflict and no eval case: the `handoff-` cases call `historicalMessage` directly.

**What Carl sees.** Without the fix, a pi thread forked or handed off from a message with a Reply chip is told to call a tool it does not have (#599's symptom). Read, not run.

**Resolved by.** DL-4043: the recipe is dropped, marked, from the two lines of `withContextSources` that add it (trial l.456, l.461), which become `[Reply <id>: from <source>]` and `[Thread <id>: from <source>]` (B.3 has the lines). Not an early return: the code after it would be unreachable, which lint rejects. S1 core lane.

**Checked by.** Gate 2s reads it; §9 G2 (pass 1, fork from a Reply).

### 6.30 Pi's per-thread idle release

**Upstream.** #56235, #58342 and #55888 give `checkWhenIdle` a fourth parameter (`requestIdleRelease`) and a self-registering release fiber.

**Loom.** DL-3514: a long-cache root keeps pi warm for its composer's idle time (2 hours), and a session an MCP App panel wakes releases at its short wake time. The merged line `const override = loomIdleMs ?? options.idleTimeoutMs ?? runtime.idleTimeoutMs` (`ProviderSessionManager.ts` trial l.765) already reads Loom's value.

**How they meet.** Upstream's call compiles without Loom's argument once someone "fixes" the `override` line; pi then releases every session at 30 minutes.

**What Carl sees.** Unchanged if resolved. If dropped, long-cache roots lose their warm cache after 30 minutes (read, not run).

**Resolved by.** DL-4023: Loom's value is the fifth parameter, after `requestIdleRelease`, passed as `entry.mcpAppWakeIdleMs ?? entry.idleTimeoutMs` in upstream's re-arm call (B.3 hunks 2 and 3). S1 core lane; pi's runtime value is the pi lane's.

**Checked by.** Gate 1 reads both rows. §9 F9 (pass 2): a long-cache root answers from a warm cache after 35 minutes idle.

### 6.31 Upstream's throttle on delegated launches now governs Loom's children

**Upstream.** #56301's new `DelegateLaunches.ts` admits every run on a sub-thread whose prompt an agent wrote (`ProviderTurnStartService.ts` trial l.3721 to 3747). It throttles per provider account after a usage-limit or 429 error on any run of that instance.

**Loom.** Every workstream child is a sub-thread (7,994 of 7,994 on the cockpit), so a child's brief and each parent message to it pass the throttle. A pi instance with no credential binding is one bucket for all its models.

**How they meet.** After a pi `usage_limit` error with no reset time (all 34 on the cockpit since 1 Dec), the bucket caps concurrently running delegated turns at about two fewer than were running. Each further limit 30 s or more apart lowers it again; each completed turn raises it by one. A failure that carries a reset holds every delegated start on the instance until that reset, unless the usage report shows the window below 100% (none this month).

**What Carl sees.** In a quota storm, children start more slowly or sit in "starting" until siblings finish, even after Loom's reroute moved them to another model on the same pi instance. Roots and his own turns are never held (read, not run).

**Resolved by.** Nothing in the merge; upstream's file is taken as shipped.

**Checked by.** A post-deploy check (`follow-ups.md`): sub-thread runs in `starting` for more than 10 minutes, zero before the deploy.

### 6.32 Pi's MCP extension is now a real file, and Loom's edits must be ported into it

**Upstream.** #61862 moved the extension pi loads out of the `PI_T3_MCP_EXTENSION_SOURCE` template string into `packages/provider-pi/src/server/mcpExtension.ts`. The new file is type-checked and linted, and it is embedded in the server bundle through the `__T3CODE_PI_MCP_EXTENSION__` define in `apps/server/vite.config.ts`. Its constants travel as `piMcpConfig`. #56767, #57439 and #58005 changed the same code (delegate-only guidance; alias loadouts).

**Loom.** Loom has nine edits inside the old string (`git diff $B origin/main -- packages/provider-pi/src/server/mcpExtensionSource.ts`):
- the DL-905/DL-3517 empty `before_agent_start`;
- `T3_LOOM_HIDDEN_TOOLS` and `hidden` exposure (withheld tools);
- `loom/promptSnippet` and `loom/promptGuidelines` prose;
- `post()` over `node:http`, because pi's `fetch` dispatcher cuts responses at 5 minutes.

**How they meet.** `mcpExtensionSource.ts` hunk 3 is Loom's whole old string (757 lines) against upstream's five. `mcpExtension.ts` merged with no Loom line and no marker. Resolving the three hunks alone compiles, and silently:
- returns T3's orchestration, PR-linking and browser text to every pi system prompt, rewriting the prompt cache on every `tool_search` load;
- makes withheld tools callable;
- drops Loom's tool prose;
- breaks tool calls longer than 5 minutes.

The string's `"\\n"` becomes `"\n"` in the real file.

**What Carl sees.** Nothing, if ported. Read, not run.

**Resolved by.** DL-4012; B.4 rows "`mcpExtensionSource.ts`" 1 to 3 and "port to `mcpExtension.ts`" (a) to (i). S1 pi lane.

**Checked by.**
- Gate 1 reads the port.
- After the port, `grep -c loom packages/provider-pi/src/server/mcpExtension.ts` is at least 15, and no `ORCHESTRATION_INSTRUCTIONS` remains in either file.
- S2a runs `mcpExtensionSource.loom.test.ts` (on the new loader) and the withheld-tools case.
- §9 F2 and F3 (pass 1): a child whose role withholds a tool cannot call it, and a `consult_thread` that runs past 5 minutes returns.

### 6.33 Tool calls shown while the model writes them, and Loom's stall heartbeat

**Upstream.** #58583 adds `toolcall_start`, `toolcall_delta` and `toolcall_end` branches to pi's `message_update` handling. A file write or edit then shows its row while the model is still writing it.

**Loom.** #714 (`adapter.ts` trial l.2763 to 2767, outside the markers): on every `toolcall_*` delta, it calls `loomHooks.toolCallWriting(...)` so the stall check sees activity, then `return`s.

**How they meet.** Loom's `return` runs before upstream's branches. The merge compiles, and #58583 never runs for pi. Loom's heartbeat still has a job: upstream emits a row only at a call's start and when its first field parses.

**What Carl sees.** With the edit, a pi thread shows a write or edit row as soon as the model starts it. Read, not run.

**Resolved by.** DL-4013: drop the `return` and keep the heartbeat. A companion edit at l.1568 (`phase !== "stream"`) keeps Loom's dead-call map to calls pi started. B.4 rows "edit @2763" and "edit @1568". S1 pi lane.

**Checked by.**
- Gate 1 reads.
- S2a: upstream's #58583 adapter cases fail if the `return` stays.
- §9 F4 (pass 1): a long `write` call appears while it is being written, and the thread is not flagged stalled.

### 6.34 Pi's turn tokens: upstream now sums them

**Upstream.** #55788: every pi turn's terminal update carries `turnTokenUsage`, summed over the turn's messages. It is `usageStatus: "unavailable"` with no tokens when no message reported usage.

**Loom.** `loomTokens` (3c-3) did the same sum for Loom's usage ledger. `costUsd` (DR-8) rides the terminal `tokenUsage`.

**How they meet.** `adapter.ts` hunk 3. Upstream's sum is equal or better: it marks a turn `complete` only when every message reported, and it sets `hasSubagents`. Upstream sets the field on every turn, so `UsageLedgerReactor.ts` would write an all-zero row for each pi turn with no reply.

**What Carl sees.** The same numbers on Usage and the spend views.

**Resolved by.** DL-4014 (Superseded):
- keep Loom's `costUsd` block, take upstream's `turnTokenUsage`;
- delete `loomTokens` at l.375 to 382, l.2855 to 2861 and l.4642;
- guard `apps/server/src/loom/economics/UsageLedgerReactor.ts` l.35.

S1 pi lane.

**Checked by.**
- Gate 1 reads hunk 3 and the guard.
- S2a runs `apps/server/src/loom/economics/`.

### 6.35 Pi's adapter loads lazily, and must still spawn Loom's bundled pi

**Upstream.** #50768 builds each provider's adapter and text generation on first use (`makeLazyProviderAdapter`, `packages/provider-core/src/server/lazyAdapter.ts`). Drivers moved to `…/server/driver` subpaths: `@t3tools/provider-pi/server` no longer exports `PiDriver`, and `@t3tools/provider-acp-registry/server` no longer exports `AcpRegistryDriver`.

**Loom.**
- `driver.ts` passes `config: effectiveConfig`, so the adapter spawns the bundled, patched pi (`resolveLoomPiBinaryPath`).
- `builtInDrivers.ts` is Pi-only.
- `ProviderInstanceRegistryHydration.ts` l.36 imports the dev Replay driver.

**How they meet.**
- Upstream's lazy `create` passes raw `config`. That compiles, and pi then runs from `PATH`.
- The hydration import no longer compiles.
- Loom's `LoomPiAdapterHooks` still reach the adapter: the lazy wrapper captures the whole fiber context at driver creation.
- Nothing of Loom's needs the adapter at boot. `consult.ts` still imports the adapter module eagerly, so the deferral saves Loom nothing.

**What Carl sees.** Nothing. Read, not run.

**Resolved by.** DL-4015. B.4 rows "`driver.ts`" and "`builtInDrivers.ts`", plus the unmarked edit at `ProviderInstanceRegistryHydration.ts` l.36. S1 pi lane.

**Checked by.**
- Gate 1 reads `driver.ts`.
- S3's boot.
- §9 F7 (pass 1): any pi turn spawns Loom's bundled pi; the post-deploy session reads the pi version in the provider status as 1.10.0.

### 6.36 "V2" dropped from adapter names

**Upstream.** #55591 drops `V2` from every adapter name:
- `ProviderAdapterV2*` → `ProviderAdapter*`;
- `makePiAdapterV2` → `makePiAdapter`;
- `PiAdapterV2Driver` → `PiAdapterDriver`;
- `CodexAdapterV2.ts` → `CodexAdapter.ts`; `CodexProviderCapabilitiesV2` → `CodexProviderCapabilities`, which now lives in `CodexAdapterSupport.ts`, not the renamed file;
- the fake-pi test helper `makePiAdapter` → `makeFakePiAdapter`.

**Loom.** Old names remain in Loom production files that the merge does not touch:
- `mcpApps.loom.ts` l.130, 136, 145, 225;
- `McpAppWake.loom.ts` l.46;
- comments in `loomAdapterHooks.loom.ts`;
- the conflicted `ProviderSessionManager.ts` l.289;
- `fileChangeViewFixtures.tsx` (web);
- the S2a-owned `seedWorkstream.ts` and `loomOrchestratorLayer.ts`.

Several of these use namespace-qualified names (`ProviderAdapter.ProviderAdapterV2…`), which an import scan cannot see.

**How they meet.** Compile errors. Nothing silent.

**What Carl sees.** Nothing.

**Resolved by.** DL-4016, Rule E. Production files: S1 pi lane (`fileChangeViewFixtures.tsx`: S1 web lane). Tests and test kits: S2a. Name table: Appendix D.

**Checked by.** `git grep -n -E 'ProviderAdapterV2|makePiAdapterV2|PiAdapterV2Driver|CodexAdapterV2|ClaudeAdapterV2' -- apps packages` is empty after S2a.

### 6.37 Prompt suggestions now run for pi, on by default

**Upstream.** #55495, #61215: after each human-typed turn, the server runs a throwaway copy of the session to predict the next message.

**Loom.** The copy lacks Loom's launch fields, so it cannot reuse the prompt cache.

**How they meet.** No merge conflict. The costs are in "Suggest next prompt" (the §8.1 row and `suggest.md`).

**What Carl sees.** A grey predicted message in root pi threads after his turns; about $530 a week of quota. Read, not run.

**Resolved by.** DL-4048; Carl's ruling.

**Checked by.** §9 F8 (pass 1): no ghost text after a turn, if he switched it off.

### 6.38 Usage limits and auto-resume: nothing doubles

**Upstream.**
- #33737 retries its own refused continuations, with a backoff.
- #57820 reads hubs at most every 5 minutes in the background.
- #55738 follows a profile change at once.
- #56301 restructures `resolveUsageLimitsAfterProbe`.
- #54605 was reverted by #55810: net nothing.
- #13920 adds a read-only `t3 usage` CLI.

**Loom.** The reroute sweep (`apps/server/src/loom/economics/RerouteSweep.ts`); the usage poller every 5 minutes; `keepOnSilentProbe`; the per-account carry in `cliproxyApi.ts`; the ungated refresh loop.

**How they meet.** Upstream's auto-resume never arms on the cockpit: all 73 usage-limit failures in 30 days had no reset time, and there were 0 upstream continuations. When both could act, the first resume to land removes the thread from the other's candidates.

**What Carl sees.** Nothing changes.

**Resolved by.** B.4 rows for `usageLimits.ts`, `managedProvider.ts` and `UsageLimitSources.ts`. This converges on #57820 and #55738 where nothing he sees changes, and keeps `keepOnSilentProbe`, the carry and the ungated loop, each with a job named in the rows. S1 pi lane.

**Checked by.**
- Gate 1 reads `usageLimits.ts` hunk 2 and `UsageLimitSources.ts` hunks 3 and 4.
- A check after the deploy: the usage pill keeps its reading across a provider probe.

### 6.39 Claude Opus 5.6 and Sonnet 5.6

**Upstream.** #62362 (`4c102a8ba20`) adds `opus-5-6` and `sonnet-5-6` to the Claude driver's catalogue in `apps/server/src/provider/model-manifest.json` (`currentModels.claudeAgent`, its "chat" default). It also moves `DEFAULT_MODEL_BY_PROVIDER[claudeAgent]` from `claude-opus-5-5` to `claude-opus-5-6` (`packages/contracts/src/model.ts` l.162). Both merge silently.

**Loom.** Loom registers only the pi driver (`apps/server/src/provider/builtInDrivers.ts`, `[PiDriver]`). Pi's default is Loom's own `PI_DEFAULT_MODEL = "cliproxy/claude-opus-5-5"` (`model.ts` l.151, `// loom:`). Loom's model tiers and role presets live in Loom's role files and `~/.pi/agent`, and the monthly platform update rolls them; none changes in this pull.

**How they meet.** They don't. Pi's picker lists pi's own catalogue, not upstream's manifest. The cockpit's pi status cache (`~/.t3/cockpit/caches/pi.json`) already lists `anthropic/claude-opus-5-6` and `anthropic/claude-sonnet-5-6` from pi itself. `PI_ANTHROPIC_FAST_MODE_MODELS` does not include Opus 5.6.

**What Carl sees.** No change to pi's model picker or default. Read, not run.

**Resolved by.** Nothing to do. The missing Fast tier for Opus 5.6 is a follow-up for the monthly rollover.

**Checked by.** §9 L2 (pass 2): a new pi thread opens on `cliproxy/claude-opus-5-5`.

### 6.40 Usage this week beside Loom's subscription meter

**Upstream.**
- #54605's per-account quota view landed on 13 Dec and was reverted by #55810 the next day: the same 38 files, so net nothing.
- #13920 adds a read-only CLI, `t3 usage limits|tokens|cost`, which reads the running server over its RPC.
- #57820 reads cliproxy hubs at most every 5 minutes in the background.
- #55738 restarts the refresh wait as soon as the background profile changes.

**Loom.**
- The subscription meter: `SubscriptionUsagePoller.ts`, which polls every 5 minutes.
- The `subscription_usage` tool, backed by `SubscriptionUsageHistory.ts` (migration 1073): weekly windows recorded over time and compared with earlier weeks.
- `loom_off_turn_usage` (migration 1076): model calls outside turns.
- In `UsageLimitSources.ts`: an ungated refresh loop, a per-account last-good reading in `cliproxyApi.ts` (30-minute bound plus the hub's traffic headers), and `keepOnSilentProbe` in `usageLimits.ts`.

**How they meet.**
- `UsageLimitSources.ts` hunks 3 and 4 converge on #57820 and #55738, which match Loom's own 5-minute cadence.
- Loom's three jobs are kept: the unattended cockpit needs the ungated loop, the carry is bounded and has a traffic fallback, and pi's probe reports no limits (so `keepOnSilentProbe` must keep the poller's reading).
- Migrations 1073 and 1076 are untouched.
- The CLI does not replace the tool's history.
- Open PR #717 touches only `SubscriptionUsagePoller.ts` and its test, so it merges cleanly.

**What Carl sees.** The Usage page and the meter look as they do today. A `t3 usage` command exists on the host. Read, not run.

**Resolved by.** B.4 rows for `UsageLimitSources.ts`, `usageLimits.ts` and `managedProvider.ts`; S1 pi lane. Auto-resume is covered in "Usage limits and auto-resume: nothing doubles".

**Checked by.**
- Gate 1 reads `UsageLimitSources.ts` hunks 3 and 4.
- S2a runs `UsageLimitSources.test.ts` and `cliproxyApi.test.ts`.
- A check after the deploy: `subscription_usage` still reports this week against earlier weeks.

### 6.41 Three Home Screen widget tools, withheld by one line in `families.ts`

**Upstream.** #56206, #56238, #56597 add `t3_widget_set`, `t3_widget_list`, `t3_widget_delete` in a new toolkit, `apps/server/src/mcp/toolkits/homeWidgets/tools.ts`: agents create widgets for the user's phone Home Screen (text, gauges, checklists, counters, buttons that open an https link, send a fixed prompt to the thread that set it, or run a scheduled task). `McpHttpServer.ts` registers the toolkit only when the server starts with `T3CODE_FEATURE_FLAGS=home_widgets` (trial l.1657 to 1663; `packages/shared/src/FeatureFlags.ts` l.18, default off). Migration 148 adds the `home_widgets` table; 149 adds no table (it marks old `t3_widget_set` items for inline output; 0 rows on the cockpit). Only upstream's unreleased `apps/mobile-nitro` can place a widget.

**Loom.** `UPSTREAM_WITHHELD_TOOLS` (trial `families.ts` l.151 to 172) names toolkits; pi registers a tool `hidden` only when its name is on that list, else `deferred` behind `tool_search`. A new toolkit is therefore exposed, not withheld by construction. The widget handlers check no capability, so Loom's `["workstream", "pull-requests"]` set does not stop them.

**How they meet.** With no edit, the cockpit hides the tools only because the flag is off (its unit, env file and live server carry no `T3CODE_FEATURE_FLAGS`), and `families.test.ts`'s partition test fails, because it imports every `toolkits/*/tools.ts`.

**What Carl sees.** Nothing, either way, on the cockpit. Exposed with the flag on, each call would leave a "Home Screen widgets aren't supported" card on web and on Loom's phone app (`apps/mobile`); nothing reaches his Home Screen. Read, not run.

**Resolved by.** DL-4011 (under DL-2511): S1 core lane adds `HomeWidgetToolkit` to `UPSTREAM_WITHHELD_TOOLS`; S2a adds it to `families.test.ts`'s hand list if #727 has not landed. Three §8.1 rows recommend withhold.

**Checked by.** Gate 1 reads the `families.ts` line; S2a runs `families.test.ts`; §9 F2 (pass 1) reads `T3_LOOM_HIDDEN_TOOLS` in a pi thread (75 names, the three widget tools among them).

### 6.42 What a pi agent reads after the merge

**Upstream.** #61862 moved pi's MCP extension from a template string in `mcpExtensionSource.ts` into a new file, `packages/provider-pi/src/server/mcpExtension.ts`, which merged with no Loom line. Its `before_agent_start` (l.841 to 862) adds orchestration or the new delegate-only text (#56767), PR-linking and browser text, and returns a system prompt. #60353 passes the whole `session` to `restartSteerPrompt`. Tool text a Loom agent reads changes only in `schedule_task` (new description, `sendMode`), `list_scheduled_tasks`, `delete_scheduled_task`, `write_pull_request_guides` and `read_pull_request_guide`; everything else upstream re-described is in withheld toolkits.

**Loom.** Loom's whole extension delta sits on Loom's side of `mcpExtensionSource.ts` `c@177` (757 lines against 5): withheld tools hidden, Loom's per-tool prose (`loom/promptSnippet`), DL-905's empty system-prompt hook, `post()` over `node:http`. The capability set (`ProviderSessionManager.ts` l.886 to 889) and every Loom-only tool file merged intact.

**How they meet.** Keeping upstream's side of `c@177` compiles. Pi agents would then find 72 withheld tools through `tool_search`, read upstream's orchestration and PR-linking text in every system prompt, lose Loom's tool prose, rewrite the prompt cache on each tool load, and fail on tool calls longer than five minutes. Dropping both Loom sender-note lines also compiles and adds upstream's note beside Loom's label.

**What Carl sees.** With the port done, no change to any pi thread's tools or prompt. Read, not run.

**Resolved by.** DL-4012, S1 pi lane (B.4 rows; `T3_LOOM_HIDDEN_TOOLS_ENV` stays exported from `mcpExtensionSource.ts`); DL-4025, S1 core lane (B.3 rows). Changed tool text taken as written.

**Checked by.** Gate 1 greps the merged `mcpExtension.ts` (`loomHiddenTools` at least 3 times, `loom/promptSnippet` present, no instruction constant used in a `before_agent_start` handler) and reads `restartSteerPrompt.ts` l.71; §9 F1 and F2 (pass 1): the child's prompt has no orchestration text, and `tool_search` for "home screen widget" and "delegate task" in a pi thread finds nothing.

### 6.43 MCP servers in Settings → Tools, and the unshipped pi build (#720)

**Upstream.** #61475 adds Settings → Tools to both phone apps, shown only when an environment has servers, a turned-off agent server or the gateway on (`hasToolsSettings`, `packages/client-runtime/src/toolsSettings.ts` l.45 to 53), as on web. #61213 adds Labs → MCP gateway (off) to the phone. Pi is still unsupported (`docs/user/tools.md` l.109).

**Loom.** Branch `t3/pi-use-settings-mcp-servers` (`49f800a6c9b`; DL-3811, in discussion) touches 16 files; this pull changes one, `docs/user/tools.md`. `mcpInjection.ts`, `McpProviderSessionTools` and `ResolvedMcpServer` are unchanged.

**How they meet.** No merge work. A rebase after the pull reruns `PiMcpApps.contract.test.ts`, since pi's extension now loads from `mcpExtension.ts`.

**What Carl sees.** Nothing new on the cockpit (no servers, gateway off). Read, not run.

**Resolved by.** No edit; DL-3811 stays with the build's thread.

**Checked by.** Nothing in this pull.

### 6.44 Home Screen widgets made by agents

**Upstream.** Agents save phone Home Screen widgets with `t3_widget_set`, `t3_widget_list`, `t3_widget_delete` (#56206, #56238, #56597); migrations 148 (`home_widgets` table) and 149 (a backfill matching no cockpit row). The toolkit is served only with `T3CODE_FEATURE_FLAGS=home_widgets` (`McpHttpServer.ts` `$U` l.1656). Placing a widget, its Settings page and its Add to Home Screen card are `apps/mobile-nitro` only, with a native build. Buttons open a URL, or bring the app forward to send a prompt or run a scheduled task.

**Loom.** Nothing; `apps/mobile` shows only "Home Screen widgets aren't supported in this app". The cockpit sets no feature flag.

**How they meet.** `families.test.ts` enumerates every `toolkits/*/tools.ts`, so the new toolkit fails it until listed.

**What Carl sees.** Nothing, on any client (read, not run).

**Resolved by.** DL-4011: `HomeWidgetToolkit` joins `UPSTREAM_WITHHELD_TOOLS`. S1 core lane; the test's hand-written list is S2a's.

**Checked by.** S2a's `families.test.ts`; §9 F2 (pass 1).


---

**Links, sign-in, updates and what leaves the machine**

### 6.45 Agent feedback defaults to "When I ask"; pi still cannot send it

**Upstream.** #59791 moved agent feedback from Labs to Settings → Maintenance with `on-request` as the default (was `off`); #59831 reverted it; #59839 restored it. With "When I ask", the server advertises `t3_feedback`, and Claude and Codex get the sentence "Use `t3_feedback` only when the user asks you to send T3 feedback." through `buildRuntimeInstructions`.

**Loom.** `FeedbackToolkit` is in `UPSTREAM_WITHHELD_TOOLS` (trial `families.ts` l.161 to 163, DL-2416, untouched), so pi registers `t3_feedback` hidden. Pi never calls `buildRuntimeInstructions`.

**How they meet.** No trap. The cockpit's `settings.json` has no `agentFeedback` key, so it reads "When I ask" after the deploy.

**What Carl sees.** Settings → Maintenance → Agent feedback: When I ask. No pi agent can file a report; one leaves the machine only from a Claude, Codex or outside MCP agent he asks, through an approval card. Read, not run.

**Resolved by.** Taken as shipped; DL-2416 stands.

**Checked by.** §9 D9 (pass 1) reads the Maintenance page.

### 6.46 Machine-load warnings and "Move" on the cockpit

**Upstream.** #46872 adds a Move button to the machine-load warning (web and phone). The server only adds `handoffBlocked` to thread shells; "overloaded" is the existing monitor (`apps/server/src/resourceTelemetry/HostResources.ts`), which on Linux warns only at severe levels: memory `full` stalls ≥10% with under 10% of memory free, CPU `some` stalls ≥60% with CPUs under 10% idle, I/O `full` ≥30%, disk free under the smaller of 5 GiB and 5%.

**Loom.** Nothing of Loom's in these files.

**What Carl sees.** Read on the cockpit with about twenty agents running: CPU 8.7%, 47 of 62 GB free, I/O 0.3%, 223 GB disk free, so no warning. The button also needs an idle thread, which the agents it would name are not.

**Resolved by.** Nothing to merge. **Checked by.** Nothing.

### 6.47 Nothing updates the server or pi by itself

**Upstream.** #55829 stages the newest server hourly under a launcher; #55152 adds per-environment automatic provider CLI updates; the launcher protocol stays 4 with two optional additions (`migrating`, `waitsForMigrations`).

**Loom.** The cockpit's server is launcher-managed (capability `boot-service`), so the hourly loop runs. Its version is `100.<date>.<n>`.

**How they meet.**
- The hourly loop sends one unauthenticated GitHub request an hour, finds no upstream version above `100.*`, and downloads nothing; any download would go to the dead `T3CODE_RELEASE_BASE_URL`.
- Its runtime prune looks only in `runtime/versions/`, whose entries are all links into Loom's releases, and it skips links.
- Provider auto-update defaults off.
- The runner ignores `migrating`, keeping its fixed 240 s.

**What Carl sees.** One new switch, off (Settings → Providers → Advanced). Read, not run.

**Resolved by.** DL-4050.

**Checked by.** Post-deploy (§9 E2): two hours of `journalctl --user -u loom-cockpit` show no "Server update ready to install".

### 6.48 Updates: the hourly release check and the provider auto-update switch

**Upstream.** #55829: a launcher-managed server (capability `boot-service`, not dev, non-preview channel) asks GitHub's release index for upstream's newest version one minute after boot and hourly, and stages it if newer (`apps/server/src/cloud/selfUpdate.ts` l.311 to 356; `apps/server/src/cli/update.ts` `resolveNewestVersion`). #55152: per-environment **Automatically update provider CLIs**, Settings → Providers → Advanced, setting `autoUpdateProviders`, default off. #55742's startup progress for long database upgrades needs `window.desktopBridge`: desktop only.

**Loom.** `LoomDeploy.ts` l.182 consumes upstream's `ServerSelfUpdate`, so the loop runs on the cockpit. Releases are stamped `100.<UTC date>.<n>` (`deploy/README.md` l.72). Pi is bundled in the release (`bundledPi.loom.ts`).

**How they meet.** No upstream `0.x` version compares above `100.*` (`compareExactServiceVersions`), so nothing is ever staged; a download would also go to the unit's dead `T3CODE_RELEASE_BASE_URL` (`deploy.md` item 8). The request is unauthenticated (no GitHub token in the service environment). The auto-update switch cannot update the bundled pi (`canUpdate: false`; S0's evidence: `.artifacts/pull20-measure/findings/providers.md`).

**What Carl sees.** One new switch, off. No update banner, pill or prompt on web or phone. Read, not run.

**Resolved by.** DL-4050 (left as shipped; amends pull 19's "nothing new leaves the machine"). No Loom edit.

**Checked by.** A check after the deploy of the journal (§9 E2, post-deploy).

### 6.49 "Move" in the machine-load warning (#46872)

**Upstream.** A **Move** button on an agent row in the existing machine-load warning (`apps/web/src/components/sidebar/SidebarHostPressureWarning.tsx` l.245 to 285; phone `HostPressurePill.tsx`). It shows only when a linked machine can take moves (`canMoveThreadsAtom`, `apps/web/src/state/threadHandoff.ts` l.14 to 20), the server reports blockers (`threadHandoffBlocked`), and the thread is idle: no run preparing, queued, starting, running or waiting, no pending subagent (`threadCanMoveNow`, `packages/client-runtime/src/state/peerLinks.ts`). It opens the existing "Continue on another machine" dialog; nothing moves until that is confirmed. On Linux the warning shows only at severe levels (S0's evidence, `.artifacts/pull20-measure/findings/platform.md`: memory `full` PSI ≥10% with under 10% available, CPU `some` ≥60% with CPUs under 10% idle, I/O `full` ≥30%, disk under min(5 GiB, 5%)).

**Loom.** No delta in these files. Nothing refuses a move for a workstream thread (`apps/server/src/peer/handoff/ThreadHandoff.ts` has no Loom line; the thread menu's "Continue on another machine…" has no Loom condition).

**How they meet.** An idle Loom child can be moved away from its root's machine and worktree, as the thread menu already allows. Not new; a second way in.

**What Carl sees.** Nothing until the cockpit is severely overloaded (today CPU `some` avg60 13%, 47 of 62 GB free, 223 GB free on `/`); then Move beside idle threads. The warning can be dismissed until it clears, for an hour or until tomorrow; there is no switch to turn it off. Read, not run.

**Resolved by.** Taken as shipped; a follow-up on refusing moves of workstream children.

**Checked by.** Code read only; S4 must not press Move.

### 6.50 What leaves the machine: guest sharing, secrets, broadcast mode, TanStack Source

**Upstream.** Guest sharing is not new (`guestSharingEnabled` existed before the pull); migration 152 is only an index for an existing lookup (#58310). #60929 adds `/secret` to the composer; #57906 detects pasted API keys (on whenever the server advertises `pastedSecretFiles`, no settings switch, `Ctrl+Shift+V` pastes plain). #57681 Broadcast mode: Labs, off, masks emails, IPs and keys on screen only. #61647 T3 Connect join requests: the switch shows in Electron only. #55968 registers TanStack Source always.

**Loom.** None of these files carries a Loom line.

**How they meet.** A secured key is written to `<T3 home>/userdata/secrets/files/<32 hex>` (0700 directory, 0600 file, about 24 hours: `apps/server/src/secrets/SecretRequests.ts` l.37, l.334 to 345). The message carries only the name and that path (`packages/client-runtime/src/secretRequest.ts` l.518 to 519), so the value never reaches a pi session file or a Loom brief; the path can, and any agent on the cockpit can read the file until it expires. TanStack Source runs `src auth status` only if `src` is on PATH (not on the cockpit) and calls its API only with a token.

**What Carl sees.** Carl already has guest sharing on (0 threads shared). A pasted key becomes a chip with Secure key. `/secret` in the menu. Broadcast mode in Labs, off. The cockpit is not cloud-linked, so nothing reaches a relay. Only new outbound traffic: DL-4050's hourly GitHub request. Read, not run.

**Resolved by.** Taken as shipped; DL-4050 amends "nothing new leaves the machine".

**Checked by.** §9 B7 (pass 2, a pasted key and Secure key) and B6 (pass 2, `/secret` in the menu).


---

**Shared packages**

### 6.51 The client's shell state moved to a new file without Loom's lines

**Upstream.** #57524 ("client state as keyed Effect services") moved the whole body of `packages/client-runtime/src/state/shell.ts` into a new `state/environmentShells.ts` and left `shell.ts` as summary atoms and re-exports. Every name a Loom file imports from `@t3tools/client-runtime/state/shell` is still exported.

**Loom.** Four changes in the old body, 19 `loom` lines: three contract guards and three Loom store imports; the `snapshot.goals` clause in the skip-persist check (DL-3230); 20 lines at the head of the stream-item loop routing live-consult items, cache rows and goal items to Loom's stores; `loom: true` as the first key of `omission`, which asks the server for goals.

**How they meet.** B.9's `shell.ts` hunk 2 is 1,320 Loom lines against 3; upstream's side is right. Git added `environmentShells.ts` clean with none of Loom's lines. Without `loom: true` and the `goals` clause it still compiles: every goal tree comes up empty and a goal-only edit never reaches the saved thread list. Only the missing item routing fails the type pass.

**What Carl sees.** Nothing different if the edits land. If they are missed: no goals in the sidebar or task panel, no live consults, no Loom cache rows, on web and phone (read, not run).

**Resolved by.** DL-4021: upstream's side of both `shell.ts` hunks, then five edits to `environmentShells.ts` at trial l.9, l.39, l.339, l.607 and l.1183 (B.9 "Unmarked files S1 must edit"), plus `loom: true` in the story kit's `SHELL_WIRE_FLAGS` (`testkit/story/Shell.ts` l.81). S1 platform lane.

**Checked by.** Gate 1 reads B.9's `shell.ts` row (`grep -ci loom` gives 0 in `shell.ts`, 19 in `environmentShells.ts`); S2b runs `stories/ShellSync.story.ts`; §9 K1 (pass 1) edits a goal and reloads, and the phone list's goal line checks the phone.

### 6.52 The contracts are backward compatible both ways

**Upstream.** Six new RPC methods (Home Screen widgets, pasted secrets, PR artifacts, publish host) and a dozen optional fields (`handoffBlocked`, thread group `icon`, `mediaSizes`, `linkedSender` on a new thread's first message, `historyGapCursor`, `knownConfigDigest`). Nothing removed, renamed or made required; `ORCHESTRATION_PROTOCOL_VERSION` stays 2.

**Loom.** `openQuestions`, `workstream` and snapshot `goals` are intact in the contracts and the wire policy. Two hunks are unions: `orchestrationV2.ts` (Loom's `loom` on `initialMessage`, then upstream's `linkedSender`) and `settings.ts` (Loom's patch spread, then upstream's Codex approval keys).

**How they meet.** Dropping either Loom line strips Loom data at decode without a guaranteed type error. Loom's required `ServerConfig.remoteEditorSshHost` is missing from upstream's new fixtures (`testkit/FakeHost.ts`, `apps/server/src/cli/usage.test.ts`).

**What Carl sees.** Pull 19's phone build and an unrefreshed browser tab keep working against the new server; the Slack bridge's 21 imported names all still exist and it picks up the new contracts on deploy (read, not run).

**Resolved by.** B.9's two contract rows (S1 platform lane); `FakeHost.ts` l.428 (S1 platform lane); `usage.test.ts` l.109 (S2a).

**Checked by.** Gate 1 reads both contract rows; S2b's story run (a burst of "Missing key remoteEditorSshHost" means `FakeHost.ts` was missed).

### 6.53 Relative times moved into the shared client package

**Upstream.** #61429 moved relative-time labels into `packages/client-runtime/src/relativeTime.ts` (`@t3tools/client-runtime/relative-time`), not `packages/shared`. `formatRelativeTimeLabel` now takes `(iso, resolve, nowMs?)` with `resolve` required; the compact label reads "now" instead of "<1m"; sentence helpers such as `askedAgo` are new.

**Loom.** Four Loom-only web files import `formatRelativeTimeLabel` from `apps/web/src/timestampFormat`; three phone files import `relativeTime` from `apps/mobile/src/lib/time`; `PendingUserInputCard.tsx`'s Loom "Asked … ago" compares against `"<1m"`.

**How they meet.** Each import breaks the type pass. A naive phone re-point would show "Asked now ago".

**What Carl sees.** Recent rows on the phone read "now" for under a minute; the question card reads "asked just now" or "asked 5m ago" in upstream's wording (read, not run).

**Resolved by.** DL-4027: web files pass a `useMessages()` resolver, as B.8's LI-2 writes it (S1 web lane); phone files take `formatCompactRelativeTime` and the card takes upstream's `askedAgo` (S1 platform lane, B.10).

**Checked by.** `vp run check apps/web apps/mobile` in S2b; §9 D8 (pass 1, "Archived N ago") and §9 phone check 10 (a pending question's age line).


---

**Web: workstreams, sidebar, settings**

### 6.54 Sidebar search: recent searches meet Loom's archived-root and sub-thread results

**Upstream.** #58774 shows recent searches under the empty, focused sidebar search box and reworks its keyboard code: `searchResultKeys` (recent searches, else result keys), `highlightSearchResult(index, keyboard)`, `showRecentSearches`, `showThreadList`, `changeThreadSearch`. #34655 adds a keyboard focus ring.

**Loom.** Search lists three row kinds in one order, `threadSearchRows` (listed threads, roots with no shell, sub-thread rows; #626 to #628), with its own `threadSearchResultKeys`, `setActiveSearchResultIndex` and `moveSearchHighlight` (trial `Sidebar.tsx` @1682 to @1720, @4103 to @4150).

**How they meet.** Eight of the file's ten hunks. Upstream's keys are built from `threadSearchResults`, which Loom deleted; taking Loom's side alone compiles and breaks Enter on a recent search.

**What Carl sees.** Recent searches when the box is focused and empty; archived roots and sub-thread results keep arrow keys and Enter; results stay open after opening one (read, not run).

**Resolved by.** DL-4036: B.8 Sidebar hunks 2 to 6, 9, 10 and edits SB-1, SB-2. S1 web lane.

**Checked by.** Gate 1 reads hunks 2, 3, 6; S2b runs `Sidebar.search.browser.test.tsx`; §9 D6 (pass 1) and D10 (pass 2).

### 6.55 Row status: Loom's flags inside upstream's shared status helper

**Upstream.** The row's status chain moved into `resolveSidebarThreadStatus` and `ThreadTopStatusLabel` (`SidebarThreadRow.tsx`), shared with the new Ctrl+Tab switcher (#36480, `recentThreads/RecentThreadSwitcher.tsx` l.366, l.412); filled status icons and a blue Woke whose dismiss moved to the snooze menu (#55647); a new "Needs you" status (#55660).

**Loom.** The attention override (`rowAttentionOf`, `loomTopStatus` in `Sidebar.logic.loom.ts`), no recede for a flagged row, "Waiting, never Done" while sub-threads are unfinished, the question's wait age (trial row hunks @740, @1149, @1734).

**How they meet.** Taking upstream's side compiles and drops all four. Taking Loom's side resurrects the deleted Woke button.

**What Carl sees.** Loom's flags ("Needs you", "Accept?", "Error", "Yielded", "Brief needed") get upstream's filled icons, same words and amber; Ctrl+Tab shows them too; Offline still outranks a flag; the question's wait age stays beside "Input" (read, not run).

**Resolved by.** DL-4035: B.8 row hunks 2 to 4 and edits SR-1 (`loomTopStatus` icons, all five reasons), SR-2 (override inside `resolveSidebarThreadStatus`, after the connection check), SR-3 (`pendingSince` on `ThreadTopStatusLabel`). S1 web lane; the phone's matching icons are B.10's, S1 platform lane.

**Checked by.** Gate 1 reads row hunks 2 to 4 and SR-1 to SR-3; §9 D4 and D5 (pass 1) and D11 (pass 2).

### 6.56 Goal menu, copied links and Move to project after upstream's menu changes

**Upstream.** #58526 passes a fourth `{ minWidth: 176 }` argument to the sidebar menu; the global `m` resolver is retired for `messages`; #59996 refuses to move a side chat out of its project (`threadCanChangeProject`, `canLeaveProject`).

**Loom.** Goal ▸ first through `showWithLoomGoalMenu` (`apps/web/src/loom/sidebarGoalActions.ts`); copied links on Loom's own address (DL-3520); a workstream root cannot move project (DL-3521, `canMoveThreadWorkspace`, `workstreamRoot`).

**How they meet.** Each upstream side compiles and silently drops the Loom behaviour: no Goal ▸ (Sidebar hunk 7), hosted-app links (hunk 8), a root draggable to another project (`state/threadWorkspace.ts` @92). The header menu's inline copy of the refusal retires because it now calls the shared helper.

**What Carl sees.** Nothing changes for workstreams; side chats also lose "Move to project" and "Continue without project"; the menu is a little wider (read, not run).

**Resolved by.** B.8 Sidebar hunks 7, 8, threadWorkspace hunk, ThreadWorkspaceDialog hunk 3, useThreadActionMenu hunk 2, edit SB-3 (the wrapper forwards the fourth argument). S1 web lane.

**Checked by.** Gate 1 reads all of them; §9 D1 to D3 (pass 1) and D13 (pass 2).

### 6.57 Side threads in the project order

**Upstream.** #55593 then #57149 moved project sorting from `Sidebar.logic.ts` into `apps/web/src/hooks/useSidebarProjectGroups.ts`, ranking each project by its threads' latest user message.

**Loom.** `sortSidebarV2ProjectGroups` left side threads (document queries, hand-off drafters) out (R139). On the cockpit all 141 side threads share their host's project; 22 are live.

**How they meet.** B.8's `o@1487` has upstream's side empty; dropping it compiles.

**What Carl sees.** With the rule gone, asking a document query or starting a hand-off would move its project up the list even when its own threads are older. With the re-home, nothing changes (read, not run).

**Resolved by.** DL-4037: take the empty side, re-home as edit SL-2 (one marked line at `useSidebarProjectGroups.ts` l.77) and SL-1. S1 web lane.

**Checked by.** Gate 1 reads SL-2; §9 D14 (pass 2).

### 6.58 Waiting on you versus background work, and Loom's flags

**Upstream.** A new row status `action` ("Needs you", indigo, filled user-alert icon) splits off "Input" when the only thing the agent awaits is a background task marked `needsUserAction` (#55660; `packages/client-runtime/src/state/threadStatus.ts` `waitsOnlyOnUserAction`). Background work (sub-agents, commands, monitors, watched pull requests) lists under the status line and expands inline (#57935, #55901; `BackgroundWorkDetails.tsx`, `WatchedPullRequests.tsx`), with a separate "Waiting on you" banner. Every status takes a filled icon and Woke turns blue (#55647). The row status is now one function, `resolveSidebarThreadStatus`, shared with the new Ctrl+Tab switcher (#36480).

**Loom.** Flags `needs_guidance` ("Needs you"), `awaiting_acceptance` ("Accept?"), `error`, `awaiting_orchestrator` ("Yielded") outrank the run state in `loomTopStatus` (`apps/web/src/components/Sidebar.logic.loom.ts`), amber with no icon (`icon: null`); phone entries in `STATUS_LABEL_BY_STATUS` (trial `thread-list-items.tsx` l.271 to 298). Flagged threads stay in the inbox (trial `Sidebar.tsx` l.788, l.828). A held child shows only as the root's amber `· N!` pill.

**How they meet.** By name only. Upstream's `action` needs pending background tasks, which only the Claude adapter or the withheld `t3_background_wait` produce; every cockpit thread since 1 December is pi. Loom children are not background work and never reach `pendingBackgroundTasks`. The trap: leaving Loom's override inline in the row makes Ctrl+Tab show a flagged thread's run state instead of its flag.

**What Carl sees.** Filled icons on every status, a blue Woke whose dismiss moved to the snooze menu, PR watches listed under the status line; Loom's flags keep their words and amber and gain upstream's icons; Ctrl+Tab shows them too (read, not run). A root whose sub-thread waits on him still reads grey "Waiting" beside the amber pill (unchanged; a follow-up).

**Resolved by.** DL-4035: SR-2 puts the override inside `resolveSidebarThreadStatus` after the connection check (R74); SR-1 gives `loomTopStatus` upstream icons for all five reasons, retiring `icon: null` (B.8 row hunk 2 @740 takes upstream). S1 web lane. The phone's four Loom entries take the matching filled glyphs: S1 platform lane.

**Checked by.** Gate 1 reads SR-1, SR-2 and B.8 hunks @740, @1149; §9 D4 (pass 1), D11 and H2 (pass 2).

### 6.59 Thread groups and row arrangement

**Upstream.** Groups get an icon, colour and an optional tint (#51385, phone #58658); the phone can pin, settle, snooze and wake a whole group (#61472; the web already could). #45791 lets `t3_theme_set` set row *layout* (which items sit on which line), not row order. The sidebar filters projects and threads by environment (#25069).

**Loom.** No Loom line in the group code. Loom children carry lineage `subagent` and never join a group. `ThemeToolkit` is withheld (`families.ts` l.164, pull 16 §8.1).

**How they meet.** Not at all while groups are off: `threadGroupsEnabled` still defaults to `false` (`packages/contracts/src/settings.ts` `$U` l.1618), no thread on the cockpit has a group. A group action on a root is the bulk thread action on the root alone. Loom's hand-off rows to another machine are not hidden by the environment filter (read, not run).

**What Carl sees.** Settings → Labs gains "Group color background" beside Thread groups, both off. An "All environments" filter in the Projects menu once a second environment is connected (read, not run).

**Resolved by.** DL-3526 (groups taken as shipped, off), restated; nothing to edit.

**Checked by.** §9 D9 (pass 1): Labs shows Thread groups and Group color background, both off.

### 6.60 A switch to quiet finished turns sits beside Loom's quiet children

**Upstream:** #61466 adds "Only when a thread needs you" to Settings → General notifications (`notificationsOnlyWhenNeeded`, off). When it is on, sounds and system notifications for finished turns are skipped.

**Loom:** `ThreadNotificationCoordinator.tsx` never alerts for a workstream child's completion (3d-3) and puts the waiting question's header in input alerts (S4). Both are present in the trial at l.188, l.218, l.243 and l.285, and upstream's check sits at l.197 to 202. The file merged silently.

**How they meet:** They compose. With the switch off, alerts are as today. With it on, roots stay quiet too when they finish.

**What Carl sees:** one new switch, off (read, not run).

**Resolved by:** nothing to do. Keep both; a Loom-only file would not remove the carry.

**Checked by:** a Gate 2c read of `ThreadNotificationCoordinator.tsx`; §9 L3 (pass 2).


---

**Web: chat, panels, voice**

### 6.61 The `!` thread menu after upstream moved the composer's trigger detector

**Upstream.** #57744 (a `perf` commit) moved `detectComposerTrigger`, `ComposerTrigger` and `ComposerTriggerKind` into `packages/shared/src/composerTrigger.ts`, made the per-kind helpers private, and re-exports the three from `apps/web/src/composer-logic.ts`. Both mobile apps read shared's `ComposerTriggerKind`. #60929 adds `/secret` and #56335 `/fork` to `ComposerSlashCommand`.

**Loom.** DL-750's `!` trigger: a `thread` kind whose query spans spaces back to a word-starting `!`. Readers: `ComposerCommandMenu.tsx` l.444, `ChatComposer.tsx` l.2869, `useComposerMenuItems.ts` l.149, l.239.

**How they meet.** `composer-logic.ts` hunks @27, @130, @270. Pull 19's splice needs helpers that are now private. Taking upstream's re-export fails only at `ComposerCommandMenu.tsx` l.444; deleting that line to compile removes the menu without another error.

**What Carl sees.** Nothing changes (read, not run).

**Resolved by.** DL-4028: a web-only wrapper in `composer-logic.ts` over shared's detector that runs Loom's scan-back only when shared finds nothing and the word does not start with `@`, `/` or a currency sign; an early exit when the line has no `!` keeps #57744's speedup. `thread` stays out of shared, so the phone apps are untouched. B.6 `composer-logic.ts` rows; S1 web lane. Checked against upstream's detector on 13 inputs (same results as Loom's current detector).

**Checked by.** Gate 1 reads all three hunks; S2b runs `apps/web/src/composer-logic.test.ts`; §9 B2 (pass 1) types `!Fix`, `see !Fix @a.ts:12`, `!Fix $5`.

### 6.62 Thread mentions and the preview-annotation gate after upstream's narrow subscriptions

**Upstream.** #57098 and #61893 (perf) make a thread link read a two-field summary (`useThreadLinkShellSummary`: title and project) instead of the whole shell. #57049 (perf) removed `ChatView`'s subscription to preview state.

**Loom.** `ThreadMention` (`apps/web/src/loom/ThreadMention.tsx`) is handed the whole shell by `MarkdownThreadLink.tsx` (trial l.172 to 184); DL-1818 reads a decoded id with `useThreadShell` (l.90 to 98). Loom's "no automatic panel opens over a preview being annotated" (#398) reads the active preview tab in `ChatView.tsx` @1421.

**How they meet.** Loom's lines no longer compile. Re-adding the old subscriptions compiles and quietly undoes upstream's perf work on every thread link and on `ChatView`.

**What Carl sees.** Nothing changes (read, not run).

**Resolved by.** DL-4029: `ThreadMention` takes a ref and reads status, project and role through derived atoms (it already did for two of them); `MarkdownThreadLink.tsx` keeps upstream's summaries; `usePreviewSurfaceAnnotating(threadRef, surface)` selects the active tab id itself. B.6 hunks `MarkdownThreadLink.tsx` @38, `ChatView.tsx` @1421, unmarked edits 1 to 3; S1 web lane.

**Checked by.** Gate 1 reads the three edits; §9 B1 (pass 1, a child mention) and C17 (pass 2, annotating a preview).

### 6.63 The question card goes back to radios

**Upstream.** #55547 reverted #53321 and #53322: the composer's question card has radios (a local `OptionRadio`) with the number key on the right again, and its header is the agent's own header; the "Question"/topic heading and "<provider> needs an answer" are gone.

**Loom.** The folded card shows the markdown question as plain text (DT-36, `ComposerPendingUserInputPanel.tsx` l.282). After pull 19, Loom's open-questions rail was changed to upstream's numbered rows (`8d45e924b54`).

**How they meet.** One hunk (@277). Loom's else-branch reads `topic` and `providerLabel`, which no longer exist.

**What Carl sees.** The question card above the composer looks as it did before pull 19; Loom's rail beside it keeps numbered rows (read, not run).

**Resolved by.** DL-4030: upstream's card, with Loom's DT-36 summary in the folded line; pull 19's "numbered rows" ruling and `OptionRadio` re-home are retired. Making the rail match is a follow-up. S1 web lane.

**Checked by.** Gate 1 reads @277; `/preview` group `pending-user-input`; §9 B4 (pass 1).

### 6.64 Escape in the empty message box stops a running turn

**Upstream.** #56736 and #56737 let the `thread.stop` Escape rule fire from the composer (ProseMirror used to swallow every Escape); #61046 keeps IME composition out; #57268 shows "Stopping"; #57030 closes an open menu, drawer or find bar before cancelling dictation. The rule's `when` is unchanged: `!terminalFocus && !previewFocus && (!editableFocus || (composerFocus && composerEmpty))` (`packages/shared/src/keybindings.ts` l.114 to 117; Carl's `keybindings.json` l.226).

**Loom.** Carl took Escape as shipped (DL-3785) and upstream's keybindings (DL-3786). Loom's three overlays still consume the key (`questionRefs.tsx` l.197, `MdxPlanAnnotationLayer.tsx` l.1287, `GrowthView.tsx` l.78); `handleEscape` skips a prevented event (`useChatShortcuts.ts` l.295). On pull 19's build Escape in the composer did not stop (DL-3767).

**How they meet.** No conflict. Only an empty box stops the turn; with text in it, or with the `!` or `/` menu open, Escape does not.

**What Carl sees.** Pressing Escape in an empty message box while the agent runs stops it, as the Stop button does; on by default; web and desktop (read, not run).

**Resolved by.** DL-4051, taken as shipped. Nothing to edit.

**Checked by.** §9 B3 (pass 1: the empty box stops a turn; typed text and an open menu do not).

### 6.65 Region-owned keys: `data-loom-keys` and `aria-keyshortcuts`

**Upstream.** `isKeyClaimedInPath` (`composerFocusRedirect.ts` l.99 to 109, #32302, 12 Nov) keeps a printable key out of the composer when an ancestor lists it in `aria-keyshortcuts`; window-return focus honours the same attribute (`ChatView.logic.ts` l.1279). #58828 changes the neighbouring line (@126).

**Loom.** `data-loom-keys` (23 Oct) does the same for `[` and `]` in the whole-file change view (`FileChangeView.tsx` l.633, the only user).

**How they meet.** Hunk @126.

**What Carl sees.** Nothing, except that focus now stays in the change view after switching windows (read, not run).

**Resolved by.** DL-4052: upstream's line; `FileChangeView.tsx` l.633 becomes `aria-keyshortcuts="[ ]"`. S1 web lane.

**Checked by.** Gate 1 reads both; §9 C6 (pass 1) presses `[`/`]` in the change view.

### 6.66 "Show me where this happened" and the gaps in long turns

**Upstream.** #54974: a cold open of a thread whose newest turn is longer than the page budget gets that turn's prompt, a gap, then the latest rows; the timeline fills the gap as you scroll near it (`MessagesTimeline.tsx` l.1278 to 1318).

**Loom.** `apps/web/src/loom/conversationJump.ts` (W3) pages back with `onLoadEarlier` only.

**How they meet.** An anchor inside the gap finds the prompt as its row at or before the anchor time and lands there, not on the dispatch or consult (read, not run).

**What Carl sees.** Without the edit: a jump into a long root turn can land on the turn's first message.

**Resolved by.** B.6 unmarked edit 10: fill gaps (bounded by the existing 20-page cap) before landing. S1 web lane.

**Checked by.** §9 A2 (pass 1): into a long turn after a cold reload.

### 6.67 The composer this week: `:skill` expansion, secrets and pasted keys

**Upstream.** #45126: a word starting with `:` and a letter, digit, `_` or `-` opens the skill list, and choosing a local skill reads its file and inserts its instructions into the draft (`COLON_SKILL_TRIGGER_PATTERN`, `packages/shared/src/composerTrigger.ts`; `ChatComposer.tsx` l.1594, l.2803). #57906: a pasted API key becomes a chip with Secure key or Paste as is; Ctrl/Cmd+Shift+V pastes plain text (`PastedSecretChips.tsx`). #60929: `/secret` (`AddSecretDialog.tsx`). #56328: the box stays editable while dictating (453 lines of `ChatComposer.tsx`).

**Loom.** Skills are `$name` chips (pi's `/skill:name`); `/handoff` and `/retro` are prompt-start intercepts (`useComposerSend.ts` l.957); `!` opens the thread menu (DL-750). No Loom convention uses a word-initial `:`.

**How they meet.** Only `composer-logic.ts`'s `ComposerSlashCommand` union conflicts (adds `"secret"`, `"fork"`; B.6 hunk @27). The rest merged silently; Loom's 19 `ChatComposer.tsx` lines are all present. Pi reports absolute skill paths, which `readFile` accepts (`WorkspaceFileSystem.ts` l.389 to 412), so `:skill` should work for pi.

**What Carl sees.** `:` skill expansion, pasted-key chips and `/secret`, all on by default (web, desktop; phone has its own). Read, not run.

**Resolved by.** Taken as shipped; union in B.6 @27 (DL-4028's row). S1 web lane.

**Checked by.** §9 B2 (pass 1, `:` opens the skill list) and B7 (pass 2, pasted keys); `follow-ups.md` row 14 (whether a secured key reaches pi's commands).

### 6.68 Threads can open at the last message, and activity rows name commands and file creation

**Upstream.** #54974: Settings "open threads at your last message", off by default (`packages/contracts/src/settings.ts` l.598); `MessagesTimeline.tsx` reads `anchorLastUserMessage`. #57448 shows a provider's command description in thread activity; #57460 tells file creation from edits (`MessagesTimeline.logic.ts`, `packages/shared/src/toolActivity.ts`; pi's adapter passes both).

**Loom.** Document links (`ChatMarkdown.tsx` `openDocumentLink`), thread mentions (`MarkdownThreadLink.tsx`, `ThreadMention.tsx`), consult cards (`TimelineV2EventRow.tsx` l.91, `session-logic.ts` l.756), handoff and promotion rows (`MessagesTimeline.tsx` @817; `MessagesTimeline.logic.ts` l.773 to 774, l.3350 to 3351).

**How they meet.** `MessagesTimeline.tsx` @817 and @988 are unions: Loom's rows splice in before upstream's anchor lines, and the conversation jump keeps its scroll hold. Activity changes merged with every Loom row kind and the consult card intact. With the setting on, the "last message" can be an orchestrator steer, since those are user-role rows (`useTimelinePositionRestore.ts` l.76). The gap these opens can leave is "\"Show me where this happened\" and the gaps in long turns".

**What Carl sees.** Command descriptions and "created" in activity rows; the new setting is off. Read, not run.

**Resolved by.** B.6 `MessagesTimeline.tsx` rows; S1 web lane. The steer anchoring is `follow-ups.md` row 21.

**Checked by.** Gate 1 reads @817 and @988; §9 B5 (pass 1).

### 6.69 The Diff panel's comment box and Loom's author card

**Upstream.** #57049 moved the draft diff comment's text out of React state into a `draftTextStore` and a new `DiffCommentDraftComposer` (`apps/web/src/components/diffs/AnnotatableCodeView.tsx`), so typing a comment no longer re-renders the whole diff; upstream's Quote action moved into that composer. #56520 rebuilt the comment loops (`commentsByFilePath`, `pushAnnotationEntry`, `versionInput`).

**Loom.** The diff author query: selecting lines opens Loom's author card, whose question is the draft's text (`draftText`), with Close, Quote (#725) and Comment; the draft box waits for Comment (`loomShown`). Inline diff editing (`loomEdit`) and the `line | mdx-anchor` comment union. Loom's side of hunk 6 is a 31-line copy of base's draft box.

**How they meet.** Six hunks. Hunks 1, 4, 5 and 6 each compile when resolved from upstream's side alone and silently drop a Loom behaviour (the card's state, inline editing, the card's focus, the card itself). Three Loom guards must move into upstream's restructured loops outside the hunks (l.318, l.359) or the file does not typecheck.

**What Carl sees.** The card as now; Comment opens upstream's box holding the typed question; typing in it is smoother on large diffs. One narrowing: once Comment is pressed, selecting other lines no longer moves an empty draft. Read, not run.

**Resolved by.** DL-4032; `b07-web-panels.md` AnnotatableCodeView rows and five unmarked lines (l.318, 359, 427, 527, 592). S1 web lane.

**Checked by.** Gate 1 reads hunks 1, 4, 5, 6; S2b `AnnotatableCodeView.browser.test.tsx`; §9 C4 (pass 1) and C16 (pass 2).

### 6.70 Terminal link patterns moved into a package

**Upstream.** #58484 renamed `apps/web/src/terminal-links.ts` to `packages/terminal-ghostty/src/links.ts` (R099); every upstream importer now reads `@t3tools/terminal-ghostty/links`. Thirty-odd link-pattern fixes landed first.

**Loom.** Four lines export `URL_PATTERN`, `FILE_PATH_PATTERN` and `trimClosingDelimiters` to `apps/web/src/loom/chatPathScan.ts`, which turns bare paths in chat prose and code blocks into file chips. Not thread or document links.

**How they meet.** The merge shows it as modified-here, deleted-there. The three names exist unexported in the package (l.49, 249, 396).

**What Carl sees.** Nothing; chat file chips detect paths as the terminal now does. Read, not run.

**Resolved by.** DL-4031. S1 web lane: three marked exports in the package file and `chatPathScan.ts`'s import; S1 lead, closing: `git rm apps/web/src/terminal-links.ts`.

**Checked by.** S2b `apps/web/src/loom/chatPathScan.test.ts`; `/preview` `scanned-path-verification`, `file-chip-states`.

### 6.71 Narrow Diff header against upstream's comparison-label fix

**Upstream.** #60005 keeps the "vs" label on one line with classes keyed to a `diff-refs` container.

**Loom.** #683 made the header (`diff-header`) the size container and removed `diff-refs` (`grep -c '@container/diff-refs' DiffPanel.tsx` is 0 in the trial).

**How they meet.** `DiffPanel.tsx` hunks 1 and 2: upstream's classes compile and do nothing, and dropping Loom's `shrink-0 … max-w-24` lets a long base push the toolbar over the pickers. Hunk 3: #59869's `shownFileKeys` replaces the line after Loom's "Written by" toggle; upstream's line alone drops the toggle.

**What Carl sees.** Nothing if resolved as written. Read, not run.

**Resolved by.** `b07-web-panels.md` DiffPanel rows (Loom's lines, plus `whitespace-nowrap`). S1 web lane.

**Checked by.** Gate 1 reads hunks 1 to 3; §9 C12 (pass 1).

### 6.72 Right panel width: upstream's switch beside Loom's per-workstream width

**Upstream.** #53406: Settings → Appearance → "Use one right panel width in every thread" (`sharedPanelWidth`, off). Off: each thread its own width. On: one width everywhere.

**Loom.** `apps/web/src/loom/rightPanelWidth.ts` and `useReviewPanelWidthKey`: one width per workstream, a new workstream opens at the width shown last, a review follower at the review's width.

**How they meet.** `ChatView.tsx` (B.6) conflicts on the width key; `ChatRightPanel.tsx` is an import union, but the prop is now `string | undefined`.

**What Carl sees.** Nothing by default; turning the switch on gives one width everywhere. Read, not run.

**Resolved by.** DL-4034: B.6's `widthStorageKey={settings.sharedPanelWidth ? undefined : loomPanelWidthKey}`, B.7's `useCarriedPanelWidth` accepts `undefined`. S1 web lane. Whether Loom's per-workstream width is later deleted: follow-up, Carl's call.

**Checked by.** §9 C10 (pass 1).

### 6.73 Markdown base directory converges on upstream's rule

**Upstream.** #56486: `fileMarkdownBaseDir` treats `\` as a separator only for a Windows workspace.

**Loom.** Pull 19 replaced its body with Loom's `documentBaseDir` (`mdx-plan/planDocument.ts`) so `.md` and `.mdx` share one rule.

**How they meet.** Two hunks in `FileMarkdownPreview.tsx`; upstream's rule is better and the job (one rule) survives by pointing the `.mdx` renderer at upstream's function.

**What Carl sees.** Nothing.

**Resolved by.** DL-4033: upstream's file whole; `FilePreviewPanel.tsx` l.183, 1562 and `planDocument.ts` edits. S1 web lane.

**Checked by.** Gate 1 reads hunk 2; §9 C7 (pass 1).

### 6.74 Pull requests and Git actions this week

**Upstream.** #56933 adds an Artifacts tab to a pull request's detail (`PullRequestArtifactsTab.tsx`; an HTML artifact previews in a sandboxed frame only after the user picks Preview) and widens `PullRequestDetailTab` with `"artifacts"`. #56038 sorts a thread's linked PRs (`ThreadPullRequestsPanel.tsx`, `packages/client-runtime/src/threadPullRequests.ts`). #57973 hides the Git actions row by default (`threadDetailsItems.ts` `gitActions.defaultVisible: false`) and adds Cancel to Push and Commit & push. #57042 lets `pull_request_create` join a stack and merge it in one call. Migration 143 indexes linked issues; 172 indexes PR-watch candidates (#61170).

**Loom.** Loom's PR watch and link tools are upstream's (`watch_pull_request`, `link_pull_request` in `apps/server/src/mcp/toolkits/pullRequests/handlers.ts`); Loom threads see only the nine in `PULL_REQUESTS` (`families.ts` l.116 to 126), so `pull_request_create`, `read_pull_request` and their new stack and artifact fields never reach pi. Loom's lines in `GitActionsControl.tsx` sit in the Changes row (wrapped base label) and the branch sync.

**How they meet.** No conflict beyond `pullRequestDetail.logic.ts`'s import line (B.7). Migration 172 covers Loom's watches (same `$.pullRequests[].watch` key); an archived thread's watch no longer keeps the host awake.

**What Carl sees.** An Artifacts tab; sorted linked PRs; the Git actions row gone unless he had saved it, back from the details card's right-click menu or Settings → Appearance → Thread details; the Changes row stays. Read, not run.

**Resolved by.** Taken as shipped; no Loom edit. S1 web lane resolves the import row.

**Checked by.** §9 C14 (pass 2); the post-deploy Git actions check (`follow-ups.md` row 10).

### 6.75 Embedded HTML, terminal-opened pages and the screen-share mask

**Upstream.** #61881 (112 files) moved inline HTML, CSS and scripts into source files (`.css?inline`, `.html`, `.raw.*`); #57576's `html-render:generate` builds `packages/shared/src/htmlRender/assets.generated.ts`, checked in upstream CI (`ci.yml` l.117). #44437: on Linux hosts integrated terminals get `BROWSER` pointing at `<stateDir>/bin/t3-browser`, so a page a terminal command opens appears as a Browser tab in the thread (`terminal/Manager.ts`, `terminal/browserCommand.ts`). #57681: a Labs switch, Broadcast mode, off by default, masks pairing tokens and similar on upstream surfaces.

**Loom.** `.artifacts/` HTML opens in upstream's file viewer; the MDX document viewer and `/preview` harness are Loom-only and untouched. `html_preview` and `preview_*` are upstream's toolkits, present at the base. Loom never touched `htmlRender/`; `PIERRE_TREE_UNSAFE_CSS` keeps its name, so `FileBrowserPanel.tsx` l.425 still works.

**How they meet.** Nothing conflicts. The terminal hook covers the Terminal drawer only, not pi's tool shells; it feeds the same thread browser the preview tools drive. Loom's own surfaces showing secrets are not marked for Broadcast masking.

**What Carl sees.** A sign-in link typed in the Terminal drawer on the cockpit opens as a Browser tab; Broadcast mode in Labs. Read, not run.

**Resolved by.** Taken as shipped; no Loom edit.

**Checked by.** S2b's `/preview` screenshot pass; S3's install runs `html-render:generate --check` only if Loom's CI adopts it.

### 6.76 Upstream's /fork beside Loom's Query, side chat and /handoff

**Upstream.** #56335 adds `/fork` ("Fork from the last response") to the composer menu on web and phone (`apps/web/src/components/chat/useComposerMenuItems.ts` item `slash:fork`; `packages/shared/src/composerTrigger.ts` `isForkComposerCommand`). It runs the same command as the "Fork from this response" button (upstream's since October) on the latest finished reply (`ChatView.tsx` `forkLatest`). Follow-ups: hidden while the agent works (#59820), allowed in side chats (#60334); side-chat fixes #59996, #61085, #59558, #60839.

**Loom.** Query ("Ask the author's fork", `apps/web/src/loom/LoomMdxAnnotationLayer.tsx` l.60 to 62), `/handoff` and `/retro` (`useComposerMenuItems.ts` l.361). The agents' held fork `thread_fork` was retired by Loom #731. Carl ruled on 16 Dec (`recaps/side-chat-vs-query/recap.mdx` §5): "Keep Query alongside side chat? → accept", "Leave upstream's side chat on? → accept", "Retire the held fork as a separate change? → accept", "Keep consults, /handoff, /retro and forked children as they are? → accept"; item E (rebuild Query on side chat) unanswered, so it takes its recommendation, no.

**How they meet.** No shared slash command and no shared key (no fork or side-chat command in `packages/contracts/src/keybindings.ts`). Trial menu order: `/model`, `/secret`, `/side`, `/btw`, `/fork`, `/clear`, then Loom's `/handoff`, `/retro`. The `/fork` wiring is outside every conflict marker (trial `ChatComposer.tsx` l.1586, l.2755; `useComposerSend.ts` l.493 to 524; `ChatView.tsx` l.3681 to 3788, l.4717). The only trap: resolving `ChatView.tsx`'s three hunks or the silently merged `useComposerMenuItems.ts` must keep both `onForkLatest` and Loom's `/handoff` and `/retro` items.

**What Carl sees.** `/fork` in the `/` menu on web and phone; everything he had stays. Read, not run.

**Resolved by.** DL-4049 (DL-3818 closed; `/fork` taken as shipped). No Loom edit. S1 web lane keeps both sides in `ChatView.tsx` and checks `useComposerMenuItems.ts`.

**Checked by.** §9 B6, B8 and B9 (pass 2) and G2 (pass 1): `/fork`, Query and "Ask in side chat".

### 6.77 Voice: Raw audio and new models, off and inert for pi

**Upstream.** #55091 "Raw audio": a recording is attached instead of transcribed when the selected model has `supportsAudioInput === true` (trial `ChatComposer.tsx` l.2398 to 2402). Switch in Settings → Voice on web (`VoiceSettingsPanel.tsx`, key `t3code:voice-raw-audio:v1`) and phone (`rawAudioEnabled`), both off. Also #56328 (editable while dictating), #58229 and #58232 (M4A for remote dictation), #50877 (Cohere Transcribe 2, 2.35 GB, in the catalogue), #61216 (phone: unload the environment's speech model), #57213 (minimap audio sync, on by default in Electron only).

**Loom.** No delta in `apps/server/src/speech`, `apps/web/src/speech` or `docs/user/voice-input.md`.

**How they meet.** Only Codex, Antigravity and ACP drivers set `supportsAudioInput`; nothing in `packages/provider-pi` does, so a pi thread always dictates. The default speech model is unchanged (`apps/server/src/speech/model.ts` l.41, parakeet, 731 MB); nothing loads or downloads at start. The cockpit's pages are plain HTTP on the tailnet, so browsers give no microphone; the cockpit has no `userdata/speech` folder.

**What Carl sees.** A Raw audio switch, off, on web and phone; no mic on the cockpit's web pages, as before. Read aloud stays off (`packages/contracts/src/readAloud.ts` l.55). Read, not run.

**Resolved by.** Pull 19's voice ruling, taken as shipped; no Loom edit, no session work.

**Checked by.** §9 E1 and E2 (post-deploy, on the cockpit): no microphone, Raw audio off, and `userdata/speech` still absent.


---

**Phone and desktop**

### 6.78 The phone's thread list drops "V2", and Loom's flags ride on the new names

**Upstream.** #55593 renamed the phone's list model: `threadListV2.ts` is `apps/mobile/src/features/threads/threadList.ts`, `thread-list-v2-items.tsx` is `thread-list-items.tsx`, item types `"v2-…"` are `"list-…"`, `ThreadListV2ListItem` is `ThreadListRowItem`. The status aliases Loom had turned into wrappers became plain re-exports of client-runtime's `ThreadListStatus`, `resolveThreadListStatus` and `resolveThreadListRowStatus` (trial `threadList.ts` @109, @263).

**Loom.** 3d-3 attention on phone rows (the two wrappers, `ThreadListV2Status`, the Working-shelf guard at trial l.843, the labels in `STATUS_LABEL_BY_STATUS` l.271 to 298) and Loom #626's search rows (two item kinds, two builders, Home's joined list). About 25 old names sit in Loom lines outside the markers, and three Loom-only files import `./thread-list-v2-row-appearance`.

**How they meet.** Taking upstream's side compiles and silently removes every Loom flag from phone rows, putting flagged threads back on the Working shelf; dropped search cases render nothing.

**What Carl sees.** Nothing different if resolved as written (read, not run).

**Resolved by.** DL-4038: Loom's wrappers take upstream's exported names (B.10 `threadList.ts` hunks 1 to 3, unmarked edits 1 and 2); search items become `"list-search-shellless"` and `"list-search-sub"`; Home's joined list takes upstream's name `threadListItems`. S1 platform lane.

**Checked by.** Gate 1 reads 17 B.10 rows; the leftover-name grep in B.10 prints `0` before the platform lane hands over; S2b's `vp run check apps/mobile` and the renamed `threadList.loom.test.ts`; §9 phone checks 4 and 7.

### 6.79 Three compile breaks on the phone outside the conflict markers

**Upstream.** #60694 (perf) renamed `ThreadFeed.tsx`'s link handler `onMarkdownLinkPress` to `openMarkdownLink` and wraps it in `useStableCallback`; #61429 removed `relativeTime` from `apps/mobile/src/lib/time.ts` in favour of `@t3tools/client-runtime/relative-time`; #55593's import of `resolveThreadListRowStatus` from `./threadList`.

**Loom.** Loom's link-lookup split already declares an `openMarkdownLink` (trial `ThreadFeed.tsx` @4177); `relativeTime` is used in `PendingUserInputCard.tsx` (merged with no conflict), `thread-list-items.tsx` l.2499 and `ShelllessSearchResultRow.loom.tsx`; `thread-list-items.tsx` @47 imports `resolveThreadListRowStatus` from client-runtime.

**How they meet.** Two declarations of `openMarkdownLink`, a doubled import, three missing imports. None is in a conflict, so S1 must find them by the zone file, not by markers.

**What Carl sees.** The question card's age line reads "asked 3h ago" (upstream's words, lowercase, updating live) instead of "Asked 3h ago" (read, not run).

**Resolved by.** B.10 unmarked edits 2 to 4 (DL-4027 for the relative times). S1 platform lane.

**Checked by.** Gate 1 reads the four unmarked edits; `grep -c 'const openMarkdownLink = (' apps/mobile/src/features/threads/ThreadFeed.tsx` prints 1; S2b's check; §9 phone checks 10 and 12.

### 6.80 A held Loom child reads as waiting on Carl on the phone

**Upstream.** #55660 adds an "action" status ("Needs you") for a thread whose agent waits on a background task marked `needsUserAction` (`packages/client-runtime/src/state/threadStatus.ts` at `$U` l.58 to 84), and splits the thread's background-work sheet into "Waiting on you" and background.

**Loom.** `rowAttentionOf` (`packages/client-runtime/src/state/loom/rollup.ts` l.83 to 93) outranks upstream's statuses through the wrappers in `threadList.ts`; a flagged row never recedes (`thread-list-items.tsx` l.1641 to 1651) and stays in the inbox.

**How they meet.** They do not: a Loom hold sets no `needsUserAction` task, and pi threads raise none. A held child shows its own Loom label; its root shows the sub-thread rollup pill. Only a wrong `threadList.ts` resolution would make the child read as Working or Done.

**What Carl sees.** Loom labels as before, now with upstream's filled icons (DL-4035; read, not run).

**Resolved by.** DL-4038 for the wrappers, DL-4035 for the icons (B.10 unmarked edit 7). S1 platform lane.

**Checked by.** Gate 1 reads `threadList.ts`; §9 phone check 4.

### 6.81 The phone app build after the deploy

**Upstream.** This pull changes 548 paths under `apps/mobile/`, with native changes: expo-camera's Android patch and recording with sound, `@clerk/expo-native-components` 1.0.0 to 1.1.3, the composer editor's Kotlin and Swift, `T3WorkspaceNavigationModule.kt`. No Expo or React Native bump.

**Loom.** The deploy's own build builds only the server and the web app (DL-3254; `deploy.json` `build` is `vp run --filter t3 build`). After the release is current and the five-minute watch has passed, `loom-deploy` checks whether a stored APK matches the release's app code (`apps/server/src/loom/deploy/cli.ts` l.1001, `mobile.ts` `reconcileMobile`, `appChanged`) and, since none does, starts a separate low-priority build in `loom-mobile-build.service` (`docs/operations/loom-android-apk.md`).

**How they meet.** The two sentences `deploy.md` and the headline carry: **The deploy builds only the server and the web app; once the new release has passed its five-minute watch, `loom-deploy` starts a separate, low-priority build of that commit's Android app in `loom-mobile-build.service`, which the deploy never waits for or fails on, and which publishes `/mnt/fast/loom-deploy/mobile/apks/loom-<sha7>.apk` only if all six checks pass (`loom-deploy status` shows its progress, `loom-deploy apk` retries it). Carl's phone, still on the old app, then shows the "new build of the app is ready" notice, and he taps it to download and install the new app over the old one, keeping his pairing.** The signing key comes from Expo's prebuild template, unchanged without an Expo bump.

**What Carl sees.** The notice some time after the deploy; the old app works meanwhile (orchestration protocol 2 on both sides; read, not run).

**Resolved by.** Nothing in the merge; the post-deploy session reads `loom-deploy status` and `build.log`.

**Checked by.** §9 phone checks 1 and 2.

### 6.82 The second phone app and Home Screen widgets

**Upstream.** `apps/mobile-nitro` (still "T3 Code on Nitro UI (trial)" in its README) took Nitro UI 0.6.1 (#56676), App Intents (#56237) and all Home Screen widget placement (#56206, #56238, #56597); it ships to TestFlight as `com.t3tools.nitrotrial` and, new this week, as a nightly Android APK for beta testers (#57005). The store app is still `apps/mobile` (`mobile-eas-production.yml` l.61, l.168). The server's widget tools are off unless `T3CODE_FEATURE_FLAGS=home_widgets` (`packages/shared/src/FeatureFlags.ts` l.18).

**Loom.** 0 lines in `apps/mobile-nitro`; the deploy and the APK build use only `apps/mobile`. Loom's phone gains only a "Home Screen widgets aren't supported in this app" card, which never shows with the flag off.

**How they meet.** They do not this pull. "Prepare where natural" (DL-3255) asks nothing: the shared pieces Loom's phone code calls are already in `packages/client-runtime/src/state/loom/`.

**What Carl sees.** Nothing (read, not run).

**Resolved by.** DL-3255 as standing; widget tools withheld by DL-4011 (core lane). S2b records `vp run check apps/mobile-nitro` as DL-3705 did.

**Checked by.** S2b's Nitro check, recorded only.


---

**The deploy and the host**

### 6.83 First boot runs thirty-six upstream migrations and Loom's 1078

**Upstream.** Migrations 138 to 173 (#55451 to #60670), each in its own transaction, loaded lazily (#57461). Before step 1 the server reads the whole file into the page cache (`migrationPrefetch`, `$U` `apps/server/src/persistence/Migrations.ts` l.525 to 574). `Sqlite.ts` runs them under `temp_store = FILE` (#57965).

**Loom.** The live file is at 137 / 1077: 6.8 GB, 753,879 turn items (3.0 GB). Loom's #701 adds 1078 `ClearLooksWedgedFlags`, which matches 4 threads. The runner's start limit is 240 s (`apps/server/src/loom/deploy/runner.ts` l.359 to 363, `startTimeoutSeconds` in `~/loom-releases/deploy.json`).

**How they meet.** Almost all the cost is 139, which reads every turn item's payload: a read-only replay took 22.4 s cold and 1.0 s warm. Estimate 20 to 60 s of migrations (budget 90 s); with boot, about 30 to 100 s of the 240 s. The migrations' sorts spill to the unit's `SQLITE_TMPDIR=/dev/shm`. Past 240 s the runner stops the server and the launcher puts back `8124321` with the pre-switch database copy; nothing is lost.

**What Carl sees.** A switch of 1 to 2 minutes instead of 30 to 50 s. A browser loading Loom meanwhile may show "Finishing update, Step n of 36" (read, not run; S3 checks).

**Resolved by.** Nothing to merge: `Migrations.ts` and the 36 files are byte-identical to upstream's. If S3's full-file figure is over 120 s, Carl sets `startTimeoutSeconds` to 900 before deploying.

**Checked by.** S3's `ledger` and `sizing` boots; after the deploy, `deploy.md` item 7's four checks (ledgers 173 / 1078, five new objects, 0 stale flags, the journal's 36 step lines).

### 6.84 The deploy is one-way by hand

**Upstream.** #54688 (already in pull 19's base) makes a server refuse a database that records a migration id it does not know, before writing.

**Loom.** The running release `8124321` has it (`8124321d47a` `Migrations.ts` l.320 to 326). Pull 19's note that old code "warns and carries on" held only for `881948a`.

**How they meet.** After the switch, `8124321` started by hand on the migrated file stops with "does not support database migration 173_RemoteResultIndex".

**What Carl sees.** Nothing, unless he goes back. The launcher's put-back and `loom-deploy back` restore the pre-switch copy (137 / 1077), at the cost of Loom writes since the switch.

**Resolved by.** DL-4039.

**Checked by.** S3's `rollback` boot: refuses, exit non-zero, checksum unchanged.


---

**The merge itself**

### 6.85 Two doubled imports stop the web build

**Upstream.** #59681 (open-in picker skips renders on unrelated environment config updates) added `import { useAtomValue } from "@effect/atom-react";` at l.1 of `apps/web/src/components/chat/OpenInPicker.tsx`. #60004 (Office previews stay mounted across tab switches) added `type ReactNode,` to the `react` import of `apps/web/src/components/files/FilePreviewPanel.tsx` (l.74).

**Loom.** The same two bindings, already imported by Loom: `OpenInPicker.tsx` l.44 (`// loom: remoteEditorSshHost`, read at l.106) and `FilePreviewPanel.tsx` l.76 (`// loom: ReactNode (BleedFrame)`).

**How they meet.** Git merges both files without a marker, so each now declares a name twice. oxc, the parser Vite's rolldown uses, refuses `OpenInPicker.tsx` ("Identifier `useAtomValue` has already been declared"), so the web bundle does not build: the same failure as pull 19's `useAvailableSettingsSearchItems.ts`. `FilePreviewPanel.tsx` fails the type check (TS2300); whether the bundle stops on a type-only duplicate is not verified. esbuild's `parsesweep.mjs` passes both files, which is why `tools/oxcsweep.mjs` exists.

**What Carl sees.** Nothing if fixed. Missed, there is no web app to deploy (read, not run).

**Resolved by.** DL-4053, S1 web lane, as its first web edits: delete Loom's l.44 in `OpenInPicker.tsx` and Loom's l.76 in `FilePreviewPanel.tsx`. In the same file, Loom's l.106 becomes `useAtomValue(primaryServerConfigAtom, (config) => config?.remoteEditorSshHost ?? null); // loom: remoteEditorSshHost`, so the picker no longer re-renders on every server config update, which is the whole point of #59681.

**Checked by.** Gate 2s reruns `node docs/upstream-sync/45-cadence-pull-20-20261221/tools/oxcsweep.mjs .` after the merge commit (0 errors); Gate 2c reads both files; S2b's `vp run check apps/web` and the web build.

### 6.86 What Gate 2 reads, and the scans it reruns

**Upstream.** 3,269 commits touched 240 files Loom had also changed, and git merged them with no marker. 729 of the commits are `perf`. #57524, #61862 and #58484 moved Loom-edited code into new upstream files that carry none of Loom's lines.

**Loom.** 1,216 `loom` lines in the 240, all present after the merge (the one count change is the word "Bloom" in an upstream comment).

**How they meet.** Text survives, meaning may not. The scans find two silent breaks (doubled imports), four Loom imports that no longer resolve, 13 Loom files on `ProviderAdapterV2*` names #55591 dropped (four through namespace imports `loom-only-imports.md` cannot see), and one `perf` fix a Loom line undoes. The losses that compile sit mostly outside the 240, in the new upstream homes: `environmentShells.ts` (DL-4021), `mcpExtension.ts` (DL-4012), `saveIndexRefresh` (DL-4018), plus `ContextHandoffService.ts` (DL-4043) inside it.

**What Carl sees.** Nothing directly; missed, empty goal trees and pi agents seeing withheld tools (read, not run).

**Resolved by.** Appendix C: two reviewers split by server and client (2s 119 files, 580 `loom` lines, 35 H; 2c 121, 636, 2 D and 31 H), each with a Known breaks table naming the one owning session per row, and every file with a risk mark, a reading order and a one-line pointer that folds in the zone files' reads.

**Checked by.** Gate 2s and 2c, after the merge commit, in parallel with S2a and S2b; each reruns `tools/oxcsweep.mjs`, `tools/astdupes.mjs`, `tools/nsimports.py` and `tools/localorphans.py` with the branch worktree and `HEAD^1` (recipe at the end of Appendix C).

### 6.87 Upstream moved Loom's code to files with no conflict marker

**Upstream.** This week moved and renamed more than any recent pull: 487 renames Git pairs (371 replay fixtures, 111 harness, story, adapter, mobile, composer and terminal files) and two it does not (`apps/web/src/terminal-links.ts` to `packages/terminal-ghostty/src/links.ts`, #58484; `ProviderTurnStartService.testkit.ts` to `apps/server/testkit/ProviderTurnStartFixtures.ts`, #55682). Four bodies of code left a file Loom edits for a new upstream file: the pi MCP extension (#61862, `mcpExtension.ts`), the client shell store (#57524, `environmentShells.ts`), the composer trigger detector (#57744, `packages/shared/src/composerTrigger.ts`) and project sorting (#57149, `apps/web/src/hooks/useSidebarProjectGroups.ts`). Two new upstream callers skip a Loom guard (#57169 `prepareProjectCheckpoint`; #59373 `saveIndexRefresh`).

**Loom.** The Loom lines that must follow: pi's withheld tools, tool prose, `node:http` transport and stripped orchestration text (DL-905, DL-3517); live consults, cache rows and goals in the client store (DL-3230); the `!` thread menu (DL-750); side threads nesting under their host (R139); the foreign-home guard (DL-81, DL-3145).

**How they meet.** The conflict hunk in the old file looks like a deletion (upstream's side is empty or a few lines), and the new file merged with no marker and none of Loom's lines (the trial has 0 `loom` lines in `mcpExtension.ts` and `environmentShells.ts`). Taking upstream's side compiles and silently drops the behaviour; the type checker catches none of it.

**What Carl sees.** Nothing changes if the moves are followed. If missed: pi sees withheld tools and upstream's orchestration text, consults and goals stop updating live, `!` opens no thread menu, side threads sort as top-level rows (read, not run).

**Resolved by.** Appendix D.2a and D.2d, each row with its one owner: DL-4012 (S1 pi lane), DL-4021 (S1 platform lane), DL-4028 and DL-4037 (S1 web lane), DL-4054 (S1 core lane), DL-4018 (S1 platform lane). Every other move is indexed in D.0 with its row.

**Checked by.** Gate 1 reads D.2a rows 1, 2, 6 and D.2d; the lead's closing checklist (Appendix D.7 rows 2, 3, 4, 11, 12, 13) proves each new home carries the Loom lines.

### 6.88 Loom's own week

**Upstream:** the same files moved this week: pi's `adapter.ts` (#58583 streamed tool calls), `AGENTS.md` (restructured, its own test-mechanics block removed), `evals/README.md`, `pnpm-workspace.yaml` and the lockfile, `VcsStatusBroadcaster.ts`, `AnnotatableCodeView.tsx`.

**Loom:** 14 PRs since pull 19's merge #718 (`git log --first-parent 239de67bd3e..origin/main`); seven reach a conflicted or silently merged path. #725 (deployed): upstream's idle back-off re-homed onto Loom's per-repository Git poller in `VcsStatusBroadcaster.ts` (silent; its restored upstream test is conflicted, b05), and one marked line in `AnnotatableCodeView.tsx` (`quote: () => submitEntry(entry.id, "")`, b07). #693: a `review-adjudication` row in `evals/README.md` (b02) and its script in `evals/package.json` (silent). #729: pi 1.10.0 in the catalogue and patch line of `pnpm-workspace.yaml` (b01). #714: five marked lines in `adapter.ts`'s `message_update` (a `toolcall_*` delta calls `loomHooks.toolCallWriting`). #731: Loom's `thread_fork` lines deleted from `adapter.ts`'s fork path. #726: Carl-approved trims of `AGENTS.md` (Pi-first bullet, test mechanics, `mobile:install` paragraph). #733: the pi patch hash in `pnpm-lock.yaml`.

**How they meet:** an older Loom side must not restore what #731 and #726 deleted. #714's early return now sits before upstream's streamed-tool-call branches (DL-4013).

**What Carl sees:** the six merged, undeployed PRs ride along (#701, #714, #731, #726, #699, #733): no stall alarm while a model writes a long tool call; the "looks wedged" flag gone (Loom migration 1078); agents lose `thread_fork`; agents read the trimmed `AGENTS.md`; release clean-up keeps the running launcher's folder; pi rejects `--cwd`. Read, not run.

**Resolved by:** b01 (lead, opening), b02 and DL-4044 (lead, closing), b04 and DL-4013 (pi lane), b05 and b07 rows.

**Checked by:** Gate 1 reads `adapter.ts`; S3's suites; post-deploy reads the Loom ledger at 1078.

### 6.89 Open Loom PRs during the pull

**Upstream:** rewrote files several open Loom PRs edit: `SidebarThreadRow.tsx`, the phone's `thread-list-v2-items.tsx` (renamed `thread-list-items.tsx`), `threadRowLayout.ts`, `ProjectionMaintenance.ts`, `binCli.ts`, `AGENTS.md`.

**Loom:** 18 open PRs (`open-prs.txt`). #727 (test cut) waits on Carl's "ship it" and touches 29 conflicted and 28 silently merged files. #705 and #708 already conflict with `main`; #681 edits `AGENTS.md`; #491 `binCli.ts` and `FeedbackReport.ts`; #423 five conflicted files, stale since October. #698 retires pi patch 0001, which #733 already did. #679, #676, #688, #669, #672, #717 and #732 touch only Loom files (#717 and #727 collide on `SubscriptionUsagePoller.ts`).

**How they meet:** a PR landing mid-pull forces a catch-up into a half-merged tree; #727 landing between S1 and S3 means 393 files at once.

**What Carl sees:** nothing; he is told which PRs wait.

**Resolved by:** DL-4007 (#727 before S1 or after shipping, never between) and DL-4055: #705, #708, #681, #491, #423 held under his 8 Dec instruction ("Merge each batch as I approve it, unless you need to hold because merge order is important (assuming I just haven't gotten to the ones that should be merged first)."); #698 closed by the orchestrator; #708 takes Loom migration 1079 after the pull. The Loom-only PRs may land; S3's catch-up takes them.

**Checked by:** S3's first step and the final catch-up (`git log --first-parent <base>..origin/main`).
