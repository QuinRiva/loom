import { assert, it } from "@effect/vitest";
import { GoalId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { LoomGoalShellStreamItem } from "@t3tools/contracts/orchestrationV2.loom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Stream from "effect/Stream";
import * as SqlClient from "effect/sql/SqlClient";
import * as TestClock from "effect/testing/TestClock";

import * as ProjectService from "../../project/ProjectService.ts";
import * as ProjectEnrichment from "../../project/ProjectEnrichmentService.ts";
import * as ProjectStore from "../../orchestration-v2/ProjectStore.ts";
import * as ThreadManagement from "../../orchestration-v2/ThreadManagementService.ts";
import * as OrchestrationEventStore from "../../persistence/OrchestrationEventStore.ts";
import * as SqlitePersistence from "../../persistence/Sqlite.ts";
import { subscribeOrchestrationV2Shell } from "../../ws.ts";
import { LoomThreadConsult } from "../workstream/consult.ts";
import * as LoomCacheBroadcast from "./LoomCacheBroadcast.ts";
import * as LoomGoalBroadcast from "./LoomGoalBroadcast.ts";
import * as LoomStore from "./LoomStore.ts";

const TestLayer = Layer.mergeAll(
  OrchestrationEventStore.layer,
  LoomStore.layer,
  LoomGoalBroadcast.layer,
  LoomCacheBroadcast.layer,
  Layer.mock(LoomThreadConsult)({ subscribeLive: Effect.succeed(Stream.empty) }),
  Layer.mock(ThreadManagement.ThreadManagementService)({
    listActiveSubagentThreadIds: () => Effect.succeed([]),
  }),
  Layer.mock(ProjectStore.ProjectStoreV2)({ listShells: () => Effect.succeed([]) }),
  Layer.mock(ProjectService.ProjectService)({}),
).pipe(Layer.provideMerge(SqlitePersistence.layerMemory));

const setTime = (iso: string) =>
  TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe(iso)));

it.layer(TestLayer)("loom goals on a shell resume", (it) => {
  it.effect("a resume restates the goals written while the client was away", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const store = yield* LoomStore.LoomStoreV2;
      const broadcast = yield* LoomGoalBroadcast.LoomGoalBroadcast;
      const projectId = ProjectId.make("project:resume");
      const goal = (id: string, title: string) =>
        store.goals.upsert({ id: GoalId.make(id), projectId, slug: id, title, description: "" });

      // What the client held when it last saw event `cursor`.
      yield* setTime("2026-01-05T00:00:00.000Z");
      yield* goal("goal:renamed", "Before");
      yield* goal("goal:deleted", "Deleted");
      yield* goal("goal:untouched", "Untouched");
      const sentinel = yield* goal("goal:sentinel", "Sentinel");
      const [cursor] = yield* sql<{ sequence: number }>`
        INSERT INTO orchestration_events (
          event_id, aggregate_kind, stream_id, stream_version, event_type,
          occurred_at, actor_kind, payload_json, metadata_json, application_event_version
        ) VALUES (
          'resume:0', 'project', ${projectId}, 0, 'project.meta-updated',
          '2026-01-05T00:10:00.000Z', 'server', '{}', '{}', 2
        ) RETURNING sequence`;

      // Written with no subscriber attached: goals are tables, so no event records these.
      yield* setTime("2026-01-05T01:00:00.000Z");
      yield* goal("goal:renamed", "After");
      yield* store.goals.softDelete(GoalId.make("goal:deleted"));

      // A live item published once the resume has synchronized marks the end of its goal items.
      const items = yield* subscribeOrchestrationV2Shell({
        afterSequence: cursor!.sequence,
        loom: true,
        requestCompletionMarker: true,
      }).pipe(
        Effect.flatMap((stream) =>
          stream.pipe(
            Stream.tap((item) =>
              item.kind === "synchronized"
                ? broadcast.publish(LoomGoalBroadcast.goalShellItem(sentinel))
                : Effect.void,
            ),
            Stream.filter(
              (item): item is LoomGoalShellStreamItem =>
                item.kind === "goal.updated" || item.kind === "goal.removed",
            ),
            Stream.takeUntil(
              (item) => item.kind === "goal.updated" && item.goal.id === sentinel.id,
            ),
            Stream.runCollect,
          ),
        ),
        Effect.provideService(ProjectEnrichment.ProjectEnrichmentService, {
          subscribeChanges: PubSub.unbounded().pipe(Effect.flatMap(PubSub.subscribe)),
        } as unknown as ProjectEnrichment.ProjectEnrichmentService["Service"]),
      );

      assert.deepEqual(
        items.map((item) =>
          item.kind === "goal.updated" ? `${item.goal.id}: ${item.goal.title}` : `-${item.goalId}`,
        ),
        ["-goal:deleted", "goal:renamed: After", "goal:sentinel: Sentinel"],
      );
    }).pipe(Effect.scoped),
  );

  it.effect("a resume opens with every open step when asked to, and carries none otherwise", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const store = yield* LoomStore.LoomStoreV2;
      const broadcast = yield* LoomGoalBroadcast.LoomGoalBroadcast;
      const goal = yield* store.goals.upsert({
        id: GoalId.make("goal:steps-marker"),
        projectId: ProjectId.make("project:steps"),
        slug: "steps-marker",
        title: "Marker",
        description: "",
      });
      yield* sql`INSERT INTO loom_human_steps ${sql.insert({
        step_id: "event:1:0",
        thread_id: "thread:finished",
        project_id: "project:steps",
        thread_title: "Finished long ago",
        text: "Press the button.",
        state: "open",
        listed_at: "2026-01-04T00:00:00.000Z",
        state_at: "2026-01-04T00:00:00.000Z",
      })}`;
      const [latest] = yield* sql<{ sequence: number }>`
        INSERT INTO orchestration_events (
          event_id, aggregate_kind, stream_id, stream_version, event_type,
          occurred_at, actor_kind, payload_json, metadata_json, application_event_version
        ) VALUES (
          'steps:0', 'project', 'project:steps', 0, 'project.meta-updated',
          '2026-01-05T00:10:00.000Z', 'server', '{}', '{}', 2
        ) RETURNING sequence`;

      /** The kinds sent up to the marker, which is published once the resume has synchronized. */
      const resume = (humanSteps?: boolean) =>
        subscribeOrchestrationV2Shell({
          // Nothing has happened since: the client's cache is current, but never held a step.
          afterSequence: latest!.sequence,
          loom: true,
          requestCompletionMarker: true,
          ...(humanSteps === undefined ? {} : { humanSteps }),
        }).pipe(
          Effect.flatMap((stream) =>
            stream.pipe(
              Stream.tap((item) =>
                item.kind === "synchronized"
                  ? Effect.andThen(
                      broadcast.publish({ kind: "human-steps.open", steps: [] }),
                      broadcast.publish({ kind: "goal.removed", goalId: goal.id }),
                    )
                  : Effect.void,
              ),
              Stream.takeUntil((item) => item.kind === "goal.removed" && item.goalId === goal.id),
              Stream.runCollect,
            ),
          ),
          Effect.map((items) =>
            items.flatMap((item) =>
              item.kind === "human-steps.open" ? [item.steps.map((step) => step.text)] : [],
            ),
          ),
          Effect.provideService(ProjectEnrichment.ProjectEnrichmentService, {
            subscribeChanges: PubSub.unbounded().pipe(Effect.flatMap(PubSub.subscribe)),
          } as unknown as ProjectEnrichment.ProjectEnrichmentService["Service"]),
        );

      assert.deepEqual(yield* resume(true), [["Press the button."], []]);
      assert.deepEqual(yield* resume(), []);
    }).pipe(Effect.scoped),
  );
});
