import { type ReactNode, useEffect, useState } from "react";

import { EnvironmentId, ThreadId, type RuntimeRequestId } from "@t3tools/contracts/baseSchemas";
import type { FilesystemEntryMetadata } from "@t3tools/contracts/filesystem";
import type { UserInputQuestion } from "@t3tools/contracts/providerRuntime";
import type { DocumentQueryAuthorResult } from "@t3tools/contracts/server";
import {
  setPendingUserInputCustomAnswer,
  togglePendingUserInputOptionSelection,
  type PendingUserInputDraftAnswer,
} from "@t3tools/client-runtime/state/pending-user-input";
import { derivePendingUserInputProgress } from "../pendingUserInput";

import { cn } from "~/lib/utils";

import ChatMarkdown from "../components/ChatMarkdown";
import { DraftId, useComposerDraftStore } from "../composerDraftStore";
import {
  MdxPlanAnnotationLayer,
  type PlanQueryBinding,
} from "../components/files/mdx-plan/annotation/MdxPlanAnnotationLayer";
import { ComposerPendingUserInputPanel } from "../components/chat/ComposerPendingUserInputPanel";
import { useTimelineAvailableWidthVar } from "../components/chat/timelineLayout";
import { __setMetadataFetcherForTests } from "../components/chat/usePathExistence";
import { SubscriptionMeterChipView, SubscriptionMeterView } from "../loom/SubscriptionMeter";
import {
  METER_FIXTURE_STATES,
  meterFixtureView,
  type MeterFixtureSource,
} from "../loom/subscriptionMeter.fixtures";
import { threadMentionStatus, ThreadMentionView } from "../loom/ThreadMention";
import { LoomMdxAuthorLineView } from "../loom/LoomMdxAuthorLine";
import type { ProjectFaviconProject } from "../components/ProjectFavicon";
import { TimelineLayoutFrame } from "./TimelineLayoutFrame";
import {
  loomPreviewEnvironmentId,
  loomPreviewHandbackPathKinds,
  loomPreviewThreads,
} from "./loomFixtures";
import { LOOM_PREVIEW_GROUPS } from "./loomPreviewGroups";
import { WORKSTREAM_PREVIEW_GROUP } from "./workstreamFixtures";

/**
 * A single previewable case. `render` returns the component already wrapped in
 * whatever layout context it needs to render faithfully (see
 * {@link TimelineLayoutFrame}). Add new components by appending groups — no
 * harness wiring changes required.
 */
export interface PreviewFixture {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly render: () => ReactNode;
}

export interface PreviewGroup {
  readonly id: string;
  readonly title: string;
  readonly fixtures: ReadonlyArray<PreviewFixture>;
}

/**
 * Wide table seeded from the PR #68 fix (markdown tables bleeding past the
 * `max-w-3xl` prose measure on wide displays). Kept here so the harness doubly
 * serves as a regression guard for that layout.
 */
const WIDE_TABLE_MARKDOWN = `Comparison of provider capabilities across a wide set of columns that overflows the prose measure:

| Provider | Model | Context | Streaming | Tools | Vision | Reasoning | Max output | Pricing tier | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OpenAI | gpt-5.5 | 400k | Yes | Yes | Yes | High | 128k | Enterprise | Flagship general-purpose model with strong tool use |
| Anthropic | claude-opus-4-8 | 1M | Yes | Yes | Yes | High | 64k | Enterprise | Very large context, excellent long-document synthesis |
| Google | gemini-3-pro | 2M | Yes | Yes | Yes | Medium | 64k | Standard | Enormous context window, competitive multimodal |
| Meta | llama-4-405b | 256k | Yes | Partial | No | Medium | 32k | Open | Self-hostable, strong price/performance on-prem |
`;

/** A real hand-back table that rendered cropped on both edges with both sidebars open. */
const FILE_CHIP_TABLE_MARKDOWN = `Both documents are shorter and have passed their fact check. Narrow the window until the lane is under ~40rem: no column may be cropped.

| | Before | Now |
| --- | --- | --- |
| **Run sheet**, for the room: \`plans/18-mirvac-run-sheet.mdx\` | 6,437 words | 2,756 words |
| **Explainer**, for tonight: \`plans/18-how-to-explain.mdx\` | 3,719 words | 1,434 words |
| **Prep sheet**, the short version, unchanged: \`plans/20-carl-prep.mdx\` | | 2,746 words |
| **Workbook**: \`plans/17-mirvac-sheet-with-example.xlsx\` | | Guide, fields, example, Documents |
`;

const NARROW_TABLE_MARKDOWN = `A small table should stay narrow and hug its content. It must not stretch to the bleed budget:

| Key | Value |
| --- | --- |
| Status | Ready |
| Region | ap-southeast-2 |
`;

const CODE_BLOCK_MARKDOWN = `Here is a TypeScript snippet with a filename title and a long line that should scroll (or wrap when toggled):

\`\`\`ts title="timelineLayout.ts"
export function publishTimelineAvailableWidth(element: HTMLElement, viewportWidth: number): void {
  element.style.setProperty("--timeline-available-width", \`\${Math.round(viewportWidth)}px\`);
}
\`\`\`

And an inline \`const x = 1\` plus a plain fence:

\`\`\`
plain preformatted text
  with indentation preserved
\`\`\`
`;

const LONG_PROSE_MARKDOWN = `# Rendering long prose

This fixture exercises headings, paragraphs, lists, blockquotes and links at the real prose measure.

## A subheading

Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.

- First item with a [link to the docs](https://example.com/docs)
- Second item with **bold** and _italic_ emphasis
- Third item with \`inline code\`

1. Ordered one
2. Ordered two
3. Ordered three

> A blockquote to check the left border and muted colour treatment across multiple lines of wrapped text.

### Task list

- [x] Reproduce the timeline layout chain
- [ ] Add more component fixtures
`;

const INLINE_CODE_FILE_LINKS_MARKDOWN = `An orchestrator-style message that references files as plain inline code, the way agents actually write them.

The change lives in \`apps/web/src/components/ChatMarkdown.tsx\` and the detection rules in \`apps/web/src/markdown-links.ts\`. The failing assertion was around \`src/markdown-links.test.ts:138\`, and the absolute path \`/etc/hosts\` should link too. Config lives in \`package.json\` and \`tsconfig.json\`; docs in \`AGENTS.md\`.

None of these should become links: run \`vp run typecheck\` then \`vp run test\`, guard against \`foo.bar()\`, a \`HashMap<string, number>\`, the flag value \`a/b\`, a url like \`https://example.com/docs\`, and \`host:8080\`.

A fenced block must keep its normal code treatment, not linkify its contents:

\`\`\`ts
import foo from "src/foo.ts";
const path = "apps/web/src/index.ts";
\`\`\`
`;

const PROSE_AND_CODE_PATH_LINKS_MARKDOWN = `An orchestrator-style reply that hands back file paths as plain prose and inside a fenced block, the two shapes agents actually produce.

The verdict and the register are at /Users/julius/project/_findings/verdict.md and /Users/julius/project/_findings/findings_register.md, open both.

A relative hit with a position carries through: src/markdown-links.ts:42 should link too.

The same paths inside a fenced block stay exactly as typed but each path line is clickable:

\`\`\`text
/Users/julius/project/_findings/verdict.md
/Users/julius/project/_findings/findings_register.md
\`\`\`

A highlighted fence keeps its colours, and the path inside a command is still the clickable span:

\`\`\`bash
pnpm vitest run src/markdown-links.ts --reporter dot
\`\`\`

None of these should link: a date like 01/02/2026, the words and/or, a flag value a/b, or a url like https://example.com/docs/guide.md.
`;

const MIXED_DOCUMENT_MARKDOWN = `# Release notes

A representative mixed document combining prose, a wide table, code and a collapsible section.

Some introductory prose explaining the change with an [external reference](https://example.com).

| Change | Area | Impact | Reviewer | Shipped |
| --- | --- | --- | --- | --- |
| Wide-table bleed | web/chat | Medium | carl | Yes |
| Preview harness | web/dx | Low | carl | Pending |

\`\`\`bash
pnpm --filter @t3tools/web dev
\`\`\`

<details>
<summary>Implementation detail</summary>

The bleed budget is derived from \`--timeline-available-width\`, published by a ResizeObserver on the timeline viewport.

</details>
`;

const CONSULT_REPORT_CODE_BLOCKS_MARKDOWN = `To the reviewer:

1. **Sample selection is not fully reproducible from the submitted artefacts.**

   The source population is clear: \`measure.py::population()\` reads the full deterministic pipeline outputs from:

   \`\`\`text
   /home/Carl/data/tenant_name_role_strategy/population_runs/*/*building_audit.json
   \`\`\`

   It selects every case where both the new strategy and party history fired but their \`fold_name\` values differed, then writes all 196 rows to:

   \`\`\`text
   /home/Carl/data/tenant_name_role_strategy/party_history_disagreements.jsonl
   \`\`\`

   The report records: seed \`2271\`, 15 unique buildings, stratified as 11 multi-name and 4 single-name disagreements.

   However, the exact sampling command/code was not preserved. \`workbench/tenant-name-role-strategy/measure.py\` contains no \`random\`, seed, or \`sample15\` logic; it stops after writing the full disagreement population. Therefore this session does **not** establish the exact algorithm or command that transformed those 196 rows into \`disagreement_sample15.jsonl\`. The seed claim is not independently reproducible from the committed workbench.

2. **There is no artefact containing verbatim packet-document quotations for the 15 judgements.**

   \`/home/Carl/data/tenant_name_role_strategy/disagreement_sample15.jsonl\` contains extracted values:

   - register and party-history strategy outputs;
   - target values;
   - complete extracted \`parties\` blocks, including role, legal name, ACN/ABN, etc.

   Examples include verbatim extracted role strings such as:

   - \`"Other Tenant"\`
   - \`"Tenant's Representative"\`
   - \`"Insured party (Parent of Tenant)"\`
   - \`"Original Lessee/Tenant and Customer"\` / \`"Current Lessee/Tenant and Customer"\`
   - \`"Tenant's Consultant"\`
   - \`"Tenant's Solicitors"\`
   - \`"Tenant Consultant"\`

   Those support many conclusions, but they are extraction fields, not quotations from packet pages with provenance/citations. \`measurement_report.md\` only provides summary conclusions. No separate quote/citation file was committed, so the assertion that packet evidence was read is not auditable at the requested verbatim-document level.

3. **Why generic entity-absence semantics changed**

   The strategy follows the existing declarative pattern:

   \`\`\`python
   iterate_over_entity="party"
   \`\`\`

   \`party_name\` and \`party_role\` inherit \`_source_input(..., null_handling="skip_strategy")\`; ACN uses \`use_default\`.

   Before the change, the outer entity-list checks happened before per-input null handling:

   - missing \`party\` raised an ordinary \`InputResolutionError\`;
   - empty \`party: []\` raised \`EmptyEntityListError\`;
   - because tenant-name’s \`_NAME_COMPARISON\` does not declare one-sided absence acceptable, both paths became failed strategies with execution risks.

   Thus \`skip_strategy\` could handle a missing field within an existing party item, but could not express that the optional top-level party register itself was absent. Leaving the existing pattern unchanged violated the requirement that missing optional \`party[]\` skip cleanly.

   The generic changes close that semantic gap:

   - \`input_resolver.py\` prefixes missing-entity errors with \`SKIP_STRATEGY:\` when a descriptor declares \`skip_strategy\`;
   - \`source/executor.py\` maps that condition to \`status="skipped"\` with no risks;
   - it likewise maps an empty entity list to skipped when any descriptor uses \`skip_strategy\`.

   The required test exercises both exact shapes:

   \`\`\`python
   for extraction_data in ({}, {"party": []}):
       ...
       assert result.status == "skipped"
       assert result.risk_factors == []
   \`\`\`

   A strategy-specific special case would duplicate semantics in the tenant strategy, while changing comparison absence policy would only address empty lists (not missing entities) and would conflate input optionality with comparison meaning.

4. **Fast-forward/no-force evidence**

   Immediately before pushing:

   \`\`\`bash
   git fetch origin PE-2271-retarget-tenant-name-derivation-strategies-at-the-registered
   git merge-base --is-ancestor FETCH_HEAD HEAD
   echo fast_forward=$?
   \`\`\`

   Output:

   \`\`\`text
   7e2a191f9 PE-2271: strip registration tails from tenant identifiers
   ...
   fast_forward=0
   \`\`\`

   Exit code \`0\` established that remote head \`7e2a191f9\` was an ancestor of local \`HEAD\`.

   The push command contained no force option:

   \`\`\`bash
   git push origin HEAD:PE-2271-retarget-tenant-name-derivation-strategies-at-the-registered
   \`\`\`

   Git reported:

   \`\`\`text
   7e2a191f9..26aab4f8b  HEAD -> PE-2271-retarget-tenant-name-derivation-strategies-at-the-registered
   \`\`\`

   Afterwards, \`gh pr view 3972\` reported:

   \`\`\`json
   {
     "headRefOid": "26aab4f8b73b99db7723337edf7138d565216b1c",
     "state": "OPEN"
   }
   \`\`\`

   Together, the ancestor check, absence of \`--force\`, normal \`old..new\` push output, and matching PR head establish a fast-forward push.`;

/**
 * Fenced blocks nested in a list item once rendered an empty body: the `p`/`li` overrides turned
 * the code string into a `<SkillInlineText>` whose `text` prop `extractCodeBlock` cannot read.
 * The two blocks outside a list item are the control; all five must show their body text.
 */
const LIST_NESTED_CODE_BLOCK_MARKDOWN = `A: top level (renders correctly today):

\`\`\`text
A top-level fence keeps its body
\`\`\`

B: inside a bullet list item (EMPTY today):

- Bullet item:

  \`\`\`text
  B bullet-nested fence loses its body
  \`\`\`

C: inside an ordered list item (EMPTY today):

1. Ordered item:

   \`\`\`python
   print("C ordered-nested fence loses its body")
   \`\`\`

D: inside a nested list item (EMPTY today):

- Outer item
  - Inner item:

    \`\`\`json
    { "d": "nested-nested fence loses its body" }
    \`\`\`

E: inside a blockquote, not a list item (renders correctly today):

> Quoted:
>
> \`\`\`text
> E blockquote-nested fence keeps its body
> \`\`\`
`;

/**
 * Skill-token substitution vs literal text. Chips belong in prose (paragraph
 * and list item); the SAME `$probe` token inside an inline code span, a fenced
 * block or a link label must stay literal, because that text is code/label
 * content and is also what the copy affordances read back.
 */
const SKILL_TOKEN_MARKDOWN = `Chips belong here: run $probe before $librarian in the same turn.

- List-item prose also gets a chip: use $probe first.

Inline code must stay literal: \`use $probe now\`: no chip, and it copies verbatim.

- List-item inline code, same rule: \`$probe --dry-run\`.

- Bullet item with a fence (literal text, and the body must render):

  \`\`\`bash
  probe run --skill $probe
  \`\`\`

- A [link label mentioning $probe](https://example.com/probe) stays literal too.
`;

/**
 * The three chip states loom's verification seam produces: an existing file, one the server
 * reports gone (muted, not a dead link), and a non-file link. With no backend, the fixture
 * drives the shared existence store directly, as its unit tests do.
 */
const FILE_CHIP_STATES_CWD = "/Users/julius/project";
const FILE_CHIP_STATES_PRESENT = `${FILE_CHIP_STATES_CWD}/src/main.ts`;
const COLD_READER_DOC = `${FILE_CHIP_STATES_CWD}/recaps/ait-35-cover-provenance/decision.mdx`;
const FILE_CHIP_STATES_MISSING = `${FILE_CHIP_STATES_CWD}/src/removed-by-a-refactor.ts`;
const FILE_CHIP_STATES_MARKDOWN = `Three chip states in one message:

- Present: \`src/main.ts\` renders upstream's live chip.
- Missing: \`src/removed-by-a-refactor.ts\` was moved or deleted, so it must NOT look clickable.
- Non-file link: [the upstream repo](https://github.com/pingdotgg/t3code) is untouched by the seam.
- Legacy mention: [Slice 1 thread](thread://1513d6df-11d8-4848-85fc-7ef239ba00e4) renders as a plain link.
`;

// loom: `t3-thread://v1/<id>` mentions (Loom's composer projection and agents'
// prose). The harness has no backend, so these resolve to nothing and show the
// muted unavailable form; the retired `thread://` form is a plain link.
const THREAD_MENTION_MARKDOWN = `Ask [Use the mcp__t3-code__ask_user_question tool](t3-thread://v1/6f3b0777-ab36-4d45-b6c2-d90da9e7160a) to confirm, then see [the orchestrator](t3-thread://v1/thread:mcp:139c953e:workstream-scaffold:ac2f8496:4).

Legacy mention: [Slice 1 thread](thread://1513d6df-11d8-4848-85fc-7ef239ba00e4) is plain text now.

A plain [web link](https://github.com/pingdotgg/t3code) alongside must stay an ordinary link.
`;

const MENTION_INDEX = new Map(
  Object.values(loomPreviewThreads).map((thread) => [thread.id, thread] as const),
);

type PreviewMentionThread = (typeof loomPreviewThreads)[keyof typeof loomPreviewThreads];

/** One mention, its status derived from the seed shells by the real rule. */
function PreviewMention({
  thread,
  otherProject = null,
}: {
  thread: PreviewMentionThread | null;
  otherProject?: ProjectFaviconProject | null;
}) {
  return (
    <ThreadMentionView
      environmentId={loomPreviewEnvironmentId}
      threadId={thread?.id ?? ThreadId.make("preview-missing-thread")}
      title={thread?.title ?? "Sync notes"}
      resolved={thread !== null}
      role={thread?.workstream?.role ?? null}
      status={thread === null ? null : threadMentionStatus(thread, MENTION_INDEX)}
      otherProject={otherProject}
    />
  );
}

const MENTION_STATE_ROWS: ReadonlyArray<{
  label: string;
  thread: PreviewMentionThread | null;
  otherProject?: ProjectFaviconProject;
}> = [
  { label: "In progress (child)", thread: loomPreviewThreads.inProgress },
  { label: "Blocked (child)", thread: loomPreviewThreads.blocked },
  { label: "Ready (child)", thread: loomPreviewThreads.ready },
  { label: "Needs attention · yielded", thread: loomPreviewThreads.quiescent },
  { label: "Needs attention · approval", thread: loomPreviewThreads.awaitingApproval },
  { label: "Needs attention · brief", thread: loomPreviewThreads.briefNeeded },
  { label: "Needs attention · root", thread: loomPreviewThreads.needsGuidance },
  { label: "Done", thread: loomPreviewThreads.done },
  { label: "Cancelled (greyed)", thread: loomPreviewThreads.cancelled },
  { label: "Root, running now", thread: loomPreviewThreads.root },
  { label: "Root, staged", thread: loomPreviewThreads.held },
  {
    label: "Root, nothing to show",
    thread: { ...loomPreviewThreads.needsGuidance, title: "Paste bug", workstream: undefined },
  },
  {
    label: "Other project",
    thread: loomPreviewThreads.surveying,
    otherProject: {
      environmentId: loomPreviewEnvironmentId,
      workspaceRoot: "/home/dev/loom-slack-bridge",
      title: "loom-slack-bridge",
    },
  },
  { label: "Not found", thread: null },
];

/**
 * loom: mention states (design B, live state dot). Rendered through
 * `ThreadMentionView` because the harness has no shell store; each status comes
 * from `threadMentionStatus` over the dev seed's shells. Hover for the words.
 */
function ThreadMentionStatesFixture() {
  return (
    <TimelineLayoutFrame>
      <div className="chat-markdown w-full min-w-0 text-foreground/80 text-sm leading-relaxed">
        <p>
          I've briefed <PreviewMention thread={loomPreviewThreads.inProgress} /> and{" "}
          <PreviewMention thread={loomPreviewThreads.quiescent} /> is waiting on me;{" "}
          <PreviewMention thread={loomPreviewThreads.done} /> landed, and I cancelled{" "}
          <PreviewMention thread={loomPreviewThreads.cancelled} /> in favour of it.
        </p>
        <ul>
          {MENTION_STATE_ROWS.map(({ label, thread, otherProject }) => (
            <li key={label}>
              {label}: <PreviewMention thread={thread} otherProject={otherProject ?? null} />
            </li>
          ))}
        </ul>
      </div>
      <ChatMarkdown
        text={THREAD_MENTION_MARKDOWN}
        cwd={undefined}
        environmentId={EnvironmentId.make("preview-environment")}
      />
    </TimelineLayoutFrame>
  );
}

function FileChipStatesFixture() {
  return (
    <TimelineLayoutFrame>
      <ChatMarkdown
        text={FILE_CHIP_STATES_MARKDOWN}
        cwd={FILE_CHIP_STATES_CWD}
        environmentId={EnvironmentId.make("preview-environment")}
      />
    </TimelineLayoutFrame>
  );
}

/**
 * loom: the two *loose* path scanners under verification. Both a prose path and
 * an in-fence path become clickable in place only for the file the server
 * confirms is there; the missing twin of each stays inert, and the rendered text
 * is byte-identical either way (select it and copy to check).
 */
const SCANNED_PATH_VERIFIED = `${FILE_CHIP_STATES_CWD}/_findings/verdict.md`;
const SCANNED_PATH_MISSING = `${FILE_CHIP_STATES_CWD}/_findings/deleted.md`;
const SCANNED_PATH_VERIFICATION_MARKDOWN = `Prose: the verdict is at ${SCANNED_PATH_VERIFIED} (clickable) while ${SCANNED_PATH_MISSING} was deleted (inert).

A sentence must read exactly as written: see apps/web/src/ChatView.tsx here.

The same two inside a fenced block. Only the first line is clickable, and the block's text is unchanged:

\`\`\`text
${SCANNED_PATH_VERIFIED}
${SCANNED_PATH_MISSING}
\`\`\`
`;

/**
 * Installed once at module load (this module is DEV-only): installing the stub *resets* the
 * existence store, so doing it per mount would race a mounted subject's path registration.
 */
const PREVIEW_PATH_METADATA: Record<string, FilesystemEntryMetadata | null> = {
  [FILE_CHIP_STATES_PRESENT]: { kind: "file" },
  [FILE_CHIP_STATES_MISSING]: null,
  [SCANNED_PATH_VERIFIED]: { kind: "file" },
  [SCANNED_PATH_MISSING]: null,
  [COLD_READER_DOC]: { kind: "file" },
  ...loomPreviewHandbackPathKinds,
};
__setMetadataFetcherForTests((_environmentId, paths) =>
  Promise.resolve(new Map(paths.map((path) => [path, PREVIEW_PATH_METADATA[path] ?? null]))),
);

function ScannedPathVerificationFixture() {
  return (
    <TimelineLayoutFrame>
      <ChatMarkdown
        text={SCANNED_PATH_VERIFICATION_MARKDOWN}
        cwd={FILE_CHIP_STATES_CWD}
        environmentId={EnvironmentId.make("preview-environment")}
      />
    </TimelineLayoutFrame>
  );
}

function markdownFixture(
  id: string,
  title: string,
  text: string,
  description?: string,
  cwd?: string,
  isStreaming = false,
): PreviewFixture {
  return {
    id,
    title,
    ...(description ? { description } : {}),
    render: () => (
      <TimelineLayoutFrame>
        <ChatMarkdown text={text} cwd={cwd} isStreaming={isStreaming} />
      </TimelineLayoutFrame>
    ),
  };
}

/**
 * Reproduces the user-message bubble wrapper from `UserTimelineRow` in
 * `MessagesTimeline.tsx` (right-aligned, bordered, `max-w-[80%]`) so the
 * wide-table bleed can be exercised in the bordered-bubble context, not just
 * the open assistant prose column.
 */
function userBubbleFixture(
  id: string,
  title: string,
  text: string,
  description?: string,
): PreviewFixture {
  return {
    id,
    title,
    ...(description ? { description } : {}),
    render: () => (
      <TimelineLayoutFrame>
        <div className="group flex flex-col items-end gap-1">
          <div className="chat-user-bubble relative max-w-[80%] rounded-2xl border border-border bg-secondary p-3">
            <ChatMarkdown text={text} cwd={undefined} className="text-foreground" />
          </div>
        </div>
      </TimelineLayoutFrame>
    ),
  };
}

// Pending user-input panel — upstream's composer question wizard, driven by pi's
// `mcp__t3-code__ask_user_question`. One question at a time, Next/Submit on the last, and a
// Dismiss affordance whenever the request declares itself dismissible.

const PENDING_USER_INPUT_SINGLE: ReadonlyArray<UserInputQuestion> = [
  {
    id: "enforcement",
    header: "Enforcement",
    question: "How hard should the rules bind?",
    multiSelect: false,
    options: [
      { label: "Advisory", description: "Guidance the agent may depart from with a reason." },
      { label: "Checked", description: "A lint rule fails the run when the shape is violated." },
      { label: "Blocking", description: "The tool refuses outright." },
    ],
  },
];

const PENDING_USER_INPUT_MULTI: ReadonlyArray<UserInputQuestion> = [
  {
    id: "rollout",
    header: "Rollout",
    question: "Which surfaces adopt it first?",
    multiSelect: true,
    options: [
      { label: "Web", description: "The composer and the chat surfaces." },
      { label: "Mobile", description: "The pending-input card." },
      { label: "Slack bridge", description: "Announcements and structured replies." },
    ],
  },
];

/**
 * The redesign's acceptance shape (a pointer question at a decision document)
 * plus an independent second question: a markdown body whose workspace path is
 * a file chip, the agent's pick badged, and a two-question set strip.
 */
const PENDING_USER_INPUT_WIZARD: ReadonlyArray<UserInputQuestion> = [
  ...PENDING_USER_INPUT_SINGLE,
  {
    id: "owner",
    header: "Owner",
    question: "Who lands it?",
    multiSelect: false,
    options: [
      { label: "Platform", description: "The team that owns the contracts." },
      { label: "Surface", description: "Whoever owns the affected client." },
    ],
  },
  ...PENDING_USER_INPUT_MULTI,
];

/**
 * Wired to real answer state the way `ChatView` wires it, since a frozen `answers={{}}` could
 * never show Next enabling or the next question opening. Dismiss and submit are inert: the
 * harness has no backend.
 */
function PendingUserInputPreview({
  questions,
  dismissible,
  createdAt,
}: {
  readonly questions: ReadonlyArray<UserInputQuestion>;
  readonly dismissible: boolean;
  readonly createdAt: string;
}) {
  const [answers, setAnswers] = useState<Record<string, PendingUserInputDraftAnswer>>({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const progress = derivePendingUserInputProgress(questions, answers, questionIndex);

  return (
    <div className="mx-auto flex h-[85vh] w-full min-w-0 max-w-3xl flex-col justify-end p-6">
      <ComposerPendingUserInputPanel
        cwd={undefined}
        threadRef={{
          environmentId: loomPreviewEnvironmentId,
          threadId: ThreadId.make("preview-question-thread"),
        }}
        pendingUserInputs={[
          {
            requestId: "preview-request" as RuntimeRequestId,
            createdAt,
            questions: questions.map((question) => ({
              ...question,
              multiSelect: question.multiSelect ?? false,
            })),
            responseCapability: "live",
            dismissible,
            blocking: true, // loom: open questions
          },
        ]}
        respondingRequestIds={[]}
        answers={answers}
        questionIndex={questionIndex}
        onToggleOption={(questionId, optionValue) => {
          const question = questions.find((entry) => entry.id === questionId);
          if (!question) return false;
          setAnswers((current) => ({
            ...current,
            [questionId]: togglePendingUserInputOptionSelection(
              question,
              current[questionId],
              optionValue,
            ),
          }));
          return true;
        }}
        onAdvance={() => {
          setQuestionIndex((current) => Math.min(current + 1, questions.length - 1));
        }}
        onDismiss={() => {}}
      />
      {/* Stand-in for the composer, which is the custom-answer field in the app. */}
      <textarea
        aria-label="Composer text"
        placeholder="Composer stand-in: the custom answer"
        className="mt-2 rounded-md border border-border bg-transparent p-2 text-sm"
        value={progress.customAnswer}
        onChange={(event) => {
          const question = progress.activeQuestion;
          if (!question) return;
          const value = event.target.value;
          setAnswers((current) => ({
            ...current,
            [question.id]: setPendingUserInputCustomAnswer(question, current[question.id], value),
          }));
        }}
      />
    </div>
  );
}

function pendingUserInputFixture(
  id: string,
  title: string,
  questions: ReadonlyArray<UserInputQuestion>,
  description: string,
  dismissible = true,
  createdAt = "2026-02-23T00:00:00.000Z",
): PreviewFixture {
  return {
    id,
    title,
    description,
    // Keyed by fixture id: switching fixtures renders the same component type, so
    // without it one fixture's answers would carry into the next.
    render: () => (
      <PendingUserInputPreview
        key={id}
        questions={questions}
        dismissible={dismissible}
        createdAt={createdAt}
      />
    ),
  };
}

/**
 * A: toggle the panel and highlights must track. B: a block comment draws ONE outline ring, not
 * a pill per cell. C: a comment inside the closed `<Details>` collapses to a badge on its
 * summary. D: with `dark` on `<html>`, the floating "Comment" button stays opaque.
 */
const MDX_ANNOTATION_FIXTURE_SOURCE = [
  "# Annotation layer defect fixture",
  "",
  "This paragraph before the card is deliberately long prose so a reviewer can select a multi-line span and comment on it, exercising the text-anchor per-line highlight path. <Sidenote>A margin note: its paragraph declares a container, so highlights must still track a resize.</Sidenote> It needs enough words to wrap across several lines at the capped measure: no PR trains, merge order, benchmark tables, scale considerations, just filler that wraps and wraps.",
  "",
  '<Card heading="S4: the face-rent finding" tone="warning" badge="STAGE">',
  "",
  "The body of the card is prose too, so commenting on the whole card must draw a single outline ring rather than a giant translucent fill plus a loose grid of pills.",
  "",
  '<Details summary="Full production records (closed by default)">',
  "",
  "Hidden evidence prose inside a closed disclosure. Commenting on content in here must collapse to a badge on the summary, not paint phantom pills over the paragraphs that follow the card.",
  "",
  '<Table columns={["Field", "Before", "After"]} rows={[["rent", "100", "120"], ["term", "5y", "7y"], ["area", "200", "260"], ["parking", "no", "yes"]]} />',
  "",
  "</Details>",
  "",
  "</Card>",
  "",
  "This paragraph after the card is exactly where the closed-details phantom rects used to land: a rect covering “: no PR trains, merge order, benchmark tables, scale co” at non-word-aligned offsets. With defect C fixed it stays clean.",
].join("\n");

/**
 * Expected: the top-level diff bleeds past the `max-w-4xl` measure up to the panel budget;
 * prose, the narrow table and the short code block stay at the measure; the diffs nested in
 * `<Columns>` and `<Details>` stay inside their container, scrolling internally.
 */
const MDX_WIDE_BLOCK_FIXTURE_SOURCE = [
  "# Wide-block bleed in a plan document",
  "",
  "This paragraph must keep the readable prose measure no matter how wide the panel gets: the bleed is for artefacts only, and a line of body copy that runs the full width of a large display is exactly what the capped column exists to prevent. <Sidenote>A note makes the root a size container; the bleed below must be unchanged.</Sidenote>",
  "",
  "## Top-level diff (split): must bleed",
  "",
  `<Diff filename="apps/web/src/components/files/mdx-plan/MdxPlanRenderer.tsx" mode="split" before={${JSON.stringify(
    [
      "export function stampBleedingBlocks(root: HTMLElement): void {",
      "  for (const child of Array.from(root.children)) {",
      "    const type = child.getAttribute('data-plan-block-type');",
      "    if (type === 'diff') child.setAttribute('data-bleed', 'hug');",
      "  }",
      "}",
    ].join("\n"),
  )}} after={${JSON.stringify(
    [
      "export function stampBleedingBlocks(root: HTMLElement): void {",
      "  for (const child of Array.from(root.children)) {",
      "    const mode = BLEED_MODE_BY_BLOCK_TYPE[blockTypeOf(child)];",
      "    if (mode) child.setAttribute(PLAN_BLEED_ATTR, mode);",
      "  }",
      "}",
    ].join("\n"),
  )}} />`,
  "",
  "## Narrow table and a short code block",
  "",
  '<Table columns={["Lane", "Releases dependents"]} rows={[["done", "yes"], ["cancelled", "no"]]} />',
  "",
  `<Code language="ts" filename="lane.ts" code={${JSON.stringify('type Lane = "planned" | "ready";')}} />`,
  "",
  "## Prose-heavy artefact: must not stretch to the cap",
  "",
  '<DataModel entities={[{ id: "thread", name: "Thread", fields: [{ name: "id", type: "uuid", pk: true }, { name: "plan_lane", type: "text", note: "planned | ready | in_progress | done | cancelled (only done releases dependents)" }, { name: "attention", type: "text", nullable: true, note: "awaiting_acceptance | needs_guidance; cleared automatically when the thread resumes" }] }]} />',
  "",
  "## Nested: must NOT break out of its container",
  "",
  "<Columns>",
  "",
  "<Column>",
  "",
  `<Diff filename="nested-in-column.ts" mode="split" before={${JSON.stringify(
    "const budget = availableWidth - inset; // a long line that wants far more room than a half-width column can give it",
  )}} after={${JSON.stringify(
    "const budget = Math.min(cap, availableWidth - inset); // a long line that wants far more room than a half-width column can give it",
  )}} />`,
  "",
  "</Column>",
  "",
  "<Column>",
  "",
  "The neighbouring column must keep its half of the row. If the nested diff bled, this text would be pushed out or overlapped.",
  "",
  "</Column>",
  "",
  "</Columns>",
  "",
  '<Details summary="A diff inside a disclosure">',
  "",
  `<Diff filename="nested-in-details.ts" mode="split" before={${JSON.stringify(
    "const gutterLeft = rootRect.right - wrapperRect.left + 6; // badges parked at the prose column edge",
  )}} after={${JSON.stringify(
    "const gutterLeft = contentRight - wrapperRect.left + 6; // badges parked outside the widest bled block",
  )}} />`,
  "",
  "</Details>",
  "",
  "Closing prose, again at the readable measure, so the document's centred axis is easy to eyeball against the bled blocks above.",
].join("\n");

/**
 * Reproduces `FilePreviewPanel`'s `BleedFrame` chain ({@link useTimelineAvailableWidthVar}), since
 * a bare plan would misreport wide-block bleed. The side-panel toggle narrows the container but
 * not the viewport; the narrow toggle must collapse the bleed back to the measure.
 */
function PlanPanelPreview({ source }: { source: string }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  useTimelineAvailableWidthVar(viewport);

  const toggleClass =
    "h-8 shrink-0 self-start rounded-md border border-border bg-background px-3 text-xs font-medium hover:bg-muted";
  return (
    <div className="flex min-h-[600px] gap-3">
      <div className="flex shrink-0 flex-col gap-2">
        <button type="button" onClick={() => setPanelOpen((open) => !open)} className={toggleClass}>
          {panelOpen ? "Close panel" : "Open panel"} (defect A)
        </button>
        <button type="button" onClick={() => setNarrow((value) => !value)} className={toggleClass}>
          {narrow ? "Wide panel" : "Narrow panel"}
        </button>
      </div>
      {panelOpen ? (
        <div className="w-72 shrink-0 rounded-lg border border-dashed border-border bg-muted/20 p-3 text-xs text-muted-foreground">
          Simulated file-explorer panel. Opening/closing it changes the document container width
          while the viewport stays wide. Highlights must track.
        </div>
      ) : null}
      <div
        ref={setViewport}
        className={cn(
          "min-w-0 overflow-x-auto rounded-lg border border-border",
          narrow ? "w-[420px] shrink-0" : "flex-1",
        )}
      >
        <MdxPlanAnnotationLayer
          source={source}
          filePath="plans/preview/plan.mdx"
          composerDraftTarget={DraftId.make("preview-scratch")}
        />
      </div>
    </div>
  );
}

/**
 * Overflows its own `overflow-x-auto` scroller: a phrase selected in a cell anchors to that
 * phrase, not the whole table, and scrolling sideways keeps the highlight on the words,
 * clipped to the scrollport.
 */
const MDX_SCROLLING_TABLE_FIXTURE_SOURCE = [
  "# Intra-cell selection in a horizontally scrolling table",
  "",
  "Select a phrase inside one cell below. It must highlight only that phrase, not outline the whole table. Then scroll the table sideways with its own scrollbar: the highlight must stay on the words and never spill onto the rest of the page.",
  "",
  `<Table columns={["Block type", "Anchoring behaviour", "Round-trip note", "Scroller behaviour"]} rows={${JSON.stringify(
    [
      [
        "table_cell_prose_kept_as_one_long_unbreakable_token_so_the_column_is_forced_wide",
        "anchors_to_the_exact_selected_phrase_via_the_flattened_text_quote_never_the_table",
        "re_resolves_into_the_same_cell_after_a_full_re_render_of_the_whole_document",
        "clipped_to_the_overflow_x_auto_scrollport_so_the_highlight_tracks_when_scrolled",
      ],
      [
        "code_or_diff_or_json_explorer_lines_with_identifiers_repeated_many_times_over",
        "joins_the_text_path_and_context_disambiguation_picks_the_right_occurrence",
        "stable_because_dom_text_order_equals_visual_order_for_code_blocks",
        "same_scrollport_clipping_as_a_wide_tables_own_inner_horizontal_scroller",
      ],
      [
        "diagram_or_mermaid_or_prototype_or_html_opaque_surfaces_you_cannot_quote",
        "stays_a_whole_block_visual_anchor_the_last_resort_fallback_only",
        "resolves_by_block_id_rather_than_by_a_text_quote",
        "no_text_highlight_to_clip_here_at_all",
      ],
    ],
  )}} />`,
  "",
  "Closing prose after the wide table, so you can confirm a scrolled highlight never paints over these words.",
].join("\n");

/**
 * Query threads: the plan's "after" mockup, one pending comment and two query pins. Selecting
 * prose offers Comment and Query; a question succeeds after a beat, and one containing "fail"
 * shows the inline error.
 */
const MDX_QUERY_PINS_SOURCE = [
  "# Plan: SQLite read lane v2",
  "",
  "## 2. One reader lane, not two",
  "",
  "The projection reader moves to the worker thread. Every read that used to block the event loop now crosses one message port, so a 40 ms query no longer stalls a turn.",
  "",
  "The writer stays in-process: a write that crossed the port would lose the transaction it sits in, and the orchestrator commits events, projections and outbox in one.",
  "",
  "Costs: one serialisation per read, measured at 0.3 ms on the seeded database.",
  "",
  '<Callout tone="decision" title="Reads cross the port; writes never do">',
  "  Hover this block: the corner offers Query beside Comment.",
  "</Callout>",
].join("\n");
const QUERY_PINS_TARGET = DraftId.make("preview-query-pins");
const QUERY_PINS_FILE = "plans/preview/query-pins.mdx";
const textAnchor = (textQuote: string) => ({
  anchorKind: "text" as const,
  textQuote,
  sectionId: "2-one-reader-lane-not-two",
  sectionTitle: "2. One reader lane, not two",
});
const QUERY_PINS_BINDING: PlanQueryBinding = {
  label: "Ask the author's fork",
  detail: "Signed by “Read-lane plan”",
  pins: [
    "a write that crossed the port would lose the transaction it sits in",
    "one serialisation per read",
  ].map((quote, index) => ({
    queryThreadId: ThreadId.make("preview-query-thread"),
    askedAt: `2026-10-21T10:0${index}:00.000Z`,
    anchor: textAnchor(quote),
    quotedText: quote,
  })),
  ask: (input) =>
    new Promise((resolve) =>
      setTimeout(
        () =>
          resolve(
            input.question.includes("fail")
              ? "The author's session has no finished run to fork yet."
              : null,
          ),
        700,
      ),
    ),
  openPin: () => {},
};

function PlanQueryPinsPreview() {
  // One pending comment, seeded once into the scratch draft the layer reads.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- seeds the preview's pending comment into the draft store once on mount
  useEffect(() => {
    const quote = "Every read that used to block the event loop now crosses one message port";
    useComposerDraftStore.getState().addReviewComment(QUERY_PINS_TARGET, {
      kind: "mdx-anchor",
      id: "mdx-anchor:preview-query-pins",
      filePath: QUERY_PINS_FILE,
      sectionId: "2-one-reader-lane-not-two",
      sectionTitle: "2. One reader lane, not two",
      rangeLabel: "annotation",
      text: "Say what happens to a read issued mid-commit.",
      anchor: textAnchor(quote),
      quotedText: quote,
    });
  }, []);
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  useTimelineAvailableWidthVar(viewport);
  return (
    <div ref={setViewport} className="min-h-[520px] rounded-lg border border-border">
      <MdxPlanAnnotationLayer
        source={MDX_QUERY_PINS_SOURCE}
        filePath={QUERY_PINS_FILE}
        composerDraftTarget={QUERY_PINS_TARGET}
        query={QUERY_PINS_BINDING}
      />
    </div>
  );
}

const mdxQueryPinsFixture: PreviewFixture = {
  id: "mdx-query-pins",
  title: "Query affordance and pins",
  description:
    "One pending comment (amber 1) and two query pins (hollow ?). Select prose: Comment and Query. Query opens the card in query mode; a question containing 'fail' shows the inline error.",
  render: () => <PlanQueryPinsPreview />,
};

// loom: document links — the line naming who wrote a document and where its comments go.
const AUTHOR_LINE_VIEWER = {
  environmentId: loomPreviewEnvironmentId,
  threadId: ThreadId.make("preview-viewer"),
};
const authorLineResult = (
  overrides: Partial<DocumentQueryAuthorResult> = {},
): DocumentQueryAuthorResult => ({
  authorThreadId: loomPreviewThreads.done.id,
  authorTitle: loomPreviewThreads.done.title,
  authorSource: "signature",
  filePath: "plans/x/intent.mdx",
  authoringSignature: true,
  authorArchived: false,
  sameFile: true,
  laterEditors: [],
  ...overrides,
});
const AUTHOR_LINE_STATES: ReadonlyArray<{
  label: string;
  result: DocumentQueryAuthorResult;
  reviewThere?: boolean;
}> = [
  {
    label: "Written by this thread",
    result: authorLineResult({ authorThreadId: AUTHOR_LINE_VIEWER.threadId }),
  },
  { label: "Another live author, same file", result: authorLineResult(), reviewThere: true },
  { label: "Archived author", result: authorLineResult({ authorArchived: true }) },
  { label: "Author in another worktree", result: authorLineResult({ sameFile: false }) },
  { label: "No signature", result: authorLineResult({ authorSource: "viewing-thread" }) },
  {
    label: "With later editors",
    result: authorLineResult({
      laterEditors: [
        { threadId: loomPreviewThreads.root.id, title: loomPreviewThreads.root.title },
      ],
    }),
    reviewThere: true,
  },
];

const mdxAuthorLineFixture: PreviewFixture = {
  id: "mdx-author-line",
  title: "Document author line",
  description:
    "The line under a document's header, one per lookup state. Chips show their unresolved form here (no backend).",
  render: () => (
    <div className="flex max-w-xl flex-col gap-3">
      {AUTHOR_LINE_STATES.map(({ label, result, reviewThere }) => (
        <div key={label} className="rounded-md border">
          <div className="px-3 pt-2 text-xs font-medium">{label}</div>
          <LoomMdxAuthorLineView
            author={result}
            threadRef={AUTHOR_LINE_VIEWER}
            onReviewThere={reviewThere ? () => {} : null}
          />
        </div>
      ))}
    </div>
  ),
};

const mdxScrollingTableFixture: PreviewFixture = {
  id: "mdx-scrolling-table",
  title: "Wide table (intra-cell selection + scroll)",
  description:
    "Select a phrase in a cell: it highlights that phrase (fill), not the whole table (ring). Scroll the table sideways: the highlight tracks the words and is clipped to the scrollport. Use 'Narrow panel' to force the inner scrollbar.",
  render: () => (
    <PlanPanelPreview key="mdx-scrolling-table" source={MDX_SCROLLING_TABLE_FIXTURE_SOURCE} />
  ),
};

/**
 * The frame is same-origin with scripts off, so selecting text in ONE card pins a comment to
 * that card (tracking in-frame scroll and panel resizes), while hovering the frame still offers
 * the whole-block comment.
 */
const MDX_HTML_BLOCK_CARDS_HTML = [
  "<!doctype html><html><head><style>",
  ":root{--bg:#0a0a0a;--fg:#e5e5e5;--muted:#8a8a8a;--accent:#60a5fa}",
  "body{background:var(--bg);color:var(--fg);font:13px/1.45 system-ui;padding:16px}",
  ".grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}",
  ".opt{border:1px solid #262626;border-radius:10px;padding:12px}",
  ".opt h3{margin:0 0 6px;font-size:13px}.opt p{margin:0;color:var(--muted)}",
  ".row{margin-top:8px;padding:6px 8px;border-radius:6px;background:#171717}",
  ".glyph{color:var(--accent);margin-right:6px}",
  "</style></head><body><div class='grid'>",
  "<section class='opt'><h3>A · Dot on the row</h3><p>A small accent dot after the title marks agent-started threads.</p><div class='row'>Reconcile tenant audit gaps •</div></section>",
  "<section class='opt'><h3>B · Glyph before the title</h3><p>A robot glyph leads the row, so the cue reads before the title does.</p><div class='row'><span class='glyph'>⚙</span>Reconcile tenant audit gaps</div></section>",
  "<section class='opt'><h3>C · Tinted row</h3><p>The whole row takes a faint accent tint instead of a glyph.</p><div class='row' style='background:#0c1a2b'>Reconcile tenant audit gaps</div></section>",
  "<section class='opt'><h3>D · Link that goes nowhere</h3><p>Links are inert: <a href='/api/x'>clicking this</a> must not navigate the frame.</p></section>",
  "</div></body></html>",
].join("");

const MDX_HTML_BLOCK_CARDS_FIXTURE_SOURCE = [
  "# Commenting on one card inside an HtmlBlock",
  "",
  "Select a few words inside card **B** below and click **Comment**: the comment pins to that card's text, not the whole block. Hover anywhere over the frame and the whole-block comment button still appears top-right.",
  "",
  `<HtmlBlock caption="Four treatments of the same inbox row" height={360} html={${JSON.stringify(MDX_HTML_BLOCK_CARDS_HTML)}} />`,
  "",
  "Prose after the block, so a highlight that drifted out of the frame would land on these words.",
].join("\n");

const mdxHtmlBlockCardsFixture: PreviewFixture = {
  id: "mdx-html-block-cards",
  title: "HtmlBlock cards (select inside the frame)",
  description:
    "Select text in one card of the sandboxed HtmlBlock → Comment: the highlight lands on that card's words and survives a reload. Toggle the panel: it tracks. Hover the frame: the whole-block button appears.",
  render: () => (
    <PlanPanelPreview key="mdx-html-block-cards" source={MDX_HTML_BLOCK_CARDS_FIXTURE_SOURCE} />
  ),
};

const mdxAnnotationFixture: PreviewFixture = {
  id: "mdx-annotation-defects",
  title: "Card › closed Details › Table",
  description:
    "All four annotation-rendering defects in one document. A: toggle the panel and watch highlights track (not drift). B: hover the card/table → 'Comment on this block' → one ring, not a fill + per-cell pills. C: comment inside the closed Details → a collapsed badge on the summary, no phantom pills below. D: set the app to dark and hover the floating 'Comment' button → stays opaque.",
  render: () => (
    <PlanPanelPreview key="mdx-annotation-defects" source={MDX_ANNOTATION_FIXTURE_SOURCE} />
  ),
};

/**
 * `<Sidenote>`: a shape-D unit in a top-level card (notes hang beside their lines when the
 * body is wide), a card in `<Columns>` (too narrow, so the note sits under its claim), a
 * tight list item (always a line under) and plain prose with two stacked notes.
 */
const MDX_SIDENOTE_FIXTURE_SOURCE = [
  "# Margin notes beside their claims",
  "",
  "The lede has no note.",
  "",
  "A paragraph without a note keeps the full measure. This one is here so the ragged edge of the noted paragraphs below is easy to compare against an untouched neighbour.",
  "",
  "The floor clause was read as a rule, not a number. <Sidenote>Licence clause 3(c)(i), the review floor.</Sidenote> The gold answer fills both a value and a unit for it, so a rule in words cannot match. <Sidenote>Gold workbook, column `F`; see [the scoring rule](#scoring).</Sidenote> Two notes on one paragraph stack down the margin in order, each level with the line its tag follows.",
  "",
  '<Card eyebrow="3.3 · The review floor" heading="Verdict: marked wrong" tone="success" badges={[{ label: "half the model", tone: "warning" }, { label: "half the ask", tone: "info" }]}>',
  "",
  '<Table density="compact" columns={["Who", "What they say about the floor", "Where"]} rows={[["The licence", "The fee after a review must not be less than the fee before it.", "Clause 3(c)(i)"], ["Gold", "100% of the passing rent. Fills value and unit.", "Gold workbook"], ["The model", "The rule as a sentence. No value, no unit.", "Run answer"]]} />',
  "",
  "**Why it is marked wrong.** An answer passes only if every key gold fills in matches. <Sidenote>Scoring rule: the comparator, §4.1 of this document.</Sidenote> Gold fills value and unit. The model left both empty.",
  "",
  "**If the model had written the number.** It would still have failed, this time on the unit. Nothing the model was shown contains the unit word. <Sidenote>Unit word: gold workbook, column `F`. Absent from the definition and the contract sent to the model.</Sidenote>",
  "",
  "</Card>",
  "",
  "## Inside a card in columns",
  "",
  "<Columns>",
  '  <Card heading="Whose miss" tone="warning">',
  "    Half the miss is the model's: it had the clause and wrote no number. <Sidenote>Run answer, field `floor`.</Sidenote> Half is the ask's, which never named the unit.",
  "  </Card>",
  '  <Card heading="What would fix it" tone="info">',
  "    Naming the unit in the field definition. Nothing else in the contract needs to change for the floor to score.",
  "  </Card>",
  "</Columns>",
  "",
  "## In a tight list",
  "",
  "- The licence sets the floor. <Sidenote>Clause 3(c)(i).</Sidenote> A tight list item has no paragraph to reserve a margin, so the note is always a line under.",
  "- The gold answer fills value and unit.",
  "",
  "## Scoring",
  "",
  "A closing paragraph without a note, back at the full measure.",
].join("\n");

const mdxSidenoteFixture: PreviewFixture = {
  id: "mdx-sidenote",
  title: "Sidenote (margin note)",
  description:
    "Full width: each note hangs in the margin level with the line its tag follows, in the top-level card too; the card in <Columns> and the list item show the note as a small line under the claim. 'Open panel' (at a 1440px window): the top-level notes still hang beside 28rem of prose while the card's drop; 'Narrow panel': every note drops under its sentence and the paragraph takes the full width. The note hangs only in a container wider than 41rem. Select the sentence before a note and Comment: the quote ends at its full stop. Select the note's text: the highlight sits on the note.",
  render: () => <PlanPanelPreview key="mdx-sidenote" source={MDX_SIDENOTE_FIXTURE_SOURCE} />,
};

const MDX_MERMAID_FIXTURE_SOURCE = [
  "# Mermaid block",
  "",
  "A lazily drawn Mermaid diagram with tone classes and a legend. Hover it and use 'Comment on this block' to annotate it.",
  "",
  `<Mermaid source={${JSON.stringify(
    [
      "flowchart LR",
      "  merge[S1 merge]:::tone-neutral --> gate[Gate 1]:::tone-info",
      "  gate --> server[S2a server]:::tone-success",
      "  gate --> web[S2b web]:::tone-success",
      "  gate --> search[S2c search]:::tone-warning",
      "  server & web & search --> integrate[S3 integrate]:::tone-accent",
    ].join("\n"),
  )}} caption="Pull 13 tracks" legend={[{ tone: "success", label: "green" }, { tone: "warning", label: "in flight" }]} />`,
  "",
  "Status lines (an authored `<br/>`), a toned edge, a dotted edge and an edge label:",
  "",
  `<Mermaid source={${JSON.stringify(
    [
      "flowchart TD",
      '  R["researcher<br/>done"]:::tone-success',
      '  W["writer<br/>done · unmerged"]:::tone-warning',
      '  C["coder · ready, blocked on the writer merging first"]:::tone-neutral',
      "  X{{risk gate}}:::tone-risk",
      "  I([info]):::tone-info",
      "  W --> R",
      "  C -->|waits for merge| W",
      "  X -.-> C",
      "  I --> X",
      "  linkStyle 1 stroke:tone-risk,color:tone-risk",
    ].join("\n"),
  )}} legend={[{ tone: "risk", label: "the unwritten edge" }]} />`,
  "",
  "A sequence diagram takes the document theme with no tones:",
  "",
  `<Mermaid source={${JSON.stringify(
    [
      "sequenceDiagram",
      "  participant W as Web",
      "  participant S as Server",
      "  W->>S: dispatch command",
      "  S-->>W: domain event",
    ].join("\n"),
  )}} />`,
].join("\n");

const mdxMermaidFixture: PreviewFixture = {
  id: "mdx-mermaid",
  title: "Mermaid block",
  description: "The MDX plan Mermaid block renders through the lazily loaded `pele` renderer.",
  render: () => <PlanPanelPreview key="mdx-mermaid" source={MDX_MERMAID_FIXTURE_SOURCE} />,
};

const mdxWideBlockFixture: PreviewFixture = {
  id: "mdx-wide-blocks",
  title: "Wide blocks (bleed)",
  description:
    "Non-prose blocks use the width the panel offers. The top-level split diff must bleed past the max-w-4xl measure and become readable; prose and the short code block must keep the measure; the diffs inside <Columns> and <Details> must stay in their container. Comment on a bled diff: its badge must sit in the gutter beside the block, never on top of it. Then hit 'Narrow panel': the bleed must collapse cleanly with no horizontal page scrollbar.",
  render: () => <PlanPanelPreview key="mdx-wide-blocks" source={MDX_WIDE_BLOCK_FIXTURE_SOURCE} />,
};

/** loom: markdown quoted in a document reads rendered, with one switch for every markdown block. */
const MDX_MARKDOWN_AGENT = [
  "## Goal",
  "",
  "When a lease-audit field has no value, the reviewer sees **why**, and **the document location behind it**. No field is marked ACCEPTABLE with nothing to review.",
  "",
  "## Value",
  "",
  "The most-repeated complaint about the audit from Knight Frank (CSM-404). On three buildings, **674 of 5,124 tenant-field verdicts (13.2%) are ACCEPTABLE with nothing to review**.",
  "",
  "## Done when",
  "",
  "- A re-run on 002771, 002336 and 002335 shows no such verdicts",
  "- Every absent or N/A side cites at least one document location",
].join("\n");
const MDX_MARKDOWN_V1 = [
  "## What the reviewer should see",
  "",
  "For every field with no value: *why* it is empty, and the document location behind that.",
  "",
  "## Done when",
  "",
  "A re-run on 002771, 002336 and 002335 shows **no** ACCEPTABLE verdicts with nothing to review.",
].join("\n");
const MDX_MARKDOWN_V2 = [
  "When a lease-audit field has no value, the reviewer gets an ACCEPTABLE verdict with nothing to review. The field can be empty because the lease grants none, or the document was never supplied.",
  "",
  "## What the reviewer should see",
  "",
  "For every field with no value: why it is empty, and the document location behind that. See `apps/web/src/audit.ts`.",
  "",
  "| Field | Reason |",
  "| --- | --- |",
  "| Break date | No break clause |",
  "",
  "```ts",
  'const reason = field.reason ?? "not supplied";',
  "```",
].join("\n");
const MDX_MARKDOWN_FIXTURE_SOURCE = [
  "## Ticket 2 of 3",
  "",
  "Version 1 and Version 2 are the same skill with one difference.",
  "",
  "<Columns>",
  '  <Column label="What the agent wrote">',
  `    <Code language="markdown" code={${JSON.stringify(MDX_MARKDOWN_AGENT)}} />`,
  "  </Column>",
  '  <Column label="Written with the skill">',
  "    <TabsBlock>",
  '      <Tab label="Version 1">',
  `        <Code language="markdown" code={${JSON.stringify(MDX_MARKDOWN_V1)}} />`,
  "      </Tab>",
  '      <Tab label="Version 2">',
  `        <Code language="md" code={${JSON.stringify(MDX_MARKDOWN_V2)}} />`,
  "      </Tab>",
  "    </TabsBlock>",
  "  </Column>",
  "</Columns>",
  "",
  "## The prompt template",
  "",
  "The syntax is the point here, so this block starts as source:",
  "",
  `<Code language="markdown" view="source" code={${JSON.stringify("## Goal\n\n{{goal}}\n\n**Done when:** {{done_when}}")}} />`,
  "",
  "## A fence",
  "",
  "A markdown fence renders too:",
  "",
  "```markdown",
  "### Fenced heading",
  "",
  "Some **bold** text and a [link](https://example.com).",
  "```",
  "",
  "## A long snippet",
  "",
  "It collapses at a blank line:",
  "",
  `<Code language="markdown" maxLines={6} code={${JSON.stringify(Array.from({ length: 6 }, (_, i) => `### Part ${i + 1}\n\nParagraph ${i + 1} with **bold** text.`).join("\n\n"))}} />`,
].join("\n");

const mdxMarkdownFixture: PreviewFixture = {
  id: "mdx-markdown-rendered",
  title: "Markdown blocks (rendered/source)",
  description:
    'Markdown <Code> blocks and ```markdown fences read rendered, headings demoted inside the card and absent from the outline. Flipping Rendered/Source on any block flips every markdown block, including the hidden Version tab; the view="source" template starts as source until the first flip. Wrap shows only in source view.',
  render: () => (
    <PlanPanelPreview key="mdx-markdown-rendered" source={MDX_MARKDOWN_FIXTURE_SOURCE} />
  ),
};

/** loom: a recap's one-card-per-item batch, where only the cards holding a comparison widen. */
const MDX_CARD_COMPARISON = [
  "<Columns>",
  '  <Column label="What the agent wrote">',
  `    <Code language="markdown" code={${JSON.stringify(MDX_MARKDOWN_AGENT)}} />`,
  "  </Column>",
  '  <Column label="Written with the skill">',
  "    <TabsBlock>",
  '      <Tab label="Version 1">',
  `        <Code language="markdown" code={${JSON.stringify(MDX_MARKDOWN_V1)}} />`,
  "      </Tab>",
  '      <Tab label="Version 2">',
  `        <Code language="md" code={${JSON.stringify(MDX_MARKDOWN_V2)}} />`,
  "      </Tab>",
  "    </TabsBlock>",
  "  </Column>",
  "</Columns>",
].join("\n");
const MDX_CARD_BLEED_FIXTURE_SOURCE = [
  "## Tickets",
  "",
  "Each ticket is one card. The ones holding a comparison take the width the panel offers; their heading and intro stay at reading width.",
  "",
  '<Card eyebrow="Ticket 1 of 3" heading="Prose only: this card must look exactly as it did before" meta={["no comparison"]}>',
  "Bug for the AIT backlog, 5 Nov: a citation can open the wrong document when two files in a building share a name. Nothing in this card is wide, so it keeps the reading column like every card before this change.",
  "</Card>",
  "",
  '<Card eyebrow="Ticket 1b" heading="A fact table only: also keeps the reading column">',
  '<Table columns={["Fact", "Detail"]} rows={[["Screen", "A staged root at 1440 by 900 with the right panel closed, the floating card dismissed so the framing matches round one"], ["Remaining option", "Hide or move the floating card while a staged kickoff is on screen"]]} />',
  "</Card>",
  "",
  '<Card eyebrow="Ticket 2 of 3" heading="Lease-audit fields with no value" badges={[{ label: "comparison", tone: "info" }]} meta={["505 words as the agent wrote it", "written with the skill: 530 and 484 words"]}>',
  "The most-repeated complaint about the audit. Version 1 and Version 2 are the same skill with one difference: one is told to add a few plain headings, the other to use none of its own. This intro paragraph must stay at reading width, not run the full width of the widened card.",
  "",
  MDX_CARD_COMPARISON,
  "</Card>",
  "",
  '<Details summary="Ticket 3 of 3: the same comparison inside a Details" open={true}>',
  "The intro inside the Details also stays at reading width while the columns widen.",
  "",
  MDX_CARD_COMPARISON,
  "</Details>",
  "",
  "## A bare comparison",
  "",
  "The same columns at the top level, for reference:",
  "",
  MDX_CARD_COMPARISON,
].join("\n");

const mdxCardBleedFixture: PreviewFixture = {
  id: "mdx-card-bleed",
  title: "Cards holding a comparison (bleed)",
  description:
    "A top-level <Card> or <Details> holding <Columns> takes the whole bleed budget, while its intro stays at the reading measure. The prose-only card and the card holding only a table must keep the reading column. At a narrow panel everything collapses to the measure with no horizontal page scrollbar.",
  render: () => <PlanPanelPreview key="mdx-card-bleed" source={MDX_CARD_BLEED_FIXTURE_SOURCE} />,
};

/**
 * loom: a split `<Diff>` inside a top-level `<TabsBlock>`/`<Card>` widens the
 * container like `<Columns>` does; wrapped, its panes stay equal halves even with
 * a long dotted import path. Mirrors the recap Carl hit.
 */
const MDX_SPLIT_DIFF_BEFORE = [
  '"""One document of a building\'s graph with its content.',
  "",
  "Exlake has no such class. The client composes it from two reads: the document's node in a graph, and the document's",
  "content rows.",
  '"""',
  "",
  "from pydantic import BaseModel",
  "",
  "from exlake_client.models.graphtus_document_content_row import GraphtusDocumentContentRow",
  "from exlake_client.models.graphtus_graph import GraphtusGraphNode",
  "",
  "",
  "def document_tree(document: GraphtusGraphNode, content: list[GraphtusDocumentContentRow]) -> GraphtusDocumentTree:",
  '    """The tree of one document, from its node and content rows read from exlake."""',
].join("\n");
const MDX_SPLIT_DIFF_AFTER = [
  '"""One document of a building\'s graph with its content.',
  "",
  "Exlake has no such class. The client composes it from two reads: the document's node and its content nodes in a graph,",
  "and the document's content rows.",
  '"""',
  "",
  "from pydantic import BaseModel, ValidationError",
  "",
  "from exlake_client.models.graphtus_document_content_row import GraphtusDocumentContentRow",
  "from exlake_client.models.graphtus_external_reference import (",
  "    EXTERNAL_REFERENCE_ATTRIBUTE,",
  "    ExternalReference,",
  ")",
  "from exlake_client.models.graphtus_graph import GraphtusGraphNode, GraphtusNodeAttributeRow",
  "",
  "",
  "def document_tree(document: GraphtusGraphNode, content: list[GraphtusDocumentContentRow],",
  "                  nodes: list[GraphtusGraphNode]) -> GraphtusDocumentTree:",
  '    """The tree of one document, from its node, content rows and the graph\'s nodes read from exlake."""',
].join("\n");
const splitDiff = (mode: "split" | "unified", wrap: boolean) =>
  `<Diff filename="data-pipeline-jobs/libs/clients/exlake/exlake_client/models/graphtus_document_tree.py" language="python" mode="${mode}" wrap={${wrap}} before={${JSON.stringify(MDX_SPLIT_DIFF_BEFORE)}} after={${JSON.stringify(MDX_SPLIT_DIFF_AFTER)}} />`;
const MDX_SPLIT_DIFF_FIXTURE_SOURCE = [
  "# Split diffs in containers",
  "",
  "## 2. The changes",
  "",
  "<TabsBlock>",
  '<Tab label="The read (split, wrapped)">',
  "**The tree gains `externalReferences`, required, in document order.** This intro stays at the reading measure while the split diff below takes the full width.",
  "",
  splitDiff("split", true),
  "</Tab>",
  '<Tab label="Unwrapped">',
  splitDiff("split", false),
  "</Tab>",
  "</TabsBlock>",
  "",
  '<Card eyebrow="Unified" heading="A unified diff keeps the reading column until switched to Split">',
  splitDiff("unified", true),
  "</Card>",
  "",
  "## A bare split diff",
  "",
  splitDiff("split", false),
].join("\n");

const mdxSplitDiffFixture: PreviewFixture = {
  id: "mdx-split-diff-containers",
  title: "Split diff in tabs and cards (bleed)",
  description:
    "A top-level <TabsBlock> or <Card> holding a split <Diff> takes the whole bleed budget, like one holding <Columns>; its intro stays at the measure. Wrapped, the two panes are equal halves and never scroll sideways, even past the long dotted import. The unified card keeps the measure until toggled to Split.",
  render: () => (
    <PlanPanelPreview key="mdx-split-diff-containers" source={MDX_SPLIT_DIFF_FIXTURE_SOURCE} />
  ),
};

/**
 * loom: word-level emphasis in `<Diff>` — one sentence rewritten inside a long
 * prose paragraph, a one-token code change, and a rewritten line sharing too
 * few words to pair (must fall back to whole-line rows).
 */
const MDX_DIFF_WORDS_PARAGRAPH = [
  "The workstream graph is the durable record of who is doing what: every thread carries a plan lane, an optional attention flag, and the edges that say which threads it waits on.",
  "When a child finishes, its report is stored on disk and the parent is woken automatically, so nothing has to poll.",
  "Review gates are the one deliberate cycle in the graph, looping a coder back for rework a bounded number of times before yielding to the orchestrator.",
  "Everything else flows strictly downward as briefs and back upward as reports.",
];
const MDX_DIFF_WORDS_BEFORE = [
  "## Coordination model",
  "",
  MDX_DIFF_WORDS_PARAGRAPH.join(" "),
  "",
  "const MAX_ROUNDS = 2;",
  "Ship it once the reviewer is happy.",
].join("\n");
const MDX_DIFF_WORDS_AFTER = [
  "## Coordination model",
  "",
  MDX_DIFF_WORDS_PARAGRAPH.toSpliced(
    1,
    1,
    "When a child finishes, its report is written to disk and the parent receives a notice in its next turn, so no thread ever has to poll.",
  ).join(" "),
  "",
  "const MAX_ROUNDS = 3;",
  "Merging waits for an explicit human approval under the project's policy.",
].join("\n");
const MDX_DIFF_WORDS_FIXTURE_SOURCE = ["unified", "split"]
  .map(
    (mode) =>
      `## ${mode}\n\n<Diff filename="plan.mdx" mode="${mode}" wrap={true} before={${JSON.stringify(MDX_DIFF_WORDS_BEFORE)}} after={${JSON.stringify(MDX_DIFF_WORDS_AFTER)}} />`,
  )
  .join("\n\n");

const mdxDiffWordsFixture: PreviewFixture = {
  id: "mdx-diff-words",
  title: "Diff word highlighting",
  description:
    "Modified lines in a <Diff> emphasise the changed words: in the long paragraph only the rewritten sentence's edits are highlighted (as a few joined blocks, not confetti), and in the code line only `2`→`3`. The last line is rewritten wholesale and must render as plain whole-line rows. Check both layouts and both themes.",
  render: () => <PlanPanelPreview key="mdx-diff-words" source={MDX_DIFF_WORDS_FIXTURE_SOURCE} />,
};

/**
 * loom: a realistic plan whose bottom Open Questions carry section `refs` — the
 * "peek". Several questions are unanswerable without something defined
 * higher up (the delivery order, the lane vocabulary, the schema table), which is
 * exactly the situation the chips are meant to rescue.
 */
export const MDX_QUESTION_REFS_FIXTURE_SOURCE = [
  "# Lane-aware dependency release",
  "",
  "Threads today release their dependents the moment their agent stops writing. That is wrong for review gates, where a thread is finished only once a human accepts it. This plan introduces an explicit lane per thread and makes release a function of the lane, not of process liveness.",
  "",
  "## Why this change",
  "",
  "Two incidents last month came from the same root cause: a reviewer thread was released while its verdict was still pending, and the orchestrator merged on a stale report. Liveness is not completion, and the graph currently conflates them.",
  "",
  "## The lane vocabulary",
  "",
  "A lane is a plan position, not a runtime state. Only `done` releases dependents; `cancelled` ends the thread without releasing anything.",
  "",
  `<Code language="ts" filename="packages/contracts/src/lane.ts" code={${JSON.stringify(
    [
      'export type Lane = "planned" | "ready" | "in_progress" | "done" | "cancelled";',
      "",
      "/** The only lane that releases dependents. */",
      'export const RELEASES_DEPENDENTS: Lane = "done";',
    ].join("\n"),
  )}} />`,
  "",
  "## Data model changes",
  "",
  "One new column on `thread`, one on `thread_edge`. No backfill of historical rows is planned: closed threads are already terminal.",
  "",
  '<Table columns={["Table", "Column", "Type", "Note"]} rows={[["thread", "plan_lane", "text", "planned | ready | in_progress | done | cancelled"], ["thread", "attention", "text (nullable)", "awaiting_acceptance | needs_guidance; cleared on resume"], ["thread_edge", "released_at", "timestamptz (nullable)", "set when the upstream lane first reaches done"]]} />',
  "",
  "## Delivery order",
  "",
  "Three slices, each shippable on its own. Slice 0 is the only one that touches the wire contract.",
  "",
  "### Slice 0: lane column and writes",
  "",
  "Add the column, write it from the existing transitions, read it nowhere. Purely additive; safe to land mid-week.",
  "",
  "### Slice 1: release keyed on the lane",
  "",
  "Dependents wait until the upstream lane is `done`. This is the behaviour change, and the one a flag would protect.",
  "",
  "### Slice 2: backfill",
  "",
  "Stamp a lane on threads created before slice 0. A one-shot script, run once per environment, idempotent.",
  "",
  "## Rollout and flags",
  "",
  "The house style is to ship small changes straight to main and revert if wrong. A flag here costs a branch in the release path and a second code path in the projector, and it would live for about a week.",
  "",
  "## Risks we accept",
  "",
  "A thread stuck in `in_progress` now blocks its dependents where before they would have run. We accept that: a visible block is better than a silent release on an unfinished thread.",
  "",
  "## Open questions",
  "",
  `<QuestionForm questions={${JSON.stringify([
    {
      id: "flag",
      title: "Should the behaviour change ship behind a flag, or straight to main?",
      subtitle:
        "Only the middle slice changes what users see; the other two are additive and could land either way.",
      mode: "single",
      refs: [
        { label: "Delivery order", anchor: "delivery-order" },
        { label: "Rollout and flags", anchor: "rollout-and-flags" },
      ],
      options: [
        {
          id: "straight",
          label: "Straight to main, revert if it misbehaves",
          detail: "Matches house style; no second code path in the projector.",
          recommended: true,
        },
        { id: "flag", label: "Behind a flag for one release" },
      ],
    },
    {
      id: "backfill",
      title: "Do old threads need a lane stamped on them at all?",
      subtitle: "They are already closed, so nothing downstream is waiting on them.",
      mode: "single",
      refs: [{ label: "Slice 2: backfill", anchor: "slice-2-backfill" }],
      options: [
        { id: "yes", label: "Yes, stamp every historical thread" },
        { id: "no", label: "No, leave the column null for closed threads", recommended: true },
      ],
    },
    {
      id: "nullable",
      title: "Is a nullable column the right way to say 'no attention needed'?",
      subtitle: "The alternative is a 'none' value, which makes every query an equality check.",
      mode: "single",
      refs: [{ label: "Schema", anchor: "data-model-changes" }],
      options: [
        { id: "null", label: "Nullable column", recommended: true },
        { id: "none", label: "Non-null with a 'none' member" },
      ],
    },
    {
      id: "cancelled",
      title: "Should a cancelled thread release the work waiting on it?",
      subtitle:
        "Cancelling usually means the work is not happening, so the dependent may be pointless too.",
      mode: "single",
      refs: [{ label: "Lane vocabulary", anchor: "the-lane-vocabulary" }],
      options: [
        {
          id: "block",
          label: "No, dependents stay blocked and a human decides",
          recommended: true,
        },
        { id: "release", label: "Yes, treat it like done for release purposes" },
      ],
    },
    {
      id: "anything-else",
      title: "Anything about this plan that reads as a bad trade?",
      mode: "freeform",
      placeholder: "Write-in\u2026",
    },
  ])}} />`,
].join("\n");

const mdxQuestionRefsFixture: PreviewFixture = {
  id: "mdx-question-refs",
  title: "Open questions with section refs (peek)",
  description:
    "Scroll to the bottom Open Questions. Each question carries chips naming the plan sections it depends on. Click one to reveal that section without leaving the form. Q1 has two refs (one is a whole delivery order with sub-sections), Q3 points at a section whose body is a <Table>, Q4 at one holding a <Code> block. 'Go to section' scrolls the document and tints the heading. The peek spans the question's own column and grows to fit its content, so a wide block lays out at the form's measure; scrolling inside it must not dismiss it. Select text in the body first to check a highlight still tracks while a peek is open.",
  render: () => (
    <PlanPanelPreview key="mdx-question-refs" source={MDX_QUESTION_REFS_FIXTURE_SOURCE} />
  ),
};

/**
 * loom: `<Glossary>` — three coined terms, each linked in body prose to a
 * hover/tap card. "node" also sits in a heading and a code span, where it must
 * stay plain.
 */
const MDX_GLOSSARY_FIXTURE_SOURCE = [
  "# How the recursion tags a document",
  "",
  "The parser walks the document tree and gives every node exactly one reading unit. A run is one pass of the recursion over the whole tree; when a run cannot place a node, the node is escalated to the parent run.",
  "",
  "## Why a node can be escalated",
  "",
  "A node whose text straddles two units has no single reading unit, so the run hands it up. The flag lives on `node.escalated`, and the next run retries every escalated node first.",
  "",
  "<Glossary>",
  '  <Term name="node">One entry in the document tree: a heading, a paragraph or a list item.</Term>',
  '  <Term name="reading unit">The span of text the recursion tagged as one thing; a node\'s reading unit is the one that contains it.</Term>',
  '  <Term name="run">One pass of the recursion over the whole tree. Runs are numbered from `1`.</Term>',
  "</Glossary>",
].join("\n");

const mdxGlossaryFixture: PreviewFixture = {
  id: "mdx-glossary",
  title: "Glossary terms (hover/tap cards)",
  description:
    "Every 'node', 'nodes', 'reading unit' and 'run' in body prose has a dotted underline: hover one for its definition card, or click/tap to toggle it (clicking must not navigate). The heading and the `node.escalated` code span stay plain. The glossary renders at the foot. Select a phrase across a term and comment: it must anchor and survive a reload.",
  render: () => <PlanPanelPreview key="mdx-glossary" source={MDX_GLOSSARY_FIXTURE_SOURCE} />,
};

/**
 * The usage meter in the sidebar footer's real slot: a 16rem sidebar with the
 * footer's inset, so the axis column is the width the app gives it.
 */
function subscriptionMeterFixture(
  state: (typeof METER_FIXTURE_STATES)[number],
  source: MeterFixtureSource,
): PreviewFixture {
  return {
    id: `subscription-meter-${state.id}-${source}`,
    title: `${state.title}${source === "tokenFiles" ? " (token files, no hub)" : ""}`,
    description:
      "Timeline meter, plans/usage-meter-redesign/plan.mdx. The footer must measure 128 px in every state.",
    render: () => {
      const { view, now } = meterFixtureView(state, source);
      return (
        <div className="flex gap-10 p-6">
          <div className="w-64 border border-border bg-sidebar px-(--sidebar-content-inset) py-1">
            <div data-testid="subscription-meter-footer">
              <SubscriptionMeterView view={view} now={now} />
            </div>
          </div>
          <div className="flex h-fit items-center gap-2 border border-border bg-background p-2">
            <SubscriptionMeterChipView view={view} now={now} />
          </div>
        </div>
      );
    },
  };
}

export const PREVIEW_GROUPS: ReadonlyArray<PreviewGroup> = [
  {
    id: "mdx-annotation",
    title: "MDX plan document",
    fixtures: [
      mdxMarkdownFixture,
      mdxCardBleedFixture,
      mdxSplitDiffFixture,
      mdxGlossaryFixture,
      mdxQuestionRefsFixture,
      mdxWideBlockFixture,
      mdxSidenoteFixture,
      mdxDiffWordsFixture,
      mdxAnnotationFixture,
      mdxScrollingTableFixture,
      mdxHtmlBlockCardsFixture,
      mdxMermaidFixture,
      mdxQueryPinsFixture,
      mdxAuthorLineFixture,
    ],
  },
  {
    id: "pending-user-input",
    title: "Pending user input",
    fixtures: [
      pendingUserInputFixture(
        "pending-user-input-single",
        "Single question, single-select",
        PENDING_USER_INPUT_SINGLE,
        "The ordinary pi question: the composer becomes the answer form. Picking an option enables Submit; nothing is preselected.",
      ),
      pendingUserInputFixture(
        "pending-user-input-multi",
        "Multi-select",
        PENDING_USER_INPUT_MULTI,
        "Options toggle independently and Submit stays disabled until at least one is on.",
      ),
      pendingUserInputFixture(
        "pending-user-input-wizard",
        "Three questions (wizard)",
        PENDING_USER_INPUT_WIZARD,
        "One question at a time with a Next affordance; the last question submits. Answered questions collapse to their summary rather than stacking full height.",
      ),
      pendingUserInputFixture(
        "pending-user-input-not-dismissible",
        "Not dismissible",
        PENDING_USER_INPUT_SINGLE,
        "A request that did not declare itself dismissible: no Dismiss affordance, so the only way out is answering. Pi questions always set `dismissible`, so this is the non-pi shape.",
        false,
      ),
    ],
  },
  {
    id: "chat-markdown",
    title: "ChatMarkdown",
    fixtures: [
      markdownFixture(
        "wide-table",
        "Wide table (bleed)",
        WIDE_TABLE_MARKDOWN,
        "Regression guard for PR #68: table bleeds past max-w-3xl up to the viewport budget.",
      ),
      markdownFixture(
        "file-chip-table",
        "File-chip table (narrow lane)",
        FILE_CHIP_TABLE_MARKDOWN,
        "Both sidebars open: the table must stay inside the lane (or scroll), never crop.",
        "/Users/julius/project",
      ),
      markdownFixture(
        "narrow-table",
        "Narrow table",
        NARROW_TABLE_MARKDOWN,
        "A small table must hug its content, not stretch to the bleed budget.",
      ),
      markdownFixture("code-blocks", "Code blocks", CODE_BLOCK_MARKDOWN),
      markdownFixture(
        "inline-code-file-links",
        "Inline-code file links",
        INLINE_CODE_FILE_LINKS_MARKDOWN,
        "Plain inline-code path references become clickable file chips; non-path code spans and fenced blocks stay plain.",
        "/Users/julius/project",
      ),
      markdownFixture(
        "prose-and-code-path-links",
        "Prose & code-block path links",
        PROSE_AND_CODE_PATH_LINKS_MARKDOWN,
        "Prose and fenced blocks alike read exactly as written: the path substring itself is the clickable span, never a basename chip, and the fence's text is byte-identical (select and copy to check). Non-paths (dates, and/or, urls) stay plain.",
        "/Users/julius/project",
      ),
      markdownFixture(
        "prose-and-code-path-links-streaming",
        "Prose & code path links (streaming)",
        PROSE_AND_CODE_PATH_LINKS_MARKDOWN,
        "While streaming, both scanners are deferred: the SAME content renders as inert text until the message completes, satisfying the 'no per-token rescans' requirement.",
        "/Users/julius/project",
        true,
      ),
      {
        id: "thread-mention",
        title: "Thread mentions (t3-thread://)",
        description:
          "loom: a `[Title](t3-thread://v1/<id>)` mention leads with the thread's live state: a static dot in its board colour (the Workstream legend's dots: blue in progress, grey ring round a dot blocked, amber halo needs attention, solid grey cancelled), a green check when done, nothing for a quiet root, and the favicon only for another project. The tooltip names the state. The ChatMarkdown paragraph below resolves nothing (no backend), so it shows the muted unavailable form. Colon-bearing workstream ids survive; a legacy `thread://` mention is plain text.",
        render: () => <ThreadMentionStatesFixture />,
      },
      markdownFixture("long-prose", "Long prose", LONG_PROSE_MARKDOWN),
      markdownFixture("mixed-document", "Mixed document", MIXED_DOCUMENT_MARKDOWN),
      markdownFixture(
        "list-nested-code-block-empty",
        "List-nested code block bodies",
        LIST_NESTED_CODE_BLOCK_MARKDOWN,
        "Regression guard: list-nested fences (B, C, D) used to render chrome with an empty body while A (top level) and E (blockquote) were fine. All five must show their body text.",
      ),
      markdownFixture(
        "list-nested-code-blocks",
        "List-nested code blocks (real corpus)",
        CONSULT_REPORT_CODE_BLOCKS_MARKDOWN,
        "Ground truth: the verbatim reviewer message from the reported session. Nine fences (text/python/bash/json), every one indented inside an ordered-list item: all nine must show their body text.",
      ),
      {
        id: "scanned-path-verification",
        title: "Prose & in-fence paths: verified vs missing",
        description:
          "loom's loose scanners under verification: a prose path and an in-fence path become clickable IN PLACE (the sentence and the fence read exactly as written) and only once the server confirms the file exists; the missing twin of each stays inert.",
        render: () => <ScannedPathVerificationFixture />,
      },
      {
        id: "file-chip-states",
        title: "File chips: present, missing, non-file link",
        description:
          "loom's verification seam over upstream's chip renderer: an existing path renders upstream's chip unchanged, a path the server reports as gone renders muted with a 'missing (moved or deleted?)' tooltip instead of a dead link, and a plain web link is untouched. The legacy thread:// mention renders as a plain link.",
        render: () => <FileChipStatesFixture />,
      },
      {
        id: "skill-token-chips",
        title: "Skill token chips vs literal code",
        description:
          "Chips must appear in paragraph and list-item prose, and must NOT appear inside inline code, fenced blocks or link labels (where $probe is literal text that is also copied).",
        render: () => (
          <TimelineLayoutFrame>
            <ChatMarkdown
              text={SKILL_TOKEN_MARKDOWN}
              cwd={undefined}
              skills={[
                { name: "probe", displayName: "Probe", path: "/skills/probe" },
                { name: "librarian", displayName: "Librarian", path: "/skills/librarian" },
              ]}
            />
          </TimelineLayoutFrame>
        ),
      },
    ],
  },
  {
    id: "user-message",
    title: "User message bubble",
    fixtures: [
      userBubbleFixture(
        "user-wide-table",
        "Wide table in bubble",
        WIDE_TABLE_MARKDOWN,
        "A wide table inside the bordered user bubble should use the surrounding whitespace, not compress or break out of the border.",
      ),
      userBubbleFixture(
        "user-narrow-table",
        "Narrow table in bubble",
        NARROW_TABLE_MARKDOWN,
        "A small table must keep the bubble hugging its content, unchanged.",
      ),
      userBubbleFixture(
        "user-long-prose",
        "Long prose in bubble",
        LONG_PROSE_MARKDOWN,
        "Prose-only messages must keep today's readable width and not stretch.",
      ),
      userBubbleFixture(
        "user-mixed-document",
        "Mixed document in bubble",
        MIXED_DOCUMENT_MARKDOWN,
        "Prose stays at the readable measure while the wide table bleeds to use whitespace.",
      ),
    ],
  },
  {
    id: "subscription-meter",
    title: "Subscription meter",
    fixtures: [
      ...METER_FIXTURE_STATES.map((state) => subscriptionMeterFixture(state, "hub")),
      subscriptionMeterFixture(METER_FIXTURE_STATES[1]!, "tokenFiles"),
    ],
  },
  ...LOOM_PREVIEW_GROUPS, // loom: 3d-3 control cards, timeline rows, goal panel
  WORKSTREAM_PREVIEW_GROUP,
];

export const PREVIEW_FIXTURES: ReadonlyArray<PreviewFixture> = PREVIEW_GROUPS.flatMap(
  (group) => group.fixtures,
);
