## Appendix B.4: providers, pi and usage (17 files, 42 hunks, 120 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

**S0 note (DL-3010).** Pi's idle release is §8.1 row 1; S1's server lane applies its recommendation (30 minutes, in `sessionComposerLive.ts`, B.3's unmarked edit), so S2a acts only if Carl rules otherwise.

Twelve of the seventeen paths are tests, and twenty of the hunks are `o` hunks where upstream's #49319 (`c4c0b716c2e`) deleted the test Loom had touched. In most of them Loom's only line is a fake's `retractUsageLimits` or a `readAll`/`listAccounts` call written to Loom's split hub reader; those go with upstream's deletion. Six Loom tests are kept because each is the only test of a Loom behaviour (the list is under each file and in "Tests kept"). The code hunks that need care are `managedProvider.ts` hunk 4 (upstream wrapped the probe-apply step in an uninterruptible block for #39361; Loom's three edits are re-applied inside it), `cliproxyApi.ts` hunk 3 (Loom's refusal handler plus upstream's no-redirect line from #46617, a security fix), `UsageLimitSources.ts` hunk 2 (an upstream-side block that would resurrect `keepLastGoodReadings`) and `builtInDrivers.ts` (upstream deleted `@t3tools/provider-grok`; the Pi-only registry stays).

One silently merged line changes pi's runtime and is a §8.1 question, not merge work: #49083 (`a36b40bdb0e`) has pi declare `canResumeAfterRestart: true`, so every pi thread without Loom's 2-hour long-cache override is now released after **2 minutes** idle instead of 30 (pull 17's §8.2 said "pi keeps 30 minutes: it declares no native resume"; that is no longer true). See `findings/providers.md`, seam 3.

Standing rulings this zone keeps: `builtInDrivers.ts` is Pi-only (PR-12); pi enabled by default and never in the disabled-by-default list (DL-913); Loom's hub reader with the last-good-reading rule only (DL-2080, DL-2081, DL-2416) and the `enabledSource` guard refusing a non-`cliproxy` source; `agentContextBudget.json` takes upstream's values and S2 re-measures (DL-1654); the `loomJobs.running === 0` idle term in `packages/provider-pi/src/server/adapter.ts`; #41779's alias handling in `mcpExtensionSource.ts`; DL-905 (no orchestration or PR-linking text in pi's prompt); DL-2072 (no `--no-extensions` text-generation probe).

### Paths in this zone

- `apps/server/src/provider/builtInDrivers.ts` · 2 hunks · 4 `loom:` lines · [9/11c@1] [3/24c@30]
- `apps/server/src/provider/agentContextBudget.json` · 1 hunk · 0 · [3/3c@2]
- `apps/server/src/usage/cliproxyApi.ts` · 3 hunks · 24 · [2/0o@16] [11/5c@32] [19/3c@593]
- `apps/server/src/usage/UsageLimitSources.ts` · 3 hunks · 16 · [2/0o@27] [0/78B@148] [77/15c@480]
- `packages/provider-core/src/server/managedProvider.ts` · 7 hunks · 11 · [2/2c@38] [4/4c@159] [1/1c@195] [66/78c@386] [20/18c@582] [9/4c@716] [2/1c@908]
- `apps/server/src/provider/ProviderRegistry.test.ts` · 9 hunks · 23 · [107/0o@1357] [98/0o@2477] [244/0o@2690] [134/0o@3070] [282/0o@3335] [21/30c@3881] [0/13B@3973] [242/47c@3998] [102/0o@4294]
- `apps/server/src/provider/CodexProvider.test.ts` · 1 hunk · 1 · [27/0o@286]
- `apps/server/src/provider/providerCompatibility.test.ts` · 1 hunk · 1 · [101/0o@151]
- `apps/server/src/usage/UsageLimitSources.test.ts` · 2 hunks · 5 · [1/2c@28] [225/0o@343]
- `apps/server/src/usage/UsageService.test.ts` · 1 hunk · 2 · [29/0o@1665]
- `apps/server/src/usage/cliproxyApi.test.ts` · 6 hunks · 21 · [47/7c@146] [3/2c@208] [40/0o@269] [14/0o@332] [204/0o@503] [34/0o@742]
- `packages/provider-acp-registry/src/server/driver.test.ts` · 1 hunk · 2 · [88/0o@959]
- `packages/provider-core/src/server/managedProvider.test.ts` · 1 hunk · 2 · [274/0o@806]
- `packages/provider-pi/src/server/adapter.test.ts` · 1 hunk · 2 · [113/0o@1573]
- `packages/provider-pi/src/server/mcpExtensionSource.test.ts` · 1 hunk · 3 · [2/34c@76]
- `packages/provider-pi/src/server/status.test.ts` · 1 hunk · 1 · [1/1c@349]
- `packages/provider-pi/src/server/textGeneration.test.ts` · 1 hunk · 2 · [57/0o@115]

### Per-hunk doctrine

#### `apps/server/src/provider/builtInDrivers.ts` (2 hunks, 4 `loom:` lines)

#46363 (`2576936451f`) replaced the Grok ACP adapter with the Grok Build SDK integration and deleted the `@t3tools/provider-grok` package (`packages/provider-grok` is gone at `$U`); upstream's lists lost `GrokDriver`. Loom's side is the Pi-only registry (PR-12) with the other drivers imported only for their usage readers. The reader lists below the hunks (trial l.61 to 80) merged without Grok and keep Loom's `AnyProviderDriver<unknown, BuiltInUsageReadersEnv> // loom:` line.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1 | 9/11c | #46363 drops the Grok import; imports carry `type …Env` | Loom's two-line comment and plain driver imports | U, E | Loom's side with the `import { GrokDriver } from "@t3tools/provider-grok/server";` line deleted (the package no longer exists). Do not take upstream's `AcpRegistryDriver`, `FxDriver` or `…Env` type imports: nothing in Loom's file uses them, and Kiro's import is already absent in the trial (Loom's deletion merged) | reads |
| 2 @30 | 3/24c | upstream's ten-driver `BuiltInDriversEnv` and `BUILT_IN_DRIVERS` | `BuiltInDriversEnv = PiDriverEnv` and `[PiDriver]`, both marked | standing ruling | Loom's three lines. Upstream's side compiles and would register ten drivers on the cockpit | reads |

#### `apps/server/src/provider/agentContextBudget.json` (1 hunk, 0 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @2 | 3/3c | #46233, #46221, #46510, #47243, #48739, #49008, #49683 (tool prose) | 6414 / 7983 / 63169 | DL-1654 | Upstream's three values (`6348`, `7936`, `63244`); S2 re-measures | no |

#### `apps/server/src/usage/cliproxyApi.ts` (3 hunks, 24 `loom:` lines)

Two upstream PRs: #46363 moved the hub's Grok usage reader in from the deleted package (`GROK_USAGE_URL`, `GrokUsageResponse`, `grokUsageResponseToLimits`, merged at trial l.~178 to 233, which is why `clampPercent` and `makeUsageLimits` are imported), and #46617 (`25281fba6bc`) made every management request refuse redirects (`Effect.provideService(FetchHttpClient.RequestInit, { redirect: "error" })`), so the hub's management key cannot follow a redirect to another host. Loom's `management` replaced upstream's `filterStatusOk` with its own refusal (`hubRefusal`: the HTTP status, and on `oauth-callback` the hub's own error text for the login dialog).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @16 | 2/0o | #46617 grows the `effect/http` import (upstream's five-name import follows the hunk) | Loom's one-line `import { HttpClient, HttpClientError, HttpClientRequest } from "effect/http";` and a blank | E | Delete Loom's line. In upstream's import below it keep `FetchHttpClient`, `HttpClient`, `HttpClientError`, `HttpClientRequest` and drop `HttpClientResponse`: its only use is upstream's `filterStatusOk` in hunk 3, which Loom's refusal replaces (trial l.26 and l.614 are the only two hits) | no |
| 2 @32 | 11/5c | #46363 imports `clampPercent`, `makeUsageLimits` for the moved Grok reader | `makeUnavailableUsageLimits` import, Loom's `cliproxyLogin` and `hubLogins.loom` imports, the `ModelQuota` block | U | Upstream's three-name `usageLimits` import, then Loom's two marked imports and the marked `ModelQuota`/`ModelQuotas` block | no |
| 3 @593 | 19/3c | #46617 `provideService(FetchHttpClient.RequestInit, { redirect: "error" })` | Loom's refusal `flatMap` (status, and `hubText`) | U | Loom's 19 lines, then upstream's `Effect.provideService(FetchHttpClient.RequestInit, { redirect: "error" }),`, then the shared `Effect.timeout("15 seconds")`. Do not take upstream's two `flatMap` lines (Loom's replace them). Upstream's new test "does not follow a redirect from the hub" fails without the `provideService` line | reads |

Confirm afterwards (DL-1222 method): every `loom` line of `origin/main`'s file is present. Named drops: none.

#### `apps/server/src/usage/UsageLimitSources.ts` (3 hunks, 16 `loom:` lines)

#48446 (`4fcbd5596a2`) made the settings watcher subscribe before its first read, compare with a structural `samePlainValue` (also used by `publish` and `streamChanges`, merged at trial l.429 and l.611) and re-poll a secret-backed source when `secretProviders` change; it deleted `Equal` because that was its last use upstream. #49716 (`b1f4a74ce7b`) names an anonymous HTTP quota source by its bare URL (merged at l.~205; inert, the cockpit has one `cliproxy` source and no HTTP source).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @27 | 2/0o | #48446 deletes `import * as Equal` | `Equal` (base) and `Path` (marked) | U | Keep both, and mark `Equal` now: `import * as Equal from "effect/Equal"; // loom: detectLogins`. Loom's `detectLogins` still calls `Equal.equals` (trial l.286); upstream no longer does, so an unmarked line would look like an upstream leftover next pull | no |
| 2 @148 | 0/78B | #48446 adds `samePlainValue`, `watchedUsageLimitSettings` | (empty: Loom deleted `keepLastGoodReadings`, DL-2081) | U, DL-2081 | Upstream's side **without** its first 38 lines (the `keepLastGoodReadings` doc comment and function, base text Loom deleted); keep `samePlainValue` and `watchedUsageLimitSettings` whole | reads |
| 3 @480 | 77/15c | #48446 settings watcher (`subscribeChanges`, `Stream.concat`, `changesWith(samePlainValue)`, `Stream.drop(1)`) | `enabledSource` (with the pull 17 guard `config.kind !== "cliproxy"` already in it), `loginStart`, `loginFinish`; its last three lines are base's `settingsService.streamChanges.pipe(Stream.map(…), Stream.changes,` | U | Loom's block through the end of `loginFinish` (drop its last three base lines), then upstream's fifteen lines. The shared `Stream.runForEach(() => refresh), Effect.forkScoped,` follows | reads |

Survived as they stand: `publish(snapshots); // loom:` (l.448, no `keepLastGoodReadings`), Loom's hub login records (l.240 to 300), the foreground-gate removal comment (l.~585), `loginStart, // loom` and `loginFinish, // loom` in the returned service.

#### `packages/provider-core/src/server/managedProvider.ts` (7 hunks, 11 `loom:` lines)

#39361 (`c4d445b8c25`, "available provider updates no longer flicker out during refreshes") adds a `published` flag, an enrichment barrier and `awaitEnrichmentOnRefresh`: an explicit `refresh` holds publication until the driver's one-shot enrichment (the version-advisory lookup) finishes, at most 25 seconds. **Pi opts in** (`packages/provider-pi/src/server/driver.ts`, `awaitEnrichmentOnRefresh: true`, merged). #48546/#48745 add a `needsUsageAccess` branch to `applyUsageLimits` (Antigravity only; inert for pi) and turn `refreshUsage` into a function. #49172 detaches the interval loop's trace span. #46363 did not touch this file.

Pi's path through the file: pi passes no `checkUsageLimits`, so `applyUsageLimitsProbe` never runs for pi; `refreshUsage` and the interval refresh both go through `applySnapshotBase`, where Loom's silent-probe keep lives (hunk 4). Pi's usage card is fed by Loom's poller through `applyUsageLimits` (`usageLimitsFed: true`, l.572, merged).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @38 | 2/2c | #39361 `published` | `usageLimitsFed` and its comment | U | Loom's two lines, then upstream's two | no |
| 2 @159 | 4/4c | #39361 `awaitEnrichmentOnRefresh` doc and field | the tail of the `enrichmentOwnedFields` doc and the field | U | Loom's four lines (they close the `/**` above the hunk), then a new `  /**` line and upstream's four lines | no |
| 3 @195 | 1/1c | #39361 `published: true` | `usageLimitsFed: false, // loom:` | U | Both lines | no |
| 4 @386 | 66/78c | #39361 wraps the probe apply in `Effect.uninterruptibleMask`, renames `generation`→`nextGeneration` and `snapshot`→`next` inside it, returns `published: !deferPublish`, publishes only when not deferred | Loom's three edits on base's shape: `keepOnSilentProbe` in `resolveUsageLimitsAfterProbe`; `carryForwardEnrichment` around the base in `usageSnapshot`; `usageLimitsFed` in the returned state | D | Upstream's 78 lines, with Loom's edits re-applied where the code now sits: (a) `resolveUsageLimitsAfterProbe({ published: …, probed: …, // loom: pi's probe reports no limits at all; only a signed-out // probe may clear what the usage poller published. keepOnSilentProbe: state.usageLimitsFed && probedSnapshot.auth.status !== "unauthenticated", })`; (b) `const usageSnapshot = withUsageLimits( // loom: a regressed probe must not blank the palette content we already have. carryForwardEnrichment({ base: <upstream's workspaceId ternary>, previous: state.snapshot, enrichmentOwnedFields: input.enrichmentOwnedFields ?? [] }), usageLimits);`; (c) in the returned state object, after `published: !deferPublish,`, `usageLimitsFed: usageLimits === state.snapshot.usageLimits && state.usageLimitsFed, // loom:`. Everything else is upstream's | reads |
| 5 @582 | 20/18c | #39361 `awaitEnrichment` | `retractUsageLimits` (the feeder's inverse write) | U | Loom's function, then upstream's. In Loom's function change `return [snapshot, { …, usageLimitsFed: true }]` to `return [state.published ? snapshot : null, { …, usageLimitsFed: true }]` with `// loom: held while a refresh awaits enrichment (#39361)`, as upstream now does in `applyUsageLimits` (l.567). Pi defers publication on an explicit refresh since #39361; without this a retraction in that window publishes the pre-enrichment probe snapshot, the flicker #39361 removes | reads |
| 6 @716 | 9/4c | #39361 `published` in `applyUsageLimitsProbe` | `usageLimitsFed` in the returned state | U | `const published = state.published \|\| probedSwitched;` then `return [published ? snapshot : null, { ...state, snapshot, usageAuthLabel, enrichmentGeneration, published, usageLimitsFed: usageLimits === state.snapshot.usageLimits && state.usageLimitsFed, // loom: },] as const;` (the `] as const;` is the shared context line) | reads |
| 7 @908 | 2/1c | #48745 `refreshUsage: () => refreshUsage()` | `retractUsageLimits, // loom:` and base's `refreshUsage: refreshUsage()` | U, E | `retractUsageLimits, // loom:` then upstream's `refreshUsage: () => refreshUsage(),` | no |

Confirm afterwards: every `loom` line of `origin/main`'s file is present. Named changes: Loom's `retractUsageLimits` now honours `published` (hunk 5). Silently merged and intact: `removeUsageLimitWindows` import (l.27), `carryForwardEnrichment` and its doc (l.85 to 110), `usageLimitsFed: true` in `applyUsageLimits` (l.572).

#### `apps/server/src/provider/ProviderRegistry.test.ts` (9 hunks, 23 `loom:` lines)

Rule T. Hunks 1 to 5 are base tests #49319 deleted whose only Loom line is a fake's `retractUsageLimits: () => Effect.void, // loom:`. Hunks 6 to 8 are one misaligned region: Loom's side holds Loom's pull-17 deletion note for the codex `binaryPath` test, a deleted base test, Loom's own pi-disabled test and three deleted base tests; upstream's side is the codex `binaryPath` test (#46363 and #39361 edited it) split over three hunks. After resolution the file has 13 `applyUsageLimits:` fakes and 13 `retractUsageLimits` lines (counted on the trial's kept sides), so no fake needs the DL-2079 line added.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1357 | 107/0o | #49319 | base "does not restore disconnected Pi models…", "persists Pi inventory removals…" (Loom: one fake line) | T | Drop | no |
| 2 @2477 | 98/0o | #49319 | base "publishes a new label for an instance the registry kept live", "reports a provider's mode limits…" | T | Drop | no |
| 3 @2690 | 244/0o | #49319 | base "publishes workspace skills while machine health is in error", "rescans a folder whose model catalog could not be read…" | T | Drop | no |
| 4 @3070 | 134/0o | #49319 | base "ignores a probe from an instance that settings replaced mid-refresh" | T | Drop | no |
| 5 @3335 | 282/0o | #49319 | base "persists the merged snapshot…", "streams the terminal update state…" | T | Drop | no |
| 6 @3881, 7 @3973, 8 @3998 | 21/30c, 0/13B, 242/47c | #49319 deletions; upstream's codex `binaryPath` test | Loom's 3-line note "the pi rewrite of 're-probes when settings change the codex binaryPath' was deleted…"; base "includes unavailable instance snapshots" (deleted upstream); **Loom's "surfaces the pi provider as disabled when its setting is disabled"** with its comment and the 3-line cursor-variant note; base `startupSettings` helper and its three tests ("applies a settings change saved…", "does not apply a queued settings change…", "retains the newer registry seed…"), all deleted upstream | T | From hunk 6's start to the end of hunk 8 the resolved file holds only: Loom's 3-line codex note, then Loom's pi-disabled test whole with its comments. Delete upstream's codex `binaryPath` test entirely, including the merged context lines between hunks 6 and 8 that belong to it (its layer stack, `runtimeServices`, the `registry` block): Loom's Pi-only registry never builds a codex instance, which is why pull 17 deleted it. Delete the base tests with their helpers `startupSettings` and `hydrateDuringSettingsChange` (trial l.4092, l.4110; upstream deleted all of them and nothing else uses the helpers). The shared `    );` line right after hunk 8's end marker closed a deleted test: delete it too, so the region ends with Loom's test's own `    );` and then the `  });` that closes the `describe` | reads |
| 9 @4294 | 102/0o | #49319 deleted "drops a retired gateway model…" | Loom's "includes Claude Fable 5.1…" and "includes Claude Opus 5.5…" (Loom-only, with comments) | T | Keep Loom's two tests at the head of `describe("checkClaudeProviderStatus")`; drop the base test. Pull 17's rule stands: if either fails because the manifest moved, drop it with a DL row (it guards a driver Loom does not register) | no |

#### `apps/server/src/provider/CodexProvider.test.ts` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @286 | 27/0o | #49319 | base "ranks qualified Codex models…" and "ignores custom models that shadow a preferred slug" (Loom re-pointed the second at `gpt-6-astra`) | T | Drop both. Upstream's own `DEFAULT_MODEL` is `gpt-6-astra` too (`packages/contracts/src/model.ts` l.140 at `$U`), so the Loom line encoded no Loom behaviour; "marks the most preferred available model as default" survives at l.~271 | no |

#### `apps/server/src/provider/providerCompatibility.test.ts` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @151 | 101/0o | #49319 | base "a remote policy refresh preserves a newer health result…" with Loom's fake `retractUsageLimits` | T | Drop | no |

#### `apps/server/src/usage/UsageLimitSources.test.ts` (2 hunks, 5 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @28 | 1/2c | #48446 imports `PubSub`, `Queue` | `Path` | U | All three, in upstream's order (`Path` before `PubSub`) | no |
| 2 @343 | 225/0o | #49319 deleted base "keeps an account's last good reading when the hub's next read of it is refused" | Loom-only "records a login made through the dialog and moves that account's schedule" and "reads the three paste shapes claude.ai's sign-in leaves"; the base last-good-reading test as Loom adapted it (its `ServerConfig.layerTest` line is marked) | T | **Keep all three** where they are, on upstream's harness (every helper they use, `BackgroundPolicy`, `SecretResolver`, `ServerSettings.layerTest`, `HttpClientResponse`, `NodeCrypto`, is still imported at `$U`). The third is the only service-level test of Loom's carry-forward (DL-2080, DL-2081): a refused read keeps the last reading, a reused auth file with another login does not inherit it. `cliproxyApi.test.ts` "carries a failed account's last good reading forward for 30 minutes" covers the reader alone | reads |

#### `apps/server/src/usage/UsageService.test.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1665 | 29/0o | #49319 | base "ignores default-home history after the default account moves to a custom home" with Loom's `withLoomPiOff(settings)` | T | Drop | no |

#### `apps/server/src/usage/cliproxyApi.test.ts` (6 hunks, 21 `loom:` lines)

Rule T. Loom-only tests in this file ("carries a failed account's last good reading forward for 30 minutes", "reports a signed-out account with the hub's reason…") sit outside the hunks (l.390, l.436) and stay. Hunks 1 and 2 are one region: upstream deleted three base tests and added "does not follow a redirect from the hub" (#46617) in their place.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @146, 2 @208 | 47/7c, 3/2c | #46617 adds the redirect test; #49319 deletes the TLS tests | base "names the TLS code…", "ignores a transport code…" (deleted upstream) and "names the status, not the body, when the hub rejects the request", each calling `api.listAccounts(config)` | T, E | Upstream's redirect test whole, with its call written `yield* Effect.flip(api.listAccounts(config)); // loom: listing moved out of \`readAccounts\`` (Loom's `readAccounts` takes the listed accounts, so upstream's one-argument call does not compile; `listAccounts` makes exactly one management request, so `redirectModes` stays `["error"]`). The merged lines between the two hunks (`makeCliproxyApi.pipe(Effect.provide(FetchHttpClient.layer), Effect.provideService(FetchHttpClient.Fetch, fetch), …)`) are the redirect test's. Then write "names the status, not the body…" after it as it stands in `origin/main`'s file (l.196 to 214, `git show origin/main:apps/server/src/usage/cliproxyApi.test.ts`), with its own `Effect.provideService(HttpClient.HttpClient, test)`; the trial interleaves its first half with the redirect test's second half. It is now the test of Loom's `hubRefusal`, which replaced upstream's `filterStatusOk`, and the only check that a refusal never shows the response body (which can echo the management key). Drop the two TLS tests | reads |
| 3 @269 | 40/0o | #49319 | base "resolves a missing usage plan from current, then legacy, token plans" | T | Drop | no |
| 4 @332 | 14/0o | #49319 | base "preserves a hub path that only ends with the panel filename" | T | Drop | no |
| 5 @503 | 204/0o | #49319 | Loom-only traffic-header block (`signals`, `quotas`, "maps the freshest traffic headers to windows…", "falls back to traffic headers, and never asks for a one-year token's usage"), then base `it.effect.each` budgets, "omits disabled Claude budgets…", "keeps a Claude account whose window reports no utilization" | T | Keep the Loom block (from `// loom: Anthropic's rate-limit headers…` to the end of "falls back to traffic headers…", trial l.504 to l.622); drop the rest | reads |
| 6 @742 | 34/0o | #49319 | base "reports $name as unreadable" and "skips accounts of providers the hub table does not know" | T | Drop | no |

#### `packages/provider-acp-registry/src/server/driver.test.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @959 | 88/0o | #49319 | base "reads every model of a catalog larger than one discovery batch…" and "keeps discovered reasoning levels across restarts…" with Loom's allow-list fields (DL-913) | T | Drop | no |

#### `packages/provider-core/src/server/managedProvider.test.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @806 | 274/0o | #49319 | base `it.effect.each` "keeps $name and usage across a failed probe…", the second `each`, "drops an earlier plan override…", "keeps sparse usage unavailable…"; **Loom-only "keeps fed usage windows through a silent probe until the probe signs out"** | T | Keep Loom's test with its comment (trial l.~987 to 1017), drop the rest. It is the only test that `usageLimitsFed` reaches `keepOnSilentProbe` through `applySnapshotBase` (`usageLimits.test.ts` l.123 tests the helper alone). It uses `makeManagedServerProvider`, `refreshedSnapshot`, `initialSnapshot`, `maintenanceCapabilities`, `layerAlwaysRunTest`, all present at `$U`. Loom's two `carryForwardEnrichment` tests (l.534, l.582) are outside the hunk and stay | reads |

#### `packages/provider-pi/src/server/adapter.test.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1573 | 113/0o | #49319 | **Loom-only "ends the session in error when Pi exits while a Loom background job runs"** (pull 17's S2 test of the `loomJobs.running === 0` term); base "counts a running Pi for port discovery…" and "gives notify and extension-error items distinct ids…" | T | Keep Loom's test with its comment, drop the two base tests. It is the only test of the idle term (`loomExtensionParts.test.ts` tests the extension side). Its helpers (`makeFakePi`, `openRuntime`, `takeEvent`, `modelSelection`, `runtimePolicy`, `THREAD_ID`, `layerTest`, `closeStdout`) all exist at `$U` | reads |

#### `packages/provider-pi/src/server/mcpExtensionSource.test.ts` (1 hunk, 3 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @76 | 2/34c | (base text; neighbours changed by #49258 and #49319) | Loom's 2-line note: the "Pi orchestration prompt section" tests are retired under DL-905 | T, DL-905 | Loom's two lines. Upstream's `describe` asserts the orchestration and PR-linking text Loom strips; its `PULL_REQUEST_LINKING_INSTRUCTIONS` import is already absent in the trial (l.8), so taking it would also not compile | reads |

#### `packages/provider-pi/src/server/status.test.ts` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @349 | 1/1c | (base line; #49319 deleted the following tests) | `["demo/demo-model", undefined]` in Loom's "keeps models that only load with Pi extensions usable…" | T, DL-2072 | Loom's line: with no `--no-extensions` probe, an extension-registered model keeps text generation | no |

#### `packages/provider-pi/src/server/textGeneration.test.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @115 | 57/0o | #49319 | Loom's rewrite "names the model when Pi cannot load it" (Loom fix `dce5647b567`: a rejected model no longer blames `--no-extensions`); base "selects the provider and id Pi reported when the provider contains a slash" | T | Keep Loom's test (the only one asserting the error carries no `--no-extensions` hint; `textGeneration.loom.test.ts` checks only that extensions stay on), drop the base test. `makeFakePi`, `makePiTextGeneration`, `createModelSelection`, `ProviderInstanceId` are all in upstream's file | no |

### Silently merged files in this zone Gate 2 should read

- `packages/provider-pi/src/server/adapter.ts`: **#49083 `canResumeAfterRestart: true` (l.3642)**. With it `idleTimeoutFor` in `ProviderSessionManager.ts` (l.~702) gives pi 2 minutes instead of 30; only threads whose composer sets `idleTimeoutMs` (long-cache roots, 2 hours, `apps/server/src/loom/prompt/sessionComposerLive.ts` l.323) keep a longer life. Merged as upstream ships it; Carl's §8.1 answer decides whether S2a adds one composer line. Also merged: #49258 refuses `interactionMode === "plan"` (l.533, l.3706; no cockpit thread has ever used Plan mode), #49136 `viewedImagePreviewPath` (l.1591). Loom's lines intact: `loomJobs.running === 0 && // loom:` (l.3088), the pending-work term (l.3649), the resume sanitiser before `reportingResume` (l.3396).
- `packages/provider-pi/src/server/mcpExtensionSource.ts`: #49258's `tool_call` gate now approves read-only built-ins only when pi reports them as built-in (`sourceInfo.source === "builtin"`, path `builtin:<name>`; the bundled pi 1.6.1 sets exactly that, `dist/core/source-info.js` `BUILTIN_PATH_PREFIX = "builtin:"`), and auto-accepts edits only inside the workspace. Below Full access only: 3 cockpit threads have ever run "approval-required", the last on 14 Nov. Loom's DL-905 strip (l.2), hidden tools (l.535 to 566), tool prose from `_meta` (l.567 to 578) and #41779's alias lines (l.564 to 586, `message_end` at l.670) intact.
- `packages/provider-pi/src/server/driver.ts`: #39361 `awaitEnrichmentOnRefresh: true` (pi's explicit refresh waits for its version check). Loom's bundled-pi resolution (l.17, l.119, l.140) intact.
- `packages/provider-core/src/server/usageLimits.ts` and `snapshot.ts`: Loom's `removeUsageLimitWindows`, `keepOnSilentProbe` and `retractUsageLimits` survived beside #48546's `needsUsageAccess` and #46363's de-export of `needsUsageAccessLimits`.
- `packages/provider-pi/src/server/mcpInjection.ts`, `settings.ts`, `usage.ts`: launch-argument whitespace fixes (#48349, #48836, #48856) and session-dir whitespace (#47855). The cockpit's pi has no launch arguments; inert.
- `apps/web/src/components/usage/UsagePage.tsx`: Loom's `TopThreadSpend` wrapper (l.577 to 597) intact; `<UsageOverview>`'s props are unchanged upstream.

### Unmarked files S1 must edit

None outside this zone's conflicted files.

### Left for the integration tracks (S2)

- `UsageLimitSources.test.ts`: four upstream tests build `UsageLimitSources.make` without the state directory Loom's `make` reads (DL-1813): "names an anonymous HTTP quota source by its exact path" (l.223, #49716) and the three #48446 tests at l.709, l.886, l.972. Add a marked `ServerConfig.layerTest(process.cwd(), { prefix: "t3-usage-limit-sources-" }).pipe(Layer.provideMerge(NodeServices.layer))` to each layer list.
- `cliproxyApi.test.ts`: typecheck the redirect test (`FetchHttpClient` import, `listAccounts`).
- `managedProvider.test.ts`: run upstream's new #39361 tests (about 570 lines) against Loom's `carryForwardEnrichment`, `usageLimitsFed` and the hunk 5 change; run Loom's "keeps fed usage windows…".
- `ProviderRegistry.test.ts`: run Loom's pi-disabled and Fable 5.1 / Opus 5.5 tests.
- `packages/provider-pi`: run `adapter.test.ts` (Loom's error-on-exit test; upstream's "…and its session resumes" now asserts `canResumeAfterRestart`), `mcpExtensionSource.test.ts` and `.loom.test.ts` (upstream's new "Pi tool discovery permissions" tests), `textGeneration.test.ts`, `status.test.ts`.
- Effect 4.2 (#47767) added `exitStatus` to every fake `ChildProcessSpawner` handle in upstream's pi tests. Loom-only `packages/provider-pi/src/server/status.loom.test.ts` (l.40) and `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` build handles with `makeHandle` and may need the same field (not verified: the trial has no installed `effect` 4.2 typings).
- `agentContextBudget.json`: re-measure (DL-1654).
- If Carl keeps pi's 30-minute idle release (§8.1): in `apps/server/src/loom/prompt/sessionComposerLive.ts` l.323 write `idleTimeoutMs: retention === "long" ? LONG_ROOT_IDLE_TIMEOUT_MS : LOOM_CACHE_HORIZON_MS.short` (import from `@t3tools/contracts`), with a test in `sessionComposerLive`'s suite, and amend §8.2's idle-release line.
