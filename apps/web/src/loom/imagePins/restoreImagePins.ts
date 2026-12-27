import { producerIdFromComposerContextId } from "@t3tools/client-runtime/composer-editor/inline-context-references";
import {
  collectComposerContextReferences,
  toKindScopedComposerContextId,
} from "@t3tools/shared/composerContextReferences";

import type { ReviewCommentContext } from "../../reviewCommentContext";
import type { ChatMessage } from "../../types";
import { numberArrivingPin } from "./imagePinDraft";
import { imagePinCopyAttachmentIds } from "./sentImagePinCopies";

/** The message without its pins' copies: a revert must not fetch them or put them back. */
export function withoutSentImagePinCopies(message: ChatMessage): ChatMessage {
  const attachmentIds = imagePinCopyAttachmentIds(message.context?.records ?? []);
  if (attachmentIds.size === 0) return message;
  return {
    ...message,
    attachments: message.attachments?.filter(({ id }) => !attachmentIds.has(id)),
  };
}

/**
 * A reverted message's review comment as its draft takes it back: a pin on the message's own image
 * follows it to its new id, which `chips` (the restored chips by their sent context id) names.
 */
export function restoreImagePin(
  comment: ReviewCommentContext,
  chips: ReadonlyMap<string, string>,
  held: ReadonlyArray<ReviewCommentContext>,
): ReviewCommentContext {
  if (comment.kind !== "image-pin") return comment;
  const { target } = comment;
  if (target._tag !== "message-image") return numberArrivingPin(comment, held);
  const chip = chips.get(toKindScopedComposerContextId("image", target.imageId)) ?? "";
  const restored = collectComposerContextReferences(chip)[0];
  return numberArrivingPin(
    restored
      ? {
          ...comment,
          target: {
            _tag: "message-image",
            imageId: producerIdFromComposerContextId("image", restored.contextId),
          },
        }
      : comment,
    held,
  );
}
