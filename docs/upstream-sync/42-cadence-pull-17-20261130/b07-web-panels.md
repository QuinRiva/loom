## Appendix B.7: web panels: files, diff, right panel, browser preview (9 files, 27 hunks, 201 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

The shape of this zone: upstream rebuilt the file preview this week. #40631 loads files past 1 MB in full and renders every Markdown file as small pieces in a virtualised list (`ChunkedMarkdown`); #43254 and #44374 give rendered Markdown, code, logs, CSV and notebooks a per-thread reading position that survives a thread switch; #44517 gives every file tab one shared reveal counter. Most of `FilePreviewPanel.tsx`'s weight is Loom's rendered-Markdown surface meeting `ChunkedMarkdown`. The right-panel store version stays at Loom's **17**: upstream did not bump it (16 at both `B` and `U`), and nothing upstream added is persisted in a new shape, so Carl's saved layout loads with no migration.

### Paths in this zone
- `apps/web/src/components/DiffPanel.tsx` · 2 hunks · 39 `loom:` lines · [1/1c] [1/2c]
- `apps/web/src/components/diffs/AnnotatableCodeView.tsx` · 4 hunks · 20 `loom:` lines · [15/3c] [2/2c] [1/1c] [2/1c]
- `apps/web/src/components/files/FileBrowserPanel.tsx` · 3 hunks · 22 `loom:` lines · [1/1c] [1/2c] [1/1c]
- `apps/web/src/components/files/FileMarkdownPreview.tsx` · 2 hunks · 1 `loom:` line · [3/2c] [0/9B]
- `apps/web/src/components/files/FilePreviewPanel.browser.test.tsx` · 1 hunk · 2 `loom:` lines · [1/10c]
- `apps/web/src/components/files/FilePreviewPanel.tsx` · 10 hunks · 62 `loom:` lines · [2/2c] [1/1c] [13/2c] [2/1c] [35/0o] [87/20c] [13/2c] [40/12c] [4/7c] [25/12c]
- `apps/web/src/components/preview/PreviewView.tsx` · 1 hunk · 7 `loom:` lines · [7/1c]
- `apps/web/src/rightPanelStore.test.ts` · 3 hunks · 15 `loom:` lines · [4/3c] [8/1c] [10/1c]
- `apps/web/src/rightPanelStore.ts` · 1 hunk · 33 `loom:` lines · [15/12c]

### Per-hunk doctrine

#### `apps/web/src/components/files/FilePreviewPanel.tsx` (10 hunks, 62 `loom:` lines)
Upstream: #40631 (large files in full; rendered Markdown always through `ChunkedMarkdown`; the read-only source view moved from Pierre's `Virtualizer` to `StyledDiffCodeView`, no longer keyed on text length), #44374 (`PreviewPositionKey` context, module-level `codeScrollPositions` in `useFileLineReveal`, which now returns a factory taking `"virtualizer" | "codeView"`), #44935 (moved `selectRenderedContentOnSelectAll` to `fileSurfaceChrome.tsx`), #44381 (`file.data.readOnly` for files in linked-in folders), #45132 (image `useAssetUrlState(…, workspaceMutationId)`), #33827 (Save), #45196 (locale byte counts), #45441 (reveal in a large file).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @62 | 2/2c | #44374/#40631 `type ComponentProps`, `type RefObject` | `type KeyboardEvent as ReactKeyboardEvent` (base line, only used by the select-all helper upstream moved) and `type ReactNode` for BleedFrame | U | Upstream's two lines, then `type ReactNode, // loom: ReactNode (BleedFrame)`. Drop `ReactKeyboardEvent` (its only user goes in hunk 5) | no |
| 2 @75 | 1/1c | #41877 `fileManagerActionForPath` import | `useTimelineAvailableWidthVar` import (wide-block bleed, #178) | U | Both lines; Loom's keeps its `// loom: bleed` | no |
| 3 @257 | 13/2c | #45132 `useAssetUrlState(env, resource, props.workspaceMutationId)`: a linked image re-mints its grant per workspace mutation | Loom #508's image half: the image re-downloads only when its file revision changes (`useAssetUrlRefresh` + `useWorkspaceMutationRefresh`, `revision`, `failedRevision`, keyed `RevisionImage` below) | take Loom | Loom's 13 lines; do **not** add upstream's third argument. Upstream still keys the image on a URL carrying `workspace-revision=<mutation id>`, so its image reloads after every agent command; Loom's refresh already re-mints the grant per mutation, which covers upstream's "replacement needs a new grant" case. The rest of the function below the hunk is already Loom's | reads |
| 4 @733 | 2/1c | #44374 return type `(scroller: "virtualizer" \| "codeView", complete?: boolean) => FilePostRender` | `revealConsumed: boolean` parameter (a remembered position already covers this reveal) and the old return type | D | `revealConsumed: boolean, // loom: a remembered position already covers this reveal` then upstream's return-type line. The body already carries Loom's `state.handledRequestId = revealConsumed ? revealRequestId : null; // loom:` | no |
| 5 @1305 | 35/0o | #44935 moved `selectRenderedContentOnSelectAll` to `fileSurfaceChrome.tsx` (ChunkedMarkdown uses it there) | `BleedFrame` (Loom) and base's `selectRenderedContentOnSelectAll` (identical to base) | A caveat | Keep `BleedFrame` with its two comments; drop the 20-line `selectRenderedContentOnSelectAll` (it uses `isMacPlatform`, which the trial no longer imports). Give `BleedFrame` a `className = "w-full min-w-0"` parameter so hunk 6 can make it a flex column around `ChunkedMarkdown` | reads |
| 6 @1369 | 87/20c | #40631 `RenderedMarkdownSurface` returns `<ChunkedMarkdown {...splitMarkdown(contents)} … onTaskListChange={onTaskListChange} />` with `onTaskListChange` undefined when `readOnly`; #43254 its reading position per thread | three branches: `.mdx` (ScrollArea + remembered scroll + BleedFrame + `PlanDocumentContext` + `LoomMdxAnnotationLayer`), read-only `.md` (FileMarkdownPreview without task toggles), editable `.md` (ScrollArea + remembered scroll + BleedFrame + select-all + task toggles) | D, part Superseded | Keep Loom's `documentLocation` line and the whole `.mdx` branch unchanged. Drop Loom's read-only `.md` branch and editable `.md` branch (Superseded by #40631: upstream's `onTaskListChange = readOnly ? undefined : …` is the read-only path, ChunkedMarkdown keeps its own per-thread position and select-all; `FileMarkdownPreview` is no longer imported in the trial file). Then upstream's `onTaskListChange` block and `return ( <BleedFrame className="flex min-h-0 w-full min-w-0 flex-1 flex-col"> {/* loom: wide-block bleed */} <ChunkedMarkdown …/> </BleedFrame> );`. DL row: "rendered `.md` previews take upstream's piece renderer; Loom keeps the bleed around it" | **reads** |
| 7 @1655 | 13/2c | #40631 `markdownRenderable = isMarkdown && byteLength <= FULL_TEXT_MAX_BYTES` (64 MB) | `mdxTruncated` guard, `contents`/`unboundedLines`/`elidedContents` (long-line preview, #277) | U | Loom's 12 lines through `elidedContents`, then upstream's `markdownRenderable` line, then `const renderMarkdown = markdownRenderable && !mdxTruncated && renderMarkdownPreferred && revealHandled; // loom: !mdxTruncated`. Loom's 8 MB `.mdx` read budget stays: a truncated `.mdx` now goes to upstream's large-text viewer as source, never the MDX compiler | reads |
| 8 @1826 | 40/12c | #33827 `downloadFile`/`rendersOwnSave`/`handleSave`; #44374 `positionKey = useContext(PreviewPositionKey)` and `fileLineReveal = useFileLineReveal(relativePath, positionKey, revealLine, revealRequestId)` | `scrollKey`, `revealConsumed`, `scrollRefFor`, `onFilePostRender = useFileLineReveal(…, revealConsumed)`, then change review (`loomReviewRef`, `loomMarks`, `loomChoice`, `loomChange`, `loomShowsChange`) | D | Loom's comment and `scrollKey`, `revealConsumed`, `scrollRefFor`; upstream's Save block and `positionKey`; then `const fileLineReveal = useFileLineReveal(relativePath, positionKey, revealLine, revealRequestId, revealConsumed /* loom */);`; then Loom's change-review lines from `// loom: diff author query` down. Drop Loom's `onFilePostRender` (its two callers become `fileLineReveal("codeView")` in hunk 10 and the already-merged `fileLineReveal("virtualizer")`) | **reads** |
| 9 @2109 | 4/7c | #40631 narrowed the 1 MB notice to `file.data?.truncated && renderMermaid` (everything else now loads in full); #45196 `sizeFormat` | `previewNotices.length > 0` and `{previewNotices.join(" ")}` (read cap + long-line notices) | D | Loom's four lines. Outside the hunk (trial ~1700) set `const truncatedReadShown = file.data?.truncated === true && renderMermaid; // loom: upstream's condition (#40631)` and make the first notice upstream's string as upstream wrote it: `gt("{count, plural, one {Preview limited to the first 1 MB of a {formatted} byte file.} other {…}}", { count: file.data.byteLength, formatted: sizeFormat.format(file.data.byteLength) })` (copy the exact text from `:3:`). The `isMdx ? "8 MB"` wording goes: a truncated `.mdx` now streams in full as source, so the notice would be false. The long-line notice stays as is | reads |
| 10 @2320 | 25/12c | #40631 read-only `SourceFilePreview` keyed `${threadRef.threadId}:${relativePath}`, no text-length key, `fileLineReveal("codeView")`; #44381 `file.data.readOnly === true` | `unboundedLines` read-only arm, elided text, and a keyed `className="contents"` wrapper whose ref hands the scroller to remembered scroll, inside an outer `DiffWorkerPoolProvider` | D | Upstream's condition with Loom's arm: `file.data.truncated \|\| file.data.readOnly === true \|\| isHostFile \|\| unboundedLines \|\| !canWriteFiles` (comment `// loom: unboundedLines renders elided and read-only`). Keep Loom's outer `<DiffWorkerPoolProvider>` and wrapper, re-keyed `${threadRef.threadId}:${relativePath}:${resolvedTheme}` (no length: upstream stopped remounting on streamed text), with `ref={(element) => scrollRefFor("source")(element?.querySelector(".file-preview-virtualizer"))}`. **The selector is the fix**: upstream's `ReadOnlySourcePreview` now wraps `StyledDiffCodeView` in its own `display: contents` div, so Loom's `element?.firstElementChild` would hand remembered scroll a div that never scrolls. Inside: upstream's `SourceFilePreview` with `text={elidedContents ?? file.data.contents}`, `cacheKey={projectFileCacheKey(cwd, relativePath, elidedContents ?? file.data.contents)}` (`// loom: elided long lines`), `onPostRender={fileLineReveal("codeView")}`. The outer provider stays because the inner one (inside `StyledDiffCodeView`) renders nothing until the worker pool is ready, and the wrapper's ref must run after the scroller exists | **reads** |

Merged silently in this file and correct: `RevisionImage`, `isMdx`, the 8 MB `.mdx` read budget, `LoomMdxAuthorLine`/`LoomMdxReviewCount`, `rememberScroll={scrollRefFor("source")}` on `EditableFileSurface`, `loomExpansionKey`/`revealPath`/`loomMarks` on `FileBrowserPanel`, Loom's line-top resolver in `useFileLineReveal`.

#### `apps/web/src/components/files/FileMarkdownPreview.tsx` (2 hunks, 1 `loom:` line)
Upstream: #41505 (relative images in timestamped and root folders: `slice(0, lastSeparator + 1)`), #43801 (`extensions` prop).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @4 | 3/2c | #43801 `type MarkdownExtensions`; base's `resolvePathLinkTarget` | `documentBaseDir` import (one base directory shared with the `.mdx` `<Image>` block) | U | Upstream's `MarkdownExtensions` import, Loom's three lines. Drop `resolvePathLinkTarget` (only hunk 2 used it) | no |
| 2 @26 | 0/9B | #41505 the base-directory computation with the `+ 1` fix | none (Loom moved this into `planDocument.ts`) | Rule E, not B | Take nothing: the merged `imageBaseDir={documentBaseDir(props.relativePath, props.cwd)}` stays. Carry upstream's fix into Loom's helper instead (Unmarked files, below); without it upstream's new test "rendered Markdown relative images" fails and a `/README.md` or `2026-11-23T14:05/` document loses its images | reads |

#### `apps/web/src/components/files/FilePreviewPanel.browser.test.tsx` (1 hunk, 2 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @201 | 1/10c | #44374, #40631, #45208 and others: ten viewer imports | `resetRememberedScrollsForTests` import (DL-2285) | T | Both. Loom's `setup()` call (line 234) merged | no |

#### `apps/web/src/components/files/FileBrowserPanel.tsx` (3 hunks, 22 `loom:` lines)
Upstream: #42870 (Refresh reads only the folders on screen: `revalidateDirectory` in the row decoration, which became a block body), #43018 (a chain of single folders opens in one click: `directoryEntries` dependency), #30027, #43833, #43360.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @360 | 1/1c | #42870 `revalidateDirectory = useStableCallback(revalidate)` | `loomFolderChangesRef` (folder change counts, #427) | U | Both | no |
| 2 @404 | 1/2c | #42870 `renderRowDecoration` now a block body: `… : null; },` | `: loomFolderChangeDecoration(loomFolderChangesRef.current, item.path), // loom: count` | D | `: loomFolderChangeDecoration(loomFolderChangesRef.current, item.path); // loom: count` (semicolon, not comma: it now ends a `return`) then `},` | reads |
| 3 @526 | 1/1c | #43018 dep `directoryEntries` | dep `loomChangedOnly` | U | `}, [directoryEntries, directoryPaths, expansionRoot, load, loomChangedOnly, model, pendingExpandedPaths]); // loom: loomChangedOnly` | no |

Folder memory (issue #607 item 2): `useLoomTreeExpansion` (trial line ~615) is narrowed to Changed only under §8.2's pre-ruling candidate; the edit is in Unmarked files below.

#### `apps/web/src/components/DiffPanel.tsx` (2 hunks, 39 `loom:` lines)
Upstream: #43920 (Changes opens the branch diff on a new thread: `panelThreadRef = routeThreadRef ?? <the draft's ref>`), #44556 (images in expanded rows), #42671, #45446, #43140, #42851. Loom #627's `canSelectBranchBase … && !loomReview` merged silently (trial line 711).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1003 | 1/1c | #43920 `threadRef: … : panelThreadRef` | `: routedThreadRef` (file opens stay with the main window's thread while the panel follows a review, #583) | D | `threadRef: repositoryFile?.insideThreadFolder === false ? null : (routedThreadRef ?? panelThreadRef), // loom: the main window's thread`. `useReviewFollow(null)` returns a null ref, so on a new thread `routedThreadRef` is null and the draft's ref applies, as upstream intends | reads |
| 2 @1905 | 1/2c | #44556 `imagePreviewPath`, `renderImagePreview` | `authorCard={loomAuthorCard} // loom: diff author query` | U | Loom's line, then upstream's two (both are declared in the trial, lines 969 and 977) | no |

#### `apps/web/src/components/diffs/AnnotatableCodeView.tsx` (4 hunks, 20 `loom:` lines)
Upstream: #44556 (image rows), #45468 (an upward-dragged comment anchors below the range: `const selection = comment.selection ?? range`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @109 | 15/3c | #44556 `imagePreviewPath?`, `renderImagePreview?` props | `authorCard?` (#582), `loomEdit?` (inline diff editing, #590) | U | Loom's 15 lines, then upstream's 3 | no |
| 2 @155 | 2/2c | same, destructure | same | U | `authorCard, // loom`, `loomEdit, // loom: inline diff editing`, `imagePreviewPath,`, `renderImagePreview,` | no |
| 3 @243 | 1/1c | #44556 `${imagePath ?? ""}` in the item version | `${loomEdit?.active ? "e" : ""}` | U | `` `${fileVersion}:${collapsed ? "1" : "0"}:${imagePath ?? ""}:${loomEdit?.active ? "e" : ""}:${annotations `` (inside the template literal: no comment fits; the `// loom: inline diff editing` on the line above covers it, as at `HEAD`) | no |
| 4 @304 | 2/1c | #45468 `const selection = comment.selection ?? range;` | `authorCard?.onFocus({ filePath, range })`, `setLoomCommenting(false)` | U + E | Upstream's line first, then `authorCard?.onFocus({ filePath, range: selection }); // loom: diff author query` and `setLoomCommenting(false); // loom`. The draft's entry now carries `selection`, which the author card renders; focusing the same normalised range keeps the card and the follow focus on one range (`selection` fits `SelectedLineRange`: upstream assigns it to the entry's `range`) | no |

`apps/web/src/loom/review/FileChangeView.tsx` uses `AnnotatableCodeView`; upstream's two new props are optional, nothing to do.

#### `apps/web/src/components/preview/PreviewView.tsx` (1 hunk, 7 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @112 | 7/1c | #42671 `SharedTooltipTrigger` import | `previewAnnotationPicks` import (per-tab pick, DL-1214) | U | Both. The trial already uses `usePreviewPickActive(runtimeTabId)` and has no upstream `pickActive` state left (#45846 and #41720 merged around it) | no |

#### `apps/web/src/rightPanelStore.ts` (1 hunk, 33 `loom:` lines)
Upstream: #44517 (one reveal counter for every file tab: `let lastFileRevealRequestId`, `++lastFileRevealRequestId` in `openFile`, raised from persisted tabs in a new `onRehydrateStorage`), #43946 (`closeSurfaces`, `moveSurfaces`), #44358. `RIGHT_PANEL_STORAGE_VERSION` is 16 at both `B` and `U`: **Loom's 17 stays, no bump** (trial line 168). `snapshotRightPanel`, `restoreRightPanel`, `openFileAbsolute`, `openFilesAt`, `followDocumentToAuthor`, `seedWorkstream` are all present in the trial.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1206 | 15/12c | #44517 `openFile`'s body: `fileSurface(relativePath, normalizeRevealLine(line), ++lastFileRevealRequestId)` | `return upsertFileSurface(current, relativePath, line, null);` (absolute-path-aware file surface), then Loom's `openFileAbsolute` and the head of `openFilesAt` | D | Loom's 15 lines. Upstream's change re-homes into Loom's `upsertFileSurface` (auto-merged, trial line ~439): replace `(existing?.revealRequestId ?? 0) + 1,` with `++lastFileRevealRequestId, // loom: upstream's one counter (#44517)`. Every Loom file opener (`openFile`, `openFileAbsolute`, `followDocumentToAuthor`) goes through it. `upsertFileSurface` is defined above upstream's `let lastFileRevealRequestId` (trial line 957); it is only called from store actions after module load, so no reorder is needed unless lint objects | **reads** |

#### `apps/web/src/rightPanelStore.test.ts` (3 hunks, 15 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1011 | 4/3c | #44517 `revealRequestId: expect.any(Number)` | `absolutePath: null, // loom: absolute-path-aware file surface`, `revealRequestId: 1` | T | `absolutePath: null, // loom: …`, then upstream's three lines | no |
| 2 @1035 | 8/1c | #44517 compares to the captured `file` | Loom's literal with `absolutePath: null` | T | Upstream's `file` (captured from the store, so it carries `absolutePath`) | no |
| 3 @1052 | 10/1c | same | same | T | Upstream's `expect(state().surfaces).toEqual([file]);` | no |

### Silently merged files in this zone Gate 2 should read
- `apps/web/src/components/files/ChunkedMarkdown.tsx`: now renders every rendered `.md` preview (hunk 6); its pieces go through `FileMarkdownPreview`, so Loom's `documentBaseDir` and the BleedFrame variable reach them.
- `apps/web/src/components/files/ReadOnlySourcePreview.tsx`: the structure hunk 10's selector depends on (`StyledDiffCodeView` with `file-preview-virtualizer`, inside a `contents` div).
- `apps/web/src/components/files/previewPosition.ts`: upstream's per-thread position memory that now runs beside Loom's on the code views.
- `apps/web/src/loom/review/treeExpansion.ts`: Loom-only; its doc comment changes with the Changed-only narrowing.
- `apps/web/src/components/files/rememberedScroll.loom.ts`: Loom-only; its tab-close cleanup comment ("a recreated file tab restarts its reveal ids at 1") is stale under #44517 but the cleanup is harmless.

### Unmarked files S1 must edit
- `apps/web/src/components/files/mdx-plan/planDocument.ts` (Loom-only): in `documentBaseDir`, `relativePath.slice(0, lastSeparator)` becomes `relativePath.slice(0, lastSeparator + 1)`. Upstream's #41505 fix, carried into Loom's shared helper so `.md` images and the `.mdx` `<Image>` block both get it.
- `apps/web/src/rightPanelStore.ts` line ~439 (outside the hunk): `++lastFileRevealRequestId` in `upsertFileSurface`, as hunk 1 says.
- `apps/web/src/components/files/FilePreviewPanel.tsx` line ~1700 (outside the hunks): `truncatedReadShown` and the first `previewNotices` entry, as hunk 9 says.
- `apps/web/src/components/files/FileBrowserPanel.tsx` line ~615 (outside the hunks), under the Changed-only pre-ruling: `useLoomTreeExpansion(model, loomChangedOnly === null ? null : loomExpansionKey, directoryPaths, !query.trim());` with the comment `// loom: Changed only opens every folder to a marked file unless the user collapsed it; Everything uses upstream's stored folders`. In `apps/web/src/loom/review/treeExpansion.ts`, rewrite the doc comment to say the hook runs under Changed only. If Carl keeps the per-thread memory instead, skip both.

### Left for the integration tracks (S2)
- **Typecheck**: `FileMarkdownPreview.tsx` imports after hunk 1; `range: selection` in `AnnotatableCodeView.tsx` hunk 4; nothing else in this zone is expected.
- **Lint**: `no-use-before-define`, if enabled, on `lastFileRevealRequestId` inside `upsertFileSurface` (fix by moving upstream's declaration and its comment above `upsertFileSurface`, marked). The long-line notice is a template string, as at `HEAD`.
- **Tests (Rule T)**: `rightPanelStore.test.ts` "openFileAbsolute opens an out-of-workspace read-only file surface" (trial line ~1249) asserts `revealRequestId: 1`; make it `expect.any(Number)` like upstream's cases. `FilePreviewPanel.browser.test.tsx`: run upstream's new cases for #44374 (code view returns to each thread's offset after a remount), #43254/#44935 (rendered Markdown), #41505 (relative images, needs the `planDocument.ts` edit) and #44517. If the code-view offset case misses by a few pixels because Loom's line-anchored restore lands first, apply DL-2285's approach (Loom's restore yields when it has nothing of its own for the key) rather than dropping the case.
- **S4 journeys**: in the findings file (`panels`), sections "Seams" items 1 and 2.
