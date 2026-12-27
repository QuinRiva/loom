import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, type LoomImagePinTarget, ThreadId } from "@t3tools/contracts";
import { isImagePinCopyImageId } from "@t3tools/shared/imagePins.loom";
import { expect, it, vi } from "vite-plus/test";

import { act } from "../../../test/render";
import { snapshotComposerSend } from "../../components/ChatView.logic";
import { restoreComposerDraft } from "../../components/chat/chatViewSend";
import {
  cancelHeldComposerSend,
  countPreparingComposerImages,
  holdComposerSend,
} from "../../components/chat/preparingComposerImages";
import { toastManager } from "../../components/ui/toast";
import { composerTargetKey, useComposerDraftStore } from "../../composerDraftStore";
import { buildMessageContext } from "../../lib/composerContextRecords";
import { makeImagePinCopy } from "./copy/makeImagePinCopy";
import { createImagePin, removeImagePin, saveImagePin } from "./imagePinDraft";
import { keepImagePinPicture } from "./imagePinPictures";
import { stageImagePinCopies } from "./stageImagePinCopies";

vi.mock(import("./copy/makeImagePinCopy"), { spy: true });

const environmentId = EnvironmentId.make("environment:copies");
const threadRef = scopeThreadRef(environmentId, ThreadId.make("thread:copies"));
const draftKey = composerTargetKey(threadRef);
const front: LoomImagePinTarget = { _tag: "url", url: "https://example.com/v1/front.png" };
const otherFront: LoomImagePinTarget = { _tag: "url", url: "https://example.com/v2/front.png" };
const BLUE = "#2020ff";
const GREEN = "#20ff20";

const store = () => useComposerDraftStore.getState();
const draft = () => store().getComposerDraft(threadRef);
const copies = () => (draft()?.images ?? []).filter((image) => isImagePinCopyImageId(image.id));

function setup() {
  vi.mocked(makeImagePinCopy).mockClear();
  return {
    [Symbol.dispose]: () => {
      cancelHeldComposerSend(draftKey);
      store().clearComposerContent(threadRef);
    },
  };
}

function picture(colour: string, width = 800, height = 480) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = colour;
  context.fillRect(0, 0, width, height);
  return canvas;
}
const pictureBlob = (colour: string) =>
  new Promise<Blob>((resolve) => picture(colour).toBlob((blob) => resolve(blob!)));
async function onScreen(colour: string) {
  const image = new Image();
  image.src = picture(colour).toDataURL("image/png");
  await image.decode();
  return image;
}

function pin(
  target: LoomImagePinTarget,
  x: number,
  y: number,
  options?: { imageName?: string; closeUp?: true },
) {
  const created = createImagePin(threadRef, { target, imageName: "front.png", x, y, ...options });
  saveImagePin(threadRef, created, `at ${x}`);
  return created;
}

/** What `onSend` does up to the point where it reads the draft back. */
function pressSend() {
  stageImagePinCopies({ draftTarget: threadRef, environmentId, direct: false });
  return holdComposerSend(threadRef);
}
async function send() {
  await expect(pressSend()).resolves.toEqual({ status: "ready" });
  return draft()!;
}

async function colourAt(file: Blob, x: number, y: number) {
  const bitmap = await createImageBitmap(file);
  const context = picture("#000", bitmap.width, bitmap.height).getContext("2d")!;
  context.drawImage(bitmap, 0, 0);
  const [red, green, blue] = context.getImageData(
    Math.round(x * bitmap.width),
    Math.round(y * bitmap.height),
    1,
    1,
  ).data;
  if (red! > 180 && green! < 90 && blue! < 130) return "pin";
  if (blue! > 180 && red! < 90) return "blue";
  if (green! > 180 && red! < 90) return "green";
  return `${red},${green},${blue}`;
}
/** Beside the digit in the head of a pin at this spot, whose head sits straight above it. */
const headAt = (file: Blob, x: number, y: number) => colourAt(file, x - 7.5 / 800, y - 25.2 / 480);

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((fulfill) => {
    resolve = fulfill;
  });
  return { promise, resolve };
}

/** Lets every drawing started so far finish, and act on its result. */
async function drawingsSettled() {
  await act(async () => {
    await Promise.allSettled(vi.mocked(makeImagePinCopy).mock.results.map(({ value }) => value));
  });
}

it("sends a copy per pinned image under its own name, with close-ups for the pins that need one", async () => {
  using _draft = setup();
  using _fetch = vi
    .spyOn(window, "fetch")
    .mockImplementation(async (url) =>
      String(url).includes("v1")
        ? new Response(await pictureBlob(BLUE))
        : new Response(await pictureBlob(GREEN)),
    );
  pin(front, 0.25, 0.5);
  pin(front, 0.75, 0.5);
  pin(otherFront, 0.5, 0.5);
  pin(otherFront, 0.51, 0.5);
  pin(otherFront, 0.2, 0.8, { closeUp: true });
  pin(otherFront, 0.9, 0.2);

  const sent = await send();
  expect(copies().map((image) => image.name)).toEqual([
    "front (pins).jpg",
    "front 2 (pins).jpg",
    "front 2 (pin close-ups).jpg",
  ]);
  const [first, second] = copies();
  expect(first!.mimeType).toBe("image/jpeg");
  expect(await headAt(first!.file, 0.25, 0.5)).toBe("pin");
  expect(await headAt(first!.file, 0.75, 0.5)).toBe("pin");
  expect(await colourAt(first!.file, 0.25, 0.6)).toBe("blue");
  expect(await colourAt(second!.file, 0.25, 0.6)).toBe("green");

  const records = buildMessageContext({
    ...sent,
    attachments: sent.images.map((attachment) => ({ attachment, attachmentId: attachment.id })),
  })!.records;
  const nameOf = (contextId: string | undefined) => {
    const record = records.find((candidate) => candidate.contextId === contextId);
    return record && "name" in record ? record.name : undefined;
  };
  expect(
    records.flatMap((record) =>
      "imagePin" in record && record.imagePin
        ? [
            [
              nameOf(record.imagePin.markedImageContextId),
              nameOf(record.imagePin.closeUpsImageContextId),
            ],
          ]
        : [],
    ),
  ).toEqual([
    ["front (pins).jpg", undefined],
    ["front (pins).jpg", undefined],
    ["front 2 (pins).jpg", "front 2 (pin close-ups).jpg"],
    ["front 2 (pins).jpg", "front 2 (pin close-ups).jpg"],
    ["front 2 (pins).jpg", "front 2 (pin close-ups).jpg"],
    ["front 2 (pins).jpg", undefined],
  ]);
});

it("draws the copy again, with every pin, when a failed send is repeated", async () => {
  using _draft = setup();
  using _fetch = vi
    .spyOn(window, "fetch")
    .mockImplementation(async () => new Response(await pictureBlob(BLUE)));
  pin(front, 0.25, 0.5);
  const sent = await send();
  const [failedCopy] = copies();
  store().clearComposerContent(threadRef);
  restoreComposerDraft(
    threadRef,
    snapshotComposerSend({ ...sent, sendableTerminalContexts: [], replyTo: null }),
  );
  expect(draft()!.reviewComments).toMatchObject([{ kind: "image-pin", number: 1 }]);
  expect(draft()!.images).toEqual([]);

  pin(front, 0.75, 0.5);
  await send();
  const [copy, ...others] = copies();
  expect(others).toEqual([]);
  expect(copy!.id).not.toBe(failedCopy!.id);
  expect(await headAt(failedCopy!.file, 0.75, 0.5)).toBe("blue");
  expect(await headAt(copy!.file, 0.25, 0.5)).toBe("pin");
  expect(await headAt(copy!.file, 0.75, 0.5)).toBe("pin");
});

it("never joins a drawing whose send was cancelled by a new pin and pressed again", async () => {
  using _draft = setup();
  const [first, second] = [deferred<Response>(), deferred<Response>()];
  using request = vi.spyOn(window, "fetch");
  request.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  pin(front, 0.25, 0.5);
  const cancelled = pressSend();
  await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  pin(front, 0.75, 0.5);
  await expect(cancelled).resolves.toEqual({ status: "cancelled" });

  const held = pressSend();
  await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  // The first drawing finishes while the second send waits, the moment it could slip in.
  first.resolve(new Response(await pictureBlob(GREEN)));
  await act(async () => {
    await vi.mocked(makeImagePinCopy).mock.results[0]!.value;
  });
  expect(copies()).toEqual([]);
  expect(countPreparingComposerImages(draftKey)).toBe(1);

  second.resolve(new Response(await pictureBlob(BLUE)));
  await expect(held).resolves.toEqual({ status: "ready" });
  const [copy, ...others] = copies();
  expect(others).toEqual([]);
  expect(await headAt(copy!.file, 0.25, 0.5)).toBe("pin");
  expect(await headAt(copy!.file, 0.75, 0.5)).toBe("pin");
  expect(await colourAt(copy!.file, 0.5, 0.8)).toBe("blue");
});

it("leaves no copy behind when the held send is cancelled and not repeated", async () => {
  using _draft = setup();
  const response = deferred<Response>();
  using _fetch = vi.spyOn(window, "fetch").mockReturnValue(response.promise);
  pin(front, 0.25, 0.5);
  pin(front, 0.26, 0.5);
  const held = pressSend();
  cancelHeldComposerSend(draftKey);
  await expect(held).resolves.toEqual({ status: "cancelled" });
  response.resolve(new Response(await pictureBlob(BLUE)));
  await vi.waitFor(() => expect(countPreparingComposerImages(draftKey)).toBe(0));
  expect(draft()!.images).toEqual([]);
  expect(draft()!.reviewComments.some((comment) => "closeUp" in comment)).toBe(false);
});

it("drops the copy a stopped send left once the image's last pin goes", async () => {
  using _draft = setup();
  using _fetch = vi
    .spyOn(window, "fetch")
    .mockImplementation(async () => new Response(await pictureBlob(BLUE)));
  const pins = [pin(front, 0.25, 0.5), pin(front, 0.75, 0.5)];
  const other = pin(otherFront, 0.5, 0.5);
  await send();
  expect(copies()).toHaveLength(2);
  removeImagePin(threadRef, pins[0]!.id);
  expect(copies()).toHaveLength(2);
  removeImagePin(threadRef, pins[1]!.id);
  expect(copies().map((image) => image.name)).toEqual(["front 2 (pins).jpg"]);
  removeImagePin(threadRef, other.id);
  expect(draft()?.images ?? []).toEqual([]);
});

it("copies your own attachment as last drawn on, and leaves its file alone", async () => {
  using _draft = setup();
  const file = new File([await pictureBlob(GREEN)], "shot.png", { type: "image/png" });
  store().addImages(threadRef, [
    {
      type: "image",
      id: "own-image",
      name: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      previewUrl: URL.createObjectURL(file),
      file,
    },
  ]);
  const target: LoomImagePinTarget = { _tag: "message-image", imageId: "own-image" };
  keepImagePinPicture(threadRef, target, await onScreen(GREEN));
  pin(target, 0.25, 0.5, { imageName: "shot.png" });
  const drawnOn = new File([await pictureBlob(BLUE)], "shot.png", { type: "image/png" });
  store().replaceImageFile(threadRef, "own-image", drawnOn);

  const sent = await send();
  const [copy] = copies();
  expect(copy!.name).toBe("shot (pins).jpg");
  expect(await headAt(copy!.file, 0.25, 0.5)).toBe("pin");
  expect(await colourAt(copy!.file, 0.5, 0.8)).toBe("blue");
  expect(sent.images[0]!.file).toBe(drawnOn);
});

it("copies the picture that was on screen at the latest save, without reading the file", async () => {
  using _draft = setup();
  using request = vi.spyOn(window, "fetch");
  keepImagePinPicture(threadRef, front, await onScreen(GREEN));
  pin(front, 0.25, 0.5);
  keepImagePinPicture(threadRef, front, await onScreen(BLUE));
  pin(front, 0.75, 0.5);
  await send();
  const [copy] = copies();
  expect(await headAt(copy!.file, 0.25, 0.5)).toBe("pin");
  expect(await colourAt(copy!.file, 0.5, 0.8)).toBe("blue");
  expect(request).not.toHaveBeenCalled();
});

it("sends the notes without a copy, and says so, when the image cannot be read", async () => {
  using _draft = setup();
  using _fetch = vi
    .spyOn(window, "fetch")
    .mockImplementation(async () => new Response("not an image"));
  using toast = vi.spyOn(toastManager, "add");
  pin(front, 0.25, 0.5);
  const sent = await send();
  expect(sent.images).toEqual([]);
  expect(sent.reviewComments).toHaveLength(1);
  await vi.waitFor(() =>
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't mark up front.png" }),
    ),
  );
  await drawingsSettled();
});
