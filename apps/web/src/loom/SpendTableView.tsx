/**
 * loom: the Usage page's spend table, drawn from props so the preview harness can show every
 * state. `TopThreadSpend` feeds it; an opened row's children come from `renderOpened`, which
 * draws them with `SpendRows`. Sort and open rows are transient (tier 4) and shared by every level.
 */
import type { LoomSpendGroupBy, LoomSpendProxyTotal } from "@t3tools/contracts/rpc.loom";
import { formatUsd } from "@t3tools/shared/usageFormat";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { useMessages } from "gt-react";
import { createContext, type ReactNode, use, useState } from "react";

import { formatRelativeTimeLabel } from "@t3tools/client-runtime/relative-time";
import { Badge } from "../components/ui/badge";
import { Toggle, ToggleGroup } from "../components/ui/toggle-group";
import type { EnvironmentSpendRow, SpendLevel } from "./threadSpend";

export type SpendPeriod = "page" | "lastHours";
type SortKey = "name" | "threads" | "lastActivity" | "cost";
interface Sort {
  readonly key: SortKey;
  readonly descending: boolean;
}

/** What is under an opened row: how it is cut, and the filters that narrow to it. */
export interface SpendChildQuery {
  readonly groupBy: LoomSpendGroupBy;
  readonly goalId?: string | null;
  readonly workstreamId?: string;
}

/** `goalId` is set (null = "No goal") when the row sits under an opened goal. */
function childQuery(row: EnvironmentSpendRow, goalId: string | null | undefined): SpendChildQuery {
  if (row.kind === "goal") return { groupBy: "workstream", goalId: row.id };
  return {
    groupBy: "thread",
    ...(goalId === undefined ? {} : { goalId }),
    workstreamId: row.id ?? "",
  };
}

interface SpendTableContextValue {
  readonly sort: Sort;
  readonly open: ReadonlySet<string>;
  readonly toggle: (key: string) => void;
  readonly onOpenThread: (row: EnvironmentSpendRow) => void;
  readonly renderOpened: (
    row: EnvironmentSpendRow,
    query: SpendChildQuery,
    depth: number,
    key: string,
  ) => ReactNode;
}

const SpendTableContext = createContext<SpendTableContextValue | null>(null);

const SHARE_FLOOR_USD = 1;
const COLUMN_COUNT = 4;

const sortValue: Record<SortKey, (row: EnvironmentSpendRow) => number | string> = {
  name: (row) => (row.title ?? row.id ?? "").toLowerCase(),
  threads: (row) => row.threadCount,
  lastActivity: (row) => Date.parse(row.lastActivityAt),
  cost: (row) => row.costUsd,
};

function sorted(rows: ReadonlyArray<EnvironmentSpendRow>, sort: Sort) {
  const value = sortValue[sort.key];
  return rows.toSorted((left, right) => {
    const a = value(left);
    const b = value(right);
    const order = a < b ? -1 : a > b ? 1 : 0;
    return sort.descending ? -order : order;
  });
}

function restLabel(groupBy: LoomSpendGroupBy, count: number): string {
  if (groupBy === "goal") return `${count} more ${count === 1 ? "goal" : "goals"}`;
  if (groupBy === "thread") return `${count} more ${count === 1 ? "thread" : "threads"}`;
  return `${count} more workstreams and single threads`;
}

function rowName(row: EnvironmentSpendRow): string {
  if (row.kind === "goal") return row.title ?? (row.id === null ? "No goal" : "Untitled goal");
  return row.title ?? row.id ?? "Untitled thread";
}

/** Left padding that puts text under a level's names, past their chevrons; `extra` steps in further. */
const indent = (depth: number, extra = 0) => ({
  paddingInlineStart: `${depth === 0 && extra === 0 ? 0 : depth * 24 + 18 + extra}px`,
});

function ShareLine({ label, costUsd, depth }: { label: string; costUsd: number; depth: number }) {
  if (costUsd < SHARE_FLOOR_USD) return null;
  return (
    <tr className="text-xs text-warning-foreground">
      <td className="pb-1.5" style={indent(depth, 8)}>
        {label}
      </td>
      <td />
      <td />
      <td className="pb-1.5 text-right tabular-nums">{formatUsd(costUsd)}</td>
    </tr>
  );
}

function SpendRow({
  row,
  depth,
  goalId,
  parentKey,
}: {
  row: EnvironmentSpendRow;
  depth: number;
  goalId: string | null | undefined;
  parentKey: string;
}) {
  const context = use(SpendTableContext)!;
  const messages = useMessages();
  const key = `${parentKey}/${row.environmentId}:${row.kind}:${row.id ?? "none"}`;
  const opens = row.kind !== "thread";
  const isOpen = opens && context.open.has(key);
  const Chevron = isOpen ? ChevronDownIcon : ChevronRightIcon;
  return (
    <>
      <tr className="border-t border-border/50 transition-colors hover:bg-muted/50">
        <td className="min-w-0 py-2" style={{ paddingInlineStart: `${depth * 24}px` }}>
          <button
            type="button"
            className={`flex w-full min-w-0 cursor-pointer items-center gap-1 text-left ${
              isOpen ? "font-medium" : ""
            } ${opens ? "" : "hover:underline"}`}
            aria-expanded={opens ? isOpen : undefined}
            onClick={() => (opens ? context.toggle(key) : context.onOpenThread(row))}
          >
            {opens ? (
              <Chevron className="size-3.5 shrink-0 text-muted-foreground" />
            ) : (
              <span className="w-3.5 shrink-0" />
            )}
            <span className="truncate">{rowName(row)}</span>
            {row.kind === "thread" && row.role !== null ? (
              <Badge variant="outline" size="sm">
                {row.role}
              </Badge>
            ) : null}
          </button>
        </td>
        <td className="py-2 text-right text-xs tabular-nums">
          {row.kind === "thread" ? null : row.threadCount}
        </td>
        <td className="py-2 text-right text-xs text-muted-foreground tabular-nums">
          {formatRelativeTimeLabel(row.lastActivityAt, messages)}
        </td>
        <td className={`py-2 text-right tabular-nums ${isOpen ? "font-medium" : ""}`}>
          {formatUsd(row.costUsd)}
        </td>
      </tr>
      <ShareLine label="of which scripts it ran" costUsd={row.scriptCostUsd} depth={depth} />
      <ShareLine
        label="of which consults it asked for"
        costUsd={row.consultCostUsd}
        depth={depth}
      />
      {isOpen ? context.renderOpened(row, childQuery(row, goalId), depth + 1, key) : null}
    </>
  );
}

/**
 * One level's rows, then its remainder line. `goalId` is the opened goal this level sits under
 * (null = "No goal"), passed on to its workstreams' children.
 */
export function SpendRows({
  level,
  groupBy,
  depth,
  parentKey,
  goalId,
  onMore,
}: {
  level: SpendLevel;
  groupBy: LoomSpendGroupBy;
  depth: number;
  parentKey: string;
  goalId?: string | null | undefined;
  onMore?: (() => void) | undefined;
}) {
  const context = use(SpendTableContext)!;
  if (level.rows.length === 0) {
    return (
      <tr>
        <td
          colSpan={COLUMN_COUNT}
          className={`text-muted-foreground ${depth === 0 ? "py-6 text-center" : "py-1.5 text-xs"}`}
          style={depth === 0 ? undefined : indent(depth)}
        >
          {level.failed
            ? "The usage ledger could not be read."
            : level.isPending
              ? "Reading the usage ledger…"
              : "No spend recorded in this period."}
        </td>
      </tr>
    );
  }
  return (
    <>
      {sorted(level.rows, context.sort).map((row) => (
        <SpendRow
          key={`${row.environmentId}:${row.kind}:${row.id ?? "none"}`}
          row={row}
          depth={depth}
          goalId={goalId}
          parentKey={parentKey}
        />
      ))}
      {level.rest.count > 0 ? (
        <tr className="border-t border-border/50 text-muted-foreground">
          <td className="py-2" style={indent(depth)}>
            {onMore ? (
              <button type="button" className="cursor-pointer hover:underline" onClick={onMore}>
                {restLabel(groupBy, level.rest.count)}
              </button>
            ) : (
              restLabel(groupBy, level.rest.count)
            )}
          </td>
          <td />
          <td />
          <td className="py-2 text-right tabular-nums">{formatUsd(level.rest.costUsd)}</td>
        </tr>
      ) : null}
    </>
  );
}

function ProxyLines({ level }: { level: SpendLevel }) {
  const proxy: LoomSpendProxyTotal | null = level.proxy;
  if (proxy === null) return null;
  const rowsCostUsd = level.rows.reduce((sum, row) => sum + row.costUsd, 0) + level.rest.costUsd;
  const otherProvidersUsd = rowsCostUsd - proxy.threadsCostUsd;
  return (
    <>
      <tr className="border-t border-border text-warning-foreground">
        <td className="pt-2 pb-0.5">Not tied to a thread</td>
        <td />
        <td />
        <td className="pt-2 pb-0.5 text-right tabular-nums">
          {proxy.behindSince === null
            ? formatUsd(Math.max(0, proxy.costUsd - proxy.threadsCostUsd))
            : null}
        </td>
      </tr>
      {proxy.behindSince !== null ? (
        <tr className="text-xs text-warning-foreground">
          <td className="pb-2" style={indent(0, 8)}>
            Proxy log read to{" "}
            {new Date(proxy.behindSince).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </td>
        </tr>
      ) : null}
      {proxy.behindSince === null ? (
        <ShareLine label="of which scripts with no tag" costUsd={proxy.untaggedCostUsd} depth={0} />
      ) : null}
      <tr className="border-t-2 border-foreground font-medium">
        <td className="pt-2.5">Through the proxy, all accounts</td>
        <td />
        <td />
        <td className="pt-2.5 text-right tabular-nums">{formatUsd(proxy.costUsd)}</td>
      </tr>
      <tr className="text-xs text-muted-foreground">
        <td colSpan={COLUMN_COUNT} className="pt-0.5">
          Includes scripts and consults, which the estimate at the top of this page leaves out.
          {otherProvidersUsd >= SHARE_FLOOR_USD
            ? ` Plus ${formatUsd(otherProvidersUsd)} on other providers, in the rows above.`
            : null}
          {proxy.unpricedCalls > 0
            ? ` ${proxy.unpricedCalls} ${proxy.unpricedCalls === 1 ? "call" : "calls"} had no price on pi's list.`
            : null}
        </td>
      </tr>
    </>
  );
}

const VIEW_OPTIONS: ReadonlyArray<{ value: LoomSpendGroupBy; label: string }> = [
  { value: "workstream", label: "Workstream" },
  { value: "goal", label: "Goal" },
  { value: "thread", label: "Thread" },
];

const SORT_COLUMNS: ReadonlyArray<{ key: SortKey; className: string }> = [
  { key: "name", className: "text-left" },
  { key: "threads", className: "text-right" },
  { key: "lastActivity", className: "text-right" },
  { key: "cost", className: "text-right" },
];

export function SpendTableView({
  groupBy,
  onGroupBy,
  period,
  onPeriod,
  pageLabel,
  level,
  onMore,
  onOpenThread,
  renderOpened,
}: {
  groupBy: LoomSpendGroupBy;
  onGroupBy: (groupBy: LoomSpendGroupBy) => void;
  period: SpendPeriod;
  onPeriod: (period: SpendPeriod) => void;
  /** The page's own period, e.g. "7 days". */
  pageLabel: string;
  level: SpendLevel;
  onMore?: (() => void) | undefined;
  onOpenThread: SpendTableContextValue["onOpenThread"];
  renderOpened: SpendTableContextValue["renderOpened"];
}) {
  const [sort, setSort] = useState<Sort>({ key: "cost", descending: true });
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (key: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const headings: Record<SortKey, string> = {
    name: VIEW_OPTIONS.find((option) => option.value === groupBy)!.label,
    threads: "Threads",
    lastActivity: "Last activity",
    cost: "Cost",
  };
  return (
    <SpendTableContext value={{ sort, open, toggle, onOpenThread, renderOpened }}>
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="me-auto text-sm font-medium text-foreground">Where it went</h2>
          <ToggleGroup
            aria-label="Group spend by"
            variant="segmented"
            value={[groupBy]}
            onValueChange={(next) => {
              const value = VIEW_OPTIONS.find((option) => option.value === next[0]);
              if (value) onGroupBy(value.value);
            }}
          >
            {VIEW_OPTIONS.map((option) => (
              <Toggle key={option.value} value={option.value}>
                {option.label}
              </Toggle>
            ))}
          </ToggleGroup>
          <ToggleGroup
            aria-label="Spend period"
            variant="segmented"
            value={[period]}
            onValueChange={(next) => {
              if (next[0] === "page" || next[0] === "lastHours") onPeriod(next[0]);
            }}
          >
            <Toggle value="page">Page period: {pageLabel}</Toggle>
            <Toggle value="lastHours">Last 5 hours</Toggle>
          </ToggleGroup>
        </div>
        <table className="w-full table-fixed text-sm">
          <colgroup>
            <col />
            <col className="w-20" />
            <col className="w-28" />
            <col className="w-24" />
          </colgroup>
          <thead>
            <tr className="text-xs text-muted-foreground">
              {SORT_COLUMNS.map((column) => (
                <th
                  key={column.key}
                  className={`py-2 font-normal ${column.className}`}
                  aria-sort={
                    sort.key === column.key
                      ? sort.descending
                        ? "descending"
                        : "ascending"
                      : undefined
                  }
                >
                  <button
                    type="button"
                    className="cursor-pointer hover:text-foreground"
                    onClick={() =>
                      setSort((current) => ({
                        key: column.key,
                        descending:
                          current.key === column.key ? !current.descending : column.key !== "name",
                      }))
                    }
                  >
                    {headings[column.key]}
                    {sort.key === column.key ? (sort.descending ? " ↓" : " ↑") : null}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="text-foreground">
            <SpendRows level={level} groupBy={groupBy} depth={0} parentKey="" onMore={onMore} />
            <ProxyLines level={level} />
          </tbody>
        </table>
      </section>
    </SpendTableContext>
  );
}
