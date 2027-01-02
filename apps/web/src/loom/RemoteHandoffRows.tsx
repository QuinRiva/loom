/**
 * loom: the slim rows under a sidebar thread for each thread it handed off to another machine
 * (plans/cross-environment-threads/plan.mdx §4), from its `handoffDestinations` that name one.
 * Newest three, then "+N more". A click opens the live read-only view; a row whose link is gone
 * stays, muted. Mounted beside the side-thread rows, so it shares their place in the host `<li>`.
 */
import { useAtomValue } from "@effect/atom-react";
import { parseScopedThreadKey } from "@t3tools/client-runtime/environment";
import {
  sideThreadOpenIntentOf,
  type SideThreadOpenIntent,
} from "@t3tools/client-runtime/side-thread";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { PeerLinkName } from "@t3tools/contracts/peerLink";
import { GitBranchIcon } from "lucide-react";
import * as Atom from "effect/reactivity/Atom";
import { memo, useState, type KeyboardEvent, type PointerEvent } from "react";

import { Badge } from "../components/ui/badge";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../components/ui/tooltip";
import { useSideThreadTrigger } from "../hooks/useSideThreadTrigger";
import { cn, isMacPlatform } from "../lib/utils";
import { loomEnvironmentSnapshotAtom } from "../state/threads";
import { useRemoteThreads } from "./remoteThread";

export interface RemoteHandoffRowModel {
  readonly threadId: ThreadId;
  readonly title: string;
  readonly machine: PeerLinkName;
}

const VISIBLE_ROWS = 3;
const EMPTY_HOSTS: ReadonlyMap<ThreadId, readonly RemoteHandoffRowModel[]> = new Map();
const EMPTY_ROWS: readonly RemoteHandoffRowModel[] = [];

const rowsByHostAtom = Atom.family((environmentId: EnvironmentId) =>
  Atom.make((get) => {
    const threads = get(loomEnvironmentSnapshotAtom(environmentId))?.threads;
    if (!threads) return EMPTY_HOSTS;
    const byHost = new Map<ThreadId, readonly RemoteHandoffRowModel[]>();
    for (const thread of threads) {
      const rows = (thread.workstream?.handoffDestinations ?? [])
        .flatMap((destination) =>
          destination.environment ? [{ ...destination, environment: destination.environment }] : [],
        )
        .toSorted((left, right) => (right.createdAt ?? "").localeCompare(left.createdAt ?? ""))
        .map(({ threadId, title, environment }) => ({
          threadId,
          title: title || "Untitled thread",
          machine: { environmentId: environment.environmentId, label: environment.label },
        }));
      if (rows.length > 0) byHost.set(thread.id, rows);
    }
    return byHost;
  }).pipe(Atom.withLabel(`loom-remote-handoff-hosts:${environmentId}`)),
);

/** The rows under one host row (a scoped thread key); a stable array until its content changes. */
const remoteHandoffRowsAtom = Atom.family((hostThreadKey: string) => {
  const ref = parseScopedThreadKey(hostThreadKey);
  let previous = EMPTY_ROWS;
  let previousKey = "[]";
  return Atom.make((get) => {
    const rows =
      ref === null
        ? EMPTY_ROWS
        : (get(rowsByHostAtom(ref.environmentId)).get(ref.threadId) ?? EMPTY_ROWS);
    const key = JSON.stringify(rows);
    if (key !== previousKey) {
      previousKey = key;
      previous = rows;
    }
    return previous;
  }).pipe(Atom.withLabel(`loom-remote-handoff-rows:${hostThreadKey}`));
});

// The host row's drag and selection sweep start on pointerdown; a press here is only a click.
const stopPointer = (event: PointerEvent) => event.stopPropagation();

export const LoomRemoteHandoffRows = memo(function LoomRemoteHandoffRows({
  hostThreadKey,
  onActivate,
  dragging,
}: {
  hostThreadKey: string;
  onActivate: (threadRef: ScopedThreadRef) => void;
  dragging: boolean;
}) {
  const rows = useAtomValue(remoteHandoffRowsAtom(hostThreadKey));
  const host = parseScopedThreadKey(hostThreadKey);
  if (rows.length === 0 || host === null) return null;
  return <ConnectedRows rows={rows} host={host} onActivate={onActivate} dragging={dragging} />;
});

function ConnectedRows({
  rows,
  host,
  onActivate,
  dragging,
}: {
  rows: readonly RemoteHandoffRowModel[];
  host: ScopedThreadRef;
  onActivate: (threadRef: ScopedThreadRef) => void;
  dragging: boolean;
}) {
  const { machines, open } = useRemoteThreads(host.environmentId);
  return (
    <RemoteHandoffRowsView
      rows={rows}
      machines={machines}
      dragging={dragging}
      onOpen={(row, intent) => {
        const place = open({
          environmentId: row.machine.environmentId,
          threadId: row.threadId,
          title: row.title,
          label: row.machine.label,
          panelRef: host,
          intent,
        });
        // The view opens in the launcher's panel, so show the launcher.
        if (place === "panel") onActivate(host);
      }}
    />
  );
}

/** Context-free (the preview mounts it directly). `machines` null: not known yet, none muted. */
export function RemoteHandoffRowsView({
  rows,
  machines,
  dragging,
  onOpen,
}: {
  rows: readonly RemoteHandoffRowModel[];
  machines: ReadonlyMap<EnvironmentId, string> | null;
  dragging: boolean;
  onOpen: (row: RemoteHandoffRowModel, intent: SideThreadOpenIntent) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const trigger = useSideThreadTrigger();
  const visible = showAll ? rows : rows.slice(0, VISIBLE_ROWS);
  return (
    <ul
      data-thread-selection-safe
      onPointerDown={stopPointer}
      // Opaque while the host is dragged, so the rows do not overprint the rows it passes.
      className={cn("mt-px pl-5", dragging && "rounded-md bg-sidebar")}
    >
      {visible.map((row) => {
        const label = machines?.get(row.machine.environmentId) ?? row.machine.label;
        const gone = machines !== null && !machines.has(row.machine.environmentId);
        const handlers = trigger((intent) => onOpen(row, intent));
        return (
          <Tooltip key={`${row.machine.environmentId}:${row.threadId}`} disabled={!gone}>
            <TooltipTrigger
              render={
                <li
                  role="button"
                  tabIndex={0}
                  data-testid="sidebar-remote-handoff-row"
                  className={cn(
                    "flex h-7 cursor-pointer select-none items-center gap-2 rounded-md px-2.5 text-xs text-sidebar-muted-foreground outline-none hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    gone && "opacity-55",
                  )}
                  {...handlers}
                  onKeyDown={(event: KeyboardEvent) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    onOpen(row, sideThreadOpenIntentOf(event, isMacPlatform(navigator.platform)));
                  }}
                />
              }
            >
              <GitBranchIcon aria-hidden className="size-3.5 shrink-0" />
              <span className="min-w-0 flex-1 truncate">{row.title}</span>
              <Badge variant="outline" size="sm">
                {label}
              </Badge>
            </TooltipTrigger>
            <TooltipPopup side="right">{label} is no longer linked</TooltipPopup>
          </Tooltip>
        );
      })}
      {rows.length > visible.length ? (
        <li>
          <button
            type="button"
            className="flex h-6 w-full cursor-pointer items-center rounded-md px-2.5 pl-8 text-xs text-sidebar-muted-foreground outline-none hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            onClick={() => setShowAll(true)}
          >
            +{rows.length - visible.length} more
          </button>
        </li>
      ) : null}
    </ul>
  );
}
