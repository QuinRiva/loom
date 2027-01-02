/**
 * `mcp__t3-code__thread_search`: one `ThreadSearch` call, each root hit joined with its goal's
 * title and the report of the thread that matched (the sub-thread when one did, else the root).
 * `linked_thread_search` (`linked.ts`) runs the same search on a linked machine.
 */
import { ProjectId } from "@t3tools/contracts/baseSchemas";
import type { LoomLinkSearchInput } from "@t3tools/contracts/loomLink.loom";
import * as Effect from "effect/Effect";

import * as LoomStore from "../../../../loom/projection/LoomStore.ts";
import * as ThreadSearch from "../../../../orchestration-v2/ThreadSearch.ts";
import type { LoomToolInput } from "../defs.ts";
import { renderThreadSearch } from "../render.ts";
import { asToolError } from "./shared.ts";

/** This machine's hits for a trimmed query, each with its goal's title and report path. */
export const searchThreadRows = Effect.fn("LoomToolkit.searchThreadRows")(function* (
  input: LoomLinkSearchInput,
) {
  const store = yield* LoomStore.LoomStoreV2;
  const { matches } = yield* asToolError(
    (yield* ThreadSearch.ThreadSearch).search({
      query: input.query,
      limit: input.limit ?? 10,
      includeArchived: input.includeArchived ?? true,
      // Carl's ruling: an agent searches sub-threads too; the human surfaces default to roots.
      scope: "all",
      ...(input.projectId === undefined ? {} : { projectId: ProjectId.make(input.projectId) }),
    }),
  );
  return yield* asToolError(
    Effect.forEach(
      matches,
      (match) =>
        Effect.gen(function* () {
          const root = yield* store.getWorkstream(match.threadId);
          const matched =
            match.matchedThreadId === null
              ? root
              : yield* store.getWorkstream(match.matchedThreadId);
          const goal = root?.goalId ? yield* store.goals.get(root.goalId) : null;
          return {
            match,
            goalTitle: goal?.title ?? null,
            reportPath: matched?.reportPath ?? null,
          };
        }),
      { concurrency: 8 },
    ),
  );
});

export const threadSearch = Effect.fn("LoomToolkit.threadSearch")(function* (
  input: LoomToolInput<"thread_search">,
) {
  const query = input.query.trim();
  return renderThreadSearch(query, yield* searchThreadRows({ ...input, query }));
});
