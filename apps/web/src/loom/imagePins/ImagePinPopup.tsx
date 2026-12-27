import { T, useGT, Var } from "gt-react";
import { Trash2Icon } from "lucide-react";
import { type Ref, use, useRef, useState } from "react";

import {
  AssistantCitationCommentEditor,
  type AssistantCitationCommentEditorHandle,
} from "../../components/chat/AssistantCitationCommentEditor";
import { composerFloatingLayerProps } from "../../components/chat/composerEventScope";
import { ComposerContextActionsContext } from "../../components/composerContextActions";
import { Button } from "../../components/ui/button";
import { Popover, PopoverPopup } from "../../components/ui/popover";
import type { ImagePinReviewCommentContext } from "../../reviewCommentContext";
import type { ImagePinHost } from "./imagePinHost";

/** The cite pop-up's editor, beside a pin's marker. */
export function ImagePinPopup(props: {
  readonly pin: ImagePinReviewCommentContext;
  readonly host: ImagePinHost;
  readonly marker: HTMLElement;
  readonly editorRef: Ref<AssistantCitationCommentEditorHandle>;
  readonly onDraftChange: (comment: string) => void;
  /** False keeps the pop-up open. */
  readonly onDismiss: (reason: string) => boolean;
  readonly onSave: (comment: string) => void;
  readonly onSend: ((comment: string) => void) | undefined;
  readonly onCancel: () => void;
  /** Absent until the pin is saved. */
  readonly onRemove: (() => void) | undefined;
}) {
  const gt = useGT();
  const { pin, host, marker, onSend } = props;
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [voiceSetupOpen, setVoiceSetupOpen] = useState(false);
  const contextActions = {
    ...use(ComposerContextActionsContext),
    environmentId: host.environmentId,
    projectId: host.projectId,
  };
  return (
    <Popover
      open={!voiceSetupOpen}
      onOpenChange={(open, eventDetails) => {
        if (open) return;
        const { target } = eventDetails.event;
        const onMarker = target instanceof marker.ownerDocument.defaultView!.Node;
        if ((onMarker && marker.contains(target)) || !props.onDismiss(eventDetails.reason)) {
          eventDetails.cancel();
        }
      }}
    >
      <PopoverPopup
        // The editor stays mounted while its voice setup dialog replaces the popover.
        keepMounted
        {...composerFloatingLayerProps}
        anchor={marker}
        side="right"
        align="start"
        // Below the marker the pop-up would cover the spot the tip points at.
        sideOffset={({ side }) => (side === "bottom" ? 24 : 8)}
        initialFocus={() => {
          const input = inputRef.current;
          if (input) {
            input.focus({ preventScroll: true });
            input.setSelectionRange(input.value.length, input.value.length);
          }
          return false;
        }}
        // Back to the image, so the arrow keys still step the gallery.
        finalFocus={() => marker.closest<HTMLElement>('[role="region"]') ?? true}
        aria-label={gt`Comment on pin ${{ number: pin.number }}`}
        width="md"
        padding="compact"
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 ps-1 text-xs text-muted-foreground">
          <span>
            <T>
              Pin <Var>{pin.number}</Var>
            </T>
          </span>
          {props.onRemove ? (
            <Button size="xs" variant="ghost-destructive" onClick={props.onRemove}>
              <Trash2Icon aria-hidden="true" />
              <T>Remove pin</T>
            </Button>
          ) : null}
        </div>
        <ComposerContextActionsContext value={contextActions}>
          <AssistantCitationCommentEditor
            citation={{ environmentId: host.environmentId, comment: pin.text }}
            labels={{
              comment: gt`Comment on this spot`,
              description: gt`Enter to save the pin; Command/Ctrl+Enter to save and send; Shift+Enter for a new line.`,
            }}
            inputRef={inputRef}
            editorRef={props.editorRef}
            speechTarget={{ ownerKey: pin.id }}
            onVoiceSetupOpenChange={setVoiceSetupOpen}
            onDraftChange={props.onDraftChange}
            onSubmit={(comment) => {
              props.onSave(comment);
              return true;
            }}
            {...(onSend
              ? {
                  onSubmitAndSend: (comment: string) => {
                    onSend(comment);
                    return true;
                  },
                }
              : {})}
            onCancel={props.onCancel}
          />
        </ComposerContextActionsContext>
      </PopoverPopup>
    </Popover>
  );
}
