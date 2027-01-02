import type { ReviewCommentContextRecord } from "@t3tools/contracts/composerContext";
import type { LoomImagePinReviewContext } from "@t3tools/contracts/composerContext.loom";
import { toKindScopedComposerContextId } from "@t3tools/shared/composerContextReferences";
import { useGT, useMessages } from "gt-react";
import { MapPinIcon } from "lucide-react";
import { use } from "react";

import { useAssetUrlRefresh } from "../../assets/assetUrls";
import { TimelineRowCtx } from "../../components/chat/timelineRowContext";
import { ComposerContextActionsContext } from "../../components/composerContextActions";
import type { ComposerDraftContextRecords } from "../../components/composerContextPresentation";
import { ContextChip, ContextChipLabel } from "../../components/ContextChip";
import { ContextChipPopover } from "../../components/contextChipParts";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { reviewCommentContextLabel } from "../../lib/composerContextRecords";
import type { ImagePinReviewCommentContext } from "../../reviewCommentContext";
import { textDirection } from "../../textDirection";
import type { ChatImageAttachment } from "../../types";
import { requestImagePinFocus } from "./imagePinFocus";
import { imagePinAsset, openPinnedImage, ringedCopyPreview } from "./openImagePin";

/** A pin's chip: a button that opens its image, or its details where there is none to open. */
function ImagePinChip(props: {
  readonly label: string;
  readonly imageName: string;
  readonly number: number;
  readonly note: string;
  readonly copyMarkdown?: string | undefined;
  readonly onOpen: (() => void) | undefined;
}) {
  const gt = useGT();
  const { label, onOpen } = props;
  const note = props.note.trim();
  const accessibleLabel = gt`Image pin, ${{ label }}`;
  if (!onOpen) {
    return (
      <ContextChipPopover
        kind="review-comment"
        icon={<MapPinIcon />}
        label={label}
        accessibleLabel={accessibleLabel}
        copyMarkdown={props.copyMarkdown}
      >
        <div className="space-y-1 text-sm">
          <div className="wrap-anywhere text-xs font-medium">{props.imageName}</div>
          <div className="text-secondary-label text-2xs">{gt`Pin ${{ number: props.number }}`}</div>
          {note ? (
            <p className="whitespace-pre-wrap wrap-anywhere" dir={textDirection(note)}>
              {note}
            </p>
          ) : null}
        </div>
      </ContextChipPopover>
    );
  }
  return (
    <SharedTooltipTrigger
      render={
        <ContextChip
          kind="review-comment"
          render={<button type="button" />}
          aria-label={accessibleLabel}
          data-markdown-copy={props.copyMarkdown}
          onMouseDownCapture={(event) => {
            const editor = event.currentTarget.closest<HTMLElement>('[contenteditable="true"]');
            if (!editor || event.button !== 0) return;
            // The composer would select the chip, and the next thing typed would replace the pin.
            event.preventDefault();
            editor.focus({ preventScroll: true });
          }}
          onClick={onOpen}
        >
          <MapPinIcon />
          <ContextChipLabel>{label}</ContextChipLabel>
        </ContextChip>
      }
      label={note ? <div className="line-clamp-12">{note}</div> : label}
      className="whitespace-pre-wrap"
    />
  );
}

/** Reopens the pin's image in the full-screen view with that pin's pop-up open. */
export function ComposerImagePinChip(props: {
  readonly pin: ImagePinReviewCommentContext;
  readonly records: ComposerDraftContextRecords;
}) {
  const { pin } = props;
  const { target } = pin;
  const messages = useMessages();
  const { environmentId, cwd, expandImage, expandPreview } = use(ComposerContextActionsContext);
  const readAssetUrl = useAssetUrlRefresh(environmentId, imagePinAsset(target));

  let onOpen: (() => void) | undefined;
  if (target._tag !== "message-image") {
    if (environmentId && expandPreview) {
      onOpen = () => {
        void openPinnedImage({
          pin,
          environmentId,
          workspaceRoot: cwd,
          readAssetUrl,
          expandPreview,
          messages,
        });
      };
    }
  } else if (props.records.has(toKindScopedComposerContextId("image", target.imageId))) {
    onOpen = () => {
      requestImagePinFocus(pin.id);
      expandImage(target.imageId);
    };
  }
  return (
    <ImagePinChip
      label={reviewCommentContextLabel(pin, messages)}
      imageName={pin.imageName}
      number={pin.number}
      note={pin.text}
      onOpen={onOpen}
    />
  );
}

/** Opens the marked-up copy the agent was sent, which outlives a re-render of the image itself. */
export function SentImagePinChip(props: {
  readonly record: ReviewCommentContextRecord;
  readonly pin: LoomImagePinReviewContext;
  readonly copy: ChatImageAttachment | null;
  readonly copyMarkdown: string;
}) {
  const { pin, record } = props;
  const messages = useMessages();
  const { onImageExpand } = use(TimelineRowCtx);
  const preview = props.copy && ringedCopyPreview(props.copy, pin);
  return (
    <ImagePinChip
      label={reviewCommentContextLabel(record, messages)}
      imageName={pin.imageName}
      number={pin.number}
      note={record.text}
      copyMarkdown={props.copyMarkdown}
      onOpen={preview ? () => onImageExpand(preview) : undefined}
    />
  );
}
