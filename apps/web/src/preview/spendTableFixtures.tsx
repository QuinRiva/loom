/**
 * loom: the Usage page's spend table (plans/usage-page-redesign/plan.mdx §4) in the states stage 1
 * cannot reach on real data: script and consult shares, the proxy's lines, a difference below zero
 * and a proxy-log reader that has fallen behind. Rows open in place; the controls are live.
 */
import type {
  LoomSpendGroupBy,
  LoomSpendProxyTotal,
  LoomSpendRow,
} from "@t3tools/contracts/rpc.loom";
import { useState } from "react";

import { type SpendPeriod, SpendRows, SpendTableView } from "../loom/SpendTableView";
import type { EnvironmentSpendRow, SpendLevel } from "../loom/threadSpend";
import type { PreviewGroup } from "./fixtures";
import { loomPreviewEnvironmentId } from "./loomFixtures";

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const row = (fields: Partial<LoomSpendRow> & Pick<LoomSpendRow, "id" | "title" | "costUsd">) =>
  ({
    kind: "workstream",
    role: null,
    threadCount: 1,
    lastActivityAt: ago(90),
    scriptCostUsd: 0,
    consultCostUsd: 0,
    environmentId: loomPreviewEnvironmentId,
    ...fields,
  }) satisfies EnvironmentSpendRow;

const level = (
  rows: ReadonlyArray<EnvironmentSpendRow>,
  rest = { count: 0, costUsd: 0 },
  proxy: LoomSpendProxyTotal | null = null,
): SpendLevel => ({ rows, rest, proxy, isPending: false, failed: false });

const WORKSTREAMS = [
  row({
    id: "ws-restart",
    title: "Lease audit: build the restart and releases",
    costUsd: 502.14,
    threadCount: 38,
    lastActivityAt: ago(60 * 26),
  }),
  row({
    id: "ws-consolidation",
    title: "Lease Audit Work Consolidation",
    costUsd: 457.3,
    threadCount: 26,
    lastActivityAt: ago(60 * 72),
    consultCostUsd: 140.2,
  }),
  row({
    id: "ws-close-out",
    title: "Lease audit: close out 1 Dec and the next update",
    costUsd: 353.02,
    threadCount: 39,
    lastActivityAt: ago(120),
  }),
  row({
    id: "ws-upstream",
    title: "Weekly Upstream Sync",
    costUsd: 270.5,
    threadCount: 35,
    lastActivityAt: ago(60 * 48),
  }),
  row({
    id: "ws-eval",
    title: "Review-reply evals and comment message cleanup",
    costUsd: 381.4,
    kind: "thread",
    role: "coder",
    lastActivityAt: ago(20),
    scriptCostUsd: 370.1,
  }),
];

const CHILDREN: Record<string, SpendLevel> = {
  "ws-consolidation": level(
    [
      row({
        id: "t-prior",
        title: "Prior art: research and threads",
        costUsd: 96.5,
        kind: "thread",
        role: "researcher",
        lastActivityAt: ago(60 * 120),
        consultCostUsd: 93.2,
      }),
      row({
        id: "t-timeline",
        title: "Timeline, 14 to 27 Nov",
        costUsd: 53.1,
        kind: "thread",
        role: "researcher",
        lastActivityAt: ago(60 * 118),
        consultCostUsd: 47,
      }),
      row({
        id: "ws-consolidation",
        title: "Lease Audit Work Consolidation",
        costUsd: 41.8,
        kind: "thread",
        role: null,
        lastActivityAt: ago(60 * 72),
      }),
    ],
    { count: 23, costUsd: 265.9 },
  ),
};

const REST = { count: 61, costUsd: 1604.2 };
const ROWS_TOTAL = [...WORKSTREAMS].reduce((sum, item) => sum + item.costUsd, 0) + REST.costUsd;

function SpendTableFixture({
  top,
  childrenOf = CHILDREN,
}: {
  top: SpendLevel;
  childrenOf?: Record<string, SpendLevel>;
}) {
  const [groupBy, setGroupBy] = useState<LoomSpendGroupBy>("workstream");
  const [period, setPeriod] = useState<SpendPeriod>("page");
  return (
    <div className="max-w-5xl p-6">
      <SpendTableView
        groupBy={groupBy}
        onGroupBy={setGroupBy}
        period={period}
        onPeriod={setPeriod}
        pageLabel="7 days"
        level={top}
        onMore={() => {}}
        onOpenThread={() => {}}
        renderOpened={(opened, query, depth, key) => (
          <SpendRows
            level={childrenOf[opened.id ?? ""] ?? level([])}
            groupBy={query.groupBy}
            depth={depth}
            parentKey={key}
          />
        )}
      />
    </div>
  );
}

const proxy = (fields: Partial<LoomSpendProxyTotal>): LoomSpendProxyTotal => ({
  costUsd: 4484.12,
  threadsCostUsd: ROWS_TOTAL - 3.1,
  untaggedCostUsd: 880.4,
  unpricedCalls: 0,
  behindSince: null,
  ...fields,
});

export const SPEND_TABLE_PREVIEW_GROUP: PreviewGroup = {
  id: "loom-spend-table",
  title: "Usage spend table",
  fixtures: [
    {
      id: "spend-table-stage-1",
      title: "No proxy (stage 1)",
      description: "Workstreams with shares; no proxy log, so no last lines. Open the second row.",
      render: () => <SpendTableFixture top={level(WORKSTREAMS, REST)} />,
    },
    {
      id: "spend-table-proxy",
      title: "Proxy lines",
      description: "'Not tied to a thread', untagged scripts, other providers and unpriced calls.",
      render: () => (
        <SpendTableFixture top={level(WORKSTREAMS, REST, proxy({ unpricedCalls: 4 }))} />
      ),
    },
    {
      id: "spend-table-below-zero",
      title: "Rows ahead of the proxy",
      description: "The rows exceed the proxy's total on a short period: the difference reads $0.",
      render: () => (
        <SpendTableFixture
          top={level(WORKSTREAMS, REST, proxy({ costUsd: ROWS_TOTAL - 12, untaggedCostUsd: 0 }))}
        />
      ),
    },
    {
      id: "spend-table-behind",
      title: "Proxy log behind",
      description: "The reader has not reached the end of the log for over two minutes.",
      render: () => (
        <SpendTableFixture top={level(WORKSTREAMS, REST, proxy({ behindSince: ago(40) }))} />
      ),
    },
    {
      id: "spend-table-loading",
      title: "Loading",
      render: () => <SpendTableFixture top={{ ...level([]), isPending: true }} />,
    },
  ],
};
