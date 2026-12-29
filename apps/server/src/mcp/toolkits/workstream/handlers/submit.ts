/**
 * `workstream_submit`: writes the report, dispatches `thread.work.submit` and echoes the route the arm
 * committed, so "yielded" and rework read as NOT done. Every refusal, the arm's own (terminal thread,
 * reserved outcome, a completion erasing a hold) included, comes before writing, so a refused submit
 * never replaces the record; each gate round has its own file.
 */
import {
  gateLoopTargetsOf,
  holdErasedByCompletion,
  humanStepEntries,
  humanStepsRefusal,
  routeWorkSubmit,
  workSubmitRefusal,
} from "@t3tools/shared/workstreamGraph";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";

import { renderOpenBranch } from "../../../../loom/goals/goalTaskRender.ts";
import { resolveThreadAnchor } from "../../../../loom/goals/goalTaskTree.ts";
import * as LoomStore from "../../../../loom/projection/LoomStore.ts";
import * as PendingSteering from "../../../../loom/steering/pendingSteering.ts";
import { humanSpokeInTurn } from "../../../../loom/orchestration/turns.ts";
import {
  NO_RESPONSE_BLOCK,
  SUBMIT_REFUSED_WHILE_HELD,
  SUBMIT_REFUSED_WHILE_RAISED,
} from "../../../../loom/prompt/prose.ts";
import { formatWakeTimestamp } from "../../../../loom/orchestration/dispatcher/wakes.ts";
import {
  appendWorkstreamReport,
  readWorkstreamReportAt,
  REPORT_ADDITION_HEADING,
  repeatsReport,
  reportAboveLastAddition,
  reportResponse,
  writeWorkstreamReport,
} from "../../../../loom/workstream/report.ts";
import { resolveThreadRef } from "../../../../loom/workstream/threadResolve.ts";
import * as Orchestrator from "../../../../orchestration-v2/Orchestrator.ts";
import { isBlockingRun, loomStandingRow } from "../../../../orchestration-v2/Orchestrator.loom.ts";
import type { WorkstreamCaller } from "../authorisation.ts";
import type { LoomToolInput } from "../defs.ts";
import { requestKey, stableCommandId } from "../idempotency.ts";
import {
  HELD_AGAIN_ECHO,
  renderSubmitOutcome,
  REPORT_ADDITION_ECHO,
  REPORT_REPEAT_REFUSAL,
  ROOT_REPORT_REPEAT_REFUSAL,
  SUBMIT_REFUSED_WHILE_UNREAD,
} from "../render.ts";
import { asToolError, committed, dispatch, fail, nowIso } from "./shared.ts";

export const workstreamSubmit = Effect.fn("LoomToolkit.workstreamSubmit")(function* (
  input: LoomToolInput<"workstream_submit">,
  caller: WorkstreamCaller,
) {
  if (input.markdown.trim().length === 0) return yield* fail("markdown is required.");
  if (reportResponse(input.markdown).source !== "block") return yield* fail(NO_RESPONSE_BLOCK);
  const outcome = input.outcome?.trim();
  if (outcome === "") return yield* fail("outcome must be a non-empty string when present.");
  const contested = input.contested?.map((entry) => entry.trim());
  if (contested?.some((entry) => entry.length === 0))
    return yield* fail("contested must be an array of non-empty strings.");
  if (input.counts !== undefined && (input.counts.mustFix < 0 || input.counts.niceToHave < 0))
    return yield* fail("counts must be { mustFix, niceToHave } with non-negative integers.");

  const store = yield* LoomStore.LoomStoreV2;
  const stored = yield* asToolError(store.getWorkstream(caller.threadId));
  if (stored === null)
    return yield* fail(
      `Thread ${caller.threadId} is not a workstream thread; there is nothing to submit to.`,
    );
  // A finished root with a later turn hands back as an unfinished one does.
  const row = yield* asToolError(loomStandingRow(store, stored));
  // The arm's own routing, mirrored to refuse before a report is written and to name a round's file.
  const tree = yield* asToolError(store.listWorkstreamTree(row.rootThreadId));
  const asNode = (node: typeof row) => ({ ...node, id: node.threadId });
  const siblings = gateLoopTargetsOf(row);
  const rework = input.rework?.map((ref) => resolveThreadRef(ref, new Set(siblings)));
  const routing = routeWorkSubmit(asNode(row), tree.map(asNode), outcome ?? "done", rework);
  const stepsRefusal = humanStepsRefusal(row, routing.decision, input.humanSteps ?? []);
  if (stepsRefusal !== null) return yield* fail(stepsRefusal);
  const humanSteps = humanStepEntries(input.humanSteps ?? []);
  const section = Effect.map(
    nowIso,
    (at) => `\n\n${REPORT_ADDITION_HEADING}${formatWakeTimestamp(at)}\n\n${input.markdown}`,
  );
  const addToReport = Effect.fnUntraced(function* (reportPath: string) {
    const fs = yield* FileSystem.FileSystem;
    const report = yield* asToolError(fs.readFileString(reportPath));
    if (repeatsReport(report, input.markdown))
      return yield* fail(
        row.parentThreadId === null ? ROOT_REPORT_REPEAT_REFUSAL : REPORT_REPEAT_REFUSAL,
      );
    yield* asToolError(appendWorkstreamReport(caller.threadId, reportPath, yield* section));
    return reportPath;
  });
  // A finished child a human has written to since it finished adds to its report: no event, so
  // nothing behind it moves and its parent is not told (a gate rework round still routes).
  if (
    row.outcome === "done" &&
    row.reportPath !== null &&
    !(row.pendingRework && routing.decision === "loop") &&
    (yield* asToolError(store.humanSpokeSinceOutcome(caller.threadId)))
  )
    return `${REPORT_ADDITION_ECHO}\nReport: ${yield* addToReport(row.reportPath)}`;
  const refusal = workSubmitRefusal(
    asNode(row),
    outcome ?? "done",
    routing.decision,
    false,
    rework,
  );
  if (refusal !== null) return yield* fail(refusal);
  const held = row.attention.includes("awaiting_acceptance");
  const completes = routing.decision === "terminal" || routing.decision === "resolve";
  const humanInTurn =
    held && (completes || outcome === "awaiting_acceptance")
      ? yield* Orchestrator.OrchestratorV2.pipe(
          Effect.flatMap((orchestrator) =>
            orchestrator.getThreadRecords(caller.threadId, ["runs", "messages"], {
              messageRoles: ["user"],
            }),
          ),
          Effect.map(({ runs, messages }) => humanSpokeInTurn(runs, messages)),
          asToolError,
        )
      : false;
  const erased = holdErasedByCompletion({
    attention: row.attention,
    decision: routing.decision,
    humanInTurn,
  });
  if (erased !== null)
    return yield* fail(
      erased === "awaiting_acceptance" ? SUBMIT_REFUSED_WHILE_HELD : SUBMIT_REFUSED_WHILE_RAISED,
    );
  // A root's completion speaks for everything sent to it. Only the run in progress counts: a stash
  // an earlier cut turn left behind is not about to be read.
  if (completes && row.parentThreadId === null) {
    const unread = yield* PendingSteering.read(caller.threadId);
    if (unread !== null) {
      const { runs } = yield* Orchestrator.OrchestratorV2.pipe(
        Effect.flatMap((orchestrator) => orchestrator.getThreadRecords(caller.threadId, ["runs"])),
        asToolError,
      );
      if (runs.some((run) => run.id === unread.runId && isBlockingRun(run)))
        return yield* fail(SUBMIT_REFUSED_WHILE_UNREAD);
    }
  }
  // A root handing back again keeps its earlier report above the new section. Once its mark is
  // cleared, the new section takes the place of the one that mark was made with.
  const remarks = stored.outcome !== null && row.outcome === null;
  const above =
    row.parentThreadId === null && row.reportPath !== null && !remarks
      ? Option.match(yield* readWorkstreamReportAt(row.reportPath), {
          onNone: () => "",
          onSome: reportAboveLastAddition,
        })
      : "";
  const recordReport =
    remarks && row.reportPath !== null
      ? addToReport(row.reportPath)
      : asToolError(
          writeWorkstreamReport(
            caller.threadId,
            above === "" ? input.markdown : `${above}${yield* section}`,
            routing.decision === "loop" ? routing.round : undefined,
          ),
        );
  // A held hand-back repeated in a round the human is correcting: the record is refreshed, and the
  // parent, already pointed at this thread, is told nothing.
  if (held && outcome === "awaiting_acceptance" && humanInTurn) {
    yield* recordReport;
    return HELD_AGAIN_ECHO;
  }

  const reportPath = yield* recordReport;
  const result = yield* dispatch({
    type: "thread.work.submit",
    commandId: stableCommandId(caller, yield* requestKey(undefined), "workstream-submit"),
    threadId: caller.threadId,
    createdAt: yield* nowIso,
    reportPath,
    ...(outcome === undefined ? {} : { outcome }),
    ...(rework === undefined ? {} : { rework }),
    ...(contested === undefined ? {} : { contested }),
    ...(input.counts === undefined ? {} : { counts: input.counts }),
    ...(humanSteps.length === 0 ? {} : { humanSteps }),
  });
  const recorded = committed(result, "thread.outcome-recorded")[0];
  const routes = committed(result, "thread.route-taken");
  const listed = committed(result, "thread.human-steps-listed")[0]?.payload.steps.length ?? 0;
  const decision = recorded?.payload.decision ?? routing.decision;
  const echo = renderSubmitOutcome({
    decision,
    outcome: outcome ?? "done",
    root: row.parentThreadId === null,
    humanSteps: { listed, already: humanSteps.length - listed },
    round: recorded?.payload.round ?? routing.round,
    siblings,
    reopened: routes.flatMap((route) => (route.payload.kind === "loop" ? [route.payload.to] : [])),
    ...(routes[0]?.payload.kind === "loop"
      ? { leg: "rework" as const }
      : routes[0]?.payload.kind === "loop-back"
        ? { leg: "reverify" as const }
        : {}),
  });
  const goal =
    row.goalId === null || row.anchorTaskId === null || !COMPLETING.has(decision)
      ? null
      : yield* asToolError(store.goals.get(row.goalId));
  const anchor = goal === null ? null : resolveThreadAnchor(goal.tasks, row.anchorTaskId);
  const open = anchor === null ? "" : renderOpenBranch(anchor);
  return `${echo}\nReport: ${reportPath}${
    open === ""
      ? ""
      : `\n\nStill open in your branch; your parent's notice of your completion lists these lines:\n${open}`
  }`;
});

/** Decisions whose route ends in the parent's child-done notice (a gate loop resolves later). */
const COMPLETING = new Set<string>(["terminal", "resolve", "loop"]);
