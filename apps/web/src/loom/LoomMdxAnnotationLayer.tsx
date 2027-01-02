/**
 * loom: the MDX annotation layer with query threads bound. Query asks `loom.documentQuery`
 * (forks the signer, else the viewer, or reuses the revision's live query thread, question as
 * its first turn), then the main window opens the query thread; a pin opens it at its question.
 */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { useNavigate } from "@tanstack/react-router";

import {
  MdxPlanAnnotationLayer,
  type PlanQueryBinding,
} from "../components/files/mdx-plan/annotation/MdxPlanAnnotationLayer";
import { isQuestionAnswerCommentId } from "../components/files/mdx-plan/questionAnswers";
import { isReviewChoiceCommentId } from "../components/files/mdx-plan/reviewChoices";
import { toastManager } from "../components/ui/toast";
import { refreshArchivedThreadsForEnvironment } from "../lib/archivedThreadsState";
import { type DraftId, useComposerDraftStore } from "../composerDraftStore";
import { waitForThreadShell } from "../state/entities";
import { useAtomCommand } from "../state/use-atom-command";
import { buildThreadRouteParams } from "../threadRoutes";
import { useConversationJumpStore } from "./conversationJump";
import { useDocumentQueryAuthor, useDocumentQueryPins } from "./documentQueryPins";
import { markDocumentShown } from "./openDocumentLink";
import { loomCommands } from "./loomGoalState";

export function LoomMdxAnnotationLayer({
  source,
  filePath,
  threadRef,
  composerDraftTarget,
}: {
  readonly source: string;
  readonly filePath: string;
  /** The viewing thread: the server resolves the author (signer, else this thread) from it. */
  readonly threadRef: ScopedThreadRef;
  readonly composerDraftTarget: ScopedThreadRef | DraftId;
}) {
  const navigate = useNavigate();
  const documentQuery = useAtomCommand(loomCommands.documentQuery, { reportFailure: false });
  const author = useDocumentQueryAuthor(threadRef, filePath);
  const pins = useDocumentQueryPins(
    threadRef.environmentId,
    author?.authorThreadId ?? null,
    author?.filePath ?? filePath,
  );
  const open = (ref: ScopedThreadRef) =>
    void navigate({ to: "/$environmentId/$threadId", params: buildThreadRouteParams(ref) });

  const query: PlanQueryBinding | undefined =
    author === null
      ? undefined
      : {
          pins,
          ...(author.authorSource === "signature"
            ? { label: "Ask the author's fork", detail: `Signed by “${author.authorTitle}”` }
            : {
                label: "Ask this thread's fork",
                detail: "No signature found in the document",
              }),
          ask: async (input) => {
            // The server re-resolves the author from the document as it reads it now.
            const result = await documentQuery({
              environmentId: threadRef.environmentId,
              input: { ...input, sourceThreadId: threadRef.threadId },
            });
            if (result._tag === "Failure") {
              if (isAtomCommandInterrupted(result)) return null;
              const error = squashAtomCommandFailure(result);
              return error instanceof Error ? error.message : "Could not ask the author's fork.";
            }
            // A fresh fork archived any stale-revision query thread; the graph reads
            // archived shells from a one-shot snapshot, so refetch it or the
            // superseded satellite vanishes instead of receding.
            if (result.value.created) refreshArchivedThreadsForEnvironment(threadRef.environmentId);
            // Navigating before the query thread's shell reaches this client reads
            // as a missing thread and bounces to `/` (as `/retro` avoids).
            const queryRef = scopeThreadRef(threadRef.environmentId, result.value.queryThreadId);
            // Asked either way: the card closes, so a slow shell must not invite a resend.
            if (await waitForThreadShell(queryRef)) open(queryRef);
            else
              toastManager.add({
                type: "info",
                title: "Question sent",
                description: "The query thread will appear in the sidebar shortly.",
              });
            return null;
          },
          openPin: (pin) => {
            useConversationJumpStore
              .getState()
              .setRequest({ threadId: pin.queryThreadId, at: pin.askedAt });
            open(scopeThreadRef(threadRef.environmentId, pin.queryThreadId));
          },
        };

  return (
    <MdxPlanAnnotationLayer
      source={source}
      filePath={filePath}
      composerDraftTarget={composerDraftTarget}
      query={query}
      onSettled={() => markDocumentShown(threadRef, filePath)}
    />
  );
}

/**
 * The file panel header's review count ("1 comment · 2 queries"): pending
 * annotation comments in the viewing composer plus the questions pinned on
 * this document. Answers and verdicts are counted by their own blocks.
 */
export function LoomMdxReviewCount({
  filePath,
  threadRef,
  composerDraftTarget,
}: {
  readonly filePath: string;
  readonly threadRef: ScopedThreadRef;
  readonly composerDraftTarget: ScopedThreadRef | DraftId;
}) {
  const comments = useComposerDraftStore(
    (store) =>
      (store.getComposerDraft(composerDraftTarget)?.reviewComments ?? []).filter(
        (c) =>
          c.kind === "mdx-anchor" &&
          c.filePath === filePath &&
          !isQuestionAnswerCommentId(c.id) &&
          !isReviewChoiceCommentId(c.id),
      ).length,
  );
  const author = useDocumentQueryAuthor(threadRef, filePath);
  const queries = useDocumentQueryPins(
    threadRef.environmentId,
    author?.authorThreadId ?? null,
    author?.filePath ?? filePath,
  ).length;
  const parts = [
    comments > 0 ? `${comments} ${comments === 1 ? "comment" : "comments"}` : null,
    queries > 0 ? `${queries} ${queries === 1 ? "query" : "queries"}` : null,
  ].filter((part) => part !== null);
  return parts.length === 0 ? null : (
    <span className="shrink-0 px-2 text-2xs text-muted-foreground" data-mdx-review-count>
      {parts.join(" · ")}
    </span>
  );
}
