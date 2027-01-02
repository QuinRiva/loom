import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type {
  ComposerContextRecord,
  ReviewCommentContextRecord,
} from "@t3tools/contracts/composerContext";
import type { LoomImagePin, LoomImagePinTarget } from "@t3tools/contracts/composerContext.loom";
import { mediaUrlReference } from "@t3tools/client-runtime/media-reference";
import { msg } from "gt-react";

import { assetMediaActionsSource } from "../../components/chat/ChatMarkdownMedia";
import {
  buildExpandedImagePreview,
  type ExpandedImagePreview,
} from "../../components/chat/ExpandedImagePreview";
import { toastManager } from "../../components/ui/toast";
import { asKnownContextRecord } from "../../lib/composerContextRecords";
import type { MessageResolver } from "../../i18n/messages";
import type { ImagePinReviewCommentContext } from "../../reviewCommentContext";
import type { ChatImageAttachment } from "../../types";
import { requestImagePinFocus } from "./imagePinFocus";

/** The asset a pin's image is read through; null for a web image and for the draft's own images. */
export function imagePinAsset(target: LoomImagePinTarget) {
  return target._tag === "url" || target._tag === "message-image" ? null : target;
}

/** The preview `imagePinTarget` maps back to the same target, or the pin would not show on it. */
export function imagePinPreview(
  pin: Pick<LoomImagePin, "target" | "imageName">,
  input: {
    readonly environmentId: EnvironmentId;
    readonly src: string;
    readonly workspaceRoot: string | undefined;
  },
): ExpandedImagePreview {
  const { src } = input;
  const name = pin.imageName;
  const resource = imagePinAsset(pin.target);
  const reference = mediaUrlReference(src);
  return {
    images: [
      resource
        ? {
            src,
            name,
            actionsSource: assetMediaActionsSource({ ...input, resource, kind: "image", name }),
          }
        : {
            src,
            name,
            originalUrl: src,
            actionsSource: { kind: "image", name, src, ...(reference ? { reference } : {}) },
          },
    ],
    index: 0,
  };
}

/** Reopens the image a pin is on, unless it is the draft's own, with that pin's pop-up open. */
export async function openPinnedImage(input: {
  readonly pin: ImagePinReviewCommentContext;
  readonly environmentId: EnvironmentId;
  readonly workspaceRoot: string | undefined;
  readonly readAssetUrl: () => Promise<string | null>;
  readonly expandPreview: (preview: ExpandedImagePreview) => void;
  readonly messages: MessageResolver;
}): Promise<void> {
  const { pin, messages } = input;
  try {
    const src = pin.target._tag === "url" ? pin.target.url : await input.readAssetUrl();
    if (src === null) {
      throw new Error(messages(msg("Reconnect to this environment and open the media again.")));
    }
    const preview = imagePinPreview(pin, { ...input, src });
    requestImagePinFocus(pin.id);
    input.expandPreview(preview);
  } catch (error) {
    toastManager.add({
      type: "error",
      title: messages(msg`Could not open ${{ name: pin.imageName }}`),
      ...(error instanceof Error ? { description: error.message } : {}),
    });
  }
}

/** The marked-up copy sent with a pin, once it can be shown. */
export function imagePinCopy(
  record: ReviewCommentContextRecord,
  recordsById: ReadonlyMap<string, ComposerContextRecord>,
  userImages: ReadonlyArray<ChatImageAttachment>,
): ChatImageAttachment | null {
  const copyId = record.imagePin?.markedImageContextId;
  const copy = copyId && asKnownContextRecord(recordsById.get(copyId));
  if (!copy || copy.kind !== "image") return null;
  return userImages.find((image) => image.id === copy.attachmentId && image.previewUrl) ?? null;
}

/** The marked-up copy with one of its pins ringed. */
export function ringedCopyPreview(
  copy: ChatImageAttachment,
  { number, x, y }: LoomImagePin,
): ExpandedImagePreview | null {
  const preview = buildExpandedImagePreview([copy], copy.id);
  return (
    preview && {
      ...preview,
      images: preview.images.map((item) => ({ ...item, pinRing: { number, x, y } })),
    }
  );
}
