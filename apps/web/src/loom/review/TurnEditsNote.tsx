/**
 * loom: a single turn's diff is a snapshot of the whole checkout, so it holds any edit another
 * thread made there during the turn (plans/sub-thread-diffs-and-isolation/intent.mdx §2). This
 * row names those threads and the shown files their edit tools changed; it hides nothing, since a
 * command's edit has no record and hiding by record would sometimes hide the thread's own work.
 */
import type { RunId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";

import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { useEnvironmentQuery } from "../../state/query";
import { loomReviewQueries } from "./reviewQueries";

export function TurnEditsNote({
  threadRef,
  runId,
  paths,
}: {
  threadRef: ScopedThreadRef | null;
  runId: RunId | null;
  /** The files the turn's diff shows. */
  paths: ReadonlySet<string>;
}) {
  const edits = useEnvironmentQuery(
    threadRef !== null && runId !== null
      ? loomReviewQueries.edits({
          environmentId: threadRef.environmentId,
          input: { threadId: threadRef.threadId, runId },
        })
      : null,
  );
  const others = (edits.data?.threads ?? []).flatMap((thread) => {
    const files = thread.files.filter((path) => paths.has(path));
    return thread.threadId !== threadRef?.threadId && files.length > 0 ? [{ thread, files }] : [];
  });
  if (others.length === 0) return null;
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-border/70 bg-muted/40 px-3 py-1.5 text-2xs text-muted-foreground">
      <span className="shrink-0">Also edited during this turn by</span>
      {others.map(({ thread, files }) => (
        <span key={thread.threadId} className="inline-flex min-w-0 items-center gap-1">
          <span className="max-w-48 truncate font-medium text-foreground/80">{thread.title}</span>
          <SharedTooltipTrigger
            render={<span className="min-w-0 truncate" />}
            label={<span className="whitespace-pre-line">{files.join("\n")}</span>}
          >
            {files
              .slice(0, 3)
              .map((path) => path.split("/").at(-1))
              .join(", ")}
            {files.length > 3 ? ` +${files.length - 3}` : ""}
          </SharedTooltipTrigger>
        </span>
      ))}
    </div>
  );
}
