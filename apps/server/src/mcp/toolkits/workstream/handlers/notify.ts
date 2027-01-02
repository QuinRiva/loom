/**
 * `notify_thread`: steer-or-start, never an abort. The peer-message record lands first (cap ledger,
 * board edge, durable queue; refused for a finished target), then ONE direct `message.dispatch` under
 * the deferred-delivery rail's id so whichever lands second replays the receipt. Steered tier with no
 * `deliveryIntent`: upstream's `auto` would reject a not-yet-started turn and expire the record.
 */
import {
  CommandId,
  MessageId,
  type EnvironmentId,
  type ThreadId,
} from "@t3tools/contracts/baseSchemas";
import type {
  OrchestrationV2DomainEvent,
  OrchestrationV2ServerCommand,
  OrchestrationV2ThreadShell,
} from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";

import {
  notifyCommandId,
  notifyMarkCommandId,
} from "../../../../loom/orchestration/dispatcher/controlMessage.ts";
import * as LoomStore from "../../../../loom/projection/LoomStore.ts";
import { resolveThread } from "../../../../loom/workstream/threadResolve.ts";
import {
  loomStandingWorkstream,
  NOTIFY_PAIR_HOURLY_CAP,
  NOTIFY_PAIR_WINDOW_MS,
} from "../../../../orchestration-v2/Orchestrator.loom.ts";
import type { WorkstreamCaller } from "../authorisation.ts";
import type { LoomToolInput } from "../defs.ts";
import { agentToolName as t } from "../families.ts";
import { requestKey } from "../idempotency.ts";
import {
  composeNotifyFramedText,
  loadLinkedTools,
  renderNotifyCandidates,
  renderNotifyDisposition,
  renderNotifyTooLong,
} from "../render.ts";
import {
  asToolError,
  candidateOf,
  committed,
  dispatch,
  fail,
  requireShell,
  senderDescriptor,
} from "./shared.ts";

/** ~4k tokens: a notice with a results summary and paths, never a pasted report. */
const MESSAGE_MAX_CHARS = 16_000;

/** The ids one record's lifecycle shares with 3b's notify-delivery rail (seam 6). */
export const notifyIds = (recordId: string) => ({
  record: CommandId.make(`server:workstream-notify-record:${recordId}`),
  deliver: CommandId.make(notifyCommandId(recordId)),
  message: MessageId.make(`message:${notifyCommandId(recordId)}`),
  mark: CommandId.make(notifyMarkCommandId(recordId)),
});

/**
 * The immediate delivery of one record — under the rail's id, so the second of the two to land is a
 * receipted no-op. `linked`: the sender is on that machine, named as this one calls it.
 */
export const notifyDeliveryCommand = (input: {
  readonly recordId: string;
  readonly senderThreadId: ThreadId;
  readonly senderTitle: string;
  readonly targetThreadId: ThreadId;
  readonly framedMessage: string;
  readonly linked?: { readonly environmentId: EnvironmentId; readonly machine: string };
}) =>
  ({
    type: "message.dispatch",
    commandId: notifyIds(input.recordId).deliver,
    threadId: input.targetThreadId,
    messageId: notifyIds(input.recordId).message,
    text: input.framedMessage,
    attachments: [],
    createdBy: "agent",
    creationSource: "mcp",
    ...(input.linked === undefined
      ? { senderThreadId: input.senderThreadId }
      : {
          linkedSender: {
            environmentId: input.linked.environmentId,
            threadId: input.senderThreadId,
            title: input.senderTitle,
          },
        }),
    dispatchMode: { type: "queue_after_active" },
    loom: {
      origin: "notify",
      controlPayload: {
        kind: "notice",
        notice: "notify",
        heading: "A message from another thread.",
        items: [
          input.linked === undefined
            ? { threadId: input.senderThreadId, title: `From ${input.senderTitle}` }
            : {
                threadId: input.senderThreadId,
                title: `From ${input.senderTitle} on ${input.linked.machine}`,
                environmentId: input.linked.environmentId,
              },
        ],
      },
    },
  }) satisfies OrchestrationV2ServerCommand;

/** What a delivery's `run.created` events say it did; none means it steered into a running turn. */
export const notifyDisposition = (
  runs: ReadonlyArray<Extract<OrchestrationV2DomainEvent, { readonly type: "run.created" }>>,
) =>
  runs.length === 0
    ? ("steered" as const)
    : runs.every((event) => event.payload.status === "queued")
      ? ("queued" as const)
      : ("started" as const);

/** Why `target` cannot be notified (an unstarted child, a finished or archived thread), if it cannot. */
export const notifyRefusal = Effect.fn("LoomToolkit.notifyRefusal")(function* (
  target: OrchestrationV2ThreadShell,
) {
  const row = yield* asToolError(
    Effect.flatMap(LoomStore.LoomStoreV2, (store) => loomStandingWorkstream(store, target.id)),
  );
  return row !== null && row.parentThreadId !== null && row.kickoffAt === null
    ? `Thread ${target.id} has not started yet; its kickoff belongs to its parent. Notify the parent, or wait for the target to launch.`
    : target.archivedAt !== null || target.deletedAt !== null || (row?.outcome ?? null) !== null
      ? `Thread ${target.id} is finished or archived; it cannot be notified.`
      : undefined;
});

/** `machine`: the target is on that linked machine, reached by the `linked_*` tools. */
export const capReached = (senderThreadId: ThreadId, targetThreadId: ThreadId, machine?: string) =>
  machine === undefined
    ? `${t("notify_thread")} rate cap reached: at most ${NOTIFY_PAIR_HOURLY_CAP} notifications per hour from ${senderThreadId} to ${targetThreadId}. The recipient owes no reply; use ${t("consult_thread")} if you need an answer.`
    : `${t("linked_notify_thread")} rate cap reached: at most ${NOTIFY_PAIR_HOURLY_CAP} notifications per hour from ${senderThreadId} to ${targetThreadId}. The recipient owes no reply; use ${t("linked_consult_thread")} with environment: "${machine}" if you need an answer; ${loadLinkedTools("it")}`;

/** The trimmed message, refused when empty or over the cap; `remote`: its recipient is on another machine. */
export const notifyMessage = Effect.fn("LoomToolkit.notifyMessage")(function* (
  raw: string,
  remote: boolean,
) {
  const message = raw.trim();
  if (message.length === 0) return yield* fail("message is required.");
  if (message.length > MESSAGE_MAX_CHARS)
    return yield* fail(renderNotifyTooLong(MESSAGE_MAX_CHARS, remote));
  return message;
});

export const notifyThread = Effect.fn("LoomToolkit.notifyThread")(function* (
  input: LoomToolInput<"notify_thread">,
  caller: WorkstreamCaller,
) {
  const message = yield* notifyMessage(input.message, false);
  const resolved = yield* asToolError(resolveThread(input));
  if (resolved.kind === "missing") return yield* fail(resolved.message);
  // An ambiguous name sends nothing: a misdelivered push engages the wrong session.
  if (resolved.kind === "candidates")
    return renderNotifyCandidates(resolved.shells.map(candidateOf));
  const target = resolved.shell;
  if (target.id === caller.threadId) return yield* fail("You cannot notify your own thread.");
  const refusal = yield* notifyRefusal(target);
  if (refusal !== undefined) return yield* fail(refusal);

  const now = yield* DateTime.now;
  const createdAt = DateTime.formatIso(now);
  // The arm caps senders that have a sidecar row; the ledger caps every sender.
  const sent = yield* asToolError(
    Effect.flatMap(LoomStore.LoomStoreV2, (store) =>
      store.peerMessages.countSent(
        caller.threadId,
        target.id,
        DateTime.formatIso(DateTime.subtract(now, { milliseconds: NOTIFY_PAIR_WINDOW_MS })),
      ),
    ),
  );
  if (sent >= NOTIFY_PAIR_HOURLY_CAP) return yield* fail(capReached(caller.threadId, target.id));

  const self = yield* requireShell(caller.threadId);
  const framedMessage = composeNotifyFramedText(
    yield* senderDescriptor(caller, target),
    caller.threadId,
    message,
  );
  const targetTitle = target.title || target.id;
  const recordId = yield* requestKey(undefined);
  const ids = notifyIds(recordId);
  yield* dispatch({
    type: "thread.peer-message.record",
    commandId: ids.record,
    threadId: caller.threadId,
    createdAt,
    recordId,
    targetThreadId: target.id,
    targetTitle,
    message,
    framedMessage,
  });

  const delivered = yield* dispatch(
    notifyDeliveryCommand({
      recordId,
      senderThreadId: caller.threadId,
      senderTitle: self.title || caller.threadId,
      targetThreadId: target.id,
      framedMessage,
    }),
  ).pipe(
    Effect.map((result) => committed(result, "run.created")),
    Effect.tapError((cause) =>
      Effect.logWarning("loom.notify.immediate-delivery-failed", { recordId, cause }),
    ),
    Effect.option,
  );
  if (delivered._tag === "Some")
    yield* dispatch({
      type: "thread.peer-message.mark-delivered",
      commandId: ids.mark,
      threadId: caller.threadId,
      createdAt: DateTime.formatIso(yield* DateTime.now),
      recordId,
    });
  return renderNotifyDisposition({
    targetThreadId: target.id,
    targetTitle,
    disposition: delivered._tag === "None" ? "queued" : notifyDisposition(delivered.value),
  });
});
