## Appendix B.4: providers, pi and usage (15 files, 41 hunks, 188 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

Bound by pull 16's rulings: Loom's last-good-reading rule only (DL-2080, DL-2081, DL-2416); the sender note skipped for pi (DL-2074); DL-905 (pi's system prompt gets no orchestration or PR-linking text, and `T3_LOOM_HIDDEN_TOOLS_ENV` hides withheld tools under both names); text generation through the hub; `agentContextBudget.json` takes upstream's values and S2 re-measures (DL-1654).

Upstream PRs behind this zone: #43026 (`96423cb5e2`, the hub stops reading Antigravity; `antigravityUsageLimits.ts` deleted, `HubProvider.header(account)` loses `platform`/`architecture`, `read` loses its `Digest` requirement), #43782 (`9c67c7da9b`, `readAccounts` returns `{ accounts, unreadProviders }`), #41726 (`316095659c`, hub read concurrency 16; `applyUsageLimitsProbe`), #41291 (`16742ca802`, HTTP quota sources), #43948 (`7fd04118be`, usage access consent), #43967 (`61180588a2`, `keepKnownLatestVersion`), #44863 (`96d1bf04f9`, `deriveReimportedProviderThread`), #41928 (`ff6b10e0a0`, `reportingResume`), #41649 (`67c442a17e`, `piAsyncRuns` pin), #42196 (`ae45e00923`, idle exit ends as stopped), #41779 (`258945f42f`, lighter alias declarations), #44121 (`affe0cdf9d`), #44902 (`9d1f3629b7`), #41767 (`e3b79cd0bf`), #44713 and seven other tool PRs (the budget JSON).

### Paths in this zone

- `apps/server/src/usage/cliproxyApi.ts` · 6 hunks · 24 `loom:` lines · [19/1c] [9/0o] [86/16c] [5/14c] [12/9c] [12/3c]
- `apps/server/src/usage/cliproxyApi.test.ts` · 15 hunks · 23 `loom:` lines · [1/1c]×9 [1/3c] [89/0o] [1/3c] [22/0o] [1/1c] [1/1c]
- `apps/server/src/usage/UsageLimitSources.ts` · 2 hunks · 14 `loom:` lines · [2/1c] [63/1c]
- `apps/web/src/components/usage/UsageLimitsPooled.tsx` · 1 hunk · 4 `loom:` lines · [7/4c]
- `packages/contracts/src/providerInstance.ts` · 1 hunk · 3 `loom:` lines · [25/4c]
- `packages/contracts/src/providerUsageLimits.ts` · 1 hunk · 3 `loom:` lines · [3/20c]
- `packages/provider-core/src/server/managedProvider.ts` · 3 hunks · 12 `loom:` lines · [29/16c] [10/4c] [12/1c]
- `packages/provider-core/src/server/managedProvider.test.ts` · 2 hunks · 2 `loom:` lines · [9/15c] [78/24c]
- `packages/provider-core/src/server/IdAllocator.ts` · 1 hunk · 6 `loom:` lines · [2/7c]
- `packages/provider-pi/src/server/adapter.ts` · 2 hunks · 52 `loom:` lines · [4/1c] [3/3c]
- `packages/provider-pi/src/server/mcpExtensionSource.ts` · 1 hunk · 18 `loom:` lines · [4/5c]
- `packages/provider-pi/src/server/rpc.ts` · 1 hunk · 2 `loom:` lines · [1/2c]
- `apps/server/src/provider/ProviderRegistry.test.ts` · 2 hunks · 21 `loom:` lines · [9/38c] [34/1c]
- `apps/server/src/provider/AgentContextBudget.test.ts` · 2 hunks · 4 `loom:` lines · [2/1c] [2/8c]
- `apps/server/src/provider/agentContextBudget.json` · 1 hunk · 0 `loom:` lines · [3/3c]

### Per-hunk doctrine

#### `apps/server/src/usage/cliproxyApi.ts` (6 hunks, 24 `loom:` lines)

Upstream deleted the Antigravity hub provider (#43026), so Loom's side of hunks 1 and 2 carries base lines upstream removed; `HubProvider.header` now takes only the account and `HubProvider.read` no longer needs `Digest`; `readAccounts` returns `{ accounts, unreadProviders }` (#43782) and reads with concurrency 16 (#41726). Loom's hub login seam and carry-forward (DL-2080) are re-applied onto that shape. Target: upstream's file plus Loom's delta, as in pull 16's B.7, with three Rule E renames.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @25 | 19/1c | #43026 imports shrink to `makeUnavailableUsageLimits` | Base's `antigravity*` import and `makeUsageLimits` (both deleted upstream with the Antigravity read), Loom's `cliproxyLogin` and `hubLogins.loom` imports, Loom's `ModelQuota` schema | U (with an `o`-style trap) | Upstream's one-line `import { makeUnavailableUsageLimits } …`, then Loom's two marked imports and the marked `ModelQuota`/`ModelQuotas` block. Drop the `antigravityUsageLimits.ts` import (the file is gone, `dangling-imports.json`) and `makeUsageLimits` (its one use was the Antigravity read) | no |
| 2 @61 | 9/0o | #43026 drops `project_id` from `AuthFile` | `project_id` (base) plus Loom's `status`, `status_message`, `last_refresh`, `modtime`, `created_at`, `model_quotas` and comments | U | Loom's eight lines without `project_id` (upstream deleted it; `grep project_id` on `:3:` is empty) | no |
| 3 @664 | 86/16c | #43026 `call` uses `provider.header(account)`; upstream's own catch | `readAccount` body: `login` from `cliproxyLogin`, `base`, the signed-out early return, the one-year-token refusal, the success map with `login`, Loom's catch (traffic reading versus carried reading, else the hub's reason) | D | Loom's side, with Rule E: `provider.header(account)` (no `platform, architecture`; those bindings are gone); `read`'s type `Effect.Effect<HubReading, UsageLimitSourceError \| Schema.SchemaError>` (no `Digest.Digest`); drop `Effect.provideService(Digest.Digest, digest)` from the pipe. The success map stays `{ id: account.id, driver: provider.driver, login, ...reading }` (upstream's own return plus `login`); reword its comment to "loom: login beside the reading's own identity", since the Antigravity case it named is gone. Upstream's catch is replaced by Loom's (DL-2080). Upstream's `return { id, driver, ...reading }` line is already absent in the trial (Loom's deletion merged), which is right | reads |
| 4 @774 | 5/14c | #43782 return type `{ accounts, unreadProviders }`; listing inside | Loom's split signature (`previous`, `accounts` listed by the caller, `record`) and `carried` | D | Loom's three parameters and `carried` line, with upstream's return type (`{ readonly accounts; readonly unreadProviders }`). Drop upstream's `authFiles(hub)` listing: Loom's `listAccounts` (trial l.926) does it with the same error mapping | reads |
| 5 @800 | 12/9c | #43782 `unreadProviders` | Loom's `carriedFor` (U1 identity guard) | U | Upstream's `unreadProviders` block, then Loom's `carriedFor`. Both read the passed `accounts` | reads |
| 6 @828 | 12/3c | #41726 concurrency 4 → 16 | `readAccount(hub, account, provider, carriedFor(…), record(account.email))` | U | Loom's call with `{ concurrency: 16 }` (Loom's 4 was base's value, not a choice). The trailing `return { accounts: …, unreadProviders }` is upstream's and already merged | no |

Confirm afterwards (DL-1222 method): every `loom` line of `origin/main`'s file is present or named. Named drops: the `antigravity*` import block and the `platform`/`architecture` arguments and `Digest` requirement on Loom's lines (upstream removed what they fed). Nothing else of Loom's goes.

#### `apps/server/src/usage/UsageLimitSources.ts` (2 hunks, 14 `loom:` lines)

Upstream added HTTP quota sources (#41291: an `http` branch in `readSource`, an `HttpClient` dependency) and the skipped-provider list (#43782); #41726 reads sources with unbounded concurrency.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @33 | 2/1c | #41291 imports `Schema` | `Schedule` and `Schema` imports, both marked | U (duplicate trap) | `import * as Schedule from "effect/Schedule"; // loom` and one unmarked `import * as Schema from "effect/Schema";`. Keeping Loom's marked `Schema` line too declares it twice | no |
| 2 @158 | 63/1c | #41291 `const http = yield* HttpClient.HttpClient` | The hub login record (`hub-logins.json`), `confirmedAt`, `detectLogins` | U | Upstream's `http` line, then Loom's block whole | reads |

Silently merged in this file, two edits S1 makes here:

1. **Compile break (#43782).** Loom's "one listing" block (trial l.~298) does `read.map(…)` on what is now `{ accounts, unreadProviders }`, and upstream's following `const { unreadProviders } = accounts.success` expects that object. Write `return { ...read, accounts: read.accounts.map((account) => { …relogin… }) };` (marked) so both Loom's re-login schedule and upstream's skipped-provider note work.
2. **Login dialog on an HTTP source.** Loom's `enabledSource` (login start/finish) accepts any enabled source with a key, so an `http` source's bearer token would be sent to that URL as a hub management key. Add `|| config.kind !== "cliproxy"` (marked) to its refusal, as upstream did in `consumeResetCredit`. No HTTP source exists on the cockpit; this is a guard, not a fix of something seen.

Survived as they stand: `publish(snapshots); // loom:` (no `keepLastGoodReadings`, DL-2081), `previous` matched by id and `endpoint`, `carriedAccounts` on a failed listing. Loom's `previous` is computed before upstream's `http` branch and is unused there; harmless.

#### `apps/server/src/usage/cliproxyApi.test.ts` (15 hunks, 23 `loom:` lines)

Rule T. Thirteen hunks are one line each: upstream destructures `const { accounts: result } = yield* api.readAccounts(config)`; Loom calls `readAll(api, [])` (its listing moved out). Loom's `readAll` helper (trial l.50) already returns whatever `readAccounts` returns, so after the shape change it returns `{ accounts, unreadProviders }` too.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 to 9, 14 @225…@918 | 1/1c | #43782 destructuring | `readAll(api, [])` / `readAll(yield* test.api, [])` | T, E | `const { accounts: result } = yield* readAll(api, []);` (or `readAll(yield* test.api, [])`), keeping Loom's marker comment where it had one | no |
| 10 @748, 12 @871 | 1/3c | #43782 | `const [account] = yield* readAll(…)` | T, E | `const { accounts: [account] } = yield* readAll(yield* test.api, []);` | no |
| 11 @770 | 89/0o | #43026 deleted three Antigravity tests | Base's Antigravity summary, user-agent and listing-email tests, each with Loom's `readAll` line | T (upstream deletion) | Drop all three: they test the deleted Antigravity reader. Loom's only line in them is the `readAll` call | no |
| 13 @882 | 22/0o | #43026 deleted the blank-project test | Base's "rejects a missing or blank Antigravity project" with Loom's `readAll` | T (upstream deletion) | Drop | no |
| 15 @967 | 1/1c | #43782 | `expect(yield* readAll(api, [])).toEqual([])` | T, E | `expect(yield* readAll(api, [])).toEqual({ accounts: [], unreadProviders: [] });` | no |

Outside the hunks: six Loom calls that read the result as an array (trial l.336, 435, 446, 468, 587, 610) and one upstream `api.readAccounts(config)` (l.990) also change; listed for S2.

#### `apps/web/src/components/usage/UsageLimitsPooled.tsx` (1 hunk, 4 `loom:` lines)

#41291 shows HTTP quota sources as their own cards; the empty-state test gains `quotaSources.length === 0`.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @706 | 7/4c | #41291 | Hub login notices and unlinked-source notices above the pools; the empty state also waits on them | U | Loom's comment, `<HubLoginNotices alerts={logins} />`, `<LimitNotices notices={unlinked} variant="error" />`, then the condition `pools.length === 0 && notices.length === 0 && logins.length + unlinked.length === 0 && externalLinks.length === 0 && quotaSources.length === 0 ? (` | no |

`accountHue` (exported for the sidebar meter) survived at l.60.

#### `packages/contracts/src/providerInstance.ts` (1 hunk, 3 `loom:` lines)

#43948 adds `ProviderUsageAccess` and the `usageAccess` field (already merged into `ProviderInstanceConfig` beside Loom's `usageSources`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @74 | 25/4c | #43948 `ProviderUsageAccess` | `ProviderUsageSourceKind`, `ProviderUsageSource` (the subscription-usage poller's sources) | U | Loom's block, then upstream's `ProviderUsageAccess` and its type | no |

#### `packages/contracts/src/providerUsageLimits.ts` (1 hunk, 3 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @152 | 3/20c | #41291 `HttpQuotaAccount`, `HttpQuotaResponse` | The three-line comment that documents `UsageLimitSourceSnapshot`'s carry-forward | U | Upstream's two schemas, then Loom's comment directly above `export const UsageLimitSourceSnapshot` (it describes that struct) | no |

`UsageLimitSourceLogin*` exports, which Loom-only files import, survived (l.101 to 136).

#### `packages/provider-core/src/server/managedProvider.ts` (3 hunks, 12 `loom:` lines)

#41726 split usage-only refreshes into `applyUsageLimitsProbe` (for drivers with `checkUsageLimits`; pi has none, so pi keeps the full-refresh path); #43967 adds `keepKnownLatestVersion` after the snapshot is built.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @73 | 29/16c | #41726 `UsageLimitsProbeResult`, `unpackUsageLimitsProbe` | `EnrichableField`, `carryForwardEnrichment` (a base refresh never blanks the palette) | U | Loom's block, then upstream's | no |
| 2 @324 | 10/4c | #43967 `usageSnapshot` then `keepKnownLatestVersion` | `carryForwardEnrichment` wraps the base | U | `const usageSnapshot = withUsageLimits(carryForwardEnrichment({ base: <upstream's workspaceId ternary>, previous: state.snapshot, enrichmentOwnedFields: input.enrichmentOwnedFields ?? [] }), usageLimits);` with Loom's comment; upstream's `const snapshot = input.enrichSnapshot ? keepKnownLatestVersion(…) : usageSnapshot` follows unchanged | reads |
| 3 @579 | 12/1c | #41726 `yield* applyUsageLimitsProbe(input.checkUsageLimits)` | The old inline usage-recovery probe with `keepOnSilentProbe: state.usageLimitsFed` and the `usageLimitsFed` update | D | Upstream's one line. Re-apply in `applyUsageLimitsProbe`'s returned state: `usageLimitsFed: usageLimits === state.snapshot.usageLimits && state.usageLimitsFed, // loom:`, so a probe that replaces a feeder's reading still clears the fed flag. Loom's `keepOnSilentProbe` there is superseded: `applyUsageLimitsProbe` returns early on an undefined probe, which keeps the published reading for every driver (a DL row) | reads |

The other Loom lines (`usageLimitsFed` in state and in `applySnapshotBase`, `retractUsageLimits`, `enrichmentOwnedFields`) merged silently and stay.

#### `packages/provider-core/src/server/managedProvider.test.ts` (2 hunks, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @745 and 2 @778 | 9/15c, 78/24c | #43967 "keeps a known update through a recheck of the same installed version" | Loom's two `carryForwardEnrichment` tests ("surfaces base-probe skill changes…", "carries enrichment-owned models and skills forward…") | T | The hunks interleave three tests around shared `makeManagedServerProvider({` lines. Result: Loom's two tests whole, then upstream's test whole | no |

#### `packages/provider-core/src/server/IdAllocator.ts` (1 hunk, 6 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @265 | 2/7c | #44863 `deriveReimportedProviderThread` | The comment on `randomId` (uuid alone is the identity) | U | Upstream's function, then Loom's comment directly above `const randomId`. Recommended with it: the new function joins a derived provider thread id into another id, which is the compounding Loom's `deriveId` exists to stop ("every derive entry is deriveId", l.296), so write `deriveId("provider-thread", "reimport", threadId, providerThreadId)` with `// loom: digest form, see deriveId.` Nothing parses the id (no test or reader matches `reimport`) | no |

#### `packages/provider-pi/src/server/adapter.ts` (2 hunks, 52 `loom:` lines)

Twelve `fix(pi)` PRs this week; two reach Loom's lines. #41928 wraps the resume request in `reportingResume` (the composer's "resuming" step); #41649 pins the session while an async pi-subagents run works. The rollback rewrites (#42616, #42666, #42662) touch no Loom line; `forkThread`, where Loom's thread_fork cut (O3) lives, is unchanged upstream.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3378 | 4/1c | #41928 `const result =` then `reportingResume(lifecycleRequest(…))` | The resume sanitiser (codex tool ids would 400 an Anthropic resume) before the switch | U | Loom's comment and `if (resumeId != null) yield* loomHooks.sanitiser(resumeId, threadInput.modelSelection.model);`, then upstream's `const result =` ternary. The sanitiser stays before the switch, as pull 16 §6.3 requires | reads |
| 2 @3632 | 3/3c | #41649 `piAsyncRuns.size > 0`; `(providerThread, probe)` | A running Loom background job pins the session (`loomJobs.running > 0`) | U | Both comments; `hasPendingBackgroundWork: Effect.sync(() => pendingWake !== null || piAsyncRuns.size > 0 || loomJobs.running > 0)` with the Loom term marked; upstream's `hasPendingBackgroundWorkForThread: (providerThread, probe) =>` | reads |

Silently merged, one edit S1 makes here: #42196 ends the session as **stopped** rather than **error** when Pi exits "idle", and its `idle` test (trial l.~3066) counts `piAsyncRuns` but not Loom's background jobs. A Pi that dies while a Loom background job runs would now end quietly, and the job's wake never comes. Add `loomJobs.running === 0 && // loom: a job dies with Pi; that exit is not idle` beside `piAsyncRuns.size === 0`. This matches hunk 2's rule that a running job is pending work, and upstream's own treatment of async subagent runs. Steer stash (DL-2401/2402), `reportedError` and the liveness resume are unaffected: an exit with an active turn is not idle and fails as before.

#### `packages/provider-pi/src/server/mcpExtensionSource.ts` (1 hunk, 18 `loom:` lines)

#41779 registers each `mcp__t3_code__` alias with a one-line description and an empty schema (its declaration only stands in for the public tool), and renames alias calls at `message_end`. Upstream's prose, taken as written.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @503 | 4/5c | #41779 alias `description`/`parameters` | `promptSnippet`/`promptGuidelines` from `_meta` (Loom's tool prose, P3-2) | U | Upstream's three comment lines, `description: isAlias ? … : …`, then Loom's two marked spreads, then `parameters: jsonSchemaToTypebox(isAlias ? { type: "object" } : tool.inputSchema)`. Keep Loom's spreads on both names, as today: gating them on `!isAlias` would change what pi's prompt says, which is not merge work | reads |

Silently merged and correct: the DL-905 strip (l.2 and l.633: no orchestration or PR-linking text, no returned system prompt); `loomHiddenTools` checked before the alias in `exposure` and in `followsPublicTool`. A call to a withheld tool's alias is not renamed at `message_end` (its public name is never active) and its `execute` refuses it. `T3_LOOM_HIDDEN_TOOLS_ENV` export survived (l.12). New upstream handlers (`message_end` rename, `context` image relabel, #44902) are additive.

#### `packages/provider-pi/src/server/rpc.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @15 | 1/2c | #41767 `windowsSystem32Path` import | `withLocalNodeModulesBin` added to the `shell` import | U | `import { windowsSystem32Path } from "@t3tools/shared/windowsSystem";` then Loom's marked `import { resolveSpawnCommand, withLocalNodeModulesBin } from "@t3tools/shared/shell"; // loom: worktree-local bin` | no |

#### `apps/server/src/provider/ProviderRegistry.test.ts` (2 hunks, 21 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @4773 and 2 @4827 | 9/38c, 34/1c | #43787/#43624 "drops a retired gateway model…" (its spawner mocks `--version` 2.1.332 only) | Loom's "includes Claude Fable 5.1…" and "…Opus 5.5…" manifest tests | T | The hunks interleave three tests around one shared `.pipe(Effect.provide(layerMockSpawner(…` header. Result: Loom's two tests whole (each with its own spawner: `--version` 2.1.257 / 2.1.280 and `auth status`), then upstream's test whole with `--version` 2.1.332. Both models are still in upstream's `model-manifest.json`; if S2 finds either Loom test failing because the manifest moved, drop it with a DL row (it guards a driver Loom does not register) | no |

Outside the hunks: 2 of 20 fakes lack `retractUsageLimits` (20 `applyUsageLimits:` against 18), the DL-2079 pattern; S2.

#### `apps/server/src/provider/AgentContextBudget.test.ts` (2 hunks, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @23 | 2/1c | #44773/#44774 `McpInvocationContext` import | `LOOM_TOOL_DEFS`, `loomToolkitServiceStubs` imports | U | All three | no |
| 2 @179 | 2/8c | #44773 filters out `hiddenFromThreads` and `linkedCallersOnly` tools | Filters out Loom's own tools (measured by `agentContextLimit.test.ts`) | U | Loom's `.filter` and upstream's `.filter`, chained (order immaterial) | no |

#### `apps/server/src/provider/agentContextBudget.json` (1 hunk, 0 `loom:` lines)

[3/3c]: take upstream's three values (`6414`, `7983`, `63083`); S2 re-measures under DL-1654 (pull 16 landed Loom's `mcpToolListJsonBytes` at upstream's figure plus 86 bytes, DL-2255).

### Silently merged files in this zone Gate 2 should read

- `packages/provider-pi/src/server/adapter.ts` (silent part): the #42196 `idle` line above; `reportingResume` around Loom's sanitiser; no change to steer stash, `openTools`, `loomTokens` or the O3 fork cut.
- `apps/server/src/usage/UsageLimitSources.ts` (silent part): the two edits above.
- `packages/provider-pi/src/server/mcpExtensionSource.ts` (silent part): DL-905 strip and hidden-tool checks survived; read once against #41779's `message_end` rename.
- `apps/server/src/usage/UsageLimitSources.test.ts`: upstream's new HTTP-quota test lacks `ServerConfig.layerTest` (Loom's `make` reads `stateDir`, DL-1813); Antigravity tests deleted upstream went with it.
- `apps/web/src/components/usage/UsagePage.tsx`: #43948 replaces the whole page body with the usage access question while any enabled provider is unanswered; Loom's `TopThreadSpend` sits behind it until Carl answers once (see the usage access row in §8.1).
- `packages/shared/src/usageLimits.ts`: Loom's 25 lines survived beside #43026's deletions and #41291's `collectHttpQuotaSources`; dead-account row and `formatDuration` intact.
- `packages/provider-core/src/server/usageLimits.ts`: Loom's `removeUsageLimitWindows` and `keepOnSilentProbe` survived beside #43948's `withUsageAccess`.
- `packages/provider-pi/src/server/textGeneration.ts`, `status.ts`: extensions stay on and the probe skip stands; #42602's "reject text from failed responses" is additive.

### Unmarked files S1 must edit

None outside this zone's conflicted files. The silent-part edits (UsageLimitSources' listing block and `enabledSource`, the adapter's `idle` line) are in files S1 already resolves.

### Left for the integration tracks (S2)

- Typecheck: `cliproxyApi.ts` and `UsageLimitSources.ts` against #43782's return shape once hunks 3 to 6 and the listing block are written; `IdAllocator.ts` if `deriveId` is used.
- `cliproxyApi.test.ts`: the six silent Loom calls that index the result as an array (`const carried = yield* readAll(…)`, `const [account] = yield* readAll(…)`, l.587's direct `api.readAccounts(config, [], files, …)`, `const [merged] = …`) take `.accounts` or `{ accounts: [...] }`; upstream's l.990 `api.readAccounts(config)` becomes `readAll(api, [])`. Pull 16's two identity fixtures (DL-2245) still apply.
- `UsageLimitSources.test.ts`: marked `ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(Layer.provideMerge(NodeServices.layer))` on upstream's "publishes validated HTTP quotas as display-only accounts".
- `ProviderRegistry.test.ts`: `retractUsageLimits: () => Effect.void, // loom:` on the two new fakes; run Loom's Fable 5.1 / Opus 5.5 tests.
- `provider-pi`: `mcpExtensionSource.test.ts` and `.loom.test.ts` (the `.loom` fake pi may need `on("message_end")`/`on("context")` no-ops), `adapter.test.ts` (a test for the `idle` line: Pi exits with a Loom job running → session `error`, not `stopped`), `rollback.test.ts`, `rpc` `.loom`.
- `provider-core`: `managedProvider.test.ts`, `usageLimits` tests.
- `agentContextBudget.json`: re-measure (DL-1654).
