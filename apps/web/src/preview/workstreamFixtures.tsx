/**
 * Preview fixtures for the Workstream graph, timeline, quick facts and active
 * strip (Phase 3 track 3d-2), rendered from 3d-1's fixture shells.
 */
import {
  type WorkstreamRollup,
  workstreamRollupOf,
} from "@t3tools/client-runtime/state/loom/rollup";
import { workstreamIndexOf } from "@t3tools/client-runtime/state/loom/workstream";
import { EventId, MessageId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { OrchestrationV2ThreadShell } from "@t3tools/contracts/orchestrationV2";
import {
  DOCUMENT_QUERY_ROLE,
  type LoomThreadShellFields,
} from "@t3tools/contracts/orchestrationV2.loom";
import { LOOM_SEED } from "@t3tools/shared/loomSeedFixture.loom";
import { subtreeOf } from "@t3tools/shared/workstreamGraph";
import * as DateTime from "effect/DateTime";
import { Suspense } from "react";

import WorkstreamGraph from "../components/WorkstreamGraph";
import { WorkstreamActiveStrip } from "../components/WorkstreamActiveStrip";
import { WorkstreamQuickFacts } from "../components/WorkstreamQuickFacts";
import { WorkstreamTimelineDrawer } from "../components/WorkstreamTimeline";
import {
  buildWorkstreamNodes,
  liveNodes,
} from "@t3tools/client-runtime/state/loom/workstreamNodes";
import { LoomRollupPill } from "../loom/LoomRollupBadge";
import type { PreviewGroup } from "./fixtures";
import {
  loomPreviewThreads,
  loomPreviewTrioIds,
  loomPreviewTrioRootId,
  loomPreviewTrioThreads,
  shell,
  workstream,
} from "./loomFixtures";

const T = LOOM_SEED.threads;

const withWorkstream = (
  shells: ReadonlyArray<OrchestrationV2ThreadShell>,
  threadId: ThreadId,
  patch: Partial<NonNullable<OrchestrationV2ThreadShell["workstream"]>>,
) =>
  shells.map((shell) =>
    shell.id === threadId && shell.workstream
      ? { ...shell, workstream: { ...shell.workstream, ...patch } }
      : shell,
  );

/**
 * The fixture set with the waves real spawns carry (the gated pair, the survey
 * and its dependent, the migration waiting on the earlier gate's reviewer), its ready child turned into a `forkFrom` child of the
 * done coder.
 */
const PREVIEW_PATCHES: ReadonlyArray<
  readonly [ThreadId, Partial<NonNullable<OrchestrationV2ThreadShell["workstream"]>>]
> = [
  [T.gateCoder, { spawnGeneration: "wave-gate" }],
  [T.gateReviewer, { spawnGeneration: "wave-gate" }],
  [T.quiescent, { spawnGeneration: "wave-survey" }],
  [T.blocked, { spawnGeneration: "wave-survey" }],
  // loom: a later wave waiting on an earlier wave's reviewer (forward cross-wave edge).
  [loomPreviewThreads.awaitingApproval.id, { blockedBy: [T.gateReviewer] }],
  [loomPreviewThreads.ready.id, { forkFromThreadId: T.coderDone, blockedBy: [T.coderDone] }],
];
const PREVIEW_SHELLS = PREVIEW_PATCHES.reduce(
  (current, [threadId, patch]) => withWorkstream(current, threadId, patch),
  Object.values(loomPreviewThreads) as ReadonlyArray<OrchestrationV2ThreadShell>,
);

// Query threads (plans/plan-query-threads): two on the done coder (one live
// with two questions, one superseded and archived) and one on the bridge-only root.
const querySatellite = (
  id: string,
  authorId: ThreadId,
  fileName: string,
  questions: number,
  archived: boolean,
) => {
  const threadId = ThreadId.make(id);
  const archivedAt = archived ? "2026-10-05T08:30:00.000Z" : null;
  return shell(
    `Query: ${fileName}`,
    workstream(threadId, {
      parentThreadId: null,
      rootThreadId: threadId,
      goalId: null,
      role: DOCUMENT_QUERY_ROLE,
      forkFromThreadId: authorId,
      kickoffAt: "2026-10-05T08:10:00.000Z",
      outcome: archived ? "done" : null,
      archivedAt,
      documentQuery: {
        filePath: `plans/${id}/${fileName}`,
        revision: "a1b2c3d4e5f6",
        authorSource: "signature",
        questions: Array.from({ length: questions }, (_, index) => ({
          messageId: MessageId.make(`message:server:loom:query:${id}:${index}`),
          askedAt: `2026-10-05T08:1${index}:00.000Z`,
          anchor: { anchorKind: "text", textQuote: "one message port" },
          quotedText: "one message port",
          sectionTitle: "2. One reader lane",
        })),
        promotions: [],
      },
    }),
    archivedAt ? { archivedAt: DateTime.makeUnsafe(archivedAt) } : {},
  );
};
const QUERY_SHELLS = [
  querySatellite("preview-query-live", T.coderDone, "plan.mdx", 2, false),
  querySatellite("preview-query-old", T.coderDone, "plan.mdx", 1, true),
  querySatellite("preview-query-root", T.root, "recap.mdx", 1, false),
];

const nodes = buildWorkstreamNodes([...PREVIEW_SHELLS, ...QUERY_SHELLS]);
const satellites = QUERY_SHELLS.map((query) => nodes.get(query.id)!);
const startIndex = workstreamIndexOf(PREVIEW_SHELLS);
const rollupOf = (threadId: ThreadId) => {
  const rollup = workstreamRollupOf(threadId, PREVIEW_SHELLS, startIndex);
  return rollup.plan.total === 0 ? null : rollup;
};
const titleOf = (threadId: ThreadId) => nodes.get(threadId)?.title ?? threadId;
const noop = () => {};

function GraphFixture() {
  const subtree = subtreeOf(T.root, liveNodes(nodes.values()));
  const rollup = rollupOf(T.root);
  return (
    <div className="mx-auto w-[720px] p-3">
      {rollup ? (
        <WorkstreamActiveStrip
          nodes={subtree.filter((node) => node.id !== T.root)}
          rollup={rollup}
          onOpenThread={noop}
        />
      ) : null}
      <Suspense fallback={null}>
        <WorkstreamGraph
          viewKey="preview:workstream-graph"
          nodes={subtree}
          satellites={satellites}
          byId={nodes}
          rollupOf={rollupOf}
          titleOf={titleOf}
          onOpenThread={noop}
          onJump={noop}
          onOpenTimeline={noop}
          onNodeContextMenu={noop}
        />
      </Suspense>
    </div>
  );
}

// The dev seed's nine children in its own waves (apps/server/src/dev/seedWorkstream.ts): the
// graph the semantic-zoom bar is measured on.
const SEED_AT = "2026-10-05T09:00:00.000Z";
const seedConsult = (targetThreadId: ThreadId, targetTitle: string) => ({
  targetThreadId,
  targetTitle,
  count: 1,
  lastConsultAt: SEED_AT,
  lastQuestionPreview: "Where do checkpoint refs live?",
});
const SEED_SHELLS = (
  [
    [T.coderDone, { consults: [seedConsult(T.root, "Deliver the workstream fixture")] }],
    [T.gateCoder, { spawnGeneration: "seed-wave-gate" }],
    [
      T.gateReviewer,
      {
        spawnGeneration: "seed-wave-gate",
        blockedBy: [T.gateCoder, T.gateSibling],
        routes: [
          { on: ["needs_rework"], kind: "loop", to: T.gateCoder, maxRounds: 2 },
          { on: ["needs_rework"], kind: "loop", to: T.gateSibling, maxRounds: 2 },
          { on: ["clean"], kind: "resolve" },
        ],
      },
    ],
    [
      T.quiescent,
      {
        spawnGeneration: "seed-wave-survey",
        consults: [seedConsult(T.coderDone, "Add config loader")],
      },
    ],
    [T.blocked, { spawnGeneration: "seed-wave-survey" }],
    [T.unbriefed, { blockedBy: [T.quiescent] }],
  ] as const
).reduce(
  (current, [threadId, patch]) => withWorkstream(current, threadId, patch),
  [
    loomPreviewThreads.root,
    loomPreviewThreads.done,
    loomPreviewThreads.inProgress,
    shell(
      "Lexer with review gate",
      workstream(T.gateSibling, {
        kickoffAt: SEED_AT,
        spawnGeneration: "seed-wave-gate",
        outcome: "done",
        outcomeAt: SEED_AT,
        toolCalls: 18,
      }),
    ),
    loomPreviewThreads.reviewerInGate,
    loomPreviewThreads.quiescent,
    loomPreviewThreads.blocked,
    loomPreviewThreads.briefNeeded,
    loomPreviewThreads.cancelled,
    loomPreviewThreads.cancelledGrandchild,
  ],
);
const seedNodes = buildWorkstreamNodes(SEED_SHELLS);
const seedIndex = workstreamIndexOf(SEED_SHELLS);

function SeedGraphFixture() {
  return (
    <div className="mx-auto w-[720px] p-3">
      <Suspense fallback={null}>
        <WorkstreamGraph
          viewKey="preview:workstream-graph-seed"
          nodes={subtreeOf(T.root, liveNodes(seedNodes.values()))}
          satellites={[]}
          byId={seedNodes}
          rollupOf={(threadId) => workstreamRollupOf(threadId, SEED_SHELLS, seedIndex)}
          titleOf={(threadId) => seedNodes.get(threadId)?.title ?? threadId}
          onOpenThread={noop}
          onJump={noop}
          onOpenTimeline={noop}
          onNodeContextMenu={noop}
        />
      </Suspense>
    </div>
  );
}

const trioNodes = buildWorkstreamNodes(loomPreviewTrioThreads);
const trioIndex = workstreamIndexOf(loomPreviewTrioThreads);

/** One reviewer over three siblings, two reopened this round: three return arrows, two dots. */
function TrioGraphFixture() {
  const subtree = subtreeOf(loomPreviewTrioRootId, liveNodes(trioNodes.values()));
  const rollupOf = (threadId: ThreadId) =>
    workstreamRollupOf(threadId, loomPreviewTrioThreads, trioIndex);
  return (
    <div className="mx-auto w-[720px] p-3">
      <Suspense fallback={null}>
        <WorkstreamGraph
          viewKey="preview:workstream-graph-trio"
          nodes={subtree}
          satellites={[]}
          byId={trioNodes}
          rollupOf={rollupOf}
          titleOf={(threadId) => trioNodes.get(threadId)?.title ?? threadId}
          onOpenThread={noop}
          onJump={noop}
          onOpenTimeline={noop}
          onNodeContextMenu={noop}
        />
      </Suspense>
    </div>
  );
}

function QuickFactsFixture({ threadId }: { threadId: ThreadId }) {
  const node = nodes.get(threadId)!;
  return (
    <div className="relative mx-auto h-[360px] w-[300px] [&>div]:top-2 [&>div]:left-2">
      <WorkstreamQuickFacts node={node} byId={nodes} rollup={rollupOf(threadId)} />
    </div>
  );
}

function TimelineFixture({ threadId }: { threadId: ThreadId }) {
  return (
    <div className="relative mx-auto h-[420px] w-[400px] overflow-hidden rounded-lg border border-border">
      <WorkstreamTimelineDrawer
        node={nodes.get(threadId)}
        history={null}
        titleOf={titleOf}
        onClose={noop}
        onOpenThread={noop}
        onOpenReport={noop}
        onJump={noop}
      />
    </div>
  );
}

// The sidebar rollup badge: one row per tone, the yield cases, the real rows.

const BADGE_T0 = DateTime.makeUnsafe("2026-10-05T09:00:00.000Z");
/** An ISO stamp `minutes` after the fixtures' clock. */
const at = (minutes: number) => DateTime.formatIso(DateTime.add(BADGE_T0, { minutes }));
const ranUntil = (minutes: number): Partial<OrchestrationV2ThreadShell> => ({
  status: "completed",
  latestRunCompletedAt: DateTime.makeUnsafe(at(minutes)),
});
const running: Partial<OrchestrationV2ThreadShell> = {
  status: "running",
  activityRunStatus: "running",
};
const begun = { kickoffAt: at(-60) };
const finished = { ...begun, outcome: "done", outcomeAt: at(-30) } as const;

interface BadgeChild {
  readonly title: string;
  /** Sidecar fields; `sibling(i)` names the i-th child of the same root. */
  readonly fields?: (sibling: (index: number) => ThreadId) => Partial<LoomThreadShellFields>;
  readonly shell?: Partial<OrchestrationV2ThreadShell>;
}

interface BadgeRow {
  readonly key: string;
  readonly title: string;
  readonly branch: string;
  readonly rollup: WorkstreamRollup;
}

/** A root and its children as real shells, rolled up the way the sidebar does it. */
function badgeRow(
  key: string,
  title: string,
  children: ReadonlyArray<BadgeChild>,
  rootShell: Partial<OrchestrationV2ThreadShell> = ranUntil(-40),
): BadgeRow {
  const rootId = ThreadId.make(`badge-${key}`);
  const sibling = (index: number) => ThreadId.make(`badge-${key}-${index}`);
  const shells = [
    shell(
      title,
      workstream(rootId, {
        parentThreadId: null,
        rootThreadId: rootId,
        role: null,
        kickoffBriefPath: null,
        ...begun,
      }),
      rootShell,
    ),
    ...children.map((child, index) =>
      shell(
        child.title,
        workstream(sibling(index), {
          parentThreadId: rootId,
          rootThreadId: rootId,
          createdAt: at(-90),
          ...child.fields?.(sibling),
        }),
        child.shell,
      ),
    ),
  ];
  return {
    key,
    title,
    branch: `t3/${key}`,
    rollup: workstreamRollupOf(rootId, shells, workstreamIndexOf(shells)),
  };
}

const yielded = (eventId: string | null): Partial<LoomThreadShellFields> => ({
  ...begun,
  attention: ["awaiting_orchestrator"],
  lastOutcome: {
    outcome: "awaiting_decision",
    decision: "yield",
    round: 0,
    eventId: eventId === null ? null : EventId.make(eventId),
    at: at(0),
  },
});

const BADGE_TONES = {
  failed: badgeRow("badge-failed", "Port the loader to the new config", [
    { title: "Add config loader", fields: () => finished },
    {
      title: "Benchmark the parser",
      fields: () => begun,
      shell: { status: "failed", lastErrorClass: "provider_error" },
    },
  ]),
  needsYou: badgeRow("badge-needs-you", "Parser with review gate", [
    { title: "Add config loader", fields: () => finished },
    {
      title: "Review the parser",
      fields: () => ({ ...begun, attention: ["awaiting_acceptance"] }),
    },
  ]),
  working: badgeRow("badge-working", "Survey then plan the migration", [
    { title: "Survey the call sites", fields: () => begun, shell: running },
    {
      title: "Plan the migration",
      fields: (sibling) => ({ kickoffBriefPath: null, blockedBy: [sibling(0)] }),
    },
  ]),
  done: badgeRow("badge-done", "Model picker: dedupe same-name models", [
    { title: "Survey the picker", fields: () => finished },
    { title: "Dedupe by provider", fields: () => finished },
    { title: "Review the dedupe", fields: () => finished },
  ]),
  waiting: badgeRow("badge-waiting", "Explain the patch later", [
    { title: "Land the patch", fields: () => finished },
    {
      title: "Explain the patch",
      fields: () => ({ kickoffBriefPath: null, held: true, heldSince: at(-20) }),
    },
  ]),
};

const yieldChild = (eventId: string | null): BadgeChild => ({
  title: "Decide the incentive strategy",
  fields: () => yielded(eventId),
});

/** A child yields at t=0; the orchestrator's state decides who owns it. */
const BADGE_YIELDS = [
  badgeRow("yield-wake-pending", "Yield: wake on its way", [yieldChild("evt-yield")], ranUntil(-5)),
  badgeRow("yield-answering", "Yield: orchestrator answering", [yieldChild("evt-yield")], running),
  badgeRow(
    "yield-unresolved",
    "Yield: turn ended unresolved",
    [yieldChild("evt-yield")],
    ranUntil(2),
  ),
];

const many = (count: number, title: string, fields: NonNullable<BadgeChild["fields"]>) =>
  Array.from({ length: count }, (_, index) => ({ title: `${title} ${index + 1}`, fields }));

/** The three rows from the plan, rebuilt from their live sidecar states. */
const BADGE_REAL_ROWS = [
  badgeRow(
    "gold-eval-extraction-fix",
    "Evaluate Golden Dataset via Extraction Fix",
    [
      ...many(17, "Golden eval step", () => finished),
      { title: "Superseded extraction pass", fields: () => ({ ...begun, outcome: "cancelled" }) },
      {
        title: "Explain the AIT-35 patch",
        fields: () => ({ kickoffBriefPath: null, held: true, heldSince: at(-10) }),
      },
    ],
    {},
  ),
  badgeRow("disk-usage-cleanup-audit", "Disk Cleanup and Deletion Candidates", [
    { title: "Disk usage researcher", fields: () => begun, shell: running },
  ]),
  badgeRow("nested-id-bloat", "V2 nested-ID bloat investigation", [
    { title: "Trace the nested IDs", fields: () => begun, shell: running },
    { title: "Measure the ID bloat", fields: () => begun, shell: running },
    {
      title: "Derived-ID shortening plan",
      fields: (sibling) => ({
        role: "planner",
        kickoffBriefPath: null,
        blockedBy: [sibling(0), sibling(1)],
      }),
    },
  ]),
];

/** Sidebar-shaped rows: title, the root's label (badge Q5), branch and the pill. */
function BadgeRows({ rows }: { rows: ReadonlyArray<BadgeRow> }) {
  return (
    <div className="mx-auto flex w-[300px] flex-col gap-1 rounded-lg border border-border bg-card p-1.5">
      {rows.map((row) => (
        <div key={row.key} className="flex flex-col gap-0.5 rounded-md px-2 py-1.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="min-w-0 flex-1 truncate font-medium text-foreground">{row.title}</span>
            {row.rollup.plan.settled ? (
              <span className="text-3xs text-success">Done</span>
            ) : (
              <span className="text-3xs text-muted-foreground">Waiting</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-3xs text-muted-foreground">
            <span className="min-w-0 flex-1 truncate">{row.branch}</span>
            <LoomRollupPill
              rollup={row.rollup}
              dataKey={row.key}
              onOpenThread={noop}
              onOpenPanel={noop}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

const BADGE_TONE_FIXTURES = [
  ["failed", "Failed (a sub-thread's latest run failed)", BADGE_TONES.failed],
  ["needs-you", "Needs you (a sub-thread awaits acceptance)", BADGE_TONES.needsYou],
  ["working", "Working (one runs, one is queued behind it)", BADGE_TONES.working],
  ["done", "Done (every sub-thread settled)", BADGE_TONES.done],
  ["waiting", "Waiting (nothing moves, nothing asked)", BADGE_TONES.waiting],
] as const;

export const WORKSTREAM_PREVIEW_GROUP: PreviewGroup = {
  id: "workstream",
  title: "Workstream",
  fixtures: [
    {
      id: "workstream-graph",
      title: "Graph: gated pair with round badge",
      description:
        "The whole orchestration with the active strip: the reviewer→coder loop edge carries ⟲ rounds/cap and the open-rework dot; the forkFrom child carries the fork badge. Steps: a 17-minute bash (amber) under a 48-character model slug, a 20-second read (name only), and a reviewer with a four-digit tool count beside waiting ⟲1.",
      render: () => <GraphFixture />,
    },
    {
      id: "workstream-graph-seed",
      title: "Graph: the nine-thread dev seed",
      description:
        "The dev seed's shape (a done coder, a gate over two coders mid-round, a quiet researcher with two dependents, a cancelled subtree), the graph semantic zoom is measured on: at fit-to-view every label renders at 11px or more; zooming in walks back to full detail.",
      render: () => <SeedGraphFixture />,
    },
    {
      id: "workstream-graph-trio",
      title: "Graph: one reviewer gating three siblings",
      description:
        "A gate over three siblings mid-round: three return arrows leave the reviewer; round 1 reopened two of them, so the open-rework dot sits on those two arrows only and the third sibling stays done.",
      render: () => <TrioGraphFixture />,
    },
    {
      id: "workstream-timeline-trio",
      title: "Timeline: reviewer gating three siblings",
      render: () => (
        <div className="relative mx-auto h-[420px] w-[400px] overflow-hidden rounded-lg border border-border">
          <WorkstreamTimelineDrawer
            node={trioNodes.get(loomPreviewTrioIds.reviewer)}
            history={null}
            titleOf={(threadId) => trioNodes.get(threadId)?.title ?? threadId}
            onClose={noop}
            onOpenThread={noop}
            onOpenReport={noop}
            onJump={noop}
          />
        </div>
      ),
    },
    {
      id: "workstream-quick-facts-root",
      title: "Quick facts: orchestrator rollups",
      render: () => <QuickFactsFixture threadId={T.root} />,
    },
    {
      id: "workstream-quick-facts-reviewer",
      title: "Quick facts: reviewer in gate",
      render: () => <QuickFactsFixture threadId={T.gateReviewer} />,
    },
    {
      id: "workstream-quick-facts-long-step",
      title: "Quick facts: a bash call past five minutes",
      render: () => <QuickFactsFixture threadId={T.gateCoder} />,
    },
    {
      id: "workstream-quick-facts-short-step",
      title: "Quick facts: a read just started",
      render: () => <QuickFactsFixture threadId={loomPreviewThreads.surveying.id} />,
    },
    {
      id: "workstream-quick-facts-done",
      title: "Quick facts: finished",
      render: () => <QuickFactsFixture threadId={T.coderDone} />,
    },
    {
      id: "workstream-timeline",
      title: "Timeline: reviewer in gate",
      render: () => <TimelineFixture threadId={T.gateReviewer} />,
    },
    ...BADGE_TONE_FIXTURES.map(([id, title, row]) => ({
      id: `workstream-badge-${id}`,
      title: `Sidebar badge: ${title}`,
      render: () => <BadgeRows rows={[row]} />,
    })),
    {
      id: "workstream-badge-yield",
      title: "Sidebar badge: a yield, by orchestrator state",
      description:
        "A child yields at t=0. Before the orchestrator's wake turn lands, and while it runs, the yield is its work (blue); once its turn ends without resolving it, the yield is yours (amber).",
      render: () => <BadgeRows rows={BADGE_YIELDS} />,
    },
    {
      id: "workstream-badge-real-rows",
      title: "Sidebar badge: the three rows from the plan",
      description:
        "Golden dataset (18 settled, one held child): grey. Disk cleanup (one researcher running): blue. Nested-ID (two running, a planner queued behind both): blue.",
      render: () => <BadgeRows rows={BADGE_REAL_ROWS} />,
    },
  ],
};
