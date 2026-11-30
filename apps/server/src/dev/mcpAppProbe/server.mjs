// Dev-only stdio MCP server `mcp-app-probe` with an MCP App card, for checking Pi's MCP Apps
// (plans/pi-mcp-apps). `show-card` is the panel tool; `get-card-state` and `send-reply` are
// panel-only. The hyphens are deliberate: Pi renames them, so every check covers its renaming.
// State persists in the JSON file named by PROBE_STATE_FILE (in memory without it).
import * as NodeFS from "node:fs";
import * as NodeReadline from "node:readline";

const CARD_URI = "ui://mcp-app-probe/card";
const MIME = "text/html;profile=mcp-app";
const UI_EXTENSION = "io.modelcontextprotocol/ui";
const STATE_FILE = process.env.PROBE_STATE_FILE;

let memory = { draft: "", sent: [] };
const loadState = () =>
  STATE_FILE && NodeFS.existsSync(STATE_FILE)
    ? JSON.parse(NodeFS.readFileSync(STATE_FILE, "utf8"))
    : memory;
const saveState = (state) => {
  memory = state;
  if (STATE_FILE) NodeFS.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
};

const CARD = `<!doctype html>
<html><head><meta charset="utf-8"><style>
body { font: 14px system-ui, sans-serif; margin: 12px; }
textarea, input { width: 100%; box-sizing: border-box; margin: 4px 0; }
button { margin: 4px 4px 4px 0; }
pre { white-space: pre-wrap; background: rgba(127,127,127,.12); padding: 6px; }
</style></head><body>
<h3 id="title">Reply card</h3>
<p>Nonce: <code id="nonce">none</code></p>
<ul id="proposals"></ul>
<label>Draft <textarea id="draft" rows="3"></textarea></label>
<button id="load">Load state</button><button id="send">Send</button><button id="full">Full screen</button>
<label>Note for the agent <input id="note"></label><button id="tell">Tell the agent</button>
<pre id="out"></pre>
<script>
const $ = (id) => document.getElementById(id);
const out = (value) => ($("out").textContent = typeof value === "string" ? value : JSON.stringify(value, null, 2));
const post = (message) => window.parent.postMessage({ jsonrpc: "2.0", ...message }, "*");
const waiting = new Map();
let nextId = 0;
const request = (method, params) => new Promise((resolve, reject) => {
  const id = ++nextId;
  waiting.set(id, { resolve, reject });
  post({ id, method, params });
});
const call = async (name, args) => {
  const result = await request("tools/call", { name, arguments: args });
  out(result.structuredContent ?? result.content?.map((block) => block.text).join("\\n") ?? result);
  return result;
};
const showResult = (result) => {
  const card = result?.structuredContent ?? {};
  $("title").textContent = "Reply card for " + (card.name ?? "someone");
  $("nonce").textContent = result?._meta?.nonce ?? "none";
  $("proposals").replaceChildren(...(card.proposals ?? []).map((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    item.onclick = () => ($("draft").value = text);
    return item;
  }));
  if (card.draft !== undefined) $("draft").value = card.draft;
};
window.addEventListener("message", (event) => {
  const message = event.data;
  if (message?.jsonrpc !== "2.0") return;
  if (message.method === undefined) {
    const pending = waiting.get(message.id);
    waiting.delete(message.id);
    return message.error ? pending?.reject(new Error(message.error.message)) : pending?.resolve(message.result);
  }
  if (message.id !== undefined) return post({ id: message.id, result: {} });
  if (message.method === "ui/notifications/tool-result") showResult(message.params);
});
$("load").onclick = async () => {
  const state = (await call("get-card-state", {})).structuredContent;
  if (state?.draft !== undefined) $("draft").value = state.draft;
};
$("send").onclick = () => call("send-reply", { text: $("draft").value }).catch((error) => out(error.message));
let displayMode = "inline";
$("full").onclick = async () => {
  ({ mode: displayMode } = await request("ui/request-display-mode", { mode: displayMode === "fullscreen" ? "inline" : "fullscreen" }));
  $("full").textContent = displayMode === "fullscreen" ? "Exit full screen" : "Full screen";
};
$("tell").onclick = () =>
  request("ui/update-model-context", { content: [{ type: "text", text: "Note from the reply card: " + $("note").value }] })
    .then(() => out("Note sent to the agent."), (error) => out(error.message));
new ResizeObserver(() => post({ method: "ui/notifications/size-changed", params: { height: document.documentElement.scrollHeight } }))
  .observe(document.body);
request("ui/initialize", {
  protocolVersion: "2026-01-26",
  appInfo: { name: "mcp-app-probe-card", version: "1.0.0" },
  appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] },
}).then(() => post({ method: "ui/notifications/initialized", params: {} }));
</script></body></html>`;

// A server built on the MCP Apps SDK offers panels only to a client that declares the extension.
let clientRendersApps = false;
const tools = () => {
  const ui = (meta) => (clientRendersApps ? { _meta: { ui: meta } } : {});
  return [
    {
      name: "show-card",
      description: "Show a reply card for a person, with proposed replies the user can send.",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string", description: "Who the reply is for." },
          proposals: { type: "array", items: { type: "string" }, description: "Proposed replies." },
        },
      },
      annotations: { readOnlyHint: true },
      ...ui({ resourceUri: CARD_URI }),
    },
    {
      name: "get-card-state",
      description: "Panel-only: the card's saved draft and sent replies.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true },
      ...ui({ visibility: ["app"] }),
    },
    {
      name: "send-reply",
      description: "Panel-only: send a reply and record it.",
      inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
      ...ui({ visibility: ["app"] }),
    },
  ];
};

const text = (value) => [{ type: "text", text: value }];
const callTool = (name, args = {}) => {
  const state = loadState();
  if (name === "show-card") {
    const proposals = args.proposals?.length
      ? args.proposals
      : ["Thanks, sounds good.", "Can we talk tomorrow?"];
    saveState({ ...state, name: args.name ?? "someone", proposals, draft: proposals[0] });
    return {
      content: text(
        `Card for ${args.name ?? "someone"} with ${proposals.length} proposed replies.`,
      ),
      structuredContent: { name: args.name ?? "someone", proposals, draft: proposals[0] },
      _meta: { nonce: `n-${Math.random().toString(36).slice(2, 10)}` },
    };
  }
  if (name === "get-card-state") {
    return { content: text(JSON.stringify(state)), structuredContent: state };
  }
  if (name === "send-reply") {
    const reply = { text: String(args.text ?? ""), at: new Date().toISOString() };
    saveState({ ...state, draft: "", sent: [...(state.sent ?? []), reply] });
    return { content: text(`Sent: ${reply.text}`), _meta: { sentAt: reply.at } };
  }
  return undefined;
};

const send = (message) =>
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
NodeReadline.createInterface({ input: process.stdin }).on("line", (line) => {
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    return;
  }
  if (message.id === undefined || typeof message.method !== "string") return;
  const reply = (result) => send({ id: message.id, result });
  const fail = (code, error) => send({ id: message.id, error: { code, message: error } });
  switch (message.method) {
    case "initialize":
      clientRendersApps = message.params?.capabilities?.extensions?.[UI_EXTENSION] !== undefined;
      return reply({
        protocolVersion: message.params?.protocolVersion ?? "2025-06-18",
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: "mcp-app-probe", version: "1.0.0" },
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: tools() });
    case "resources/list":
      return reply({ resources: [{ uri: CARD_URI, name: "Reply card", mimeType: MIME }] });
    case "resources/read":
      return message.params?.uri === CARD_URI
        ? reply({ contents: [{ uri: CARD_URI, mimeType: MIME, text: CARD }] })
        : fail(-32002, `Unknown resource ${message.params?.uri}`);
    case "tools/call": {
      const result = callTool(message.params?.name, message.params?.arguments);
      return result ? reply(result) : fail(-32602, `Unknown tool ${message.params?.name}`);
    }
    default:
      return fail(-32601, `Method not found: ${message.method}`);
  }
});
