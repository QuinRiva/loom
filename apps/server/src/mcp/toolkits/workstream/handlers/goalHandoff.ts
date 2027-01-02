/**
 * `mcp__t3-code__goal_handoff`: a new goal and root in a fresh worktree here, started on the brief
 * (`handOffRoot`), recorded on the caller. `linked_goal_handoff` (`linked.ts`) starts one on a
 * linked machine and records it the same way.
 *
 * @module mcp/toolkits/workstream/handlers/goalHandoff
 */
import { GoalId, type ThreadId } from "@t3tools/contracts/baseSchemas";
import {
  HANDOFF_DRAFTER_ROLE,
  type HandoffRemoteEnd,
  type LoomThreadWorkstream,
} from "@t3tools/contracts/orchestrationV2.loom";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { handOffRoot } from "../../../../loom/handoff/handedOffRoot.ts";
import { machineNamed } from "../../../../loom/link/LoomLinkClient.ts";
import * as LoomStore from "../../../../loom/projection/LoomStore.ts";
import * as ProjectService from "../../../../project/ProjectService.ts";
import type { WorkstreamCaller } from "../authorisation.ts";
import type { LoomToolInput } from "../defs.ts";
import { agentToolName as t } from "../families.ts";
import { createdUuid, requestKey, stableCommandId, stableThreadId } from "../idempotency.ts";
import { renderHandoffDuplicates, renderProjectIsMachine } from "../render.ts";
import { asToolError, dispatch, fail, nowIso, requireShell } from "./shared.ts";

/**
 * A durable trace on the caller (and, for a drafter, on the session it forked from, which outlives
 * the archived drafter) of the root a hand-off created, here or on `destinationEnvironment`.
 */
export const recordHandoff = Effect.fn("LoomToolkit.recordHandoff")(function* (
  caller: WorkstreamCaller,
  workstream: LoomThreadWorkstream | null,
  key: string,
  destination: {
    readonly goalId: GoalId;
    readonly threadId: ThreadId;
    readonly environment?: HandoffRemoteEnd;
  },
) {
  const record = (on: ThreadId, step: string) =>
    Effect.flatMap(nowIso, (createdAt) =>
      dispatch({
        type: "thread.handoff.record",
        commandId: stableCommandId(caller, key, `goal_handoff:${step}`),
        threadId: on,
        createdAt,
        drafterThreadId: caller.threadId,
        destinationGoalId: destination.goalId,
        destinationThreadId: destination.threadId,
        ...(destination.environment === undefined
          ? {}
          : { destinationEnvironment: destination.environment }),
      }),
    );
  yield* record(caller.threadId, "record");
  // The drafter is a Loom spawn with `forkFromThreadId` (3b, DL-384), not a V2 `thread.fork`.
  const source = workstream?.forkFromThreadId ?? null;
  if (workstream?.role === HANDOFF_DRAFTER_ROLE && source !== null)
    yield* record(source, "record-source").pipe(Effect.ignore);
});

/** The trimmed title, brief and description every hand-off requires. */
export const handoffText = Effect.fn("LoomToolkit.handoffText")(function* (input: {
  readonly title: string;
  readonly brief: string;
  readonly description: string;
}) {
  const [title, brief, description] = [input.title, input.brief, input.description].map((text) =>
    text.trim(),
  );
  if (!title) return yield* fail("title is required.");
  if (!brief) return yield* fail("brief is required.");
  if (!description) return yield* fail("description is required.");
  return { title, brief, description };
});

export const goalHandoff = Effect.fn("LoomToolkit.goalHandoff")(function* (
  input: LoomToolInput<"goal_handoff">,
  caller: WorkstreamCaller,
) {
  const { title, brief, description } = yield* handoffText(input);
  const store = yield* LoomStore.LoomStoreV2;
  const self = yield* requireShell(caller.threadId);
  const workstream = yield* asToolError(store.getWorkstream(caller.threadId));
  const role = workstream?.role ?? null;
  const projectRef = input.project?.trim() || undefined;
  const key = yield* requestKey(input.clientRequestId);

  // The caller's own project unless `project` names another (id, else title).
  // An inbox role's project is a mailbox, not a workspace, so it must name one.
  const active = (yield* asToolError(
    Effect.flatMap(ProjectService.ProjectService, (projects) => projects.snapshot),
  )).projects.filter((project) => project.deletedAt === null);
  const titles = active.map((project) => `'${project.title}'`).join(", ");
  const matches =
    projectRef === undefined
      ? role?.endsWith("-inbox")
        ? []
        : active.filter((project) => project.id === self.projectId)
      : active.filter(
          (project) =>
            project.id === projectRef || project.title.toLowerCase() === projectRef.toLowerCase(),
        );
  // An agent that took a linked machine's name for a project is pointed at the tool that reaches it.
  if (
    matches.length === 0 &&
    projectRef !== undefined &&
    Option.isSome(yield* machineNamed(projectRef))
  )
    return yield* fail(renderProjectIsMachine(projectRef));
  if (matches.length !== 1)
    return yield* fail(
      projectRef === undefined
        ? `This thread's project is an inbox: handoffs must name a target project. Pass 'project' as one of: ${titles}.`
        : `Project '${projectRef}' ${matches.length === 0 ? "was not found" : "is ambiguous"}. Active projects: ${titles}.`,
    );
  const project = matches[0]!;

  const threadId = stableThreadId(caller, key, "goal_handoff");
  const goalId = GoalId.make(
    `goal:${yield* createdUuid(caller, input.clientRequestId, "goal_handoff")}`,
  );
  const isDrafter = role === HANDOFF_DRAFTER_ROLE;
  const handedOff = yield* handOffRoot({
    project,
    goalId,
    threadId,
    commandId: (step) => stableCommandId(caller, key, `goal_handoff:${step}`),
    title,
    description,
    brief,
    // The drafter is a fork of the session the human flagged; the receiving
    // agent can drill into it for anything this focused brief omits.
    text: isDrafter
      ? `${brief}\n\n---\nContext snapshot: thread ${caller.threadId} holds a frozen fork of the originating session at handoff time; ${t("consult_thread")} it for anything this brief omits.`
      : brief,
    // A fork shares its source's context.
    duplicateCheck: input.notDuplicateOf?.length
      ? null
      : {
          callerThreadId: caller.threadId,
          exclude: workstream?.forkFromThreadId ? [workstream.forkFromThreadId] : [],
        },
    modes: {
      modelSelection: self.modelSelection,
      runtimeMode: self.runtimeMode,
      interactionMode: self.interactionMode,
    },
    sender: { senderThreadId: caller.threadId },
  });
  if (handedOff.outcome === "duplicates")
    return yield* fail(renderHandoffDuplicates(handedOff.duplicates));
  yield* recordHandoff(caller, workstream, key, { goalId, threadId });

  return `Handed off new goal ${goalId} (${title}) in project '${project.title}': its root session ${threadId} is starting on your brief ${handedOff.inWorktree ? "in a fresh worktree" : "in the project folder, which is not a Git repository"}.`;
});
