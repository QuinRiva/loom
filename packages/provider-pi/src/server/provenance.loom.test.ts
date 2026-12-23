import { describe, expect, it } from "vite-plus/test";

import { AUTHOR_LABELS, authorLabel } from "./provenance.loom.ts";

const base = {
  messageId: "message:1",
  creationSource: "server",
  loom: { humanAuthored: false },
} as const;

// A scheduled fire names its task, and the thread whose agent wrote the prompt when one did.
describe("authorLabel — scheduled-task fires", () => {
  const fire = (
    createdBy: "user" | "agent",
    promptAuthorThreadId: string | undefined,
    threadId = "thread:woken",
  ) =>
    authorLabel({
      ...base,
      text: "Check the backfill.",
      createdBy,
      creationSource: "mcp",
      scheduledTaskId: "scheduled-task:7c1e",
      loom: { humanAuthored: false, promptAuthorThreadId },
      hasParent: false,
      threadId,
    });

  it("credits an agent that rewrote a person's task", () => {
    expect(fire("user", "thread:editor")).toBe(
      AUTHOR_LABELS.scheduledByAgent("scheduled-task:7c1e", "thread:editor"),
    );
  });
});
