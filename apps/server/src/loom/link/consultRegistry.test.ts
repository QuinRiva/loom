/**
 * The consults linked machines ask here, on the test clock: a poll waits at most 30 seconds, an
 * unknown id reads `lost`, and a consult nobody polls for ten minutes is cancelled and forgotten.
 */
import { assert, it } from "@effect/vitest";
import { ThreadId } from "@t3tools/contracts";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as TestClock from "effect/testing/TestClock";

import { LoomThreadConsult } from "../workstream/consult.ts";
import { LoomLinkConsults, layer } from "./consultRegistry.ts";

const question = {
  sessionFile: "/sessions/target.jsonl",
  question: "Which option did you settle on?",
  asker: "Backup audit (thread) on cockpit",
  askerThreadId: ThreadId.make("cockpit-root"),
  targetThreadId: ThreadId.make("sloth-root"),
};

/** The registry over a fork that reports its start, answers once `answer` completes, and reports its interruption. */
const withFork = <A, E>(
  body: (fork: {
    readonly started: Deferred.Deferred<void>;
    readonly answer: Deferred.Deferred<string>;
    readonly interrupted: Deferred.Deferred<void>;
  }) => Effect.Effect<A, E, LoomLinkConsults>,
) =>
  Effect.gen(function* () {
    const started = yield* Deferred.make<void>();
    const answer = yield* Deferred.make<string>();
    const interrupted = yield* Deferred.make<void>();
    return yield* body({ started, answer, interrupted }).pipe(
      Effect.provide(
        layer.pipe(
          Layer.provide(
            Layer.mock(LoomThreadConsult)({
              ask: () =>
                Deferred.succeed(started, undefined).pipe(
                  Effect.andThen(Deferred.await(answer)),
                  Effect.map((text) => ({ answer: text })),
                  Effect.onInterrupt(() => Deferred.succeed(interrupted, undefined)),
                ),
            }),
          ),
        ),
      ),
    );
  });

it.effect("a consult nobody polls for ten minutes is cancelled and forgotten", () =>
  withFork(({ started, interrupted }) =>
    Effect.gen(function* () {
      const consults = yield* LoomLinkConsults;
      const consultId = yield* consults.start(question);
      yield* Deferred.await(started);
      yield* TestClock.adjust("10 minutes");
      yield* Deferred.await(interrupted);
      assert.deepEqual(yield* consults.poll(consultId), { status: "lost" });
    }),
  ),
);
