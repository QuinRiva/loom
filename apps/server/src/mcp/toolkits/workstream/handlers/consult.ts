/**
 * `consult_thread`: a read-only question to any thread by id or fuzzy name (ambiguous returns
 * candidates), forked from the target's strong `nativeThreadRef` and recorded on the asker.
 * `linked_consult_thread` (`linked.ts`) asks a thread on a linked machine and records it the same way.
 */
import { CommandId, type ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import type { PeerLinkName } from "@t3tools/contracts/peerLink";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";

import { LoomThreadConsult } from "../../../../loom/workstream/consult.ts";
import { resolveThread } from "../../../../loom/workstream/threadResolve.ts";
import * as Orchestrator from "../../../../orchestration-v2/Orchestrator.ts";
import type { WorkstreamCaller } from "../authorisation.ts";
import type { LoomToolInput } from "../defs.ts";
import { requestKey } from "../idempotency.ts";
import { renderConsultCandidates } from "../render.ts";
import { asToolError, candidateOf, dispatch, fail, senderDescriptor } from "./shared.ts";

const QUESTION_MAX_CHARS = 8_000;

/**
 * The pi session file a fork of `shell` reads (its active, else latest pi, provider thread's
 * strong ref) and the directory the fork runs in: the target's worktree, else the directory its
 * latest provider session ran in (the project root, as `RuntimePolicy` resolved it).
 */
export const consultSource = Effect.fn("LoomToolkit.consultSource")(function* (
  shell: OrchestrationV2ThreadShell,
) {
  const { providerThreads, providerSessions } = yield* asToolError(
    Effect.flatMap(Orchestrator.OrchestratorV2, (orchestrator) =>
      orchestrator.getThreadRecords(shell.id, ["providerThreads", "providerSessions"]),
    ),
  );
  const ref = (
    providerThreads.find((thread) => thread.id === shell.activeProviderThreadId) ??
    providerThreads.findLast((thread) => thread.driver === "pi")
  )?.nativeThreadRef;
  if (ref?.driver !== "pi" || ref.strength !== "strong" || ref.nativeId == null)
    return yield* fail(
      `Thread ${shell.id} («${shell.title}») has no inspectable pi session: ${
        ref == null
          ? "it has never run a pi turn"
          : `its provider thread exposes a ${ref.strength} ${ref.driver} session ref, not a strong pi session file`
      }. Nothing was consulted.`,
    );
  const cwd =
    shell.worktreePath ??
    providerSessions.toSorted((a, b) => DateTime.Order(a.createdAt, b.createdAt)).at(-1)?.cwd;
  return { sessionFile: ref.nativeId, ...(cwd == null ? {} : { cwd }) };
});

/** Records one answered consult on the asker. Best-effort: a failed record never costs the answer. */
export const recordConsult = Effect.fn("LoomToolkit.recordConsult")(function* (
  caller: WorkstreamCaller,
  consult: {
    readonly targetThreadId: ThreadId;
    readonly targetTitle: string;
    readonly question: string;
    readonly answer: string;
    readonly startedAt: DateTime.Utc;
    readonly forkSessionPath?: string | undefined;
    readonly targetEnvironment?: PeerLinkName;
  },
) {
  const finishedAt = yield* DateTime.now;
  yield* dispatch({
    type: "thread.consult.record",
    commandId: CommandId.make(`server:consult-thread:${yield* requestKey(undefined)}`),
    threadId: caller.threadId,
    createdAt: DateTime.formatIso(finishedAt),
    targetThreadId: consult.targetThreadId,
    targetTitle: consult.targetTitle || consult.targetThreadId,
    question: consult.question,
    answer: consult.answer,
    resolved: true,
    durationMs: Math.max(
      0,
      DateTime.toEpochMillis(finishedAt) - DateTime.toEpochMillis(consult.startedAt),
    ),
    ...(consult.forkSessionPath === undefined ? {} : { forkSessionPath: consult.forkSessionPath }),
    ...(consult.targetEnvironment === undefined
      ? {}
      : { targetEnvironment: consult.targetEnvironment }),
  }).pipe(
    Effect.catch((cause) =>
      Effect.logWarning("loom.consult.record-failed", {
        targetThreadId: consult.targetThreadId,
        cause,
      }),
    ),
  );
});

/** The trimmed question, refused when empty or over the cap. */
export const consultQuestion = Effect.fn("LoomToolkit.consultQuestion")(function* (raw: string) {
  const question = raw.trim();
  if (question.length === 0) return yield* fail("question is required.");
  if (question.length > QUESTION_MAX_CHARS)
    return yield* fail(`question must be at most ${QUESTION_MAX_CHARS} characters.`);
  return question;
});

export const consultThread = Effect.fn("LoomToolkit.consultThread")(function* (
  input: LoomToolInput<"consult_thread">,
  caller: WorkstreamCaller,
) {
  const question = yield* consultQuestion(input.question);
  const resolved = yield* asToolError(resolveThread(input));
  if (resolved.kind === "missing") return yield* fail(resolved.message);
  if (resolved.kind === "candidates")
    return renderConsultCandidates(resolved.shells.map(candidateOf));
  const target = resolved.shell;
  const source = yield* consultSource(target);

  const startedAt = yield* DateTime.now;
  const { answer, forkSessionPath } = yield* asToolError(
    Effect.flatMap(LoomThreadConsult, (consult) =>
      Effect.flatMap(senderDescriptor(caller, target), (asker) =>
        consult.ask({
          ...source,
          question,
          asker,
          askerThreadId: caller.threadId,
          targetThreadId: target.id,
        }),
      ),
    ),
  );
  yield* recordConsult(caller, {
    targetThreadId: target.id,
    targetTitle: target.title,
    question,
    answer,
    startedAt,
    forkSessionPath,
  });
  return answer;
});
