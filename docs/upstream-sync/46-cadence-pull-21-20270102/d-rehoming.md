## Appendix D: where a Loom hunk or import moves this pull

For a coder who has read nothing else. Three things break Loom code that no conflict marker points at: two rewrites upstream made across its whole tree (D.1), ten Loom files that call something upstream changed or removed (D.2), and code that moved out from under a Loom line (D.5). Everything here was read and scripted; **nothing was type-checked, tested or run in the app**.

Owners are the sessions of [`README.md`](README.md) §9: the **packages lane** (B.9, B.10), **core lane** (B.3's source), **chat lane** (B.6, B.7), **server lane** (B.4, B.5, B.3's tests), **sidebar lane** (B.8) and the **S1 lead**. S2a and S2b are the server and client integration tracks. A Loom-only file is one that exists only in Loom, so it is in no conflict. `$T` is the trial merge, `$U` is `acf6a7af00`.

### D.1 The two import rewriters (S1 lead, at the close)

| | `tools/contractsbarrel.mjs` | `tools/effectbarrels.mjs` |
| --- | --- | --- |
| Why | #64051 deleted the package root of `@t3tools/contracts`; lint refuses it (`no-restricted-imports`) | #64050 turned on `effecttsgo/prefer-namespace-import` |
| Rewrites | `import { ThreadId } from "@t3tools/contracts"` to `… from "@t3tools/contracts/baseSchemas"`: one import per module that declares a name, merged into an import of that module the file already has | `import { Atom } from "effect/reactivity"` to `import * as Atom from "effect/reactivity/Atom"`; also a name taken out of a module, `import type { SqlError } from "effect/sql/SqlError"`, with its uses becoming `SqlError.SqlError` |
| Files on the trial | 512: 507 Loom-only, 4 upstream files with a Loom import, and `ProviderInstanceCard.tsx`, which the merge deletes. **Expect 511**, plus any conflicted file a lane left on the root | 74, plus any of the six below still on the old form |
| Skipped there for conflict markers | 39 | 6 |
| Cannot rewrite | 0 | 0 |

**The Effect rule is wider than "sub-barrels".** `tsconfig.effect.json` lists two packages, `effect` and `@effect/platform-node`, and the rule reports any named import of theirs, not only those from a barrel. (It lets through a name that belongs to a third package, which is why `WebSocket` stays below.) Three Loom files take a name straight out of a module: `ThreadSearch.loom.ts`, `LoomMigrations.test.ts` and `sessionComposerLive.test.ts`. The tool does all three. `@effect/vitest` and `@effect/atom-react` are not listed and keep named imports.

**When.** After every lane has handed back, with `packages/contracts/package.json` resolved by B.1's script (the tool reads its `exports` map) and no conflict marker left under `packages/contracts/src`. The tool stops with the file's name if a contracts module does not parse. Any file a lane resolved but left on a barrel is rewritten too.

```sh
R=docs/upstream-sync/46-cadence-pull-21-20270102
node $R/tools/contractsbarrel.mjs .            # report only; must say `cannot 0 | conflicted 0`
node $R/tools/contractsbarrel.mjs . --write
node $R/tools/effectbarrels.mjs .              # the same
node $R/tools/effectbarrels.mjs . --write
```

Each takes under three seconds and under 300 MB, so neither needs `heavy.sh`. They need no install: the parser comes from this worktree's `node_modules`, else from `~/loom-releases/current` (`OXC_ROOT` overrides). They share `tools/codemod-lib.mjs`. Exit code 1 means a file is left for a person.

**Proofs, in this order.** Expected output beside each; the first four are the proof, since the package still has a root export (for the Slack bridge, DL-4536) and a type check would not notice a missed import.

```sh
node $R/tools/contractsbarrel.mjs . | tail -1
#   contractsbarrel --dry-run: would rewrite 0 | cannot 0 | conflicted 0 | notes 0
node $R/tools/effectbarrels.mjs . | tail -1
#   effectbarrels --dry-run: would rewrite 0 | cannot 0 | conflicted 0 | notes 1
#   (the note is upstream's own `WebSocket` import, apps/server/src/ws.test.ts l.2)
git grep -nE "(from|import\(|mock\(|require\() ?[\"']@t3tools/contracts[\"']" -- apps packages scripts evals infra oxlint-plugin-t3code | wc -l
#   0
git grep -nE '^(import (type )?\{.*)?\} from "(effect|@effect/platform-node)(/|")' -- apps packages scripts evals infra ':!*.graphql.ts' | wc -l
#   2: apps/server/src/ws.test.ts l.2, and a line inside a string in the same file
grep -c 'SqlError.SqlError' apps/server/src/orchestration-v2/ThreadSearch.loom.ts
#   1
```

**Formatting.** The output is already in oxfmt's shape: 525 of the 526 rewritten trial files pass `oxfmt --check`. The exception is `apps/server/src/persistence/LoomMigrations.test.ts` l.21, which grows past 100 columns. Write it by hand:

```ts
type MigrationBody = Effect.Effect<
  void,
  SqlError.SqlError | Schema.SchemaError,
  SqlClient.SqlClient
>;
```

**What they leave, and who fixes it.** None of these occurs in a marker-free file today; each would be printed with its file and line, and the file left as it was. The S1 lead fixes them by hand.

- Contracts: `import * as X`, `export *`, `vi.mock(…)`, a bare `import()` or `typeof import()` of the whole root, one `import()` whose names live in two modules, a comment between the braces, a name no module exports or two modules declare.
- Effect: a name that is also declared elsewhere in the file, or a file where the namespace's own name is taken.
- By design and not reported: `const { Atom } = await import("effect/reactivity")`. Upstream keeps over a hundred of its own; the rule reads import declarations only. `*.graphql.ts` files (generated, not linted), plain JavaScript, `apps/marketing` and `apps/docs` are skipped.

A trailing `// loom:` comment travels with its names, so the three marked imports in upstream files stay marked.

### D.2 Loom code that breaks for another reason (closed list)

Nine Loom-only files and one upstream file with a Loom line, each edited by its lane **before** the rewriters run. "Breaks" says what happens if the edit is missed. **Four rows are listed only here**; the other six are the same edits as a zone file's, so apply each once.

| File | Owner | Listed | Upstream | Breaks | Edit | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `apps/server/src/loom/link/LoomLinkClient.ts` l.47 to 74 | server lane | **only here** | #66078 | **The server does not start**: the file reads `PeerMcpClient.transportFailure.sessionNotStarted` as it loads, and the object is gone | D.2a | **reads** |
| `apps/server/src/loom/orchestration/liveness/WorkstreamLivenessSweep.ts` l.24 | core lane | **only here** | #67294 | does not build: the server file no longer exports the name | `import { isNativeMaintenanceCommand } from "@t3tools/contracts/orchestrationV2";` The function is the same | no |
| `apps/web/src/loom/openQuestions/OpenQuestionsRail.tsx` l.367 | chat lane | **only here** | #61782 | type error only | `<CheckboxMark checked={selected} />`. Upstream deleted the `variant` and gave every checkbox the stronger border `contrast` used to add, so nothing changes on screen | no |
| `apps/web/src/loom/threadMention.ts` l.49 | chat lane | **only here** | #67639 | type error only | after the `description` property add `matchedByTypo: false,`. The `!` menu matches titles exactly | no |
| `apps/web/src/loom/review/FileChangeView.tsx` l.39, l.417 to 452 | chat lane | the same edit as B.7 edit 3; apply once | #62524 | **Typing in the whole-file change view throws** at the first pause, since the text it replaces is now a required argument; with only that added, a save can report success and write nothing | B.7. See the note under D.2a | **reads** |
| `apps/web/src/loom/pendingUserInputLoom.tsx` l.7, l.16 | chat lane | the same edit as B.6 U15; apply once | #62881 | does not build: `formatElapsedDurationLabel` is gone | B.6 | no |
| `apps/server/src/mcpApps/McpAppWake.loom.ts` l.68 | core lane | the same edit as B.3 U18; apply once | #64133 | type error: opening a session needs a scope | B.3 | no |
| `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` l.1 | sidebar lane | the same edit as B.8 AS-1; apply once | #64068 | **Settings and the command palette throw**: Loom's line calls `useAtomValue` and upstream removed its import. Upstream's file, merged with no marker | above the first import: `import { useAtomValue } from "@effect/atom-react"; // loom: deploy row` | no |
| `apps/mobile/src/features/threads/useFilteredThreadSearch.loom.ts` l.20 | packages lane | the same edit as B.10 E7; apply once | #64466 | does not build: module moved | `import { requestThreadMessageJump } from "@t3tools/client-runtime/thread-message-jump";` Same function, same arguments. Do not bring the old file back: it builds, and the phone then never jumps | **reads** |
| `apps/mobile/src/features/workstream/dispatchJump.loom.ts` l.10 | packages lane | the same edit as B.10 E7; apply once | #64466 | the same | the same line | **reads** |

Checked against the zones' scratch resolutions, laid over the trial: the four "only here" files are the only ones of the ten still broken there.

**Loom-only files that change because of how a conflict was resolved** are in the zone files alone: `chatPathScan.ts` (B.6 U5) and `verifiedFileChips.tsx` (B.6 U6); `ThreadTabsStrip.tsx` (B.8 TS-1) and `SubThreadSearchResultRow.tsx` (B.8 SB-3); `threadList.loom.test.ts` (B.10 E4); `provenance.loom.ts` (B.4 U2); `foreignHomeGuard.loom.test.ts` (B.5 edit 18).

#### D.2a `LoomLinkClient.ts`: what failed on the link (DL-4572)

This file turns upstream's failures on the link between two machines into the sentence an agent reads. Upstream used to report a lost connection only as text, so Loom matched the text. It now raises `PeerTransportFailure`, which covers exactly the four cases Loom had matched: no address answered, no session started, the reply was lost, a 5xx from the address. Loom asks for the class and drops its three patterns. The three wordings that are still only text ("no longer accepts this link", "turned off", "Tool … not found") are unchanged upstream and stay.

```diff
--- a/apps/server/src/loom/link/LoomLinkClient.ts
+++ b/apps/server/src/loom/link/LoomLinkClient.ts
@@ -45,19 +45,11 @@
 };
 
 /**
- * Upstream's wording for each failure, as `PeerMcpClient` and `PeerLinks.resolve` report it only as
- * a code and a sentence. `crossing.test.ts` pins each one, so a rewording fails CI.
+ * Upstream's wording for the failures `PeerMcpClient` reports only as a code and a sentence.
+ * `crossing.test.ts` pins each one, so a rewording fails CI.
  */
-const UPSTREAM_TRANSPORT_LOST = new Set([
-  PeerMcpClient.transportFailure.sessionNotStarted.message,
-  PeerMcpClient.transportFailure.replyLost.message,
-]);
 const UPSTREAM_NO_LONGER_ACCEPTS = "The linked environment no longer accepts this link.";
 const UPSTREAM_OFF_THERE = "The linked environment has linked environments turned off";
-const UPSTREAM_UNREACHABLE = / did not answer at /;
-// A 5xx from the address: a machine shutting down, a tunnel timing out, or a relay whose machine is away.
-const UPSTREAM_GATEWAY =
-  /^The linked environment's address answered HTTP 5\d\d instead of T3 Code\./;
 
 /**
  * What the agent reads for an upstream failure calling `tool` on `machine`. Any other failure, such
@@ -66,11 +58,10 @@
 export const describeLinkFailure = (
   machine: string,
   tool: string,
-  failure: Pick<OrchestratorMcpFailure, "code" | "message">,
+  failure: OrchestratorMcpFailure,
 ): string =>
-  UPSTREAM_TRANSPORT_LOST.has(failure.message) ||
-  UPSTREAM_UNREACHABLE.test(failure.message) ||
-  UPSTREAM_GATEWAY.test(failure.message)
+  // Silent, no session, no reply, or a 5xx from its address (shutting down, or a tunnel or relay alone).
+  PeerMcpClient.isPeerTransportFailure(failure)
     ? linkFailure.didNotAnswer(machine, tool)
     : failure.message.startsWith(UPSTREAM_NO_LONGER_ACCEPTS)
       ? linkFailure.noLongerAccepts(machine)
```

`PeerMcpClient.call` ends in `Effect.catchTags`, which builds that class for all four, so the instance reaches Loom's `mapError` intact. `apps/server/src/loom/link/crossing.test.ts` needs **no edit** beyond the rewriter's: it passes real failures, not hand-made ones, and covers a silent machine, a lost handshake, a lost reply and the 5xx cases. It is the first test S2a runs.

**Note on `FileChangeView.tsx`.** B.7's edit 3 (DL-4681) publishes the first keystroke at once. That re-renders the view in the middle of a keystroke, which would reset the editor if React drew the new text before the state that says it was typed. Checked in the editor library: it calls `onChange` inside the browser's own input event, so React draws both together.

#### Proofs for D.2

Save as `.artifacts/pull21-s1/rehoming.sh` and run from the worktree root, before or after the rewriters. Seven `ok`; on the unedited trial all seven fail. The deploy-row and phone lines repeat B.8's and B.10's own proofs. `McpAppWake.loom.ts`, `pendingUserInputLoom.tsx` and `FileChangeView.tsx` have theirs in their zone files.

```sh
p() { v=$(eval "$3" 2>&1); [ "$v" = "$1" ] && echo "ok   $2" || echo "FAIL $2: want $1, got $v"; }
W=apps/web/src; S=apps/server/src; M=apps/mobile/src/features
p 1 'link: transport losses by class'      "grep -c 'PeerMcpClient.isPeerTransportFailure(failure)' $S/loom/link/LoomLinkClient.ts"
p 0 'link: no read of the removed object'  "grep -c 'transportFailure\\.\\|UPSTREAM_GATEWAY\\|UPSTREAM_UNREACHABLE' $S/loom/link/LoomLinkClient.ts"
p 1 'questions: checkbox mark'             "grep -c '<CheckboxMark checked={selected} />' $W/loom/openQuestions/OpenQuestionsRail.tsx"
p 1 'thread menu: item field'              "grep -c 'matchedByTypo: false' $W/loom/threadMention.ts"
p 1 'deploy row: useAtomValue imported'    "grep -c 'import { useAtomValue } from \"@effect/atom-react\"' $W/components/settings/useAvailableSettingsSearchItems.ts"
p 2 'phone: message jump'                  "cat $M/threads/useFilteredThreadSearch.loom.ts $M/workstream/dispatchJump.loom.ts | grep -c 'client-runtime/thread-message-jump'"
p 0 'stall sweep: old home'                "grep -c 'CommandPolicy' $S/loom/orchestration/liveness/WorkstreamLivenessSweep.ts"
```

#### How far the search went

The 894 Loom-only files import **412** upstream modules that upstream changed this week, 283 of them from production code. Reading only the fifty most-changed would have missed `checkbox.tsx` (32 changed lines) and `composerThreadItems.ts` (31), so a script compared **every imported name's declaration** at the base and at `$U` in all 412 instead. For production code that is 597 imported names:

| The declaration | Names | Read |
| --- | ---: | --- |
| is identical | 412 | no |
| exists only in Loom's copy of the file | 56 | no: the import scan shows each still resolves, or it is in D.3 |
| is gone, or its module is | 4 | yes: D.2 |
| has a changed signature, type or interface | 86 | every one |
| has the same signature and a changed body | 39 | every one |

For thirteen long declarations only the first 60 to 70 changed lines were read (most ran a few lines over; `ProjectionStore.layer` and `EffectOutbox.layer` run to hundreds). For those two the services they require were compared and are unchanged. No member upstream removed from an imported service or type is named in a Loom-only file. No index or trigger that migrations 174 to 192 drop is named in Loom's SQL.

**Not covered:** a changed meaning further down the call chain, under an unchanged declaration; and Loom lines inside upstream files, which are Appendix C's.

**Read and harmless, so nobody looks twice:** `thread.captain` fields and other optional additions to the thread and command types; the event-log id, which is optional; `ProviderRegistry`'s `modelsOnly`, which Loom never passes; the picker's new "Limited" and "Setting up" labels, which Loom's thread tabs show as the sidebar does.

**Left as a follow-up:** `apps/server/src/loom/recovery/loomRecoveryPolicy.ts` l.72 continues a cut turn without passing on upstream's new `unheldQueuedRunIds`. It matters only when a restart cut an automatic `/compact` with a message queued behind it: Loom's early attempt then declines and upstream's own worker continues the turn moments later.

### D.3 The 28 names Loom-only files import from conflicted files

Whether each export survives depends on how its file is resolved. **All 28 are settled: 22 stay exported, 6 go.** "Outside" means the line is outside every marker in the trial.

| File | Names | In the trial | Zone file | State |
| --- | --- | --- | --- | --- |
| `apps/mobile/src/features/threads/threadList.ts` | `buildThreadListItems`, `resolveThreadListRowStatus`, `resolveThreadListStatus` | Loom's side of @323 and @165 | b10 | **`buildThreadListItems` is kept**, as a Loom wrapper (DL-4710). **The two status names go**: only the row used them, and it now reads upstream's behind `rowAttentionOf`. `threadList.loom.test.ts` drops both names and one case in S1 (B.10 E4) |
| `apps/web/src/components/ThreadStatusIndicators.tsx` | `ThreadStatusLabel` | Loom's side of @1212 | b08 | **goes** (DL-4696). Upstream deleted its compact form outside the marker, so keeping the export would compile and show words in the thread tabs. The dot moves into its one user, Loom's `ThreadTabsStrip.tsx` (B.8 TS-1) |
| `apps/web/src/components/chat/FileTagChip.tsx` | `ThreadTagChipContent` | outside, l.13 | b06 | kept |
| `apps/web/src/components/files/projectFilesQueryState.ts` | `useProjectAbsoluteDirectoryQuery`, `useProjectAbsoluteFileQuery` | outside, l.434 and l.411 | b07 | kept, with a proof |
| `apps/web/src/diffPanelStore.ts` | `migrateDiffPanelState` | outside, l.315 | b07 | kept; a Loom test is its only importer outside the file |
| `apps/web/src/keybindings.ts` | `tabJumpIndexFromCommand`, `tabTraversalDirectionFromCommand` | outside, l.481 and l.486 | b08 | kept, with a proof |
| `apps/web/src/reviewCommentContext.ts` | `ImagePinReviewCommentContext`, `LineReviewCommentContext`, `MdxAnchorReviewCommentContext` | outside, l.88 to 90 | b06 | kept |
| `apps/web/src/rightPanelStore.ts` | `snapshotRightPanel` | outside, l.389 | b07 | kept; B.6's code also needs `restoreRightPanel`, `followDocumentToAuthor`, `openFileAbsolute`, which are there too |
| `packages/provider-pi/src/server/mcpExtensionSource.ts` | `T3_LOOM_HIDDEN_TOOLS_ENV` | Loom's side of @17 | b04 | kept, by its row (`mcpExtensionSource` 1: both sides, Loom's first) |
| `packages/shared/src/threadLinks.ts` | `setPageThreadLinkOrigin` | Loom's side of @38, l.126 | b09 | kept, and re-applied on upstream's new parser (DL-4673). `apps/web/src/loom/shareOrigin.ts` calls it |
| `packages/shared/src/usageLimits.ts` | `LoginAlert`, `hubAccountLogin`, `loginAlerts`, `loginAttention`, `loginAttentionText`, `reloginDueDay`, `reloginText`, `unlinkedUsageSources`, `usageSourceAccounts` | outside, l.1089 to 1270 | b09 | kept, with a proof that counts nine |
| `packages/terminal-ghostty/src/links.ts` | `FILE_PATH_PATTERN`, `URL_PATTERN`, `trimClosingDelimiters` | Loom's side of @33, @64, @265 | b09 | **go**: the file is upstream's whole (DL-4553) and B.6's U5 rewrites their only importer. Both must be in the one commit |

The block below checks the 22 that stay, and must print nothing after the resolution. Run on 2 January over the trial with every zone's scratch resolution laid on top (`.artifacts/pull21-measure/resolved/`), it printed nothing. Twenty-one of the 22 are read from resolved files. `T3_LOOM_HIDDEN_TOOLS_ENV` was confirmed afterwards, when B.4's scratch copy was recreated (`.artifacts/pull21-measure/resolved/pi/`): the export is there.

```sh
c() { f=$1; shift; for n; do grep -qE "export .*\b$n\b" $f || echo "MISSING $f $n"; done; }
c apps/mobile/src/features/threads/threadList.ts buildThreadListItems
c apps/web/src/components/chat/FileTagChip.tsx ThreadTagChipContent
c apps/web/src/components/files/projectFilesQueryState.ts useProjectAbsoluteDirectoryQuery useProjectAbsoluteFileQuery
c apps/web/src/keybindings.ts tabJumpIndexFromCommand tabTraversalDirectionFromCommand
c apps/web/src/reviewCommentContext.ts ImagePinReviewCommentContext LineReviewCommentContext MdxAnchorReviewCommentContext
c apps/web/src/rightPanelStore.ts snapshotRightPanel
c apps/web/src/diffPanelStore.ts migrateDiffPanelState
c packages/provider-pi/src/server/mcpExtensionSource.ts T3_LOOM_HIDDEN_TOOLS_ENV
c packages/shared/src/threadLinks.ts setPageThreadLinkOrigin
c packages/shared/src/usageLimits.ts LoginAlert hubAccountLogin loginAlerts loginAttention loginAttentionText reloginDueDay reloginText unlinkedUsageSources usageSourceAccounts
```

### D.4 Files upstream deleted

88 of the files upstream deleted this week were still in Loom. Two conflict: `packages/contracts/src/index.ts` becomes `slackBridge.loom.ts` (B.1), and `apps/web/src/components/settings/ProviderInstanceCard.tsx` is deleted, its Loom lines going to `ProviderInstanceDetail.tsx` (D.5). The merge deleted the other 86 because Loom had not touched them.

**One of the 86 is imported by Loom-only files**: `apps/mobile/src/features/threads/threadMessageJump.ts`, by the two phone files in D.2. Two more, `usage/UsageAccessReads.tsx` and `settings/providerStatus.ts`, are imported only by `ProviderInstanceCard.tsx`, which goes with them.

### D.5 Index: where code under a Loom line went

Gathered from section 2 of each `.artifacts/pull21-measure/findings/*.md`; the edit and its proof are in the zone file. `V/` is `apps/server/src/orchestration-v2/`. `C/` is `apps/web/src/components/`, `M/` is `apps/mobile/src/features/`.

| Loom behaviour | Old home | New home | Upstream | Edit in |
| --- | --- | --- | --- | --- |
| A history event's row exists before the next one is projected | inside the transaction | `V/EventSink.ts` `prepareWrite`, which projects first and commits after | #69647 | b03 U1 |
| Settling reads when you last looked | whole thread record | `SweepThread`, `V/ProjectionStore.ts` | #60811 | b03 U2 |
| Loom's baseline snapshot at the start of a run | every run | skipped when the last run left one: `hasInheritedBaseline`, `V/CheckpointService.ts` | #69638 | b03 U11, U12 |
| A fork of a thread that never ran | all provider threads | `V/Orchestrator.ts`, `V/ProviderTurnStartService.ts` | #63958 | b03 U4, U5 |
| A bad stored message is skipped | `V/ProjectionStore.ts` @9112 | the same file, l.9057 | #70448 | b03 U3 |
| A thread with a workstream row is not a subagent; a child may watch its own PR | `V/ProviderSessionManager.ts` @1073 | same file, l.1037 to 1048, outside the markers | #67294 | b03 U9 |
| Pi gets one author label per message | `V/restartSteerPrompt.ts` @161 | `promptPartText`, same file, two callers | #62428 | b03 U14 |
| A cut steer's notice names no withheld tool | `notifyDroppedSteerSenders` | `notifyUndeliveredMessageSenders`, and `V/NotificationMailbox.ts` l.28 | #70439 | b03 U8 |
| A side chat's hand-off says whom to ask for the rest | `sourceThreadId`, `V/ContextHandoffService.ts` | deleted | #60660 | b03 U16 |
| A second server on one database is refused | `cli/serverCommand.ts` @86 | l.63, above the marker | #66394 | b05 |
| Loom's migrations run when upstream's are current | `Sqlite.ts`, one `if` | two, both in @152 | #61921 | b05 |
| Plans up to 8 MB open | `WorkspaceFileSystem.ts` `readFile` | `readFile`; its old body is now `readTarget` | #62524 | b05, edit 13 |
| A branch change wakes the repository's poller; the branch picker's reload stamp survives a turn | `VcsStatusBroadcaster.ts` | a Loom wrapper at the service's edge, and `polledRefsRevisions` | #63174, #69758 | b05 |
| Looking up a file chip keeps the file index alive | `markSearched`, `WorkspaceEntries.ts` | second argument of `normalizeWorkspaceRoot` | #67884 | b05, edit 15 |
| The terminal process scan runs while someone watches | one list of listeners | a second list, per session, `terminal/Manager.ts` | #65911 | b05 |
| A pi message's cost is added once | before `reportLiveUsage`, pi `adapter.ts` | after it | #63569 | b04 U3 |
| Loom withdraws a limit reading | two arguments | `withUsageLimits` takes the sign-in state third, `managedProvider.ts` | #69051 | b04 U4 |
| Length of handed-off history in pi's prompt | not passed | passed to pi's extension | #67041, #69377 | b04 hunk 13, U1, U2 |
| The `!` menu opens, continues and closes | `composer-logic.ts`, `ChatComposer.tsx` @1681 | `client-runtime` `composerEditor/triggerContinuation.ts`, `isComposerMenuShown` | #64672 | b06 U1, U2 |
| `#123` and paths are links in a rendered Markdown file | `ChatMarkdown`'s flags | nowhere; `files/markdownPieces.ts` parses the file | #65162 | b06 U4 |
| A bare `prices.json` finds its file | two maps in `ChatMarkdown.tsx` | the string `fileLinksKey` | #65893 | b06 U6 |
| Chat path patterns | `terminal-ghostty/src/links.ts` | `extractTerminalLinks` | #62883 | b06 U5 |
| A jump opens the folded turn it lands in | `setExpandedRunIds` | `setRunFolds(expandRunFold)` | #63910 | b06 U9 |
| Why a resync failed | `ThreadNow.tsx` read the store | a prop from `ChatView` | #65749 | b06 |
| A document clicked in a message opens at its author | `useRightPanelStore.openFile` in `ChatMarkdown.tsx` | `openFileLink` from `FileLinkOpenerContext` | #63563 family, see `features.md` §2 | b06 |
| A flag is a phone row's status | `M/threads/threadList.ts`, two wrappers | the row, `M/threads/thread-list-items.tsx` @1683, in front of upstream's status | #62970, #67294 | b10, `thread-list-items.tsx` hunk 1 |
| A flagged thread stays in the phone's inbox | `threadList.ts`, inside the old body | a Loom wrapper in the same file, used by `useThreadList.ts` | #62970 | b10 hunk 3, E2 |
| Archived and sub-thread rows in the phone's search | the same body | the same file, beside the wrapper. `threadListLayout.ts` in client-runtime stays upstream's whole (DL-4710) | #62970 | b10 hunk 3, E1 |
| "Show only selected models": the 13 Loom lines of the provider card | `C/settings/ProviderInstanceCard.tsx`, deleted | `C/settings/ProviderInstanceDetail.tsx` l.205 to 771, upstream's new file | #65586 | b08 PID-1 |
| The same setting's rules for the model list | `C/settings/ProviderModelsSection.tsx` | `packages/client-runtime/src/providerModels.ts`; nothing to re-apply there, Loom's mode is passed in as hidden models | #64320 | b08, `ProviderModelsSection.tsx` rows and PM-1 |
| Archived roots and sub-threads in the sidebar's search | `C/Sidebar.tsx` @4262 | `C/sidebar/SidebarSearchResults.tsx`, new, no marker | #63123 | b08 SB-2 |
| A message match is listed once | two lists from `searchThreadList` | one merged list, which Loom's row function now takes | #62632 | b08 SB-3 |
| The thread tabs show a dot, not a word | the compact `ThreadStatusLabel`, `C/ThreadStatusIndicators.tsx` | Loom's `loom/ThreadTabsStrip.tsx` | #62970 | b08 TS-1 |
| A browser notification carries the question's header | inline in `present` | `presentBrowserNotification`, same file | #64944 | b08, `ThreadNotificationCoordinator.tsx` row |
| Tests do not inherit an agent's commit trailers | `vite.config.ts` @350 | `vite.package.config.ts` l.61 | #68871 | b01 |
| The phone jumps to a message | `./threadMessageJump` | `@t3tools/client-runtime/thread-message-jump` | #64466 | b10 E7 |
| The stall sweep leaves `/compact` alone | `V/CommandPolicy.ts` | `@t3tools/contracts/orchestrationV2` | #67294 | D.2 |
| "For 5 minutes" on a pending question | `timestampFormat.ts` | deleted | #62881 | b06 U15 |
| The link's failures in Loom's words | text in `PeerMcpClient.transportFailure` | the class `PeerTransportFailure` | #66078 | D.2a |
| Typing into a comparison saves | a save wrote whatever it was handed | a save writes only a published draft | #62524 | b07 edit 3 |
| User guide: `!` searches threads | `docs/user/composer.md`, "Context in your message" | "Reference work", same page | #69380 | b02 D3 |
| User guide: what search reads | `docs/user/thread-sidebar.md`, "Find and reference work" | "Find and organize work", same page | #69380 | b02 D4 |
| An expired sign-in says "Sign in required" | `connection/driver.ts` `connect` | the new function `open`, same file, l.747, no marker | #63094 | b09 |
| Links copied from Loom's page read back as thread links | patterns in `threadLinks.ts` | upstream's Markdown reader, four places with no marker | #68792 | b09 edit 1 |
| A goal edit reaches the saved thread list | one place in `environmentShells.ts` | that place and `fillPartialRows`, l.1006 | #70499 | b09 |
| An open question's time survives the saved list | the schema that read the cache | `platform/homeShellRow.ts` l.165, which reads without one | #70499 | b09 |

### D.6 Expected type errors after the merge commit

A floor from reading: with every row of the zone files and D.2 applied and both rewriters run, **no production error is known**. Reading cannot rule one out, so treat an error in a production file that no zone file's "Left for the integration session" names as a missed edit first.

| Package | File | Error | Fix | Owner |
| --- | --- | --- | --- | --- |
| `apps/server` | `orchestration-v2/ProviderSessionManager.loom.test.ts` l.183 | the session manager needs `AgentPullRequestEnds` (#67294) | add `AgentPullRequestEnds.layer` to the merged list, as `ProviderSessionManager.test.ts` l.915 does | S2a |
| `apps/server` | the same file l.244, and `loom/recovery/loomRecoveryPolicy.test.ts` l.113 | possible: `open` needs a scope (#64133) | `Effect.scoped` round the case, if the test runner does not supply one | S2a |
| `apps/web` | `components/files/projectFilesQueryState.mdx.loom.test.ts` l.119 | fifth argument missing; it also throws when run | pass `server.contents`, read before the next line changes it | S2b |
| `apps/web` | `loom/imagePins/ImagePinSend.browser.test.tsx` l.98 | `ChatComposer` has five new required props | `embedded={false}`, `onPromptEdit`, `indirectUploadRoute={null}`, `scriptKeybindings`, `threadOwesWork={() => false}` | S2b |
| `apps/mobile` | | none expected | B.10 E4 fixes `threadList.loom.test.ts` in S1. If one appears, B.10 names the two lines to look at first: the `default` branch of `threadListRowsAreEqual` and `typeof buildSharedThreadListItems` on the wrapper | S2b |
| `packages/client-runtime`, `contracts`, `shared`, `provider-*` | | none expected | | |

**Read again with B.8 and B.10 resolved.** B.10 removes one expected error (the phone test above). B.8 adds none. Every import in the files those two resolve, and every Loom-only import of them, names something that exists once the contracts subpaths are in, and no Loom-only test reads a name whose shape either of them changed. B.8 does leave one test that compiles and **fails when run**: `ProviderSettingsPanel.environment.browser.test.tsx` l.250 looks for a button the new provider list names differently (B.8 gives the line; S2b).

**Tests and test kits by what moved under them.** 117 Loom-only test, test-kit and development files import a name whose declaration changed, from 93 upstream modules. Most changes only add an optional field. The modules behind the most files: `persistence/Sqlite.ts` 17, `contracts/orchestrationV2.ts` 16, `config.ts` 16, `ProjectionStore.ts` 14, `shared/nodeSqliteClient.ts` 13, `GitWorkflowService.ts` 13, `GitVcsDriver.ts` 13, `ThreadLaunchService.ts` 12, `provider-core` `ProviderAdapter.ts` 9, `WorktreeSetupTracker.ts` 6, `ProjectStore.ts` 5. Test doubles of those services are where a further error is likeliest.

### D.7 Closing checklist: files the lead removes, moves and adds

- `git rm`: `packages/contracts/src/index.ts` (done at the opening, B.1 step 7) and `apps/web/src/components/settings/ProviderInstanceCard.tsx`, once B.8's PID-1 has re-homed its lines. Nothing else: the merge already removed the other 86 files (D.4).
- `git mv`: none.
- New files to stage: `packages/contracts/src/slackBridge.loom.ts` (B.1), `apps/web/src/loom/linkFileMarkdown.ts` and `apps/web/src/composer-logic.loom.test.ts` (B.6).
- D.2's four "only here" rows are made, D.2's proofs print seven `ok`, D.3's block prints nothing, then the rewriters (D.1).
