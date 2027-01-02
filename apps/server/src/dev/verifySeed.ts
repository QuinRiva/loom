/**
 * Dev fixture verifier: the seeded workstream reads back as the web shell serves it, with nothing a
 * booting server would act on (empty outbox, no dispatch now or a day later). Read-only.
 * Run: `vp run dev:seed:verify` (this worktree's `.t3`) or with `--home-dir <scratch>`.
 *
 * @module dev/verifySeed
 */
// Dev-only fixture tooling (not shipped); see seedWorkstream.ts.
// oxlint-disable effecttsgo/node-builtin-import, effecttsgo/global-error-in-effect-failure, effecttsgo/global-json-in-effect, effecttsgo/global-date-in-effect
import * as NodeChildProcess from "node:child_process";

import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LoomThreadShellFields } from "@t3tools/contracts/orchestrationV2.loom";
import { isEligibleToStart, type StartNode } from "@t3tools/shared/workstreamStart.loom";
import * as Clock from "effect/Clock";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as References from "effect/References";
import * as SqlClient from "effect/sql/SqlClient";

import {
  WorkstreamDispatcher,
  WorkstreamDispatcherLive,
} from "../loom/orchestration/dispatcher/WorkstreamDispatcher.ts";
import * as GitWorkflowService from "../git/GitWorkflowService.ts";
import * as WorktreeSetupTracker from "../project/WorktreeSetupTracker.ts";
import * as GitVcsDriver from "../vcs/GitVcsDriver.ts";
import * as TerminalManager from "../terminal/Manager.ts";
import * as ThreadLaunchService from "../orchestration-v2/ThreadLaunchService.ts";
import * as ProjectService from "../project/ProjectService.ts";
import * as LoomStore from "../loom/projection/LoomStore.ts";
import { LoomDispatchDeferredError } from "../orchestration-v2/Orchestrator.loom.ts";
import * as Orchestrator from "../orchestration-v2/Orchestrator.ts";
import * as ServerSettings from "../serverSettings.ts";
import { buildSeedConfig } from "./seedConfig.ts";
import { SEED, seedDatabaseLayer, seedRuntimeLayer } from "./seedWorkstream.ts";

/** What each seeded thread must read as: board column and stored attention. */
const EXPECTED: Record<string, { readonly column: string; readonly attention?: string }> = {
  [SEED.root]: { column: "in_progress" },
  [SEED.coderDone]: { column: "done" },
  [SEED.gateCoder]: { column: "in_progress" },
  [SEED.gateSibling]: { column: "done" },
  [SEED.gateReviewer]: { column: "in_progress" },
  [SEED.quiescent]: { column: "in_progress", attention: "awaiting_orchestrator" },
  [SEED.blocked]: { column: "blocked" },
  [SEED.unbriefed]: { column: "blocked" },
  [SEED.cancelledLead]: { column: "cancelled" },
  [SEED.cancelledGrandchild]: { column: "cancelled" },
  [SEED.needsGuidanceRoot]: { column: "in_progress", attention: "needs_guidance" },
  [SEED.finishedRoot]: { column: "done" },
  [SEED.settledRoot]: { column: "done" },
  [SEED.stagedRoot]: { column: "held" },
  [SEED.heldPlanner]: { column: "in_progress", attention: "awaiting_acceptance" },
};

const startNode = (ws: LoomThreadShellFields): StartNode => ({ ...ws, id: ws.threadId });
// The web's deriveBoardColumn (client-runtime state/loom/workstream.ts), on the same predicate.
const columnOf = (ws: LoomThreadShellFields, byId: ReadonlyMap<ThreadId, StartNode>) =>
  ws.outcome ??
  (ws.held
    ? "held"
    : ws.kickoffAt !== null
      ? "in_progress"
      : isEligibleToStart(startNode(ws), byId)
        ? "ready"
        : "blocked");

/**
 * The `server:` commands one dispatcher pass at `atMs` tries to dispatch. Read-only: the
 * orchestrator's `dispatch` records the command and answers `LoomDispatchDeferredError` (a
 * receipted episode never reaches it), so nothing is written.
 */
const dispatcherWouldSend = Effect.fn("verifySeed.dispatcherWouldSend")(function* (atMs: number) {
  const real = yield* Orchestrator.OrchestratorV2;
  const attempted: string[] = [];
  const recording = Orchestrator.OrchestratorV2.of({
    ...real,
    dispatch: Effect.fn("verifySeed.recordingDispatch")(function (command) {
      return Effect.fail(
        new LoomDispatchDeferredError({
          commandId: command.commandId,
          commandType: command.type,
          threadId: (command as { readonly threadId: ThreadId }).threadId,
          reason: (attempted.push(`${command.type} ${command.commandId}`), "verify: read-only"),
        }),
      );
    }),
  });
  const clock = yield* Clock.Clock;
  yield* Effect.flatMap(WorkstreamDispatcher, (dispatcher) => dispatcher.runPass).pipe(
    Effect.provide(
      WorkstreamDispatcherLive.pipe(
        Layer.provide(
          Layer.mergeAll(
            // Isolated launches are not exercised here.
            Layer.mock(ThreadLaunchService.ThreadLaunchService)({}),
            Layer.mock(GitWorkflowService.GitWorkflowService)({}),
            Layer.mock(GitVcsDriver.GitVcsDriver)({}),
            Layer.mock(TerminalManager.TerminalManager)({}),
            Layer.mock(WorktreeSetupTracker.WorktreeSetupTracker)({}),
            Layer.mock(ProjectService.ProjectService)({}),
          ),
        ),
      ),
    ),
    Effect.provideService(Orchestrator.OrchestratorV2, recording),
    Effect.provide(ServerSettings.layerTest()),
    // A Clock is a class instance: its methods are not own properties, so delegate rather than spread.
    Effect.provideService(Clock.Clock, {
      monotonicTimeNanosUnsafe: () => clock.monotonicTimeNanosUnsafe(),
      monotonicTimeNanos: clock.monotonicTimeNanos,
      sleep: (duration) => clock.sleep(duration),
      currentTimeMillisUnsafe: () => atMs,
      currentTimeMillis: Effect.succeed(atMs),
      currentTimeNanosUnsafe: () => BigInt(atMs) * 1_000_000n,
      currentTimeNanos: Effect.succeed(BigInt(atMs) * 1_000_000n),
    }),
  );
  return attempted;
});

const verifyProgram = Effect.gen(function* () {
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const loomStore = yield* LoomStore.LoomStoreV2;
  const sql = yield* SqlClient.SqlClient;
  const failures: string[] = [];
  const check = (ok: boolean, detail: string) => {
    if (!ok) failures.push(detail);
  };

  const shell = yield* orchestrator.getShellSnapshot({ location: "active" });
  const threads = shell.threads.filter((thread) => thread.projectId === SEED.projectId);
  const byId = new Map(
    threads.flatMap((thread) =>
      thread.workstream === undefined ? [] : [[thread.id, startNode(thread.workstream)] as const],
    ),
  );
  const rows = threads.map((thread) => {
    const ws = thread.workstream;
    const expected = EXPECTED[thread.id];
    const column = ws === undefined ? "(no workstream)" : columnOf(ws, byId);
    check(expected !== undefined, `unexpected thread ${thread.id}`);
    check(
      column === expected?.column,
      `${thread.id}: column ${column}, expected ${expected?.column}`,
    );
    check(
      (ws?.attention ?? []).join(",") === (expected?.attention ?? ""),
      `${thread.id}: attention [${ws?.attention.join(",")}], expected [${expected?.attention ?? ""}]`,
    );
    check(
      thread.lineage.parentThreadId === (ws?.parentThreadId ?? null),
      `${thread.id}: lineage parent differs from the sidecar's`,
    );
    return {
      threadId: thread.id,
      column,
      attention: ws?.attention ?? [],
      parent: thread.lineage.parentThreadId,
      goalId: ws?.goalId ?? null,
      pendingRework: ws?.pendingRework ?? false,
      gateRounds: ws?.gateRounds ?? 0,
      lastOutcome: ws?.lastOutcome === null || ws === undefined ? null : ws.lastOutcome.outcome,
      synthesised: ws?.lastOutcome?.synthesised === true,
      reportPath: ws?.reportPath ?? null,
    };
  });
  check(rows.length === Object.keys(EXPECTED).length, `found ${rows.length} seeded threads`);
  const ws = (id: ThreadId) => threads.find((thread) => thread.id === id)?.workstream;
  check(ws(SEED.gateCoder)?.pendingRework === true, "gate coder holds no rework round");
  check(ws(SEED.gateSibling)?.pendingRework === false, "untouched gate sibling was reopened");
  check(ws(SEED.gateReviewer)?.lastOutcome?.decision === "loop", "reviewer did not loop");
  const reviewerRoutes = (yield* loomStore.getWorkstream(SEED.gateReviewer))?.lastRoutes ?? [];
  check(
    reviewerRoutes.length === 1 && reviewerRoutes[0]?.to === SEED.gateCoder,
    `reviewer's round traversed ${reviewerRoutes.length} siblings, expected the parser coder only`,
  );
  check(ws(SEED.quiescent)?.lastOutcome?.synthesised === true, "quiescent outcome not synthesised");
  check(ws(SEED.coderDone)?.reportPath != null, "done coder has no report");
  const settled = threads.find((thread) => thread.id === SEED.settledRoot);
  check(settled?.settledOverride === "settled", "settled root is not settled");
  const archived = yield* loomStore.getWorkstream(SEED.archivedRoot);
  check(archived !== null && archived.archivedAt !== null, "archived root is not archived");
  const stepOwners = (yield* loomStore.humanSteps.listOpen()).map((step) => step.threadId);
  check(
    [SEED.finishedRoot, SEED.settledRoot, SEED.archivedRoot].every((id) =>
      stepOwners.includes(id),
    ) && stepOwners.length === 3,
    `steps left for the human by [${stepOwners.join(", ")}]`,
  );
  check(ws(SEED.stagedRoot)?.kickoffBriefPath != null, "staged root has no brief");
  check(
    ws(SEED.heldPlanner)?.lastOutcome?.outcome === "awaiting_acceptance",
    "held planner did not hand back held",
  );

  const goal = yield* loomStore.goals.get(SEED.goalId);
  check(goal !== null && goal.tasks.length > 0, "goal or its task tree is missing");

  // Control cards on the root.
  const root = yield* orchestrator.getThreadProjection(SEED.root);
  const payloads = root.messages.flatMap((message) => message.loom?.controlPayload ?? []);
  const cards: ReadonlyArray<string> = payloads.map((payload) => payload.notice ?? payload.kind);
  check(
    payloads.filter((payload) => payload.kind === "digest").length === 1,
    "expected one digest",
  );
  check(
    payloads.some((payload) => payload.kind === "yield" && payload.synthesised === true),
    "expected a synthesised yield",
  );
  for (const notice of [
    "gate-rework",
    "gate-reverify",
    "brief-needed",
    "deadlock",
    "stall-nudge",
    "attention",
    "notify",
  ]) {
    check(cards.includes(notice), `missing ${notice} notice card`);
  }
  check(
    payloads.some(
      (payload) =>
        payload.notice === "attention" &&
        payload.items.some(
          (item) => item.threadId === SEED.heldPlanner && item.status === "awaiting_acceptance",
        ),
    ),
    "missing the held planner's notice",
  );

  // A real checkpoint ref per started thread (the Diff surface).
  const checkpoints: Record<string, number> = {};
  for (const row of rows.filter((entry) => entry.column !== "held" && entry.column !== "blocked")) {
    const projection = yield* orchestrator.getThreadProjection(row.threadId);
    const ready = projection.checkpoints.filter((checkpoint) => checkpoint.status === "ready");
    checkpoints[row.threadId] = ready.length;
    const cwd = projection.thread.worktreePath;
    const ref = ready.at(-1)?.ref;
    check(
      cwd !== null &&
        ref !== undefined &&
        NodeChildProcess.spawnSync("git", ["rev-parse", "--verify", "--quiet", ref], { cwd })
          .status === 0,
      `${row.threadId}: no resolvable checkpoint ref`,
    );
  }

  // Inert on boot: no outbox work, and nothing 3b's dispatcher pass (the startup pass and every
  // tick) would send — now, or a day on, when every grace window and brief-needed rung has passed.
  const [outbox] = yield* sql<{ open: number }>`
    SELECT count(*) AS open FROM orchestration_v2_effect_outbox WHERE status IN ('pending', 'running')
  `;
  check(outbox?.open === 0, `${outbox?.open} effects pending in the outbox`);
  const nowMs = Date.now();
  const owed = {
    now: yield* dispatcherWouldSend(nowMs),
    dayLater: yield* dispatcherWouldSend(nowMs + 24 * 60 * 60 * 1000),
  };
  for (const [when, commands] of Object.entries(owed))
    check(commands.length === 0, `re-drive would send on boot (${when}): ${commands.join(", ")}`);

  yield* Console.log(
    JSON.stringify(
      { ok: failures.length === 0, failures, goal: goal?.title, threads: rows, cards, checkpoints },
      null,
      2,
    ),
  );
  if (failures.length > 0) return yield* Effect.fail(new Error(failures.join("\n")));
});

const main = Effect.gen(function* () {
  const config = yield* buildSeedConfig;
  yield* verifyProgram.pipe(
    Effect.provide(seedRuntimeLayer(config, seedDatabaseLayer(config), { runEffectWorker: false })),
  );
}).pipe(
  Effect.provide(NodeServices.layer),
  Effect.provideService(References.MinimumLogLevel, "Error"),
);

if (import.meta.main) {
  NodeRuntime.runMain(main);
}
