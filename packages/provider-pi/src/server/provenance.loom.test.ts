import { describe, expect, it } from "vite-plus/test";

import { AUTHOR_LABELS, authorLabel, isSlashCommand, labelledForModel } from "./provenance.loom.ts";

const base = {
  messageId: "message:1",
  creationSource: "server",
  loom: { humanAuthored: false },
} as const;

// A root kickoff without a sender is the server's own text (the `/handoff` and
// `/retro` drafters); only a kickoff that names its sender is another agent's brief.
describe("authorLabel — root kickoffs", () => {
  it("labels a server-written drafter kickoff as automation, not another agent's brief", () => {
    expect(
      authorLabel({
        ...base,
        text: "You are a handoff drafter…",
        createdBy: "agent",
        loom: { origin: "kickoff", humanAuthored: false },
        hasParent: false,
      }),
    ).toBe(AUTHOR_LABELS.automation);
  });

  it("labels a goal_handoff / goal_continue root brief with its sending agent", () => {
    for (const origin of [undefined, "kickoff"] as const) {
      expect(
        authorLabel({
          ...base,
          text: "## Charter",
          createdBy: "agent",
          creationSource: "mcp",
          senderThreadId: "thread:predecessor",
          loom: { origin, humanAuthored: false },
          hasParent: false,
        }),
      ).toBe(AUTHOR_LABELS.agentRoot("thread:predecessor"));
    }
  });

  it("labels a brief handed off from a linked machine with its sender there", () => {
    expect(
      authorLabel({
        ...base,
        text: "Check the NAS snapshots.",
        createdBy: "agent",
        creationSource: "mcp",
        linkedSender: { threadId: "thread:cockpit-root" },
        hasParent: false,
      }),
    ).toBe(
      "[Brief from another agent (thread thread:cockpit-root on another machine), not from the human]",
    );
  });

  it("still labels a child's kickoff as its parent's", () => {
    expect(
      authorLabel({
        ...base,
        text: "Your brief…",
        createdBy: "agent",
        loom: { origin: "kickoff", humanAuthored: false },
        hasParent: true,
      }),
    ).toBe(AUTHOR_LABELS.parent);
  });
});

// Only a real command bypasses the label: text that merely starts with a path is
// labelled, so a parent's "/home/x/y.ts is wrong" cannot read as the human's.
describe("slash-command bypass", () => {
  it("recognises commands and skill references, not paths", () => {
    for (const command of ["/compact", "/handoff fix the thing", "/skill:review the diff"])
      expect(isSlashCommand(command), command).toBe(true);
    for (const text of ["/home/carl/x.ts is wrong", "/tmp/out.json has 3 rows", "see /etc"])
      expect(isSlashCommand(text), text).toBe(false);
  });

  it("sends a parent's command bare but labels a parent's path-leading steer", () => {
    const parent = (text: string) =>
      labelledForModel({
        ...base,
        text,
        createdBy: "agent",
        creationSource: "mcp",
        senderThreadId: "thread:parent",
        loom: { origin: "orchestrator", humanAuthored: false },
        hasParent: true,
      });
    expect(parent("/skill:review the diff")).toBe("/skill:review the diff");
    expect(parent("/home/carl/x.ts is wrong")).toBe(
      `${AUTHOR_LABELS.parent}\n\n/home/carl/x.ts is wrong`,
    );
  });
});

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

  it("names the task and the thread whose agent wrote the prompt", () => {
    expect(fire("agent", "thread:scheduler")).toBe(
      "[Scheduled-task prompt (task scheduled-task:7c1e), written earlier by an agent in thread thread:scheduler]",
    );
    expect(fire("agent", "thread:woken")).toBe(
      "[Scheduled-task prompt (task scheduled-task:7c1e), written earlier by an agent in this thread]",
    );
  });

  it("names the task alone when no agent thread is on record", () => {
    expect(fire("agent", undefined)).toBe(
      "[Scheduled-task prompt (task scheduled-task:7c1e), written earlier by an agent]",
    );
    expect(fire("user", undefined)).toBe(
      "[Scheduled-task prompt (task scheduled-task:7c1e), written earlier by the human]",
    );
  });

  it("credits an agent that rewrote a person's task", () => {
    expect(fire("user", "thread:editor")).toBe(
      AUTHOR_LABELS.scheduledByAgent("scheduled-task:7c1e", "thread:editor"),
    );
  });
});
