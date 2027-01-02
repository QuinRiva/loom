/**
 * The consults another machine's threads have asked here (plans/cross-environment-threads/plan.mdx
 * §3), held in memory by id while the asker polls: a restart loses them, and the asker's next poll
 * reads `lost`. One nobody has polled for ten minutes is cancelled and forgotten, so an asker that
 * vanished does not leave a fork running here.
 */
// oxlint-disable-next-line effecttsgo/node-builtin-import -- the consult id is minted inline.
import * as NodeCrypto from "node:crypto";

import type { LoomLinkConsultPollResult } from "@t3tools/contracts/loomLink.loom";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

import {
  type ConsultForkInput,
  type ConsultForkResult,
  type LoomConsultError,
  LoomThreadConsult,
} from "../workstream/consult.ts";

/** A poll waits at most this long, well inside T3 Connect's ~100-second silent-call drop. */
const POLL_WAIT = Duration.seconds(30);
const UNPOLLED_CUTOFF = Duration.minutes(10);

interface Entry {
  readonly consult: Fiber.Fiber<ConsultForkResult, LoomConsultError>;
  watchdog?: Fiber.Fiber<void>;
  polledAt: number;
}

export class LoomLinkConsults extends Context.Service<
  LoomLinkConsults,
  {
    /** Starts the consult in the background; its id is what the asker polls. */
    readonly start: (input: ConsultForkInput) => Effect.Effect<string>;
    /** Waits up to {@link POLL_WAIT} for the answer; a failed consult fails with its error. */
    readonly poll: (
      consultId: string,
    ) => Effect.Effect<LoomLinkConsultPollResult, LoomConsultError>;
    readonly cancel: (consultId: string) => Effect.Effect<void>;
  }
>()("t3/loom/link/consultRegistry/LoomLinkConsults") {}

export const layer = Layer.effect(
  LoomLinkConsults,
  Effect.gen(function* () {
    const consults = yield* LoomThreadConsult;
    const scope = yield* Effect.scope;
    const entries = new Map<string, Entry>();
    const cutoffMs = Duration.toMillis(UNPOLLED_CUTOFF);

    /** Drops `entry` and ends its fork; a no-op once it has gone. */
    const forget = (consultId: string, entry: Entry) =>
      Effect.suspend(() => {
        if (entries.get(consultId) === entry) entries.delete(consultId);
        return Fiber.interrupt(entry.consult);
      });

    /** Sleeps until `entry` has gone unpolled for the cutoff, then forgets it. */
    const watch = Effect.fn("LoomLinkConsults.watch")(function* (consultId: string, entry: Entry) {
      let idle = (yield* Clock.currentTimeMillis) - entry.polledAt;
      while (idle < cutoffMs) {
        yield* Effect.sleep(cutoffMs - idle);
        idle = (yield* Clock.currentTimeMillis) - entry.polledAt;
      }
      yield* forget(consultId, entry);
    });

    return LoomLinkConsults.of({
      start: Effect.fn("LoomLinkConsults.start")(function* (input) {
        const consultId = NodeCrypto.randomUUID();
        const entry: Entry = {
          consult: yield* Effect.forkIn(consults.ask(input), scope),
          polledAt: yield* Clock.currentTimeMillis,
        };
        entries.set(consultId, entry);
        entry.watchdog = yield* Effect.forkIn(watch(consultId, entry), scope, {
          startImmediately: true,
        });
        return consultId;
      }),
      poll: Effect.fn("LoomLinkConsults.poll")(function* (consultId) {
        const entry = entries.get(consultId);
        if (entry === undefined) return { status: "lost" as const };
        entry.polledAt = yield* Clock.currentTimeMillis;
        const done = yield* Fiber.await(entry.consult).pipe(Effect.timeoutOption(POLL_WAIT));
        if (Option.isNone(done)) return { status: "running" as const };
        entries.delete(consultId);
        if (entry.watchdog !== undefined) yield* Fiber.interrupt(entry.watchdog);
        const exit = done.value;
        // Interrupted: cancelled, or this machine is shutting down; either way the question is lost.
        if (Exit.hasInterrupts(exit)) return { status: "lost" as const };
        return Exit.isSuccess(exit)
          ? { status: "answered" as const, answer: exit.value.answer }
          : yield* Effect.failCause(exit.cause);
      }),
      cancel: Effect.fn("LoomLinkConsults.cancel")(function* (consultId) {
        const entry = entries.get(consultId);
        if (entry === undefined) return;
        yield* forget(consultId, entry);
        if (entry.watchdog !== undefined) yield* Fiber.interrupt(entry.watchdog);
      }),
    });
  }),
);
