import { T, useGT, useMessages, Var } from "gt-react"; // loom: Var for the sub-thread line
import { searchMatchHintLabel } from "@t3tools/shared/paletteSearchCopy";
import {
  findSearchTokenRanges,
  splitSearchText,
  type SearchMatchHint,
  type SearchRange,
} from "@t3tools/shared/paletteSearch";
// loom: every indexed source, labelled, and the sub-thread line
import {
  threadSearchExcerptLabel,
  threadSearchMatchedSubThreadTitle,
} from "@t3tools/client-runtime/state/loom/threadSearch";
import type { OrchestrationThreadSearchMatch } from "@t3tools/contracts/threadSearch";
import { cn } from "~/lib/utils";
import { markdownProseDirection, textDirection } from "~/textDirection";

/** `text` with each range in semibold foreground. */
function HighlightedSearchText(props: {
  text: string;
  ranges: ReadonlyArray<SearchRange>;
  direction: ReturnType<typeof textDirection>;
}) {
  return (
    <bdi className="min-w-0 truncate" dir={props.direction}>
      {splitSearchText(props.text, props.ranges).map((part) =>
        part.highlighted ? (
          <mark className="bg-transparent font-semibold text-foreground" key={part.start}>
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </bdi>
  );
}

/** Why a row matched when its title does not show it: the field and its match. */
export function SearchMatchHintLine(props: { hint: SearchMatchHint }) {
  const gt = useGT();
  const messages = useMessages();
  return (
    <span className="flex min-w-0 gap-1 text-xs text-muted-foreground/85">
      <span className="shrink-0 text-muted-foreground/70">
        {gt`${{ label: searchMatchHintLabel(props.hint.field, messages) }}:`}
      </span>
      <HighlightedSearchText
        text={props.hint.text}
        ranges={props.hint.ranges}
        direction={textDirection(props.hint.text)}
      />
    </span>
  );
}

export function ThreadSearchMatchExcerpt(props: {
  // loom: every indexed source, plus the sub-thread that produced the hit
  match: Pick<
    OrchestrationThreadSearchMatch,
    "source" | "snippet" | "matchedThreadId" | "matchedThreadTitle"
  > & { readonly query: string };
}) {
  // loom: a hit on the root's own title has no label; the row already shows the title
  const label = threadSearchExcerptLabel(props.match);
  if (label === null) return null;
  const isUser = props.match.source === "user";
  // loom: the sub-thread gets its own line so its title never crowds out the matched words
  const subThreadTitle = threadSearchMatchedSubThreadTitle(props.match);
  return (
    <>
      <span className="flex min-w-0 gap-1 text-xs text-muted-foreground/85">
        <span
          className={cn("shrink-0", isUser ? "text-info-foreground" : "text-success-foreground")}
        >
          {label /* loom: every indexed source */}
        </span>
        <HighlightedSearchText
          text={props.match.snippet}
          ranges={findSearchTokenRanges(props.match.snippet, props.match.query)}
          direction={markdownProseDirection(props.match.snippet)}
        />
      </span>
      {subThreadTitle === null ? null : (
        <span className="truncate text-xs text-muted-foreground/60">
          <T>
            Sub-thread: <Var>{subThreadTitle}</Var>
          </T>
        </span>
      )}
    </>
  );
}
