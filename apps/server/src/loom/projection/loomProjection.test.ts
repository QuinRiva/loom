import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { assert, it } from "@effect/vitest";
import {
  CommandId,
  EnvironmentId,
  EventId,
  GoalId,
  GoalTaskId,
  MessageId,
  ProjectId,
  ThreadId,
} from "@t3tools/contracts/baseSchemas";
import { DOCUMENT_QUERY_ROLE } from "@t3tools/contracts/orchestrationV2.loom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as SqlClient from "effect/sql/SqlClient";
import * as TestClock from "effect/testing/TestClock";

import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import * as EventStore from "../../orchestration-v2/EventStore.ts";
import * as ProjectionStore from "../../orchestration-v2/ProjectionStore.ts";
import * as ProjectionReplay from "../../../testkit/ProjectionReplay.ts";
import {
  LoomOrchestratorTestLayer,
  loomEvent,
  seedThread,
  writeEvents,
} from "../testkit/loomOrchestratorLayer.ts";
import { LoomThreadConsult } from "../workstream/consult.ts";
import * as LoomCacheBroadcast from "./LoomCacheBroadcast.ts";
import * as LoomGoalBroadcast from "./LoomGoalBroadcast.ts";
import { applyLoomProjectionEvent } from "./loomProjection.ts";
import { LoomStoreV2 } from "./LoomStore.ts";

const TestLayer = Layer.mergeAll(
  LoomGoalBroadcast.layerWithReactor,
  Layer.mock(LoomThreadConsult)({ subscribeLive: Effect.succeed(Stream.empty) }),
  LoomCacheBroadcast.layer,
).pipe(Layer.provideMerge(LoomOrchestratorTestLayer));
const projectId = ProjectId.make("project:loom-test");
const EPOCH = "1970-01-01T00:00:00.000Z"; // every outcome is news: the whole graph
// Distinct event times, as a live server has them (the goal cascades are time-judged).
const tick = TestClock.adjust("1 second");

const created = (
  threadId: ThreadId,
  parentThreadId: ThreadId | null,
  goalId: GoalId | null = null,
) =>
  loomEvent("thread.workstream-created", threadId, {
    parentThreadId,
    rootThreadId: parentThreadId ?? threadId,
    projectId,
    goalId,
    anchorTaskId: null,
    role: "coder",
    purpose: "Purpose",
    graphKey: null,
    kickoffBriefPath: null,
    held: true,
    blockedBy: [],
    routes: [],
    spawnGeneration: null,
    forkFromThreadId: null,
    continuesThreadId: null,
  });

const dispatch = Effect.fn("test.dispatch")(function* (
  command: Parameters<Orchestrator.OrchestratorV2["Service"]["dispatch"]>[0],
) {
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  return yield* orchestrator.dispatch(command);
});

it.layer(TestLayer)("Loom projector", (it) => {
  it.effect("folds Loom events into the sidecar row, replay-safely", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const threadId = ThreadId.make("fold-child");
      yield* seedThread({ threadId });
      yield* writeEvents([yield* created(threadId, ThreadId.make("fold-parent"))]);
      const initial = (yield* store.getWorkstream(threadId))!;
      assert.isTrue(initial.held);
      assert.isNotNull(initial.heldSince);
      assert.equal(initial.rootThreadId, "fold-parent");

      // A replayed create changes nothing.
      const replayed = yield* created(threadId, null);
      yield* writeEvents([replayed]);
      assert.equal((yield* store.getWorkstream(threadId))?.parentThreadId, "fold-parent");

      const raise = yield* loomEvent("thread.attention-raised", threadId, {
        reason: "awaiting_acceptance",
      });
      yield* writeEvents([
        yield* loomEvent("thread.held-set", threadId, { held: false }),
        raise,
        yield* loomEvent("thread.attention-raised", threadId, { reason: "error" }),
        yield* loomEvent("thread.dependencies-set", threadId, { blockedBy: [ThreadId.make("x")] }),
        yield* loomEvent("thread.kickoff-brief-set", threadId, { kickoffBriefPath: "/brief.md" }),
        yield* loomEvent("thread.kickoff-recorded", threadId, {
          kickoffAt: "2026-01-01T00:00:00.000Z",
          messageId: MessageId.make("m1"),
          origin: "kickoff",
        }),
        yield* loomEvent("thread.kickoff-recorded", threadId, {
          kickoffAt: "2026-02-02T00:00:00.000Z",
          messageId: MessageId.make("m2"),
          origin: "user",
        }),
        yield* loomEvent("thread.gate-rework-accepted", threadId, {
          sourceThreadId: ThreadId.make("reviewer"),
          round: 1,
        }),
      ]);
      const mid = (yield* store.getWorkstream(threadId))!;
      assert.isFalse(mid.held);
      assert.isNull(mid.heldSince);
      assert.deepEqual(mid.attention, ["awaiting_acceptance", "error"]);
      assert.equal(mid.attentionEpisodes.awaiting_acceptance, raise.id);
      assert.deepEqual(mid.blockedBy, [ThreadId.make("x")]);
      assert.isNotNull(mid.dependenciesSince);
      assert.equal(mid.kickoffBriefPath, "/brief.md");
      assert.equal(mid.kickoffAt, "2026-01-01T00:00:00.000Z"); // first write wins
      assert.equal(mid.kickoffOrigin, "kickoff"); // with its origin
      assert.isTrue(mid.pendingRework);

      const outcome = yield* loomEvent("thread.outcome-set", threadId, {
        outcome: "done",
        cause: "submit",
      });
      const recorded = yield* loomEvent("thread.outcome-recorded", threadId, {
        outcome: "done",
        decision: "terminal",
        round: 0,
      });
      const loopBack = yield* loomEvent("thread.route-taken", threadId, {
        to: ThreadId.make("reviewer"),
        round: 1,
        kind: "loop-back",
      });
      yield* writeEvents([
        yield* loomEvent("thread.attention-cleared", threadId, { reason: "error" }),
        outcome,
        recorded,
        loopBack,
        yield* loomEvent("thread.report-set", threadId, { reportPath: "/report.md" }),
      ]);
      const done = (yield* store.getWorkstream(threadId))!;
      assert.deepEqual(done.attention, ["awaiting_acceptance"]);
      assert.deepEqual(Object.keys(done.attentionEpisodes), ["awaiting_acceptance"]);
      assert.equal(done.outcome, "done");
      assert.equal(done.outcomeEventId, outcome.id);
      assert.equal(done.lastOutcome?.eventId, recorded.id);
      assert.deepEqual(done.lastRoutes, [
        { to: ThreadId.make("reviewer"), round: 1, kind: "loop-back", eventId: loopBack.id },
      ]);
      assert.isFalse(done.pendingRework);
      assert.equal(done.reportPath, "/report.md");

      yield* writeEvents([
        yield* loomEvent("thread.attention-cleared", threadId, {}),
        yield* loomEvent("thread.route-taken", threadId, {
          to: ThreadId.make("coder"),
          round: 2,
          kind: "loop",
        }),
      ]);
      const cleared = (yield* store.getWorkstream(threadId))!;
      assert.deepEqual(cleared.attention, []);
      assert.deepEqual(cleared.attentionEpisodes, {});
      assert.equal(cleared.gateRounds, 2);
    }),
  );

  it.effect(
    "route-taken appends within a round, replaces on a new round or kind, skips a replay",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const threadId = ThreadId.make("fold-routes");
        yield* seedThread({ threadId });
        yield* writeEvents([yield* created(threadId, ThreadId.make("fold-parent"))]);
        const taken = (to: string, round: number, kind: "loop" | "resolve") =>
          loomEvent("thread.route-taken", threadId, { to: ThreadId.make(to), round, kind });
        const routesOf = Effect.map(store.getWorkstream(threadId), (row) =>
          row!.lastRoutes.map((route) => `${route.kind}:${route.round}:${route.to}`),
        );
        const a1 = yield* taken("a", 1, "loop");
        yield* writeEvents([a1, yield* taken("b", 1, "loop")]);
        assert.deepEqual(yield* routesOf, ["loop:1:a", "loop:1:b"]);
        assert.equal((yield* store.getWorkstream(threadId))!.gateRounds, 1);
        yield* applyLoomProjectionEvent(yield* SqlClient.SqlClient, a1); // a rebuild re-applying it
        assert.deepEqual(yield* routesOf, ["loop:1:a", "loop:1:b"]);
        yield* writeEvents([yield* taken("a", 2, "loop")]);
        assert.deepEqual(yield* routesOf, ["loop:2:a"]);
        yield* writeEvents([yield* taken("a", 2, "resolve"), yield* taken("b", 2, "resolve")]);
        assert.deepEqual(yield* routesOf, ["resolve:2:a", "resolve:2:b"]);
      }),
  );

  it.effect("copies a dispatched history event's log row into loom_thread_history", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const threadId = ThreadId.make("history-write");
      yield* seedThread({ threadId });
      yield* writeEvents([yield* created(threadId, ThreadId.make("fold-parent"))]);
      yield* dispatch({
        type: "thread.outcome.set",
        commandId: CommandId.make("command:mcp:cancel-1"),
        threadId,
        createdAt: DateTime.formatIso(yield* DateTime.now),
        outcome: "cancelled",
      });
      assert.deepEqual(
        yield* sql`SELECT event_type, command_id, event_version FROM loom_thread_history
          WHERE thread_id = ${threadId}`,
        [
          {
            event_type: "thread.outcome-set",
            command_id: "command:mcp:cancel-1",
            event_version: 2,
          },
        ],
      );
    }),
  );

  it.effect("a commit refused after the fold leaves no sidecar change and no event", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      const store = yield* LoomStoreV2;
      const threadId = ThreadId.make("refused-commit");
      yield* seedThread({ threadId });
      yield* writeEvents([yield* created(threadId, ThreadId.make("fold-parent"))]);
      const before = yield* store.getWorkstream(threadId);
      yield* sql`CREATE TRIGGER refuse_history BEFORE INSERT ON loom_thread_history
        BEGIN SELECT RAISE(ABORT, 'refused'); END`;
      const refused = yield* dispatch({
        type: "thread.outcome.set",
        commandId: CommandId.make("command:mcp:refused-1"),
        threadId,
        createdAt: DateTime.formatIso(yield* DateTime.now),
        outcome: "cancelled",
      }).pipe(Effect.exit, Effect.ensuring(Effect.orDie(sql`DROP TRIGGER refuse_history`)));
      assert.equal(refused._tag, "Failure");
      assert.deepEqual(yield* store.getWorkstream(threadId), before);
      assert.lengthOf(
        yield* sql`SELECT 1 FROM orchestration_events
          WHERE stream_id = ${threadId} AND event_type = 'thread.outcome-set'`,
        0,
      );
    }),
  );

  it.effect("records consult and peer-message edges and appends the send log once", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const sender = ThreadId.make("edge-sender");
      const target = ThreadId.make("edge-target");
      yield* seedThread({ threadId: sender });
      yield* writeEvents([yield* created(sender, null)]);
      const now = DateTime.formatIso(yield* DateTime.now);
      const consult = yield* loomEvent("thread.consult-recorded", sender, {
        askerThreadId: sender,
        targetThreadId: target,
        targetTitle: "Target",
        question: `  What   is ${"x".repeat(200)}`,
        answer: "42",
        resolved: true,
        durationMs: 5,
        createdAt: now,
      });
      const recorded = yield* loomEvent("thread.peer-message-recorded", sender, {
        senderThreadId: sender,
        recordId: "record-1",
        targetThreadId: target,
        targetTitle: "Target",
        message: "hello",
        framedMessage: "[from sender] hello",
        createdAt: now,
      });
      yield* writeEvents([consult, recorded]);
      // A second event for the same record: no second row, no second log entry.
      yield* writeEvents([{ ...recorded, id: EventId.make("event:record-1-again") }]);

      const ws = (yield* store.getWorkstream(sender))!;
      assert.deepEqual(ws.notifySendLog, [{ targetThreadId: target, at: now }]);
      const [summary] = yield* store.consults.listByAsker(sender);
      assert.equal(summary?.count, 1);
      assert.isTrue(summary!.lastQuestionPreview.startsWith("What is x"));
      assert.lengthOf(summary!.lastQuestionPreview, 140);
      assert.deepEqual(
        (yield* store.peerMessages.listPending(target)).map((row) => row.recordId),
        ["record-1"],
      );
      const fields = (yield* store.shellFields([sender])).get(sender)!;
      assert.equal(fields.peerMessages[0]?.pendingCount, 1);
      assert.equal(fields.consults[0]?.targetThreadId, target);

      yield* writeEvents([
        yield* loomEvent("thread.peer-message-delivered", sender, {
          senderThreadId: sender,
          recordId: "record-1",
          updatedAt: now,
        }),
        yield* loomEvent("thread.handoff-recorded", sender, {
          threadId: sender,
          drafterThreadId: null,
          destinationGoalId: GoalId.make("goal:handoff"),
          destinationThreadId: ThreadId.make("handoff-root"),
          createdAt: now,
        }),
      ]);
      assert.deepEqual(yield* store.peerMessages.listPending(target), []);
      assert.deepEqual((yield* store.getWorkstream(sender))?.handoffDestinations, [
        {
          goalId: GoalId.make("goal:handoff"),
          threadId: ThreadId.make("handoff-root"),
          drafterThreadId: sender,
          createdAt: now,
        },
      ]);
    }),
  );

  it.effect("stamps a handoff destination with its origin; human is never downgraded", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const orchestrator = ThreadId.make("origin-orchestrator");
      const source = ThreadId.make("origin-source");
      const drafter = ThreadId.make("origin-drafter");
      const agentRoot = ThreadId.make("origin-agent-root");
      const handoffRoot = ThreadId.make("origin-handoff-root");
      for (const threadId of [orchestrator, source, drafter, agentRoot, handoffRoot])
        yield* seedThread({ threadId });
      const now = DateTime.formatIso(yield* DateTime.now);
      const record = (on: ThreadId, by: ThreadId, destination: ThreadId) =>
        loomEvent("thread.handoff-recorded", on, {
          threadId: on,
          drafterThreadId: by,
          destinationGoalId: GoalId.make(`goal:${destination}`),
          destinationThreadId: destination,
          createdAt: now,
        });
      yield* writeEvents([
        ...(yield* Effect.forEach([orchestrator, source, agentRoot, handoffRoot], (id) =>
          created(id, null),
        )),
        yield* loomEvent("thread.workstream-created", drafter, {
          parentThreadId: null,
          rootThreadId: drafter,
          projectId,
          goalId: null,
          anchorTaskId: null,
          role: "handoff-drafter",
          purpose: "Draft the handoff",
          graphKey: null,
          kickoffBriefPath: null,
          held: false,
          blockedBy: [],
          routes: [],
          spawnGeneration: null,
          forkFromThreadId: source,
          continuesThreadId: null,
        }),
        // An orchestrator's own goal_handoff credits the caller as the agent.
        yield* record(orchestrator, orchestrator, agentRoot),
        // A /handoff: the drafter's record, then the copy on the human's source thread.
        yield* record(drafter, drafter, handoffRoot),
        yield* record(source, drafter, handoffRoot),
        // A later agent record never downgrades the human stamp.
        yield* record(orchestrator, orchestrator, handoffRoot),
      ]);
      assert.deepEqual((yield* store.getWorkstream(agentRoot))?.handoffOrigin, {
        threadId: orchestrator,
        initiatedBy: "agent",
      });
      assert.deepEqual((yield* store.getWorkstream(handoffRoot))?.handoffOrigin, {
        threadId: source,
        initiatedBy: "human",
      });
    }),
  );

  it.effect("goal-set creates a goal-less root's row from its V2 thread", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const threadId = ThreadId.make("goalset-root");
      yield* seedThread({ threadId });
      yield* writeEvents([
        yield* loomEvent("thread.goal-set", threadId, {
          goalId: GoalId.make("goal:set"),
          anchorTaskId: GoalTaskId.make("task:anchor"),
        }),
      ]);
      const row = (yield* store.getWorkstream(threadId))!;
      assert.equal(row.projectId, projectId);
      assert.isNull(row.parentThreadId);
      assert.equal(row.rootThreadId, threadId);
      assert.equal(row.anchorTaskId, "task:anchor");
      // Same goal, anchor omitted: the anchor stays.
      yield* writeEvents([
        yield* loomEvent("thread.goal-set", threadId, { goalId: GoalId.make("goal:set") }),
      ]);
      assert.equal((yield* store.getWorkstream(threadId))?.anchorTaskId, "task:anchor");
    }),
  );

  it.effect("a hand-off from a goal-less root with no row creates the row it is recorded on", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const threadId = ThreadId.make("handoff-goalless-root");
      yield* seedThread({ threadId });
      const now = DateTime.formatIso(yield* DateTime.now);
      const environment = {
        environmentId: EnvironmentId.make("env-sloth"),
        label: "sloth",
        title: "Restore drill",
      };
      yield* writeEvents([
        yield* loomEvent("thread.handoff-recorded", threadId, {
          threadId,
          drafterThreadId: threadId,
          destinationGoalId: GoalId.make("goal:remote"),
          destinationThreadId: ThreadId.make("remote-root"),
          destinationEnvironment: environment,
          createdAt: now,
        }),
      ]);
      const row = (yield* store.getWorkstream(threadId))!;
      assert.isNull(row.goalId);
      assert.equal(row.rootThreadId, threadId);
      assert.deepEqual(row.handoffDestinations, [
        {
          goalId: GoalId.make("goal:remote"),
          threadId: ThreadId.make("remote-root"),
          drafterThreadId: threadId,
          createdAt: now,
          environment: { environmentId: environment.environmentId, label: "sloth" },
          title: "Restore drill",
        },
      ]);
    }),
  );

  it.effect("goal-set on a root created with a role keeps the role", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const threadId = ThreadId.make("goalset-role-root");
      yield* seedThread({ threadId, role: "slack-inbox" });
      yield* writeEvents([
        yield* loomEvent("thread.goal-set", threadId, { goalId: GoalId.make("goal:role") }),
      ]);
      assert.deepInclude((yield* store.getWorkstream(threadId))!, {
        goalId: GoalId.make("goal:role"),
        role: "slack-inbox",
        parentThreadId: null,
        rootThreadId: threadId,
      });
    }),
  );

  it.effect(
    "mirrors upstream archive / unarchive / rename / delete and runs the goal cascades",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const broadcast = yield* LoomGoalBroadcast.LoomGoalBroadcast;
        const orchestrator = yield* Orchestrator.OrchestratorV2;
        const subscription = yield* broadcast.subscribe;
        const goalId = GoalId.make("goal:cascade");
        yield* store.goals.upsert({
          id: goalId,
          projectId,
          slug: "cascade",
          title: "Original",
          description: "",
        });
        const a = ThreadId.make("cascade-a");
        const b = ThreadId.make("cascade-b");
        const plain = ThreadId.make("cascade-plain");
        yield* seedThread({ threadId: a });
        yield* seedThread({ threadId: b });
        yield* seedThread({ threadId: plain });
        yield* writeEvents([yield* created(a, null, goalId), yield* created(b, null, goalId)]);
        const nextItem = Stream.fromSubscription(subscription).pipe(Stream.take(1), Stream.runHead);

        // Renaming one of two live threads leaves the goal alone.
        yield* tick;
        yield* dispatch({
          type: "thread.metadata.update",
          commandId: CommandId.make("rename-a"),
          threadId: a,
          title: "Renamed A",
        });
        assert.equal((yield* store.goals.get(goalId))?.title, "Original");

        yield* tick;
        yield* dispatch({
          type: "thread.archive",
          commandId: CommandId.make("archive-a"),
          threadId: a,
        });
        const archivedA = (yield* store.getWorkstream(a))!;
        assert.isNotNull(archivedA.archivedAt);
        assert.isNull((yield* store.goals.get(goalId))?.archivedAt);

        // b is now the sole live thread: a rename follows into the goal and is broadcast.
        yield* tick;
        yield* dispatch({
          type: "thread.metadata.update",
          commandId: CommandId.make("rename-b"),
          threadId: b,
          title: "Renamed B",
        });
        assert.equal((yield* store.goals.get(goalId))?.title, "Renamed B");
        const renamed = yield* nextItem;
        assert.equal(renamed._tag === "Some" && renamed.value.kind, "goal.updated");

        // Archiving the last live thread archives the goal.
        yield* tick;
        yield* dispatch({
          type: "thread.archive",
          commandId: CommandId.make("archive-b"),
          threadId: b,
        });
        assert.isNotNull((yield* store.goals.get(goalId))?.archivedAt);
        const archived = yield* nextItem;
        assert.isTrue(
          archived._tag === "Some" &&
            archived.value.kind === "goal.updated" &&
            archived.value.goal.archivedAt !== null,
        );

        // Unarchiving resurfaces the goal and stamps the episode.
        yield* tick;
        const stored = yield* orchestrator.dispatch({
          type: "thread.unarchive",
          commandId: CommandId.make("unarchive-a"),
          threadId: a,
        });
        const unarchivedA = (yield* store.getWorkstream(a))!;
        assert.isNull(unarchivedA.archivedAt);
        assert.isNotNull(unarchivedA.unarchivedAt);
        assert.equal(
          unarchivedA.unarchivedEventId,
          stored.storedEvents.find((event) => event.event.type === "thread.unarchived")?.event.id,
        );
        assert.isNull((yield* store.goals.get(goalId))?.archivedAt);

        yield* tick;
        yield* dispatch({
          type: "thread.delete",
          commandId: CommandId.make("delete-a"),
          threadId: a,
        });
        assert.isNotNull((yield* store.getWorkstream(a))?.deletedAt);

        // A thread with no sidecar row is untouched by the mirror.
        yield* tick;
        yield* dispatch({
          type: "thread.archive",
          commandId: CommandId.make("archive-plain"),
          threadId: plain,
        });
        assert.isNull(yield* store.getWorkstream(plain));
      }),
  );

  it.effect("deleting a goal's last undeleted thread soft-deletes the goal and broadcasts it", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const subscription = yield* (yield* LoomGoalBroadcast.LoomGoalBroadcast).subscribe;
      const goalId = GoalId.make("goal:delete-cascade");
      yield* store.goals.upsert({
        id: goalId,
        projectId,
        slug: "gone",
        title: "Gone",
        description: "",
      });
      const first = ThreadId.make("delete-cascade-first");
      const last = ThreadId.make("delete-cascade-last");
      yield* seedThread({ threadId: first });
      yield* seedThread({ threadId: last });
      yield* writeEvents([yield* created(first, null, goalId), yield* created(last, null, goalId)]);
      const deleteThread = (threadId: ThreadId) =>
        tick.pipe(
          Effect.andThen(
            dispatch({
              type: "thread.delete",
              commandId: CommandId.make(`delete:${threadId}`),
              threadId,
            }),
          ),
        );

      yield* deleteThread(first);
      assert.isNull((yield* store.goals.get(goalId))?.deletedAt);
      yield* deleteThread(last);
      const deleted = (yield* store.goals.get(goalId))!;
      assert.equal(deleted.deletedAt, (yield* store.getWorkstream(last))?.deletedAt);
      const removed = yield* Stream.fromSubscription(subscription).pipe(
        Stream.filter((item) => item.kind === "goal.removed"),
        Stream.runHead,
      );
      assert.isTrue(
        removed._tag === "Some" &&
          removed.value.kind === "goal.removed" &&
          removed.value.goalId === goalId,
      );
    }).pipe(Effect.scoped),
  );

  it.effect("joins shell.workstream onto Loom threads only", () =>
    Effect.gen(function* () {
      const orchestrator = yield* Orchestrator.OrchestratorV2;
      const loomThread = ThreadId.make("join-loom");
      const plain = ThreadId.make("join-plain");
      yield* seedThread({ threadId: loomThread });
      yield* seedThread({ threadId: plain });
      yield* writeEvents([
        yield* created(loomThread, null),
        yield* loomEvent("thread.attention-raised", loomThread, { reason: "needs_guidance" }),
      ]);
      const shell = (yield* orchestrator.getThreadShell(loomThread))!;
      assert.deepEqual(shell.workstream?.attention, ["needs_guidance"]);
      assert.deepEqual(shell.workstream?.consults, []);
      assert.notProperty(shell.workstream, "attentionEpisodes");
      assert.notProperty(shell.workstream, "notifySendLog");
      assert.notProperty(yield* orchestrator.getThreadShell(plain), "workstream");
      const snapshot = yield* orchestrator.getShellSnapshot();
      assert.isDefined(snapshot.threads.find((entry) => entry.id === loomThread)?.workstream);
      assert.isUndefined(snapshot.threads.find((entry) => entry.id === plain)?.workstream);
    }),
  );

  it.effect("records a query thread's questions and promotions, replay-safely", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const author = ThreadId.make("query-author");
      const query = ThreadId.make("query-thread");
      yield* seedThread({ threadId: query });
      yield* writeEvents([
        yield* loomEvent("thread.workstream-created", query, {
          parentThreadId: null,
          rootThreadId: query,
          projectId,
          goalId: null,
          anchorTaskId: null,
          role: DOCUMENT_QUERY_ROLE,
          purpose: "Query thread on plans/x/plan.mdx",
          graphKey: null,
          kickoffBriefPath: null,
          held: false,
          blockedBy: [],
          routes: [],
          spawnGeneration: null,
          forkFromThreadId: author,
          continuesThreadId: null,
        }),
      ]);
      assert.isNull((yield* store.getWorkstream(query))?.documentQuery);

      const document = {
        filePath: "plans/x/plan.mdx",
        revision: "0123456789ab",
        authorSource: "signature" as const,
      };
      const question = (n: number) => ({
        messageId: MessageId.make(`message:server:loom:query:${query}:${n}`),
        askedAt: `2026-10-21T00:0${n}:00.000Z`,
        anchor: { anchorKind: "text" as const, textQuote: `passage ${n}`, sectionId: "s2" },
        quotedText: `passage ${n}`,
        sectionTitle: "2. One reader lane",
      });
      const ask = (n: number, revision = document.revision) =>
        dispatch({
          type: "thread.document-query.ask",
          commandId: CommandId.make(`server:query-ask-${n}-${revision}`),
          threadId: query,
          createdAt: question(n).askedAt,
          filePath: document.filePath,
          revision,
          authorSource: document.authorSource,
          question: question(n),
        });
      const promotion = {
        promotionId: "promotion-1",
        promotedAt: "2026-10-21T00:05:00.000Z",
        exchangeAt: question(2).askedAt,
        comment: {
          text: "State that the read lane may trail a same-tick commit.",
          anchor: question(2).anchor,
          quotedText: "passage 2",
          sectionId: "s2",
          sectionTitle: "2. One reader lane",
          rangeLabel: "promoted",
        },
      };
      const promote = (exchangeAt: string, id: string) =>
        dispatch({
          type: "thread.document-query.promote",
          commandId: CommandId.make(id),
          threadId: query,
          createdAt: promotion.promotedAt,
          promotion: { ...promotion, exchangeAt },
        });

      yield* ask(1);
      yield* ask(2);
      // Another revision forks a new query thread; the decider refuses it here.
      const refused = (effect: ReturnType<typeof dispatch>) =>
        Effect.map(Effect.flip(effect), (error) => String((error as { cause?: unknown }).cause));
      assert.include(yield* refused(ask(3, "ba9876543210")), "forks a new one");
      // A replayed asked event appends nothing.
      yield* writeEvents([
        yield* loomEvent("thread.document-query-asked", query, {
          ...document,
          question: question(1),
        }),
      ]);
      assert.include(
        yield* refused(promote("2026-10-21T09:00:00.000Z", "server:query-promote-orphan")),
        "has no question at",
      );
      yield* promote(question(2).askedAt, "server:query-promote-1");
      yield* writeEvents([
        yield* loomEvent("thread.document-query-promoted", query, { promotion }),
      ]);

      const expected = {
        ...document,
        questions: [question(1), question(2)],
        promotions: [promotion],
      };
      assert.deepEqual((yield* store.getWorkstream(query))?.documentQuery, expected);
      assert.deepEqual((yield* store.shellFields([query])).get(query)?.documentQuery, expected);
    }),
  );

  it.effect("a full projection rebuild replays the log over the Loom tables without drift", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const replay = yield* ProjectionReplay.ProjectionReplay;
      const before = yield* store.listPassInput({ newsSince: EPOCH, threadIds: [] });
      const goalsBefore = yield* store.goals.listByProject(projectId, { includeDeleted: true });
      const historyBefore = yield* store.history(ThreadId.make("fold-child"));
      assert.isNotEmpty(historyBefore);
      const verification = yield* replay.rebuild;
      assert.isTrue(verification.valid);
      assert.deepEqual(yield* store.listPassInput({ newsSince: EPOCH, threadIds: [] }), before);
      assert.deepEqual(yield* store.history(ThreadId.make("fold-child")), historyBefore);
      assert.deepEqual(
        yield* store.goals.listByProject(projectId, { includeDeleted: true }),
        goalsBefore,
      );
    }).pipe(
      Effect.provide(
        ProjectionReplay.layer.pipe(
          Layer.provide(Layer.merge(EventStore.layer, ProjectionStore.layer)),
          Layer.provide(NodeCrypto.layerDigest),
        ),
      ),
    ),
  );

  it.effect("goal surface: nothing without loom: true; snapshot goals and items with it", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const broadcast = yield* LoomGoalBroadcast.LoomGoalBroadcast;
      const goal = yield* store.goals.upsert({
        id: GoalId.make("goal:surface"),
        projectId: ProjectId.make("project:surface"),
        slug: "surface",
        title: "Surface",
        description: "",
      });
      const threads = {
        threads: [{ workstream: { goalId: goal.id } }],
        archivedThreads: [],
      } as never;

      const plain = yield* LoomGoalBroadcast.loomShellGoals({});
      const opted = yield* LoomGoalBroadcast.loomShellGoals({ loom: true });
      yield* broadcast.publish(LoomGoalBroadcast.goalShellItem(goal));

      assert.deepEqual(yield* plain.snapshotGoals(threads), {});
      assert.deepEqual(yield* Stream.runCollect(plain.items), []);
      const snapshot = yield* opted.snapshotGoals(threads);
      assert.deepEqual("goals" in snapshot ? snapshot.goals.map((entry) => entry.id) : [], [
        goal.id,
      ]);
      assert.notProperty("goals" in snapshot ? snapshot.goals[0] : {}, "deletedAt");
      const item = yield* Stream.runHead(opted.items);
      assert.equal(item._tag === "Some" && item.value.kind, "goal.updated");
    }).pipe(Effect.scoped),
  );
});
