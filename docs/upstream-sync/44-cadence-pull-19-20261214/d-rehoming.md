## Appendix D: where a Loom hunk or import moves this pull

Upstream moved, renamed, deleted, un-exported or re-shaped the code under
these Loom lines. Each row names the new home, the edit and the session that
makes it. A row whose Loom line sits in a file with no conflict marker is the
kind that is lost silently, or that only the type checker finds. Owners use
the S1 sessions of §1: **lead, opening**; **core lane** (B.3, B.4, and unmarked
edits under `apps/server/src/{orchestration-v2,mcp,provider,loom}` except
`loom/link` and `loom/deploy`, and `packages/provider-*`); **web lane** (B.6 to
B.8 and every unmarked edit under `apps/web`); **platform lane** (B.5, B.9,
B.10, and unmarked edits under `apps/server/src/{persistence,vcs,workspace,terminal,background,loom/link}`,
`packages/{contracts,shared,client-runtime}`, `apps/mobile`, `apps/desktop`);
**lead, closing** (B.2, the gate-command edits, `routeTree.gen.ts`, the
commit); and the integration tracks **S2a** (server) and **S2b** (client). S1
runs no type check on the half-merged tree, so every S1 row below is written
to be applied blind; a row owned by S2 needs the checker to settle its shape.
Everything not listed stays in its file (Rule U or in-file Rule D, in the
zone files). The closed list of type errors to expect after the merge commit
is the last section of this appendix, "Expected type errors after the merge commit" (§10; Gate 2s and 2c read the same list in Appendix C).

**What the rename list says.** Upstream's week has almost no file moves Git
can see: 6 `R` rows and 33 `D` rows in 3,683 paths (`git diff -M
--name-status 4cf5a21959 349fb6fb16`). The non-test ones are
`apps/mobile/src/features/terminal/terminalPaste.ts` folded into
`packages/client-runtime/src/mobileTerminalInput.ts` with its sibling
`terminalInput.ts` deleted (#54307 `06ae4927252`, both phone apps),
`SubagentStopButton.tsx` (#44634), the slow-request toast and its
`requestLatencyState.ts` (#55140 `b394924a95a`), `TimelineV2EventRow.logic.ts`
(#54172 `4d7841ae2ed`), four workflow-panel e2e scenarios (#49894) and seven
patch files (version bumps). **Loom edited none of them**, and no Loom-only
file imports one. The only Loom line that names one is the base import Loom
kept inside a conflict (row 12). Every other importer is an upstream file the
merge updates; the trial tree has no reference left (checklist row 31).

**The real moves are splits Git does not call renames.** This week upstream
pulled code out of files Loom edits into new or other files: the review-comment
card into its own lazy file (#49477), the copy-reference logic into a hook
(#52141), the "can this thread move" rule into a helper that a new drag
gesture also reads (#53170), the side-thread opener into one function the new
Subagents panel calls (#49751), the restart prompt into `restartSteerPrompt.ts`
(#54670), pi's update resolver into `maintenance.ts` (#53846), the replay
harness into `runtimeLayer.ts`'s `layerCore` (#53427), the usage-limit
recovery decision into its own module (#47946), the migration "anything
pending" check into the setup layer (#54688), and the client settings patch
into a derived type (#54323). `moves.py` and `moves2.py` (Appendix A) index
every conflict hunk and every upstream-deleted block beside a Loom hunk whose
code reappears in another file at `U`; D.2 lists the hits that carry Loom
lines (the rest were generic lines or in-file refactors, read and dismissed),
plus the ones other researchers found by reading callers (`openSideThread`,
`restartSteerPrompt`, `maintenance.ts`).

**What the un-export and signature sweep says.** `sigs.py` resolved every
import of the 1,711 genuine Loom-only code files (439 upstream targets),
compared exported names per target between `B` and `U`, and diffed the
exported declaration text of every name a Loom-only file uses (68 targets
changed). It finds names, not members: three names Loom-only code imports
were un-exported or moved (rows 1, 2, 5) and seven declaration changes break
a Loom caller (rows 2 to 4, 6 to 9). Reading callers found the member-level
breaks it cannot see (rows 14 to 24: a removed `defaultConfig`, a deleted
store action, a narrower parameter list, a field on one arm of a union). The
other 60-odd changes add optional fields or parameters, change comments, or
change bodies, and compile under Loom's callers (D.4). `conflict_imports.py`
ran the same name check over every Loom-added import line on Loom's side of
the 131 conflicted files and found one more (row 11).

### D.1 Into a different name, file or shape

| # | Loom's lines (`origin/main` unless "trial") | Moves to | Why | Owner |
| ---: | --- | --- | --- | --- |
| 1 | `apps/server/src/loom/economics/RerouteSweep.test.ts` l.28 and `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` l.49 (Loom-only): `import { limitRecoveryCommand } from "…/UsageLimitRecoveryWorker.ts";` | `"../../orchestration-v2/usageLimitRecovery.ts"` and `"../usageLimitRecovery.ts"`. Same signature `(thread, autoResume, nowMs, snooze = false)` and body (`$U:apps/server/src/orchestration-v2/usageLimitRecovery.ts` l.7). The comment at `RerouteSweep.ts` l.186 stays true | #47946 `71469b0f91e` moved the function out of the worker | core lane |
| 2 | `apps/server/src/orchestration-v2/IdAllocator.loom.test.ts` (Loom-only) l.5 to 10 and l.61 to 66: imports `deriveProviderThread`, then asserts it equals `derive.providerThread`; l.68 `Effect.provide(layer)` | Drop `deriveProviderThread` from the import; l.62 to 66 become one `assert.match(derive.providerThread(providerThreadInput), digest("provider-thread"));`. l.68 becomes `Effect.provide(layer.pipe(Layer.provide(NodeCrypto.layerSecureRandom)))` with `import * as NodeCrypto from "@effect/platform-node/NodeCrypto"` and `import * as Layer from "effect/Layer"` (upstream's own form in `packages/provider-core/src/server/IdAllocator.test.ts`). The `^event:[0-9a-f-]{36}$` assertion still holds for UUIDv7 ids | #53673 `5e0bf72c0bf` un-exported `deriveProviderThread` (`$U` l.240); #53761 `918983ef16e` made `layer` require `SecureRandom` | core lane |
| 3 | `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` (Loom-only) l.75 to 83, `testLayer = Layer.mergeAll(NodeServices.layer, IdAllocator.layer, …)` | `IdAllocator.layer.pipe(Layer.provide(NodeCrypto.layerSecureRandom))` in place of `IdAllocator.layer` | #53761: `IdAllocator.layer` needs `SecureRandom` from the program root | core lane; S2a confirms |
| 4 | `apps/server/src/orchestration-v2/ProviderSessionManager.loom.test.ts` (Loom-only) l.183 to 196: `ProviderSessionManager.layerWithOptions(…).pipe(Layer.provide(Layer.mergeAll(registry, eventSink, …)))` | Add `ThreadViewers.layer` to that `Layer.mergeAll` and `import * as ThreadViewers from "./ThreadViewers.ts";` | #54061 `f0ecceace46` made the session manager read `ThreadViewers` (keeps viewed threads warm) | core lane; S2a confirms |
| 5 | `apps/server/src/loom/prToolkit.test.ts` (Loom-only) l.55 and l.306: `ThreadSettlementService.ThreadSettlementServiceV2` | stays; restore `export` on `class ThreadSettlementServiceV2` in `apps/server/src/orchestration-v2/ThreadSettlementService.ts` (conflicted, B.3; trial l.273) with `// loom: prToolkit.test reads the settlement service` (pull 18's rule: an un-exported symbol is re-exported) | #53673 un-exported the tag after deleting its test importers; `server.ts` now starts it as `ThreadSettlementService.make.pipe(…start())` | core lane (B.3) |
| 6 | `apps/server/src/loom/link/LoomLinkClient.ts` (Loom-only) l.28 to 29 `LINKED_ENVIRONMENTS_OFF_HERE` ("…turns it on in Settings → Labs"); l.59 `UPSTREAM_OFF_THERE = "The linked environment has Linked environments turned off."`; l.96 and l.105 `if (!(yield* links.enabled))` | l.96 `if (links.disabled !== undefined) return Option.none<PeerLinkName>();`; l.105 `if (links.disabled !== undefined) return yield* fail(links.disabled);`; delete l.28 to 29 (it names a switch that is gone); l.59 becomes `"The linked environment has linked environments turned off"` (no full stop, so the `startsWith` match hits `$U:apps/server/src/peer/PeerMcpClient.ts` l.142's reworded message) | #52140 `7eb91c3ad81`: Linked environments are always on; `PeerLinks.enabled: Effect<boolean>` became `disabled?: string`, set only by a managed policy, and the peer's 403 text was reworded | platform lane (DL-3525; featB §6) |
| 7 | `apps/server/src/loom/link/crossing.test.ts` l.684 to 688, l.708 to 722 and `apps/server/src/mcp/toolkits/workstream/capabilities.test.ts` l.72 to 73 (Loom-only): `updateSettings({ linkedEnvironmentsEnabled })` / `settings: { linkedEnvironmentsEnabled: true }` | capabilities: delete the key and its comment (core lane). crossing: drop the "switched off" half of the hand-off case; re-home "nothing crosses while off" onto a managed policy that denies `linkedEnvironments`, pinning row 6's new l.59 string (S2a) | same (#52140): the setting is gone from `packages/contracts/src/settings.ts` | core lane (capabilities); S2a (crossing); DL-3525 |
| 8 | `packages/contracts/src/settings.loom.test.ts` (Loom-only) l.7, l.16 and l.89 to 91: `Schema.decodeUnknownSync(ClientSettingsPatch)` | Drop the import, l.16 and the patch assertion (l.89 to 91); the default and opt-out assertions on `ClientSettingsSchema` stay. `ClientSettingsPatch` is `Partial<ClientSettings>` (`$U` l.657), a type with no decoder | #54323 `97e2fa51f35` derived the patch from `ClientSettings` (D.6: Loom's patch keys Superseded) | platform lane (DL-3523) |
| 9 | `apps/web/src/loom/review/useLoomChangeMarks.ts` (Loom-only) l.141 to 143: `selectThreadDiffPanelSelection(state.byThreadKey, threadRef)` | `selectThreadDiffPanelSelection(state, threadRef)`. The selector now falls back to the user's remembered default scope instead of always `branch`, so change marks follow what the Diff panel opens on | #53158 `357270ad7bd` (`$U:apps/web/src/diffPanelStore.ts` l.308) | web lane |
| 10 | `apps/web/src/components/chat/UserMessageContextChips.tsx` (conflicted, B.6): Loom's `UserMessageReviewCommentCard` delta (trial l.691 to 784 Loom side: `comment: LineReviewCommentContext`, `queryThreadId`, `PromotedFromQuery`; trial l.614 to 636: `kind: "line"` and `queryThreadId`) | the card now lives in `apps/web/src/components/chat/UserMessageReviewCommentCard.tsx` (new upstream file, no marker, `export default`, lazy-loaded). Put the prop type, `queryThreadId` and the `PromotedFromQuery` block there, each `// loom:`; pass both at the one call, `<LazyUserMessageReviewCommentCard comment={{ ...record, kind: "line", id: record.contextId }} queryThreadId={record.mdxAnchor?.queryThreadId} />` (trial l.585). Loom's `unsafeCSS` line is Superseded (D.6) | #49477 `5226f5ba643` split the card out to defer it | web lane (B.6 unmarked edits) |
| 11 | `apps/server/src/persistence/Sqlite.ts` (conflicted, B.5) Loom side l.13 `import { hasPendingMigrations, … }` and `hasPendingForkAwareMigrations` (trial l.78 to 91) | `hasPendingMigrations` is gone. The "anything pending" check now sits in upstream's setup layer, trial l.137 `if (latest < BUILD_MIGRATION_HEAD) yield* migrate;`, **outside any marker**. Keep a Loom-ledger-only check and gate with `if (latest < BUILD_MIGRATION_HEAD \|\| (yield* hasPendingLoomMigrations())) yield* migrate; // loom: both ledgers`; drop Loom's early return in `runMigrationsAsOwner`. Taken as merged, a deploy that adds a Loom migration and no upstream one never runs it | #54688 `335a33ed708` | platform lane (DL-3513; Gate 1 reads) |
| 12 | `apps/web/src/components/chat/TimelineV2EventRow.tsx` (conflicted, B.6) hunk 1, Loom side trial l.12: the base line `import { subagentGroupTiming } from "./TimelineV2EventRow.logic";` | nowhere: drop it (module and function deleted, no successor). Keep Loom's two consult imports (l.14, l.15) | #54172 `4d7841ae2ed` rebuilt subagent rows inline with work | web lane (B.6) |
| 13 | `apps/web/src/loom/openQuestions/OpenQuestionsRail.tsx` (Loom-only) l.14, l.334: `OptionRadio` from `ComposerPendingUserInputPanel` | drop the import; copy `OptionRadio` (`origin/main` `ComposerPendingUserInputPanel.tsx` l.371 to 388, comment included) into this file as a local function (B.6 unmarked edits) | #53321 `3f8d8df3c09` (question options are rows led by their number key) deleted it | web lane |
| 14 | `packages/provider-pi/src/server/maintenance.loom.test.ts` (Loom-only) l.15 `import { UPDATE as PI_UPDATE } from "./driver.ts";` and its export hunk in `packages/provider-pi/src/server/driver.ts` (conflicted, B.4, trial `c@47`: `export const UPDATE = makePackageManagedProviderMaintenanceResolver({ … })`, `// loom: … (DR-11)`) | Take upstream's side of `driver.ts` `c@47` (empty: the resolver moved); re-point the test to `import { PiMaintenanceResolver as PI_UPDATE } from "./maintenance.ts"; // loom: DR-11` (`$U:packages/provider-pi/src/server/maintenance.ts` l.98, the same `ProviderMaintenanceCapabilitiesResolver` shape). DR-11 ("bundled pi is manual-only") is then pinned against upstream's new resolver, which adds its own manual-only path for a bun-binary pi | #53846 `bf3d21f6fd0` moved pi's update resolver into `maintenance.ts` | core lane (B.4); S2a runs the test |
| 15 | `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` (Loom-only) l.705 `PiAdapterV2Driver.defaultConfig()` | `PiDriver.defaultConfig()`, with `PiDriver` added to the l.70 import from `"@t3tools/provider-pi/server"` (`$U:packages/provider-pi/src/server.ts` l.1) | #54301 `feb9328cb2e` removed the adapter driver's duplicate metadata | core lane (providers findings) |
| 16 | `apps/server/src/orchestration-v2/ProviderSessionManager.ts` (conflicted, B.3) Loom side `c@2162` and `c@2241`: `entry.mcpAppWakeIdleMs ?? entry.idleTimeoutMs ?? idleTimeoutFor(…)` | `idleTimeoutFor` is gone; upstream's `checkWhenIdle(runtime, check, providerThreadId?)` reads `options.idleTimeoutMs ?? runtime.idleTimeoutMs`. Add a marked fourth parameter `idleMs?: number` that takes precedence, pass `entry.mcpAppWakeIdleMs ?? entry.idleTimeoutMs` from `scheduleIdleReleaseInternal`, take upstream's `return "retry";` at `c@2162` (B.3 rows) | #54061 `f0ecceace46` | core lane (DL-3514; Gate 1 reads) |
| 17 | `apps/server/src/orchestration-v2/ThreadSearch.ts` (conflicted, B.3) Loom side `c@407`, `c@429`: `${messageSearchText(sql)} AS text` | upstream selects raw `json_extract(messages.payload_json, '$.text') AS text` and decodes in JS with `plainSearchText` (already in the trial's import block, l.39 to 45); keep Loom's `eligible.title, eligible.updated_at AS "updatedAt" -- loom` after upstream's two lines. `MARKDOWN_LINK` has no other Loom user | #52612 `cee2f94c238` removed `messageSearchText` and `MARKDOWN_LINK` from `messageSearchIndex.ts` | core lane (B.3; carry findings) |
| 18 | `apps/server/src/ws.ts` (conflicted, B.3) Loom side `c@1223`: `WsRpcGroup.middleware(RpcInstrumentation)` | `WsRpcGroup.middleware(RpcInstrumentation.RpcInstrumentation)`; the trial imports the module as a namespace (l.307) and calls `makeRpcInstrumentationLayer` (l.4998). Loom's `UpstreamServerWsRpcGroup` and `layerLoomWsRpc` lines stay below it | #55202 `1483454ef04` replaced `rpcInstrumentationLayer` with a per-socket factory | core lane (B.3; overlap findings) |
| 19 | `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` (silent) trial l.4: `import { useAtomValue } from "@effect/atom-react"; // loom: deploy row` | delete it; Loom's `deployableEnvironmentIdsAtom` read (l.11) uses upstream's identical import at l.1. Two bindings of one name are a syntax error, so the web bundle does not build until this goes | #54291 added the same import | web lane (Appendix C) |
| 20 | `apps/web/src/components/composerContextPresentation.tsx` (silent) trial l.453 to 456: upstream's new `previewName` reads `comment.fenceLanguage` on Loom's `line \| mdx-anchor` review-comment union | narrow it to the `line` arm, marked (Appendix C gives the line); its only reader is inside Loom's `comment.kind === "line"` arm | #52099 `50631219dd8` (quote selected lines) | web lane (Appendix C; B.6) |
| 21 | `apps/web/src/loom/chatPathScan.ts` (Loom-only) l.41: `trimClosingDelimiters(raw, "path", "")` | `trimClosingDelimiters(raw, "")`; B.7's `terminal-links.ts` hunk 3 keeps upstream's two-parameter function and Loom's `export` | #53315 dropped the `kind` parameter | web lane (B.7) |
| 22 | `apps/web/src/components/files/FileMarkdownPreview.tsx` (conflicted, B.7) trial l.9 to 15 and `B@30`: upstream's new exported `fileMarkdownBaseDir` calls `resolvePathLinkTarget`, whose import Loom's side removed | rewrite `fileMarkdownBaseDir`'s body to `return documentBaseDir(relativePath, cwd); // loom: one base-directory rule with the .mdx renderer`; keep Loom's `documentBaseDir` in the JSX (B.7 rows) | #50954 extracted and exported it for `ChunkedMarkdown.tsx`'s Find | web lane (B.7) |
| 23 | `apps/web/src/diffPanelStore.ts` (silent) trial l.270 to 292: Loom's v5 `migrateDiffPanelState` return lacks upstream's new persisted `defaultScope` | add `"defaultScope"` to `PersistedDiffPanelState`'s `Pick`; the version-below-3 reset returns `defaultScope: "branch"`, the carry returns `defaultScope: state.defaultScope ?? "branch", // loom: upstream's fourth persisted field (#53158)` | #53158 `357270ad7bd` persisted `defaultScope` without a version bump | web lane (B.7 unmarked edits) |
| 24 | `apps/web/src/rightPanelStore.ts` (conflicted, B.7) `c@361`: Loom's interface line `toggle: (ref, kind: SingletonSurfaceKind \| "preview") => void; // loom: SingletonSurfaceKind` | nowhere: take upstream's line only. `toggle`'s implementation and its last caller (`useRightPanelActions.ts`) are gone; the Diff toggle calls `toggleVisibility(ref, inPopout)` | #51939 `f301016c743` deleted the action | web lane (B.7) |

### D.2 Code that moved to another file or function, carrying Loom lines (cross-file index)

Where a conflict hunk's upstream side is empty or shrank because the code
moved, or where upstream routed a new caller through a function Loom's guard
is not in, the Loom line follows the code. Zone resolutions must not read
these as "upstream deleted it".

| Loom line now (trial) | Upstream's code now in | Loom behaviour that must follow | Edit in the new home | Owner |
| --- | --- | --- | --- | --- |
| `apps/web/src/components/ChatView.tsx` `o@2883` (`hostedAppUrl: shareOrigin(), // loom`) and `o@16` (its import); `apps/web/src/components/CommandPalette.tsx` `c@635` (same line) | `apps/web/src/hooks/useActiveCopyReferenceTarget.ts` (#52141 `be899a31940`, new file, no marker) l.166 and l.264, both `hostedAppUrl: configuredHostedAppUrl()`; and a new upstream block in `CommandPalette.tsx`, trial l.656 (`activeThreadLinkCopyTarget`, #54976 `fa870f60983`) | #603/#686: copied thread links open on the server the page came from, not the hosted app | `hostedAppUrl: shareOrigin(), // loom: copied links open on this server` at all three, `import { shareOrigin } from "../loom/shareOrigin"; // loom` in the hook. Drop Loom's ChatView line and import; in CommandPalette's `c@635` take upstream's side. Taking either side as is compiles and silently reverts the behaviour on every remote browser | web lane (DL-3520; Gate 1 reads) |
| `apps/web/src/components/Sidebar.tsx` `c@3365` (`!readHasLoomChildren(threadRef) && // loom: a root's sub-threads cannot follow it`) | `apps/web/src/state/threadWorkspace.ts` `canMoveThreadWorkspace(thread)` l.91 (#53170 `945f7001efb`), which the menu row and the new drop-on-folder gesture (`Sidebar.tsx` `resolveFolderMove`, `$U` l.1978 to 1990, no marker) both read | Carl's ruling 2 (PR #692): "Move to project" refuses a workstream root | Put the guard in the helper once: `!readHasLoomChildren(scopeThreadRef(thread.environmentId, thread.id)) && // loom: a root's sub-threads cannot follow it` (add `"id"` to its `Pick`); take upstream's `canMoveWorkspace: canMoveThreadWorkspace(thread)` in the hunk. `useThreadActionMenu.ts` keeps its own inline Loom line (trial l.203). Without this the drop offers a move the server then refuses | web lane (DL-3521) |
| no Loom line yet: `apps/web/src/lib/sideChatPane.ts` `openSideThread` (trial l.82 to 100, silent); the old exemption sits in `useThreadLifecycle.tsx` `c@531` | #49751's Subagents panel rows (`ThreadSubagentsPanel.tsx` trial l.933) and the root's "Subagent needs input" banner (`ThreadActivityBanners.tsx`, now always passing an intent) both call `openSideThread` directly | DL-2412, DL-2413, DL-2400: a Loom child opens by navigation, never beside its parent | One marked guard at the top of `openSideThread`: `if (readThreadShell(input.threadRef)?.source.workstream != null) { input.navigate(input.threadRef); return "main"; } // loom: a workstream child opens in the main view whoever asks`, with `import { readThreadShell } from "../state/entities"; // loom` (B.6 unmarked edits). `c@531` still resolves Loom's way, but no longer exempts the banner alone | web lane (DL-3519; Gate 1 reads) |
| `apps/server/src/orchestration-v2/ProviderTurnStartService.ts` (conflicted, B.3) `o@1753`: Loom's `composedText` with `environmentId` and `messageText` skipping the sender note for pi | `apps/server/src/orchestration-v2/restartSteerPrompt.ts` (#54670 `95b847df762`, new file, no marker), which now calls `withMessageSenderNote` per message (`$U` l.57) | DL-2074 (pi gets no second sender label) and thread mentions naming their machine | Take upstream's side (empty) in the hunk; in `restartSteerPrompt.ts` add the marked `environmentId` input and the pi skip around `withMessageSenderNote` (B.3 unmarked edits give the lines). Taking upstream's side alone compiles and drops both | core lane (DL-3515; Gate 1 reads) |
| `packages/provider-pi/src/server/driver.ts` (conflicted, B.4) `c@47`: Loom's exported `UPDATE` resolver | `packages/provider-pi/src/server/maintenance.ts` `PiMaintenanceResolver` (#53846) | DR-11: the bundled pi offers no "Update now" | D.1 row 14 | core lane (B.4) |
| `apps/web/src/components/chat/UserMessageContextChips.tsx` `c@26`, `c@80`, `c@614`, `c@691` | `apps/web/src/components/chat/UserMessageReviewCommentCard.tsx` (#49477) | a comment promoted from a query thread keeps its link back | D.1 row 10 | web lane |
| `apps/server/src/persistence/Sqlite.ts` Loom side l.13 and `o@95` | the setup layer's gate, trial l.137 (#54688) | Loom's migrations run on every deploy that adds one | D.1 row 11 | platform lane (DL-3513) |
| `apps/server/src/orchestration-v2/testkit/ProviderReplayHarness.ts` `c@485` (57 Loom-side lines found in `runtimeLayer.ts`) | `apps/server/src/orchestration-v2/runtimeLayer.ts` `layerCore` (`$U` l.398), which the harness now builds on (#53427 `4d71cffd005`) | `ProviderTurnStartServiceTestkit.layerEnvironmentIdentity, // loom: thread mentions name their machine` (`origin/main` l.507, l.517) | If B.3's resolution of `runtimeLayer.ts` keeps Loom's `ServerEnvironment.layerIdentity` provides inside layers that `layerCore` contains, drop the harness's two lines; otherwise add `layerEnvironmentIdentity` once to the last `Layer.mergeAll(…, layerServerSettings, layerServerConfig)` in `layerReplayRuntime` (`$U` l.396 to 404). The type checker decides | S2a (B.3; servertests) |
| `apps/mobile/src/features/threads/threadListV2.ts` `c@111` | `packages/client-runtime/src/state/threadListV2.ts` l.145 (#55043 `12de944f251`) | none: the moved line is base (`ThreadListV2SwipeAction`) | Keep Loom's `ThreadListV2Status \| LoomAttentionReason // loom: 3d-3`; drop the base `ThreadListV2SwipeAction` line | platform lane (B.10) |
| `apps/server/src/orchestration-v2/ThreadSettlementService.ts`, upstream-deleted block at base l.202 beside Loom's `resolveAutoSettlementAt` hunk | `isSnoozed` now lives in `ProjectionStore.ts` (`$U` l.291), re-exported as `export const isSnoozed = ProjectionStore.isSnoozed` | none: Loom's hunk is the next function and stays; `snoozeRail.test.ts` l.28 still resolves | none | n/a |

### D.3 The crypto and HTTP layers now come from the program root (#53761)

#53761 (`918983ef16e`, 117 files) stopped upstream layers providing their own
crypto or HTTP client: `IdAllocator.layer` and `layerWithLegacySubagentThreads`
now need `SecureRandom`; `orchestration-v2/http.ts`, `MilestoneEvents.make` and
`GitLabPullRequestCli` need `Digest`; `McpClientOAuth.layer`,
`McpServerIcons.layer`, `NpmRelease.layer`, `TextGenerators`, `cli/service.ts`,
`runningServer.serverClient`, `makeRelayEnvironmentClient`,
`AgentAwarenessRelay` and `CodexChatGptHandoff` need `HttpClient`. The server
and the `t3` CLI provide both at the root (`$U:apps/server/src/server.ts`
l.455 and l.1456; `binCli.ts` l.50 to 55 now adds `FetchHttpClient.layer`), as
they already did before.

- **Loom's production code is unaffected.** Every Loom service runs inside
  that root. Loom's CLI commands (`t3 goal`, `t3 loom-migrate`, `binCli.ts`
  l.24 to 25 and l.96 to 97, Loom lines that merge silently) run under
  `layerCliRuntime`, which gains the HTTP client. No Loom-only production
  layer self-provides crypto or HTTP, so nothing is double-provided.
- **Loom's standalone runtimes are unaffected.** `apps/server/src/loom/deploy/cli.ts`
  (`loom-deploy`) uses Node APIs, not an Effect runtime with these services.
  `apps/server/src/dev/seedWorkstream.ts` (`vp run dev:seed`) and
  `verifySeed.ts` build on `ProviderReplayHarness.layerWithRegistry`, which
  provides `NodeServices` and `NodeCrypto` itself at `U` (`$U` l.404).
  `threadSearchEval.loom.ts` and `scripts/` use none of these services. There
  is no Slack bridge in this repository (the `--origin slack` flag of
  `loom-deploy` is only a label).
- **Loom-only tests that build `IdAllocator.layer` without crypto** break:
  D.1 rows 2 and 3. The others (`baseline.test.ts` l.59, `isolatedLaunch.test.ts`
  l.109, `ProviderSessionManager.loom.test.ts` l.171/185/261) sit under a
  `Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer))`
  and compile; S2a confirms.
- **Lint, not re-homing:** Loom imports `node:crypto` directly (17
  Loom-added import lines, 15 of them in Loom-only non-test files, for example `loom/orchestration/dispatcher/digest.ts`,
  `loom/workstream/consult.ts`, `orchestration-v2/CheckpointService.ts`'s Loom
  line); upstream's new rule `effecttsgo/node-builtin-import` (#53486) flags
  that form, as upstream's own suppression in `IdAllocator.ts` l.24 shows. The
  `lint` findings own the count.

### D.4 Signature changes under Loom-only callers

Every D.1 row left undone is a type error (row 19 a syntax error) except the
l.59 string in row 6, which is a silent mismatch; the D.2 rows are silent
losses that compile either way. The type errors are the whole of the closed
list at the end of this appendix, split server and client for
Gate 2s and Gate 2c; any other type error after the merge commit is new, or a
hunk resolved to the wrong side (each zone file's "names to expect" list). These changes to names Loom uses were read and **compile unchanged**
(optional additions, bodies or comments): `AndroidScreenHeader`
(`subtitleAccent?`), `environmentThreadShells` (web and phone, internal
atoms), `EnvironmentAuth` (`consumeProof` moved into an optional field),
`GitManager`/`GitWorkflowService`/`IssueService`/`ScheduledTaskService`/
`ManagedProjectFolders`/`TaskFolders`/`McpProviderSessions`/`PreviewManager`/
`WorktreeSetupTracker`/`ProjectService` (new required members on services
Loom only `Layer.mock`s or reads; a call to an unmocked member dies at run
time, not at the checker), `OrchestratorToolkit` and `ThreadToolkit` (two new
tools, withheld from Loom threads by `families.ts` `UPSTREAM_WITHHELD_TOOLS`,
DL-3516), `OrchestratorV2Error` (one new member), `ProviderAdapterV2*`
(optional members; `subscribeEvents` became a function, read by no Loom-only
file), `ProviderInstance.beforeUpdate?`, `ThreadLaunchInput.group?`,
`OrchestrationV2Command` (`group` optional), `TimelineRowSharedState`
(`windowsHost?`), `findForMessageMatch` (`quality` is an optional key),
`ThreadPreviewState` (Loom picks two other fields), `SettingsRow`
(`settingField?`), `isTerminalFocused`/`isModelPickerOpen` (`doc` defaults to
`document`), `parseThreadLinkHref` and `renderCodexInlineDirectivesAsMarkdown`
(defaulted parameters), `loadSubscriberShellSnapshot` (same input),
`runMigrations` (same input), `PullRequestWatchReactor.make` (same
requirement). The ones whose requirement sets may move and only the type
checker settles are Loom's test-support layers over upstream graphs (D.5).

### D.5 Loom-only tests and test support over upstream test helpers (servertests seam)

No Loom-only test imports a test helper upstream deleted (`imports.py`: no
broken specifier outside the eval fixture; `sigs.py`: no dropped testkit
export). These Loom-only files sit on upstream test graphs that changed shape;
B.3's tests section decides keep or drop (DL-3512), and this appendix
stops here.

| Loom-only file | Upstream helper it builds on | What changed | Owner |
| --- | --- | --- | --- |
| `apps/server/src/loom/testkit/loomOrchestratorLayer.ts` | `RuntimeLayer.layer`, `layerEventSink`, `ProviderTurnStartServiceTestkit.layer` | #53427 `layerCore`; `BackgroundCompactionService.layer` added to the testkit layer | S2a |
| `apps/server/src/dev/seedWorkstream.ts` l.925, `apps/server/src/orchestration-v2/Orchestrator.loom.steerFollowUp.test.ts` l.228, `apps/server/src/orchestration-v2/ThreadDeletion.loom.test.ts` l.39 | `ProviderReplayHarness.layerWithRegistry` | options became `ProviderReplayLayerOptions` (`databaseLayer`, `runEffectWorker` kept); return type now inferred (#53427, #53201) | S2a |
| `apps/server/src/orchestration-v2/ProviderSessionManager.loom.test.ts` | `ProviderSessionManager.layerWithOptions` | D.1 row 4 | core lane; S2a |
| `apps/server/src/orchestration-v2/IdAllocator.loom.test.ts`, `Adapters/PiAdapterV2.loom.test.ts` | `IdAllocator.layer`, `PiAdapterV2Driver` | D.1 rows 2, 3, 15 | core lane; S2a |
| `apps/server/src/loom/prToolkit.test.ts` | `ThreadSettlementService` tag | D.1 row 5 | core lane |
| `apps/server/src/loom/link/crossing.test.ts`, `apps/server/src/mcp/toolkits/workstream/capabilities.test.ts` | `ServerSettings.layerTest({ linkedEnvironmentsEnabled })`, `PeerLinks.testkit` | D.1 row 7 | S2a; core lane |
| `apps/server/src/loom/economics/RerouteSweep.test.ts` | `limitRecoveryCommand` | D.1 row 1 | core lane |
| `packages/provider-pi/src/server/maintenance.loom.test.ts` | pi's update resolver | D.1 row 14 | core lane; S2a runs it |

### D.6 Superseded where upstream's new code already does what the Loom line did

| Loom lines | Upstream's replacement | Edit | Owner |
| --- | --- | --- | --- |
| Loom's hand-added keys in `ClientSettingsPatch` (`packages/contracts/src/settings.ts` `o@2493`, the `LoomClientSettingsPatchFields` splice) | #54323: the patch is `Partial<ClientSettings>`, so every Loom client setting in `ClientSettingsSchema` is patchable | take upstream's side; D.1 row 8 for the test | platform lane (DL-3523) |
| `RevisionImage` and the image refresh in `apps/web/src/components/files/FilePreviewPanel.tsx` (hunk 1) | #54097 `50ab01ebad2` keeps an unchanged workspace image loaded across agent commands | delete `RevisionImage` and render `PreviewImage` (B.7 unmarked edits) | web lane (DL-3524; Gate 1 reads) |
| `unsafeCSS: DIFF_SURFACE_THEME_UNSAFE_CSS` in the review-comment card | upstream's new `UserMessageReviewCommentCard.tsx` passes it (`$U` l.88) | do not re-add it in the new file (D.1 row 10) | web lane |

### Manifests and the import report

`imports.py`'s 26 "broken" rows: 23 are text in `evals/loom-handback/cases.ts`
(relative paths inside eval case strings, as in pull 18), 3 are real (D.1 rows
1 and 2). Its 10 "bare-missing" and 17 "strict" rows are, as in pull 18,
Loom's own dependency lines in `apps/server/package.json`,
`apps/web/package.json` and `evals/package.json`, all declared at `HEAD`;
`@acme/bank` is eval text and `src` a fixture string in
`apps/web/src/preview/fixtures.tsx`. The 16 "exports Loom-only files need from
conflicted files" are all Loom-added exports the zone resolutions keep, except
`OptionRadio` (upstream deleted it; D.1 row 13). Re-running `imports.py` from
`conflict_imports.py` reproduced 26 / 10 / 17 exactly; the copy in the
runbook's `tools/` was not edited.

### `dangling-imports.json`, the 19 specifiers

One is real: `apps/web/src/components/chat/TimelineV2EventRow.tsx`
`./TimelineV2EventRow.logic` (D.1 row 12). The rest are not Loom's and need
nothing: the five `apps/mobile-nitro` entries are template paths in icon
scripts (`./${file}.svg`) or gitignored build outputs
(`previewStream.generated.ts`, `deviceStream.generated.ts`, whose `.d.ts`
are tracked); `apps/server/src/workflows/WorkflowRuntime.test.ts`,
`apps/web/src/bundledDev.test.ts` and
`packages/client-runtime/src/diffFileOrder.test.ts` build those paths as
strings; `packages/effect-codex-app-server/scripts/generate.ts` writes
`schema.gen.ts`; `apps/mobile/src/features/layout/workspace/workspace-tabs-state.test.ts`
l.203 is upstream's own `vi.mock` of a module it deleted last week (Loom never
touched the file).

### `lostdecls-automerged.txt`, the 9 silently merged files

None needs a re-home. Every lost declaration is a base declaration Loom never
edited (`git show $B` and `HEAD` counts equal), and upstream removed or
un-exported it together with all of its users: `rpcInstrumentationLayer`
(`ws.ts`; its one remaining Loom-side neighbour, the middleware tag, is D.1 row 18), `ProjectionPendingUserInputs` and `writeThreadTouches`
(`EventSink.ts`), `filterSidebarProjectScopeItems` (`Sidebar.tsx`),
`LINKED_ITEMS_PREVIEW_LIMIT`, `LinkedItemsOverflow` and `ThreadLinkBadge`
(now private to `ThreadStatusIndicators.tsx`; `SidebarThreadRow.tsx` no longer
imports them on either side), `pullRequestReferenceHostTarget` (moved to
`packages/client-runtime/src/changeRequestLinks.ts`; the trial's
`PullRequestDetailPanel.tsx` l.11 already imports the new path),
`assistantItem` and `emitThreadEvent` (`apps/web/test/fakeEnvironment.ts`),
`EnvironmentRpcRequestObservation`/`EnvironmentRpcRequestObserver` (the slow
request toast's plumbing, #55140), `InvalidAssetCollectionKeyError`, and
`messagePhrase` (replaced by `isMessagePhraseMatch`). A grep of the trial tree
finds no remaining user of any of them, and no Loom-only file at `HEAD` uses
one.

### Scripts and docs that name a removed upstream script

#53461 (`d06407a42c3`) deleted every package's `typecheck` script and the root
`typecheck`/`tc`/`lint` scripts. `scripts/ship.ts` l.247 to 249 ("Gate: vp
run typecheck"), `AGENTS.md` l.7 and l.138, `docs/operations/shipping.md`
l.73 and l.104, `skills/ship/SKILL.md` l.24, `skills/workstream-review-gate/SKILL.md`
l.57 and `docs/operations/platform-update.md` l.333 name it. Not a file move:
the lead, closing, owns the edit under DL-3507 (one `vp run check` gate step
in `scripts/ship.ts`; `vp run check <paths>` for part of the tree); listed
here so the checklist covers it. Historical plans under `plans/` that name
moved symbols (`deriveProviderThread`, `UserMessageReviewCommentCard`,
`ClientSettingsPatch`, Labs → Linked environments) are frozen records and are
not edited.

### Generated files

- `apps/web/src/routeTree.gen.ts`: upstream did not touch it this week and
  added, removed or renamed no route file (only six `M` rows under
  `apps/web/src/routes/`). The trial holds Loom's version (Loom's `/preview`
  route, +21 lines). The lead, closing, regenerates it per DL-3037 (the
  `tanstackRouter({ autoCodeSplitting: true })` plugin in
  `apps/web/vite.config.ts` l.462 rewrites it on `vp run dev` or a web build);
  commit only if it changes, and the diff must keep `/preview`.
- `apps/desktop/src/preview/AnnotationStyles.generated.ts`: upstream-modified,
  Loom-untouched, merged cleanly; nothing to do.
- `pnpm-lock.yaml` and i18n translation catalogues are regenerated per their
  own sections (B.1, Appendix C); no Loom line moves through them.

### Checklist for S1's lead

Run in the merge worktree before the commit (S2 rows after it). "Empty" means
the command prints nothing.

| # | Re-home | Owner | DL | Proof it is done |
| ---: | --- | --- | --- | --- |
| 1 | `limitRecoveryCommand` imports re-pointed (D.1 row 1) | core lane | | `git grep -n 'limitRecoveryCommand } from' -- apps/server/src \| grep -v usageLimitRecovery.ts` is empty |
| 2 | `IdAllocator.loom.test.ts` off `deriveProviderThread`, crypto provided (row 2) | core lane | | `git grep -n 'deriveProviderThread' -- apps/server/src/orchestration-v2/IdAllocator.loom.test.ts` is empty; S2a: `vp test run apps/server/src/orchestration-v2/IdAllocator.loom.test.ts` passes |
| 3 | `PiAdapterV2.loom.test.ts` test layer has `SecureRandom` (row 3) | core lane; S2a | | `git grep -n 'layerSecureRandom' -- apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` prints a line; S2a: `vp run check apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` clean |
| 4 | `ProviderSessionManager.loom.test.ts` provides `ThreadViewers` (row 4) | core lane; S2a | | `git grep -n 'ThreadViewers.layer' -- apps/server/src/orchestration-v2/ProviderSessionManager.loom.test.ts` prints a line |
| 5 | `ThreadSettlementServiceV2` exported with a marker (row 5) | core lane (B.3) | | `git grep -n -B1 'export class ThreadSettlementServiceV2' -- apps/server/src/orchestration-v2/ThreadSettlementService.ts` shows a `// loom:` |
| 6 | `LoomLinkClient.ts` reads `links.disabled`; off-here constant gone; off-there string matches (row 6) | platform lane | DL-3525 | `git grep -n 'links.enabled\|LINKED_ENVIRONMENTS_OFF_HERE\|Linked environments turned off' -- apps/server/src/loom` is empty |
| 7 | No Loom code reads `linkedEnvironmentsEnabled` (row 7) | core lane; S2a | DL-3525 | `git grep -n 'linkedEnvironmentsEnabled' -- apps/server/src/loom apps/server/src/mcp/toolkits/workstream` is empty |
| 8 | `settings.loom.test.ts` no longer decodes `ClientSettingsPatch` (row 8, D.6) | platform lane | DL-3523 | `git grep -n 'ClientSettingsPatch' -- packages/contracts/src/settings.loom.test.ts` is empty |
| 9 | `useLoomChangeMarks.ts` passes the store state (row 9) | web lane | | `git grep -n 'selectThreadDiffPanelSelection(state.byThreadKey' -- apps/web/src` is empty |
| 10 | Review-comment card's Loom lines in the new file (row 10) | web lane | | `git grep -n 'queryThreadId\|PromotedFromQuery' -- apps/web/src/components/chat/UserMessageReviewCommentCard.tsx` prints both; `git grep -n 'queryThreadId' -- apps/web/src/components/chat/UserMessageContextChips.tsx` shows the lazy card's call |
| 11 | Loom migrations gated in the setup layer (row 11) | platform lane | DL-3513 | `git grep -n 'hasPendingMigrations' -- apps/server/src` is empty and `git grep -n 'BUILD_MIGRATION_HEAD ||' -- apps/server/src/persistence/Sqlite.ts` prints the `// loom:` gate |
| 12 | Dead `TimelineV2EventRow.logic` import gone (row 12) | web lane | | `git grep -n 'TimelineV2EventRow.logic' -- apps/web/src` is empty |
| 13 | `OptionRadio` local to the rail (row 13) | web lane | | `git grep -n 'function OptionRadio' -- apps/web/src/loom/openQuestions/OpenQuestionsRail.tsx` prints a line and `git grep -n 'OptionRadio } from' -- apps/web/src/loom` is empty |
| 14 | DR-11 test re-pointed to `maintenance.ts`; Loom's `UPDATE` export gone (row 14) | core lane (B.4); S2a | | `git grep -n 'export const UPDATE' -- packages/provider-pi/src/server/driver.ts` is empty; S2a: `vp test run packages/provider-pi/src/server/maintenance.loom.test.ts` passes |
| 15 | `PiDriver.defaultConfig()` (row 15) | core lane | | `git grep -n 'PiAdapterV2Driver.defaultConfig' -- apps/server/src` is empty |
| 16 | Per-thread idle timeout through `checkWhenIdle` (row 16) | core lane (B.3) | DL-3514 | `git grep -n 'idleTimeoutFor' -- apps/server/src` is empty and `git grep -n 'idleMs ?? options.idleTimeoutMs' -- apps/server/src/orchestration-v2/ProviderSessionManager.ts` prints the `// loom:` line |
| 17 | Thread search selects upstream's raw text (row 17) | core lane (B.3) | | `git grep -n 'messageSearchText\|MARKDOWN_LINK' -- apps/server/src` is empty |
| 18 | `ws.ts` middleware uses the namespace (row 18) | core lane (B.3) | | `git grep -n 'middleware(RpcInstrumentation)' -- apps/server/src/ws.ts` is empty |
| 19 | One `useAtomValue` import in the settings search items (row 19) | web lane | | `git grep -c 'import { useAtomValue }' -- apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` prints 1 |
| 20 | `previewName` narrowed to the line arm (row 20) | web lane | | `git grep -n -B2 'const previewName' -- apps/web/src/components/composerContextPresentation.tsx` shows `comment.kind === "line"` and a `// loom:` |
| 21 | Two-argument `trimClosingDelimiters` (row 21) | web lane (B.7) | | `git grep -n 'trimClosingDelimiters(raw, "path"' -- apps/web/src` is empty |
| 22 | `fileMarkdownBaseDir` delegates to `documentBaseDir` (row 22) | web lane (B.7) | | `git grep -n 'resolvePathLinkTarget' -- apps/web/src/components/files/FileMarkdownPreview.tsx` is empty |
| 23 | `defaultScope` in Loom's persisted diff-panel shape (row 23) | web lane | | `git grep -n 'defaultScope' -- apps/web/src/diffPanelStore.ts` includes a `// loom:` line in `migrateDiffPanelState` |
| 24 | Store `toggle` line gone (row 24) | web lane (B.7) | | `git grep -n '  toggle: (ref' -- apps/web/src/rightPanelStore.ts` is empty |
| 25 | `shareOrigin()` at every copied-link builder (D.2) | web lane | DL-3520 | `git grep -n 'hostedAppUrl: configuredHostedAppUrl()' -- apps/web/src` is empty, and `git grep -n 'hostedAppUrl: shareOrigin()' -- apps/web/src` prints `useActiveCopyReferenceTarget.ts` (twice) and `CommandPalette.tsx` |
| 26 | "Move to project" refusal in `canMoveThreadWorkspace` (D.2) | web lane | DL-3521 | `git grep -n 'readHasLoomChildren' -- apps/web/src/state/threadWorkspace.ts apps/web/src/hooks/useThreadActionMenu.ts` prints one line in each |
| 27 | Loom children open by navigation from every `openSideThread` caller (D.2) | web lane | DL-3519 | `git grep -n -A2 'export function openSideThread' -- apps/web/src/lib/sideChatPane.ts` and the guard below it show `source.workstream` and a `// loom:` |
| 28 | Pi sender-note skip and machine-named mentions in `restartSteerPrompt.ts` (D.2) | core lane (B.3) | DL-3515 | `git grep -n 'loom' -- apps/server/src/orchestration-v2/restartSteerPrompt.ts` prints the `environmentId` and pi-skip lines |
| 29 | Replay harness identity line placed once or dropped (D.2) | S2a | | `git grep -n 'layerEnvironmentIdentity' -- apps/server/src/orchestration-v2/testkit/ProviderReplayHarness.ts` prints at most one line, and `vp run check apps/server/src/orchestration-v2 apps/server/src/dev` is clean for the harness's callers (D.5) |
| 30 | `ThreadListV2SwipeAction` not redefined in the phone app (D.2) | platform lane (B.10) | | `git grep -n 'type ThreadListV2SwipeAction' -- apps/mobile/src` is empty |
| 31 | No reference to a deleted or renamed upstream file | lead, closing | | `git grep -n -E 'terminalPaste\|SubagentStopButton\|SlowRpcRequestToast\|requestLatencyState\|TimelineV2EventRow\.logic\|knip@6\.34\.0\|nitro-ui-[a-z]+@0\.3\.0\|vitest__browser@5\.1\.1' -- apps packages scripts pnpm-workspace.yaml` is empty |
| 32 | Ship gate names a script that exists | lead, closing | DL-3507 | `git grep -n '"run", "typecheck"' -- scripts/ship.ts` is empty |
| 33 | `routeTree.gen.ts` regenerated, `/preview` kept | lead, closing | DL-3037 | `git grep -c "'/preview'" -- apps/web/src/routeTree.gen.ts` is non-zero after the web build |

### Expected type errors after the merge commit (the closed list)

The closed list of type errors this merge produces in Loom code if the named edit is not made. Sources: Appendix D (D.1 rows, by number), Appendix C's "Silent breaks", and the zone files. Rows owned by an S1 session should be **absent** when Gate 2 runs `vp run check`: if one is present, S1 missed an edit, and Gate 2 routes it to S2a (server) or S2b (client) as a defect. Rows owned by S2a or S2b are **expected** after the commit. Any type error not listed here, or in a zone file's "names to expect if a hunk is resolved to the wrong side" list, is new and gets a defect of its own. Lint findings (the `effecttsgo` rules, DL-3509, the mock ban DL-3508) are not in this list.

#### Server (Gate 2s; defects to S2a)

| File | Line | The error, if the edit is not made | Fixed by | DL |
| --- | --- | --- | --- | --- |
| `apps/server/src/loom/economics/RerouteSweep.test.ts` | l.28 | `UsageLimitRecoveryWorker.ts` has no exported `limitRecoveryCommand` (moved to `usageLimitRecovery.ts`; D.1 row 1) | core lane | |
| `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` | l.49 | same missing export (D.1 row 1) | core lane | |
| `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` | l.75 to 83 (`testLayer`), used at l.341, l.444, l.562, l.581 | `SecureRandom` left in the test effect's requirements by `IdAllocator.layer` (D.1 row 3) | core lane; S2a confirms | |
| `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` | l.705 | `defaultConfig` does not exist on `PiAdapterV2Driver` (use `PiDriver.defaultConfig()`; D.1 row 15) | core lane | |
| `apps/server/src/orchestration-v2/IdAllocator.loom.test.ts` | l.6, l.62 to 66, l.68 | `deriveProviderThread` is declared but not exported; `SecureRandom` unsatisfied in `Effect.provide(layer)` (D.1 row 2) | core lane | |
| `apps/server/src/orchestration-v2/ProviderSessionManager.loom.test.ts` | l.178 to 196 | `ThreadViewers` left in the requirements of `layerWithOptions` (D.1 row 4) | core lane; S2a confirms | |
| `apps/server/src/loom/prToolkit.test.ts` | l.55, l.306 | `ThreadSettlementServiceV2` is not exported from `ThreadSettlementService.ts` (D.1 row 5; the export goes in the B.3 file) | core lane | |
| `apps/server/src/loom/link/LoomLinkClient.ts` | l.96, l.105 | `enabled` does not exist on `PeerLinks` (now `disabled?: string`; D.1 row 6) | platform lane | DL-3525 |
| `apps/server/src/loom/link/crossing.test.ts` | l.684, l.714, l.719, l.721 | `linkedEnvironmentsEnabled` is not a server setting (D.1 row 7) | S2a | DL-3525 |
| `apps/server/src/mcp/toolkits/workstream/capabilities.test.ts` | l.73 | same unknown key in `settings` (D.1 row 7) | core lane | DL-3525 |
| `packages/contracts/src/settings.loom.test.ts` | l.7, l.16, l.90 | `ClientSettingsPatch` only refers to a type but is used as a value (D.1 row 8) | platform lane | DL-3523 |
| `packages/provider-pi/src/server/maintenance.loom.test.ts` | l.15 | `driver.ts` has no exported `UPDATE` (D.1 row 14) | core lane (B.4) | |
| `apps/server/src/persistence/Sqlite.ts` (conflicted) | Loom side l.13, trial l.80 | `Migrations.ts` has no exported `hasPendingMigrations` (D.1 row 11); the silent half (the gate at trial l.137) compiles and is caught by the checklist, not the checker | platform lane | DL-3513 |
| `apps/server/src/orchestration-v2/ProviderSessionManager.ts` (conflicted) | trial `c@2162`, `c@2241`, if Loom's side is kept | cannot find name `idleTimeoutFor` (D.1 row 16) | core lane (B.3) | DL-3514 |
| `apps/server/src/orchestration-v2/ThreadSearch.ts` (conflicted) | trial `c@407`, `c@429`, if Loom's side is kept | cannot find name `messageSearchText` (D.1 row 17) | core lane (B.3) | |
| `apps/server/src/ws.ts` (conflicted) | trial `c@1223`, if Loom's side is kept | `RpcInstrumentation` is a module namespace, not a middleware tag (use `RpcInstrumentation.RpcInstrumentation`; D.1 row 18) | core lane (B.3) | |
| `apps/server/src/orchestration-v2/ProviderTurnStartService.ts` (conflicted) | trial `o@1753`, if Loom's side is kept | `withMessageSenderNote` is no longer imported (the code moved to `restartSteerPrompt.ts`; D.2) | core lane (B.3) | DL-3515 |

**Expected after the commit, settled by S2a:** requirement mismatches, if any, in Loom's test support over upstream graphs that #53427 and #53201 reshaped: `apps/server/src/loom/testkit/loomOrchestratorLayer.ts` (l.126 to 150), `ProviderReplayHarness.layerWithRegistry`'s three callers (`apps/server/src/dev/seedWorkstream.ts` l.925, `apps/server/src/orchestration-v2/Orchestrator.loom.steerFollowUp.test.ts` l.228, `apps/server/src/orchestration-v2/ThreadDeletion.loom.test.ts` l.39), and the harness's Loom `layerEnvironmentIdentity` lines (D.2). Not verifiable without the checker; any error there is known, not new.

#### Client (Gate 2c; defects to S2b)

| File | Line | The error, if the edit is not made | Fixed by | DL |
| --- | --- | --- | --- | --- |
| `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` (silent) | trial l.4 | `useAtomValue` declared twice: a syntax error, so the web bundle does not build (D.1 row 19; Appendix C) | web lane | |
| `apps/web/src/components/composerContextPresentation.tsx` (silent) | trial l.453 to 456 | `fenceLanguage` does not exist on Loom's `mdx-anchor` review comment (D.1 row 20; Appendix C) | web lane | |
| `apps/web/src/components/chat/UserMessageReviewCommentCard.tsx` (new upstream file) | l.33, l.67, l.69 | `diff` and `fenceLanguage` do not exist on Loom's `mdx-anchor` review comment (type the prop `LineReviewCommentContext`; D.1 row 10; Appendix C) | web lane | |
| `apps/web/src/components/chat/UserMessageContextChips.tsx` (conflicted) | trial l.585 | `queryThreadId` is not a prop of the lazy card until the new file gains it (D.1 row 10) | web lane (B.6) | |
| `apps/web/src/components/chat/TimelineV2EventRow.tsx` (conflicted) | trial l.12, if Loom's side is kept | cannot find module `./TimelineV2EventRow.logic` (D.1 row 12) | web lane (B.6) | |
| `apps/web/src/loom/openQuestions/OpenQuestionsRail.tsx` | l.14 | `ComposerPendingUserInputPanel` has no exported `OptionRadio` (D.1 row 13) | web lane | |
| `apps/web/src/loom/review/useLoomChangeMarks.ts` | l.142 | a `byThreadKey` record is not assignable to `Pick<DiffPanelStoreState, "byThreadKey" \| "defaultScope">` (D.1 row 9) | web lane | |
| `apps/web/src/diffPanelStore.ts` (silent) | trial l.270 to 292 | Loom's `migrateDiffPanelState` return lacks the persisted `defaultScope` (D.1 row 23) | web lane | |
| `apps/web/src/loom/chatPathScan.ts` | l.41 | `trimClosingDelimiters` expects 2 arguments, got 3 (D.1 row 21) | web lane | |
| `apps/web/src/components/files/FileMarkdownPreview.tsx` (conflicted) | trial l.9 to 15 | cannot find name `resolvePathLinkTarget` in upstream's `fileMarkdownBaseDir` (D.1 row 22) | web lane (B.7) | |
| `apps/web/src/rightPanelStore.ts` (conflicted) | trial `c@361`, if Loom's line is kept | the store's implementation lacks `toggle` (D.1 row 24) | web lane (B.7) | |
| `apps/web/src/loom/verifiedFileChips.tsx` | l.43 to 48 (`FileLinkChipRenderer`), l.134 to 176 | the renderer type declares four parameters; upstream's link renderer now passes `linkLabel` as a fifth (trial `ChatMarkdown.tsx` l.1963, #53085). A type error where Loom's verified chip stands in for `fileLinkChip`, otherwise a silent loss of the label (B.6 unmarked edits give the edit; webchat findings) | web lane | |
| `apps/web/src/components/CommandPalette.tsx` (conflicted) | trial `c@635`, if Loom's side is kept | `hostedAppUrl` is not a property of the copy target's `thread` (the line moves to the hook; D.2) | web lane | DL-3520 |

**Expected after the commit, settled by S2b:** none known. `apps/mobile`, `apps/mobile-nitro`, `apps/desktop` and `packages/client-runtime` have no Loom-only caller of a changed upstream declaration; their possible errors are wrong-side resolutions listed in B.10 and `findings/mobile.md` §2.6.

#### Agreement with Appendix C

Appendix C's "Silent breaks" table (`useAvailableSettingsSearchItems.ts`, `composerContextPresentation.tsx`, `UserMessageReviewCommentCard.tsx`, plus `pnpm-workspace.yaml`, an install failure rather than a type error) is the same diagnosis and fix as the client rows above. Its "Lost declarations" table agrees that no lost declaration is a residual error, and its `ws.ts` note is the server row for `c@1223`. One difference: Appendix C's Gate 2 paragraph says to split Gate 2s "if S2's typecheck shows more than the three breaks above"; those three count silently merged files only. This list adds the Loom-only files and the Loom sides of conflicts, so that trigger should read "more than the errors in this list".
