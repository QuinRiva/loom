import { ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { LoomHumanStep } from "@t3tools/contracts/orchestrationV2.loom";
import { describe, expect, it } from "@effect/vitest";

import * as Story from "../testkit/story/Story.ts";

const { Shell } = Story;

const step: LoomHumanStep = {
  stepId: "step-1",
  threadId: ThreadId.make("thread-1"),
  projectId: ProjectId.make("project-1"),
  threadTitle: "Office heating times",
  text: "Reload the automations.",
  state: "open",
  listedAt: "2026-12-28T10:00:00.000Z",
  stateAt: "2026-12-28T10:00:00.000Z",
};
const list = (...steps: ReadonlyArray<LoomHumanStep>) =>
  ({ kind: "human-steps.open", steps }) as const;

describe("Loom: the open steps on the shell stream", () => {
  it.effect(
    "holds each list whole, and after a reconnect trusts none until its own arrives",
    () => {
      const box = Shell.box("env-human-steps");
      const expectHeld = (label: string, held: unknown) =>
        Shell.expectState(box, label, (state) => {
          expect(state.humanSteps).toEqual(held);
        });
      return Story.make({ name: "shell-human-steps", hosts: [box] })(
        Shell.open(box),
        Shell.acceptSub(box, { match: { humanSteps: true } }),
        Shell.push(box, Shell.snapshot(1), Shell.synced()),
        Shell.expectLive(box, { sequence: 1 }),
        expectHeld("nothing is held before the server sends a list", undefined),

        Shell.push(box, list(step), Shell.threadRemoved(2, "no-such-thread")),
        Shell.expectLive(box, { sequence: 2 }),
        expectHeld("the list is held", { steps: [step], current: true }),

        // Showing the tab again resubscribes on the same socket, which already had every change.
        Story.Network.wakeup("application-active"),
        Shell.acceptSub(box, { match: { humanSteps: true } }),
        expectHeld("a resubscribe leaves it trusted", { steps: [step], current: true }),
        Shell.push(box, Shell.synced(), list(step)),
        Shell.expectLive(box, { sequence: 2 }),

        Shell.reconnect(box, { minGeneration: 2 }),
        Shell.acceptSub(box, { match: { humanSteps: true } }),
        Shell.push(box, Shell.synced(), Shell.threadRemoved(3, "no-such-thread")),
        Shell.expectLive(box, { sequence: 3 }),
        expectHeld("the old list stays, marked out of date", { steps: [step], current: false }),

        Shell.push(box, list(), Shell.threadRemoved(4, "no-such-thread")),
        Shell.expectLive(box, { sequence: 4 }),
        expectHeld("the new list replaces it", { steps: [], current: true }),
      );
    },
  );
});
