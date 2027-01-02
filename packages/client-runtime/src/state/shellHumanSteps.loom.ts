import type {
  LoomHumanStep,
  LoomHumanStepsShellStreamItem,
} from "@t3tools/contracts/orchestrationV2.loom";
import * as Option from "effect/Option";

/** The open steps one server last sent. Kept beside the shell snapshot, never in its cache. */
export interface LoomHeldHumanSteps {
  readonly steps: ReadonlyArray<LoomHumanStep>;
  /** False from each new connection until its own list arrives: steps may have changed since. */
  readonly current: boolean;
}

interface HoldsHumanSteps {
  readonly humanSteps?: LoomHeldHumanSteps;
}

/** Each item is the whole list, so it replaces the held one. */
export const holdLoomHumanSteps = <State extends HoldsHumanSteps>(
  state: State,
  { steps }: LoomHumanStepsShellStreamItem,
): State => ({ ...state, humanSteps: { steps, current: true } });

/** For `SubscriptionRef.updateSome`: none when nothing changes, so no reader wakes. */
export const outdateLoomHumanSteps = <State extends HoldsHumanSteps>(
  state: State,
): Option.Option<State> =>
  state.humanSteps?.current === true
    ? Option.some({ ...state, humanSteps: { ...state.humanSteps, current: false } })
    : Option.none();
