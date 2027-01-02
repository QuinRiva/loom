## Appendix B.6: web chat, composer, timeline (25 files, 46 hunks, 261 `loom:` lines)

Owner: the **S1 chat lane** (with B.7), every row and unmarked edit here. Read it with the common rules of the runbook. "@line" and "trial l." are lines of the unresolved trial file and move as hunks resolve; `C/` is `apps/web/src/components/chat/`, `W/` is `apps/web/src/`. Both sides of every hunk were read in full. Every row and edit below was then applied by script to a scratch copy (`.artifacts/pull21-measure/resolved/webchat/tree`, script `resolve.py` beside it): the 35 files there parse, use no undeclared name and no unused import, and pass all 43 scripted proofs. The path scanner, the `!` trigger and the file-preview links were also run in plain Node. No type check, test or browser ran.

Every `loom` line of `origin/main` in these 25 files is present in the trial, inside or outside a marker. The work is the 46 hunks and **18 unmarked edits**. Gate 1 reads **20 hunk rows and 8 unmarked edits**, all marked **reads**, through the one script at the end.

**The worst losses in this zone have no conflict marker.** In the order they would hurt:

1. **Typing `!` would never open the thread menu** (#64672; DL-4650; edits U1 to U3). Resolving `composer-logic.ts` correctly is not enough. The composer no longer takes its open menu from the detector Loom wraps: it now asks two functions in client-runtime, which call the shared detector and know no `!`. The code gives type errors, and the easy way to silence them (a cast) leaves the menu dead.
2. **Links in a rendered Markdown file would go** (#65162; DL-4652; edit U4). A `.md` file's preview is now parsed by code that never sees Loom's two link flags, so `#123` and bare file paths in it become plain text. Nothing fails.
3. **A bare file name in a reply would stop finding its file** (#65893; DL-4653; edit U6). Upstream deleted the two maps Loom read "which folders does this message name" from. Passing empty maps compiles.
4. **The chat's path finder lost its patterns** (#62883; DL-4553, DL-4654; edit U5).
5. **"Show me where this happened" would not open a folded turn** (#63910; edit U9), and the query thread's "Author thread" button has lost its handler (#62957; edit U11).

Two things are decisions as much as merges: **where a clicked file opens** (`ChatMarkdown.tsx` hunk 1, DL-4515), and **paths in the text of pull requests and issues**, which upstream now leaves as text (DL-4651).

Hunks with upstream's captains code on upstream's side: `ChatView.tsx` @1331 and @3129, `TimelineAssistantRows.tsx` @41, `useComposerMenuItems.ts` @371, `usePendingThreadRequests.ts` @358, `composer-logic.ts` @49. It is taken as shipped and stays switched off (DL-4512).

Open Loom PR #727 edits three of the test files here (`composer-logic.test.ts`, `composerDraftStore.test.ts`, `lib/composerContextRecords.test.ts`). If it lands first, take what is left of each conflict by the same rows.

### Paths in this zone

- `W/components/ChatMarkdown.tsx` · 6 hunks · 5/8@1236 3/2@1476 33/4@1547 4/3@1898 2/1@2488 4/1@2628
- `W/components/ChatView.tsx` · 8 hunks · 1/4@776 5/9@1331 12/92@3129 3/12@4247 2/1@4347 4/1@4667 25/1@4734 6/6@4960
- `C/ThreadNow.tsx` · 3 hunks · 2/5@12 5/7@126 5/8@154
- `C/ThreadWorkspaceDialog.tsx` · 3 hunks · 2/0@36 3/0@48 9/7@81
- `C/MessagesTimeline.tsx` · 2 hunks · 18/0@143 4/2@1988
- `C/ExpandedImageDialog.tsx` · 2 hunks · 2/1@46 2/2@431
- `W/composer-logic.ts` · 2 hunks · 6/5@28 2/2@49
- `W/reviewCommentContext.ts` · 2 hunks · 0/3@9 2/2@145
- `C/ChatComposer.tsx` 11/5@1681 · `C/ComposerFooterControls.tsx` 7/4@1 · `C/ComposerPendingUserInputPanel.tsx` 62/63@283 · `C/FileTagChip.tsx` 2/1@2 · `C/RightPanelSurfaceContent.tsx` 16/8@45 · `C/TimelineAssistantRows.tsx` 3/5@41 · `C/TimelineUserMessageRow.tsx` 11/0@1161 · `C/UserMessageContextChips.tsx` 3/4@147 · `C/useComposerMenuItems.ts` 2/11@371 · `C/usePendingThreadRequests.ts` 6/5@358 · `W/markdown/wordsHast.ts` 2/2@1026: 1 hunk each
- Tests: `C/AssistantCitationChip.browser.test.tsx` 3/2@1 1/1@15 · `C/MarkdownThreadLink.browser.test.tsx` 80/41@217 · `C/ThreadRelationshipsControl.browser.test.tsx` 1/1@84 · `W/composer-logic.test.ts` 133/0@245 · `W/composerDraftStore.test.ts` 12/2@41 · `W/lib/composerContextRecords.test.ts` 2/0@4

### Per-hunk doctrine

#### `W/components/ChatMarkdown.tsx` (6 hunks)
Upstream: #63563 opens a clicked file in a pop-up over the chat; #63665 leaves paths in issue and pull request text alone and renames the `sourceControlMedia` option to `sourceControlContent`; #65893 keeps the shared renderer state still while a reply streams; #65892 treats a closed code fence as finished before the reply is; #62890 finds the right project for a `#number` in a borrowed host; #63559 selects a whole code snippet on double-click; #63464 and #62421 add two parse flags. Loom: document links that follow a signed document to its author, chips checked against the disk, links for bare paths in prose and code blocks, project reference links.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1236 | 5/8 | #63563: a folder goes to the side panel, any other file through `openFileLink` | `openAt` calling `openDocumentLink` for every file | D (DL-4515) | The 14 lines under "ChatMarkdown hunk 1" below, and edit U7's import | **reads**: upstream's side compiles; plans and recaps then open in the pop-up, where the move to the author's thread never happens. Loom's side compiles and ignores the new setting |
| 2 @1476 | 3/2 | #63665 `sourceControlContent,` | the verified chip, `unanchoredInlineCodeChip`, the old option name | U+E | `fileLinkChip: verifiedFileLinkChip, // loom: verified chips` / `unanchoredInlineCodeChip, // loom` / `sourceControlContent,` | **reads**: upstream's `fileLinkChip,` compiles and chips for deleted files look alive |
| 3 @1547 | 33/4 | #63559 `selectInlineCode` | `ProseFilePath` with its comment | U | Upstream's 4 lines, a line `}`, a blank line, then Loom's 33. The `}` below the marker now closes Loom's function | no |
| 4 @1898 | 4/3 | #62890 `: href;` and `resolvedProjectId` | `: null;` and the two lines that try any issue link as a pull request | U | Loom's 4 lines, then upstream's last 2 (`const resolvedProjectId =` and the line after). Upstream's `: href;` goes | **reads**: `: href;` with Loom's lines compiles and every link in chat asks to be confirmed as a pull request |
| 5 @2488 | 2/1 | #65892 `isStreaming={isStreaming && !isClosedCodeFence(node, text, codeBlock.code)}` | `decorateCodeBlock={decorateCodeBlock}` | D | Upstream's line, then `decorateCodeBlock={isStreaming ? undefined : decorateCodeBlock} // loom: in-fence path links`. A closed block now stops "streaming" early, when no path in it has been checked yet | **reads**: upstream's side compiles and paths in code blocks are not links |
| 6 @2628 | 4/1 | #63464, #63665, #62421 add `questions`, `localFileLinks`, `mathSearch` to the cache key | the reference linker's id and `loomProsePaths` in the key | D | Loom's first 3 lines, then the `key` line under "ChatMarkdown hunk 6" below | **reads**: a flag missing from the key compiles and serves one message's parse to another |

ChatMarkdown hunk 1:

```ts
    if (isDirectory) {
      useRightPanelStore
        .getState()
        .openFile(threadRef, resolvePanelFilePath(threadRef, panelPath, cwd));
      return;
    }
    const openAt = (path: string) => {
      const target = resolvePanelFilePath(threadRef, path, cwd);
      // loom: a document opens in the side panel, where it takes comments, and a signed one
      // follows its author (openDocumentLink); any other file opens where upstream puts it.
      if (isMdxPreviewFile(target)) openDocumentLink(threadRef, target, { line: fileLinkMeta.line });
      else openFileLink(threadRef, target, fileLinkMeta.line);
    };
```

Checked against the code: `openDocumentLink` (`W/loom/openDocumentLink.ts`) opens the panel and then waits up to eight seconds for the panel to report the document drawn before it moves to the author; only the document view in `FilePreviewPanel.tsx` reports that, and `restoreRightPanel` undoes a panel, not a pop-up. So documents need the panel whatever the setting says. Opening one from inside the pop-up is safe: the pop-up closes itself when something opens in the panel behind it.

**Loom's other callers keep the panel, with no edit.** `UserMessageContextChips.tsx` (a file mentioned in Carl's own message): upstream's line there is still `openFile`, the panel, so `openDocumentLink` differs only for documents. `ControlDigestCard.tsx` l.219 to 225 and l.314 (a report named on a control card): reports sit outside the workspace, and the pop-up has no way to open such a path. `DocumentQueryHeader.tsx`, `WorkstreamPanel.tsx`, `AbsoluteDirectoryPanel.tsx`, `threadSearchSwitches.ts`, `reviewFollowStore.ts`: panel by purpose. Chips and scanned paths in replies all go through hunk 1. Rendered Markdown outside the timeline and the composer gets the panel by upstream's own default.

ChatMarkdown hunk 6:

```ts
  const key = `${+flags.math}${+flags.breaks}${+flags.escapeHtml}${+flags.insights}${+flags.questions}${+flags.speechOffsets}${+flags.localFileLinks}${+flags.mathSearch}${+!!flags.loomProsePaths}:${linker ? referenceLinkerIds.get(linker) : ""}`;
```

#### `W/markdown/wordsHast.ts` (1 hunk)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1026 | 2/2 | #63665 `localFileLinks`; #65121 makes `file://` addresses links (`href`, `isDrivePath`) | no path chips here when Loom's prose scan is on | D | `// loom: with the prose path scan on, it links absolute paths too, in place rather than as a chip.` / `const paths =` / `walk.options.localFileLinks === false \|\| walk.options.loomProsePaths` / `? []` / `: absoluteFilePathMatches(value);` / `for (const { index, path, href, isDrivePath } of paths) {` | **reads**: upstream's side compiles and an absolute path in prose becomes a file-name chip, checked by nobody |

#### `W/components/ChatView.tsx` (8 hunks)
Upstream: #63851 and #67540 stop tool calls re-rendering the whole chat (the panel, the details and the pop-up now read the workspace state themselves, in `C/ThreadWorkspaceReaders.tsx`); #65749 shows why a thread could not be read; #61613 removes the pending hand-off row; #69954 keeps "Scroll to end" while Find is open; #62957 names where a thread came from; captains. Loom's other 40 lines merged and read nothing upstream stopped passing: `timelineEntries`, `isSendBusy`, `serverThread` and `threadStatusLine` mean what they did.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @776 | 1/4 | #63851 `serverPendingRequests` | `readServerThreadStable` (header menu) | U | Both, Loom's line first | no |
| 2 @1331 | 5/9 | captains' counts | the query thread's wait, and seeding of promoted comments | U | Both, Loom's 5 lines first | **reads**: `useSeedPromotedQueryComments` returns nothing, so losing it compiles and promoted comments never reach the composer |
| 3 @3129 | 12/92 | #62957 `originLink`; captains' callbacks | `archivedAt`, `loomThreadStatusLine` | U | Both, Loom's 12 lines first | no (both are used below) |
| 4 @4247 | 3/12 | #61613 removes `{pendingHandoff}`, adds the merge-back row; captains' `shownWorkNow` | `{loomThreadStatusLine /* loom: archived roots */}` | D | Upstream's 12 lines with the last one, `{threadStatusLine}`, replaced by Loom's. Loom's `{pendingHandoff}` and one-line `<ThreadNow>` go | **reads**: upstream's side compiles and an archived root no longer says so |
| 5 @4347 | 2/1 | #63851 `<ThreadRightPanelSurfaceContent` | `loomThreadShell={activeThreadShell}` | E | Upstream's tag, then Loom's `loomThreadShell={activeThreadShell} // loom: goal tasks surface`. The new wrapper passes unknown props through | no (required) |
| 6 @4667 | 4/1 | #65749 `loadError={threadLoadError}` | `threadRef={routeThreadRef}` | D (DL-4655) | `<ThreadSyncStatus` / `phase={shownThreadSyncPhase}` / `loadError={threadLoadError}` / `syncError={threadSyncError} // loom: sync-error diagnostic` / `/>` | **reads** (with `ThreadNow.tsx`) |
| 7 @4734 | 25/1 | #69954 `{showScrollToBottom && (` | the staged kickoff and brief cards | U | Loom's first 24 lines, then upstream's line. Not Loom's last line (`&& !isThreadFindActive`) | **reads**: upstream's side compiles (lint only) and a staged root has no Launch card |
| 8 @4960 | 6/6 | #65749 `threadLoadError !== null ? gt\`Could not load conversation\` :` | `queryForkWaiting ? gt\`Forking the author once its turn ends\` :` | U | Upstream's 6 lines, then, one level deeper, `: queryForkWaiting // loom: query thread` / `? gt\`Forking the author once its turn ends\``; the merged `: projectCloneSendBlockReason))` follows | **reads**: upstream's side compiles and a message typed while the fork waits starts an empty session |

#### `C/ThreadNow.tsx` (3 hunks)
This file's silent merge last pull put an error object on screen and would have taken the chat down (DL-4240), so read the whole function after resolving, not the hunks. Upstream #65749 now does most of what Loom's lines did: a thread that fails its **first** load says "Could not load conversation" and why. What it still does not say is why a **later** resync failed, with messages on screen. Loom keeps that half only (DL-4655), and takes the error as a prop, because `ChatView` already holds it.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @12 | 2/5 | #65749 imports `threadErrorText`, `ThreadSyncError`, `ThreadSyncPhase` | the same, two lines | Superseded | Upstream's 5 lines. Delete trial l.23 and l.24 below (`ScopedThreadRef` from the barrel, `useThreadError`) | no |
| 2 @126 | 5/7 | `loadError` prop, `gt` | `threadRef` prop | D | Upstream's 7 lines, with Loom's `syncError` after each `loadError` line, as in the shape below. Delete trial l.142 to 146 (the 4-line comment and `const syncError = useThreadError(threadRef);`) | **reads** |
| 3 @154 | 5/8 | the load error in place of the label | the reason beside the label | D | As in the shape below | **reads**: upstream's side compiles and a failed resync gives no reason; `{syncError}` or `{loadError}` rendered directly crashes the chat view |

The whole function:

```tsx
export function ThreadSyncStatus({
  phase,
  loadError,
  syncError, // loom: sync-error diagnostic
}: {
  readonly phase: ThreadSyncPhase;
  /** Why the thread has no messages to show; null once any have loaded. */
  readonly loadError: ThreadSyncError | null;
  readonly syncError: ThreadSyncError | null; // loom: why a resync failed with messages on screen
}) {
  const gt = useGT();
  const m = useMessages();
  return (
    <div
      className={cn(lineClassName, "pb-0")}
      role={phase === "failed" ? "alert" : "status"}
      data-composer-sync-status={phase}
    >
      {phase === "failed" ? <CircleAlertIcon aria-hidden /> : <RefreshCwIcon aria-hidden />}
      {loadError === null ? (
        <>
          <span className="truncate">{threadSyncLabel(phase, m)}</span>
          {/* loom: the failed resync's reason; an error object is never rendered itself (DL-4240) */}
          {syncError === null ? null : (
            <span className="min-w-0 truncate text-muted-foreground/70">
              {threadErrorText(syncError, m)}
            </span>
          )}
        </>
      ) : (
        <span dir="auto" className="min-w-0 wrap-break-word">
          {gt`Could not load conversation`}{" "}
          <span className="ms-0.5 text-muted-foreground/60 light:text-muted-foreground/80">
            {threadErrorText(loadError, m)}
          </span>
        </span>
      )}
    </div>
  );
}
```

#### `C/ThreadWorkspaceDialog.tsx` (3 hunks)
#70332 lets a side chat continue without a project, so `canLeaveProject` is gone (from `ChatView.tsx` too, merged). Loom's refusal for a thread with sub-threads stays (DL-3252, DL-4567).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @36 | 2/0 | #70332 | `canLeaveProject,` `workstreamRoot, // loom` | D | `workstreamRoot, // loom` only | no |
| 2 @48 | 3/0 | #70332 | `canLeaveProject`'s type, Loom's doc line and type | D | Loom's last 2 lines only | no |
| 3 @81 | 9/7 | #70332 the button, always | the button unless a root | D | `{workstreamRoot ? null : ( // loom: a root cannot leave its project`, upstream's 7 lines, `)}` | **reads**: upstream's side compiles (lint only) and offers a move the server refuses |

#### `C/MessagesTimeline.tsx` (2 hunks)
#65966 (speed): one zero-height probe in the list's footer now measures the chat column (trial l.2023), instead of an observer on every row; `HandoffTimelineRun` is no longer used here. Loom's receipts, jump hold, context rail and width publishing merged and still sit in the right functions.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @143 | 18/0 | import of `HandoffTimelineRun` removed | Loom's 17 import lines, then that import | D | Loom's first 17 lines; not the last, `import { type HandoffTimelineRun } from "./V2LifecycleRow";` | no |
| 2 @1988 | 4/2 | #65966 drops `ref={observeLaneWidth}` from the row; the clipped class stays | no clipping, so wide tables can run past the column (R82) | D | Loom's last 3 lines (two comment lines and `className={TIMELINE_ROW_CLASS_NAME}`). Not `ref={observeLaneWidth}` | **reads**: upstream's side compiles and cuts wide tables; keeping the `ref` compiles and brings back an observer per row |

#### `C/ExpandedImageDialog.tsx` (2 hunks)
Loom #747 pins comments on images; upstream #70185 keeps a zoomed image where it was after a cancelled drawing.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @46 | 2/1 | `useOwnerWindow` import | two pin imports | U | Upstream's line, then Loom's 2 | no |
| 2 @431 | 2/2 | `zoomableImageRef.current?.rememberPan(); setEditing(true);` | an open note settles before drawing | D | `// loom: drawing hides the pins, so an open note settles first` / `const draw = () => {` / `zoomableImageRef.current?.rememberPan();` / `setEditing(true);` / `};` / `if (pins.settle(draw)) draw();` | **reads**: upstream's side compiles and "Draw on image" throws away a note being typed |

#### `C/ComposerPendingUserInputPanel.tsx` (1 hunk)
The question card. The 63 lines are upstream's old header, indented once inside `{showHeader ? ( … ) : null}` (captains). Nothing else in it changed; the card keeps upstream's radios (DL-4030). Loom's rule that the last question waits for Send merged.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @283 | 62/63 | captains `showHeader` | the folded question as plain text (DT-36); the question's age | D | Upstream's 63 lines with two changes: `{activeQuestion.question}` inside the second `<span>` becomes `{markdownPlainText(activeQuestion.question) /* loom: markdown body (DT-36) */}`; straight after `<ComposerBanner.Actions className="gap-0">` add `<PendingQuestionAge createdAt={prompt.createdAt} /> {/* loom: S4 */}` | **reads**: upstream's side compiles (lint only); a folded question shows raw Markdown and no age |

#### `W/composer-logic.ts` (2 hunks)
Last week's wrapper (DL-4028) still has its home: shared's detector is where it was and `detectComposerTrigger` merged whole at trial l.311. What moved is everything after detection (edits U1 to U3).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @28 | 6/5 | the plain re-export | the widened trigger | D (DL-4650) | `// loom: \`thread\` is the \`!\` thread-reference trigger (DL-750); the web composer wraps shared's detector.` / `export type ComposerTrigger =` / `\| SharedComposerTrigger` / `\| (Omit<SharedComposerTrigger, "kind"> & { kind: "thread" });` / `export type ComposerTriggerKind = ComposerTrigger["kind"];` / Loom's last line (`// loom: \`/handoff\` and \`/retro\` are …`). A union, not last week's interface: the code can then rule `thread` out before it calls client-runtime, with no cast | **reads**: upstream's side removes the `!` menu |
| 2 @49 | 2/2 | `"captain"`, `"wrapped"` | `"handoff"`, `"retro"` | U | `\| "captain"` / `\| "wrapped"` / `\| "handoff"` / `\| "retro";` | no |

#### `W/reviewCommentContext.ts` (2 hunks)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @9 | 0/3 | #68947 `TextDocument`; #64051 module imports | none here: Loom's import is trial l.1 to 7, above the marker | E | Upstream's 3 lines, then `import { LoomImagePin } from "@t3tools/contracts/composerContext.loom"; // loom: pins on images` / `import { PlanCommentAnchor } from "@t3tools/contracts/plan"; // loom:` / `import { ThreadId } from "@t3tools/contracts/baseSchemas"; // loom: query-thread link on promoted mdx-anchor comments`. Delete l.1 to 7 | no |
| 2 @145 | 2/2 | #68947 `contents: string \| FileCommentDocument;` | return type `LineReviewCommentContext` | U | `contents: string \| FileCommentDocument;` / `}): LineReviewCommentContext {` | no |

#### One hunk each

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `C/ChatComposer.tsx` @1681 | 11/5 | #64672 settles the open search; #69469 moves the highlighted row out of React state | the `!` menu's closing rule, and the old menu state | D (DL-4650) | Upstream's 5 lines. Loom's rule moves into `isComposerMenuShown` (U2); its `composerMenuOpen` and the rest already follow the marker in upstream's form | no (Loom's side no longer compiles) |
| `C/ComposerFooterControls.tsx` @1 | 7/4 | #64051, #65166 | `ScopedThreadRef` for the meter | E | Upstream's first 3 lines, `import type { ScopedThreadRef } from "@t3tools/contracts/environment"; // loom: the meter's spend block`, upstream's 4th | no |
| `C/FileTagChip.tsx` @2 | 2/1 | #64051 | `MessagesSquareIcon` import | U | Upstream's line, then Loom's second | no |
| `C/RightPanelSurfaceContent.tsx` @45 | 16/8 | #62513 `lazyPanel` shows a panel as soon as its code loads | four Loom panels | U | Upstream's 8 lines, then Loom's last 8 (from `// loom: the fork-only right-panel surfaces`). They keep `lazy`, which the file still imports; see follow-ups | no |
| `C/TimelineAssistantRows.tsx` @41 | 3/5 | captains `CaptainTimelineContext` | two imports | U | Upstream's 5 lines, then Loom's last 2 | no |
| `C/TimelineUserMessageRow.tsx` @1161 | 11/0 | #62957: the sender's name is now the link | the old "Open thread" button (upstream's own), then `RowFigure` | D | Loom's last 3 lines only (`<RowFigure` … `/>`) | **reads**: upstream's empty side compiles (lint only) and the context figure on Carl's messages goes |
| `C/UserMessageContextChips.tsx` @147 | 3/4 | #70751 `resolveLiteralFilePath`, `mayEndInPosition` | `openDocumentLink` | U | Loom's first line, then upstream's 4. The `onClick` below stays Loom's | no |
| `C/useComposerMenuItems.ts` @371 | 2/11 | captains `/captain` item | `/handoff` and `/retro` items | U | Upstream's 11 lines, then Loom's 2 | **reads**: upstream's side compiles and both commands leave the menu |
| `C/usePendingThreadRequests.ts` @358 | 6/5 | captains filters a captain's questions | Loom's questions go to the rail | D | `const openQuestions = serverProjection?.thread.captain` / `? composerQuestions(pendingRequests.userInputs)` / `: pendingRequests.userInputs;` / `// loom: Loom asks go to the open-questions rail, never upstream's composer panel.` / `const allPendingUserInputs =` / `openQuestions.length === 0 ? NO_PENDING_USER_INPUTS : derivePendingUserInputs(openQuestions);` / `const { loomQuestions, pendingUserInputs } = splitLoomQuestions(allPendingUserInputs);` | no (the rail's names are read below) |

#### Tests (T)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `C/AssistantCitationChip.browser.test.tsx` 1 @1 | 3/2 | #64051 | two imports for the image-pin case | E | Loom's first 2 lines, then upstream's 2 | no |
| same, 2 @15 | 1/1 | none | `page` beside `userEvent` | U | Loom's line | no |
| `C/MarkdownThreadLink.browser.test.tsx` @217 | 80/41 | #62970 unrolls a one-row table | the same case, with Loom's edit in a branch that never ran | T | Upstream's side. The dropped Loom lines sat under `if (legacy)`, and `legacy` is always false. Loom's mocks above and the "Saved thread" case below stay | no |
| `C/ThreadRelationshipsControl.browser.test.tsx` @84 | 1/1 | #64832 `useExcludedSubagentIds` | `readThreadShell` stub | U | Both, Loom's first | no |
| `W/composer-logic.test.ts` @245 | 133/0 | #67642 removes the detector's tests (shared has its own) | one Loom case in the middle of them | T (DL-4656) | Upstream's empty side. The Loom case moves to a file of its own, edit U18 | no |
| `W/composerDraftStore.test.ts` @41 | 12/2 | #64051 | `imagePinCommentFields` import | E | Upstream's 2 lines, then Loom's last line | no |
| `W/lib/composerContextRecords.test.ts` @4 | 2/0 | #64051 | `ReviewCommentContextRecord`; `ThreadId` | E | Loom's first line only. `ThreadId` is imported at l.1 | no |

### Unmarked files

Trial line numbers. Each was applied in the scratch copy; where the text is long, that copy is the exact wording. "Type check" in the last column means the S2 check would name it anyway; **reads** means it would not, or that the easy fix loses the behaviour.

| Edit | File and line | Exact edit | Why | Gate 1 |
| --- | --- | --- | --- | --- |
| U1 | `C/useComposerTriggerState.ts` l.3 to 7; `W/composer-logic.ts` l.16 and after l.333 | The hook imports `continueComposerTrigger`, `resolveActiveComposerTrigger` and `type ComposerTrigger` from `"../../composer-logic"` instead of client-runtime (one `// loom:` line above). `composer-logic.ts` gains the two wrappers under "The `!` wrappers" below | DL-4650: typing and key presses go through client-runtime, which has no `!` | **reads** |
| U2 | `W/composer-logic.ts` l.59, first lines of `isComposerMenuShown` | `// loom: the \`!\` query spans spaces, so its menu closes once nothing matches (DL-750).` / `if (trigger?.kind === "thread") return itemCount > 0;` | Loom's rule from the `ChatComposer.tsx` hunk. Here the key handler (`composerCommandKey.ts` l.273) follows it too. Without it a stray `!` in prose holds an empty menu open and eats Escape and arrows | **reads** |
| U3 | `C/useComposerMenuItems.ts` l.514 to 518 | `const { items, trigger: settledTrigger } =` / `composerTrigger?.kind === "thread"` / `? { items: results, trigger: composerTrigger } // loom: \`!\` has no search to settle (DL-750)` / `: settleComposerSearch({ … });` | `settleComposerSearch` takes shared's trigger | type check |
| U4 | new `W/loom/linkFileMarkdown.ts`; `W/components/ChatMarkdown.tsx` l.177 and l.2898 to 2903 | The module below. Import it after `useReferenceLinkRules`. Then `const fileTree = tree && linkFileMarkdown(tree, compileReferenceLinks(referenceLinkRules));` under a `// loom:` line, and `fileTree` for `tree` in the `linkRevision` line, in `const sources = … ? (` and in `renderHastWithIslands(…)` | DL-4652: `markdownPieces.ts` (#65162) parses `.md` files itself and hands `ChatMarkdown` finished trees | **reads** |
| U5 | `W/loom/chatPathScan.ts` l.2 to 6 and l.23 to 52 | Import `{ extractTerminalLinks }` only; `matchTextPathSpans` as below | DL-4654, with b09 taking `links.ts` whole (DL-4553) | **reads** |
| U6 | `W/loom/verifiedFileChips.tsx` l.22 and l.231 to 239; `ChatMarkdown.tsx` l.1455 and l.1460 | `messageDirectoryBasesKey(sourcesKey, cwd, baseDir, homeDirectory)` as below; in `ChatMarkdown`, a `directoryBasesKey` constant as below, and `basesKey: directoryBasesKey,` | DL-4653 | **reads** |
| U7 | `ChatMarkdown.tsx` l.176 and l.1434 to 1438 | After l.176: `import { isMdxPreviewFile } from "./files/filePreviewMode"; // loom: document links`. In `openScannedPath`: `openFileInPanel(meta, meta.workspaceRelativePath === null ? meta.filePath : projectPanelPath(meta.workspaceRelativePath), false)`, the last argument marked `// loom: only a confirmed regular file is linked` | hunk 1's test; `openFileInPanel` takes `isDirectory`, and #64586 maps a folder really named `~` | type check |
| U8 | `ChatMarkdown.tsx` l.1426 and l.2896 | `text: sourceControlContent ? "" : text, // loom: an issue's or PR's paths are its author's`; `loomProsePaths: !componentState.sourceControlContent, // loom: bare path links …` | DL-4651. With `true` left in place, a path in a pull request's text is a link while the same path in backticks is not | **reads** |
| U9 | `C/MessagesTimeline.tsx` l.997 | `setRunFolds((folds) => expandRunFold(folds, runId));` | #63910 replaced `setExpandedRunIds`. `expandRunFold` is imported | **reads** |
| U10 | `C/ChatComposer.tsx` l.2829 | `clearComposerHighlight();` | #69469 removed `setComposerHighlightedItemId`; this is in the `/handoff`, `/retro` branch | type check |
| U11 | `C/ChatHeader.tsx` l.72 and l.103; `W/components/ChatView.tsx` l.4533; `C/ChatHeader.browser.test.tsx` l.47 and l.111 | Interface, after `onOpenOrigin: () => void;`: `onOpenThread: (threadId: ThreadId) => void; // loom: a query thread's author`. Destructure, after `onOpenOrigin,`: `onOpenThread, // loom`. `ChatView`, after `onOpenOrigin={openOriginStable}`: `onOpenThread={onOpenRelatedThreadStable} // loom: a query thread's author`. Test: `onOpenThread={() => {}} // loom` in both headers, and `readRouteThread={() => null} // loom` in the second | #62957 replaced the prop with `onOpenOrigin`, which opens the thread this one came **from**. Loom's chip opens the **author** the query was forked from, which can be another thread, so it needs the id. `onOpenRelatedThreadStable` is what upstream's own origin link calls | **reads**: `onOpenOrigin` in its place compiles and can open the wrong thread |
| U12 | `C/MarkdownThreadLink.tsx` l.18 | Above it, upstream's line back: `import { configuredHostedAppUrl } from "../../hostedPairing";` | upstream's new `threadLinkOrigins` (l.34) calls it, and Loom had removed the import. It only recognises addresses; copied links still use `shareOrigin()` (DL-3520) | type check; until then any thread link throws |
| U13 | `W/composerDraftStore.ts` l.2719 | `as Types.DeepMutable<ReviewCommentContext>` | #64050 | type check |
| U14 | `W/reviewCommentContext.ts` l.110 | `export function fileReviewCommentMatches(` / `comment: ReviewCommentContext,` / `contents: string,` / `): comment is LineReviewCommentContext {` / `if (comment.kind !== "line") return false; // loom: only a line comment quotes the file's lines` | new upstream function (#64286) that reads line fields. As a type guard it also fixes its caller, `files/fileCommentAnnotations.ts` l.196 to 205, with no edit there | type check |
| U15 | `W/loom/pendingUserInputLoom.tsx` l.7 and l.16 to 18 | Import `parseTimestampDate` instead; body below | `formatElapsedDurationLabel` is gone. Upstream's nearest, `formatCompactRelativeTime` in `@t3tools/client-runtime/relative-time`, says "now" and shows an impossible date as a blank; the six lines keep today's text exactly | type check |
| U16 | `C/ExpandedImageDialog.tsx` l.301 | `if (eventDetails.reason === "escape-key") {` / `eventDetails.event.preventDefault(); // loom: as for drawing, below` / `pins.escapePopup();` / `}` | #63713 gives the image view a browser "close" watcher on Android; #66061 had to add this line to its own Escape case eight lines further down, or the whole view closes with the note | no (Android only) |
| U17 | `C/ThreadNow.tsx` l.23, l.24, l.142 to 146 | delete, as its rows say | | with the rows |
| U18 | new `W/composer-logic.loom.test.ts` | from the scratch copy (42 lines, two cases) | DL-4656 | no |

The `!` wrappers (U1). Above the `mentions` import in `composer-logic.ts`:

```ts
import {
  continueComposerTrigger as continueSharedComposerTrigger,
  resolveActiveComposerTrigger as resolveSharedActiveComposerTrigger,
} from "@t3tools/client-runtime/composer-editor/trigger-continuation"; // loom: wrapped for the `!` trigger
```

After `detectComposerTrigger`:

```ts
/** loom: client-runtime's continuation, then the `!` thread trigger it cannot see (DL-750). */
export function continueComposerTrigger(input: {
  readonly previous: {
    readonly text: string | null;
    readonly cursor: number;
    readonly trigger: ComposerTrigger | null;
  } | null;
  readonly text: string;
  readonly cursor: number;
}): ComposerTrigger | null {
  const { previous, text, cursor } = input;
  const active = previous?.trigger ?? null;
  const continued = continueSharedComposerTrigger({
    previous: previous && { ...previous, trigger: active?.kind === "thread" ? null : active },
    text,
    cursor,
  });
  if (continued !== null) return continued;
  const detected = detectComposerTrigger(text, cursor);
  return detected?.kind === "thread" ? detected : null;
}

/** loom: client-runtime's check that the open trigger is still at the caret, `!` included (DL-750). */
export function resolveActiveComposerTrigger(
  active: ComposerTrigger | null,
  text: string,
  cursor: number,
): ComposerTrigger | null {
  if (active?.kind !== "thread") return resolveSharedActiveComposerTrigger(active, text, cursor);
  const detected = detectComposerTrigger(text, cursor);
  return detected?.kind === "thread" && detected.rangeStart === active.rangeStart ? detected : null;
}
```

Run key by key in Node: `see !pull 9` stays one open query; `see !pull 9 @My File` hands over to upstream's file search, which keeps its new habit of staying open across spaces; `!Fix $5`, `!Fix /tmp/x`, `see !Fix @a.ts:12` and `hi! there` open nothing, as today.

Links in a file preview (U4), `W/loom/linkFileMarkdown.ts`:

```ts
/**
 * loom: a Markdown file's preview renders trees that `markdownPieces` parsed, which never sees
 * ChatMarkdown's parse flags, so project reference links and bare prose paths are added here.
 */
import { type ReferenceLinker, splitReferenceLinks } from "@t3tools/client-runtime/reference-links";
import type { ElementContent, Root } from "hast";

import { rehypeChatFilePaths } from "./chatPathScan";

const UNLINKED_TAGS = new Set(["a", "code", "pre", "svg"]);

const linkedTrees = new WeakMap<
  Root,
  { readonly linker: ReferenceLinker | null; readonly tree: Root }
>();

function linkReferences<Node extends ElementContent | Root["children"][number]>(
  children: readonly Node[],
  linker: ReferenceLinker,
): (Node | ElementContent)[] {
  return children.flatMap((child): (Node | ElementContent)[] => {
    if (child.type === "text") {
      return (
        splitReferenceLinks(child.value, linker)?.map(({ text, url }): ElementContent =>
          url === undefined
            ? { type: "text", value: text }
            : {
                type: "element",
                tagName: "a",
                properties: { href: url },
                children: [{ type: "text", value: text }],
              },
        ) ?? [child]
      );
    }
    if (child.type === "element" && !UNLINKED_TAGS.has(child.tagName)) {
      child.children = linkReferences(child.children, linker);
    }
    return [child];
  });
}

/** One copy per tree and rule set, so a render leaves the piece's DOM, and a selection in it, alone. */
export function linkFileMarkdown(tree: Root, linker: ReferenceLinker | null): Root {
  const known = linkedTrees.get(tree);
  if (known?.linker === linker) return known.tree;
  const copy = structuredClone(tree);
  if (linker) copy.children = linkReferences(copy.children, linker);
  rehypeChatFilePaths()(copy as never);
  linkedTrees.set(tree, { linker, tree: copy });
  return copy;
}
```

The path scanner (U5), replacing `matchTextPathSpans` and its comment in `chatPathScan.ts`; everything else in the file stays:

```ts
/**
 * Scan a string for path-like substrings with the terminal's link finder, which ends a path at
 * trailing punctuation and skips URLs. Its matches can overlap, so the earliest and then longest
 * wins; a `#fragment` is not part of the file's name, and each must pass {@link isLinkablePathText}.
 */
export function matchTextPathSpans(text: string): TextPathSpan[] {
  const found = extractTerminalLinks(text)
    .flatMap(({ kind, start, end }) => {
      if (kind !== "path") return [];
      const path = text.slice(start, end).replace(/#.*$/u, "");
      return isLinkablePathText(path) ? [{ text: path, start, end: start + path.length }] : [];
    })
    .toSorted((a, b) => a.start - b.start || b.end - a.end);
  const spans: TextPathSpan[] = [];
  for (const span of found) if (span.start >= (spans.at(-1)?.end ?? 0)) spans.push(span);
  return spans;
}
```

**What a user sees differ: nothing was lost, and folders are not affected.** Old and new were run over the newest 15,000 messages on sloth, inline code and link targets removed (407 strings against 414). Of the 46 only the old finder gives, 27 are folders the new one gives without their trailing slash, two more are folders it gives with a `.` after the slash, and the other 17 are not paths (`//`, `/22°/0°`, `/§7`). A folder in running text is not a link today either: a scanned path becomes one only when the server confirms a regular file. New: `plan.mdx:174` and a bare `file:///…` address can become links. Two details matter and a simple filter misses them: the finder's matches **overlap** (the code that draws links would break on that), and it keeps `#L12` on the name, which today's links drop.

The folders a message names (U6), in `verifiedFileChips.tsx` (import `resolveMarkdownFileLinkMeta` beside `resolveInlineCodeFileLinkMeta`), keeping the first lines of its comment:

```ts
export function messageDirectoryBasesKey(
  sourcesKey: string,
  cwd: string | undefined,
  baseDir: string | undefined,
  homeDirectory: string | undefined,
): string {
  const [hrefs, spans] = JSON.parse(sourcesKey) as [string[], string[]];
  return collectMessageDirectoryBases(
    [
      ...spans.map((span) => resolveInlineCodeFileLinkMeta(span, cwd, baseDir, homeDirectory)),
      ...hrefs.map((href) => resolveMarkdownFileLinkMeta(href, cwd, baseDir, homeDirectory)),
    ].filter((meta) => meta !== null),
  ).join("\n");
}
```

and in `ChatMarkdown.tsx`, above the `// loom: a bare \`prices.json\`` comment:

```ts
  // loom: the directories the message names, a string so new links leave the renderer context be.
  // oxlint-disable-next-line typescript/no-unnecessary-template-expression -- Keep the key a primitive for React Compiler.
  const directoryBasesKey = `${messageDirectoryBasesKey(fileLinksKey, cwd, imageBaseDir ?? cwd, homeDirectory)}`;
```

`fileLinksKey` is upstream's list of the message's link targets and code spans, already a string. The template literal is upstream's own device (trial l.1052 to 1060): without it each new link in a streaming reply redraws every finished block, which is what #65893 stopped.

The question's age (U15), body of `useMinuteAge`:

```ts
  const nowMs = Date.parse(`${useNowMinute()}:00Z`);
  const asked = parseTimestampDate(iso);
  if (asked === null) return undefined;
  const minutes = Math.floor((nowMs - asked.getTime()) / 60_000);
  if (minutes < 1) return null;
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
```

### Left for the integration session

- **Checks elsewhere in the runbook that these rows change on purpose**: R227 wants `threadErrorText(` once in `ThreadNow.tsx`, now **2**; R233 wants 16 `loom` lines in `ExpandedImageDialog.tsx`, now **17** (U16); R213 wants `"thread"` twice in `composer-logic.ts`, now **7**. R82 (34), R154 (5), R216 and C2 hold as written.
- Barrel and sub-barrel imports in Loom-only files (`verifiedFileChips.tsx` l.6 among the files above) are the codemod's.
- A type error at `useComposerTriggerState.ts`, `useComposerMenuItems.ts` or `ComposerCommandMenu.tsx` that mentions `"thread"` means U1, U3 or the `composer-logic.ts` hunk went wrong. Do not cast; do not delete the `thread` entry of `ComposerCommandMenu.tsx`.
- Lint to expect and fix, not silence: an unused `RegistryContext`, `page` or `scopeThreadRef` in `AssistantCitationChip.browser.test.tsx` means its Loom case was dropped.
- Tests worth running once the tree checks: `composer-logic.test.ts` and `composer-logic.loom.test.ts`, `ChatMarkdown.browser.test.tsx` (its case at l.1872 is the only test of prose path links), `markdown/wordsHast.test.ts`, `ChatHeader.browser.test.tsx`, `MarkdownThreadLink.browser.test.tsx`, `ComposerPendingUserInputPanel*.browser.test.tsx`, `AssistantCitationChip.browser.test.tsx`, `MessagesTimeline.browser.test.tsx`, `composerDraftStore.test.ts`, `lib/composerContextRecords.test.ts`, `components/files/ChunkedMarkdown.test.ts` (U4 leaves the text it counts unchanged).
- Only a run shows: that Find in a Markdown preview still highlights inside a linked `#123` (U4).

### Silently merged files in this zone the overlap review should read

All 43 keep their 200 `loom` lines. A scan for undeclared names over all 282 silently merged files of the pull found, in this zone, exactly U11, U12 and U13. Worth a reader:

- `C/useComposerSend.ts` (12 `loom`, 215 lines changed): upstream now writes to the editor only if it still shows the same draft (`writeToEditor`). Loom's `/handoff` and `/retro` intercept still clears and restores the editor directly, so a thread switched to mid-hand-off can have its editor cleared. Not new; see follow-ups. Check that `/captain` and the intercept do not meet: captains' branch runs first and is unreachable while it is off.
- `C/MessagesTimeline.logic.ts` (12 `loom`, 389): when only the running turn changed, upstream now keeps the earlier rows and derives the rest (`updateTimelineRows`). Loom's receipts are spliced in later, in `MessagesTimeline.tsx`, so they are outside this; `nativeIds` and the two Loom cases of `isRowUnchanged` are intact.
- `C/ComposerCommandMenu.tsx` (1 `loom`, 266): rows now read the highlight themselves and long lists are virtual. Loom's `thread: msg("Threads")` is intact.
- `C/MarkdownCodeBlock.tsx` (11 `loom`): a block stops streaming when its fence closes. `useCodePathDecoration` is safe only with hunk 5's `isStreaming ? undefined :`; without it every closed block is re-scanned while the reply streams on.
- `C/MarkdownFileLink.tsx` (4): passes `isDirectory` to its opener. `onVerifyBeforeOpen` still runs first.
- `C/chatViewSend.ts` (6) and `C/useComposerContextImport.ts` (3): upstream restores page annotations and attachment order on "edit from here". Loom's pin lines read `attachmentChips`, which now also holds annotation chips.
- `C/useThreadLifecycle.tsx` (1), `W/lib/sideChatPane.ts` (2), `C/ThreadRelationshipsControl.tsx` (1): workstream children still open in the main view (R60). Upstream's new captains callers of `openSideThread` go through Loom's guard.
- `W/components/files/fileCommentAnnotations.ts` (B.7's, no `loom` line): depends on U14.

### Scripted proofs

Run from the root of the resolved tree; under a second, one line a check. On the scratch copy all 43 pass. On the unresolved trial 28 fail. With every hunk taken on upstream's side and no unmarked edit, 34 fail.

```bash
S=apps/web/src; C=$S/components/chat; M=$S/components/ChatMarkdown.tsx; V=$S/components/ChatView.tsx; K=$S/composer-logic.ts
p() { got=$(eval "$3" 2>/dev/null | tr '\n' ' ' | sed 's/ $//'); [ "$got" = "$1" ] && echo "ok   $2" || echo "BAD  $2: want $1, got $got"; }
p 0 'no conflict marker left'                     "grep -lE '^(<<<<<<<|>>>>>>>) ' $M $V $K $C/{AssistantCitationChip.browser.test,ChatComposer,ComposerFooterControls,ComposerPendingUserInputPanel,ExpandedImageDialog,FileTagChip,MarkdownThreadLink.browser.test,MessagesTimeline,RightPanelSurfaceContent,ThreadNow,ThreadRelationshipsControl.browser.test,ThreadWorkspaceDialog,TimelineAssistantRows,TimelineUserMessageRow,UserMessageContextChips}.tsx $C/{useComposerMenuItems,usePendingThreadRequests}.ts $S/{composer-logic.test,composerDraftStore.test,lib/composerContextRecords.test,markdown/wordsHast,reviewCommentContext}.ts | wc -l"
# edits with no marker
p 1 'U1 ! menu: typing'                           "tr '\n' ' ' < $C/useComposerTriggerState.ts | grep -cE 'continueComposerTrigger, +resolveActiveComposerTrigger, +type ComposerTrigger,? +[}] from .\.\./\.\./composer-logic'"
p 0 'U1 ! menu: not client-runtime alone'         "grep -c trigger-continuation $C/useComposerTriggerState.ts"
p 2 'U1 ! menu: the two wrappers'                 "grep -cE '^export function (continueComposerTrigger|resolveActiveComposerTrigger)\(' $K"
p 1 'U2 ! menu closes on no match'                "grep -c 'if (trigger?.kind === \"thread\") return itemCount > 0;' $K"
p 1 'U3 ! query is never settled away'            "grep -c '? { items: results, trigger: composerTrigger }' $C/useComposerMenuItems.ts"
p 2 'U4 links in a Markdown file preview'         "grep -cE 'linkFileMarkdown\(tree, compileReferenceLinks|renderHastWithIslands\(fileTree,' $M"
p 2 'U4 both kinds of link'                       "grep -cE 'splitReferenceLinks\(child.value|rehypeChatFilePaths\(\)\(copy' $S/loom/linkFileMarkdown.ts"
p 1 'U5 path scan uses the terminal finder'       "grep -c 'extractTerminalLinks(text)' $S/loom/chatPathScan.ts"
p 0 'U5 old patterns gone'                        "grep -cE 'FILE_PATH_PATTERN|trimClosingDelimiters|URL_PATTERN' $S/loom/chatPathScan.ts"
p 1 'U6 a message names its directories'          "grep -c 'messageDirectoryBasesKey(fileLinksKey, cwd, imageBaseDir ?? cwd, homeDirectory)' $M"
p 2 'U8 paths in PR and issue text stay text'     "grep -cE 'text: sourceControlContent [?] \"\" : text,|loomProsePaths: !componentState.sourceControlContent,' $M"
p 1 'U9 jump opens a folded turn'                 "grep -A2 'const expandCitedRun = ' $C/MessagesTimeline.tsx | grep -c 'setRunFolds((folds) => expandRunFold(folds, runId))'"
p 1 'U11 Author thread button: header'            "grep -c 'threadRef={activeThreadRef} onOpenThread={onOpenThread}' $C/ChatHeader.tsx"
p 1 'U11 Author thread button: chat view'         "grep -A1 'onOpenOrigin={openOriginStable}' $V | grep -c 'onOpenThread={onOpenRelatedThreadStable} // loom'"
p 1 'U12 hosted origin import'                    "grep -c '^import { configuredHostedAppUrl }' $C/MarkdownThreadLink.tsx"
p 2 'U12 copied links still open here'            "grep -cE 'formatHostedThreadLink\(.*shareOrigin\(\)' $C/MarkdownThreadLink.tsx"
# ChatMarkdown.tsx
p 1 'ChatMarkdown 1: documents in the panel'      "grep -A1 'if (isMdxPreviewFile(target))$' $M | grep -c 'openDocumentLink(threadRef, target'"
p 1 'ChatMarkdown 1: other files upstream way'    "grep -c 'else openFileLink(threadRef, target, fileLinkMeta.line);' $M"
p 3 'ChatMarkdown 2: verified chips'              "grep -cE '^    (fileLinkChip: verifiedFileLinkChip|unanchoredInlineCodeChip), // loom' $M"
p 1 'ChatMarkdown 4: issue links try the PR'      "grep -A2 'changeRequestUrlFromReferenceAutolink(href)' $M | grep -c '^          : null;'"
p 1 'ChatMarkdown 5: paths in code blocks'        "grep -c 'decorateCodeBlock={isStreaming [?] undefined : decorateCodeBlock}' $M"
p 1 'ChatMarkdown 6: parse cache key'             "grep 'const key = ' $M | grep questions | grep mathSearch | grep loomProsePaths | grep -c 'referenceLinkerIds.get(linker)'"
p 1 'wordsHast 1: one path linker at a time'      "grep -c 'walk.options.localFileLinks === false || walk.options.loomProsePaths' $S/markdown/wordsHast.ts"
# ChatView.tsx
p 1 'ChatView 2: promoted comments seed'          "grep -c 'useSeedPromotedQueryComments(isServerThread ? activeThreadRef : null);' $V"
p 1 'ChatView 4: archived line shown'             "grep -c '{loomThreadStatusLine /[*] loom' $V"
p 0 'ChatView 4: handoff row gone'                "grep -cE '[{]pendingHandoff[}]|work=[{]workNow[}]' $V"
p 1 'ChatView 6: resync reason passed'            "grep -c 'syncError={threadSyncError}' $V"
p 1 'ChatView 7: staged cards'                    "grep -c '<LoomStagedCards' $V"
p 0 'ChatView 7: scroll button during find'       "grep -c 'showScrollToBottom && !isThreadFindActive' $V"
p 1 'ChatView 8: fork wait blocks the send'       "grep -A1 'queryForkWaiting // loom: query thread\$' $V | grep -c 'Forking the author once its turn ends'"
# the rest
p 2 'ThreadNow 2, 3: errors rendered as text'     "grep -cE '[{]threadErrorText\((syncError|loadError), m\)[}]' $C/ThreadNow.tsx"
p 0 'ThreadNow 3: no error object in JSX'         "grep -cE '[{](syncError|loadError)[}]' $C/ThreadNow.tsx"
p 1 'Question card: folded text is plain'         "grep -c '{markdownPlainText(activeQuestion.question)' $C/ComposerPendingUserInputPanel.tsx"
p 1 'Question card: age, inside showHeader'       "grep -A45 '{showHeader ? (' $C/ComposerPendingUserInputPanel.tsx | grep -c '<PendingQuestionAge createdAt={prompt.createdAt} />'"
p 1 'Image view 2: pins settle, pan kept'         "grep -A5 'const draw = () => {' $C/ExpandedImageDialog.tsx | tr '\n' ' ' | grep -c 'rememberPan(); *setEditing(true); *}; *if (pins.settle(draw)) draw();'"
p 1 'Timeline 2: rows unclipped'                  "grep -c 'className={TIMELINE_ROW_CLASS_NAME}' $C/MessagesTimeline.tsx"
p 1 'Timeline 2: one lane probe'                  "grep -c 'ref={observeLaneWidth}' $C/MessagesTimeline.tsx"
p 1 'Missing folder 3: root keeps its project'    "grep -A7 '{workstreamRoot ? null : (' $C/ThreadWorkspaceDialog.tsx | grep -c 'Continue without project'"
p 1 'User row 1: context figure'                  "grep -c '<RowFigure' $C/TimelineUserMessageRow.tsx"
p 0 'User row 1: old button gone'                 "grep -c 'canOpenSender' $C/TimelineUserMessageRow.tsx"
p 1 'Slash menu 1: /handoff and /retro'           "grep -c 'composerTrigger.rangeStart === 0 ? LOOM_DRAFT_SLASH_ITEMS' $C/useComposerMenuItems.ts"
p 1 'composer-logic 1: web detector'              "grep -c '^export function detectComposerTrigger' $K"
```
