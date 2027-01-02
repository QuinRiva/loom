/**
 * loom: "Restore files" in a child spawned with `isolation` (sub-thread-diffs-and-isolation plan
 * §7). Its checkout is one unit of work: its own children, and a gate or fork moved into it, are
 * recorded there too, and upstream's test would count them as sharing it for ever. For the
 * isolated child that owns the checkout, another Loom thread there does not count while at rest.
 */
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type {
  OrchestrationV2Run,
  OrchestrationV2ThreadShell,
} from "@t3tools/contracts/orchestrationV2";
import * as Effect from "effect/Effect";

import type { LoomStoreV2 } from "../loom/projection/LoomStore.ts";
import type { ProjectionStoreV2 } from "./ProjectionStore.ts";

const UNFINISHED_RUN_STATUSES = new Set(["queued", "preparing", "starting", "running", "waiting"]);

/**
 * For `threadId`, the test whether another thread in its checkout is a Loom thread at rest (no
 * unfinished run, pending tool call or background task, or active provider thread: upstream's own
 * exemption's conditions); always false unless `threadId` is an isolated child.
 */
export const makeIsolatedOwnerExemption = Effect.fn("loom.makeIsolatedOwnerExemption")(function* (
  threadId: ThreadId,
  loom: Pick<LoomStoreV2["Service"], "getWorkstream"> | undefined,
  projections: Pick<ProjectionStoreV2["Service"], "getThreadRecords">,
) {
  const owner =
    loom === undefined
      ? null
      : yield* loom.getWorkstream(threadId).pipe(Effect.orElseSucceed(() => null));
  if (owner?.isolation == null || loom === undefined) return () => Effect.succeed(false);
  return Effect.fn("loom.isolatedOwnerExemption")(function* (
    other: Pick<OrchestrationV2ThreadShell, "id" | "activeRunId">,
    runs: ReadonlyArray<Pick<OrchestrationV2Run, "status">>,
  ) {
    if (other.activeRunId !== null || runs.some((run) => UNFINISHED_RUN_STATUSES.has(run.status)))
      return false;
    if ((yield* loom.getWorkstream(other.id).pipe(Effect.orElseSucceed(() => null))) === null)
      return false;
    const { providerThreads, turnItems } = yield* projections.getThreadRecords(
      other.id,
      ["providerThreads", "turnItems"],
      {
        turnItemTypes: ["command_execution", "file_change", "dynamic_tool", "subagent"],
        turnItemStatuses: ["pending", "running", "waiting"],
      },
    );
    return (
      turnItems.length === 0 &&
      !providerThreads.some(
        (provider) =>
          provider.status === "active" || (provider.pendingBackgroundTasks?.length ?? 0) > 0,
      )
    );
  });
});
