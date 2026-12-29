/**
 * Claude's notes between tool calls ("progress updates") come back as `thinking` blocks. pi's RPC
 * events drop a block's signature, so Loom's pi extension sends its head on this status key just
 * before each `thinking_end`.
 *
 * @module provider-pi/server/progressUpdates.loom
 */
export const LOOM_THINKING_SIGNATURE_STATUS_KEY = "loom-thinking-signature";

/** Base64 characters of the signature that are sent: the label sits in its first 40 bytes. */
export const THINKING_SIGNATURE_HEAD_CHARS = 128;

// The label as the signature's protobuf carries it: field 8, nine bytes long.
const PROGRESS_UPDATE_LABEL = "B\tnarration";

/**
 * Whether a thinking block is a progress update, to show as a message, rather than reasoning.
 * Anthropic documents the signature as opaque, so any other shape reads as reasoning.
 */
export const isProgressUpdate = (signature: string | undefined): boolean =>
  Buffer.from((signature ?? "").slice(0, THINKING_SIGNATURE_HEAD_CHARS), "base64")
    .toString("latin1")
    .includes(PROGRESS_UPDATE_LABEL);
