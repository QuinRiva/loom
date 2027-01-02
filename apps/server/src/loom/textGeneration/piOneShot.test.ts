import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { ProjectId } from "@t3tools/contracts/baseSchemas";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import * as ServerConfig from "../../config.ts";
import { ServerSettingsService } from "../../serverSettings.ts";
import { makePiOneShot } from "./piOneShot.ts";

const decodeJsonLine = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Unknown));
const encodeJsonLine = Schema.encodeSync(Schema.fromJsonString(Schema.Unknown));

/** A pi that answers every command, plays `turnEvents` after the prompt, then hands back `reply`. */
const fakePiSpawner = (turnEvents: ReadonlyArray<Record<string, unknown>>, reply: string) =>
  Effect.gen(function* () {
    const stdout = yield* Queue.unbounded<Uint8Array, Cause.Done>();
    const emit = (record: Record<string, unknown>) =>
      Queue.offer(stdout, new TextEncoder().encode(`${encodeJsonLine(record)}\n`));
    let buffered = "";
    const onStdin = (chunk: Uint8Array) =>
      Effect.gen(function* () {
        buffered += new TextDecoder().decode(chunk);
        const lines = buffered.split("\n");
        buffered = lines.pop() ?? "";
        for (const line of lines.filter((candidate) => candidate.length > 0)) {
          const record = decodeJsonLine(line) as Record<string, unknown>;
          const response = { type: "response", id: record["id"], command: record["type"] };
          yield* emit({
            ...response,
            success: true,
            ...(record["type"] === "get_last_assistant_text" ? { data: { text: reply } } : {}),
          });
          if (record["type"] === "prompt") {
            for (const event of turnEvents) yield* emit(event);
            yield* emit({ type: "agent_settled" });
          }
        }
      });
    return ChildProcessSpawner.make(() =>
      Effect.succeed(
        ChildProcessSpawner.makeHandle({
          // Outside the valid pid range, so PiRpc's process-group kill never lands.
          pid: ChildProcessSpawner.ProcessId(999_999_999),
          exitCode: Effect.never,
          exitStatus: Effect.never,
          isRunning: Effect.succeed(true),
          kill: () => Effect.void,
          unref: Effect.succeed(Effect.void),
          stdin: Sink.forEach(onStdin),
          stdout: Stream.fromQueue(stdout),
          stderr: Stream.empty,
          all: Stream.empty,
          getInputFd: () => Sink.drain,
          getOutputFd: () => Stream.empty,
        }),
      ),
    );
  });

const runOneShot = (turnEvents: ReadonlyArray<Record<string, unknown>>, reply: string) =>
  Effect.gen(function* () {
    const spawner = yield* fakePiSpawner(turnEvents, reply);
    const run = yield* makePiOneShot.pipe(
      Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
    );
    return yield* run({
      operation: "piOneShotTest",
      projectId: ProjectId.make("project-1"),
      cwd: null,
      prompt: "Say hello.",
      model: "default",
    });
  }).pipe(
    Effect.provide(
      Layer.mergeAll(
        ServerSettingsService.layerTest(),
        ServerConfig.layerTest(process.cwd(), { prefix: "t3-loom-pi-one-shot-" }),
      ).pipe(Layer.provideMerge(NodeServices.layer), Layer.orDie),
    ),
  );

const assistantEnd = (stopReason: string, errorMessage?: string) => ({
  type: "message_end",
  message: { role: "assistant", stopReason, ...(errorMessage ? { errorMessage } : {}) },
});

it.effect("fails when pi's last reply ended in an error, not with its partial text", () =>
  Effect.gen(function* () {
    const error = yield* runOneShot(
      [assistantEnd("error", "529: overloaded sk-test-SECRET")],
      "Half a rep",
    ).pipe(Effect.flip);

    assert.equal(error.detail, "Pi could not generate text: the model provider returned HTTP 529.");
  }),
);

it.effect("keeps the reply when pi answers after a failed attempt", () =>
  Effect.gen(function* () {
    const text = yield* runOneShot(
      [assistantEnd("error", "529: overloaded"), assistantEnd("stop")],
      " Hello. ",
    );

    assert.equal(text, "Hello.");
  }),
);
