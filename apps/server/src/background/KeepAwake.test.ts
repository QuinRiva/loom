import { describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import * as KeepAwake from "./KeepAwake.ts";

describe("KeepAwake.holdWhileWanted", () => {
  it.effect("keeps one hold across a gap shorter than the grace and releases after it", () =>
    Effect.gen(function* () {
      const wanted = yield* Queue.unbounded<boolean>();
      const transitions = yield* Queue.unbounded<"held" | "released">();
      const hold = Effect.acquireRelease(Queue.offer(transitions, "held"), () =>
        Queue.offer(transitions, "released"),
      ).pipe(Effect.andThen(Effect.never), Effect.scoped);
      yield* KeepAwake.holdWhileWanted(Stream.fromQueue(wanted), hold, "60 seconds").pipe(
        Effect.forkScoped,
      );

      yield* Queue.offer(wanted, true);
      expect(yield* Queue.take(transitions)).toBe("held");

      yield* Queue.offer(wanted, false);
      yield* TestClock.adjust("30 seconds");
      yield* Queue.offer(wanted, true);
      yield* TestClock.adjust("120 seconds");
      expect(yield* Queue.size(transitions)).toBe(0);

      yield* Queue.offer(wanted, false);
      yield* TestClock.adjust("120 seconds");
      expect(yield* Queue.take(transitions)).toBe("released");
      expect(yield* Queue.size(transitions)).toBe(0);
    }),
  );
});

// loom: a polkit refusal latches keep-awake off; other exits keep retrying.
describe("KeepAwake.holdUnlessRefused", () => {
  const exitingWith = (attempts: Ref.Ref<number>, stderr: string) =>
    Ref.update(attempts, (n) => n + 1).pipe(
      Effect.andThen(Effect.fail(new KeepAwake.KeepAwakeInhibitorExited({ exitCode: 1, stderr }))),
    );

  it.effect("never spawns again once polkit refuses the inhibitor", () =>
    Effect.gen(function* () {
      const attempts = yield* Ref.make(0);
      const hold = yield* KeepAwake.holdUnlessRefused(
        exitingWith(attempts, "Failed to inhibit: Interactive authentication required."),
      );
      yield* hold;
      yield* hold;
      expect(yield* Ref.get(attempts)).toBe(1);
    }),
  );

  it.effect("keeps retrying any other inhibitor exit", () =>
    Effect.gen(function* () {
      const attempts = yield* Ref.make(0);
      const hold = yield* KeepAwake.holdUnlessRefused(
        exitingWith(attempts, "Failed to inhibit: Connection timed out"),
      );
      yield* Effect.forkScoped(hold);
      yield* TestClock.adjust("5 seconds");
      yield* TestClock.adjust("10 seconds");
      expect(yield* Ref.get(attempts)).toBe(3);
    }),
  );
});
