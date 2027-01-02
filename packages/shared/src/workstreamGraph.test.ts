import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type {
  LoomAttentionReason,
  LoomOutcome,
  WorkOutcomeDecision,
} from "@t3tools/contracts/orchestrationV2.loom";
import { describe, expect, it } from "vite-plus/test";

import {
  childrenOf,
  descendantsOf,
  gateKeepAliveCounterpart,
  type GateNode,
  type GraphThread,
  holdErasedByCompletion,
  type KeepAliveNode,
  isMemberOfUnresolvedGate,
  isTerminalForJoin,
  isWaitingInGate,
  requiresSubmitToComplete,
  rootOf,
  routeWorkSubmit,
  subtreeCostOf,
  subtreeOf,
  humanStepsRefusal,
  unlistedHumanSteps,
  workSubmitRefusal,
} from "./workstreamGraph.ts";

const tid = (id: string) => id as ThreadId;

const node = (
  overrides: Omit<Partial<GraphThread>, "id"> & { readonly id: string },
): GraphThread => ({
  parentThreadId: null,
  spawnGeneration: null,
  outcome: null,
  attention: [],
  role: null,
  title: null,
  ...overrides,
  id: tid(overrides.id),
});

// A small two-tree fixture:
//   root-a → (child-1, child-2 → grandchild)
//   root-b → other
const tree = [
  node({ id: "root-a" }),
  node({ id: "child-1", parentThreadId: tid("root-a") }),
  node({ id: "child-2", parentThreadId: tid("root-a") }),
  node({ id: "grandchild", parentThreadId: tid("child-2") }),
  node({ id: "root-b" }),
  node({ id: "other", parentThreadId: tid("root-b") }),
];

describe("structural queries", () => {
  it("childrenOf returns only direct children", () => {
    expect(
      childrenOf(tid("root-a"), tree)
        .map((t) => t.id)
        .sort(),
    ).toEqual(["child-1", "child-2"]);
    expect(childrenOf(tid("grandchild"), tree)).toEqual([]);
  });

  it("descendantsOf returns all transitive descendants (excluding self)", () => {
    expect(
      descendantsOf(tid("root-a"), tree)
        .map((t) => t.id)
        .sort(),
    ).toEqual(["child-1", "child-2", "grandchild"]);
  });

  it("subtreeOf includes the node and its descendants", () => {
    expect(
      subtreeOf(tid("child-2"), tree)
        .map((t) => t.id)
        .sort(),
    ).toEqual(["child-2", "grandchild"]);
  });

  it("tolerates a missing root node (singleton subtree)", () => {
    expect(subtreeOf(tid("ghost"), tree)).toEqual([]);
  });

  it("rootOf walks lineage up to the top-most ancestor from any member", () => {
    expect(rootOf(tid("grandchild"), tree)).toBe("root-a");
    expect(rootOf(tid("child-1"), tree)).toBe("root-a");
    expect(rootOf(tid("root-a"), tree)).toBe("root-a");
    expect(rootOf(tid("other"), tree)).toBe("root-b");
  });

  it("rootOf treats an unknown node, or one with a dangling parent, as its own root", () => {
    expect(rootOf(tid("ghost"), tree)).toBe("ghost");
    expect(rootOf(tid("orphan"), [node({ id: "orphan", parentThreadId: tid("gone") })])).toBe(
      "orphan",
    );
  });

  it("rootOf breaks a lineage cycle with the visited guard", () => {
    const cycle = [
      node({ id: "a", parentThreadId: tid("b") }),
      node({ id: "b", parentThreadId: tid("a") }),
    ];
    expect(rootOf(tid("a"), cycle)).toBe("a");
  });
});

describe("subtreeCostOf", () => {
  const costNode = (
    id: string,
    parentThreadId: string | null,
    cumulativeCostUsd: number | null,
  ) => ({
    id: tid(id),
    parentThreadId: parentThreadId === null ? null : tid(parentThreadId),
    cumulativeCostUsd,
  });
  // root-a($1) → child-1($2), child-2($4) → grandchild($8); root-b($16)
  const costTree = [
    costNode("root-a", null, 1),
    costNode("child-1", "root-a", 2),
    costNode("child-2", "root-a", 4),
    costNode("grandchild", "child-2", 8),
    costNode("root-b", null, 16),
  ];

  it("sums the node plus all descendants", () => {
    expect(subtreeCostOf(tid("root-a"), costTree)).toBe(15);
    expect(subtreeCostOf(tid("child-2"), costTree)).toBe(12);
  });

  it("a leaf is just its own cost", () => {
    expect(subtreeCostOf(tid("grandchild"), costTree)).toBe(8);
  });

  it("treats null/absent cost as 0 and a missing node as 0", () => {
    expect(subtreeCostOf(tid("ghost"), costTree)).toBe(0);
    expect(subtreeCostOf(tid("a"), [costNode("a", null, null), costNode("b", "a", 3)])).toBe(3);
  });
});

// Join nodes carry runtime state the terminal-for-join predicate must ignore,
// on top of outcome + attention.
const joinNode = (overrides: {
  readonly id?: string;
  readonly parentThreadId?: ThreadId | null;
  readonly spawnGeneration?: string | null;
  readonly outcome?: LoomOutcome | null;
  readonly attention?: ReadonlyArray<LoomAttentionReason>;
  readonly executing?: boolean;
}) => ({
  id: tid(overrides.id ?? "n"),
  parentThreadId:
    overrides.parentThreadId === undefined ? tid("parent-1") : overrides.parentThreadId,
  spawnGeneration: overrides.spawnGeneration ?? null,
  outcome: overrides.outcome ?? null,
  attention: overrides.attention ?? [],
  session: overrides.executing ? { status: "running" } : null,
  latestTurn: overrides.executing ? { state: "running" } : null,
});

describe("isTerminalForJoin", () => {
  it("treats done and cancelled as terminal", () => {
    expect(isTerminalForJoin(joinNode({ outcome: "done" }))).toBe(true);
    expect(isTerminalForJoin(joinNode({ outcome: "cancelled" }))).toBe(true);
  });

  it("does NOT treat an attention-flagged node as terminal — a pause is not a result", () => {
    expect(isTerminalForJoin(joinNode({ attention: ["needs_guidance"] }))).toBe(false);
    expect(isTerminalForJoin(joinNode({ attention: ["awaiting_orchestrator"] }))).toBe(false);
    expect(isTerminalForJoin(joinNode({ attention: ["error"], executing: true }))).toBe(false);
  });

  it("does NOT treat an open, unflagged node as terminal", () => {
    expect(isTerminalForJoin(joinNode({}))).toBe(false);
  });
});

// Review gates (docs/design/workstream-review-gates.md §4–§6)

const gnode = (
  overrides: Omit<Partial<GateNode>, "id"> & { readonly id: string },
): GateNode & Pick<GraphThread, "parentThreadId"> => ({
  parentThreadId: tid("parent"),
  outcome: null,
  routes: [],
  gateRounds: 0,
  pendingRework: false,
  lastOutcome: null,
  ...overrides,
  id: tid(overrides.id),
});

const loopRoutes = (to: string, maxRounds?: number): GateNode["routes"] => [
  {
    on: ["needs_rework"],
    kind: "loop",
    to: tid(to),
    ...(maxRounds !== undefined ? { maxRounds } : {}),
  },
  { on: ["clean", "fixed_inline"], kind: "resolve" },
];

const byId = (threads: ReadonlyArray<GateNode>) => new Map(threads.map((t) => [t.id, t] as const));

describe("routeWorkSubmit", () => {
  it("routes plain done to terminal and unknown outcomes to yield (no routes anywhere)", () => {
    const t = gnode({ id: "t" });
    expect(routeWorkSubmit(t, [t], "done")).toMatchObject({ decision: "terminal", round: 0 });
    expect(routeWorkSubmit(t, [t], "rework_approach")).toMatchObject({ decision: "yield" });
  });

  it("routes needs_human and awaiting_acceptance to attention, even in a rework round", () => {
    const coder = gnode({ id: "coder", outcome: "done" });
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder") });
    expect(routeWorkSubmit(reviewer, [reviewer, coder], "needs_human")).toMatchObject({
      decision: "attention",
    });
    const reworking = gnode({ id: "coder", pendingRework: true });
    const source = gnode({ id: "reviewer", routes: loopRoutes("coder") });
    expect(routeWorkSubmit(reworking, [source, reworking], "awaiting_acceptance")).toMatchObject({
      decision: "attention",
    });
  });

  it("loops needs_rework to the coder while rounds remain, advancing the round", () => {
    const coder = gnode({ id: "coder", outcome: "done" });
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder") });
    expect(routeWorkSubmit(reviewer, [reviewer, coder], "needs_rework")).toEqual({
      decision: "loop",
      round: 1,
      routeTo: [tid("coder")],
      resolveWith: [],
    });
  });

  it("breaches at the cap: needs_rework with gateRounds === maxRounds yields as cap-breach", () => {
    const coder = gnode({ id: "coder", outcome: null });
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder", 2), gateRounds: 2 });
    expect(routeWorkSubmit(reviewer, [reviewer, coder], "needs_rework")).toMatchObject({
      decision: "cap-breach",
      round: 2,
      routeTo: [],
    });
  });

  it("R4: a cancelled (or missing) loop target degrades needs_rework to a yield", () => {
    const coder = gnode({ id: "coder", outcome: "cancelled" });
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder") });
    expect(routeWorkSubmit(reviewer, [reviewer, coder], "needs_rework")).toMatchObject({
      decision: "yield",
    });
    expect(routeWorkSubmit(reviewer, [reviewer], "needs_rework")).toMatchObject({
      decision: "yield",
    });
  });

  it("resolves clean/fixed_inline, completing a non-terminal counterpart alongside", () => {
    const coder = gnode({ id: "coder", outcome: null });
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder") });
    expect(routeWorkSubmit(reviewer, [reviewer, coder], "clean")).toMatchObject({
      decision: "resolve",
      resolveWith: [tid("coder")],
    });
    expect(routeWorkSubmit(reviewer, [reviewer, coder], "fixed_inline")).toMatchObject({
      decision: "resolve",
      resolveWith: [tid("coder")],
    });
  });

  it("resolve leaves an already-done counterpart alone (round 0, no loop ever taken)", () => {
    const coder = gnode({ id: "coder", outcome: "done" });
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder") });
    expect(routeWorkSubmit(reviewer, [reviewer, coder], "clean")).toMatchObject({
      decision: "resolve",
      resolveWith: [],
    });
  });

  it("intercepts any rework-round outcome, routing back to the source", () => {
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder"), gateRounds: 1 });
    const coder = gnode({ id: "coder", pendingRework: true });
    for (const outcome of ["done", "fixed", "findings_unimplementable"]) {
      expect(routeWorkSubmit(coder, [reviewer, coder], outcome)).toEqual({
        decision: "loop",
        round: 1,
        routeTo: [tid("reviewer")],
        resolveWith: [],
      });
    }
  });

  it("does NOT intercept when the gate dissolved (source terminal) — done is plain terminal", () => {
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder"), outcome: "done" });
    const coder = gnode({ id: "coder", pendingRework: true });
    expect(routeWorkSubmit(coder, [reviewer, coder], "done")).toMatchObject({
      decision: "terminal",
    });
  });

  it("routes the reserved quiescent outcome to yield, before the rework interception", () => {
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder"), gateRounds: 1 });
    const coder = gnode({ id: "coder", pendingRework: true });
    expect(routeWorkSubmit(coder, [reviewer, coder], "quiescent")).toEqual({
      decision: "yield",
      round: 0,
      routeTo: [],
      resolveWith: [],
    });
    // A quiet gate source never loops or resolves its gate either.
    expect(routeWorkSubmit(reviewer, [reviewer, coder], "quiescent")).toMatchObject({
      decision: "yield",
    });
  });

  it("needs_human still raises attention from a rework round", () => {
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder"), gateRounds: 1 });
    const coder = gnode({ id: "coder", pendingRework: true });
    expect(routeWorkSubmit(coder, [reviewer, coder], "needs_human")).toMatchObject({
      decision: "attention",
    });
  });
});

/** A reviewer gating several siblings: one loop route each, as `gateRoutes` writes them. */
const gateOver = (targets: ReadonlyArray<string>, maxRounds?: number): GateNode["routes"] => [
  ...targets.map((to) => ({
    on: ["needs_rework"],
    kind: "loop" as const,
    to: tid(to),
    ...(maxRounds !== undefined ? { maxRounds } : {}),
  })),
  { on: ["clean", "fixed_inline"], kind: "resolve" },
];

describe("routeWorkSubmit over several siblings", () => {
  const trio = () => {
    const reviewer = gnode({ id: "reviewer", routes: gateOver(["a", "b", "c"]) });
    const siblings = ["a", "b", "c"].map((id) => gnode({ id, outcome: "done" }));
    return { reviewer, threads: [reviewer, ...siblings] };
  };

  it("loops to exactly the named siblings, one round, in gate order", () => {
    const { reviewer, threads } = trio();
    expect(
      routeWorkSubmit(reviewer, threads, "needs_rework", [tid("b"), tid("a"), tid("a")]),
    ).toEqual({ decision: "loop", round: 1, routeTo: [tid("a"), tid("b")], resolveWith: [] });
  });

  it("naming none on a multi-sibling gate leaves no live targets (the refusal names them)", () => {
    const { reviewer, threads } = trio();
    expect(routeWorkSubmit(reviewer, threads, "needs_rework")).toMatchObject({
      decision: "yield",
      routeTo: [],
    });
  });

  it("drops a named cancelled sibling; all named cancelled yields", () => {
    const reviewer = gnode({ id: "reviewer", routes: gateOver(["a", "b"]) });
    const a = gnode({ id: "a", outcome: "cancelled" });
    const b = gnode({ id: "b", outcome: "done" });
    expect(routeWorkSubmit(reviewer, [reviewer, a, b], "needs_rework", [a.id, b.id])).toMatchObject(
      { decision: "loop", routeTo: [b.id] },
    );
    expect(routeWorkSubmit(reviewer, [reviewer, a, b], "needs_rework", [a.id])).toMatchObject({
      decision: "yield",
    });
  });

  it("reads one cap for the gate, and at the cap yields with no names owed", () => {
    const reviewer = gnode({ id: "reviewer", routes: gateOver(["a", "b"], 2), gateRounds: 2 });
    const threads = [reviewer, gnode({ id: "a" }), gnode({ id: "b" })];
    expect(routeWorkSubmit(reviewer, threads, "needs_rework", [tid("a")])).toMatchObject({
      decision: "cap-breach",
    });
    const capped = routeWorkSubmit(reviewer, threads, "needs_rework");
    expect(capped).toMatchObject({ decision: "cap-breach" });
    expect(workSubmitRefusal(reviewer, "needs_rework", capped.decision, false)).toBeNull();
  });

  it("clean resolves with every non-terminal sibling", () => {
    const reviewer = gnode({ id: "reviewer", routes: gateOver(["a", "b", "c"]), gateRounds: 1 });
    const threads = [
      reviewer,
      gnode({ id: "a", lastOutcome: { decision: "loop", round: 1 } }),
      gnode({ id: "b", outcome: "done" }),
      gnode({ id: "c", lastOutcome: { decision: "loop", round: 1 } }),
    ];
    expect(routeWorkSubmit(reviewer, threads, "clean")).toMatchObject({
      decision: "resolve",
      resolveWith: [tid("a"), tid("c")],
    });
  });
});

describe("workSubmitRefusal for rework", () => {
  const reviewer = gnode({ id: "reviewer", routes: gateOver(["a", "b"]) });
  const single = gnode({ id: "single", routes: loopRoutes("a") });

  it("refuses rework on an outcome the gate does not loop on", () => {
    expect(workSubmitRefusal(reviewer, "clean", "resolve", false, [tid("a")])).toContain(
      "only accompanies",
    );
  });

  it("refuses a name that is not one of the gate's siblings, listing them", () => {
    expect(workSubmitRefusal(reviewer, "needs_rework", "loop", false, [tid("x")])).toContain(
      "a, b",
    );
  });

  it("refuses a multi-sibling loop verdict that names none, listing the targets", () => {
    expect(workSubmitRefusal(reviewer, "needs_rework", "yield", false)).toContain("a, b");
    expect(workSubmitRefusal(reviewer, "needs_rework", "loop", false, [tid("b")])).toBeNull();
  });

  it("a one-sibling gate needs no rework, as before", () => {
    expect(workSubmitRefusal(single, "needs_rework", "loop", false)).toBeNull();
  });
});

describe("humanStepsRefusal", () => {
  const root = node({ id: "root", parentThreadId: null });
  const child = node({ id: "child", parentThreadId: tid("root") });
  const long = "x".repeat(1_001);

  it("lets a finished root list steps, and any thread pass none", () => {
    expect(humanStepsRefusal(root, "terminal", ["Press the button."])).toBeNull();
    expect(humanStepsRefusal(root, "terminal", ["x".repeat(1_000)])).toBeNull();
    expect(humanStepsRefusal(child, "terminal", [" ", ""])).toBeNull();
    expect(humanStepsRefusal(root, "attention", [])).toBeNull();
  });

  it("refuses a child, a root that stays open, and an entry too long, by its place in the call", () => {
    expect(humanStepsRefusal(child, "terminal", [long])).toContain("this thread has a parent");
    expect(humanStepsRefusal(root, "attention", [long])).toContain("keeps the thread open");
    expect(humanStepsRefusal(root, "terminal", ["", long])).toContain(
      "step 2 is over 1,000 characters",
    );
  });
});

describe("unlistedHumanSteps", () => {
  it("drops an entry that restates an open step or an earlier entry, whitespace aside", () => {
    expect(
      unlistedHumanSteps(["Run  a\nnow", "Run b", "Run b ", "Run A now"], ["Run a now"]),
    ).toEqual(["Run b", "Run A now"]);
  });
});

describe("isWaitingInGate", () => {
  it("suppresses a multi-sibling source while any sibling of this round reworks or routed back", () => {
    const reviewer = gnode({
      id: "reviewer",
      routes: gateOver(["a", "b", "c"]),
      gateRounds: 1,
      lastOutcome: { decision: "loop", round: 1 },
    });
    const a = gnode({ id: "a", lastOutcome: { decision: "loop", round: 1 } });
    const b = gnode({ id: "b", pendingRework: true });
    const c = gnode({ id: "c", outcome: "done" });
    expect(isWaitingInGate(reviewer, byId([reviewer, a, b, c]))).toBe(true);
    expect(isWaitingInGate(reviewer, byId([reviewer, a, { ...b, outcome: "cancelled" }, c]))).toBe(
      true,
    );
  });

  it("is not held by a sibling parked from an earlier round once this round's are all cancelled", () => {
    // Round 2 reopened only a, which was then cancelled; b still holds its round-1 loop-back.
    const reviewer = gnode({
      id: "reviewer",
      routes: gateOver(["a", "b"]),
      gateRounds: 2,
      lastOutcome: { decision: "loop", round: 2 },
    });
    const a = gnode({ id: "a", outcome: "cancelled", pendingRework: true });
    const b = gnode({ id: "b", lastOutcome: { decision: "loop", round: 1 } });
    expect(isWaitingInGate(reviewer, byId([reviewer, a, b]))).toBe(false);
  });

  it("suppresses the source while its target holds an open rework round", () => {
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder"), gateRounds: 1 });
    const coder = gnode({ id: "coder", pendingRework: true });
    expect(isWaitingInGate(reviewer, byId([reviewer, coder]))).toBe(true);
  });

  it("suppresses the routed-back target while the source owes the re-verify", () => {
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder"), gateRounds: 1 });
    const coder = gnode({
      id: "coder",
      pendingRework: false,
      lastOutcome: { decision: "loop", round: 1 },
    });
    expect(isWaitingInGate(coder, byId([reviewer, coder]))).toBe(true);
  });

  it("suppresses the source after its loop verdict while the target remains non-terminal", () => {
    const reviewer = gnode({
      id: "reviewer",
      routes: loopRoutes("coder"),
      gateRounds: 1,
      lastOutcome: { decision: "loop", round: 1 },
    });
    const coder = gnode({ id: "coder", pendingRework: false });
    expect(isWaitingInGate(reviewer, byId([reviewer, coder]))).toBe(true);
  });

  it("does not suppress a source whose loop target is plain terminal done", () => {
    const reviewer = gnode({
      id: "reviewer",
      routes: loopRoutes("coder"),
      gateRounds: 1,
      lastOutcome: { decision: "loop", round: 1 },
    });
    const coder = gnode({ id: "coder", outcome: "done", pendingRework: false });
    expect(isWaitingInGate(reviewer, byId([reviewer, coder]))).toBe(false);
  });

  it("suppresses a source while the target's routed-back outcome awaits re-verify", () => {
    const reviewer = gnode({
      id: "reviewer",
      routes: loopRoutes("coder"),
      gateRounds: 1,
      lastOutcome: { decision: "loop", round: 1 },
    });
    const coder = gnode({
      id: "coder",
      outcome: "done",
      pendingRework: false,
      lastOutcome: { decision: "loop", round: 1 },
    });
    expect(isWaitingInGate(reviewer, byId([reviewer, coder]))).toBe(true);
  });

  it("does not suppress the source when a TERMINAL target holds the open round (forced done mid-round — the dead loop must surface)", () => {
    const reviewer = gnode({
      id: "reviewer",
      routes: loopRoutes("coder"),
      gateRounds: 1,
      lastOutcome: { decision: "loop", round: 1 },
    });
    const coder = gnode({ id: "coder", outcome: "done", pendingRework: true });
    expect(isWaitingInGate(reviewer, byId([reviewer, coder]))).toBe(false);
  });

  it("R4: a cancelled counterpart never suppresses (the dead gate must surface)", () => {
    const reviewer = gnode({
      id: "reviewer",
      routes: loopRoutes("coder"),
      gateRounds: 1,
      lastOutcome: { decision: "loop", round: 1 },
    });
    const coder = gnode({ id: "coder", outcome: "cancelled", pendingRework: true });
    expect(isWaitingInGate(reviewer, byId([reviewer, coder]))).toBe(false);
  });

  it("does not suppress a source whose target has no open round (forgot-to-finish applies)", () => {
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder") });
    const coder = gnode({ id: "coder" });
    expect(isWaitingInGate(reviewer, byId([reviewer, coder]))).toBe(false);
  });

  it("does not suppress a target once the gate resolved (source terminal)", () => {
    const reviewer = gnode({
      id: "reviewer",
      routes: loopRoutes("coder"),
      outcome: "done",
      gateRounds: 1,
    });
    const coder = gnode({ id: "coder", lastOutcome: { decision: "loop", round: 1 } });
    expect(isWaitingInGate(coder, byId([reviewer, coder]))).toBe(false);
  });
});

describe("gateKeepAliveCounterpart", () => {
  const knode = (
    overrides: Omit<Partial<KeepAliveNode>, "id" | "blockedBy"> & {
      readonly id: string;
      readonly blockedBy?: ReadonlyArray<string>;
    },
  ): KeepAliveNode => ({
    ...gnode(overrides),
    attention: [],
    held: false,
    kickoffAt: "2026-10-20T00:00:00.000Z",
    archivedAt: null,
    deletedAt: null,
    ...overrides,
    id: tid(overrides.id),
    blockedBy: (overrides.blockedBy ?? []).map(tid),
  });
  const looped = { decision: "loop", round: 1 } as const;
  const reviewing = { id: "reviewer", routes: loopRoutes("coder"), blockedBy: ["coder"] };
  const cases: ReadonlyArray<
    readonly [string, "coder" | "reviewer", ReadonlyArray<KeepAliveNode>, string | null]
  > = [
    [
      "done coder, reviewer ready to launch",
      "coder",
      [knode({ id: "coder", outcome: "done" }), knode({ ...reviewing, kickoffAt: null })],
      "reviewer",
    ],
    [
      "done coder, reviewer blocked on an undone tester",
      "coder",
      [
        knode({ id: "coder", outcome: "done" }),
        knode({ id: "tester" }),
        knode({ ...reviewing, blockedBy: ["coder", "tester"], kickoffAt: null }),
      ],
      null,
    ],
    [
      "done coder, held reviewer",
      "coder",
      [
        knode({ id: "coder", outcome: "done" }),
        knode({ ...reviewing, kickoffAt: null, held: true }),
      ],
      null,
    ],
    [
      "done coder, reviewer already launched though a blocker is undone",
      "coder",
      [
        knode({ id: "coder", outcome: "done" }),
        knode({ id: "tester" }),
        knode({ ...reviewing, blockedBy: ["coder", "tester"] }),
      ],
      "reviewer",
    ],
    [
      "reviewer after needs_rework, coder reopened",
      "reviewer",
      [
        knode({ id: "coder", pendingRework: true }),
        knode({ ...reviewing, gateRounds: 1, lastOutcome: looped }),
      ],
      "coder",
    ],
    [
      // isWaitingInGate reads this as a dead gate; the dispatcher's leg lands within seconds.
      "reviewer after needs_rework, before the rework leg reopens the coder",
      "reviewer",
      [
        knode({ id: "coder", outcome: "done" }),
        knode({ ...reviewing, gateRounds: 1, lastOutcome: looped }),
      ],
      null,
    ],
    [
      "reviewer holding awaiting_orchestrator (cap breach)",
      "reviewer",
      [
        knode({ id: "coder", pendingRework: true }),
        knode({
          ...reviewing,
          gateRounds: 3,
          lastOutcome: looped,
          attention: ["awaiting_orchestrator"],
        }),
      ],
      null,
    ],
    [
      "reviewer whose coder was cancelled",
      "reviewer",
      [
        knode({ id: "coder", outcome: "cancelled", pendingRework: true }),
        knode({ ...reviewing, gateRounds: 1, lastOutcome: looped }),
      ],
      null,
    ],
    [
      "done coder whose reviewer needs a human",
      "coder",
      [
        knode({ id: "coder", outcome: "done" }),
        knode({ ...reviewing, attention: ["needs_guidance"] }),
      ],
      null,
    ],
    [
      "coder after routing its rework back",
      "coder",
      [
        knode({ id: "coder", lastOutcome: looped }),
        knode({ ...reviewing, gateRounds: 1, lastOutcome: looped }),
      ],
      "reviewer",
    ],
    [
      "both done (gate resolved)",
      "coder",
      [
        knode({ id: "coder", outcome: "done" }),
        knode({ ...reviewing, outcome: "done", gateRounds: 1 }),
      ],
      null,
    ],
  ];
  it.each(cases)("%s", (_name, asking, threads, expected) => {
    const thread = threads.find((entry) => entry.id === asking)!;
    expect(gateKeepAliveCounterpart(thread, threads)?.id ?? null).toBe(expected);
  });

  it("a done child outside any gate has no counterpart", () => {
    const child = knode({ id: "child", outcome: "done" });
    expect(gateKeepAliveCounterpart(child, [child, knode({ id: "sibling" })])).toBeNull();
  });
});

describe("isMemberOfUnresolvedGate (generation-join gating)", () => {
  it("marks both parties while the source is non-terminal", () => {
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder") });
    const coder = gnode({ id: "coder", outcome: "done" });
    const all = [reviewer, coder];
    expect(isMemberOfUnresolvedGate(reviewer, all)).toBe(true);
    expect(isMemberOfUnresolvedGate(coder, all)).toBe(true);
  });

  it("clears once the source is terminal (resolution or parent dissolution)", () => {
    const reviewer = gnode({ id: "reviewer", routes: loopRoutes("coder"), outcome: "done" });
    const coder = gnode({ id: "coder", outcome: "done" });
    const all = [reviewer, coder];
    expect(isMemberOfUnresolvedGate(reviewer, all)).toBe(false);
    expect(isMemberOfUnresolvedGate(coder, all)).toBe(false);
  });

  it("never marks gate-free threads", () => {
    const solo = gnode({ id: "solo", outcome: "done" });
    expect(isMemberOfUnresolvedGate(solo, [solo])).toBe(false);
  });
});

describe("holdErasedByCompletion (raise-then-complete guard predicate)", () => {
  const held = (
    attention: ReadonlyArray<LoomAttentionReason>,
    decision: WorkOutcomeDecision,
    humanInTurn = false,
  ) => holdErasedByCompletion({ attention, decision, humanInTurn });

  it("names the raised reason a completing submit would erase", () => {
    expect(held(["awaiting_acceptance"], "terminal")).toBe("awaiting_acceptance");
    expect(held(["needs_guidance"], "terminal")).toBe("needs_guidance");
    // A gate `resolve` completes the submitter too, so it erases the hold alike.
    expect(held(["awaiting_acceptance"], "resolve")).toBe("awaiting_acceptance");
  });

  it("allows every decision that leaves the thread non-terminal (the flag survives)", () => {
    for (const decision of ["loop", "yield", "cap-breach", "attention"] as const) {
      expect(held(["awaiting_acceptance"], decision)).toBeNull();
    }
  });

  it("lets the human's approval in the completing turn release awaiting_acceptance, not needs_guidance", () => {
    expect(held(["awaiting_acceptance"], "terminal", true)).toBeNull();
    expect(held(["needs_guidance"], "terminal", true)).toBe("needs_guidance");
  });

  it("ignores flags an agent cannot raise, so a liveness `error` never blocks a completion", () => {
    expect(held(["error"], "terminal")).toBeNull();
    expect(held(["awaiting_orchestrator"], "terminal")).toBeNull();
    expect(held([], "terminal")).toBeNull();
  });
});

describe("requiresSubmitToComplete (§5.3 bypass guard predicate)", () => {
  it("blocks a self-done on an open rework round or an unresolved gate source", () => {
    expect(requiresSubmitToComplete(gnode({ id: "c", pendingRework: true }))).toBe(true);
    expect(requiresSubmitToComplete(gnode({ id: "r", routes: loopRoutes("c") }))).toBe(true);
  });

  it("allows terminal threads and gate-free threads", () => {
    expect(
      requiresSubmitToComplete(gnode({ id: "r", routes: loopRoutes("c"), outcome: "done" })),
    ).toBe(false);
    expect(requiresSubmitToComplete(gnode({ id: "plain" }))).toBe(false);
  });
});
