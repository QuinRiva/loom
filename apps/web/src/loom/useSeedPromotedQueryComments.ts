/**
 * loom: a promoted query-thread exchange seeds once per client into the author's composer as a
 * chip (a code promotion as a plain line comment on its question's lines), never forced: the id is
 * recorded on seed (`workstreamUiStore`, tier 1), so deleting the chip dismisses it for good.
 * Mounted by the author's ChatView.
 */
import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import { DOCUMENT_QUERY_ROLE } from "@t3tools/contracts/orchestrationV2.loom";
import * as Atom from "effect/reactivity/Atom";
import { useEffect } from "react";

import { useComposerDraftStore } from "../composerDraftStore";
import type {
  LineReviewCommentContext,
  MdxAnchorReviewCommentContext,
  ReviewCommentContext,
} from "../reviewCommentContext";
import { environmentThreadShells } from "../state/threads";
import { selectSeededPromotionIds, useWorkstreamUiStore } from "./workstreamUiStore";

/**
 * Every promotion on `authorId`'s query threads as the chip it seeds, oldest first. Archived or
 * settled query threads still count: a promotion outlives the review.
 */
export function promotedQueryComments(
  threads: ReadonlyArray<OrchestrationV2ThreadShell>,
  authorId: ThreadId,
): ReadonlyArray<ReviewCommentContext> {
  return threads
    .flatMap((thread) => {
      const workstream = thread.workstream;
      if (
        workstream?.role !== DOCUMENT_QUERY_ROLE ||
        workstream.forkFromThreadId !== authorId ||
        thread.deletedAt !== null
      )
        return [];
      const document = workstream.documentQuery;
      const code = workstream.codeQuery;
      return [
        ...(document?.promotions ?? []).map(({ promotionId, promotedAt, comment }) => ({
          promotedAt,
          chip: {
            kind: "mdx-anchor",
            id: promotionId,
            filePath: document!.filePath,
            ...comment,
            queryThreadId: thread.id,
            promotionId,
          } satisfies MdxAnchorReviewCommentContext as ReviewCommentContext,
        })),
        ...(code?.promotions ?? []).flatMap(({ promotionId, promotedAt, exchangeAt, text }) => {
          const question = code!.questions.find((candidate) => candidate.askedAt === exchangeAt);
          return question
            ? [
                {
                  promotedAt,
                  chip: {
                    kind: "line",
                    id: promotionId,
                    sectionId: question.sectionId,
                    sectionTitle: question.sectionTitle,
                    filePath: question.filePath,
                    rangeLabel: question.rangeLabel,
                    text,
                    startIndex: question.startIndex,
                    endIndex: question.endIndex,
                    diff: question.excerpt,
                    fenceLanguage: "diff",
                    selection: question.selection,
                  } satisfies LineReviewCommentContext as ReviewCommentContext,
                },
              ]
            : [];
        }),
      ];
    })
    .toSorted((left, right) => left.promotedAt.localeCompare(right.promotedAt))
    .map(({ chip }) => chip);
}

const NO_CHIPS: ReadonlyArray<ReviewCommentContext> = Object.freeze([]);

/**
 * Adds each promoted chip this client has not seeded yet to the author's composer (appended,
 * never at the caret: the human may be mid-sentence) and records it as seeded.
 */
export function seedPromotedQueryComments(
  authorRef: ScopedThreadRef,
  promoted: ReadonlyArray<ReviewCommentContext>,
) {
  const ui = useWorkstreamUiStore.getState();
  const seeded = new Set(selectSeededPromotionIds(ui, authorRef));
  const fresh = promoted.filter((chip) => !seeded.has(chip.id));
  if (fresh.length === 0) return;
  const { addReviewComment } = useComposerDraftStore.getState();
  for (const chip of fresh) addReviewComment(authorRef, chip, { insertAtCaret: false });
  ui.markPromotionsSeeded(
    authorRef,
    fresh.map((chip) => chip.id),
  );
}

/** The chips `authorId`'s query threads have promoted; a new value only when a promotion lands. */
const promotedChipsAtom = Atom.family((key: string) => {
  const [environmentId, authorId] = JSON.parse(key) as [EnvironmentId, ThreadId];
  let previous = NO_CHIPS;
  return Atom.make((get) => {
    const next = promotedQueryComments(
      get(environmentThreadShells.environmentThreadsAtom(environmentId)),
      authorId,
    );
    // A promotion is immutable once recorded, so its id identifies the chip.
    if (next.length !== previous.length || next.some((chip, i) => chip.id !== previous[i]!.id))
      previous = next.length === 0 ? NO_CHIPS : next;
    return previous;
  }).pipe(Atom.withLabel(`loom-document-query-promotions:${key}`));
});

const NONE_ATOM = Atom.make(NO_CHIPS);

export function useSeedPromotedQueryComments(authorRef: ScopedThreadRef | null) {
  const promoted = useAtomValue(
    authorRef === null
      ? NONE_ATOM
      : promotedChipsAtom(JSON.stringify([authorRef.environmentId, authorRef.threadId])),
  );
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- seeds promoted query comments into the composer draft store as they arrive
  useEffect(() => {
    if (authorRef !== null && promoted.length > 0) seedPromotedQueryComments(authorRef, promoted);
  }, [authorRef, promoted]);
}
