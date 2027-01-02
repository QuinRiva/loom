import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ComposerContextId } from "@t3tools/contracts/composerContext";
import {
  imagePinCloseUpsFileName,
  imagePinCloseUpsImageId,
  imagePinCopyFileName,
  imagePinCopyImageId,
  imagePinTargetKey,
  isImagePinCopyImageId,
} from "@t3tools/shared/imagePins.loom";
import * as Arr from "effect/Array";
import { getMessages, msg } from "gt-react";

import {
  addPreparingComposerImages,
  isComposerSendHeld,
  joinPreparedImagesToDraft,
  removePreparingComposerImages,
} from "../../components/chat/preparingComposerImages";
import { toastManager } from "../../components/ui/toast";
import {
  type ComposerImageAttachment,
  composerTargetKey,
  type ComposerThreadTarget,
  useComposerDraftStore,
} from "../../composerDraftStore";
import { randomUUID } from "../../lib/utils";
import type {
  ImagePinReviewCommentContext,
  ReviewCommentContext,
} from "../../reviewCommentContext";
import type { ImagePinCopy } from "./copy/makeImagePinCopy";
import { dropImagePinCopies, watchImagePins } from "./imagePinPictures";

export interface PinnedImage {
  readonly key: ComposerContextId;
  readonly pins: Arr.NonEmptyReadonlyArray<ImagePinReviewCommentContext>;
}

interface StageInput {
  readonly draftTarget: ComposerThreadTarget;
  readonly environmentId: EnvironmentId;
}

/** By draft: the placeholders of the attempt whose copies may still join. */
const attempts = new Map<string, ReadonlySet<string>>();

export function withoutImagePinCopies<T extends { readonly id: string }>(
  images: ReadonlyArray<T>,
): T[] {
  return images.filter((image) => !isImagePinCopyImageId(image.id));
}

function pinnedImages(comments: ReadonlyArray<ReviewCommentContext>): PinnedImage[] {
  const pins = comments
    .filter((comment) => comment.kind === "image-pin")
    .toSorted((left, right) => left.number - right.number);
  return Object.values(Arr.groupBy(pins, (pin) => imagePinTargetKey(pin.target))).map((group) => ({
    key: imagePinTargetKey(group[0].target),
    pins: group,
  }));
}

/**
 * Called as a send begins, before it is held. Clears what an earlier send left, then holds this one
 * behind a placeholder per pinned image while the marked-up copies are drawn. A `direct` send is
 * never held, so its pins go without copies. Resolves once the copies have joined or been dropped.
 */
export async function stageImagePinCopies(
  input: StageInput & { readonly direct: boolean },
): Promise<void> {
  const { draftTarget } = input;
  const draftKey = composerTargetKey(draftTarget);
  if (!input.direct) {
    // The live hold's own copies are on their way; this send is about to be refused.
    if (isComposerSendHeld(draftKey)) return;
    const previous = attempts.get(draftKey);
    attempts.delete(draftKey);
    if (previous) removePreparingComposerImages(draftKey, previous);
  }
  dropImagePinCopies(draftTarget);
  const images = pinnedImages(
    useComposerDraftStore.getState().getComposerDraft(draftTarget)?.reviewComments ?? [],
  );
  if (images.length === 0) return;
  if (input.direct) return warnNotMarkedUp(images);
  const placeholders = images.map(({ pins: [{ imageName }] }) => ({
    id: randomUUID(),
    name: imageName,
    file: new File([], imageName),
    hidden: true,
  }));
  const attempt = new Set(placeholders.map(({ id }) => id));
  attempts.set(draftKey, attempt);
  addPreparingComposerImages(draftKey, placeholders);
  watchImagePins(draftTarget);
  await joinCopies(input, images, attempt);
}

async function joinCopies(
  input: StageInput,
  images: ReadonlyArray<PinnedImage>,
  attempt: ReadonlySet<string>,
): Promise<void> {
  const { draftTarget } = input;
  const draftKey = composerTargetKey(draftTarget);
  const copies = new Map<PinnedImage, ImagePinCopy>();
  // One at a time: a 4K picture is tens of megabytes once decoded.
  for (const image of images) {
    const copy = await import("./copy/makeImagePinCopy")
      .then(({ makeImagePinCopy }) => makeImagePinCopy({ ...input, image }))
      .catch(() => null);
    if (attempts.get(draftKey) !== attempt) return;
    if (!isComposerSendHeld(draftKey)) break;
    if (copy) copies.set(image, copy);
  }
  attempts.delete(draftKey);
  if (isComposerSendHeld(draftKey)) {
    const marked = joinPreparedImagesToDraft(() => addCopies(draftTarget, copies));
    const unmarked = images.filter((image) => !marked.has(image));
    if (unmarked.length > 0) void warnNotMarkedUp(unmarked);
  }
  // Last, because the held send goes once no placeholder is left.
  removePreparingComposerImages(draftKey, attempt);
}

/** Returns the images whose copy the draft took; it refuses one over the attachment limit. */
function addCopies(
  draftTarget: ComposerThreadTarget,
  copies: ReadonlyMap<PinnedImage, ImagePinCopy>,
): ReadonlySet<PinnedImage> {
  const store = useComposerDraftStore.getState();
  const attemptId = randomUUID();
  const names = new Set<string>();
  const marked = new Set<PinnedImage>();
  const closeUpPinIds = new Set<string>();
  for (const [image, copy] of copies) {
    const { key, pins } = image;
    const name = distinctImageName(pins[0].imageName, names);
    const copyId = imagePinCopyImageId(key, attemptId);
    const attachments = [jpegAttachment(copyId, imagePinCopyFileName(name), copy.marked)];
    if (copy.closeUps) {
      attachments.push(
        jpegAttachment(
          imagePinCloseUpsImageId(key, attemptId),
          imagePinCloseUpsFileName(name),
          copy.closeUps.sheet,
        ),
      );
      for (const id of copy.closeUps.pinIds) closeUpPinIds.add(id);
    }
    if (store.addImages(draftTarget, attachments, { allowDuplicates: true }).includes(copyId)) {
      marked.add(image);
    }
  }
  // Also makes each chip's label follow its pin, whose number a paste can have changed.
  store.setReviewComments(
    draftTarget,
    (store.getComposerDraft(draftTarget)?.reviewComments ?? []).map((comment) =>
      comment.kind === "image-pin" && closeUpPinIds.has(comment.id)
        ? { ...comment, closeUp: true }
        : comment,
    ),
  );
  return marked;
}

/** The agent tells copies apart by file name, and two pinned images can share one. */
function distinctImageName(imageName: string, taken: Set<string>): string {
  const stem = imageName.replace(/(?<=.)\.[^.]*$/, "").slice(0, 200);
  let name = imageName;
  for (let copy = 2; taken.has(imagePinCopyFileName(name)); copy++) name = `${stem} ${copy}.jpg`;
  taken.add(imagePinCopyFileName(name));
  return name;
}

function jpegAttachment(id: string, name: string, blob: Blob): ComposerImageAttachment {
  const file = new File([blob], name, { type: blob.type });
  return {
    type: "image",
    id,
    name,
    mimeType: file.type,
    sizeBytes: file.size,
    previewUrl: URL.createObjectURL(file),
    file,
  };
}

async function warnNotMarkedUp(images: ReadonlyArray<PinnedImage>): Promise<void> {
  const m = await getMessages();
  for (const { pins } of images) {
    toastManager.add({
      type: "warning",
      title: m(msg`Couldn't mark up ${{ name: pins[0].imageName }}`),
      description: m(msg("Its notes were sent with their positions.")),
    });
  }
}
