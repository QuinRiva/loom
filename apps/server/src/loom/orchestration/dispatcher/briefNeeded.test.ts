/** Brief-needed eligibility, clock, ladder and notice, ported from V1's tests and retyped onto the sidecar. */
import { assert, describe, it } from "@effect/vitest";
import { IsoDateTime, type LoomThreadWorkstream, ProjectId, ThreadId } from "@t3tools/contracts";

import { emptyWorkstream } from "../../projection/LoomStore.ts";
import { BRIEF_NEEDED_ATTENTION_MS, briefNeededAttentionParentIds } from "./briefNeeded.ts";

const iso = (hour: number) =>
  IsoDateTime.make(`2026-06-24T${String(hour).padStart(2, "0")}:00:00.000Z`);
const node = (id: string, patch: Partial<LoomThreadWorkstream> = {}) => ({
  ...emptyWorkstream({
    threadId: ThreadId.make(id),
    projectId: ProjectId.make("p"),
    parentThreadId: ThreadId.make("parent-1"),
    rootThreadId: ThreadId.make("parent-1"),
    at: iso(0),
  }),
  ...patch,
  id: ThreadId.make(id),
});
type Node = ReturnType<typeof node>;
const map = (nodes: ReadonlyArray<Node>) => new Map(nodes.map((n) => [n.id, n]));

describe("briefNeededAttentionParentIds", () => {
  const now = Date.parse(iso(0)) + BRIEF_NEEDED_ATTENTION_MS;
  it("flags the parent at 24 h and self-clears when the node is briefed, held or finished", () => {
    const aged = node("c");
    assert.deepEqual([...briefNeededAttentionParentIds([aged], map([aged]), now)], ["parent-1"]);
    assert.equal(briefNeededAttentionParentIds([aged], map([aged]), now - 1).size, 0);
    for (const exit of [
      { kickoffBriefPath: "/b.md" },
      { held: true },
      { outcome: "cancelled" as const },
    ]) {
      const t = node("c", exit);
      assert.equal(briefNeededAttentionParentIds([t], map([t]), now).size, 0);
    }
  });
});
