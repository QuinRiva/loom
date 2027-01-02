/**
 * Loom's WebSocket RPC handlers, spliced into `ws.ts`'s RPC group by ONE marked line
 * (`...(yield* makeLoomWsHandlers)`). The Rpc members are `packages/contracts/src/rpc.loom.ts`, the
 * scopes a marked block in `auth/RpcAuthorization.ts`. Goal writes publish on `LoomGoalBroadcast`.
 */
import { GoalTaskId, type GoalId } from "@t3tools/contracts/baseSchemas";
import type { LoomContextUsageInput } from "@t3tools/contracts/contextUsage.loom";
import type { LoomGoal } from "@t3tools/contracts/orchestrationV2.loom";
import type {
  UsageLimitSourceLoginFinishInput,
  UsageLimitSourceLoginStartInput,
} from "@t3tools/contracts/providerUsageLimits";
import {
  LOOM_WS_METHODS,
  LoomWsMethodError,
  type LoomConsultCancelInput,
  type LoomGoalTaskEditInput,
  type LoomGoalGetInput,
  type LoomGoalUpdateInput,
  type LoomHumanStepsClosedInput,
  type LoomMobileApkUrlInput,
  type LoomPromptCaptureInput,
  type LoomReviewAuthorshipInput,
  type LoomReviewEditsInput,
  type LoomReviewDiffInput,
  type LoomReviewFileContentsInput,
  type LoomReviewIntervalsInput,
  type LoomReviewLineHistoryInput,
  type LoomThreadHistoryInput,
  type LoomThreadShellInput,
  type LoomThreadSpendInput,
  type LoomTopSpendInput,
} from "@t3tools/contracts/rpc.loom";
import type {
  CodeQueryInput,
  DocumentQueryAuthorInput,
  DocumentQueryInput,
  DocumentQueryPromoteInput,
  HandoffDraftInput,
  RetroDraftInput,
} from "@t3tools/contracts/server";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import type * as Path from "effect/Path";
import * as Struct from "effect/Struct";

import type { AuthenticatedSession } from "../auth/EnvironmentAuth.ts";
import { ServerConfig } from "../config.ts";
import { OrchestratorV2 } from "../orchestration-v2/Orchestrator.ts";
import type { ProjectStoreV2 } from "../orchestration-v2/ProjectStore.ts";
import type { WorkspaceFileSystem } from "../workspace/WorkspaceFileSystem.ts";
import { contextUsageReport } from "./context-viz/contextUsageReport.ts";
import * as LoomDeploy from "./deploy/LoomDeploy.ts";
import { lookupDocumentQueryAuthor } from "./query/documentAuthor.ts";
import { askCodeQuery } from "./query/codeQuery.ts";
import { askDocumentQuery, promoteDocumentQuery } from "./query/documentQuery.ts";
import { LoomUsageLedger } from "./economics/LoomUsageLedger.ts";
import { makeLoomSpendTable } from "./economics/SpendTable.ts";
import { buildHandoffDraftTurnStart, launchDraftFork } from "./handoff/handoffDraft.ts";
import { launchRetro, RETRO_RUNS_DIR } from "./handoff/retroDraft.ts";
import { goalShellItem, LoomGoalBroadcast } from "./projection/LoomGoalBroadcast.ts";
import { promptCapturePathsOf } from "./loomPaths.ts";
import { validateGoalTaskText } from "./goals/goalTaskMarkdown.ts";
import { findGoalTask, flattenGoalTasks } from "./goals/goalTaskTree.ts";
import { LoomThreadConsult } from "./workstream/consult.ts";
import { ReviewSnapshotService } from "./review/ReviewSnapshotService.ts";
import { ReviewAuthorship } from "./review/ReviewAuthorship.ts";
import { UsageLimitSources } from "../usage/UsageLimitSources.ts";
import { type LoomStoreError, LoomStoreV2 } from "./projection/LoomStore.ts";

/** The connection's session, which `ws.ts` provides per connection for methods acting as the caller. */
export class LoomWsSession extends Context.Service<LoomWsSession, AuthenticatedSession>()(
  "t3/loom/wsMethods/LoomWsSession",
) {}

export const makeLoomWsHandlers = Effect.gen(function* () {
  const loomStore = yield* LoomStoreV2;
  const broadcast = yield* LoomGoalBroadcast;
  const random = yield* SecureRandom.SecureRandom;
  const usageLedger = yield* LoomUsageLedger;
  const spendTable = yield* makeLoomSpendTable;
  const consult = yield* LoomThreadConsult;
  const usageLimitSources = yield* UsageLimitSources;
  const reviewSnapshots = yield* ReviewSnapshotService;
  const reviewAuthorship = yield* ReviewAuthorship;
  const orchestrator = yield* OrchestratorV2;
  const deploy = yield* LoomDeploy.LoomDeploy;
  const session = yield* LoomWsSession;
  const draftServices = yield* Effect.context<
    OrchestratorV2 | LoomStoreV2 | SecureRandom.SecureRandom
  >();
  const queryServices = yield* Effect.context<
    | OrchestratorV2
    | LoomStoreV2
    | SecureRandom.SecureRandom
    | ProjectStoreV2
    | WorkspaceFileSystem
    | ServerConfig
    | FileSystem.FileSystem
    | Path.Path
    | ReviewAuthorship
  >();

  const fail = (method: string, message: string, cause?: unknown) =>
    new LoomWsMethodError({ method, message, ...(cause === undefined ? {} : { cause }) });

  /** Load the live goal, apply `write`, publish the result, answer it. */
  const goalWrite = Effect.fn("wsMethods.goalWrite")(
    function* (
      method: string,
      goalId: GoalId,
      write: (goal: LoomGoal) => Effect.Effect<unknown, LoomStoreError | LoomWsMethodError>,
    ) {
      const current = yield* loomStore.goals.get(goalId);
      if (current === null || current.deletedAt !== null) {
        return yield* fail(method, `Goal ${goalId} was not found.`);
      }
      // A refused write may come from a stale view: send the goal as it stands so the client catches up.
      yield* write(current).pipe(Effect.tapError(() => broadcast.publish(goalShellItem(current))));
      const goal = (yield* loomStore.goals.get(goalId))!;
      yield* broadcast.publish(goalShellItem(goal));
      return { goal: Struct.omit(goal, ["deletedAt"]) };
    },
    (effect, method) =>
      effect.pipe(
        Effect.catchTags({
          LoomStoreError: (cause) => Effect.fail(fail(method, `${method} failed.`, cause)),
        }),
      ),
  );

  const reviewRead =
    (method: string) =>
    <A, E extends { readonly message: string }>(effect: Effect.Effect<A, E>) =>
      effect.pipe(Effect.mapError((cause) => fail(method, cause.message, cause)));

  return {
    [LOOM_WS_METHODS.goalGet]: (input: LoomGoalGetInput) =>
      loomStore.goals.get(input.goalId).pipe(
        Effect.map((goal) => ({
          goal: goal === null || goal.deletedAt !== null ? null : Struct.omit(goal, ["deletedAt"]),
        })),
        Effect.mapError((cause) =>
          fail(LOOM_WS_METHODS.goalGet, `${LOOM_WS_METHODS.goalGet} failed.`, cause),
        ),
      ),
    [LOOM_WS_METHODS.humanStepsClosed]: ({ limit }: LoomHumanStepsClosedInput) =>
      loomStore.humanSteps.listClosed(limit ?? 50).pipe(
        Effect.map((steps) => ({ steps })),
        Effect.mapError((cause) =>
          fail(
            LOOM_WS_METHODS.humanStepsClosed,
            `${LOOM_WS_METHODS.humanStepsClosed} failed.`,
            cause,
          ),
        ),
      ),
    [LOOM_WS_METHODS.goalUpdate]: (input: LoomGoalUpdateInput) =>
      goalWrite(LOOM_WS_METHODS.goalUpdate, input.goalId, (goal) =>
        input.title === undefined && input.description === undefined && input.slug === undefined
          ? Effect.fail(
              fail(
                LOOM_WS_METHODS.goalUpdate,
                "Provide at least one of title, description or slug.",
              ),
            )
          : loomStore.goals.upsert({
              id: goal.id,
              projectId: goal.projectId,
              slug: input.slug ?? goal.slug,
              title: input.title ?? goal.title,
              description: input.description ?? goal.description,
            }),
      ),
    // The Tasks panel: one task per edit against the current tree, never its own possibly stale copy.
    [LOOM_WS_METHODS.goalTaskEdit]: ({ goalId, edit }: LoomGoalTaskEditInput) =>
      goalWrite(LOOM_WS_METHODS.goalTaskEdit, goalId, (goal) =>
        Effect.gen(function* () {
          const refuse = (message: string) => fail(LOOM_WS_METHODS.goalTaskEdit, message);
          const textError = "text" in edit ? validateGoalTaskText(edit.text) : undefined;
          if (textError !== undefined) return yield* refuse(textError);
          const gone = (taskId: string) => refuse(`Task ${taskId} is no longer in this goal.`);
          if (edit._tag === "add") {
            const siblings =
              edit.parentTaskId === null
                ? goal.tasks
                : findGoalTask(goal.tasks, edit.parentTaskId)?.children;
            if (siblings === undefined) return yield* gone(edit.parentTaskId!);
            return yield* loomStore.tasks.upsert({
              goalId,
              id: GoalTaskId.make(yield* random.uuidV4()),
              parentTaskId: edit.parentTaskId,
              text: edit.text,
              done: false,
              position: Math.max(-1, ...siblings.map((task) => task.position)) + 1,
            });
          }
          const task = findGoalTask(goal.tasks, edit.taskId);
          if (task === null) return yield* gone(edit.taskId);
          if (edit._tag === "remove") {
            const seen = new Set(edit.seenTaskIds);
            if (flattenGoalTasks([task]).some((each) => !seen.has(each.id)))
              return yield* refuse(
                `"${task.text}" has subtasks added since this view loaded, so nothing was removed. Check them and try again.`,
              );
            return yield* loomStore.tasks.markDeleted(goalId, task.id);
          }
          return yield* loomStore.tasks.upsert({
            goalId,
            id: task.id,
            parentTaskId: task.parentTaskId,
            position: task.position,
            text: edit._tag === "rename" ? edit.text : task.text,
            done: edit._tag === "setDone" ? edit.done : task.done,
          });
        }),
      ),
    // `/handoff`: a hidden `handoff-drafter` fork of the source, kicked off on the explanation.
    [LOOM_WS_METHODS.handoffDraft]: (input: HandoffDraftInput) =>
      launchDraftFork({
        method: LOOM_WS_METHODS.handoffDraft,
        verb: "handed off",
        sourceThreadId: input.sourceThreadId,
        build: (fork) => buildHandoffDraftTurnStart({ ...fork, explanation: input.explanation }),
      }).pipe(
        Effect.map((drafterThreadId) => ({ drafterThreadId })),
        Effect.provideContext(draftServices),
      ),
    // `/retro`: a fresh, visible `retro-reviewer` root over the source's whole tree.
    [LOOM_WS_METHODS.retroDraft]: (input: RetroDraftInput) =>
      launchRetro({
        sourceThreadId: input.sourceThreadId,
        focus: input.focus,
        runsDir: RETRO_RUNS_DIR,
      }).pipe(
        Effect.map((reviewerThreadId) => ({ reviewerThreadId })),
        Effect.provideContext(draftServices),
      ),
    // Query: a question about a passage, in the author's read-only query thread for this revision.
    [LOOM_WS_METHODS.documentQuery]: (input: DocumentQueryInput) =>
      askDocumentQuery(input).pipe(Effect.provideContext(queryServices)),
    // The Query card's pre-flight: which thread a Query on this document forks.
    [LOOM_WS_METHODS.documentQueryAuthor]: (input: DocumentQueryAuthorInput) =>
      lookupDocumentQueryAuthor(input).pipe(Effect.provideContext(queryServices)),
    // Query author: a question about committed lines, in their author's read-only query thread.
    [LOOM_WS_METHODS.codeQuery]: (input: CodeQueryInput) =>
      askCodeQuery(input).pipe(Effect.provideContext(queryServices)),
    // Promote: a human turn asking the query thread to distil one exchange for the author.
    [LOOM_WS_METHODS.documentQueryPromote]: (input: DocumentQueryPromoteInput) =>
      promoteDocumentQuery(input).pipe(Effect.provideContext(queryServices)),
    // 3d-4 — seam 11's spend reads.
    [LOOM_WS_METHODS.threadSpend]: (input: LoomThreadSpendInput) =>
      usageLedger
        .threadSpend(input.threadIds)
        .pipe(Effect.map((spend) => ({ spend: Object.fromEntries(spend) }))),
    [LOOM_WS_METHODS.topSpend]: (input: LoomTopSpendInput) => spendTable.topSpend(input),
    // The node timeline's event history (outcomes with their reports, flags, routes).
    [LOOM_WS_METHODS.threadHistory]: (input: LoomThreadHistoryInput) =>
      loomStore.history(input.threadId).pipe(
        Effect.map((entries) => ({ entries })),
        Effect.mapError((cause) =>
          fail(LOOM_WS_METHODS.threadHistory, `${LOOM_WS_METHODS.threadHistory} failed.`, cause),
        ),
      ),
    // The consult card's Stop: the asker's tool call fails with the stop sentence and carries on.
    [LOOM_WS_METHODS.consultCancel]: (input: LoomConsultCancelInput) =>
      consult.cancel(input.consultId).pipe(Effect.map((stopped) => ({ stopped }))),
    // The Prompt button: each captured-prompt path, or null while that file is absent.
    [LOOM_WS_METHODS.promptCapture]: Effect.fn("wsMethods.promptCapture")(function* (
      input: LoomPromptCaptureInput,
    ) {
      const fileSystem = yield* FileSystem.FileSystem;
      const { latest, first } = promptCapturePathsOf(yield* ServerConfig, input.threadId);
      const present = (path: string) =>
        fileSystem.exists(path).pipe(
          Effect.orElseSucceed(() => false),
          Effect.map((exists) => (exists ? path : null)),
        );
      return { latest: yield* present(latest), first: yield* present(first) };
    }),
    // Thread search opens an archived root, which the shell stream does not carry.
    [LOOM_WS_METHODS.threadShell]: (input: LoomThreadShellInput) =>
      orchestrator.getThreadShell(input.threadId).pipe(
        Effect.map((thread) => ({ thread })),
        Effect.mapError((cause) =>
          fail(LOOM_WS_METHODS.threadShell, `${LOOM_WS_METHODS.threadShell} failed.`, cause),
        ),
      ),
    // The hub login reminder's Log in… dialog.
    [LOOM_WS_METHODS.usageLimitSourceLoginStart]: (input: UsageLimitSourceLoginStartInput) =>
      usageLimitSources.loginStart(input),
    [LOOM_WS_METHODS.usageLimitSourceLoginFinish]: (input: UsageLimitSourceLoginFinishInput) =>
      usageLimitSources.loginFinish(input),
    // Change review: the Diff panel's "Since your message" and "Earlier" entries.
    [LOOM_WS_METHODS.reviewIntervals]: (input: LoomReviewIntervalsInput) =>
      reviewRead(LOOM_WS_METHODS.reviewIntervals)(reviewSnapshots.listIntervals(input.threadId)),
    [LOOM_WS_METHODS.reviewDiff]: (input: LoomReviewDiffInput) =>
      reviewRead(LOOM_WS_METHODS.reviewDiff)(reviewSnapshots.diff(input)),
    [LOOM_WS_METHODS.reviewFileContents]: (input: LoomReviewFileContentsInput) =>
      reviewRead(LOOM_WS_METHODS.reviewFileContents)(reviewSnapshots.fileContents(input)),
    [LOOM_WS_METHODS.reviewAuthorship]: (input: LoomReviewAuthorshipInput) =>
      reviewRead(LOOM_WS_METHODS.reviewAuthorship)(reviewAuthorship.authorship(input)),
    [LOOM_WS_METHODS.reviewLineHistory]: (input: LoomReviewLineHistoryInput) =>
      reviewRead(LOOM_WS_METHODS.reviewLineHistory)(reviewAuthorship.lineHistory(input)),
    [LOOM_WS_METHODS.reviewEdits]: (input: LoomReviewEditsInput) =>
      reviewRead(LOOM_WS_METHODS.reviewEdits)(reviewAuthorship.edits(input)),
    // Context-viz experiment: the thread's pi session file, attributed per call and item.
    [LOOM_WS_METHODS.contextUsage]: (input: LoomContextUsageInput) =>
      contextUsageReport(input.threadId).pipe(
        Effect.provideService(OrchestratorV2, orchestrator),
        Effect.map((report) => ({ report })),
        Effect.mapError((cause) =>
          fail(LOOM_WS_METHODS.contextUsage, `${LOOM_WS_METHODS.contextUsage} failed.`, cause),
        ),
      ),
    // Loom deploys: the Deploy control, the toasts and every client's view of the stage.
    [LOOM_WS_METHODS.subscribeDeploy]: () => deploy.events,
    [LOOM_WS_METHODS.startDeploy]: () =>
      deploy.start(session.sessionId).pipe(
        Effect.catchTags({
          LoomDeployRefusal: (cause) =>
            Effect.fail(fail(LOOM_WS_METHODS.startDeploy, cause.reason, cause)),
        }),
      ),
    [LOOM_WS_METHODS.cancelDeploy]: () =>
      deploy.cancel.pipe(
        Effect.catchTags({
          LoomDeployRefusal: (cause) =>
            Effect.fail(fail(LOOM_WS_METHODS.cancelDeploy, cause.reason, cause)),
        }),
      ),
    // Phone app updates: the home notice and Settings → About, then the tap that downloads.
    [LOOM_WS_METHODS.subscribeMobileApp]: () => deploy.mobileApp,
    [LOOM_WS_METHODS.mobileApkUrl]: (input: LoomMobileApkUrlInput) =>
      deploy.mobileApkUrl(input.sha).pipe(
        Effect.catchTags({
          LoomDeployRefusal: (cause) =>
            Effect.fail(fail(LOOM_WS_METHODS.mobileApkUrl, cause.reason, cause)),
        }),
      ),
  };
});
