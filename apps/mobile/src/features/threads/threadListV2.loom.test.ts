import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import {
  EnvironmentId,
  ProviderInstanceId,
  ThreadId,
  type LoomThreadShellFields,
} from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { makeThreadShellFixture } from "../../test-fixtures";
import {
  buildThreadListV2Items,
  resolveThreadListV2RowStatus,
  resolveThreadListV2Status,
} from "./threadListV2";

const NOW = "2026-06-02T00:00:00.000Z";
const running = {
  status: "running" as const,
  activeRunId: null,
  providerInstanceId: ProviderInstanceId.make("codex"),
  providerName: "Codex",
  lastError: null,
  updatedAt: NOW,
};

function workingThread(id: string, flagged: boolean): EnvironmentThreadShell {
  const thread = makeThreadShellFixture({
    environmentId: EnvironmentId.make("environment-1"),
    id: ThreadId.make(id),
    title: id,
    runtime: running,
  });
  if (!flagged) return thread;
  // rowAttentionOf reads only the sidecar's attention list.
  const workstream = { attention: ["needs_guidance"] } as Partial<LoomThreadShellFields>;
  return {
    ...thread,
    source: { ...thread.source, workstream: workstream as LoomThreadShellFields },
  };
}

describe("Loom attention on phone thread rows (3d-3)", () => {
  it("shows a Loom flag in place of Working", () => {
    expect(resolveThreadListV2Status(workingThread("plain", false))).toBe("working");
    expect(resolveThreadListV2Status(workingThread("flagged", true))).toBe("needs_guidance");
    expect(resolveThreadListV2RowStatus(workingThread("flagged", true))).toBe("needs_guidance");
  });

  it("keeps a flagged working thread in the inbox, off the Working shelf", () => {
    const layout = buildThreadListV2Items({
      threads: [workingThread("plain", false), workingThread("flagged", true)],
      environmentId: null,
      searchQuery: "",
      now: NOW,
      workingShelfEnabled: true,
    });
    expect(layout.workingCount).toBe(1);
    expect(layout.items.map((item) => item.thread.id)).toContain("flagged");
    expect(layout.items.map((item) => item.thread.id)).not.toContain("plain");
  });
});
