import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ThreadId, TurnItemId } from "@t3tools/contracts/baseSchemas";
import type { LoomImagePinTarget } from "@t3tools/contracts/composerContext.loom";
import { imagePinCopyFileName } from "@t3tools/shared/imagePins.loom";
import { expect, it } from "vite-plus/test";

import { useComposerDraftStore } from "../../composerDraftStore";
import { reviewCommentContextLabel } from "../../lib/composerContextRecords";
import { createImagePin, numberArrivingPin, saveImagePin } from "./imagePinDraft";

const threadId = ThreadId.make("thread:agent");
const threadRef = scopeThreadRef(EnvironmentId.make("environment:agent"), threadId);
const output = (call: string, index = 0): LoomImagePinTarget => ({
  _tag: "tool-output-image",
  threadId,
  itemId: TurnItemId.make(`turn-item:${call}`),
  index,
});

it("numbers the second and later tool-output images pinned in one draft", () => {
  using _draft = {
    [Symbol.dispose]: () => useComposerDraftStore.getState().clearComposerContent(threadRef),
  };
  const pin = (target: LoomImagePinTarget, imageName = "Tool output image") => {
    const created = createImagePin(threadRef, { target, imageName, x: 0.5, y: 0.5 });
    saveImagePin(threadRef, created, "Too thick");
    return created;
  };
  const first = pin(output("one"));
  const pins = [
    first,
    pin(output("two")),
    pin(output("two", 1)),
    pin(output("one")),
    // Reopened from its chip, the image already carries its numbered name.
    pin(output("two"), "Tool output image 2"),
  ];
  expect(pins.map((created) => reviewCommentContextLabel(created))).toEqual([
    "Tool output image pin 1",
    "Tool output image 2 pin 1",
    "Tool output image 3 pin 1",
    "Tool output image pin 2",
    "Tool output image 2 pin 2",
  ]);
  expect(pins.slice(0, 3).map(({ imageName }) => imagePinCopyFileName(imageName))).toEqual([
    "Tool output image (pins).jpg",
    "Tool output image 2 (pins).jpg",
    "Tool output image 3 (pins).jpg",
  ]);

  const arriving = { ...first, id: "from-a-message", target: output("three") };
  const held = useComposerDraftStore.getState().getComposerDraft(threadRef)!.reviewComments;
  expect(reviewCommentContextLabel(numberArrivingPin(arriving, held))).toBe(
    "Tool output image 4 pin 1",
  );
});
