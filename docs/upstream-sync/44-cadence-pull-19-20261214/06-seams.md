## 6. Seams, read and recorded

Seventy-four seams: every place this week's upstream meets something Loom
marks, duplicates a Loom feature, or changes what Carl or an agent sees. Each
was read on both sides in the trial merge. A section says what upstream did,
what Loom has there, how they meet, what Carl sees, what resolves it (a rule,
a DL row, a zone file's rows or an unmarked edit, and the session that makes
it) and what checks it. Nobody reads this file whole: §9's table gives each
session its sections, and the per-hunk resolutions are in the zone files.
"@line" and "trial l.N" are lines of the mid-merge trial file.

The orchestrator's brief listed nineteen seams; all are here. S0's research
added the ones marked **new** below, several of which matter more than the
listed ones because nothing conflicts where they bite.

| The brief's seam | Sections | Outcome |
| --- | --- | --- |
| 1. Lint and type check rebuilt | §6.1 to §6.3, §6.6, §6.7 | One check command, `vp run check`; Loom's gates and instructions re-pointed in the merge commit (DL-3507); 106 suppression comments rewritten and 39 test files grandfathered in S2 (DL-3508, DL-3509) |
| 2. Story testing | §6.4 | Nine Loom cases kept: four in S1, five in S2a; none dropped (DL-3512) |
| 3. Thread groups | §6.40 | Taken as shipped, off; nothing of Loom's equals them (DL-3526) |
| 4. Subagents | §6.41, §6.42 | The panel lists Loom's children (§8.1 row); **children opening by navigation is broken by upstream and re-applied** (DL-3519) |
| 5. Thread pop-out windows | §6.57 | Desktop only, Labs, off: invisible on the cockpit |
| 6. Quoting file lines, attachments, image resizing | §6.54 | Runs beside Loom's document Query and Comment; no clash |
| 7. The pi adapter and the orchestration core | §6.10 to §6.21 | Three re-homes that compile if missed (the sender note, the idle release, the `finalizeTurn` filter); background-job notices filtered (§8.1 row) |
| 8. MCP servers and agent tools | §4, §6.23, §6.24 | Two new tools, both withheld with no edit (§8.1 rows); nothing changes for pi |
| 9. Linked environments out of Labs | §6.31 to §6.33 | Carl's switch was already on; `LoomLinkClient.ts` re-pointed (DL-3525); nothing new leaves the machine |
| 10. Voice | §6.60, §6.5 | No microphone on the cockpit's plain-HTTP pages; on the phone after the rebuild; two `onnxruntime-node` builds reconciled (DL-3511) |
| 11. Usage and tokens | §6.22 | Thinking shown apart from output; no wire field Loom reads changes |
| 12. VCS | §6.26, §6.27 | Loom's poller stands, upstream's loop dropped (DL-3528); the merge queue and setup changes do not reach Loom's PRs or setup-state file |
| 13. Search and links | §6.49, §6.38, §6.29, §6.66 | Ranking applies to plain thread titles; migration 134 does not meet Loom's index |
| 14. Phone | §6.61 to §6.64 | Five hunks put a Loom block back; the second phone app is still a trial; the app rebuilds |
| 15. Desktop | §6.65 | Nothing Loom ships |
| 16. Settings and Labs | §6.50, §6.51, §6.46 | Consent once per device; the list of what turns on by itself; archive search is upstream's with Loom's nesting (DL-3522) |
| 17. Keybindings | §6.28, §6.53, §6.44 | Esc stops a running turn (§8.1 row); Cmd+Shift+C copies the active tab |
| 18. Docs | §6.7, §6.69 | `AGENTS.md` is `HEAD` plus four command lines |
| 19. Deploy | §6.66 to §6.68, [`deploy.md`](deploy.md) | Four migrations in seconds; launcher protocol stays 4; Node on the host is a §8.1 row |
| **new**: breaks before anything runs | §6.5, §6.70 | A duplicated key stops the install (DL-3510); a doubled import stops the web build |
| **new**: Loom's migrations would stop running | §6.9 | The migration gate reads both ledgers (DL-3513) |
| **new**: code upstream moved, with Loom lines left behind | §6.10, §6.43, §6.45, §6.55, §6.71 | The sender note, copied links, the move refusal, the review-comment card: each re-homed outside any conflict marker (DL-3515, DL-3520, DL-3521) |
| **new**: upstream features on Loom ones | §6.17, §6.46, §6.47, §6.59, §6.36 | Extension notices, archive search, the rebuilt thread menu, image previews, the settings patch type |
| **new**: defaults and switches | §6.19, §6.20, §6.52, §6.25 | Background compaction for pi (off), pi's Fast option, prompt suggestions (inert for pi), `notifyOnCompletion` |
| **new**: the week underneath | §6.12, §6.13, §6.34, §6.35, §6.37 | Deferred projection writes (DL-3537), about fourteen orchestration fixes that change behaviour, auth hardening, the trace file, the wire |
| Loom's own week and the open PRs | §6.72, §6.73 | 28 merges since pull 18; 32 PRs open, 14 on the merge surface |

---

**Checks, tests and the install**

### 6.1 Lint and type check rebuilt: one check command

**Upstream.** #53461 moved the type check into Oxlint's type-aware pass (`lint.options.typeAware` and `typeCheck` true, root `vite.config.ts`, trial l.989-990) and deleted the root `typecheck`, `tc` and `lint` scripts and all 39 per-package `typecheck` scripts. #53486 made the Effect diagnostics `effecttsgo/*` Oxlint rules, which only the Effect build of Oxlint loads, through `effect-tsgo vp`. The one check is the root script `"check": "vp run --filter @t3tools/marketing typecheck && effect-tsgo vp check"` (trial `package.json` l.35). Upstream timed it at 62 s for the whole tree on a 16-core machine (#53461), against pull 18's 53 s per-package `vp run typecheck` (`43-…/s3-record.md:12`). Root scripts are not task-cached (`run.cache.scripts: false`), so the per-package cache is gone.

**Loom.** `scripts/ship.ts:239-250` gates on `vp check` and then `vp run typecheck`; so do `AGENTS.md:7` and l.136-138, the shipper role, the `ship` and `workstream-review-gate` skills and four operations docs.

**How they meet.** After the merge all three old commands fail. `vp run typecheck` stops with `Task "typecheck" not found` (exit 1), and plain `vp check` and `vp lint` stop with `Unknown plugin: 'effecttsgo'`. Without an edit, this pull's own `pnpm ship --merge-only` stops at its first gate. "Types are clean" is `vp run check` for the tree, or `vp run check <paths>` for part of it. `vp run check:changed` now runs one step, `effect-tsgo vp check --no-fmt` over the affected package directories plus other changed code (trial `scripts/check-changed.ts` l.647-660); Loom's i18n step stays off (DL-2416). The pre-commit hook runs typed lint on staged files through `scripts/lint-staged.ts`, about 2 s per commit by upstream's measure.

**What Carl sees.** Nothing in the product.

**Resolved by.** DL-3507, at the lead's close: the edits are in `gates-edits.md`. `package.json` @40 keeps `loom-evals` and drops `lint` (B.1).

**Checked by.** `vp test run scripts/ship.test.ts`; S3's `vp run check` from a fresh install, with its wall time recorded; the pull's own `pnpm ship --merge-only`.

### 6.2 One suppression syntax

**Upstream.** #53486 converted all 636 `@effect-diagnostics` comments to `oxlint-disable[-next-line] effecttsgo/<rule-in-kebab-case> -- reason`. `t3code/require-suppression-reason` now reports every remaining `@effect-diagnostics` comment and every directive without a reason. `reportUnusedDisableDirectives: "error"` covers the new directives, and upstream removed 71 as stale.

**Loom.** 106 `@effect-diagnostics` comments in 88 files: 101 in 85 files on S2a's paths, 5 in 3 files on S2b's. 59 have no inline reason (56 on S2a's paths, 3 on S2b's). 83 of them are `nodeBuiltinImport`, and 52 are under `apps/server/src/loom/**`. Loom's 106 existing `oxlint-disable-next-line` comments already carry reasons and name no rule that upstream turned off.

**How they meet.** Every Loom comment becomes a lint error. One conflict hunk is only a suppression: `apps/server/src/workspace/WorkspaceFileSystem.test.ts` h1 (platform lane). Open PR #708 adds six more.

**What Carl sees.** Nothing.

**Resolved by.** DL-3509: `docs/upstream-sync/44-cadence-pull-19-20261214/tools/rewrite-effect-diagnostics.py`, run per track; then reasons written by hand and unused directives deleted (`s2-lint.md`).

**Checked by.** `vp run check <track paths>` exit 0. `git grep -n '@effect-diagnostics' -- '*.ts' '*.tsx' ':!.repos'` leaves only the four lines in `oxlint-plugin-t3code/rules/`.

### 6.3 New lint rules on Loom's code

**Upstream.** #53201 added `t3code/no-mock-soup-in-tests`, which bans `vi.mock`, `vi.doMock` and `Layer.mock` in tests outside `legacy-mock-soup-allowlist.json`. #53347 added `require-error-cause`, `no-unbounded-retry` and `prefer-redacted-config`, plus eight Effect rules as errors. #53486 raised lint warnings and 15 Effect rules to errors.

**Loom.** These counts come from running upstream's rule sources against HEAD:
- **Mock ban:** 152 calls in 39 Loom-only test files (31 on S2a's paths, 8 on S2b's).
- **`require-error-cause`:** 2 Loom lines, at `apps/server/src/usage/UsageLimitSources.ts` trial l.444 and `apps/server/src/usage/cliproxyApi.ts` l.657.
- **`no-unbounded-retry` and `prefer-redacted-config`:** 0 lines.
- **Warnings:** HEAD's 61 warnings are all on upstream lines.

The Effect-rule counts are estimates, because no installed binary runs them:
- **`nested-effect-gen-yield`:** up to 40 Loom lines, 29 of them in 21 Loom-only files, all on S2a's paths.
- **`for-loop-push-to-for-each`:** 8 at most.
- **`promise-all-in-effect`:** probably 1, at `apps/server/src/orchestration-v2/embedding/vertex.loom.ts:76`.
- **Type-aware rules:** a few at most.

**How they meet.** Rewriting 39 suites to upstream's story harness is out of scope for this pull.

**What Carl sees.** Nothing.

**Resolved by.** DL-3508: a Loom allowlist and one marked `excludeFiles` line, S2a's first item. Each `require-error-cause` line takes upstream's reasoned suppression. The Effect-rule fixes are S2 work.

**Checked by.** `vp run check` reports no `t3code/*` or `effecttsgo/*` error.

**How the mock ban decides** (from the tests research).

- The rule (`t3code/no-mock-soup-in-tests`, error) works per file against upstream's `oxlint-plugin-t3code/legacy-mock-soup-allowlist.json`, not per diff: any test file missing from that list is "new", so all 39 of Loom's own test files that call `vi.mock`, `vi.doMock` or `Layer.mock` (152 calls) fail it on day one (DL-3508).
- Seven open Loom PRs edit a grandfathered file and fail `vp check` after their catch-up merge unless DL-3508's list has landed: #477, #670, #671, #700, #701, #716, #717.

### 6.4 Story testing: what upstream's test rewrite keeps, moves and deletes

**Upstream.** #53201 introduced story tests and deleted 34k lines of mock-heavy server tests; #53528 and #53673 pruned 15k more. A story is a plain vitest file under `apps/server/src/orchestration-v2/story/specs/` or `story/regressions/` (`*.story.ts`, 23 files, 124 cases), written as steps against a stub provider: `Story.make({ providers })`, then `Story.when(Thread.send(…))`, `Story.call(Provider.startTurn, …)`, `Story.emit(Provider.turnCompleted(t))`, `Story.runs(t, [...])`, `Story.projection(t, …)`. The root vitest include now takes `*.story.ts`. `docs/internals/15_testing.md` did not change.

**Loom.** Stories are built on `testkit/ProviderReplayHarness.ts`, which #53427 rebuilt on `RuntimeLayer.layerCore`, so every story runs Loom's orchestrator with Loom's services, as long as `runtimeLayer.ts` keeps `LoomStore.layer` and `ServerEnvironment.layerIdentity` (trial l.160-161, 204, 219, 240). Six test files Loom had edited are deleted whole: `DelegatedCompletionDelivery`, `ProviderTurnControlService`, `ProviderTurnStartService`, `RestartContinuation`, `ThreadFork.execution` (all `.test.ts`) and `testkit/ProviderSwitch.integration.test.ts`.

**How they meet.** Nine Loom cases sat in deleted blocks or files. None is dropped (DL-3512):
- DL-1708 steer carried into a failed continuation's retry: core lane, unit test in `loom/steering/pendingSteering.test.ts`.
- #712 isolated child's own checkout restore (6 rows): core lane, moved to `CheckpointRestoreSafety.loom.test.ts`.
- DL-2078 Pi's reported process-death error kept: core lane, in place in `ProviderSessionManager.test.ts`.
- #527 finished root waits for its PR lookup (pure): core lane, in place in `ThreadSettlementService.test.ts`.
- #712 disk floor stops worktree recreation: S2a, `workspace/restoreMissingWorktree.loom.test.ts`.
- DL-2074 pi gets no sender note on a scheduled fire: S2a, `story/specs/sender-note.loom.story.ts`.
- #467 tool images stored as attachment files at ingest: S2a, `ProviderEventIngestor.loom.test.ts`.
- #514 and #527 settlement worker settles finished roots (9 rows, two cases): S2a, `ThreadSettlementService.loom.test.ts`.

Every other Loom line in these files adapts an upstream case and goes with it.

**What Carl sees.** Nothing.

**Resolved by.** DL-3512; B.3's test rows (core lane); the six `git rm` (lead, closing); S2a's re-homes and its run of the 23 stories.

**Checked by.** Gate 1 reads the 12 "reads" test rows; S2a runs `vp test run apps/server/src/orchestration-v2/story` and the four new Loom files; Gate 2s confirms each of the nine is present.

**Rule T this pull, and the nine keeps.**

- **Rule T** (tests, DL-3512): upstream replaced its mock-heavy orchestration tests with story tests (#53201, #53528, #53673) and bans `vi.mock`, `vi.doMock` and `Layer.mock` in tests (§6, the mock ban). **A Loom line in a test upstream deleted is dropped when it only adapts an upstream case** (a Loom layer or default, migration 1018's one project per workspace root, a Loom id or text format) **or when a surviving test covers the same behaviour** (name it). **It is kept when it is the only test of a Loom behaviour**: a `loom:`-marked case, or one a Loom PR added (`git log --first-parent -S '<case name>' origin/main -- <path>`). Keep means the behaviour stays tested, not that the lines survive. In order of preference: (1) the case as written, where every helper it calls still exists in `git show $U:<path>`; (2) a Loom-only unit test of the Loom function the case reached, in that module's own test or a `*.loom.test.ts` beside it, with no mocks; (3) for wiring across services, a Loom-only story (`story/specs/<name>.loom.story.ts`) or a Loom-only test on real in-memory layers, copying upstream's surviving real-layer harness; (4) where none fits this pull, a follow-up row naming the behaviour, its source line and the test that guarded it. (1) and (2) are the S1 lane's; (3) is S2a's, because it needs `vp run check`, which S1 does not run, and the lane leaves a `// loom:` note at the old site naming the S2a row. A kept case from a file upstream deleted goes to a Loom-only file. New Loom test files obey the mock ban; Loom's existing ones are grandfathered (DL-3508). A new upstream test or story that fails on a Loom behaviour gets a `// loom:` harness line or is dropped with a note naming its DL row, never edited to assert upstream's behaviour over Loom's. Upstream's tests over its own message index stay dropped (DL-2239, DL-2615).

| Loom case | Behaviour and source PR or DL | From | To | Session | Harness |
| --- | --- | --- | --- | --- | --- |
| "carries a redelivered steer into the retry of a continuation pi never took" | a steer pi accepted but never delivered rides the retry of a continuation that failed before its prompt (DL-1708, #514) | `RestartContinuation.test.ts` (UD) l.940-967 | `apps/server/src/loom/steering/pendingSteering.test.ts`, rewritten as a unit test of `withStashedSteer` | S1 core lane | the file's own `ServerConfig.layerTest` layer; no mocks |
| "an isolated child's own checkout, %s: restore allowed=%s" (6 rows) | Restore files works in an isolated child's own checkout unless a reviewer is mid-turn there (#712) | `CheckpointRestoreSafety.test.ts` trial l.492-549 | `apps/server/src/orchestration-v2/CheckpointRestoreSafety.loom.test.ts` (new), verbatim | S1 core lane | none: calls `isCheckpointRestoreIsolated` with hand-built inputs |
| "ProviderSessionManagerV2 releases sessions when provider event streams fail, reported=$reportedError" (2 rows) | the thread keeps Pi's own "Pi process exited unexpectedly." rather than the generic stream error (DL-2078, #445) | `ProviderSessionManager.test.ts` trial l.2550-2621 | same file, in place | S1 core lane | upstream's surviving `layerTest`, Loom's `failEventStreamAfterError` option (merged outside the marker) |
| "holds a finished root with an open link, or before its lookup, past the inactivity window" | a finished Loom root settles at its outcome time only once its PR is known not to be open (#527) | `ThreadSettlementService.test.ts` trial l.1632-1647 | same file, in place, in Loom's `describe` | S1 core lane | upstream's pure helpers (`shell`, `persistedLink`, `at`) |
| "leaves a missing worktree missing when the disk has no room for it" | a missing checkout is not recreated when the disk has no room (#712, `diskFloor.ts`) | `ProviderTurnStartService.test.ts` (UD) l.338-348 | `apps/server/src/workspace/restoreMissingWorktree.loom.test.ts` (new) | S2a | upstream's real-git harness copied from `ProviderTurnStartWorkspace.test.ts` l.32-112 |
| "adds upstream's sender note to a scheduled fire unless the driver is pi: $driver" (2 rows) | pi gets no second author label on a scheduled fire (DL-2074, #595; source DL-3515) | `ProviderTurnStartService.test.ts` (UD) l.2259-2284 | `apps/server/src/orchestration-v2/story/specs/sender-note.loom.story.ts` (new) | S2a | a story with `pi` and `codex` stub providers |
| "stores served tool image bytes as attachment files, not in the log" | tool images move to attachment files at ingest; the log keeps only the attachment id (#467) | `ProviderEventIngestor.test.ts` trial l.1151-1258 | `apps/server/src/orchestration-v2/ProviderEventIngestor.loom.test.ts` (new) | S2a | upstream's real in-memory `layer` (`$U` l.45-70) plus `ToolOutputImageStore.layer` |
| "settles a finished Loom root at its outcome despite recent activity" | the sweep's pre-check settles a finished root at its outcome time despite recent activity, with no PR lookup (#514) | `ThreadSettlementService.test.ts` trial l.871-910 | `apps/server/src/orchestration-v2/ThreadSettlementService.loom.test.ts` (new) | S2a | `prToolkit.test.ts` l.53-90's worker harness (`ThreadSettlementService.make` over `LoomOrchestratorTestLayer`), no `Layer.mock` |
| "ThreadSettlementServiceV2 finished Loom roots" `.each` (8 rows) | a finished root's branch PR holds it while open and settles it at its outcome time once merged, closed or absent (#527) | `ThreadSettlementService.test.ts` trial l.1648-1751 | same new file as above | S2a | same |

**Dropped, and why** (each a harness line adapting an upstream case upstream deleted, or covered elsewhere):
- `DelegatedCompletionDelivery.test.ts` (UD): a sort by `generation` because Loom's message ids are bare uuids (harness).
- `ProviderTurnControlService.test.ts` (UD): `layerEnvironmentIdentity` provided to two upstream cases (harness).
- `ProviderTurnStartService.test.ts` (UD), the rest: `layerEnvironmentIdentity`, the `diskFloorBytes` parameter and the `driver?: "pi"` option (harness for the two keeps above).
- `ThreadFork.execution.test.ts` (UD): #680's expectation that the side-chat digest names `consult_thread` (unmarked, found by the text `consult_thread (threadId`); covered by `ContextHandoffService.test.ts` l.201, which survives.
- `testkit/ProviderSwitch.integration.test.ts` (UD): the "target-tight" context window tuned to Loom's shorter hand-off text (harness).
- `runtimeLayer.test.ts` hunks 1 and 2: 1018 workspace roots in six upstream cases (four deleted; two moved to `PullRequestWatchReactor.test.ts`, where S2a re-applies them at l.656 and l.908).
- `ThreadSettlementService.test.ts`: the `loomWorkstreams` option and `LoomStore` mock of the deleted worker harness.
- `testkit/ProviderReplayHarness.ts` hunks 1-4: `LoomStore.layer` and `layerEnvironmentIdentity` in the hand-built runtime, now supplied by `layerCore`.
- Upstream's side, dropped on Loom: `ThreadSearch.test.ts`'s #55088 project-index query-plan case and the extended scripts case (they read the message index 1065 removed; DL-2239, DL-2615).

### 6.5 The install stops on a duplicate key, and two `onnxruntime-node` builds collide

**Upstream.** #53104 (dictation cleans English transcripts with the Hex clean-up tagger) adds `onnxruntime-node` 1.31.1 to `apps/server/package.json`, loads it in a worker (`apps/server/src/speech/cleanup/runtime.ts`), and adds `onnxruntime-node: false` under `allowBuilds` in `pnpm-workspace.yaml`.

**Loom.** The thread-search embedder (`apps/server/src/orchestration-v2/embedding/local.loom.ts`, `67e2374a4d8`) imports `@huggingface/transformers` 4.3.0, which pins `onnxruntime-node` 1.30.0 exactly. Loom already had its own `onnxruntime-node: false` line in `allowBuilds`.

**How they meet.** The workspace file merged without a marker but now holds the same key twice (trial l.29 to 31 Loom's, l.35 to 36 upstream's). The YAML parsers refuse it ("duplicated mapping key (36:3)"), so `vp i` stops before it installs anything.

The second trap is quieter. Both native builds link a library named `libonnxruntime.so.1`, so one server process can only load one of them. Measured: whichever loads second fails with `version 'VERS_1.31.1' not found` (or the 1.30 equivalent), in either order, in the main thread or in a worker. Nothing crashes. Instead, dictation clean-up silently leaves transcripts uncleaned, or thread search silently drops to word matching.

**What Carl sees.** Nothing on his cockpit. It embeds through Vertex, so it never loads 1.30.0, and dictation clean-up works. A fresh install, a dev instance or an S3 slice uses the default `local` embedder (`settings.loom.ts` l.164 to 167). Without the fix, one of the two features would quietly stop working there.

**Resolved by.** The lead's two opening edits in `pnpm-workspace.yaml`, both before `vp i` (B.1, "Unmarked files S1 must edit"):
- DL-3510 deletes Loom's three lines. Superseded: upstream's line has the same value.
- DL-3511 adds `"@huggingface/transformers>onnxruntime-node": 1.31.1` under `overrides`, with a `# loom:` comment. Transformers calls only `InferenceSession` and `Tensor`, so the newer runtime serves it.

**Checked by.**
- The lead: `yaml`'s `parseDocument` reports no errors; `vp i` exits 0; `ls node_modules/.pnpm | grep onnxruntime-node` lists only 1.31.1.
- Gate 1 reads the two edits.
- S3: the fresh-home boot reports stored embeddings from the local embedder.

### 6.6 Root scripts and `check:changed` after the merge

**Upstream.** #53461 deleted the root `typecheck`, `tc` and `lint` scripts and every package's `typecheck` script. It added `check` (`vp run --filter @t3tools/marketing typecheck && effect-tsgo vp check`), and #53486 put the marketing step first. In `scripts/check-changed.ts` the per-package type-check step became one `effect-tsgo vp check` pass over the affected package folders (#53461).

**Loom.** Loom adds `loom-evals` beside the deleted `lint` line (root `package.json` @40). In `check-changed.ts` @619, Loom's `runI18n = false` switch (DL-3013, DL-3033) sits beside two helpers upstream deleted.

**How they meet.** Two traps, both in resolution choices:
- Keeping `lint` resurrects an upstream deletion. That `lint` script would only fail anyway, because plain `vp lint` stops on the unknown `effecttsgo` plugin.
- Taking upstream's `runI18n` turns the catalogue check back on for every web change, which fails on any Loom tree.

**What Carl sees.** Nothing.

**Resolved by.** B.1's two rows, S1 lead, opening:
- @40: keep `loom-evals`, drop `lint`.
- @619: keep Loom's switch, take `affectedDirs`/`checkPaths`, delete `filters` and `typecheckWorkers`.

The gates that named the deleted commands are §6.1's (DL-3507, lead, closing).

**Checked by.** Gate 1 reads both rows. `vp run check:changed` on the merged tree runs format, `check`, knip, GraphQL, tests and React Compiler coverage, with no `i18n` step.

### 6.7 `AGENTS.md` and the model-read text this pull edits

**Upstream.** #53461 and #53486 delete the root `typecheck`, `tc` and `lint` scripts and every per-package `typecheck` task, and add one root `check` script (`vp run --filter @t3tools/marketing typecheck && effect-tsgo vp check`, trial `package.json` l.35). Plain `vp check` and `vp lint` now stop with "Unknown plugin: 'effecttsgo'". Upstream's `AGENTS.md` changes two lines in "Verifying" to say so.

**Loom.** `AGENTS.md` names `vp check` and `vp run typecheck` as the completion gate (l.7, outside the conflict) and in Verifying (l.136 to 138, inside the 37/4 hunk @136). `scripts/ship.ts` gates on both; the shipper role, the `ship` and `workstream-review-gate` skills and four operations documents name them.

**How they meet.** `HEAD` verbatim, as pull 18 took it, is not possible this week: every Loom agent would be told to run two commands that fail, and `pnpm ship` would stop this pull at its first gate. Upstream's two lines are not taken either: the first is the "do not run repo-wide checks" policy Loom declined in pulls 17 and 18 (DL-2508); the second's facts go into Loom's own lines. Nothing merged silently outside the hunk.

**What Carl sees.** Nothing in the product. Agents in Loom run `vp run check`; shipping keeps working.

**Resolved by.** DL-3507, §8.2 **`AGENTS.md` (amended)** and **Loom's gates follow upstream's one check**. `AGENTS.md` is `HEAD`'s text plus four lines (l.7, l.136, l.137, l.138), wording in B.2's hunk row; the other gate edits are B.2's "Unmarked files S1 must edit". S1 lead, closing. If #673 has landed, `HEAD` carries its two lines (l.44, l.93) and nothing here changes.

**Checked by.** Gate 1 reads the `AGENTS.md` row. §10 `agents-md`: `git diff HEAD~1 -- AGENTS.md` shows exactly those four lines. Size: 28,717 bytes against `agentsMdBytes` 29,762 (`apps/server/src/loom/prompt/agentContextLimits.json`); S2a runs `agentContextLimit.test.ts`, which `pnpm ship` also runs and whose limit it refuses to raise. S2a confirms `pnpm ship --dry-run` lists one `vp run check` step.

### 6.8 The hand-back eval runs once on the merged branch

**Upstream.** Nothing it reads. The eval's requests are built only from Loom-only modules (pi's preamble and `addendumParts`, `LOOM_TOOL_DEFS`, the human-input and background tools, pi's pinned `tool_search`); no `AGENTS.md`, no upstream tool description, no gate-command text.

**Loom.** A standing step since #715 (`docs/upstream-sync/README.md` "Before the shipper"); this is its first pull, so it records the baseline.

**How they meet.** Some cases fail by chance on unchanged text. The cheap first step settles whether the merge reached any case: `pnpm loom-handback --requests-only` on the merged branch (about 80 s, no model calls), then `diff -rq` against the `HEAD` dump of 41 requests written in S0 (deterministic: two dumps were byte-identical). No file differs: any flip is chance.

**What Carl sees.** Nothing; it draws on the shared Claude subscription pool.

**Resolved by.** After S3, in parallel with S4: `cd evals && pnpm loom-handback --out runs/pull-19`. 41 cases, 226 decided samples, `claude-opus-5-5` (simulator `claude-sonnet-5-5`), never Fable. Estimates, not measured: about 240 attempts, about 1,500 model calls, $15 to $21 at pi's prices, 10 to 20 minutes. The run's `summary.md` goes to `eval-summary.md` in the runbook directory under the header the eval row gives.

**Checked by.** Baseline only this pull. From pull 20: a case that passed and now fails is rerun alone at `--samples 20`; one that still fails is rerun on the week's merges to find the change, then fixed in the pull or left as a `follow-ups.md` row.

**The base requests.** S0 dumped `origin/main`'s 41 requests at `881948a257` to `.artifacts/pull19-measure/scratch/docs/handback-requests-head/requests` (gitignored; a second dump was byte-identical). If that directory is gone, regenerate it in a throwaway worktree beside this one: `git worktree add ../t3-pull19-eval-base 881948a257 && cd ../t3-pull19-eval-base && vp i && cd evals && pnpm loom-handback --requests-only --out "$PWD/runs/head-requests"`, use `runs/head-requests/requests` as the left side of the diff, then `git worktree remove ../t3-pull19-eval-base`.

**The header of `eval-summary.md`.**

```markdown
# Hand-back eval: pull 19 baseline

- **Command:** `cd evals && pnpm loom-handback --out runs/pull-19`
- **Branch and commit:** `t3/next-upstream-pull-round` at `<sha>` (S3's final commit, after the catch-up merge of `origin/main` `<sha>`)
- **Date, wall time:** `<YYYY-MM-DD>`, `<n>` minutes
- **Model:** `claude-opus-5-5` at effort high; simulator `claude-sonnet-5-5`; 41 cases, 226 decided samples by default
- **Drawn:** `<the run's closing usage line: dollars at pi's prices and the five accounts' windows>`
- **Request diff against `HEAD` (`881948a257`):** `<no file differs | the cases whose request differs, by id>`
- **Comparison:** baseline; this is the first pull to run it, so there is no earlier `eval-summary.md`.
- **Failing cases:** `<ids and pass counts, or "none">`. A failing case whose request did not change fails by chance on unchanged text; pull 20 reruns any newly failing case alone at `--samples 20` before acting.

<the run's summary.md, verbatim, below this line>
```


---

**Server: persistence, orchestration, pi**

### 6.9 Loom's migrations would stop running: the migration gate in `Sqlite.ts`

**Who hits it, and when.** Without the fix, the first Loom pull request with a database migration to ship after this deploy is never applied, on the cockpit or on any dev instance. Today that is #701 or #716 (both add migration 1078). Its feature then fails at run time on a missing table or column. Nothing breaks at this deploy itself: the cockpit's upstream list is at 133, below 137, so both lists run once.

**Upstream.** #54688 (`335a33ed708`): the setup layer reads the migration history first and runs migrations only when upstream's own list is behind (`if (latest < BUILD_MIGRATION_HEAD) yield* migrate;`, trial `apps/server/src/persistence/Sqlite.ts` l.137, merged with no marker). `hasPendingMigrations` is deleted.

**Loom.** Two migration lists (doc 22, DL-148): upstream's `effect_sql_migrations` and Loom's `loom_sql_migrations` (1001 and up, now 1077). `runForkAwareMigrations` runs both; `hasPendingForkAwareMigrations` (trial l.78) makes a CLI take the ownership lock before applying a Loom migration behind a running server.

**How they meet.** After this deploy upstream's list is current, so `migrate` is skipped on every boot and the Loom list with it. `migrate-dev-db` runs only upstream's list on a dev snapshot, so dev instances skip Loom migrations the same way.

**What Carl sees.** Nothing, if resolved as below.

**Resolved by.** DL-3513, platform lane: B.5 `Sqlite.ts` hunks 1 and 2, plus the unmarked edit to l.77 to 91 and l.137: `if (latest < BUILD_MIGRATION_HEAD || (yield* hasPendingLoomMigrations())) yield* migrate; // loom: both ledgers` (same text as Appendix D.1 row 11).

**Checked by.** Gate 1 reads both `Sqlite.ts` rows. S2a: Loom's `Sqlite.test.ts` case "does not apply a pending Loom migration to a T3 home a running server owns" fails without the edit. `git grep -n 'BUILD_MIGRATION_HEAD ||' -- apps/server/src/persistence/Sqlite.ts` prints the marked gate.

### 6.10 The turn-start prompt moved: pi's sender-note skip and machine-named mentions

**Upstream.** #54670 (`95b847df762`, carry unread steers into Codex restarts) moved how a turn's prompt text is built into a new file, `apps/server/src/orchestration-v2/restartSteerPrompt.ts`. It runs `projectComposerContextForProvider` and `withMessageSenderNote` per message, and `promptText` replaces base's `messageText` at every use in `ProviderTurnStartService.ts`.

**Loom.** Two behaviours lived in the deleted block (trial `ProviderTurnStartService.ts` hunk @1753):
- pi gets no upstream sender note, because Loom's adapter prefixes its own author label (DL-2074; §8.2 **Upstream's sender note is skipped for pi**);
- a thread mention from another machine keeps its machine (`environmentId`, Loom #680).

The steer path in `ProviderTurnControlService.ts` (l.442 to 451) merged silently and is intact.

**How they meet.** In the trial nothing reads Loom's `messageText`, and `withMessageSenderNote` is no longer imported, so Loom's side does nothing even where it compiles. Upstream's side compiles and gives every pi turn a second author line and loses the machine on cross-machine mentions.

**What Carl sees.** Nothing changes if resolved as below. If it isn't, his pi agents read "sent by…" twice on hand-offs, and a mention of a thread on another machine loses its machine.

**Resolved by.** DL-3515, Rule D:
- take upstream's side of the hunk;
- add `environmentId?` and `senderNote?` inputs to `restartSteerPrompt.ts`;
- pass `environmentId` and `senderNote: session.driver !== "pi"` from the one call (trial l.1772).

This is a B.3 unmarked edit for the S1 core lane. Pi never carries earlier steers through this path (`supportsRestartSteerReceipts` is Codex-only), so pi's prompt stays the one message. It depends on B.9 keeping `environmentId` in `projectComposerContextForProvider`.

**Checked by.** Gate 1 reads B.3 `ProviderTurnStartService.ts` hunk 2 and the edit. S2a adds one Loom-only case: a pi turn has no upstream sender note, and a cross-machine mention keeps its envelope.

### 6.11 Pi's idle release on upstream's `checkWhenIdle`

**Upstream.** #54061 (`f0ecceace46`, keep viewed Codex threads warm) replaced the idle sleep with `checkWhenIdle(runtime, check, providerThreadId?)`. It times on `options.idleTimeoutMs ?? runtime.idleTimeoutMs` and retries the same wait on `"retry"`; `idleTimeoutFor` is deleted. #50837 (`0708252364d`) sets pi's runtime to `idleTimeoutMs: PI_IDLE_CACHE_WARMING_MS` (30 minutes, `adapter.ts` l.4169).

**Loom.** The composer gives each pi launch its own release (`sessionComposerLive.ts` l.356):
- 30 minutes short (Carl's ruling, §8.2 **Pi keeps its 30-minute idle release**);
- 2 hours for long-cache roots.

An MCP App panel wake gets a short release (`mcpAppWakeIdleMs`). `ProviderSessionManager.ts` hunks @2162 and @2241 read both values.

**How they meet.** Upstream's lines compile and ignore Loom's per-thread values. Every pi thread then gets 30 minutes: long roots lose 90 minutes of warm cache, and a panel-woken session lingers.

**What Carl sees.** Nothing if resolved as below. If not, a long-cache root he returns to after 30 minutes to 2 hours restarts pi and rebuilds its cache.

**Resolved by.** DL-3514, S1 core lane:
- add a fourth parameter `loomIdleMs` to `checkWhenIdle`, read first;
- pass `entry.mcpAppWakeIdleMs ?? entry.idleTimeoutMs` from `scheduleIdleReleaseInternal`;
- hunk @2162 takes upstream's `return "retry"`.

S1 keeps Loom's 30-minute short value. S2a deletes it as Superseded by #50837 only if `sessionComposerLive.test.ts` still asserts 30 minutes without it (B.4).

**Checked by.** Gate 1 reads hunks 2 and 3. S2a adds a `ProviderSessionManager.loom.test.ts` case: a 2-hour launch is not released at 30 minutes, and a panel wake releases at its short value. Post-deploy: a long root idle for 45 minutes still has its pi process.

### 6.12 The orchestration core this week: deferred projection writes, tear-simulation fixes, layers at the program root

**Upstream.**
- **#55130** (keep commands responsive while many agents run tools):
  - `applyStoredEvents` collects projection statements and runs one `sql.batch` per commit;
  - provider batches give way to a waiting command on the same thread;
  - parent task updates take their own lock (`parentUpdates`);
  - `checkedSteers`;
  - unread steers are requeued at recovery.
- **#53062** (tear simulation):
  - a message, run-output submit or checkpoint rollback to an archived or deleted thread is refused (trial `Orchestrator.ts` l.8346, l.13981, l.16522);
  - archiving cancels pending questions.
- **#53761:** crypto and HTTP layers are provided once at the program root (`server.ts` l.455, l.1456), and `IdAllocator.layer` now requires `SecureRandom`.

**Loom.** `applyLoomProjectionEvent` (`ProjectionStore.ts` l.3017) writes the sidecar immediately and reads upstream's thread row in two places: `rowFromThread` and the old title. Other Loom lines on these paths are intact:
- race guard, l.18174;
- steered tier, l.8799;
- DL-663, l.8818;
- run-less fork, l.9976 to 10119;
- human-stop raise, l.18412.

**How they meet.**
- The sidecar hook can run before earlier events of the same batch reach the projection. No current Loom command makes that unsafe, but nothing guards it.
- No Loom-only server source builds its own crypto or HTTP layer, so #53761 breaks only Loom tests that build `IdAllocator.layer` (B.4's list).
- No event kind the Loom rules read was removed.

**What Carl sees.**
- A message to an archived thread is refused (none happens on the cockpit today).
- Archiving closes open questions.
- Esc stops a running turn (DL-3527), but, as with the Stop button, that does not flag a Loom thread "needs guidance": the client sends `thread.stop`, and Loom's raise is wired only to `run.interrupt`. This is a named follow-up.

**Resolved by.** DL-3537: S2a flushes the deferred writes before the sidecar hook for Loom and mirrored thread events. The rest merges silently.

**Checked by.** Gate 2s reads `ProjectionStore.ts` l.2985 to 3020. S2a runs `loomProjection` and the `Orchestrator.loom.*` tests.

### 6.13 Orchestration fixes that change behaviour

**Upstream.** About fifteen fixes this week change how runs, steers, wakes and settlement behave. Every one lands in a file that carries Loom lines.

| PR | What changes | Loom line or rule it meets | Verdict |
|---|---|---|---|
| #55326 | threads stay open while restart recovery is pending | `Orchestrator.ts` (UU); Loom's recovery policy and redrive | U; Gate 1 reads |
| #55328 | a skipped recovery is shown | `RestartContinuation.ts` (silent, 3 `loom:`) | take |
| #52597 | cleanup and recovery keep a settled thread's `updatedAt` | sidebar order, rollups (DL-1715) | take; Gate 2s |
| #54073 | Stop clears approvals when the provider turn ends | `ProjectionStore.ts` (silent); the open-questions rail | take |
| #54053 | a late steer failure no longer restarts a stopped thread | mid-turn messages steer (DL-1463) | take |
| #54923 | a failed or force-stopped run with an unanswered steer unblocks messages | "an orchestrator's queued message is never jumped by a steer" | U; Gate 1 reads |
| #52745 | overlapping follow-ups all close when their wakes merge | child-finished notices that arrive together | U; S4 |
| #51994 | a delegated result the provider queued unread is re-delivered | background-job wake row | U |
| #52020 | queued wake notices follow delivery order | `runtimeLayer.test.ts` (UU, tests) | take |
| #54278 | one linked agent's queued message no longer holds others | Loom's linked-machine client (DL-3525) | U |
| #53965 | a resumed native subagent's thread un-settles while it works | children settle with their roots (DL-2721); `ShellStream.ts` (UU) | U; Gate 2s |
| #47946 | delegated usage-limit recovery survives auto-settle | `autoResumeLimitedThreads` (DL-913) | U |
| #53340 | `turn.terminal` is authoritative for root provider turns | pi's turn ending in `ProviderEventIngestor.ts` (silent) | take; Gate 2s |
| #53503 | stuck runs, checkpoint renames, worktree races | `ProviderTurnStartService.ts` (UU); the foreign-home guard (DL-2105) | U; S2a checks the guard |
| #53006 | a quiet scheduled run settles its thread at once | `ThreadSettlementService.ts` (UU); #527's settle-at-outcome rule | U; Gate 1 reads |

**Loom.** `Orchestrator.ts` (32 upstream commits, 55 `loom:`), `ProjectionStore.ts` (35, 37, silent), `ThreadSettlementService.ts` (18).

**How they meet.** None reverses a Loom rule. The trap is a union that keeps upstream's new guard but drops Loom's beside it.

**What Carl sees.** Fewer stuck threads and messages. Quiet scheduled runs rarely fire, because pi always answers (two tasks on the cockpit).

**Resolved by.** B.3 rows (core lane), plus DL-3537 for `ProjectionStore.ts`.

**Checked by.** Gate 1 reads as marked. Gate 2s reads `Orchestrator.ts` and `ProjectionStore.ts` first. S4 journeys 3 and 4.

### 6.14 V1 importer paged

**Upstream.** #54246 (`00506e68f1c`) imports a V1 transcript 50 messages at a time and skips a message whose imported turn item exists, so a pruned event no longer causes a re-import.

**Loom.** Two behaviours live in `LegacyV1ThreadImporter.ts`:
- DL-610: a Loom-origin V1 message is the agent's;
- T3: V1 `consult_thread` calls become consult cards among the messages, by time.

**How they meet.** Neither side of the four hunks compiles alone. On the cockpit the path is dead: 4,340 of 4,340 V1 threads were imported by 2026-10-07, and migration 1067 back-filled the consult cards.

**What Carl sees.** Nothing.

**Resolved by.** Rule D in B.3's rows and one unmarked consult pass (S1 core lane).

**Checked by.** Gate 1 reads hunks 1 to 3. S2a runs upstream's importer tests plus one consult-placement case.

### 6.15 The two big hunks are small

**Upstream.**
- `ProviderSessionManager.ts` @841 (131/22): #53427 deleted the `configureMcp` option, so `prepareMcpSession` is no longer a ternary; #54291 added `mcpProject`.
- `ThreadLaunchService.ts` @1610 (94/88): #53347's lint pass unwrapped an `Effect.gen`, moving the launch body two spaces left, plus #53369 and #51000's `group`.

**Loom.**
- `ProviderSessionManager.ts`: four edits inside the function:
  - the capability set `["workstream", "pull-requests"]` (P3-6, DL-2416);
  - DL-305's Loom-child check;
  - the query thread's read-only client, twice.
- `ThreadLaunchService.ts`: six spread lines (`linkedSender`, and #691's `loom` for the scheduled fire's author).

**How they meet.**
- Git paired Loom's closing `);` with an inner one of upstream's, so the 101 lines after the marker are upstream's body, not shared text.
- Taking upstream's function as is compiles and hands pi's credential `orchestration`, `worktree` and `issues`.
- Dropping the six spreads compiles and loses the author label.

**What Carl sees.** Nothing if resolved as written.

**Resolved by.** B.3 rows (S1 core lane): upstream's function or block plus Loom's edits. #703's Replay allowance (l.3765 to 3790) is outside the markers and left as it is.

**Checked by.** Gate 1 reads both rows. `git diff 4cf5a21959 -- ThreadLaunchService.ts` shows only Loom's ten lines.

### 6.16 A pi tool call that outlives its turn

**Upstream.** #51590 (`600d3dde51e`) keeps a pi tool call that reports after its turn ended (a nested call made through `ctx.executeTool`) attached to that turn and keeps the session loaded for it: an adapter-wide `openTools` map, `hasOutlivedOpenTools`, and a new idle-exit term. File: `packages/provider-pi/src/server/adapter.ts`.

**Loom.** `ffbf5234e57` (threads whose pi process dies mid-turn recover) tracks each turn's open calls in `turn.openTools`, and `finalizeTurn` ends every call still open as an error, keeping a shell's latest partial output (trial l.2365 to 2375).

**How they meet.** B.4 hunk 3 (`c@1591`) is a clean union: the two blocks write two different maps. The trap is outside the markers. Loom's loop runs on every turn end, not only when pi dies, and it ends calls through `emitToolItem`, whose merged `end` branch also deletes the call from upstream's map. A plain union compiles and quietly undoes #51590: a call that would report later is shown failed at turn end, and its later output has no turn to land on.

**What Carl sees.** Nothing, once fixed. Unfixed, a long nested tool call in a pi thread would flip to failed when the turn ends.

**Resolved by.** One filter in `finalizeTurn` (trial l.2367): end only calls upstream no longer tracks. On pi's exit upstream clears its map (l.3339) before `finalizeTurn(state, false)` (l.3372), so Loom's recovery still ends every call; on a normal turn end it leaves upstream's outliving calls alone. B.4 hunk 3 row, core lane, a DL row in the lane's range.

**Checked by.** Gate 1 reads hunk 3. S2a runs upstream's #51590 tests (they fail without the filter) and Loom's "ends a tool call still running when Pi exits mid-turn" in the new `adapter.loom.test.ts`.

### 6.17 Extension notices and Loom's background-job messages

**Upstream.** #53387 (`af524659ee4`) shows notices that arrive after a turn on that turn, and turns any pi message marked `display: true` with `role: "custom"` into an info row in the thread (`adapter.ts` l.2773 to 2787).

**Loom.** Loom's background-job extension (`apps/server/src/provider/Drivers/Pi/loomExtensionParts/backgroundJobs.ts` l.226, l.306) sends exactly such a message, `customType: "loom-bg-job"`, when a job ends or is lost: the exit line plus up to 20 log lines, so the agent can read the result. Carl sees the job's end as Loom's wake row, labelled from the `loom-jobs` status. 286 of these messages in 148 of the 647 pi sessions written in the last 7 days.

**How they meet.** Merged silently. Taken as is, every job end adds a second row carrying the log tail. Bundled pi 1.6.1 emits `message_end` for these messages (`dist/core/agent-session.js` l.1995 to 1999); not seen live.

**What Carl sees.** With the filter, no change. §8.1 asks him to confirm.

**Resolved by.** DL-3518, applied in S1: two marked lines after `const message = event["message"];` in `case "message_end"` (trial l.2772): `// loom: a background job's end already shows as Loom's wake row; no second notice with its log tail (DL-3518)` and `if (recordString(message, "customType") === "loom-bg-job") return;`. B.4 row "edit @2772", core lane. Late notices from Loom's other extensions are unaffected (none use `ui.notify`).

**Checked by.** Gate 1 reads the row. S4: an agent starts a job with `bg_start`, waits, and the thread shows one wake row and no log-tail row.

### 6.18 Pi's test suite moved to upstream's harness

**Upstream.** #55179 (`b74d298a260`) rebuilt `packages/provider-pi/src/server/adapter.test.ts` on `AdapterHarness` and a shared `fakePi.testkit.ts` (-2.6k lines). `makeFakePi` is now a function; `openRuntime`, `makeAdapter`, `modelSelection` and `runtimePolicy` are gone.

**Loom.** Three Loom-only tests, each the only test of its behaviour: "pins the session while a background job runs and names the job on its wake", "ends the session in error when Pi exits while a Loom background job runs", "ends a tool call still running when Pi exits mid-turn". Also #655's refused-Compact rows, unmarked inside B.4 hunk `c@2558` (trial l.2667 to 2690).

**How they meet.** All four `adapter.test.ts` hunks are old-harness Loom code against upstream's rewrite. Upstream's merged case "fails a compact Pi rejects before starting" now asserts that "Nothing to compact" fails, the opposite of #655.

**What Carl sees.** Nothing.

**Resolved by.** Rule T, DL-3512: take upstream's side of all four hunks. Re-home the three tests and #655's two "completes a compact Pi refuses…" rows into a new Loom-only `packages/provider-pi/src/server/adapter.loom.test.ts` on upstream's harness. Point upstream's first failed-compact row at `"No model selected"`, marked. Core lane writes the file; if S1 runs short it moves to S2a, never dropped.

**Checked by.** Gate 1 reads the four rows; S2a runs `packages/provider-pi`.

### 6.19 Background compaction for pi behind a Labs switch

**Upstream.** #52992 adds a Labs switch, `backgroundCompactionEnabled` (default off, `packages/contracts/src/settings.ts`). #53064 extends it from Codex to Pi and OpenCode; #55044 keeps it available for delegate follow-ups. With the switch on, T3 compacts a copy of the pi session and hands the summary to its pi extension, which installs it at pi's next compaction (`PI_T3_PREPARED_COMPACTION_COMMAND` and `PI_T3_COMPACTION_POINT_STATUS` in `packages/provider-pi/src/server/mcpExtensionSource.ts`, about 300 lines in `packages/provider-pi/src/server/adapter.ts`, a stamp in `apps/server/src/orchestration-v2/ProjectionStore.ts`).

**Loom.** Pi's adapter (UU, 65 `loom:`) and extension (UU, 18 `loom:`: hidden tools, `post()` instead of `fetch`, no returned system prompt) carry Loom's edits beside the new code. Loom's refused-Compact handling (`030c4a86a36`) lives in the same adapter.

**How they meet.** These are conflicts only; nothing runs while the switch is off (`input.backgroundCompaction ?? Effect.succeed(false)`). The trap is the extension string. Upstream's new commands must survive B.4's resolution of Loom's `post()` and hidden-tools hunks, or the extension fails to load in every pi thread.

**What Carl sees.** One more Labs switch, off, now worded for "harnesses" rather than Codex. Pi threads are unchanged.

**Resolved by.** Taken as shipped, off: no Loom edit. B.4 hunk rows in `mcpExtensionSource.ts` and `adapter.ts` (core lane).

**Checked by.** S2a: `packages/provider-pi` tests and `mcpExtensionSource.test.ts`. S4: a pi turn loads the extension (tools listed, no "t3-code MCP unavailable" notice). Turning the switch on for pi is a separate goal (follow-up).

### 6.20 Pi's Fast option and regenerated thread titles

**Upstream.** #40919 offers a **Fast** service tier for Anthropic's Claude Fable 5.2, Mythos 5.2 and Opus 5.5 on pi (`PI_ANTHROPIC_FAST_MODE_MODELS`; `modelCapabilities.ts`). The extension then sends `speed: "fast"` on the Messages API. #52940 rewrites the title-regeneration prompt to name the thread's whole body of work, splits the request budget evenly across user messages, and drops agent-sent server notices and `/compact` from the title's input (`packages/provider-core/src/server/textGenerationPrompts.ts`, `threadTitleContext.ts`).

**Loom.** `modelCapabilities.ts` carries no Loom line. The extension (UU) does. The title files carry Loom's emergent-goal prompt (`textGenerationPrompts.ts` l.555 to 563), which is separate from titles, and DT-67's title keep (`useComposerSend.ts`).

**How they meet.** Fast rides in B.4's extension hunks. Titles merge silently. Loom's child-finished notices are agent-sent server messages, so they now stay out of title input, which is good for Loom.

**What Carl sees.** A Fast choice in the pi picker for his tier models, Standard by default. Anthropic prices fast mode higher, and it is not verified that his hub forwards `speed`. "Regenerate title" names the whole thread.

**Resolved by.** Taken as shipped.

**Checked by.** S4: the picker shows Fast on one of the three models. A post-deploy check reads one Fast turn's cost (follow-up).

### 6.21 `IdAllocator.ts`: Loom's digest ids beside upstream's UUIDv7 event ids

**Upstream.** #52984 (`72a0d164e0e`) allocates event ids as `event:<UUIDv7>` from `SecureRandom`, so the allocator layer now requires `SecureRandom`. #54685 (`14ecb95065d`) shortens run-attempt and root-node ids with a 22-character `compactDigest` and adds `derive.pendingProviderThread`, which `Orchestrator.ts` now calls in three places. #53673 (`5e0bf72c0bf`) de-exported `deriveProviderThread`.

**Loom.** Every derived id is `deriveId`: the kind plus a 32-hex digest, so a parent id fed back in never compounds. Random ids carry only their uuid. **Re-imported provider thread ids take Loom's digest form** (`deriveReimportedProviderThread`, trial l.270 to 275: untouched).

**How they meet.** B.4 `c@325`: taking upstream's three `compactDigest` lines compiles and gives new attempts and roots a second id form. `c@386`: upstream's event allocator does what Loom's did, and adds time order. Loom-only `IdAllocator.loom.test.ts` imports `deriveProviderThread`. Five Loom-only tests provide the allocator layer without `SecureRandom`. Upstream's merged `IdAllocator.test.ts` asserts upstream's id forms and a 40-character bound; Loom's run attempt is 44.

**What Carl sees.** Nothing.

**Resolved by.** Core lane: Loom's derive lines kept, `pendingProviderThread` taken verbatim (bounded, 38 characters), upstream's event allocator taken (Superseded). The `deriveProviderThread` export is restored with a marked line (**Restore an `export`**). S2a adds `NodeCrypto.layerSecureRandom` to the five Loom-only tests and re-points upstream's id-form test (Rule T).

**Checked by.** Gate 1 reads `c@325`; S2a runs `IdAllocator.test.ts` and `IdAllocator.loom.test.ts`.

### 6.22 Usage and tokens

**Upstream.** #55115 (`7c2aab93e2e`) records Claude's thinking tokens and splits the Usage page's token bar into "Thinking" and "Other output" (`usageBreakdown.ts`, `usageMerge.ts`); it bumps the scan cache to v19. #49835 (`243ff439fa0`) adds a client setting `usageLimitsShowUsed` ("Show usage consumed", default off). #55339 (`349fb6fb16`, the target) averages pooled accounts' weekly limits into one expandable row in thread details. #55323 (`8cb9a589864`) shows agent memory when macOS warns of low memory.

**Loom.** The hub reader with its last-good-reading rule (DL-2080, DL-2081) and the `enabledSource` guard. Usage readings and off-turn usage (migrations 1073, 1076, #711), the subscription poller (#717 open), the cache fuel ring, the Context panel and spend chips.

**How they meet.** No wire field Loom reads changes: `reasoningTokens` already existed, and no `packages/contracts` usage file changed. Upstream did not touch `cliproxyApi.ts`; `UsageLimitSources.ts` got one suppression comment. The guard (l.449) and carry-forward (`cliproxyApi.ts` l.266 to 280, l.753, l.808) are intact. Loom's fuel ring, Context panel, spend chips and economics ledger do not read `reasoningTokens`. The scan-cache bump re-parses only Claude transcripts (1.3 MB on the cockpit).

**What Carl sees.** Usage page: pi's tokens split into "Thinking" and "Other output". Pi already records reasoning, and `provider-pi/src/server/usage.ts` l.82 maps it. Thread details: one averaged weekly row for the hub's pooled accounts, expandable. Settings: a "Show usage consumed" switch, off. The memory warning does nothing on the Linux cockpit: the process registry is only built on darwin (`apps/server/src/process/agentScope.ts`).

**Resolved by.** Taken as shipped; **Usage (unchanged)** stands. Two `require-error-cause` suppressions are owed in S2a (`UsageLimitSources.ts` l.444, `cliproxyApi.ts` l.657 to 659).

**Checked by.** Post-deploy: the Usage page shows the split and the hub's usage bars still fill.

### 6.23 Scheduled-task gate scripts

**Upstream.** #50365 (`1e37ea4d893`, with #53283, #54639, #54981) adds an optional shell command a scheduled task runs before each timed run (not Run now, not webhook deliveries), in the task's project folder or bound worktree, with a 60 s timeout: exit 0 starts the agent, anything else skips that occurrence. Files: `packages/contracts/src/scheduledTask.ts` (`gateScript`), migration 135 (`ALTER TABLE scheduled_tasks ADD COLUMN gate_script TEXT`), `checkGate` in `apps/server/src/scheduledTasks/ScheduledTaskService.ts`, a field in Settings → Scheduled tasks on web, desktop and both phone apps. Despite its title, the PR changes no text a pi thread reads: its "trim boundary MCP/prompt payloads" is `deferMcpTools: "proxy"` for non-Claude ACP registry agents, fx and Kiro.

**Loom.** Loom PR #691 (a scheduled-task prompt's label names the task and the thread that scheduled it) added `prompt_author_thread_id` (Loom migration 1075) and its lines in `ScheduledTaskService.ts`.

**How they meet.** Two conflict hunks, both unions: @818 (`prompt_author_thread_id = excluded…` beside `gate_script = excluded…`) and @1938 (Loom's `promptAuthorThreadId` block beside upstream's `gateScript` block). Every SELECT, INSERT and decode list already holds both (trial l.620/628, 664/672, 759/767, 786/794, 1963/1973). The two migrations are in separate ledgers. Gate scripts are human-set only: `schedule_task`'s input (`OrchestratorMcpSaveScheduledTaskInput`) has no such field, and upstream's `docs/internals/04_environment-auth.md` says agents cannot set one, so Loom's `scheduling` toolset is unchanged.

**What Carl sees.** An optional, empty "Gate script" field in the scheduled-task editor. His two scheduled tasks (both enabled, no webhooks) get a null column and fire exactly as before.

**Resolved by.** Rule U in B.3's `ScheduledTaskService.ts` rows; S1 core lane.

**Checked by.** S2a runs `ScheduledTaskService.loom.test.ts` (#691's author label) and upstream's `ScheduledTaskService.interval.test.ts`; S4 opens the editor and sees the empty field.

### 6.24 MCP servers in Settings: warnings, turn-off, dismissal sync

**Upstream.** #54291 (`50fa02dd911`) moves MCP startup warnings out of chat into Settings → Tools, with a marker on the Settings gear (`McpStartupFailure`, `packages/contracts/src/server.ts`). #52997 (`f19f5594bbd`) lets a sign-in notice turn an agent's own MCP server off (`disabledAgentMcpServers`). #51141 (`a39ddcb5dfe`) keeps a dismissed sign-in prompt dismissed on every device.

**Loom.** Pi only. Loom's extension reports a failed `t3-code` connection as a notice ("t3-code MCP unavailable: …", `mcpExtensionSource.ts`), which reaches the chat during a turn.

**How they meet.** They do not: all three are fed only by `ClaudeAdapterV2.ts` and `CodexAdapterV2.ts`; no pi file produces a startup failure or a sign-in notice. #53387 shows pi extension notices that arrive just after a turn but deliberately not startup ones, so a pi thread reports MCP trouble as before. The Tools page stays hidden unless the gateway is on, a server is saved, an agent server is turned off, or an agent reports a failure (`useHasMcpGatewayEnvironment`, trial `useAvailableSettingsSearchItems.ts` l.32); none holds on the cockpit.

**What Carl sees.** Nothing new: no Settings warnings, no gear marker, no Tools entry. Labs → MCP gateway is still off by default (`mcpGatewayEnabled` `false`) and absent from his settings, as are `mcpServers` and `threadGroupsEnabled`.

**Resolved by.** Taken as shipped; no Loom edit. Making pi read the page's servers is DL-3253 (§8.2).

**Checked by.** S4: Settings shows no Tools entry and Labs shows MCP gateway off.

### 6.25 `notifyOnCompletion` and Loom's child-finished notices

**Upstream.** #53290 adds an optional `notifyOnCompletion` to `t3_thread_launch` (`apps/server/src/mcp/toolkits/project/tools.ts` l.199, `handlers.ts` l.250, l.695, l.723). Best effort, it queues one message to the caller when the launched thread's first run and its delegated work end; it is dropped on restart.

**Loom.** `ProjectToolkit` is in `UPSTREAM_WITHHELD_TOOLS` (`apps/server/src/mcp/toolkits/workstream/families.ts` l.152 to 157), so no Loom thread can call `t3_thread_launch`. Workstream children report through Loom's own notices.

**How they meet.** They cannot: the tool is withheld by construction, which this pull verified. Only outside MCP clients and the CLI can set the flag. Its description adds a few bytes to `agentContextBudget.json` (UU, upstream's values; R14).

**What Carl sees.** Nothing.

**Resolved by.** Taken as shipped.

**Checked by.** S2a: `families.test.ts` passes, so the toolkit stays withheld.

### 6.26 The status poller and the automatic pull

**Upstream.** #51898 adds an idle back-off (polls that find nothing wait longer, up to five minutes) and trace sampling of idle polls to the per-folder poll loop in `apps/server/src/vcs/VcsStatusBroadcaster.ts`. #52950 and #54184 move the automatic pull's checks into `GitWorkflowService.autoPullDefaultBranch`, now called by the poller and by startup (`serverRuntimeStartup.ts:274`).

**Loom.** One poller per repository instead of one per folder (DL-1614, DL-2102, DL-2548), and a foreign-home guard on the automatic pull (DL-81, DL-188, DL-191). A dev instance seeded from the cockpit's data must never pull the cockpit's checkouts.

**How they meet.** Upstream's 123-line per-folder loop is the hunk Loom deleted. The pull body upstream rewrote is where Loom's guard sat. The driver's `git pull` has no guard of its own (`GitVcsDriverCore.ts:6074`), so if the guard is dropped, nothing fails.

**What Carl sees.** Nothing. Idle worktrees keep polling at the normal interval; the back-off is a follow-up.

**Resolved by.** DL-3528, platform lane:
- B.5 drops upstream's loop (hunk 3).
- Hunk 2 takes upstream's pull body.
- The guard goes inside `autoPullDefaultBranch` (unmarked edit in `apps/server/src/git/GitWorkflowService.ts`), returning `"foreign-home"`.
- One marked line brings upstream's trace sampling to Loom's loop.

**Checked by.** Gate 1 reads hunks 2 and 3 and the `GitWorkflowService.ts` edit. S2a:
- rebuilds Loom's guard test as `GitWorkflowService.loom.test.ts` (DL-3512);
- drops upstream's idle back-off test;
- changes the routine-span test's wait to 36 seconds to clear the poll jitter.

### 6.27 VCS: merge queue and worktree setup

**Upstream.** #53898: Merge joins a repository's merge queue when it has one, and the pull request panel shows the queue state and position. #54929: sending in New worktree mode no longer waits for Git status; the server picks the base or refuses with "Select a base branch before sending in New worktree mode.", and the setup card gains a "Checking project" step.

**Loom.** `pnpm ship` merges with `gh pr merge --merge --admin` (`scripts/ship.ts:286`). The setup readiness file `t3code-setup-state.json` is written by `ProjectSetupScriptRunner.loom.ts`.

**How they meet.** They don't:
- `QuinRiva/loom` has no merge queue and auto-merge is off.
- #54929 touches neither setup-runner file, nor `WorktreeMcpService.ts`.
- The setup script still runs before the agent's first turn (`WORKTREE_SETUP_STAGE_ORDER`).

**What Carl sees.** In another repository with a merge queue, Merge queues the pull request and shows its position. New worktree sends start sooner, with a short "Checking project" step. Loom's own pull requests and the setup-state file are unchanged.

**Resolved by.** Taken as shipped; no Loom edit.

**Checked by.** S4: one New worktree send in a project with a setup script; the setup-state file reads `succeeded` before the agent's first tool call.

### 6.28 Carl's keybindings file at first boot

**Upstream.** #50351 adds a default: Esc stops a running turn (when the composer is empty or focus is outside an editor). #54942 moves the Usage page's month and quarter shortcuts on a Mac to Cmd+Alt+3/4. On first boot it replaces a saved Cmd+Shift+3/4 rule with the non-Mac version.

**Loom.** #665 re-sorts saved default shortcuts into the default order, so an older file behaves like a fresh install (DL-2670).

**How they meet.** Both rewrite the file at first boot in the same block, `apps/server/src/keybindings.ts` @601. Taking Loom's side alone silently skips the replacement. Taking upstream's alone loses #665's order on Carl's 107-rule file.

**What Carl sees.**
- His `keybindings.json` gains Esc, which stops a turn and is on by default (DL-3527). He can remove it in Settings → Keybindings.
- On a Mac, the month and quarter shortcuts become Cmd+Alt+3/4. With the Usage page open, those keys switch the period instead of jumping to thread tab 3 or 4 (accepted; follow-up).
- Linux and Windows are unchanged.

**Resolved by.** Rule D, platform lane: B.5 `keybindings.ts` hunk @601 applies upstream's replacement, then Loom's sort.

**Checked by.**
- Gate 1 reads @601.
- S2a: `keybindings.test.ts`, with upstream's new test changed to expect default order.
- Post-deploy: Carl's file holds `escape` → `thread.stop` and `mod+shift+3` with `usagePageOpen && !isMac`.

### 6.29 Compaction and thread search (issue #598)

**Upstream.** #54689 rebuilds Settings → Reclaim database space (and `t3 doctor`) around a `rewrite` step that runs at the requested restart and finishes once started (`apps/server/src/persistence/DatabaseMaintenance.ts`).

**Loom.** Compaction renumbers rows, so Loom's thread-search index must be rebuilt afterwards. One line does it, `rebuildThreadSearchIndex` (doc 38 §4.4).

**How they meet.** Loom's line sits in the block upstream restructured. Dropping it compiles and passes every test unless #670 has landed.

**What Carl sees.** Nothing if resolved. If the line were lost: after the next Reclaim or `t3 doctor`, thread search (the sidebar and `thread_search`) returns the wrong threads.

**Resolved by.** Rule D, platform lane: B.5 `DatabaseMaintenance.ts` hunk @360 puts Loom's line inside `rewrite`, after `rebuildMessageSearch`. This is issue #598's merge work.

**Checked by.** Gate 1 reads @360. If #670 has landed, its assertions in `DatabaseMaintenance.test.ts` fail when the line is missing (S2a runs it); otherwise #670 lands after the pull.

### 6.30 Dev tooling: `migrate-dev-db`, the dev runner and `Replay (dev)`

**Upstream.** #52391 keeps a fork of an archived thread in dev seeds (`memberIsVisible` in `apps/server/scripts/migrate-dev-db.ts`). Nothing changed in `scripts/dev-runner.ts`, `apps/server/src/dev/` or the port and home rules. No new table needs adding to `PER_INSTANCE_TABLES`.

**Loom.**
- `migrate-dev-db`'s `--root`, its `$T3CODE_HOME` default and the shared slice code in `threadTreeSlice.loom.ts`.
- Replay (dev) on seeded dev instances (Loom #703): `ProviderInstanceRegistryHydration.ts` adds the dev-only driver, and `ProviderSessionManager.ts` l.3765 to 3790 lets that one launch past the foreign-home guard.

**How they meet.** Only in `migrate-dev-db.ts`: Loom's fallback copy is rebuilt on upstream's `memberIsVisible`. Replay's files are unchanged upstream or outside the conflict markers.

**What Carl sees.** Nothing.

**Resolved by.** Rule D, platform lane: B.5 `migrate-dev-db.ts` hunks @173 and @267.

S3 cuts its boot slice with the running release's `migrate-dev-db`. The merged script would migrate the snapshot to 137 itself, so the boot would measure no first-boot migrations. The running release's leaves the slice at 133, like the cockpit.

**Checked by.**
- Gate 1 reads @173.
- S2a: `migrate-dev-db.test.ts` (includes #52391's case).
- S4: confirms one Replay (dev) turn runs to Done on a seeded dev instance before relying on free turns. That Replay works is a code reading, not a run.


---

**Links, sign-in and what leaves the machine**

### 6.31 Linked environments are always on

**Upstream.** #52140 deletes the server setting `linkedEnvironmentsEnabled` (`packages/contracts/src/settings.ts`), its Settings → Labs row on web (`apps/web/src/components/settings/LabsSettingsPanel.tsx`) and phone (`apps/mobile/src/features/settings/ThreadSettingsSections.tsx`), and every gate that read it. The only off switch left is a managed policy file (`limits.linkedEnvironments: false`). `PeerLinks` now exposes `disabled?: string` (the policy's sentence, `$U:apps/server/src/peer/PeerLinks.ts` l.104) instead of `enabled: Effect<boolean>`. The 403 a peer answers is reworded and lower-cased (`$U:apps/server/src/peer/PeerMcpClient.ts` l.139 to 143).

**Loom.** `apps/server/src/loom/link/LoomLinkClient.ts` (Loom-only, Loom's cross-machine threads): trial l.96 and l.105 call `links.enabled`; l.28 to 29 tell the agent to "turn it on in Settings → Labs"; l.59 pins pull 18's "off there" string (DL-3143). Its other upstream calls (`transportFailure`, `names`, `call`, the "did not answer at" and HTTP 5xx wordings) are unchanged at `U`. Tests: `crossing.test.ts` l.684, l.714, l.719, l.721 and `capabilities.test.ts` l.73 set the retired key.

**How they meet.** `LoomLinkClient.ts` stops compiling, outside any conflict marker; no import check sees it. Pull 18's pinned off-there match silently stops matching, so the agent reads upstream's raw sentence instead of Loom's.

**What Carl sees.** The Labs switch disappears on web, and on the phone once the app is rebuilt. His was already on, so nothing else changes. The cockpit's one live full-access link to another of his machines keeps working. No migration touches sessions or links, so no device is signed out. He loses the one-click kill switch: stopping cross-machine work now means **Forget** on the link.

**Resolved by.** DL-3525, platform lane: three unmarked edits in `LoomLinkClient.ts` (`b05-server-platform.md`). Core lane: in `ProviderSessionManager.ts` hunk @3831, drop the `openedWithLinkedEnvironments` line. S2a: the two test files.

**Checked by.** S2a's re-homed `crossing.test.ts` case (it pins the new off-there string); S4 journeys L1, L2.

### 6.32 Nothing new leaves the cockpit

**Upstream.** Always-on links (#52140); relay and T3 Connect work (#51174, #50824, #42477, #53908); the dictation clean-up model (#53104, `$U:apps/server/src/speech/cleanup/CleanupTagger.ts` l.28 to 32).

**Loom.** The cockpit is not linked to T3 Connect: `userdata/secrets` holds no `cloud-relay-url` or `cloud-relay-environment-credential`. Loom's web build carries no T3 Connect config (the running release's `publicConfig-*.js` has an empty `clerkPublishableKey`); the phone app is built from a fresh checkout with no relay or Clerk variables.

**How they meet.** No trap. Always-on links only talk to machines already linked. The only new outbound address in the week's server and client code is `github.com/anomalyco/hex/…/HexCleanupTagger-3-onnx.zip` (27 MB), fetched the first time someone dictates English through the server; audio stays on the machine that transcribes.

**What Carl sees.** Nothing: no T3 Connect sign-in prompts, no relay connection, no new traffic at server start.

**Resolved by.** Taken as shipped; no edit.

**Checked by.** S4 journey V2 (nothing downloaded at start); L4 (no T3 Connect sign-in on the phone).

### 6.33 Pairing, access errors and the relay clean-up

**Upstream.** #51174 adds an optional session-bound pairing code and **Pair directly**, only on routes found through T3 Connect. #49759 names why access failed (`session_expired`, `session_revoked`) and adds a client probe for direct bearer connections (`packages/client-runtime/src/connection/driver.ts`). #50824 and #42477 cap and clean up upstream's hosted relay (`infra/relay`, push registration; no `apps/server` file in #42477). #52223 offers **Reconnect** for an offline saved machine.

**Loom.** `driver.ts` carries Loom's probe for cookie sessions on the primary server (`reclassifyEstablishmentFailure`), which turns a rejected sign-in into a sign-in prompt instead of endless reconnecting. One conflict hunk @361 (B.9).

**How they meet.** The two probes never act on the same connection (bearer versus cookie). A union that drops Loom's catch compiles and silently brings back the spinner for every one of Carl's browsers.

**What Carl sees.** A browser whose session expired or was revoked still shows "… session has expired. Sign in again to reconnect." Pairing URLs, token scopes, `node apps/server/src/bin.ts pair`, `T3CODE_DEV_AUTH_TOKEN` and the dev-verify recipe are unchanged (`pair.ts` changed only where its HTTP client comes from; `scripts/dev-runner.ts` untouched). No device is signed out.

**Resolved by.** B.9 row for `driver.ts` (platform lane): take upstream's block, wrap its `opened.ready` in Loom's `Effect.catch(reclassifyEstablishmentFailure)`. The rest taken as shipped.

**Checked by.** Gate 1 reads the `driver.ts` hunk; S4 journeys L3, L5.

### 6.34 The week's auth hardening

**Upstream.** Inside #53062 (tear-simulation fixes):
- A signed session token with a third `.` segment is malformed (`apps/server/src/auth/SessionStore.ts`).
- A payload signature must be canonical base64url (`PayloadSigner.ts`).
- Approving a T3 Connect device is one atomic step under a lock (`PairingGrantStore.ts`, `EnvironmentAuth.ts`).
- MCP OAuth refuses a resource URL with a query or userinfo, and refuses peer-link sign-ins while links are off (`McpOAuth.ts`).

Elsewhere, CORS allows `content-encoding` for gzip trace uploads (#50503), MCP icon lookups stay on local ports (#52005), and review diffs run git with hardened config (#53376).

**Loom.** No `loom:` line in any of these files; they merged silently. Loom's MCP resource is `${origin}/mcp` with no query (`McpOAuth.ts` l.80). Loom's builds carry no T3 Connect configuration.

**How they meet.** Not at all. Tokens and signatures the server already issued are two-segment and canonical, so they still verify.

**What Carl sees.** Nothing. A browser over the tunnel or tailnet keeps its session; the phone needs no re-pairing for this (its separate expiry on 15 Dec is unrelated).

**Resolved by.** Taken as shipped.

**Checked by.** S4: an existing browser session over the tunnel stays signed in after the switch, and a fresh pairing link works.

### 6.35 The trace file

**Upstream.** Two changes pull in opposite directions:
- #55202 stamps every RPC span with `user_agent.original` (up to 256 bytes) and `t3.client.surface` (`apps/server/src/observability/RpcInstrumentation.ts`, now `makeRpcInstrumentationLayer`, called per socket from `ws.ts`).
- #50503 has the browser drop fast routine spans before uploading (one in 256 kept, gzip), and #51898 and #54328 sample idle polls.

**Loom.** Issue #612: the local trace file holds about 15 minutes of history on the cockpit, about 30% of it forwarded client spans. `RpcInstrumentation.ts` merges silently with Loom's 24 `loom:` lines (its ws methods in the aggregate map); trial `ws.ts` l.4998 calls the new factory. Open PR #679 shares no file.

**How they meet.** In size only. Which change wins is not measurable before the deploy.

**What Carl sees.** Nothing in the app.

**Resolved by.** Taken as shipped.

**Checked by.** A post-deploy check (follow-up).


---

**Shared packages**

### 6.36 The client settings patch became a type

**Upstream.** #54323 deleted the hand-written `ClientSettingsPatch` struct in `packages/contracts/src/settings.ts` and replaced it with `export type ClientSettingsPatch = Partial<ClientSettings>;` (trial l.669).

**Loom.** Loom's side of the one `o@2493` hunk (100 lines) is that deleted struct, with `...LoomClientSettingsPatchFields, // loom:` as its first key (`settings.loom.ts` l.129 to 136). All 91 keys of the struct are keys of `ClientSettingsSchema` or of `LoomClientSettingsFields`, which the schema already spreads (l.445). So the hunk is a deletion, not a move.

**How they meet.** Keeping Loom's side fails the type check: there would be a second `ClientSettingsPatch`, and `ReadAloudSettings` is no longer imported. Dropping it leaves three small breaks outside the marker: an unused import (`settings.ts` l.22), an unused export (`settings.loom.ts` l.129 to 136), and a test that decodes what is now only a type (`settings.loom.test.ts` l.7, l.16, l.89 to 91). Every standing settings ruling is outside the hunk and intact:
- `autoResumeLimitedThreads: true` at l.1577 to 1578.
- Pi off the disabled-by-default list and its default instance on, at l.2010 to 2017.
- Pi text generation at l.1672 to 1676.
- `...LoomModelPreferenceFields` at l.405 (and `shared/src/serverSettings.ts` l.500).
- `contextWindowMeterEnabled: true` at `settings.loom.ts` l.126.
- `followUpBehavior` `steer` at l.572 to 573.

**What Carl sees.** Nothing. Loom's five client settings (Workstream auto-open, the three context views, the context meter) still save per device.

**Resolved by.** DL-3523 (Superseded). B.9's `settings.ts` row and its three unmarked edits; S1 platform lane.

**Checked by.** Gate 1 reads the row. S2a runs `vp run check packages/contracts` and `settings.loom.test.ts`.

### 6.37 The wire this week: nothing removed

**Upstream.**
- `packages/contracts/src/rpc.ts` adds one method, `issues.summaries` (read scope). `cancelHandoff` gains an optional `handoffId` (#51141).
- `orchestrationV2.ts` adds one command, `thread.group.set` (#51000). It emits the existing `thread.tags-updated`.
- The shell row gains `group` and `latestRunQuiet`. The event base gains `cleanup` (#52597).
- No HTTP endpoint, event kind or item kind is added or removed. Upstream put its two new row fields into the patch schema (trial l.2810, l.2851) and the wire policy (`orchestrationV2ShellWire.ts` l.84, l.121) itself.

**Loom.** Pull 18's shell rulings are intact:
- `loom: true as const` is the first key of upstream's `omission` object (`client-runtime/src/state/shell.ts` l.1198, once).
- `openQuestions` and `workstream` are in the patch schema (`orchestrationV2.ts` l.2858 to 2859) and the wire policy (l.128 to 129).
- Loom's three shell-item spreads lead `OrchestrationV2ShellStreamItemBase` (l.2977 to 2980).
- Loom's domain events spread the event base (l.2445), so they carry `cleanup`.

**How they meet.** No trap. An old phone app or a stale browser tab gets two extra row fields and drops them on decode, since struct decoding ignores unknown keys. It never sends the new command or calls the new method. Its sparse-settings digest no longer matches (new defaults), so it falls back to full settings, as pull 18 noted.

**What Carl sees.** Nothing new from the wire itself.

**Resolved by.** §8.2 **The shell wire**. No row needed.

**Checked by.** Gate 2s reads `orchestrationV2.ts` (893 lines of churn). An S4 journey: a `loom-ask` question appears on its sidebar row without a reload.

### 6.38 Thread links: two upstream fixes hide behind Loom's array

**Upstream.** In `packages/shared/src/threadLinks.ts`:
- #52410 makes a thread URL before `?` a link.
- #53366 keeps a thread URL that runs on into a longer URL as written.

Both change the bare-link look-ahead and add `TRAILING_PUNCTUATION`. #53431 adds `appOrigins` to `parseThreadLinkHref` for links a chat message renders.

**Loom.** #686's `setPageThreadLinkOrigin` (trial l.119) builds the patterns per origin, so links Loom copies on its own server paste and render back as thread links. `apps/web/src/loom/shareOrigin.ts` imports it.

**How they meet.** Git kept Loom's pattern array below hunk 1's marker (trial l.90 to 98), and that array has the **old** look-ahead. Taking Loom's side compiles and silently drops both fixes. Hunks 2 and 3 rename Loom's caller to upstream's `parseHostedThreadLinkPath` and put Loom's prefix check before upstream's `appOrigins` branch. Upstream's `appOrigins` does not replace Loom's mechanism: it covers a rendered link, not composer paste or `hasThreadLinks`.

**What Carl sees.** With the fix: thread URLs before a question mark become links, and Loom links still paste as chips.

**Resolved by.** B.9's three `threadLinks.ts` rows, plus the edit at trial l.96 to 97; S1 platform lane.

**Checked by.** Gate 1 reads all three rows (`grep -c TRAILING_PUNCTUATION` is 2). S2a runs `threadLinks.test.ts`. An S4 journey.

### 6.39 An expired sign-in must still say so

**Upstream.** #49759 wraps open, synchronise and `ready` in `packages/client-runtime/src/connection/driver.ts` in one `Effect.gen`. For a bearer-token direct connection whose socket fails, it probes the ticket endpoint for the real auth error (`probeDirectBearerHandshakeFailure`, trial l.312).

**Loom.** `reclassifyEstablishmentFailure` (trial l.238, Loom's cookie-auth work) probes a cookie-session connection over HTTP and turns a rejected session into "blocked on sign-in". For any other connection it returns the error unchanged (l.239 to 246).

**How they meet.** The hunk at l.361 puts Loom's catch on `session.ready` against upstream's restructured block. Taking upstream's side compiles and drops Loom's catch.

**What Carl sees.** If Loom's catch is lost, a browser whose cookie expired shows a reconnecting spinner for ever instead of "Sign in required".

**Resolved by.** Rule D. Take upstream's block. Inside the gen, replace `yield* opened.ready;` with `yield* opened.ready.pipe(Effect.catch((error) => reclassifyEstablishmentFailure(prepared, error)));` and Loom's comment. Upstream's outer `catchIf` stays. B.9's `driver.ts` row; S1 platform lane.

**Checked by.** Gate 1 reads the row. S2b runs `connection/presentation.test.ts`. An S4 journey.


---

**Web: workstreams, sidebar, settings**

### 6.40 Thread groups beside workstreams

**Upstream.** #51000 (EXPERIMENTAL, 100 files) and about 45 follow-ups, including the phone's collapsible groups (#54214) and the Labs explanation (#55137). A group is `{ id, name }` in an optional `group` field on the thread, held in the thread's `payload_json`, so there is no table and no migration. One group per thread, joined across projects and linked machines by id. Users create groups from the sidebar menu, by dragging, or with "New thread in group". With the switch on, a user's fork and a thread an agent launches through `t3_thread_launch` or `create_threads` join the caller's group (`apps/server/src/mcp/spawnGroup.ts`). The switch is `threadGroupsEnabled`: server-wide, default **off**, in Settings → Labs → Beta. Off, clients strip `group` from shells (`threadShell.ts` trial l.456 to 515), the server refuses `thread.group.set`, and `t3_thread_group` is hidden.

**Loom.** No Loom line meets groups by meaning. Loom children are never sidebar rows, because upstream's `isListedThreadLineage` drops `subagent` lineage. They are never grouped either: `newGroupFor` (`threadGroups.ts`) refuses them, and `workstream_spawn` dispatches Loom's own `thread.spawn`, which never reaches `spawnGroup.ts`. Loom's sidebar rules run before grouping: `sidebarTopLevelThreads` and the inbox rule go into `partitionThreadList` (`Sidebar.tsx` trial l.741, l.749), and headings come after (l.2449 to 2515).

**How they meet.** Grouping sits beside the project scope inside each shelf. A grouped Loom root is one outline row that keeps its rollup badge and goal count; its children stay off the list, as today. A workstream and a group cannot disagree visibly. No Loom feature is equal to groups, so none is retired.

**What Carl sees.** One "Thread groups" row in Labs, off; the same on the phone. On the cockpit, 0 of 8,988 threads have a group.

**Resolved by.** DL-3526: take as shipped, off, no Loom hunk. The zone files keep upstream's group code whole. The two problems that appear only with the switch on are in `follow-ups.md`.

**Checked by.** S4 journeys 1 and 2.

### 6.41 Upstream's Subagents panel lists Loom's children

**Upstream.** #49751 adds a right-panel Subagents tab, a palette action "Show subagents", and a Lineage toggle (#55255). #54172 shows subagents inline with a turn's work. The panel reads the parent's `orchestration_v2_projection_subagents` rows plus every descendant thread whose `lineage.relationshipToParent` is `"subagent"` (`threadSubagents.ts`, `threadShell.ts` trial l.1130 to 1182).

**Loom.** Every Loom child carries that lineage: `makeLoomChildThread` in `Orchestrator.loom.ts` sets `relationshipToParent: "subagent"` with its `parentThreadId`. That covers 7,754 of the cockpit's 7,756 such threads.

**How they meet.** On a root with children, the panel and the palette action become available (`ChatView.tsx` trial l.2433 to 2456, `RightPanelTabs.tsx` trial l.495 to 504). The phone's Agents view lists them too (`ThreadAgentsSheet.tsx` trial l.111 to 135). Loom rows get no Stop button, because `resolveOverviewSubagentStopTarget` keys on `sideThreadKindOf`, which Loom's exemption makes null. Nothing shows inline in the parent's timeline. Inline rows come from parent-side subagent records, which Loom never writes, and pi on the cockpit writes none because Carl's pi has the `pi-subagents` extension off (the table has 0 rows). The tab opens by itself only if the per-device proactive panels setting is on (default off).

**What Carl sees.** A "Subagents" tab he can open on a workstream root: a flat live list of its sub-threads with status and latest output. It is shown as well as Loom's pills, rollups and Workstream graph, not instead of them.

**Resolved by.** DL-3526, with the §8.1 row on listing Loom children (recommended: keep them listed). Click routing is DL-3519.

**Checked by.** S4 journeys 3 and 6.

### 6.42 Loom children must still open by navigation

**Upstream.** #49751 made every way of opening a subagent carry the click (`sideThreadOpenIntentOf`) and added the Subagents panel. The place a thread opens comes from `resolveSideThreadOpenTarget`: a plain click follows "Open subagents and side chats in", whose default is `"panel"`.

**Loom.** DL-2412, DL-2413 and DL-2400 rule that a Loom child opens by navigation. The exemption lives in `sideThreadKindOf` (`sideThread.ts` trial l.21 to 27), and only callers that ask it are exempt: the Lineage clause (`ThreadRelationshipsControl.tsx` trial l.972, intact) and `useThreadLifecycle.tsx` (conflicted at trial l.531).

**How they meet.** Two paths now open a Loom child beside its root:
- The root's "Subagent needs input · Open question" button (`ThreadActivityBanners.tsx`, merged silently) now passes an intent. That makes `(intent !== undefined || sideThreadKindOf(shell?.source) !== null)` true, so keeping Loom's side of the `useThreadLifecycle.tsx` hunk is not enough.
- The Subagents panel's rows call `openSideThread` directly (`ThreadSubagentsPanel.tsx` trial l.933), and it never asks `sideThreadKindOf`.

Pull 16's S4 (DL-2380) showed the cost: a child's MDX report opened from beside its root lands in the root's panel, and "Comment on this block" puts the annotation in the root's composer.

**What Carl sees.** With the guard: unchanged, every click goes to the child. Without it: the failure above.

**Resolved by.** DL-3519, web lane: one marked guard at the top of `openSideThread` in `apps/web/src/lib/sideChatPane.ts` (trial l.82), plus `import { readThreadShell } from "../state/entities"; // loom:`:

```ts
// loom: a workstream child opens in the main view whoever asks, as sideThreadKindOf (DL-2413, DL-2400)
if (readThreadShell(input.threadRef)?.source.workstream != null) {
  input.navigate(input.threadRef);
  return "main";
}
```

The `useThreadLifecycle.tsx` hunk keeps Loom's `shell?.source` with upstream's `lineage?.`. An idle child whose shell is not loaded still opens beside it, as pull 16's follow-up 47 already records.

**Checked by.** Gate 1 reads the guard. S4 journeys 3, 4 and 5.

### 6.43 Copied thread links would open the hosted app

**Upstream.** #52141 (copy the active right-panel surface with Cmd+Shift+C) moved the copy target for the thread header and the palette into a new hook, `apps/web/src/hooks/useActiveCopyReferenceTarget.ts`. The hook sets `hostedAppUrl: configuredHostedAppUrl()` itself (l.166, l.264), and its `thread` input has no `hostedAppUrl` field. #54976 adds a palette "Copy thread link" with its own `hostedAppUrl: configuredHostedAppUrl()` (`CommandPalette.tsx` @656).

**Loom.** #686: every copied thread link points at the page's own address (`apps/web/src/loom/shareOrigin.ts`), so it opens on Loom's server, not the hosted app, which cannot reach it. Loom passed `hostedAppUrl: shareOrigin()` inside the `thread` object in `CommandPalette.tsx` (hunk 4) and `ChatView.tsx` @2884; the sidebar and thread-menu copies (`Sidebar.tsx` @3510, `useThreadActionMenu.ts` @401) merged intact.

**How they meet.** Loom's two `hostedAppUrl` lines no longer type-check (the field is gone). Deleting them compiles, and silently sends Cmd+Shift+C, the palette's copy and the new "Copy thread link" to the hosted app.

**What Carl sees.** With the edits, nothing changes: every copied link still opens on his Loom. Without them, a link copied from the palette or with Cmd+Shift+C opens a hosted page that cannot find the thread.

**Resolved by.** DL-3520. Web lane: drop Loom's `hostedAppUrl` line in `CommandPalette.tsx` hunk 4 (B.8) and `ChatView.tsx` @2884 (B.6); edit D puts `shareOrigin()` at the hook's two call sites; edit E does the same at `CommandPalette.tsx` @656 and deletes the then-unused import @123.

**Checked by.** Gate 1 reads hunk 4 and edits D and E (`rg -n 'configuredHostedAppUrl' apps/web/src` lists only `hostedPairing.ts`, `ChatMarkdown.tsx` and `loom/shareOrigin.ts`). S4: copy a link four ways (sidebar menu, title menu, palette "Copy thread link", Cmd+Shift+C); each pastes Loom's address.

### 6.44 Cmd+Shift+C copies the active right-panel tab

**Upstream.** #52141 makes `thread.copyReference` (`mod+shift+c`, an upstream default since before this pull) copy the active panel tab. The code is in `apps/web/src/lib/copyThreadReference.ts` `resolveActiveReferenceCopyTarget` and `apps/web/src/hooks/useActiveCopyReferenceTarget.ts`.

**Loom.** No Loom shortcut uses the key; Carl's `keybindings.json` holds upstream's default. Loom's tab kinds are `tasks`, `workstream`, `context` and `dir`.

**How they meet.** The switch names no Loom kind, so Loom's tabs fall through to the thread link, as before. A file tab copies its path. This includes `.mdx` documents, and an out-of-workspace file copies its absolute path (its `relativePath` holds the absolute path). The origin of the copied thread link is DL-3520 (the `sidebar` researcher's seam).

**What Carl sees.** Each copy now depends on the active tab:

| Active tab | Copies |
| --- | --- |
| a document or file | its path |
| browser | the page URL |
| Diff, with a commit picked | the SHA |
| Goal tasks, Workstream, Context or a folder tab | the thread link |
| no panel | the thread link |

**Resolved by.** Silent merge, no edit in B.7. The origin re-home is DL-3520 (web lane).

**Checked by.** S4 journey 7.

### 6.45 "Move to project" and the new drag onto a project folder

**Upstream.** #53170 lets a thread be dropped on another project's folder in the sidebar to move it; the drop and the menu item now share `canMoveThreadWorkspace(thread)` in `apps/web/src/state/threadWorkspace.ts` (@91 to @99; `Sidebar.tsx` @2086 and hunk 4).

**Loom.** Carl's ruling (§8.2 **"Move to project…" taken as shipped, with a Loom refusal**), built in #692: the item is hidden for a root with sub-threads (`readHasLoomChildren`, inline in `Sidebar.tsx` hunk 4 and `useThreadActionMenu.ts` @203), and the server refuses ("This thread has sub-threads, which cannot move with it.", `ThreadWorkspaceService.ts` l.219).

**How they meet.** The folder drop never asks Loom: a workstream root can be dragged onto another project, the Move dialog opens preselected, and only the server's refusal stops it.

**What Carl sees.** With the edit: a plain thread drags onto a folder and moves; a workstream root shows no drop target and no menu item.

**Resolved by.** DL-3521. Web lane: Sidebar.tsx hunk 4 takes upstream's `canMoveThreadWorkspace(thread)`; edit C adds the Loom check inside that helper (B.8 "Unmarked files S1 must edit").

**Checked by.** Gate 1 reads hunk 4 and edit C. S4: drag a workstream root onto another project folder (no highlight, no dialog); drag a plain thread (dialog opens preselected); right-click the root (no "Move to project…").

### 6.46 Settings → Archive: upstream's search, Loom's nesting

**Upstream.** #55246 adds a search box to Settings → Archive matching title, project title, project path and machine label, with a typo pass and a "No matching archived threads" state; #53139 a centred empty page (`ArchivedThreadsPanel.tsx`).

**Loom.** #687: its own title-only search box (`apps/web/src/loom/ArchiveSearchInput.tsx`) and nesting: each workstream child indented under its archived root with a ↳ marker and its role, a matched child keeping the ancestors above it (`archiveRowsOf`, `client-runtime/state/loom/sideThread.ts` l.74). Ctrl/Cmd+F on the page focuses the box (`SettingsSidebarNav.tsx` @210).

**How they meet.** Five conflicts; both sides' imports of the same search helpers collide (duplicate identifiers) if both are kept.

**What Carl sees.** Upstream's search box and empty page; children still nest under their root, also in search results; Find still lands in the box. Loom's own "No archived threads match" wording goes.

**Resolved by.** DL-3522: search Superseded, nesting re-applied. Web lane: B.8 ArchivedThreadsPanel rows, edit F (nesting inside upstream's `filteredGroups`, `data-archive-search` on upstream's input), edit G (trim `ArchiveSearchInput.tsx` to `focusArchiveSearch`).

**Checked by.** Gate 1 reads all five hunks and edit F. S4: search a child's title; its root shows above it, indented child with role; Ctrl/Cmd+F focuses the box.

### 6.47 The thread menu rebuilt

**Upstream.** #53110 trims the sidebar row menu from 17 items to 11, text only, in four groups (status; rename and Organise; pop out, Hand off, **Copy link**, **Copy other**; Archive and Delete) via `buildSidebarThreadMenuItems` (`threadActionMenu.logic.ts` l.366); project filter and project settings leave it. #53166 shows shortcuts on the open thread's menu. #51000 adds Add to/Move to/Remove from group (only with Thread groups on). #52297 and #52810: Settle and Snooze from the palette or the title menu move to the next thread (`settleAndAdvance.ts`, registered by the sidebar).

**Loom.** The Goal ▸ submenu first on both menus (`showWithLoomGoalMenu`, Sidebar.tsx hunk 3, `useThreadActionMenu.ts` @477); `readRouteThread` for an older settled thread and copy link on `shareOrigin()` in the title menu.

**How they meet.** Sidebar.tsx hunk 3: taking upstream's side compiles and drops the Goal ▸ submenu. `threadProjectGroup` loses its readers and goes.

**What Carl sees.** A shorter text-only row menu, Goal ▸ still first (the one item with an icon); settling or snoozing the open thread from the palette or title menu opens the next thread.

**Resolved by.** B.8 Sidebar.tsx hunk 3 (Goal wrapper around `buildSidebarThreadMenuItems`, `threadProjectGroup` dropped: a DL row in the web lane's range); `useThreadActionMenu.ts` hunks 1 to 3 (unions keeping `readRouteThread` and `shortcutLabel`). `docs/user/thread-sidebar.md` (B.2) follows this menu.

**Checked by.** Gate 1 reads hunk 3. S4: right-click a workstream root (Goal ▸ first); settle and snooze the open thread from the palette and from the title menu.

### 6.48 The sidebar row on upstream's status presentation

**Upstream.** #55201 factors the row's status chain into `resolveThreadStatusPresentation` and exports `TopStatusIcon`, so a collapsed thread group's heading shows its most urgent member. #51000: grouped threads never sit in Working (`!thread.group` in `partitionThreadList`, `!grouped.group` in the sidebar's drop preview).

**Loom.** Attention override, no recede for a flagged row, Waiting (never Done) while sub-threads are unfinished, the waiting-question line (`SidebarThreadRow.tsx` hunks 1 and 2); flagged threads stay in the inbox (Sidebar.tsx l.749 and hunk 1).

**How they meet.** Upstream's chain has no sub-thread rule; Loom's copy of the chain would duplicate it. Group headings ignore Loom's attention.

**What Carl sees.** Rows as today. §8.2 **Sidebar**, all intact: results stay open (`Sidebar.tsx` l.1764); Offline outranks a Loom label (`SidebarThreadRow.tsx` l.1129 to l.1141); no `+N −N`; §8.2 **Loom's sidebar pills ride with the Provider item** (l.1782); §8.2 **The thread list's shared model** (l.741, l.749).

**Resolved by.** B.8 SidebarThreadRow hunk 2 (Loom's lines on `resolveThreadStatusPresentation`, `unread: isUnread && !loomSubThreadsUnsettled` then Waiting), hunk 1 (exported, nullable icon), Sidebar hunk 1 (`!grouped.group` beside `rowAttentionOf`). Group headings: follow-up (groups off, DL-3526).

**Checked by.** Gate 1 reads the three hunks. S4: a root with unfinished sub-threads shows Waiting; Offline over a Loom label; a flagged working thread stays in the inbox.

### 6.49 Search ranking by linked PR or issue

**Upstream.** #53091: a thread linked to the PR or issue the whole query names (number, key, `owner/repo#12`, link) ranks first in its group (`paletteSearch.ts` `scoreThreadSearch`), with issues joined into the search subject (`client-runtime/state/threadSearch.ts`, `ThreadSearch.ts`).

**Loom.** Search switches, the project chip (§8.2 **Search: the project chip keeps its own Loom scope field**), shell-less roots, sub-thread and message rows (`Sidebar.tsx` @1309 to @1545, palette items).

**How they meet.** The boost reaches plain thread titles only: shelled threads in the sidebar filter and palette, and the server's older-settled titles. Loom's shell-less roots (ranked from title and time), sub-thread rows and message hits do not get it.

**What Carl sees.** Typing a PR number lifts the thread linked to it above threads that merely mention it.

**Resolved by.** Taken as shipped; no Loom edit (agrees with B.9).

**Checked by.** S4: search a PR number of a thread he linked; that thread leads the titles.

### 6.50 Labs asks for consent once per device

**Upstream.** #54902: the Labs page sits blurred under a "Labs features are not stable" dialog until accepted (`LabsSettingsPanel.tsx`; phone `ThreadSettingsSections.tsx` l.51). Acceptance is the client setting `labsWarningAccepted`, kept in the browser's local storage, the desktop app's client settings, or the phone's preferences. The palette's "Turn on/off boring sidebar" shows only after acceptance (`CommandPalette.tsx` @549).

**Loom.** No Labs switch of its own; no Loom line in either Labs page.

**How they meet.** They don't. Nothing is switched off: Carl's Guest links (on in his server settings) stays on.

**What Carl sees.** The dialog once per browser and address, once in the desktop app, once per phone install; not per account.

**Resolved by.** Taken as shipped; no edit.

**Checked by.** S4: open Labs on a fresh browser profile, see the dialog, accept, Guest links still on.

### 6.51 New settings and what turns on by itself

**Upstream.** About 75 settings PRs this week. What appears, with its default: Labs: the consent dialog (shown until accepted), Thread groups (off), Thread pop-out windows (desktop only, off), Background compaction (off; Codex, and pi and OpenCode since #53064, §6.19); Linked environments leaves Labs, always on (#52140); "Suggest next prompt" moves to Settings → Threads, on, used only by Claude and Codex threads (#53066); General: "Show usage consumed" (off, #49835); Chat: "Resize image attachments" (resizing stays on, #52130); the settings nav shows "N MCP servers need attention" on a failure (#54291); Archive gains search (#55246); settings search finds settings by section heading (#53332). Palette: "Copy thread link", "Show subagents", "Custom frontend" (desktop), "Turn on/off boring sidebar".

**Loom.** Deploy row first in Maintenance → Updates (`SettingsPanels.tsx` @2503); Workstream auto-open (@2603) and Context meter rows in Maintenance → Background activity; both searchable (`settingsSearch.ts` @957 to @967). All merged in place.

**How they meet.** Only through `useAvailableSettingsSearchItems.ts`: the silent merge left `useAtomValue` imported twice, which stops the web build (B.8 edit H).

**What Carl sees.** Nothing turns on for pi threads by itself: the only new default-on setting, prompt suggestions, is Claude and Codex only; Linked environments was already on for him.

**Resolved by.** Taken as shipped; edit H (web lane).

**Checked by.** Gate 1 reads edit H; S3's web build; S4 searches Settings for "deploy" and "context meter".

### 6.52 Prompt suggestions on by default

**Upstream.** #53066 flips `promptSuggestionsEnabled` from false to true and moves it from Labs to Settings → Threads as "Suggest next prompt". `ServerSettingsFullWire` reads a missing key from an older server as off. #52781 makes Space accept a suggestion on the phone.

**Loom.** No Loom line. Pi produces no suggestions: `git grep promptSuggestion 349fb6fb16 -- packages/provider-pi` is empty.

**How they meet.** They do not.

**What Carl sees.** A switch that is on and does nothing for pi threads.

**Resolved by.** Taken as shipped, with no ruling needed.

**Checked by.** Nothing beyond S4's general pass.


---

**Web: chat, panels, voice**

### 6.53 Esc stops a running turn

**Upstream.** #50351 (`1e53a999a12`) adds the default `escape` → `thread.stop` (`packages/shared/src/keybindings.ts` l.113 to 117, `when: "!terminalFocus && !previewFocus && (!editableFocus || (composerFocus && composerEmpty))"`). `useChatShortcuts.ts` defers the stop: it is skipped when a modal dialog, menu, popover, select, context menu, the stash drawer, a full-screen MCP app or the model picker is open, or when the key's default was already prevented; dictation keeps Escape. The stop button's tooltip names the key.

**Loom.** Carl's `~/.t3/cockpit/userdata/keybindings.json` (107 rules) has no `thread.stop` and no `escape` rule, so the server's backfill (`apps/server/src/keybindings.ts` l.536 to 552) adds the rule on first boot. Three Loom Escape handlers act without `preventDefault` and outside those layers: the plan document's section peek (`apps/web/src/components/files/mdx-plan/blocks/questionRefs.tsx` l.196), the MDX comment card's document-level dismiss (`apps/web/src/components/files/mdx-plan/annotation/MdxPlanAnnotationLayer.tsx` l.1286), and a pinned step in the Context panel's growth chart (`apps/web/src/loom/context-viz/growth/GrowthView.tsx` l.77).

**How they meet.** In those three places Escape closes the Loom thing and stops the turn. Escape and the Stop button send the same `thread.stop` (`ChatView.tsx` l.2276 to 2293 through `interruptThreadTurn`, `packages/client-runtime/src/operations/commands.ts` l.1057 to 1063). Loom's human-stop raise is wired only to `run.interrupt` (trial `Orchestrator.ts` l.18412), so neither raises "needs guidance" on a Loom thread: no change from today's Stop button.

**What Carl sees.** With a turn running, Escape stops it when the cursor is in an empty composer (typically right after sending) or on anything that is not a text field, and nothing is open. Escape in a composer with text, a text field, the find bar or an open menu does what it did. To turn it off for himself: add `{ "key": "escape", "command": "thread.stop", "when": "false" }` to his `keybindings.json` (any `thread.stop` rule stops the backfill; not verified live).

**Resolved by.** DL-3527: taken as shipped; S1 web lane adds `preventDefault` to the three handlers (B.6 "Unmarked files S1 must edit").

**Checked by.** Gate 1 reads the three edits; S2b runs `useChatShortcuts.browser.test.tsx`; S4 presses Escape on the plan peek during a running turn (peek closes, turn continues); post-deploy reads `keybindings.json` for the new rule.

### 6.54 Quoting file lines, large attachments, the image-resize setting

**Upstream.** #52099 (`50631219dd8`) adds a Quote/Comment toolbar (`apps/web/src/components/files/FileSelectionToolbar.tsx`) to a file's source view (`FilePreviewPanel.tsx` l.1492, `ReadOnlySourcePreview.tsx` l.225). A quote is a review comment with empty text on a `file:` section (`isFileQuoteReviewComment`, `packages/shared/src/reviewCommentFormat.ts` l.94); the sent message shows it as a "File excerpt" code card under the text (`splitUserMessageFileQuotes`, `FileQuoteCard`). #51627 lets files up to 2 GiB attach; #52130 adds a per-device switch to stop image resizing (default on, `apps/web/src/hooks/useResizeImageAttachments.ts`).

**Loom.** The document Query and Comment card is `LoomMdxAnnotationLayer`, mounted only on rendered `.mdx` (`FilePreviewPanel.tsx` l.1563 to 1584). Loom's review comments are a `line | mdx-anchor` union (`apps/web/src/reviewCommentContext.ts` l.71 to 73).

**How they meet.** Different surfaces (code view versus rendered document) and no shared key. Loom document comments use a `file:` section but never empty text (submit needs text, `MdxPlanAnnotationLayer.tsx` l.1269), so none renders as a quote. Agent messages, consult cards and hand-back receipts carry no context records, so no quote card appears in them. Upstream's quote builder already sets `kind: "line"` (`reviewCommentContext.ts` l.101). The 2 GiB and resize changes touch no Loom line in chat.

**What Carl sees.** Select lines in a code file: Quote puts a chip in the composer; the sent message shows the lines as a card. The MDX viewer is unchanged.

**Resolved by.** Run both; B.6 `composerContextRecords.ts` hunk (upstream's clamps inside Loom's builder) and `UserMessageContextChips.tsx` hunks 4 and 5. S1 web lane.

**Checked by.** S4: quote three lines, send to a pi thread, see the card and pi quoting them; an MDX answer and review choice show as review-comment chips, never empty excerpt cards.

### 6.55 Question cards redesigned

**Upstream.** #53322 (`6cffa10cdfc`) heads the question panel "Question" with the agent's topic or "<provider> needs an answer"; #53321 (`3f8d8df3c09`) makes options rows led by their number key and deletes `OptionRadio`. In the same week #49477 moved the review-comment details card into `UserMessageReviewCommentCard.tsx`, and #53085 gave `fileLinkChip` a fifth parameter (a link's own label).

**Loom.** The folded question shows `questionSummary(…)` (DT-36); Loom's open-questions rail imports `OptionRadio` (`apps/web/src/loom/openQuestions/OpenQuestionsRail.tsx` l.14, l.334); the details card is narrowed to the `line` arm and links a promoted query comment back (`PromotedFromQuery`); `apps/web/src/loom/verifiedFileChips.tsx`'s renderer takes four parameters.

**How they meet.** Each needs a Loom line re-homed outside the markers: `OptionRadio` becomes a local function in `OpenQuestionsRail.tsx`; Loom's narrowing, `queryThreadId` and `PromotedFromQuery` move into `UserMessageReviewCommentCard.tsx` (without them trial l.63, l.67, l.69 do not compile and the link back is lost); `verifiedFileChips.tsx` forwards `linkLabel` (else `ChatMarkdown.tsx` l.1963 does not compile).

**What Carl sees.** The new question header; folded, Loom's one-line summary. The rail keeps its round radios, so the two places he answers questions now look different (follow-up). A `[label](path)` link reads as its label.

**Resolved by.** B.6 rows `ComposerPendingUserInputPanel.tsx` @276 and @429, `UserMessageContextChips.tsx` @614 and @691, and the unmarked edits. If #682 has landed, @276 takes #682's `markdownPlainText`. S1 web lane.

**Checked by.** Gate 1 reads; S2b `/preview` `pending-user-input` and `loom-open-questions-rail`; `ChatMarkdown.browser.test.tsx` (upstream's labelled-link assertion).

### 6.56 Six chat hunks where upstream's side compiles and drops a Loom behaviour

**Upstream.** Restructures by #53249, #54780, #53085, #49751, #53135 and #52845 in six conflicted chat files.

**Loom.** Each hunk carries a Loom behaviour that taking upstream's side drops without a compile error:
- `TimelineUserMessageRow.tsx` @359: who sent a control, kickoff or orchestrator message (`loomBubble`).
- `MessagesTimeline.tsx` @782: handoff and promotion receipts.
- `MarkdownFileLink.tsx` @393: a stale file chip re-checks on click (the body moves into `handlePrimaryClick`, l.358).
- `useThreadLifecycle.tsx` @531: Loom children open by navigation (needs DL-3519's guard too).
- `TimelineV2EventRow.tsx` @95: consult calls render as the consult card.
- `composer-logic.ts` @316: the `!` thread menu (with a new `@` guard so `@a.ts:12` does not open it).

**How they meet.** All compile either way; only the resolution keeps the behaviour.

**What Carl sees.** Nothing, if resolved as B.6 says; otherwise each behaviour silently disappears.

**Resolved by.** B.6's rows for those hunks, all Gate 1 `reads`. S1 web lane.

**Checked by.** Gate 1 reads; S4 chat journey (control message label, a receipt, a moved file's chip, a child opened from the banner and the Subagents panel, a consult card, `!Fix`).

### 6.57 Thread pop-out windows

**Upstream.** #49694 lets a thread open in its own desktop window, and #51939 gives that window the thread's whole workspace: header, terminal and right panel. Fixes followed in #52080, #54936, #55102, #55113, #55116 and #55211. The window is an empty document that the main page draws into, so it shares the main page's stores. `apps/web/src/threadPopoutStore.ts` (new) sets `threadPopoutsSupported = isElectron` (l.48). The setting `threadPopoutWindowsEnabled` defaults to false (`packages/contracts/src/settings.ts` l.572). A pop-out's panel hides the side-chat and linked-thread tabs (`withoutConversationSurfaces`, `rightPanelStore.ts`).

**Loom.** Loom's tabs (Goal tasks, Workstream, Context, folders, `.mdx` documents) render through the same `RightPanelSurfaceContent.tsx`. Loom's MDX annotation layer listens on the global `window`/`document` (`apps/web/src/components/files/mdx-plan/annotation/MdxPlanAnnotationLayer.tsx` l.569-605, l.1288-1319).

**How they meet.** Pop-outs have no router of their own, so no Loom tab falls through to a blank or an error. The right-panel storage key is shared with the main window. The version stays 18: upstream is still on 17 at `349fb6fb16` and neither side bumps it (§8.2 **Right-panel storage version 18**). The one weak spot is commenting on an `.mdx` document inside a desktop pop-out: the annotation layer would read the main window's text selection. This is not verified, because it needs the desktop app.

**What Carl sees.** Nothing. The Labs row and the "pop out" menu item render only in the Electron app. In the browser there is no `window.open` path, and the deploy builds only the server and web app.

**Resolved by.** Taken as shipped. The pop-out PRs leave union hunks in `rightPanelStore.ts`, `PreviewView.tsx` and `RightPanelSurfaceContent.tsx` (B.7, web lane). Making the annotation layer use the pop-out's own window is a follow-up.

**Checked by.** Nothing in S4: a browser cannot show a pop-out. Gate 2c reads `threadPopoutStore.ts`.

### 6.58 The Diff panel's review-follow on upstream's `threadRef` prop

**Upstream.** #51939 replaced `DiffPanel`'s `useThreadRouteRef()` with a `threadRef: ScopedThreadRef | null` prop (`RightPanelSurfaceContent.tsx` l.155 passes `serverThreadRef`). It also renamed every base read of `routeThreadRef`, about twenty of them, to `threadRef`.

**Loom.** In Loom, `routeThreadRef` meant the review this panel follows (`useReviewFollow`, the diff author query, `apps/web/src/loom/review/useReviewFollow.ts`). `routedThreadRef` is the panel's own thread, used for links, file opens and comments (#583).

**How they meet.** This is the trap. Bridging hunk 1 (`DiffPanel.tsx` @334) with `const routedThreadRef = threadRef` compiles cleanly. Upstream's twenty reads would then use the panel's own thread: checkpoint summaries, projection, selection writes and tool-call items.

**What Carl sees.** If the trap is missed, a root following a child's review shows the root's turns and checkpoints under a "following" label. If it is resolved, nothing changes.

**Resolved by.** B.7 `DiffPanel.tsx` hunk 1 plus two unmarked edits:
- Rename the prop at the destructure (l.301): `threadRef: routedThreadRef`.
- In hunk 1, write `const loomFollow = useReviewFollow(routedThreadRef); const threadRef = loomFollow.threadRef;`.
- Rename Loom's `routeThreadRef` reads to `threadRef` at l.494, 1031, 1047, 1048, 1167, 1372, 1523, 1524 and 2057.

This is a DL row in the web lane's range.

**Checked by.** Gate 1 reads hunk 1. S2b runs `DiffPanel.browser.test.tsx`, after adding `threadRef` to Loom's #683 cases. S4 journey 1.

### 6.59 Image previews on upstream's mechanism

**Upstream.** #54097 keeps an unchanged workspace image loaded across agent commands. It re-mints the URL on each workspace change, and `keepUnchangedFile` (`packages/client-runtime/src/state/assets.ts`) keeps the shown URL while the file revision is unchanged. `<PreviewImage key={imageUrl}>` therefore does not remount. Upstream's test covers it: `FilePreviewPanel.browser.test.tsx` "keeps an unchanged image loaded across commands and reloads it on refresh".

**Loom.** `RevisionImage` (Loom `cc7e6036ba6`) keyed the image on its file revision and refreshed it through `useWorkspaceMutationRefresh`. That is the same behaviour.

**How they meet.** `FilePreviewPanel.tsx` hunk 1 (@273, 13/13). Loom's side as written reads an undefined `resource`, because upstream renamed the base const to `media`.

**What Carl sees.** No change: an untouched image does not flicker during agent commands, and an edited or refreshed one reloads.

**Resolved by.** DL-3524 (Superseded). B.7 hunk 1 takes upstream's side; the unmarked edits replace `RevisionImage` with upstream's `PreviewImage` and delete it. B.9's resolution leaves `keepUnchangedFile` unchanged. S2b drops Loom's duplicate test ("reloads an open image when workspace files refresh").

**Checked by.** Gate 1 reads hunk 1. S2b runs `FilePreviewPanel.browser.test.tsx`. S4 journey 4.

### 6.60 Voice and dictation

**Upstream.** #52979 puts the mic beside send and turns it into Stop, and sets itself up on first press only when the server runs on the same machine (desktop app or a `localhost` browser). #54148 hides the main composer's mic on a remote client until a destination is chosen, and adds the phone's **Enable dictation** switch. #52526 removes the five-minute cap. #53104 cleans English transcripts on the server with a 27 MB ONNX model, fetched on first use. That model is why `onnxruntime-node` 1.31.1 joins `apps/server`.

**Loom.** No Loom line in the voice files. `ChatComposer.tsx` has one import-only hunk; `ComposerFooterControls.tsx` and `ChatView.tsx` merged silently with Loom's meter and upstream's mic both present.

**How they meet.** No trap in the merge. The two `onnxruntime-node` builds are §6.5's (DL-3510, DL-3511).

**What Carl sees.** No mic on the cockpit's pages, before or after: browsers refuse the microphone on a plain-HTTP remote page. Settings → Voice shows the essentials with an **Advanced** fold. The rebuilt phone app has the new composer and Enable dictation (on); transcription stays on the phone. The server downloads nothing until someone picks the cockpit as the transcription destination: then the 731 MB speech model and the 27 MB clean-up model.

**Resolved by.** Taken as shipped (a DL row in the session's range); no edit.

**Checked by.** S4 journeys V1 to V4. No agent presses the mic on a `localhost` dev instance: the first press starts the 731 MB download.


---

**Phone, desktop and the deploy**

### 6.61 The phone this week

**Upstream.** Thread rows gain customisable swipes (#55043, Settings → Thread rows), collapsible groups (#54214, behind the Labs Thread groups switch, off), and a shorter long-press menu with More ▸ Organize and Hand off (#53370). Tapping a thread's title snoozes or settles it (#55040). The question card leads with the question and has no header (#54174, #54199). Answers sit beside their questions (#54198). Model taps apply at once (#55062). The Usage page can show bars as used or left (#49835, #54133). Upstream also lands right-to-left isolates (#54875), voice settings on one screen (#53100) and the welcome screen with T3 Connect (#53908), which shows only on an unpaired app with cloud config, and Loom's APK has none.

**Loom.** B.10: 9 files, 15 hunks, 71 `loom:` lines. Five hunks put a Loom block into upstream's reshaped code: the "Asked N ago" line (`PendingUserInputCard.tsx` @245), the workstream breadcrumb (`ThreadHeader.tsx` @180), the sub-thread and goal-tasks pills (`thread-list-v2-items.tsx` @3144), the failing-login banner (`UsageLimitsPooled.tsx` @577), the palette's project chip (`CommandPalette.tsx` @595).

**How they meet.** In each of the five, upstream's side alone type-checks and silently drops the Loom block. The invariants hold. Swipe choices are Settle, Pin, Copy thread, Mark unread, Snooze; defaults unchanged. "Move to project" moved under More ▸ Organize and Loom #692's guard still hides it for a root (trial `thread-list-v2-items.tsx` @1634 to @1639, palette @368 to @370, `ThreadWorkspaceSheet.tsx` l.39 to 43). No new archive, delete or move entry point.

**What Carl sees.** After installing the new APK: the shorter menu, the swipe settings, title-tap snooze and settle, the headerless question card with Loom's age line on top, and answers beside questions.

**Resolved by.** B.10's rows, S1 platform lane.

**Checked by.** Gate 1 reads the five rows; S2b `vp run check apps/mobile`; the phone pass (journeys).

### 6.62 `apps/mobile-nitro`: the second phone app, watched

**Upstream.** 196 commits this week (`apps/mobile`: 194), +16,756/−4,858, mostly parity: attachments and the image viewer (#50463), Android markdown (#50477), colours (#53162), text renderers, Agents tree (#53355), voice models (#54972). Nitro UI 0.3.0 → 0.4.0 with new patches.

**Loom.** No line in the app (DL-3171). Carl's ruling: watch each pull, prepare where natural (DL-3255).

**How they meet.** The signal has not fired: `mobile-eas-production.yml` still builds `apps/mobile` (l.168), and Nitro still ships as `com.t3tools.nitrotrial` to TestFlight (`mobile-nitro-cd.yml` l.4). Nothing Loom builds or ships moved. Nothing natural to move into `packages/client-runtime` this pull: the Loom phone code the merge touches is UI glue. Correction to "excluded": Loom's deploy and APK build skip it, but it is inside upstream's lint pass and type check (`vite.config.ts` l.553, l.944 to 945), the test runs (543 TS files, 61 tests) and every `vp i`, including the APK build's whole-workspace `pnpm install`.

**What Carl sees.** Nothing.

**Resolved by.** Taken as shipped. If its check fails for upstream's own reasons, S2b records it in a DL row and edits nothing inside the app (B.10, "Left for the integration tracks").

**Checked by.** S2b `vp run check`; next pull's S0 re-reads the two workflows.

### 6.63 The phone build: a full rebuild with native changes and no SDK change

**Upstream.** Kotlin and Swift changed in six local modules (composer editor, native controls, preview tunnel, review diff, terminal, voice capture), so the native fingerprint changes. No Expo, React Native or native dependency bump. `app.config.ts` changes one string, the camera permission text (#50467); welcome images added.

**Loom.** `apps/server/src/loom/deploy/mobile.ts` (`appChanged`), `docs/operations/loom-android-apk.md`; Loom's six marked `app.config.ts` lines intact.

**How they meet.** 377 changed files under `apps/mobile`, so the deploy builds a new APK (`pnpm install`, `expo prebuild --clean`, Gradle), as usual. No new NDK, platform or build-tools need. No `onnxruntime` or voice model on the phone; `onnxruntime-node` is the server's, though the APK build's store downloads it once.

**What Carl sees.** The in-app notice offers the new build. With it come the mic beside send and **Settings → Voice → Enable dictation** (on), with transcription staying on the phone (`featB`).

**Resolved by.** Nothing to resolve.

**Checked by.** `loom-deploy status` after the deploy shows the APK built with its six checks `ok`; the phone pass.

### 6.64 The phone app rebuilds, and the installed one keeps working

**Upstream.** Native module code changed this week (composer, native controls, preview tunnel, review diff, terminal, voice capture), plus one Expo plugin string (camera permission text). There is no Expo SDK, React Native or native dependency bump.

**Loom.** The deploy's APK step (`apps/server/src/loom/deploy/mobile.ts`) reuses a stored APK only when `appChanged` finds the app's inputs unchanged. Otherwise it builds from scratch after the watch: `expo prebuild --clean`, then Gradle, 10 to 16 min.

**How they meet.** It rebuilds. On the wire:
- No RPC method is removed or renamed; `issues.summaries` is added.
- The `orchestration.*` method map is identical to `origin/main`'s.
- `thread.group.set` is sent by clients only.

So `loom-881948a.apk` keeps working until Carl installs the new one.

**What Carl sees.** The in-app notice offers the rebuilt app. It brings the phone's new composer with a mic beside send.

**Resolved by.** Nothing to edit.

**Checked by.**
- Post-deploy: `loom-deploy status --json` `mobileApp.apks[0].sha` is the merge commit, `build` is `null`, and the six checks pass in `build.log`.
- The phone pass (#652).

### 6.65 Desktop: nothing Loom ships

**Upstream.** Custom frontends from a build folder or Vite (#51214, #51722), AppImage update notices (#54700, shown only under `isElectron`), pop-out windows (#49694, #51939: native windows per thread in the shell).

**Loom.** No desktop build or deploy (`~/loom-releases/deploy.json` builds `--filter t3`). Loom's desktop delta is three files: `Manager.ts` (Superseded by #50615, B.10), `Manager.test.ts` (its duplicate test), `DesktopClientSettings.test.ts` (a fixture, intact).

**How they meet.** Only `Manager.ts` @2601 conflicts. #51214 could load Loom's web build in stock desktop, but nothing this pull needs it.

**What Carl sees.** Nothing.

**Resolved by.** B.10 `Manager.ts` row and its test edit; a DL row in the platform lane's range.

**Checked by.** S2b `vp run check apps/desktop`; `Manager.test.ts`.

### 6.66 Migrations 134 to 137 on the cockpit's database

**Upstream.** Four migrations (`apps/server/src/persistence/Migrations/134` to `137`). `Migrations.ts` is byte-identical in the trial, and no existing migration is edited.
- **134** (#52612) recomputes `search_text` for settled messages holding a link. On the cockpit that is 4,020 candidates and 49 rows rewritten; a read-only replay of its exact query takes 0.7 s warm and 5.8 s cold.
- **135** (#50365) adds `scheduled_tasks.gate_script` (2 rows, instant).
- **136** (#54682) drops `orchestration_v2_projection_nodes_parent_idx`, `…_nodes_provider_turn_idx` and `…_turn_items_provider_turn_idx`. That frees 109 MB over 560,188 nodes and 712,019 turn items, in under a second warm.
- **137** (#55270) rebuilds the effect-claim index over 4,787 rows (instant).

**Loom.** Ledgers on the cockpit are 133 / 1077. Loom's search runs on `loom_thread_search` (`apps/server/src/persistence/threadSearchIndex.loom.ts`), whose triggers index raw `$.text` and fire on `UPDATE OF payload_json, streaming` (l.136). Fork migration 1065 dropped upstream's message search (pull 18 DL-3008). 1075 added `scheduled_tasks.prompt_author_thread_id`.

**How they meet.** No trap.
- **134** writes a column no Loom query reads and fires no Loom trigger. On a fresh database it runs on an empty table before 1065.
- **136**: no Loom SQL and none of the 81 `INDEXED BY` clauses names the three dropped indexes. Query plans were checked before and after the drop; only upstream's own provider-turn lookup changes.
- **135**: the one positional copy (`threadTreeSlice.loom.ts` l.194) clears `scheduled_tasks` rather than copying it.
- No new table, and no fork migration this pull: Loom's head stays 1077.
- Open PRs #701 and #716 add `1078_ClearLooksWedgedFlags.ts`. #708 adds `1074_LoomDeletedThreadCleanups.ts`, a number already taken, so it must be renumbered.
- After upstream's #54688, any of them runs on a later boot only with DL-3513's gate edit.

**What Carl sees.** Nothing but "Upgrading database (n of 4)" for about 1 to 6 s inside a handover of about 30 to 40 s.

**Resolved by.** Nothing in this pull: the migrations arrive as upstream ships them. The two-ledger gate is DL-3513 (platform lane, B.5).

**Checked by.**
- S2a: `134_RefreshLinkLabelSearchText.test.ts`, `1065_DropUpstreamMessageSearch.test.ts` and `Sqlite.test.ts`.
- S3's boots (`s3-boots.md`).
- Post-deploy: ledgers 137 / 1077 and the three indexes gone.

### 6.67 The launcher is untouched in effect

**Upstream.** Launcher work in `pinnedRuntime.ts` (+131), `serviceProtocol.ts`, `serviceLauncher.ts` and `serviceLauncherClient.ts` (#54316, #54027, #52014, #52096, #51345, #51339, #52834, #51323, #54173, #54192). The protocol stays 4 (`SupportedLauncherProtocol` `3 | 4`).

**Loom.** `apps/server/src/loom/deploy/{runner,cli,store,LoomDeploy}.ts` and `launcherSeam.test.ts` import 16 names from those files. All of them exist with the same shape. Pull 18's re-export of `decodeServiceState` survives the automatic merge (trial `serviceProtocol.ts` l.246 to 247).

**How they meet.** None of the new launcher code runs at this switch:
- The running launcher is pull 16's (PID 1588, started at the 1 Dec reboot). It runs from memory out of `20261125-035828-ef40088`, a folder removed on 7 Dec, and it carried the 9 Dec switch that way.
- `pointServicePathAtRuntime` finds no `runtime/versions` entry in the service's PATH.
- Loom never downloads upstream's runtime.
- The service keeps running `~/.n/bin/node`.
- PR #699 shares no file with the merge.

**What Carl sees.** An ordinary deploy, with no hand procedure.

**Resolved by.** Nothing to edit.

**Checked by.** S3: `launcherSeam.test.ts` at protocol 4 from the fresh install, with the launcher context unset.

### 6.68 The host: Node, pnpm, disk

**Upstream.** `engines.node` 26.14.0 (#50496, for `node:sqlite` fixes); `packageManager` pnpm@12.26.0 (#50495). There is no `.node-version`.

**Loom.** The host runs Node 26.13.1 from `n`. Every Loom service, the deploy's build and every shell on the machine take Node from `~/.n/bin`. `~/.n/bin/pnpm` is corepack 0.36.0.

**How they meet.**
- Nothing refuses 26.13.1: pnpm 12.14.0 installed a scratch project pinned to 26.14.0 silently, and no `engine-strict` is set.
- corepack fetches pnpm 12.26.0 silently on first use.
- Disk: `/` has 64 GB free and `/mnt/fast` 77 GB.
  - A release costs about 1.2 GB of its own files plus 1 to 2 GB of new packages in the store (`onnxruntime-node` 1.31.1 is 308 MB unpacked).
  - The switch copies the 6.7 GB database.
  - The two October `-failed` release folders are never cleaned up.

**What Carl sees.** If he rules the upgrade, one command (`N_PREFIX=~/.n /opt/conda/bin/n 26.14.0`), reversible with `N_PREFIX=~/.n /opt/conda/bin/n 26.13.1`. Otherwise nothing.

**Resolved by.** §8.1 row "Node 26.14.0 on this host" (recommended yes, as DL-2414). Until he rules, S3 alone runs on a downloaded 26.14.0 with §5.3's recipe (`N_PREFIX=~/.n /opt/conda/bin/n download 26.14.0`, then `… n exec 26.14.0 <command>`); every other session uses the host's active Node (DL-3531).

**Checked by.** `node -v` on the host; `df -h / /mnt/fast` before S3 and the deploy; pull 18's 15 GB stop on `/`.

### 6.69 User docs and translation

**Upstream.** 27 `docs/user` pages, one new (`custom-frontends.md`). Thread groups, pop-out windows, the Subagents panel and Copy link arrive silently merged in `thread-sidebar.md`; voice, linked environments out of Labs and MCP sign-in in their own pages. Translation tooling: only suppression comments changed; GT versions unchanged.

**Loom.** 14 `docs/user` pages edited; every Loom-added line survives in the trial. Loom strings stay outside the catalogues (DL-2416); the trial has 0 retired `gt("…")` calls.

**How they meet.** Two conflicts (`diagnostics.md`, `thread-sidebar.md`) and `00_development.md`'s i18n line, each depending on another zone (§7.3).

**What Carl sees.** New help sections for features the feature zones keep.

**Resolved by.** B.2's rows. S1 lead, closing.

**Checked by.** Gate 1 reads `thread-sidebar.md` and `00_development.md`.


---

**The merge itself**

### 6.70 The silent merge lost no Loom line, and still leaves four breaks

**Upstream.** 233 files both sides changed merged without a marker. #53104 added `onnxruntime-node: false` to `pnpm-workspace.yaml`; #54291 an `import { useAtomValue }`; #52099 code reading `fenceLanguage` on review comments; #49477 moved the review-comment card into a new file.

**Loom.** 1,366 `loom` lines merged against 1,366 at `HEAD`; all 7,885 Loom-added lines present. Loom had added the same YAML key (`pnpm-workspace.yaml` trial l.29 to l.31) and the same import (`useAvailableSettingsSearchItems.ts` l.4). Its review comment is a `line | mdx-anchor` union (`reviewCommentContext.ts` l.45 to l.69).

**How they meet.**

1. **The install stops:** the key appears twice, and pnpm 12.14.0 refuses the file.
2. **The web bundle does not build:** the import appears twice.
3. **A type error:** `composerContextPresentation.tsx` l.453 to l.456 reads `comment.fenceLanguage` on the union.
4. **Just outside the set:** the new `UserMessageReviewCommentCard.tsx` is typed on the union and lacks Loom's query-thread link back.

Separately, #55130 queues projection writes, while Loom's sidecar projection (`ProjectionStore.ts` l.3016) still writes at once and reads a row that may still be queued.

**What Carl sees.** Nothing once fixed. A missed card edit drops the "from query" link on a promoted document comment.

**Resolved by.** All in Appendix C's "Known breaks" tables:

| Break | Fix | Session |
| --- | --- | --- |
| 1, the YAML key | DL-3510 | lead, opening, first edit |
| 2, the double import | B.8 edit H | web lane |
| 3, the `fenceLanguage` read | B.6 unmarked edit | web lane |
| 4, the card file | B.6, Appendix D row 10 | web lane |
| the projection ordering | the flush, DL-3537 | S2a |

**Checked by.**

- **Install:** `vp i` passes in S1.
- **Types:** `vp run check apps/web` is clean in S2b.
- **Gate 2:** 2s (128 files, 47 D or H) and 2c (105, 26) read their Known breaks table first, then Appendix C's order. 2s reads DL-3537's flush.
- **S4:** a promoted query comment links back.

### 6.71 Upstream split files this week, and Loom lines must follow

**Upstream.** Git sees almost no renames this week (6 `R` rows, none Loom-edited). Instead upstream pulled code out of files Loom edits into new files or shared functions, so a conflict hunk whose upstream side is empty is often a move, not a deletion:

| What moved | From | To | The Loom line that follows | Owner | DL |
| --- | --- | --- | --- | --- | --- |
| Copy-reference target (#52141, #54976) | `ChatView.tsx` `o@2883`, `CommandPalette.tsx` `c@635` | `apps/web/src/hooks/useActiveCopyReferenceTarget.ts` l.166, l.264; `CommandPalette.tsx` trial l.656 | `hostedAppUrl: shareOrigin()` | web lane | DL-3520 |
| "Can this thread move" rule (#53170) | `Sidebar.tsx` `c@3365` | `apps/web/src/state/threadWorkspace.ts` `canMoveThreadWorkspace` (also read by the new drop-on-folder) | `!readHasLoomChildren(…)` | web lane | DL-3521 |
| Side-thread opening (#49751) | callers of `useThreadLifecycle.tsx` `c@531` | `apps/web/src/lib/sideChatPane.ts` `openSideThread` (Subagents panel, banner) | workstream child opens by navigation | web lane | DL-3519 |
| Restart prompt and sender note (#54670) | `ProviderTurnStartService.ts` `o@1753` | `apps/server/src/orchestration-v2/restartSteerPrompt.ts` | pi sender-note skip, `environmentId` | core lane | DL-3515 |
| Review-comment card (#49477) | `UserMessageContextChips.tsx` `c@691` | `apps/web/src/components/chat/UserMessageReviewCommentCard.tsx` | `LineReviewCommentContext`, `queryThreadId`, `PromotedFromQuery` | web lane | |
| Migration pending check (#54688) | `Sqlite.ts` `runMigrationsAsOwner` | the setup layer's gate, trial `Sqlite.ts` l.137 | Loom ledger counted | platform lane | DL-3513 |
| Pi update resolver (#53846) | pi `driver.ts` `c@47` | `packages/provider-pi/src/server/maintenance.ts` | DR-11 test import | core lane | |
| Replay harness graph (#53427) | `ProviderReplayHarness.ts` `c@485` | `runtimeLayer.ts` `layerCore` | `layerEnvironmentIdentity` | S2a | |
| Usage-limit decision (#47946) | `UsageLimitRecoveryWorker.ts` | `usageLimitRecovery.ts` | two Loom-only test imports | core lane | |
| Client settings patch (#54323) | hand-written schema | `Partial<ClientSettings>` | Loom's patch keys Superseded | platform lane | DL-3523 |

**Loom.** The behaviours at stake: copied links open on Loom's server (#686), the "Move to project" refusal (Carl's ruling 2, #692), children open by navigation (DL-2412, DL-2413, DL-2400), pi's single sender label (DL-2074), comment link-back, and Loom's migrations running.

**How they meet.** Every destination is a file with no conflict marker. Taking either side of the source hunk compiles, and the first five rows then lose their behaviour silently.

**What Carl sees.** Nothing, if the rows are applied. If they are skipped: copied links open the hosted app; a root can be dropped onto a folder and refused; children open beside their root; pi sees two sender labels; a future Loom migration does not run on deploy.

**Resolved by.** Appendix D, D.1 and D.2 (exact edits), the zone files' "Unmarked files" lists, and the checklist at the end of Appendix D (rows 10, 11, 14, 25 to 30).

**Checked by.** Gate 1 reads the DL-3513, DL-3515, DL-3519 and DL-3520 edits; the Appendix D checklist greps; S4 journeys for copied links, moving a root and opening a child from the Subagents panel.

### 6.72 Loom's own week: 28 PRs since pull 18, and what the merge must not lose from them

**Upstream** changed files that 17 of the 28 Loom PRs merged after pull 18 (#654 to #715; #651 is pull 18 itself) also changed. The other eleven (#654, #656, #658, #660, #662, #663, #666, #674, #675, #713, #715) touched only Loom-owned files or docs.

**Loom** lost nothing in the trial: every line those PRs added to a silently merged file is present (0 missing), and `unmarkedsweep.sh --report` is clean. What the zones must carry through their conflicts:

| PR | What it did where upstream also changed | Zone | Must not lose |
| --- | --- | --- | --- |
| #655 | Compact says why it is disabled; a Compact pi refuses completes instead of waking the agent | B.6, B.4 | `compactDisabledReason` in `ChatView.tsx` and `ChatComposer.tsx`; the adapter's completion; two unmarked test cases (below) |
| #657 | consult cards stay out of the folded-turn deferral | silent | `INLINE_TOOL_NAME` with `consult.thread` in `ProjectionStore.ts` (in the trial; DL-3537 flushes before Loom's hook) |
| #665 | first boot orders persisted keybindings like a fresh install (closed #637); Escape after find returns focus | B.5, B.1 | the reorder in `keybindings.ts` and its test; Loom's Escape hunk inside `patches/@pierre__diffs@1.7.0-beta.4.patch` |
| #667 | batch git status honours a stacked branch's base and stamps `refsRevision`; pi one-shot rejects failed replies | B.5, B.4, silent | `refsGeneration` plumbing in `VcsStatusBroadcaster.ts` (two unmarked renames inside Loom's batch code; DL-3528); the `textGeneration.ts` line |
| #668 | a polkit refusal latches keep-awake off | B.5, B.2 | `holdUnlessRefused` and its two tests; the line in `docs/user/diagnostics.md` |
| #678 | the file-chip lookup uses fff's async glob | B.5, silent | `globAsync` in `WorkspaceSearchIndex.ts` (in the trial); the unmarked glob mock (below) |
| #680 | hand-offs and Reply name the source thread for `consult_thread`, never `t3_thread_read` | B.3, B.9, silent | `sourceThreadId` in `ProviderTurnStartService.ts`; the `composerContextReferences.ts` line; the wording assertion (below) |
| #683 | the Diff panel's base picker stays clickable in a narrow panel | B.7 | the scrolling toolbar and its widths test |
| #684 | a Tasks panel edit changes one task | silent | the `goalTaskEdit` entries in `RpcAuthorization.ts` and `RpcInstrumentation.ts` (in the trial) |
| #686 | copied thread links open on Loom's own server | B.6, B.8, B.9, silent | every `shareOrigin()` call, re-homed under DL-3520 |
| #687 | the archive page searches its own threads and nests children | B.8 | the nesting (DL-3522 supersedes the search) |
| #691 | a scheduled prompt's label names the task and the thread that scheduled it (Loom migration 1075) | B.3, B.4, silent | `prompt_author_thread_id` in `ScheduledTaskService.ts`, beside upstream's new `gate_script` column (migration 135, #50365) in the row type, decode and upsert |
| #692 | ten pull 18 gaps | B.3, B.5, B.6, B.7, B.8, B.10, silent | the move refusal (DL-3521); `readAbsoluteFile` delegating to `readFile` in `WorkspaceFileSystem.ts` (four hunks covered only by the file-head marker at l.36) and its `ws.ts` mapping; the parser stays deleted from `reviewCommentContext.ts` |
| #703 | the foreign-home refusal lets the dev Replay instance through | B.3 | the `isDevReplayInstance` arm in `ProviderSessionManager.ts` |
| #709 | a child's Diff panel opens on its own lines | B.7, silent | the marked blocks in `DiffPanel.tsx`, including `TurnEditsNote` |
| #711 | usage from scripts a thread runs is tied to it | silent | `apps/server/package.json`'s `@earendil-works/pi-ai` dependency (JSON, no marker possible); the `./scriptUsageTag` export; the workspace pin |
| #712 | an isolated child checkout and branch; a disk floor before recreating a checkout; setup scripts take turns | B.3, B.5, B.6, B.7, silent | all marked; the disk-floor test case (below) |

**How they meet.** Four Loom test cases sit unmarked, or in files upstream deleted, so a coder reading for `loom:` misses them. Find them by content (DL-3512):

- #655, `packages/provider-pi/src/server/adapter.test.ts` trial l.2669 to 2690: "completes a compact Pi refuses as too small" and "… as already compacted", inside B.4's hunk @2558, whose upstream side is 5 lines after #55179.
- #678, `apps/server/src/workspace/WorkspaceEntries.test.ts`: the `FileFinder.prototype.glob` spy that throws "glob must not run on the JS thread" (B.5).
- #680, `apps/server/src/orchestration-v2/ThreadFork.execution.test.ts` (deleted upstream): the hand-off summary names `consult_thread (threadId …)`. `ContextHandoffService.test.ts` keeps one assertion of the same wording, so this one may go.
- #712, `apps/server/src/orchestration-v2/ProviderTurnStartService.test.ts` (deleted upstream): "leaves a missing worktree missing when the disk has no room for it", the only test of a turn start refusing with `CheckoutNoRoomError`. Keep, in a Loom-only test.

**What Carl sees.** Nothing, if every row is carried.

**Resolved by** the zone files' rows (B.3 to B.10) and DL-3512 for the test cases. **Checked by** Gate 1 reading the B.4 hunk @2558 and the two deleted-file keeps; S2a running `adapter.test.ts`, `WorkspaceEntries.test.ts` and the Loom-only re-homes.

### 6.73 Open Loom PRs against the merge surface

The table below lists each open PR's files in the conflicted and silently merged sets and when it should land. Four small ones are cheaper before S1 (§8.1); the sidebar pills (#705) and Delete reach (#708) wait until after the pull (`follow-ups.md`).

### Open Loom PRs against the merge surface

32 Loom PRs are open (#423 to #717). On GitHub, 23 are mergeable (`BLOCKED` is branch protection, which `pnpm ship` merges past with `--admin`) and 9 conflict with `main`. Fourteen touch a file the merge conflicts in (`unmerged.txt`) or merges silently (`both-modified-automerged.txt`). They are listed below; the files come from `gh pr diff <n> --repo QuinRiva/loom --name-only`. The other eighteen touch Loom-only files or docs and merge mechanically. **Timing:**

- **Before S1 (Carl's word, §8.1):** #670, #673, #682, #685. Each makes one zone-file row an "if #N has landed" row.
- **After the pull:** #705 and #708.

**Migrations:** `main` ends at Loom 1077. #701 and #716 (which carries #701's commits) both hold 1078. #708 holds 1074 and takes the next free number at its rebase. Upstream's 134 to 137 are in the other ledger.

| PR | title | files in the conflicted set | files in the silent set | what the catch-up merge checks |
| --- | --- | --- | --- | --- |
| #670 | test(server): thread search survives database compaction | | `apps/server/src/persistence/DatabaseMaintenance.test.ts` | before S1. Run `DatabaseMaintenance.test.ts`: it fails unless B.5 kept `rebuildThreadSearchIndex` inside upstream's `rewrite` block, which #54689 rewrote to repair only on the requested restart |
| #673 | docs(agents): correct stale database size and retired plan-auto-open pointer | `AGENTS.md` (B.2; its lines sit outside hunk @136) | | before S1. Nothing beyond B.2's row |
| #682 | perf(web): move Loom chips onto the shared tooltip and drop Loom's remark summary | `apps/web/src/components/chat/ComposerPendingUserInputPanel.tsx` (B.6 hunk @276) | | before S1. The collapsed question header renders `markdownPlainText(question)` in whichever span B.6 kept; `pendingUserInputLoom.tsx` no longer imports remark |
| #685 | fix(test): host-only test failures in agent shells no longer need re-explaining (#609) | `scripts/lib/cli-external-packages.test.ts` (B.1, beside hunk @136) | `vite.config.ts` | before S1. `agentEnv.loom.ts` is still registered in the merged root `vite.config.ts` test setup (beside #53201's `excludeFiles` and DL-3508's line); B.1's hunk is written against `installed.names` / `installed.get` |
| #698 | chore(pi): retire unused pi patch 0001 (moved-worktree resume) | `pnpm-lock.yaml` (B.1) | | any time. The lockfile is regenerated; the pi patch bundle no longer lists 0001 |
| #714 | fix(loom): a model writing a long tool call is activity, not a stall | `packages/provider-pi/src/server/adapter.ts` (B.4; its 5-line insertion lands at trial l.2738, outside every hunk) | | any time. The `toolcall_` early return stays before upstream's `text_start` branch; `PiAdapterV2.loom.test.ts` passes on upstream's new FakePi testkit (#55179) |
| #681 | docs(skills): dev-server CLI examples use the dev-runner's baseDir | `AGENTS.md` (B.2; l.113 to l.121, outside the hunk) | | any time. Nothing |
| #491 | chore(server): delete the t3 goal CLI | | `apps/server/src/binCli.ts`, `apps/server/src/feedback/FeedbackReport.ts` | any time. Deleting the `goal` command leaves upstream's new CLI commands in `binCli.ts`; `FeedbackReport.ts` keeps DL-3148's lines (l.217 to l.230) |
| #693 | fix(loom): rework clause leaves true findings alone when nothing realistic fails or only m… | | `evals/package.json` | any time (Carl wants a discussion first). #53461 deleted the package `typecheck` scripts; the PR must not bring `evals`' back |
| #705 | feat(sidebar): Sub-threads and Goal tasks are their own row editor items | `apps/web/src/components/sidebar/SidebarThreadRow.tsx` (B.8), `apps/mobile/src/features/threads/thread-list-v2-items.tsx` (B.10) | | after the pull (three questions open with Carl). Rebase onto both zone files' resolutions |
| #708 | fix(server): deleting a thread removes everything Loom and pi hold for it | `apps/server/src/orchestration-v2/runtimeLayer.ts` (B.3) | `apps/server/src/cli/doctor.ts`, `apps/server/src/orchestration-v2/EffectWorker.ts` | after the pull; rebase and renumber its migration (it holds 1074). `purgeableThreads(withNothingLeft)` still bypasses only upstream's "has something left" clause after #55134; `layerDeletedThreadCleanupProvided` is wired into upstream's `layerCore` (#53427): a lost wiring fails silently, and `DeletedThreadCleanup.test.ts`'s wiring test catches it; `deletedThreads.loom.test.ts`'s schema guard classifies any new upstream table with a thread column (none in 134 to 137) |
| #423 | feat(web): download workspace files from the file browser and file viewer | `apps/web/src/components/DiffPanel.tsx`, `chat/MessagesTimeline.tsx`, `files/FileBrowserPanel.tsx`, `files/FilePreviewPanel.tsx` (B.6, B.7) | `apps/server/src/assets/AssetAccess.ts`, `AssetAccess.test.ts`, `apps/web/src/contextMenuFallback.ts` | after; untouched since 22 Oct, and a stale-items note recommends closing it (Carl's call). It conflicts with the trial in `AssetAccess.ts` (3), `AssetAccess.test.ts` (1), `fileSurfaceChrome.tsx` (1) and `contracts/assets.ts` (1) |
| #460 | docs(agents): move mechanics out of AGENTS.md into the docs it links | `AGENTS.md` (B.2; deletes the "Verifying" block that is hunk @136 and DL-3507's lines) | | after; it must be redone against DL-3507's wording |
| #470 | refactor(prompts): trim duplicated, false and stale model-read text from roles, tools, kic… | `AGENTS.md` (B.2; one line at l.220, outside the hunk) | | after. Nothing beyond a rebase |
| the other 18: #465, #477, #488, #489, #498, #641, #664, #669, #671, #672, #676, #679, #688, #699, #700, #701, #716, #717 | | | | any time; Loom-only files or docs. Watch for: #701 and #716 share migration 1078; #679 and #701 conflict in `WorkstreamDispatcher.ts`; #671 goes after #679 |

### 6.74 What is not a problem this time

- **Database and stream performance changes:**
  - Migration 136's dropped indexes, the node columns #54683 now writes NULL, and the new event, node and attempt ID shapes (#52984, #54685) meet no Loom query: Loom reads `provider_turn_id` only on provider turns and its own ledger, and parses no ID.
  - The outbox claim change (#55270, migration 137) reaches Loom only through the service.
  - Per-thread event routing (#54287) still delivers to every subscriber.
- **The launcher:** protocol stays 4, every name `loom-deploy` imports exists with the same shape, and no restart is owed.
- **Old clients:** no RPC method was removed or renamed. The shell wire gains only optional fields. The one default that changed, prompt suggestions, reads an older server's missing key as off.
- **The second phone app:** no Loom build or ship path uses it, and the store pipeline still builds `apps/mobile`.
- **The migration gate:** the cockpit's 133 recorded upstream migrations match the new build's names, so #54688's refusal passes (DL-3513 covers Loom's ledger).
