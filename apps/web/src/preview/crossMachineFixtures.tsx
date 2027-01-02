/**
 * loom: what Carl sees of threads on another machine (plans/cross-environment-threads/plan.mdx §4):
 * the rows under the launching thread (one, four, a forgotten link), the hand-off receipt, the
 * consult card, the notice from another machine and the "Started by" chip of a handed-off root.
 */
import { controlCardModel } from "@t3tools/client-runtime/state/loom/controlCard";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { useState } from "react";

import ChatMarkdown from "../components/ChatMarkdown";
import { ConsultCardView, RemoteConsultTarget } from "../loom/ConsultCardRow";
import { ControlDigestCardView } from "../loom/ControlDigestCard";
import { LoomTimelineRowView } from "../loom/LoomTimelineRowView";
import type { LoomTimelineRow } from "../loom/loomTimelineRows";
import { type RemoteHandoffRowModel, RemoteHandoffRowsView } from "../loom/RemoteHandoffRows";
import { FixedLinkedMachinesContext } from "../loom/remoteThread";
import { ThreadLineageBreadcrumb } from "../loom/ThreadLineageBreadcrumb";
import type { PreviewFixture, PreviewGroup } from "./fixtures";
import { loomPreviewAnchoredThreadId, loomPreviewEnvironmentId } from "./loomFixtures";
import { TimelineLayoutFrame } from "./TimelineLayoutFrame";

const SLOTH = EnvironmentId.make("preview-env-sloth");
const COCKPIT = EnvironmentId.make("preview-env-cockpit");
const LINKED: ReadonlyMap<EnvironmentId, string> = new Map([
  [SLOTH, "sloth"],
  [COCKPIT, "cockpit"],
]);
const FORGOTTEN: ReadonlyMap<EnvironmentId, string> = new Map([[COCKPIT, "cockpit"]]);

const sloth = { environmentId: SLOTH, label: "sloth" };
const row = (key: string, title: string): RemoteHandoffRowModel => ({
  threadId: ThreadId.make(`preview-sloth-thread-${key}`),
  title,
  machine: sloth,
});
const ROWS = [
  row("1", "Check NAS snapshot retention"),
  row("2", "Restore drill on the home server"),
  row("3", "Media library dedupe across both disks"),
  row("4", "Rotate the home server's backup keys"),
];

/** A sidebar host row stand-in, the rows under it, and two unrelated rows below. */
function SidebarPreview({
  rows,
  machines,
}: {
  rows: readonly RemoteHandoffRowModel[];
  machines: ReadonlyMap<EnvironmentId, string>;
}) {
  const [opened, setOpened] = useState<string | null>(null);
  const plain = (title: string) => (
    <li className="flex h-8 items-center gap-2 rounded-md px-2.5 text-sm text-sidebar-foreground">
      <span className="size-2 rounded-full bg-border" />
      {title}
    </li>
  );
  return (
    <div className="m-6 w-72 rounded-lg border border-border bg-sidebar p-2">
      <p className="px-2.5 pb-1 text-xs text-sidebar-muted-foreground">loom</p>
      <ul>
        <li>
          <div className="flex h-8 items-center gap-2 rounded-md px-2.5 text-sm font-medium text-sidebar-foreground">
            <span className="size-2 rounded-full bg-success" />
            Backup audit across machines
          </div>
          <RemoteHandoffRowsView
            rows={rows}
            machines={machines}
            dragging={false}
            onOpen={(opening, intent) => setOpened(`${opening.title} (${intent})`)}
          />
        </li>
        {plain("Fix sidebar flicker")}
        {plain("Lease parser edge cases")}
      </ul>
      <p className="mt-2 px-2.5 text-2xs text-muted-foreground">
        {opened === null ? "Nothing opened yet." : `Opens the read-only view of ${opened}.`}
      </p>
    </div>
  );
}

const receipt = (key: string, destinations: LoomTimelineRow["destinations"]): LoomTimelineRow => ({
  kind: "loom-handoff",
  id: `loom-handoff:${key}`,
  createdAt: "2026-11-30T09:00:00.000Z",
  sourceThreadId: loomPreviewAnchoredThreadId,
  state: "handed-off",
  drafterThreadId: null,
  explanation: null,
  destinations,
});
const RECEIPTS = [
  receipt("remote", [
    { threadId: ROWS[0]!.threadId, title: ROWS[0]!.title, state: null, machine: sloth },
  ]),
];

const QUESTION = "Which snapshots does the NAS keep past 30 days, and where is that configured?";
const ANSWER =
  "Monthly snapshots are kept for a year; the rule is in `/etc/zrepl/zrepl.yml` under `keep_receiver`.";

const NOTICE_TEXT = `Notification from thread «Backup audit across machines» (orchestrator, preview-cockpit-thread; no parent/child relationship to you) on cockpit, sent via mcp__t3-code__linked_notify_thread:

Check the restore drill against last night's snapshot, not the weekly one.

No reply is owed. If this needs no action from you, absorb it and continue your work. If the sender asked for something back, reply with mcp__t3-code__linked_notify_thread (environment: "cockpit", threadId: preview-cockpit-thread); if it is not among your tools, call tool_search with query "linked machine" and limit 4 first. Files it names are on that machine, not this one.`;
const NOTICE = controlCardModel(
  {
    origin: "notify",
    controlPayload: {
      kind: "notice",
      notice: "notify",
      heading: "A message from another thread.",
      items: [
        {
          threadId: ThreadId.make("preview-cockpit-thread"),
          title: "From Backup audit across machines on cockpit",
          environmentId: COCKPIT,
        },
      ],
    },
  },
  NOTICE_TEXT,
);

function Cards({ machines }: { machines: ReadonlyMap<EnvironmentId, string> }) {
  const [expanded, setExpanded] = useState(true);
  return (
    <FixedLinkedMachinesContext value={machines}>
      <TimelineLayoutFrame>
        <p className="mb-2 text-xs text-muted-foreground">
          On cockpit: the launcher's receipt and its consult card.
        </p>
        {RECEIPTS.map((entry) => (
          <LoomTimelineRowView
            key={entry.id}
            row={entry}
            environmentId={loomPreviewEnvironmentId}
          />
        ))}
        <ConsultCardView
          status="answered"
          target={
            // The machine as the agent typed it; the title as the asker's consult record holds it.
            <RemoteConsultTarget
              viaEnvironmentId={loomPreviewEnvironmentId}
              machine="sloth"
              threadId={ROWS[0]!.threadId}
              name={ROWS[0]!.title}
              panelRef={null}
            />
          }
          targetLabel={`${ROWS[0]!.title} on sloth`}
          question={QUESTION}
          startedAt="2026-11-30T09:02:00.000Z"
          completedAt="2026-11-30T09:03:10.000Z"
          live={null}
          expanded={expanded}
          onToggle={() => setExpanded((value) => !value)}
          body={<ChatMarkdown text={ANSWER} cwd={undefined} />}
          renderTranscript={() => null}
          onStop={() => undefined}
          stopping={false}
        />
        <p className="mt-4 mb-2 text-xs text-muted-foreground">
          On sloth: the message from cockpit, and the handed-off root's "Started by" chip.
        </p>
        {NOTICE ? (
          <ControlDigestCardView
            model={NOTICE}
            text={NOTICE_TEXT}
            senderLabels={new Map()}
            cwd={undefined}
            threadRef={null}
            skills={[]}
            onOpenThread={() => undefined}
          />
        ) : null}
        <div className="mt-3">
          <ThreadLineageBreadcrumb
            lineage={[]}
            forkedFrom={null}
            startedBy={{
              start: "agent",
              threadId: ThreadId.make("preview-cockpit-thread"),
              title: "Backup audit across machines",
              machine: "cockpit",
            }}
            onNavigateToThread={() => undefined}
            onOpenStartedBy={() => undefined}
          />
        </div>
      </TimelineLayoutFrame>
    </FixedLinkedMachinesContext>
  );
}

const fixtures: ReadonlyArray<PreviewFixture> = [
  {
    id: "loom-cross-machine-one-row",
    title: "Sidebar: one hand-off to sloth",
    description: "One slim row under the launching thread, its machine in a pill.",
    render: () => <SidebarPreview key="one" rows={ROWS.slice(0, 1)} machines={LINKED} />,
  },
  {
    id: "loom-cross-machine-four-rows",
    title: "Sidebar: four hand-offs to sloth",
    description: 'The newest three, then "+1 more", which shows the rest in place.',
    render: () => <SidebarPreview key="four" rows={ROWS} machines={LINKED} />,
  },
  {
    id: "loom-cross-machine-forgotten",
    title: "Sidebar: the link to sloth forgotten",
    description: "The rows stay, muted; hovering says sloth is no longer linked.",
    render: () => <SidebarPreview key="forgotten" rows={ROWS.slice(0, 2)} machines={FORGOTTEN} />,
  },
  {
    id: "loom-cross-machine-cards",
    title: "Cards: receipt, consult, notice, Started by",
    description: "Every card that names a thread on another machine, with both links live.",
    render: () => <Cards key="linked" machines={LINKED} />,
  },
  {
    id: "loom-cross-machine-cards-forgotten",
    title: "Cards: the link to sloth forgotten",
    description: "The receipt's and consult's chips go muted; hovering says why.",
    render: () => <Cards key="forgotten" machines={FORGOTTEN} />,
  },
];

export const CROSS_MACHINE_PREVIEW_GROUP: PreviewGroup = {
  id: "loom-cross-machine",
  title: "Loom threads on another machine",
  fixtures,
};
