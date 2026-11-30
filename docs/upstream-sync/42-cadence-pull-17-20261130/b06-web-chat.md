## Appendix B.6: web chat, timeline and composer footer (13 files, 21 hunks, 168 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

Two upstream PRs explain most of this zone. **#42671** ("one shared tooltip serves every trigger in the app") converted about 300 Base UI tooltips to `SharedTooltipTrigger` and mounted one `SharedTooltipProvider` in `__root.tsx`; `Tooltip`, `TooltipTrigger` and `TooltipPopup` are still exported unchanged, so Loom's own tooltips compile and work as before. **#41317** removed the changed-files card under assistant turns (`ChangedFilesTree.tsx` deleted, `onOpenTurnDiff` and the VCS-status atom gone from the timeline); nothing in Loom hangs off it. Neither needs a Loom feature re-homed, but both leave base lines on Loom's side of a hunk that must be dropped, not kept.

Loom PRs since pull 16 whose lines must survive: #624 (`ChatMarkdown.tsx`, a `#N` reference link that names a pull request opens the pull request) merged silently and is intact at trial l.1503 to 1511; #620 (`UserMessageContextChips.tsx`, the quoted review comment's diff surface CSS) merged silently and is intact at trial l.24 and l.701; #627 (`GitActionsControl.tsx`, the Changes row shows the full base name wrapped) is hunk 1 of that file and is kept.

### Paths in this zone

- `apps/web/src/components/ChatMarkdown.tsx` · 2 hunks · 29 `loom:` lines · [1/1c·L1@686] [1/1c·L1@2019]
- `apps/web/src/components/ChatView.tsx` · 4 hunks · 42 `loom:` lines · [1/1c·L1@2870] [1/1c·L1@2956] [1/1c·L1@2973] [13/12c·L1@4065]
- `apps/web/src/components/GitActionsControl.tsx` · 1 hunk · 6 `loom:` lines · [4/9c·L1@1749]
- `apps/web/src/components/chat/ComposerFooterControls.tsx` · 1 hunk · 14 `loom:` lines · [3/4c·L3@21]
- `apps/web/src/components/chat/MarkdownThreadLink.tsx` · 1 hunk · 7 `loom:` lines · [2/1c·L1@25]
- `apps/web/src/components/chat/MessagesTimeline.tsx` · 3 hunks · 25 `loom:` lines · [1/2c·L1@1005] [7/5c·L1@1130] [3/2c·L1@1482]
- `apps/web/src/components/chat/ModelPickerContent.tsx` · 1 hunk · 7 `loom:` lines · [1/1c·L1@717]
- `apps/web/src/components/chat/OpenInPicker.tsx` · 2 hunks · 4 `loom:` lines · [118/1c·L1@64] [7/1c·L1@246]
- `apps/web/src/components/chat/TimelineAssistantRows.tsx` · 1 hunk · 4 `loom:` lines · [7/1c·L2@26]
- `apps/web/src/components/chat/TimelineUserMessageRow.tsx` · 2 hunks · 14 `loom:` lines · [3/1c·L3@102] [17/12c·L1@938]
- `apps/web/src/components/chat/UserMessageContextChips.tsx` · 1 hunk · 14 `loom:` lines · [31/33c·L1@86]
- `apps/web/src/composer-logic.test.ts` · 1 hunk · 1 `loom:` line · [13/16c·L1@272]
- `apps/web/src/reviewCommentContext.test.ts` · 1 hunk · 1 `loom:` line · [127/43c·L1@91]

### Per-hunk doctrine

#### `apps/web/src/components/ChatMarkdown.tsx` (2 hunks, 29 `loom:` lines)
Upstream added chat file-link downloads (#43833, `useFileDownload`) and a rendered preview for Markdown code fences in agent replies (#43101, `previewMarkdownFences`); #42671 removed the per-block `SharedTooltipProvider` (the root one now serves chat). Both hunks are one-line neighbours. Pull 16's re-homes (reference links and prose paths in `wordsHast.ts`, DL-2278; verified chips; document links) all merged silently.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @686 | 1/1c | #43833 `const downloadFile = useFileDownload(environmentId);` | `const openDocumentLink = useOpenDocumentLink(); // loom: document links` (a signed document follows its author, used at trial l.1005) | U | Loom's line, then upstream's line | no |
| 2 @2019 | 1/1c | #43101 `previewMarkdownFences,` in the `pre` island's context destructure | `decorateCodeBlock, // loom: in-fence path links` (passed to `SuspenseShikiCodeBlock` at trial l.2050) | U | Both lines in the destructure: `decorateCodeBlock, // loom: in-fence path links` then `previewMarkdownFences,` | no |

Merged silently and intact: #624's three marked lines in the `a` override (trial l.1503 to 1511), beside upstream's #44452 (remote localhost links) and #43525 (sandbox file links) in the same override.

#### `apps/web/src/components/ChatView.tsx` (4 hunks, 42 `loom:` lines)
Upstream added "Continue on another machine" (#44775): a `threadHandoffBannerItem` in the composer banner stack and a `threadHandoffSendBlockReason` in front of the send-blocked label. This is a move to a linked machine, unrelated to Loom's `/handoff` despite the name. Loom's hub-login banners and the query-thread fork wait label sit on the same lines.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @2870 | 1/1c | #44775 `const threadHandoffBannerItem = useThreadHandoffBannerItem(activeThreadShell);` | `const hubLoginBannerItems = useHubLoginBannerItems(); // loom` (re-login reminders and failing hub logins) | U | Both lines, Loom's first. Upstream's `handoffItems` on the next line needs its declaration | no |
| 2 @2956 | 1/1c | #44775 `...handoffItems,` (no branch-mismatch arm) | `...hubLoginBannerItems, // loom: …` | U | `...hubLoginBannerItems, // loom: re-log reminders and failing hub logins` then `...handoffItems,` | no |
| 3 @2973 | 1/1c | same, branch-mismatch arm | same | U | Same two lines in the same order | no |
| 4 @4065 | 13/12c | #44775 wraps the send-blocked label chain in `(threadHandoffSendBlockReason(activeThreadShell, messages) ?? ( … ))` | the chain plus `queryForkWaiting // loom: query thread ? gt("Forking the author once its turn ends")` (DL-2125's wrap) | D | Take upstream's 12 lines and insert Loom's arm inside the inner parenthesis, before `projectCloneSendBlockReason`: `… : worktreeSetupBlocksSend ? gt("Preparing worktree") : queryForkWaiting // loom: query thread` / `? gt("Forking the author once its turn ends")` / `: projectCloneSendBlockReason))`. The closing `))` stays on the last arm | reads |

#### `apps/web/src/components/GitActionsControl.tsx` (1 hunk, 6 `loom:` lines)
The only upstream change in this hunk is #42671's mechanical conversion of the base label's Base UI tooltip to `SharedTooltipTrigger`, still truncated. Loom #627 (25 Nov) replaced that truncated label with the full base name wrapped on its own line under the totals, because stacked branches share long prefixes and truncation hides the part that differs. The row's other Loom lines (`h-auto min-h-8`, the `flex-wrap` span) merged silently.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1749 | 4/9c | #42671 `SharedTooltipTrigger` around the truncated base label | #627's wrapped base label (`order-last … basis-full whitespace-normal … wrap-anywhere`) | take Loom | Loom's 4 lines; drop upstream's 9. Loom made a deliberate choice here five days before upstream's mechanical edit, and a wrapped label is readable without hover and on touch (the shared tooltip never opens on touch). `SharedTooltipTrigger` stays imported (used on 10 other lines of the file). DL row: "#627's wrapped base kept over #42671's truncated label" | reads |

#### `apps/web/src/components/chat/ComposerFooterControls.tsx` (1 hunk, 14 `loom:` lines)
Upstream added runtime-mode limits (#43162, Claude's Auto shown unavailable where its settings turn it off). Loom's context ring (DL-2123, kept by Carl's DL-2411) is mounted further down and merged silently.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @21 | 3/4c | #43162 `import { RuntimeModeLimitsTargetContext, useProviderRuntimeModeLimits } from "../../state/runtimeModeLimits";` | the ring's three imports (`LoomContextSpend`, `ContextWindowMeter`/`ContextWindowMeterPlaceholder`, `ContextWindowSnapshot`) | U | Upstream's import, then Loom's three | no |

#### `apps/web/src/components/chat/MarkdownThreadLink.tsx` (1 hunk, 7 `loom:` lines)
#42671 replaced the file's Base UI tooltip with `SharedTooltipTrigger` (the linked-machine chip); #43669 added `data-markdown-copy` to that chip. Loom's `ThreadMention` branch (status-led mention, DL-1818's held shell) merged silently and is not wrapped by any upstream tooltip, so no double tooltip.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @25 | 2/1c | #42671 `import { SharedTooltipTrigger } from "../ui/shared-tooltip";` | `import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";` (base line, nothing in the file uses it any more) and `import { ThreadMention } … // loom: status-led mention` | U (drop a base line) | Upstream's line plus Loom's `ThreadMention` import. Drop the `../ui/tooltip` import: keeping it is an unused import | no |

#### `apps/web/src/components/chat/MessagesTimeline.tsx` (3 hunks, 25 `loom:` lines)
Upstream reworked the minimap: strips shared between items in long threads (#44000) and a hit strip measured from the lane's offset so it no longer covers the Copy button when the lane is shifted (#42876, which replaced `resolveTimelineMinimapHitStripWidth(viewportWidth, contentWidth)` with `resolveTimelineMinimapHitStrip(sideGutter)` and dropped the `viewportWidth`/`contentWidth` locals). #41663 lets an HTML preview row run wider than the lane. #41317 removed `onOpenTurnDiff`. Loom's context-viz rail, wide-table bleed and 3d-3 rows merged silently except these three spots.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1005 | 1/2c | #44000 `const stripsInView = new Map<HTMLSpanElement, boolean>();` and its comment, used by the loop after the hunk | `publishVisibleRows(routeThreadKey, { ...visibleRange, scroll }, rows); // loom: context-viz` | U | Loom's line, then upstream's two lines | no |
| 2 @1130 | 7/5c | #42876 `const nextHitStrip = resolveTimelineMinimapHitStrip(sideGutter); setMinimapHitStrip(…)` | `setMinimapHitStripWidth(resolveTimelineMinimapHitStripWidth(viewportWidth, contentWidth));` (base line upstream replaced) then the wide-table bleed: `publishTimelineAvailableWidth(viewportElement, scroller ? timelineContentWidth(scroller) : viewportWidth)` | D + E | Upstream's 5 lines, then Loom's 6 bleed lines with the fallback written as `viewportElement.getBoundingClientRect().width` (upstream's function no longer declares `viewportWidth`, Rule E), closed by the shared `);`. Drop the base `setMinimapHitStripWidth(…)` line: neither the setter nor `resolveTimelineMinimapHitStripWidth` exists on upstream's side, and nothing in Loom uses either | reads |
| 3 @1482 | 3/2c | #41663 `className={cn("chat-content-lane", item.kind !== "html-render" && "overflow-x-clip")}` | `className={TIMELINE_ROW_CLASS_NAME}` (`chat-content-lane` with no clip at all, so a bled table can paint past the prose measure) and its two-line comment | take Loom | Loom's 3 lines. Loom's row never clips, which already gives upstream's HTML preview the room #41663 wants; taking upstream's would clip Loom's bled tables again. Upstream's comment goes | reads |

`resolveTimelineMinimapHitStripWidth` (listed in `lostdecls-automerged.txt` as lost from Loom's `MessagesTimeline.logic.ts`) is an upstream base function that #42876 replaced, not a Loom declaration. Its only caller anywhere is the base line on Loom's side of hunk 2, which S1 drops. Nothing for S2.

#### `apps/web/src/components/chat/ModelPickerContent.tsx` (1 hunk, 7 `loom:` lines)
Upstream #42041 ("model picker search finds a model by its ID") added the same `slug: model.slug,` line Loom added, plus a `slug` search field in `packages/client-runtime/src/modelSearch.ts`. Loom's slug search is superseded. Loom's excluded-models handling (DL-180) in the same function is untouched.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @717 | 1/1c | #42041 `slug: model.slug,` | `slug: model.slug, // loom: slug search tells same-named models apart` | Superseded | Upstream's line. DL row: "Loom's model slug search superseded by #42041", which also covers the `modelSearch.ts` and `modelSearch.test.ts` edit below. The `.toSorted(compareExcludedLast)` Loom line after the call merged silently and stays | reads |

#### `apps/web/src/components/chat/OpenInPicker.tsx` (2 hunks, 4 `loom:` lines)
Upstream #29771 moved the editor logo list out of `resolveOpenInOptions` into a new file, `apps/web/src/components/editorIcons.ts` (`editorIconOptions(platform)`), shared with the native file context menu (`editorMenuIcons.tsx`). The 118-line Loom side of hunk 1 is that base list with Loom's one `zed-remote` entry inside it. #41877 added `isEditorUnavailable` (file manager unavailable while a preview loads). Loom's three imports and `remoteEditorSshHost` merged silently.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @64 | 118/1c | #29771 `): ReadonlyArray<OpenInOption> => {` (the list now lives in `editorIcons.ts`) | the base list plus `// loom: zed over SSH from the viewer's machine (remoteEditorSshHost).` and the `{ Icon: Zed, value: "zed-remote", kind: "brand" }` entry | D (moved) | Take upstream's line; drop all 118 lines (the icon imports they need are already gone from the trial file). Re-home the `zed-remote` entry into `editorIcons.ts` (see Unmarked files S1 must edit) | reads |
| 2 @246 | 7/1c | #41877 `if (!editor \|\| isEditorUnavailable(editor)) return false;` | `if (!editor) return false;` (base) then the client-launched editor short-circuit (`tryClientEditorLaunch(editor, openInCwd, remoteEditorSshHost)`, 5 lines, marked) | U | Upstream's guard line, then Loom's 5 lines (comment and `if` block). `isEditorUnavailable` only matches `file-manager`, so the order does not matter for `zed-remote` | no |

#### `apps/web/src/components/chat/TimelineAssistantRows.tsx` (1 hunk, 4 `loom:` lines)
#41317 deleted the changed-files card from this file, and with it the VCS-status atom the card read; #42671 converted the remaining tooltips. Loom's `ProseFigure` (context-viz) and `DocumentQueryPromoteButton` (query threads) merged silently at trial l.54 and l.255.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @26 | 7/1c | #42671 `import { SharedTooltipTrigger } from "../ui/shared-tooltip";` | base `useAtomValue`, `AsyncResult, Atom`, `vcsEnvironment` imports and `const NO_VCS_STATUS = Atom.make(AsyncResult.initial());`, plus Loom's two imports | U (drop base lines) | Loom's two marked imports, then upstream's line. Drop the three base imports and `NO_VCS_STATUS`: upstream deleted them with the card (#41317) and nothing in the trial file uses them | reads |

#### `apps/web/src/components/chat/TimelineUserMessageRow.tsx` (2 hunks, 14 `loom:` lines)
#42671 converted the user message's timestamp tooltip to `SharedTooltipTrigger` and removed the file's `../ui/tooltip` import (it is absent from the trial file). Loom's 3d-3 control bubble attribution and context-viz figure merged silently elsewhere.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @102 | 3/1c | #42671 `import { SharedTooltipTrigger } from "../ui/shared-tooltip";` | three marked imports (`ControlBubbleAttribution`, `ControlBubble` type, `RowFigure`) | U | Loom's three, then upstream's | no |
| 2 @938 | 17/12c | #42671 timestamp as `SharedTooltipTrigger` | `<RowFigure userMessageId={…} // loom: context-viz />` then the base Base UI timestamp tooltip | D | Loom's `RowFigure` (3 lines), then upstream's 12. Drop the base `<Tooltip>` block: `Tooltip` is no longer imported, so keeping it does not compile | reads |

#### `apps/web/src/components/chat/UserMessageContextChips.tsx` (1 hunk, 14 `loom:` lines)
#42671 converted the mention chip's tooltip to `SharedTooltipTrigger`. Loom's only change inside the chip is its click: a signed document follows its author (`openDocumentLink`) instead of `useRightPanelStore.getState().openFile`, and Loom removed the `useRightPanelStore` import (merged silently). #620's lines are intact outside the hunk.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @86 | 31/33c | #42671 the chip under `SharedTooltipTrigger` with `label={<WorkspaceEntryTooltip …/>}` and `className="pointer-events-auto"` | the base Base UI tooltip around the same chip, with `onClick={() => { if (ctx.threadRef) openDocumentLink(ctx.threadRef, props.record.path); // loom: }}` | D | Take upstream's 33 lines and replace its `onClick` body (`if (ctx.threadRef) useRightPanelStore.getState().openFile(…)`) with Loom's one marked line. Upstream's body as is does not compile here: `useRightPanelStore` is not imported | reads |

#### `apps/web/src/composer-logic.test.ts` (1 hunk, 1 `loom:` line)
#43302 lets `@`, `#`, `$` and `/` menus open after CJK full-width spaces and non-breaking spaces (`isWhitespace` is now `/\s/`). Loom's `!` thread trigger (DL-750) still needs a token-start `!`, which the new rule keeps.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @272 | 13/16c | #43302 `it.each(["\u3000", "\u00a0"])("detects completion after Unicode space %j", …)` | the `!` thread-trigger test (DL-750) | T | Both tests: Loom's 13 lines, a `  });` closing it and a blank line, then upstream's 16 (the shared `  });` after the hunk closes upstream's) | no |

#### `apps/web/src/reviewCommentContext.test.ts` (1 hunk, 1 `loom:` line)
#42863 added one test at the spot where Loom added four (review comments as a `line` / `mdx-anchor` union: three `kind: "line"` cases and the mdx-anchor round-trip). The imports it needs (`buildDiffReviewComment`, `parsePatchFiles`) merged silently.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @91 | 127/43c | #42863 "falls back to a line-count label when mixed diff-side line numbers decrease" | four Loom tests | T | Loom's 127 lines, a `  });` closing the mdx-anchor test and a blank line, then upstream's 43 (the shared `  });` closes upstream's) | no |

### Silently merged files in this zone Gate 2 should read

- `apps/web/src/markdown/wordsHast.ts`: Loom's ten `loom` lines (project reference links in `linkText()`, the prose-path island after sanitising, DL-2278) sit beside 212 upstream lines (#43801 footnotes across chunks, #44889 indented code, #45192 CJK punctuation on file chips). Present at trial l.24, 25, 69 to 72, 613, 614, 641, 1317; read that the reference-link split still runs after the change-request autolinks.
- `apps/web/src/components/chat/MarkdownFileLink.tsx`: Loom's click-time re-verify (`onVerifyBeforeOpen`) beside #43833's Download action and #42671's tooltip changes in the same `chip`.
- `apps/web/src/components/ChatMarkdown.tsx` `a` override (trial l.1490 to 1600): #624's pull-request-first path beside #44452 and #43525.
- `apps/web/src/components/chat/MessagesTimeline.logic.ts`: Loom's timeline row types beside #41317's removal of `assistantTurnDiffSummary` and #44037.
- `apps/web/src/uiStateStore.ts`: #41317 dropped the persisted per-turn folder expansion; no Loom key in it.

### Unmarked files S1 must edit

- `apps/web/src/components/editorIcons.ts` (new upstream file, #29771): add Loom's entry after the `zed` entry, as it sat in `OpenInPicker.tsx`:
  `// loom: zed over SSH from the viewer's machine (remoteEditorSshHost).` / `{ Icon: Zed, value: "zed-remote", kind: "brand" },`. Without it "Zed (remote)" disappears from the Open in picker. The same list feeds `editorMenuIcons.tsx`, which then gives the file context menu's Zed (remote) row the Zed logo.
- `packages/client-runtime/src/modelSearch.ts` (merged silently, **does not compile**): Loom's slug search and #42041's both landed, so the type declares `slug?: string;` twice (TS2300) and the slug is scored twice. Take upstream's file whole: `git show 46f558a487:packages/client-runtime/src/modelSearch.ts > packages/client-runtime/src/modelSearch.ts` (Loom's only changes in it are the four slug lines). Same for `packages/client-runtime/src/modelSearch.test.ts`: Loom's one test ("matches on the slug…") guards what upstream's "finds a model by its full or bare ID" now guards (Rule T, superseded); take upstream's file. Same DL row as `ModelPickerContent.tsx` hunk 1. User-visible difference: a slug match now ranks after name, provider and driver matches instead of just after the name; searching an id still finds the model.

### Left for the integration tracks (S2)

- `apps/web/src/loom/context-viz/timeline/timeline.preview.tsx` l.86: `onOpenTurnDiff: undefined,` sets a field #41317 removed from `TimelineRowSharedState`. It compiles (the object is cast `as unknown as`) but is dead; delete the line.
- Live checks for S4 on the timeline: a wide Markdown table still bleeds past the prose column, an HTML preview row still runs wide, and the minimap hit strip does not cover Copy (hunks 2 and 3 of `MessagesTimeline.tsx`); the Diff "Changes" row in Thread details shows a long stacked base wrapped; "Open in > Zed (remote)" still launches on the viewer's machine.
