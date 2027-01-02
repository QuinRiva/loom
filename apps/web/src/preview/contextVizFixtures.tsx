/**
 * loom: the context-viz experiment's preview group (plans/context-viz-experiment §10), rendered
 * from `report.fixture.json`: P1's reader over a real 58-turn orchestrator session, labels scrubbed.
 * P3 to P5 append their fixtures to `CONTEXT_VIZ_PREVIEW_GROUP.fixtures`.
 */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { ThreadId, type EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { LoomContextReport } from "@t3tools/contracts/contextUsage.loom";
import * as Schema from "effect/Schema";
import { type ReactNode, useState } from "react";

import { ContextPanelView, type ContextPanelViewProps } from "../loom/context-viz/ContextPanel";
import type { ContextUsageEntry } from "../loom/context-viz/contextUsageStore";
import { ContextVizSettingsRows } from "../loom/context-viz/ContextVizSettingsRows";
import { GROWTH_PREVIEW_FIXTURES } from "../loom/context-viz/growth/growth.preview";
import { CompositionView } from "../loom/context-viz/composition/CompositionView";
import reportJson from "../loom/context-viz/preview/report.fixture.json";
import { TIMELINE_PREVIEW_FIXTURES } from "../loom/context-viz/timeline/timeline.preview";
import type { PreviewGroup } from "./fixtures";

const contextVizPreviewReport = Schema.decodeUnknownSync(LoomContextReport)(reportJson);
/** The same session had its AGENTS.md changed before 17 of its calls, each copy a little larger. */
const supersededPreviewReport = ((report: LoomContextReport): LoomContextReport => {
  const original = report.items.find((item) => item.label === "project_context")!;
  const copies = Array.from({ length: 18 }, (_, index) => {
    const call = report.calls[index * 13]!;
    const growth = 1 + index * 0.07;
    return {
      ...original,
      id: index === 0 ? original.id : `copy${index}:project_context`,
      at: call.at,
      tokens: Math.round(original.tokens * growth),
      chars: Math.round(original.chars * growth),
      firstSeenCall: call.index,
      carriedCalls: report.calls.length - call.index,
      ...(index < 17 ? { superseded: true } : {}),
    };
  });
  const added = (at: number) =>
    copies.slice(1).reduce((sum, copy) => sum + (copy.firstSeenCall <= at ? copy.tokens : 0), 0);
  const calls = report.calls.map((call) => ({
    ...call,
    ctx: call.ctx + added(call.index),
    cacheRead: call.cacheRead + added(call.index),
  }));
  const latestCtx = calls.at(-1)!.ctx;
  return {
    ...report,
    calls,
    items: [...report.items.filter((item) => item !== original), ...copies],
    totals: { ...report.totals, latestCtx, peakCtx: latestCtx },
  };
})(contextVizPreviewReport);
const contextVizPreviewThreadRef = scopeThreadRef(
  "preview-env" as EnvironmentId,
  ThreadId.make("preview-context-viz"),
);

const ready: ContextUsageEntry = {
  status: "ready",
  report: contextVizPreviewReport,
  refreshKey: "preview",
};

function PanelFrame({
  short,
  children,
}: {
  readonly short: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div
      className={`flex w-[480px] flex-col rounded-lg border border-border bg-background ${short ? "h-44" : "h-[560px]"}`}
    >
      {children}
    </div>
  );
}

function Panel({ short = false, ...props }: Partial<ContextPanelViewProps> & { short?: boolean }) {
  return (
    <PanelFrame short={short}>
      <ContextPanelView
        threadRef={contextVizPreviewThreadRef}
        entry={ready}
        piThread
        composition
        growth
        turns={58}
        contextWindow={1_000_000}
        onRefresh={() => undefined}
        {...props}
      />
    </PanelFrame>
  );
}

function Composition(props: { initialLens?: "tokens" | "cost"; initialGrouped?: boolean }) {
  return (
    <div className="w-[480px] rounded-lg border border-border bg-background p-4">
      <CompositionView
        key={`${props.initialLens}-${props.initialGrouped}`}
        report={contextVizPreviewReport}
        threadRef={contextVizPreviewThreadRef}
        contextWindow={1_000_000}
        {...props}
      />
    </div>
  );
}

function SettingsRows() {
  const [settings, setSettings] = useState({
    contextWindowMeterEnabled: true,
    contextVizTimeline: true,
    contextVizComposition: true,
    contextVizGrowth: false,
  });
  return (
    <div className="w-[640px] rounded-xl border border-border bg-card">
      <ContextVizSettingsRows
        settings={settings}
        updateSettings={(patch) => setSettings((current) => ({ ...current, ...patch }))}
      />
    </div>
  );
}

export const CONTEXT_VIZ_PREVIEW_GROUP: PreviewGroup = {
  id: "loom-context-viz",
  title: "Context diagnostics",
  fixtures: [
    {
      id: "loom-context-viz-settings",
      title: "Settings rows",
      description:
        "The three per-device switches in Settings → Behavior; Growth is off here so its reset button shows.",
      render: () => <SettingsRows />,
    },
    {
      id: "loom-context-viz-panel",
      title: "Context tab: both panel views on",
      description:
        "Header from the fixture report (242 calls, 685K of 1M) with the Composition | Growth switch over the sub-view stubs P4 and P5 fill.",
      render: () => <Panel />,
    },
    {
      id: "loom-context-viz-panel-states",
      title: "Context tab: empty states",
      description:
        "Loading, no session file, a failed read, a thread not on pi, and both panel switches off.",
      render: () => (
        <div className="flex flex-wrap gap-4">
          <Panel short entry={{ status: "loading", report: null, refreshKey: "preview" }} />
          <Panel short entry={{ status: "none", report: null, refreshKey: "preview" }} />
          <Panel short entry={{ status: "failed", report: null, refreshKey: "preview" }} />
          <Panel short entry={null} piThread={false} />
          <Panel short composition={false} growth={false} />
        </div>
      ),
    },
    {
      id: "loom-context-viz-composition",
      title: "Composition: in window, Group repeats on",
      description:
        "The tab with Growth off: fixed band 52.6K hatched, tool results opened on goal_task_update, the two echo tools grouped in Largest items, the cache callout and the reclaim rows.",
      render: () => (
        <div className="flex w-[480px] flex-col rounded-lg border border-border bg-background">
          <ContextPanelView
            threadRef={contextVizPreviewThreadRef}
            entry={ready}
            piThread
            composition
            growth={false}
            turns={58}
            contextWindow={1_000_000}
            onRefresh={() => undefined}
          />
        </div>
      ),
    },
    {
      id: "loom-context-viz-composition-each",
      title: "Composition: in window, each item",
      description: "Group repeats off: the fifteen largest single items, mostly echo copies.",
      render: () => <Composition initialGrouped={false} />,
    },
    {
      id: "loom-context-viz-composition-cost",
      title: "Composition: cost to keep, Group repeats on",
      description:
        "Every bar and figure as one cache write plus every later read; the scale line names what a cold cache would cost now.",
      render: () => <Composition initialLens="cost" />,
    },
    {
      id: "loom-context-viz-composition-cost-each",
      title: "Composition: cost to keep, each item",
      description: "The cost lens with Group repeats off.",
      render: () => <Composition initialLens="cost" initialGrouped={false} />,
    },
    {
      id: "loom-context-viz-superseded",
      title: "Context tab: superseded copies of a prompt section",
      description:
        "AGENTS.md changed 17 times in a running thread: the older copies have their own card, bar segment and rows, apart from the one in effect.",
      render: () => (
        <div className="flex flex-wrap items-start gap-4">
          {([true, false] as const).map((composition) => (
            <div
              key={String(composition)}
              className="flex w-[480px] flex-col rounded-lg border border-border bg-background"
            >
              <ContextPanelView
                threadRef={contextVizPreviewThreadRef}
                entry={{ status: "ready", report: supersededPreviewReport, refreshKey: "preview" }}
                piThread
                composition={composition}
                growth={!composition}
                turns={58}
                contextWindow={1_000_000}
                onRefresh={() => undefined}
              />
            </div>
          ))}
          <div className="w-[480px] rounded-lg border border-border bg-background p-4">
            <CompositionView
              report={supersededPreviewReport}
              threadRef={contextVizPreviewThreadRef}
              contextWindow={1_000_000}
              initialGrouped={false}
            />
          </div>
        </div>
      ),
    },
    ...GROWTH_PREVIEW_FIXTURES,
    ...TIMELINE_PREVIEW_FIXTURES,
  ],
};
