/**
 * The `linked_*` tools: hand-off, notify, consult and search on a thread of a machine the human has
 * linked (plans/cross-environment-threads/on-demand-tools.mdx). Each calls that machine's hidden
 * `loom_link_*` tool through `callLinked` and records the crossing here as its local tool does.
 */
import {
  LOOM_LINK_CONSULT_TOOL,
  LOOM_LINK_HANDOFF_TOOL,
  LOOM_LINK_NOTIFY_TOOL,
  LOOM_LINK_SEARCH_TOOL,
  LoomLinkConsultCancelResult,
  LoomLinkConsultPollResult,
  LoomLinkConsultStartResult,
  LoomLinkHandoffResult,
  LoomLinkNotifyResult,
  LoomLinkSearchResult,
} from "@t3tools/contracts/loomLink.loom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type * as Schema from "effect/Schema";

import { callLinked, linkFailure } from "../../../../loom/link/LoomLinkClient.ts";
import * as LoomStore from "../../../../loom/projection/LoomStore.ts";
import {
  NOTIFY_PAIR_HOURLY_CAP,
  NOTIFY_PAIR_WINDOW_MS,
} from "../../../../orchestration-v2/Orchestrator.loom.ts";
import * as ProjectService from "../../../../project/ProjectService.ts";
import * as RepositoryIdentityResolver from "../../../../project/RepositoryIdentityResolver.ts";
import type { WorkstreamCaller } from "../authorisation.ts";
import type { LoomToolInput } from "../defs.ts";
import { requestKey } from "../idempotency.ts";
import {
  renderConsultCandidates,
  renderHandoffDuplicates,
  renderLinkedHandoff,
  renderLinkedHandoffNoProject,
  renderLinkedThreadSearch,
  renderNotifyCandidates,
  renderNotifyDisposition,
} from "../render.ts";
import { consultQuestion, recordConsult } from "./consult.ts";
import { handoffText, recordHandoff } from "./goalHandoff.ts";
import { capReached, notifyIds, notifyMessage } from "./notify.ts";
import { asToolError, dispatch, fail, nowIso, requireShell } from "./shared.ts";

/** A new goal and root on the linked machine, in `project` there or the one holding this repository. */
export const linkedGoalHandoff = Effect.fn("LoomToolkit.linkedGoalHandoff")(function* (
  { environment, ...input }: LoomToolInput<"linked_goal_handoff">,
  caller: WorkstreamCaller,
) {
  const { title, brief, description } = yield* handoffText(input);
  const self = yield* requireShell(caller.threadId);
  const workstream = yield* asToolError(
    Effect.flatMap(LoomStore.LoomStoreV2, (store) => store.getWorkstream(caller.threadId)),
  );
  const projectRef = input.project?.trim() || undefined;
  const key = yield* requestKey(input.clientRequestId);
  // Unnamed, the project there is the one holding this project's repository.
  const repositoryKey =
    projectRef !== undefined
      ? undefined
      : yield* Effect.flatMap(ProjectService.ProjectService, (projects) =>
          projects.getById(self.projectId),
        ).pipe(
          Effect.map(Option.getOrUndefined),
          Effect.flatMap((project) =>
            project === undefined
              ? Effect.undefined
              : Effect.flatMap(RepositoryIdentityResolver.RepositoryIdentityResolver, (resolver) =>
                  resolver.resolve(project.workspaceRoot),
                ).pipe(Effect.map((identity) => identity?.canonicalKey)),
          ),
          // A repository Git cannot read now is unknown, as an unreadable project is.
          Effect.orElseSucceed(() => undefined),
        );
  const { machine, result } = yield* callLinked(
    caller,
    environment,
    LOOM_LINK_HANDOFF_TOOL,
    {
      title,
      brief,
      description,
      ...(projectRef === undefined ? {} : { project: projectRef }),
      ...(repositoryKey === undefined ? {} : { repositoryKey }),
      ...(input.notDuplicateOf?.length ? { notDuplicateOf: input.notDuplicateOf } : {}),
      // Scoped to this thread's session there, as a local key is here.
      clientRequestId: `${caller.scope.requestNamespace}:${key}`,
    },
    LoomLinkHandoffResult,
  );
  if (result.outcome === "no-project")
    return yield* fail(
      renderLinkedHandoffNoProject({
        ...result,
        machine: machine.label,
        project: projectRef,
        repositoryKey,
      }),
    );
  if (result.outcome === "duplicates")
    return yield* fail(renderHandoffDuplicates(result.duplicates, machine.label));
  yield* recordHandoff(caller, workstream, key, {
    goalId: result.goalId,
    threadId: result.threadId,
    environment: { ...machine, title: result.title },
  });
  return renderLinkedHandoff(machine, result);
});

/**
 * A message to a thread on the linked machine, sent there first and then recorded here
 * (best-effort, never failing a sent message). The cap is the sender's send log, which counts
 * sends to other machines: the targets it is capped for travel with the message and are refused
 * there once the name is resolved.
 */
export const linkedNotifyThread = Effect.fn("LoomToolkit.linkedNotifyThread")(function* (
  { environment, ...input }: LoomToolInput<"linked_notify_thread">,
  caller: WorkstreamCaller,
) {
  const message = yield* notifyMessage(input.message, true);
  const self = yield* requireShell(caller.threadId);
  const since = DateTime.toEpochMillis(yield* DateTime.now) - NOTIFY_PAIR_WINDOW_MS;
  const sends = (yield* asToolError(
    Effect.flatMap(LoomStore.LoomStoreV2, (store) => store.getWorkstream(caller.threadId)),
  ))?.notifySendLog.filter((entry) => Date.parse(entry.at) >= since);
  const cappedThreadIds = [
    ...Map.groupBy(sends ?? [], (entry) => entry.targetThreadId).entries(),
  ].flatMap(([threadId, entries]) => (entries.length >= NOTIFY_PAIR_HOURLY_CAP ? [threadId] : []));
  const recordId = yield* requestKey(undefined);
  const { machine, result } = yield* callLinked(
    caller,
    environment,
    LOOM_LINK_NOTIFY_TOOL,
    {
      ...input,
      message,
      senderRole: self.workstream?.role ?? null,
      recordId,
      ...(cappedThreadIds.length === 0 ? {} : { cappedThreadIds }),
    },
    LoomLinkNotifyResult,
  );
  if (result.status === "candidates")
    return renderNotifyCandidates(result.candidates, machine.label);
  if (result.status === "capped")
    return yield* fail(capReached(caller.threadId, result.targetThreadId, machine.label));
  yield* dispatch({
    type: "thread.peer-message.record",
    commandId: notifyIds(recordId).record,
    threadId: caller.threadId,
    createdAt: yield* nowIso,
    recordId,
    targetThreadId: result.targetThreadId,
    targetTitle: result.targetTitle || result.targetThreadId,
    message,
    framedMessage: result.framedMessage,
    targetEnvironment: { environmentId: machine.environmentId, label: machine.label },
  }).pipe(
    Effect.catch((cause) =>
      Effect.logWarning("loom.notify.linked-record-failed", { recordId, cause }),
    ),
  );
  return renderNotifyDisposition({ ...result, machine: machine.label });
});

/**
 * A consult of a thread on the linked machine: started there, then polled (each poll waits there
 * at most 30 seconds) until answered. Stopping the asker's turn cancels it there.
 */
export const linkedConsultThread = Effect.fn("LoomToolkit.linkedConsultThread")(function* (
  { environment, ...input }: LoomToolInput<"linked_consult_thread">,
  caller: WorkstreamCaller,
) {
  const question = yield* consultQuestion(input.question);
  const startedAt = yield* DateTime.now;
  const self = yield* requireShell(caller.threadId);
  const { machine, result: started } = yield* callLinked(
    caller,
    environment,
    LOOM_LINK_CONSULT_TOOL,
    { action: "start", ...input, question, askerRole: self.workstream?.role ?? null },
    LoomLinkConsultStartResult,
  );
  if (started.status === "candidates")
    return renderConsultCandidates(started.candidates, machine.label);
  const again = <A>(action: "poll" | "cancel", success: Schema.Decoder<A>) =>
    callLinked(
      caller,
      machine.environmentId,
      LOOM_LINK_CONSULT_TOOL,
      { action, consultId: started.consultId },
      success,
    ).pipe(Effect.map(({ result }) => result));
  const answer = yield* Effect.gen(function* () {
    while (true) {
      const polled = yield* again("poll", LoomLinkConsultPollResult);
      if (polled.status === "answered") return polled.answer;
      if (polled.status === "lost") return yield* fail(linkFailure.questionLost(machine.label));
    }
  }).pipe(
    Effect.onInterrupt(() =>
      again("cancel", LoomLinkConsultCancelResult).pipe(
        Effect.catch((cause) => Effect.logWarning("loom.consult.linked-cancel-failed", { cause })),
      ),
    ),
  );
  yield* recordConsult(caller, {
    targetThreadId: started.targetThreadId,
    targetTitle: started.targetTitle,
    question,
    answer,
    startedAt,
    targetEnvironment: { environmentId: machine.environmentId, label: machine.label },
  });
  return answer;
});

/** The linked machine's own search, its hits shown as links naming that machine. */
export const linkedThreadSearch = Effect.fn("LoomToolkit.linkedThreadSearch")(function* (
  { environment, ...input }: LoomToolInput<"linked_thread_search">,
  caller: WorkstreamCaller,
) {
  const query = input.query.trim();
  const { machine, result } = yield* callLinked(
    caller,
    environment,
    LOOM_LINK_SEARCH_TOOL,
    { ...input, query },
    LoomLinkSearchResult,
  );
  return renderLinkedThreadSearch(machine, query, result.rows);
});
