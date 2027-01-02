/**
 * workstream_submit and set_outcome on the real orchestrator: the routing echo per outcome, the
 * terminal, reserved, hold and response-block refusals before any report is written, and the
 * self-issued `done` guard (pending rework, unresolved gate) versus a parent's `done` with the
 * arm's warning.
 */
import { assert, it } from "@effect/vitest";
import { CommandId, GoalId, MessageId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as SqlClient from "effect/sql/SqlClient";
import * as TestClock from "effect/testing/TestClock";

import { LoomStoreV2 } from "../../../../loom/projection/LoomStore.ts";
import {
  NO_RESPONSE_BLOCK,
  SUBMIT_REFUSED_WHILE_HELD,
  SUBMIT_REFUSED_WHILE_RAISED,
} from "../../../../loom/prompt/prose.ts";
import * as PendingSteering from "../../../../loom/steering/pendingSteering.ts";
import {
  completeSeededRun,
  loomEvent,
  seedRunningRun,
  seedThread,
  writeEvents,
} from "../../../../loom/testkit/loomOrchestratorLayer.ts";
import * as Orchestrator from "../../../../orchestration-v2/Orchestrator.ts";
import {
  REPORT_REPEAT_REFUSAL,
  ROOT_REPORT_REPEAT_REFUSAL,
  SUBMIT_REFUSED_WHILE_UNREAD,
} from "../render.ts";
import { callAs, HandlerTestLayer, spawnedId } from "./handlers.testkit.ts";

const spawn = (parent: ThreadId, title: string, extra: Record<string, unknown> = {}) =>
  Effect.map(
    callAs(parent, "workstream_spawn", {
      role: "coder",
      title,
      purpose: `Deliver ${title}.`,
      ...extra,
    }),
    (result) => spawnedId(result.text),
  );

const report = (response: string) => `<!-- response -->\n${response}\n<!-- /response -->`;

/** A root with a coder and a reviewer gated on it. */
const gatedPair = (root: ThreadId) =>
  Effect.gen(function* () {
    yield* seedThread({ threadId: root });
    const coder = yield* spawn(root, "Coder");
    const reviewer = yield* spawn(root, "Review", { role: "reviewer", gate: { rework: coder } });
    return { coder, reviewer };
  });

it.layer(HandlerTestLayer)("workstream submit and set_outcome", (it) => {
  it.effect("submit echoes terminal, needs_human and yield, and records the report", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = ThreadId.make("submit-root");
      yield* seedThread({ threadId: root });
      const done = yield* spawn(root, "Done");
      const human = yield* spawn(root, "Human");
      const yielded = yield* spawn(root, "Yielded");

      const terminal = yield* callAs(done, "workstream_submit", {
        markdown: report("# Report"),
        counts: { mustFix: 0, niceToHave: 2 },
        contested: ["a finding I reject"],
      });
      assert.isFalse(terminal.isError, terminal.text);
      assert.include(terminal.text, "outcome done (dependents released)");
      const row = (yield* store.getWorkstream(done))!;
      assert.equal(row.outcome, "done");
      assert.include(terminal.text, row.reportPath!);
      assert.equal(
        yield* (yield* FileSystem.FileSystem).readFileString(row.reportPath!),
        report("# Report"),
      );
      assert.deepEqual(row.lastOutcome?.counts, { mustFix: 0, niceToHave: 2 });
      assert.deepEqual(row.lastOutcome?.contested, ["a finding I reject"]);

      const attention = yield* callAs(human, "workstream_submit", {
        markdown: report("stuck"),
        outcome: "needs_human",
      });
      assert.include(attention.text, "needs_guidance raised");
      assert.include(attention.text, "you are not done");
      assert.deepEqual((yield* store.getWorkstream(human))!.attention, ["needs_guidance"]);

      const yieldEcho = yield* callAs(yielded, "workstream_submit", {
        markdown: report("over to you"),
        outcome: "rework_approach",
      });
      assert.include(yieldEcho.text, "YIELDED to your parent orchestrator: you are NOT done");
      assert.deepEqual((yield* store.getWorkstream(yielded))!.attention, ["awaiting_orchestrator"]);
    }),
  );

  it.effect(
    "an anchored child's submit lists its branch's open lines; ticked or unanchored, none",
    () =>
      Effect.gen(function* () {
        const root = ThreadId.make("branch-root");
        const goalId = GoalId.make("goal:branch");
        yield* seedThread({ threadId: root });
        yield* (yield* LoomStoreV2).goals.upsert({
          id: goalId,
          projectId: ProjectId.make("project:loom-test"),
          slug: "branch",
          title: "Goal branch",
          description: "",
        });
        yield* (yield* Orchestrator.OrchestratorV2).dispatch({
          type: "thread.goal.set",
          commandId: CommandId.make("command:branch:goal-set"),
          threadId: root,
          createdAt: DateTime.formatIso(yield* DateTime.now),
          goalId,
        });
        const add = (text: string, parentTaskId?: string) =>
          Effect.map(
            callAs(root, "goal_task_add", { text, ...(parentTaskId ? { parentTaskId } : {}) }),
            (result) => result.text.match(/^Added task (\S+):/)![1]!,
          );
        const open = yield* add("Build the chip");
        const verify = yield* add("Verify the chip", open);
        const shipped = yield* add("Ship the docs", open);
        const ticked = yield* add("Tidy the copy");
        yield* callAs(root, "goal_task_update", { taskId: shipped, done: true });
        yield* callAs(root, "goal_task_update", { taskId: ticked, done: true });

        const anchored = yield* spawn(root, "Anchored", { anchorTaskId: open });
        const reply = yield* callAs(anchored, "workstream_submit", { markdown: report("done") });
        assert.match(
          reply.text,
          new RegExp(
            `Report: \\S+\\n\\nStill open in your branch; your parent's notice of your completion lists these lines:\\n  Build the chip \\(${open}\\)   your anchor\\n    Verify the chip \\(${verify}\\)$`,
          ),
        );

        const finished = yield* spawn(root, "Finished", { anchorTaskId: ticked });
        const unanchored = yield* spawn(root, "Unanchored");
        for (const thread of [finished, unanchored]) {
          const quiet = yield* callAs(thread, "workstream_submit", { markdown: report("done") });
          assert.match(quiet.text, /^Work submitted: [^\n]+\nReport: \S+$/);
        }
      }),
  );

  it.effect("submit echoes a gate loop as not done and a resolve as done for both", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const looped = yield* gatedPair(ThreadId.make("loop-root"));
      yield* callAs(looped.coder, "workstream_submit", { markdown: report("code") });
      const loop = yield* callAs(looped.reviewer, "workstream_submit", {
        markdown: report("fix these"),
        outcome: "needs_rework",
        counts: { mustFix: 1, niceToHave: 0 },
      });
      assert.include(
        loop.text,
        "findings routed to the coder for rework (round 1): you are NOT done",
      );
      assert.match(loop.text, /\.round-1\.md$/);
      assert.isNull((yield* store.getWorkstream(looped.reviewer))!.outcome);

      const resolved = yield* gatedPair(ThreadId.make("resolve-root"));
      yield* callAs(resolved.coder, "workstream_submit", { markdown: report("code") });
      const clean = yield* callAs(resolved.reviewer, "workstream_submit", {
        markdown: report("lgtm"),
        outcome: "clean",
      });
      assert.include(clean.text, "the review gate RESOLVED");
      assert.equal((yield* store.getWorkstream(resolved.reviewer))!.outcome, "done");
    }),
  );

  it.effect(
    "a gate over several siblings: rework refusals land before any report; the verdict names the reopened set",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const root = ThreadId.make("trio-root");
        yield* seedThread({ threadId: root });
        const a = yield* spawn(root, "A");
        const b = yield* spawn(root, "B");
        const c = yield* spawn(root, "C");
        const reviewer = yield* spawn(root, "Review", {
          role: "reviewer",
          gate: { rework: [a, b, c] },
        });
        for (const coder of [a, b, c])
          yield* callAs(coder, "workstream_submit", { markdown: report("code") });

        const unnamed = yield* callAs(reviewer, "workstream_submit", {
          markdown: report("fix these"),
          outcome: "needs_rework",
        });
        assert.isTrue(unnamed.isError);
        assert.include(unnamed.text, `any of: ${a}, ${b}, ${c}`);
        const stray = yield* callAs(reviewer, "workstream_submit", {
          markdown: report("fix these"),
          outcome: "needs_rework",
          rework: [a, root],
        });
        assert.isTrue(stray.isError);
        assert.include(stray.text, `rework names ${root}`);
        assert.isNull((yield* store.getWorkstream(reviewer))!.reportPath);

        const loop = yield* callAs(reviewer, "workstream_submit", {
          markdown: report("fix these"),
          outcome: "needs_rework",
          rework: [`thread:${b}`, a],
        });
        assert.isFalse(loop.isError, loop.text);
        assert.include(loop.text, `findings routed to \`${a}\`, \`${b}\` for rework (round 1)`);
        assert.include(loop.text, `not reopened: \`${c}\``);
        assert.include(loop.text, "once all of them have resubmitted");
        assert.deepEqual(
          (yield* store.getWorkstream(reviewer))!.lastRoutes.map((route) => route.to),
          [a, b],
        );
      }),
  );

  it.effect("a report with no non-empty response block is refused before it is written", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = ThreadId.make("block-root");
      yield* seedThread({ threadId: root });
      const child = yield* spawn(root, "Blockless");
      for (const markdown of [
        "## What I did\nAll of it.",
        "<!-- response -->\n<!-- /response -->\nBody.",
      ]) {
        const refused = yield* callAs(child, "workstream_submit", { markdown });
        assert.isTrue(refused.isError);
        assert.equal(refused.text, NO_RESPONSE_BLOCK);
      }
      assert.isNull((yield* store.getWorkstream(child))!.reportPath);
      const accepted = yield* callAs(child, "workstream_submit", { markdown: report("Done.") });
      assert.isFalse(accepted.isError, accepted.text);
      assert.equal((yield* store.getWorkstream(child))!.outcome, "done");
    }),
  );

  it.effect("a submit the arm would refuse leaves the recorded report and its search row", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const fs = yield* FileSystem.FileSystem;
      const sql = yield* SqlClient.SqlClient;
      const indexed = (threadId: ThreadId) =>
        Effect.map(
          sql<{ readonly text: string }>`SELECT text FROM loom_thread_search
            WHERE thread_id = ${threadId} AND kind = 'report'`,
          (rows) => rows.map((row) => row.text),
        );
      const root = ThreadId.make("refused-root");
      yield* seedThread({ threadId: root });
      const done = yield* spawn(root, "Finished");
      yield* callAs(done, "workstream_submit", { markdown: report("original") });
      const reportPath = (yield* store.getWorkstream(done))!.reportPath!;

      const terminal = yield* callAs(done, "workstream_submit", { markdown: report("revised") });
      assert.isTrue(terminal.isError);
      assert.include(terminal.text, "its hand-back is closed");
      assert.equal(yield* fs.readFileString(reportPath), report("original"));
      assert.deepEqual(yield* indexed(done), [report("original")]);

      const fresh = yield* spawn(root, "Fresh");
      const reserved = yield* callAs(fresh, "workstream_submit", {
        markdown: report("quiet"),
        outcome: "quiescent",
      });
      assert.isTrue(reserved.isError);
      assert.include(reserved.text, "reserved for the server");
      assert.isNull((yield* store.getWorkstream(fresh))!.reportPath);
      assert.deepEqual(yield* indexed(fresh), []);
    }),
  );

  it.effect(
    "D19: a completing submit is refused while a raised hold stands, before any report",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const root = ThreadId.make("d19-root");
        yield* seedThread({ threadId: root });
        const child = yield* spawn(root, "Stuck");
        yield* callAs(root, "workstream_request_attention", {
          threadId: child,
          reason: "needs_guidance",
        });
        const refused = yield* callAs(child, "workstream_submit", { markdown: report("done!") });
        assert.isTrue(refused.isError);
        assert.equal(refused.text, SUBMIT_REFUSED_WHILE_RAISED);
        assert.isNull((yield* store.getWorkstream(child))!.reportPath);
      }),
  );

  it.effect(
    "a held hand-back: one call holds; a plain submit is refused until the human writes; their round dispatches nothing",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const fs = yield* FileSystem.FileSystem;
        const root = ThreadId.make("held-root");
        yield* seedThread({ threadId: root });
        const child = yield* spawn(root, "Brief");

        const selfRaise = yield* callAs(child, "workstream_request_attention", {
          reason: "awaiting_acceptance",
        });
        assert.isTrue(selfRaise.isError);
        assert.deepEqual((yield* store.getWorkstream(child))!.attention, []);

        const held = yield* callAs(child, "workstream_submit", {
          markdown: report("brief v1"),
          outcome: "awaiting_acceptance",
        });
        assert.isFalse(held.isError, held.text);
        assert.include(held.text, "you are held `awaiting_acceptance`");
        const first = (yield* store.getWorkstream(child))!;
        assert.deepEqual(first.attention, ["awaiting_acceptance"]);
        assert.isNull(first.outcome);
        assert.equal(first.lastOutcome?.outcome, "awaiting_acceptance");

        // No human in this turn: completing would release the work behind the hold.
        const early = yield* callAs(child, "workstream_submit", { markdown: report("all done") });
        assert.isTrue(early.isError);
        assert.equal(early.text, SUBMIT_REFUSED_WHILE_HELD);
        assert.equal(yield* fs.readFileString(first.reportPath!), report("brief v1"));

        // The human corrects in the child: the hold stands, and a held re-hand-back only rewrites the report.
        yield* (yield* Orchestrator.OrchestratorV2).dispatch({
          type: "message.dispatch",
          commandId: CommandId.make("held-human-correction"),
          threadId: child,
          messageId: MessageId.make("message:held-human-correction"),
          text: "Rename the second section.",
          attachments: [],
          createdBy: "user",
          creationSource: "web",
          dispatchMode: { type: "queue_after_active" },
        });
        assert.deepEqual((yield* store.getWorkstream(child))!.attention, ["awaiting_acceptance"]);
        const again = yield* callAs(child, "workstream_submit", {
          markdown: report("brief v2"),
          outcome: "awaiting_acceptance",
        });
        assert.isFalse(again.isError, again.text);
        assert.include(again.text, "your parent is not told of this round");
        const silent = (yield* store.getWorkstream(child))!;
        assert.deepEqual(silent.lastOutcome, first.lastOutcome);
        assert.equal(yield* fs.readFileString(silent.reportPath!), report("brief v2"));

        // The human approves in the same thread: the plain submit completes and clears the hold.
        const approved = yield* callAs(child, "workstream_submit", { markdown: report("final") });
        assert.isFalse(approved.isError, approved.text);
        const done = (yield* store.getWorkstream(child))!;
        assert.equal(done.outcome, "done");
        assert.deepEqual(done.attention, []);
      }),
  );

  it.effect(
    "a finished child the human wrote to adds a dated section; one nobody wrote to is refused",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const fs = yield* FileSystem.FileSystem;
        const root = ThreadId.make("addition-root");
        yield* seedThread({ threadId: root });
        const finished = yield* spawn(root, "Finished");
        const original = `${report("CSV rows carry their currency.")}\n\n- The column reads \`invoice.currency\`.\n- Tests: 15 passed.\n- Commit 4be19c2.`;
        yield* callAs(finished, "workstream_submit", { markdown: original });
        const done = (yield* store.getWorkstream(finished))!;

        // Nobody has written since it finished: refused, with what to do instead.
        const unwritten = yield* callAs(finished, "workstream_submit", {
          markdown: report("more"),
        });
        assert.isTrue(unwritten.isError);
        assert.include(unwritten.text, "its hand-back is closed");
        assert.equal(yield* fs.readFileString(done.reportPath!), original);

        yield* TestClock.adjust("1 minute");
        yield* (yield* Orchestrator.OrchestratorV2).dispatch({
          type: "message.dispatch",
          commandId: CommandId.make("addition-human"),
          threadId: finished,
          messageId: MessageId.make("message:addition-human"),
          text: "Also cover the retry path.",
          attachments: [],
          createdBy: "user",
          creationSource: "web",
          dispatchMode: { type: "queue_after_active" },
        });
        // The report again with one sentence changed is a resend: refused, nothing written.
        const resent = yield* callAs(finished, "workstream_submit", {
          markdown: original.replace("Tests: 15 passed.", "Tests: 16 passed."),
        });
        assert.isTrue(resent.isError);
        assert.equal(resent.text, REPORT_REPEAT_REFUSAL);
        assert.equal(yield* fs.readFileString(done.reportPath!), original);

        // Quoting one line of it beside what is new is an addition.
        const added = yield* callAs(finished, "workstream_submit", {
          markdown: `${report("retry path covered")}\n\n- The column reads \`invoice.currency\`.\n- Retries back off for 30 s.`,
        });
        assert.isFalse(added.isError, added.text);
        assert.include(added.text, "Added to your report as a dated section");
        assert.include(added.text, `Report: ${done.reportPath}`);
        const file = yield* fs.readFileString(done.reportPath!);
        assert.isTrue(file.startsWith(original));
        assert.match(
          file,
          /\n## Added after finishing · .+\n\n<!-- response -->\nretry path covered/,
        );
        // The original resent after an addition is still a resend.
        const again = yield* callAs(finished, "workstream_submit", { markdown: original });
        assert.equal(again.text, REPORT_REPEAT_REFUSAL);
        assert.equal(yield* fs.readFileString(done.reportPath!), file);
        // No event: the row, its outcome and the work behind it are untouched.
        const after = (yield* store.getWorkstream(finished))!;
        assert.deepEqual(
          [after.outcome, after.lastOutcome, after.reportPath, after.attention],
          [done.outcome, done.lastOutcome, done.reportPath, done.attention],
        );

        const cancelled = yield* spawn(root, "Abandoned");
        yield* callAs(root, "workstream_set_outcome", {
          threadId: cancelled,
          outcome: "cancelled",
        });
        const refused = yield* callAs(cancelled, "workstream_submit", { markdown: report("late") });
        assert.isTrue(refused.isError);
        assert.include(refused.text, "your parent abandoned this work");
      }),
  );

  it.effect("a finished root the human wrote to declares again: a new outcome, one report", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = ThreadId.make("redeclare-root");
      yield* seedThread({ threadId: root, role: "orchestrator" });
      const original = report("Shipped the import.");
      yield* callAs(root, "workstream_submit", { markdown: original });
      const first = (yield* store.getWorkstream(root))!;
      const closed = yield* callAs(root, "workstream_submit", { markdown: report("more") });
      assert.include(closed.text, "already marked finished in this turn");

      yield* TestClock.adjust("1 minute");
      yield* (yield* Orchestrator.OrchestratorV2).dispatch({
        type: "message.dispatch",
        commandId: CommandId.make("redeclare-human"),
        threadId: root,
        messageId: MessageId.make("message:redeclare-human"),
        text: "Also cover the retry path.",
        attachments: [],
        createdBy: "user",
        creationSource: "web",
        dispatchMode: { type: "queue_after_active" },
      });
      yield* TestClock.adjust("1 minute");
      const resent = yield* callAs(root, "workstream_submit", { markdown: original });
      assert.isTrue(resent.isError);
      assert.equal(resent.text, ROOT_REPORT_REPEAT_REFUSAL);
      const again = yield* callAs(root, "workstream_submit", { markdown: report("Retries too.") });
      assert.isFalse(again.isError, again.text);
      assert.include(again.text, "Marked finished and report recorded");
      const second = (yield* store.getWorkstream(root))!;
      assert.equal(second.outcome, "done");
      assert.isAbove(Date.parse(second.outcomeAt!), Date.parse(first.outcomeAt!));
      assert.equal(second.reportPath, first.reportPath);
      const file = yield* (yield* FileSystem.FileSystem).readFileString(second.reportPath!);
      assert.isTrue(file.startsWith(original));
      assert.include(file, "Retries too.");
    }),
  );

  it.effect("a root's steps go on the human's list, and its echo counts what is new", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = ThreadId.make("steps-root");
      yield* seedThread({ threadId: root, role: "orchestrator" });
      const openTexts = Effect.map(store.humanSteps.openForThread(root), (steps) =>
        steps.map((step) => step.text),
      );
      const first = yield* callAs(root, "workstream_submit", {
        markdown: report("Capped the worker."),
        humanSteps: [" Run the installer. ", "", "Press the button."],
      });
      assert.isFalse(first.isError, first.text);
      assert.include(first.text, "2 steps are now on the human's list of steps, where they stay");
      assert.deepEqual(yield* openTexts, ["Run the installer.", "Press the button."]);

      // A second submit in the turn is refused, and its text names the way to add a forgotten step.
      const forgotten = { markdown: report("Capped it."), humanSteps: ["Press the button.", "C"] };
      const closed = yield* callAs(root, "workstream_submit", forgotten);
      assert.isTrue(closed.isError);
      assert.include(closed.text, "or a step is missing from the human's list");
      yield* callAs(root, "workstream_set_outcome", { outcome: "none" });
      assert.isNull((yield* store.getWorkstream(root))!.outcome);
      const again = yield* callAs(root, "workstream_submit", forgotten);
      assert.isFalse(again.isError, again.text);
      assert.include(
        again.text,
        "1 step is now on the human's list of steps and 1 was already there",
      );
      assert.equal((yield* store.getWorkstream(root))!.outcome, "done");
      assert.deepEqual(yield* openTexts, ["Run the installer.", "Press the button.", "C"]);
    }),
  );

  it.effect.each([
    { name: "the same turn", laterTurn: false },
    { name: "a later turn", laterTurn: true },
  ])(
    "a root that clears its mark and submits in $name replaces only the section it withdrew",
    ({ laterTurn }) =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const fs = yield* FileSystem.FileSystem;
        const root = ThreadId.make(`withdrawing-root-${laterTurn ? "later" : "same"}`);
        yield* seedThread({ threadId: root, role: "orchestrator" });
        let messages = 0;
        const nextTurn = Effect.gen(function* () {
          yield* TestClock.adjust("1 minute");
          const id = `${root}:${++messages}`;
          yield* (yield* Orchestrator.OrchestratorV2).dispatch({
            type: "message.dispatch",
            commandId: CommandId.make(`withdrawing:${id}`),
            threadId: root,
            messageId: MessageId.make(`message:${id}`),
            text: "And one more thing.",
            attachments: [],
            createdBy: "user",
            creationSource: "web",
            dispatchMode: { type: "queue_after_active" },
          });
          yield* TestClock.adjust("1 minute");
        });
        const submit = (text: string, humanSteps: ReadonlyArray<string> = []) =>
          Effect.gen(function* () {
            const result = yield* callAs(root, "workstream_submit", {
              markdown: report(text),
              humanSteps,
            });
            assert.isFalse(result.isError, result.text);
            const row = (yield* store.getWorkstream(root))!;
            assert.equal(row.outcome, "done");
            return yield* fs.readFileString(row.reportPath!);
          });
        const clearMark = Effect.gen(function* () {
          yield* callAs(root, "workstream_set_outcome", { outcome: "none" });
          assert.isNull((yield* store.getWorkstream(root))!.outcome);
          if (laterTurn) yield* nextTurn;
        });

        // With nothing added yet, the whole file is what the cleared mark was made with.
        yield* submit("Capped the worker, wrongly.");
        yield* clearMark;
        const first = yield* submit("Capped the worker.");
        assert.equal(first, report("Capped the worker."));

        yield* nextTurn;
        const second = yield* submit("Added the retry path.");
        assert.isTrue(second.startsWith(`${first}\n\n## Added after finishing · `));
        yield* nextTurn;
        const third = yield* submit("Wrote the docs.", ["Run the installer."]);
        assert.isTrue(third.startsWith(`${second}\n\n## Added after finishing · `));

        // Twice, so a section that took a withdrawn one's place can itself be withdrawn.
        for (const text of ["Wrote the docs again.", "Wrote the docs, step included."]) {
          yield* clearMark;
          const file = yield* submit(text, ["Run the installer.", "Press the button."]);
          assert.isTrue(file.startsWith(`${second}\n\n## Added after finishing · `));
          assert.isTrue(file.endsWith(`\n\n${report(text)}`));
          assert.lengthOf(file.split("## Added after finishing · "), 3);
        }
        assert.deepEqual(
          (yield* store.humanSteps.openForThread(root)).map((step) => step.text),
          ["Run the installer.", "Press the button."],
        );
      }),
  );

  it.effect("a child reopened by its parent still replaces its whole report", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = ThreadId.make("reopening-root");
      yield* seedThread({ threadId: root });
      const child = yield* spawn(root, "Child");
      const fs = yield* FileSystem.FileSystem;
      yield* callAs(child, "workstream_submit", { markdown: report("First.") });
      const { reportPath } = (yield* store.getWorkstream(child))!;
      yield* fs.writeFileString(
        reportPath!,
        `${report("First.")}\n\n## Added after finishing · 01/01/2026, 10:00\n\nMore.`,
      );
      yield* callAs(root, "workstream_set_outcome", { threadId: child, outcome: "none" });
      yield* callAs(child, "workstream_submit", { markdown: report("Second.") });
      assert.equal(yield* fs.readFileString(reportPath!), report("Second."));
    }),
  );

  it.effect("steps that cannot go on the list are refused before a report is written", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = ThreadId.make("steps-refusing-root");
      yield* seedThread({ threadId: root, role: "orchestrator" });
      const child = yield* spawn(root, "Child");
      const refuse = Effect.fnUntraced(function* (
        thread: ThreadId,
        submit: Record<string, unknown>,
        why: string,
      ) {
        const refused = yield* callAs(thread, "workstream_submit", {
          markdown: report("Finished."),
          ...submit,
        });
        assert.isTrue(refused.isError, refused.text);
        assert.include(refused.text, why);
        const row = (yield* store.getWorkstream(thread))!;
        assert.deepEqual([row.outcome, row.reportPath, row.attention], [null, null, []]);
        assert.isEmpty(yield* store.humanSteps.openForThread(thread));
      });
      yield* refuse(child, { humanSteps: ["Press it"] }, "this thread has a parent");
      for (const outcome of ["needs_human", "awaiting_acceptance"])
        yield* refuse(root, { humanSteps: ["Press it"], outcome }, "keeps the thread open");
      yield* refuse(
        root,
        { humanSteps: ["Press it", "x".repeat(1_001)] },
        "step 2 is over 1,000 characters",
      );

      const none = yield* callAs(root, "workstream_submit", {
        markdown: report("Finished."),
        humanSteps: [" "],
      });
      assert.include(none.text, "nothing was put on the human's list of steps");
    }),
  );

  it.effect(
    "a root's completing submit is refused, unwritten, while its run holds an unread message",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const root = ThreadId.make("unread-root");
        yield* seedThread({ threadId: root, role: "orchestrator" });
        const cut = yield* seedRunningRun({ threadId: root });
        yield* PendingSteering.write(root, cut.runId, ["And the docs?"], null);

        const refused = yield* callAs(root, "workstream_submit", { markdown: report("Shipped.") });
        assert.isTrue(refused.isError);
        assert.equal(refused.text, SUBMIT_REFUSED_WHILE_UNREAD);
        const row = (yield* store.getWorkstream(root))!;
        assert.isNull(row.outcome);
        assert.isNull(row.reportPath);
        // Only a completion claims to have read everything.
        const asking = yield* callAs(root, "workstream_submit", {
          markdown: report("Which region?"),
          outcome: "needs_human",
        });
        assert.isFalse(asking.isError, asking.text);

        // The run ends with the message still stashed: a later run's submit is not held by it.
        yield* TestClock.adjust("1 minute");
        yield* completeSeededRun({ threadId: root });
        yield* writeEvents([yield* loomEvent("thread.attention-cleared", root, {})]);
        yield* seedRunningRun({ threadId: root, ordinal: 2 });
        const later = yield* callAs(root, "workstream_submit", { markdown: report("Shipped.") });
        assert.isFalse(later.isError, later.text);
        assert.equal((yield* store.getWorkstream(root))!.outcome, "done");

        const child = yield* spawn(root, "Child");
        const childRun = yield* seedRunningRun({ threadId: child });
        yield* PendingSteering.write(child, childRun.runId, ["One more."], null);
        const handedBack = yield* callAs(child, "workstream_submit", { markdown: report("Done.") });
        assert.isFalse(handedBack.isError, handedBack.text);
      }),
  );

  it.effect(
    "set_outcome: a self-issued done is refused in an unresolved gate or with pending rework",
    () =>
      Effect.gen(function* () {
        const store = yield* LoomStoreV2;
        const root = ThreadId.make("outcome-root");
        const { coder, reviewer } = yield* gatedPair(root);
        for (const self of [reviewer, coder]) {
          const refused = yield* callAs(self, "workstream_set_outcome", { outcome: "done" });
          assert.isTrue(refused.isError, self);
          assert.include(refused.text, "part of an active review gate");
        }

        // Pending rework with the gate dissolved (reviewer cancelled) still refuses the coder.
        yield* writeEvents([
          yield* loomEvent("thread.gate-rework-accepted", coder, {
            sourceThreadId: reviewer,
            round: 1,
          }),
        ]);
        yield* callAs(root, "workstream_set_outcome", { threadId: reviewer, outcome: "cancelled" });
        assert.isTrue((yield* store.getWorkstream(coder))!.pendingRework);
        const pending = yield* callAs(coder, "workstream_set_outcome", { outcome: "done" });
        assert.isTrue(pending.isError);

        // The parent's done is allowed, with the arm's mid-round warning.
        const parents = yield* callAs(root, "workstream_set_outcome", {
          threadId: coder,
          outcome: "done",
        });
        assert.isFalse(parents.isError, parents.text);
        assert.include(parents.text, "Warning: ");
        assert.include(parents.text, "review round is open");
        assert.equal((yield* store.getWorkstream(coder))!.outcome, "done");

        const reopened = yield* callAs(root, "workstream_set_outcome", {
          threadId: coder,
          outcome: "none",
        });
        assert.include(reopened.text, "Reopened");
        assert.isNull((yield* store.getWorkstream(coder))!.outcome);
      }),
  );

  it.effect("set_outcome: a parent's done that clears awaiting_acceptance warns (#321)", () =>
    Effect.gen(function* () {
      const store = yield* LoomStoreV2;
      const root = ThreadId.make("acceptance-root");
      yield* seedThread({ threadId: root });
      const held = yield* spawn(root, "Held");
      const plain = yield* spawn(root, "Plain");
      yield* callAs(held, "workstream_submit", {
        markdown: report("please accept"),
        outcome: "awaiting_acceptance",
      });

      const accepted = yield* callAs(root, "workstream_set_outcome", {
        threadId: held,
        outcome: "done",
      });
      assert.isFalse(accepted.isError, accepted.text);
      assert.include(accepted.text, "Warning: It held an `awaiting_acceptance` hold");
      assert.deepEqual((yield* store.getWorkstream(held))!.attention, []);

      // No hold, or no change (already done), no warning.
      for (const threadId of [plain, held]) {
        const quiet = yield* callAs(root, "workstream_set_outcome", { threadId, outcome: "done" });
        assert.notInclude(quiet.text, "Warning:", threadId);
      }
    }),
  );
});
