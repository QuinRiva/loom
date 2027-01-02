import {
  buildThreadListItems as buildSharedThreadListItems, // loom: 3d-3, wrapped below
  threadListRowsAreEqual as sharedThreadListRowsAreEqual, // loom: search rows, wrapped below
  type ThreadListStatus as UpstreamThreadListStatus, // loom: 3d-3, widened below
  THREAD_LIST_SETTLED_PAGE_COUNT,
  type ThreadListRowItem as SharedThreadListRowItem,
  type ThreadListVariant,
} from "@t3tools/client-runtime/state/thread-list";
import {
  resolveSnoozePresets,
  type SnoozePreset,
} from "@t3tools/client-runtime/state/thread-settled";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { LoomAttentionReason } from "@t3tools/contracts/orchestrationV2.loom"; // loom: 3d-3
import type { SnoozePresetSetting } from "@t3tools/contracts/settings";
import { mSource, msg, part as gtPart, plural } from "gt-react-native";
import { rowAttentionOf } from "@t3tools/client-runtime/state/loom/rollup"; // loom: 3d-3
// loom: sub-thread rows under their top-level thread
import {
  withThreadSearchSubRows,
  type ThreadSearchSubRow,
} from "@t3tools/client-runtime/state/loom/threadSearch";
import { isThreadWorking } from "@t3tools/client-runtime/state/thread-inbox"; // loom: 3d-3
import {
  threadSearchMatchKey,
  type EnvironmentThreadSearchMatch,
} from "@t3tools/client-runtime/state/thread-search"; // loom: search rows with no shell

import type { MessageResolver } from "../../i18n/messages";
import type { PendingNewTask } from "../../state/use-pending-new-tasks";

export type ThreadListStatus = UpstreamThreadListStatus | LoomAttentionReason; // loom: 3d-3, a Loom flag is a row status

// loom: a thread-search hit on a root with no shell (archived, or older settled); drawn from the match.
export interface ThreadListSearchShelllessListItem {
  readonly type: "list-search-shellless";
  readonly key: string;
  readonly match: EnvironmentThreadSearchMatch;
}

// loom: a sub-thread's search row, or the fold that unfolds the rest, under its top-level thread.
export interface ThreadListSearchSubListItem {
  readonly type: "list-search-sub";
  readonly key: string;
  readonly row: ThreadSearchSubRow;
}

export type ThreadListRowItem =
  | SharedThreadListRowItem<PendingNewTask>
  | ThreadListSearchShelllessListItem // loom
  | ThreadListSearchSubListItem; // loom

// loom: 3d-3, a flagged thread stays in the inbox, off the Working shelf
export const buildThreadListItems: typeof buildSharedThreadListItems = (input) =>
  buildSharedThreadListItems({
    ...input,
    isWorking: (thread) =>
      (input.isWorking ?? isThreadWorking)(thread) && rowAttentionOf(thread) === null,
  });

// loom: roots with no shell the search returned (`shelllessMatches`), after the list's own rows,
// in server order.
export function threadListSearchShelllessItems(
  shellless: ReadonlyArray<EnvironmentThreadSearchMatch>,
  projectKeys: ReadonlySet<string> | null,
): ThreadListSearchShelllessListItem[] {
  return shellless
    .filter(
      (match) =>
        projectKeys === null || projectKeys.has(`${match.environmentId}:${match.projectId}`),
    )
    .map((match) => ({
      type: "list-search-shellless",
      key: `list-search-shellless:${threadSearchMatchKey(match)}`,
      match,
    }));
}

// loom: sub-thread rows directly under their top-level thread's row, wherever the search lists it.
export function threadListWithSearchSubRows(
  items: ReadonlyArray<ThreadListRowItem>,
  subRows: ReadonlyMap<string, ReadonlyArray<ThreadSearchSubRow>>,
): ReadonlyArray<ThreadListRowItem> {
  if (subRows.size === 0) return items;
  return withThreadSearchSubRows(
    items,
    (item) =>
      item.type === "list-thread"
        ? threadSearchMatchKey({
            environmentId: item.item.thread.environmentId,
            threadId: item.item.thread.id,
          })
        : item.type === "list-search-shellless"
          ? threadSearchMatchKey(item.match)
          : null,
    subRows,
  ).map((row) =>
    "root" in row
      ? { type: "list-search-sub" as const, key: `list-search-sub:${row.key}`, row }
      : row,
  );
}

// loom: upstream's comparison, plus the two search rows
export function threadListRowsAreEqual(
  previous: ThreadListRowItem,
  item: ThreadListRowItem,
): boolean {
  switch (item.type) {
    case "list-search-shellless":
      return previous.type === "list-search-shellless" && previous.match === item.match;
    case "list-search-sub":
      return (
        previous.type === "list-search-sub" &&
        previous.key === item.key &&
        (item.row.kind === "fold"
          ? previous.row.kind === "fold" && previous.row.omitted === item.row.omitted
          : previous.row.kind === "subThread" && previous.row.match === item.row.match)
      );
    default:
      return (
        previous.type !== "list-search-shellless" &&
        previous.type !== "list-search-sub" &&
        sharedThreadListRowsAreEqual(previous, item)
      );
  }
}

export function isThreadListRowItem(value: { readonly type: string }): value is ThreadListRowItem {
  return (
    value.type === "list-thread" ||
    value.type === "list-group" ||
    value.type === "list-pending" ||
    value.type === "list-project-folder" ||
    value.type === "list-project-folder-more" ||
    value.type === "list-working-shelf" ||
    value.type === "list-snoozed-shelf" ||
    value.type === "list-settled-shelf" ||
    value.type === "list-search-shellless" || // loom
    value.type === "list-search-sub" // loom
  );
}

export function resolveThreadListSnoozePresetsByEnvironment(
  presetsByEnvironment: ReadonlyMap<EnvironmentId, ReadonlyArray<SnoozePresetSetting> | undefined>,
  now: string,
  resolve: MessageResolver,
  // Keep the memo keyed to the catalog even if its resolver retains its identity.
  _locale: string,
): ReadonlyMap<EnvironmentId, ReadonlyArray<SnoozePreset>> {
  // By content: each machine decodes its own copy of settings that are mostly the same.
  const bySettings = new Map<string, ReadonlyArray<SnoozePreset>>();
  const date = new Date(now);
  return new Map(
    Array.from(presetsByEnvironment, ([environmentId, settings]) => {
      const key = JSON.stringify(settings ?? null);
      let presets = bySettings.get(key);
      if (!presets) {
        presets = resolveSnoozePresets(date, settings ? { presets: settings } : {}, resolve);
        bySettings.set(key, presets);
      }
      return [environmentId, presets];
    }),
  );
}

export function threadListShowMoreAccessibilityLabel(
  hiddenCount: number,
  resolve: MessageResolver = mSource,
): string {
  return resolve(
    msg`${plural(
      { count: Math.min(hiddenCount, THREAD_LIST_SETTLED_PAGE_COUNT) },
      {
        one: gtPart`Show ${{ count: Math.min(hiddenCount, THREAD_LIST_SETTLED_PAGE_COUNT) }} more settled thread`,
        other: gtPart`Show ${{ count: Math.min(hiddenCount, THREAD_LIST_SETTLED_PAGE_COUNT) }} more settled threads`,
      },
    )}`,
  );
}

export function threadListRowAccessibilityLabel(
  input: {
    readonly title: string;
    readonly variant: ThreadListVariant;
    readonly woke: boolean;
    readonly statusLabel: string | undefined;
    readonly timeLabel: string;
    readonly snoozeWakeLabel: string | undefined;
    readonly providerNameLabel: string | null;
    readonly hasQueuedMessages: boolean;
    readonly regeneratingTitle: boolean;
  },
  resolve: MessageResolver = mSource,
): string {
  // Mirrors the row's meta line: a card shows Woke, else its status, else the time.
  const meta =
    input.variant === "slim"
      ? (input.snoozeWakeLabel ?? input.timeLabel)
      : input.woke
        ? resolve(msg({ context: "thread came back from snooze" })`Woke`)
        : (input.statusLabel ?? input.timeLabel);
  // Leaves out empty parts, such as a ready row's time label while its Done is hidden.
  return [
    input.title,
    meta,
    input.providerNameLabel,
    input.hasQueuedMessages ? resolve(msg("messages queued to send")) : null,
    input.regeneratingTitle ? resolve(msg("regenerating title")) : null,
  ]
    .filter(Boolean)
    .join(", ");
}
