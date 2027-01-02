/**
 * V2 shell and message shapes for the workstream graph, goal panel and control cards (the
 * same payloads the dev seed writes). Data only; nothing here renders.
 *
 * @module preview/loomFixtures
 */
import {
  EnvironmentId,
  GoalTaskId,
  MessageId,
  RuntimeRequestId,
  ThreadId,
} from "@t3tools/contracts/baseSchemas";
import type { FilesystemEntryMetadata } from "@t3tools/contracts/filesystem";
import type {
  OrchestrationV2ConversationMessage,
  OrchestrationV2ShellSnapshot,
  OrchestrationV2ThreadShell,
} from "@t3tools/contracts/orchestrationV2";
import type {
  ControlPayload,
  LoomGoalShell,
  LoomGoalTask,
  LoomThreadShellFields,
} from "@t3tools/contracts/orchestrationV2.loom";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ThreadPendingUserInput } from "@t3tools/client-runtime/state/thread-requests";
import { LOOM_SEED, loomSeedControlMessages } from "@t3tools/shared/loomSeedFixture.loom";
import * as DateTime from "effect/DateTime";

const T = LOOM_SEED.threads;
const AT = "2026-10-05T09:00:00.000Z";
const NOW = DateTime.makeUnsafe(AT);
const REPORTS = "/home/dev/.t3/userdata/workstream-reports";
const BRIEFS = "/home/dev/.t3/userdata/workstream-briefs";
const instanceId = ProviderInstanceId.make("pi");

export const loomPreviewEnvironmentId = EnvironmentId.make("preview-environment");

// Goal with a nested task tree.

const task = (
  n: number,
  text: string,
  done: boolean,
  parent: number | null,
  position: number,
  children: ReadonlyArray<LoomGoalTask> = [],
): LoomGoalTask => ({
  id: GoalTaskId.make(`00000000-0000-4000-8000-00000000000${n}`),
  goalId: LOOM_SEED.goalId,
  parentTaskId:
    parent === null ? null : GoalTaskId.make(`00000000-0000-4000-8000-00000000000${parent}`),
  text,
  done,
  position,
  createdAt: AT,
  updatedAt: AT,
  deletedAt: null,
  children,
});

/** The task a thread is anchored to (`loomPreviewAnchoredThreadId`). */
const loomPreviewAnchorTaskId = GoalTaskId.make("00000000-0000-4000-8000-000000000004");

export const loomPreviewGoal: LoomGoalShell = {
  id: LOOM_SEED.goalId,
  projectId: LOOM_SEED.projectId,
  slug: "workstream-fixture",
  title: "Render the workstream fixture",
  description:
    "A realistic Loom workstream: an orchestrator, a gated pair mid-round, a quiescent child, a blocked dependent and a cancelled subtree.",
  tasks: [
    task(0, "Seed a realistic workstream fixture", true, null, 0, [
      task(1, "Write the threads through real commands", true, 0, 1),
    ]),
    task(2, "Verify the seeded surfaces", false, null, 2, [
      task(3, "Render every board column", false, 2, 3, [
        task(4, "Confirm the task-to-thread chip on anchored rows", false, 3, 4),
      ]),
      task(5, "Render every control card", false, 2, 5),
    ]),
  ],
  createdAt: AT,
  updatedAt: AT,
  archivedAt: null,
};

// Thread shells: one per derived plan column, plus the attention cases.

export const workstream = (
  threadId: ThreadId,
  fields: Partial<LoomThreadShellFields> = {},
): LoomThreadShellFields => ({
  threadId,
  projectId: LOOM_SEED.projectId,
  goalId: LOOM_SEED.goalId,
  anchorTaskId: null,
  parentThreadId: T.root,
  rootThreadId: T.root,
  role: "coder",
  purpose: null,
  graphKey: null,
  kickoffBriefPath: `${BRIEFS}/${threadId}.md`,
  held: false,
  heldSince: null,
  outcome: null,
  outcomeAt: null,
  kickoffAt: null,
  kickoffOrigin: null,
  humanLed: false,
  isolation: null,
  attention: [],
  blockedBy: [],
  dependenciesSince: null,
  spawnGeneration: null,
  forkFromThreadId: null,
  continuesThreadId: null,
  routes: [],
  gateRounds: 0,
  pendingRework: false,
  lastOutcome: null,
  reportPath: null,
  handoffDestinations: [],
  handoffOrigin: null,
  documentQuery: null,
  codeQuery: null,
  archivedAt: null,
  deletedAt: null,
  createdAt: AT,
  updatedAt: AT,
  consults: [],
  peerMessages: [],
  toolCalls: 0,
  contextUsage: null,
  activeStep: null,
  ...fields,
});

export const shell = (
  title: string,
  ws: LoomThreadShellFields,
  fields: Partial<OrchestrationV2ThreadShell> = {},
): OrchestrationV2ThreadShell => ({
  id: ws.threadId,
  projectId: LOOM_SEED.projectId,
  title,
  providerInstanceId: instanceId,
  modelSelection: { instanceId, model: "cliproxy/claude-opus-5-5" },
  runtimeMode: "full-access",
  interactionMode: "default",
  branch: null,
  worktreePath: "/home/dev/.t3/worktrees/seed-workspace",
  activeProviderThreadId: null,
  lineage: {
    parentThreadId: ws.parentThreadId,
    relationshipToParent: ws.parentThreadId === null ? null : "subagent",
    rootThreadId: ws.rootThreadId,
  },
  forkedFrom: null,
  createdBy: ws.parentThreadId === null ? "user" : "agent",
  creationSource: ws.parentThreadId === null ? "web" : "mcp",
  latestRunId: null,
  activeRunId: null,
  status: "idle",
  pendingRuntimeRequest: null,
  latestVisibleMessage: null,
  latestUserMessageAt: null,
  hasActionableProposedPlan: false,
  itemCount: 0,
  visibleItemCount: 0,
  createdAt: NOW,
  updatedAt: NOW,
  archivedAt: null,
  settledOverride: null,
  settledAt: null,
  lastVisitedAt: null,
  deletedAt: null,
  workstream: ws,
  ...fields,
});

const started = { kickoffAt: AT };
const outcomeRecord = (
  outcome: string,
  decision: "terminal" | "loop" | "yield",
  synthesised = false,
) => ({
  outcome,
  decision,
  round: decision === "loop" ? 1 : 0,
  ...(synthesised ? { synthesised: true } : {}),
  eventId: null,
  at: AT,
});

/** A step that began `minutes` before the preview loaded (cards time steps against now). */
const stepSince = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

/** The thread `loomPreviewAnchorTaskId` is anchored to (the goal panel's chip). */
export const loomPreviewAnchoredThreadId = T.coderDone;

/**
 * Keyed by the column `deriveBoardColumn` puts each in (plus the root and the
 * attention cases), so a fixture can pick one per column.
 */
export const loomPreviewThreads = {
  root: shell(
    "Deliver the workstream fixture",
    workstream(T.root, {
      parentThreadId: null,
      role: null,
      kickoffBriefPath: null,
      ...started,
      toolCalls: 75,
      activeStep: { kind: "model", since: stepSince(4), title: null, detail: null },
    }),
    { activityRunStatus: "running", status: "running" },
  ),
  held: shell(
    "Fixture follow-through (staged)",
    workstream(T.stagedRoot, {
      parentThreadId: null,
      rootThreadId: T.stagedRoot,
      role: "orchestrator",
      held: true,
      heldSince: AT,
      continuesThreadId: T.root,
    }),
  ),
  blocked: shell("Document checkpoint refs", workstream(T.blocked, { blockedBy: [T.quiescent] })),
  ready: shell("Write the parser docs", workstream("seed-thread-ready" as ThreadId)),
  /** Blocked with derived `brief-needed`: spawned without a brief. */
  briefNeeded: shell(
    "Wire the loader into the CLI",
    workstream(T.unbriefed, { kickoffBriefPath: null }),
  ),
  inProgress: shell(
    "Parser with review gate",
    workstream(T.gateCoder, {
      ...started,
      pendingRework: true,
      lastOutcome: outcomeRecord("done", "terminal"),
      reportPath: `${REPORTS}/${T.gateCoder}.md`,
      toolCalls: 212,
      // A 17-minute bash: past LONG_STEP_MS, so its duration reads amber.
      activeStep: {
        kind: "tool",
        since: stepSince(17),
        title: "bash",
        detail:
          "vp test run apps/server/src/loom/projection/LoomStore.test.ts apps/server/src/loom/projection/loomShellJoin.test.ts --reporter dot",
      },
    }),
    {
      activityRunStatus: "running",
      status: "running",
      // A 48-character slug: the strip's pill truncates, its stats stay put.
      modelSelection: { instanceId, model: "cliproxy/claude-sonnet-4-5-20250929-thinking" },
    },
  ),
  /** Running, a read 20 seconds old: the cards show the tool name alone. */
  surveying: shell(
    "Survey the parser call sites",
    workstream("seed-thread-surveying" as ThreadId, {
      ...started,
      role: "researcher",
      toolCalls: 9,
      activeStep: {
        kind: "tool",
        since: stepSince(1 / 3),
        title: "read",
        detail: "apps/web/src/components/WorkstreamGraph.tsx",
      },
    }),
    { activityRunStatus: "running", status: "running" },
  ),
  done: shell(
    "Add config loader",
    workstream(T.coderDone, {
      ...started,
      anchorTaskId: loomPreviewAnchorTaskId,
      outcome: "done",
      outcomeAt: AT,
      lastOutcome: outcomeRecord("done", "terminal"),
      reportPath: `${REPORTS}/${T.coderDone}.md`,
      toolCalls: 31,
    }),
  ),
  cancelled: shell(
    "Abandoned experiment",
    workstream(T.cancelledLead, { ...started, role: "lead", outcome: "cancelled", outcomeAt: AT }),
  ),
  cancelledGrandchild: shell(
    "Benchmark the alternative parser",
    workstream(T.cancelledGrandchild, {
      ...started,
      parentThreadId: T.cancelledLead,
      outcome: "cancelled",
      outcomeAt: AT,
    }),
  ),
  /** In progress, waiting in the gate (looped findings to the coder). */
  reviewerInGate: shell(
    "Review the parser",
    workstream(T.gateReviewer, {
      ...started,
      role: "reviewer",
      blockedBy: [T.gateCoder],
      routes: [
        { on: ["needs_rework"], kind: "loop", to: T.gateCoder, maxRounds: 2 },
        { on: ["clean"], kind: "resolve" },
      ],
      gateRounds: 1,
      // A four-digit count beside the gate state word: the role yields in the strip.
      toolCalls: 1204,
      lastOutcome: {
        ...outcomeRecord("needs_rework", "loop"),
        counts: { mustFix: 2, niceToHave: 1 },
      },
      reportPath: `${REPORTS}/${T.gateReviewer}.md`,
    }),
  ),
  /** Yielded: attention `awaiting_orchestrator`, synthesised report (not a column). */
  quiescent: shell(
    "Survey checkpoint refs",
    workstream(T.quiescent, {
      ...started,
      role: "researcher",
      attention: ["awaiting_orchestrator"],
      lastOutcome: outcomeRecord("quiescent", "yield", true),
      reportPath: `${REPORTS}/${T.quiescent}.quiescent-run-1.md`,
    }),
  ),
  /** A root with stored `needs_guidance`. */
  needsGuidance: shell(
    "Plan the migration (needs guidance)",
    workstream(T.needsGuidanceRoot, {
      parentThreadId: null,
      rootThreadId: T.needsGuidanceRoot,
      role: null,
      kickoffBriefPath: null,
      ...started,
      attention: ["needs_guidance"],
    }),
  ),
  /** A pending command approval (upstream rolls it up; not Loom attention). */
  awaitingApproval: shell(
    "Run the migration",
    workstream("seed-thread-awaiting-approval" as ThreadId, started),
    {
      activityRunStatus: "waiting",
      status: "waiting",
      pendingRuntimeRequest: {
        id: RuntimeRequestId.make("request-approval"),
        kind: "command",
        createdAt: NOW,
      },
    },
  ),
  /** A pending question (upstream rolls it up; not Loom attention). */
  awaitingInput: shell(
    "Choose the parser",
    workstream("seed-thread-awaiting-input" as ThreadId, started),
    {
      activityRunStatus: "waiting",
      status: "waiting",
      pendingRuntimeRequest: {
        id: RuntimeRequestId.make("loom-ask:preview"),
        kind: "user_input",
        createdAt: NOW,
        header: "Parser",
      },
    },
  ),
} satisfies Record<string, OrchestrationV2ThreadShell>;

// A gate over three siblings, mid-round: the reviewer's round 1 reopened two, the third is
// untouched. The graph must draw three return arrows with the open-round dot on the two only.

const trioRoot = ThreadId.make("preview-trio-root");
export const loomPreviewTrioIds = {
  timeline: ThreadId.make("preview-trio-timeline"),
  graph: ThreadId.make("preview-trio-graph"),
  cards: ThreadId.make("preview-trio-cards"),
  reviewer: ThreadId.make("preview-trio-reviewer"),
};
const trioChild = (threadId: ThreadId, fields: Partial<LoomThreadShellFields> = {}) =>
  workstream(threadId, {
    parentThreadId: trioRoot,
    rootThreadId: trioRoot,
    spawnGeneration: "wave-mockups",
    ...started,
    reportPath: `${REPORTS}/${threadId}.md`,
    ...fields,
  });
const reopened = { pendingRework: true, lastOutcome: outcomeRecord("done", "terminal") };

export const loomPreviewTrioRootId = trioRoot;
export const loomPreviewTrioThreads: ReadonlyArray<OrchestrationV2ThreadShell> = [
  shell(
    "Three mockups, one reviewer",
    workstream(trioRoot, {
      parentThreadId: null,
      rootThreadId: trioRoot,
      role: null,
      kickoffBriefPath: null,
      ...started,
    }),
  ),
  shell("Mock: timeline", trioChild(loomPreviewTrioIds.timeline, { ...reopened, toolCalls: 48 }), {
    activityRunStatus: "running",
    status: "running",
  }),
  shell("Mock: graph", trioChild(loomPreviewTrioIds.graph, { ...reopened, toolCalls: 31 })),
  shell(
    "Mock: cards",
    trioChild(loomPreviewTrioIds.cards, {
      outcome: "done",
      outcomeAt: AT,
      lastOutcome: outcomeRecord("done", "terminal"),
      toolCalls: 27,
    }),
  ),
  shell(
    "Review the three mockups",
    trioChild(loomPreviewTrioIds.reviewer, {
      role: "reviewer",
      blockedBy: [loomPreviewTrioIds.timeline, loomPreviewTrioIds.graph, loomPreviewTrioIds.cards],
      routes: [
        { on: ["needs_rework"], kind: "loop", to: loomPreviewTrioIds.timeline, maxRounds: 2 },
        { on: ["needs_rework"], kind: "loop", to: loomPreviewTrioIds.graph, maxRounds: 2 },
        { on: ["needs_rework"], kind: "loop", to: loomPreviewTrioIds.cards, maxRounds: 2 },
        { on: ["clean", "fixed_inline"], kind: "resolve" },
      ],
      gateRounds: 1,
      toolCalls: 96,
      lastOutcome: {
        ...outcomeRecord("needs_rework", "loop"),
        counts: { mustFix: 3, niceToHave: 2 },
      },
    }),
  ),
];

const loomPreviewShellSnapshot: OrchestrationV2ShellSnapshot = {
  schemaVersion: 1,
  snapshotSequence: 1,
  projects: [
    {
      id: LOOM_SEED.projectId,
      title: "Seed Fixture Project",
      workspaceRoot: "/home/dev/.t3/worktrees/seed-workspace",
      repositoryIdentity: null,
      defaultModelSelection: null,
      scripts: [],
      createdAt: AT,
      updatedAt: AT,
    },
  ],
  threads: Object.values(loomPreviewThreads),
  archivedThreads: [],
  goals: [loomPreviewGoal],
};

// Control messages on the root (seam 6).

export const loomPreviewControlMessages: ReadonlyArray<OrchestrationV2ConversationMessage> =
  loomSeedControlMessages({
    coderDone: `${REPORTS}/${T.coderDone}.md`,
    gateReviewer: `${REPORTS}/${T.gateReviewer}.md`,
    quiescent: `${REPORTS}/${T.quiescent}.quiescent-run-1.md`,
  }).map((control) => ({
    createdBy: "agent",
    creationSource: "server",
    id: MessageId.make(`message:preview-control:${control.key}`),
    threadId: T.root,
    runId: null,
    nodeId: null,
    role: "user",
    text: control.text,
    attachments: [],
    streaming: false,
    createdAt: NOW,
    updatedAt: NOW,
    loom: {
      origin: control.payload.notice === "notify" ? "notify" : "control_notice",
      humanAuthored: false,
      controlPayload: control.payload,
    },
  }));

// A digest whose reports handed back documents (the card's chips).

/** The seed project's workspace: relative document paths resolve against it. */
export const loomPreviewWorkspaceRoot = loomPreviewShellSnapshot.projects[0]!.workspaceRoot;
const WS = loomPreviewWorkspaceRoot;

/** What the harness's stat stub answers for the documents below; anything else reads missing. */
export const loomPreviewHandbackPathKinds: Record<string, FilesystemEntryMetadata | null> = {
  [`${WS}/.artifacts/pull10-followups-review-2.md`]: { kind: "file" },
  [`${WS}/plans/browser-tools-exposure/plan.mdx`]: { kind: "file" },
  [`${WS}/.artifacts/browser-tools-options.html`]: { kind: "file" },
  [`${WS}/workbench/findings-auth.md`]: { kind: "file" },
  [`${WS}/workbench/findings-sync.md`]: { kind: "file" },
  [`${WS}/workbench/findings-ui.md`]: { kind: "file" },
  [`${WS}/recaps/digest-chips/recap.mdx`]: { kind: "file" },
  [`${WS}/plans/pull11-sync/plan.mdx`]: { kind: "file" },
  [`${WS}/docs/old-plan.md`]: null,
  [`${WS}/.artifacts/liveness-sweep-notes.md`]: { kind: "file" },
};

const handbackMessage = (
  key: string,
  text: string,
  controlPayload: ControlPayload,
): OrchestrationV2ConversationMessage => ({
  createdBy: "agent",
  creationSource: "server",
  id: MessageId.make(`message:preview-handback:${key}`),
  threadId: T.root,
  runId: null,
  nodeId: null,
  role: "user",
  text,
  attachments: [],
  streaming: false,
  createdAt: NOW,
  updatedAt: NOW,
  loom: { origin: "control_notice", humanAuthored: false, controlPayload },
});

export const loomPreviewHandbackMessages: ReadonlyArray<OrchestrationV2ConversationMessage> = [
  handbackMessage("digest", "[T3 Workstream control plane]\n\nFYI digest (preview).", {
    kind: "digest",
    heading:
      "FYI digest: the following items completed and were fully routed since you last heard.",
    items: [
      {
        kind: "gate-resolved",
        threadId: T.gateReviewer,
        role: "reviewer",
        title: "Gate resolved (clean)",
        status: "clean",
        icon: "✅",
        reportPath: `${REPORTS}/${T.gateReviewer}.md`,
        excerpt: "## Round 2 is ready for shipping approval: 0 must-fix, 3 nice-to-have",
        documents: [`${WS}/.artifacts/pull10-followups-review-2.md`],
      },
      {
        kind: "terminal",
        threadId: T.coderDone,
        role: "planner",
        title: "Completed",
        status: "done",
        icon: "☑️",
        reportPath: `${REPORTS}/${T.coderDone}.md`,
        excerpt: "# Browser tools exposure plan\nTwo options, one recommended.",
        documents: [
          "plans/browser-tools-exposure/plan.mdx",
          ".artifacts/browser-tools-options.html",
        ],
      },
      {
        kind: "terminal",
        threadId: T.cancelledLead,
        role: "coder",
        title: "Completed",
        status: "done",
        icon: "☑️",
        reportPath: `${REPORTS}/${T.cancelledLead}.md`,
        excerpt: "Bare uuid thread ids now resolve everywhere.",
      },
      {
        kind: "terminal",
        threadId: "seed-thread-surveying" as ThreadId,
        role: "researcher",
        title: "Completed",
        status: "done",
        icon: "☑️",
        reportPath: `${REPORTS}/seed-thread-surveying.md`,
        documents: [
          "workbench/findings-auth.md",
          "workbench/findings-sync.md",
          "docs/old-plan.md",
          "workbench/findings-ui.md",
          "recaps/digest-chips/recap.mdx",
          `${WS}/plans/pull11-sync/plan.mdx`,
        ],
      },
    ],
  }),
  handbackMessage("yield", "[T3 Workstream control plane]\n\nA sub-thread went quiet (preview).", {
    kind: "yield",
    synthesised: true,
    heading: "A sub-thread went quiet; its report was synthesised.",
    items: [
      {
        threadId: T.quiescent,
        role: "researcher",
        title: "Went quiet: report synthesised",
        status: "yielded",
        icon: "↩️",
        reportPath: `${REPORTS}/${T.quiescent}.quiescent-run-1.md`,
        documents: [".artifacts/liveness-sweep-notes.md"],
      },
    ],
  }),
];

const openQuestion = (
  key: string,
  createdAt: string,
  blocking: boolean,
  header: string,
  question: string,
  options: ReadonlyArray<{ label: string; description: string; recommended?: boolean }>,
): ThreadPendingUserInput => ({
  requestId: RuntimeRequestId.make(`loom-ask:preview:${key}`),
  createdAt,
  responseCapability: "message",
  responseMode: "message",
  dismissible: true,
  blocking,
  questions: [
    {
      id: "q1",
      header,
      question,
      multiSelect: false,
      options: options.map(({ label, description, recommended }) =>
        recommended
          ? { label: `${label} (Recommended)`, description, value: label }
          : { label, description },
      ),
    },
  ],
});

/** The open-questions rail: one blocking ask first, then two the agent carried on past. */
export const loomPreviewOpenQuestions: ReadonlyArray<ThreadPendingUserInput> = [
  openQuestion(
    "push",
    "2026-10-05T08:48:00.000Z",
    true,
    "Push the lease extract to the shared bucket?",
    "The extract in `data/leases-2026.parquet` holds tenant names. Pushing it to `gs://shared-lake` makes it readable by the whole analytics org. I am waiting on this one because the push cannot be undone.",
    [
      { label: "Push it", description: "Everyone in analytics can read it.", recommended: true },
      { label: "Keep it local", description: "I write a redacted copy instead." },
    ],
  ),
  openQuestion(
    "colour",
    "2026-10-05T07:00:00.000Z",
    false,
    "Which colour for the lease-extraction favicon",
    "Six colour versions of the building are on `.artifacts/lease-extraction-colour-options.html`. I am proceeding with white on deep emerald: it has the highest contrast at 16px.",
    [
      {
        label: "White on deep emerald",
        description: "Highest contrast at 16px.",
        recommended: true,
      },
      { label: "Emerald on white", description: "Washes out on the dark sidebar." },
      { label: "Monochrome", description: "Indistinguishable from loom." },
    ],
  ),
  openQuestion(
    "fallback",
    "2026-10-05T08:20:00.000Z",
    false,
    "Keep the old favicon as a fallback?",
    "Browsers that cached the old favicon keep showing it for a day. I am keeping it as `favicon-legacy.ico` so old bookmarks still resolve.",
    [
      { label: "Keep it", description: "One extra file in `public/`.", recommended: true },
      { label: "Delete it", description: "Old bookmarks show the generic icon." },
    ],
  ),
];
