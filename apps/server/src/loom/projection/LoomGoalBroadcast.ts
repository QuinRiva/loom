/**
 * Goals are plain tables, so a write emits no thread event. This PubSub carries unsequenced
 * `goal.updated` / `goal.removed` shell items: handlers publish after their write, the reactor below
 * after a projector-folded cascade. It carries `human-steps.open`, the whole list of steps left for
 * the human, the same way. `ws.ts` merges them only for `loom: true` subscribers.
 */
import type {
  OrchestrationV2DomainEvent,
  OrchestrationV2ShellSnapshot,
} from "@t3tools/contracts/orchestrationV2";
import type {
  LoomCacheShellStreamItem,
  LoomConsultShellStreamItem,
  LoomGoal,
  LoomGoalShell,
  LoomGoalShellStreamItem,
  LoomHumanStepsShellStreamItem,
} from "@t3tools/contracts/orchestrationV2.loom";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as Struct from "effect/Struct";

import { OrchestratorV2 } from "../../orchestration-v2/Orchestrator.ts";
import { forkParked } from "../../serverActivation.ts";
import { LoomThreadConsult } from "../workstream/consult.ts";
import { LoomCacheBroadcast } from "./LoomCacheBroadcast.ts";
import { LoomStoreV2 } from "./LoomStore.ts";

type BroadcastItem = LoomGoalShellStreamItem | LoomHumanStepsShellStreamItem;

export class LoomGoalBroadcast extends Context.Service<
  LoomGoalBroadcast,
  {
    readonly publish: (item: BroadcastItem) => Effect.Effect<void>;
    readonly subscribe: Effect.Effect<PubSub.Subscription<BroadcastItem>, never, Scope.Scope>;
  }
>()("t3/loom/projection/LoomGoalBroadcast") {}

const toGoalShell = (goal: LoomGoal): LoomGoalShell => Struct.omit(goal, ["deletedAt"]);

/** The shell-stream item that states a goal's current state. */
export const goalShellItem = (goal: LoomGoal): LoomGoalShellStreamItem =>
  goal.deletedAt === null
    ? { kind: "goal.updated", goal: toGoalShell(goal) }
    : { kind: "goal.removed", goalId: goal.id };

/**
 * Publishes the goal a cascade changed. The projector stamps the goal's
 * `updatedAt` with the event's `occurredAt`, so equality is exactly "this event
 * moved the goal" — an archive that left other live threads, or a rename of a
 * non-sole thread, publishes nothing.
 */
const goalCascadeReactor = Effect.gen(function* () {
  const orchestrator = yield* OrchestratorV2;
  const loomStore = yield* LoomStoreV2;
  const broadcast = yield* LoomGoalBroadcast;
  yield* forkParked(
    Stream.runForEach(orchestrator.streamDomainEvents, (event) => {
      if (
        event.type !== "thread.archived" &&
        event.type !== "thread.unarchived" &&
        event.type !== "thread.deleted" &&
        event.type !== "thread.metadata-updated"
      ) {
        return Effect.void;
      }
      return Effect.gen(function* () {
        const goalId = (yield* loomStore.getWorkstream(event.threadId))?.goalId ?? null;
        if (goalId === null) return;
        const goal = yield* loomStore.goals.get(goalId);
        if (goal !== null && goal.updatedAt === DateTime.formatIso(event.occurredAt)) {
          yield* broadcast.publish(goalShellItem(goal));
        }
      }).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning("loom.goal-broadcast.cascade-read-failed", { cause }),
        ),
      );
    }),
  );
});

const openHumanStepsItem = Effect.fnUntraced(function* (loomStore: LoomStoreV2["Service"]) {
  return {
    kind: "human-steps.open",
    steps: yield* loomStore.humanSteps.listOpen(),
  } satisfies LoomHumanStepsShellStreamItem;
});

/**
 * Publishes the open steps after each event that may have changed them, read after the event so the
 * last item states the last change. A deleted thread's rows are gone, so any deleted root republishes.
 */
const humanStepsReactor = Effect.gen(function* () {
  const orchestrator = yield* OrchestratorV2;
  const loomStore = yield* LoomStoreV2;
  const broadcast = yield* LoomGoalBroadcast;
  const changesOpenSteps = Effect.fnUntraced(function* (event: OrchestrationV2DomainEvent) {
    switch (event.type) {
      case "thread.human-steps-listed":
      case "thread.human-step-set":
        return true;
      case "thread.metadata-updated":
        return (yield* loomStore.humanSteps.openForThread(event.threadId)).length > 0;
      case "thread.deleted":
        return (yield* loomStore.getWorkstream(event.threadId))?.parentThreadId === null;
      default:
        return false;
    }
  });
  yield* forkParked(
    Stream.runForEach(orchestrator.streamDomainEvents, (event) =>
      changesOpenSteps(event).pipe(
        Effect.flatMap((changed) =>
          changed ? Effect.flatMap(openHumanStepsItem(loomStore), broadcast.publish) : Effect.void,
        ),
        Effect.catchCause((cause) =>
          Effect.logWarning("loom.goal-broadcast.human-steps-read-failed", { cause }),
        ),
      ),
    ),
  );
});

export const layer = Layer.effect(
  LoomGoalBroadcast,
  Effect.gen(function* () {
    const pubsub = yield* PubSub.unbounded<BroadcastItem>();
    return {
      // Untraced: one publish per shell item.
      publish: Effect.fnUntraced(function* (item) {
        yield* PubSub.publish(pubsub, item);
      }),
      subscribe: PubSub.subscribe(pubsub),
    };
  }),
);

/** The broadcast service with its two reactors running. */
export const layerWithReactor = Layer.effectDiscard(
  Effect.andThen(goalCascadeReactor, humanStepsReactor),
).pipe(Layer.provideMerge(layer));

type SnapshotThreads = Pick<OrchestrationV2ShellSnapshot, "threads" | "archivedThreads">;

/**
 * The live goals the snapshot's threads work under. Every other goal stays off the cold connect
 * (most are long finished): a client asks `loom.goal.get` for one when a thread it opens needs it.
 */
export const loomSnapshotGoals = (snapshot: SnapshotThreads) =>
  LoomStoreV2.use((loomStore) =>
    loomStore.goals.listLive([
      ...new Set(
        [...snapshot.threads, ...snapshot.archivedThreads].flatMap(
          (thread) => thread.workstream?.goalId ?? [],
        ),
      ),
    ]),
  ).pipe(Effect.map((goals) => ({ goals: goals.map(toGoalShell) })));

/**
 * The `loom: true` shell tail: snapshot `goals`, then live goal, consult and cache-row items, all
 * subscribed before the snapshot loads. A resume's snapshot has no goals, so its tail first restates
 * the goals written since `afterSequence`, which the client missed. Consults and cache rows have no
 * snapshot field (a thread's persisted `workstream.cache` carries the latter).
 */
export const loomShellGoals = Effect.fn("loom.shellGoals")(function* (input: {
  readonly loom?: boolean;
  readonly humanSteps?: boolean;
  readonly afterSequence?: number;
}) {
  if (input.loom !== true) {
    return {
      snapshotGoals: (_snapshot: SnapshotThreads) => Effect.succeed({}),
      items: Stream.empty as Stream.Stream<
        BroadcastItem | LoomConsultShellStreamItem | LoomCacheShellStreamItem
      >,
    };
  }
  const loomStore = yield* LoomStoreV2;
  const subscription = yield* (yield* LoomGoalBroadcast).subscribe;
  const consults = yield* (yield* LoomThreadConsult).subscribeLive;
  const cacheRows = yield* (yield* LoomCacheBroadcast).subscribe;
  return {
    snapshotGoals: (snapshot: SnapshotThreads) =>
      loomSnapshotGoals(snapshot).pipe(Effect.provideService(LoomStoreV2, loomStore)),
    // Read after subscribing and emitted before the live items, so a racing write's item lands last.
    items: Stream.concat(
      // Whatever the cursor: a client may resume from a cache that never held a step.
      input.humanSteps === true ? Stream.fromEffect(openHumanStepsItem(loomStore)) : Stream.empty,
      input.afterSequence === undefined
        ? Stream.empty
        : Stream.fromIterableEffect(
            loomStore.goals
              .listChangedSinceEvent(input.afterSequence)
              .pipe(Effect.map((goals) => goals.map(goalShellItem))),
          ),
    ).pipe(
      Stream.concat(
        Stream.fromSubscription(subscription).pipe(
          Stream.filter((item) => input.humanSteps === true || item.kind !== "human-steps.open"),
        ),
      ),
      Stream.merge(consults),
      Stream.merge(Stream.fromSubscription(cacheRows)),
    ),
  };
});
