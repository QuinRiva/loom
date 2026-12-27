import type { LoomImagePin, LoomImagePinTarget } from "@t3tools/contracts";
import { collectInlineContextIds } from "@t3tools/client-runtime/composer-editor/inline-context-references";
import {
  imagePinCommentFields,
  imagePinTargetKey,
  nextImagePinNumber,
} from "@t3tools/shared/imagePins.loom";

import type { ChatComposerHandle } from "../../components/chat/ChatComposer";
import { isComposerSendHeld } from "../../components/chat/preparingComposerImages";
import {
  composerDraftHasUserContent,
  composerTargetKey,
  type ComposerThreadDraftState,
  type ComposerThreadTarget,
  useComposerDraftStore,
} from "../../composerDraftStore";
import { reviewCommentContextId } from "../../lib/composerContextRecords";
import { randomUUID } from "../../lib/utils";
import type {
  ImagePinReviewCommentContext,
  ReviewCommentContext,
} from "../../reviewCommentContext";

const NO_PINS: ReadonlyArray<ImagePinReviewCommentContext> = [];

/** The draft's pins on one image, by number; null for your own image once it left the draft. */
export function selectImagePins(
  draft: ComposerThreadDraftState | null,
  target: LoomImagePinTarget,
): ReadonlyArray<ImagePinReviewCommentContext> | null {
  if (
    target._tag === "message-image" &&
    !draft?.images.some((image) => image.id === target.imageId)
  ) {
    return null;
  }
  if (!draft || draft.reviewComments.length === 0) return NO_PINS;
  const key = imagePinTargetKey(target);
  return draft.reviewComments
    .filter((comment) => comment.kind === "image-pin")
    .filter((pin) => imagePinTargetKey(pin.target) === key)
    .toSorted((left, right) => left.number - right.number);
}

/** A pin on `target` that is not in the draft yet, numbered after the ones that are. */
export function createImagePin(
  draftTarget: ComposerThreadTarget,
  pin: Omit<LoomImagePin, "number">,
): ImagePinReviewCommentContext {
  const draft = useComposerDraftStore.getState().getComposerDraft(draftTarget);
  return {
    kind: "image-pin",
    id: `image-pin-${randomUUID()}`,
    text: "",
    ...imagePinCommentFields({
      ...pin,
      number: nextImagePinNumber(selectImagePins(draft, pin.target) ?? NO_PINS),
    }),
  };
}

/**
 * A comment from a message as it joins a draft. A pin whose number another pin on its image already
 * has takes the next free one, or the marked-up copy would show that number twice.
 */
export function numberArrivingPin(
  comment: ReviewCommentContext,
  held: ReadonlyArray<ReviewCommentContext>,
): ReviewCommentContext {
  if (comment.kind !== "image-pin") return comment;
  const key = imagePinTargetKey(comment.target);
  const others = held
    .filter((other) => other.kind === "image-pin")
    .filter((other) => other.id !== comment.id && imagePinTargetKey(other.target) === key);
  const number = others.some((other) => other.number === comment.number)
    ? nextImagePinNumber(others)
    : comment.number;
  return { ...comment, ...imagePinCommentFields({ ...comment, number }) };
}

/** The composer drops a held send when its draft changes. True if `edit` did that to a message. */
function stopsHeldSend(draftTarget: ComposerThreadTarget, edit: () => void): boolean {
  const draftKey = composerTargetKey(draftTarget);
  const held = isComposerSendHeld(draftKey);
  edit();
  return (
    held &&
    !isComposerSendHeld(draftKey) &&
    composerDraftHasUserContent(useComposerDraftStore.getState().getComposerDraft(draftTarget))
  );
}

/**
 * Adds the pin and its chip, or replaces the note of a pin that is already in the draft. True if
 * that left an earlier message unsent, as for `removeImagePin`.
 */
export function saveImagePin(
  draftTarget: ComposerThreadTarget,
  pin: ImagePinReviewCommentContext,
  text: string,
): boolean {
  return stopsHeldSend(draftTarget, () =>
    useComposerDraftStore.getState().addReviewComment(
      draftTarget,
      { ...pin, text: text.trim() },
      // The caret handler would focus the composer behind the view, and an open question owns it.
      { insertAtCaret: false },
    ),
  );
}

export function removeImagePin(draftTarget: ComposerThreadTarget, pinId: string): boolean {
  return stopsHeldSend(draftTarget, () =>
    useComposerDraftStore.getState().removeReviewComment(draftTarget, pinId),
  );
}

/**
 * Sends the draft with a just-saved pin; false leaves it waiting in the composer. The composer
 * reads its own copy of the draft, and without the pin in it an empty one would resume the thread.
 */
export function sendImagePin(composer: ChatComposerHandle | null, pinId: string): boolean {
  if (!composer) return false;
  const { prompt, reviewComments } = composer.getSendContext();
  return (
    reviewComments.some((comment) => comment.id === pinId) &&
    collectInlineContextIds(prompt).includes(reviewCommentContextId(pinId)) &&
    composer.submitDraft()
  );
}
