// loom: Loom extension part: hands the adapter each thinking block's signature head, which pi's
// RPC events drop. pi awaits this handler before it writes the block's own `thinking_end`.
import type { LoomExtensionPart } from "../loomExtension.ts";
import {
  LOOM_THINKING_SIGNATURE_STATUS_KEY,
  THINKING_SIGNATURE_HEAD_CHARS,
} from "@t3tools/provider-pi/server/loom";

export const thinkingSignaturePart: LoomExtensionPart = {
  name: "thinking-signature",
  source: `
pi.on("message_update", (event, ext) => {
  const update = event.assistantMessageEvent;
  if (update?.type !== "thinking_end") return;
  const block = event.message?.content?.[update.contentIndex];
  const signature = block?.redacted ? "" : block?.thinkingSignature ?? "";
  ext.ui.setStatus(${JSON.stringify(LOOM_THINKING_SIGNATURE_STATUS_KEY)}, signature.slice(0, ${THINKING_SIGNATURE_HEAD_CHARS}));
});
`,
};
