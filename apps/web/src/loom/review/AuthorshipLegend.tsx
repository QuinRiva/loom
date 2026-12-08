/**
 * loom: the Diff panel's "Written by" row and the author chips on each file's header
 * (plans/diff-author-query/plan.mdx §4). A row chip narrows the diff to that author's files.
 */
import { UsersRoundIcon } from "lucide-react";

import { revisionedQuery } from "@t3tools/client-runtime/state/revisionedQuery";

import { InlineButton } from "../../components/ui/button";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { Toggle } from "../../components/ui/toggle";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../components/ui/tooltip";
import { useEnvironmentQuery } from "../../state/query";
import { AUTHOR_COLOURS, NEUTRAL_AUTHOR_COLOUR, type AuthorGroup } from "./authorship";
import { loomReviewQueries } from "./reviewQueries";
import { NO_AUTHOR, type useLoomAuthorship } from "./useLoomAuthorship";

type LoomAuthorship = ReturnType<typeof useLoomAuthorship>;

const colourOf = (group: AuthorGroup) =>
  group.slot === null ? NEUTRAL_AUTHOR_COLOUR : AUTHOR_COLOURS[group.slot];

function AuthorDot({ group }: { group: AuthorGroup }) {
  return (
    <span
      aria-hidden
      className="size-2 shrink-0 rounded-full"
      style={
        group.kind === "uncommitted"
          ? { border: `1.5px dashed ${colourOf(group)}` }
          : { backgroundColor: colourOf(group) }
      }
    />
  );
}

/** The toolbar's Authors toggle, beside Hide test files. */
export function AuthorshipToggle({ authors }: { authors: LoomAuthorship }) {
  if (!authors.eligible) return null;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Toggle
            aria-label={authors.shown ? "Hide authors" : "Show authors"}
            variant="ghost"
            size="sm"
            pressed={authors.shown}
            onPressedChange={(pressed) => authors.setOff(!pressed)}
          />
        }
      >
        <UsersRoundIcon className="size-3.5" />
      </TooltipTrigger>
      <TooltipPopup side="top">
        {authors.shown ? "Hide who wrote each change" : "Show who wrote each change"}
      </TooltipPopup>
    </Tooltip>
  );
}

/** `paths` are the files the shown diff lists: a "Since your message" view lists fewer than the branch. */
export function AuthorshipLegend({
  authors,
  paths,
}: {
  authors: LoomAuthorship;
  paths: ReadonlySet<string>;
}) {
  if (!authors.shown) return null;
  const { authorship, own } = authors;
  const groups = (authorship?.groups ?? []).flatMap((group) => {
    const files = [...group.files].filter((path) => paths.has(path)).length;
    return files > 0 ? [{ group, files }] : [];
  });
  // A child narrowed to its own lines with none here still shows its chip, the way back to everyone.
  const ownChip =
    authorship !== null &&
    own !== null &&
    authors.filter === own.key &&
    !groups.some(({ group }) => group.key === own.key);
  return (
    <>
      <div className="flex h-8 shrink-0 items-center gap-1 overflow-x-auto border-b border-border/70 px-3 text-2xs text-muted-foreground">
        <span className="shrink-0 pe-1">Written by</span>
        {ownChip ? (
          <Toggle
            variant="pill"
            size="xs"
            pressed
            onPressedChange={() => authors.setFilter(null)}
            aria-label={`Show every author's changes, not only ${own.title}'s`}
          >
            <span className="max-w-48 truncate">{own.title}</span>
            <span className="tabular-nums opacity-70">0</span>
          </Toggle>
        ) : null}
        {authorship === null ? (
          <span className="truncate">
            {authors.error
              ? `Authors unavailable: ${authors.error}`
              : "Finding who wrote these lines…"}
          </span>
        ) : groups.length === 0 ? (
          ownChip ? null : (
            <span className="truncate">no added lines here to attribute</span>
          )
        ) : (
          groups.map(({ group, files }) => (
            <Toggle
              key={group.key}
              variant="pill"
              size="xs"
              pressed={authors.filter === group.key}
              onPressedChange={(pressed) => authors.setFilter(pressed ? group.key : null)}
              aria-label={`Show only ${group.label}'s changes`}
            >
              <AuthorDot group={group} />
              <span className="max-w-48 truncate">{group.label}</span>
              <span className="tabular-nums opacity-70">{files}</span>
            </Toggle>
          ))
        )}
        {authors.filter === NO_AUTHOR ? (
          <Toggle
            variant="pill"
            size="xs"
            pressed
            onPressedChange={() => authors.setFilter(null)}
            aria-label="Show every author's changes"
          >
            <span>author not known</span>
          </Toggle>
        ) : null}
        {authorship?.incomplete ? (
          <span className="shrink-0 ps-1">· partial: some files were not checked</span>
        ) : null}
      </div>
      <UncommittedApart authors={authors} paths={paths} />
      <UnattributedApart authors={authors} paths={paths} />
    </>
  );
}

/**
 * Under a thread's filter, the uncommitted files it hides. In a shared checkout no commit says
 * whose they are, so each names only the threads whose edit tools changed it while the reviewed
 * thread has existed; a command's edit leaves no such record.
 */
function UncommittedApart({
  authors,
  paths,
}: {
  authors: LoomAuthorship;
  paths: ReadonlySet<string>;
}) {
  const group = authors.authorship?.groups.find((candidate) => candidate.kind === "uncommitted");
  const files = [...(group?.files ?? [])].filter((path) => paths.has(path));
  const { threadRef } = authors;
  const listed =
    group !== undefined && threadRef !== null && authors.filter?.startsWith("thread:") === true;
  const edits = useEnvironmentQuery(
    listed && files.length > 0
      ? revisionedQuery(
          loomReviewQueries.edits({
            environmentId: threadRef.environmentId,
            input: { threadId: threadRef.threadId, runId: null },
          }),
          authors.diffHash ?? "",
        )
      : null,
  );
  if (!listed || files.length === 0) return null;
  const editorsOf = (path: string) =>
    (edits.data?.threads ?? [])
      .filter((thread) => thread.files.includes(path))
      .map((thread) => (thread.threadId === threadRef.threadId ? "this thread" : thread.title));
  // Files with an edit-tool record first: they are the ones a name can be put to.
  const ordered = files.toSorted(
    (left, right) => Number(editorsOf(left).length === 0) - Number(editorsOf(right).length === 0),
  );
  return (
    <div className="flex h-8 shrink-0 items-center gap-3 overflow-x-auto border-b border-border/70 px-3 text-2xs text-muted-foreground">
      <span className="shrink-0">Uncommitted, no author yet</span>
      {ordered.slice(0, 4).map((path) => {
        const editors = editorsOf(path);
        return (
          <SharedTooltipTrigger
            key={path}
            render={<span className="inline-flex min-w-0 shrink-0 items-center gap-1" />}
            label={
              <span className="whitespace-pre-line">
                {editors.length > 0
                  ? `${path}\nChanged with edit tools by ${editors.join(", ")}`
                  : `${path}\nNo edit-tool record: changed by a command, or before this thread`}
              </span>
            }
          >
            <AuthorDot group={group} />
            <span className="max-w-40 truncate">{path.split("/").at(-1)}</span>
            {editors.length > 0 ? (
              <span className="max-w-40 truncate opacity-70">{editors.join(", ")}</span>
            ) : null}
          </SharedTooltipTrigger>
        );
      })}
      {files.length > 4 ? <span className="shrink-0">+{files.length - 4}</span> : null}
      <InlineButton onClick={() => authors.setFilter(group.key)}>Show</InlineButton>
    </div>
  );
}

/**
 * Under a thread's filter, the shown files no author holds: blame names who wrote a line, so a file
 * whose change only removes lines (a deletion, a clean-up) or that blame skipped has none. Listed
 * so the narrowed view never silently drops a child's deletions, and never claimed as its own.
 */
function UnattributedApart({
  authors,
  paths,
}: {
  authors: LoomAuthorship;
  paths: ReadonlySet<string>;
}) {
  const groups = authors.authorship?.groups;
  if (groups === undefined || authors.filter?.startsWith("thread:") !== true) return null;
  const files = [...paths].filter((path) => groups.every((group) => !group.files.has(path)));
  if (files.length === 0) return null;
  return (
    <div className="flex h-8 shrink-0 items-center gap-3 overflow-x-auto border-b border-border/70 px-3 text-2xs text-muted-foreground">
      <span className="shrink-0">Only lines removed (or binary), author not known</span>
      {files.slice(0, 4).map((path) => (
        <SharedTooltipTrigger
          key={path}
          render={<span className="max-w-40 shrink-0 truncate" />}
          label={path}
        >
          {path.split("/").at(-1)}
        </SharedTooltipTrigger>
      ))}
      {files.length > 4 ? <span className="shrink-0">+{files.length - 4}</span> : null}
      <InlineButton onClick={() => authors.setFilter(NO_AUTHOR)}>Show</InlineButton>
    </div>
  );
}

/** The authors with lines in one file; the only label for a hunk that starts at line 1. */
export function AuthorshipFileChips({ authors, path }: { authors: LoomAuthorship; path: string }) {
  const groups = authors.authorship?.groups.filter((group) => group.files.has(path)) ?? [];
  if (groups.length === 0) return null;
  return (
    <span className="ms-1 inline-flex min-w-0 items-center gap-2 text-2xs text-muted-foreground">
      {groups.slice(0, 2).map((group) => (
        <span key={group.key} className="inline-flex min-w-0 items-center gap-1">
          <AuthorDot group={group} />
          <span className="max-w-32 truncate">{group.label}</span>
        </span>
      ))}
      {groups.length > 2 ? <span>+{groups.length - 2}</span> : null}
    </span>
  );
}

/** The whole-file view's header row: every thread with lines in the file shown. */
export function AuthorshipFileRow({ authors, path }: { authors: LoomAuthorship; path: string }) {
  if (!authors.shown) return null;
  const groups = authors.authorship?.groups.filter((group) => group.files.has(path)) ?? [];
  return (
    <div className="flex h-8 shrink-0 items-center gap-3 overflow-x-auto border-b border-border/70 px-3 text-2xs text-muted-foreground">
      <span className="shrink-0">Written by</span>
      {authors.authorship === null ? (
        <span className="truncate">
          {authors.error
            ? `Authors unavailable: ${authors.error}`
            : "Finding who wrote these lines…"}
        </span>
      ) : groups.length === 0 ? (
        <span className="truncate">no thread on this branch, as far as is known</span>
      ) : (
        groups.map((group) => (
          <span key={group.key} className="inline-flex min-w-0 shrink-0 items-center gap-1">
            <AuthorDot group={group} />
            <span className="max-w-48 truncate">{group.label}</span>
          </span>
        ))
      )}
      {authors.authorship?.incomplete ? (
        <span className="shrink-0">· partial: some files were not checked</span>
      ) : null}
    </div>
  );
}
