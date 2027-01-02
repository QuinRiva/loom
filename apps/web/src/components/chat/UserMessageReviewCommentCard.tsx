import { use } from "react";
import type { ThreadId } from "@t3tools/contracts/baseSchemas"; // loom: query threads
import { useMessages } from "gt-react";
import { FileDiff } from "@pierre/diffs/react";
import {
  isUserAuthoredReviewComment,
  resolveReviewCommentSectionTitle,
} from "@t3tools/shared/reviewCommentFormat";
import { useRenderedAppearance } from "../../hooks/useTheme";
import { DiffWorkerPoolProvider } from "../DiffWorkerPoolProvider";
import diffThemeCss from "../../lib/diffTheme.css?inline";
import { getRenderablePatch, useDiffThemeName, resolveFileDiffPath } from "../../lib/diffRendering";
import { PREFERRED_HIGHLIGHTER } from "../../lib/syntaxHighlighting";
import ChatMarkdown from "../ChatMarkdown";
import type { MarkdownExtensions } from "../../markdown/wordsHast";
import { reviewCommentRangeText, reviewCommentSectionText } from "~/lib/composerContextRecords";
import { formatWorkspaceRelativePath } from "../../filePathDisplay";
import {
  buildReviewCommentRenderablePatch,
  formatReviewCommentFence,
  type LineReviewCommentContext, // loom: Loom's review comments are a line | mdx-anchor union
} from "../../reviewCommentContext";
import { TimelineRowCtx } from "./timelineRowContext";
import { PromotedFromQuery } from "../../loom/PromotedFromQuery"; // loom: query threads

const USER_MESSAGE_MARKDOWN: MarkdownExtensions = { userMessage: true, leadingWhitespace: true };

export default function UserMessageReviewCommentCard({
  comment,
  queryThreadId, // loom: set on a comment promoted from a query thread
}: {
  comment: LineReviewCommentContext; // loom: the card renders line comments; mdx-anchor ones have no diff to show
  queryThreadId?: ThreadId | undefined; // loom:
}) {
  const m = useMessages();
  const renderedAppearance = useRenderedAppearance();
  const diffThemeName = useDiffThemeName(renderedAppearance);
  const ctx = use(TimelineRowCtx);
  const patch = buildReviewCommentRenderablePatch(comment);
  const renderablePatch = getRenderablePatch(patch, `review-comment:${comment.id}`, undefined, m);
  const sectionTitle = resolveReviewCommentSectionTitle(comment);

  return (
    <div className="space-y-2 rounded-lg border border-border/70 bg-background/70 p-3 [--code-block-backdrop:color-mix(in_srgb,var(--background)_70%,var(--message-surface))]">
      <div className="space-y-1">
        <div className="text-xs font-medium text-foreground">
          {formatWorkspaceRelativePath(comment.filePath, ctx.workspaceRoot)}
        </div>
        <div className="text-2xs text-muted-foreground">
          {reviewCommentSectionText(sectionTitle, m)} ·{" "}
          {reviewCommentRangeText(comment.rangeLabel, m)}
        </div>
        {queryThreadId ? ( // loom: the link back to the query thread
          <PromotedFromQuery
            environmentId={ctx.activeThreadEnvironmentId}
            queryThreadId={queryThreadId}
            filePath={comment.filePath}
            fromThreadRef={ctx.threadRef ?? undefined}
          />
        ) : null}
      </div>
      {comment.text.length > 0 && (
        <div className="wrap-break-word text-sm">
          <ChatMarkdown
            text={comment.text}
            cwd={ctx.markdownCwd}
            threadRef={ctx.threadRef ?? undefined}
            skills={ctx.skills}
            parseRawHtml={false}
            lineBreaks
            extensions={isUserAuthoredReviewComment(comment) ? USER_MESSAGE_MARKDOWN : undefined}
          />
        </div>
      )}
      {patch.length === 0 && comment.diff.trim().length > 0 && (
        <ChatMarkdown
          text={formatReviewCommentFence(comment.fenceLanguage ?? "diff", comment.diff)}
          cwd={ctx.markdownCwd}
          threadRef={ctx.threadRef ?? undefined}
          skills={ctx.skills}
          className="text-foreground"
        />
      )}
      {renderablePatch?.kind === "files" && (
        <DiffWorkerPoolProvider>
          {renderablePatch.files.map((fileDiff) => (
            <FileDiff
              key={resolveFileDiffPath(fileDiff)}
              fileDiff={fileDiff}
              options={{
                collapsed: false,
                diffStyle: "unified",
                theme: diffThemeName,
                themeType: renderedAppearance,
                preferredHighlighter: PREFERRED_HIGHLIGHTER,
                unsafeCSS: diffThemeCss,
              }}
            />
          ))}
        </DiffWorkerPoolProvider>
      )}
      {renderablePatch?.kind === "raw" && (
        <pre className="overflow-x-auto rounded-md bg-muted/40 p-2 text-xs">
          {renderablePatch.text}
        </pre>
      )}
    </div>
  );
}
