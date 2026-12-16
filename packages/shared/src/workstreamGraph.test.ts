import type { LoomAttentionReason, ThreadId, WorkOutcomeDecision } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  type GateNode,
  holdErasedByCompletion,
  isMemberOfUnresolvedGate,
  isWaitingInGate,
  routeWorkSubmit,
  workSubmitRefusal,
} from "./workstreamGraph.ts";

const tid = (id: string) => id as ThreadId;

// Review gates (docs/design/workstream-review-gates.md §4–§6)

const gnode = (overrides: Omit<Partial<GateNode>, "id"> & { readonly id: string }): GateNode => ({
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
});

describe("workSubmitRefusal for rework", () => {
  const single = gnode({ id: "single", routes: loopRoutes("a") });

  it("a one-sibling gate needs no rework, as before", () => {
    expect(workSubmitRefusal(single, "needs_rework", "loop", false)).toBeNull();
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
