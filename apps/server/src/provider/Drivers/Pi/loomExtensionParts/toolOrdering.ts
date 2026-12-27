// loom: Loom extension part: a call waits, at the top of its own `execute`, for the earlier calls of
// its message that it depends on (plans/tool-call-ordering). pi has shown an extension every call of
// a message before the first `execute` starts, and starts them all at once.
import type { LoomExtensionPart } from "../loomExtension.ts";

type ToolClass =
  | "shell"
  | "fileWrite"
  | "jobStart"
  | "fileLook"
  | "browser"
  | "device"
  | "loomAction"
  | "free";

/**
 * Tools by name; t3-code's without their `mcp__t3-code__` prefix. Any other t3-code tool is a
 * `loomAction` unless the server marks it read-only, and any other tool is `free`: it starts at
 * once and nothing waits for it.
 */
export const TOOL_CLASSES: Readonly<Record<string, ToolClass>> = {
  bash: "shell",
  write: "fileWrite",
  edit: "fileWrite",
  bg_start: "jobStart",
  read: "fileLook",
  bg_wait: "free",
  tool_search: "free",
  codemode: "free",
};

/** Read-only by the server's mark, but they open a file an earlier call may be writing. */
const T3_FILE_LOOKS = ["html_preview", "html_render"];

/** A later call of the key's class waits for every earlier call of these classes. */
export const WAITS_FOR: Readonly<Record<ToolClass, ReadonlyArray<ToolClass>>> = {
  shell: ["fileWrite"],
  fileWrite: ["shell", "fileWrite", "jobStart"],
  jobStart: ["shell", "fileWrite", "jobStart"],
  fileLook: ["shell", "fileWrite", "jobStart"],
  browser: ["shell", "fileWrite", "jobStart", "browser"],
  device: ["shell", "fileWrite", "jobStart", "device"],
  // Not shell: a notice, prompt or spawn goes out at once, however long the command beside it runs.
  loomAction: ["fileWrite", "jobStart", "loomAction"],
  free: [],
};

export const toolOrderingPart: LoomExtensionPart = {
  name: "tool-ordering",
  source: `
const CLASSES = ${JSON.stringify(TOOL_CLASSES)};
const T3_FILE_LOOKS = ${JSON.stringify(T3_FILE_LOOKS)};
const WAITS_FOR = ${JSON.stringify(WAITS_FOR)};
// A wait shorter than this is not announced, so a bash behind a quick write never flickers.
const NOTICE_MS = 250;

// One object per pi process: the bridge is a separate extension and a process can host several
// sessions, so a call is routed to the session that saw it.
const shared = (globalThis[Symbol.for("loom.toolOrdering")] ??= (() => {
  const sessions = new Set();
  const lookups = new Set();
  return {
    sessions,
    lookups,
    markLookup: (toolName) => void lookups.add(toolName),
    enter: async (toolCallId, signal, onUpdate) =>
      [...sessions].find((session) => session.saw(toolCallId))?.enter(toolCallId, signal, onUpdate),
    wrapsBuiltin: (name, sourcePath) => sourcePath !== undefined && [...sessions].some((session) => session.wrapped.get(name) === sourcePath),
  };
})());

// A t3-code tool's name without the prefix of either registration, else undefined.
const t3Name = (toolName) => /^mcp__t3[-_]code__(.+)$/.exec(toolName)?.[1];
const classOf = (toolName) => {
  const t3 = t3Name(toolName);
  if (t3 === undefined) return Object.hasOwn(CLASSES, toolName) ? CLASSES[toolName] : "free";
  if (T3_FILE_LOOKS.includes(t3)) return "fileLook";
  if (/^(t3_)?preview_/.test(t3)) return "browser";
  if (t3.startsWith("device_")) return "device";
  return shared.lookups.has(toolName) ? "free" : "loomAction";
};
const notifiesAnother = (a, b) =>
  t3Name(a.toolName) === "notify_thread" && t3Name(b.toolName) === "notify_thread" &&
  typeof a.input?.threadId === "string" && typeof b.input?.threadId === "string" && a.input.threadId !== b.input.threadId;
const waitsFor = (calls, index) =>
  calls.slice(0, index).filter((earlier) =>
    WAITS_FOR[classOf(calls[index].toolName)].includes(classOf(earlier.toolName)) && !notifiesAnother(calls[index], earlier));

// The current message's calls in the order written.
let calls = [];
pi.on("turn_start", () => {
  calls = [];
});
pi.on("tool_call", (event) => {
  if (event.parentToolCallId !== undefined) return;
  const { promise, resolve } = Promise.withResolvers();
  calls.push({ id: event.toolCallId, toolName: event.toolName, input: event.input, ended: false, taken: false, promise, resolve });
});
pi.on("tool_execution_end", (event) => {
  for (const call of calls) {
    if (call.id !== event.toolCallId) continue;
    call.ended = true;
    call.resolve();
  }
});

// Released by those calls ending or by the abort signal, and by nothing else: a timeout would let
// what depends on a long command start before it ends.
const settle = async (earlier, signal, onUpdate) => {
  const open = earlier.filter((call) => !call.ended);
  if (open.length === 0) return;
  const { promise: aborted, reject } = Promise.withResolvers();
  const onAbort = () => reject(signal.reason ?? new Error("Tool call aborted."));
  if (signal?.aborted) onAbort();
  signal?.addEventListener("abort", onAbort, { once: true });
  let noticed = false;
  const notice = (loomWaiting) =>
    onUpdate?.({ content: [{ type: "text", text: "Waiting for an earlier call in this message." }], details: { loomWaiting } });
  const timer = setTimeout(() => {
    noticed = true;
    notice(true);
  }, NOTICE_MS);
  try {
    await Promise.race([aborted, Promise.all(open.map((call) => call.promise))]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
    if (noticed) notice(false);
  }
};

const session = {
  // pi built-in -> the source path pi reports for this part's registration of it.
  wrapped: new Map(),
  saw: (toolCallId) => calls.some((call) => call.id === toolCallId),
  // A call no message holds (one a codemode script made) waits for nothing.
  enter: async (toolCallId, signal, onUpdate) => {
    const index = calls.findIndex((call) => call.id === toolCallId);
    if (index !== -1) await settle(waitsFor(calls, index), signal, onUpdate);
  },
  // For bg_wait: the nearest earlier bg_start no other bg_wait has taken, else the nearest, once it has ended.
  takeStart: async (toolCallId, signal, onUpdate) => {
    const index = calls.findIndex((call) => call.id === toolCallId);
    const starts = calls.slice(0, Math.max(0, index)).filter((call) => classOf(call.toolName) === "jobStart");
    const start = starts.findLast((call) => !call.taken) ?? starts.at(-1);
    if (start === undefined) return undefined;
    start.taken = true;
    await settle([start], signal, onUpdate);
    return start.id;
  },
};
ctx.toolOrdering = session;

// pi's own tools wait too: each is registered again as pi's factory builds it, with the options pi
// passes (PiToolOrdering.contract.test.ts pins them). One another extension already replaced is left
// alone, since pi keeps the first extension's registration and this one loads first.
pi.on("session_start", (_event, ext) => {
  shared.sessions.add(session);
  const sourceOf = (name) => pi.getAllTools().find((tool) => tool.name === name)?.sourceInfo;
  const builtin = ["read", "bash", "edit", "write"].filter((name) => sourceOf(name)?.source === "builtin");
  if (builtin.length === 0) return;
  const settings = PiCodingAgent.SettingsManager.inMemory(pi.getSettings());
  const definitions = {
    read: PiCodingAgent.createReadToolDefinition(ext.cwd, { autoResizeImages: settings.getImageAutoResize() }),
    bash: PiCodingAgent.createBashToolDefinition(ext.cwd, { commandPrefix: settings.getShellCommandPrefix(), shellPath: settings.getShellPath() }),
    edit: PiCodingAgent.createEditToolDefinition(ext.cwd),
    write: PiCodingAgent.createWriteToolDefinition(ext.cwd),
  };
  for (const name of builtin) {
    const definition = definitions[name];
    pi.registerTool({
      ...definition,
      async execute(toolCallId, params, signal, onUpdate, toolCtx) {
        await session.enter(toolCallId, signal, onUpdate);
        return definition.execute(toolCallId, params, signal, onUpdate, toolCtx);
      },
    });
    session.wrapped.set(name, sourceOf(name)?.path);
  }
});
pi.on("session_shutdown", () => {
  shared.sessions.delete(session);
});
`,
};
