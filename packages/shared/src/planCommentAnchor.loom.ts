import type { PlanCommentAnchor } from "@t3tools/contracts";

/**
 * Renders a {@link PlanCommentAnchor} into the agent-facing text for an MDX-plan annotation, ported
 * and trimmed from BuilderIO's `formatPlanCommentAnchorForAgent`. In `shared` because both the
 * composer-context provider projection and apps/web's `<review_comment>` serialisation use it.
 * Section and quoted passage are the record's own lines, so the anchor adds only what they lack.
 */

/**
 * Closes a message that carries the human's comments on a rendered document: what an agent cannot
 * see about how the document is read (plans/document-review-replies). Model-read text, measured
 * with evals/loom-handback's `reply-` cases: edit under `llm-instruction-change`, not in passing.
 */
export const DOCUMENT_COMMENTS_NOTE =
  "The human sent this from the document while reading it. They read a document once and do not go back over what they have read, so your reply is the only place they see an answer or learn of a change: answer each comment there, and list there what you change in the document, a corrected line as it was and as it now reads, a rewritten part by name. A document an agent will build or review from is still corrected straight away: the human's decision recorded, a wrong fact or instruction put right. For the human's sake, change only what they ask for or accept when you offer it, and parts they have not reached. As a starting point, they have probably read little beyond the last passage they commented on; if they answered the document's questions and left no comments, they probably skipped to them; if both, they have probably read most of it. A form answered only in part means they are partway.";

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.replace(/\s+/g, " ").trim();
  return trimmed || null;
}

/** Multi-line agent-facing detail block for the anchor (evidence for the model). */
export function planCommentAnchorDetails(anchor: PlanCommentAnchor | null): string[] {
  if (!anchor) return [];
  const lines: string[] = [];
  if (anchor.blockType) lines.push(`Block type: ${anchor.blockType}`);
  if (anchor.targetSelector) lines.push(`Selector: ${anchor.targetSelector}`);
  if (anchor.contextBefore) lines.push(`Text before: "${clean(anchor.contextBefore)}"`);
  if (anchor.contextAfter) lines.push(`Text after: "${clean(anchor.contextAfter)}"`);
  if (anchor.ambiguous) {
    lines.push("Ambiguous: this quote may match more than one place.");
  }
  const mentions = anchor.mentions ?? [];
  if (mentions.length > 0) {
    lines.push(
      `Mentioned: ${mentions.map((mention) => `${mention.label} <${mention.email}>`).join(", ")}`,
    );
  }
  return lines;
}
