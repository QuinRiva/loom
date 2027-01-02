import type { ComposerContextId } from "@t3tools/contracts/composerContext";
import type { LoomImagePinTarget } from "@t3tools/contracts/composerContext.loom";
import {
  imagePinCloseUpsImageId,
  imagePinCopyImageId,
  imagePinTargetKey,
  isImagePinCopyImageId,
} from "@t3tools/shared/imagePins.loom";

import {
  composerTargetKey,
  type ComposerThreadDraftState,
  type ComposerThreadTarget,
  useComposerDraftStore,
} from "../../composerDraftStore";
import { releaseAttachmentUpload } from "../../lib/attachmentUploadQueue";
import { createCanvas } from "../../lib/imageCanvas";

interface KeptPicture {
  readonly src: string;
  /** Null when its pixels cannot be read back, as for an image from another origin. */
  readonly bitmap: Promise<ImageBitmap | null>;
}

interface WatchedDraft {
  readonly draftTarget: ComposerThreadTarget;
  /** By target key: the picture that was on screen at the latest save of a pin on that image. */
  readonly pictures: Map<ComposerContextId, KeptPicture>;
  reviewComments: ComposerThreadDraftState["reviewComments"] | undefined;
}

const watchedDrafts = new Map<string, WatchedDraft>();
let stopWatching: (() => void) | null = null;

const readDraft = (draftTarget: ComposerThreadTarget) =>
  useComposerDraftStore.getState().getComposerDraft(draftTarget);

/** Drops an image's kept picture, and a copy a stopped send left, once its last pin is gone. */
function dropUnpinned(): void {
  for (const [draftKey, watched] of watchedDrafts) {
    const draft = readDraft(watched.draftTarget);
    if (draft?.reviewComments === watched.reviewComments) continue;
    watched.reviewComments = draft?.reviewComments;
    const pinned = new Set(
      (draft?.reviewComments ?? []).flatMap((comment) =>
        comment.kind === "image-pin" ? [imagePinTargetKey(comment.target)] : [],
      ),
    );
    for (const [key, picture] of watched.pictures) {
      if (pinned.has(key)) continue;
      watched.pictures.delete(key);
      releasePicture(picture);
    }
    if (pinned.size === 0) watchedDrafts.delete(draftKey);
    const prefixes = [...pinned].flatMap((key) => [
      imagePinCopyImageId(key, ""),
      imagePinCloseUpsImageId(key, ""),
    ]);
    dropImagePinCopies(watched.draftTarget, (id) =>
      prefixes.every((prefix) => !id.startsWith(prefix)),
    );
  }
  if (watchedDrafts.size === 0) {
    stopWatching?.();
    stopWatching = null;
  }
}

export function watchImagePins(draftTarget: ComposerThreadTarget): WatchedDraft {
  const draftKey = composerTargetKey(draftTarget);
  const watched = watchedDrafts.get(draftKey) ?? {
    draftTarget,
    pictures: new Map(),
    reviewComments: readDraft(draftTarget)?.reviewComments,
  };
  watchedDrafts.set(draftKey, watched);
  stopWatching ??= useComposerDraftStore.subscribe(dropUnpinned);
  return watched;
}

/** Removes copies made for an earlier send from the draft, with their uploads. */
export function dropImagePinCopies(
  draftTarget: ComposerThreadTarget,
  drop: (imageId: string) => boolean = () => true,
): void {
  for (const { id } of readDraft(draftTarget)?.images ?? []) {
    if (!isImagePinCopyImageId(id) || !drop(id)) continue;
    releaseAttachmentUpload(id);
    useComposerDraftStore.getState().removeImage(draftTarget, id);
  }
}

function releasePicture(picture: KeptPicture): void {
  void picture.bitmap.then((bitmap) => bitmap?.close());
}

async function readableBitmap(image: HTMLImageElement): Promise<ImageBitmap | null> {
  try {
    const bitmap = await createImageBitmap(image);
    const probe = createCanvas(1, 1, "srgb")?.context;
    probe?.drawImage(bitmap, 0, 0, 1, 1, 0, 0, 1, 1);
    // Throws for a picture another origin has not shared.
    probe?.getImageData(0, 0, 1, 1);
    return bitmap;
  } catch {
    return null;
  }
}

/**
 * Keeps the picture a pin is being saved on, so the copy made at send shows what you were looking
 * at even if the file is rendered again meanwhile. The save does not wait for it.
 */
export function keepImagePinPicture(
  draftTarget: ComposerThreadTarget,
  target: LoomImagePinTarget,
  image: HTMLImageElement,
): void {
  // Your own attachment is copied from the draft's file, which a drawing can still replace.
  if (target._tag === "message-image") return;
  const { pictures } = watchImagePins(draftTarget);
  const key = imagePinTargetKey(target);
  const src = image.currentSrc || image.src;
  const kept = pictures.get(key);
  if (kept?.src === src) return;
  if (kept) releasePicture(kept);
  pictures.set(key, { src, bitmap: readableBitmap(image) });
}

export async function keptImagePinPicture(
  draftTarget: ComposerThreadTarget,
  targetKey: ComposerContextId,
): Promise<ImageBitmap | null> {
  const watched = watchedDrafts.get(composerTargetKey(draftTarget));
  return (await watched?.pictures.get(targetKey)?.bitmap) ?? null;
}
