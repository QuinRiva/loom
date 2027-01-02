import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { PROVIDER_SEND_TURN_MAX_IMAGE_BYTES } from "@t3tools/contracts/chatAttachment";
import { fitImageAttachmentSize } from "@t3tools/client-runtime/image-attachment-size";
import { resolveAssetUrl } from "@t3tools/client-runtime/state/assets";
import { executeAtomQuery } from "@t3tools/client-runtime/state/runtime";

import { readMediaBlob } from "../../../components/media/mediaContent";
import { type ComposerThreadTarget, useComposerDraftStore } from "../../../composerDraftStore";
import { createCanvas } from "../../../lib/imageCanvas";
import { encodeCanvas } from "../../../lib/imageCompression";
import { appAtomRegistry } from "../../../rpc/atomRegistry";
import { assetEnvironment } from "../../../state/assets";
import { readPreparedConnection } from "../../../state/session";
import { keptImagePinPicture } from "../imagePinPictures";
import { imagePinAsset } from "../openImagePin";
import type { PinnedImage } from "../stageImagePinCopies";
import { closeUpSheet, drawCloseUps, pinsNeedingCloseUp } from "./closeUps";
import { drawMarkedCopy, type Size, type Surface } from "./drawImagePins";

const QUALITY_STEPS = [0.92, 0.85, 0.8];
/** pi re-encodes a prompt image of more than about 3.4 MB, and may shrink it. */
const COMFORTABLE_BYTES = 3 * 1024 * 1024;

export interface ImagePinCopy {
  readonly marked: Blob;
  readonly closeUps: { readonly sheet: Blob; readonly pinIds: ReadonlyArray<string> } | null;
}

interface CopyInput {
  readonly draftTarget: ComposerThreadTarget;
  readonly environmentId: EnvironmentId;
  readonly image: PinnedImage;
}

/** Null when the picture cannot be had, or is still too large to send. Rejects when unreadable. */
export async function makeImagePinCopy(input: CopyInput): Promise<ImagePinCopy | null> {
  const { pins } = input.image;
  const picture = await readPicture(input);
  if (!picture || picture.width === 0 || picture.height === 0) return null;
  const size = fitImageAttachmentSize(picture) ?? { width: picture.width, height: picture.height };
  const marked = await drawJpeg(size, (surface) => drawMarkedCopy(surface, picture, size, pins));
  if (!marked) return null;
  const closeUpPins = pinsNeedingCloseUp(pins, size);
  if (closeUpPins.length === 0) return { marked, closeUps: null };
  const layout = closeUpSheet(picture, closeUpPins.length);
  const sheet = await drawJpeg(layout.size, (surface) =>
    drawCloseUps(surface, picture, layout, closeUpPins),
  );
  return { marked, closeUps: sheet && { sheet, pinIds: closeUpPins.map((pin) => pin.id) } };
}

async function drawJpeg(size: Size, draw: (surface: Surface) => void): Promise<Blob | null> {
  const target = createCanvas(size.width, size.height, "srgb");
  if (!target) return null;
  draw(target.context);
  let jpeg: Blob | null = null;
  for (const quality of QUALITY_STEPS) {
    jpeg = await encodeCanvas(target.canvas, "srgb", quality, "image/jpeg");
    if (!jpeg || jpeg.size <= COMFORTABLE_BYTES) break;
  }
  return jpeg && jpeg.size <= PROVIDER_SEND_TURN_MAX_IMAGE_BYTES ? jpeg : null;
}

async function readPicture({
  draftTarget,
  environmentId,
  image,
}: CopyInput): Promise<ImageBitmap | HTMLImageElement | null> {
  const { target } = image.pins[0];
  if (target._tag === "message-image") {
    const own = useComposerDraftStore
      .getState()
      .getComposerDraft(draftTarget)
      ?.images.find(({ id }) => id === target.imageId);
    return own ? decodePicture(own.file) : null;
  }
  const kept = await keptImagePinPicture(draftTarget, image.key);
  if (kept) return kept;
  const resource = imagePinAsset(target);
  const url =
    target._tag === "url" ? target.url : resource && (await readAssetUrl(environmentId, resource));
  return url ? decodePicture(await readMediaBlob(url)) : null;
}

async function readAssetUrl(
  environmentId: EnvironmentId,
  resource: NonNullable<ReturnType<typeof imagePinAsset>>,
): Promise<string | null> {
  const connection = readPreparedConnection(environmentId);
  if (!connection) return null;
  const result = await executeAtomQuery(
    appAtomRegistry,
    assetEnvironment.createUrl({ environmentId, input: { resource } }),
    { reportFailure: false, refresh: true },
  );
  return result._tag === "Success"
    ? resolveAssetUrl(connection.httpBaseUrl, result.value.relativeUrl)
    : null;
}

/** Through an element, not `createImageBitmap`, which cannot decode an SVG file. */
async function decodePicture(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
