/**
 * loom: "Where it went" on the Usage page's Cost tab: spend by workstream, goal or thread from
 * Loom's usage ledger (`loom.topSpend`), grouped on the server. It covers turns Loom drove and the
 * scripts its threads ran; the transcript scan above also counts pi runs outside Loom. The export name and props are what
 * upstream's `UsagePage.tsx` places; `SpendTableView` draws.
 */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, GoalId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LoomTopSpendInput } from "@t3tools/contracts/rpc.loom";
import type { UsageSummaryInput } from "@t3tools/contracts/usage";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { buildThreadRouteParams } from "../threadRoutes";
import {
  type SpendChildQuery,
  type SpendPeriod,
  SpendRows,
  SpendTableView,
} from "./SpendTableView";
import { useSpendTableStore } from "./spendTableStore";
import { type EnvironmentSpendRow, TOP_ROW_COUNT, useSpendLevel } from "./threadSpend";

/** The window's first instant: the hourly window's own, else local midnight of its first day. */
function windowSince(window: UsageSummaryInput): string {
  if (window.sinceTime !== undefined) return window.sinceTime;
  const [year = 0, month = 1, day = 1] = window.sinceDay.split("-").map(Number);
  return new Date(year, month - 1, day).toISOString();
}

function windowLabel(window: UsageSummaryInput): string {
  if (window.sinceTime !== undefined) return "past 24h";
  const days = Math.round((Date.parse(window.untilDay) - Date.parse(window.sinceDay)) / 864e5) + 1;
  return `${days} days`;
}

/** Ten rows, then fifty, then the most the server answers. */
const nextLimit = (limit: number) => (limit < 50 ? 50 : limit < 100 ? 100 : undefined);

function OpenedRows({
  row,
  query,
  depth,
  parentKey,
  period,
}: {
  row: EnvironmentSpendRow;
  query: SpendChildQuery;
  depth: number;
  parentKey: string;
  period: LoomTopSpendInput["period"];
}) {
  const [limit, setLimit] = useState(TOP_ROW_COUNT);
  const level = useSpendLevel(
    {
      period,
      groupBy: query.groupBy,
      ...(query.goalId === undefined ? {} : { goalId: query.goalId as GoalId | null }),
      ...(query.workstreamId === undefined ? {} : { workstreamId: query.workstreamId as ThreadId }),
      limit,
    },
    [row.environmentId],
  );
  const more = nextLimit(limit);
  return (
    <SpendRows
      level={level}
      groupBy={query.groupBy}
      depth={depth}
      parentKey={parentKey}
      goalId={query.groupBy === "workstream" ? query.goalId : undefined}
      onMore={more === undefined ? undefined : () => setLimit(more)}
    />
  );
}

export function TopThreadSpend({
  window,
  selectedEnvironmentIds,
}: {
  readonly window: UsageSummaryInput;
  readonly selectedEnvironmentIds: ReadonlySet<EnvironmentId> | null;
}) {
  const navigate = useNavigate();
  const groupBy = useSpendTableStore((state) => state.groupBy);
  const setGroupBy = useSpendTableStore((state) => state.setGroupBy);
  const [periodChoice, setPeriodChoice] = useState<SpendPeriod>("page");
  const [limit, setLimit] = useState(TOP_ROW_COUNT);
  // A rolling period goes as hours so the server works out its start and the query key holds.
  const period: LoomTopSpendInput["period"] =
    periodChoice === "page" ? { since: windowSince(window) } : { lastHours: 5 };
  const level = useSpendLevel(
    { period, groupBy, limit },
    selectedEnvironmentIds === null ? null : [...selectedEnvironmentIds],
  );
  const more = nextLimit(limit);

  return (
    <SpendTableView
      groupBy={groupBy}
      onGroupBy={(next) => {
        setGroupBy(next);
        setLimit(TOP_ROW_COUNT);
      }}
      period={periodChoice}
      onPeriod={(next) => {
        setPeriodChoice(next);
        setLimit(TOP_ROW_COUNT);
      }}
      pageLabel={windowLabel(window)}
      level={level}
      onMore={more === undefined ? undefined : () => setLimit(more)}
      onOpenThread={(row) =>
        void navigate({
          to: "/$environmentId/$threadId",
          params: buildThreadRouteParams(scopeThreadRef(row.environmentId, row.id as ThreadId)),
        })
      }
      renderOpened={(row, query, depth, key) => (
        <OpenedRows
          key={key}
          row={row}
          query={query}
          depth={depth}
          parentKey={key}
          period={period}
        />
      )}
    />
  );
}
