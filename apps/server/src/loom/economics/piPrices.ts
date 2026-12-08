import { calculateCost } from "@earendil-works/pi-ai/models";
import { ANTHROPIC_MODELS } from "@earendil-works/pi-ai/providers/anthropic.models";

// Prices off-turn calls (eval scripts through the local Claude proxy) with pi's own catalogue and
// cost function, so their dollars match what a conversation reports. Never use the proxy log's
// dollar column: it prices on an older list and every cache write at the 5-minute rate.

export interface PiTokenCounts {
  readonly input: number;
  readonly output: number;
  readonly cacheRead: number;
  /** All cache writes, the 1-hour part included. */
  readonly cacheWrite: number;
  /** The part of `cacheWrite` written with a 1-hour life; pi prices it at twice input. */
  readonly cacheWrite1h: number;
}

const anthropicModels = new Map(Object.entries(ANTHROPIC_MODELS));

/** Dollars at pi's prices, or null when pi has no price for the model. */
export const piCostUsd = (model: string, tokens: PiTokenCounts): number | null => {
  const entry = anthropicModels.get(model);
  return entry
    ? calculateCost(entry, {
        ...tokens,
        totalTokens: 0,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      }).total
    : null;
};
