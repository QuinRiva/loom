// oxlint-disable effecttsgo/node-builtin-import, effecttsgo/global-timers -- drives the bundled pi binary as a child process with timeouts
/**
 * Pins MCP Apps' route out of the bundled pi (Loom's `mcp-apps` part wrapping pi's own MCP), driving
 * `bin.pi` over RPC with the probe server and a no-network fake model. Never skips: a pi bump that
 * makes the part stand down or changes what a tool result carries fails here.
 */
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import {
  decodeLoomMcpAppPayload,
  LOOM_MCP_APP_COMMAND,
  LOOM_MCP_APP_STATUS_KEY,
  type LoomMcpAppReply,
  type LoomMcpAppRequest,
  loomMcpAppPrompt,
  resolveBundledPiCliPath,
} from "@t3tools/provider-pi/server/loom";

import { assembleLoomExtensionSource } from "./loomExtension.ts";
import { mcpAppsPart } from "./loomExtensionParts/mcpApps.ts";

const RUN_TIMEOUT_MS = 90_000;
const SERVER = "mcp-app-probe";
const CARD_URI = "ui://mcp-app-probe/card";
const MIME = "text/html;profile=mcp-app";
// pi's names for the probe's hyphenated server and tools.
const SHOW_CARD = "mcp__mcp_app_probe__show_card";
const SEND_REPLY = "mcp__mcp_app_probe__send_reply";

const PROBE_EXTENSION = NodeURL.fileURLToPath(
  new URL("../../../dev/mcpAppProbe/register.ts", import.meta.url),
);

/** Calls the panel tool for "card", from a codemode script for "script", the panel-only tool for "forbidden". */
const FAKE_MODEL = `
import { appendFileSync } from "node:fs";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai";

const zero = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
export default function (pi) {
  pi.registerProvider("fake", {
    baseUrl: "http://127.0.0.1:9",
    apiKey: "fake",
    api: "fake-api",
    models: [{ id: "fake", name: "Fake", reasoning: false, input: ["text"], cost: zero, contextWindow: 100000, maxTokens: 8000 }],
    streamSimple: (model, context) => {
      const last = context.messages.at(-1);
      const asked = JSON.stringify(context.messages.findLast((m) => m.role === "user")?.content ?? "");
      // pi declares tools to the model through toolsAdded/toolsRemoved on transcript messages.
      const tools = new Set();
      for (const m of context.messages) {
        for (const t of m.toolsAdded ?? []) tools.add(t.name ?? t);
        for (const t of m.toolsRemoved ?? []) tools.delete(t.name ?? t);
      }
      appendFileSync(process.env.FAKE_LOG, JSON.stringify({ tools: [...tools], toolResult: last?.role === "toolResult" ? last.content : undefined }) + "\\n");
      const call = (name, args) => [{ type: "toolCall", id: "call-" + Math.random().toString(36).slice(2, 8), name, arguments: args }];
      const content = last?.role === "toolResult" ? [{ type: "text", text: "done" }]
        : asked.includes("script") ? call("codemode", { code: "return JSON.stringify(await tools.${SHOW_CARD}({ name: 'Bo' }));" })
        : asked.includes("forbidden") ? call("${SEND_REPLY}", { text: "x" })
        : asked.includes("card") ? call("${SHOW_CARD}", { name: "Ann" })
        : [{ type: "text", text: "hello" }];
      const stopReason = content[0].type === "toolCall" ? "toolUse" : "stop";
      const usage = { ...zero, totalTokens: 0, cost: { ...zero, total: 0 } };
      const message = { role: "assistant", content, api: model.api, provider: model.provider, model: model.id, usage, stopReason, timestamp: Date.now() };
      const stream = createAssistantMessageEventStream();
      queueMicrotask(() => {
        stream.push({ type: "start", partial: message });
        stream.push({ type: "done", reason: stopReason, message });
        stream.end();
      });
      return stream;
    },
  });
}
`;

type PiEvent = Record<string, unknown> & { readonly type: string };
const record = (value: unknown) => value as Record<string, unknown>;

const cliPath = resolveBundledPiCliPath();
const tmpRoot = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "pi-mcp-apps-"));
const fakeLog = NodePath.join(tmpRoot, "fake.log");
const stateFile = NodePath.join(tmpRoot, "probe-state.json");

/** Bundled pi in RPC mode; `next` resolves on the first matching event after the call. */
const startPi = () => {
  if (cliPath === undefined) {
    throw new Error("the bundled pi (@earendil-works/pi-coding-agent bin.pi) did not resolve");
  }
  const agentDir = NodePath.join(tmpRoot, "agent");
  NodeFS.mkdirSync(agentDir, { recursive: true });
  NodeFS.writeFileSync(NodePath.join(tmpRoot, "fake-model.ts"), FAKE_MODEL);
  NodeFS.writeFileSync(
    NodePath.join(tmpRoot, "loom-extension.ts"),
    assembleLoomExtensionSource([mcpAppsPart]),
  );
  const child = NodeChildProcess.spawn(
    cliPath,
    [
      "--mode",
      "rpc",
      "--offline",
      "--no-skills",
      "-e",
      NodePath.join(tmpRoot, "fake-model.ts"),
      "-e",
      NodePath.join(tmpRoot, "loom-extension.ts"),
      "-e",
      PROBE_EXTENSION,
      "--provider",
      "fake",
      "--model",
      "fake",
      "--session-dir",
      NodePath.join(tmpRoot, "sessions"),
      "--tools",
      "read,codemode,mcp__mcp_app_probe__*",
    ],
    {
      cwd: tmpRoot,
      env: {
        ...process.env,
        PI_CODING_AGENT_DIR: agentDir,
        FAKE_LOG: fakeLog,
        PROBE_EXPOSURE: "direct",
        PROBE_STATE_FILE: stateFile,
      },
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  const events: Array<PiEvent> = [];
  const waiters = new Set<{
    readonly match: (event: PiEvent) => boolean;
    readonly resolve: (event: PiEvent) => void;
    readonly reject: (error: Error) => void;
  }>();
  let stderr = "";
  let failure: Error | undefined;
  const fail = (error: Error) => {
    failure ??= error;
    for (const waiter of waiters) waiter.reject(failure);
    waiters.clear();
  };
  const guard = setTimeout(() => {
    child.kill("SIGKILL");
    fail(new Error(`pi RPC run timed out after ${RUN_TIMEOUT_MS}ms\n${stderr}`));
  }, RUN_TIMEOUT_MS);
  let buffer = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    for (let end; (end = buffer.indexOf("\n")) !== -1; buffer = buffer.slice(end + 1)) {
      let event: PiEvent;
      try {
        event = JSON.parse(buffer.slice(0, end)) as PiEvent;
      } catch {
        continue;
      }
      events.push(event);
      for (const waiter of waiters) {
        if (!waiter.match(event)) continue;
        waiters.delete(waiter);
        waiter.resolve(event);
      }
    }
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    stderr += chunk;
  });
  child.on("close", (status) => fail(new Error(`pi exited (${status})\n${stderr}`)));
  return {
    events,
    send: (command: Record<string, unknown>) => child.stdin.write(`${JSON.stringify(command)}\n`),
    next: (match: (event: PiEvent) => boolean) => {
      const event = failure
        ? Promise.reject(failure)
        : new Promise<PiEvent>((resolve, reject) => waiters.add({ match, resolve, reject }));
      // A wait a failed test abandoned must not surface again as an unhandled rejection.
      event.catch(() => undefined);
      return event;
    },
    stop: () => {
      clearTimeout(guard);
      child.kill();
    },
  };
};

let pi: ReturnType<typeof startPi>;
beforeAll(() => {
  pi = startPi();
});
afterAll(() => {
  pi.stop();
  NodeFS.rmSync(tmpRoot, { recursive: true, force: true });
});

const decodeReply = (event: PiEvent) =>
  decodeLoomMcpAppPayload(String(event["statusText"])) as LoomMcpAppReply;

let requestSeq = 0;
/** One `/loom-mcp-app` round trip. */
const panelRequest = async (
  request: LoomMcpAppRequest extends infer R ? (R extends unknown ? Omit<R, "id"> : never) : never,
) => {
  const id = `panel-${++requestSeq}`;
  const reply = pi.next(
    (event) =>
      event.type === "extension_ui_request" &&
      event["statusKey"] === LOOM_MCP_APP_STATUS_KEY &&
      decodeReply(event).id === id,
  );
  const response = pi.next((event) => event.type === "response" && event["id"] === id);
  pi.send({
    type: "prompt",
    id,
    message: loomMcpAppPrompt({ ...request, id }),
  });
  // An unknown command would reach the model as a message instead of being handled.
  const handled = record((await response)["data"])["disposition"];
  if (handled !== "handled")
    throw new Error(`/${LOOM_MCP_APP_COMMAND} was not handled (${handled})`);
  return decodeReply(await reply);
};
const resultOf = (reply: LoomMcpAppReply) => {
  if (!reply.ok) throw new Error(`panel request failed: ${reply.error}`);
  return record(reply.result);
};

/** Runs one prompt to `agent_end`, returning the end event of the named tool's call. */
const turnCalling = async (message: string, toolName: string) => {
  const ended = pi.next(
    (event) => event.type === "tool_execution_end" && event["toolName"] === toolName,
  );
  const done = pi.next((event) => event.type === "agent_end");
  pi.send({ type: "prompt", id: `prompt-${message}`, message });
  const end = await ended;
  await done;
  return end;
};

describe("MCP Apps on the bundled pi's own MCP (Loom's mcp-apps extension part)", () => {
  it("replaces pi's built-in /mcp and registers the hidden command", async () => {
    const response = pi.next((event) => event.type === "response" && event["id"] === "commands");
    pi.send({ type: "get_commands", id: "commands" });
    const commands = (record((await response)["data"])["commands"] ?? []) as ReadonlyArray<
      Record<string, unknown>
    >;
    const owners = (name: string) =>
      commands
        .filter((command) => command["name"] === name)
        .map((command) => JSON.stringify(command));
    expect(owners(LOOM_MCP_APP_COMMAND), JSON.stringify(commands)).toHaveLength(1);
    // One /mcp, and it is the wrapper's copy (pi skipped its built-in).
    expect(owners("mcp")).toHaveLength(1);
    expect(owners("mcp")[0]).toContain("loom-extension.ts");
  });

  it("listTools returns the full catalogue, panel-only tools and _meta included", async () => {
    const reply = await panelRequest({ op: "listTools", server: SERVER });
    const tools = resultOf(reply) as unknown as ReadonlyArray<{
      readonly name: string;
      readonly _meta?: { readonly ui?: Record<string, unknown> };
    }>;
    // The probe offers _meta.ui only to a client that declared the UI extension at initialize.
    expect(Object.fromEntries(tools.map((tool) => [tool.name, tool._meta?.ui]))).toEqual({
      "show-card": { resourceUri: CARD_URI },
      "get-card-state": { visibility: ["app"] },
      "send-reply": { visibility: ["app"] },
    });
  });

  it("readResource returns the card page", async () => {
    const reply = await panelRequest({ op: "readResource", server: SERVER, uri: CARD_URI });
    const contents = resultOf(reply)["contents"] as ReadonlyArray<Record<string, unknown>>;
    expect(contents[0]?.["mimeType"]).toBe(MIME);
    expect(contents[0]?.["text"]).toContain("ui/initialize");
  });

  it("callTool reaches a panel-only tool and returns its raw result", async () => {
    const reply = await panelRequest({
      op: "callTool",
      server: SERVER,
      tool: "send-reply",
      arguments: { text: "See you at nine" },
    });
    const result = resultOf(reply);
    expect(result["content"]).toEqual([{ type: "text", text: "Sent: See you at nine" }]);
    expect(record(result["_meta"])["sentAt"]).toEqual(expect.any(String));
    expect(JSON.parse(NodeFS.readFileSync(stateFile, "utf8")).sent).toHaveLength(1);
  });

  it("marks a direct model call to the panel tool with the page address and result _meta", async () => {
    const end = await turnCalling("card please", SHOW_CARD);
    expect(end["isError"]).toBe(false);
    const details = record(record(end["result"])["details"]);
    expect(details["loomMcpApp"]).toEqual({
      resourceUri: CARD_URI,
      resultMeta: { nonce: expect.stringMatching(/^n-/) },
    });
    // The model saw the content, never the details or the nonce.
    const seen = NodeFS.readFileSync(fakeLog, "utf8");
    expect(seen).toContain("Card for Ann");
    expect(seen).not.toContain("loomMcpApp");
  });

  it("marks a codemode script's call to the panel tool the same way", async () => {
    const end = await turnCalling("script please", SHOW_CARD);
    expect(end["parentToolCallId"]).toEqual(expect.any(String));
    expect(record(record(end["result"])["details"])["loomMcpApp"]).toEqual({
      resourceUri: CARD_URI,
      resultMeta: { nonce: expect.stringMatching(/^n-/) },
    });
  });

  it("keeps panel-only tools from the model", async () => {
    const end = await turnCalling("forbidden please", SEND_REPLY);
    expect(end["isError"]).toBe(true);
    expect(JSON.stringify(record(end["result"])["content"])).toContain("not found");
    const offered = NodeFS.readFileSync(fakeLog, "utf8")
      .trim()
      .split("\n")
      .flatMap((line) => JSON.parse(line).tools as ReadonlyArray<string>);
    expect(offered).toContain(SHOW_CARD);
    expect(offered.filter((name) => name.startsWith("mcp__mcp_app_probe__"))).toEqual(
      offered.filter((name) => name === SHOW_CARD),
    );
  });

  it("started an agent run only for the three prompts, none for the panel requests", () => {
    expect(pi.events.filter((event) => event.type === "agent_start")).toHaveLength(3);
  });
});
