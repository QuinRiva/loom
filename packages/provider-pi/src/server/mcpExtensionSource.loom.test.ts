// oxlint-disable effecttsgo/node-builtin-import -- runs the bridge source in a vm against a local HTTP server
/**
 * The bridge's Loom hunks: a tool listed with Loom's `_meta` prose registers in pi with that snippet
 * and guidelines (none without `_meta`), no orchestration instructions are appended, and a call
 * waits its turn. The shipped source runs against a stub `pi` and a stub MCP server.
 */
import * as NodeHttp from "node:http";
import * as NodePath from "node:path";
import { assert, it } from "@effect/vitest";

import { loadMcpBridge, mcpExtensionScript } from "./mcpBridge.testkit.ts";
import * as NodeCrypto from "node:crypto";

interface Registered {
  readonly name: string;
  readonly promptSnippet?: string;
  readonly promptGuidelines?: ReadonlyArray<string>;
}

const TOOLS = [
  {
    name: "workstream_submit",
    description: "Submit your report.\nMore.",
    inputSchema: { type: "object" },
    _meta: {
      "loom/promptSnippet": "hand back a report",
      "loom/promptGuidelines": "Rule one.\nRule two.",
    },
  },
  {
    name: "workstream_set_outcome",
    description: "Set an outcome.",
    inputSchema: { type: "object" },
    _meta: { "loom/promptSnippet": "set the plan outcome", "loom/promptGuidelines": "" },
  },
  { name: "delegate_task", description: "Delegate.\nDetails.", inputSchema: { type: "object" } },
];

it("registers Loom's _meta prose and never forces the system prompt", async () => {
  const registered: Array<Registered> = [];
  const handlers = new Map<string, Array<(event: object, ctx: object) => unknown>>();
  const server = NodeHttp.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk: Buffer) => (body += chunk));
    req.on("end", () => {
      const { id, method } = JSON.parse(body) as { id?: number; method: string };
      const result = method === "tools/list" ? { tools: TOOLS } : {};
      res.setHeader("content-type", "application/json");
      res.end(id === undefined ? "" : JSON.stringify({ jsonrpc: "2.0", id, result }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  await mcpExtensionScript.runInNewContext({
    NodeCrypto,
    process: {
      env: { T3_MCP_URL: `http://127.0.0.1:${port}/mcp`, T3_MCP_BEARER_TOKEN: "token" },
    },
    AbortSignal,
    NodePath,
    Type: { Unsafe: (schema: unknown) => schema },
    NodeHttp,
    pi: {
      on: (name: string, handler: (event: object, ctx: object) => unknown) =>
        handlers.set(name, [...(handlers.get(name) ?? []), handler]),
      registerTool: (tool: Registered) => registered.push(tool),
      registerCommand: () => undefined,
    },
  });

  const byName = new Map(registered.map((tool) => [tool.name, tool]));
  assert.equal(byName.get("mcp__t3-code__workstream_submit")?.promptSnippet, "hand back a report");
  assert.deepEqual(byName.get("mcp__t3-code__workstream_submit")?.promptGuidelines, [
    "Rule one.",
    "Rule two.",
  ]);
  assert.deepEqual(byName.get("mcp__t3-code__workstream_set_outcome")?.promptGuidelines, []);
  assert.isUndefined(byName.get("mcp__t3-code__delegate_task")?.promptSnippet);
  assert.isUndefined(byName.get("mcp__t3-code__delegate_task")?.promptGuidelines);
  // Any returned systemPrompt, even an unchanged one, makes pi force the prompt and collapse every
  // system message into one head with all current tools: each tool_search load would then resend
  // the tool list and rewrite the prompt cache instead of appending an inline tool addition.
  const ctx = { cwd: "/workspace", isProjectTrusted: () => true, ui: { notify: () => undefined } };
  const beforeAgentStart = (event: object) =>
    (handlers.get("before_agent_start") ?? []).map((handler) => handler(event, ctx));
  assert.deepEqual(beforeAgentStart({ systemPrompt: "BASE" }), [undefined, undefined]);
  // pi 1.5.1 passes prompt sections: upstream writes its orchestration and PR-linking rules there.
  const sections = {};
  assert.deepEqual(beforeAgentStart({ systemPrompt: "BASE", systemPromptOptions: { sections } }), [
    undefined,
    undefined,
  ]);
  assert.deepEqual(sections, {});
  server.close();
});

// toolOrdering.ts in apps/server owns the rule; the bridge asks it before each call.
const orderingStub = (overrides: object = {}) => ({
  enter: async () => undefined,
  markLookup: () => undefined,
  wrapsBuiltin: () => false,
  ...overrides,
});
const called = (bridge: Awaited<ReturnType<typeof loadMcpBridge>>) =>
  bridge.requests
    .filter((request) => request.method === "tools/call")
    .map((request) => (request.params as { readonly name: string }).name);

it("calls the server only once the ordering lets the call through", async () => {
  // The rule the part applies to two Loom actions: the second waits for the first's result.
  let firstDone = () => {};
  const first = new Promise<void>((resolve) => (firstDone = resolve));
  const entered: Array<string> = [];
  const bridge = await loadMcpBridge({
    modern: true,
    loomToolOrdering: orderingStub({
      enter: (toolCallId: string) => {
        entered.push(toolCallId);
        return toolCallId === "second" ? first : Promise.resolve();
      },
    }),
  });
  const tool = (name: string) => bridge.tools.find((candidate) => candidate.name === name)!;
  const second = tool("mcp__t3_code__task_status").execute("second", {});
  await tool("mcp__t3-code__delegate_task").execute("first", {});
  assert.deepEqual(called(bridge), ["delegate_task"]);
  firstDone();
  await second;
  assert.deepEqual(entered, ["second", "first"]);
});

it("does not call the server for a held call that is stopped", async () => {
  const bridge = await loadMcpBridge({
    loomToolOrdering: orderingStub({ enter: () => Promise.reject(new Error("stopped")) }),
  });
  let failure: unknown;
  await bridge.tools[0]!.execute("held", {}).catch((error: unknown) => (failure = error));
  assert.equal((failure as Error).message, "stopped");
  assert.deepEqual(called(bridge), []);
});

it("reports the server's read-only tools as look-ups, under both names", async () => {
  const lookups: Array<string> = [];
  await loadMcpBridge({
    modern: true,
    loomToolOrdering: orderingStub({ markLookup: (name: string) => lookups.push(name) }),
  });
  assert.deepEqual(
    [...new Set(lookups)],
    ["mcp__t3-code__orchestrator_capabilities", "mcp__t3_code__orchestrator_capabilities"],
  );
});

it("prompts for a pi tool unless it is pi's own or Loom's registration of it", async () => {
  const LOOM = "/cache/pi-loom-extension.ts";
  const prompts = async (path: string) => {
    const bridge = await loadMcpBridge({
      runtimeMode: "approval-required",
      registeredElsewhere: [{ name: "read", sourceInfo: { path } }],
      loomToolOrdering: orderingStub({
        wrapsBuiltin: (name: string, sourcePath: string) => name === "read" && sourcePath === LOOM,
      }),
    });
    const asked: Array<string> = [];
    const confirm = async (title: string) => {
      asked.push(title);
      return true;
    };
    const toolCall = bridge.handlers.get("tool_call") as unknown as (
      event: object,
      ctx: object,
    ) => Promise<unknown>;
    await toolCall({ toolName: "read", input: { path: "a" } }, { cwd: "/w", ui: { confirm } });
    return asked;
  };
  assert.deepEqual(await prompts(LOOM), []);
  assert.deepEqual(await prompts("/home/user/other-extension.ts"), ["Allow read?"]);
});
