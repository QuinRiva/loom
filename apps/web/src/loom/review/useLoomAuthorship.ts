/**
 * loom: who wrote each block of the Diff panel's whole-branch diff (plans/diff-author-query/
 * plan.mdx §4). One background request once the diff has loaded, keyed on its content; the
 * answer is stamped onto rows the viewer already drew, so the diff opens and scrolls as before.
 *
 * @module loom/review/useLoomAuthorship
 */
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { LoomReviewAuthorshipResult } from "@t3tools/contracts/rpc.loom";
import type { AuthorGroup } from "./authorship";
import { useLayoutEffect, useState } from "react";

import { useEnvironmentQuery } from "../../state/query";
import { revisionedQuery } from "@t3tools/client-runtime/state/revisionedQuery";
import { authorshipOf, narrowAuthorship } from "./authorship";
import { AUTHORSHIP_CSS, createAuthorshipStamps } from "./authorshipStamps";
import { useCodeQuestions } from "./codeQueryMarks";
import { useReviewBaselineStore } from "./reviewBaselineStore";
import { loomReviewQueries } from "./reviewQueries";

/** The filter key for files no group holds: lines only removed, or nothing blame could read. */
export const NO_AUTHOR = "none";
/** The filter key for uncommitted files the reviewed thread's edit tools changed. */
export const OWN_UNCOMMITTED = "uncommitted:own";

/** Whether a filter takes a group's lines: a thread's takes every commit naming it, shared or not. */
const takes = (key: string, group: AuthorGroup) =>
  key.startsWith("thread:")
    ? group.threadIds.some((threadId) => `thread:${threadId}` === key)
    : key === OWN_UNCOMMITTED
      ? group.kind === "uncommitted"
      : key === group.key;

export function useLoomAuthorship({
  threadRef,
  baseRef,
  eligible: inView,
  diffHash,
  complete,
  loaded,
  workspaceMutationId,
  intervalPatch,
  filterable = true,
  own = null,
}: {
  threadRef: ScopedThreadRef | null;
  /** The base the panel asked its diff for: the user's pick, or null for the automatic one. */
  baseRef: string | null;
  /** The panel shows a view that can have authors. */
  eligible: boolean;
  /** The shown diff's hash; null while it loads. */
  diffHash: string | null;
  /** False for the tracked-files-only listing a refresh shows before the complete one. */
  complete: boolean;
  /** The diff's file list and first patches have arrived. */
  loaded: boolean;
  workspaceMutationId: string | null;
  /** "Since your message"'s patch: authors are shown only on the lines it adds. */
  intervalPatch: string | null;
  /** False where the Diff panel's "Written by" filter has no control: its lines are not dimmed. */
  filterable?: boolean;
  /**
   * The thread under review when it is a workstream child: the filter starts on its own lines
   * until the user picks (plans/sub-thread-diffs-and-isolation/intent.mdx §2).
   */
  own?: { readonly threadId: ThreadId; readonly title: string } | null;
}) {
  const off = useReviewBaselineStore((state) => state.authorshipOff);
  const threadKey = threadRef ? scopedThreadKey(threadRef) : null;
  const ownGroup = own === null ? null : { key: `thread:${own.threadId}`, title: own.title };
  const ownKey = ownGroup?.key ?? null;
  // Seeded, never overriding: a recorded pick, "everyone" (null) included, outranks the default.
  const filter = useReviewBaselineStore((state) =>
    threadKey === null || !filterable
      ? null
      : threadKey in state.authorFilterByThreadKey
        ? (state.authorFilterByThreadKey[threadKey] ?? null)
        : ownKey,
  );
  const eligible = threadRef !== null && inView;
  const shown = eligible && !off;
  // The complete listing's hash keys the question; the tracked-only listing's hash is kept to tell
  // whether a refresh's first pass still shows the content an answer was given for.
  const [trackedHash, setTrackedHash] = useState<string | null>(null);
  if (!complete && diffHash !== null && diffHash !== trackedHash) setTrackedHash(diffHash);
  const [asked, setAsked] = useState<{
    readonly hash: string;
    readonly trackedHash: string | null;
  }>();
  if (complete && diffHash !== null && diffHash !== asked?.hash)
    setAsked({ hash: diffHash, trackedHash });
  const hash = asked?.hash ?? null;
  // Latched once the diff's first patches have arrived, so blame never competes with the reads
  // that draw it.
  const [drawn, setDrawn] = useState(false);
  if (!drawn && loaded && hash !== null) setDrawn(true);
  const [stamps] = useState(createAuthorshipStamps);
  // A commit leaves the diff's content as it was, so the workspace revision re-asks too.
  const query = useEnvironmentQuery(
    shown && drawn && hash !== null
      ? revisionedQuery(
          loomReviewQueries.authorship({
            environmentId: threadRef.environmentId,
            input: { threadId: threadRef.threadId, baseRef },
          }),
          `${hash}:${workspaceMutationId ?? ""}`,
        )
      : null,
  );
  // Each answer remembers the content it was asked for, and is drawn only on that content: lines
  // that moved since must never wear the old answer's author while the new one is on its way.
  const [answer, setAnswer] = useState<{
    readonly result: LoomReviewAuthorshipResult;
    readonly at: number;
    readonly asked: typeof asked;
    readonly threadKey: string | null;
  } | null>(null);
  if (query.data && !query.isPending && query.dataUpdatedAt !== answer?.at)
    setAnswer({ result: query.data, at: query.dataUpdatedAt, asked, threadKey });
  const current =
    answer !== null &&
    diffHash !== null &&
    (complete ? answer.asked?.hash : answer.asked?.trackedHash) === diffHash;
  const result =
    shown && current
      ? intervalPatch === null
        ? answer.result
        : narrowAuthorship(answer.result, intervalPatch)
      : null;
  const authorship = result === null ? null : authorshipOf(result);
  // Unnarrowed: who wrote a line on the branch, even where "Since your message" shows it unchanged.
  const branch = shown && current && answer !== null ? authorshipOf(answer.result) : null;
  const questions = useCodeQuestions(threadRef?.environmentId ?? null);
  // Which files the filter keeps comes from the latest answer, even one a refresh is replacing, so
  // a narrowed diff does not flash every file while blame reruns.
  const latest =
    shown && answer !== null && answer.threadKey === threadKey
      ? authorshipOf(
          intervalPatch === null ? answer.result : narrowAuthorship(answer.result, intervalPatch),
        )
      : null;
  // Each thread's edit-tool files since the reviewed thread began: what a thread filter can say of
  // files no commit of its own holds (uncommitted, or committed under another thread).
  const edits = useEnvironmentQuery(
    shown && drawn && hash !== null
      ? revisionedQuery(
          loomReviewQueries.edits({
            environmentId: threadRef.environmentId,
            input: { threadId: threadRef.threadId, runId: null },
          }),
          `${hash}:${workspaceMutationId ?? ""}`,
        )
      : null,
  );
  const editors = new Map<string, Array<{ readonly key: string; readonly name: string }>>();
  for (const thread of edits.data?.threads ?? [])
    for (const path of thread.files)
      editors.set(path, [
        ...(editors.get(path) ?? []),
        {
          key: `thread:${thread.threadId}`,
          name: thread.threadId === threadRef?.threadId ? "this thread" : thread.title,
        },
      ]);
  const editedBy = (key: string, path: string) =>
    editors.get(path)?.some((editor) => editor.key === key) === true;
  const ownEdited = (path: string) =>
    threadRef !== null && editedBy(`thread:${threadRef.threadId}`, path);
  // An uncommitted file is the reviewed thread's to claim only when no other thread's edit tools
  // touched it since it began: a sibling may be editing a file it once changed and committed.
  const onlyOwnEdited = (path: string) => ownEdited(path) && editors.get(path)?.length === 1;
  const groupsByPath = new Map<string, Array<AuthorGroup>>();
  for (const group of latest?.groups ?? [])
    for (const path of group.files)
      groupsByPath.set(path, [...(groupsByPath.get(path) ?? []), group]);
  const groupsOf = (path: string) => groupsByPath.get(path) ?? [];
  /**
   * Whether a filter keeps a file. A thread's keeps the files a commit naming it alone wrote lines
   * in, and the committed files its edit tools changed: a squash or amend naming several threads,
   * or an orchestrator committing a child's document, leaves no commit naming the thread alone.
   * Shared commits are not enough on their own: one squash can name every child of a workstream.
   */
  const keeps = (key: string, path: string) => {
    const groups = groupsOf(path);
    if (key === NO_AUTHOR) return groups.length === 0;
    if (key === OWN_UNCOMMITTED)
      return groups.some((group) => group.kind === "uncommitted") && onlyOwnEdited(path);
    return (
      groups.some((group) => group.key === key) ||
      (key.startsWith("thread:") &&
        editedBy(key, path) &&
        groups.some((group) => group.kind !== "uncommitted"))
    );
  };
  // The thread's own filter holds with no answer yet, or none of its lines: an empty diff, not
  // everyone's lines. A failed first answer shows everything, with the error in the legend.
  const activeFilter =
    !shown || filter === null
      ? null
      : latest === null
        ? filter === ownKey && !query.error
          ? filter
          : null
        : filter === ownKey ||
            filter === NO_AUTHOR ||
            filter === OWN_UNCOMMITTED ||
            latest.groups.some((group) => group.key === filter)
          ? filter
          : null;
  // A layout effect, so stale marks are cleared in the commit that draws new rows, before paint.
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- restamps the viewer's already-rendered rows (DOM outside React) when the answer or filter changes
  useLayoutEffect(() => {
    stamps.update(
      authorship === null || branch === null
        ? null
        : {
            authorship,
            filter: activeFilter,
            takes: (group) => activeFilter !== null && takes(activeFilter, group),
            questions,
            branch,
          },
    );
  }, [stamps, authorship, activeFilter, questions, branch]);

  return {
    /** The toggle shows in a view that can have authors. */
    eligible,
    shown,
    error: shown ? query.error : null,
    authorship,
    /** The reply `authorship` was built from: commit subjects, thread roles and run times. */
    result,
    /** Live code questions, for the card's "asked here" rows: the stamps mark the same lines. */
    questions,
    /** The whole-branch authorship, unnarrowed by "Since your message"; null with `authorship`. */
    branch,
    /** The thread whose authorship this is. */
    threadRef,
    /** The base the answer was asked against, for the author card's line history. */
    baseRef,
    /** The shown diff's hash: the line history is re-asked when the content changes. */
    diffHash,
    filter: activeFilter,
    /** The reviewed child's own group key and title; null for a thread with no parent. */
    own: ownGroup,
    setFilter: (group: string | null) => {
      if (threadRef) useReviewBaselineStore.getState().setAuthorFilter(threadRef, group);
    },
    setOff: (next: boolean) => useReviewBaselineStore.getState().setAuthorshipOff(next),
    /** Whether the filter `key` keeps the file: what its chip counts and what pressing it shows. */
    keeps,
    isFileShown: (path: string) => activeFilter === null || keeps(activeFilter, path),
    /** Who changed an uncommitted file with edit tools since this thread began ("this thread" for it). */
    editorsOf: (path: string) => (editors.get(path) ?? []).map((editor) => editor.name),
    /** Whether the reviewed thread's edit tools changed the file. */
    ownEdited,
    /** Whether only the reviewed thread's edit tools changed the file since it began. */
    onlyOwnEdited,
    onPostRender: stamps.onPostRender,
    // Always appended: it paints only stamped rows, and a CSS change would re-render the viewer.
    css: AUTHORSHIP_CSS,
  };
}
