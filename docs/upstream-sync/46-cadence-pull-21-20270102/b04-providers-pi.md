## Appendix B.4: providers, pi and usage (15 files, 39 hunks, 197 `loom:` lines)

Read with section 7 (the rules), section 8 (the rulings) and `04-agent-tools.md` (sections 4.1 to 4.7, the agent-tool side of this zone). Written from a read of both sides of every hunk in the trial merge; "@line" and "l." numbers are lines of the trial file and move as hunks resolve. A row marked "reads" is on Gate 1's list: **14 of the 39 rows**, plus **3 of the 7 unmarked edits** (17 in all). Every one has a scripted proof at the end. Nothing was type-checked or run. Every row and edit below was applied to a scratch copy, kept at `.artifacts/pull21-measure/resolved/pi/tree/` to diff a resolution against. There every file parses, no name is undeclared or imported unused, no marker is left, every Loom line is accounted for, and every proof prints its expected value.

**Owner: S1 server lane** (with B.5 and B.3's tests). It owns every row and every unmarked edit here. `packages/provider-pi/package.json` is the lead's (B.1).

Pi is the only provider Loom runs, so a wrong row here reaches every agent. Five things are not mechanical. **The second and fifth have no conflict marker at all, and the first needs two edits outside one:**

1. **Upstream now tells pi how much of a prompt is handed-off history, and counts from the wrong place once Loom has added to the front of it** (#67041, #69377; DL-4630). Loom puts an author label and panel notes ahead of the message and expands citations inside it, so upstream's number no longer points at the user's own words. The plain union compiles. A skill named in old history can then load, or the skill Carl just named can be skipped. Hunk 13 of `adapter.ts` with edits U1 and U2.
2. **A running turn's cost would count each finished message twice** (#63569; DL-4631). Upstream now reports usage after every finished message, and Loom's line adds the message's cost just before that report, which adds it again. Edit U3.
3. **Upstream's pi prompt text is on the longer side of two hunks.** In `mcpExtension.ts` @941 Loom's side is empty on purpose (DL-905, DL-4012).
4. **Upstream's model probe feeds a new check, and Loom removed that probe** (#68895; DL-4633). Loom's side stays; the new callback goes; the shared record of refused models stays.
5. **`withUsageLimits` gained a third argument, and a Loom-only call with two is outside the markers** (`managedProvider.ts` l.570, edit U4). Unedited, retracting a stale reading also wipes the provider's sign-in state.

### Paths in this zone

- `packages/provider-pi/src/server/adapter.ts` · 15 hunks · 2/7@5 2/1@187 2/4@377 1/1@473 6/9@507 1/3@1720 1/2@3297 8/8@3327 2/5@3579 1/1@3594 1/1@3614 10/8@4752 1/3@4878 6/3@4985 27/25@6248
- `packages/provider-pi/src/server/driver.ts` · 3 hunks · 2/1@121 1/2@157 11/12@174
- `packages/provider-pi/src/server/mcpExtension.ts` · 2 hunks · 5/3@730 0/20@941
- `packages/provider-pi/src/server/mcpExtensionSource.ts` · 2 hunks · 2/2@17 1/6@110
- `packages/provider-pi/src/server/mcpInjection.ts` · 1 hunk · 2/4@6
- `packages/provider-pi/src/server/status.ts` · 4 hunks · 8/3@2 10/27@229 1/1@473 1/1@621
- `packages/provider-pi/src/server/status.test.ts` (test) · 1 hunk · 13/19@331
- `packages/provider-pi/src/settings.ts` · 1 hunk · 4/2@16
- `packages/provider-core/src/server/managedProvider.ts` · 1 hunk · 19/4@451
- `apps/server/src/provider/builtInDrivers.ts` · 2 hunks · 8/12@1 3/26@30
- `apps/server/src/provider/agentContextBudget.json` · 1 hunk · 3/3@2
- `apps/server/src/provider/ProviderOrchestrationAdapterInfrastructure.test.ts` (test) · 1 hunk · 0/2@3
- `apps/server/src/usage/UsageLimitSources.ts` · 2 hunks · 3/1@1 9/0@13
- `apps/server/src/usage/UsageLimitSources.test.ts` (test) · 1 hunk · 3/2@21
- `apps/server/src/usage/cliproxyApi.ts` · 2 hunks · 1/5@17 80/24@720

### Per-hunk doctrine

#### `packages/provider-pi/src/server/adapter.ts` (15 hunks)

Nineteen upstream commits touched the file. Behind the hunks: #62698 (a memory kill of one tool no longer stops the agent's process scope), #69377 and #67041 (skill names in code and in handed-off history), #68895 (models only an extension can load), #69781 (edits stopped before approval), #66786 (the state of a steer, a message sent into a running turn), #67499 (why pi exited), #66724 (grouped slash commands such as `/git/hello`). Merged silently and relevant: #63569 (edit U3), #67505 and #70732 (held text is shown before the tool call it introduces), #62136 (a running node is published once), #68930 (each session's processes carry `T3CODE_LISTENER_OWNER`), #64003 (new threads wait for slow extensions).

Loom's delta, and where it sits now. **In the hunks:** citation expansion (1), the hooks option (2, 5), Loom's own map of open tool calls (3), panel notes (4, 8, 13, 14), the "waiting for an earlier call" mark (6), the steer stash (7), one exit text (9 to 11), author labels (12), passive extensions (15). **Outside them, merged intact:** the stall heartbeat (`toolCallWriting`), the launch fields of Loom's composed session (`input.loom`), background jobs (`loomJobs`), Claude's progress updates, refused compacts, quota classification, the prompt-cache signal and cost. Loom's per-thread idle release is not in this file: it is `sessionComposerLive.ts` and `ProviderSessionManager.ts` (B.3). All 119 `loom`-bearing lines of `origin/main` are in the trial: 100 outside the markers, 19 inside.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @5 | 2/7c | #62698, #69377: four names from `AgentScope`, and `markdownCodeRanges` | the citation-expansion import | U | Upstream's six-line `AgentScope` import, then Loom's `expandAssistantCitationsForProvider` line, then upstream's `markdownCodeRanges` line. Drop Loom's one-line `AgentScope` import | no |
| 2 @187 | 2/1c | #68895 `extensionFreeModels?` | `loom?: LoomPiAdapterHooksShape` and its comment | U | Both, Loom's two lines first | no |
| 3 @377 | 2/4c | #69781 `stoppedAwaitingApproval?`, `nestedToolCalls?` | `openTools`: calls pi started and never ended, so a call that dies with pi is closed | U | Both, Loom's two lines first | no |
| 4 @473 | 1/1c | #67041 `inlineContextLength?` | `loomAcceptNotes?` (panel notes count as sent once pi takes the prompt) | U | Both, Loom's line first | no |
| 5 @507 | 6/9c | #68895 `extensionFreeModels`, `needsExtensions` | `loomHooks`, `loomMcpAppNotes`, and the warning for a boot without Loom's hooks | U | Loom's six lines, then a line `    );`, then upstream's nine lines. The `    );` already below the marker closes upstream's block. Without the added line it does not parse | no |
| 6 @1720 | 1/3c | #69781 marks an edit stopped before approval as never run | `heldForEarlierCall`: the row of a call waiting for an earlier one of its message (#745) | U | Both, Loom's line first. Different fields | **reads** |
| 7 @3297 | 1/2c | #66786: a steer pi refused during a compaction shows as pending | `writeLoomSteerStash`: a steer held through a compaction survives a restart (DL-1903) | U | Loom's line, then upstream's two | **reads** |
| 8 @3327 | 8/8c | #66786: a steer pi took at once is reported `completed`, not only a queued one `pending` | `pendingPrompt?.loomAcceptNotes?.(); // loom`; the other seven lines are base text | D | Loom's **first line only**, then upstream's eight. Loom's whole side compiles and leaves such a steer pending for good | **reads** |
| 9 @3579 | 2/5c | #67499 `exitMessage`: a safe hint when pi's error output shows a known cause | `exitedMessage`, one text for both uses so the session error matches the turn failure | Superseded (DL-4632) | Upstream's five lines. It uses one `exitMessage` for both uses, which is all Loom's comment asked for. No Loom code compares the sentence | no |
| 10 @3594 | 1/1c | #67499 | `exitedMessage` | Superseded | Upstream's line | no |
| 11 @3614 | 1/1c | #67499 | `exitedMessage` | Superseded | Upstream's line | no |
| 12 @4752 | 10/8c | #66724: a grouped command held behind pending context goes out alone | `labelledForModel(…)`: the author label on every turn | D | Upstream's eight lines, with the last four (`: yield* resolvePromptPayload(` to `);`) replaced by `                  : yield* resolvePromptPayload(labelled, turnInput.message.attachments); // loom: author label`. `labelled` comes from edit U1. The `bareCommand.text` branch takes **no** label: pi expands a command only when the text starts with it (DL-4638) | **reads** |
| 13 @4878 | 1/3c | #67041 passes the history length on | `loomAcceptNotes: notes.accept,` | D (DL-4630) | The block **"Hunk 13"** below. Upstream's three lines beside Loom's compile and are wrong | **reads** |
| 14 @4985 | 6/3c | #66786: a steer sent during a compaction shows as pending at once | `notes`: panel notes ahead of a steer | U | Both, Loom's six lines first | no |
| 15 @6248 | 27/25c | #68895 splits `createPiAdapter` out of the driver object and passes `extensionFreeModels` | `PI_PASSIVE_EXTENSIONS: "1"`: extensions that start runs stay passive; the rest is base text | D | Upstream's side, with its `environment: yield* mergeProviderInstanceEnvironment(input.environment, hostEnvironment),` line replaced by the block **"Hunk 15"** below | **reads** |

**Hunk 13.** Write:

```ts
                    loomAcceptNotes: notes.accept,
                    ...(runsBareCommand || turnInput.inlineContextLength === undefined
                      ? {}
                      : {
                          // loom: the label and panel notes go ahead of the handed-off history (DL-4630)
                          inlineContextLength:
                            notes.message.length -
                            payload.message.length +
                            labelledContextLength(
                              labelled,
                              turnInput.message.text,
                              turnInput.inlineContextLength,
                            ),
                        }),
```

**Hunk 15.** In place of upstream's `environment:` line:

```ts
      environment: {
        // loom: run-starting extensions stay passive under T3 (docs/operations/pi-extensions-audit.md); the instance env may override
        PI_PASSIVE_EXTENSIONS: "1",
        ...(yield* mergeProviderInstanceEnvironment(input.environment, hostEnvironment)),
      },
```

**Why hunk 13 matters.** Upstream's server joins history and the user's words into one text and passes the length of the history. The adapter sends `/t3-inline-context <length> …` first, and pi's extension looks for `$skill` names only after that point. By then Loom's text has grown at the front. Checked in plain Node with Loom's real label and citation functions: with the correction, all four cases below start exactly at the user's first word.

| Prompt | Where upstream's number points |
| --- | --- |
| root thread, no label | correct |
| child thread, with its label | into the last characters of the history, which are then read as the user's |
| a quoted reply in the history | past the user's words, so a skill named there does not load |
| quoted replies and panel notes | wherever the two errors leave it |

`/t3-inline-context` itself is safe beside Loom's hooks, which answers the check `04-agent-tools.md` asks for. It is sent straight to pi, not through the held-prompt list, and its reply matches no waiting prompt, so it neither counts as a user message nor marks notes as sent. Pi 1.11.0 runs an extension command before any `input` handler, so Loom's background-job and cache-warming handlers never see it.

#### `packages/provider-pi/src/server/driver.ts` (3 hunks)

#68895 (one record per instance of models a copy of pi cannot load) and #63625 (a path starting with `~/` is expanded). Loom's delta: pi runs from Loom's bundled, patched copy, and Loom's prompt templates reach the slash menu.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @121 | 2/1c | #63625 `expandHomePath(config.binaryPath, yield* HostProcess.HomeDirectory)` | `resolveLoomPiBinaryPath(config.binaryPath)`: the default `pi` means the bundled copy (DL-4015) | D (DL-4634) | Loom's comment line, then `      binaryPath: resolveLoomPiBinaryPath(`, `        expandHomePath(config.binaryPath, yield* HostProcess.HomeDirectory),`, `      ),`. `expandHomePath("pi")` is `pi`, so the default still means the bundled copy. Upstream's side compiles and every thread runs whatever `pi` is on `PATH` | **reads** |
| 2 @157 | 1/2c | #68895 passes `effectiveConfig` itself, and `extensionFreeModels` | `config: effectiveConfig, // loom: …` | Superseded (the `config` line) | Upstream's two lines. `effectiveConfig` carries Loom's path from hunk 1 | no |
| 3 @174 | 11/12c | #68895: the status check resets the record through a callback | `promptTemplates` for the slash-menu discovery | D (DL-4633) | Loom's side whole. Drop upstream's `(listed) => Ref.set(…)` argument: Loom runs no such probe (`status.ts` hunk 2). Keep the `extensionFreeModels` `Ref.make` above the hunk (l.139): the adapter still records refused models in it | **reads** |

**What this leaves.** `listed` stays undefined, which the adapter reads as "not known", so nothing is refused in advance. A copy pi answers with "Model not found" is remembered for every session until the server restarts. This only concerns background compaction, which is off by default.

#### `packages/provider-pi/src/server/mcpExtension.ts` (2 hunks) and `mcpExtensionSource.ts` (2 hunks)

#67294 (captains) is behind all but the first `mcpExtensionSource.ts` hunk, which is #67041. All 28 `loom`-bearing lines of `origin/main`'s `mcpExtension.ts` are in the trial (24 outside the markers, 4 in @730), and all 4 of `mcpExtensionSource.ts` (1 and 3). Last week's nine ported edits are therefore intact: the `node:http` transport, `_meta` prose, hidden tools, call ordering and the empty prompt hook. At l.773 the hidden check is still first, ahead of `isDeferred`. The `INLINE_CONTEXT_COMMAND` registration merged silently and stays (DL-4523).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `mcpExtension` 1 @730 | 5/3c | #67294: a captain's tools load up front | `loomHiddenTools`, from `T3_LOOM_HIDDEN_TOOLS`; its first line is base text | U | Upstream's three lines, then Loom's last four (from `// loom: the upstream tools this thread's role withholds`). **Drop** Loom's first line, `let deferOptionalTools = supportsExposure;`: upstream's replaces it, and two do not parse | no |
| `mcpExtension` 2 @941 | 0/20B | #67294 adds a captain exit above the prompt text | empty on purpose: no orchestration, pull-request or browser text in pi's prompt, and no returned prompt (DL-905, DL-4012) | Loom | Nothing between the markers. The hook stays `(_event, ctx) => { reconcileDiscovery(ctx); }`. The captain exit guards text Loom does not add | **reads** |
| `mcpExtensionSource` 1 @17 | 2/2c | #67041 `PI_T3_INLINE_CONTEXT_COMMAND` | `T3_LOOM_HIDDEN_TOOLS_ENV` | U | Both, Loom's two lines first | no |
| `mcpExtensionSource` 2 @110 | 1/6c | #67294 `CAPTAIN_ENV`; the other five lines are base text Loom removed | `LOOM_HIDDEN_TOOLS_ENV` | U | Two lines: `  CAPTAIN_ENV: T3_CAPTAIN_ENV,` and Loom's. Drop `BROWSER_TOOLS_ENV`, `BROWSER_INSTRUCTIONS`, `ORCHESTRATION_INSTRUCTIONS`, `DELEGATE_ONLY_INSTRUCTIONS` and `PULL_REQUEST_LINKING_INSTRUCTIONS`: their imports are gone and nothing reads them. `CAPTAIN_ENV` must stay, `mcpExtension.ts` reads it | no |

#### `packages/provider-pi/src/server/mcpInjection.ts` (1 hunk)

Loom's launch fields (system prompt, skills, extensions, templates, environment) all merged outside the marker.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @6 | 2/4c | #67294 `isCaptainSession`; #64051 | the `LoomOpenSessionFields` type import | U | `import type { LoomOpenSessionFields } from "@t3tools/contracts/orchestrationV2.loom"; // loom: Area G`, then upstream's four lines. Drop Loom's one-line `mcpSession` import | no |

#### `packages/provider-pi/src/server/status.ts` (4 hunks), `status.test.ts` (1 hunk) and `settings.ts` (1 hunk)

#68895 makes the "which models work without extensions" probe report its answer. Loom removed that probe (DL-2072): Loom's text generation keeps extensions on, and the probe would mark every model that comes from the hub as unusable. #65586 rebuilt provider settings; pi's "Binary path" is now "Command".

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `status` 1 @2 | 8/3c | #64051 | `LOOM_PI_DEFAULT_MODEL`, which flags Loom's default model | U | Upstream's three lines, Loom's comment line, then `import { PI_DEFAULT_MODEL as LOOM_PI_DEFAULT_MODEL } from "@t3tools/contracts/model";` | no |
| `status` 2 @229 | 10/27c | #68895 `onExtensionFreeModels`, fed by the probe | no probe, and why; `promptTemplates` | Loom (DL-4633) | Loom's side whole. The function upstream calls is no longer in this file; do not bring it back to make upstream's side compile | **reads** |
| `status` 3 @473 | 1/1c | #68895 fifth parameter `onExtensionFreeModels?` | fifth parameter `promptTemplates` | Loom (DL-4633) | Loom's line | no |
| `status` 4 @621 | 1/1c | #68895 passes it on | `promptTemplates, // loom:` | Loom | Loom's line | no |
| `status.test` 1 @331 | 13/19c | #68895 records what the probe lists | the case that fails if pi is probed without extensions | T | Loom's side, with edit U5 (three merged lines below it call a helper only upstream's side defines) | no |
| `settings` 1 @16 | 4/2c | #65586 title "Command", shorter description | the description says an empty setting runs Loom's bundled copy (DT-49) | D (DL-4635) | `        title: "Command",`, Loom's comment line, `        description:`, then `          'Program to run, as a name or a full path. Leave empty (or "pi") to run the copy bundled with Loom, which carries Loom\'s patches; set a path only to override it.',`. The `enabled` default of `true` (DL-84) merged above | **reads** |

#### `packages/provider-core/src/server/managedProvider.ts` (1 hunk)

#69051 gave `withUsageLimits` a third argument, the sign-in state, so a credential fingerprint follows it. #69739, #63703 and #62591 merged silently. Loom's delta: a failed probe does not blank the models, skills and commands already shown; readings supplied by Loom's poller survive a probe that says nothing; and a reading can be retracted.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @451 | 19/4c | #69051: `auth` is built first and passed as the third argument | `carryForwardEnrichment(…)` around the probed snapshot | D (DL-4636) | Upstream's first three lines (`let auth = …`, `if (usageAuthLabel …`, `if (workspaceId …`), then the block **"Managed provider"** below in place of its fourth. Upstream's side compiles; a probe that fails then empties the model picker and the `$` and `/` menus | **reads** |

**Managed provider.**

```ts
          const usageSnapshot = withUsageLimits(
            // loom: a regressed probe must not blank the palette content we already have.
            carryForwardEnrichment({
              base: probedSnapshot,
              previous: state.snapshot,
              enrichmentOwnedFields: input.enrichmentOwnedFields ?? [],
            }),
            usageLimits,
            auth,
          );
```

**Bundled pi still cannot be updated from Loom.** The rebuilt settings and update checks (#65586, #64432) needed no Loom edit. The resolver still refuses an updater for a `node_modules` path no package manager owns, and upstream's new test, whether the updater program exists, can only turn an update off. "Update all" and the list of machines that could not check both require an update T3 can run, which bundled pi never has. As today, pi's own row can say a newer version exists, with no button. New: if npm cannot be reached, that row can say "Could not check for updates".

#### `apps/server/src/provider/builtInDrivers.ts` (2 hunks), `agentContextBudget.json` (1 hunk) and `ProviderOrchestrationAdapterInfrastructure.test.ts` (1 hunk)

#64534 (GitHub Copilot as a provider) and #64551 (its past usage). Copilot's reader is already in both usage lists below the markers; only its import is missing from Loom's side.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `builtInDrivers` 1 @1 | 8/12c | #64534 | imports without the `…Env` types: other drivers are here for their usage readers only | U (DL-4521) | Loom's side, plus `import { CopilotDriver } from "@t3tools/provider-copilot/server";` after the `CodexDriver` line. No ACP, Fx or Kiro import | no |
| `builtInDrivers` 2 @30 | 3/26c | #64534 | the registry is pi alone (PR-12) | Loom (DL-4521) | Loom's three lines. With upstream's side on both hunks it compiles and every provider starts on Loom | **reads** |
| `agentContextBudget` 1 @2 | 3/3c | sixteen prose changes | last week's measured values | upstream (DL-4524) | Upstream's three lines: 6934, 8725, 68084. S2a re-measures the third; about 68,170 is expected | no |
| `…Infrastructure.test` 1 @3 | 0/2B | #64051 rewrote two imports | empty: Loom dropped the only case that used them (DL-2610) | T | Nothing between the markers; both would be unused imports | no |

#### `apps/server/src/usage/UsageLimitSources.ts` (2 hunks), its test (1 hunk) and `cliproxyApi.ts` (2 hunks)

**What upstream changed in hub readings this week:** the imports, one sentence for an account the provider is rate-limiting (#50279), and `hubRouteOpen`, a helper only upstream's own delegated launches use (#69051). **Nothing Loom kept is now done upstream.** Loom's jobs stay: sign-in state, login record and dialog; a reading taken from real traffic when the usage read is refused, or the last good one for 30 minutes; and refreshing with no client open.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `UsageLimitSources` 1 @1 | 3/1c | #64051 | the file comment on hub logins | U | Loom's three comment lines, then upstream's import | no |
| `UsageLimitSources` 2 @13 | 9/0o | #64051 moved these names to their own modules (l.27 to 35) | four login types; the first five names are base text | U | Loom's **last four** lines only (`UsageLimitSourceLogin…`, each `// loom`). The first five are imported below and would be declared twice. All four types are in `providerUsageLimits.ts` | no |
| `UsageLimitSources.test` 1 @21 | 3/2c | #64051 | `UsageLimitSourceError` | T | Upstream's two lines, then `import { UsageLimitSourceError } from "@t3tools/contracts/providerUsageLimits"; // loom: the hub login dialog`. `UsageLimitSourceSnapshot` is already imported at l.8 | no |
| `cliproxyApi` 1 @17 | 1/5c | #64050 | the one-line import without `HttpClientResponse`, which Loom's code does not use | E | Upstream's **first four** lines. The fifth would be unused | no |
| `cliproxyApi` 2 @720 | 80/24c | #50279: `apiCall` takes the rate-limit sentence before `data` | the whole of `readAccount`: signed-out accounts, one-year tokens, login, and the traffic or carried fallback | D (DL-4637) | Loom's side, with its one line `const call: HubCall = (url, data) => apiCall(hub, account, provider.header(account), url, data);` replaced by upstream's `const call` (its second to tenth lines, ending `);`). Left as it is, Loom's call passes the request body as the sentence and sends no body. Upstream's side whole does not match the callers' five arguments and loses all of Loom's readings | **reads** |

### Unmarked files

Seven edits outside any marker. Line numbers are the trial's.

| Edit | File, line | Exact edit | Why | Gate 1 |
| --- | --- | --- | --- | --- |
| U1 | `packages/provider-pi/src/server/adapter.ts` l.96 and l.4751 | Import `{ labelledContextLength, labelledForModel }` at l.96, and insert the block "U1" below directly above the first `const payload =` (l.4751, in `startTurn`; the one at l.4958 is the steer's and stays) | Hunks 12 and 13 both need the labelled text | **reads** |
| U2 | `packages/provider-pi/src/server/provenance.loom.ts` (Loom-only), end of file, and its imports | Add `import { expandAssistantCitationsForProvider } from "@t3tools/shared/assistantCitations";` after the header comment and the function "U2" below at the end | DL-4630 | with hunk 13 |
| U3 | `packages/provider-pi/src/server/adapter.ts` l.2982 to 2984, and after l.3017 | Cut the comment and the two-line `turn.costUsd +=` statement. Paste them after `yield* reportLiveUsage(turn, recordField(message, "usage"));`, before `return;`, with the comment "U3" below | DL-4631: `reportLiveUsage` adds the message's own cost to `turn.costUsd`. Until this week it ran there only with background compaction on | **reads** |
| U4 | `packages/provider-core/src/server/managedProvider.ts` l.570 | `withUsageLimits(state.snapshot, usageLimits)` becomes `withUsageLimits(state.snapshot, usageLimits, state.snapshot.auth)` | DL-4636. With two arguments `auth` is undefined and replaces the real one. A type check catches it; Gate 1 runs none | **reads** |
| U5 | `packages/provider-pi/src/server/status.test.ts` l.375 to 378 | Delete the blank line, the comment `// A probe that exits unanswered rules out text generation, …` and the two assertions after it | They call `check` and `listed`, which only upstream's side defines | no |
| U6 | `packages/provider-core/src/server/ProviderAdapter.ts` l.54 | `"@t3tools/contracts"` becomes `"@t3tools/contracts/orchestrationV2.loom"` | A Loom line in an upstream file; the codemod covers Loom-only files | no |
| U7 | `apps/server/src/usage/cliproxyApi.test.ts` l.3 | `"@t3tools/contracts"` becomes `"@t3tools/contracts/providerInstance"` | The same | no |

**U1.**

```ts
            // loom: author label; a bare grouped command goes out as typed
            const labelled = labelledForModel({
              ...turnInput.message,
              hasParent: turnInput.appThread.lineage.relationshipToParent === "subagent",
              threadId: turnInput.threadId,
            });
```

**U2.**

```ts
/**
 * Where the user's own words start in the labelled text once citations are expanded:
 * `inlineContextLength` counts the handed-off history ahead of them in the text as stored.
 */
export const labelledContextLength = (
  labelled: string,
  text: string,
  inlineContextLength: number,
): number => {
  const before = labelled.slice(0, labelled.length - text.length + inlineContextLength);
  const expanded = expandAssistantCitationsForProvider(before);
  // Expansion appends one block to the end of whatever it is given; here the user's words follow.
  return expanded === before ? before.length : expanded.lastIndexOf("\n\n<assistant_citations>\n");
};
```

**U3.**

```ts
            // loom: pi prices each message itself; never price tokens in T3 (DR-8). After the live report, which adds this message's own cost (DL-4631)
```

### Left for the integration session

All S2a. None was run here.

- **Types and lint**, one package at a time: `packages/provider-pi`, `packages/provider-core`, then `apps/server/src/usage` and `apps/server/src/provider`. Watch for `exactOptionalPropertyTypes` on hunk 13's `inlineContextLength` and for upstream's pi extension, written against pi 1.10.0, on Loom's 1.11.0.
- **Contracts subpaths this zone imports:** `orchestrationV2.loom` must be in the contracts `exports` map (the lead adds it), and `PI_DEFAULT_MODEL` and the four login types must still be in `model.ts` and `providerUsageLimits.ts`. Both merged silently.
- **Loom-only files here that still import an `effect` barrel:** `status.loom.test.ts` and `maintenance.loom.test.ts` (`effect/process`), `SubscriptionUsagePoller.ts` and its test, `quotas/piQuotas.ts` (`effect/http`), `ProviderHealthRegistry.test.ts` (`effect/testing`). Lint errors since #64050. Check that the codemod took them.
- **One new case**, in `provenance.loom.test.ts`, the only test of DL-4630: with a child's label and a quoted reply in the history, `labelledContextLength` lands on the user's first word.
- **Run:** in `packages/provider-pi` the adapter, `adapter.loom`, `mcpExtensionSource` and its `.loom`, `status`, `status.loom`, `driver`, `maintenance.loom`, `provenance.loom` and `textGeneration.loom` tests; in `packages/provider-core` `managedProvider` and `usageLimits`; in `apps/server` the two usage tests, `AgentContextBudget.test.ts` (it prints the three numbers), `ProviderRegistry.test.ts` and `PiAdapterV2.loom.test.ts`. Upstream's case "tells Pi where handed-off history ends and code is before the prompt" must pass unchanged: in a root thread the correction is zero.

### Silently merged files in this zone the overlap review should read

- `packages/provider-pi/src/server/rpc.ts` (#67499 rewrote how pi's error output and exit are read): Loom's `loomRouteRecord` line is still first in `routeRecord`, and the worktree's own binaries are still put on `PATH` at the spawn.
- `packages/provider-core/src/server/usageLimits.ts` (#69739): Loom's `keepOnSilentProbe` return still comes before upstream's new "unsupported" branch.
- `packages/provider-core/src/server/managedProvider.ts` outside the hunk: Loom's `usageLimitsFed` lines all survive, and `limitsForSignIn` returns the same object unless the reading is "unsupported", so Loom's identity comparison still holds.
- `packages/provider-core/src/server/notification.ts` (#62957): notices now carry links to threads. Loom's early return for its own control wakes is still first.
- `packages/provider-core/src/server/handoffBudget.ts` (#66224, #69826, #66628): how history is chosen changed. Loom's recovery sentence, which names `consult_thread`, is in `handoffCoverage` and untouched.
- `apps/server/src/provider/ProviderInstanceRegistryHydration.ts`: imports only. The registry still adds the replay driver on a dev server alone.
- Nothing to read in `IdAllocator.ts`, `snapshot.ts`, `textGeneration.ts` and `fakePi.testkit.ts`: imports, or an unrelated line.

### Scripted proofs

Save as `.artifacts/pull21-s1/b04-proofs.sh` and run from the worktree root. It prints one line per check and exits 1 if any fails. Names match the rows: `a` is `adapter.ts`, `d` `driver.ts`, `x` the extension, `s` `status.ts`.

```bash
A=packages/provider-pi/src/server; C=packages/provider-core/src/server; P=apps/server/src
bad=0
c() { got=$(eval "$3" 2>&1); [ "$got" = "$2" ] && r=ok || { r=FAIL; bad=1; }; echo "$r $1: $got (want $2)"; }
F="$A/adapter.ts $A/driver.ts $A/mcpExtension.ts $A/mcpExtensionSource.ts $A/mcpInjection.ts $A/status.ts $A/status.test.ts $A/../settings.ts $C/managedProvider.ts $P/provider/builtInDrivers.ts $P/provider/agentContextBudget.json $P/provider/ProviderOrchestrationAdapterInfrastructure.test.ts $P/usage/UsageLimitSources.ts $P/usage/UsageLimitSources.test.ts $P/usage/cliproxyApi.ts"
c markers 0 "cat $F | grep -cE '^(<<<<<<<|>>>>>>>) '"
c a6-held 1 "grep -c 'heldForEarlierCall: true as const' $A/adapter.ts"
c a6-stopped 1 "grep -c 'toolNonExecutionKind: TOOL_STOPPED_AWAITING_APPROVAL' $A/adapter.ts"
c a7-stash 3 "grep -c 'yield\* writeLoomSteerStash(heldPrompts)' $A/adapter.ts"
c a8-notes 1 "grep -c 'pendingPrompt?.loomAcceptNotes?.()' $A/adapter.ts"
c a8-steer 1 "grep -c 'queued ? .pending. : .completed.' $A/adapter.ts"
c a12-label 1 "grep -c 'resolvePromptPayload(labelled, turnInput.message.attachments)' $A/adapter.ts"
c a12-bare 1 "grep -c 'resolvePromptPayload(bareCommand.text, \[\])' $A/adapter.ts"
c a13-notes 2 "grep -c 'loomAcceptNotes: notes.accept' $A/adapter.ts"
c a13-length 2 "grep -c 'labelledContextLength' $A/adapter.ts"
c a13-raw 0 "grep -c 'inlineContextLength: turnInput.inlineContextLength' $A/adapter.ts"
c U2 1 "grep -c 'export const labelledContextLength' $A/provenance.loom.ts"
c a15-passive 1 "grep -c 'PI_PASSIVE_EXTENSIONS: .1.' $A/adapter.ts"
c a15-models 1 "grep -c 'extensionFreeModels: input.extensionFreeModels' $A/adapter.ts"
c U3 after "awk '/yield\* reportLiveUsage\(turn, recordField\(message/{r=NR} /turn\.costUsd \+=/{c=NR} END{print (r && c>r) ? \"after\" : \"before\"}' $A/adapter.ts"
c U3-once 1 "grep -c 'turn\.costUsd +=' $A/adapter.ts"
c d1-bundled 1 "grep -c 'binaryPath: resolveLoomPiBinaryPath(' $A/driver.ts"
c d1-home 1 "grep -A1 'binaryPath: resolveLoomPiBinaryPath(' $A/driver.ts | grep -c 'expandHomePath(config.binaryPath'"
c d3-templates 2 "grep -c 'promptTemplates, // loom:' $A/driver.ts"
c x2-no-text 0 "grep -cE '(ORCHESTRATION|DELEGATE_ONLY|PULL_REQUEST_LINKING|BROWSER)_INSTRUCTIONS' $A/mcpExtension.ts"
c x-hidden-first 1 "grep -A1 'const exposure = loomHiddenTools.has(name)' $A/mcpExtension.ts | grep -c hidden"
c x-config 3 "grep -cE '^  (LOOM_HIDDEN_TOOLS_ENV|CAPTAIN_ENV|INLINE_CONTEXT_COMMAND):' $A/mcpExtensionSource.ts"
c s2-no-probe 0 "grep -cE 'discoverPiTextGenerationModelSlugs\($|onExtensionFreeModels' $A/status.ts"
c s2-templates 5 "grep -c 'promptTemplates, // loom:' $A/status.ts"
c settings 1 "grep -c 'run the copy bundled with Loom' $A/../settings.ts"
c managed-carry 1 "grep -A2 'const usageSnapshot = withUsageLimits(' $C/managedProvider.ts | grep -c 'carryForwardEnrichment({'"
c managed-auth 1 "grep -A8 'const usageSnapshot = withUsageLimits(' $C/managedProvider.ts | grep -c '^            auth,'"
c U4 1 "grep -c 'withUsageLimits(state.snapshot, usageLimits, state.snapshot.auth)' $C/managedProvider.ts"
c registry 1 "grep -c 'AnyProviderDriver<BuiltInDriversEnv>> = \[PiDriver\]' $P/provider/builtInDrivers.ts"
c copilot 3 "grep -c CopilotDriver $P/provider/builtInDrivers.ts"
c hub-jobs 4 "grep -cE 'cliproxyLogin\($|trafficUsageLimits\(account|isLongLived\(record\)$|login\.status === .dead.' $P/usage/cliproxyApi.ts"
c hub-429 1 "grep -c 'rate-limiting usage checks' $P/usage/cliproxyApi.ts"
c hub-args 0 "grep -c 'provider.header(account), url, data)' $P/usage/cliproxyApi.ts"
exit $bad
```

What each `reads` proof prints elsewhere. "Dropped" is the file with upstream's side taken in every hunk and no edit made.

| Check | Row or edit | Expected | Trial | Dropped |
| --- | --- | --- | --- | --- |
| `a6-held` | `adapter` 6 | 1 | 1 | 0 |
| `a7-stash` | `adapter` 7 | 3 | 3 | 2 |
| `a8-notes` | `adapter` 8 | 1 | 1 | 0 |
| `a12-label` | `adapter` 12, U1 | 1 | 0 | 0 |
| `a13-notes` | `adapter` 13 | 2 | 2 | 1 |
| `a13-length` | `adapter` 13, U1 | 2 | 0 | 0 |
| `a13-raw` | `adapter` 13 | 0 | 1 | 1 |
| `U2` | U2 | 1 | 0 | 0 |
| `a15-passive` | `adapter` 15 | 1 | 1 | 0 |
| `U3` | U3 | after | before | before |
| `U3-once` | U3: the statement was moved, not copied (a pasted second copy counts each message's cost twice and `U3` alone still says `after`) | 1 | 1 | 1 |
| `d1-bundled` | `driver` 1 | 1 | 1 | 0 |
| `d1-home` | `driver` 1 | 1 | 0 | 0 |
| `d3-templates` | `driver` 3 | 2 | 2 | 1 |
| `x2-no-text` | `mcpExtension` 2 | 0 | 4 | 4 |
| `s2-no-probe` | `status` 2 | 0 | 5 | 5 |
| `s2-templates` | `status` 2 | 5 | 5 | 4 |
| `settings` | `settings` 1 | 1 | 1 | 0 |
| `managed-carry` | `managedProvider` 1 | 1 | 1 | 0 |
| `managed-auth` | `managedProvider` 1 | 1 | 0 | 0 |
| `U4` | U4 | 1 | 0 | 0 |
| `registry` | `builtInDrivers` 2 | 1 | 1 | 0 |
| `hub-jobs` | `cliproxyApi` 2 | 4 | 4 | 0 |
| `hub-args` | `cliproxyApi` 2 | 0 | 1 | 0 |

On the unresolved trial the first check also fails, with 78 marker lines. A "trial" value equal to the expected one means Loom's line is present on its side of the marker, so the check bites only after resolution. `hub-args` bites on Loom's side left as it is (it prints 1), not on upstream's.
