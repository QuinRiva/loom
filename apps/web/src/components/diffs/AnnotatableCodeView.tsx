import type {
  AnnotationSide,
  CodeViewDiffItem,
  CodeViewItem,
  DiffLineAnnotation,
  FileDiffEditCompleteEvent, // loom: inline diff editing
  FileDiffMetadata,
  FileEditCompleteEvent, // loom: inline diff editing
  SelectedLineRange,
} from "@pierre/diffs";
import { EditProvider, type CodeViewHandle, type CodeViewProps } from "@pierre/diffs/react"; // loom: inline diff editing
import { Editor, type EditorFocusOptions } from "@pierre/diffs/edit"; // loom: inline diff editing
import type { EnvironmentId, ProjectId, ScopedThreadRef } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { QuoteIcon } from "lucide-react";
import { useEffect, useState, type ReactNode, type Ref } from "react";

import { type DraftId, useComposerDraftStore } from "~/composerDraftStore";
import { fnv1a32, resolveFileDiffPath, resolveFileDiffPreviousPath } from "~/lib/diffRendering";
import {
  buildDiffReviewComment,
  relocateDiffReviewComment,
  restoreDiffReviewCommentRange,
  type LineReviewCommentContext, // loom: Loom's line | mdx-anchor union; drafts and relocation are line comments
  type ReviewCommentContext,
} from "~/reviewCommentContext";

import type { AuthorCardSlot } from "~/loom/review/AuthorCard"; // loom: diff author query
import { retypedComments } from "~/loom/review/typedComments"; // loom: inline diff editing
import { nextFileCommentId } from "../files/fileCommentAnnotations";
import { DiffCommentAnnotation } from "./DiffCommentAnnotation";
import { StyledDiffCodeView, type StyledDiffCodeViewOptions } from "./StyledDiffCodeView";

interface DiffCommentAnnotationEntry {
  id: string;
  kind: "draft" | "comment";
  range: SelectedLineRange;
  rangeLabel: string;
  text: string;
}

interface DiffCommentAnnotationGroup {
  entries: DiffCommentAnnotationEntry[];
  imagePath?: string;
}

type DiffCommentLineAnnotation = DiffLineAnnotation<DiffCommentAnnotationGroup>;
export type AnnotatableCodeViewHandle = CodeViewHandle<DiffCommentAnnotationGroup, undefined>;
const EMPTY_REVIEW_COMMENTS: ReadonlyArray<ReviewCommentContext> = [];

function annotationSide(range: SelectedLineRange): AnnotationSide {
  return (range.endSide ?? range.side) === "deletions" ? "deletions" : "additions";
}

// loom: drafts are line comments (LineReviewCommentContext)
function draftAnnotation(comment: LineReviewCommentContext): DiffCommentLineAnnotation | null {
  const range = comment.selection;
  if (!range) return null;
  return {
    side: annotationSide(range),
    lineNumber: range.end,
    metadata: {
      entries: [{ id: comment.id, kind: "draft", range, rangeLabel: comment.rangeLabel, text: "" }],
    },
  };
}

function appendAnnotationEntry(
  annotations: ReadonlyArray<DiffCommentLineAnnotation>,
  range: SelectedLineRange,
  entry: DiffCommentAnnotationEntry,
): DiffCommentLineAnnotation[] {
  const side = annotationSide(range);
  const annotationIndex = annotations.findIndex(
    (annotation) => annotation.side === side && annotation.lineNumber === range.end,
  );
  if (annotationIndex < 0) {
    return [
      ...annotations,
      {
        side,
        lineNumber: range.end,
        metadata: { entries: [entry] },
      },
    ];
  }
  return annotations.map((annotation, index) =>
    index === annotationIndex
      ? {
          ...annotation,
          metadata: { entries: [...annotation.metadata.entries, entry] },
        }
      : annotation,
  );
}

interface AnnotatableCodeViewProps {
  environmentId?: EnvironmentId | undefined;
  projectId?: ProjectId | null | undefined;
  codeViewKey: string;
  files: ReadonlyArray<{
    fileDiff: FileDiffMetadata;
    filePath: string;
    fileKey: string;
    fileVersion: number;
    collapsed: boolean;
  }>;
  pendingFiles: ReadonlyArray<FileDiffMetadata>;
  sectionId: string;
  sectionTitle: string;
  composerDraftTarget: ScopedThreadRef | DraftId;
  options: StyledDiffCodeViewOptions<DiffCommentAnnotationGroup>;
  viewerRef?: Ref<AnnotatableCodeViewHandle>;
  onScroll?: CodeViewProps<DiffCommentAnnotationGroup, undefined>["onScroll"];
  className?: string;
  renderCodeViewFooter?: () => ReactNode;
  unsafeCSSExtra?: string;
  renderHeaderMetadata?: (fileDiff: FileDiffMetadata) => ReactNode;
  renderHeaderFilenameSuffix: (fileDiff: FileDiffMetadata) => ReactNode;
  renderHeaderPrefix: (
    fileDiff: FileDiffMetadata,
    fileKey: string,
    collapsed: boolean,
  ) => ReactNode;
  onFileCollapsedChange: (fileKey: string, collapsed: boolean) => void;
  /** loom: diff author query — selecting lines opens the draft as the author card. */
  authorCard?: AuthorCardSlot | undefined;
  /** loom: inline diff editing — the new side takes typing while `active`. */
  loomEdit?:
    | {
        /** False while reading: an edit session hides the new side's word marks. */
        active: boolean;
        /** The editor is ready: put its caret where the reader clicked. */
        onAttach: (editor: { focus: (options?: EditorFocusOptions) => void }) => void;
        /** The whole new file, on every keystroke. */
        onChange: (contents: string) => void;
        /** Typing ended with this comparison as typed: show it from now on, or keep the view. */
        onComplete: (fileDiff: FileDiffMetadata, contents: string) => "accept" | "reject";
      }
    | undefined;
  /** Git sends no patch for an image, so its row can show the file at this path instead. */
  imagePreviewPath?: (fileDiff: FileDiffMetadata) => string | null;
  renderImagePreview?: (path: string) => ReactNode;
}

interface DiffSelectionContext {
  item: CodeViewItem<DiffCommentAnnotationGroup>;
}

export function AnnotatableCodeView({
  environmentId,
  projectId,
  codeViewKey,
  files,
  pendingFiles,
  sectionId,
  sectionTitle,
  composerDraftTarget,
  options,
  viewerRef,
  onScroll,
  className,
  renderCodeViewFooter,
  unsafeCSSExtra,
  renderHeaderMetadata,
  renderHeaderFilenameSuffix,
  renderHeaderPrefix,
  onFileCollapsedChange,
  authorCard, // loom
  loomEdit, // loom: inline diff editing
  imagePreviewPath,
  renderImagePreview,
}: AnnotatableCodeViewProps) {
  const gt = useGT();
  const addReviewComment = useComposerDraftStore((store) => store.addReviewComment);
  const removeReviewComment = useComposerDraftStore((store) => store.removeReviewComment);
  const setReviewComments = useComposerDraftStore((store) => store.setReviewComments);
  const reviewComments = useComposerDraftStore(
    (store) => store.getComposerDraft(composerDraftTarget)?.reviewComments ?? EMPTY_REVIEW_COMMENTS,
  );
  const [selectedLines, setSelectedLines] = useState<{
    id: string;
    range: SelectedLineRange;
  } | null>(null);
  const [draft, setDraft] = useState<{
    fileKey: string;
    filePath: string;
    previousFilePath: string;
    fileVersion: number;
    comment: LineReviewCommentContext; // loom: buildDiffReviewComment's type
  } | null>(null);
  const [draftText, setDraftText] = useState("");
  // loom: diff author query — the review's file and lines, selected again once on mount
  const [restored, setRestored] = useState<AuthorCardSlot["restore"]>(null);
  const [loomCommenting, setLoomCommenting] = useState(false);
  const restore = authorCard?.restore ?? null;
  if (restore !== null && restore !== restored && selectedLines === null && draft === null) {
    const file = files.find((candidate) => candidate.filePath === restore.filePath);
    if (file) {
      setRestored(restore);
      setSelectedLines({ id: file.fileKey, range: restore.range });
    }
  }

  const filesByKey = new Map(files.map((file) => [file.fileKey, file]));
  if (
    draft !== null &&
    !filesByKey.has(draft.fileKey) &&
    // Lazy placeholders have provisional change types, so match both paths instead.
    !pendingFiles.some(
      (file) =>
        resolveFileDiffPath(file) === draft.filePath &&
        resolveFileDiffPreviousPath(file) === draft.previousFilePath,
    )
  ) {
    setDraft(null);
    setDraftText("");
    setSelectedLines(null);
  }
  const draftFile = draft ? filesByKey.get(draft.fileKey) : undefined;
  if (draft && draftFile && draftFile.fileVersion !== draft.fileVersion) {
    // A refresh can move the quoted lines; keep the draft on them, not on their old line numbers.
    const moved = relocateDiffReviewComment(draftFile.fileDiff, draft.comment);
    setDraft({ ...draft, fileVersion: draftFile.fileVersion, comment: moved ?? draft.comment });
    if (moved?.selection && selectedLines?.id === draft.fileKey) {
      setSelectedLines({ id: draft.fileKey, range: moved.selection });
    }
  }
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- queued comments live in the composer draft store; a refreshed diff moves the lines they quote, so their label and excerpt follow
  useEffect(() => {
    let moved = false;
    const next = reviewComments.map((comment) => {
      const file = files.find((candidate) => candidate.filePath === comment.filePath);
      if (
        !file ||
        comment.kind !== "line" || // loom: MDX-anchor comments carry no diff
        comment.sectionId !== sectionId ||
        (comment.fenceLanguage ?? "diff") !== "diff"
      ) {
        return comment;
      }
      const relocated = relocateDiffReviewComment(file.fileDiff, comment);
      if (!relocated || relocated.diff === comment.diff) return comment;
      moved = true;
      return { ...comment, ...relocated };
    });
    if (moved) setReviewComments(composerDraftTarget, next);
  }, [composerDraftTarget, files, reviewComments, sectionId, setReviewComments]);

  const draftEntry = draft ? draftAnnotation(draft.comment) : null;
  const items: CodeViewDiffItem<DiffCommentAnnotationGroup>[] = files.map(
    ({ fileDiff, filePath, fileKey, fileVersion, collapsed }) => {
      const persisted = reviewComments
        .filter(
          (comment) =>
            comment.kind === "line" && // loom: MDX-anchor comments carry no line range
            comment.sectionId === sectionId &&
            comment.filePath === filePath &&
            (comment.fenceLanguage ?? "diff") === "diff" &&
            comment.text.trim().length > 0,
        )
        .reduce<DiffCommentLineAnnotation[]>((annotations, comment) => {
          const range = restoreDiffReviewCommentRange(fileDiff, comment);
          if (!range) return annotations;
          return appendAnnotationEntry(annotations, range, {
            id: comment.id,
            kind: "comment",
            range,
            rangeLabel: comment.rangeLabel,
            text: comment.text,
          });
        }, []);
      const imagePath = imagePreviewPath?.(fileDiff) ?? null;
      const annotations = [
        ...persisted,
        ...(draftEntry && draft?.fileKey === fileKey ? [draftEntry] : []),
        ...(imagePath === null
          ? []
          : [{ side: "additions" as const, lineNumber: 0, metadata: { entries: [], imagePath } }]),
      ];
      return {
        id: fileKey,
        type: "diff",
        fileDiff,
        annotations,
        collapsed,
        ...(loomEdit ? { edit: loomEdit.active } : {}), // loom: inline diff editing
        version: fnv1a32(
          `${fileVersion}:${collapsed ? "1" : "0"}:${imagePath ?? ""}:${loomEdit?.active ? "e" : ""}:${annotations
            .flatMap((annotation) =>
              annotation.metadata.entries.map(
                (entry) => `${entry.id}:${entry.rangeLabel}:${entry.text}`,
              ),
            )
            .join(":")}`,
        ),
      };
    },
  );

  const removeEntry = (entryId: string) => {
    setSelectedLines(null);
    if (draft?.comment.id === entryId) {
      setDraft(null);
      setDraftText("");
    } else {
      removeReviewComment(composerDraftTarget, entryId);
    }
  };

  const submitEntry = (entryId: string, text: string) => {
    if (draft?.comment.id !== entryId) return;
    addReviewComment(composerDraftTarget, { ...draft.comment, text: text.trim() });
    setSelectedLines(null);
    setDraft(null);
    setDraftText("");
  };

  const beginComment = (range: SelectedLineRange | null, context: DiffSelectionContext) => {
    if (!range) return;
    const item = context.item;
    const file = filesByKey.get(item.id);
    if (item.type !== "diff" || !file) return;
    const id = nextFileCommentId();
    const filePath = resolveFileDiffPath(item.fileDiff);
    const comment = buildDiffReviewComment({
      id,
      sectionId,
      sectionTitle,
      filePath,
      fileDiff: item.fileDiff,
      range,
      text: "",
    });
    if (!comment) return;
    const selection = comment.selection ?? range; // loom: the author card's range
    authorCard?.onFocus({ filePath, range: selection }); // loom: diff author query
    setLoomCommenting(false); // loom
    setDraftText("");
    setDraft({
      fileKey: item.id,
      filePath,
      previousFilePath: resolveFileDiffPreviousPath(item.fileDiff),
      fileVersion: file.fileVersion,
      comment,
    });
  };

  // loom: diff author query — the author card heads the draft's annotation; the draft's text box
  // waits for its Comment button.
  const loomCard = (annotation: { readonly metadata: DiffCommentAnnotationGroup }) => {
    const entry = annotation.metadata.entries.find((candidate) => candidate.kind === "draft");
    const file = entry && draft ? filesByKey.get(draft.fileKey) : undefined;
    if (!authorCard || !entry || !file) return null;
    return authorCard.render(
      { filePath: file.filePath, fileDiff: file.fileDiff, range: entry.range },
      {
        commenting: loomCommenting,
        text: draftText, // loom: code query — the card's question is the draft's text
        setText: setDraftText, // loom
        comment: () => setLoomCommenting(true),
        quote: () => submitEntry(entry.id, ""), // loom: Quote in one step, as upstream's draft box
        close: () => removeEntry(entry.id),
      },
    );
  };
  const loomShown = (entry: DiffCommentAnnotationEntry) =>
    !authorCard || entry.kind !== "draft" || loomCommenting;

  // loom: inline diff editing wraps the view in its editor's provider
  const view = (
    <StyledDiffCodeView<DiffCommentAnnotationGroup>
      key={codeViewKey}
      // loom: inline diff editing — comments move with the lines typed above them
      {...(loomEdit
        ? {
            onItemEditChange: (event: { file: { contents: string } }) =>
              loomEdit.onChange(event.file.contents),
            onItemEditComplete: (
              event:
                | FileDiffEditCompleteEvent<DiffCommentAnnotationGroup, undefined>
                | FileEditCompleteEvent<DiffCommentAnnotationGroup, undefined>,
              item: CodeViewItem<DiffCommentAnnotationGroup>,
            ) => {
              if (!("fileDiff" in event) || item.type !== "diff") return "reject";
              if (loomEdit.onComplete(event.fileDiff, event.newFile?.contents ?? "") === "reject")
                return "reject";
              const filePath = resolveFileDiffPath(item.fileDiff);
              for (const comment of retypedComments({
                comments: reviewComments.filter(
                  (comment) =>
                    comment.kind === "line" &&
                    comment.sectionId === sectionId &&
                    comment.filePath === filePath &&
                    (comment.fenceLanguage ?? "diff") === "diff",
                ),
                before: item.fileDiff,
                after: event.fileDiff,
                anchorsBefore: event.originalLineAnnotations,
                anchorsAfter: event.lineAnnotations ?? event.originalLineAnnotations,
              })) {
                addReviewComment(composerDraftTarget, comment);
              }
              return "accept";
            },
          }
        : {})}
      {...(viewerRef ? { viewerRef } : {})}
      {...(onScroll ? { onScroll } : {})}
      {...(className ? { className } : {})}
      {...(unsafeCSSExtra ? { unsafeCSSExtra } : {})}
      {...(renderHeaderMetadata
        ? {
            renderHeaderMetadata: (item: CodeViewItem<DiffCommentAnnotationGroup>) =>
              item.type === "diff" ? renderHeaderMetadata(item.fileDiff) : null,
          }
        : {})}
      {...(renderCodeViewFooter ? { renderCodeViewFooter } : {})}
      items={items}
      selectedLines={selectedLines}
      onSelectedLinesChange={setSelectedLines}
      options={{
        ...options,
        enableGutterUtility: draft === null,
        // loom: diff author query — an author card no comment was typed into gives way to a new selection
        enableLineSelection: draft === null || (authorCard !== undefined && draftText === ""),
        onGutterUtilityClick: beginComment,
        ...(authorCard ? { onLineSelectionEnd: beginComment } : {}), // loom
        onItemCollapsedChange: (_item, nextItem) =>
          onFileCollapsedChange(nextItem.id, nextItem.collapsed === true),
      }}
      renderHeaderFilenameSuffix={(item) =>
        item.type === "diff" ? renderHeaderFilenameSuffix(item.fileDiff) : null
      }
      renderHeaderPrefix={(item) =>
        item.type === "diff"
          ? renderHeaderPrefix(item.fileDiff, item.id, item.collapsed === true)
          : null
      }
      renderAnnotation={(...[annotation]) => {
        if (annotation.metadata.imagePath !== undefined) {
          return renderImagePreview?.(annotation.metadata.imagePath) ?? null;
        }
        const hasDraft = annotation.metadata.entries.some((entry) => entry.kind === "draft");
        return (
          <div
            className={hasDraft ? "py-1" : "divide-y divide-border/30 border-y border-border/30"}
          >
            {loomCard(annotation) /* loom: diff author query */}
            {annotation.metadata.entries.filter(loomShown).map((entry) => (
              <DiffCommentAnnotation
                key={entry.id}
                environmentId={environmentId}
                projectId={projectId}
                ownerKey={JSON.stringify([
                  environmentId,
                  composerDraftTarget,
                  codeViewKey,
                  entry.id,
                ])}
                kind={entry.kind}
                rangeLabel={entry.rangeLabel}
                text={entry.kind === "draft" ? draftText : entry.text}
                onTextChange={setDraftText}
                onCancel={() => removeEntry(entry.id)}
                onComment={(text) => submitEntry(entry.id, text)}
                onDelete={() => removeEntry(entry.id)}
                {...(entry.kind === "draft"
                  ? {
                      secondaryAction: {
                        label: gt({
                          context: "verb, quotes selected code into the prompt",
                        })`Quote`,
                        icon: <QuoteIcon className="size-3" aria-hidden="true" />,
                        allowEmpty: true,
                        onAction: (text: string) => submitEntry(entry.id, text),
                      },
                    }
                  : {})}
              />
            ))}
          </div>
        );
      }}
    />
  );
  // loom: inline diff editing
  return loomEdit ? (
    <EditProvider
      createEditor={(editorType, options, editStateKey) =>
        new Editor(
          editorType,
          {
            ...options,
            onAttach: (editor, instance) => {
              options.onAttach?.(editor, instance);
              loomEdit.onAttach(editor);
            },
          },
          editStateKey,
        )
      }
    >
      {view}
    </EditProvider>
  ) : (
    view
  );
}
