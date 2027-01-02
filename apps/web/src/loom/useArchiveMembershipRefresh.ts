import {
  type ArchivedSnapshotEntry,
  makeArchivedThreadsEnvironmentKey,
  parseArchivedThreadsEnvironmentKey,
} from "@t3tools/client-runtime/state/threads";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { useAtomValue } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import { useEffect, useEffectEvent, useRef } from "react";

import { environmentSnapshotAtom } from "../state/shell";

// `env:id` of every live thread across the environments, or null while any shell is
// unloaded. A string so it only changes when membership does, not on every shell update.
const liveThreadKeysAtom = Atom.family((environmentKey: string) =>
  Atom.make((get) => {
    const keys: string[] = [];
    for (const environmentId of parseArchivedThreadsEnvironmentKey(environmentKey)) {
      const snapshot = get(environmentSnapshotAtom(environmentId));
      if (!snapshot) return null;
      keys.push(...snapshot.threads.map((thread) => `${environmentId}:${thread.id}`));
    }
    return keys.join("\n");
  }),
);

/**
 * Settings → Archive is a one-shot query upstream refreshes only after this client's own actions, so
 * archives from elsewhere (another client, the server's descendant cascade) never reach it. Refresh
 * when archived membership changes in the live shell: a live thread leaves it, or a thread the page
 * lists as archived appears in it. A thread being created changes neither.
 */
export function useArchiveMembershipRefresh(
  environmentIds: ReadonlyArray<EnvironmentId>,
  archived: ReadonlyArray<ArchivedSnapshotEntry>,
  refresh: () => void,
) {
  const live = useAtomValue(liveThreadKeysAtom(makeArchivedThreadsEnvironmentKey(environmentIds)));
  const previous = useRef<ReadonlySet<string> | null>(null);
  // An effect event, so only a live-membership change triggers it, never a refetched list.
  const onLiveChange = useEffectEvent((current: ReadonlySet<string>) => {
    const left =
      previous.current !== null && [...previous.current].some((key) => !current.has(key));
    previous.current = current;
    const unarchived = archived.some(({ environmentId, snapshot }) =>
      snapshot.threads.some((thread) => current.has(`${environmentId}:${thread.id}`)),
    );
    if (left || unarchived) refresh();
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- refetches the archived page when live shell membership changes
  useEffect(() => {
    if (live !== null) onLiveChange(new Set(live.split("\n")));
  }, [live]);
}
