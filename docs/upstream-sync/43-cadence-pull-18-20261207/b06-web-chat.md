## Appendix B.6: web chat, composer, timeline (30 files, 43 hunks, 249 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

Four upstream changes explain most of this zone. **Read aloud** (#35910, follow-ups #50245 and others) adds a read-aloud button and click-to-jump handlers to assistant replies, a `readFromHere` hook in the timeline, and a new third parameter `spoken: boolean` on `ChatMarkdown`'s `fileLinkChip`. That parameter breaks the signature of Loom's verified-chip wrapper (`apps/web/src/loom/verifiedFileChips.tsx`, an unmarked edit below); it fails loudly at typecheck. **General Translation v12** (#46460) turned every `gt("…")` call in upstream's web files into a tagged template (`` gt`…` ``, `` gt({ context })`…` ``, `` gt`${{ name }} (guest)` ``); every Loom string inside an upstream component in this zone is written the same way (rule I18N with rule E). **#47022** (reshaped by #48344) moved the "Loading messages" sync line out of `ThreadNow` into an exported `ThreadSyncStatus` drawn as the timeline's `footerStatus`, which is where Loom's sync-error diagnostic has to follow. **#49319** deleted about 21,000 tests: 14 of this zone's hunks are `o` hunks in test files, and all but four Loom cases go with upstream's deleted blocks.

What is not mechanical and Gate 1 must read: `ChatMarkdown.tsx` hunk 3 (Loom's unanchored inline-code chip must move into upstream's extracted top-level `MarkdownCode`, or bare `prices.json` spans chip as files again); `ThreadNow.tsx` (the diagnostic moves to `ThreadSyncStatus`); `modelSelection.ts` (upstream's guard against an instance named `constructor` must wrap Loom's allow-list fields); `composerContextPresentation.tsx` (upstream's `isUserAuthoredReviewComment` cannot take Loom's `mdx-anchor` arm); `reviewCommentContext.ts`'s 196/0 `o` hunk (keep, it is Loom's union and parser; only the base `DiffReviewLine` interface goes); and `TimelineWorkGroupRows.tsx` (both halves needed).

Loom PRs since pull 17 whose lines must survive: #645 (document comments answered in chat) touched only `reviewCommentContext.test.ts` and `packages/shared` in this area; its test lines are inside the 268/0 `o` hunk and the one Loom-only case there is kept. #624's `#N` pull request reference link lines merged silently and are intact at trial `ChatMarkdown.tsx` l.1576 to 1586.

### Paths in this zone

- `apps/web/src/components/ChatMarkdown.browser.test.tsx` · 3h · 13L · [35/0o·L3@641] [88/0o·L3@700] [38/0o·L2@1124]
- `apps/web/src/components/ChatMarkdown.tsx` · 3h · 29L · [7/1c·L3@162] [5/1c·L1@1144] [42/1c·L2@1849]
- `apps/web/src/components/ChatView.tsx` · 2h · 42L · [9/2c·L2@3711] [4/2c·L1@4329]
- `apps/web/src/components/ThreadNotificationCoordinator.tsx` · 1h · 5L · [2/4c·L1@248]
- `apps/web/src/components/ThreadRouteView.tsx` · 1h · 5L · [3/5c·L1@177]
- `apps/web/src/components/chat/BackgroundWorkDetails.browser.test.tsx` · 1h · 3L · [120/0o·L2@43]
- `apps/web/src/components/chat/ComposerPendingUserInputPanel.direction.browser.test.tsx` · UD (deleted upstream, modified by Loom) · 1L
- `apps/web/src/components/chat/MarkdownThreadLink.browser.test.tsx` · 1h · 4L · [89/21c·L1@175]
- `apps/web/src/components/chat/MarkdownThreadLink.tsx` · 1h · 7L · [14/1c·L1@146]
- `apps/web/src/components/chat/MessagesTimeline.tsx` · 1h · 25L · [7/48c·L4@764]
- `apps/web/src/components/chat/ThreadNow.tsx` · 3h · 5L · [2/1c·L1@4] [7/1c·L1@77] [1/0o@130]
- `apps/web/src/components/chat/TimelineAssistantRows.tsx` · 2h · 4L · [4/11c·L1@56] [8/3c·L1@269]
- `apps/web/src/components/chat/TimelineUserMessageRow.tsx` · 1h · 14L · [6/5c·L1@1042]
- `apps/web/src/components/chat/TimelineWorkGroupRows.tsx` · 2h · 6L · [5/1A·L1@261] [5/2c·L1@284]
- `apps/web/src/components/chat/UserMessageContextChips.tsx` · 2h · 14L · [6/1c·L1@22] [8/3c·L3@600]
- `apps/web/src/components/chat/useComposerMenuItems.ts` · 1h · 8L · [4/2c·L1@134]
- `apps/web/src/components/chat/usePendingThreadRequests.ts` · 1h · 7L · [1/1c·L1@72]
- `apps/web/src/components/composerContextPresentation.tsx` · 1h · 7L · [3/10c·L1@460]
- `apps/web/src/composer-logic.test.ts` · 1h · 1L · [16/1c·L1@212]
- `apps/web/src/composer-logic.ts` · 1h · 4L · [5/3c·L2@28]
- `apps/web/src/composerDraftStore.test.ts` · 1h · 2L · [77/0o·L1@1313]
- `apps/web/src/lib/composerContextRecords.test.ts` · 2h · 5L · [7/0o@9] [53/0o·L2@307]
- `apps/web/src/markdown-links.test.ts` · 1h · 5L · [29/0o·L1@47]
- `apps/web/src/markdown/wordsHast.test.ts` · 1h · 2L · [6/0o·L1@4]
- `apps/web/src/modelSelection.test.ts` · 3h · 11L · [320/2c·L5@71] [47/0o@544] [154/0o·L2@678]
- `apps/web/src/modelSelection.ts` · 1h · 7L · [9/3c@128]
- `apps/web/src/onboarding/welcomePage.logic.test.ts` · 1h · 1L · [14/3c·L1@53]
- `apps/web/src/reviewCommentContext.test.ts` · 1h · 1L · [268/0o·L1@98]
- `apps/web/src/reviewCommentContext.ts` · 1h · 8L · [196/0o·L2@61]
- `apps/web/src/terminal-links.ts` · 2h · 3L · [5/10c·L1@47] [6/12c·L1@97]

### Per-hunk doctrine

#### `apps/web/src/components/ChatMarkdown.tsx` (3 hunks, 29 `loom:` lines)
Upstream: #48244 (fewer re-renders) extracted the `code` renderer into a top-level `function MarkdownCode` (trial l.1345) and added `environmentServerConfigsAtom` to the server import for its `serverBrowser` preview check; #50245 (read aloud) added `spoken: boolean` as `fileLinkChip`'s third parameter (trial l.1061 to 1068) and passes `true` from `MarkdownCode`, `labelledWithFile` from links, `false` from images; #46460 made `gt("Open app")` a tagged template. Loom's delta: document links, project reference links, verified chips, unanchored inline-code chips (pull 16, DL-2278) and the in-fence and prose path scanners, all of which merged silently except these three spots.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @162 | 7/1c | #48244 `import { environmentServerConfigsAtom, serverEnvironment } from "../state/server";` | `useOpenDocumentLink`, `useReferenceLinkRules`, `compileReferenceLinks`/`ReferenceLinker` imports, then the base `serverEnvironment` import | U | Loom's first six lines (the three Loom imports), then upstream's one line. Drop Loom's base `import { serverEnvironment } …` line | no |
| 2 @1144 | 5/1c | #46460 `` openInEditorMenuLabel={canOpenApp ? gt`Open app` : preferredEditorMenuLabel} `` | `// loom: see verifyChipTarget.` and `onVerifyBeforeOpen={upstreamResolvesAtOpen(fileLinkMeta, cwd) ? undefined : verifyChipTarget}` (4 lines), then the base `gt("Open app")` line | U+E | Loom's 4 lines, then upstream's line (tagged form). Drop Loom's `gt("Open app")` line | no |
| 3 @1849 | 42/1c | #48244 `code: MarkdownCode,` (the renderer moved to trial l.1345) | Loom's inline `code: function MarkdownCode(…)`, which adds `unanchoredInlineCodeChip` to the context read and, before the anchored chip, returns `unanchoredInlineCodeChip(codeText.trim(), fileLinkMeta, <code …>{children}</code>)` when `!isAnchoredFileReference(codeText)` | D | Take upstream's `code: MarkdownCode,`. Then edit the top-level `function MarkdownCode` (trial l.1345 to 1372, outside the markers): add `unanchoredInlineCodeChip, // loom` to the `use(ChatMarkdownRendererContext)` destructure, and insert Loom's block `// loom: see unanchoredInlineCodeChip.` / `if (fileLinkMeta && !isAnchoredFileReference(codeText)) { return unanchoredInlineCodeChip(codeText.trim(), fileLinkMeta, <code {...props} className={className}>{children}</code>); }` immediately before upstream's `if (fileLinkMeta) {`. Keep upstream's `fileLinkChip(…, true, …)` call as is. `isAnchoredFileReference` stays imported (trial l.271) | reads: dropping Loom's 42 lines compiles and silently turns every bare `name.ext` in inline code back into a file chip (pull 16's DL-2278 behaviour lost) |

Merged silently and intact: #624's marked `#N` reference-link lines (trial l.1576 to 1586) beside upstream's #47467 deferred pull request opener; the prose path tag (l.2340) and in-fence path decoration (l.2101, l.2129); `componentState.fileLinkChip: verifiedFileLinkChip` (l.1232). The last now has a type mismatch with upstream's new `spoken` parameter: see "Unmarked files S1 must edit".

#### `apps/web/src/components/ChatView.tsx` (2 hunks, 42 `loom:` lines)
Upstream: #47022 took `syncPhase` off `ThreadNow` and draws `<ThreadSyncStatus phase={shownThreadSyncPhase} />` as the timeline's `footerStatus` (trial l.4083 to 4085); #46460 tagged templates. Loom: the sync-error diagnostic (`threadRef` on `ThreadNow`), the archived-root status line (`loomThreadStatusLine`, which falls back to upstream's `threadStatusLine`, trial l.2854 to 2864) and the query-thread fork wait label (DL-2125).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @3711 | 9/2c | #47022 `<ThreadNow key={routeThreadKey} attention={attentionNow} work={workNow} goal={goalNow} />` then `{threadStatusLine}` | multi-line `<ThreadNow … syncPhase={shownThreadSyncPhase} … threadRef={routeThreadRef} // loom: sync-error diagnostic />` then `{loomThreadStatusLine /* loom: archived roots */}` | D | Upstream's one-line `<ThreadNow … />` (no `syncPhase`, no `threadRef`), then Loom's `{loomThreadStatusLine /* loom: archived roots */}` in place of `{threadStatusLine}`. The diagnostic moves to `ThreadSyncStatus` (see `ThreadNow.tsx` and the unmarked edit at trial l.4084) | reads: keeping `{threadStatusLine}` compiles and drops the archived-root line and its way back |
| 2 @4329 | 4/2c | #46460 `` ? gt`Preparing worktree` `` / `: projectCloneSendBlockReason))` | the same chain with `: queryForkWaiting // loom: query thread` / `? gt("Forking the author once its turn ends")` before `projectCloneSendBlockReason` | U+E | `` ? gt`Preparing worktree` `` / `: queryForkWaiting // loom: query thread` / `` ? gt`Forking the author once its turn ends` `` / `: projectCloneSendBlockReason))` | no |

#### `apps/web/src/components/chat/ThreadNow.tsx` (3 hunks, 5 `loom:` lines)
Upstream #47022 and #48344 replaced the private `ThreadSyncLine` with an exported `ThreadSyncStatus({ phase })` that ChatView mounts in the timeline footer, and removed `syncPhase` from `ThreadNow`. Loom (pull 16) added `threadRef` so the sync line shows the failed attempt's diagnostic (`useThreadError`) beside "Loading messages", because upstream reports "failed" only once detail exists. The diagnostic's body (trial l.88 to 105: the comment, `const syncError = useThreadError(threadRef);`, the trailing `<span>`) merged silently into upstream's function, so after the hunks `ThreadSyncStatus` needs the `threadRef` prop.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @4 | 2/1c | #49162 `import { observeResize } from "~/lib/observeResize";` | `import type { ScopedThreadRef } …` and `import { useThreadError } … // loom: sync-error diagnostic` | U | Loom's two lines, then upstream's | no |
| 2 @77 | 7/1c | #47022 `export function ThreadSyncStatus({ phase }: { readonly phase: ThreadSyncPhase }) {` | `function ThreadSyncLine({ phase, threadRef }: { …; readonly threadRef: ScopedThreadRef; // loom: … })` | D | `export function ThreadSyncStatus({` / `phase,` / `threadRef,` / `}: {` / `readonly phase: ThreadSyncPhase;` / `readonly threadRef: ScopedThreadRef; // loom: the thread whose detail subscription this reports on` / `}) {`. Keep upstream's `cn(lineClassName, "pb-0")` body that follows | reads |
| 3 @130 | 1/0o | #47022 removed the sync line from `ThreadNow` | `{syncPhase ? <ThreadSyncLine phase={syncPhase} threadRef={threadRef} /> : null}` | Superseded | Drop Loom's line (the line now lives in the timeline footer). Also outside the markers: remove `threadRef,` from `ThreadNow`'s destructure and `readonly threadRef: ScopedThreadRef; // loom: sync-error diagnostic` from its props type (trial l.117 and l.124), which merged silently and are now unused | no |

#### `apps/web/src/components/ThreadNotificationCoordinator.tsx` (1 hunk, 5 `loom:` lines)
Upstream #50312 gives each Windows desktop notification a unique tag so a second one's click opens the thread; #50205 closes notifications read on another client. Loom S4: an input alert names the waiting question (`body` = `header: thread title`, trial l.188 to 190).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @248 | 2/4c | #50312 `body: thread.title,` plus the two-line comment and `tag: windows ? \`${tag}-${(notificationSequence += 1)}\` : tag,` | `body, // loom: S4` and the base `tag:` line | U | `body, // loom: S4`, then upstream's two comment lines and its `tag:` line. Drop Loom's base `tag:` line | no |

#### `apps/web/src/components/ThreadRouteView.tsx` (1 hunk, 5 `loom:` lines)
Upstream #49817 deleted `environmentHasAnyThreads` (a missing thread goes Home even in an empty environment) and #49924 added `useThreadLoadFailure`. Loom: an archived root opened from thread search shows "loading" while its own shell is fetched (`awaitingShelllessThread`, pull 16).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @177 | 3/5c | #49924 `const loadFailure = useThreadLoadFailure(unlistedThreadRef, renderState, unlistedThreadDetail.error);` | `const renderState = resolvedRenderState === "missing" && awaitingShelllessThread ? "loading" : resolvedRenderState; // loom` and the base `environmentHasAnyThreads` line | U | Loom's two `renderState` lines, then upstream's five `loadFailure` lines (they read `renderState`, so Loom's override must come first). Drop the `environmentHasAnyThreads` line (upstream deleted it; nothing reads it in the trial) | reads: putting `loadFailure` above the override, or dropping it, compiles |

#### `apps/web/src/components/chat/MarkdownThreadLink.tsx` (1 hunk, 7 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @146 | 14/1c | #46460 `` const title = … \|\| gt`Thread`; `` | the same line in call form, then the status-led `ThreadMention` branch for a held shell (DL-1818, 12 lines) | U+E | Upstream's line, then Loom's 12 lines from `// loom: a thread this client holds a shell for …` to the closing `}` | reads: taking upstream's side compiles and every held-thread mention reverts to upstream's chip |

#### `apps/web/src/components/chat/MessagesTimeline.tsx` (1 hunk, 25 `loom:` lines)
Upstream #35910 added read aloud's timeline wiring after `useStableRows`: a revealer that scrolls back to a reply virtualization unmounted, `readableText`, and `readFromHere`. Loom (3d-3) splices handoff and promotion receipts into the rows by time before `useStableRows`. Upstream's code finds rows by `row.kind === "message"`, so Loom's `loom-handoff` and `loom-promotion` rows in `rows` are skipped harmlessly.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @764 | 7/48c | #35910 `const rows = useStableRows(rawRows, listIdentityKey);` then 47 read-aloud lines | `const loomRows = useLoomTimelineRows(listIdentityKey);` and `const rows = useStableRows(insertLoomTimelineRows(rawRows, loomRows), listIdentityKey);` with their comments | U | Loom's 7 lines, then upstream's lines from `const readAloudSettings = …` to the end of `readFromHere`. Drop upstream's `const rows = useStableRows(rawRows, listIdentityKey);` | reads: upstream's `rows` line compiles and silently removes every handoff and promotion receipt from the timeline |

#### `apps/web/src/components/chat/TimelineAssistantRows.tsx` (2 hunks, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @56 | 4/11c | #35910 the `data-thread-find-text` div gains `ref={readAloudHighlightRoot(…)}`, hover, leave and click-to-jump handlers | `<ProseFigure nativeId={row.projectedItem?.item.nativeItemRef?.nativeId} // loom: context-viz />` then the plain `<div data-thread-find-text="true">` | U | Loom's three `ProseFigure` lines, then upstream's 11-line div opening. Drop Loom's plain div line | no |
| 2 @269 | 8/3c | #35910 `{!copyStreaming && message.text?.trim() && (<ReadAloudButton … />)}` | `DocumentQueryPromoteButton` block (query threads) | U | Upstream's 3 lines, then Loom's 8 | no |

#### `apps/web/src/components/chat/TimelineUserMessageRow.tsx` (1 hunk, 14 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1042 | 6/5c | #46460 tagged `` gt({ context: "author of the user's own message" })`You` `` and `` gt`${{ name: userMessage.guestName }} (guest)` `` | `{loomBubble?.label ?? // loom: the control channel names who is talking` wrapping the same chain in call form | U+E | `{loomBubble?.label ?? // loom: the control channel names who is talking` / `(folded` / `? senderLabel` / `: userMessage.guestName === undefined` / `` ? gt({ context: "author of the user's own message" })`You` `` / `` : gt`${{ name: userMessage.guestName }} (guest)`)} `` | reads: upstream's side compiles and orchestrator, kickoff and control-plane messages are labelled "You" again |

#### `apps/web/src/components/chat/TimelineWorkGroupRows.tsx` (2 hunks, 6 `loom:` lines)
Upstream #45877 replaced the resize callback with `updateLayout` (sets the 48 px overflow allowance, then the fades); #47145 made `setFitsWithAllowance` a functional update. Loom: `syncRowLayout` (LegendList `useSyncLayout`) re-measures the row when its nested list resizes, so a history page-in does not leave the row at about 4 px overlapping the next.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @261 | 5/1A | #45877 new `oxlint-disable-next-line … -- measures the list and its content to set the height limit and scroll fades` | three `// loom:` comment lines, `const syncRowLayout = useSyncLayout();`, the old disable line | U | Loom's three comment lines and `const syncRowLayout = useSyncLayout();`, then upstream's disable line. Drop Loom's old disable line | reads |
| 2 @284 | 5/2c | #45877, #47145 `return observeResize(content ? [element, content] : element, updateLayout);` / `}, [updateScrollFades]);` | callback calling `updateScrollFades(); syncRowLayout(); // loom` | U+E | `return observeResize(content ? [element, content] : element, () => {` / `updateLayout();` / `syncRowLayout(); // loom` / `});` / `}, [updateScrollFades, syncRowLayout]);`. Do not add `fitsWithAllowance` to the dependencies | reads: either side alone compiles; upstream's drops the re-measure (overlap returns), Loom's drops the allowance |

#### `apps/web/src/components/chat/UserMessageContextChips.tsx` (2 hunks, 14 `loom:` lines)
Upstream: `resolveDiffThemeName` became the hook `useDiffThemeName` (#46111); #49822 keeps maths as source in user-authored review comments (`USER_MESSAGE_MARKDOWN`, `isUserAuthoredReviewComment`). Loom: the card takes the `line` arm of Loom's review-comment union and the query-thread link (`queryThreadId`), and the diff surface CSS (#620).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @22 | 6/1c | #46111 `import { getRenderablePatch, useDiffThemeName, resolveFileDiffPath } from "../../lib/diffRendering";` | multi-line import with `resolveDiffThemeName` and `DIFF_SURFACE_THEME_UNSAFE_CSS, // loom:` | U+E | `import {` / `getRenderablePatch,` / `useDiffThemeName,` / `DIFF_SURFACE_THEME_UNSAFE_CSS, // loom:` / `resolveFileDiffPath,` / `} from "../../lib/diffRendering";`. The trial file already calls `useDiffThemeName` (l.616) and `DIFF_SURFACE_THEME_UNSAFE_CSS` (l.680); `diffRendering.ts` still exports both | no |
| 2 @600 | 8/3c | #49822, #50273 `const USER_MESSAGE_MARKDOWN: MarkdownExtensions = { userMessage: true, leadingWhitespace: true };`, blank, `function UserMessageReviewCommentCard({ comment }: { comment: ReviewCommentContext }) {` | `// loom: the card renders line comments; mdx-anchor ones have no diff to show.` and the 6-line signature taking `comment: LineReviewCommentContext` and `queryThreadId?` | U+D | Upstream's `USER_MESSAGE_MARKDOWN` line and the blank line, then Loom's 7 lines (comment and signature). Upstream's signature line goes. `isUserAuthoredReviewComment(comment)` later in the card (merged silently) compiles against the `line` arm | reads |

#### `apps/web/src/components/chat/useComposerMenuItems.ts` (1 hunk, 8 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @134 | 4/2c | #44864 `const environmentThreadShells = useVisibleThreadShells(isPathTrigger);` / `const projects = useProjects();` | `// loom: \`!\` thread matches read the shells too (DL-750).` and `useVisibleThreadShells(isPathTrigger \|\| composerTriggerKind === "thread")` | U | Loom's 4 lines, then upstream's `const projects = useProjects();` | reads: upstream's shells line compiles and `!` thread matches lose the live shells |

#### `apps/web/src/components/chat/usePendingThreadRequests.ts` (1 hunk, 7 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @72 | 1/1c | #49643 `import { returnPreparingComposerImagesFromThread } from "./preparingComposerImages";` | `import { splitLoomQuestions } … // loom: open-questions rail` | U | Both lines, upstream's first | no |

#### `apps/web/src/components/composerContextPresentation.tsx` (1 hunk, 7 `loom:` lines)
Upstream #49822 renders a review comment's text with `USER_MESSAGE_MARKDOWN` when `isUserAuthoredReviewComment(comment)`. That helper (`packages/shared/src/reviewCommentFormat.ts` l.127) requires `diff: string`, which Loom's `mdx-anchor` arm (a comment on a rendered document) does not have, so passing the union fails to compile. A document comment is always typed by the user, so it takes the user-message extensions too.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @460 | 3/10c | #49822 multi-line `<ChatMarkdown … parseRawHtml={false} lineBreaks extensions={isUserAuthoredReviewComment(comment) ? USER_MESSAGE_MARKDOWN : undefined} />` then `{comment.diff.trim() ? (` | one-line `<ChatMarkdown text=… cwd={undefined} />`, `{/* loom: only the \`line\` arm carries a diff */}`, `{comment.kind === "line" && comment.diff.trim() ? (` | D | Upstream's 8 ChatMarkdown lines with the `extensions` line written `extensions={comment.kind === "mdx-anchor" \|\| isUserAuthoredReviewComment(comment) ? USER_MESSAGE_MARKDOWN : undefined} // loom: a document comment is the user's own words`, then Loom's two lines (`{/* loom: only the \`line\` arm carries a diff */}` and `{comment.kind === "line" && comment.diff.trim() ? (`). Drop upstream's `{comment.diff.trim() ? (` | reads |

#### `apps/web/src/composer-logic.ts` (1 hunk, 4 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @28 | 5/3c | #49032 adds `"next"` to `ComposerSubmissionIntent` (Cmd+Enter in an idle thread sends and goes to the next thread) | `"thread"` trigger kind (DL-750) and `"handoff" \| "retro"` slash commands, each with a `// loom:` comment line | U | Loom's four lines for `ComposerTriggerKind` and `ComposerSlashCommand`, then upstream's `export type ComposerSubmissionIntent = "foreground" \| "background" \| "next" \| "alternate";` | no |

#### `apps/web/src/modelSelection.ts` (1 hunk, 7 `loom:` lines)
Upstream #46002 guards against an instance id that names an `Object.prototype` member (an instance called `constructor` made `providerModelPreferences[instanceId]` a function): it returns the record only when `hiddenModels` is present. Loom (DL-913) returns the full preference record with the allow-list fields `selectedModels` and `showOnlySelectedModels`.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @128 | 9/3c | #46002 narrowed return type, `const preferences = …; return preferences?.hiddenModels ? preferences : { hiddenModels: [], modelOrder: [] };` | `): InstanceModelPreferences {` and `return settings.providerModelPreferences?.[instanceId] ?? { hiddenModels: [], modelOrder: [], selectedModels: [], showOnlySelectedModels: false };` | D | `): InstanceModelPreferences {` / `const preferences = settings.providerModelPreferences?.[instanceId];` / `return preferences?.hiddenModels` / `? preferences` / `: { hiddenModels: [], modelOrder: [], selectedModels: [], showOnlySelectedModels: false }; // loom: allow-list fields (DL-913)` | reads: Loom's side compiles and loses upstream's fix; upstream's side fails to compile only where `selectedModels` is read, so check the default carries both Loom fields |

#### `apps/web/src/reviewCommentContext.ts` (1 hunk, 8 `loom:` lines)
The brief flagged this 196/0 `o` hunk. Grepping upstream's blob (`git -C $T show :3:apps/web/src/reviewCommentContext.ts`) and the base: of the 196 Loom lines, only the 5-line `interface DiffReviewLine` (and its blank line) is base code, and upstream #47431 deleted it (moved to `DiffExcerptLine` in `@t3tools/shared/diffExcerpt`, already imported at trial l.10 to 14 and used at l.380). The other 190 lines are Loom's: the `ReviewCommentContextSchema` union of `LineReviewCommentContextSchema` and `MdxAnchorReviewCommentContextSchema`, the three exported types, and the web `<review_comment>` parser (`parseReviewCommentMessageSegments` and helpers, which reads `kind="mdx-anchor"` back). Neither base nor upstream has that parser in web (upstream's lives in `apps/mobile/src/features/review/reviewCommentSelection.ts`), so this is not a move. Loom #645 changed no line here; its edits were in `packages/shared` and the test file.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @61 | 196/0o | #47431 deleted `interface DiffReviewLine` | the union schema and types, `interface DiffReviewLine`, the parser | U (keep Loom's, drop one base block) | Keep Loom's lines except `interface DiffReviewLine { … }` (5 lines) and the blank line after it. Nothing in the trial file references `DiffReviewLine` after upstream's renames (l.376 to 535 use `DiffExcerptLine`). Every importer of `LineReviewCommentContext`, `MdxAnchorReviewCommentContext` and `ReviewCommentContext` (19 files, including the mdx-plan annotation layer, `useSeedPromotedQueryComments.ts` and `composerContextPresentation.tsx`) needs this block | reads: deleting the hunk as an upstream deletion compiles nowhere, but a partial keep that drops the union compiles in the files that import only `ReviewCommentContext` and breaks document comments |

#### `apps/web/src/terminal-links.ts` (2 hunks, 3 `loom:` lines)
Upstream extended terminal path detection in about a dozen PRs: Bash `: line N:` locations (#46505, #47398), quoted paths with spaces and no paired closing quote (#50210), emphasis-closing marks (#46922, #47426), and an ASCII path ending at CJK punctuation (#46585). Loom exports `FILE_PATH_PATTERN` and `trimClosingDelimiters` for its chat path scanner (`apps/web/src/loom/chatPathScan.ts`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @47 | 5/10c | #46505, #50210 upstream's new `FILE_PATH_PATTERN` (adds `(?:TS\|CS)` and the Bash alternative), `QUOTED_PATH_CONTENT_PATTERN`, `POSITION_AFTER_QUOTE_PATTERN`, `LATIN_WORD_CHARACTER_PATTERN`, `STRING_PREFIX_PATTERN` | `export const FILE_PATH_PATTERN = // loom: exported for chatPathScan.ts` with the base regex, and the base `QUOTED_FILE_PATH_PATTERN` | E | Upstream's 10 lines, with `const FILE_PATH_PATTERN =` written `export const FILE_PATH_PATTERN = // loom: exported for chatPathScan.ts`. Drop Loom's base regex and base `QUOTED_FILE_PATH_PATTERN` (upstream replaced it). Note the new Bash alternative is anchored with `^` and the `gu` flags: `chatPathScan.ts` scans prose with it, where `^` matches only at the string start, so it is inert there | reads |
| 2 @97 | 6/12c | #46922, #46585 `trimClosingDelimiters(rawValue, kind, emphasis: string)` with a full-width stop and emphasis trimming | `// loom: exported for the chat path scanners (\`loom/chatPathScan.ts\`).` and `export function trimClosingDelimiters(value, kind)` | E | Upstream's 12 lines with `function` written `export function` and Loom's comment line above it. The signature gained `emphasis`: `apps/web/src/loom/chatPathScan.ts` must pass it (see "Unmarked files S1 must edit") | reads |

#### Tests and the UD file (Rule T)

Every `o` hunk below is a block #49319 (or the PR named) deleted. "Keep" re-homes the Loom case into the surviving file on upstream's current harness; "drop" sends Loom's lines with upstream's block.

| File · hunk | Shape | What the Loom lines test | Loom behaviour? | Covered elsewhere? | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `ChatMarkdown.browser.test.tsx` 1 @641 | 35/0o | upstream's "keeps a newer absolute file open when an earlier repo-relative lookup finishes", with 3 Loom lines waiting a tick for the chip re-verify | no (timing adaptation of an upstream case) | n/a | drop | no |
| `ChatMarkdown.browser.test.tsx` 2 @700 | 88/0o | two upstream `it.each` cases (open from another checkout, other panel), Loom tick waits | no | n/a | drop | no |
| `ChatMarkdown.browser.test.tsx` 3 @1124 | 38/0o | `describe("loom scanned path links")`: a prose path is clickable in place without rewriting the sentence; a quoted path stays plain. Then upstream's "ChatMarkdown host media" case | yes for the first describe (pull 16, loose path scanners) | `apps/web/src/loom/chatPathScan.test.ts` tests the scanner, not its rendering in ChatMarkdown | keep `describe("loom scanned path links")` (with its 3-line `// loom:` comment) in place; it uses upstream's surviving `setup()` (l.408) and `renderText()` (l.419). Drop "ChatMarkdown host media" (upstream's, base) | reads |
| `BackgroundWorkDetails.browser.test.tsx` 1 @43 | 120/0o | two upstream cases that render `ThreadNow`, with Loom's `threadRef` prop added | no (fixture fill) | n/a; `ThreadNow` loses `threadRef` anyway | drop | no |
| `ComposerPendingUserInputPanel.direction.browser.test.tsx` | UD | `blocking: true` fixture field | no | n/a | accept upstream's deletion (`git rm`) | no |
| `MarkdownThreadLink.browser.test.tsx` 1 @175 | 89/21c | Loom's DL-1818 case "reads the decoded shell of a percent-encoded link", then upstream's cases "names a thread on a machine…", the `saved-vm` row of the `it.for`, and "reads through the link when … only cached here" (all base, deleted upstream) | first case only | no | Loom's DL-1818 case (from `// loom: DL-1818 …` to its closing `});` and blank line), then upstream's 21 lines. Drop the rest of Loom's side. Its fixture (`held-thread`, trial l.30) merged silently | reads |
| `composer-logic.test.ts` 1 @212 | 16/1c | Loom's DL-750 case "keeps spaces in a ! thread query back to its token-start !", then the base `it.each(["\u3000", "\u00a0"])` | yes (first case) | no | Loom's 14 DL-750 lines, then upstream's `it.each(["\u3000"])(…)` line | no |
| `composerDraftStore.test.ts` 1 @1313 | 77/0o | "retains an unavailable provider pick…" (base), Loom's DL-1720 "releases an option-less pick once the thread runs its model with inherited options", "marks picker writes explicit…" (base) | DL-1720 case only | no | keep the DL-1720 case (its `// loom:` line and 14 lines) in the surviving `describe("composerDraftStore modelSelection")`; `modelReconciliationHarness` (upstream l.902), `modelSelection`, `draftFor`, `CODEX_DRIVER` survive. Drop the two base cases | reads |
| `lib/composerContextRecords.test.ts` 1 @9 | 7/0o | imports | n/a | n/a | keep `import { projectComposerContextForProvider } from "@t3tools/shared/composerContextReferences";` and `import { formatInlineContextReference } from "./composerContextReferences";` (used by Loom's surviving mdx-anchor case at trial l.414 to 415). Drop `upgradeLegacyContextMessage` and `removeInlineContextReference` | no |
| `lib/composerContextRecords.test.ts` 2 @307 | 53/0o | upstream's `pullRequestContextKindLabel` and `reviewCommentContextLabel` describes with Loom's `kind: "line"` fixture lines | no | n/a | drop | no |
| `markdown-links.test.ts` 1 @47 | 29/0o | Loom's `describe("isAbsolutePreviewablePath")` (out-of-workspace preview paths), then upstream's `rewriteMarkdownFileUriHref` describe | first describe only | no | keep the `// loom:` comment and `describe("isAbsolutePreviewablePath")` (the import at trial l.4 merged). Drop the `rewriteMarkdownFileUriHref` describe | no |
| `markdown/wordsHast.test.ts` 1 @4 | 6/0o | imports | n/a | n/a | keep `import { compileReferenceLinks } from "@t3tools/client-runtime/reference-links"; // loom:` (Loom's reference-link case at trial l.224 uses it). Drop the other three imports (only deleted cases used them) | no |
| `modelSelection.test.ts` 1 @71 | 320/2c | base describes "scoped default model selections" (2 cases, 2 Loom fixture lines) and "instance-scoped model selection" (3 base cases and "drops server-reported custom rows…", base), then three Loom DL-913 cases: "flags hidden server models as excluded…", "excludes everything but the allow-list when show-only-selected is on", and the head of "keeps an explicitly selected hidden model but defaults to a visible one" | the three DL-913 cases | no other test of the allow-list | `describe("instance-scoped model selection", () => {`, then Loom's three DL-913 cases with their `// loom:` comments, ending on `it("keeps an explicitly selected hidden model but defaults to a visible one", () => {` (the merged body after the markers is Loom's, so it keeps Loom's name). Drop upstream's two lines (its `it` renames that body) and every base case on Loom's side | reads |
| `modelSelection.test.ts` 2 @544 | 47/0o | base "adds the selected missing model…", "does not resurrect a hidden model…" | no | n/a | drop | no |
| `modelSelection.test.ts` 3 @678 | 154/0o | base Antigravity cases with Loom allow-list fixture fields | no (fixture adaptation) | DL-913 kept above | drop | no |
| `onboarding/welcomePage.logic.test.ts` 1 @53 | 14/3c | head of upstream's deleted "uses this computer's settings…" with Loom's DL-84 fixture line | no | DL-84 is a settings default tested server-side | upstream's 3 lines; drop Loom's | no |
| `reviewCommentContext.test.ts` 1 @98 | 268/0o | seven cases: three Loom kept when upstream deleted them before base (file extensions and fences, `>` in attributes, fenced examples), Loom's "round-trips the mdx-anchor variant through format and parse" (#645 trimmed it), and three base cases | the mdx-anchor case | partly: `composerContextRecords.test.ts` tests the mdx-anchor projection, not `formatReviewCommentContext` | keep "round-trips the mdx-anchor variant through format and parse" in the surviving `describe("review comment context parsing")`, with the import `parseReviewCommentMessageSegments, // loom` (trial l.21). Drop the other six: the three line-format cases are upstream behaviour now covered by upstream's surviving `describe("formatReviewCommentContext escaping")` (l.593) | reads |

#### Mechanical unions
All rows above marked U with "no" in the last column.

### Silently merged files in this zone Gate 2 should read

- `apps/web/src/components/chat/useComposerSend.ts` (12 commits): DL-1725 (Star toast never scheduled) intact at trial l.1806; `/handoff` and `/retro` intercepts at l.900; DT-67 title keep at l.1715. Upstream's #49032 added "send and go to next thread" (`advanceToNextThread`, l.1804) on the same branch; it runs only for `submissionIntent === "next"`.
- `apps/web/src/components/chat/ChatComposer.tsx` (28 commits, largest #49745): the context ring and its Compact button (l.4669 to 4687), `/handoff` and `/retro` slash items (l.722, l.1352, l.2244), `!` thread trigger (l.1358, l.2369) all present. l.4681 is a Loom `gt("…")` call (see unmarked edits).
- `apps/web/src/components/chat/MessagesTimeline.logic.ts` (13 commits, #48522 and #48506 among them): Loom row kinds `loom-handoff`/`loom-promotion` (l.732, l.3023) and context-viz `nativeIds` (l.627, l.2413) intact. #48522's deferred-turn anchors are ordinary `work` rows with a `createdAt`, so Loom's time splice still finds its place.
- `apps/web/src/components/chat/ComposerPendingUserInputPanel.tsx`: #50222 digit shortcuts call `handleOptionSelection` through `selectOptionFromShortcut`, so Loom's 3d-4 "selecting never submits the last question" (l.150) applies to shortcuts too.
- `apps/web/src/components/chat/ThreadRelationshipsControl.tsx` l.959 (DL-2413) and `apps/web/src/components/chat/useThreadLifecycle.tsx` l.519 (DL-2400): intact.
- `apps/web/src/components/chat/ComposerFooterControls.tsx`: the ring's imports and mount (l.25 to 26, l.250 to 254) intact.
- `apps/web/src/session-logic.ts` l.765 to 766: consult items stay standalone event rows (the consult card).

### Unmarked files S1 must edit

- `apps/web/src/loom/verifiedFileChips.tsx` (Loom-only): upstream's `fileLinkChip` now takes `(meta, copyMarkdown, spoken: boolean, mediaSource?)`; Loom's `FileLinkChipRenderer` (l.43 to 48) still declares `className?: string` third, so `makeVerifiedFileLinkChip({ renderChip: fileLinkChip })` and `componentState.fileLinkChip` stop type-checking. In origin/main the third slot already carried the media path into `MissingFileChip`'s `className` by position (a latent bug). Edit: the type becomes `(fileLinkMeta, copyMarkdown, spoken: boolean, mediaSource?: string) => ReactNode`; `VerifiedFileChip`'s props replace `className` with `spoken: boolean` and call `props.renderChip(props.meta, props.copyMarkdown, props.spoken, props.mediaSource)` (l.154); `makeVerifiedFileLinkChip` returns `(fileLinkMeta, copyMarkdown, spoken, mediaSource) => <VerifiedFileChip … spoken={spoken} …>` (l.168 to 176); `MissingFileChip` drops its `className` prop (l.58, l.73, l.151); the unanchored chip's call at l.219 becomes `props.renderChip(meta, \`\\\`${span}\\\`\`, true, meta.filePath)` (inline code is spoken, as upstream's `MarkdownCode` passes `true`).
- `apps/web/src/components/ChatView.tsx` l.4084 (outside markers): `<ThreadSyncStatus phase={shownThreadSyncPhase} threadRef={routeThreadRef} /> {/* loom: sync-error diagnostic */}`.
- `apps/web/src/components/chat/ThreadNow.tsx` l.117 and l.124: remove `threadRef` from `ThreadNow`'s destructure and props (see the hunk table).
- `apps/web/src/loom/chatPathScan.ts` l.41: `trimClosingDelimiters(raw, "path")` becomes `trimClosingDelimiters(raw, "path", "") // loom: no emphasis run in a scanned prose path`. Upstream derives `emphasis` from the `*` run before a terminal match (upstream `terminal-links.ts` l.204 to 212); the chat scanner runs on rendered prose where Markdown emphasis is already gone, so `""` is the honest value. Missing it fails typecheck loudly.
- Loom `gt("…")` call-form strings outside markers in this zone's upstream files: `apps/web/src/components/chat/ChatComposer.tsx` l.4681 and `apps/web/src/components/ChatView.tsx` l.4152. Write them as tagged templates like their neighbours (I18N with #46460). Whether the call form still type-checks under v12 was not verified here (no install in the read-only trial); the B.2 i18n row owns the rule.

### Left for the integration tracks (S2)

- Typecheck `apps/web` for the `fileLinkChip` signature chain (`ChatMarkdown.tsx`, `verifiedFileChips.tsx`, `verifiedFileChips.browser.test.tsx` l.66 stub) and the `reviewCommentContext` union against upstream's new constructors of `ReviewCommentContext` (`buildFileReviewComment` already carries `kind: "line"` at trial l.343).
- Run `ChatMarkdown.browser.test.tsx`, `MarkdownThreadLink.browser.test.tsx`, `composerDraftStore.test.ts`, `modelSelection.test.ts`, `reviewCommentContext.test.ts`, `lib/composerContextRecords.test.ts`, `markdown-links.test.ts`, `markdown/wordsHast.test.ts`, `apps/web/src/loom/chatPathScan.test.ts` and `apps/web/src/loom/verifiedFileChips.browser.test.tsx`.
- Rule C: no `useMemo`/`useCallback` appears in any resolution above; the read-aloud `useEffect` in `MessagesTimeline.tsx` is upstream's, with its reason comment.
- S4 smoke on a pi thread: an archived root opened from search shows its status line; a held-thread mention renders as Loom's status-led mention; a bare `` `prices.json` `` in a reply stays plain code until confirmed; a document comment's text renders with maths kept as source; "Loading messages" shows the diagnostic beside it after a failed first load.
