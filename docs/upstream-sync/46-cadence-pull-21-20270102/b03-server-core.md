## Appendix B.3: server core: orchestration, wire, entry (source half: 20 files, 58 hunks, 314 `loom:` lines)

Owner: the **S1 core lane**, every row and unmarked edit in this file's source half. Read it with the common rules of the runbook and with section 4.3 of `04-agent-tools.md`. "@line" and "trial l." are lines of the unresolved trial file and move as hunks resolve; `V/` below is `apps/server/src/orchestration-v2/`. Both sides of every hunk were read in full. All 20 files were then resolved as written here in a scratch folder: they parse, every imported name is used and none is missing, and the "Scripted proofs" values were measured on that copy. No type check or test ran.

Every `loom` line of `origin/main` in these 20 files is present in the trial, inside or outside a marker. The work is the 58 hunks and **22 unmarked edits**. Gate 1 reads **29 hunk rows and 16 unmarked edits**, all marked **reads**, through one script of 41 checks at the end of this file.

**The worst losses this week have no conflict marker.** Upstream spent the week making the server read and write less, and five of those changes starve a Loom line that merged cleanly. All five compile, or nearly:

1. **Loom's own tables would be written before the command commits, and its history not at all** (#69647; DL-4593; edit U1). Upstream now prepares a whole command as one batch and only then commits. Loom's fold into its tables runs during the preparation: it writes outside the transaction, and it looks for an event row that is not there yet. Workstream rows would survive a command that failed, and the record of outcomes, attention and routes would stay empty.
2. **A finished root would never settle when Carl opens it** (#60811; DL-4594; edit U2). The settlement sweep now drops thread fields it does not use, and Loom's `lastVisitedAt` is one. The type is optional, so nothing fails.
3. **Loom's "start of run" snapshot would stop after a thread's first run** (#69638; DL-4592; edits U11, U12). Diffs in a shared checkout would again show a sibling's edits. Upstream also **took back** its own version of this snapshot (#62672), so pull 20's follow-up 25, "delete Loom's copy", must not be done.
4. **Forking a thread imported from the old app would fail** (#63958; DL-4595; edits U4, U5). Upstream stopped reading the one record Loom finds such a source by, in two files.
5. **A steer sent while a worktree is being set up would lose its author label** (#62428; DL-4591; edit U7).

Three more things are not mechanical: the child's right to watch its own PR, whose code upstream moved out of its hunk (DL-4511, `ProviderSessionManager.ts`); two notes that name tools Loom withholds (DL-4552, DL-4513); and the three `.pipe(...)` chains of exactly 20 steps in `server.ts` and `ws.ts`. **No resolution here adds a step beyond these counts, and none can: the next one must be grouped.**

### Paths in this zone

- `V/Orchestrator.ts` · 10 hunks · 27/2@4 8/20@134 3/8@5851 1/2@6359 30/4@10127 12/9@10410 1/1@16807 1/1@19435 2/3@22726 38/14@23543
- `V/ProjectionStore.ts` · 7 hunks · 67/0@27 13/59@122 2/2@413 6/0@9112 12/43@9194 4/9@11301 14/30@11344
- `V/ProviderSessionManager.ts` · 6 hunks · 9/1@112 3/6@326 5/9@1002 12/0@1073 1/1@1114 20/5@4482
- `V/ThreadSettlementService.ts` · 4 hunks · 2/28@330 1/1@371 9/4@851 1/1@873
- `V/ProviderTurnControlService.ts` · 3 hunks · 1/1@125 10/17@469 1/1@512
- `V/ProviderTurnStartService.ts` · 2 hunks · 12/4@3187 29/20@3230
- `V/restartSteerPrompt.ts` · 2 hunks · 1/5@2 12/1@161
- `V/ProviderEventIngestor.ts` · 2 hunks · 1/1@52 3/2@893
- `V/ProviderRuntimeRecoveryService.ts` · 2 hunks · 1/1@36 6/3@1123
- `V/CheckpointService.ts` · 1 hunk · 18/0@352
- `V/PullRequestWatchReactor.ts` · 1 hunk · 3/1@682
- `V/RestartContinuation.ts` · 1 hunk · 2/2@21
- `V/ShellStream.ts` · 1 hunk · 5/1@696
- `V/ThreadLaunchService.ts` · 1 hunk · 19/0@9
- `V/ThreadManagementService.ts` · 1 hunk · 42/12@57
- `apps/server/src/mcp/OrchestratorMcpService.ts` · 5 hunks · 4/2@94 2/2@3204 2/2@3248 1/1@3273 5/4@5074
- `apps/server/src/mcp/toolkits/thread/tools.ts` · 2 hunks · 6/0@3 2/3@51
- `apps/server/src/ws.ts` · 2 hunks · 118/7@172 1/1@5526
- `apps/server/src/server.ts` · 2 hunks · 2/3@928 2/7@1202
- `apps/server/src/serverRuntimeStartup.ts` · 3 hunks · 4/1@9 1/28@208 1/4@720

### Per-hunk doctrine

The long Loom sides at the top of a file are the old contracts barrel (#64051). Upstream's replacement lines already sit above or below the marker, merged. Take upstream's side and add only the Loom names shown. Loom's contract names are in `@t3tools/contracts/orchestrationV2.loom` and `@t3tools/contracts/rpc.loom`, which the S1 lead adds to the package's `exports` map.

#### `V/Orchestrator.ts` (10 hunks)

122 upstream commits. Loom's delta: questions that do not hold a thread ("open questions"), the sidecar read and its turn-start rules, the message's Loom fields carried at each copy, the arm that decides Loom's own commands, forks of imported threads, the blockers on settling.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @4 | 27/2c | #64051 | barrel; `hasBlockingPendingRequest`, `isOpenQuestion` | D | Upstream's two lines. The Loom names go in hunk 2 | no |
| 2 @134 | 8/20c | #64051 | barrel; `isLoomCommand`, `loomCommandThreadId` | D | Upstream's 20 lines. Directly after its first line (`} from "@t3tools/contracts/threadPullRequest";`) add the import block **"Orchestrator imports"** below | no |
| 3 @5851 | 3/8c | #68153 `madeGroup` | a root that names a role gets its sidecar row at creation | U | Loom's three lines, a closing `    }`, then upstream's eight. The `    }` after the marker closes upstream's block | **reads** |
| 4 @6359 | 1/2c | #67294 captains | DL-305, DL-471: a Loom child may watch its own PR | U (DL-4511) | Upstream's two lines with ` &&` added to the second (`… ?.captain == null &&`), then Loom's line whole | **reads** |
| 5 @10127 | 30/4A | #64301, #67005 reworded comment | sidecar read, `loomStampContinueLaunch`, `loomFields`, the veto of a continuation | U | Loom's lines from `// loom: the target's sidecar …` through the blank line after the veto's `}` (27 lines), then upstream's four comment lines. Drop Loom's last three comment lines, which upstream reworded | **reads** |
| 6 @10410 | 12/9c | #63730 an answer goes to the session that asked | `start_if_idle`: a busy target defers without a receipt | U | Loom's 12 lines, a closing `    }`, then upstream's nine. The `    }` after the marker closes upstream's block | **reads** |
| 7 @16807 | 1/1c | #65782 | the Loom fields carried when a queued message becomes a steer | U | Both, Loom's first | **reads** |
| 8 @19435 | 1/1c | #64990 reads pending requests only | an open question leaves a child idle | Loom's | Loom's line. It tests `status === "pending"` itself, so the narrower read is fine | **reads** |
| 9 @22726 | 2/3c | #70432 `delegated-from.release` | a Loom command that changes nothing is accepted | U | Upstream's first two lines, then `(command.type === "thread.delete" && command.onlyIfUnused === true) \|\|`, then Loom's `isLoomCommand(command), // loom: …` | **reads** |
| 10 @23543 | 38/14c | #70439 function renamed and widened | the notice names no tool Loom withholds | D | Upstream's 14 lines. Loom's sentence moves to l.23640, outside the marker: edit U8 | **reads** |

**Orchestrator imports:**

```ts
import {
  hasBlockingPendingRequest,
  isLoomCommand,
  isOpenQuestion,
  loomCommandThreadId,
} from "@t3tools/contracts/orchestrationV2.loom"; // loom: open questions, the Loom command arm
```

#### `V/ProjectionStore.ts` (7 hunks)

93 upstream commits, most of them `perf`. Loom's delta: the fold into the sidecar tables, open questions in the shell, a message this build cannot decode is skipped (DL-4090), images a tool returned are files (#467), the finished-root settlement fields (#754), the cold-shell join (DL-1650).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @27 | 67/0o | #64051 | barrel and base imports, all moved into hunk 2's upstream side | D | Upstream's side (empty). `isOpenQuestion` goes in hunk 2 | no |
| 2 @122 | 13/59c | #64051 | barrel; `isLoomDomainEvent` | D | Upstream's 59 lines. After its `} from "@t3tools/contracts/orchestrationV2";` add `import { isLoomDomainEvent, isOpenQuestion } from "@t3tools/contracts/orchestrationV2.loom"; // loom: sidecar events, open questions` | no |
| 3 @413 | 2/2c | #64565 | `presentedRunCompletedAt` | U | Both, Loom's first | no |
| 4 @9112 | 6/0o | #70448: the read **moved up**, to l.9057 | `decodeMessageRows` on the waiting slash commands | D | Upstream's side (empty). Keeping Loom's declares `deferred` twice. Loom's decoder follows the read: edit U3 | **reads** |
| 5 @9194 | 12/43c | #69905; `conversation` moved up too | `decodeMessageRows` on the turn's messages | E | Upstream's 43 lines, with `` `.pipe(Effect.flatMap(decodeRows(decodeMessagePayload, threadId))), `` replaced by `` `.pipe(Effect.flatMap(decodeMessageRows(threadId))), // loom: skip undecodable messages `` | **reads** |
| 6 @11301 | 4/9c | #62966: large tool outputs stay unread | the `"attachmentId"` marker (#467) | D (DL-4590) | The block **"Render marker"** below | **reads** |
| 7 @11344 | 14/30c | #65537: results read in pages | the ids of tool images | D | Upstream's 30 lines, with the line `...threadToolOutputImageAttachmentIds(threadId, [{ output }]), // loom: tool output images` added inside `renders.push(`, after the closing `]),` of `threadHtmlRenderAttachmentIds(threadId, [` | **reads** |

**Render marker.** Loom's marker goes in both arms and the 64 KB limit stays: on sloth's live database none of 29,503 tool results is larger than 55,528 bytes, and all 646 that hold an image fall inside it. Upstream's side alone leaves a deleted thread's tool images on disk.

```ts
      // Every rendered page and MCP app sets inline_work_output. A stopped recording does not, but
      // its result is a few short fields. Other tool outputs, gigabytes in a long thread, stay unread.
      // loom: an image a tool returned is a file named by its `attachmentId` (#467), in either arm.
      const hasRenderMarker = sql`CASE
        WHEN item.inline_work_output = 1 THEN item.payload_json LIKE '%htmlRender%'
          OR item.payload_json LIKE ${`%${MCP_APP_OUTPUT_KEY}%`}
          OR item.payload_json LIKE '%preview_recording_stop%'
          OR item.payload_json LIKE '%"attachmentId"%'
        WHEN octet_length(item.payload_json) <= 65536
          THEN (item.payload_json LIKE '%preview_recording_stop%'
            OR item.payload_json LIKE '%"attachmentId"%')
        ELSE 0 END`;
```

#### `V/ProviderSessionManager.ts` (6 hunks)

Loom's delta: no real provider starts on a copied database, the session composer, the read-only credential of a query thread, per-thread idle release, a child may watch its PR. Loom's capability set (l.1031), the composer's `loom` on `openSession` (l.4554) and the fifth argument of `checkWhenIdle` (l.2586) merged and are intact.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @112 | 9/1c | #64989 | five Loom imports | U | Both, Loom's first | no |
| 2 @326 | 3/6c | #64133: `open` needs a scope | `mcpAppWakeIdleMs?` | U | Loom's first two lines, then upstream's six. `McpAppWake.loom.ts` must close that scope: edit U18 | no |
| 3 @1002 | 5/9c | #67294: one object argument | the read-only `client` | D | Upstream's nine lines with `        client,` after `        providerSessionId,` and, after `readonly providerSessionId: ProviderSessionId;`, `        readonly client?: McpClientCaller; // loom: a query thread's read-only client (plan query-threads §2.3)` | no |
| 4 @1073 | 12/0o | #67294: **moved up** to l.1037 | DL-305, DL-471, DL-474: a Loom child is not upstream's subagent | D (DL-4511) | Upstream's side (empty). Loom's test goes into the block at l.1037: edit U9 | **reads** |
| 5 @1114 | 1/1c | #67294 | the credential matches the query thread's access | U (DL-4511) | `resolved.capabilities.has("captain") === captain &&`, then Loom's line | **reads** |
| 6 @4482 | 20/5c | #67294 | the composer call; the query thread's client | D | Loom's first 12 lines (the comment and `const loom = …` to its `);`), then the block **"Prepare call"** below | **reads** |

**Prepare call:**

```ts
              const prepared = yield* prepareMcpSession({
                threadId: input.threadId,
                providerInstanceId: input.modelSelection.instanceId,
                providerSessionId: input.providerSessionId,
                // loom: the composer's query-thread flag decides the read-only credential
                ...(loom.env?.[LOOM_QUERY_FORK_ENV] === "1"
                  ? { client: documentQueryClient(input.threadId) }
                  : {}),
              });
```

Upstream's call compiles and gives a query thread a credential that can write. The other caller, `prepareMcpSession(input)` at l.2736, is right as merged: Loom passes no client there today.

#### `V/ThreadSettlementService.ts` (4 hunks)

Upstream #64140 settles a thread when its branch's PR merges even if an agent linked it, by marking a looked-up PR `explicitlyLinked` and deciding later whether the link is the thread's own. Loom (#754): a finished root settles once it has been opened after its last reply, unless its PR is open, **whoever links that PR**. Marking a finished root's PR would make `resolveAutoSettlementAt` return early and the root would stay (DL-4596).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @330 | 2/28c | #64140 | `undefined` means the lookup is pending | D | Loom's first line (`let pullRequest = input.pullRequest ?? null; // loom:`), then upstream's 28 lines without their first | no |
| 2 @371 | 1/1c | #64140 `branchLink` | the same | E | `pullRequest = latestOwnedPullRequest(thread, links, branchLink) ?? pullRequest; // loom: input's undefined is null here` | no |
| 3 @851 | 9/4c | #64140 | a finished root skips the "another thread's PR" guard | D (DL-4596) | `// loom: a finished root settles on its outcome, whoever links the finished PR` / `const result = finishedRoot` / `  ? remembered` / `  : yield* branchSettlementResult(remembered, explicitlyLinked);`, then upstream's last three lines | **reads** |
| 4 @873 | 1/1c | #64140 | the same | D (DL-4596) | `return finishedRoot ? fresh : yield* branchSettlementResult(fresh, explicitlyLinked); // loom: as above` | **reads** |

#### `V/ProviderTurnControlService.ts` (3 hunks)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @125 | 1/1c | #67294 | `ServerEnvironmentIdentity` | U | Both, upstream's first | no |
| 2 @469 | 10/17c | #67294 wraps the steer for a captain | DL-2074: pi gets no sender note; a mention names its machine | D | Loom's ten lines, then upstream's from `const { captain } = yield* projections.getThread(input.threadId);` to the end (ten lines). Drop upstream's own `const steerText = …` | **reads** |
| 3 @512 | 1/1c | #67294 | `text: steerText` | Superseded | Upstream's `text: captainText,`. It equals Loom's `steerText` for every thread that is not a captain | no |

#### `V/ProviderTurnStartService.ts` and `V/restartSteerPrompt.ts` (2 hunks each)

Loom's delta: forks of imported threads, which have no run ("run-less", DL-3140), and the prompt text pi gets.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `ProviderTurnStartService.ts` 1 @3187 | 12/4c | #63958 | the run-less source's provider thread | D | Upstream's first line, then Loom's lines from `const sourceProviderThread =` to the end. Useless without edit U5 | **reads** |
| 2 @3230 | 29/20c | #68387 a fork finished after a retry is reused; #63958 | a run-less source may fork | D | The block **"Native fork"** below. Loom's `rolledBackAttemptIds` is base text upstream removed: drop it. Needs edit U6 | **reads** |
| `restartSteerPrompt.ts` 1 @2 | 1/5c | #64051, #62428 | `EnvironmentId` | D | Upstream's first four lines, then `import type { EnvironmentId } from "@t3tools/contracts/baseSchemas"; // loom: thread mentions name their machine`, then upstream's fifth (`import {`) | no |
| 2 @161 | 12/1c | #62428: the text **moved** into `promptPartText`, l.31 | DL-2074: no sender note for pi; a mention names its machine | D | The block **"Steer parts"** below, and edit U14 in the helper | **reads** |

**Native fork:**

```ts
            nativeFork.isFor(session) ||
            ((sourceRun === undefined || // loom: run-less source
              sourceRun.status === "completed" ||
              sourceRun.status === "waiting") &&
              (!sourceBusy ||
                canForkBusySourceNatively(
                  session.providerSession.capabilities,
                  sourceProviderTurn?.nativeTurnRef != null,
                )))
          ) {
            const sourceMessage =
              sourceRun === undefined // loom: a run-less source has no starting message (pi's fork reads none)
                ? undefined
                : (yield* projectionStore.getThreadRecords(
                    nativeForkTransfer.sourceThreadId,
                    ["messages"],
                    { messageIds: [sourceRun.userMessageId] },
                  )).messages.find((message) => message.id === sourceRun.userMessageId);
```

then upstream's seven lines from `const settledFork = yield* nativeFork.run(` to `},`.

**Steer parts:**

```ts
      .map((part, index) =>
        promptPartText(
          part,
          promptMessages[index - 1]?.createdBy,
          input.session, // loom:
          input.environmentId, // loom: thread mentions name their machine
        ),
      )
```

#### `apps/server/src/mcp/OrchestratorMcpService.ts` (5 hunks) and `mcp/toolkits/thread/tools.ts` (2)

Loom's delta: pi's credential says `workstream` where upstream's says `orchestration`, and scheduled tasks accept either; a scheduled prompt records which thread wrote it (#691).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `OrchestratorMcpService.ts` 1 @94 | 4/2c | #64051 | `hasBlockingPendingRequest` | D | Upstream's two lines, then `import { hasBlockingPendingRequest } from "@t3tools/contracts/orchestrationV2.loom"; // loom: open questions` | no |
| 2 @3204 | 2/2c | #63557 `scope` argument | `SCHEDULING_CAPABILITIES` | U | Loom's first line, then upstream's second. Upstream's pair compiles and refuses every pi thread's new scheduled task | **reads** |
| 3 @3248 | 2/2c | #62957 `createdFrom` | the type that carries the author | U | Upstream's `const createdFrom = callerThread(scope);`, then Loom's two lines | no |
| 4 @3273 | 1/1c | #62957 | `promptAuthorThreadId` | U (DL-4599) | Both, Loom's first. Loom's label reads its own field; upstream's shows "created from" in the app | **reads** |
| 5 @5074 | 5/4c | #65877 `let wakesCaller` | an open question does not hold the child | U | Loom's comment line, upstream's first two lines (`let wakesCaller =` / `ownedTask !== undefined &&`), then Loom's last two (`!hasBlockingPendingRequest(` / `childRequests.filter(…),`) | **reads** |
| `tools.ts` 1 @3 | 6/0o | #64051 | barrel; `OrchestrationThreadSearchSource` | D | Upstream's side (empty). The name goes in the merged import at l.47: edit U15 | no |
| 2 @51 | 2/3c | #64050 | `Struct` | U | Loom's first line (`import * as Struct from "effect/Struct"; // loom`), then upstream's three | no |

#### `apps/server/src/ws.ts`, `server.ts`, `serverRuntimeStartup.ts` (7 hunks)

`ws.ts`: every other Loom line (the exhaustion mark, the provider-status fold, the file-chip handlers, goals on the shell, seam 21) merged and is intact; nothing moved this time. Loom's `Layer.merge(` at l.5562 makes that chain 20 steps.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `ws.ts` 1 @172 | 118/7c | #64051, #64050 | barrel; six Loom names | D | Upstream's seven lines. The names go in the merged imports above: edit U15 | no |
| 2 @5526 | 1/1c | #66385 | `loomDeploy` | U | Both, Loom's first | no |
| `server.ts` 1 @928 | 2/3c | #56858 `WrappedService` | Loom's search behind upstream's service | U | Loom's `ThreadSearchLoom.layer…` line, then upstream's last two. Upstream's side needs an import Loom removed; restoring it compiles and turns Loom's search off | **reads** |
| 2 @1202 | 2/7c | #66385 | `LoomDeployLive` | U | Loom's first line, then upstream's seven. The chain is then exactly 20 steps | no |
| `serverRuntimeStartup.ts` 1 @9 | 4/1c | #64051 | `PI_DEFAULT_MODEL` | D | Upstream's line. Edit U15 changes the merged `DEFAULT_MODEL` import at l.2 | no |
| 2 @208 | 1/28c | #56412 telemetry tiers | the comment on Loom's pi default | U | Upstream's 28 lines, then Loom's comment line | no |
| 3 @720 | 1/4c | #70133 `milestones.start` | `loom.recovery` | U | Both, Loom's first, so Loom's recovery has finished writing before the milestone counts are read | **reads** |

#### Mechanical

| File | Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `V/ProviderEventIngestor.ts` | 1 @52 | 1/1c | #63120 | `ToolOutputImageStore` import | U | Both, upstream's first | no |
| | 2 @893 | 3/2c | #63120 `capToolItemForStorage` | images move to files before the event is stored | U | Upstream's two lines, then Loom's last two indented by two (`// loom: served image bytes move to attachment files` / `yield* toolOutputImageStore.persist(`). Three calls are now open and the merged text closes two: edit U10 | **reads** |
| `V/ProviderRuntimeRecoveryService.ts` | 1 @36 | 1/1c | #64395 | `LoomPiAdapterHooks` | U | Both, Loom's first | no |
| | 2 @1123 | 6/3c | #66786 | DL-2401, DL-2402: a steer pi already took is not unread | U (DL-4602) | Upstream's comment line; Loom's last five lines; upstream's `!isDelegatedResultItem(candidate) &&`. **This clause is what keeps a steer from arriving twice after a restart** | **reads** |
| `V/CheckpointService.ts` | 1 @352 | 18/0o | #62672 takes back #61232 | `loomBaselineRef`; `turnStartRef` | U + drop | Loom's first 14 lines (through the `}` and the blank line). Drop `turnStartRef` and its comment: upstream deleted it and nothing reads it | no |
| `V/PullRequestWatchReactor.ts` | 1 @682 | 3/1c | #67294 | DL-474: a Loom child keeps its watch | Superseded (DL-4554) | Upstream's line, and edit U13. Upstream no longer ends any child's watch, so there is nothing to exempt | no |
| `V/RestartContinuation.ts` | 1 @21 | 2/2c | #67294, #67005 | `withStashedSteer` | U + drop | Loom's first line, then upstream's two. Drop `isNativeMaintenanceCommand` from `./CommandPolicy.ts`: l.4's contracts import has it | no |
| `V/ShellStream.ts` | 1 @696 | 5/1c | #65962: two cases moved to `isNonShellThreadEvent` | the card's active step refreshes at a tool's start and end | D | Loom's first line only | **reads** |
| `V/ThreadLaunchService.ts` | 1 @9 | 19/0o | #64051 | barrel; `LoomMessageFields` | D | Upstream's side (empty), and edit U15 | no |
| `V/ThreadManagementService.ts` | 1 @57 | 42/12c | #64051 | barrel; `LoomMessageFields` | D | Upstream's 12 lines, and edit U15 | no |

### Unmarked files

Edits S1 makes outside every marker. Lines are trial lines.

| # | File and line | Edit | Why | Gate 1 |
| --- | --- | --- | --- | --- |
| U1 | `V/ProjectionStore.ts` l.1722, `projectionReadsStoredRow` | First line of the body: `  touchesLoomProjection(event) \|\| // loom: the sidecar reads and writes rows in the commit transaction` | DL-4593. Sends a write that touches Loom's tables down upstream's step-by-step path: the event row exists and everything is one transaction, as today | **reads** |
| U2 | `V/ProjectionStore.ts` l.2347, `SweepThread` | After `lastSnoozeWakeAt: …,`: `  lastVisitedAt: fields.lastVisitedAt, // loom: a finished root settles once opened` | DL-4594 | **reads** |
| U3 | `V/ProjectionStore.ts` l.9063 | `` `.pipe(Effect.flatMap(decodeMessageRows(threadId))), // loom: skip undecodable messages `` | Hunk 4's read, at its new place. A strict decoder fails every turn of a thread with one such message | **reads** |
| U4 | `V/Orchestrator.ts` l.11988 | Block "U4" below | DL-4595 | **reads** |
| U5 | `V/ProviderTurnStartService.ts` l.3184 | Block "U5" below | DL-4595 | **reads** |
| U6 | `V/ProviderTurnStartService.ts` l.3284 to 3294 | Block "U6" below | `sourceRun` can be undefined there | no |
| U7 | `V/ProviderTurnStartService.ts` l.4554 | Block "U7" below, above `attempt.reason === "initial" &&` | DL-4591. Joined into the first prompt, a steer reaches pi with no "[From the human]" or parent label. Left queued it is steered in, labelled, as today | **reads** |
| U8 | `V/Orchestrator.ts` l.23640 | In `text:`, replace `acted on it. Read that thread with t3_thread_read before you send it again with t3_thread_send: "${message.text}"` by `acted on it: "${message.text}"`, and above it `// loom: no t3_thread_read/t3_thread_send recipe; Loom threads lack the tools (DL-4043)` | Hunk 10; DL-4552 | **reads** |
| U9 | `V/ProviderSessionManager.ts` l.1041 to 1045 | Block "U9" below | DL-4511; checked against `04-agent-tools.md` §4.3, same text | **reads** |
| U10 | `V/ProviderEventIngestor.ts` l.901 to 903 | Indent `stripUnservedToolOutputImageBytes(…),` by two and add one more `),` after it, so three close before `runId:` | Hunk 2 opens three calls | no |
| U11 | `V/CheckpointService.ts` after l.775, `hasInheritedBaseline` | Block "U11" below | DL-4592 | **reads** |
| U12 | `V/CheckpointService.ts` l.678 to 695 | Block "U12" below | DL-4592. Upstream changed the second argument from a flag to an effect (#50132) and added a size limit. `Effect.void` alone compiles, and an oversized folder then skips upstream's own handling | **reads** |
| U13 | `V/PullRequestWatchReactor.ts` l.674 to 677, 1028 to 1039, 1048 | `const endsWithoutRead = ({ thread }: WatchTarget): WatchEndReason \| undefined =>`; delete the `loomChildren` set; `const reason = endsWithoutRead(target);` | DL-4554 | no |
| U14 | `V/restartSteerPrompt.ts` l.31 to 46 and l.97 to 100 | Block "U14" below; and `        session, // loom:` after `previous.createdBy,` in the call at l.97 | The helper now has two callers | **reads** |
| U15 | imports in five files | Block "U15" below | Loom names whose barrel line is gone | no |
| U16 | `V/ContextHandoffService.ts` l.90 and l.815 (`prepareProviderHandoff`, the type and the function) | After `readonly threadId: ThreadId;` in each: `readonly sourceThreadId?: ThreadId; // loom: a fork's source, whose session holds the omitted items` | DL-4597. Upstream deleted the field (#60660) and Loom's caller at `ProviderTurnStartService.ts` l.3368 still passes it. Deleting it there instead compiles, and a forked thread is no longer told whom to ask for what was left out | **reads** |
| U17 | `V/ThreadSearch.ts` l.1119 | After `messageCreatedAt: row.sentAt,`: `// loom: this search never runs on Loom; its row type needs both fields` / `title: "",` / `updatedAt: row.sentAt,` | DL-4600. Loom serves its own search | no |
| U18 | `apps/server/src/mcpApps/McpAppWake.loom.ts` l.68 | `Effect.scoped,` above the last `Effect.mapError(failed),` | DL-4598: `open` needs a scope. The hold it keeps only matters to a provider that checks for a replaced program, and pi does not | no |
| U19 | `V/NotificationMailbox.ts` l.28 | `then send it again with t3_thread_send if it still matters` becomes `then send it again if it still matters`; above `text:` add `// loom: no t3_thread_send recipe; Loom threads lack the tool (DL-4552)` | DL-4552. A thread that switched provider with work still running can get it | **reads** |
| U20 to U22 | `V/pullRequestWatch.ts` l.752, l.756; `apps/server/src/mcp/toolkits/pullRequests/tools.ts` l.329 | The three constants in `04-agent-tools.md` §4.4 | DL-4513 | **reads** (one check) |

**U4:**

```ts
                ? {
                    supersededAttemptsOnly: true,
                    // loom: a run-less (V1-imported) source is found through its bound provider thread
                    ...(pendingForkTransfer.sourcePoint.providerThreadRef === undefined
                      ? { providerThreadIds: [] }
                      : {}),
                    providerTurnIds: [],
                  }
```

**U5:**

```ts
              ? {
                  runIds: [],
                  // loom: a run-less (V1-imported) source is found through its bound provider thread
                  ...(nativeForkTransfer.sourcePoint.providerThreadRef === undefined
                    ? { providerThreadIds: [] }
                    : {}),
                  attemptIds: [],
                  providerTurnIds: [],
                }
```

**U6:**

```ts
                sourceRunHasAssistantMessage:
                  sourceRun === undefined // loom: a run-less source forks its whole session
                    ? Effect.succeed(true)
                    : projectionStore
                        .getThreadRecords(nativeForkTransfer.sourceThreadId, ["messages"], {
                          messageRunIds: [sourceRun.id],
                          messageRoles: ["assistant"],
                          recentMessageLimit: 1,
                        })
                        .pipe(
                          Effect.map(({ messages }) => messages.length > 0),
                          Effect.orElseSucceed(() => true),
                        ),
```

**U7:**

```ts
        // loom: pi labels each message's author, so a steer joined to this prompt would lose its label;
        // left queued, it is steered in, labelled, once the turn starts (DL-4591)
        session.driver !== "pi" &&
```

**U9:** replaces the `return { … }` of the block at l.1037.

```ts
              // loom: a Loom child (workstream row) is not upstream's delegated subagent: it may watch PRs (DL-305/471/474)
              const loomChild =
                parentId !== null &&
                Option.isSome(loomStore) &&
                (yield* loomStore.value.getWorkstream(threadId).pipe(
                  Effect.map((row) => row !== null),
                  Effect.orElseSucceed(() => true),
                ));
              return {
                // A captain's threads see their work through, as threads of the user do.
                subagent:
                  parentId !== null &&
                  !loomChild && // loom:
                  (yield* projectionStore.getThread(parentId)).captain == null,
                captain: captain != null,
              };
```

**U11:**

```ts
      // loom: (P3-17) a Loom thread snapshots its own start of run in captureScopeBaselineLocked,
      // whatever it inherits, so a sibling's edits between its runs stay out of its diff
      if (
        (yield* loomStore
          .getWorkstream(input.scope.threadId)
          .pipe(Effect.orElseSucceed(() => null))) !== null
      ) {
        return false;
      }
```

**U12:** delete `const loomTimeouts = …`, replace the condition's second line by the first three below, and replace the call's tail from `true,`.

```ts
            !oversizedScopes.has(input.scope.id) &&
            !(yield* FiberMap.has(preparations, input.scope.cwd)) &&
            !(yield* hasRepeatedTimeouts(input.scope.cwd)) &&
```

```ts
              Effect.void,
            ).pipe(
              Effect.catchTags({
                VcsUnsupportedOperationError: () => Effect.void,
                // Upstream's capture below decides, and records the refusal.
                VcsCheckpointSizeLimitError: () => Effect.void,
              }),
            );
```

**U14:** the helper's parameters and its `const text`.

```ts
  previousCreatedBy: PromptPart["createdBy"] | undefined,
  session: Pick<ProviderAdapterSessionRuntime, "driver">, // loom:
  environmentId?: EnvironmentId, // loom: thread mentions name their machine
) => {
  const composed = projectComposerContextForProvider({
    text: part.text,
    records: part.context?.records ?? [],
    ...(environmentId === undefined ? {} : { environmentId }), // loom
  });
  const text = session.driver === "pi" ? composed : withMessageSenderNote(part, composed); // loom: pi's adapter prefixes Loom's author label (DL-2074)
```

**U15:**

```ts
// V/ThreadManagementService.ts, after l.48; V/ThreadLaunchService.ts, after l.6
import type { LoomMessageFields } from "@t3tools/contracts/orchestrationV2.loom"; // loom: a scheduled fire's prompt author

// apps/server/src/mcp/toolkits/thread/tools.ts, after OrchestrationThreadSearchMatch, at l.47 (not l.6)
  OrchestrationThreadSearchSource, // loom

// apps/server/src/ws.ts, after l.80
import { isLoomDomainEvent } from "@t3tools/contracts/orchestrationV2.loom"; // loom:
// after ProjectListEntriesError, at l.87
  // loom: out-of-workspace file chips.
  ProjectListAbsoluteDirectoryError,
  ProjectReadAbsoluteFileError,
// after ProjectSearchEntriesError, at l.90
  ProjectLocateFilesError, // loom
// after l.103
import { LOOM_WS_METHODS, LoomWsRpcs } from "@t3tools/contracts/rpc.loom"; // loom: seam 21

// apps/server/src/serverRuntimeStartup.ts l.2, in place of the DEFAULT_MODEL import
import { PI_DEFAULT_MODEL } from "@t3tools/contracts/model"; // loom: replaces upstream DEFAULT_MODEL for the auto-bootstrap default
```

### Left for the integration session

- **Tests that guard the silent edits.** S2a runs these first; each should fail if its edit was missed: `loom/projection/loomProjection.test.ts` ("copies a dispatched history event's log row into loom_thread_history") and `V/Orchestrator.loom.submit.test.ts` (U1); `V/ThreadSettlementService.loom.test.ts` (U2 and hunks 3, 4); `loom/baseline.test.ts` (U11, U12); `loom/handoff/handoff.test.ts` (U4, U5); `V/ProviderEventIngestor.loom.test.ts`; `loom/recovery/loomRecoveryPolicy.test.ts` (the steer clause). Open PR #727 deletes `ThreadSettlementService.loom.test.ts`; if it lands first, the grep for U2 is that edit's only guard.
- **One case worth adding** beside the history one: no sidecar row exists after a commit that was refused. The history test sees the missing event row, not the lost transaction.
- **Type errors that name a wrong side:** `deferred` or `subagent` declared twice; `subagent` or `loomChild` missing; `"subagent"` not a `WatchEndReason`; `true` not assignable to an `Effect` (`CheckpointService.ts`); `sourceThreadId` does not exist (U16); `Scope` left in `McpAppRequests` (U18); `title` and `updatedAt` missing (U17). A `.pipe` error in `server.ts` or `ws.ts` that reports no overload means a 21st step.
- `V/runtimeLayer.loom.test.ts` guards the composer's place in the provide chain. Its three re-points from pull 20 are in; it needs only the barrel codemod and `import * as FetchHttpClient from "effect/http/FetchHttpClient"`.

### Silently merged files in this zone the overlap review should read

- **`V/EventSink.ts`** (no Loom line, upstream only; #69647). `prepareWrite` (l.908) decides which writes go out as one batch. Read it with U1: `projectionReadsStoredRow` is the only gate between Loom's fold and the batched path, and all four callers (l.1185, l.1238, l.1398, l.1700) pass through it. The progress path at l.1130 handles five event types, none of them Loom's.
- **`V/runtimeLayer.ts`**: merged, and the order DL-3745 set holds: `ResourceCleanupService` at l.482, the comment at l.483 to 485, `Layer.provide(LoomSessionComposerLive)` at l.486, `Layer.provideMerge(layerLeaves)` at l.487. The two upstream changes (#64989, #63450) add no provide above it and no second builder of the session manager.
- **`apps/server/src/checkpointing/CheckpointDiffQuery.ts`** l.539 to 557: Loom's one-run diff base is intact, and is again the only one: upstream's own turn-start snapshot is gone.
- **`V/ContextHandoffService.ts`** and `V/ContextHandoffDelivery.ts`: Loom's wording holds, with U16. #66224 now adds the user's comments and excerpts to handed-off history; no tool is named in them.
- **`V/ProviderTurnStartService.ts`** l.4344, `inlineContextLength`: right as merged, nothing to write. It counts what the server puts ahead of the user's text, and Loom puts nothing there: its lines only change the user's text itself. Loom's author label and panel notes are added later, by pi's adapter, which adds their length to the number (DL-4630, `b04-providers-pi.md`). A future Loom line that prefixes text here must go into `context`, not into the message.
- **`V/ShellStream.ts`** l.669 `isNonShellThreadEvent`: upstream now skips shell updates for assistant messages and provider turns on every thread, not only children. Loom's card fields were checked against it: they read tool items, provider threads and user messages, which still publish.
- **`V/RestartContinuation.ts`** l.326: an interrupted `/compact` is now retried (#67005) with its own text, not Loom's. A stashed steer is not lost: reading the stash does not clear it, and Loom's startup pass sees the retry does not carry it and sends it by itself.
- **`V/CheckpointRollbackService.ts`, `V/CheckpointRestoreSafety.ts`, `V/EffectWorker.ts`, `V/ThreadDeletion.ts`, `V/http.ts`, `mcp/McpSessionRegistry.ts`, `mcp/McpInvocationContext.ts`, `mcp/McpHttpServer.ts`, `mcp/toolkits/orchestrator/handlers.ts`, `binCli.ts`, `cli/doctor.ts`**: Loom's lines intact, no change of meaning found.

### Scripted proofs

Save as a file and run it from the root of the resolved tree. It takes about a second and prints one line a check. On the scratch resolution all 41 pass. On the unresolved trial 29 fail. With every hunk on upstream's side and no unmarked edit, the plausible wrong answer, 40 of the 41 fail; the one that still passes guards against the opposite mistake, keeping Loom's old block as well.

```bash
V=apps/server/src/orchestration-v2; S=apps/server/src; M=$S/mcp/OrchestratorMcpService.ts
p() { got=$(eval "$3" | tr '\n' ' ' | sed 's/ $//'); [ "$got" = "$1" ] && echo "ok   $2" || echo "BAD  $2: want $1, got $got"; }
open=$(grep -lE '^<<<<<<< ' $V/{Orchestrator,ProjectionStore,ProviderSessionManager,ThreadSettlementService,ProviderTurnControlService,ProviderTurnStartService,restartSteerPrompt,ProviderEventIngestor,ProviderRuntimeRecoveryService,CheckpointService,PullRequestWatchReactor,RestartContinuation,ShellStream,ThreadLaunchService,ThreadManagementService}.ts $M $S/mcp/toolkits/thread/tools.ts $S/{ws,server,serverRuntimeStartup}.ts); echo "still conflicted: ${open:-none}"
# edits with no marker: the first five are the silent losses
p 1 'U1 Loom tables written in the commit'       "grep -A1 'export const projectionReadsStoredRow' $V/ProjectionStore.ts | grep -c 'touchesLoomProjection(event) ||'"
p 1 'U2 finished root settles once opened'       "grep -c 'lastVisitedAt: fields.lastVisitedAt' $V/ProjectionStore.ts"
p 1 'U11 start-of-run snapshot, every run'       "grep -A12 'if (input.ordinalWithinScope === 0) return false;' $V/CheckpointService.ts | grep -c 'getWorkstream(input.scope.threadId)'"
p 1 'U4 imported fork, dispatch'                 "grep -c 'sourcePoint.providerThreadRef === undefined' $V/Orchestrator.ts"
p 1 'U5 imported fork, turn start'               "grep -c 'sourcePoint.providerThreadRef === undefined' $V/ProviderTurnStartService.ts"
p 1 'U7 no joined steers for pi'                 "grep -c 'session.driver !== \"pi\" &&' $V/ProviderTurnStartService.ts"
p 1 'U12 oversized folder'                       "grep -c 'VcsCheckpointSizeLimitError: () => Effect.void' $V/CheckpointService.ts"
p 2 'U16 fork names its source'                  "grep -c 'readonly sourceThreadId?: ThreadId; // loom' $V/ContextHandoffService.ts"
p 1 'U16 a side chat passes its source (DL-4770)' "grep -c 'sideChatFork ? { sourceThreadId: sourceProjection.thread.id }' $V/Orchestrator.ts"
p 0 'U19 refused-message note'                   "grep -c 'send it again with t3_thread_send' $V/NotificationMailbox.ts"
p 0 'U20, U21 pull request notes'                "grep -c t3_thread_organize $V/pullRequestWatch.ts"
p 0 'U22 unlinked note'                          "grep -A1 'UNLINKED_PULL_REQUEST_NEXT =' $S/mcp/toolkits/pullRequests/tools.ts | grep -c pull_request_merge"
# Orchestrator
p 1 'Orchestrator 3'        "grep -c 'yield. emitEvent(loomBareWorkstreamCreated(thread, command.role, now));' $V/Orchestrator.ts"
p 1 'Orchestrator 4'        "grep -A1 'captain == null &&$' $V/Orchestrator.ts | grep -c 'getWorkstream(command.threadId)'"
p 1 'Orchestrator 5'        "grep -c 'loomContinuationVetoed($' $V/Orchestrator.ts"
p 2 'Orchestrator 6'        "grep -A12 'dispatchMode.type === \"start_if_idle\"' $V/Orchestrator.ts | grep -cE 'LoomDispatchDeferredError|askingProviderThreadId !== undefined'"
p 1 'Orchestrator 7'        "grep -A1 '{ loom: queuedMessage.loom })' $V/Orchestrator.ts | grep -c 'askingProviderThreadId: askingSession.id'"
p 1 'Orchestrator 8'        "grep -c '!hasBlockingPendingRequest(child.runtimeRequests)' $V/Orchestrator.ts"
p 1 'Orchestrator 9'        "grep -A3 'type === \"thread.delegated-from.release\" ||' $V/Orchestrator.ts | grep -c 'isLoomCommand(command), // loom'"
p 0 'Orchestrator 10, U8'   "grep -cE 'Read that thread with t3_thread_read|notifyDroppedSteerSenders' $V/Orchestrator.ts"
# ProjectionStore
p 3 'ProjectionStore 4, 5, U3: strict'  "grep -c 'decodeRows(decodeMessagePayload, threadId)' $V/ProjectionStore.ts"
p 4 'ProjectionStore 4, 5, U3: lenient' "grep -c 'decodeMessageRows(threadId)' $V/ProjectionStore.ts"
p 2 'ProjectionStore 6'     "grep -c 'payload_json LIKE .%\"attachmentId\"%.' $V/ProjectionStore.ts"
p 1 'ProjectionStore 7'     "grep -c 'threadToolOutputImageAttachmentIds(threadId, .{ output }.)' $V/ProjectionStore.ts"
# ProviderSessionManager
p 1 'SessionManager 4, U9'  "grep -c '!loomChild && // loom:' $V/ProviderSessionManager.ts"
p 0 'SessionManager 4: one declaration' "grep -c 'const subagent = yield' $V/ProviderSessionManager.ts"
p 1 'SessionManager 5'      "grep -A1 'has(\"captain\") === captain &&' $V/ProviderSessionManager.ts | grep -c 'client?.access === client?.access'"
p 1 'SessionManager 6'      "grep -c '{ client: documentQueryClient(input.threadId) }' $V/ProviderSessionManager.ts"
# the rest
p 2 'Settlement 3, 4'       "grep -cE 'const result = finishedRoot$|return finishedRoot [?] fresh : yield' $V/ThreadSettlementService.ts"
p 3 'TurnControl 2'         "grep -cE 'environmentId, // loom: thread mentions|driver === \"pi\"|text: captainText,' $V/ProviderTurnControlService.ts"
p 5 'TurnStart 1, 2, U6'    "grep -c 'sourceRun === undefined' $V/ProviderTurnStartService.ts"
p 1 'restartSteerPrompt 2, U14: pi'     "grep -c 'session.driver === \"pi\" ? composed' $V/restartSteerPrompt.ts"
p 1 'restartSteerPrompt 2: machine'     "grep -c 'input.environmentId, // loom' $V/restartSteerPrompt.ts"
p 1 'EventIngestor 2'       "grep -A4 'payload: capToolItemForStorage(' $V/ProviderEventIngestor.ts | grep -c 'toolOutputImageStore.persist('"
p 1 'RuntimeRecovery 2'     "grep -A4 'run.id !== loomStashedRunId' $V/ProviderRuntimeRecoveryService.ts | grep -c '!isDelegatedResultItem(candidate) &&'"
p 1 'ShellStream 1'         "grep -c '&& !isLoomStepBoundary(event)' $V/ShellStream.ts"
p 4 'McpService 2'          "grep -c 'SCHEDULING_CAPABILITIES); // loom' $M"
p 2 'McpService 4'          "grep -c 'promptAuthorThreadId: parent?.thread.id' $M"
p 1 'McpService 5'          "grep -A4 'let wakesCaller' $M | grep -c 'hasBlockingPendingRequest('"
p 1 'server 1: Loom search' "grep -c 'ThreadSearchLoom.layer.pipe' $S/server.ts"
p 0 'server 1: not upstream'  "grep -c '^      ThreadSearch.layer,' $S/server.ts"
p 1 'startup 3'             "grep -c 'runStartupPhase(\"loom.recovery\", loomStartupRecovery)' $S/serverRuntimeStartup.ts"
```

<!-- tests in this zone: appended below by the server-platform thread -->
