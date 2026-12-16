/**
 * Parsing `renderGoalTaskTree` output reproduces the tree exactly, so `goal_task_list` output
 * resubmitted to `goal_tasks_rewrite` is a no-op; the rest covers the strict-on-meaning parse rules.
 */
import { GoalId, GoalTaskId, type LoomGoalTask } from "@t3tools/contracts";
import { describe, expect, it } from "@effect/vitest";

import { parseGoalTaskMarkdown, resolveGoalTaskRewrite } from "./goalTaskMarkdown.ts";
import { renderGoalTaskTree } from "./goalTaskRender.ts";
import { buildGoalTaskTree, type FlatGoalTask } from "./goalTaskTree.ts";

const goalId = GoalId.make("goal-markdown");
const uuid = (suffix: string): GoalTaskId =>
  GoalTaskId.make(`0000000${suffix}-0000-4000-8000-00000000000${suffix}`);

const flat = (input: {
  readonly id: string;
  readonly parentTaskId?: string;
  readonly text: string;
  readonly done?: boolean;
  readonly position: number;
}): FlatGoalTask => ({
  id: uuid(input.id),
  goalId,
  parentTaskId: input.parentTaskId === undefined ? null : uuid(input.parentTaskId),
  text: input.text,
  done: input.done ?? false,
  position: input.position,
  createdAt: `2026-01-0${input.position + 1}T00:00:00.000Z`,
  updatedAt: "2026-02-01T00:00:00.000Z",
});

// A realistic tree: nesting, done/open mix, a parenthetical in the text.
const currentFlat: ReadonlyArray<FlatGoalTask> = [
  flat({ id: "1", text: "Author the redesign plan", done: true, position: 0 }),
  flat({ id: "2", text: "Ship the rewrite tool (WP2)", position: 1 }),
  flat({ id: "3", parentTaskId: "2", text: "Markdown parse + diff", position: 0 }),
  flat({ id: "4", parentTaskId: "2", text: "HTTP handler", done: true, position: 1 }),
  flat({ id: "5", text: "Rewrite the guidance", position: 2 }),
];
const currentTree: ReadonlyArray<LoomGoalTask> = buildGoalTaskTree(currentFlat);
const knownIds = new Set(currentFlat.map((task) => task.id as string));

const parseOrThrow = (markdown: string, ids: ReadonlySet<string> = knownIds) => {
  const parsed = parseGoalTaskMarkdown(markdown, ids);
  if ("error" in parsed) throw new Error(`expected a parse, got: ${parsed.error}`);
  return parsed.lines;
};

const errorOf = (markdown: string, ids: ReadonlySet<string> = knownIds): string => {
  const parsed = parseGoalTaskMarkdown(markdown, ids);
  if (!("error" in parsed)) throw new Error("expected a parse error");
  return parsed.error;
};

const rewrite = (markdown: string) =>
  resolveGoalTaskRewrite({
    lines: parseOrThrow(markdown),
    current: currentFlat,
    mintTaskId: (() => {
      let next = 0;
      return () => GoalTaskId.make(`minted-${next++}`);
    })(),
  });

describe("round-trip identity", () => {
  it("reproduces the rendered tree's flat task list exactly", () => {
    const { tasks, summary, changed } = rewrite(renderGoalTaskTree(currentTree));
    expect(changed).toBe(false);
    expect(tasks).toEqual(
      currentFlat.map((task) => ({
        id: task.id,
        parentTaskId: task.parentTaskId,
        text: task.text,
        done: task.done,
        position: task.position,
      })),
    );
    expect(summary).toBe(
      "Rewrote the task tree: no changes (the submitted tree matches the current one).",
    );
  });

  it("re-renders identically after the rewrite is applied", () => {
    const { tasks } = rewrite(renderGoalTaskTree(currentTree));
    const createdAt = new Map(currentFlat.map((task) => [task.id as string, task.createdAt]));
    const applied = buildGoalTaskTree(
      tasks.map((task) => ({
        ...task,
        goalId,
        createdAt: createdAt.get(task.id)!,
        updatedAt: createdAt.get(task.id)!,
      })),
    );
    expect(renderGoalTaskTree(applied)).toBe(renderGoalTaskTree(currentTree));
  });
});

describe("parse rules", () => {
  it("restructures in one submission: re-nests, renames, done-marks, adds and drops", () => {
    const { tasks, summary } = rewrite(
      [
        `- [x] Author the redesign plan (${uuid("1")})`,
        `- [ ] Implementation (${uuid("2")})`,
        `  - [x] Markdown parse + diff (${uuid("3")})`,
        `  * [x] HTTP handler (${uuid("4")})`,
        "  - [ ] CLI subcommand",
      ].join("\n"),
    );
    expect(tasks.map((task) => [task.text, task.parentTaskId, task.position, task.done])).toEqual([
      ["Author the redesign plan", null, 0, true],
      ["Implementation", null, 1, false],
      ["Markdown parse + diff", uuid("2"), 0, true],
      ["HTTP handler", uuid("2"), 1, true],
      ["CLI subcommand", uuid("2"), 2, false],
    ]);
    // Retained ids keep their identity; the new line gets a minted id.
    expect(tasks[1]!.id).toBe(uuid("2"));
    expect(tasks[4]).toMatchObject({ id: "minted-0" });
    // "Rewrite the guidance" was dropped; task 2 renamed; task 3 done-marked;
    // every retained task kept its parent and sibling slot, so nothing moved.
    expect(summary).toBe(
      `Rewrote the task tree: 1 added, 2 edited, 1 removed.\n\nRemoved:\n- [ ] Rewrite the guidance (${uuid("5")})\nResubmit any of these lines, with its (id), in a rewrite to restore that task.`,
    );
  });

  it("rejects an id that is not a task of this goal (a stale read)", () => {
    expect(errorOf(`- [ ] Ghost (${uuid("9")})`)).toContain("your view of the tree is stale");
  });

  it("rejects the same id on two lines", () => {
    expect(errorOf([`- A (${uuid("1")})`, `- B (${uuid("1")})`].join("\n"))).toContain(
      "appears on more than one line",
    );
  });
});
