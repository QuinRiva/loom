import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { ArchiveIcon } from "lucide-react";
import { useMessages } from "gt-react";
import { useState } from "react";

import { ThreadStatusLine } from "../components/chat/ThreadStatusLine";
import { useNowMinute } from "../hooks/useNowMinute";
import { useThreadActions } from "../hooks/useThreadActions";
import { formatRelativeTimeLabel } from "@t3tools/client-runtime/relative-time";

/**
 * An archived root opened from thread search reads as archived, with the way
 * back to working on it beside the label; opening it never unarchives it.
 */
export function ArchivedThreadStatusLine(props: {
  readonly threadRef: ScopedThreadRef;
  readonly archivedAt: string;
  readonly disabled: boolean;
}) {
  const { unarchiveThread } = useThreadActions();
  const messages = useMessages();
  // Owns its clock, as upstream's status lines do, so ChatView does not re-render each minute.
  const nowMinute = useNowMinute();
  const [isUnarchiving, setIsUnarchiving] = useState(false);
  return (
    <ThreadStatusLine
      icon={<ArchiveIcon />}
      label={`Archived ${formatRelativeTimeLabel(props.archivedAt, messages)}`}
      clockMinute={nowMinute}
      actionLabel={isUnarchiving ? "Unarchiving..." : "Unarchive"}
      actionDisabled={props.disabled || isUnarchiving}
      onAction={() => {
        setIsUnarchiving(true);
        void unarchiveThread(props.threadRef).finally(() => setIsUnarchiving(false));
      }}
    />
  );
}
