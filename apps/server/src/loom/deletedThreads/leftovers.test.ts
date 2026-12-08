// @effect-diagnostics nodeBuiltinImport:off - fixture files on disk.
/**
 * The selection a deleted thread's cleanup and `t3 doctor deleted-threads` share: what it takes,
 * what it keeps and why. Real SQLite with every migration, files in a temporary directory.
 */
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import * as SqlitePersistence from "../../persistence/Sqlite.ts";
import { type DeletedThread, type Selection, selectLeftovers } from "./leftovers.ts";
import {
  DELETED_AT,
  insert,
  makeLayout,
  NOW,
  providerThread,
  thread,
  v1Thread,
  workstream,
} from "./leftovers.testkit.ts";

const deletedThreads = (...ids: ReadonlyArray<string>): ReadonlyArray<DeletedThread> =>
  ids.map((threadId) => ({ threadId, deletedAt: DELETED_AT }));

const taken = (selection: Selection) =>
  selection.leftovers
    .map((leftover) => `${leftover.kind} ${leftover.action} ${leftover.target}`)
    .toSorted();
const keptTargets = (selection: Selection) =>
  selection.kept.map((kept) => `${kept.kind} ${kept.reason} ${kept.target}`).toSorted();

it.effect(
  "takes every kind of leftover a deleted thread holds, and nothing of a live or archived thread",
  () =>
    Effect.gen(function* () {
      const fixture = makeLayout();
      const { stateFile, session, worktree } = fixture;
      const dead = "thread:dead";
      const stem = "thread_dead";
      yield* thread(dead, { deleted: true, worktreePath: worktree });
      yield* thread("thread:live", { worktreePath: worktree });
      yield* thread("thread:archived", { archived: true });
      const deadSession = session("01-dead", worktree);
      const sideCopy = `${deadSession}.bak`;
      const runs = deadSession.slice(0, -".jsonl".length);
      const jobs = NodePath.join(NodePath.dirname(deadSession), "jobs", "01-dead");
      for (const dir of [runs, jobs]) NodeFS.mkdirSync(dir, { recursive: true });
      NodeFS.writeFileSync(sideCopy, "copy");
      NodeFS.writeFileSync(NodePath.join(runs, "run.jsonl"), "{}");
      NodeFS.writeFileSync(NodePath.join(jobs, "log.txt"), "log");
      yield* providerThread(dead, deadSession);
      const liveSession = session("01-live", worktree);
      yield* providerThread("thread:live", liveSession);
      const archivedSession = session("01-archived", worktree);
      yield* providerThread("thread:archived", archivedSession);

      // State-directory files by stem: a dot after the stem, and nothing else.
      const files = [
        stateFile("workstream-briefs", `${stem}.md`),
        stateFile("workstream-reports", `${stem}.md`),
        stateFile("workstream-reports", `${stem}.round-2.md`),
        stateFile("prompt-debug", `${stem}.md`),
        stateFile("prompt-debug", `${stem}.first.md`),
        stateFile("workstream-launch-identity", `${stem}.json`, "{}"),
        stateFile("workstream-launch-identity", `${stem}.kickoff-delivered`),
      ];
      stateFile("workstream-reports", `${stem}_1.md`);
      stateFile("workstream-reports", "thread_deadline.md");
      stateFile("workstream-reports", "thread_live.md");
      const consultCopy = stateFile(
        "workstream-consults",
        "2026-11-02_consult-a.jsonl",
        JSON.stringify({ type: "session", id: "consult-a", parentSession: deadSession }),
      );
      stateFile(
        "workstream-consults",
        "2026-11-02_consult-b.jsonl",
        JSON.stringify({ type: "session", id: "consult-b", parentSession: liveSession }),
      );

      // V1-era threads: the header-id match counts only for a thread in the V1 ledger.
      yield* thread("v1-dead", { deleted: true });
      yield* insert("loom_legacy_imports", {
        thread_id: "v1-dead",
        imported_at: NOW,
        status: "ok",
        session_status: "ok",
      });
      const v1Session = session("v1-dead", worktree);
      yield* thread("seed-dead", { deleted: true });
      session("seed-dead", worktree);

      // Rows.
      yield* insert("loom_thread_history", {
        event_id: "history:1",
        thread_id: dead,
        stream_version: 1,
        event_type: "x",
        occurred_at: NOW,
        event_version: 1,
        payload_json: "{}",
      });
      yield* insert("loom_thread_history", {
        event_id: "history:live",
        thread_id: "thread:live",
        stream_version: 1,
        event_type: "x",
        occurred_at: NOW,
        event_version: 1,
        payload_json: "{}",
      });
      const consult = (event: string, asker: string, target: string) =>
        insert("loom_thread_consults", {
          event_id: event,
          asker_thread_id: asker,
          target_thread_id: target,
          target_title: "Old title",
          question_preview: "q",
          created_at: NOW,
        });
      yield* consult("consult:asked-by", dead, "thread:live");
      yield* consult("consult:asked-of", "thread:live", dead);
      yield* consult("consult:live", "thread:live", "thread:archived");
      const notify = (record: string, sender: string, target: string, status: string) =>
        insert("loom_thread_peer_messages", {
          record_id: record,
          sender_thread_id: sender,
          target_thread_id: target,
          target_title: "Old title",
          message: "m",
          framed_message: "m",
          message_preview: "m",
          status,
          seq: 1,
          created_at: NOW,
        });
      yield* notify("notify:sent", dead, "thread:live", "delivered");
      yield* notify("notify:received", "thread:live", dead, "delivered");
      yield* workstream(dead, { purpose: "client secrets", goal_id: "goal:dead" });
      yield* workstream("thread:live", { purpose: "live purpose", goal_id: "goal:live" });
      yield* v1Thread(dead, { brief: "V1 brief" });
      for (const goal of ["goal:dead", "goal:live"]) {
        yield* insert("loom_goals", {
          goal_id: goal,
          project_id: "project:test",
          slug: goal,
          title: "Mirvac pilot",
          description: "text",
          created_at: NOW,
          updated_at: NOW,
          deleted_at: NOW,
        });
        yield* insert("loom_goal_tasks", {
          task_id: `${goal}:task`,
          goal_id: goal,
          position: 0,
          text: "task",
          done: 0,
          created_at: NOW,
          updated_at: NOW,
        });
        yield* insert("orchestration_events", {
          event_id: `${goal}:event`,
          aggregate_kind: "goal",
          stream_id: goal,
          stream_version: 1,
          event_type: "goal.created",
          occurred_at: NOW,
          actor_kind: "user",
          payload_json: "{}",
          metadata_json: "{}",
        });
      }
      const goalEvent = yield* Effect.flatMap(
        SqlClient.SqlClient,
        (sql) =>
          sql<{
            readonly sequence: number;
          }>`SELECT sequence FROM orchestration_events WHERE stream_id = 'goal:dead'`,
      );

      const selection = yield* selectLeftovers(
        deletedThreads(dead, "v1-dead", "seed-dead"),
        fixture.layout,
      );
      assert.deepEqual(
        taken(selection),
        [
          `brief delete-file ${files[0]}`,
          `consult delete-row consult:asked-by`,
          `consult retitle consult:asked-of`,
          `consult-fork delete-file ${consultCopy}`,
          `goal blank goal:dead`,
          `goal-event delete-row ${goalEvent[0]!.sequence}`,
          `goal-task delete-row goal:dead:task`,
          `history delete-row history:1`,
          `launch-record delete-file ${files[5]}`,
          `launch-record delete-file ${files[6]}`,
          `notify delete-row notify:sent`,
          `notify retitle notify:received`,
          `pi-session delete-file ${deadSession}`,
          `pi-session delete-file ${v1Session}`,
          `pi-side delete-file ${sideCopy}`,
          `pi-side delete-folder ${jobs}`,
          `pi-side delete-folder ${runs}`,
          `prompt-capture delete-file ${files[3]}`,
          `prompt-capture delete-file ${files[4]}`,
          `report delete-file ${files[1]}`,
          `report delete-file ${files[2]}`,
          `v1-thread blank ${dead}`,
          `workstream blank ${dead}`,
        ].toSorted(),
      );
      assert.deepEqual(selection.kept, []);
      assert.isNull(selection.otherHome);

      // Live and archived threads yield nothing, even when asked about directly.
      const live = yield* selectLeftovers(
        deletedThreads("thread:live", "thread:archived"),
        fixture.layout,
      );
      assert.deepEqual(live.leftovers, []);
    }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
);

it.effect(
  "keeps a session file any thread that is not deleted names, and what a live thread still reads",
  () =>
    Effect.gen(function* () {
      const fixture = makeLayout();
      const { session, worktree } = fixture;
      yield* thread("thread:live", { worktreePath: worktree });
      const named = (name: string) => {
        const file = session(`01-${name}`, worktree);
        return Effect.as(
          Effect.andThen(
            thread(`thread:${name}`, { deleted: true }),
            providerThread(`thread:${name}`, file),
          ),
          file,
        );
      };
      // One file per place a live thread's claim is read (plan §3, condition 2).
      const byThread = yield* named("by-thread");
      // Its launch record proves the file is this home's once the live claim lapses.
      const heldRecord = fixture.stateFile(
        "workstream-launch-identity",
        "thread_by-thread.json",
        "{}",
      );
      yield* providerThread("thread:live", byThread, "codex");
      const byTurn = yield* named("by-turn");
      yield* insert("orchestration_v2_projection_provider_turns", {
        provider_turn_id: "turn:1",
        thread_id: "thread:live",
        provider_thread_id: "p",
        node_id: "n",
        ordinal: 1,
        status: "completed",
        payload_json: JSON.stringify({ nativeThreadRef: { nativeId: byTurn } }),
      });
      const byAttempt = yield* named("by-attempt");
      yield* insert("orchestration_v2_projection_run_attempts", {
        attempt_id: "attempt:1",
        thread_id: "thread:live",
        run_id: "r",
        attempt_ordinal: 1,
        root_node_id: "n",
        provider: "pi",
        provider_thread_id: "p",
        status: "completed",
        payload_json: JSON.stringify({ nativeThreadId: byAttempt }),
      });
      const byTransfer = yield* named("by-transfer");
      yield* insert("orchestration_v2_projection_context_transfers", {
        context_transfer_id: "transfer:1",
        source_thread_id: "thread:by-transfer",
        target_thread_id: "thread:live",
        type: "fork",
        status: "completed",
        updated_at: NOW,
        payload_json: JSON.stringify({
          basePoint: { providerThreadRef: { nativeId: byTransfer } },
        }),
      });
      const byHandoff = yield* named("by-handoff");
      yield* insert("orchestration_v2_projection_context_handoffs", {
        context_handoff_id: "handoff:1",
        thread_id: "thread:live",
        target_run_id: "r",
        to_provider_thread_id: "p",
        strategy: "full_thread_summary",
        status: "ready",
        updated_at: NOW,
        payload_json: JSON.stringify({ summaryText: `read ${byHandoff}` }),
      });
      const byLegacy = yield* named("by-legacy");
      yield* insert("loom_legacy_imports", {
        thread_id: "thread:live",
        imported_at: NOW,
        status: "ok",
        session_status: "ok",
        session_path: byLegacy,
      });
      // A fork's source file, named by the deleted fork's own transfer row, is not held by it.
      const forkedSource = yield* named("forked-source");
      yield* thread("thread:dead-fork", { deleted: true });
      yield* insert("orchestration_v2_projection_context_transfers", {
        context_transfer_id: "transfer:2",
        source_thread_id: "thread:forked-source",
        target_thread_id: "thread:dead-fork",
        type: "fork",
        status: "completed",
        updated_at: NOW,
        payload_json: JSON.stringify({
          sourcePoint: { providerThreadRef: { nativeId: forkedSource } },
        }),
      });
      // A thread with no row at all counts as live.
      const byUnknown = yield* named("by-unknown");
      yield* providerThread("thread:no-row", byUnknown);
      // A consult copy of a session a live thread shares is kept with it.
      const sharedCopy = fixture.stateFile(
        "workstream-consults",
        "c.jsonl",
        JSON.stringify({ parentSession: byThread }),
      );

      // Outside pi's folders, directly or through a symlink.
      const outside = fixture.write(
        "elsewhere/2026_01-outside.jsonl",
        JSON.stringify({ id: "01-outside", cwd: worktree }),
      );
      yield* thread("thread:outside", { deleted: true });
      yield* providerThread("thread:outside", outside);
      const linked = NodePath.join(
        fixture.layout.piSessionDirs[0]!,
        "--linked--",
        "2026_01-linked.jsonl",
      );
      NodeFS.mkdirSync(NodePath.dirname(linked));
      NodeFS.symlinkSync(outside, linked);
      yield* thread("thread:linked", { deleted: true });
      yield* providerThread("thread:linked", linked);

      // A launch record a live fork reads, and a notify not yet delivered.
      yield* thread("thread:fork-source", { deleted: true });
      const record = fixture.stateFile(
        "workstream-launch-identity",
        "thread_fork-source.json",
        "{}",
      );
      yield* workstream("thread:live-fork", { fork_from_thread_id: "thread:fork-source" });
      yield* thread("thread:live-fork");
      yield* insert("loom_thread_peer_messages", {
        record_id: "notify:pending",
        sender_thread_id: "thread:fork-source",
        target_thread_id: "thread:live",
        target_title: "t",
        message: "m",
        framed_message: "m",
        message_preview: "m",
        status: "pending",
        seq: 1,
        created_at: NOW,
      });
      // A stem a live thread shares.
      yield* thread("thread:shared", { deleted: true });
      yield* thread("thread:shared.child");
      const sharedReport = fixture.stateFile("workstream-reports", "thread_shared.md");

      // A goal is blanked only once no live thread references it, through either table.
      for (const [goal, via] of [
        ["goal:via-workstream", "workstream"],
        ["goal:via-v1", "v1"],
        ["goal:free", null],
      ] as const) {
        yield* insert("loom_goals", {
          goal_id: goal,
          project_id: "project:test",
          slug: goal,
          title: "t",
          description: "d",
          created_at: NOW,
          updated_at: NOW,
          deleted_at: NOW,
        });
        yield* workstream(`thread:goal-owner-${goal}`, { goal_id: goal });
        yield* thread(`thread:goal-owner-${goal}`, { deleted: true });
        if (via === "workstream") yield* workstream(`thread:goal-live-${goal}`, { goal_id: goal });
        if (via === "v1") yield* v1Thread(`thread:goal-live-${goal}`, { goal_id: goal });
      }

      const ids = [
        "by-thread",
        "by-turn",
        "by-attempt",
        "by-transfer",
        "by-handoff",
        "by-legacy",
        "forked-source",
        "by-unknown",
        "outside",
        "linked",
        "fork-source",
        "shared",
        "dead-fork",
      ].map((name) => `thread:${name}`);
      const goalOwners = ["goal:via-workstream", "goal:via-v1", "goal:free"].map(
        (goal) => `thread:goal-owner-${goal}`,
      );
      const selection = yield* selectLeftovers(
        deletedThreads(...ids, ...goalOwners),
        fixture.layout,
      );
      assert.deepEqual(
        keptTargets(selection),
        [
          `consult-fork live-claim ${sharedCopy}`,
          `launch-record live-fork ${record}`,
          `launch-record session-held ${heldRecord}`,
          `notify pending-notify notify:pending`,
          ...[byThread, byTurn, byAttempt, byTransfer, byHandoff, byLegacy, byUnknown].map(
            (file) => `pi-session live-claim ${file}`,
          ),
          `pi-session outside-pi-folders ${outside}`,
          `pi-session outside-pi-folders ${linked}`,
          `report shared-stem ${sharedReport}`,
        ].toSorted(),
      );
      assert.deepEqual(
        selection.leftovers
          .filter((leftover) => leftover.kind === "pi-session" || leftover.kind === "goal")
          .map((leftover) => leftover.target),
        [forkedSource, "goal:free"],
      );
    }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
);

it.effect("takes a session file only when it is provably this home's", () =>
  Effect.gen(function* () {
    const fixture = makeLayout();
    const project = "/home/someone/project";
    const deletedWith = (name: string, cwd: string, record?: Record<string, unknown>) =>
      Effect.gen(function* () {
        const file = fixture.session(`01-${name}`, cwd);
        yield* thread(`thread:${name}`, { deleted: true });
        yield* providerThread(`thread:${name}`, file);
        if (record !== undefined) {
          fixture.stateFile(
            "workstream-launch-identity",
            `thread_${name}.json`,
            JSON.stringify(record),
          );
        }
        return file;
      });
    const ranHere = yield* deletedWith("ran-here", fixture.worktree);
    const launchedHere = yield* deletedWith("launched-here", project, {});
    const adopted = yield* deletedWith("adopted", project, { adoptedSession: true });
    const noRecord = yield* deletedWith("no-record", project);
    const ids = deletedThreads(
      "thread:ran-here",
      "thread:launched-here",
      "thread:adopted",
      "thread:no-record",
    );

    const selection = yield* selectLeftovers(ids, fixture.layout);
    assert.deepEqual(
      selection.leftovers
        .filter((leftover) => leftover.kind === "pi-session")
        .map((leftover) => leftover.target)
        .toSorted(),
      [ranHere, launchedHere].toSorted(),
    );
    assert.deepEqual(
      keptTargets(selection),
      [
        `pi-session not-provably-ours ${adopted}`,
        `pi-session not-provably-ours ${noRecord}`,
      ].toSorted(),
    );

    // One thread from another Loom home's worktrees: this database is a copy, and no file goes.
    const cockpit = NodePath.join(fixture.root, "cockpit");
    yield* thread("thread:copied", {
      worktreePath: NodePath.join(cockpit, "worktrees", "project", "t3-1"),
    });
    const copy = yield* selectLeftovers(ids, fixture.layout);
    assert.equal(copy.otherHome, cockpit);
    assert.deepEqual(
      copy.leftovers.filter((leftover) => leftover.kind === "pi-session"),
      [],
    );
    assert.deepEqual(copy.kept.map((kept) => kept.reason).toSorted(), [
      "other-home",
      "other-home",
      "other-home",
      "other-home",
    ]);
  }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
);

it.effect("holds a file another table names, or one written after the delete", () =>
  Effect.gen(function* () {
    const fixture = makeLayout();
    const deletedWith = (name: string) =>
      Effect.gen(function* () {
        const file = fixture.session(`01-${name}`, fixture.worktree);
        yield* thread(`thread:${name}`, { deleted: true });
        yield* providerThread(`thread:${name}`, file);
        return file;
      });
    const planted = yield* deletedWith("planted");
    const quoted = yield* deletedWith("quoted");
    const late = yield* deletedWith("late");
    const anHourAfter = Date.parse(DELETED_AT) / 1000 + 3600;
    NodeFS.utimesSync(late, anHourAfter, anHourAfter);
    yield* thread("thread:live");
    // A column condition 2 does not read, on a live thread's row, URI-encoded as provider ids are.
    yield* workstream("thread:live", { purpose: `see provider:pi:${encodeURIComponent(planted)}` });
    // A quotation in a conversation store is not a reference.
    yield* insert("orchestration_v2_projection_turn_items", {
      turn_item_id: "item:1",
      thread_id: "thread:live",
      ordinal: 1,
      type: "assistant_message",
      status: "completed",
      updated_at: NOW,
      payload_json: JSON.stringify({ text: quoted }),
    });

    const selection = yield* selectLeftovers(
      deletedThreads("thread:planted", "thread:quoted", "thread:late"),
      fixture.layout,
    );
    assert.deepEqual(
      keptTargets(selection),
      [`pi-session table-search ${planted}`, `pi-session written-after-delete ${late}`].toSorted(),
    );
    assert.deepEqual(
      selection.leftovers
        .filter((leftover) => leftover.kind === "pi-session")
        .map((leftover) => leftover.target),
      [quoted],
    );
  }).pipe(Effect.provide(SqlitePersistence.layerMemory)),
);
