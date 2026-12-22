## Appendix B.9: contracts, shared, client-runtime (10 files, 7 hunks, 63 `loom:` lines)

Owned by the **S1 platform lane** (with B.5 and B.10), which resolves this zone first because the other lanes compile against these contracts; the lane also owns the unmarked edits under `packages/{contracts,shared,client-runtime}`, including `state/environmentShells.ts` and `packages/client-runtime/testkit/`. Gate 1 reads **3** rows here (hunk rows; the five `environmentShells.ts` edits are read with `shell.ts` hunk 2's row). Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. Every `loom`-bearing line of `origin/main`'s version of the six two-sided files is present in the trial file, inside or outside a marker (command in Appendix A).

Upstream's week in these packages is a restructure, not a wire change. #57524 ("client state as keyed Effect services") moved the whole body of `client-runtime/src/state/shell.ts` into a new file, `state/environmentShells.ts`, and split `server.ts`, `threads.ts`, `session.ts` and `assets.ts` the same way; #58484 moved 22 composer, theme and keyboard files from `apps/web` into `packages/client-runtime` and `packages/shared` (Loom edited none of them); #61429 moved relative-time formatting into `client-runtime/src/relativeTime.ts` (not `packages/shared`); #57011 replaced the package's mock-heavy tests with stories, which deletes the four Loom-edited test files that conflict as UD. The contracts gained only optional fields and six new RPC methods; nothing was removed, renamed or made required (§6, "The contracts are backward compatible both ways"). Three things are not mechanical and Gate 1 must read them closely:

1. **`state/shell.ts` hunk 2 is a move, and the merge drops Loom's lines silently.** Loom's side is the old 1,320-line body; upstream's is three import lines, because the body now lives in `state/environmentShells.ts`, which git added clean with **none** of Loom's four changes (0 `loom` lines today; 19 belong there). Taking upstream's side is right (DL-4021). On its own it drops the live-consult store, the cache-row store, goal items and the `loom: true` subscription flag: the sidebar loses goals, consults and Loom's cache rows on web and phone. Two of the losses compile (without `loom: true` the server sends no goals and every goal tree is empty; without the `goals` clause a goal-only edit never reaches the cache); only the missing item routing fails the type pass, because `deltas` holds sequenced events only (`environmentShells.ts` @549). The resolution is upstream's side plus five edits to `environmentShells.ts` (below, "Unmarked files S1 must edit").
2. **`packages/contracts/src/orchestrationV2.ts`**: both sides added one optional field to `thread.create`'s `initialMessage`. A union. Dropping Loom's line strips `loom` (origin, human-authored flag, control payload, prompt author) from a new thread's first message at decode; whether the type pass catches it depends on how B.3 resolves `ThreadLaunchService.ts` (conflicted, @1706 to @1711 reads both `initialMessage.linkedSender` and `initialMessage.loom`), so Gate 1 does not rely on it.
3. **`packages/contracts/src/settings.ts`**: both sides added keys at the head of `ServerSettingsPatch`. A union; dropping Loom's spread makes every Loom server setting (workstream presets and profiles, failover, embedder, quiescence) unsaveable: the patch decoder strips the keys. The type pass flags it only where a caller builds a typed patch literal with a Loom key, and lint flags the unused import, so Gate 1 reads it.

### Paths in this zone
- `packages/client-runtime/src/connection/driver.ts` · 1 hunk · 5 `loom:` lines · c@112:3/1
- `packages/client-runtime/src/rpc/session.test.ts` · UD (Loom edited, upstream deleted) · 1 `loom:` line
- `packages/client-runtime/src/state/assets.test.ts` · 1 hunk · 1 `loom:` line · c@33:2/1 · gone if #727 lands first
- `packages/client-runtime/src/state/commandPermissions.test.ts` · UD · 2 `loom:` lines · gone if #727 lands first
- `packages/client-runtime/src/state/shell-sync.test.ts` · UD · 3 `loom:` lines · if #727 has landed, still UD with Loom's case already deleted
- `packages/client-runtime/src/state/shell.ts` · 2 hunks · 12 `loom:` lines · c@1:20/1 c@30:1320/3
- `packages/client-runtime/src/state/wireEfficiency.test.ts` · UD · 1 `loom:` line
- `packages/contracts/src/orchestrationV2.ts` · 1 hunk · 24 `loom:` lines (1 in the hunk) · c@3662:1/1
- `packages/contracts/src/server.test.ts` · 1 hunk · 3 `loom:` lines · c@885:30/28
- `packages/contracts/src/settings.ts` · 1 hunk · 11 `loom:` lines (1 in the hunk) · c@2287:1/2

### Per-hunk doctrine

#### `packages/client-runtime/src/state/shell.ts` (2 hunks, 12 `loom:` lines)
#57524 turned per-environment shell state into a keyed service: `makeEnvironmentShellState` and everything around it moved verbatim (renames aside) to `state/environmentShells.ts`, and `shell.ts` keeps only the summary atoms and a block of re-exports (`export * as EnvironmentShells`, `export * from "./models.ts"` and so on, trial @1514 to @1525). Every name a Loom file imports from `@t3tools/client-runtime/state/shell` is still exported there (checked name by name, Appendix A). Loom's delta in `shell.ts` (`git diff $B origin/main`) is four changes, all inside the moved body: three contract type guards and three Loom store imports; the `snapshot.goals` clause in the skip-persist check (DL-3230); the 20-line interception at the head of the stream-item loop (consult items, cache rows, cache clearing on an authoritative snapshot, goal items); and `loom: true` as the first key of `omission` (§8.2 **Loom's shell-wire `omission` and the goal-only cache write (DL-3230) move to `environmentShells.ts`**). Question the carry: the goals clause and `omission` key cannot leave upstream's function; the loop interception could become one call to a helper in `state/loom/` (a follow-up, not this merge).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1 | 20/1c | #57524 `import type { EnvironmentId, ServerConfig } from "@t3tools/contracts";` | Base imports (including `mFallback`, which General Translation renamed to `mSource`) plus `isLoomCacheShellStreamItem`, `isLoomConsultShellStreamItem`, `isLoomGoalShellStreamItem` | D | Upstream's one line. Loom's three guards go to `environmentShells.ts` (edit (a) below) | no |
| 2 @30 | 1320/3c | #57524 `connections.ts` import, `import * as EnvironmentShells from "./environmentShells.ts";`, `EMPTY_SHELL_STATE` import | The whole old body with Loom's four changes | D (DL-4021) | Upstream's three lines; delete Loom's 1,320. Then **all five edits to `environmentShells.ts`** below, in the same commit. Check: `grep -ci loom packages/client-runtime/src/state/shell.ts` is 0 and `grep -ci loom packages/client-runtime/src/state/environmentShells.ts` is 19 (the count in `origin/main`'s `shell.ts`) | reads |

#### `packages/client-runtime/src/connection/driver.ts` (1 hunk, 5 `loom:` lines)
#57011 un-exported `connectOverRoutes` when it deleted the old `driver.test.ts` that imported it (no importer remains in `apps` or `packages`); #57086 (multi-route cold start, failover, probe backoff) rewrote the function's body. Loom's side is that `export` plus Loom's `AUTH_PROBE_TIMEOUT` constant. Both sign-in probes pull 19 kept are intact outside the marker: Loom's cookie-auth `reclassifyEstablishmentFailure` (@363, called @497 to @499) and upstream's bearer `probeDirectBearerHandshakeFailure` (@439, @509). Under #57086 a `ConnectionBlockedError` from one route is recorded as `blocked` and the next route is tried (@145 to @152), so an expired cookie on every route still ends "Sign in required".

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @112 | 3/1c | #57011 `const connectOverRoutes = …` (not exported) | `const AUTH_PROBE_TIMEOUT = Duration.seconds(5); // loom: auth probe`, a blank line, `export const connectOverRoutes = …` | U | Loom's first two lines, then upstream's unexported `const connectOverRoutes` line. Dropping Loom's constant fails to compile (@378 uses it), so this is not silent | no |

#### `packages/contracts/src/orchestrationV2.ts` (1 hunk, 24 `loom:` lines)
#56853 ("a task delegated over a link names the thread that sent it") added `linkedSender` (environment, thread, title) to `initialMessage`, the message, the event and `message.dispatch`. Loom's `loom: Schema.optional(LoomMessageFields)` carries origin, `humanAuthored`, `controlPayload` and `promptAuthorThreadId`: a different job, no overlap. The other 23 `loom:` lines are outside the marker and intact: the sidecar imports (@103 to @115), `LoomRuntimeRequestFields` (@1627), the message's `loom` (@1747), Loom domain events on both event bases (@2523, @3438), the shell row's `openQuestions` and `workstream` and the patch's (@2802, @2855, @2939, @2940), snapshot `goals` (@3021), the three unsequenced shell-item members (@3059 to @3061), client and server Loom commands (@3598, @4236), `role` on create (@3623), `message.dispatch`'s `loom` (@3943), `start_if_idle` (@3986) and the `loom` subscription flag (@4688).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3662 | 1/1c | #56853 `linkedSender: Schema.optional(OrchestrationV2LinkedSender),` | `loom: Schema.optional(LoomMessageFields), // loom: carried onto the first message's record` | U | Loom's line, then upstream's (the order `message.dispatch` already uses, @3943 to @3947) | reads |

#### `packages/contracts/src/settings.ts` (1 hunk, 11 `loom:` lines)
#56425 ("remember approvals for built-in T3 tools across project threads") added two patch keys at the top of `ServerSettingsPatch`; `rememberCodexMcpToolApproval` is then omitted from `ClientServerSettingsPatch`, so only the server's approval path writes it. No new upstream key collides with a Loom key (`settings.loom.ts` @105 to @190 against the new keys below). The §8.2 **Standing settings defaults** are outside the hunk and intact: `...LoomModelPreferenceFields` @406, `...LoomClientSettingsFields` @446, `...LoomServerSettingsFields` @1497, `autoResumeLimitedThreads` true @1609, pi's default instance @1714 and on by default @2059, `contextWindowMeterEnabled` true (`settings.loom.ts` @126). Pull 19's DL-3523 already removed `LoomClientSettingsPatchFields`; nothing to repeat.

New settings keys this week, each taken with upstream's default (§8.2, DL-913):

| Key | Where | Default | PR |
| --- | --- | --- | --- |
| `hostRequestNotificationsEnabled` | client | `true` | #61647 |
| `notificationsOnlyWhenNeeded` | client | `false` | #61466 |
| `sharedPanelWidth` | client | `false` | #53406 |
| `openThreadsAtLastUserMessage` | client | `false` | #54974 |
| `sidebarRowLayoutSetAt` | client | `""` | #45791 |
| `sidebarThreadGroupTint` | client | `false` | #51385 |
| `broadcastMode` | client | `false` | #57681 |
| `autoUpdateProviders` | server (providers grant) | `false` | #55152 |
| `eagerMcpServers` | server | `[]` | #59040 |
| `defaultSidebarRowLayout`, `defaultSidebarRowLayoutSetAt` | server (omitted from the client patch) | `{}`, `""` | #45791 |
| `codexMcpToolApprovals` | server (written only through `rememberCodexMcpToolApproval`, omitted from the client patch) | `[]` | #56425 |
| `agentFeedback.mode` | server | **changed** `"off"` → `"on-request"` | #59839 |
| patch-only: `rememberCodexMcpToolApproval`, `revokeCodexMcpToolApprovals`, `setMcpServerEager` | server patch | | #56425, #59040 |
| `INDEFINITE_SNOOZE_UNTIL` (a constant, not a key) | | `9999-12-31T23:59:59.000Z` | #56180 |

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @2287 | 1/2c | #56425 `rememberCodexMcpToolApproval`, `revokeCodexMcpToolApprovals` | `...LoomServerSettingsPatchFields, // loom:` | U | Loom's spread first, then upstream's two lines | reads |

#### `packages/contracts/src/server.test.ts` (1 hunk, 3 `loom:` lines)
Upstream hoisted `baseCompactConfig` out of one case to the `describe` scope so three cases share it (@947, @963, @976 and the digest case @1012, #60000). Loom's side is the old in-case copy plus `remoteEditorSshHost: null`. `ServerConfig.remoteEditorSshHost` is a required Loom field (`server.ts` @1256), so every shared case decodes a config without it and fails unless the line goes into the hoisted copy.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @885 | 30/28c | #60000 hoisted `const baseCompactConfig = {…};` | In-case `baseCompactConfig` with `remoteEditorSshHost: null, // loom: client-launched editor SSH host` | T, E | Upstream's 28 lines with Loom's line inserted after `availableEditors: [] as const,`. The `it("rejects compactSnapshot …"` below the marker is upstream's case header. Loom's other two `remoteEditorSshHost` lines (@569, @870) are outside the marker and stay | no |

#### `packages/client-runtime/src/state/assets.test.ts` (1 hunk, 1 `loom:` line)
#57524 moved the URL minting into `state/assetUrlMinter.ts`; `assets.ts` re-exports it as `AssetUrlMinter` (@417) and still re-exports `resolveAssetUrl` (@416). Loom's side imports `ASSET_URL_MAX_IN_FLIGHT` (base) and `assetUrlStateFromResult` for Loom's "not-found" case (@245 to @270). Open PR #727 deletes that case (`git diff origin/main...origin/t3/audit-loom-test-value`), and under DL-3817 the not-found reason (`assets.ts` @86, marked) is a one-line predicate with a visible consumer, not worth its own test.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @33 | 2/1c | #57524 `AssetUrlMinter,` | `ASSET_URL_MAX_IN_FLIGHT,` `assetUrlStateFromResult,` | T | Upstream's line. Delete Loom's `describe("assetUrlStateFromResult", …)` block (@245 to the end of its `});`) and Loom's `AssetWorkspaceAssetInspectionError,` import from `@t3tools/contracts` (@5), which only that block uses. If #727 lands first this file does not conflict | no |

#### The four UD tests (Rule T, DL-4047; agreed with B.3's test rows, which also drop all four)
Upstream deleted all four in #57011 and rebuilt their coverage as stories (`stories/RpcSession.story.ts`, `stories/CommandPermissions.story.ts`, `stories/ShellSync.story.ts`) and a benchmark (`benchmarks/wireEfficiency.test.ts`, a move of `state/wireEfficiency.test.ts`).

| Path | Loom lines | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- |
| `rpc/session.test.ts` | `remoteEditorSshHost: null` in a fixture | T | Drop (`git rm`, S1 lead closing). The field's need moves to the shared fixture `testkit/FakeHost.ts` (below) | no |
| `state/wireEfficiency.test.ts` | `remoteEditorSshHost: null` in a fixture | T | Drop; the benchmark's `serverConfig:` override goes through `FakeHost.ts`'s default (below) | no |
| `state/commandPermissions.test.ts` | Loom's two cases: hub login needs the providers grant, Deploy and Cancel need the maintain grant | T (DL-4047) | Drop (if #727 has landed the path does not conflict and there is nothing to do), **named**: these are the only tests of those two grants (`CLIENT_GUARDED_RPC_SCOPES` entries, `clientRpcPermissions.ts`, merged silently and intact). #727 deletes them too; the grants are read by the server at execution, so a wrong scope shows as a refused button, not a hole | no |
| `state/shell-sync.test.ts` | "persists a goal-only change" (DL-3230) and `loom: true` in a fixture | T (DL-4047) | Drop (same with or without #727), **named**: the only test of DL-3230 (a goal edit reaches the saved thread list). #727 deletes it; the behaviour is the one `snapshot.goals` clause in edit (c) below, which Gate 1 reads | no |

### Silently merged files in this zone Gate 2 should read
40 files under these three packages merged silently (`.artifacts/pull20-measure/scratch/packages/silent-list.txt`); every `loom` line survived (32 client-runtime, 53 contracts, 88 shared; the one count change is the word "Bloom" in a `paletteSearch.ts` comment). Where upstream's change meets a Loom line in meaning:
- `packages/client-runtime/src/state/shellReducer.ts` (#56508 coalesced burst deltas, #60444, #61363 single-row fast paths, #57524): Loom's goal item path in `applyShellStreamEvent` (@222 to @225) and "a snapshot without `goals` keeps the goals held" in `mergeShellSnapshotProjects` (@177 to @178). Both depend on goal items being intercepted **before** the batch, which is edit (d) below; with it in place the coalescing never sees a goal item. Gate 2c reads the two together.
- `packages/client-runtime/src/state/environmentShells.ts` (A, #57524) and #49808's reconnect reuse: a reused `threads` array must not let a changed `goals` array skip the save (edit (c)).
- `packages/client-runtime/src/state/orchestrationV2Projection.ts` (#61738 id index without rescanning, #56508): Loom's early return for Loom domain events (@434 to @436) sits after upstream's `const base` and before the switch; #61738's index updates happen inside the cases, so Loom events never touch it. Intact.
- `packages/client-runtime/src/state/threadRequests.ts` (#57368 a stopped or expired question returns its typed answer to the composer, #62310, #56839): Loom's `blocking: request.loom?.blocking !== false` (@572). Gate 2c checks a Loom open question (non-blocking) that the agent carried on past does not push a typed answer back into the composer as if it expired.
- `packages/contracts/src/server.ts` (#60000 skip resending an unchanged `ServerConfig`): the digest hashes `...rest` (`serverConfigSnapshotDigest`, @1495), which includes Loom's `remoteEditorSshHost` and `referenceLinks`, so a change to a project's `.t3code/links.json` still resends. Intact; Gate 2s confirms.
- `packages/contracts/src/orchestrationV2ShellWire.ts` (#56499 compaction rewritten to a per-key policy map): Loom's `openQuestions: "empty-array"` and `workstream: "keep"` (@129, @130) are read by the new `isDefaultCompactedValue`; upstream's new `handoffBlocked: "keep"` (@89). Intact.
- `packages/shared/src/composerContextReferences.ts` (#57906 pasted API keys, #55556 skip parsing when chips sit outside fences, #58484): Loom's 15 lines intact, including `projectComposerContextForProvider`'s optional `environmentId` (@540 to @545) that B.3's sender note passes.
- `packages/shared/src/threadLinks.ts` (#57461 lazy parsers, #58060, #60448): perf only; Loom's page-origin pattern builder and pull 19's look-ahead fix are intact (`grep -c TRAILING_PUNCTUATION` is 2).
- `packages/shared/src/paletteSearch.ts` (#56764 top-K fast paths, #61462, kana fixes): `rankMessageMatches` still takes Loom's eight sources (`source?: string`, @2639). No edit.

### Unmarked files S1 must edit
All are the **S1 platform lane's**, except where named. Line numbers are the trial's (`environmentShells.ts` has no marker, so they do not move until S1 edits it; apply (e), (d), (c), (b), (a) bottom-up to keep them valid).

- `packages/client-runtime/src/state/environmentShells.ts` (added by #57524; every hunk Loom adds here carries `// loom:`). Re-apply `origin/main`'s `shell.ts` changes verbatim:
  - (a) @3 to @12, the `@t3tools/contracts` import: after @9 `type OrchestrationV2ThreadShell,` add `isLoomCacheShellStreamItem, // loom:`, `isLoomConsultShellStreamItem, // loom:`, `isLoomGoalShellStreamItem, // loom:`.
  - (b) after @39 `import { runCachePersistence } from "./cachePersistence.ts";` add `import { applyLoomConsultItem } from "./loom/consults.ts"; // loom:`, `import { applyLoomCacheUpdate, clearLoomCacheState } from "./loom/cacheState.ts"; // loom:`, `import { applyLoomGoalItem } from "./shellGoals.loom.ts"; // loom:`.
  - (c) @339, the last clause of the skip-persist condition that opens @333: `snapshot.archivedThreads === lastPersisted.snapshot.archivedThreads` gains ` &&` and the next line `snapshot.goals === lastPersisted.snapshot.goals // loom: a resume resends no goals, so a goal edit must reach the cache`.
  - (d) @607, directly after `for (const item of items) {`: Loom's 20 lines from `origin/main` `shell.ts` l.601 to l.620 (consult items, cache rows, `clearLoomCacheState` on an authoritative snapshot, goal items applied to `next.snapshot`), unchanged; `environmentId`, `next` and `Option` are in scope (@267, @546, @22).
  - (e) @1183, first key of `const omission = {`: `loom: true as const, // loom: goal items and snapshot goals (seam 15)`.
- `packages/client-runtime/testkit/FakeHost.ts` @428 (added by #57011): in `makeDefaultServerConfig`, after `availableEditors: [],` add `remoteEditorSshHost: null, // loom: client-launched editor SSH host`. Without it the type pass fails and, because the fake host encodes the config with `Schema.encodeSync(ServerConfig)` (@67, used @919, @934, @960), a story that subscribes to server config should throw a missing-key encode error (read, not run). This one line replaces the fixture lines the two UD tests carried.
- `packages/client-runtime/testkit/story/Shell.ts` @81 (added by #57011): in `SHELL_WIRE_FLAGS`, after `acceptShellDeltas: true,` add `loom: true, // loom: goal items and snapshot goals (seam 15)`. `stories/ShellSync.story.ts` asserts the subscribe input `exact`ly against these flags (@526, @686, @724, @731, @737), and edit (e) makes the client send `loom: true`; this is the re-home of the same line in the dropped `shell-sync.test.ts`.
- `apps/server/src/cli/usage.test.ts` @109 (added by #13920): the same `remoteEditorSshHost` line after `availableEditors: [],` in its `ServerConfig` literal. **S2a** (decided in round 2).
- Relative times (DL-4027), outside this zone's files but caused by #61429's move into this package: the four Loom-only web files importing `formatRelativeTimeLabel` from `apps/web/src/timestampFormat` are the **S1 web lane's**; the three phone files importing `relativeTime` from `apps/mobile/src/lib/time` (with `PendingUserInputCard.tsx`'s "Asked … ago" Superseded by upstream's `askedAgo`) are this lane's under B.10. The web recipe is B.8's LI-2; the phone's is B.10's unmarked edit 4.

### Left for the integration tracks (S2)
- **S2a** (`packages/contracts`, `packages/shared`): `vp run check packages/contracts packages/shared`. Expected from this zone: none beyond the hunks above. The tests: `packages/contracts/src/server.test.ts`, `settings.loom.test.ts`, `orchestrationV2.loom.test.ts`; `packages/shared/src/threadLinks.test.ts`, `threadLinks.loom.test.ts`, `composerContextReferences.test.ts`, `paletteSearch.test.ts`, `usageLimits.test.ts`. If #727 has landed, several Loom tests named here no longer exist; run what is on disk.
- **S2b** (`packages/client-runtime`): `vp run check packages/client-runtime`, then the stories and tests `vp test run packages/client-runtime/stories/ShellSync.story.ts packages/client-runtime/stories/RpcSession.story.ts packages/client-runtime/stories/CommandPermissions.story.ts packages/client-runtime/src/state/loom packages/client-runtime/src/state/threadSearch.test.ts packages/client-runtime/src/state/assets.test.ts`. A burst of "Missing key remoteEditorSshHost" failures means the `FakeHost.ts` line is missing; `exact` mismatches on `loom` in `ShellSync.story.ts` mean the `Shell.ts` line is.
- `apps/web/src/lib/composerContextRecords.test.ts` imports `./composerContextReferences`, now `@t3tools/client-runtime/composer-editor/inline-context-references` (#58484): an import re-point outside markers under `apps/web`, so the **S1 web lane** makes it (§7.3; B.6 unmarked edit 11).
- Lost declarations `lostdecls-automerged.txt` names here are not Loom's and have no importer to fix: `ASSET_URL_MAX_IN_FLIGHT` and `resolveAssetUrl` moved to `state/assetUrlMinter.ts` (the second still re-exported from `assets.ts`, so its 18 web and phone importers resolve); `projectFaviconResource` was replaced by the `ProjectFaviconUrls` service (`state/projectFaviconUrls.ts`); `releaseThreadOpen` was folded into `threadVisits.ts` (#57524). All four are upstream base names; `git grep` over `apps` and `packages` in the trial finds no importer outside the two test lines above.
- Live check (S4, §9 K1 to K3 in pass 1 and the phone list): on web and phone, a goal edited while the client is open shows in the sidebar after a reload with no other change (DL-3230); a live consult and Loom's cache rows show; an expired sign-in shows "Sign in required".
