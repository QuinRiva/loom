import type { WorkstreamRollup } from "@t3tools/client-runtime/state/loom/rollup";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import { useContext } from "react";

import {
  formatRelativeAge,
  formatStepAge,
  getActivity,
  getRoleLabel,
  getStep,
  isRunning,
  type WorkstreamNode,
} from "@t3tools/client-runtime/state/loom/workstreamNodes";
import { COLUMN_STYLES, nodeAttentionOf } from "../lib/workstreamPresentation";
import { useNowMinute } from "../hooks/useNowMinute";
import { formatCostUsd } from "../loom/costFormat";
import { StatusDot } from "../loom/StatusDot";
import { useThreadSpend } from "../loom/threadSpend";
import { WorkstreamEnvironmentContext } from "../loom/WorkstreamSpendSlot";
import { Badge } from "./ui/badge";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./ui/tooltip";
import { WorkstreamModelPill } from "./WorkstreamModelPill";

/**
 * One chip per descendant that is running (the activity rollup) or flagged (the attention
 * rollup); the two read separately, never fused into one state. Ages tick on the shared
 * minute clock.
 */
export function WorkstreamActiveStrip({
  nodes,
  rollup,
  onOpenThread,
}: {
  readonly nodes: ReadonlyArray<WorkstreamNode>;
  readonly rollup: WorkstreamRollup;
  readonly onOpenThread: (threadId: ThreadId) => void;
}) {
  const now = Date.parse(`${useNowMinute()}:00Z`);
  const inflight = nodes
    .map((node) => ({ node, attention: nodeAttentionOf(node) }))
    .filter(({ node, attention }) => attention || isRunning(node))
    .toSorted(
      (left, right) =>
        Number(right.attention !== null) - Number(left.attention !== null) ||
        right.node.lastActivityAt.localeCompare(left.node.lastActivityAt),
    );
  if (inflight.length === 0) return null;

  return (
    <div className="mb-3">
      <div className="mb-2 flex items-center gap-2 px-0.5 text-sm font-medium text-foreground">
        Active now
        {rollup.activity.running > 0 ? (
          <Badge variant="info">{rollup.activity.running} running</Badge>
        ) : null}
        {rollup.attention.count > 0 ? (
          <Badge variant="warning">{rollup.attention.count} flagged</Badge>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {inflight.map(({ node, attention }) => {
          const color = attention?.color ?? COLUMN_STYLES[node.column].color;
          const step = getStep(node, now);
          const stepAge = step && formatStepAge(step.since, now);
          return (
            <Tooltip key={node.id}>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={() => onOpenThread(node.id)}
                    className="flex min-w-[260px] max-w-full flex-col rounded-lg border border-border bg-card px-2.5 py-2 text-left hover:bg-accent"
                    style={
                      attention
                        ? { borderColor: `color-mix(in srgb, ${color} 45%, transparent)` }
                        : undefined
                    }
                  />
                }
              >
                <span className="flex items-baseline gap-1.5">
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
                    {node.title}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {formatRelativeAge(node.lastActivityAt, now)}
                  </span>
                </span>
                <span className="mt-1 flex gap-1.5 text-xs leading-snug text-muted-foreground">
                  <StatusDot
                    className="mt-1"
                    color={color}
                    shape={attention ? "dot" : COLUMN_STYLES[node.column].shape}
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {attention ? `${attention.label} · ` : ""}
                    {node.preview ? <i>› {node.preview}</i> : getActivity(node)}
                  </span>
                  {step ? (
                    <span className="shrink-0">
                      {step.label}
                      {stepAge ? (
                        <>
                          {" · "}
                          <span
                            className={
                              step.long ? "font-semibold text-warning-foreground" : undefined
                            }
                          >
                            {stepAge}
                          </span>
                        </>
                      ) : null}
                    </span>
                  ) : null}
                </span>
                <span className="mt-1.5 flex items-center gap-1.5 font-mono text-xs whitespace-nowrap text-muted-foreground">
                  <span className="shrink-0">{getRoleLabel(node)}</span>
                  <WorkstreamModelPill selection={node.modelSelection} />
                  <CardStats threadId={node.id} toolCalls={node.toolCalls} />
                </span>
              </TooltipTrigger>
              <TooltipPopup>
                {`Open ${node.title} · ${getRoleLabel(node)}`}
                {step
                  ? ` · ${step.label} since ${new Date(step.since).toLocaleTimeString()}`
                  : null}
              </TooltipPopup>
            </Tooltip>
          );
        })}
      </div>
    </div>
  );
}

/** The card's right-hand figures: lifetime cost and tool-call count, `$4.10 · ⚒ 212`. */
function CardStats({
  threadId,
  toolCalls,
}: {
  readonly threadId: ThreadId;
  readonly toolCalls: number;
}) {
  const cost = formatCostUsd(
    useThreadSpend(useContext(WorkstreamEnvironmentContext), threadId)?.costUsd,
  );
  const text = [cost, toolCalls > 0 ? `⚒ ${toolCalls}` : null].filter(Boolean).join(" · ");
  return text ? <span className="ml-auto shrink-0 tabular-nums">{text}</span> : null;
}
