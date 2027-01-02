/**
 * loom: the thread a Diff panel reads its state from: the routed thread, or the review it follows
 * (plans/diff-author-query/plan.mdx §6). See reviewFollowStore.
 */
import { useAtomValue } from "@effect/atom-react";
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import { threadFamilyRead } from "@t3tools/client-runtime/state/threads";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";

import { useQuietThreadShell } from "../../state/entities";
import { useEnvironmentShellStatus } from "../../state/shell";
import { threadFamilies } from "../../state/threads";
import { isThreadRouteSnapshotAuthoritative } from "../../threadRoutes";
import { rightPanelWidthKey } from "../rightPanelWidth";
import { useAwaitingShelllessThread } from "../useAwaitingShelllessThread";
import { useLoomThreadFamily } from "../useLoomThreadFamily";
import { resolveReviewFollow, useReviewFollowStore } from "./reviewFollowStore";

const NO_FAMILY_ATOM = Atom.make(AsyncResult.initial(true)).pipe(
  Atom.withLabel("loom-review-follow:no-family"),
);

export function useReviewFollow(routed: ScopedThreadRef | null) {
  const reviewing = useReviewFollowStore((state) =>
    routed === null ? null : (state.followByThreadKey[scopedThreadKey(routed)] ?? null),
  );
  const shell = useQuietThreadShell(reviewing);
  const bootstrapComplete = isThreadRouteSnapshotAuthoritative(
    useEnvironmentShellStatus(reviewing?.environmentId ?? null),
  );
  // Kept mounted while following, so a reviewing root cut from the snapshot stays in the shells.
  useLoomThreadFamily(reviewing?.environmentId ?? null, reviewing?.threadId ?? null);
  const family = threadFamilyRead(
    useAtomValue(
      reviewing === null
        ? NO_FAMILY_ATOM
        : threadFamilies.familyAtom(reviewing.environmentId, reviewing.threadId),
    ),
  );
  // An archived reviewing thread is out of its family; its own shell is fetched.
  const awaitingShell = useAwaitingShelllessThread(reviewing, {
    shellExists: shell !== null,
    bootstrapComplete,
  });
  if (routed === null) return { threadRef: null, reviewing: null };
  const resolved = resolveReviewFollow({
    routed,
    reviewing,
    shell: shell === null ? "absent" : shell.deletedAt != null ? "deleted" : "present",
    family,
    shellless: awaitingShell || !bootstrapComplete ? "pending" : "missing",
  });
  return {
    threadRef: resolved.threadRef,
    /** The review this thread's panel follows, with its title once its shell is here. */
    reviewing: resolved.following ? { ref: resolved.threadRef, title: shell?.title ?? null } : null,
  };
}

/**
 * The right-panel width key a thread shows: while it follows a review, the review's workstream,
 * so the panel Carl sized there keeps its size and a resize made while following belongs to it.
 * Null until that workstream's root is known, so the panel waits rather than open at a guess.
 */
export function useReviewPanelWidthKey(
  routed: ScopedThreadRef | null,
  routedRootId: ThreadId | undefined,
) {
  const { threadRef } = useReviewFollow(routed);
  const shell = useQuietThreadShell(threadRef);
  const rootThreadId =
    threadRef?.threadId === routed?.threadId ? routedRootId : shell?.lineage.rootThreadId;
  return threadRef === null || rootThreadId === undefined
    ? null
    : rightPanelWidthKey(threadRef, rootThreadId);
}
