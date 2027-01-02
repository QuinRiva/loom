import type { LoomImagePinTarget } from "@t3tools/contracts/composerContext.loom";
import {
  imagePinCloseUpsImageId,
  imagePinCommentFields,
  imagePinCopyImageId,
  imagePinTargetKey,
} from "@t3tools/shared/imagePins.loom";
import { expect, it } from "vite-plus/test";

import { buildExpandedImagePreview } from "../../components/chat/ExpandedImagePreview";
import { buildMessageContext } from "../../lib/composerContextRecords";
import { imagePinTarget } from "./imagePinTarget";
import { markImagePinCopies, withoutImagePinCopyRecords } from "./sentImagePinCopies";

const target: LoomImagePinTarget = { _tag: "message-image", imageId: "own" };

/** A pinned message as one send makes it; the server's attachment ids are `server-` and the name. */
function sent(attempt: string) {
  const key = imagePinTargetKey(target);
  const images = [
    { id: "own", name: "own.png" },
    { id: imagePinCopyImageId(key, attempt), name: "copy.jpg" },
    { id: imagePinCloseUpsImageId(key, attempt), name: "close-ups.jpg" },
  ].map((image) => ({
    ...image,
    type: "image" as const,
    mimeType: "image/png",
    sizeBytes: 1,
    previewUrl: `https://host/${image.name}`,
  }));
  const fields = imagePinCommentFields({
    target,
    imageName: "own.png",
    number: 1,
    x: 0.5,
    y: 0.5,
    closeUp: true,
  });
  const context = buildMessageContext({
    terminalContexts: [],
    previewAnnotations: [],
    reviewComments: [{ kind: "image-pin", id: "pin", text: "Too thick", ...fields }],
    attachments: images.map((image) => ({
      attachment: { ...image, file: new File([], image.name) },
      attachmentId: `server-${image.name}`,
    })),
  })!;
  return {
    records: context.records,
    images: images.map((image) => ({ ...image, id: `server-${image.name}` })),
  };
}

it("gives a repeated send the same record ids, which its copies' records do not have", () => {
  const ids = (attempt: string) =>
    withoutImagePinCopyRecords(sent(attempt).records).map(({ contextId }) => contextId);
  expect(ids("second")).toEqual(ids("first"));
  expect(ids("first")).toHaveLength(2);
});

it("takes pins on a sent image but not on the copies beside it", () => {
  const { images, records } = sent("first");
  const preview = buildExpandedImagePreview(markImagePinCopies(images, records), images[0]!.id)!;
  expect(preview.images.map(imagePinTarget)).toEqual([
    { _tag: "attachment", attachmentId: "server-own.png" },
    null,
    null,
  ]);
});
