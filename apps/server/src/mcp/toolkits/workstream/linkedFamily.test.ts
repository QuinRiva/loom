/**
 * Every crossing text tells an agent to load the `linked_*` family with one `tool_search` call
 * (`loadLinkedTools` in `render.ts`). Pi's real `tool_search` over the real catalogue, as each
 * role's session sees it, must load exactly those four tools for that query.
 */
import { assert, it } from "@effect/vitest";
import { createToolSearchExtension } from "@earendil-works/pi-coding-agent";
import * as Effect from "effect/Effect";

import { loadRoleOverlay, LOOM_REPO_ROOT } from "../../../loom/prompt/roleOverlay.ts";
import { agentToolName, LINKED, withheldFrom } from "./families.ts";
import { LOOM_TEST_THREAD, mcpTestLayer, serveMcp } from "./mcpHttp.testkit.ts";

interface PiTool {
  readonly name: string;
  readonly description: string;
  readonly parameters: unknown;
  readonly exposure?: string;
  readonly execute?: (
    id: string,
    params: { readonly query: string; readonly limit?: number },
  ) => Promise<{ readonly details: { readonly loaded: ReadonlyArray<string> } }>;
}

it.effect("tool_search 'linked machine' loads exactly the linked_* tools in every role", () =>
  Effect.gen(function* () {
    // A Loom thread's credential, as ProviderSessionManager issues it.
    const mcp = yield* serveMcp(
      {},
      { threadId: LOOM_TEST_THREAD, capabilities: ["workstream", "pull-requests"] },
    );
    const listed = yield* mcp.listTools;
    for (const role of ["orchestrator", "coder"]) {
      const { tools: profile } = loadRoleOverlay({ role, projectRoot: LOOM_REPO_ROOT });
      const hidden = new Set(withheldFrom(profile));
      // A fake pi holding the catalogue as the bridge registers it for this role's session.
      const search = (query: string, limit?: number) => {
        const registered: Array<PiTool> = listed.map((tool) => ({
          name: agentToolName(tool.name),
          description: tool.description ?? tool.name,
          parameters: tool.inputSchema,
          exposure: hidden.has(agentToolName(tool.name)) ? "hidden" : "deferred",
        }));
        let active: ReadonlyArray<string> = profile;
        createToolSearchExtension()({
          registerTool: (tool: PiTool) => registered.push(tool),
          getAllTools: () => registered,
          getActiveTools: () => active,
          setActiveTools: (names: ReadonlyArray<string>) => (active = names),
        } as never);
        const toolSearch = registered.find((tool) => tool.name === "tool_search")!;
        return Effect.promise(() =>
          toolSearch.execute!("call", { query, ...(limit === undefined ? {} : { limit }) }),
        ).pipe(Effect.map((result) => result.details.loaded));
      };
      assert.sameMembers([...(yield* search("linked machine", 4))], [...LINKED], role);
      assert.sameMembers(
        (yield* search("linked machine")).slice(0, LINKED.length),
        [...LINKED],
        role,
      );
    }
  }).pipe(Effect.scoped, Effect.provide(mcpTestLayer)),
);
