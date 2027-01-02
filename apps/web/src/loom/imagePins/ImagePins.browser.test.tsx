import { RegistryContext } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { collectComposerContextReferences } from "@t3tools/shared/composerContextReferences";
import { describe, expect, it, vi } from "vite-plus/test";
import { cdp, page, userEvent } from "vite-plus/test/browser";

import appIconUrl from "../../../../../assets/prod/t3-black-web-apple-touch-180.png";
import "~/index.css";
import { act, render } from "../../../test/render";
import type { ChatComposerHandle } from "../../components/chat/ChatComposer";
import {
  ExpandedImageDialogHost,
  openExpandedImagePreview,
} from "../../components/chat/ExpandedImageDialog";
import {
  buildExpandedImagePreview,
  type ExpandedImageItem,
  type ExpandedImagePreview,
} from "../../components/chat/ExpandedImagePreview";
import {
  ComposerContextActionsContext,
  ComposerContextRecordsContext,
  ComposerContextReferenceChip,
  composerContextRecordsFromDraft,
} from "../../components/composerContextPresentation";
import {
  addPreparingComposerImages,
  cancelPreparingComposerImages,
  holdComposerSend,
} from "../../components/chat/preparingComposerImages";
import { toastManager } from "../../components/ui/toast";
import { composerTargetKey, useComposerDraftStore } from "../../composerDraftStore";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { requestImagePinFocus } from "./imagePinFocus";
import type { ImagePinHost } from "./imagePinHost";
import { agentImage, commentBox, imageRegion, pinMarker } from "./imagePins.fixtures";

const THREAD_KEY = "environment:pins:thread:pins";
const threadRef = scopeThreadRef(
  EnvironmentId.make("environment:pins"),
  ThreadId.make("thread:pins"),
);
const host: ImagePinHost = {
  draftTarget: threadRef,
  environmentId: threadRef.environmentId,
  projectId: undefined,
  composerRef: { current: null },
  canSend: true,
};

const store = () => useComposerDraftStore.getState();
const draft = () => store().getComposerDraft(threadRef);
const pins = () =>
  (draft()?.reviewComments ?? []).filter((comment) => comment.kind === "image-pin");
const chipLabels = () =>
  collectComposerContextReferences(draft()?.prompt ?? "").map((chip) => chip.label);

const showImages = (images: ExpandedImageItem[]) =>
  act(() => openExpandedImagePreview(THREAD_KEY, { images, index: 0 }));

/** The draft's review-comment chips, as the composer renders them. */
function ComposerChips() {
  const current = useComposerDraftStore((state) => state.getComposerDraft(threadRef));
  const images = current?.images ?? [];
  const records = composerContextRecordsFromDraft({
    terminalContexts: [],
    reviewComments: current?.reviewComments ?? [],
    images,
  });
  const none = () => {};
  const expandPreview = (preview: ExpandedImagePreview | null) => {
    if (preview) openExpandedImagePreview(THREAD_KEY, preview);
  };
  return (
    <ComposerContextActionsContext
      value={{
        environmentId: threadRef.environmentId,
        expandImage: (id) => expandPreview(buildExpandedImagePreview(images, id)),
        expandPreview,
        expandVideo: none,
        openFile: none,
        openMention: none,
        openPullRequest: none,
      }}
    >
      <ComposerContextRecordsContext value={records}>
        {collectComposerContextReferences(current?.prompt ?? "")
          .filter((chip) => chip.kind === "review-comment")
          .map((chip) => (
            <ComposerContextReferenceChip key={chip.contextId} {...chip} />
          ))}
      </ComposerContextRecordsContext>
    </ComposerContextActionsContext>
  );
}

async function openImages(images: ExpandedImageItem[], pinHost: ImagePinHost | null = host) {
  await page.viewport(1200, 800);
  await using stack = new AsyncDisposableStack();
  stack.defer(() => store().clearComposerContent(threadRef));
  const screen = stack.use(
    await render(
      <RegistryContext value={appAtomRegistry}>
        <ExpandedImageDialogHost threadKey={THREAD_KEY} pinHost={pinHost ?? undefined} />
        <ComposerChips />
      </RegistryContext>,
      // The dialog renders no links and reads no route.
      { router: false },
    ),
  );
  await showImages(images);
  await expect.element(imageRegion(images[0]!.name)).toBeVisible();
  const owned = stack.move();
  return { screen, [Symbol.asyncDispose]: () => owned.disposeAsync() };
}

const press = (name: string, x: number, y: number) =>
  userEvent.click(imageRegion(name), { position: { x, y } });
async function writeNote(note: string) {
  await expect.element(commentBox()).toHaveFocus();
  await userEvent.keyboard(note);
}
async function savePin(name: string, x: number, y: number, note: string) {
  await press(name, x, y);
  await writeNote(`${note}{Enter}`);
  await expect.element(commentBox()).not.toBeInTheDocument();
}
const zoomShown = (percent: number) =>
  expect.element(page.getByText(`${percent}% zoom`)).toBeInTheDocument();

async function drag(name: string, from: [number, number], to: [number, number]) {
  const box = imageRegion(name).element().getBoundingClientRect();
  const frame = window.frameElement?.getBoundingClientRect() ?? { left: 0, top: 0 };
  const mouse = (type: string, [x, y]: [number, number], buttons: number) =>
    cdp().send("Input.dispatchMouseEvent", {
      type: type as "mousePressed",
      x: frame.left + box.left + x,
      y: frame.top + box.top + y,
      button: "left",
      buttons,
      clickCount: 1,
    });
  await mouse("mousePressed", from, 1);
  await mouse("mouseMoved", to, 1);
  await mouse("mouseReleased", to, 0);
}

describe("the pop-up inside the modal view", () => {
  it("takes focus, and Escape closes it before the view", async () => {
    await using _view = await openImages([agentImage("front.png")]);
    await userEvent.click(imageRegion("front.png"), { position: { x: 100, y: 120 } });
    await expect.element(pinMarker(1)).toBeVisible();
    await expect.element(commentBox()).toHaveFocus();
    await expect.element(commentBox()).toHaveAttribute("placeholder", "Add an optional comment...");
    for (const name of [/^Cancel/, /^Save/, /^Send/]) {
      await expect.element(page.getByRole("button", { name })).toBeVisible();
    }

    await userEvent.keyboard("{Escape}");
    await expect.element(commentBox()).not.toBeInTheDocument();
    await expect.element(pinMarker(1)).not.toBeInTheDocument();
    await expect.element(imageRegion("front.png")).toBeVisible();
    expect(pins()).toEqual([]);

    await userEvent.keyboard("{Escape}");
    await expect.element(imageRegion("front.png")).not.toBeInTheDocument();
  });

  it("an Escape pressed outside the pop-up closes only the pop-up", async () => {
    await using _view = await openImages([agentImage("front.png")]);
    await press("front.png", 100, 120);
    await expect.element(commentBox()).toHaveFocus();
    // Focus going back where it came from leaves the pop-up open.
    imageRegion("front.png").element().focus();
    await expect.element(commentBox()).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(commentBox()).not.toBeInTheDocument();
    await expect.element(imageRegion("front.png")).toBeVisible();
  });

  it.each(["the empty area", "the backdrop"])(
    "a press on %s keeps the note and leaves the view open",
    async (place) => {
      await using _view = await openImages([agentImage("front.png")]);
      await userEvent.click(imageRegion("front.png"), { position: { x: 100, y: 120 } });
      await expect.element(commentBox()).toHaveFocus();
      await userEvent.keyboard("Too thick");
      const selector =
        place === "the backdrop"
          ? '[data-slot="dialog-viewport"]'
          : '[data-slot="media-dialog-popup"]';
      const outside = () => page.elementLocator(document.querySelector(selector)!);
      await userEvent.click(outside(), { position: { x: 4, y: 4 } });
      await expect.element(commentBox()).not.toBeInTheDocument();
      await expect.element(imageRegion("front.png")).toBeVisible();
      expect(pins()).toMatchObject([{ number: 1, text: "Too thick" }]);

      await userEvent.click(outside(), { position: { x: 4, y: 4 } });
      await expect.element(imageRegion("front.png")).not.toBeInTheDocument();
    },
  );
});

describe("saving pins", () => {
  it("collects seven notes over two images without closing the view", async () => {
    const images = [agentImage("front.png"), agentImage("side.png")];
    await using _view = await openImages(images);
    await savePin("front.png", 40, 60, "one");
    // A press elsewhere on the image keeps the open note and starts the next pin.
    await press("front.png", 40, 220);
    await writeNote("two");
    await press("front.png", 160, 60);
    await writeNote("three{Enter}");
    await savePin("front.png", 220, 60, "four");
    await savePin("front.png", 280, 60, "");

    // Focus is still in the view, so an arrow key steps the gallery.
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(imageRegion("side.png")).toBeVisible();
    await expect.element(pinMarker(1)).not.toBeInTheDocument();
    await savePin("side.png", 40, 60, "six");
    await savePin("side.png", 100, 60, "seven");

    expect(chipLabels()).toEqual([
      "front.png pin 1",
      "front.png pin 2",
      "front.png pin 3",
      "front.png pin 4",
      "front.png pin 5",
      "side.png pin 1",
      "side.png pin 2",
    ]);
    expect(pins().map((pin) => pin.text)).toEqual([
      "one",
      "two",
      "three",
      "four",
      "",
      "six",
      "seven",
    ]);

    await userEvent.click(page.getByRole("button", { name: "Close image preview" }));
    await expect.element(imageRegion("side.png")).not.toBeInTheDocument();
    await showImages(images);
    for (const number of [1, 2, 3, 4, 5]) await expect.element(pinMarker(number)).toBeVisible();
  });

  it("names each chip's image when the agent gave neither image alt text", async () => {
    const unnamed = (name: string) => ({ ...agentImage(name), name: "image" });
    await using _view = await openImages([unnamed("front.png"), unnamed("side.png")]);
    await savePin("image", 40, 60, "one");
    await userEvent.keyboard("{ArrowRight}");
    await expect.element(pinMarker(1)).not.toBeInTheDocument();
    await savePin("image", 40, 60, "two");
    expect(chipLabels()).toEqual(["front.png pin 1", "side.png pin 1"]);
  });

  it("edits a note under the same pin, asks before discarding, and leaves a gap when one goes", async () => {
    await using _view = await openImages([agentImage("front.png")]);
    for (const x of [40, 100, 160]) await savePin("front.png", x, 60, `at ${x}`);
    const ids = pins().map((pin) => pin.id);

    await userEvent.click(pinMarker(2));
    await writeNote(" edited{Enter}");
    await expect.element(pinMarker(2)).toHaveAccessibleName("Pin 2: at 100 edited");
    expect(
      pins()
        .map((pin) => pin.id)
        .toSorted(),
    ).toEqual(ids.toSorted());
    expect(chipLabels()).toEqual(["front.png pin 1", "front.png pin 2", "front.png pin 3"]);

    await userEvent.click(pinMarker(2));
    await writeNote(" again{Escape}");
    await expect.element(page.getByText("Discard your comment?")).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Discard" }));
    await expect.element(pinMarker(2)).toHaveAccessibleName("Pin 2: at 100 edited");

    await userEvent.click(pinMarker(2));
    await userEvent.click(page.getByRole("button", { name: "Remove pin" }));
    await expect.element(pinMarker(2)).not.toBeInTheDocument();
    expect(chipLabels()).toEqual(["front.png pin 1", "front.png pin 3"]);
    await savePin("front.png", 220, 60, "next");
    await expect.element(pinMarker(4)).toBeVisible();

    // What the composer does when a chip is deleted.
    await act(() => store().removeReviewComment(threadRef, ids[0]!));
    await expect.element(pinMarker(1)).not.toBeInTheDocument();
  });

  it("keeps a typed note when an arrow key or navigation takes the image away", async () => {
    await using view = await openImages([agentImage("front.png"), agentImage("side.png")]);
    await press("front.png", 40, 60);
    await writeNote("kept");
    await userEvent.click(page.getByRole("button", { name: "Next media" }));
    await expect.element(imageRegion("side.png")).toBeVisible();
    expect(pins()).toMatchObject([{ imageName: "front.png", text: "kept" }]);

    await press("side.png", 40, 60);
    await writeNote("also kept");
    await view.screen.unmount();
    expect(pins()).toMatchObject([{ text: "kept" }, { imageName: "side.png", text: "also kept" }]);
  });

  it("opens the pop-up of the pin a chip asked for, once", async () => {
    const images = [agentImage("front.png")];
    await using _view = await openImages(images);
    await savePin("front.png", 40, 60, "first");
    await userEvent.keyboard("{Escape}");
    await expect.element(imageRegion("front.png")).not.toBeInTheDocument();

    requestImagePinFocus(pins()[0]!.id);
    await showImages(images);
    await expect.element(commentBox()).toHaveValue("first");
    await expect.element(commentBox()).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.element(commentBox()).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await expect.element(imageRegion("front.png")).not.toBeInTheDocument();

    await showImages(images);
    await expect.element(pinMarker(1)).toBeVisible();
    expect(commentBox().query()).toBeNull();
  });

  it("a composer chip reopens its image at its pin", async () => {
    const src = new URL(appIconUrl, location.href).href;
    await using _view = await openImages([{ src, name: "icon.png", originalUrl: src }]);
    await savePin("icon.png", 40, 60, "first");
    await savePin("icon.png", 120, 60, "second");
    await userEvent.keyboard("{Escape}");
    await expect.element(imageRegion("icon.png")).not.toBeInTheDocument();

    await userEvent.click(page.getByRole("button", { name: "Image pin, icon.png pin 2" }));
    await expect.element(commentBox()).toHaveValue("second");
    await expect.element(pinMarker(1)).toBeVisible();
  });

  it("says the note is waiting when Send finds no composer to send it", async () => {
    await using _view = await openImages([agentImage("front.png")]);
    using toast = vi.spyOn(toastManager, "add");
    await press("front.png", 40, 60);
    await writeNote("unsent");
    await userEvent.click(page.getByRole("button", { name: /^Send/ }));
    await vi.waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Not sent yet" })),
    );
    expect(pins()).toMatchObject([{ text: "unsent" }]);
  });
});

describe("a pin changed while an earlier send is held", () => {
  const draftKey = composerTargetKey(threadRef);
  const stopped = expect.objectContaining({
    title: "Not sent yet",
    description: expect.stringContaining("Your last message"),
  });
  /** A send waiting on its marked-up copy, as `stageImagePinCopies` leaves it. */
  function holdSend() {
    addPreparingComposerImages(draftKey, [
      { id: "copy", name: "copy", file: new File([], "copy"), hidden: true },
    ]);
    const held = holdComposerSend(threadRef);
    return { held, [Symbol.dispose]: () => cancelPreparingComposerImages(draftKey) };
  }

  it("says the earlier message is waiting, once, and nothing when no send was held", async () => {
    await using _view = await openImages([agentImage("front.png")]);
    using toast = vi.spyOn(toastManager, "add");
    await savePin("front.png", 40, 60, "first");
    expect(toast).not.toHaveBeenCalled();
    using send = holdSend();
    await savePin("front.png", 100, 60, "second");
    await expect(send.held).resolves.toEqual({ status: "cancelled" });
    expect(toast.mock.calls).toEqual([[stopped]]);
    await savePin("front.png", 160, 60, "third");
    expect(toast).toHaveBeenCalledOnce();
  });

  it("says so for a removed pin only while the message still has something in it", async () => {
    await using _view = await openImages([agentImage("front.png")]);
    using toast = vi.spyOn(toastManager, "add");
    const removePin = async (number: number) => {
      await userEvent.click(pinMarker(number));
      await userEvent.click(page.getByRole("button", { name: "Remove pin" }));
      await expect.element(pinMarker(number)).not.toBeInTheDocument();
    };
    await savePin("front.png", 40, 60, "first");
    await savePin("front.png", 100, 60, "second");
    using _send = holdSend();
    await removePin(2);
    expect(toast.mock.calls).toEqual([[stopped]]);
    using repeated = holdSend();
    await removePin(1);
    await expect(repeated.held).resolves.toEqual({ status: "cancelled" });
    expect(toast).toHaveBeenCalledOnce();
  });

  it.each([true, false])("a Send that goes (%s) takes the earlier message along", async (goes) => {
    const composer = {
      getSendContext: () => ({ prompt: draft()!.prompt, reviewComments: pins() }),
      submitDraft: () => goes,
    } as unknown as ChatComposerHandle;
    await using _view = await openImages([agentImage("front.png")], {
      ...host,
      composerRef: { current: composer },
    });
    using toast = vi.spyOn(toastManager, "add");
    await savePin("front.png", 40, 60, "first");
    using send = holdSend();
    await press("front.png", 100, 60);
    await writeNote("second");
    await userEvent.click(page.getByRole("button", { name: /^Send/ }));
    await expect(send.held).resolves.toEqual({ status: "cancelled" });
    await expect.element(commentBox()).not.toBeInTheDocument();
    expect(toast.mock.calls).toEqual(goes ? [] : [[stopped]]);
  });
});

describe("gestures", () => {
  it("zooms on a double-click, before or after the pop-up opened, and drops no pin", async () => {
    await using _view = await openImages([agentImage("front.png")]);
    await userEvent.dblClick(imageRegion("front.png"), { position: { x: 100, y: 120 } });
    await zoomShown(200);
    await expect.element(pinMarker(1)).not.toBeInTheDocument();
    await userEvent.keyboard("0");
    await zoomShown(100);

    await press("front.png", 100, 120);
    await expect.element(commentBox()).toHaveFocus();
    await userEvent.dblClick(imageRegion("front.png"), { position: { x: 100, y: 120 } });
    await zoomShown(200);
    await expect.element(pinMarker(1)).not.toBeInTheDocument();
    expect(commentBox().query()).toBeNull();
    expect(pins()).toEqual([]);
  });

  it("pans on a drag and still zooms by keys and Ctrl+scroll", async () => {
    await using _view = await openImages([agentImage("front.png")]);
    const region = imageRegion("front.png").element();
    await drag("front.png", [100, 120], [160, 120]);
    await act(() => {
      region.dispatchEvent(
        new WheelEvent("wheel", { ctrlKey: true, deltaY: -300, cancelable: true }),
      );
    });
    await zoomShown(800);
    region.scrollLeft = 200;
    await drag("front.png", [200, 120], [140, 120]);
    expect(region.scrollLeft).toBe(260);
    expect(pinMarker(1).query()).toBeNull();
    region.focus();
    await userEvent.keyboard("0");
    await zoomShown(100);
    await userEvent.keyboard("+");
    await zoomShown(150);
    expect(pins()).toEqual([]);
  });

  it("keeps a pin dropped while zoomed in on its spot at fit", async () => {
    await using _view = await openImages([agentImage("front.png")]);
    const region = imageRegion("front.png").element();
    region.focus();
    for (const percent of [150, 225, 338]) {
      await userEvent.keyboard("+");
      await zoomShown(percent);
    }
    const image = region.querySelector("img")!;
    region.scrollLeft = 100;
    region.scrollTop = 100;
    const box = region.getBoundingClientRect();
    const before = image.getBoundingClientRect();
    await savePin("front.png", 350, 400, "detail");
    const [pin] = pins();
    expect(pin!.x).toBeCloseTo((box.left + 350 - before.left) / before.width, 2);
    expect(pin!.y).toBeCloseTo((box.top + 400 - before.top) / before.height, 2);
    expect(pin!.closeUp).toBe(true);

    await userEvent.keyboard("0");
    await zoomShown(100);
    const fitted = image.getBoundingClientRect();
    const head = pinMarker(1).element().getBoundingClientRect();
    expect(head.left + head.width / 2).toBeCloseTo(fitted.left + pin!.x * fitted.width, 0);
    // The head sits above the tip.
    expect(head.bottom).toBeLessThan(fitted.top + pin!.y * fitted.height);
    expect(head.bottom).toBeGreaterThan(fitted.top + pin!.y * fitted.height - head.height);
  });

  it.each([
    ["without a host", agentImage, null],
    ["on an image with no identity", (name: string) => ({ src: agentImage(name).src, name }), host],
    [
      "on the marked-up copy a sent chip opened",
      (name: string) => ({ ...agentImage(name), pinRing: { number: 3, x: 0.2, y: 0.3 } }),
      host,
    ],
  ] as const)("a click zooms %s", async (_case, image, pinHost) => {
    await using stack = new AsyncDisposableStack();
    stack.use(await openImages([image("front.png")], pinHost));
    await press("front.png", 100, 120);
    await zoomShown(200);
    expect(pinMarker(1).query()).toBeNull();
  });
});

it("keeps your attachment's pins through a drawing, which replaces its bytes", async () => {
  const src = agentImage("shot.png").src!;
  const file = new File([await (await fetch(src)).blob()], "shot.png", { type: "image/png" });
  const image = {
    type: "image" as const,
    id: "own-image",
    name: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
    previewUrl: src,
    file,
  };
  using _draft = { [Symbol.dispose]: () => store().clearComposerContent(threadRef) };
  store().addImages(threadRef, [image]);
  const save = vi.fn(async (_id: string, saved: File) => ({ src, file: saved }));
  await using _view = await openImages(
    buildExpandedImagePreview([image], image.id, undefined, save)!.images,
  );
  await savePin("shot.png", 100, 120, "mine");
  expect(pins()).toMatchObject([{ target: { _tag: "message-image", imageId: image.id } }]);

  await userEvent.click(page.getByRole("button", { name: "Draw on image" }));
  await expect.element(page.getByRole("img", { name: "Draw on shot.png" })).toBeVisible();
  await expect.element(pinMarker(1)).not.toBeInTheDocument();
  await drag("shot.png", [50, 50], [150, 90]);
  await userEvent.click(page.getByRole("button", { name: "Done" }));
  await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
  await expect.element(pinMarker(1)).toBeVisible();
  expect(pins()).toHaveLength(1);

  await userEvent.keyboard("{Escape}");
  await expect.element(imageRegion("shot.png")).not.toBeInTheDocument();
  await userEvent.click(page.getByRole("button", { name: "Image pin, shot.png pin 1" }));
  await expect.element(commentBox()).toHaveValue("mine");
  await userEvent.keyboard("{Escape}");
  await expect.element(commentBox()).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  // With the image gone from the draft, the chip still shows the note.
  await act(() => store().removeImage(threadRef, image.id));
  await userEvent.click(
    page.getByRole("button", { name: "Image pin, shot.png pin 1. Show details" }),
  );
  await expect.element(page.getByRole("dialog").getByText("mine")).toBeVisible();
});

it("does no image work and makes no request for an image that is never commented on", async () => {
  const image = agentImage("front.png");
  using request = vi.spyOn(window, "fetch");
  using bitmap = vi.spyOn(window, "createImageBitmap");
  using canvas = vi.spyOn(HTMLCanvasElement.prototype, "getContext");
  await using _view = await openImages([image]);
  await zoomShown(100);
  await userEvent.keyboard("{Escape}");
  await expect.element(imageRegion("front.png")).not.toBeInTheDocument();
  for (const spy of [request, bitmap, canvas]) expect(spy).not.toHaveBeenCalled();
});
