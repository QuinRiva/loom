## Appendix B.7: web panels: right panel, diff, files, preview (11 files, 34 hunks, 271 `loom:` lines)

Owned by the **S1 chat lane** (with B.6). The lane also makes the unmarked edits below: **13 places in 5 files**. Gate 1 reads **16** rows here and 3 of the edits. Read with §7 (the rules), §8 (the rulings) and B.9, whose contracts this zone compiles against. Written from a read of both sides of every hunk, then applied by script to a copy of the trial: every resolved file parses, declares every name it uses and imports only names that exist. "@line" numbers are lines of the mid-merge trial file. The resolved copies and the script are in `.artifacts/pull21-measure/resolved/panelspkgs/` (gitignored, in this worktree); diff a lane's result against them. Where a tag's line breaks differ from a row, leave it to the formatter.

Most hunks are unions. Five things are not mechanical:

1. **Typing into a changed file's comparison can lose what was typed.** Upstream now refuses to save over an agent's change (#62524). To do so, a save writes nothing unless a draft has been published, and reports success. Loom's comparison view (`loom/review/FileChangeView.tsx`, no conflict, no marker) publishes its draft 400 ms after the last key and never says which text it replaces. Edit 3 fixes both.
2. **The ten hunks in `DiffPanel.tsx` have two causes**, given once above its table: Loom's narrow header against upstream's, and upstream's new repository checkout.
3. **One counter for "go to this line" requests.** Upstream's file pop-up and the side panel now share it, so a file moved from one to the other keeps its place. Loom keeps the counter in another spot in `rightPanelStore.ts`. Two counters compile, and a clicked line link is then sometimes ignored.
4. **Two storage versions.** `rightPanelStore.ts`: Loom **18**, upstream **17** at both the base and the target. The resolved value is **18**, outside every marker. `diffPanelStore.ts`: Loom **5**, upstream **2**. The resolved value is **5** with Loom's migration, on upstream's new storage that merges browser tabs. With either of upstream's numbers, Carl's saved layout is discarded or read by the wrong rules.
5. **The pop-up.** Upstream opens a clicked file in a dialog over the chat (#63563) and renders it with the same component.

### Loom's lines inside the pop-up

| Loom's lines in `FilePreviewPanel.tsx` | In the pop-up |
| --- | --- |
| Remembered place in a file | Right. It is kept per thread and file, so the pop-up and the panel share it, which is what upstream's "Open in panel" wants. The one rule tied to the side panel, forgetting a closed tab's place, never fires for the pop-up; 200 places are kept at most |
| Change marks and the whole-file comparison | Right. A file this thread changed opens as its comparison there too. A control in it that opens the side panel closes the pop-up; upstream built it to give way |
| The review bar over the file tree | Right. The tree starts closed in the pop-up |
| Typing into a file or a comparison | Right, once edit 3 is in |
| `.mdx` documents | **Wrong there, by reading (not run).** Escape in a half-typed comment reaches the pop-up too and closes it, and a question's preview card is drawn outside the pop-up, so a click in the card counts as a click away. Links in the chat already open documents in the side panel (DL-4515); edit 5 sends the one remaining way in, the pop-up's own file tree, there too (DL-4682) |
| Markdown opens rendered; long lines cut; wide tables | Right |

### Paths in this zone
- `apps/web/src/components/DiffPanel.tsx` · 10 hunks · 72 `loom:` lines · o@409:3/0 c@606:6/1 c@1501:10/11 c@1536:2/1 c@1757:2/1 c@1801:2/4 c@1861:2/1 c@1881:2/2 c@2020:2/1 c@2194:3/5
- `apps/web/src/components/files/FilePreviewPanel.tsx` · 10 hunks · 59 `loom:` lines · c@172:1/2 c@183:27/6 c@259:3/1 c@878:1/1 c@971:18/10 c@1007:1/9 c@1857:11/9 c@1939:2/1 c@2060:2/2 c@2308:23/2
- `apps/web/src/components/files/FilePreviewPanel.browser.test.tsx` · 2 hunks · 4 `loom:` lines · c@648:2/1 c@660:19/29
- `apps/web/src/components/files/FileBrowserPanel.tsx` · 1 hunk · 22 `loom:` lines · c@544:1/4
- `apps/web/src/components/files/projectFilesQueryState.ts` · 3 hunks · 6 `loom:` lines · o@6:2/0 c@29:3/1 c@110:22/1
- `apps/web/src/components/preview/PreviewView.tsx` · 1 hunk · 7 `loom:` lines · c@133:7/1
- `apps/web/src/components/diffs/AnnotatableCodeView.tsx` · 1 hunk · 31 `loom:` lines · c@11:3/3
- `apps/web/src/components/RightPanelTabs.tsx` · 1 hunk · 23 `loom:` lines · c@26:9/1
- `apps/web/src/components/GitActionsControl.tsx` · 1 hunk · 6 `loom:` lines · c@1895:3/14
- `apps/web/src/rightPanelStore.ts` · 3 hunks · 34 `loom:` lines · o@1250:0/7 c@1582:3/1 c@1610:1/15
- `apps/web/src/diffPanelStore.ts` · 1 hunk · 7 `loom:` lines · c@287:7/2

### Per-hunk doctrine

#### `apps/web/src/components/DiffPanel.tsx` (10 hunks, 72 `loom:` lines)

**Cause one, hunks 3 to 9: two fixes for one crowded header.** Loom's #683 stopped the toolbar covering the pickers: the pickers take the width of their content, their labels are cut by a one-line clamp instead of an ellipsis, and the toolbar scrolls. This week upstream fixed the same fault (#69634, #70322) by letting the whole header wrap to a second row, and gave every branch and folder name a fixed reading direction (#62568, the `dir` attributes). The header row that wraps is in `DiffPanelShell.tsx`, which Loom never changed, so it arrives by itself. The resolution is **Loom's classes with upstream's `dir` attributes** (DL-4675). Taking upstream's classes in any one hunk compiles and breaks the narrow header. What Carl would see: as today while the header fits on one row; on a phone or a very narrow panel the toolbar drops to a second row, whole, where today it scrolls.

**Cause two, hunks 1, 2 and 10: #69634**, which reads the chosen repository's own checkout and renamed the section id so two repositories' comments do not mix. Hunk 1's `threadFolderIsRepo` is now declared further down by that change.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @409 | 3/0o | #69634 | `threadFolderIsRepo`, and the branch of a finished child whose checkout is gone | D | Loom's last two lines (the comment and `removedCheckoutBranch`). **Delete** the first: it is declared again @463 | **reads** |
| 2 @606 | 6/1c | #69634 `const sectionId` | The Turn list offers only turns that changed a file | U | Loom's first five lines, then upstream's `  const sectionId = toolCallSelection` in place of Loom's `reviewSectionId`. Edit 1 goes with it | **reads** |
| 3 @1501 | 10/11c | #69634 | Narrow header | D | Text A below | **reads** |
| 4 @1536 | 2/1c | #69634 | The same condition, spelled out | Superseded | Upstream's line; `hasRepositoryPicker` is Loom's condition exactly | no |
| 5 @1757 | 2/1c | #62568 | Clamped repository label | D | Loom's comment line, then `<span dir={gitRepository ? "ltr" : "auto"} className="line-clamp-1 break-all whitespace-normal">` | **reads** |
| 6 @1801 | 2/4c | #62568 | Clamped repository label | D | Loom's comment line, then `<span dir={selectedSection?.repositoryPath === null ? "auto" : "ltr"} className="line-clamp-1 break-all whitespace-normal">` | **reads** |
| 7 @1861 | 2/1c | #62568 | Clamped head branch | D | Loom's comment line, then `<span dir="ltr" className="max-w-48 line-clamp-1 break-all whitespace-normal">` | **reads** |
| 8 @1881 | 2/2c | #62568 | A comment: the header is the size container | U | Loom's first line (`} // loom: the header is the size container`), then upstream's second (the `<bdi>` label) | no |
| 9 @2020 | 2/1c | #69634 | The toolbar scrolls | D | `// loom: scrolls rather than covering the pickers when its row is too narrow`, then Loom's class string with `ms-auto ` put in front of `flex min-w-0`: on a second row it sits right, as upstream's does | **reads** |
| 10 @2194 | 3/5c | #69634 | The message for a finished child's removed checkout | U | Text B below. **Loom's branch first**: a removed folder makes upstream's repository lookup fail, and its error would hide Loom's message | **reads** |

Text A:

```tsx
  const hasRepositoryPicker =
    repositorySections.length > 0 || (isGitSelection && gitRepositories.length > 0);
  const narrowHeaderHidden = "@max-[30rem]/diff-header:hidden"; // loom: with one picker too
  // loom: a label may only wrap-clamp where its dropdown may shrink; it sets the row's minimum.
  const loomScopeShrinks = headerCommitSha !== null || hasRepositoryPicker;
  const headerRow = (
    <>
      {/* loom: sized by its content, so the toolbar gives way instead of covering the pickers */}
      <div className="flex flex-1 items-center gap-3 [-webkit-app-region:no-drag]">
```

Text B:

```tsx
      ) : removedCheckoutBranch !== null && !toolCallSelection ? ( // loom: isolated children
        <div className="flex flex-1 items-center justify-center px-5 text-center text-xs text-muted-foreground/70">
          {gt`This thread's checkout was removed after it finished. Its work is on branch ${{ branch: removedCheckoutBranch }}.`}
        </div>
      ) : isGitSelection && gitRepositoryResolving ? (
        <DiffPanelLoadingState label={selectedPatchLoadingLabel} />
      ) : isGitSelection && gitRepositoryError ? (
        <div className="flex flex-1 items-center justify-center px-5 text-center text-xs text-error">
          {gitRepositoryError}
```

#### `apps/web/src/components/files/FilePreviewPanel.tsx` (10 hunks, 59 `loom:` lines)

The pop-up (#63563, #64283, #69320), refusing to overwrite an agent's change (#62524), and a parser for long Markdown (#65162). Upstream's own memory of the place in a code file is now kept by line and survives closing the panel (#65716, #68428), which covers much of what Loom's `rememberedScroll.loom.ts` does for source files. Loom's stays in this merge (DL-4679): it also serves rendered Markdown, documents and comparisons, and carries the line between Edit and Show changes. The two agree on the place, and where they differ Loom's holds it longer. Retiring Loom's source half is a follow-up.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @172 | 1/2c | #63563 | `isMdxPreviewFile` | U | Loom's line, then upstream's two | no |
| 2 @183 | 27/6c | #62524 | Loom's imports | U | Loom's first 26 lines, then upstream's six in place of Loom's last (the one-line `fileSaveSessions` import) | no |
| 3 @259 | 3/1c | #64283 `onSettleReveal` | Two props for revealing a folder | U | Loom's three lines, with `loom: when` for `When` in the comment; then upstream's line | no |
| 4 @878 | 1/1c | #69320 `savePosition` | `revealConsumed` | U | Upstream's line, then Loom's. Hunk 10 passes them in this order | no |
| 5 @971 | 18/10c | #69320 | A remembered line finds its height | U | Text C below: upstream's block, closed, then Loom's on upstream's `scrollContainer` (the same element as Loom's `lineScroller`) | **reads** |
| 6 @1007 | 1/9c | #69320 | A reveal Loom's memory already covers | U | `      state.handledRequestId = revealConsumed ? revealRequestId : null; // loom: revealConsumed`, then upstream's side less its first line (`state.handledRequestId = null;`) | **reads** |
| 7 @1857 | 11/9c | #65162 | The frame that lets wide tables out of the text column | D | Loom's `<BleedFrame …>`, its comment and `</BleedFrame>`, around upstream's `<ChunkedMarkdown text={contents} pieces={markdownPieces(contents, math)} …/>`, indented. Loom's `splitMarkdown` line goes | **reads** |
| 8 @1939 | 2/1c | #64283 | The two folder props | U | Loom's two lines, then upstream's | no |
| 9 @2060 | 2/2c | #63563 | Markdown opens rendered | D | Upstream's first line (the pop-up has its own saved choice), then Loom's `    true, // loom: …` in place of upstream's `dialog,` (DL-4680) | **reads** |
| 10 @2308 | 23/2c | #69320 | `revealConsumed`, and the change marks | U | `    savePosition,`, then Loom's 23 lines. Upstream's `  );` is Loom's second line | no |

Text C (the brace after the marker closes Loom's `if`):

```tsx
    if (savePosition && scrollContainer) {
      savePosition.current = () => {
        if (state.cancelRestore || state.revealedScrollTop === scrollContainer.scrollTop) return;
        if (revealLine !== null && state.handledRequestId !== revealRequestId) return;
        state.savedBeforeClose = true;
        codeScrollPositions.set(positionKey, {
          position: readingPosition(fileContainer, scrollContainer),
          handledRequestId: revealRequestId,
        });
      };
    }

    // loom: a remembered top line resolves through the virtualizer's geometry, since the line
    // heights above it are re-estimated on remount.
    if (scrollContainer) {
      setLineTopResolver(scrollContainer, (line) => {
        const contentTop = scrollContainer.scrollTop - scrollContainer.getBoundingClientRect().top;
        const rendered = (fileContainer.shadowRoot ?? fileContainer)
          .querySelector(`[data-line="${line}"]`)
          ?.getBoundingClientRect();
        if (rendered?.height) return contentTop + rendered.top;
        const estimated = instance.getLinePosition(line);
        // loom: CodeView's file element is a row window it places; its file starts at the content top
        const fileStart =
          scroller === "codeView"
            ? (scrollContainer.firstElementChild ?? fileContainer)
            : fileContainer;
        return estimated && contentTop + fileStart.getBoundingClientRect().top + estimated.top;
      });
```

#### `apps/web/src/components/files/FilePreviewPanel.browser.test.tsx` (2 hunks, 4 `loom:` lines)

Loom's case checks that a read-only file returns to its line after the panel closes. Upstream's own memory now does that for both kinds of code view, so the case would pass with Loom's memory removed. It goes (T, DL-4683).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @648 | 2/1c | #65716 | The case's title | T | Upstream's line | no |
| 2 @660 | 19/29c | #65716 | The case's body | T | Upstream's 29 lines. Edit 4 trims the imports | no |

#### `apps/web/src/components/files/FileBrowserPanel.tsx` (1 hunk, 22 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @544 | 1/4c | #67718: ignored folders opened while searching load | No listing under "Changed only" | U | `      if (loomChangedOnly) return; // loom: no listing under Changed only`, then upstream's four lines. Loom's old line returned early for a search too, which would undo #67718 | **reads** |

#### `apps/web/src/components/files/projectFilesQueryState.ts` (3 hunks, 6 `loom:` lines)

`useProjectAbsoluteFileQuery` and `useProjectAbsoluteDirectoryQuery` are below the markers, intact and exported.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @6 | 2/0o | #64051 | A type upstream now imports above, and `ProjectListAbsoluteDirectoryResult` | U | `  type ProjectListAbsoluteDirectoryResult, // loom: out-of-workspace folders` only | no |
| 2 @29 | 3/1c | #62524 | The 8 MB reading limit for documents | U | Upstream's line, then Loom's three | no |
| 3 @110 | 22/1c | #62524 | The two absolute-path reads | U | Loom's 22 lines, then upstream's comment, which belongs to the function below the marker | no |

#### `apps/web/src/components/preview/PreviewView.tsx` (1 hunk, 7 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @133 | 7/1c | #65944 | Annotation picks kept per tab (DL-1214) | U | Upstream's line, then Loom's seven | no |

#### `apps/web/src/components/diffs/AnnotatableCodeView.tsx` (1 hunk, 31 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @11 | 3/3c | #64051 | The editor imports for typing in a comparison | U | Loom's first two lines, then upstream's last two. Upstream's type-only `@pierre/diffs/react` import is inside Loom's first | no |

#### `apps/web/src/components/RightPanelTabs.tsx` (1 hunk, 23 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @26 | 9/1c | #68565: a finger can reorder tabs | `LoomSurfaceAction` | U | Loom's first line, then upstream's one-line `@dnd-kit/core` import. `PointerSensor` is unused now | no |

#### `apps/web/src/components/GitActionsControl.tsx` (1 hunk, 6 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1895 | 3/14c | #69634, #69651 | The base branch wraps instead of being cut (Loom #627) | D | Text D below: upstream's condition (no label for a repository that has no base), Loom's wrapped `<span>` with upstream's `dir="ltr"`, no tooltip. The label itself is now upstream's shorter one: with a single remote, "vs main" where it said "vs origin/main" | **reads** |

Text D:

```tsx
              {changesBaseLabel &&
              (repositoryPath === undefined || resolvedChangesTotals?.baseRef) ? (
                // loom: wrapped, not truncated: stacked branches share long prefixes.
                <span
                  dir="ltr"
                  className="order-last min-w-0 basis-full whitespace-normal text-xs font-normal text-muted-foreground wrap-anywhere"
                >
```

#### `apps/web/src/rightPanelStore.ts` (3 hunks, 34 `loom:` lines)

#69320 and #65716: the pop-up and the file tabs number their requests from one counter. Loom's `snapshotRightPanel` and its four openers are intact.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1250 | 0/7o | #69320 | empty: Loom declares the counter higher up, above its first reader | keep | Loom's empty side. Upstream's seven lines go to l.511 by edit 2; here they would declare the counter twice | no |
| 2 @1582 | 3/1c | #69320 | `openFile` through Loom's shared helper | D | Loom's two comment lines, then upstream's line, which takes `dialogRequestId`. Edit 2 passes it on | **reads** |
| 3 @1610 | 1/15c | #69320 | `openFilesAt`, a folder chip's opener | keep | Loom's line. Upstream's 15 are its `openFile` body, which Loom keeps in `upsertFileSurface` | no |

#### `apps/web/src/diffPanelStore.ts` (1 hunk, 7 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @287 | 7/2c | #67676: picks survive a second browser tab | Version 5 and its migration | D | Loom's first four lines (two comments, `version: 5,`, `migrate: migrateDiffPanelState, // loom:`), then upstream's `      storage: diffPanelStorage,`. Loom's `createJSONStorage` lines go; their imports are gone already (DL-4678) | **reads** |

### Unmarked files

Edits S1 must make outside any marker. Lines are of the trial.

1. **`apps/web/src/components/DiffPanel.tsx`** @1224: `section: { id: reviewSectionId, title: reviewSectionTitle }, // loom: code query` becomes `section: reviewSection, // loom: code query`. The card's comments must carry the section the diff view uses, or a comment made on a second repository is not shown on its lines.
2. **`apps/web/src/rightPanelStore.ts`**, four places (**reads**, DL-4677):
   - @509: the comment becomes upstream's (`// One counter for file tabs and the file dialog: viewers remember handled requests across remounts.`), Loom's comment and `let lastFileRevealRequestId = 0;` stay, and after them a blank line and `export function nextFileRevealRequestId(): number {`, `  return ++lastFileRevealRequestId;`, `}`.
   - @520, `upsertFileSurface`: after `  tabMode: FileTabMode = "kept",` add `  dialogRequestId?: number,`.
   - @532: `    ++lastFileRevealRequestId, // loom: upstream's one counter` becomes `    dialogRequestId ?? nextFileRevealRequestId(),`.
   - @1594: `upsertFileSurface(current, requestedPath, line, null, tabMode)` becomes `upsertFileSurface(current, requestedPath, line, null, tabMode, dialogRequestId)`.
3. **`apps/web/src/loom/review/FileChangeView.tsx`**, five places (**reads**, DL-4681). Only the missing fifth argument fails to compile; adding just that leaves the loss in place.
   - @39: import `getUnsavedProjectFile` beside `setProjectFileQueryData`.
   - @417, before `const publish`:

     ```ts
       const setDraft = (contents: string) =>
         setProjectFileQueryData(
           saveTarget.environmentId,
           saveTarget.cwd,
           path,
           contents,
           editTarget?.working ?? contents,
         );
     ```

   - @421, in `publish`: the call becomes `setDraft(contents);`.
   - @440, before `changeFileSaveSession(saveTarget, contents);`:

     ```ts
           // A save writes only a published draft, and the draft names the text it may replace, so the
           // first keystroke is published at once and the rest at a pause.
           if (getUnsavedProjectFile(saveTarget.environmentId, saveTarget.cwd, path) === null)
             publish(contents, null);
     ```

   - @451: `publish: () => setDraft(contents),`.
4. **`apps/web/src/components/files/FilePreviewPanel.browser.test.tsx`** @224 to @229: the two Loom imports become `import { resetRememberedScrollsForTests } from "./rememberedScroll.loom"; // loom:`. The reset in `setup()` stays.
5. **`apps/web/src/components/files/FilePreviewDialog.tsx`**, new this week, two places (**reads**, DL-4682): import `isMdxPreviewFile, // loom: documents open in the side panel` from `./filePreviewMode`, and in `openFileLinkFromChat`, after `    relativePath === "." ||`, add `    isMdxPreviewFile(relativePath) || // loom: their comments and decisions need the side panel`.

### Left for the integration session

- **`DiffPanel.browser.test.tsx`, upstream's new case "starts the file list below toolbar controls that wrap in a narrow right panel"** (#70322), renders at 534 pixels and expects the toolbar on a second row. Loom's tighter labels should fit one row there, so its first check should fail. Render it at 320 instead, marked `// loom:`; if Loom's header does not wrap at 320 either, drop the case. Loom's own nine-width case in the same file must stay green: it is the proof of cause one.
- **Two memories of one place.** Upstream's cases "returns a file tab to where it was scrolled" and "returns a file opened from a line link" check an exact offset while Loom's memory also runs. If one is off by a pixel or two, loosen it; if it jumps, Loom's source half is fighting upstream's and should go now (the follow-up).
- The whole-file comparison has no test of saving. Live journey 1 in the findings covers it.
- Type errors to expect here: none known.

### Silently merged files in this zone the overlap review should read

- `apps/web/src/loom/review/FileChangeView.tsx` has no upstream twin; edit 3 is the whole of it. The save rules it meets are in `fileSaveSessions.ts` l.240 to l.275 (`persist`) and `projectFilesQueryState.ts` (`setProjectFileQueryData`).
- `apps/web/src/components/DiffPanelShell.tsx`: upstream only; the wrapping header of cause one.
- `apps/web/src/components/diffs/useCodeViewFileReveal.ts`: upstream only, rewritten. Loom's author card calls `request(fileKey, range)`; the new third argument is optional and the card still works by reading.
- `apps/web/src/components/chat/RightPanelSurfaceContent.tsx` (zone B.6): still keeps only Office files mounted behind the open tab, so Loom's document comments never run twice.
- `filePreviewMode.ts`, `RightPanelTabs.browser.test.tsx`, `rightPanelStore.test.ts`: Loom's lines intact, nothing upstream changed under them.

### Scripted proofs

Run from the root of the resolved tree; about a second. On the scratch resolution all 37 hold. On the unresolved trial 21 fail. With every hunk on upstream's side and no unmarked edit, the plausible wrong answer, 31 fail; those that still hold guard Loom lines that are outside every marker, or the opposite mistake.

```bash
W=apps/web/src/components; F=$W/files/FilePreviewPanel.tsx; D=$W/DiffPanel.tsx; R=apps/web/src/rightPanelStore.ts
p() { got=$(eval "$3" 2>/dev/null | tr '\n' ' ' | sed 's/ $//'); [ "$got" = "$1" ] && echo "ok   $2" || echo "BAD  $2: want $1, got ${got:-nothing}"; }
p 0 'no marker left in the 11 files' "grep -lE '^(<<<<<<<|>>>>>>>) ' $D $F $R apps/web/src/diffPanelStore.ts $W/{GitActionsControl,RightPanelTabs,diffs/AnnotatableCodeView,files/FileBrowserPanel,files/FilePreviewPanel.browser.test,preview/PreviewView}.tsx $W/files/projectFilesQueryState.ts | wc -l"
# DiffPanel
p '1 0' 'DiffPanel 1: removed checkout named, one threadFolderIsRepo' "grep -c 'const removedCheckoutBranch = gitStatusData?.isRepo === false ? loomIsolatedBranch : null;' $D; grep -c 'const threadFolderIsRepo =' $D"
p '1 1' 'DiffPanel 2: only turns with files, upstream section id' "grep -c 'const loomTurnsWithFiles = orderedTurnDiffSummaries.filter' $D; grep -c 'const sectionId = toolCallSelection' $D"
p 1 'DiffPanel edit: the author card uses the repository section' "grep -c 'section: reviewSection, // loom' $D"
p 0 'DiffPanel edit: the old section id is gone' "grep -c reviewSectionId $D"
p 2 'DiffPanel 3: the narrow header' "grep -cE 'const loomScopeShrinks = headerCommitSha !== null|const narrowHeaderHidden = \"@max-\\[30rem\\]/diff-header:hidden\"; // loom' $D"
p 1 'DiffPanel 3: pickers sized by content' "grep -c 'className=\"flex flex-1 items-center gap-3 \\[-webkit-app-region:no-drag\\]\"' $D"
p 2 'DiffPanel 5, 6: repository labels clamp' "grep -B2 'className=\"line-clamp-1 break-all whitespace-normal\"' $D | grep -cE 'dir=.(gitRepository|selectedSection)'"
p 1 'DiffPanel 7: head ref clamps' "grep -c 'dir=\"ltr\" className=\"max-w-48 line-clamp-1 break-all whitespace-normal\"' $D"
p 0 'DiffPanel 3, 8: no diff-refs container' "grep -c 'diff-refs' $D"
p 1 'DiffPanel 9: the toolbar scrolls' "grep -c '\"ms-auto flex min-w-0 items-center gap-1 overflow-x-auto' $D"
p 1 'DiffPanel 10: removed checkout before upstream errors' "grep -A4 'removedCheckoutBranch !== null && !toolCallSelection' $D | grep -c 'isGitSelection && gitRepositoryResolving'"
p 1 'DiffPanel: repository error shown' "grep -c ') : isGitSelection && gitRepositoryError ? (' $D"
# FilePreviewPanel
p 1 'FilePreviewPanel 2: both import groups' "grep -A6 '^import { useReviewFollow }' $F | grep -c 'saveOverChangedFile,'"
p '2 2' 'FilePreviewPanel 4, 10: both reveal arguments' "grep -cE '^  savePosition: FilePreviewPanelProps|^    savePosition,' $F; grep -cE '^  revealConsumed: boolean|^    revealConsumed ' $F"
p 1 'FilePreviewPanel 5: remembered line resolves' "grep -c 'setLineTopResolver(scrollContainer, (line) =>' $F"
p 1 'FilePreviewPanel 5: dialog position saved' "grep -c 'savePosition.current = () => {' $F"
p 1 'FilePreviewPanel 6: both consumed reveals' "grep -A3 'state.handledRequestId = revealConsumed ? revealRequestId : null;' $F | grep -c 'if (saved?.handledRequestId === revealRequestId && scrollContainer)'"
p 1 'FilePreviewPanel 7: wide blocks in rendered Markdown' "grep -B4 'pieces={markdownPieces(contents, math)}' $F | grep -c '<BleedFrame'"
p 1 'FilePreviewPanel 9: Markdown opens rendered in both places' "grep -A1 'dialog ? RENDER_MARKDOWN_IN_DIALOG_STORAGE_KEY : RENDER_MARKDOWN_STORAGE_KEY' $F | grep -c 'true, // loom'"
p 1 'FilePreviewPanel 10: change marks' "grep -c 'const loomMarks = useLoomChangeMarks({' $F"
p 1 'FileChangeView edit: typing in a comparison is saved' "grep -A1 'if (getUnsavedProjectFile(' apps/web/src/loom/review/FileChangeView.tsx | grep -c 'publish(contents, null);'"
p 1 'FileChangeView edit: a save names what it replaces' "grep -c 'editTarget?.working ?? contents,' apps/web/src/loom/review/FileChangeView.tsx"
# the other files
p 1 'FileBrowserPanel 1: Changed only lists nothing' "grep -A1 'if (loomChangedOnly) return; // loom' $W/files/FileBrowserPanel.tsx | grep -c 'if (model.isSearchOpen()) {'"
p 2 'projectFilesQueryState: absolute paths exported' "grep -cE '^export function useProjectAbsolute(File|Directory)Query' $W/files/projectFilesQueryState.ts"
p 2 'projectFilesQueryState 2: 8 MB for documents' "grep -c MDX_PREVIEW_MAX_BYTES $W/files/projectFilesQueryState.ts"
p 1 'GitActionsControl 1: wrapped base label' "grep -A4 'wrapped, not truncated' $W/GitActionsControl.tsx | grep -c 'order-last min-w-0 basis-full whitespace-normal'"
p 1 'GitActionsControl 1: no base label for an unmatched repository' "grep -c '(repositoryPath === undefined || resolvedChangesTotals?.baseRef) ? (' $W/GitActionsControl.tsx"
p '1 0' 'RightPanelTabs 1: upstream sensor' "grep -c 'useLoomRightPanelSurfaces\"; // loom' $W/RightPanelTabs.tsx; grep -cE '\\bPointerSensor\\b' $W/RightPanelTabs.tsx"
p 2 'AnnotatableCodeView 1: typing in a comparison' "grep -cE '^import . (EditProvider|Editor),' $W/diffs/AnnotatableCodeView.tsx"
p 2 'PreviewView 1: both imports' "grep -cE 'loom/previewAnnotationPicks\"|import . isEditableFocused .' $W/preview/PreviewView.tsx"
p 1 'diffPanelStore 1: version 5, its migration, merged storage' "grep -A2 '^      version: 5,' apps/web/src/diffPanelStore.ts | tr -d '\\n' | grep -c 'migrate: migrateDiffPanelState.*storage: diffPanelStorage,'"
p 1 'rightPanelStore: version 18' "grep -c '^const RIGHT_PANEL_STORAGE_VERSION = 18;' $R"
p '1 1' 'rightPanelStore 2: the dialog passes its request on' "grep -c 'openFile: (ref, requestedPath, line, tabMode = \"kept\", dialogRequestId) =>' $R; grep -c 'line, null, tabMode, dialogRequestId)' $R"
p '1 1' 'rightPanelStore 1, edit: one counter' "grep -c '^let lastFileRevealRequestId = 0;' $R; grep -c '    dialogRequestId ?? nextFileRevealRequestId(),' $R"
p 1 'rightPanelStore 3: a folder chip reveals its folder' "grep -c 'const surface = filesSurface(relativePath, (existing?.revealRequestId ?? 0) + 1);' $R"
p 1 'FilePreviewDialog edit: documents open in the side panel' "grep -c 'isMdxPreviewFile(relativePath) || // loom' $W/files/FilePreviewDialog.tsx"
```
