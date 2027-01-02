import { ThreadId, TurnItemId } from "@t3tools/contracts/baseSchemas";
import type {
  ComposerContextRecord,
  ReviewCommentContextRecord,
} from "@t3tools/contracts/composerContext";
import type { LoomImagePin, LoomImagePinTarget } from "@t3tools/contracts/composerContext.loom";
import { describe, expect, it } from "vite-plus/test";

import {
  composerContextProviderTextForDisplay,
  formatComposerContextReference,
  projectComposerContextForProvider,
  toKindScopedComposerContextId,
} from "./composerContextReferences.ts";
import {
  bindImagePinCopies,
  imagePinCloseUpsFileName,
  imagePinCloseUpsImageId,
  imagePinCommentFields,
  imagePinCopyFileName,
  imagePinCopyImageId,
  imagePinTargetKey,
  isImagePinCopyImageId,
  nextImagePinNumber,
} from "./imagePins.loom.ts";

const threadId = ThreadId.make("thread-1");
const file: LoomImagePinTarget = {
  _tag: "workspace-file",
  threadId,
  path: "renders/render-front.png",
};
const pin: LoomImagePin = {
  target: file,
  imageName: "render-front.png",
  number: 2,
  x: 0.62,
  y: 0.41,
};

const pinRecord = (
  imagePin: LoomImagePin,
  text: string,
  id = "image-pin-7f3a",
): ReviewCommentContextRecord => {
  const { sectionId, sectionTitle, filePath, rangeLabel } = imagePinCommentFields(imagePin);
  return {
    version: 1,
    contextId: toKindScopedComposerContextId("review-comment", id),
    kind: "review-comment",
    label: `${filePath} ${rangeLabel}`,
    sectionId,
    sectionTitle,
    filePath,
    startIndex: 0,
    endIndex: 0,
    rangeLabel,
    text,
    diff: "",
    imagePin,
  };
};
const imageRecord = (id: string, name: string): ComposerContextRecord => ({
  version: 1,
  contextId: toKindScopedComposerContextId("image", id),
  kind: "image",
  label: name,
  attachmentId: `uploaded-${id}`,
  name,
  mimeType: "image/jpeg",
  sizeBytes: 1,
});

const key = imagePinTargetKey(file);
const copyId = imagePinCopyImageId(key, "a1");
const closeUpsId = imagePinCloseUpsImageId(key, "a1");
const copy = imageRecord(copyId, "render-front (pins).jpg");
const closeUps = imageRecord(closeUpsId, "render-front (pin close-ups).jpg");

const project = (prefix: string, record: ReviewCommentContextRecord, ...images: (typeof copy)[]) =>
  projectComposerContextForProvider({
    text: `${prefix}${formatComposerContextReference(record)}`,
    records: [record, ...images],
  });
const entryLines = (imagePin: LoomImagePin, text = "") =>
  project("", pinRecord(imagePin, text)).split("\n").slice(4, -2);

describe("what the agent reads for a pin", () => {
  it("names the image, the number, both attachments and the note", () => {
    const record = bindImagePinCopies(
      pinRecord({ ...pin, closeUp: true }, "The handle is too thick here."),
      [copyId, closeUpsId],
    );
    const projected = project("The door looks right now. ", record, copy, closeUps);
    expect(projected).toBe(
      `The door looks right now. [Image pin: render-front.png pin 2; ref=review-comment_image-pin-7f3a]

<t3_context version="1">
<context kind="image-pin" id="review-comment_image-pin-7f3a">
image: renders/render-front.png
pin: 2
marked copy: render-front (pins).jpg (attached; a copy of the image with numbered markers drawn on it, the original is unchanged). The tip of marker 2 touches the spot.
close-up: render-front (pin close-ups).jpg (attached). The tile labelled 2 shows the original at full size, centred on the spot.
comment:
  The handle is too thick here.
</context>
</t3_context>`,
    );
    expect(composerContextProviderTextForDisplay(projected)).toBe(
      "The door looks right now. [Image pin: render-front.png pin 2]",
    );
  });

  it("gives the position when the message holds no marked copy, and no line for an empty note", () => {
    const position = "position: 62% from the left, 41% from the top (no marked copy could be made)";
    expect(entryLines(pin)).toEqual(["image: renders/render-front.png", "pin: 2", position]);
    // The id outlives its image where a client resends the chip's record alone.
    const orphaned = bindImagePinCopies(pinRecord(pin, ""), [copyId]);
    expect(project("", orphaned)).toContain(position);
  });

  it.each<[LoomImagePinTarget, string]>([
    [{ _tag: "media-file", threadId, path: "/tmp/a.png" }, "/tmp/a.png"],
    [
      { _tag: "tool-output-image", threadId, itemId: TurnItemId.make("item-9"), index: 0 },
      "render-front.png (image 1 in a tool's output, item item-9)",
    ],
    [
      { _tag: "attachment", attachmentId: "att-1" },
      "render-front.png (attached to an earlier message)",
    ],
    [{ _tag: "message-image", imageId: "img-1" }, "render-front.png (attached to this message)"],
    [{ _tag: "url", url: "https://acme.test/a.png" }, "https://acme.test/a.png"],
  ])("says where a $_tag image is", (target, image) => {
    expect(entryLines({ ...pin, target })[0]).toBe(`image: ${image}`);
  });
});

describe("the ids and names of a pinned image's copies", () => {
  it("keys an image by its target, whatever order the fields come in", () => {
    const reordered = {
      path: "renders/render-front.png",
      threadId,
      _tag: "workspace-file",
    } as const;
    expect(imagePinTargetKey(reordered)).toBe(key);
    expect(imagePinTargetKey({ ...file, path: "renders/render-side.png" })).not.toBe(key);
  });

  it("keys a file by where it is, not by how its path was written or opened", () => {
    const fileKey = (path: string, hostOnly?: true) =>
      imagePinTargetKey({ _tag: "media-file", threadId, path, ...(hostOnly ? { hostOnly } : {}) });
    const written = fileKey("/repo/renders/a.png");
    expect(fileKey("/repo/renders/a.png", true)).toBe(written);
    expect(fileKey("/repo/./renders//a.png", true)).toBe(written);
    expect(fileKey("/repo/docs/../renders/a.png", true)).toBe(written);
    expect(fileKey("C:\\repo\\.\\renders\\a.png", true)).toBe(fileKey("c:/repo/renders/a.png"));
    for (const other of ["/repo/a.png", "/repo/renders/A.png", "repo/renders/a.png"]) {
      expect(fileKey(other)).not.toBe(written);
    }
  });

  it("gives a pin only its own image's copies, and close-ups only when it has a tile", () => {
    const other = imagePinTargetKey({ ...file, path: "renders/render-side.png" });
    const images = [imagePinCopyImageId(other, "a1"), "img-1", copyId, closeUpsId];
    const plain = bindImagePinCopies(pinRecord(pin, ""), images);
    expect(plain.imagePin).toEqual({ ...pin, markedImageContextId: copy.contextId });
    const zoomed = bindImagePinCopies(pinRecord({ ...pin, closeUp: true }, ""), images);
    expect(zoomed.imagePin?.closeUpsImageContextId).toBe(closeUps.contextId);
    expect(images.filter(isImagePinCopyImageId)).toEqual([images[0], copyId, closeUpsId]);
  });

  it("names the files after the image, within the attachment name limit", () => {
    expect(imagePinCopyFileName("render.front.png")).toBe("render.front (pins).jpg");
    expect(imagePinCloseUpsFileName("render")).toBe("render (pin close-ups).jpg");
    expect(imagePinCopyFileName("a".repeat(255))).toHaveLength(255);
  });

  it("numbers after the highest pin, leaving a removed pin's gap", () => {
    expect(nextImagePinNumber([])).toBe(1);
    expect(nextImagePinNumber([{ number: 4 }, { number: 1 }])).toBe(5);
  });
});
