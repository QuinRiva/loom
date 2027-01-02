import type { ComposerContextId, ComposerContextRecord } from "@t3tools/contracts/composerContext";

import { asKnownContextRecord } from "../../lib/composerContextRecords";
import type { ChatImageAttachment } from "../../types";

type Records = ReadonlyArray<ComposerContextRecord>;

function copyRecordIds(records: Records): ReadonlySet<ComposerContextId | undefined> {
  return new Set(
    records.flatMap((candidate) => {
      const record = asKnownContextRecord(candidate);
      return record?.kind === "review-comment" && record.imagePin
        ? [record.imagePin.markedImageContextId, record.imagePin.closeUpsImageContextId]
        : [];
    }),
  );
}

/** A message's records less its pins' copies, whose ids are new with every send. */
export function withoutImagePinCopyRecords(records: Records): Records {
  const copies = copyRecordIds(records);
  return records.filter(({ contextId }) => !copies.has(contextId));
}

/** The attachments a message's pins name as their marked-up copy or close-ups. */
export function imagePinCopyAttachmentIds(records: Records): ReadonlySet<string> {
  const copies = copyRecordIds(records);
  return new Set(
    records.flatMap((candidate) => {
      const record = asKnownContextRecord(candidate);
      return record?.kind === "image" && copies.has(record.contextId) ? [record.attachmentId] : [];
    }),
  );
}

/** Marks a message's copies, which take no new pins wherever they are opened from. */
export function markImagePinCopies(
  images: ReadonlyArray<ChatImageAttachment>,
  records: Records | undefined,
): ReadonlyArray<ChatImageAttachment> {
  const copies = imagePinCopyAttachmentIds(records ?? []);
  return copies.size === 0
    ? images
    : images.map((image) => (copies.has(image.id) ? { ...image, pinCopy: true } : image));
}
