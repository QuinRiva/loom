/**
 * The release of a finished isolated child's checkout (sub-thread-diffs-and-isolation plan §5):
 * once the child and every thread working in its checkout or gating it are finished and at rest,
 * one attempt per finish to remove it, which keeps it when anything in it could be lost.
 */
import type { LoomThreadWorkstream } from "@t3tools/contracts/orchestrationV2.loom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import { OrchestratorV2 } from "../../../orchestration-v2/Orchestrator.ts";
import * as ProjectService from "../../../project/ProjectService.ts";
import * as TerminalManager from "../../../terminal/Manager.ts";
import { isWithinRoot } from "../../../workspace/KnownWorkspaces.ts";
import { releaseIsolatedCheckout } from "../../workstream/isolatedCheckout.ts";
import { type PassContext, type PassStep, perThread } from "./WorkstreamDispatcher.ts";

const finished = (row: Pick<LoomThreadWorkstream, "outcome" | "pendingRework">) =>
  row.outcome !== null && !row.pendingRework;

const releaseOne = Effect.fn("loom.dispatcher.releaseIsolatedCheckout")(function* (
  ctx: PassContext,
  row: LoomThreadWorkstream,
  worktreePath: string,
  attempt: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  if (!(yield* fs.exists(worktreePath))) return;
  // Everyone recorded in the checkout: its children, a gate or fork moved in, a human's fork.
  const { threads, archivedThreads } = yield* (yield* OrchestratorV2).getShellSnapshot({
    worktreePath,
  });
  const busy = [...threads, ...archivedThreads].some(
    (shell) =>
      shell.activeRunId !== null ||
      (shell.pendingBackgroundTasks?.length ?? 0) > 0 ||
      (shell.archivedAt === null && shell.workstream !== undefined && !finished(shell.workstream)),
  );
  if (busy) return;
  // A terminal open in it, a human's or a failed setup script's, waits too.
  const terminals = yield* (yield* TerminalManager.TerminalManager).listMetadata;
  if (
    terminals.some(
      (terminal) =>
        (terminal.status === "running" || terminal.status === "starting") &&
        isWithinRoot(path, terminal.cwd, worktreePath),
    )
  )
    return;
  ctx.releaseAttempts.add(attempt);
  const project = Option.getOrUndefined(
    yield* (yield* ProjectService.ProjectService).getById(row.projectId),
  );
  if (project === undefined) return;
  const result = yield* releaseIsolatedCheckout({
    projectRoot: project.workspaceRoot,
    worktreePath,
    parentBranch:
      row.parentThreadId === null ? null : (ctx.shells.get(row.parentThreadId)?.branch ?? null),
  });
  yield* result.removed
    ? Effect.logInfo("loom.isolated-checkout.removed", { threadId: row.threadId, worktreePath })
    : Effect.logInfo("loom.isolated-checkout.kept", {
        threadId: row.threadId,
        worktreePath,
        reason: result.reason,
      });
});

/**
 * Pass step: each finished isolated child whose checkout is still on disk, with no unfinished
 * gate on it, gets one release attempt per finish (`releaseAttempts`, service lifetime).
 */
export const isolatedRelease: PassStep = {
  name: "isolatedRelease",
  run: Effect.fn("loom.dispatcher.isolatedRelease")(function* (ctx: PassContext) {
    for (const row of ctx.rows) {
      const worktreePath = ctx.shells.get(row.threadId)?.worktreePath ?? null;
      const attempt = `${row.threadId}:${row.outcomeAt}`;
      if (
        row.isolation === null ||
        !finished(row) ||
        worktreePath === null ||
        ctx.releaseAttempts.has(attempt) ||
        ctx.rows.some(
          (gate) =>
            !finished(gate) &&
            gate.routes.some((route) => route.kind === "loop" && route.to === row.threadId),
        )
      )
        continue;
      yield* perThread(
        "isolatedRelease",
        row.threadId,
        // perThread logs a git or filesystem failure as it does a defect, and the pass moves on.
        releaseOne(ctx, row, worktreePath, attempt).pipe(Effect.orDie),
      );
    }
  }),
};
