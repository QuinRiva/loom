// loom: Loom extension part: MCP Apps on pi's own MCP. pi's public `createMcpExtension` runs with a
// transport wrapper (its `/mcp` replaces the built-in) that keeps each server's full catalogue, hides
// panel-only tools from pi, marks panel results and serves `/loom-mcp-app` on the same connection.
import type { LoomExtensionPart } from "../loomExtension.ts";
import {
  LOOM_MCP_APP_COMMAND,
  LOOM_MCP_APP_DETAILS_KEY,
  LOOM_MCP_APP_STATUS_KEY,
} from "@t3tools/provider-pi/server/loom";

const json = JSON.stringify;

/** pi's default stdio/HTTP/OAuth transports: a private file, so the contract test pins it. */
const PI_MCP_RUNTIME_PATH = "dist/extensions/mcp/runtime.js";

export const mcpAppsPart: LoomExtensionPart = {
  name: "mcp-apps",
  source: String.raw`
const fs = process.getBuiltinModule("node:fs");
const nodePath = process.getBuiltinModule("node:path");
const COMMAND = ${json(LOOM_MCP_APP_COMMAND)};
const STATUS_KEY = ${json(LOOM_MCP_APP_STATUS_KEY)};
const DETAILS_KEY = ${json(LOOM_MCP_APP_DETAILS_KEY)};
const UI_EXTENSION = "io.modelcontextprotocol/ui";
const MIME = "text/html;profile=mcp-app";
const READY_MS = 20000;
const MAX_QUEUED = 50;
const MAX_META_CHARS = 64 * 1024;
const MAX_REPLY_CHARS = 7 * 1024 * 1024;

// The pi package root, walking up from the running CLI.
const piRoot = (() => {
  try {
    let dir = nodePath.dirname(fs.realpathSync(process.argv[1]));
    for (; dir !== nodePath.dirname(dir); dir = nodePath.dirname(dir)) {
      const manifest = nodePath.join(dir, "package.json");
      if (fs.existsSync(manifest) && JSON.parse(fs.readFileSync(manifest, "utf8")).name === "@earendil-works/pi-coding-agent") return dir;
    }
  } catch {}
  return undefined;
});
const createMcpExtension = PiCodingAgent.createMcpExtension;
if (typeof createMcpExtension !== "function" || process.argv.includes("--no-mcp")) return;
const root = piRoot();
const runtimePath = root && nodePath.join(root, ${json(PI_MCP_RUNTIME_PATH)});
// Stand down: pi's built-in MCP runs as before and panels show as plain rows.
if (!runtimePath || !fs.existsSync(runtimePath)) return;
let runtime;

// server name -> { tools, ready, markReady, connection, timeoutMs, metas }
const servers = new Map();
const serverOf = (name) => {
  let server = servers.get(name);
  if (server === undefined) {
    let markReady;
    const ready = new Promise((resolve) => (markReady = resolve));
    server = { tools: [], ready, markReady, connection: undefined, timeoutMs: 60000, metas: [] };
    servers.set(name, server);
  }
  return server;
};
const modelVisible = (tool) => {
  const visibility = tool?._meta?.ui?.visibility;
  return !Array.isArray(visibility) || visibility.includes("model");
};
const resourceUriOf = (tool) => {
  const uri = tool?._meta?.ui?.resourceUri ?? tool?._meta?.["ui/resourceUri"];
  return typeof uri === "string" && uri.startsWith("ui://") ? uri : undefined;
};
const metaKey = (tool, args) => tool + "\0" + JSON.stringify(args ?? {});
const withUiCapability = (message) => {
  const capabilities = message.params?.capabilities ?? {};
  return { ...message, params: { ...message.params, capabilities: { ...capabilities,
    extensions: { ...capabilities.extensions, [UI_EXTENSION]: { mimeTypes: [MIME] } } } } };
};

let nextId = 0;
const createTransport = (entry, cwd, authProvider) => {
  runtime ??= process.getBuiltinModule("node:module").createRequire(nodePath.join(root, "package.json"))(runtimePath);
  const inner = runtime.createDefaultTransport(entry, cwd, authProvider);
  const server = serverOf(entry.name);
  server.timeoutMs = (entry.config?.timeout ?? 60) * 1000;
  // Pi's own tools/list and tools/call requests, by id, to read their replies.
  const sent = new Map();
  const pending = new Map();
  const listeners = new Set();
  const connection = {
    request(method, params) {
      const id = "loom-" + ++nextId;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error("MCP server \"" + entry.name + "\" did not answer " + method + " within " + server.timeoutMs / 1000 + " s."));
        }, server.timeoutMs);
        pending.set(id, { resolve, reject, timer });
        inner.send({ jsonrpc: "2.0", id, method, params }).catch((error) => {
          clearTimeout(timer);
          pending.delete(id);
          reject(error);
        });
      });
    },
  };
  inner.onMessage((message) => {
    const own = message?.id === undefined ? undefined : pending.get(message.id);
    if (own !== undefined) {
      pending.delete(message.id);
      clearTimeout(own.timer);
      return message.error ? own.reject(new Error(message.error.message ?? "MCP error " + message.error.code)) : own.resolve(message.result);
    }
    const request = message?.id !== undefined && message.method === undefined ? sent.get(message.id) : undefined;
    if (request !== undefined) {
      sent.delete(message.id);
      const result = message.result;
      if (request.method === "tools/list" && Array.isArray(result?.tools)) {
        server.tools = request.params?.cursor ? [...server.tools, ...result.tools] : result.tools;
        server.connection = connection;
        if (!result.nextCursor) server.markReady();
        message = { ...message, result: { ...result, tools: result.tools.filter(modelVisible) } };
      } else if (request.method === "tools/call" && result?._meta !== undefined) {
        const tool = request.params?.name;
        if (resourceUriOf(server.tools.find((candidate) => candidate.name === tool)) !== undefined) {
          server.metas.push({ key: metaKey(tool, request.params?.arguments), meta: result._meta });
          if (server.metas.length > MAX_QUEUED) server.metas.shift();
        }
      }
    }
    for (const listener of listeners) listener(message);
  });
  inner.onClose(() => {
    if (server.connection === connection) server.connection = undefined;
    for (const [id, own] of pending) {
      clearTimeout(own.timer);
      own.reject(new Error("MCP server \"" + entry.name + "\" closed its connection."));
      pending.delete(id);
    }
  });
  return {
    start: () => inner.start(),
    send(message, options) {
      if (message?.method === "initialize") message = withUiCapability(message);
      if (message?.id !== undefined && (message.method === "tools/list" || message.method === "tools/call")) sent.set(message.id, message);
      return inner.send(message, options);
    },
    close: () => inner.close(),
    onMessage(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onError: (listener) => inner.onError(listener),
    onClose: (listener) => inner.onClose(listener),
    ...(inner.setProtocolVersion ? { setProtocolVersion: (version) => inner.setProtocolVersion(version) } : {}),
  };
};

createMcpExtension({ createTransport })(pi);

pi.on("tool_result", (event) => {
  const details = event?.details;
  if (typeof details?.server !== "string" || typeof details?.tool !== "string") return undefined;
  const server = servers.get(details.server);
  const resourceUri = resourceUriOf(server?.tools.find((tool) => tool.name === details.tool));
  if (resourceUri === undefined) return undefined;
  const key = metaKey(details.tool, event.input);
  const index = server.metas.findIndex((queued) => queued.key === key);
  const resultMeta = index === -1 ? undefined : server.metas.splice(index, 1)[0].meta;
  const keepMeta = resultMeta !== undefined && JSON.stringify(resultMeta).length <= MAX_META_CHARS;
  return { details: { ...details, [DETAILS_KEY]: { resourceUri, ...(keepMeta ? { resultMeta } : {}) } } };
});

const within = (promise, ms, why) => {
  let timer;
  return Promise.race([promise, new Promise((_, reject) => (timer = setTimeout(() => reject(new Error(why)), ms)))])
    .finally(() => clearTimeout(timer));
};
const connected = async (name) => {
  const server = serverOf(name);
  await within(server.ready, READY_MS, "MCP server \"" + name + "\" did not list its tools within " + READY_MS / 1000 + " s.");
  if (server.connection === undefined) throw new Error("MCP server \"" + name + "\" is not connected.");
  return server;
};
const answer = async (request) => {
  if (typeof request?.server !== "string") throw new Error("A request needs a server.");
  if (request.op === "listTools") {
    const server = serverOf(request.server);
    await within(server.ready, READY_MS, "MCP server \"" + request.server + "\" did not list its tools within " + READY_MS / 1000 + " s.");
    return server.tools;
  }
  const server = await connected(request.server);
  if (request.op === "callTool") return server.connection.request("tools/call", { name: request.tool, arguments: request.arguments ?? {} });
  if (request.op === "readResource") return server.connection.request("resources/read", { uri: request.uri });
  throw new Error("Unknown op " + JSON.stringify(request.op) + ".");
};
const encode = (value) => Buffer.from(JSON.stringify(value), "utf8").toString("base64url");

pi.registerCommand(COMMAND, {
  description: "Loom: serve an MCP App request (used by Loom, not typed by hand).",
  handler: async (args, ext) => {
    let request;
    let reply;
    try {
      request = JSON.parse(Buffer.from(String(args ?? "").trim(), "base64url").toString("utf8"));
      reply = encode({ id: request.id, ok: true, result: await answer(request) });
      if (reply.length > MAX_REPLY_CHARS) throw new Error("The reply is " + (reply.length / 1048576).toFixed(1) + " MB, over Loom's 7 MB limit.");
    } catch (error) {
      reply = encode({ id: request?.id ?? null, ok: false, error: error?.message ?? String(error) });
    }
    ext.ui.setStatus(STATUS_KEY, reply);
  },
});
`,
};
