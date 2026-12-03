/** `mcp__t3-code__subscription_usage`: the pooled Claude accounts' reading, recorded against the caller. */
import * as Effect from "effect/Effect";

import { SubscriptionUsageHistory } from "../../../../loom/economics/SubscriptionUsageHistory.ts";
import type { WorkstreamCaller } from "../authorisation.ts";
import type { LoomToolInput } from "../defs.ts";

export const subscriptionUsage = Effect.fn("LoomToolkit.subscriptionUsage")(function* (
  _input: LoomToolInput<"subscription_usage">,
  caller: WorkstreamCaller,
) {
  return yield* (yield* SubscriptionUsageHistory).readingFor(caller.threadId);
});
