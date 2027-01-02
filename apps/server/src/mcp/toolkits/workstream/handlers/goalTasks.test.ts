/**
 * The goal tools on the real orchestrator: anchored branch scoping, restore by resubmission, the
 * unanchored child's rewrite refusal, owner-only goal_update, exactly one `goal.updated` per
 * write (none for a refusal or no-change rewrite), the unscoped reply with its read mark, and the
 * refusal of a rewrite that would undo what another writer changed since the caller's read.
 */
import { assert, it } from "@effect/vitest";
import { CommandId, GoalId, GoalTaskId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as PubSub from "effect/PubSub";
import * as TestClock from "effect/testing/TestClock";

import { flattenGoalTasks } from "../../../../loom/goals/goalTaskTree.ts";
import { LoomGoalBroadcast } from "../../../../loom/projection/LoomGoalBroadcast.ts";
import { LoomStoreV2 } from "../../../../loom/projection/LoomStore.ts";
import { seedThread } from "../../../../loom/testkit/loomOrchestratorLayer.ts";
import * as Orchestrator from "../../../../orchestration-v2/Orchestrator.ts";
import { callAs, HandlerTestLayer, spawnedId } from "./handlers.testkit.ts";

const projectId = ProjectId.make("project:loom-test");

/** A root on a fresh goal, with the broadcast subscribed before any write. */
const goalRoot = Effect.fn("goalTasksTest.goalRoot")(function* (name: string) {
  const root = ThreadId.make(`${name}-root`);
  const goalId = GoalId.make(`goal:${name}`);
  yield* seedThread({ threadId: root });
  yield* (yield* LoomStoreV2).goals.upsert({
    id: goalId,
    projectId,
    slug: name,
    title: `Goal ${name}`,
    description: "",
  });
  yield* (yield* Orchestrator.OrchestratorV2).dispatch({
    type: "thread.goal.set",
    commandId: CommandId.make(`command:${name}:goal-set`),
    threadId: root,
    createdAt: DateTime.formatIso(yield* DateTime.now),
    goalId,
  });
  const subscription = yield* (yield* LoomGoalBroadcast).subscribe;
  /** The goal items published since the last call. */
  const published = PubSub.takeUpTo(subscription, 100);
  return { root, goalId, published };
});

const taskIdOf = (text: string) => text.match(/^Added task (\S+):/)![1]!;
/** The id on a rewrite reply's `+ text (id)` line. */
const mintedIdOf = (reply: string, text: string) =>
  reply.match(new RegExp(`\\+ ${text} \\((\\S+)\\)`))![1]!;
const OTHERS = "Changed by other threads since you last read the tree:";
const STALE =
  "Nothing was written. This rewrite would undo what others changed after you last read the tree:";
const UNREAD =
  "Nothing was written. This thread has not read the tree, and its rewrite would change tasks it has not seen:";
const resubmit = (scope: "tree" | "branch") =>
  `Make your own changes to this ${scope} and submit it again. This reply is your read of it: the next rewrite is applied as you submit it, so carry each change listed above into it unless you mean to undo that change.`;
/** The stored tree, a `[x] text` per task in document order. */
const storedTree = Effect.fn("goalTasksTest.storedTree")(function* (goalId: GoalId) {
  const goal = yield* (yield* LoomStoreV2).goals.get(goalId);
  return flattenGoalTasks(goal!.tasks).map((task) => `[${task.done ? "x" : " "}] ${task.text}`);
});

it.layer(HandlerTestLayer)("goal task tools", (it) => {
  it.effect("the owner adds, ticks and rewrites the whole tree; one goal.updated per write", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { root, goalId, published } = yield* goalRoot("owner");
        const phase = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Phase one" })).text);
        const step = taskIdOf(
          (yield* callAs(root, "goal_task_add", { text: "Step", parentTaskId: phase })).text,
        );
        const items = yield* published;
        assert.lengthOf(items, 2);
        assert.isTrue(items.every((item) => item.kind === "goal.updated"));

        const ticked = yield* callAs(root, "goal_task_update", { taskId: step, done: true });
        assert.include(ticked.text, `Updated task ${step}.`);
        assert.lengthOf(yield* published, 1);

        // The listed tree resubmitted verbatim writes (and publishes) nothing.
        const listed = (yield* callAs(root, "goal_task_list", {})).text;
        const same = yield* callAs(root, "goal_tasks_rewrite", { markdown: listed });
        assert.include(same.text, "no changes");
        assert.lengthOf(yield* published, 0);

        const rewritten = yield* callAs(root, "goal_tasks_rewrite", {
          markdown: `${listed}\n- [ ] Phase two`,
        });
        assert.include(rewritten.text, "1 added");
        const [item] = yield* published;
        assert.equal(item?.kind, "goal.updated");
        assert.deepEqual(
          item?.kind === "goal.updated" ? flattenGoalTasks(item.goal.tasks).map((t) => t.text) : [],
          ["Phase one", "Step", "Phase two"],
        );
        assert.lengthOf((yield* (yield* LoomStoreV2).goals.get(goalId))!.tasks, 2);
      }),
    ),
  );

  it.effect(
    "an unscoped reply names the write, others' changes since the last read, and a rewrite's new ids",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const { root } = yield* goalRoot("slim");
          const phaseA = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Phase A" })).text);
          const phaseB = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Phase B" })).text);
          const child = spawnedId(
            (yield* callAs(root, "workstream_spawn", {
              role: "reviewer",
              title: "Free reviewer",
              purpose: "Review.",
            })).text,
          );

          // Never stamped (as a row launched without a goal is): its first reply is its read.
          yield* TestClock.adjust("1 second");
          const found = yield* callAs(child, "goal_task_add", {
            text: "Found",
            parentTaskId: phaseB,
          });
          const foundId = taskIdOf(found.text);
          assert.equal(
            found.text,
            [
              `Added task ${foundId}: Found`,
              `Where it sits:\n  Phase B (${phaseB})\n    + Found (${foundId})`,
              `The tree as it stands, which this thread had not read:\n- [ ] Phase A (${phaseA})\n- [ ] Phase B (${phaseB})\n  - [ ] Found (${foundId})`,
              "Goal pulse: 0/3 done · 3 open tasks",
            ].join("\n\n"),
          );

          yield* TestClock.adjust("1 second");
          const ticked = (yield* callAs(root, "goal_task_update", { taskId: phaseA, done: true }))
            .text;
          // The caller's own tick is the write, never one of the others' changes.
          assert.equal(
            ticked,
            [
              `Updated task ${phaseA}.`,
              `Where it sits:\n  [x] Phase A (${phaseA})`,
              `${OTHERS}\n  added    Found (${foundId}), under Phase B`,
              "Goal pulse: 1/3 done · 2 open tasks",
            ].join("\n\n"),
          );
          // Seen once, gone: the next reply has no such section.
          yield* TestClock.adjust("1 second");
          assert.notInclude(
            (yield* callAs(root, "goal_task_update", { taskId: phaseA, text: "Phase A, done" }))
              .text,
            OTHERS,
          );

          // A rewrite's reply carries the ids it minted, under their parents, ready to anchor.
          yield* callAs(child, "goal_task_list", {});
          yield* TestClock.adjust("1 second");
          const listed = (yield* callAs(root, "goal_task_list", {})).text;
          const rewritten = (yield* callAs(root, "goal_tasks_rewrite", {
            markdown: `${listed.replace(/\n {2}- \[ \] Found.*$/m, "").replace(/^- \[ \] Phase B.*$/m, "")}\n- [ ] Phase C\n  - [ ] Step C1`,
          })).text;
          const phaseC = mintedIdOf(rewritten, "Phase C");
          const stepC1 = mintedIdOf(rewritten, "Step C1");
          assert.include(
            rewritten,
            `Added, with the ids the server assigned:\n  + Phase C (${phaseC})\n    + Step C1 (${stepC1})`,
          );
          assert.include(
            rewritten,
            `Removed:\n- [ ] Phase B (${phaseB})\n  - [ ] Found (${foundId})`,
          );
          assert.notInclude(rewritten, OTHERS);
          assert.include(
            (yield* callAs(root, "workstream_spawn", {
              role: "coder",
              title: "Step owner",
              purpose: "Own a step.",
              anchorTaskId: stepC1,
            })).text,
            "Spawned Workstream sub-thread",
          );

          // The child listed before the rewrite: its next reply sees what the root added and removed.
          yield* TestClock.adjust("1 second");
          const noted = (yield* callAs(child, "goal_task_add", { text: "Noted" })).text;
          assert.include(
            noted,
            [
              OTHERS,
              `  added    Phase C (${phaseC})`,
              `  added    Step C1 (${stepC1}), under Phase C`,
              `  removed  Phase B (${phaseB}), with 1 task beneath it`,
            ].join("\n"),
          );
          // Every tree line is bullet-less: pasted into a rewrite, the reply is refused.
          assert.include(
            (yield* callAs(root, "goal_tasks_rewrite", { markdown: noted })).text,
            "Could not parse this line as a task",
          );
        }),
      ),
  );

  it.effect(
    "an anchored child reads, adds and ticks inside its branch; elsewhere only by explicit parent",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const { root, published } = yield* goalRoot("anchored");
          const mine = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Mine" })).text);
          const theirs = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Theirs" })).text);
          const foreign = taskIdOf(
            (yield* callAs(root, "goal_task_add", { text: "Their step", parentTaskId: theirs }))
              .text,
          );
          const child = spawnedId(
            (yield* callAs(root, "workstream_spawn", {
              role: "coder",
              title: "Branch owner",
              purpose: "Own a branch.",
              anchorTaskId: mine,
            })).text,
          );
          yield* published;

          const branch = (yield* callAs(child, "goal_task_list", {})).text;
          assert.include(branch, `- [ ] Mine (${mine})`);
          assert.notInclude(branch, "Theirs");
          assert.include(
            (yield* callAs(child, "goal_task_list", { scope: "tree" })).text,
            "Theirs",
          );

          // Lands under the anchor by default.
          const added = yield* callAs(child, "goal_task_add", { text: "My step" });
          const myStep = taskIdOf(added.text);
          const tasks = (yield* (yield* LoomStoreV2).goals.get(
            (yield* (yield* LoomStoreV2).getWorkstream(child))!.goalId!,
          ))!.tasks;
          assert.equal(
            flattenGoalTasks(tasks).find((task) => task.id === myStep)?.parentTaskId,
            mine,
          );
          // Any task of the goal is a legal explicit parent; the echo shows where it landed.
          const elsewhere = yield* callAs(child, "goal_task_add", {
            text: "Found for them",
            parentTaskId: theirs,
          });
          assert.include(elsewhere.text, "Recorded outside your branch");
          assert.lengthOf(yield* published, 2);

          // Ticking another branch's task is refused and writes nothing.
          const refused = yield* callAs(child, "goal_task_update", { taskId: foreign, done: true });
          assert.include(refused.text, "outside the branch you own");
          assert.lengthOf(yield* published, 0);
          assert.include(
            (yield* callAs(child, "goal_task_update", { taskId: myStep, done: true })).text,
            `Updated task ${myStep}.`,
          );

          // A branch rewrite naming a foreign id is refused; the branch itself is accepted.
          const reaching = yield* callAs(child, "goal_tasks_rewrite", {
            markdown: `- [ ] Mine (${mine})\n  - [ ] Their step (${foreign})`,
          });
          assert.include(reaching.text, "outside the branch you own");
          const own = yield* callAs(child, "goal_tasks_rewrite", {
            markdown: `- [x] Mine, renamed (${mine})`,
          });
          assert.include(own.text, "1 edited");
          assert.include(own.text, "1 removed");
          assert.lengthOf(yield* published, 2);
          const after = flattenGoalTasks(
            (yield* (yield* LoomStoreV2).goals.get(
              (yield* (yield* LoomStoreV2).getWorkstream(child))!.goalId!,
            ))!.tasks,
          ).map((task) => task.text);
          assert.deepEqual(after, ["Mine, renamed", "Theirs", "Their step", "Found for them"]);
        }),
      ),
  );

  it.effect(
    "an owner's rewrite lists what it removed, and resubmitting those lines restores them",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const { root, goalId } = yield* goalRoot("restore");
          const phase = taskIdOf(
            (yield* callAs(root, "goal_task_add", { text: "Phase one" })).text,
          );
          const step = taskIdOf(
            (yield* callAs(root, "goal_task_add", { text: "Step", parentTaskId: phase })).text,
          );
          yield* callAs(root, "goal_task_update", { taskId: step, done: true });
          const kept = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Phase two" })).text);

          // A subtree-only submission wipes the rest, and says exactly what went.
          const wiped = yield* callAs(root, "goal_tasks_rewrite", {
            markdown: `- [ ] Phase two (${kept})`,
          });
          assert.include(wiped.text, "2 removed");
          const removedLines = `- [ ] Phase one (${phase})\n  - [x] Step (${step})`;
          assert.include(wiped.text, `Removed:\n${removedLines}\n`);

          const restored = yield* callAs(root, "goal_tasks_rewrite", {
            markdown: `${removedLines}\n- [ ] Phase two (${kept})`,
          });
          assert.include(restored.text, "2 restored");
          assert.deepEqual(
            flattenGoalTasks((yield* (yield* LoomStoreV2).goals.get(goalId))!.tasks).map((task) => [
              task.id,
              task.parentTaskId,
              task.done,
            ]),
            [
              [phase, null, false],
              [step, phase, true],
              [kept, null, false],
            ],
          );
          // An id that never belonged to the goal is still refused.
          const stranger = yield* callAs(root, "goal_tasks_rewrite", {
            markdown: "- [ ] Ghost (00000000-0000-4000-8000-000000000000)",
          });
          assert.include(stranger.text, "not a task in this goal");
        }),
      ),
  );

  it.effect("an anchored child restores only what was deleted from its own branch", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { root, goalId } = yield* goalRoot("restore-branch");
        const mine = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Mine" })).text);
        const myStep = taskIdOf(
          (yield* callAs(root, "goal_task_add", { text: "My step", parentTaskId: mine })).text,
        );
        const theirs = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Theirs" })).text);
        const foreign = taskIdOf(
          (yield* callAs(root, "goal_task_add", { text: "Their step", parentTaskId: theirs })).text,
        );
        const child = spawnedId(
          (yield* callAs(root, "workstream_spawn", {
            role: "coder",
            title: "Branch owner",
            purpose: "Own a branch.",
            anchorTaskId: mine,
          })).text,
        );
        // The owner prunes the foreign step; the child, having read its branch, prunes its own.
        yield* callAs(child, "goal_task_list", {});
        yield* callAs(root, "goal_tasks_rewrite", {
          markdown: `- [ ] Mine (${mine})\n  - [ ] My step (${myStep})\n- [ ] Theirs (${theirs})`,
        });
        assert.include(
          (yield* callAs(child, "goal_tasks_rewrite", { markdown: `- [ ] Mine (${mine})` })).text,
          `- [ ] My step (${myStep})`,
        );

        const reaching = yield* callAs(child, "goal_tasks_rewrite", {
          markdown: `- [ ] Mine (${mine})\n  - [ ] Their step (${foreign})`,
        });
        assert.include(reaching.text, "outside the branch you own");
        const back = yield* callAs(child, "goal_tasks_rewrite", {
          markdown: `- [ ] Mine (${mine})\n  - [ ] My step (${myStep})`,
        });
        assert.include(back.text, "1 restored");
        assert.deepEqual(
          flattenGoalTasks((yield* (yield* LoomStoreV2).goals.get(goalId))!.tasks).map(
            (task) => task.id,
          ),
          [mine, myStep, theirs],
        );
      }),
    ),
  );

  it.effect(
    "an owner's rewrite that would undo what others wrote since its read is refused; resubmitted, it is applied",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const { root, goalId, published } = yield* goalRoot("stale-owner");
          const store = yield* LoomStoreV2;
          const one = taskIdOf((yield* callAs(root, "goal_task_add", { text: "One" })).text);
          const two = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Two" })).text);
          const child = spawnedId(
            (yield* callAs(root, "workstream_spawn", {
              role: "coder",
              title: "Owner of Two",
              purpose: "Own a task.",
              anchorTaskId: two,
            })).text,
          );
          const panel = GoalTaskId.make("task:panel");
          const read = (yield* callAs(root, "goal_task_list", {})).text;
          assert.equal(read, `- [ ] One (${one})\n- [ ] Two (${two})`);

          // The human adds a task in the Tasks panel; the rewrite, written before, omits it.
          yield* TestClock.adjust("1 second");
          yield* store.tasks.upsert({
            goalId,
            id: panel,
            parentTaskId: null,
            text: "From the panel",
            done: false,
            position: 2,
          });
          yield* published;
          const current = `${read}\n- [ ] From the panel (${panel})`;
          assert.equal(
            (yield* callAs(root, "goal_tasks_rewrite", { markdown: `${read}\n- [ ] Three` })).text,
            [
              `${STALE}\n  added    From the panel (${panel}): your rewrite deletes it`,
              `The tree as it stands, the complete source your next rewrite takes:\n${current}`,
              resubmit("tree"),
            ].join("\n\n"),
          );
          assert.lengthOf(yield* published, 0);
          assert.deepEqual(yield* storedTree(goalId), ["[ ] One", "[ ] Two", "[ ] From the panel"]);

          // A child ticks its task; the rewrite still has it open, under a new parent. A consult
          // fork of the owner lists the tree as the owner meanwhile, which is not the owner's read.
          yield* TestClock.adjust("1 second");
          yield* callAs(child, "goal_task_update", { taskId: two, done: true });
          yield* published;
          yield* TestClock.adjust("1 second");
          assert.include(
            (yield* callAs(root, "goal_task_list", {}, true)).text,
            `- [x] Two (${two})`,
          );
          const unticking = yield* callAs(root, "goal_tasks_rewrite", {
            markdown: `- [ ] One (${one})\n  - [ ] Two (${two})\n- [ ] From the panel (${panel})`,
          });
          assert.include(
            unticking.text,
            `${STALE}\n  ticked   Two (${two}): your rewrite reopens it and moves it under "One"\n\n`,
          );
          assert.lengthOf(yield* published, 0);

          // A rename since the read, as the panel writes it; the rewrite has the old text.
          yield* TestClock.adjust("1 second");
          yield* store.tasks.upsert({
            goalId,
            id: GoalTaskId.make(one),
            parentTaskId: null,
            text: "One, renamed",
            done: false,
            position: 0,
          });
          const renaming = `- [ ] One (${one})\n- [x] Two (${two})\n- [ ] From the panel (${panel})`;
          assert.include(
            (yield* callAs(root, "goal_tasks_rewrite", { markdown: renaming })).text,
            `${STALE}\n  edited   One, renamed (${one}): your rewrite renames it "One"\n\n`,
          );
          assert.deepEqual(yield* storedTree(goalId), [
            "[ ] One, renamed",
            "[x] Two",
            "[ ] From the panel",
          ]);

          // The refusal was its read: the same markdown again is a deliberate rename, and lands.
          assert.include(
            (yield* callAs(root, "goal_tasks_rewrite", { markdown: renaming })).text,
            "Rewrote the task tree: 1 edited.",
          );
          assert.deepEqual(yield* storedTree(goalId), ["[ ] One", "[x] Two", "[ ] From the panel"]);

          // A change the rewrite already agrees with is no reason to refuse it.
          yield* TestClock.adjust("1 second");
          yield* callAs(child, "goal_task_update", { taskId: two, done: false });
          const agreeing = (yield* callAs(root, "goal_tasks_rewrite", {
            markdown: `- [ ] One (${one})\n- [ ] Two (${two})\n- [ ] From the panel (${panel})\n- [ ] Three`,
          })).text;
          assert.include(agreeing, "Rewrote the task tree: 1 added.");
          assert.include(agreeing, `${OTHERS}\n  edited   Two (${two})`);

          // Removed in the panel since the read: resubmitting its line would bring it back.
          yield* TestClock.adjust("1 second");
          yield* store.tasks.markDeleted(goalId, panel);
          assert.include(
            (yield* callAs(root, "goal_tasks_rewrite", {
              markdown: `- [ ] One (${one})\n- [ ] Two (${two})\n- [ ] From the panel (${panel})`,
            })).text,
            `${STALE}\n  removed  From the panel (${panel}): your rewrite restores it\n\n`,
          );
        }),
      ),
  );

  it.effect(
    "an anchored child's stale branch rewrite is refused with its branch; changes outside it never refuse",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const { root, goalId, published } = yield* goalRoot("stale-branch");
          const mine = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Mine" })).text);
          const step = taskIdOf(
            (yield* callAs(root, "goal_task_add", { text: "Step", parentTaskId: mine })).text,
          );
          const theirs = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Theirs" })).text);
          const child = spawnedId(
            (yield* callAs(root, "workstream_spawn", {
              role: "coder",
              title: "Branch owner",
              purpose: "Own a branch.",
              anchorTaskId: mine,
            })).text,
          );
          const branch = `- [ ] Mine (${mine})\n  - [ ] Step (${step})`;
          assert.include((yield* callAs(child, "goal_task_list", {})).text, branch);

          // The owner adds under the child's anchor, and elsewhere; the child's rewrite omits the first.
          yield* TestClock.adjust("1 second");
          const added = taskIdOf(
            (yield* callAs(root, "goal_task_add", { text: "From the owner", parentTaskId: mine }))
              .text,
          );
          yield* callAs(root, "goal_task_add", { text: "Elsewhere", parentTaskId: theirs });
          yield* published;
          const current = `${branch}\n  - [ ] From the owner (${added})`;
          assert.equal(
            (yield* callAs(child, "goal_tasks_rewrite", { markdown: `${branch}\n  - [ ] My own` }))
              .text,
            [
              `${STALE}\n  added    From the owner (${added}): your rewrite deletes it`,
              `Your branch: its root line is your anchor, and this block is the complete source a branch rewrite takes:\n${current}`,
              resubmit("branch"),
            ].join("\n\n"),
          );
          assert.lengthOf(yield* published, 0);

          // The owner ticks a step in the branch; the child's rewrite has it open.
          yield* TestClock.adjust("1 second");
          yield* callAs(root, "goal_task_update", { taskId: step, done: true });
          assert.include(
            (yield* callAs(child, "goal_tasks_rewrite", { markdown: current })).text,
            `${STALE}\n  ticked   Step (${step}): your rewrite reopens it\n\n`,
          );

          // The owner renames the anchor; the child's rewrite has the old text.
          yield* TestClock.adjust("1 second");
          yield* callAs(root, "goal_task_update", { taskId: mine, text: "Mine, sharper" });
          yield* published;
          const renaming = `- [ ] Mine (${mine})\n  - [x] Step (${step})\n  - [ ] From the owner (${added})`;
          assert.include(
            (yield* callAs(child, "goal_tasks_rewrite", { markdown: renaming })).text,
            `${STALE}\n  edited   Mine, sharper (${mine}): your rewrite renames it "Mine"\n\n`,
          );
          assert.lengthOf(yield* published, 0);
          assert.deepEqual(yield* storedTree(goalId), [
            "[ ] Mine, sharper",
            "[x] Step",
            "[ ] From the owner",
            "[ ] Theirs",
            "[ ] Elsewhere",
          ]);
          // Shown the rename, the child renames it back on purpose.
          assert.include(
            (yield* callAs(child, "goal_tasks_rewrite", { markdown: renaming })).text,
            "Rewrote the task tree: 1 edited.",
          );

          // What the owner writes outside the branch is none of the child's rewrite's business.
          yield* TestClock.adjust("1 second");
          yield* callAs(root, "goal_task_update", { taskId: theirs, done: true });
          assert.include(
            (yield* callAs(child, "goal_tasks_rewrite", {
              markdown: `${renaming}\n  - [ ] My own`,
            })).text,
            "Rewrote the task tree: 1 added.",
          );
        }),
      ),
  );

  it.effect(
    "a thread that never read the tree may write a new one, but not change tasks it has not seen",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          // An empty tree holds nothing unseen: the first plan lands.
          const fresh = yield* goalRoot("unread-fresh");
          assert.include(
            (yield* callAs(fresh.root, "goal_tasks_rewrite", { markdown: "- [ ] Plan" })).text,
            "Rewrote the task tree: 1 added.",
          );

          // The human wrote a task before the owner's first look: a plan that omits it is refused.
          const { root, goalId } = yield* goalRoot("unread-owner");
          const panel = GoalTaskId.make("task:first");
          yield* (yield* LoomStoreV2).tasks.upsert({
            goalId,
            id: panel,
            parentTaskId: null,
            text: "From the panel",
            done: false,
            position: 0,
          });
          const tree = `- [ ] From the panel (${panel})`;
          assert.equal(
            (yield* callAs(root, "goal_tasks_rewrite", { markdown: "- [ ] Plan" })).text,
            [
              `${UNREAD}\n  From the panel (${panel}): your rewrite deletes it`,
              `The tree as it stands, the complete source your next rewrite takes:\n${tree}`,
              resubmit("tree"),
            ].join("\n\n"),
          );
          assert.include(
            (yield* callAs(root, "goal_tasks_rewrite", { markdown: `${tree}\n- [ ] Plan` })).text,
            "Rewrote the task tree: 1 added.",
          );

          // An anchored child that never read its branch prunes it only on the second, knowing call.
          const step = taskIdOf(
            (yield* callAs(root, "goal_task_add", { text: "Step", parentTaskId: panel })).text,
          );
          const child = spawnedId(
            (yield* callAs(root, "workstream_spawn", {
              role: "coder",
              title: "Branch owner",
              purpose: "Own a branch.",
              anchorTaskId: panel,
            })).text,
          );
          assert.include(
            (yield* callAs(child, "goal_tasks_rewrite", { markdown: tree })).text,
            `${UNREAD}\n  Step (${step}): your rewrite deletes it\n\n`,
          );
          assert.include(
            (yield* callAs(child, "goal_tasks_rewrite", { markdown: tree })).text,
            "Rewrote the task tree: 1 removed.",
          );
        }),
      ),
  );

  it.effect("an unanchored child may add but never rewrite", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { root, published } = yield* goalRoot("unanchored");
        yield* callAs(root, "goal_task_add", { text: "Phase" });
        const child = spawnedId(
          (yield* callAs(root, "workstream_spawn", {
            role: "reviewer",
            title: "Free reviewer",
            purpose: "Review.",
          })).text,
        );
        yield* published;
        const refused = yield* callAs(child, "goal_tasks_rewrite", { markdown: "- [ ] Mine now" });
        assert.isFalse(refused.isError);
        assert.include(refused.text, "this thread has a parent and no anchor");
        assert.lengthOf(yield* published, 0);
        assert.include(
          (yield* callAs(child, "goal_task_add", { text: "Noted" })).text,
          "Added task",
        );
        assert.lengthOf(yield* published, 1);
      }),
    ),
  );

  it.effect(
    "mcp__t3-code__goal_update renames the goal and publishes once; a taken slug is refused",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const { root, goalId, published } = yield* goalRoot("update");
          yield* goalRoot("update-other");
          yield* published;
          assert.include(
            (yield* callAs(root, "goal_update", { slug: "update-other" })).text,
            "already used",
          );
          const updated = yield* callAs(root, "goal_update", { title: "Renamed", description: "" });
          assert.include(updated.text, `Updated goal ${goalId}.`);
          const items = yield* published;
          assert.lengthOf(items, 1);
          assert.equal(items[0]?.kind === "goal.updated" ? items[0].goal.title : null, "Renamed");

          // Only the owner may reframe the goal; a child's attempt writes nothing.
          const phase = taskIdOf((yield* callAs(root, "goal_task_add", { text: "Phase" })).text);
          const child = spawnedId(
            (yield* callAs(root, "workstream_spawn", {
              role: "coder",
              title: "Anchored",
              purpose: "Work.",
              anchorTaskId: phase,
            })).text,
          );
          yield* published;
          const refused = yield* callAs(child, "goal_update", { description: "changed by child" });
          assert.include(refused.text, "Only the thread that owns this goal");
          assert.lengthOf(yield* published, 0);
          assert.equal((yield* (yield* LoomStoreV2).goals.get(goalId))!.description, "");
        }),
      ),
  );
});
