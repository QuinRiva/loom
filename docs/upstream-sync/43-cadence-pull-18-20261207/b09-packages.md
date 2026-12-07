## Appendix B.9: contracts, shared, client-runtime (25 files, 30 hunks, 145 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

**S0 note (DL-3012).** This file's chip-field resolution for `client-runtime/src/state/threadSearch.ts` and `state/loom/threadSearch.ts` is the one §7.3 adopts for all three client zones.

Upstream's week in these packages is mostly wire-size work (#48467 compact shell rows and `thread.patched` deltas, #48486 sparse settings and hoisted model profiles, #46799 `sameData` reuse, #49735 the shell subscribe input stored per attempt) plus #49319's test deletion (11 of the 25 paths are tests). Four things are not mechanical and Gate 1 must read them closely:

1. **`state/shell.ts` hunk 2.** Upstream now stores the subscribe input it returns (`activeSubscription.input`) and `applyItems` drops every stream item whose input is not that exact object. Keeping Loom's two `return {…}` objects compiles and leaves the shell empty for ever; taking upstream's side without Loom's flag compiles and leaves the sidebar with no goals. The resolution is upstream's side plus one Loom line inside upstream's `omission` object.
2. **Two new exhaustive contract lists that do not yet name Loom's thread-row fields** (`openQuestions`, `workstream`): `OrchestrationV2ThreadShellPatch` in `orchestrationV2.ts` and `THREAD_SHELL_WIRE_POLICY` in `orchestrationV2ShellWire.ts`. Both are typecheck breaks until fixed (good), but the fix must add the fields, not narrow the `satisfies`: a patch schema without them strips Loom's fields off every `thread.patched` delta, so a non-blocking question or a workstream record would stop updating live in the sidebar.
3. **`state/threadSearch.ts`.** #47191 renamed the search scope's `projectIds` to `projectIdsByEnvironment`. Loom's project chip (web palette and phone search) still puts its projects in `projectIds`, which after the merge nothing reads: the chip would silently stop narrowing message hits. The resolution gives Loom's chip its own scope field.
4. **Seven `o` test hunks hold the only test of a Loom behaviour** (sign-in reclassification, Pi MCP App names, bounded worker intake, document-comment note, exact-optional context records, Loom settings defaults and workstream presets). Taking upstream's empty side drops them.

### Paths in this zone
- `packages/client-runtime/src/connection/driver.ts` · 1 hunk · 5 `loom:` lines · [5/2c@330]
- `packages/client-runtime/src/connection/presentation.test.ts` · 1 hunk · 1 `loom:` line · [65/0o@162]
- `packages/client-runtime/src/state/commandPermissions.test.ts` · 1 hunk · 2 `loom:` lines · [2/0o@21]
- `packages/client-runtime/src/state/sharedSettings.test.ts` · 1 hunk · 1 `loom:` line · [40/0o@11]
- `packages/client-runtime/src/state/shell.ts` · 2 hunks · 12 `loom:` lines · [4/5c@41] [24/19c@1211]
- `packages/client-runtime/src/state/shellReducer.ts` · 1 hunk · 5 `loom:` lines · [10/1c@8]
- `packages/client-runtime/src/state/threadSearch.test.ts` · 1 hunk · 6 `loom:` lines · [30/52c@127]
- `packages/client-runtime/src/state/threadSearch.ts` · 1 hunk · 7 `loom:` lines · [2/1c@220]
- `packages/contracts/src/composerContext.test.ts` · 1 hunk · 2 `loom:` lines · [37/0o@176]
- `packages/contracts/src/editor.ts` · 1 hunk · 4 `loom:` lines · [8/1c@155]
- `packages/contracts/src/model.ts` · 1 hunk · 4 `loom:` lines · [2/1c@180]
- `packages/contracts/src/orchestrationV2.ts` · 1 hunk · 21 `loom:` lines · [4/1c@2897]
- `packages/contracts/src/project.ts` · 1 hunk · 9 `loom:` lines · [6/1c@24]
- `packages/contracts/src/server.ts` · 1 hunk · 11 `loom:` lines · [3/1c@28]
- `packages/contracts/src/settings.test.ts` · 3 hunks · 8 `loom:` lines · [1/1c@4] [80/0o@83] [112/0o@357]
- `packages/contracts/src/settings.ts` · 1 hunk · 12 `loom:` lines · [2/1c@1975]
- `packages/shared/src/DrainableWorker.test.ts` · 1 hunk · 2 `loom:` lines · [91/0o@129]
- `packages/shared/src/String.ts` · 1 hunk · 1 `loom:` line · [15/46c@1]
- `packages/shared/src/composerContextReferences.test.ts` · 1 hunk · 4 `loom:` lines · [79/0o@210]
- `packages/shared/src/composerContextReferences.ts` · 2 hunks · 13 `loom:` lines · [4/1c@18] [13/9c@515]
- `packages/shared/src/mcpApp.test.ts` · 1 hunk · 1 `loom:` line · [42/0o@186]
- `packages/shared/src/model.ts` · 1 hunk · 2 `loom:` lines · [12/8c@120]
- `packages/shared/src/projectSettings.test.ts` · 2 hunks · 3 `loom:` lines · [26/0o@37] [22/0o@182]
- `packages/shared/src/serverSettings.test.ts` · 1 hunk · 4 `loom:` lines · [2/0o@10]
- `packages/shared/src/toolOutput.ts` · 1 hunk · 5 `loom:` lines · [3/2c@345]

Every `loom`-bearing line of `origin/main`'s version of the 14 non-test files is present in the trial file (inside or outside a marker); checked line by line, command in Appendix A.

### Per-hunk doctrine

#### `packages/client-runtime/src/connection/driver.ts` (1 hunk, 5 `loom:` lines)
#46295 publishes the opening session with the `synchronizing` progress report (`session` is a new optional field), so subscriptions can start before `session.ready`. Loom's lines are the expired-cookie reclassification: a rejected cookie-auth upgrade is probed over HTTP and turned into "blocked on sign-in" (`reclassifyEstablishmentFailure`, trial @237, merged silently). `session.ready`'s error type is unchanged (`rpc/session.ts:172`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @330 | 5/2c | #46295 `reportProgress({ stage: "synchronizing", prepared, session })` | `session.ready.pipe(Effect.catch((error) => reclassifyEstablishmentFailure(prepared, error)))` with its `// loom:` comment | U | Upstream's `reportProgress` line (with `session`), then Loom's comment and three-line `session.ready.pipe(…)`. Drop upstream's bare `yield* session.ready;` | reads |

Upstream's other connection work this week (pinned environments #49354, environment rename #49799, headless-host approval #49448, route order #46848, late silent routes #45919) does not touch these lines.

#### `packages/client-runtime/src/connection/presentation.test.ts` (1 hunk, 1 `loom:` line)
#49319 deleted the tests after "awaiting approval" in `describe("connection presentation")`. Loom's side holds two Loom cases (from the cookie-auth work, `7005bb89ce2`) and one upstream base case.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @162 | 65/0o | #49319 | "flags an authentication-blocked connection as needing sign-in" (Loom, the only test of `needsSignIn` and "Sign in required."), "keeps non-authentication blocked connections as plain errors" (its Loom companion), "preserves an explicitly available environment while offline" (upstream base) | T | **Keep** the first two cases in place, inside the describe after upstream's last surviving case; **drop** the third (upstream's deleted case). Their imports (`ConnectionBlockedError // loom`, `connectionStatusText`) and `supervisorState` helper survive at @12, @17, @43 | reads |

#### `packages/client-runtime/src/state/commandPermissions.test.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @21 | 2/0o | #49319 dropped `ORCHESTRATION_V2_WS_METHODS` (its users were deleted) | `LOOM_WS_METHODS, // loom` and the base `ORCHESTRATION_V2_WS_METHODS,` | T | Keep `LOOM_WS_METHODS, // loom` (used by Loom's two surviving cases at @130 and @155: hub login needs the providers grant, deploy needs the maintain grant); drop `ORCHESTRATION_V2_WS_METHODS,` (no user left) | no |

#### `packages/client-runtime/src/state/sharedSettings.test.ts` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @11 | 40/0o | #49319 | Two upstream base cases of `filterSharedServerPatch` (restart preference held until config loads; default-provider reset on the originating environment); Loom's only change is the fixture line disabling `pi` instead of `codex` | T | **Drop** all 40 lines. The behaviour is upstream's; Loom only adapted a fixture to its default provider | no |

#### `packages/client-runtime/src/state/shell.ts` (2 hunks, 12 `loom:` lines)
#49735 rewrote the shell subscription: it subscribes with `subscribeDynamicWithInput`, stores the input it returns on `activeSubscription`, and `applyItems` (@738) applies only items whose input is that object. #48467 moved `omission` up (@1173) and added `compactShell`, `compactIds`, `acceptShellDeltas` to it, with an early `return { ...omission, requestCompletionMarker }` when there is no attempt. Loom's lines are the three Loom store imports and the `loom: true` subscribe flag that asks the server for goal items and snapshot goals (seam 15). Loom's item handling (consult, cache and goal items at @595 to @612) merged silently inside upstream's restructured loop.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @41 | 4/5c | #49735 imports `type EnvironmentRpcInput, subscribeDynamicWithInput, subscriptionRetryDelay` | Three `// loom:` imports (`applyLoomConsultItem`, `applyLoomCacheUpdate`/`clearLoomCacheState`, `applyLoomGoalItem`) and the base `subscribeDynamicWithSession` import | U | Loom's three import lines, then upstream's five-line import block. Drop `subscribeDynamicWithSession` (no longer used in this file) | no |
| 2 @1211 | 24/19c | #49735 one `subscribeInput` object, stored with `Ref.update(activeSubscription, …)` and returned; #48467 compact flags in `omission` | Base `omission` (two keys) and two returned literals, each carrying `loom: true as const, // loom: goal items and snapshot goals (seam 15)` | D | **Take upstream's 19 lines; drop Loom's 24.** Then add the flag once, as the first key of upstream's `omission` object at @1173: `loom: true as const, // loom: goal items and snapshot goals (seam 15)`. Every return (the no-attempt early return, the no-snapshot input, the resume input) spreads `omission`, so all carry it. Check: `grep -c "loom: true as const" shell.ts` is 1 | reads |

#### `packages/client-runtime/src/state/shellReducer.ts` (1 hunk, 5 `loom:` lines)
#46799 replaced the four `Schema.toEquivalence` comparators with the structural `sameData` (`state/sameData.ts`), which compares Loom's row fields like any other.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @8 | 10/1c | #46799 `import { sameData } from "./sameData.ts";` | Two `// loom:` imports (`isLoomGoalShellStreamItem`/`LoomGoalShellStreamItem`, `applyLoomGoalItem`), then base `import * as Schema` and the four comparators | U | Loom's two import lines, then upstream's `sameData` import. Drop the base `Schema` import and the four `const same…` comparators (no user left; upstream's import block above is now type-only, so they would not compile) | no |

#### `packages/client-runtime/src/state/threadSearch.ts` (1 hunk, 7 `loom:` lines)
#47191 replaced the scope's `projectIds` with `projectIdsByEnvironment` (environments absent from the map are skipped) and sends each environment its own list (`envProjectIds`, @213). Loom's line spreads the search switches (`threadSearchFilterInput`); the line under it is upstream's old project line. Loom's project chip (`ThreadSearchFilters.projectIds`, web palette `apps/web/src/loom/ThreadSearchFilterChips.tsx`, phone `apps/mobile/src/features/threads/ThreadSearchFilterChips.loom.tsx`) reaches the scope as `projectIds` through a spread (`CommandPaletteThreadItems.tsx` @120 `...filters`, `useFilteredThreadSearch.loom.ts` @47), so TypeScript does not flag it and, after the merge, nothing reads it.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @220 | 2/1c | #47191 `...(envProjectIds === undefined ? {} : { projectIds: envProjectIds }),` | `...threadSearchFilterInput(scope), // loom: search switches reach message search` and base `...(scope.projectIds …)` | D | Upstream's `envProjectIds` line first, then Loom's line changed to `...threadSearchFilterInput(scope), // loom: search switches and the project chip reach message search` (after upstream's, so a chip overrides the picker as before). Drop the base `scope.projectIds` line. With the edit to `state/loom/threadSearch.ts` below | reads |

#### `packages/client-runtime/src/state/threadSearch.test.ts` (1 hunk, 6 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @127 | 30/52c | #48707 moved `describe("searchThreadList")` here; #49319 deleted "keeps the previous results visible only while a refined or widened query is pending" | That deleted upstream case, with Loom's fixture lines (`key`, `matchedThreadId`, `matchedThreadTitle`) | T | Take upstream's 52 lines; **drop** Loom's 30. The case tests upstream's `visibleThreadSearch`; Loom's lines only fit its fixture to Loom's result shape. The `key: ""` Loom line in `visibleThreadSearch` (@470) is kept by the `SettledThreadSearch` type | no |

#### `packages/contracts/src/composerContext.test.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @176 | 37/0o | #49319 | "rejects duplicate normalized context identities" (upstream base) and "encodes every record kind to JSON with its optional fields absent" (Loom, `58a7135783c`: records encode into `Schema.Unknown`, so optional fields are exact-optional; covers Loom's `mdxAnchor`) | T | **Keep** the Loom case in place; **drop** the upstream case. Its helpers (`encodeContextJson // loom:` @14, `ReviewCommentContextRecord` @9, `knownRecords`, `COMPOSER_CONTEXT_KINDS`) survive | reads |

#### `packages/contracts/src/editor.ts` (1 hunk, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @155 | 8/1c | #44840 Devin Desktop editor | `zed-remote` (client-launched Zed over SSH) | U | Loom's 8 lines, then upstream's `devin` line. No id collision; `clientLaunch` (@18) and `isClientLaunchEditor` (@169) merged silently | no |

#### `packages/contracts/src/model.ts` (1 hunk, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @180 | 2/1c | #49614 Cursor text generation uses `composer-2.5` (Composer 2 retired) | Base `composer-2` line, then `[PI_DRIVER_KIND]: PI_DEFAULT_MODEL, // loom: Pi-first` | U | Upstream's `composer-2.5` line, then Loom's pi line. The map is `Partial<Record<…>>`, so dropping the pi line compiles and silently loses pi's text-generation default | reads |

#### `packages/contracts/src/orchestrationV2.ts` (1 hunk, 21 `loom:` lines)
#48467 renamed the shell stream union to `OrchestrationV2ShellStreamItemBase` and wraps it (@2979, `withCompactShellStreamItemWire`) into `OrchestrationV2ShellStreamItem`. The client's RPC group (`packages/client-runtime/src/rpc/clientGroup.ts`, new) builds its decoder from `…Base.mapMembers`, so Loom's members must be in the base union or the client cannot decode a goal, consult or cache item. All three Loom member lists are plain `Schema.Struct`s (`orchestrationV2.loom.ts` @500, @713, @760) whose kinds the compaction passes through (`default: return undefined`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @2897 | 4/1c | #48467 `export const OrchestrationV2ShellStreamItemBase = Schema.Union([` | `export const OrchestrationV2ShellStreamItem = Schema.Union([` and the three `...Loom…ShellStreamItemMembers` spreads | E | Upstream's opening line (`…Base`), then Loom's three spread lines unchanged. Upstream's wrapped `OrchestrationV2ShellStreamItem` (@2979) stays as upstream wrote it | reads |

The two exhaustive lists upstream added beside this union need Loom's row fields; see "Unmarked files S1 must edit".

#### `packages/contracts/src/project.ts` (1 hunk, 9 `loom:` lines)
#46253 replaced the two 512-character path limits with one `PROJECT_FILE_PATH_MAX_LENGTH = 4096`. Loom's side keeps the base 512 limits (one Loom schema still uses the read limit, @630), Loom's absolute-path limit (4096) and its file-chip lookup count.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @24 | 6/1c | #46253 `const PROJECT_FILE_PATH_MAX_LENGTH = 4096;` | Base `PROJECT_WRITE_…` and `PROJECT_READ_FILE_PATH_MAX_LENGTH = 512`; `// loom:` `PROJECT_READ_ABSOLUTE_FILE_PATH_MAX_LENGTH = 4096`; `// loom:` `PROJECT_LOCATE_FILES_MAX_COUNT = 50` | D, Superseded | Upstream's line, then Loom's `// loom: chat file-chip index lookup; see ProjectLocateFilesInput.` and `PROJECT_LOCATE_FILES_MAX_COUNT = 50`. Drop the two base 512 constants and Loom's absolute-path constant and its comment (superseded: upstream's limit is the same 4096). Then replace `PROJECT_READ_ABSOLUTE_FILE_PATH_MAX_LENGTH` at @583 and @661 and `PROJECT_READ_FILE_PATH_MAX_LENGTH` at @630 with `PROJECT_FILE_PATH_MAX_LENGTH` (all three inside Loom's `loom:`-documented schemas). The chip lookup's per-reference cap rises from 512 to 4096, matching upstream's reads | no |

#### `packages/contracts/src/server.ts` (1 hunk, 11 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @28 | 3/1c | #46798 imports `ModelCapabilityProfiles` | Base model import, then two `// loom: query threads` imports (`DocumentQueryAuthorSource`, `LoomCodeQueryQuestion`; `PlanCommentAnchor`) | U | Upstream's model import line, then Loom's two import lines | no |

Loom's contract additions (the `/handoff` drafter, `/retro`, document and code query threads, @1001 to @1110; `remoteEditorSshHost` @1217; `referenceLinks` @1272) merged silently. Upstream's `CompactServerConfig` (@1288, #48486) is `ServerConfig.mapFields`, so it carries them.

#### `packages/contracts/src/settings.test.ts` (3 hunks, 8 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @4 | 1/1c | #35910 imports `DEFAULT_READ_ALOUD_SETTINGS` | `import { PI_DEFAULT_MODEL } from "./model.ts"; // loom:` (used by Loom's text-generation default case @293) | U | Both lines | no |
| 2 @83 | 80/0o | #49319 | Loom describes: restart continuation on for Loom deploys (and the explicit opt-out), limited-thread auto-resume on (DL-913), quiescence graces (10 min control, no human grace); then upstream base cases: terminal close confirmation, usage price overrides, non-string hidden tag | T | **Keep** the three Loom describes in place (lines 1 to 39 of the side, through the quiescence describe's `});`); **drop** the rest (upstream's deleted cases) | reads |
| 3 @357 | 112/0o | #49319 | Loom describes: `ServerSettings.workstreamModelPresets`, `ServerSettingsPatch.workstreamModelPresets`, `ServerSettings.workstreamModelProfiles`; then upstream's "environment icon" describe | T | **Keep** the three Loom describes; **drop** the "environment icon" describe (upstream's, deleted) | reads |

#### `packages/contracts/src/settings.ts` (1 hunk, 12 `loom:` lines)
#46363 (Grok Build SDK) removed `grok` from the disabled-by-default drivers and hard-disables `grok` instances instead (@1998, @2014).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1975 | 2/1c | #46363 list without `grok` | `// loom: Pi-first …` comment and the base list without `pi` | D | Loom's comment line, then `["cursor", "fx", "kiro", "muse", "opencode", "antigravity"].map((driver) =>` (upstream's list with `pi` removed). Taking upstream's line makes a configured pi instance without an explicit `enabled` default to off (DL-84, DL-913) | reads |

#### `packages/shared/src/DrainableWorker.test.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @129 | 91/0o | #49319 | Loom's bounded intake cases ("with a capacity, enqueue suspends while full …", "stays unbounded without a capacity"; plans/ingestion-backpressure §3.1, the only tests of `options.capacity`, `DrainableWorker.ts` @27) and upstream's "processes each item in its own trace" | T | **Keep** the two Loom cases in place; **drop** the trace case | reads |

#### `packages/shared/src/String.ts` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1 | 15/46c | #47585, #47630, #47835, #48202, #48354 Unicode-safe title cut-off (`trimCutPrefix` and its tables) | `slugify` (goal and plan slugs), imported by five Loom files | U | Loom's 15 lines, `}`, a blank line, then upstream's 46 lines (whose closing `}` is the shared line below the marker) | no |

#### `packages/shared/src/composerContextReferences.ts` (2 hunks, 13 `loom:` lines)
Upstream: #46723 and #48011 send an inline-code example of a context link literally (`isExample`, @512); #49897 labels pasted thread chips with `threadLinkLabelText`. Loom: a thread mention on this server goes to pi inline as a `t3-thread://v1/` link (DL-752, `inlineThread` @500), document comments get one closing note (#645), a thread on a linked machine keeps its envelope (#642, @470).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @18 | 4/1c | #49897 adds `threadLinkLabelText` | Two-line `// loom:` comment, `planCommentAnchor.loom.ts` import, `formatThreadLink` in the `threadLinks` import | U | Loom's comment and `planCommentAnchor` import, then `import { formatThreadLink, replaceThreadLinks, threadLinkCandidates, threadLinkLabelText } from "./threadLinks.ts"; // loom: formatThreadLink (DL-752)` | no |
| 2 @515 | 13/9c | #46723 `isExample(occurrence) ? occurrence.source : …` | Callback that returns `formatThreadLink(…)` for `inlineThread(record)` | D | One block callback: `(occurrence) => {` `if (isExample(occurrence)) return occurrence.source;` then Loom's `const record = …`, `if (inlineThread(record)) return formatThreadLink(…)` and `return formatComposerContextProviderMarker(record?.kind ?? occurrence.kind, …)`. Either side alone compiles (`inlineThread` is still used @548) and silently drops the other's behaviour | reads |

#### `packages/shared/src/composerContextReferences.test.ts` (1 hunk, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @210 | 79/0o | #49319 | Loom's "closes comments on a rendered document with one note, and nothing else with it" (#645, the only test of `DOCUMENT_COMMENTS_NOTE`), between three upstream base cases (terminal lines outside the range, review excerpt whitespace, inverted range) | T | **Keep** the Loom case in place; **drop** the three upstream cases. Add `composerContextProviderTextForDisplay,` and `formatComposerContextReference,` to the `./composerContextReferences.ts` import (@12), each with `// loom`; #49319 removed them with their users. Loom's DL-752 and #642 cases (@386 to @452) merged silently | reads |

#### `packages/shared/src/mcpApp.test.ts` (1 hunk, 1 `loom:` line)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @186 | 42/0o | #49319 | Loom's "accepts Pi's names for the app's own server and tool only" (the only test of `isPiMcpToolName`) and upstream's "keeps an app whose resource URI is longer than a name" | T | **Keep** the Loom case in place inside `describe("mcpAppFromToolItem")`; **drop** the upstream case | reads |

#### `packages/shared/src/model.ts` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @120 | 12/8c | #47083 `withoutFastModeOff` keeps a set `fastMode` last so option order cannot change equality | Base `withoutFastModeOff`, then DL-1720: a pick with no options matches on instance and model alone | D | Upstream's six-line `withoutFastModeOff`, then `const normalizedPick = withoutFastModeOff(pick);`, Loom's `// loom:` comment and three-line `if (!normalizedPick.options?.length) {…}`, then `return modelSelectionsEqual(normalizedPick, withoutFastModeOff(thread));` | reads |

#### `packages/shared/src/projectSettings.test.ts` (2 hunks, 3 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @37 | 26/0o | #49319 | Loom's "resolves the restart-continuation default unchanged" and upstream's "ignores an override left undefined by a forward-compatible decode" | T | **Keep** the Loom case; **drop** the upstream case | reads |
| 2 @182 | 22/0o | #49319 | Upstream's "falls back to a configured instance when every built-in one is off", with Loom's one fixture line disabling `pi` | T | **Drop** all 22 lines (upstream behaviour) | no |

#### `packages/shared/src/serverSettings.test.ts` (1 hunk, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @10 | 2/0o | #49319 dropped `UsageLimitSourceId` with its users | Base `UsageLimitSourceId,` and `type ModelPreferences, // loom: see \`legacy\`` | T | Keep `type ModelPreferences, // loom: see \`legacy\`` (used @619, @627); drop `UsageLimitSourceId,` (no user left) | no |

#### `packages/shared/src/toolOutput.ts` (1 hunk, 5 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @345 | 3/2c | #49874 reads `item.toolName` once into `toolName` (narrowed to `string` by the guard above) | Pi's MCP tool names also match (`isPiMcpToolName`) | E | `(toolName === \`${app.server}.${app.tool}\` \|\|` / `toolName === claudeMcpToolName(app.server, app.tool) \|\|` / `isPiMcpToolName(toolName, app.server, app.tool)) // loom: Pi`. The `!= null` check goes (the guard covers it). Taking upstream's side stops MCP Apps rendering in pi threads | reads |

### Silently merged files in this zone Gate 2 should read
- `packages/contracts/src/orchestrationV2ShellWire.ts` (new, #48467): unknown keys pass through compaction (`{ ...row }`), but its type-level policy is exhaustive over the thread row; see the edit below.
- `packages/client-runtime/src/rpc/clientGroup.ts` (new, #46799): the client's RPC group now decodes the shell stream from `OrchestrationV2ShellStreamItemBase`; Loom items decode only if the orchestrationV2 hunk is resolved as above.
- `packages/client-runtime/src/rpc/client.ts`: `subscribeDynamicWithInput` is unchanged in contract (fresh input per attempt), which Loom's deploy fold (`state/loom/deploy.ts`, #640) keys on. Upstream's new interrupt-only parking (@503) and `includeOpeningSession` do not change it; the deploy subscription does not opt into the opening session.
- `packages/contracts/src/settings.ts`: #48486's sparse settings gate on `SERVER_SETTINGS_DEFAULTS_DIGEST`, a digest of `DEFAULT_SERVER_SETTINGS`, which includes Loom's defaults. Same build on both ends matches; any mismatch falls back to full settings. Loom's defaults intact: `autoResumeLimitedThreads` @1567, pi text generation @1650, pi default instance @1986, `...LoomModelPreferenceFields` @405.
- `packages/shared/src/keybindings.ts`: #48486's overrides-only keybindings gate on `KEYBINDINGS_DEFAULTS_DIGEST` over `DEFAULT_KEYBINDINGS`, which holds Loom's tab and toast bindings (@81, @156). Same reasoning.
- `packages/client-runtime/src/connection/presentation.ts`: Loom's `needsSignIn` (@27, @95, @139) intact; `msg("Sign in required.")` is the plain-string form upstream still uses beside it under GT v12.
- `packages/client-runtime/src/state/orchestrationV2Projection.ts`: Loom's early return for Loom domain events (@331) sits before upstream's new wire-only text-delta handling (#48441). Intact.

### Unmarked files S1 must edit
- `packages/contracts/src/orchestrationV2.ts`, `OrchestrationV2ThreadShellPatch` (new, #48467, @2703 to @2780): add before `deletedAt` (or at the end, before the closing `}`):
  `openQuestions: Schema.optionalKey(Schema.Array(LoomOpenQuestionSummary)), // loom: non-blocking questions` and
  `workstream: OrchestrationV2ThreadShell.fields.workstream, // loom: sidecar record`.
  The `satisfies Record<Exclude<keyof …fields, "id">, unknown>` at @2780 fails typecheck until both are there. Do **not** satisfy it by excluding them: the server's `diffThreadShell` (`ShellStream.ts` @937) puts every changed key into the patch, and the patch schema strips keys it does not name, so Loom's fields would stop updating live.
- `packages/contracts/src/orchestrationV2ShellWire.ts`, `THREAD_SHELL_WIRE_POLICY` (@55 to @126): add `openQuestions: "empty-array", // loom` and `workstream: "keep", // loom`. Typecheck fails until both are there (`satisfies ShellWirePolicy<ThreadShellEncoded, …>`). `"empty-array"` saves the `[]` on every row; the client restores it (`expandByDefaults`).
- `packages/client-runtime/src/state/loom/threadSearch.ts`: give the project chip its own scope field. In `ThreadSearchFilterScopeFields` (@104) add `projectIds: Schema.optionalKey(Schema.Array(ProjectId)),` with a comment that it is the project chip, sent to every environment and overriding the surface's picker (`projectIdsByEnvironment`); in `threadSearchFilterInput` (@111) add `"projectIds"` to the `Pick` and `...(scope.projectIds === undefined ? {} : { projectIds: scope.projectIds }),` to the returned object. `ProjectId` is already imported. Callers need no change: the web palette (`...filters`) and the phone (`useFilteredThreadSearch.loom.ts` @47) already put the chip in `projectIds`.
- `packages/contracts/src/project.ts` @583, @630, @661: the constant renames in the project.ts row.
- `packages/shared/src/composerContextReferences.test.ts` @12: the two imports in its row.

### Left for the integration tracks (S2)
- Typecheck `packages/contracts`, `packages/shared`, `packages/client-runtime` and their dependents. Expected breaks this zone causes until the edits above land: the two `satisfies` lists, `project.ts` @630. Name check over Loom-only importers of names upstream un-exported this week found none: `subscribeDynamic` (only user, upstream's `terminal.ts`, moved to `subscribeDynamicWithInput`), `APPROVAL_TEXT_LIMIT` and `needsUsageAccessLimits` (their only importers were upstream's deleted test and upstream's rewritten Grok driver). `MISSING_FILE_ACCESS_MESSAGE` is the exception: upstream deleted it and Loom's phone `WorkspaceFilePreviewError.tsx` imports it (B.10, conflicted; §7.3).
- Tests: `packages/client-runtime/src/connection/presentation.test.ts`, `src/state/commandPermissions.test.ts`, `src/state/threadSearch.test.ts`, `src/state/loom/threadSearch.test.ts`, `src/state/loom/deploy.test.ts`; `packages/contracts/src/settings.test.ts`, `settings.loom.test.ts`, `composerContext.test.ts`; `packages/shared/src/DrainableWorker.test.ts`, `composerContextReferences.test.ts`, `mcpApp.test.ts`, `projectSettings.test.ts`, `serverSettings.test.ts`.
- Worth one new case (the project chip has now broken silently in two pulls): in `packages/client-runtime/src/state/loom/threadSearch.test.ts`, `threadSearchFilterInput({ projectIds: [p] })` returns `{ projectIds: [p] }`.
- Live check (S4, web and phone): the sidebar shows goals and Loom's rollup after a reload and after a reconnect (shell `loom` flag); a `loom-ask` question appears on its row without a reload (patch carries `openQuestions`); the palette's project chip narrows message hits; a deploy's restart warning clears when Loom returns (#640).
