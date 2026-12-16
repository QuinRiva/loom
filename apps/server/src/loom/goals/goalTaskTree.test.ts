/**
 * Task-tree branch scoping: round-trip identity holds per scope, a branch rewrite reaches only
 * inside its branch, the anchor is undeletable and unmovable, the elided open-plan view is
 * rejected as a rewrite submission rather than silently destructive, and a finished subtree
 * collapsed to its own line survives a whole-tree rewrite.
 */
import { GoalId, GoalTaskId, type LoomGoalTask } from "@t3tools/contracts";
import { describe, expect, it } from "@effect/vitest";

import { parseGoalTaskMarkdown, resolveGoalTaskRewrite } from "./goalTaskMarkdown.ts";
import { renderGoalTaskOverview, renderGoalTaskTree } from "./goalTaskRender.ts";
import {
  buildGoalTaskTree,
  composeBranchRewrite,
  findGoalTask,
  type FlatGoalTask,
} from "./goalTaskTree.ts";

const goalId = GoalId.make("goal-branch");
const id = (value: string): GoalTaskId => GoalTaskId.make(value);

const flat = (input: {
  readonly id: string;
  readonly parentTaskId?: string;
  readonly text: string;
  readonly done?: boolean;
  readonly position: number;
}): FlatGoalTask => ({
  id: id(input.id),
  goalId,
  parentTaskId: input.parentTaskId === undefined ? null : id(input.parentTaskId),
  text: input.text,
  done: input.done ?? false,
  position: input.position,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-02-01T00:00:00.000Z",
});

// phase-1 (all done) · phase-6 = the anchor branch · phase-7 (a sibling branch)
const currentFlat: ReadonlyArray<FlatGoalTask> = [
  flat({ id: "phase-1", text: "Audit the usage pipeline", done: true, position: 0 }),
  flat({ id: "audit-a", parentTaskId: "phase-1", text: "Measure drift", done: true, position: 0 }),
  flat({
    id: "audit-b",
    parentTaskId: "phase-1",
    text: "Trace cacheRead",
    done: true,
    position: 1,
  }),
  flat({ id: "phase-6", text: "Surface usage on the thread screen", position: 1 }),
  flat({ id: "shape", parentTaskId: "phase-6", text: "Decide the shape", done: true, position: 0 }),
  flat({ id: "chip", parentTaskId: "phase-6", text: "Add the cost chip", position: 1 }),
  flat({ id: "zero", parentTaskId: "chip", text: "Handle zero-usage rows", position: 0 }),
  flat({ id: "phase-7", text: "Goal-level rollups", position: 2 }),
  flat({ id: "rollup", parentTaskId: "phase-7", text: "Design the rollup query", position: 0 }),
];
const tree: ReadonlyArray<LoomGoalTask> = buildGoalTaskTree(currentFlat);
const knownIds = new Set(currentFlat.map((task) => task.id as string));
const anchor = findGoalTask(tree, id("phase-6"))!;

const parseOrThrow = (markdown: string) => {
  const parsed = parseGoalTaskMarkdown(markdown, knownIds);
  if ("error" in parsed) throw new Error(`expected a parse, got: ${parsed.error}`);
  return parsed.lines;
};

/** Submit `markdown` as a branch rewrite rooted at `anchor`. */
const branchRewrite = (markdown: string, branchAnchor: LoomGoalTask = anchor) => {
  const composed = composeBranchRewrite({
    submitted: parseOrThrow(markdown),
    tasks: tree,
    anchor: branchAnchor,
    deleted: [],
  });
  if ("error" in composed) return composed;
  let next = 0;
  return resolveGoalTaskRewrite({
    lines: composed.lines,
    current: currentFlat,
    mintTaskId: () => id(`minted-${next++}`),
  });
};

/** The block a bound thread is told to edit: its branch, without the spine. */
const branchSource = renderGoalTaskTree([anchor]);

describe("branch round-trip identity", () => {
  it("resubmitting the branch view verbatim changes nothing in the goal", () => {
    const result = branchRewrite(branchSource);
    expect("error" in result).toBe(false);
    if ("error" in result) return;
    expect(result.changed).toBe(false);
    expect(result.tasks.map((task) => task.id)).toEqual(currentFlat.map((task) => task.id));
  });
});

describe("branch rewrite scope", () => {
  it("applies adds, renames, ticks and deletions inside the branch only", () => {
    const result = branchRewrite(
      [
        "- [x] Surface usage on the thread screen (phase-6)",
        "  - [x] Decide the shape (shape)",
        "  - [ ] Add the cost chip (chip)",
        "  - [ ] Verify against a seeded workstream",
      ].join("\n"),
    );
    expect("error" in result).toBe(false);
    if ("error" in result) return;
    expect(result.changed).toBe(true);
    // `zero` (inside the branch) is gone; both sibling branches are untouched.
    expect(result.tasks.map((task) => task.id)).toEqual([
      "phase-1",
      "audit-a",
      "audit-b",
      "phase-6",
      "shape",
      "chip",
      "minted-0",
      "phase-7",
      "rollup",
    ]);
    expect(result.tasks.find((task) => task.id === "phase-6")?.done).toBe(true);
    expect(result.summary).toContain("1 added");
    expect(result.summary).toContain("1 removed");
  });

  it("refuses a submission whose root line is not the anchor (undeletable, unmovable)", () => {
    const result = branchRewrite("- [ ] Add the cost chip (chip)");
    expect("error" in result && result.error).toContain("must be your anchor");
    expect("error" in result && result.error).toContain("cannot be deleted, replaced or moved");
  });

  it("refuses a whole-tree submission from a bound thread", () => {
    const result = branchRewrite(renderGoalTaskTree(tree));
    expect("error" in result && result.error).toContain("exactly one top-level line");
  });

  it("refuses a submission that reaches a task outside the branch", () => {
    const result = branchRewrite(
      [
        "- [ ] Surface usage on the thread screen (phase-6)",
        "  - [ ] Design the rollup query (rollup)",
      ].join("\n"),
    );
    expect("error" in result && result.error).toContain("outside the branch you own");
    expect("error" in result && result.error).toContain("mcp__t3-code__goal_task_add");
  });
});

describe("goal pulse and overview", () => {
  it("fails loudly when pasted into a rewrite: the counts trail the id, so no line may look editable", () => {
    const parsed = parseGoalTaskMarkdown(renderGoalTaskOverview(tree), knownIds);
    expect("error" in parsed && parsed.error).toContain("Could not parse this line as a task");
  });
});

describe("finished subtree under a retained finished line", () => {
  const wholeTree = (markdown: string) => {
    let next = 0;
    return resolveGoalTaskRewrite({
      lines: parseOrThrow(markdown),
      current: currentFlat,
      mintTaskId: () => id(`minted-${next++}`),
    });
  };
  const rest = renderGoalTaskTree(tree.slice(1)).trimEnd();

  it("keeps the children the submission omits, so the collapsed line round-trips", () => {
    const result = wholeTree(`- [x] Audit the usage pipeline (phase-1)\n${rest}`);
    expect(result.changed).toBe(false);
    expect(result.summary).toBe(
      "Rewrote the task tree: no changes applied. The 2 finished tasks you omitted sit beneath finished lines you kept, so they were retained (omit those lines too to prune them).",
    );
    expect(result.tasks.map((task) => task.id).toSorted()).toEqual(
      currentFlat.map((task) => task.id).toSorted(),
    );
  });

  it("keeps them beside a child added under the collapsed line", () => {
    const result = wholeTree(
      `- [x] Audit the usage pipeline (phase-1)\n  - [ ] Re-measure after the fix\n${rest}`,
    );
    expect(result.summary).toBe("Rewrote the task tree: 1 added.");
    expect(
      result.tasks.filter((task) => task.parentTaskId === "phase-1").map((task) => task.id),
    ).toEqual(["minted-0", "audit-a", "audit-b"]);
    expect([...result.minted]).toEqual(["minted-0"]);
  });
});
