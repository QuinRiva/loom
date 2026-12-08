/**
 * loom: the Diff panel's "Written by" row and the author chips on each file's header
 * (plans/diff-author-query/plan.mdx §4). A row chip narrows the diff to that author's files.
 */
import { UsersRoundIcon } from "lucide-react";

import { InlineButton } from "../../components/ui/button";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { Toggle } from "../../components/ui/toggle";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../components/ui/tooltip";
import { AUTHOR_COLOURS, NEUTRAL_AUTHOR_COLOUR, type AuthorGroup } from "./authorship";
import { NO_AUTHOR, OWN_UNCOMMITTED, type useLoomAuthorship } from "./useLoomAuthorship";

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
  // A chip counts the files pressing it shows: a thread's adds the committed files its edit tools
  // changed, so a file can count under several chips.
  const count = (key: string) => [...paths].filter((path) => authors.keeps(key, path)).length;
  const groups = (authorship?.groups ?? []).flatMap((group) =>
    [...group.files].some((path) => paths.has(path)) ? [{ group, files: count(group.key) }] : [],
  );
  // A child with no commit of its own alone still shows its chip: pressed, it is the way back to
  // everyone; unpressed, the way to the files its shared commits and its edit tools changed.
  const ownFiles = own === null ? 0 : count(own.key);
  const ownChip =
    authorship !== null &&
    own !== null &&
    (authors.filter === own.key || ownFiles > 0) &&
    !groups.some(({ group }) => group.key === own.key);
  const special =
    authors.filter === NO_AUTHOR
      ? "author not known"
      : authors.filter === OWN_UNCOMMITTED
        ? "uncommitted, edited only by this thread"
        : null;
  return (
    <>
      <div className="flex h-8 shrink-0 items-center gap-1 overflow-x-auto border-b border-border/70 px-3 text-2xs text-muted-foreground">
        <span className="shrink-0 pe-1">Written by</span>
        {ownChip ? (
          <Toggle
            variant="pill"
            size="xs"
            pressed={authors.filter === own.key}
            onPressedChange={(pressed) => authors.setFilter(pressed ? own.key : null)}
            aria-label={`Show only ${own.title}'s changes`}
          >
            <span className="max-w-48 truncate">{own.title}</span>
            <span className="tabular-nums opacity-70">{ownFiles}</span>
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
        {special === null ? null : (
          <Toggle
            variant="pill"
            size="xs"
            pressed
            onPressedChange={() => authors.setFilter(null)}
            aria-label="Show every author's changes"
          >
            <span>{special}</span>
          </Toggle>
        )}
        {authorship?.incomplete ? (
          <span className="shrink-0 ps-1">· partial: some files were not checked</span>
        ) : null}
      </div>
      <CommittedElsewhere authors={authors} paths={paths} />
      <UncommittedApart authors={authors} paths={paths} />
      <UnattributedApart authors={authors} paths={paths} />
    </>
  );
}

/**
 * Under the reviewed thread's own filter, the files it shows only because the thread's edit tools
 * changed them: no commit naming it alone wrote their lines (a squash or amend naming several
 * threads, or an orchestrator committing a child's document), so their lines carry those names.
 */
function CommittedElsewhere({
  authors,
  paths,
}: {
  authors: LoomAuthorship;
  paths: ReadonlySet<string>;
}) {
  const { own, authorship } = authors;
  if (own === null || authorship === null || authors.filter !== own.key) return null;
  const files = [...paths].filter(
    (path) =>
      authors.keeps(own.key, path) &&
      !authorship.groups.some((group) => group.files.has(path) && group.key === own.key),
  );
  if (files.length === 0) return null;
  return (
    <div className="flex h-8 shrink-0 items-center gap-3 overflow-x-auto border-b border-border/70 px-3 text-2xs text-muted-foreground">
      <span className="shrink-0">
        Its edit tools changed these; their commits name other threads too, or only others
      </span>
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
    </div>
  );
}

/**
 * Under a thread's filter, the uncommitted files it hides. In a shared checkout no commit says
 * whose they are, so each names only the threads whose edit tools changed it while the reviewed
 * thread has existed; a command's edit leaves no such record. The reviewed thread's own come first.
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
  if (group === undefined || authors.filter?.startsWith("thread:") !== true || files.length === 0)
    return null;
  const rank = (path: string) =>
    authors.onlyOwnEdited(path)
      ? 0
      : authors.ownEdited(path)
        ? 1
        : authors.editorsOf(path).length > 0
          ? 2
          : 3;
  const ordered = files.toSorted((left, right) => rank(left) - rank(right));
  const owned = files.filter(authors.onlyOwnEdited).length;
  return (
    <div className="flex h-8 shrink-0 items-center gap-3 overflow-x-auto border-b border-border/70 px-3 text-2xs text-muted-foreground">
      <span className="shrink-0">Uncommitted, no author yet</span>
      {ordered.slice(0, 4).map((path) => {
        const editors = authors.editorsOf(path);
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
      {owned > 0 ? (
        <InlineButton onClick={() => authors.setFilter(OWN_UNCOMMITTED)}>
          Show the {owned} only it edited
        </InlineButton>
      ) : null}
      <InlineButton onClick={() => authors.setFilter(group.key)}>
        {owned > 0 ? "Show all" : "Show"}
      </InlineButton>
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
      <span className="shrink-0">
        {authors.authorship?.incomplete
          ? "No author found: only lines removed, or not checked (too many files)"
          : "Only lines removed (or binary), author not known"}
      </span>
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
