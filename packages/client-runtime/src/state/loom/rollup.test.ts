import {
  EventId,
  type LoomAttentionReason,
  type OrchestrationV2ThreadShell,
  RuntimeRequestId,
  ThreadId,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import { workstreamFields, workstreamShell } from "./loomTestFixtures.ts";
import { v2Now } from "../orchestrationV2TestFixtures.ts";
import { attentionReasonsOf, workstreamBadgeTone, workstreamRollupOf } from "./rollup.ts";
import { workstreamIndexOf } from "./workstream.ts";

const STARTED = "2026-10-05T01:00:00.000Z";

type Spec = {
  readonly id: string;
  readonly parent?: string | null;
  readonly started?: boolean;
  readonly outcome?: "done" | "cancelled";
  readonly held?: boolean;
  readonly brief?: boolean;
  readonly blockedBy?: ReadonlyArray<string>;
  readonly attention?: ReadonlyArray<LoomAttentionReason>;
  readonly activity?: OrchestrationV2ThreadShell["activityRunStatus"];
  readonly request?: NonNullable<OrchestrationV2ThreadShell["pendingRuntimeRequest"]>["kind"];
  readonly archived?: boolean;
  readonly shell?: Partial<OrchestrationV2ThreadShell>;
  readonly fields?: Partial<NonNullable<OrchestrationV2ThreadShell["workstream"]>>;
};

const node = (spec: Spec) =>
  workstreamShell(
    workstreamFields(spec.id, {
      parentThreadId: ThreadId.make(spec.parent === undefined ? "root" : (spec.parent ?? "root")),
      kickoffAt: spec.started || spec.outcome === "done" ? STARTED : null,
      outcome: spec.outcome ?? null,
      held: spec.held ?? false,
      kickoffBriefPath: spec.brief === false ? null : `/briefs/${spec.id}.md`,
      blockedBy: (spec.blockedBy ?? []).map((id) => ThreadId.make(id)),
      attention: spec.attention ?? [],
      ...spec.fields,
    }),
    {
      activityRunStatus: spec.activity ?? null,
      pendingRuntimeRequest:
        spec.request === undefined
          ? null
          : {
              id: RuntimeRequestId.make(`request-${spec.id}`),
              kind: spec.request,
              createdAt: v2Now,
            },
      archivedAt: spec.archived ? v2Now : null,
      ...spec.shell,
    },
  );

const graph = (specs: ReadonlyArray<Spec>, root: Partial<OrchestrationV2ThreadShell> = {}) => [
  workstreamShell(workstreamFields("root", { parentThreadId: null }), root),
  ...specs.map(node),
];

const rollup = (specs: ReadonlyArray<Spec>, root: Partial<OrchestrationV2ThreadShell> = {}) => {
  const threads = graph(specs, root);
  return workstreamRollupOf(ThreadId.make("root"), threads, workstreamIndexOf(threads));
};

const tone = (specs: ReadonlyArray<Spec>, root: Partial<OrchestrationV2ThreadShell> = {}) =>
  workstreamBadgeTone(rollup(specs, root));

/** Minutes after STARTED, as ISO. */
const at = (minutes: number) =>
  DateTime.formatIso(DateTime.add(DateTime.makeUnsafe(STARTED), { minutes }));
const rootRanUntil = (minutes: number): Partial<OrchestrationV2ThreadShell> => ({
  status: "completed",
  latestRunCompletedAt: DateTime.makeUnsafe(at(minutes)),
});
const rootRunning: Partial<OrchestrationV2ThreadShell> = { activityRunStatus: "running" };

describe("attentionReasonsOf", () => {
  const reasonsOf = (id: string, specs: ReadonlyArray<Spec>) => {
    const threads = graph(specs);
    return attentionReasonsOf(
      threads.find((thread) => thread.id === id)!,
      workstreamIndexOf(threads),
    );
  };

  it("adds brief-needed only for a live, unbriefed, unstarted child", () => {
    expect(reasonsOf("a", [{ id: "a", brief: false }])).toEqual(["brief-needed"]);
    expect(reasonsOf("b", [{ id: "b", brief: false, started: true }])).toEqual([]);
    expect(reasonsOf("c", [{ id: "c", brief: false, outcome: "cancelled" }])).toEqual([]);
    expect(reasonsOf("root", [])).toEqual([]);
  });
});

describe("workstreamBadgeTone", () => {
  it.each<[string, ReadonlyArray<Spec>, ReturnType<typeof workstreamBadgeTone>]>([
    [
      "a deadlock with nothing running",
      [
        { id: "a", blockedBy: ["b"] },
        { id: "b", blockedBy: ["a"] },
      ],
      "failed",
    ],
    [
      "a human gate beside a running sibling",
      [
        { id: "a", started: true, attention: ["awaiting_acceptance"] },
        { id: "b", started: true, activity: "running" },
      ],
      "needs_you",
    ],
  ])("%s → %s", (_, specs, expected) => {
    expect(tone(specs)).toBe(expected);
  });

  const yielded = (eventId: string | null): Spec => ({
    id: "a",
    started: true,
    attention: ["awaiting_orchestrator"],
    fields: {
      lastOutcome: {
        outcome: "awaiting_decision",
        decision: "yield",
        round: 0,
        eventId: eventId === null ? null : EventId.make(eventId),
        at: at(10),
      },
    },
  });

  it("a yield is the parent's work until the parent's turn ends without resolving it", () => {
    // Yielded at +10; the wake has not landed (the parent last ran before it).
    expect(tone([yielded("evt")], rootRanUntil(5))).toBe("working");
    expect(tone([yielded("evt")], rootRunning)).toBe("working");
    expect(tone([yielded("evt")], { status: "queued" })).toBe("working");
    expect(tone([yielded("evt")], rootRanUntil(12))).toBe("needs_you");
    // The parent resumed the child before its turn ended; the flag clears when that turn starts.
    expect(tone([{ ...yielded("evt"), shell: { status: "queued" } }], rootRanUntil(12))).toBe(
      "working",
    );
    // An imported yield has no event, so no wake is coming.
    expect(tone([yielded(null)])).toBe("needs_you");
  });
});
