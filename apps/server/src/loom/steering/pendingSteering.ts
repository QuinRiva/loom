/**
 * Durable mirror of pi's in-memory steering queue (`pending-steering/<threadId>.json`, stamped
 * with its run); pi drops a steer as it injects it, and `read` also drops any the session file
 * shows delivered after the last mirror. Only a restart that cut the stamped run delivers it.
 * Never fails: errors log, and a missing or unreadable stash reads as nothing.
 */
import { ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import { ServerConfig } from "../../config.ts";
import { redeliveredSteerText } from "../orchestration/dispatcher/controlMessage.ts";
import { LoomPiAdapterHooks } from "@t3tools/provider-pi/server/loom";

const stashDir = Effect.gen(function* () {
  const { stateDir } = yield* ServerConfig;
  return (yield* Path.Path).join(stateDir, "pending-steering");
});

const stashFile = (threadId: ThreadId) =>
  Effect.map(Effect.zip(stashDir, Path.Path), ([dir, path]) => path.join(dir, `${threadId}.json`));

const StashFile = Schema.fromJsonString(
  Schema.Struct({
    runId: Schema.NullOr(Schema.String),
    steering: Schema.Array(Schema.String),
    /** pi's session file, and its byte length when this mirror was written. */
    transcript: Schema.NullOr(Schema.Struct({ file: Schema.String, offset: Schema.Number })),
  }),
);
const decodeStash = Schema.decodeUnknownEffect(StashFile);
const encodeStash = Schema.encodeEffect(StashFile);

/** A user message line of pi's session file (pi's own `contentText`: its text parts, joined). */
const decodeUserMessage = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      type: Schema.Literal("message"),
      message: Schema.Struct({
        role: Schema.Literal("user"),
        content: Schema.Union([
          Schema.String,
          Schema.Array(
            Schema.Struct({ type: Schema.String, text: Schema.optional(Schema.String) }),
          ),
        ]),
      }),
    }),
  ),
);

/** The texts of the user messages pi appended to `file` past `offset` (unreadable ⇒ none). */
const deliveredSince = Effect.fn("pendingSteering.deliveredSince")(
  function* (file: string, offset: number) {
    const bytes = yield* (yield* FileSystem.FileSystem).readFile(file);
    return new TextDecoder()
      .decode(bytes.subarray(offset))
      .split("\n")
      .flatMap((line) =>
        Option.match(decodeUserMessage(line), {
          onNone: () => [],
          onSome: ({ message: { content } }) => [
            typeof content === "string"
              ? content
              : content.flatMap((part) => (part.type === "text" ? [part.text ?? ""] : [])).join(""),
          ],
        }),
      );
  },
  Effect.orElseSucceed((): ReadonlyArray<string> => []),
);

const load = Effect.fn("pendingSteering.load")(function* (threadId: ThreadId) {
  const fs = yield* FileSystem.FileSystem;
  return yield* decodeStash(yield* fs.readFileString(yield* stashFile(threadId)));
});

/**
 * The run the stash was mirrored from, even when pi's session shows its steers delivered since:
 * each steer pi accepted for that run is still queued or already in pi's session. Null with none.
 */
export const mirroredRun = Effect.fn("pendingSteering.mirroredRun")(
  function* (threadId: ThreadId) {
    return (yield* load(threadId)).runId;
  },
  Effect.orElseSucceed(() => null),
);

/**
 * The stash: its run, and the steers pi has not delivered in send order joined by a blank line
 * (one redelivery carries them all); null when there is none.
 */
export const read = Effect.fn("pendingSteering.read")(
  function* (threadId: ThreadId) {
    const { runId, steering, transcript } = yield* load(threadId);
    const pending = [...steering];
    if (transcript !== null)
      for (const text of yield* deliveredSince(transcript.file, transcript.offset)) {
        const index = pending.indexOf(text);
        if (index !== -1) pending.splice(index, 1);
      }
    return pending.length > 0 ? { runId, text: pending.join("\n\n") } : null;
  },
  Effect.orElseSucceed(() => null),
);

/**
 * Mirrors pi's steering queue for `runId`'s turn (atomic: temp file, then rename), with how far
 * pi's `sessionFile` reached (none yet ⇒ 0: pi writes it at its first reply); an empty queue
 * removes the stash.
 */
export const write = Effect.fn("pendingSteering.write")(
  function* (
    threadId: ThreadId,
    runId: string | null,
    steering: ReadonlyArray<string>,
    sessionFile: string | null,
  ) {
    const fs = yield* FileSystem.FileSystem;
    const file = yield* stashFile(threadId);
    if (steering.length === 0) return yield* fs.remove(file, { force: true });
    const transcript =
      sessionFile === null
        ? null
        : {
            file: sessionFile,
            offset: yield* fs.stat(sessionFile).pipe(
              Effect.map((info) => Number(info.size)),
              Effect.orElseSucceed(() => 0),
            ),
          };
    yield* fs.makeDirectory(yield* stashDir, { recursive: true });
    const temp = `${file}.tmp-${process.pid}`;
    yield* fs.writeFileString(temp, yield* encodeStash({ runId, steering, transcript }));
    yield* fs.rename(temp, file);
  },
  (effect, threadId) =>
    effect.pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("loom.steer-stash.write-failed", { threadId, cause }),
      ),
    ),
);

/** Removes the stash once its steer is delivered, unless pi has mirrored a newer queue since (`read` ≠ `delivered`). */
export const clear = Effect.fn("pendingSteering.clear")(function* (
  threadId: ThreadId,
  delivered: string | null,
) {
  if (((yield* read(threadId))?.text ?? null) === delivered) yield* write(threadId, null, [], null);
});

/** Every thread with a stash file. */
export const listStashed = Effect.fn("pendingSteering.listStashed")(
  function* () {
    const names = yield* (yield* FileSystem.FileSystem).readDirectory(yield* stashDir);
    return names.flatMap((name) =>
      name.endsWith(".json") ? [ThreadId.make(name.slice(0, -".json".length))] : [],
    );
  },
  Effect.orElseSucceed((): ReadonlyArray<ThreadId> => []),
);

const REDELIVERED_STEER_HEADER = redeliveredSteerText("").split("\n\n")[0]!;

/**
 * Upstream's restart-continuation prompt for `sourceRunId`, plus the steers stashed from that run:
 * accepted into the cut turn, they ride the turn that resumes it, ahead of every queued message and
 * past a human-held queue. Read through the adapter hooks' reference so upstream's callers gain no
 * requirement; the startup pass clears the stash.
 */
export const withStashedSteer = Effect.fn("pendingSteering.withStashedSteer")(function* (
  threadId: ThreadId,
  sourceRunId: string,
  text: string,
  /** A failed continuation's own prompt: the startup pass cleared the stash it carried (DL-1708). */
  failedContinuationText?: string,
) {
  const carried = failedContinuationText?.indexOf(REDELIVERED_STEER_HEADER) ?? -1;
  if (failedContinuationText !== undefined && carried !== -1)
    return `${text}\n\n${failedContinuationText.slice(carried)}`;
  const stash = yield* (yield* LoomPiAdapterHooks).steerStash.read(threadId);
  return stash?.runId === sourceRunId ? `${text}\n\n${redeliveredSteerText(stash.text)}` : text;
});
