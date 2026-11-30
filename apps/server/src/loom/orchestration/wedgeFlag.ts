/**
 * The deferred-wake rail's `needs_guidance` (the wedge flag) claims a thread reads busy yet does
 * nothing, so any later activity refutes it: it heals on the thread's next beat and never holds a
 * completing submit. Its raise is the only one committed under a `wakeDeferredCommandId`.
 */
import type { LoomThreadWorkstream } from "@t3tools/contracts";
import * as Effect from "effect/Effect";

import type { LoomStoreV2 } from "../projection/LoomStore.ts";
import { wakeDeferredCommandId } from "./dispatcher/controlMessage.ts";

type Flags = Pick<LoomThreadWorkstream, "threadId" | "attention" | "attentionEpisodes">;

/** The row's standing `needs_guidance` was raised by the deferred-wake rail. */
export const isWedgeFlagged = Effect.fn("loom.isWedgeFlagged")(function* (
  loomStore: LoomStoreV2["Service"],
  row: Flags,
) {
  const episode = row.attention.includes("needs_guidance")
    ? row.attentionEpisodes.needs_guidance
    : undefined;
  if (episode === undefined) return false;
  const commandId = yield* loomStore.eventCommandId(episode);
  return commandId?.startsWith(wakeDeferredCommandId(row.threadId, "")) ?? false;
});

/** The row's attention less a wedge flag: what a completing submit must not erase. */
export const attentionHoldingCompletion = (loomStore: LoomStoreV2["Service"], row: Flags) =>
  Effect.map(isWedgeFlagged(loomStore, row), (wedged) =>
    wedged ? row.attention.filter((reason) => reason !== "needs_guidance") : row.attention,
  );
