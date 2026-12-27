// Loom's optional fields on upstream's review-comment record: `mdxAnchor` for an MDX-plan
// annotation, `imagePin` for a pin on an image.
// HARD CONSTRAINT: never value-import `composerContext.ts` (it imports this file and both evaluate
// schema unions at init, so a value cycle is a TDZ crash).

import * as Schema from "effect/Schema";

import {
  NonNegativeInt,
  PositiveInt,
  ThreadId,
  TrimmedNonEmptyString,
  TurnItemId,
} from "./baseSchemas.ts";
import { PlanCommentAnchor } from "./plan.ts";

/**
 * The `mdx-anchor` review-comment variant: a rendered-MDX-plan annotation targets a passage or
 * block, not a line range, so `startIndex`/`endIndex`/`diff` carry nothing and these two fields
 * (the anchor and the passage it quotes) carry everything. Their presence is the discriminator.
 */
export const LoomMdxAnchorReviewContext = Schema.Struct({
  anchor: PlanCommentAnchor,
  quotedText: Schema.String.check(Schema.isMaxLength(16_000)),
  /**
   * Set on a comment promoted from a query thread (the transcript's link back);
   * `promotionId` is that promotion's id on the query thread's `documentQuery`.
   */
  queryThreadId: Schema.optionalKey(ThreadId),
  promotionId: Schema.optionalKey(TrimmedNonEmptyString),
});
export type LoomMdxAnchorReviewContext = typeof LoomMdxAnchorReviewContext.Type;

const PinnedPath = TrimmedNonEmptyString.check(Schema.isMaxLength(4_096));
const PinnedImageId = TrimmedNonEmptyString.check(Schema.isMaxLength(256));

/**
 * Which image a pin is on. The four asset tags and their fields are `AssetResource`'s, so a target
 * converts to an asset and back without a table.
 */
export const LoomImagePinTarget = Schema.Union([
  /** The user's own image, attached to the message that carries the pin. */
  Schema.TaggedStruct("message-image", { imageId: PinnedImageId }),
  Schema.TaggedStruct("attachment", { attachmentId: PinnedImageId }),
  Schema.TaggedStruct("media-file", {
    threadId: ThreadId,
    path: PinnedPath,
    hostOnly: Schema.optionalKey(Schema.Literal(true)),
  }),
  Schema.TaggedStruct("workspace-file", { threadId: ThreadId, path: PinnedPath }),
  Schema.TaggedStruct("tool-output-image", {
    threadId: ThreadId,
    itemId: TurnItemId,
    index: NonNegativeInt,
  }),
  Schema.TaggedStruct("url", {
    url: TrimmedNonEmptyString.check(Schema.isMaxLength(2_048)),
  }),
]);
export type LoomImagePinTarget = typeof LoomImagePinTarget.Type;

const ImageFraction = Schema.Number.check(Schema.isBetween({ minimum: 0, maximum: 1 }));

/** A numbered pin on one spot of one image, as the composer draft holds it. */
export const LoomImagePin = Schema.Struct({
  target: LoomImagePinTarget,
  imageName: Schema.String.check(Schema.isMaxLength(255)),
  /** The pin's number on that image in this message. */
  number: PositiveInt,
  /** The spot, as fractions of the image's width and height from its top-left corner. */
  x: ImageFraction,
  y: ImageFraction,
  /** The pin gets a close-up: dropped while zoomed in, or found crowded when it was sent. */
  closeUp: Schema.optionalKey(Schema.Literal(true)),
});
export type LoomImagePin = typeof LoomImagePin.Type;

// `composerContext.ts`'s ComposerContextId, which this file cannot import.
const ImageRecordId = TrimmedNonEmptyString.check(
  Schema.isMaxLength(128),
  Schema.isPattern(/^[a-z0-9_-]+$/i),
).pipe(Schema.brand("ComposerContextId"));

/** The `image-pin` review-comment variant on the wire; its presence is the discriminator. */
export const LoomImagePinReviewContext = Schema.Struct({
  ...LoomImagePin.fields,
  /** The marked-up copy's image record in the same message; absent when none could be made. */
  markedImageContextId: Schema.optionalKey(ImageRecordId),
  /** The close-ups image's record, when this pin has a tile on it. */
  closeUpsImageContextId: Schema.optionalKey(ImageRecordId),
});
export type LoomImagePinReviewContext = typeof LoomImagePinReviewContext.Type;
