import { useGT } from "gt-react";
import { lazy, type ReactNode, Suspense, useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useShallow } from "zustand/react/shallow";

import type { AssistantCitationCommentEditorHandle } from "../../components/chat/AssistantCitationCommentEditor";
import { resolveAssistantCitationCommentDismissal } from "../../components/chat/assistantCitationCommentDismissal";
import type { ExpandedImageItem } from "../../components/chat/ExpandedImagePreview";
import type { ZoomableImagePins } from "../../components/chat/ZoomableImage";
import { toastManager } from "../../components/ui/toast";
import { useComposerDraftStore } from "../../composerDraftStore";
import type { ImagePinReviewCommentContext } from "../../reviewCommentContext";
import {
  createImagePin,
  removeImagePin,
  saveImagePin,
  selectImagePins,
  sendImagePin,
} from "./imagePinDraft";
import { clearImagePinFocus, readImagePinFocus } from "./imagePinFocus";
import type { ImagePinHost } from "./imagePinHost";
import { ImagePinLayer } from "./ImagePinLayer";
import { keepImagePinPicture } from "./imagePinPictures";
import { imagePinName, imagePinTarget } from "./imagePinTarget";
import { IMAGE_PIN_POPUP_DELAY_MS, imageFraction } from "./pinGeometry";

// Most images are never commented on, so opening one does not load this.
const loadPopup = () => import("./ImagePinPopup");
const LazyImagePinPopup = lazy(() =>
  loadPopup().then((module) => ({ default: module.ImagePinPopup })),
);

interface OpenPin {
  readonly pin: ImagePinReviewCommentContext;
  /** False for a pin that has been dropped but is not in the draft. */
  readonly saved: boolean;
  /** False while a second click could still make the first one a double-click. */
  readonly popup: boolean;
}

interface ExpandedImagePins {
  /** Undefined where a click zooms, as it does without a host. */
  readonly zoomable: ZoomableImagePins | undefined;
  readonly popup: ReactNode;
  /** While true, an Escape or a press outside belongs to the pop-up, not the view. */
  readonly popupOpen: boolean;
  /** For an Escape pressed outside the pop-up, which the dialog sees first. */
  readonly escapePopup: () => void;
  /**
   * Keeps a typed note and drops an untouched pin before the image goes away. False when the note
   * cannot be settled now; `retry` runs if it is only waiting for dictation to land.
   */
  readonly settle: (retry: () => void) => boolean;
}

/** Pins on the image the full-screen view shows, held in the host's composer draft. */
export function useExpandedImagePins(
  host: ImagePinHost | undefined,
  item: ExpandedImageItem | undefined,
): ExpandedImagePins {
  const gt = useGT();
  const target = host && item ? imagePinTarget(item) : null;
  const pins = useComposerDraftStore(
    useShallow((state) =>
      host && target ? selectImagePins(state.getComposerDraft(host.draftTarget), target) : null,
    ),
  );
  const [open, setOpen] = useState<OpenPin | null>(() => {
    const requested = readImagePinFocus();
    const pin = requested === null ? undefined : pins?.find(({ id }) => id === requested);
    return pin ? { pin, saved: true, popup: false } : null;
  });
  const [marker, setMarker] = useState<HTMLElement | null>(null);
  const editorRef = useRef<AssistantCitationCommentEditorHandle>(null);
  /** What was typed since the pop-up opened; null when there is nothing to settle. */
  const typedRef = useRef<string | null>(null);

  const close = () => {
    typedRef.current = null;
    setOpen(null);
  };
  const sayNotSent = (description: string) => {
    toastManager.add({ type: "info", title: gt`Not sent yet`, description });
  };
  // The composer's own notice of a stopped send is behind the view.
  const sayStopped = () =>
    sayNotSent(
      gt`Your last message was still being prepared. It is waiting in the composer, with this change.`,
    );
  /** True if an earlier send was still held, which the change stopped. */
  const write = (pin: ImagePinReviewCommentContext, comment: string): boolean => {
    if (!host) return false;
    const image = marker?.closest('[role="region"]')?.querySelector("img");
    if (image) keepImagePinPicture(host.draftTarget, pin.target, image);
    return saveImagePin(host.draftTarget, pin, comment);
  };
  const save = (pin: ImagePinReviewCommentContext, comment: string) => {
    if (write(pin, comment)) sayStopped();
  };
  const settleTyped = (reason: string): boolean => {
    if (!host || !open) return true;
    const dismissal = resolveAssistantCitationCommentDismissal({
      reason,
      draft: typedRef.current,
      savedComment: open.pin.text,
    });
    if (dismissal.kind === "keep-open") return false;
    if (dismissal.kind === "commit") save(open.pin, dismissal.comment);
    close();
    return true;
  };
  const settle = (reason: string, retry?: () => void): boolean => {
    if (!open) return true;
    if (reason === "escape-key") {
      if (editorRef.current?.confirmDiscard()) return false;
      editorRef.current?.cancelDictation();
      return settleTyped(reason);
    }
    // Closing unmounts the editor, which would discard its dictation, so it waits for that to land.
    const dictating = editorRef.current?.finish((comment) => {
      typedRef.current = comment;
      // The retry must find the editor gone, or it would wait for this dictation again.
      if (flushSync(() => settleTyped(reason))) retry?.();
    });
    return !dictating && settleTyped(reason);
  };

  const openPopupSoon = (pinId: string) => {
    setTimeout(() => {
      setOpen((current) => (current?.pin.id === pinId ? { ...current, popup: true } : current));
    }, IMAGE_PIN_POPUP_DELAY_MS);
  };
  // Not at once: the dialog takes focus for its own button as it opens.
  const openRequestedPopup = useEffectEvent(() => {
    if (open) openPopupSoon(open.pin.id);
  });
  const keepTypedNote = useEffectEvent(() => {
    if (typedRef.current !== null) settleTyped("unmount");
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- consumes the one-shot focus request, and keeps a typed note when navigation unmounts the view
  useEffect(() => {
    clearImagePinFocus();
    openRequestedPopup();
    return () => {
      keepTypedNote();
    };
  }, []);

  if (!host || !item || !target || !pins) {
    return {
      zoomable: undefined,
      popup: null,
      popupOpen: false,
      escapePopup: () => {},
      settle: () => true,
    };
  }

  const openPin = (pin: ImagePinReviewCommentContext) => {
    if (pin.id === open?.pin.id || !settle("outside-press", () => openPin(pin))) return;
    setOpen({ pin, saved: true, popup: true });
  };
  const zoomable: ZoomableImagePins = {
    onPress: ({ clientX, clientY, image, zoomed }) => {
      const spot = imageFraction({ clientX, clientY }, image.getBoundingClientRect());
      if (!spot || !settle("outside-press")) return;
      const pin = createImagePin(host.draftTarget, {
        target,
        imageName: imagePinName(item, target),
        ...spot,
        ...(zoomed ? { closeUp: true } : {}),
      });
      setOpen({ pin, saved: false, popup: false });
      void loadPopup();
      openPopupSoon(pin.id);
    },
    onDoublePress: () => {
      if (open && !open.saved && !typedRef.current?.trim()) close();
    },
    layer: (size) => (
      <ImagePinLayer
        pins={open && !open.saved ? [...pins, open.pin] : pins}
        size={size}
        openPinId={open?.pin.id ?? null}
        onOpenMarker={setMarker}
        onOpen={openPin}
      />
    ),
  };
  const send = (pin: ImagePinReviewCommentContext, comment: string) => {
    // The composer must hold the pin before it is asked to send.
    const stopped = flushSync(() => {
      close();
      return write(pin, comment);
    });
    // This send takes the stopped message with it.
    if (sendImagePin(host.composerRef.current, pin.id)) return;
    if (stopped) sayStopped();
    else sayNotSent(gt`The note is waiting in the composer.`);
  };
  const popupOpen = open?.popup === true && marker !== null;
  return {
    zoomable,
    popupOpen,
    escapePopup: () => {
      settle("escape-key");
    },
    settle: (retry) => settle("navigation", retry),
    popup: popupOpen ? (
      <Suspense fallback={null}>
        <LazyImagePinPopup
          key={open.pin.id}
          pin={open.pin}
          host={host}
          marker={marker}
          editorRef={editorRef}
          onDraftChange={(comment) => {
            typedRef.current = comment;
          }}
          onDismiss={(reason) => settle(reason)}
          onSave={(comment) => {
            save(open.pin, comment);
            close();
          }}
          onSend={host.canSend ? (comment) => send(open.pin, comment) : undefined}
          onCancel={close}
          onRemove={
            open.saved
              ? () => {
                  if (removeImagePin(host.draftTarget, open.pin.id)) sayStopped();
                  close();
                }
              : undefined
          }
        />
      </Suspense>
    ) : null,
  };
}
