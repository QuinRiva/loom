/**
 * Settles `/handoff` drafters from durable state once the kickoff run ends: a handoff means `done`
 * then `thread.archive`; none, or a kickoff unfinished past `HANDOFF_HUNG_GRACE_MS`, raises
 * `needs_guidance` on the source if it has a live Loom row, else the drafter. Re-sends a fork a
 * mid-turn source deferred; a query thread (either subject) gets only that leg. Deterministic `server:` ids.
 */
import { CommandId, type ThreadId } from "@t3tools/contracts/baseSchemas";
import type {
  OrchestrationV2ServerCommand,
  OrchestrationV2ThreadShell,
} from "@t3tools/contracts/orchestrationV2";
import {
  DOCUMENT_QUERY_ROLE,
  HANDOFF_DRAFTER_ROLE,
  type LoomThreadWorkstream,
} from "@t3tools/contracts/orchestrationV2.loom";
import { makeCoalescingWorker } from "@t3tools/shared/DrainableWorker";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schedule from "effect/Schedule";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";

import { CommandReceiptStoreV2 } from "../../orchestration-v2/CommandReceiptStore.ts";
import { loomStandingWorkstream } from "../../orchestration-v2/Orchestrator.loom.ts";
import { OrchestratorV2 } from "../../orchestration-v2/Orchestrator.ts";
import { forkParked } from "../../serverActivation.ts";
import { dispatchServerCommand } from "../orchestration/redrive.ts";
import { LoomStoreV2 } from "../projection/LoomStore.ts";
import { buildCodeQueryForkLaunch, parseCodeQueryBrief } from "../query/codeQuery.ts";
import { buildQueryForkLaunch, parseDocumentQueryBrief } from "../query/documentQuery.ts";
import { readWorkstreamBriefAt } from "../workstream/brief.ts";
import {
  buildDraftForkLaunch,
  buildDrafterKickoffPrompt,
  dispatchDraftFork,
} from "./handoffDraft.ts";

/**
 * Grace before a kickoff that has not finished is declared hung. The zero-handoff
 * leg catches the common failures (a failed run is a finished run); this only
 * catches a truly stuck kickoff, so it can afford to be slow.
 */
export const HANDOFF_HUNG_GRACE_MS = 300_000;

const RECONCILIATION_INTERVAL = "60 seconds";

const TERMINAL_RUN = new Set(["completed", "failed", "interrupted", "cancelled", "rolled_back"]);

export type HandoffSettlementAction =
  | { readonly kind: "none" }
  | { readonly kind: "success"; readonly runId: string }
  | { readonly kind: "guidance"; readonly reasonKey: string };

/** The settlement decision for one drafter (pure). */
export const classifyHandoffSettlement = (
  row: Pick<LoomThreadWorkstream, "threadId" | "archivedAt" | "createdAt" | "handoffDestinations">,
  shell: Pick<
    OrchestrationV2ThreadShell,
    "latestRunId" | "activityRunStatus" | "latestRunStartedAt" | "latestRunRequestedAt"
  > | null,
  nowMs: number,
  graceMs: number = HANDOFF_HUNG_GRACE_MS,
): HandoffSettlementAction => {
  if (row.archivedAt !== null || shell === null) return { kind: "none" };
  if (shell.latestRunId !== null && shell.activityRunStatus == null) {
    // Only destinations THIS drafter placed count: `mcp__t3-code__goal_handoff` also copies the
    // marker onto the drafter's fork source, which may itself be a failed drafter
    // the human re-ran `/handoff` from. A null attribution is pre-field data.
    return row.handoffDestinations.some(
      (destination) =>
        destination.drafterThreadId === null || destination.drafterThreadId === row.threadId,
    )
      ? { kind: "success", runId: shell.latestRunId }
      : { kind: "guidance", reasonKey: `zero:${shell.latestRunId}` };
  }
  const startedAt = shell.latestRunStartedAt ?? shell.latestRunRequestedAt;
  const startedMs =
    startedAt == null ? Date.parse(row.createdAt) : DateTime.toEpochMillis(startedAt);
  return nowMs - startedMs > graceMs
    ? { kind: "guidance", reasonKey: "kickoff-hung" }
    : { kind: "none" };
};

export interface HandoffDrafterReactorShape {
  /** Subscribes to drafter run ends and handoff records, and starts the tick, after activation. */
  readonly start: Effect.Effect<void, never, Scope.Scope>;
  /** Requests a pass and waits for it (tests: the deterministic wait). */
  readonly runPass: Effect.Effect<void>;
}

export class HandoffDrafterReactor extends Context.Service<
  HandoffDrafterReactor,
  HandoffDrafterReactorShape
>()("t3/loom/handoff/HandoffDrafterReactor") {}

const make = Effect.gen(function* () {
  const orchestrator = yield* OrchestratorV2;
  const loomStore = yield* LoomStoreV2;
  const services = yield* Effect.context<
    CommandReceiptStoreV2 | OrchestratorV2 | FileSystem.FileSystem
  >();

  /**
   * A deferred query thread's fork and its overlay-led first question, on a document or on code;
   * none without a brief.
   */
  const queryLaunch = (row: LoomThreadWorkstream, authorThreadId: ThreadId, createdAt: string) =>
    Effect.map(
      row.kickoffBriefPath === null
        ? Effect.succeed(Option.none<string>())
        : readWorkstreamBriefAt(row.kickoffBriefPath),
      (brief) =>
        Option.flatMap(brief, (text) =>
          Option.orElse(
            Option.map(
              parseDocumentQueryBrief(text),
              (question): ReadonlyArray<OrchestrationV2ServerCommand> =>
                buildQueryForkLaunch({
                  threadId: row.threadId,
                  authorThreadId,
                  question,
                  createdAt,
                }),
            ),
            () =>
              Option.map(parseCodeQueryBrief(text), (launch) =>
                buildCodeQueryForkLaunch({
                  threadId: row.threadId,
                  authorThreadId,
                  launch,
                  createdAt,
                }),
              ),
          ),
        ),
    );

  const settle = Effect.fn("HandoffDrafterReactor.settle")(
    function* (row: LoomThreadWorkstream, nowMs: number) {
      const id = (step: string) =>
        CommandId.make(`server:loom:handoff-settle:${step}:${row.threadId}`);
      const createdAt = DateTime.formatIso(yield* DateTime.now);
      // A fork that waited for its mid-turn source is launched here, once that turn ends.
      const query = row.role === DOCUMENT_QUERY_ROLE;
      const pendingLaunch = row.kickoffAt === null && row.forkFromThreadId !== null;
      const commands = !pendingLaunch
        ? null
        : query
          ? Option.getOrNull(yield* queryLaunch(row, row.forkFromThreadId!, createdAt))
          : buildDraftForkLaunch({
              drafterThreadId: row.threadId,
              sourceThreadId: row.forkFromThreadId!,
              kickoff: buildDrafterKickoffPrompt(row.purpose ?? ""),
              createdAt,
            });
      const launch =
        commands !== null
          ? yield* dispatchDraftFork(commands)
          : pendingLaunch
            ? ({ status: "dead" } as const)
            : null;
      const action: HandoffSettlementAction =
        launch?.status === "dead"
          ? { kind: "guidance", reasonKey: "fork-failed" }
          : pendingLaunch || query
            ? { kind: "none" }
            : classifyHandoffSettlement(
                row,
                yield* orchestrator.getThreadShell(row.threadId),
                nowMs,
              );
      if (action.kind === "success") {
        yield* dispatchServerCommand({
          type: "thread.outcome.set",
          commandId: CommandId.make(`${id("done")}:${action.runId}`),
          threadId: row.threadId,
          createdAt,
          outcome: "done",
        });
        yield* dispatchServerCommand({
          type: "thread.archive",
          commandId: CommandId.make(`${id("archive")}:${action.runId}`),
          threadId: row.threadId,
        });
      } else if (action.kind === "guidance") {
        const source =
          row.forkFromThreadId === null
            ? null
            : yield* loomStandingWorkstream(loomStore, row.forkFromThreadId);
        const target =
          !query &&
          source !== null &&
          source.outcome === null &&
          source.archivedAt === null &&
          source.deletedAt === null
            ? source.threadId
            : row.threadId;
        yield* dispatchServerCommand({
          type: "thread.attention.raise",
          commandId: CommandId.make(`${id("guidance")}:${action.reasonKey}`),
          threadId: target,
          createdAt,
          reason: "needs_guidance",
        });
      }
    },
    (effect, row) =>
      effect.pipe(
        Effect.catchCauseIf(
          (cause) => !Cause.hasInterruptsOnly(cause),
          (cause) =>
            Effect.logWarning("loom.handoff-drafter.settle-failed", {
              threadId: row.threadId,
              cause: Cause.pretty(cause),
            }),
        ),
      ),
  );

  const pass = Effect.gen(function* () {
    const nowMs = DateTime.toEpochMillis(yield* DateTime.now);
    const rows = yield* loomStore.listActiveWorkstreams({
      roles: [HANDOFF_DRAFTER_ROLE, DOCUMENT_QUERY_ROLE],
    });
    for (const row of rows)
      if (row.role === HANDOFF_DRAFTER_ROLE || row.kickoffAt === null) yield* settle(row, nowMs);
  }).pipe(
    Effect.provideContext(services),
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterruptsOnly(cause),
      (cause) =>
        Effect.logWarning("loom.handoff-drafter.pass-failed", { cause: Cause.pretty(cause) }),
    ),
    Effect.withSpan("loom.handoff-drafter.pass"),
  );
  const worker = yield* makeCoalescingWorker(pass);

  return {
    start: forkParked(
      Effect.gen(function* () {
        // The tick's first beat is the startup reconciliation.
        yield* Effect.forkScoped(
          worker.enqueue().pipe(Effect.repeat(Schedule.spaced(RECONCILIATION_INTERVAL))),
        );
        yield* orchestrator.streamDomainEvents.pipe(
          Stream.filter(
            (event) =>
              event.type === "thread.handoff-recorded" ||
              (event.type === "run.updated" && TERMINAL_RUN.has(event.payload.status)),
          ),
          Stream.runForEach(() => worker.enqueue()),
          Effect.catchCause((cause) =>
            Effect.logWarning("loom.handoff-drafter.stream-stopped", { cause }),
          ),
        );
      }),
    ),
    runPass: worker.enqueue().pipe(Effect.andThen(worker.drain)),
  } satisfies HandoffDrafterReactorShape;
});

/** The reactor service (not started); tests drive `runPass`. */
export const HandoffDrafterReactorServiceLive = Layer.effect(HandoffDrafterReactor, make);

/** The reactor, started post-activation: the production layer. */
export const HandoffDrafterReactorLive = Layer.effectDiscard(
  Effect.flatMap(HandoffDrafterReactor, (reactor) => reactor.start),
).pipe(Layer.provide(HandoffDrafterReactorServiceLive));
