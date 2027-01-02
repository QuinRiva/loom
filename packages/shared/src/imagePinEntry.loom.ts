import type { ComposerContextRecord } from "@t3tools/contracts/composerContext";
import type { LoomImagePinReviewContext } from "@t3tools/contracts/composerContext.loom";

// Apart from `imagePins.loom.ts`, which imports the module that calls this.

function imageLine({ target, imageName }: LoomImagePinReviewContext): string {
  switch (target._tag) {
    case "media-file":
    case "workspace-file":
      return target.path;
    case "tool-output-image":
      return `${imageName} (image ${target.index + 1} in a tool's output, item ${target.itemId})`;
    case "attachment":
      return `${imageName} (attached to an earlier message)`;
    case "message-image":
      return `${imageName} (attached to this message)`;
    case "url":
      return target.url;
  }
}

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

/**
 * What the agent reads for a pin, above its note. Model-read text settled in
 * plans/image-pin-comments/plan.mdx §3. An attachment is named by its own record, so the name
 * matches the provider's attachment line; an id whose record is not in the message counts as none.
 */
export function imagePinEntryLines(
  pin: LoomImagePinReviewContext,
  recordsById: ReadonlyMap<string, ComposerContextRecord | undefined>,
): string[] {
  const attachedName = (contextId: string | undefined) => {
    const record = contextId === undefined ? undefined : recordsById.get(contextId);
    return record && "attachmentId" in record ? record.name : undefined;
  };
  const marked = attachedName(pin.markedImageContextId);
  const closeUps = attachedName(pin.closeUpsImageContextId);
  return [
    `image: ${imageLine(pin)}`,
    `pin: ${pin.number}`,
    marked === undefined
      ? `position: ${percent(pin.x)} from the left, ${percent(pin.y)} from the top (no marked copy could be made)`
      : `marked copy: ${marked} (attached; a copy of the image with numbered markers drawn on it, the original is unchanged). The tip of marker ${pin.number} touches the spot.`,
    ...(closeUps === undefined
      ? []
      : [
          `close-up: ${closeUps} (attached). The tile labelled ${pin.number} shows the original at full size, centred on the spot.`,
        ]),
  ];
}
