## Appendix B.10: the phone app (25 files, 38 hunks, 122 `loom:` lines)

Owned by the **S1 packages lane**, after B.9. Read with §7 (the rules) and §8 (the rulings). Gate 1 reads **10** of the 28 rows (the eleven catalogue hunks share one) and **4** of the 7 unmarked edits. Written from a read of both sides of every hunk, then applied by script to a copy of the trial: every resolved file parses, and its imports name files and names that exist. "@line" numbers are lines of the mid-merge trial file. The copies and the script (`resolve_mobile.py`) are in `.artifacts/pull21-measure/resolved/mobiledocs/` (gitignored, in this worktree); diff a lane's result against `tree/` there. **Nothing was type-checked and nobody can run the phone app on this machine**, so "works as before" below rests on reading; the phone checks in the findings file (`.artifacts/pull21-measure/findings/mobiledocs.md`, section 6) are what would show it.

Four things are not mechanical, and each one **compiles when it is got wrong**:

1. **The phone's thread list now comes from a shared file, and Loom's rules stay on the phone's side of it (DL-4710, which replaces DL-4556).** Upstream deleted the phone's own list code (#62970). The code it uses instead, `packages/client-runtime/src/state/threadListLayout.ts`, is not new: last week it was already the second phone app's copy, with no Loom line in it. Loom adds nothing there. `threadList.ts` wraps two shared functions, and the row puts the flag in front of upstream's status, as Loom's web sidebar does. Taking upstream's empty sides compiles, and the phone loses Loom's flags, moves flagged threads to the Working section and drops archived and sub-thread search rows.
2. **The row's status is now computed through captains** (`thread-list-items.tsx`). Captains stays off in Loom, but its code runs for every row, so Loom's flag goes around it, not inside it.
3. **Upstream's new "best match first" in search never happens with Loom's search key** (DL-4691, found by the web sidebar thread). Two edits with no marker.
4. **"Show where it was dispatched"** must run before the thread screen's new early return.

### Where three names come from after the merge

Appendix D.3 waits on this.

| Name | After the merge |
| --- | --- |
| `buildThreadListItems` | still from `apps/mobile/src/features/threads/threadList.ts`, now a Loom wrapper of the shared function. `useThreadList.ts` and `threadList.loom.test.ts` import it from there |
| `resolveThreadListStatus`, `resolveThreadListRowStatus` | no longer in `threadList.ts`. Only the row uses them, from `@t3tools/client-runtime/state/thread-list`, behind `rowAttentionOf`. The Loom test stops importing them (edit E4) |

### Paths in this zone
- `apps/mobile/src/features/threads/threadList.ts` · 5 hunks · o@2:49/0 c@59:19/6 c@93:33/11 o@165:108/0 o@323:688/0
- `apps/mobile/src/features/threads/thread-list-items.tsx` · 2 · c@1683:4/20 c@1725:11/11
- `apps/mobile/src/features/threads/ThreadDetailScreen.tsx` · 2 · c@202:2/1 c@594:9/54
- `apps/mobile/src/features/threads/ThreadFeed.tsx` · 1 · c@1385:1/2
- `apps/mobile/src/features/threads/ThreadHeader.tsx` · 1 · c@43:5/1
- `apps/mobile/src/features/threads/ThreadNavigationSidebar.tsx` · 3 · B@87:0/1 c@127:9/1 c@922:9/1
- `apps/mobile/src/features/threads/ThreadWorkspaceSheet.tsx` · 1 · c@83:3/1
- `apps/mobile/src/features/home/HomeScreen.tsx` · 3 · c@73:9/1 c@119:11/1 c@477:15/3
- `apps/mobile/src/features/keyboard/CommandPalette.tsx` · 3 · c@12:8/1 c@68:11/5 c@756:17/2
- `apps/mobile/src/features/keyboard/commandPaletteItems.ts` · 1 · c@2:1/1
- `apps/mobile/src/features/files/ZipArchiveView.test.tsx` · 1 · c@149:1/3
- `apps/mobile/src/features/usage/providerColors.ts` · 1 · c@11:2/2
- `apps/mobile/src/features/usage/usageProviders.ts` · 2 · B@16:0/2 B@37:0/2
- `apps/mobile/src/state/queries.ts` · 1 · c@37:2/1
- `apps/mobile/src/i18n/translations/*.json` · 11 files, 1 each · o:3/0

### Per-hunk doctrine

#### `features/threads/threadList.ts`

#62970 deleted the phone's copy of the list code; #64051 and #62217 touched what is left. Loom's delta: a flag is a row status, a flagged thread stays in the inbox, and the two kinds of search row (a top-level thread the phone holds no row for, and a sub-thread). Do edit E1 with the hunks: it declares the types they use.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @2 | 49/0o | #62970: the code that used these is gone | imports of the old body | D (DL-4710) | Drop Loom's 49 lines. Write three: `  buildThreadListItems as buildSharedThreadListItems, // loom: 3d-3, wrapped below`, `  threadListRowsAreEqual as sharedThreadListRowsAreEqual, // loom: search rows, wrapped below`, `  type ThreadListStatus as UpstreamThreadListStatus, // loom: 3d-3, widened below` | no |
| 2 @59 | 19/6c | #62970, #64051 | status, search and contract imports | D | The block "Hunk 2" below: upstream's six lines with Loom's imports after them | no |
| 3 @93 | 33/11c | #62970 | three functions that now come from the shared file, and the widened status | D (DL-4710) | The block "Hunk 3" below, then a blank line, then upstream's `isThreadListRowItem` with two more kinds. Drop all 33 of Loom's lines; the widened status is in E1 | **reads** |
| 4 @165 | 108/0o | #62970: all in `threadListLayout.ts` | `resolveThreadListStatus` with the flag | D | Empty. The flag is applied in the row (`thread-list-items.tsx` 1) | **reads** |
| 5 @323 | 688/0o | #62970: all in `threadListLayout.ts` | `resolveThreadListRowStatus` with the flag; the search row types, builders and comparison; the inbox rule | D | Empty. Each Loom line's new home is in the table below | **reads** |

Every Loom line of the old body, and where it goes:

| Loom line on `origin/main` | New home |
| --- | --- |
| `ThreadListStatus = UpstreamThreadListStatus \| LoomAttentionReason` | `threadList.ts`, edit E1 |
| `resolveThreadListStatus`, `resolveThreadListRowStatus` (flag first) | `thread-list-items.tsx` hunk 1, as `loomAttention ?? …` |
| `isWorking: … && rowAttentionOf(thread) === null` | the `buildThreadListItems` wrapper, hunk 3; used through edit E2 |
| the two search row types, and their place in `ThreadListRowItem` | `threadList.ts`, edit E1 |
| `threadListSearchShelllessItems`, `threadListWithSearchSubRows` | `threadList.ts`, hunk 3, unchanged |
| the two `isThreadListRowItem` kinds | `threadList.ts`, hunk 3 |
| the two cases of `threadListRowsAreEqual` | the wrapper of that name, hunk 3; used by `HomeScreen.tsx` 2 and `ThreadNavigationSidebar.tsx` 2 |

Hunk 2, whole:

```ts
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
```

Hunk 3, whole:

```ts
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
```

#### `features/threads/thread-list-items.tsx`

The row. #67294 (captains) computes a captain's status from its threads and keeps its row from fading. Loom's delta in the hunks: the flag first, no dimming for a flagged row, the waiting question, the sub-thread badge. Loom's other lines here (flag labels, the question's age, the row entries, the move guard) are outside the markers and intact. Needs edit E3.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1683 | 4/20c | #67294 | status, question, badge | D (DL-4711) | The block below. It is upstream's 20 lines with two Loom lines after `statusThread`, `rawStatus` changed, the destructured `status` renamed `upstreamStatus`, `status` declared after it, and Loom's last two lines at the end | **reads** |
| 2 @1725 | 11/11c | #67294 | emphasis of a flagged row | D (DL-4711) | The second block below | **reads** |

```tsx
  const captainNeeds = useAtomValue(
    thread.captain && !props.preview
      ? captainRequestThreadsAtom({ environmentId: thread.environmentId, threadId: thread.id })
      : NO_REQUEST_THREADS_ATOM,
  );
  const statusThread = withCaptainRequests(thread, captainNeeds);
  const loomAttention = rowAttentionOf(thread); // loom: 3d-3, a Loom flag outranks every upstream state, as on web
  const rawStatus = loomAttention ?? resolveThreadListStatus(statusThread); // loom: 3d-3
  const ownStatus = resolveThreadListRowStatus(statusThread);
  const captainWorkers = useAtomValue(
    thread.captain && !props.preview
      ? environmentThreadShells.captainWorkersAtom({
          environmentId: thread.environmentId,
          threadId: thread.id,
        })
      : NO_CAPTAIN_WORKERS_ATOM,
  );
  const { status: upstreamStatus, workingSince } = thread.captain
    ? captainRowStatus(ownStatus, thread, captainWork(captainWorkers, captainNeeds))
    : { status: ownStatus, workingSince: null };
  const status: ThreadListStatus = loomAttention ?? upstreamStatus; // loom: 3d-3
  const captainLine = captainRowLine(thread, captainNeeds, m);
  const pendingQuestion = pendingQuestionOf(thread.source); // loom: S4
  const workstreamBadge = useWorkstreamBadge(thread.environmentId, thread.id); // loom: 3d-3
```

```tsx
  // loom: 3d-3, a flagged row never recedes or fades, as a question does
  const emphasisStatus = loomAttention === null ? upstreamStatus : "input";
  // A captain's line is there to be read while its threads work.
  const recede =
    !thread.captain &&
    shouldRecedeThreadListRow({
      status: emphasisStatus, // loom: 3d-3
      isUnread,
      isWoke: showsWoke,
      isActive: false,
      isSelected: selected,
    });
  const fadeCard = !thread.captain && shouldFadeThreadRow({ status: emphasisStatus, selected }); // loom: 3d-3
```

Order matters in hunk 1: a flag must not go into `captainRowStatus`, which takes upstream's statuses only. This is also why the flag cannot live in the shared file: the second phone app passes the same value to the same function.

#### `features/threads/ThreadDetailScreen.tsx`

#64466 moved the message jump to the shared package; #67294 gives a captain's feed its own status line and returns early for everyone else. Loom's delta: one hook, which scrolls to the message a sub-thread was started from.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @202 | 2/1c | #64466 | the old import's last line, and `useDispatchJump` | U | Upstream's line, then Loom's second | no |
| 2 @594 | 9/54c | #67294, #63806, #64903 | the `useDispatchJump(…)` call, then the old return | U (R226) | Loom's first eight lines (the comment and the call), then upstream's 54. Drop Loom's `return`. The call must stay above `if (captain === null) return …`: below it, it never runs in a Loom thread | **reads** |

#### `features/threads/ThreadFeed.tsx`

One hunk; 27 upstream commits merged around Loom's other 17 blocks. Loom's link body (split in two so that a bare path is looked up first) took upstream's changes correctly: `projectPanelPath`, `webLink`, and the new search of folders Git ran in.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1385 | 1/2c | #69384 `appLinkContext` | `onLinkPress` with the message text | U | Upstream's first line, then Loom's line. Drop upstream's second | no (two calls stop compiling) |

#### `features/threads/ThreadHeader.tsx`

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @43 | 5/1c | #45121 (stop a dev server from the terminal menu) | the workstream button and breadcrumb | U | Upstream's line, then Loom's five | no |

#### `features/threads/ThreadNavigationSidebar.tsx`

The list beside the thread on a tablet. #70499 holds the launch picture until rows are drawn; #62970 and #64466 moved imports.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @87 | 0/1B | #64466 | import removed: Loom opens results through `openThreadSearchTarget` | Superseded here | Empty. Upstream's import would be unused | no |
| 2 @127 | 9/1c | #62970 | the list's names, with the two search builders | D (DL-4710) | The seven lines below, from `"./threadList"`. Needs edit E3 | no (type error without them) |
| 3 @922 | 9/1c | #70499 | the search switches | U | Upstream's line, then Loom's nine | no (the list names it: type error without it) |

```ts
import {
  isThreadListRowItem,
  threadListRowsAreEqual, // loom: compares the search rows too
  threadListSearchShelllessItems, // loom
  threadListWithSearchSubRows, // loom
  type ThreadListRowItem,
} from "./threadList";
```

#### `features/threads/ThreadWorkspaceSheet.tsx`

#70332 lets a side chat whose folder is missing continue without a project. Loom's delta: a root with sub-threads cannot (ruling C2, DL-4567).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @83 | 3/1c | #70332 | both conditions | D (DL-4712) | Upstream's change, Loom's condition: `          {!workstreamRoot ? ( // loom: a root cannot leave its project`, then `  ` and upstream's line, then `          ) : null}` | **reads** |

#### `features/home/HomeScreen.tsx`

#62970, #64466, #64433 and #66268 (rows and search use the project name shown on the row). Loom's delta in the hunks: imports, the search switches, the "a new build is ready" banner.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @73 | 9/1c | #64466 | search imports | U | Loom's nine lines. Upstream's import would be unused | no |
| 2 @119 | 11/1c | #62970 | the list's names, `ShelllessSearchResultRow`, `LoomAppUpdateNotice` | D (DL-4710) | The seven lines above with `"../threads/threadList"`, then Loom's last two. Needs edit E3 | no (type error without them) |
| 3 @477 | 15/3c | #64433 | the switches, then the old name map | U | Loom's first line (`const searchSwitches = …`), then upstream's three. Drop Loom's other 14: the map has a new name and nothing reads the old one | no (used below) |

#### `features/keyboard/CommandPalette.tsx`

#62632 (best match first), #62732 (`readNewThreadProject`), #64466. Loom's delta: switches, a project chip, archived and sub-thread rows.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @12 | 8/1c | #64051 | search imports, barrel import | U | Loom's first seven lines, then upstream's line | no |
| 2 @68 | 11/5c | #62732, #64466 | search imports, `useHasLoomChildren` | U | Loom's first nine lines, then upstream's first three. Drop upstream's `useThreadSearch` and `requestThreadMessageJump`: unused here | no |
| 3 @756 | 17/2c | #62632 `leadKey` | sub-thread rows | D | Loom's 17 lines with `    leadKey,` added after `    messageMatchKeys,`. Upstream's side compiles and sub-thread rows vanish from the palette; without `leadKey` the list keeps an old lead | **reads** |

#### The four small files

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `features/keyboard/commandPaletteItems.ts` 1 @2 | 1/1c | #62632 | a type import | U | Upstream's line, then Loom's | no |
| `features/files/ZipArchiveView.test.tsx` 1 @149 | 1/3c | #64466 | mock of Loom's document viewer | T | Loom's line, then upstream's three. `ZipArchiveView` still reaches the viewer, so the test needs both | no |
| `features/usage/providerColors.ts` 1 @11 | 2/2c | #64551 (GitHub Copilot) | pi's colour | U | Loom's two lines, then `    githubCopilot: "#be62bb",`. Drop upstream's `pi` | no |
| `features/usage/usageProviders.ts` 1 @16 | 0/2B | #64551 | pi moved to the front | U | `  "githubCopilot",` only. Both lines list pi twice | **reads** |
| `features/usage/usageProviders.ts` 2 @37 | 0/2B | #64551 | pi's label moved up | U | `  githubCopilot: "GitHub Copilot",` only | no (a duplicate key does not compile) |
| `state/queries.ts` 1 @37 | 2/1c | #64051 | short-word search | U | Loom's second line only. `trimAsciiWhitespace` is already imported at l.22, and nothing uses `messageSearchTokens` now | no |

GitHub Copilot is listed as web lists it (`b08-web-sidebar-settings.md`): last but one, and it shows only where there is usage.

#### The eleven catalogues, `i18n/translations/*.json`

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| one in each of 11 files | 3/0o | #65795 removed two unused retry texts | the same two, and Loom's "Waiting for an earlier call" (#745) | D (DL-4699) | Keep only Loom's third line, `  "ad2a2ee898d34102": …`, in each | **reads** |

**The phone does use the string.** `packages/client-runtime/src/work-log/presentation.ts` l.207 writes it on a tool call that waits for an earlier one, and the phone draws its work rows from that file. Without the line ten languages show English; English is unaffected. Same answer as web: run the script in `b08-web-sidebar-settings.md` ("11 catalogues") with `apps/mobile/src/i18n/translations` as its argument. Run here on a copy of the phone's set, it gives files identical to this zone's scratch resolution.

### Unmarked files

- **E1 (DL-4710).** `threadList.ts` l.91, `export type ThreadListRowItem = SharedThreadListRowItem<PendingNewTask>;` becomes:

   ```ts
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
   ```

- **E2 (reads, DL-4710).** `features/threads/useThreadList.ts`: delete `  buildThreadListItems,` from the import at l.13, and l.32's import becomes the one below. Forgotten, it compiles, and a flagged thread that is still running moves to the Working section.

   ```ts
   import {
     buildThreadListItems, // loom: 3d-3, a flagged thread stays in the inbox
     resolveThreadListSnoozePresetsByEnvironment,
   } from "./threadList";
   ```

- **E3.** Names that now come from `./threadList` leave the shared imports. `thread-list-items.tsx`: l.57 to 60 become `import { shouldRecedeThreadListRow } from "@t3tools/client-runtime/state/thread-status";`; delete `  type ThreadListStatus,` from the `state/thread-list` import (l.183); add `  type ThreadListStatus, // loom: 3d-3, upstream's status or a Loom flag` as the last name of the `"./threadList"` import. `HomeScreen.tsx` l.9 and `ThreadNavigationSidebar.tsx` l.11: delete `  threadListRowsAreEqual,`. A type error follows if any is missed.
- **E4.** `features/threads/threadList.loom.test.ts` (Loom only): import only `buildThreadListItems` from `"./threadList"`, and delete the first case, "shows a Loom flag in place of Working". The flag's own rule is tested in `packages/client-runtime/src/state/loom/rollup.test.ts`. The second case, the inbox rule, stays word for word and is the only test of it.
- **E5 (reads, DL-4691).** `CommandPalette.tsx` l.738: `  const leadKey = leadFor(messageOrder, query);` becomes these two lines. Loom orders results by the search key (the words plus the switches), and `leadFor` compares that with the typed words, so nothing ever leads.

   ```ts
     // loom: the order is keyed on the search key (query plus switches); the lead is for the query
     const leadKey = leadFor({ ...messageOrder, query: search.query }, query);
   ```

- **E6 (reads, DL-4691).** `features/threads/useThreadListSearchMatches.ts` l.126, the same: the comment, then `  const leadKey = leadFor({ ...order, query: search.query }, input.query);`. No conflict in this file.
- **E7 (reads).** `features/threads/useFilteredThreadSearch.loom.ts` l.20 and `features/workstream/dispatchJump.loom.ts` l.10: `import { requestThreadMessageJump } from "@t3tools/client-runtime/thread-message-jump";` (Appendix D.2). Checked: the new file exports it with the same arguments and the same 30-second life. Do not bring the old `threadMessageJump.ts` back: it builds, but Loom would then write a request the screen never reads.

### Who reads the shared list directly

Every phone file that uses one of the four shared names, so that no caller goes round Loom's rules:

| Caller | Name | Through Loom? |
| --- | --- | --- |
| `useThreadList.ts` (Home and the tablet list both use it) | `buildThreadListItems` | yes, E2 |
| `HomeScreen.tsx`, `ThreadNavigationSidebar.tsx` | `threadListRowsAreEqual` | yes, hunks 2 |
| `thread-list-items.tsx` | the two status functions | the row puts the flag first |
| `ThreadArrangementSheet.tsx` | `partitionThreadList`, for the pinned order only | not needed: no flag or Working section there |
| `features/development/behavior-probe.ts` | status, in a development probe | no: it reports upstream's status, as last week |
| upstream's tests | all | they test the shared functions |

The palette ranks threads itself and uses none of them. The fast start (#70499) builds no rows: it puts the saved snapshot in the same store, and Home draws it through `useThreadList` like any other. Saved rows keep Loom's `workstream` field whole, so a flag shows on the first frame.

### Left for the integration session

- Expected to type-check as written; the two places to look first are the `default` branch of `threadListRowsAreEqual` and `typeof buildSharedThreadListItems` on the wrapper.
- Run `threadList.loom.test.ts`, upstream's `threadList.test.ts`, `useThreadList.test.tsx`, `queries.debounce.test.tsx`, `ZipArchiveView.test.tsx` and `lib/filePreview.test.ts` (Loom's five mocks there sit beside two new ones).
- `vp run lint:mobile` covers this zone.

### Silently merged files in this zone the overlap review should read

- `features/threads/PendingUserInputCard.tsx`: upstream split the question card in two. Loom's "asked N ago" line landed in the shared half, so it would also show on a captain's cards. Upstream now caps the question's height from the height of the buttons and answers; Loom's line is not counted. The card still scrolls.
- `features/files/ThreadFilesRouteScreen.tsx` and `AttachmentDocumentBody.tsx`: upstream added offline handling and load events around Loom's document viewer. Loom's `.mdx` branches come before them and need neither.
- `features/settings/SettingsAboutRouteScreen.tsx`: About gains "Rate T3 Code" and, after taps on the version, the commit. Loom's build section stays below.
- Read and found sound: `Stack.tsx`, `ThreadRouteScreen.tsx`, `HomeRouteScreen.tsx`, `AttachmentFileScreen.tsx`, `ZipArchiveView.tsx`, `filePath.ts`, `preload-workspace-file.ts`, `WorkspaceFilePreviewError.tsx`, `UsageLimitsPooled.tsx`, `composerContext.ts`, `ComposerContextSheet.tsx`, `AppSymbol.android.tsx`, `app.config.ts`, `vite.config.ts`. Every line Loom added to the 25 silently merged phone files is in the trial.

### Scripted proofs

Run from the root of the resolved tree; about a second. On the scratch resolution all 41 hold. On the unresolved trial 15 fail. With upstream's side taken for every hunk and no unmarked edit 30 fail; with Loom's side everywhere, 17. The checks that hold on the trial do so because both sides of a hunk are still in the file.

```bash
# from the root of the resolved tree; prints one line per check
M=apps/mobile/src; F=$M/features; H=$F/threads
p() { got=$(eval "$3" | tr '\n' ' ' | sed 's/ $//'); [ "$got" = "$1" ] && echo "ok   $2" || echo "BAD  $2: want $1, got $got"; }
# shared <name…>: phone source files (tests and the dev probe aside) that import one of the names straight from the shared list
shared() { for f in $(grep -rlE 'client-runtime/state/thread-list"' $M --include=*.ts --include=*.tsx | grep -vE '\.test\.|features/development/'); do N="$1" perl -0ne 'while(/import (?:type )?\{([^}]*)\} from "\@t3tools\/client-runtime\/state\/thread-list"/g){if($1=~/\b(?:$ENV{N})\b/){print "$ARGV\n";last}}' "$f"; done; }
p 0 'no marker left in the zone' "grep -rlE '^(<<<<<<<|>>>>>>>) ' $M | wc -l"
# the thread list (DL-4710): flags, the inbox rule, search rows
p 1 'threadList 1, E1: a Loom flag is a row status'      "grep -c 'ThreadListStatus = UpstreamThreadListStatus | LoomAttentionReason' $H/threadList.ts"
p 1 'threadList 3: a flagged thread stays in the inbox'  "grep -A7 'export const buildThreadListItems' $H/threadList.ts | grep -c 'rowAttentionOf(thread) === null'"
p 2 'threadList E1: the search rows are list rows'       "grep -cE '^  \| ThreadListSearch(Shellless|Sub)ListItem;? ?' $H/threadList.ts"
p 2 'threadList 3: the search rows pass the row test'    "grep -cE 'value.type === \"list-search-(shellless|sub)\"' $H/threadList.ts"
p 2 'threadList 3: the two search row builders'          "grep -cE 'export function threadList(SearchShelllessItems|WithSearchSubRows)' $H/threadList.ts"
p 1 'E2: the list is built through the wrapper'          "perl -0ne 'print \"y\n\" if /import \{[^}]*buildThreadListItems[^}]*\} from \"\.\/threadList\"/' $H/useThreadList.ts | wc -l"
p $H/threadList.ts 'E2, E3: nobody goes round the wrappers' "shared 'buildThreadListItems|threadListRowsAreEqual'"
p $H/thread-list-items.tsx 'only the row reads a status from the shared list' "shared 'resolveThreadListStatus|resolveThreadListRowStatus'"
p 1 'row 1: the flag comes before the status'            "grep -c 'const status: ThreadListStatus = loomAttention ?? upstreamStatus;' $H/thread-list-items.tsx"
p 1 'row 1: a flagged row shows no failure text'         "grep -c 'const rawStatus = loomAttention ?? resolveThreadListStatus(statusThread)' $H/thread-list-items.tsx"
p 2 'row 1: waiting question, sub-thread badge'          "grep -cE 'const (pendingQuestion = pendingQuestionOf|workstreamBadge = useWorkstreamBadge)\(' $H/thread-list-items.tsx"
p 1 'row 2: a flagged row does not recede'               "grep -A6 'shouldRecedeThreadListRow({' $H/thread-list-items.tsx | grep -c 'status: emphasisStatus'"
p 1 'row 2: a flagged row does not fade'                 "grep -c 'shouldFadeThreadRow({ status: emphasisStatus' $H/thread-list-items.tsx"
p 4 'row: the four flag labels (outside the markers)'    "grep -cE 'label: attentionLabel\(\"(error|awaiting_acceptance|needs_guidance|awaiting_orchestrator)\"\)' $H/thread-list-items.tsx"
p 2 'E4: the inbox test stays'                           "grep -cE 'layout.workingCount\).toBe\(1\)|not.toContain\(\"plain\"\)' $H/threadList.loom.test.ts"
p 0 'E4: the test asks threadList for no moved name'     "grep -c 'resolveThreadList' $H/threadList.loom.test.ts"
p 0 'the shared list file stays upstream whole'          "grep -ci loom packages/client-runtime/src/state/threadListLayout.ts"
# search
p 1 'HomeScreen 1, 3: the search switches'               "grep -c 'const searchSwitches = useThreadSearchSwitches(props.searchQuery)' $F/home/HomeScreen.tsx"
p 2 'HomeScreen 2: the search rows join the list'        "grep -cE '(threadListSearchShelllessItems|threadListWithSearchSubRows)\(' $F/home/HomeScreen.tsx"
p 2 'HomeScreen 2: the new-build banner'                 "grep -cE 'LoomAppUpdateNotice.loom\"|<LoomAppUpdateNotice />' $F/home/HomeScreen.tsx"
p 1 'HomeScreen 3: upstream name map, declared once'     "grep -c 'const projectDisplayNameByKey = useMemo' $F/home/HomeScreen.tsx"
p 1 'Sidebar 3: the switches are built'                  "grep -A3 'const searchFilterChips' $H/ThreadNavigationSidebar.tsx | grep -c '<ThreadSearchFilterChips'"
p 1 'Sidebar 3: the launch splash waits for rows'        "grep -c '^  useLaunchSplashHold(props.visible' $H/ThreadNavigationSidebar.tsx"
p 2 'Sidebar 2: the search rows join the list'           "grep -cE '(threadListSearchShelllessItems|threadListWithSearchSubRows)\(' $H/ThreadNavigationSidebar.tsx"
p 1 'CommandPalette 3: sub-thread rows'                  "grep -A4 'return withPaletteSubThreadRows(' $F/keyboard/CommandPalette.tsx | grep -c 'filteredSearch.subRows'"
p 1 'CommandPalette 3: the lead is a dependency'         "sed -n '/return withPaletteSubThreadRows(/,/^  \]);/p' $F/keyboard/CommandPalette.tsx | grep -c '^    leadKey,'"
p 1 'E5: palette, the lead is for the query (DL-4691)'   "grep -c 'leadFor({ ...messageOrder, query: search.query }, query)' $F/keyboard/CommandPalette.tsx"
p 1 'E6: list, the lead is for the query (DL-4691)'      "grep -c 'leadFor({ ...order, query: search.query }, input.query)' $H/useThreadListSearchMatches.ts"
p 1 'queries 1: two-letter words search'                 "grep -c 'isThreadMessageSearchQuery } from' $M/state/queries.ts"
# the thread screen
p yes 'DetailScreen 2: the jump runs before the captain return' "awk '/^  useDispatchJump\(/{a=NR} /if \(captain === null\) return <ThreadFeed/{b=NR} END{print (a && b && a<b) ? \"yes\" : \"no\"}' $H/ThreadDetailScreen.tsx"
p 2 'E7: one jump store for both sides'                  "cat $H/useFilteredThreadSearch.loom.ts $F/workstream/dispatchJump.loom.ts | grep -c 'from \"@t3tools/client-runtime/thread-message-jump\"'"
p 1 'ThreadFeed 1: a link carries its message'           "grep -c 'messageMarkdown?: string) => void' $H/ThreadFeed.tsx"
p 2 'ThreadHeader 1: workstream button and servers menu' "grep -cE 'from \"(\.\./workstream/WorkstreamBreadcrumb.loom|\./useThreadServersMenu)\"' $H/ThreadHeader.tsx"
p 1 'WorkspaceSheet 1: a root cannot leave its project'  "grep -A1 '{!workstreamRoot ? (' $H/ThreadWorkspaceSheet.tsx | grep -c 'Continue without project'"
# usage and strings
p 2 'usageProviders 1: pi once, on the line after the name' "sed -n '/PROVIDER_ORDER/,/^\];/p' $F/usage/usageProviders.ts | grep -n '^  \"pi\",' | cut -d: -f1"
p 1 'usageProviders 2: one pi label'                     "grep -cE '^  pi: ' $F/usage/usageProviders.ts"
p 1 'providerColors 1: Loom pi colour'                   "grep -c 'pi: scheme === \"dark\" ? \"#7aa2ff\" : \"#3d5afe\"' $F/usage/providerColors.ts"
p 3 'usage: GitHub Copilot everywhere'                   "cat $F/usage/usageProviders.ts $F/usage/providerColors.ts | grep -c 'githubCopilot'"
p 11 'catalogues: the waiting label'                     "grep -l '\"ad2a2ee898d34102\": ' $M/i18n/translations/*.json | wc -l"
p 0 'catalogues: the two retry texts gone'               "grep -lE '\"(e30ed48a0b98a0ca|6a566abbb26c0730)\"' $M/i18n/translations/*.json | wc -l"
```
