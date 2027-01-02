import type { PlanCommentAnchor } from "@t3tools/contracts/plan";
import { createContext } from "react";

import type { MdxAnchorReviewCommentContext } from "~/reviewCommentContext";

import { planFileNameOf } from "./questionAnswers";

/**
 * `<ReviewChoice>` verdicts and notes ride the annotation comment channel like
 * question answers: each decided item upserts one deterministic-id review comment,
 * the wire truth (removing its chip un-decides). The structured choice lives in the
 * draft store. Read-only without a provider.
 */
export type ReviewVerdict = "accept" | "reject" | "discuss";

export interface PlanReviewChoice {
  /** The explicit verdict, or `null` when only a note (or nothing) was given. */
  verdict: ReviewVerdict | null;
  /** Free-text note. */
  note: string;
}

/** Identity of the widget a choice is attached to (the block passes its data). */
export interface ReviewChoiceItem {
  itemId: string;
  label?: string;
}

export const EMPTY_REVIEW_CHOICE: PlanReviewChoice = { verdict: null, note: "" };

export const isEmptyReviewChoice = (choice: PlanReviewChoice): boolean =>
  choice.verdict === null && choice.note.trim().length === 0;

export interface PlanReviewChoicesApi {
  getChoice(itemId: string): PlanReviewChoice;
  /**
   * Replace an item's choice. An empty choice clears it (comment removed).
   * `blockElement` is the widget's rendered element, used to derive the
   * comment's block anchor so it scroll-targets the item.
   */
  setChoice(item: ReviewChoiceItem, blockElement: Element | null, choice: PlanReviewChoice): void;
}

export const PlanReviewChoicesContext = createContext<PlanReviewChoicesApi | null>(null);

const REVIEW_COMMENT_PREFIX = "mdx-review:";

/** Deterministic review-comment id per (file, item) so re-deciding upserts. */
export const reviewChoiceCommentId = (filePath: string, itemId: string): string =>
  `${REVIEW_COMMENT_PREFIX}${filePath}:${itemId}`;

/** Distinguishes review-choice comments from freeform annotation comments (the
 * annotation layer's highlight overlays skip these — the widget shows the state).
 * Sibling of `isQuestionAnswerCommentId`. */
export const isReviewChoiceCommentId = (id: string): boolean =>
  id.startsWith(REVIEW_COMMENT_PREFIX);

/** The agent-facing decision prose carried as the comment text. Verdict is always
 * present; a note is appended when non-empty; a note with no verdict serialises
 * with the `comment` verb (e.g. `Review A-1 → comment: "…"`). */
export function formatReviewChoiceText(label: string, choice: PlanReviewChoice): string {
  const verb = choice.verdict ?? "comment";
  const note = choice.note.trim();
  return `Review ${label} → ${verb}${note ? `: "${note}"` : ""}`;
}

/** The review comment a verdict rides in; shared by web's layer and the phone's viewer. */
export function reviewChoiceComment(
  filePath: string,
  item: ReviewChoiceItem,
  choice: PlanReviewChoice,
  anchor: PlanCommentAnchor = {
    anchorKind: "visual",
    targetKind: "control",
    blockType: "review-choice",
  },
): MdxAnchorReviewCommentContext {
  const label = item.label ?? item.itemId;
  return {
    kind: "mdx-anchor",
    id: reviewChoiceCommentId(filePath, item.itemId),
    filePath,
    sectionId: anchor.sectionId ?? `file:${filePath}`,
    sectionTitle: anchor.sectionTitle ?? planFileNameOf(filePath),
    rangeLabel: `review: ${item.itemId}`,
    text: formatReviewChoiceText(label, choice),
    anchor,
    quotedText: label,
  };
}

/** Parse a persisted choice draft, degrading to undecided on any malformation. */
export function parseReviewChoiceDraft(raw: string | null): PlanReviewChoice {
  if (!raw) return EMPTY_REVIEW_CHOICE;
  try {
    const parsed = JSON.parse(raw) as { verdict?: unknown; note?: unknown };
    const verdict = parsed?.verdict;
    return {
      verdict:
        verdict === "accept" || verdict === "reject" || verdict === "discuss" ? verdict : null,
      note: typeof parsed?.note === "string" ? parsed.note : "",
    };
  } catch {
    return EMPTY_REVIEW_CHOICE;
  }
}
