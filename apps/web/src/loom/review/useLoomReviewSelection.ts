/**
 * loom: the Diff panel's data while a review interval is selected (plans/change-review/plan.mdx
 * §5). The interval's sources come back as one `ReviewDiffPreviewSource`, so upstream's patch
 * pipeline renders it unchanged; hunks expand through loom's file-contents loader.
 *
 * @module loom/review/useLoomReviewSelection
 */
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ReviewDiffPreviewResult, ReviewDiffPreviewSource } from "@t3tools/contracts/review";
import type { LoomReviewDiffResult, LoomReviewInterval } from "@t3tools/contracts/rpc.loom";
import { useEffect, useState } from "react";

import { useClientSettings } from "../../hooks/useSettings";
import { useEnvironmentQuery, type EnvironmentQueryView } from "../../state/query";
import { useAtomCommand } from "../../state/use-atom-command";
import { formatShortTimestamp } from "../../timestampFormat";
import { REVIEW_SOURCE_KINDS, useReviewBaselineStore } from "./reviewBaselineStore";
import { createLoomReviewFileContentsLoader, loomReviewQueries } from "./reviewQueries";

export function useLoomReviewIntervals(threadRef: ScopedThreadRef | null) {
  return useEnvironmentQuery(
    threadRef
      ? loomReviewQueries.intervals({
          environmentId: threadRef.environmentId,
          input: { threadId: threadRef.threadId },
        })
      : null,
  );
}

/** "Since your message · 14:02", or "Earlier · 13:41 · Pele" for a closed interval. */
export function useLoomIntervalLabel(interval: LoomReviewInterval | undefined): string | null {
  const timestampFormat = useClientSettings((settings) => settings.timestampFormat);
  if (!interval) return null;
  const at = formatShortTimestamp(interval.from.at, timestampFormat);
  return interval.to === null
    ? `Since your message · ${at}`
    : ["Earlier", at, interval.from.sender].filter(Boolean).join(" · ");
}

export function useLoomReviewSelection({
  threadRef,
  cwd,
  ignoreWhitespace,
  enabled,
  visible,
}: {
  threadRef: ScopedThreadRef | null;
  cwd: string | null;
  ignoreWhitespace: boolean;
  enabled: boolean;
  /** Hidden, the panel reads nothing and keeps its last diff, as upstream's queries do. */
  visible: boolean;
}) {
  const threadKey = threadRef ? scopedThreadKey(threadRef) : null;
  const intervalId = useReviewBaselineStore((state) =>
    threadKey === null ? null : state.intervalIdByThreadKey[threadKey],
  );
  const sources = useReviewBaselineStore((state) => state.sources);
  const intervals = useLoomReviewIntervals(enabled && visible ? threadRef : null);
  const hasIntervals = (intervals.data?.intervals.length ?? 0) > 0;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- seeds the live interval into the review store once intervals load, never over a user's choice
  useEffect(() => {
    if (threadRef && intervalId === undefined && hasIntervals)
      useReviewBaselineStore.getState().seedLive(threadRef);
  }, [threadRef, intervalId, hasIntervals]);

  const interval = intervals.data?.intervals.find((candidate) => candidate.id === intervalId);
  // An interval capped away falls back to upstream's scope; the live one can load before the list.
  const active =
    enabled && intervalId != null && (interval !== undefined || intervals.data === null);
  const diffTarget =
    active && threadRef
      ? {
          environmentId: threadRef.environmentId,
          input: {
            threadId: threadRef.threadId,
            intervalId,
            sourceKinds: REVIEW_SOURCE_KINDS[sources],
            ignoreWhitespace,
          },
        }
      : null;
  const fetched = useEnvironmentQuery(
    visible && diffTarget ? loomReviewQueries.diff(diffTarget) : null,
  );
  const diffKey = diffTarget ? JSON.stringify(diffTarget) : null;
  const [retained, setRetained] = useState<{ key: string; data: LoomReviewDiffResult } | null>(
    null,
  );
  if (diffKey !== null && fetched.data !== null && retained?.data !== fetched.data)
    setRetained({ key: diffKey, data: fetched.data });
  const diff = {
    ...fetched,
    data: fetched.data ?? (retained !== null && retained.key === diffKey ? retained.data : null),
  };
  const getFileContents = useAtomCommand(loomReviewQueries.fileContents);
  const label = useLoomIntervalLabel(interval);
  if (!active || !threadRef || cwd === null) return null;

  const changes = diff.data?.sources ?? [];
  const truncated = changes.some((change) => change.truncated);
  const source: ReviewDiffPreviewSource | undefined = diff.data
    ? {
        id: `loom-review:${intervalId}`,
        kind: "branch-range",
        title: label ?? "Since your message",
        baseRef: null,
        headRef: null,
        diff: changes
          .map((change) => change.diff)
          .filter((patch) => patch !== "")
          .map((patch) => (patch.endsWith("\n") ? patch : `${patch}\n`))
          .join(""),
        diffHash: changes.map((change) => change.diffHash).join("|") || `${intervalId}:empty`,
        truncated,
        // Without file stats a truncated patch stays on the plain path: the lazy per-file path
        // asks upstream's branch preview, which knows nothing of snapshots.
        ...(truncated ? {} : { files: changes.flatMap((change) => change.files) }),
      }
    : undefined;
  const query: EnvironmentQueryView<ReviewDiffPreviewResult> = {
    ...diff,
    data: diff.data
      ? {
          cwd,
          generatedAt: diff.data.generatedAt,
          sources: source ? [source] : [],
        }
      : null,
    failure: null,
  };
  return {
    label: label ?? "Since your message",
    /** "Since your message" up to now: its new side is the worktree, so authorship applies. */
    live: intervalId === "live",
    query,
    source,
    loadDiffFiles: diff.data
      ? createLoomReviewFileContentsLoader(getFileContents, {
          environmentId: threadRef.environmentId,
          threadId: threadRef.threadId,
          sources: changes,
          cacheKey: source?.diffHash ?? intervalId,
        })
      : undefined,
  };
}
