import type {
  ComposerContextId,
  ReviewCommentContextRecord,
} from "@t3tools/contracts/composerContext";
import type { LoomImagePin, LoomImagePinTarget } from "@t3tools/contracts/composerContext.loom";

import { toComposerContextId, toKindScopedComposerContextId } from "./composerContextReferences.ts";
import { isWindowsAbsolutePath, normalizeProjectPathForComparison } from "./path.ts";

const COPY_ID_PREFIX = "pin-copy-";
const CLOSE_UPS_ID_PREFIX = "pin-closeups-";
const IMAGE_NAME_MAX_CHARS = 255;

/** A reply's `./a.png` reaches us joined to the thread's folder as written: `/repo/./a.png`. */
function collapsedPath(path: string): string {
  const separator = isWindowsAbsolutePath(path) ? "\\" : "/";
  const segments: string[] = [];
  for (const segment of normalizeProjectPathForComparison(path).split(separator)) {
    if (segment === ".." && (segments.at(-1) ?? "..") !== "..") segments.pop();
    else if (segment !== "" && segment !== ".") segments.push(segment);
  }
  return `${path.startsWith("/") ? "/" : ""}${segments.join("/")}`;
}

/**
 * Groups pins by image. It covers every key present, so a target made from an `AssetResource`
 * must copy only the target's own fields: a stray `disposition` would make it another image.
 * A file is keyed by its path alone: `hostOnly` says how it was opened, not which file it is.
 */
export function imagePinTargetKey(target: LoomImagePinTarget): ComposerContextId {
  const image =
    target._tag === "media-file"
      ? { ...target, path: collapsedPath(target.path), hostOnly: undefined }
      : target;
  return toComposerContextId(JSON.stringify(image, Object.keys(image).sort()));
}

/** `attempt` is minted by each send that stages copies, so an old copy never stands in for a new one. */
export function imagePinCopyImageId(key: string, attempt: string): string {
  return `${COPY_ID_PREFIX}${key}-${attempt}`;
}

export function imagePinCloseUpsImageId(key: string, attempt: string): string {
  return `${CLOSE_UPS_ID_PREFIX}${key}-${attempt}`;
}

/** Whether a draft image was made at send for its pins: a marked-up copy or a close-ups image. */
export function isImagePinCopyImageId(id: string): boolean {
  return id.startsWith(COPY_ID_PREFIX) || id.startsWith(CLOSE_UPS_ID_PREFIX);
}

function jpegName(imageName: string, suffix: string): string {
  const ending = ` (${suffix}).jpg`;
  const stem = imageName.replace(/(?<=.)\.[^.]*$/, "");
  return `${stem.slice(0, IMAGE_NAME_MAX_CHARS - ending.length)}${ending}`;
}

export function imagePinCopyFileName(imageName: string): string {
  return jpegName(imageName, "pins");
}

export function imagePinCloseUpsFileName(imageName: string): string {
  return jpegName(imageName, "pin close-ups");
}

/** A removed pin leaves a gap: its number may already be quoted in the prompt or another note. */
export function nextImagePinNumber(pinsOnImage: ReadonlyArray<Pick<LoomImagePin, "number">>) {
  return Math.max(0, ...pinsOnImage.map((pin) => pin.number)) + 1;
}

/** A draft pin's review comment, all but its `kind`, `id` and `text`. Stored, so it stays English. */
export function imagePinCommentFields(pin: LoomImagePin) {
  const imageName = pin.imageName.slice(0, IMAGE_NAME_MAX_CHARS);
  return {
    ...pin,
    imageName,
    sectionId: `image-pin:${imagePinTargetKey(pin.target)}`,
    sectionTitle: "Image pin",
    filePath: imageName,
    rangeLabel: `pin ${pin.number}`,
  };
}

/**
 * Names the copies a message carries for a pin's image on the pin's record. The close-ups go only
 * to a pin marked `closeUp`: the image has tiles for those pins alone.
 */
export function bindImagePinCopies(
  record: ReviewCommentContextRecord,
  imageIds: Iterable<string>,
): ReviewCommentContextRecord {
  if (!record.imagePin) return record;
  const key = imagePinTargetKey(record.imagePin.target);
  const ids = [...imageIds];
  const recordId = (prefix: string) => {
    const id = ids.find((candidate) => candidate.startsWith(prefix));
    return id === undefined ? undefined : toKindScopedComposerContextId("image", id);
  };
  const marked = recordId(imagePinCopyImageId(key, ""));
  const closeUps = record.imagePin.closeUp ? recordId(imagePinCloseUpsImageId(key, "")) : undefined;
  return {
    ...record,
    imagePin: {
      ...record.imagePin,
      ...(marked === undefined ? {} : { markedImageContextId: marked }),
      ...(closeUps === undefined ? {} : { closeUpsImageContextId: closeUps }),
    },
  };
}
