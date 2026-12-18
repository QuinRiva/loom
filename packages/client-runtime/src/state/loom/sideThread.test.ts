import { DOCUMENT_QUERY_ROLE, HANDOFF_DRAFTER_ROLE, ThreadId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { workstreamFields, workstreamShell } from "./loomTestFixtures.ts";
import {
  hostedThreadIds,
  isListedThread,
  isSubRow,
  isTopLevelRow,
  presentationParentsOf,
} from "./sideThread.ts";

const root = (id: string) =>
  workstreamShell(
    workstreamFields(id, { parentThreadId: null, rootThreadId: ThreadId.make(id), role: null }),
  );
const side = (
  id: string,
  anchor: string,
  role: string,
  attention: ReadonlyArray<"needs_guidance"> = [],
) =>
  workstreamShell(
    workstreamFields(id, {
      parentThreadId: null,
      rootThreadId: ThreadId.make(id),
      role,
      forkFromThreadId: ThreadId.make(anchor),
      attention,
    }),
  );

const hostedOf = (...shells: ReturnType<typeof root>[]) =>
  hostedThreadIds(presentationParentsOf(shells));

describe("side-thread row rules", () => {
  it("hides a healthy drafter everywhere and lists it once it is flagged", () => {
    const drafter = side("drafter-1", "author", HANDOFF_DRAFTER_ROLE);
    const hosted = hostedOf(root("author"), drafter);
    expect(isTopLevelRow(drafter, hosted)).toBe(false);
    expect(isSubRow(drafter, hosted)).toBe(false);
    expect(isListedThread(drafter)).toBe(false);
    expect(
      isListedThread(side("drafter-2", "author", HANDOFF_DRAFTER_ROLE, ["needs_guidance"])),
    ).toBe(true);
    expect(isListedThread(side("query-1", "author", DOCUMENT_QUERY_ROLE))).toBe(true);
  });
});
