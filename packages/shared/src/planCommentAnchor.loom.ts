import type { PlanCommentAnchor } from "@t3tools/contracts";

/**
 * Renders a {@link PlanCommentAnchor} into the agent-facing text for an MDX-plan annotation, ported
 * and trimmed from BuilderIO's `formatPlanCommentAnchorForAgent`. In `shared` because both the
 * composer-context provider projection and apps/web's `<review_comment>` serialisation use it.
 * Section and quoted passage are the record's own lines, so the anchor adds only what they lack.
 */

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
