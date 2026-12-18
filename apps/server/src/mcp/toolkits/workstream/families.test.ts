// oxlint-disable effecttsgo/node-builtin-import -- enumerates the toolkit directories.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { PullRequestsToolkit } from "../pullRequests/tools.ts";
import { LINK_TOOL_NAMES } from "../../../loom/link/linkTools.ts";
import { LOOM_TOOL_DEFS } from "./defs.ts";
import {
  agentToolName,
  CAPABILITIES,
  DOCUMENT_QUERY,
  HUMAN_INPUT,
  LEAF_CORE,
  LINK_ONLY,
  PULL_REQUESTS,
  UPSTREAM_WITHHELD_TOOLS,
} from "./families.ts";

const namesOf = (toolkit: { readonly tools: Record<string, unknown> }) =>
  Object.keys(toolkit.tools).map(agentToolName);

describe("Loom tool families", () => {
  it("every registered tool is in exactly one of the core, human-input, query, link-only and withheld lists or one CAPABILITIES entry", async () => {
    // Every `<toolkit>/tools.ts` beside this directory, so a toolkit added there is covered unasked.
    const toolkitsDir = NodePath.join(import.meta.dirname, "..");
    const modules = await Promise.all(
      NodeFS.readdirSync(toolkitsDir)
        .filter((dir) => NodeFS.existsSync(NodePath.join(toolkitsDir, dir, "tools.ts")))
        .map((dir) => import(NodePath.join(toolkitsDir, dir, "tools.ts"))),
    );
    const registered = new Set([
      ...modules
        .flatMap((module) => Object.values(module as Record<string, unknown>))
        .filter(
          (value): value is { readonly tools: Record<string, unknown> } =>
            (typeof value === "object" || typeof value === "function") &&
            value !== null &&
            "tools" in value,
        )
        .flatMap(namesOf),
      ...LOOM_TOOL_DEFS.map((def) => agentToolName(def.name)),
      ...LINK_TOOL_NAMES.map(agentToolName),
    ]);
    const listed: ReadonlyArray<string> = [
      ...LEAF_CORE,
      ...HUMAN_INPUT,
      ...LINK_ONLY,
      ...DOCUMENT_QUERY,
      ...UPSTREAM_WITHHELD_TOOLS,
      ...CAPABILITIES.flatMap((capability) => capability.tools),
    ];
    expect(new Set(listed).size).toBe(listed.length);
    // HUMAN_INPUT is the extension's, not a toolkit's.
    expect(listed.toSorted()).toEqual([...registered, ...HUMAN_INPUT].toSorted());
    expect(registered).toContain("mcp__t3-code__html_preview");
  });

  it("PULL_REQUESTS pins upstream's nine base PR tools and the rest of that toolkit is withheld", () => {
    const toolkit = namesOf(PullRequestsToolkit);
    expect(PULL_REQUESTS).toHaveLength(9);
    expect(PULL_REQUESTS.filter((name) => !toolkit.includes(name))).toEqual([]);
    expect(
      toolkit.filter((name) => !(PULL_REQUESTS as ReadonlyArray<string>).includes(name)),
    ).toEqual(UPSTREAM_WITHHELD_TOOLS.filter((name) => toolkit.includes(name)));
    // pnpm ship stays the only way an agent merges (DL-2410).
    for (const name of [
      "pull_request_read",
      "pull_request_list",
      "pull_request_create",
      "pull_request_update",
      "pull_request_respond",
      "pull_request_review",
      "pull_request_merge",
      "ci_logs",
      "ci_rerun",
    ])
      expect(UPSTREAM_WITHHELD_TOOLS).toContain(`mcp__t3-code__${name}`);
    expect(PULL_REQUESTS).toContain("mcp__t3-code__link_pull_request");
  });
});
