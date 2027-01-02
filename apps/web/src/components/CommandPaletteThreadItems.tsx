import { scopeThreadRef } from "@t3tools/client-runtime/environment"; // loom: find moved to openThreadSearchTarget
import {
  leadFor,
  nextShownOrder,
  type EnvironmentThreadSearchMatch,
  type ShownOrder,
} from "@t3tools/client-runtime/state/thread-search";
import {
  foldSearchQuery,
  isMessageWordMatch,
  PALETTE_MESSAGE_LIMIT,
  pickedQuery,
  rankMessageMatches,
} from "@t3tools/shared/paletteSearch";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment"; // loom
import { useAtomValue } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import * as Atom from "effect/reactivity/Atom";
import { MessageSquareIcon } from "lucide-react";
import { createContext, use, useRef, useState } from "react"; // loom: useRef
import { useGT, useMessages } from "gt-react";

import {
  applyProviderInstanceSettings,
  deriveProviderInstanceEntries,
  type ProviderInstanceEntry,
} from "../providerInstances";
import { readThreadShell, usePaletteThreadShells } from "../state/entities";
import { useEnvironments } from "../state/environments";
import { environmentPresentations } from "../state/presentation";
import { primaryEnvironmentIdAtom } from "../state/primaryEnvironment";
import { useThreadSearch } from "../state/queries";
import { primaryServerProvidersAtom } from "../state/server";
import { threadEnvironment } from "../state/threads";
import { useStableCallback } from "../hooks/useStableCallback";
import { useAtomCommand } from "../state/use-atom-command";
import { buildThreadRouteParams } from "../threadRoutes";
import { formatRelativeTimeLabel } from "@t3tools/client-runtime/relative-time";
import type { SidebarThreadSummary } from "../types";
import {
  buildThreadActionItems,
  type CommandPaletteActionItem, // loom
  ITEM_ICON_CLASS,
} from "./CommandPalette.logic";
import { useEnvironmentLookups, useProjectLookups } from "./CommandPaletteLookups";
import { ThreadCommandSubtitle } from "./ThreadCommandSubtitle";
import {
  ThreadRowLeadingStatus,
  ThreadRowTrailingStatus,
  ThreadSearchPullRequestNumber,
} from "./ThreadStatusIndicators";
import { CacheFuelRing } from "../loom/CacheFuelRing"; // loom: prompt-cache liveness
import { ArchivedBadge } from "../loom/ShelllessSearchResultRow"; // loom: roots with no shell
// loom: search switches, sub-thread rows, and rows that open the thread their excerpt is from
import {
  threadSearchShowsExcerpt,
  threadSearchTarget,
  type ThreadSearchFilters,
} from "@t3tools/client-runtime/state/loom/threadSearch";
import {
  openThreadSearchTarget,
  useShelllessMatches,
  type useThreadSearchSwitches,
} from "../loom/threadSearchSwitches";
import { threadOpens } from "~/state/threadOpens";

type PaletteProviderEntry = Pick<
  ProviderInstanceEntry,
  "driverKind" | "displayName" | "acpRegistryAgentId" | "acpRegistryIconUrl"
>;

function sameProviderEntries(
  left: ReadonlyMap<string, PaletteProviderEntry>,
  right: ReadonlyMap<string, PaletteProviderEntry>,
): boolean {
  if (left.size !== right.size) return false;
  for (const [key, entry] of left) {
    const other = right.get(key);
    if (
      other === undefined ||
      other.driverKind !== entry.driverKind ||
      other.displayName !== entry.displayName ||
      other.acpRegistryAgentId !== entry.acpRegistryAgentId ||
      other.acpRegistryIconUrl !== entry.acpRegistryIconUrl
    ) {
      return false;
    }
  }
  return true;
}

// Only what a thread row shows of its provider, so a status push that leaves those alone
// does not rebuild every row.
const providerEntryByEnvironmentAndInstanceIdAtom = Atom.make((get) => {
  const primaryEnvironmentId = get(primaryEnvironmentIdAtom);
  const providersByEnvironment = get(environmentPresentations.providersByEnvironmentAtom);
  const entries = new Map<string, PaletteProviderEntry>();
  for (const [environmentId, presentation] of get(environmentPresentations.presentationsAtom)) {
    const derived = deriveProviderInstanceEntries(
      providersByEnvironment.get(environmentId) ??
        (environmentId === primaryEnvironmentId ? get(primaryServerProvidersAtom) : []),
    );
    const serverConfig = presentation.serverConfig;
    for (const entry of serverConfig
      ? applyProviderInstanceSettings(derived, serverConfig.settings, null)
      : derived) {
      entries.set(`${environmentId}:${entry.instanceId}`, {
        driverKind: entry.driverKind,
        displayName: entry.displayName,
        acpRegistryAgentId: entry.acpRegistryAgentId,
        acpRegistryIconUrl: entry.acpRegistryIconUrl,
      });
    }
  }
  return entries;
}).pipe(Atom.withEquality(sameProviderEntries), Atom.withLabel("command-palette:provider-entries"));

/**
 * The query thread rows match a pull request number against. A context, so typing re-renders
 * only the number, not every thread row.
 */
export const CommandPaletteThreadQueryContext = createContext("");

function PaletteThreadPullRequestNumber({ thread }: { thread: SidebarThreadSummary }) {
  return (
    <ThreadSearchPullRequestNumber
      thread={thread}
      query={use(CommandPaletteThreadQueryContext)}
      settled={thread.settledOverride === "settled"}
    />
  );
}

function useConnectedThreadSearch(query: string, filters: ThreadSearchFilters /* loom */) {
  const { environments } = useEnvironments();
  const { projectEnvironmentLocationById } = useEnvironmentLookups();
  const environmentIds: ReadonlyArray<EnvironmentId> = environments
    .filter((environment) => environment.connection.phase === "connected")
    .map((environment) => environment.environmentId);
  // The palette matches environment names when there are several; older rows must match the same.
  const environmentLabels =
    environments.length > 1
      ? Object.fromEntries(
          environmentIds.flatMap((environmentId) => {
            const label = projectEnvironmentLocationById.get(environmentId)?.label;
            return label === undefined || label === null ? [] : [[environmentId, label]];
          }),
        )
      : undefined;
  return useThreadSearch(environmentIds, query, {
    ...filters, // loom: switches
    ...(environmentLabels === undefined ? {} : { environmentLabels }),
  });
}

type PaletteActiveThread = {
  readonly environmentId: EnvironmentId;
  readonly id: ThreadId;
};

/**
 * Every visible thread as a palette item. Its own hook, so the rows are cached on the
 * threads alone and keep their identity while the query changes.
 */
function useThreadActionItems(input: {
  readonly activeThread: PaletteActiveThread | null;
  readonly runThread: (thread: SidebarThreadSummary) => Promise<void>;
  readonly projectIds: ThreadSearchFilters["projectIds"] | undefined; // loom: the project chip narrows titles too
}) {
  const { activeThread, runThread, projectIds } = input; // loom: projectIds
  const messages = useMessages();
  const gt = useGT();
  const threads = usePaletteThreadShells();
  const { projectEnvironmentLocationById } = useEnvironmentLookups();
  const providerEntryByEnvironmentAndInstanceId = useAtomValue(
    providerEntryByEnvironmentAndInstanceIdAtom,
  );
  const { projectByKey, projectIconFallbacksByKey } = useProjectLookups();
  return buildThreadActionItems(
    {
      threads:
        projectIds === undefined // loom: project chip
          ? threads
          : threads.filter((thread) => projectIds.includes(thread.projectId)),
      ...(projectEnvironmentLocationById.size > 1
        ? {
            environmentLabelOf: (thread: (typeof threads)[number]) =>
              projectEnvironmentLocationById.get(thread.environmentId)?.label ?? null,
          }
        : {}),
      ...(activeThread ? { activeThread } : {}),
      projectByKey,
      icon: <MessageSquareIcon className={ITEM_ICON_CLASS} />,
      renderLeadingContent: (thread) => (
        <>
          <CacheFuelRing thread={thread} /> {/* loom: prompt-cache fuel ring */}
          <ThreadRowLeadingStatus thread={thread} />
        </>
      ),
      renderTrailingContent: (thread) => (
        <>
          <PaletteThreadPullRequestNumber thread={thread} />
          <ThreadRowTrailingStatus thread={thread} />
        </>
      ),
      renderDescription: (thread, { projectTitle }) => {
        const projectKey = `${thread.environmentId}:${thread.projectId}`;
        const modelInstanceId =
          thread.runtime?.providerInstanceId ?? thread.modelSelection.instanceId;
        const providerEntry =
          providerEntryByEnvironmentAndInstanceId.get(
            `${thread.environmentId}:${modelInstanceId}`,
          ) ?? null;
        return (
          <ThreadCommandSubtitle
            project={projectByKey.get(projectKey) ?? null}
            projectIconFallbacks={projectIconFallbacksByKey.get(projectKey) ?? []}
            projectTitle={projectTitle ?? null}
            environmentLabel={
              projectEnvironmentLocationById.get(thread.environmentId)?.label ??
              gt({ context: "machine location" })`Remote`
            }
            branch={thread.branch}
            worktreePath={thread.worktreePath}
            isCurrent={
              thread.id === activeThread?.id && thread.environmentId === activeThread.environmentId
            }
            driverKind={providerEntry?.driverKind ?? null}
            providerDisplayName={
              thread.runtime?.providerName ?? providerEntry?.displayName ?? modelInstanceId
            }
            acpRegistryAgentId={providerEntry?.acpRegistryAgentId}
            acpRegistryIconUrl={providerEntry?.acpRegistryIconUrl}
          />
        );
      },
      runThread,
    },
    messages,
  );
}

/**
 * Every visible thread as a palette item, plus, for a non-empty
 * `threadSearchQuery`, the threads whose messages match, best first.
 */
export function useCommandPaletteThreadItems(input: {
  readonly activeThread: PaletteActiveThread | null;
  readonly threadSearchQuery: string;
  readonly hasInteractedWithResults?: boolean;
  readonly searchSwitches: ReturnType<typeof useThreadSearchSwitches>; // loom
}) {
  const {
    activeThread,
    threadSearchQuery,
    hasInteractedWithResults = false,
    searchSwitches,
  } = input; // loom: searchSwitches
  const messages = useMessages();
  const gt = useGT(); // loom: rows for roots with no shell
  const { projectByKey } = useProjectLookups(); // loom: rows for roots with no shell
  const navigate = useNavigate();
  const messageSearch = useConnectedThreadSearch(threadSearchQuery, searchSwitches.filters); // loom
  const visitThread = useAtomCommand(threadEnvironment.visit, { reportFailure: false });
  // Ranking is relative to when the palette opened, so rows do not reorder as time passes.
  const [now] = useState(() => Date.now());
  // Rows already shown keep their places when a slower environment answers.
  const [shownOrder, setShownOrder] = useState<ShownOrder | null>(null);
  // loom: the thread a search row opens instead (a report's sub-thread); the pick stays this one's
  const openInstead = useRef<ScopedThreadRef | undefined>(undefined);
  // Reads the query when picked, so the rows need not be rebuilt on every keystroke.
  const runThread = useStableCallback(async (thread: SidebarThreadSummary) => {
    // A pick sends its open with the query, always, so the server records
    // it; the thread view then skips its own open. The open thread is no pick.
    const isOpen =
      activeThread?.environmentId === thread.environmentId && activeThread.id === thread.id;
    if (threadSearchQuery.trim().length > 0 && !threadSearchQuery.startsWith(">") && !isOpen) {
      threadOpens.claim(thread.environmentId, thread.id, Date.now());
    }
    if (
      threadSearchQuery.trim().length > 0 &&
      !threadSearchQuery.startsWith(">") &&
      thread.lastVisitedAt !== undefined &&
      !isOpen
    ) {
      void visitThread({
        environmentId: thread.environmentId,
        input: {
          threadId: thread.id,
          // The palette's rows hold `updatedAt` through streaming ticks.
          visitedAt:
            readThreadShell(scopeThreadRef(thread.environmentId, thread.id))?.updatedAt ??
            thread.updatedAt,
          opened: true,
          searchQuery: pickedQuery(threadSearchQuery),
        },
      });
    }
    await navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(
        openInstead.current ?? scopeThreadRef(thread.environmentId, thread.id), // loom
      ),
    });
  });
  const threadItems = useThreadActionItems({
    activeThread,
    runThread,
    projectIds: searchSwitches.filters.projectIds, // loom: project chip
  });

  // loom: a root with no shell here (archived, or older settled) has its row built from the
  // match; it ranks with the listed threads by title and, failing that, in the messages section.
  const shelllessThreadItems = useShelllessMatches(messageSearch.matches).map(
    (match): CommandPaletteActionItem => {
      const projectTitle = projectByKey.get(`${match.environmentId}:${match.projectId}`)?.title;
      return {
        kind: "action",
        value: `thread:${match.environmentId}:${match.threadId}`,
        searchTerms: [match.title],
        threadSearch: {
          id: match.threadId,
          title: match.title,
          projectTitle: projectTitle ?? null,
          activityAt: Date.parse(match.updatedAt),
        },
        title: match.title || gt`Untitled thread`,
        ...(projectTitle ? { description: projectTitle } : {}),
        timestamp: formatRelativeTimeLabel(match.updatedAt, messages),
        icon: <MessageSquareIcon className={ITEM_ICON_CLASS} />,
        ...(match.archivedAt === null ? {} : { titleTrailingContent: <ArchivedBadge /> }),
        run: async () => {
          await navigate({
            to: "/$environmentId/$threadId",
            params: buildThreadRouteParams(
              openInstead.current ?? scopeThreadRef(match.environmentId, match.threadId),
            ),
          });
        },
      };
    },
  );
  const itemByValue = new Map(
    [...threadItems, ...shelllessThreadItems].map((item) => [item.value, item]), // loom
  );
  const itemForMatch = (match: EnvironmentThreadSearchMatch) =>
    itemByValue.get(`thread:${match.environmentId}:${match.threadId}`);
  const rankedMessageItems = rankMessageMatches(
    messageSearch.matches,
    (match) => itemForMatch(match)?.threadSearch,
    foldSearchQuery(threadSearchQuery),
    now,
    { withoutTitleMatches: true },
  ).flatMap((match) => {
    const item = itemForMatch(match);
    if (!item) return [];
    // loom: a heading over its sub-thread rows keeps its project line and draws no excerpt
    if (!threadSearchShowsExcerpt(match)) return [item];
    // The snippet replaces the project line, so a message row is as tall as a title row.
    const { description: _description, ...rest } = item;
    return [
      {
        ...rest,
        // When the matching message was written, not when the thread last moved.
        ...(match.messageCreatedAt
          ? { timestamp: formatRelativeTimeLabel(match.messageCreatedAt, messages) }
          : {}),
        threadContentMatch: {
          source: match.source,
          snippet: match.snippet,
          query: messageSearch.query,
          quality: match.quality,
          matchedThreadId: match.matchedThreadId, // loom
          matchedThreadTitle: match.matchedThreadTitle, // loom
        },
        // Opens the thread with find on the word at the matched message, so it is in view.
        // loom: or the sub-thread a report or sub-thread excerpt is from, with its report beside it.
        run: async () => {
          await openThreadSearchTarget(
            threadSearchTarget(match),
            messageSearch.query,
            async (to) => {
              openInstead.current = to;
              await item.run().finally(() => {
                openInstead.current = undefined;
              });
            },
          );
        },
      },
    ];
  });

  const messageItemByValue = new Map(rankedMessageItems.map((item) => [item.value, item]));
  const order = nextShownOrder(
    shownOrder,
    messageSearch.key, // loom: a flipped switch starts a fresh order
    rankedMessageItems.map((item) => item.value),
    PALETTE_MESSAGE_LIMIT,
    {
      locked: hasInteractedWithResults || messageSearch.isSettled,
      canLead: (value) => {
        const item = messageItemByValue.get(value);
        // loom: a heading over its sub-thread rows has no match of its own, so it never leads
        if (!item?.threadContentMatch) return false;
        return !item.secondary && isMessageWordMatch(item.threadContentMatch.quality);
      },
    },
  );
  if (order !== shownOrder) setShownOrder(order);
  const threadMessageItems = order.keys
    .slice(0, order.shown)
    .flatMap((value) => messageItemByValue.get(value) ?? []);

  return {
    threadItems: [...threadItems, ...shelllessThreadItems], // loom: + roots with no shell
    threadMessageItems,
    // loom: the order is keyed on the search key (query plus switches); the lead is for the query
    leadingMessageValue: leadFor({ ...order, query: messageSearch.query }, threadSearchQuery),
    now,
    holdSearchOrder: messageSearch.holdOrder,
    isSearchPending: messageSearch.isPending,
    isSearchFailed: messageSearch.failed,
    threadSubRows: searchSwitches.subRows(messageSearch.matches), // loom: sub-thread rows
  };
}
