## Appendix B.3: server core (16 files, 24 hunks, 196 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

Two things in this zone are not mechanical and Gate 1 must read them closely: `CheckpointService.ts` (taking upstream's side silently breaks Loom's start-of-run baseline diff, which `apps/server/src/loom/baseline.test.ts` guards) and `ThreadSettlementService.ts`, whose four unions are easy but sit on top of a silently merged upstream change (#43558, in `ProjectionStore.ts`) that settles Loom children as soon as their run ends. That change is a §8.1 question (see "Silently merged files" below and the findings file); it does not change how S1 resolves the hunks.

### Paths in this zone
- `apps/server/src/cli/config.ts` · 1 hunk · 5 `loom:` lines · [24/13c]
- `apps/server/src/keybindings.test.ts` · 3 hunks · 2 `loom:` lines · [3/10c] [7/1c] [7/1c]
- `apps/server/src/mcp/McpHttpServer.ts` · 1 hunk · 2 `loom:` lines · [1/1c]
- `apps/server/src/orchestration-v2/CheckpointService.ts` · 1 hunk · 10 `loom:` lines · [28/18c]
- `apps/server/src/orchestration-v2/Orchestrator.ts` · 2 hunks · 53 `loom:` lines · [1/1c] [9/14c]
- `apps/server/src/orchestration-v2/ProviderSessionManager.test.ts` · 1 hunk · 4 `loom:` lines · [1/16c]
- `apps/server/src/orchestration-v2/ProviderSessionManager.ts` · 2 hunks · 23 `loom:` lines · [1/1c] [3/1c]
- `apps/server/src/orchestration-v2/ThreadSearch.test.ts` · 1 hunk · 8 `loom:` lines · [1/33c]
- `apps/server/src/orchestration-v2/ThreadSearch.ts` · 1 hunk · 6 `loom:` lines · [3/2c]
- `apps/server/src/orchestration-v2/ThreadSettlementService.ts` · 4 hunks · 18 `loom:` lines · [3/2c] [5/2c] [11/5c] [1/11c]
- `apps/server/src/orchestration-v2/testkit/ProviderReplayHarness.ts` · 1 hunk · 3 `loom:` lines · [2/1c]
- `apps/server/src/server.ts` · 2 hunks · 15 `loom:` lines · [2/2c] [5/3c]
- `apps/server/src/serverRuntimeStartup.ts` · 1 hunk · 7 `loom:` lines · [1/2c]
- `apps/server/src/serverSettings.ts` · 1 hunk · 1 `loom:` line · [9/12c]
- `apps/server/src/terminal/Manager.ts` · 1 hunk · 5 `loom:` lines · [2/2c]
- `apps/server/src/ws.ts` · 1 hunk · 34 `loom:` lines · [1/1c]

Every `loom`-bearing line of Loom's version of all 16 files is present in the trial file (lines mentioning `loom` at `HEAD` equal those in the trial file, per file), so the work is only the 24 hunks plus the two re-applications named below.

### Per-hunk doctrine

#### `apps/server/src/orchestration-v2/CheckpointService.ts` (1 hunk, 10 `loom:` lines)
Upstream #42473 (checkpoint captures run fewer git commands) makes the post-turn capture return a `range` measured from `previousCheckpointRef`; when present, `previousExists` comes from it and `diffCheckpoints`/`listAuthoredPaths` use the range "and the refs are then not read" (`CheckpointStore.ts:74-83`). Loom's P3-17 diffs a Loom thread's run from its own start-of-run baseline (`loomBaselineRef`) so another thread's edits in a shared checkout stay out of the run's summary. The silent merge already rewrote `refs` to `fromCheckpointRef: diffBaseRef, // loom:` with upstream's `...(range …)` beside it, so taking upstream's side verbatim would let the range (from the previous checkpoint) override Loom's baseline and bring the other thread's edits back. #43745 (reuse the last checkpoint after a steered message) merged silently into `captureScopeBaseline` after Loom's baseline block, which still runs first (DL-2104's placement); nothing to do there.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @796 | 28/18c | #42473 capture returns its range | P3-17: a Loom thread with a written start-of-run baseline diffs from it (`diffBaseRef`) | D | Keep Loom's `loomBaseline` and `diffBaseRef` block verbatim (its four `loom:` lines). Then, in place of `const { range } = captured;`: `// loom: (P3-17) the capture's range is measured from the previous checkpoint, so a baseline diff reads the refs` / `const range = diffBaseRef === previousCheckpointRef ? captured.range : undefined;`. Then upstream's `previousExists = range !== undefined ? range !== null : yield* checkpointStore.hasCheckpointRef({ cwd, checkpointRef: diffBaseRef, // loom:` … with upstream's `Effect.catch` warning unchanged. The silently merged `refs` (`fromCheckpointRef: diffBaseRef, // loom:`, `...(range === undefined \|\| range === null ? {} : { range })`) and `!previousExists \|\| range?.unchanged === true` then read the local `range` and are correct as merged. Proof: `apps/server/src/loom/baseline.test.ts` ("A's run-2 summary and diff exclude B's edit") must pass in S2. | reads |

#### `apps/server/src/orchestration-v2/ThreadSettlementService.ts` (4 hunks, 18 `loom:` lines)
Upstream: #42210 (a task delegated from a linked machine settles there; `thread.lineage.relationshipToParent === "subagent"` becomes `isDelegatedAppThread(thread)`, which is still true for every Loom child since all 6,949 Loom children on the cockpit have `subagent` lineage and none has `delegatedFrom`); #41116 (keep inactive threads whose branch has an open PR: a `deferred` set that sends would-settle threads to the branch lookup when the project's "keep pull requests" setting is on, default off and unset on the cockpit); #44363 and #44491 (settle scripts one at a time; forks and side chats sharing a worktree skip the script), #33995 (`latestResumingMessageAt`) and #29934 (`QUEUED_TURN_START_GRACE_MS` moved to `Orchestrator.ts`) all merged silently. Loom's side is #527 (a finished Loom root settles at its outcome time once its PR is known not to be open, `pending = undefined` until the lookup answers) and the Loom blockers (`loomSettleBlockers`). #41116 does not supersede #527: #527 settles a finished root at its outcome time, not after N idle days, and holds it whatever the setting; #41116 only defers the inactivity rule. Both kept, as pull 16 kept #527 beside #38926.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @408 | 3/2c | #42210 `isDelegatedAppThread` | blocked Loom threads are no candidate | U + E | `(automaticSettlementEnabled \|\| isDelegatedAppThread(thread)) &&` / `isAutoSettlementCandidate(thread, nowMs) &&` / `loomSettlement.get(thread.id)?.blocker == null, // loom:` | no |
| 2 @420 | 5/2c | #42210 | `pullRequest` may be `undefined` (lookup pending, #527) | U + E | Loom's three-line signature (`thread: (typeof candidates)[number],` / `pullRequest: SettlementPullRequest \| null \| undefined, // loom: undefined = lookup pending`), then upstream's `if (isDelegatedAppThread(thread)) {`. | no |
| 3 @484 | 11/5c | #41116 `deferred` set; #42210 | `awaitsLookup` and `pending` (#527) | U + E | Loom's `// loom:` comment and `awaitsLookup` arrow (six lines), then upstream's `const deferred = new Set<ThreadId>();`, then `const lookupCandidates = (yield* Effect.forEach(` / `candidates,` / `(thread) => {` / `if (isDelegatedAppThread(thread)) return settleThread(thread, null);` / `const pending = awaitsLookup(thread) ? undefined : null; // loom:`. `ThreadId` is already imported by upstream's side (line 13). | reads |
| 4 @514 | 1/11c | #41116 deferral | a would-settle thread passes `pending` on | U | Upstream's block with Loom's argument on the last line: `if (settledAt === null) return Effect.succeed(thread);` / upstream's `if (projectSettings.sidebarAutoSettleKeepPullRequests && thread.branch !== null && visibleThreadPullRequests(…).length === 0) { deferred.add(thread.id); return Effect.succeed(thread); }` / `return settleThread(thread, pending); // loom:`. A finished Loom root can never be deferred (the deferral's condition implies `awaitsLookup`, which makes `pending` undefined and `settledAt` null for it), so the two rules do not meet. The silently merged `.filter(awaitsLookup); // loom:` already replaces upstream's two filters with the same conditions. | reads |

Silently merged here and correct: the group loop's `settleDeferred` and `deferred.has(thread.id) && pullRequest?.state !== "open" ? null : pullRequest` call `settleThread` with values Loom's widened signature accepts; Loom's `loomFinishedRootAt` lines (three call sites) are intact.

#### `apps/server/src/orchestration-v2/Orchestrator.ts` (2 hunks, 53 `loom:` lines)
#44774 (hand a thread off to a linked environment) adds `OrchestratorThreadMovedError`; #29934 adds a queued-wake grace check to `thread.auto-settle`. All 82 lines mentioning `loom` survived; `mapDispatchError`, `loomSettleBlockers` and `LoomDispatchDeferredError` are still imported and defined.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @446 | 1/1c | #44774 `OrchestratorThreadMovedError` | `LoomDispatchDeferredError` in the error union | U | Both: `LoomDispatchDeferredError, // loom: never receipted (dispatchWithReceiptEffect)` then `OrchestratorThreadMovedError,`. | no |
| 2 @16654 | 9/14c | #29934 settle waits for a queued wake | race guard: a Loom thread awaiting its orchestrator or with unfinished sub-threads does not auto-settle | U | Both guards, each complete with its own `return yield* new OrchestratorDispatchError({ … }); }`: upstream's queued-run block (its two comment lines, `loadProjectionForCommand`, the `QUEUED_TURN_START_GRACE_MS` test) first, then Loom's `// loom: race guard …` block with `cause: loomBlocker`. The marker's shared tail (`});` / `}`) closes the second block only, so write the first block's closing lines yourself. | reads |

#### `apps/server/src/orchestration-v2/ProviderSessionManager.ts` (2 hunks, 23 `loom:` lines)
#41174 (idle sessions free their memory after 2 minutes) replaces the local `idleTimeoutMs` with `idleTimeoutFor(runtime)`: 2 minutes for a provider with native resume, 30 minutes without. Pi declares no `supportsNativeResume`, so pi keeps 30 minutes, as before. Loom's per-thread `entry.idleTimeoutMs` (2 hours for long-retention roots, from the session composer) still wins. The capability set `["workstream", "pull-requests"]` (line 718) and the Loom-child PR-watch exemption merged silently and upstream's own set is unchanged since the base, so §8.2's ruling holds with no work.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1833 | 1/1c | #41174 | per-thread idle release | D + E | `yield* Effect.sleep(Duration.millis(entry.idleTimeoutMs ?? idleTimeoutFor(probedRuntime))); // loom: per-thread`. `idleTimeoutMs` no longer exists in upstream's file; do not keep Loom's fallback name. | reads |
| 2 @1907 | 3/1c | #41174 | per-thread idle release | D + E | `const idleFiber = yield* Effect.sleep(` / `Duration.millis(entry.idleTimeoutMs ?? idleTimeoutFor(entry.runtime)), // loom: per-thread` / `).pipe(`. Upstream's other three `idleTimeoutFor` sites (thread unload, retry) stay upstream's. | no |

#### `apps/server/src/orchestration-v2/ProviderSessionManager.test.ts` (1 hunk, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @4380 | 1/16c | #42626 "Starting {provider}" only while it starts | the stream-failure test as `it.effect.each` over Pi's reported error (DL-2078) | T (D) | Keep Loom's `.each` shape. Add upstream's two lines inside `effect`, after the `lastError` assertion: `// The step the session was starting on ended with it.` / `assert.isUndefined(projection.providerSessions.at(-1)?.startupPhase);`. Add `startupPhase: "launch",` to Loom's `layerTest({ … })` object before `releaseRecorded`. Close with Loom's `}),`. Drop upstream's single-variant tail. | no |

#### `apps/server/src/orchestration-v2/ThreadSearch.ts` (1 hunk, 6 `loom:` lines)
#44705 (scope thread message results to selected projects) renames `searchMessages`' own `projectId: ProjectId | null` to `projectIds: ReadonlyArray<ProjectId> | null`. Loom's `Omit<…, "projectId">` existed only because upstream's field collided with Loom's contract field `projectId?: ProjectId`; the rename removes the collision. Loom's server already applies the clients' `projectIds` (`ThreadSearch.loom.ts:166-168`), so upstream's client change needs nothing.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @547 | 3/2c | #44705 `projectIds` | `Omit` around the contract's `projectId` | take upstream | Upstream's two lines: `input: OrchestrationSearchThreadsInput & {` / `readonly projectIds: ReadonlyArray<ProjectId> \| null;`. Loom's `// loom: Omit (contract has projectId)` line goes (a DL row: its reason is gone). The callers (`search` at trial 662, `searchThreads` at 706) are upstream's and pass `projectIds`. | no |

#### `apps/server/src/orchestration-v2/ThreadSearch.test.ts` (1 hunk, 8 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @240 | 1/33c | #41567, #44705 (the query-plan test, moved and re-pointed to `projectIds`) | note: the query-plan test dropped with 069's index (1065) | T | Keep Loom's note line; drop upstream's 33-line "reads the newest hits without sorting all of them". It is the same test Loom dropped at pull 16 (base line 288), it calls `ThreadSearch.messageHitsQuery`, which Loom does not export, and its `match` arm plans a query over the dropped index. | no |

#### `apps/server/src/cli/config.ts` (1 hunk, 5 `loom:` lines)
#44442 (relative startup directories with leading spaces) rewrites the two `rawCwd`/`cwd` lines with `normalizeServerCwdArgument`; #44031 adds `prepareDirectories`; #41730/#43478 move `port` below `host`. Loom moved `rawCwd`/`cwd` below its live-home refusal (`ensureHomeNotLive`, "nothing above this line writes"), so the trial file holds both upstream's new lines (inside the marker) and Loom's old ones (silently merged at trial 391-392): keeping both declares `rawCwd` twice.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @340 | 24/13c | #44442 | worktree home rule: `selectServerBaseDir`, its log line, `explicitBaseDir` from the rule | D | Take Loom's 24 lines verbatim; drop upstream's `explicitBaseDir`/`baseDir` lines and its four `rawCwd`/`cwd` lines from the marker. Then rewrite the silently merged lines below the `ensureHomeNotLive` block (trial 391-392) to upstream's form: `const rawCwd = Option.isSome(normalizedFlags.cwd) ? yield* normalizeServerCwdArgument(normalizedFlags.cwd.value) : process.cwd().trim();` / `const cwd = path.resolve(yield* expandHomePath(rawCwd));`. `normalizeServerCwdArgument` writes nothing, so Loom's "nothing above writes" comment stays true. Afterwards `rg -n "const rawCwd" apps/server/src/cli/config.ts` shows one hit. | reads |

#### `apps/server/src/keybindings.test.ts` (3 hunks, 2 `loom:` lines)
Upstream added `scriptBindingsAtChatNewCutoff`, which derives the filler count from `DEFAULT_RESOLVED_KEYBINDINGS`. Loom's dismiss-all and thread-tab defaults live in that list (`packages/shared/src/keybindings.ts:78`, `:138`), so the helper already counts them: Loom's hand-kept `LOOM_DEFAULTS_AFTER_CHAT` is superseded.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @55 | 3/10c | upstream helper | `LOOM_DEFAULTS_AFTER_CHAT = 1` | Superseded (T) | Upstream's helper; drop Loom's constant and its two-line comment (DL row). | no |
| 2 @613 | 7/1c | upstream helper | 210 minus Loom's count | Superseded (T) | `yield* writeKeybindingsConfig(keybindingsConfigPath, scriptBindingsAtChatNewCutoff(1));` | no |
| 3 @650 | 7/1c | upstream helper | 209 minus Loom's count | Superseded (T) | `yield* writeKeybindingsConfig(keybindingsConfigPath, scriptBindingsAtChatNewCutoff(0));` | no |

#### `apps/server/src/server.ts` (2 hunks, 15 `loom:` lines)
#44363 adds `PendingSettleScripts` (settlement registers queued settle scripts; storage cleanup reads them). Loom provides its own search index as upstream's `ThreadSearch` service (§8.2, 1065).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @252 | 2/2c | #44363 | `ThreadSearchLoom` and `ThreadEmbedderLive` imports | U | Loom's two lines, then `import * as PendingSettleScripts from "./orchestration-v2/PendingSettleScripts.ts";`. Drop `import * as ThreadSearch from "./orchestration-v2/ThreadSearch.ts";` (base line Loom removed; after hunk 2 nothing in the file reads it). | no |
| 2 @821 | 5/3c | #44363 | Loom's search behind upstream's service, with its embedder | U | Upstream's comment line, then `Layer.provideMerge(` / `Layer.mergeAll(` / `ProjectStore.layer,` / `ThreadSearchLoom.layer.pipe(Layer.provide(ThreadEmbedderLive)), // loom: semantic half of search` / `PendingSettleScripts.layer,` / `),`. `PendingSettleScripts` must be provided: `ThreadSettlementService` now requires it. | reads |

#### `apps/server/src/serverRuntimeStartup.ts` (1 hunk, 7 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3 | 1/2c | automatic git fetch interval | `PI_DEFAULT_MODEL` replaces `DEFAULT_MODEL` | U | `PI_DEFAULT_MODEL, // loom: …` then `DEFAULT_AUTOMATIC_GIT_FETCH_INTERVAL,`. Drop `DEFAULT_MODEL` (no other reference in the file). | no |

#### `apps/server/src/serverSettings.ts` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @174 | 9/12c | #45175 `redactMcpServerSecrets`; HTTP usage sources for older clients | redact an openai-compatible embedder key | U | `return redactMcpServerSecrets({` / `...shaped,` / `secretProviders: …,` / upstream's comment and `usageLimitSources: …` / Loom's comment and `...(shaped.threadSearchEmbedding.provider === "openai-compatible" && … : {}),` / `});`. Loom's spread last, inside upstream's wrapper. | no |

#### Mechanical unions

| File | Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `apps/server/src/mcp/McpHttpServer.ts` | 1 @124 | 1/1c | #43209 `routineSpan` | `LoomToolkitRegistrationLive` import | U | Both imports. | no |
| `apps/server/src/orchestration-v2/testkit/ProviderReplayHarness.ts` | 1 @386 | 2/1c | `NodeCrypto.layer` for the stores | `LoomStore.layer` in the stores | U | `LoomStore.layer, // loom: …` / `).pipe(Layer.provide(Layer.merge(layerDatabase, NodeCrypto.layer)));` | no |
| `apps/server/src/terminal/Manager.ts` | 1 @56 | 2/2c | `Cause`, `Clock` imports | `withLocalNodeModulesBin` import and its `// loom:` comment | U | Loom's two lines then upstream's two; all four names are used (trial 696, 1800, 2098). | no |
| `apps/server/src/ws.ts` | 1 @4022 | 1/1c | `ProviderMaintenanceRunner` in the outer layer | `LoomDeploy` | U | Both lines (`loomDeploy` is used at 4118, `providerMaintenanceRunner` at 4130). | no |

### Silently merged files in this zone Gate 2 should read
- `apps/server/src/orchestration-v2/ProjectionStore.ts`: all 47 `loom` lines are intact and still mean what they did (open questions excluded from the pending-request, settlement and S4 subqueries; `orchestration_v2_projection_turn_items_node_ordinal_idx`, which Loom's S4 subqueries name in `INDEXED BY`, still exists, since no migration 109 to 120 drops it; the cold-shell join DL-1650 sits beside upstream's new `delegatedFrom` columns; 116's fork membership falls back to the old timestamp rule when `fork_run_ids_json` is null, which covers Loom's `thread.fork.prepare` children). **The meaning change is upstream's own:** #43558 adds an `OR` arm to `getSettlementCandidates` (trial 9224-9246) that admits a `subagent` child once its latest run has ended and no task record for it is still running. Loom children have no task record (0 of 6,949), so every Loom child becomes a candidate the moment its run ends, whatever its parent's state. Loom's own blockers still hold a child awaiting its orchestrator or with unfinished sub-threads. This reverses the premise of pull 16's §8.2 ruling "Loom children settle with their parent" (DL-2250); see the findings file (`server.md`), "Decisions for Carl".
- `apps/server/src/orchestration-v2/Orchestrator.ts`: #44774's handoff states (`departing`/`departed` refuse `message.dispatch` and continuation metadata with `OrchestratorThreadMovedError`, trial 16824, 16862). No Loom path checks for it; unreachable on the cockpit (linked environments off, 0 peer links).
- `apps/server/src/orchestration-v2/ThreadSettlementService.test.ts`: upstream's #43558 and #44363 cases run on the harness Loom's block extended (`loomWorkstreams`); Loom's finished-root blocks (trial 1065, 2464) are intact.

### Unmarked files S1 must edit
None. The only re-application outside a marker is inside `cli/config.ts` itself (trial 391-392, above).

### Left for the integration tracks (S2)
- `apps/server/src/loom/baseline.test.ts`: must pass; it is the proof of the `CheckpointService.ts` resolution.
- `apps/server/src/loom/prToolkit.test.ts` "settle-on-merge settles neither a done shipper under an active root …" (DL-2250's re-point): under #43558 a done shipper whose run has ended now settles while its root is active, so the assertion may flip. Re-point to whatever Carl rules on the children question; do not assert the old behaviour by changing product code.
- `ThreadSettlementService.test.ts`, `ProjectionSettlement.test.ts`: upstream's new "subagent settles without its parent" cases; Loom-shaped children (no task record) are not covered by them, and a Loom case belongs with the ruling.
- `ThreadSearch.test.ts`: upstream's new search-text cases (#45271, #45354, #45499 link addresses; #44741 older settled hits; #44245 title over message) run against upstream's `ThreadSearch` layer on Loom's schema. Any that read through 069's index fail there and are dropped under Rule T with a marked note, as DL-2239 did.
- `ProviderSessionManager.test.ts`: confirm upstream's `startupPhase` assertion also holds for the Pi reported-error variant of the `.each`.
- Issue #607 item 3 (`ProviderOrchestrationAdapterInfrastructure.ts` l.27-32 and the test "subagent threads stored under a legacy id keep it when re-derived"): S2a drops both in one commit with a DL row (findings file, "Seams").
