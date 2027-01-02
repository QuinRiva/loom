import { mediaReferenceFileName, mediaUrlReference } from "@t3tools/client-runtime/media-reference";
import type { AssetResource } from "@t3tools/contracts/assets";
import type { LoomImagePinTarget } from "@t3tools/contracts/composerContext.loom";
import { isImagePinCopyImageId } from "@t3tools/shared/imagePins.loom";

import type { ExpandedImageItem } from "../../components/chat/ExpandedImagePreview";

const URL_MAX_CHARS = 2_048;

// Field by field: the target's key covers every field, and a resource can carry others.
function assetPinTarget(resource: AssetResource): LoomImagePinTarget | null {
  switch (resource._tag) {
    case "attachment":
      return { _tag: "attachment", attachmentId: resource.attachmentId };
    case "media-file":
      return {
        _tag: "media-file",
        threadId: resource.threadId,
        path: resource.path,
        ...(resource.hostOnly ? { hostOnly: true } : {}),
      };
    case "workspace-file":
      return { _tag: "workspace-file", threadId: resource.threadId, path: resource.path };
    case "tool-output-image":
      return {
        _tag: "tool-output-image",
        threadId: resource.threadId,
        itemId: resource.itemId,
        index: resource.index,
      };
    default:
      return null;
  }
}

/** Which image a pin on `item` is on, or null for one with no lasting identity. */
export function imagePinTarget(item: ExpandedImageItem): LoomImagePinTarget | null {
  if (item.type === "video" || item.src === null) return null;
  // A sent message's marked-up copy is a record of what the agent saw, with pins already on it.
  if (item.pinRing) return null;
  if (item.attachment) {
    if (item.attachment.draft) {
      // A copy left by a send that stopped goes at the next one, and its pins would go with it.
      return isImagePinCopyImageId(item.attachment.id)
        ? null
        : { _tag: "message-image", imageId: item.attachment.id };
    }
    // A message still being sent shows its local copy, whose id the server replaces.
    if (item.src.startsWith("blob:")) return null;
    return { _tag: "attachment", attachmentId: item.attachment.id };
  }
  const resource = item.actionsSource?.asset?.resource;
  if (resource) return assetPinTarget(resource);
  const url = item.originalUrl?.trim();
  return url && url.length <= URL_MAX_CHARS && /^https?:/i.test(url) ? { _tag: "url", url } : null;
}

/** What a pin calls its image. The chat calls every image shown without alt text "image". */
export function imagePinName(item: ExpandedImageItem, target: LoomImagePinTarget): string {
  const name = item.name.trim();
  if (name && name !== "image") return name;
  const reference =
    target._tag === "url"
      ? mediaUrlReference(target.url)
      : "path" in target
        ? { kind: "file" as const, path: target.path }
        : undefined;
  return (reference && mediaReferenceFileName(reference)) || "image";
}
