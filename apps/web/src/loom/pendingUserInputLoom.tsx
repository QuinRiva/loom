/**
 * loom: additions to upstream's RuntimeRequest panel so a question read cold is answerable: its
 * age, also read by the sidebar and the open-questions rail.
 */

import { useNowMinute } from "../hooks/useNowMinute";
import { parseTimestampDate } from "../timestampFormat";

// Apart from the hook below: inside it, this arithmetic makes the React Compiler skip the hook.
function minuteAge(iso: string, nowMs: number): string | null | undefined {
  const asked = parseTimestampDate(iso);
  if (asked === null) return undefined;
  const minutes = Math.floor((nowMs - asked.getTime()) / 60_000);
  if (minutes < 1) return null;
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}

/**
 * S4 — a question's age on the shared minute clock: undefined when
 * unparseable, null under a minute, else "4m" / "3h" / "2d". The clock's value
 * feeds the label so the React Compiler cannot memoise it stale; minute
 * resolution, so it reads up to a minute low.
 */
function useMinuteAge(iso: string): string | null | undefined {
  return minuteAge(iso, Date.parse(`${useNowMinute()}:00Z`));
}

/** The sidebar Input label's suffix: how long the question has waited ("· 3h"). */
export function PendingQuestionWaitAge({ since }: { since: string }) {
  const age = useMinuteAge(since);
  return age === undefined ? null : <span className="font-normal">· {age ?? "now"}</span>;
}

/** "asked 3h ago" in the question panel's header. */
export function PendingQuestionAge({ createdAt }: { createdAt: string }) {
  const age = useMinuteAge(createdAt);
  return age === undefined ? null : (
    <span className="shrink-0 text-3xs text-muted-foreground tabular-nums">
      asked {age === null ? "just now" : `${age} ago`}
    </span>
  );
}
