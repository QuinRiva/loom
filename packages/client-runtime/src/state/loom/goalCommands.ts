/**
 * Loom ws-method commands: goal writes through `loom.goal.*`, the `/handoff` and `/retro` drafter
 * calls and the hub login dialog's two calls. Results also arrive on the shell's goal stream, so
 * callers never patch local state. The spend reads are query families: cost is a batched lookup,
 * never a shell field. `deploy` is the deploy subscription folded into one state (`./deploy.ts`).
 */
import { LOOM_WS_METHODS } from "@t3tools/contracts/rpc.loom";
import type * as Atom from "effect/reactivity/Atom";

import type { EnvironmentRegistry } from "../../connection/registry.ts";
import {
  createEnvironmentRpcCommand,
  createEnvironmentRpcQueryAtomFamily,
  createEnvironmentRpcSubscriptionAtomFamily,
  createEnvironmentSubscriptionAtomFamily,
} from "../runtime.ts";
import { subscribeDeployState } from "./deploy.ts";

export function createLoomCommandAtoms<R, E>(
  runtime: Atom.AtomRuntime<EnvironmentRegistry | R, E>,
) {
  const command = <
    Tag extends Exclude<
      (typeof LOOM_WS_METHODS)[keyof typeof LOOM_WS_METHODS],
      typeof LOOM_WS_METHODS.subscribeDeploy | typeof LOOM_WS_METHODS.subscribeMobileApp
    >,
  >(
    tag: Tag,
  ) => createEnvironmentRpcCommand(runtime, { label: `environment-data:${tag}`, tag });
  return {
    goalUpdate: command(LOOM_WS_METHODS.goalUpdate),
    goalTaskEdit: command(LOOM_WS_METHODS.goalTaskEdit),
    handoffDraft: command(LOOM_WS_METHODS.handoffDraft),
    retroDraft: command(LOOM_WS_METHODS.retroDraft),
    threadHistory: command(LOOM_WS_METHODS.threadHistory),
    consultCancel: command(LOOM_WS_METHODS.consultCancel),
    promptCapture: command(LOOM_WS_METHODS.promptCapture),
    // The MDX viewer's Query: forks (or reuses) the author's query thread and asks there.
    documentQuery: command(LOOM_WS_METHODS.documentQuery),
    // The author card's Query author: forks (or reuses) the committing thread's code query thread.
    codeQuery: command(LOOM_WS_METHODS.codeQuery),
    // A query thread's Promote: queues the turn that distils one exchange for the author.
    documentQueryPromote: command(LOOM_WS_METHODS.documentQueryPromote),
    // The hub login dialog; a double-click must not post one code twice.
    hubLoginStart: command(LOOM_WS_METHODS.usageLimitSourceLoginStart),
    hubLoginFinish: createEnvironmentRpcCommand(runtime, {
      label: `environment-data:${LOOM_WS_METHODS.usageLimitSourceLoginFinish}`,
      tag: LOOM_WS_METHODS.usageLimitSourceLoginFinish,
      concurrency: {
        mode: "singleFlight",
        key: ({ environmentId, input }) =>
          JSON.stringify([environmentId, input.sourceId, input.state]),
      },
    }),
    threadSpend: createEnvironmentRpcQueryAtomFamily(runtime, {
      label: `environment-data:${LOOM_WS_METHODS.threadSpend}`,
      tag: LOOM_WS_METHODS.threadSpend,
      staleTimeMs: 30_000,
      idleTtlMs: 5 * 60_000,
    }),
    // Context-viz experiment: the web store owns freshness (refreshed at turn end), so no cache here.
    contextUsage: createEnvironmentRpcQueryAtomFamily(runtime, {
      label: `environment-data:${LOOM_WS_METHODS.contextUsage}`,
      tag: LOOM_WS_METHODS.contextUsage,
      staleTimeMs: 0,
      idleTtlMs: 0,
    }),
    // The Query card's pre-flight (which thread a Query forks), once per open document.
    documentQueryAuthor: createEnvironmentRpcQueryAtomFamily(runtime, {
      label: `environment-data:${LOOM_WS_METHODS.documentQueryAuthor}`,
      tag: LOOM_WS_METHODS.documentQueryAuthor,
      staleTimeMs: 30_000,
      idleTtlMs: 5 * 60_000,
    }),
    topSpend: createEnvironmentRpcQueryAtomFamily(runtime, {
      label: `environment-data:${LOOM_WS_METHODS.topSpend}`,
      tag: LOOM_WS_METHODS.topSpend,
      // The usage table is read as work runs: a minute from a call to its row, half of it here.
      staleTimeMs: 30_000,
      idleTtlMs: 5 * 60_000,
      refreshIntervalMs: 30_000,
    }),
    deploy: createEnvironmentSubscriptionAtomFamily(runtime, {
      label: "environment-data:loom:deploy",
      subscribe: (_input: Record<string, never>) => subscribeDeployState(),
    }),
    startDeploy: command(LOOM_WS_METHODS.startDeploy),
    cancelDeploy: command(LOOM_WS_METHODS.cancelDeploy),
    mobileApp: createEnvironmentRpcSubscriptionAtomFamily(runtime, {
      label: "environment-data:loom:mobile-app",
      tag: LOOM_WS_METHODS.subscribeMobileApp,
    }),
    mobileApkUrl: command(LOOM_WS_METHODS.mobileApkUrl),
  };
}
