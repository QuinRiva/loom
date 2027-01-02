import type { ComposerThreadItem } from "@t3tools/client-runtime/composerThreadItems";
import { isListedThread } from "@t3tools/client-runtime/state/loom/sideThread";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";

import { basenameOfPath } from "../pierre-icons";

/** Max threads the `!` menu lists (titles are non-unique). */
const THREAD_MENTION_MATCH_LIMIT = 8;

/**
 * The `!` thread-reference menu: threads whose title contains the whole query, case-insensitively,
 * prefix matches first, then most recent. Only the composer's environment is listed, because the
 * agent reads threads from its own server; unattended side threads (`/handoff` drafters) stay hidden. Titles are
 * non-unique, so each item's description is `role · outcome · branch`.
 */
export const matchThreadMentionItems = (input: {
  shells: ReadonlyArray<EnvironmentThreadShell>;
  environmentId: EnvironmentId;
  excludeThreadId: ThreadId | null;
  query: string;
}): ComposerThreadItem[] => {
  const query = input.query.trim().toLowerCase();
  return input.shells
    .filter(
      (shell) =>
        shell.environmentId === input.environmentId &&
        shell.id !== input.excludeThreadId &&
        shell.title.trim().length > 0 &&
        isListedThread(shell.source),
    )
    .flatMap((shell) => {
      const rank = shell.title.toLowerCase().indexOf(query);
      return rank < 0 ? [] : [{ shell, rank }];
    })
    .sort((a, b) => a.rank - b.rank || b.shell.updatedAt.localeCompare(a.shell.updatedAt))
    .slice(0, THREAD_MENTION_MATCH_LIMIT)
    .map(({ shell }) => ({
      id: `thread:${shell.environmentId}:${shell.id}`,
      type: "thread",
      thread: { environmentId: shell.environmentId, threadId: shell.id },
      label: shell.title,
      description: [
        shell.source.workstream?.role,
        shell.source.workstream?.outcome,
        shell.branch ?? (shell.worktreePath ? basenameOfPath(shell.worktreePath) : null),
      ]
        .filter(Boolean)
        .join(" · "),
      matchedByTypo: false,
    }));
};
