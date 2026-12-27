// oxlint-disable effecttsgo/node-builtin-import, effecttsgo/global-timers -- drives the bundled pi binary as a child process with timeouts
/**
 * Pins the order of a message's calls on the bundled pi (Loom's `tool-ordering` part beside the
 * t3-code bridge), and that pi's own tools behave as they do without the part. A scripted
 * no-network model answers a prompt of tool calls with exactly those calls. Never skips: a pi bump
 * that loses the ordering or adds an option the part does not pass on fails here.
 */
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";
import * as NodeZlib from "node:zlib";

import { afterAll, afterEach, describe, expect, it } from "vite-plus/test";

import { resolveBundledPiCliPath } from "@t3tools/provider-pi/server/loom";
import {
  PI_T3_MCP_EXTENSION_SOURCE,
  T3_MCP_BEARER_ENV,
  T3_MCP_URL_ENV,
  T3_PI_MCP_EXTENSION_PATH_ENV,
  T3_PI_RUNTIME_MODE_ENV,
} from "@t3tools/provider-pi/server/mcpExtensionSource";

import { assembleLoomExtensionSource, LOOM_EXTENSION_PARTS } from "./loomExtension.ts";
import { SEARCH_GUARD_TIMEOUT_SECONDS } from "./loomExtensionParts/searchGuard.ts";
import { toolOrderingPart } from "./loomExtensionParts/toolOrdering.ts";

const RUN_TIMEOUT_MS = 60_000;
const GUARD_SECONDS = 1;

/** Answers a prompt holding a JSON array of `[tool, args]` with one message of those calls. */
const FAKE_MODEL = `
import { appendFileSync } from "node:fs";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai";

const zero = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
let nextId = 0;
export default function (pi) {
  pi.registerProvider("fake", {
    baseUrl: "http://127.0.0.1:9",
    apiKey: "fake",
    api: "fake-api",
    models: [{ id: "fake", name: "Fake", reasoning: false, input: ["text", "image"], cost: zero, contextWindow: 1000000, maxTokens: 8000 }],
    streamSimple: (model, context) => {
      appendFileSync(process.env.FAKE_LOG, JSON.stringify(context) + "\\n");
      const last = context.messages.at(-1);
      const asked = typeof last?.content === "string" ? last.content : last?.content?.[0]?.text;
      const calls = last?.role === "user" && asked.startsWith("[") ? JSON.parse(asked) : [];
      const content = calls.length === 0 ? [{ type: "text", text: "done" }]
        : calls.map(([name, args]) => ({ type: "toolCall", id: "call-" + ++nextId, name, arguments: args }));
      const stopReason = calls.length === 0 ? "stop" : "toolUse";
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

/** Another extension's guard: loaded last, so the ordering part has already seen the call. */
const REFUSER = `
export default function (pi) {
  pi.on("tool_call", (event) =>
    event.input?.command?.includes("refuse-me") ? { block: true, reason: "refused by another extension" } : undefined);
}
`;

type PiEvent = Record<string, unknown> & { readonly type: string };
type Call = readonly [name: string, args: Record<string, unknown>];
interface Content {
  readonly type: string;
  readonly text?: string;
  readonly data?: string;
}
interface ToolEnd {
  readonly toolCallId: string;
  readonly toolName: string;
  readonly isError: boolean;
  readonly durationMs?: number;
  readonly result: { readonly content: ReadonlyArray<Content>; readonly details?: unknown };
}
interface ToolUpdate {
  readonly toolCallId: string;
  readonly partialResult: { readonly details?: { readonly loomWaiting?: boolean } };
}
interface Message {
  readonly role: string;
  readonly toolCallId?: string;
  readonly content: string | ReadonlyArray<Content>;
}

const cliPath = resolveBundledPiCliPath();
const tmpRoot = NodeFS.realpathSync(
  NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "pi-tool-ordering-")),
);
const work = NodePath.join(tmpRoot, "work");
const agentDir = NodePath.join(tmpRoot, "agent");
const inWork = (name: string) => NodePath.join(work, name);
const write = (path: string, text: string) => {
  NodeFS.mkdirSync(NodePath.dirname(path), { recursive: true });
  NodeFS.writeFileSync(path, text);
  return path;
};

const fakeModel = write(NodePath.join(tmpRoot, "fake-model.ts"), FAKE_MODEL);
const refuser = write(NodePath.join(tmpRoot, "refuser.ts"), REFUSER);
const bridge = write(NodePath.join(tmpRoot, "bridge.ts"), PI_T3_MCP_EXTENSION_SOURCE);
/** The whole extension, with the search guard's timeout cut from 30 s so a test can sit it out. */
const extensionSource = (parts: typeof LOOM_EXTENSION_PARTS) =>
  assembleLoomExtensionSource(parts).replace(
    `const TIMEOUT_SECONDS = ${SEARCH_GUARD_TIMEOUT_SECONDS};`,
    `const TIMEOUT_SECONDS = ${GUARD_SECONDS};`,
  );
const withPart = write(
  NodePath.join(tmpRoot, "with", "loom.ts"),
  extensionSource(LOOM_EXTENSION_PARTS),
);
const withoutPart = write(
  NodePath.join(tmpRoot, "without", "loom.ts"),
  extensionSource(LOOM_EXTENSION_PARTS.filter((part) => part !== toolOrderingPart)),
);
// `~` in shellPath and the prefix reach bash only when the part passes pi's own options on.
NodeFS.chmodSync(
  write(NodePath.join(tmpRoot, "shell.sh"), '#!/bin/bash\nexport VIA_SHELL=yes\nexec bash "$@"\n'),
  0o755,
);
const writeSettings = (autoResize: boolean) =>
  write(
    NodePath.join(agentDir, "settings.json"),
    JSON.stringify({
      shellPath: "~/shell.sh",
      shellCommandPrefix: "export VIA_PREFIX=yes",
      images: { autoResize },
    }),
  );
writeSettings(true);

type Mode = "full-access" | "approval-required" | "auto-accept-edits";
const running = new Set<{ readonly stop: () => void }>();
let starts = 0;

/** Bundled pi in RPC mode; `next` resolves on the first matching event after the call. */
const startPi = (options: { readonly ordering?: boolean; readonly mode?: Mode } = {}) => {
  if (cliPath === undefined) {
    throw new Error("the bundled pi (@earendil-works/pi-coding-agent bin.pi) did not resolve");
  }
  NodeFS.rmSync(work, { recursive: true, force: true });
  NodeFS.mkdirSync(work);
  const fakeLog = NodePath.join(tmpRoot, `fake-${++starts}.log`);
  const { [T3_MCP_URL_ENV]: _url, [T3_MCP_BEARER_ENV]: _token, ...ambient } = process.env;
  const child = NodeChildProcess.spawn(
    cliPath,
    [
      "--mode",
      "rpc",
      "--offline",
      "--no-skills",
      "--provider",
      "fake",
      "--model",
      "fake",
      "--session-dir",
      NodePath.join(tmpRoot, "sessions"),
      ...[fakeModel, options.ordering === false ? withoutPart : withPart, bridge, refuser].flatMap(
        (path) => ["-e", path],
      ),
    ],
    {
      cwd: work,
      env: {
        ...ambient,
        HOME: tmpRoot,
        PI_CODING_AGENT_DIR: agentDir,
        FAKE_LOG: fakeLog,
        [T3_PI_RUNTIME_MODE_ENV]: options.mode ?? "full-access",
        [T3_PI_MCP_EXTENSION_PATH_ENV]: bridge,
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
  const send = (command: Record<string, unknown>) =>
    child.stdin.write(`${JSON.stringify(command)}\n`);
  const next = (match: (event: PiEvent) => boolean) => {
    const event = failure
      ? Promise.reject(failure)
      : new Promise<PiEvent>((resolve, reject) => waiters.add({ match, resolve, reject }));
    // A wait a failed test abandoned must not surface again as an unhandled rejection.
    event.catch(() => undefined);
    return event;
  };
  const stop = () => {
    running.delete(handle);
    clearTimeout(guard);
    child.kill();
  };
  const since = (from: number) => events.slice(from);
  /** Sends one message of calls; `settled` resolves with what the run then produced. */
  const begin = (calls: ReadonlyArray<Call>) => {
    const from = events.length;
    const settled = next((event) => event.type === "agent_settled").then(() => {
      const seen = since(from);
      const of = <T>(type: string) => seen.filter((event) => event.type === type) as Array<T>;
      return {
        ends: of<ToolEnd>("tool_execution_end"),
        updates: of<ToolUpdate>("tool_execution_update"),
        prompts: of<{ readonly method: string; readonly title: string }>(
          "extension_ui_request",
        ).filter((request) => request.method === "confirm"),
        messages: of<{ readonly message: Message }>("message_end").map((event) => event.message),
      };
    });
    settled.catch(() => undefined);
    send({ type: "prompt", message: JSON.stringify(calls) });
    return settled;
  };
  const handle = {
    begin,
    next,
    send,
    stop,
    /** The contexts the model was sent, in order. */
    sent: () =>
      NodeFS.readFileSync(fakeLog, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as Record<string, unknown>),
  };
  running.add(handle);
  return handle;
};
afterEach(() => {
  for (const pi of running) pi.stop();
});
afterAll(() => NodeFS.rmSync(tmpRoot, { recursive: true, force: true }));

const textOf = (content: Message["content"]) =>
  typeof content === "string" ? content : content.map((part) => part.text ?? "").join("");
type Run = Awaited<ReturnType<ReturnType<typeof startPi>["begin"]>>;
/** The run's tool results as the model received them, in the order pi recorded them. */
const results = (run: Run) => run.messages.filter((message) => message.role === "toolResult");
const waitingFlags = (run: Run) =>
  run.updates.flatMap(({ partialResult }) =>
    partialResult.details?.loomWaiting === undefined ? [] : [partialResult.details.loomWaiting],
  );
const isWaiting = (event: PiEvent) =>
  event.type === "tool_execution_update" &&
  (event as unknown as ToolUpdate).partialResult.details?.loomWaiting === true;

/** A solid RGB PNG wider than pi's resize limit. */
const largePng = () => {
  const [width, height] = [3000, 40];
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(NodeZlib.crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const pixels = Buffer.alloc((width * 3 + 1) * height);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", NodeZlib.deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};

describe("a message's calls on the bundled pi", () => {
  it("a read returns what an earlier bash of the message writes, and says it waited", async () => {
    const pi = startPi();
    const calls: ReadonlyArray<Call> = [
      ["bash", { command: "sleep 0.5; echo NEW > f.txt" }],
      ["read", { path: "f.txt" }],
      ["bash", { command: "echo beside" }],
    ];
    const absent = await pi.begin(calls);
    expect(results(absent).map((result) => textOf(result.content).trim())).toEqual([
      "(no output)",
      "NEW",
      "beside",
    ]);
    // The bash beside it did not wait, and results keep the order written, not the order ended.
    expect(absent.ends.map((end) => end.toolCallId)).toEqual(["call-3", "call-1", "call-2"]);
    expect(waitingFlags(absent)).toEqual([true, false]);
    const waiting = absent.updates.find((update) => update.partialResult.details?.loomWaiting);
    expect(waiting?.toolCallId).toBe("call-2");

    NodeFS.writeFileSync(inWork("f.txt"), "OLD\n");
    const stale = await pi.begin(calls);
    expect(textOf(results(stale)[1]!.content).trim()).toBe("NEW");
  });

  it("two bash commands overlap, and a bash waits for the write before it", async () => {
    const pi = startPi();
    // Each ends only once the other has begun, so one after the other would time out.
    const meet = (mine: string, other: string): Call => [
      "bash",
      { command: `touch ${mine}; until [ -e ${other} ]; do sleep 0.05; done`, timeout: 20 },
    ];
    const overlap = await pi.begin([meet("a", "b"), meet("b", "a")]);
    expect(overlap.ends.map((end) => end.isError)).toEqual([false, false]);
    const chained = await pi.begin([
      ["write", { path: "w.txt", content: "written\n" }],
      ["bash", { command: "cat w.txt" }],
    ]);
    expect(textOf(results(chained)[1]!.content).trim()).toBe("written");
    expect(waitingFlags(chained)).toEqual([]);
  });

  it("bg_start runs the script an earlier bash writes, and bg_wait with a made-up id waits on it", async () => {
    const pi = startPi();
    const run = await pi.begin([
      [
        "bash",
        { command: "sleep 0.5; printf 'sleep 0.5\\necho from-script\\n' > s.sh; chmod +x s.sh" },
      ],
      ["bg_start", { command: "./s.sh", min_minutes: 0, max_minutes: 1 }],
      ["bg_wait", { id: "PLACEHOLDER" }],
    ]);
    const waited = textOf(results(run)[2]!.content);
    expect(waited).toMatch(
      /^No job PLACEHOLDER exists\. This waited on (j\w{4}), the job the bg_start before this call in the same message started\.\nBackground job \1 finished \(exit 0\)/,
    );
    expect(waited).toContain("from-script");
    // Both held calls said so: the bg_start behind the bash and the bg_wait behind the bg_start.
    const held = run.updates.filter((update) => update.partialResult.details?.loomWaiting === true);
    expect(held.map((update) => update.toolCallId)).toEqual(["call-2", "call-3"]);
  });

  it("a refused call holds nothing up", async () => {
    const pi = startPi();
    NodeFS.writeFileSync(inWork("f.txt"), "there\n");
    const run = await pi.begin([
      ["bash", { command: "echo refuse-me" }],
      ["bash", { command: "pkill node" }],
      ["bash", {}],
      ["nonesuch", {}],
      ["read", { path: "f.txt" }],
    ]);
    expect(run.ends.map((end) => end.isError)).toEqual([true, true, true, true, false]);
    expect(textOf(results(run)[0]!.content)).toContain("refused by another extension");
    expect(textOf(results(run)[1]!.content)).toContain("Blocked by the t3 command guard");
    expect(waitingFlags(run)).toEqual([]);
  });

  it("Stop ends a held call at once, and the next prompt runs", async () => {
    const pi = startPi();
    const held = pi.next(isWaiting);
    const stopped = pi.begin([
      ["bash", { command: "sleep 30" }],
      ["read", { path: "f.txt" }],
      ["bg_start", { command: "touch started", min_minutes: 0, max_minutes: 1 }],
      ["bg_wait", { id: "x" }],
    ]);
    await held;
    pi.send({ type: "abort" });
    const run = await stopped;
    expect(run.ends.map((end) => end.isError)).toEqual([true, true, true, true]);
    // pi's own measure of each call: all ended long before the 30 s command would have.
    for (const end of run.ends) expect(end.durationMs).toBeLessThan(5000);
    expect(NodeFS.existsSync(inWork("started"))).toBe(false);
    const after = await pi.begin([
      ["bash", { command: "echo again > f.txt" }],
      ["read", { path: "f.txt" }],
    ]);
    expect(textOf(results(after)[1]!.content).trim()).toBe("again");
  });

  it("a steer neither releases nor cancels a held call, and lands where it does without the part", async () => {
    const steered = async (ordering: boolean) => {
      const pi = startPi({ ordering });
      NodeFS.writeFileSync(inWork("f.txt"), "OLD\n");
      const started = pi.next(
        (event) => event.type === "tool_execution_start" && event["toolName"] === "read",
      );
      const run = pi.begin([
        ["bash", { command: "sleep 2; echo NEW > f.txt" }],
        ["read", { path: "f.txt" }],
      ]);
      await started;
      pi.send({ type: "prompt", message: "steer", streamingBehavior: "steer" });
      const { messages } = await run;
      pi.stop();
      return messages;
    };
    const [held, unheld] = [await steered(true), await steered(false)];
    const shape = (messages: ReadonlyArray<Message>) =>
      messages.map((message) => message.toolCallId ?? message.role);
    expect(textOf(held.filter((message) => message.role === "toolResult")[1]!.content)).toBe(
      "NEW\n",
    );
    expect(shape(held)).toEqual(shape(unheld));
    expect(shape(held).slice(-4)).toEqual(["call-1", "call-2", "user", "assistant"]);
  });
});

describe("pi's own tools, registered again by the part", () => {
  it("behave as they do without it, and the model is sent the same prompt and tools", async () => {
    const image = largePng();
    const observe = async (ordering: boolean) => {
      const pi = startPi({ ordering });
      NodeFS.writeFileSync(inWork("big.png"), image);
      NodeFS.writeFileSync(inWork("text.txt"), "one\ntwo\nthree\n");
      const seen: Array<unknown> = [];
      // One call per message, so nothing waits and only the tools themselves are compared.
      for (const call of [
        ["read", { path: "text.txt" }],
        ["read", { path: "text.txt", offset: 2, limit: 1 }],
        ["read", { path: "big.png" }],
        ["read", { path: "missing.txt" }],
        ["write", { path: "dir/new.txt", content: "a\nb\n" }],
        ["edit", { path: "dir/new.txt", edits: [{ oldText: "b", newText: "c" }] }],
        ["edit", { path: "dir/new.txt", edits: [{ oldText: "absent", newText: "c" }] }],
        ["bash", { command: "echo $VIA_SHELL $VIA_PREFIX; cat dir/new.txt" }],
        ["bash", { command: "head -c 61440 /dev/zero | tr '\\0' x | fold -w 99" }],
        ["bash", { command: "echo failing; exit 3" }],
        ["bash", { command: "echo slow; sleep 5", timeout: 1 }],
      ] satisfies ReadonlyArray<Call>) {
        const run = await pi.begin([call]);
        seen.push({ call, result: run.ends[0]!.result, isError: run.ends[0]!.isError });
      }
      const contexts = pi.sent();
      pi.stop();
      const plain = (value: unknown) =>
        JSON.parse(
          JSON.stringify(value)
            .replace(/pi-bash-[\w-]+/g, "pi-bash-ID")
            .replace(/"(wall_time_seconds|timestamp|durationMs)":[\d.]+/g, '"$1":0'),
        ) as unknown;
      return { seen: plain(seen), contexts: plain(contexts) };
    };
    const [part, stock] = [await observe(true), await observe(false)];
    const text = JSON.stringify(part.seen);
    expect(text).toContain("yes yes");
    expect(text).toContain("Full output: ");
    expect(text).toContain("Command exited with code 3");
    expect(text).toContain("Command timed out after 1 seconds");
    expect(text).toMatch(/original 3000x40/);
    expect(part.seen).toEqual(stock.seen);
    // Byte for byte, tool order included: the whole transcript the model was sent.
    expect(JSON.stringify(part.contexts)).toBe(JSON.stringify(stock.contexts));
    expect(JSON.stringify(part.contexts)).toContain("Execute a bash command");

    // The factory resizes by default, so only the setting turned off shows it is passed on.
    writeSettings(false);
    const pi = startPi();
    NodeFS.writeFileSync(inWork("big.png"), image);
    const unresized = await pi.begin([["read", { path: "big.png" }]]);
    writeSettings(true);
    expect(results(unresized)[0]!.content).toContainEqual(
      expect.objectContaining({ type: "image", data: image.toString("base64") }),
    );
  });

  it("keep the bridge's permission prompts and Loom's guards", async () => {
    const outside = NodePath.join(tmpRoot, "outside.txt");
    const prompted = async (mode: Mode, calls: ReadonlyArray<Call>) => {
      const pi = startPi({ mode });
      NodeFS.writeFileSync(inWork("f.txt"), "there\n");
      const titles: Array<string> = [];
      for (const call of calls) {
        const asked = pi.next(
          (event) => event.type === "extension_ui_request" && event["method"] === "confirm",
        );
        void asked.then(
          (event) => pi.send({ type: "extension_ui_response", id: event["id"], confirmed: true }),
          () => undefined,
        );
        const run = await pi.begin([call]);
        expect(run.ends[0]!.isError, JSON.stringify([call, run.ends])).toBe(false);
        titles.push(run.prompts.map((prompt) => prompt.title).join() || "-");
      }
      pi.stop();
      return titles;
    };
    const edits: ReadonlyArray<Call> = [
      ["read", { path: "f.txt" }],
      ["write", { path: "g.txt", content: "x" }],
      ["edit", { path: "f.txt", edits: [{ oldText: "there", newText: "here" }] }],
      ["write", { path: outside, content: "x" }],
    ];
    expect(await prompted("approval-required", edits)).toEqual([
      "-",
      "Allow write?",
      "Allow edit?",
      "Allow write?",
    ]);
    expect(await prompted("auto-accept-edits", edits)).toEqual(["-", "-", "-", "Allow write?"]);

    const pi = startPi();
    const guarded = await pi.begin([["bash", { command: "pkill node" }]]);
    expect(textOf(results(guarded)[0]!.content)).toContain("Blocked by the t3 command guard");
    NodeChildProcess.execFileSync("mkfifo", [inWork("pipe")]);
    // grep blocks on the empty pipe until the timeout the search guard adds ends it.
    const bounded = await pi.begin([["bash", { command: "grep needle pipe" }]]);
    expect(textOf(results(bounded)[0]!.content)).toContain(
      `Command timed out after ${GUARD_SECONDS} seconds`,
    );
  });
});

describe("what the part mirrors of pi", () => {
  const piRoot = cliPath === undefined ? "" : NodePath.resolve(NodePath.dirname(cliPath), "../..");

  it("pi's built-in tools are the ones the part was written against", async () => {
    const { createAllToolDefinitions } = (await import(
      NodeURL.pathToFileURL(NodePath.join(piRoot, "dist/core/tools/index.js")).href
    )) as { createAllToolDefinitions: (cwd: string) => Record<string, unknown> };
    expect(
      Object.keys(createAllToolDefinitions(tmpRoot)),
      "pi's built-ins changed: decide whether the new one waits (TOOL_CLASSES) and is registered again in toolOrdering.ts",
    ).toEqual(["read", "bash", "powershell", "edit", "write", "grep", "find", "ls"]);
  });

  it("pi passes its built-ins the options the part passes", () => {
    const session = NodeFS.readFileSync(
      NodePath.join(piRoot, "dist/core/agent-session.js"),
      "utf8",
    );
    const options = /createAllToolDefinitions\(this\._cwd, (\{[\s\S]*?\})\);/.exec(session)?.[1];
    expect(
      options?.replace(/\s+/g, " "),
      "pi passes its built-ins different options: pass the same ones in toolOrdering.ts's session_start",
    ).toBe(
      "{ read: { autoResizeImages }, bash: { commandPrefix: shellCommandPrefix, shellPath }, }",
    );
  });
});
