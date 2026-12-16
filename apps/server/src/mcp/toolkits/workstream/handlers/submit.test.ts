/**
 * workstream_submit and set_outcome on the real orchestrator: the routing echo per outcome, the
 * terminal, reserved, hold and response-block refusals before any report is written, and the
 * self-issued `done` guard (pending rework, unresolved gate) versus a parent's `done` with the
 * arm's warning.
 */
import { assert, it } from "@effect/vitest";
import { CommandId, MessageId, ThreadId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as SqlClient from "effect/sql/SqlClient";
import * as TestClock from "effect/testing/TestClock";

import { LoomStoreV2 } from "../../../../loom/projection/LoomStore.ts";
import {
  SUBMIT_REFUSED_WHILE_HELD,
  SUBMIT_REFUSED_WHILE_RAISED,
} from "../../../../loom/prompt/prose.ts";
import {
  loomEvent,
  seedThread,
  writeEvents,
} from "../../../../loom/testkit/loomOrchestratorLayer.ts";
import * as Orchestrator from "../../../../orchestration-v2/Orchestrator.ts";
import { REPORT_REPEAT_REFUSAL } from "../render.ts";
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
});
