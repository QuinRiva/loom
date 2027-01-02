/**
 * loom: centre-panel thread tab strip above `ChatView`, with `RightPanelTabs`' interaction
 * vocabulary but dnd-kit sortable, since tab order is the user's working set. The highlight follows
 * the URL-active thread (`activeRouteRef`), not the store's `activeKey`, so the index and draft
 * routes show no tab highlighted.
 */
import {
  DndContext,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToHorizontalAxis, restrictToFirstScrollableAncestor } from "@dnd-kit/modifiers";
import { SortableContext, horizontalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ContextMenuItem } from "@t3tools/contracts/ipc";
import { type MouseEvent as ReactMouseEvent, useEffect, useRef } from "react";

import { resolveThreadStatusPill, type ThreadStatusPill } from "~/components/Sidebar.logic";
import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { ScrollArea } from "~/components/ui/scroll-area";
import { useEnvironments, usePrimaryEnvironmentId } from "~/state/environments";
import { useThreadShell } from "~/state/entities";
import { buildThreadRouteParams } from "~/threadRoutes";
import { cn } from "~/lib/utils";
import { readLocalApi } from "~/localApi";
import { useUiStateStore } from "~/uiStateStore";
import { useMessages } from "gt-react";
import { X } from "lucide-react";

import { selectActiveGroup, useThreadTabsStore } from "./threadTabsStore";
import { useThreadTabActions } from "./useThreadTabsSync";

/** Stable empty-tabs reference so the no-active-group render doesn't churn. */
const EMPTY_TABS: ScopedThreadRef[] = [];

type TabContextMenuAction = "copy-link" | "close" | "close-others" | "close-to-right" | "close-all";

interface TabModel {
  ref: ScopedThreadRef;
  key: string;
  isPreview: boolean;
  isActive: boolean;
  environmentLabel: string | null;
}

/** A thread's status as a dot alone; its tooltip and accessible name say what it means. */
function ThreadStatusDot({ status }: { status: ThreadStatusPill }) {
  const m = useMessages();
  const label = m(status.label);
  return (
    <SharedTooltipTrigger
      render={
        <span
          role="img"
          aria-label={label}
          className={`inline-flex size-3.5 shrink-0 items-center justify-center ${status.colorClass}`}
        />
      }
      label={label}
    >
      <span
        className={`size-[9px] rounded-full ${status.dotClass} ${
          status.pulse ? "motion-safe:animate-status-pulse" : ""
        }`}
      />
    </SharedTooltipTrigger>
  );
}

export function ThreadTabsStrip({ activeRouteRef }: { activeRouteRef: ScopedThreadRef | null }) {
  // The strip renders only the active group — the tabs of the orchestration tree
  // the active thread belongs to (or the last active thread's group on the
  // index/draft routes, where nothing is highlighted).
  const activeGroup = useThreadTabsStore(selectActiveGroup);
  const tabs = activeGroup?.tabs ?? EMPTY_TABS;
  const previewKey = activeGroup?.previewKey ?? null;
  const { environments } = useEnvironments();
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const actions = useThreadTabActions(activeRouteRef);
  const reorderTab = useThreadTabsStore((state) => state.reorderTab);

  const tabListRef = useRef<HTMLDivElement>(null);
  const activeRouteKey = activeRouteRef ? scopedThreadKey(activeRouteRef) : null;

  const environmentLabelById = new Map<EnvironmentId, string>(
    environments.map((environment) => [environment.environmentId, environment.label]),
  );

  const models = tabs.map((ref): TabModel => {
    const key = scopedThreadKey(ref);
    const isRemote = primaryEnvironmentId !== null && ref.environmentId !== primaryEnvironmentId;
    return {
      ref,
      key,
      isPreview: previewKey === key,
      isActive: activeRouteKey === key,
      environmentLabel: isRemote ? (environmentLabelById.get(ref.environmentId) ?? "Remote") : null,
    };
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const activeRef = tabs.find((ref) => scopedThreadKey(ref) === active.id);
    const overIndex = tabs.findIndex((ref) => scopedThreadKey(ref) === over.id);
    if (!activeRef || overIndex < 0) return;
    reorderTab(activeRef, overIndex);
  };

  const handleContextMenu = async (event: ReactMouseEvent, model: TabModel) => {
    event.preventDefault();
    event.stopPropagation();
    const api = readLocalApi();
    if (!api) return;
    const index = tabs.findIndex((ref) => scopedThreadKey(ref) === model.key);
    if (index < 0) return;
    const items: ContextMenuItem<TabContextMenuAction>[] = [
      { id: "copy-link", label: "Copy link" },
      { id: "close", label: "Close" },
      { id: "close-others", label: "Close others", disabled: tabs.length <= 1 },
      { id: "close-to-right", label: "Close to the right", disabled: index >= tabs.length - 1 },
      { id: "close-all", label: "Close all", disabled: tabs.length === 0 },
    ];
    const action = await api.contextMenu.show(items, { x: event.clientX, y: event.clientY });
    switch (action) {
      case "copy-link":
        void navigator.clipboard?.writeText(threadUrl(model.ref));
        break;
      case "close":
        actions.closeTab(model.ref);
        break;
      case "close-others":
        actions.closeOthers(model.ref);
        break;
      case "close-to-right":
        actions.closeToRight(model.ref);
        break;
      case "close-all":
        actions.closeAll();
        break;
      case null:
        break;
    }
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- scrolls the newly active tab into view in the DOM
  useEffect(() => {
    const activeTab = tabListRef.current?.querySelector<HTMLElement>("[data-active-tab='true']");
    activeTab?.scrollIntoView({ block: "nearest", inline: "nearest" });
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- Switching threads scrolls the newly active tab into view.
  }, [activeRouteKey]);

  if (tabs.length === 0) return null;

  return (
    <div
      className="flex h-9 shrink-0 items-center gap-1 border-b border-border bg-background px-2"
      data-thread-tab-strip
    >
      <ScrollArea
        ref={tabListRef}
        hideScrollbars
        scrollFade
        radius="none"
        className="min-w-0 flex-1"
      >
        <div className="flex h-full w-max min-w-full items-center gap-1">
          <DndContext
            sensors={sensors}
            collisionDetection={pointerWithin}
            modifiers={[restrictToHorizontalAxis, restrictToFirstScrollableAncestor]}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={models.map((model) => model.key)}
              strategy={horizontalListSortingStrategy}
            >
              {models.map((model) => (
                <ThreadTab
                  key={model.key}
                  model={model}
                  onActivate={() => actions.activateTab(model.ref)}
                  onClose={() => actions.closeTab(model.ref)}
                  onContextMenu={(event) => void handleContextMenu(event, model)}
                />
              ))}
            </SortableContext>
          </DndContext>
        </div>
      </ScrollArea>
    </div>
  );
}

function threadUrl(ref: ScopedThreadRef): string {
  const params = buildThreadRouteParams(ref);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/${params.environmentId}/${params.threadId}`;
}

function ThreadTab({
  model,
  onActivate,
  onClose,
  onContextMenu,
}: {
  model: TabModel;
  onActivate: () => void;
  onClose: () => void;
  onContextMenu: (event: ReactMouseEvent) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: model.key,
  });
  // Each tab reads only its own shell, so a shell update re-renders one tab, not the strip.
  const shell = useThreadShell(model.ref);
  const lastVisitedAt = useUiStateStore((state) => state.threadLastVisitedAtById[model.key]);
  const title = shell?.title ?? model.ref.threadId;
  const status = shell
    ? resolveThreadStatusPill({
        thread: { ...shell, ...(lastVisitedAt !== undefined ? { lastVisitedAt } : {}) },
      })
    : null;

  const handleMouseDown = (event: ReactMouseEvent) => {
    if (event.button === 1) event.preventDefault();
  };
  const handleAuxClick = (event: ReactMouseEvent) => {
    if (event.button !== 1) return;
    event.preventDefault();
    event.stopPropagation();
    onClose();
  };

  const label = model.environmentLabel ? `${title} · ${model.environmentLabel}` : title;

  return (
    <div
      ref={setNodeRef}
      data-active-tab={model.isActive}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onMouseDown={handleMouseDown}
      onAuxClick={handleAuxClick}
      onContextMenu={onContextMenu}
      className={cn(
        "group flex h-7 min-w-25 max-w-44 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm",
        isDragging && "z-20 opacity-80",
        model.isActive
          ? "bg-accent text-foreground"
          : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
        shell === null && "opacity-50",
      )}
      {...attributes}
      {...listeners}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-1.5"
              onClick={onActivate}
            >
              {status ? <ThreadStatusDot status={status} /> : null}
              <span className={cn("truncate", model.isPreview && "italic")}>{label}</span>
            </button>
          }
        />
        <TooltipPopup>
          {shell === null ? `${label} (thread unavailable on this connection)` : label}
        </TooltipPopup>
      </Tooltip>
      <button
        type="button"
        className="relative flex size-4 shrink-0 items-center justify-center rounded opacity-0 hover:bg-muted focus:opacity-100 group-hover:opacity-100"
        aria-label={`Close ${title}`}
        onClick={(event) => {
          event.stopPropagation();
          onClose();
        }}
      >
        <X className="size-3" />
      </button>
    </div>
  );
}
