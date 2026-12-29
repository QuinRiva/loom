// oxlint-disable effecttsgo/node-builtin-import -- drives the bundled pi binary as a child process
/**
 * Pins what the adapter relies on to tell a progress update from reasoning: the bundled pi writes
 * the extension's signature line right before the block's own `thinking_end`, and stores the block
 * as it came. Never skips: a pi bump that reorders the two fails here.
 */
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeReadline from "node:readline";

import { afterAll, expect, it } from "vite-plus/test";

import {
  LOOM_THINKING_SIGNATURE_STATUS_KEY,
  resolveBundledPiCliPath,
  THINKING_SIGNATURE_HEAD_CHARS,
} from "@t3tools/provider-pi/server/loom";
import { T3_MCP_BEARER_ENV, T3_MCP_URL_ENV } from "@t3tools/provider-pi/server/mcpExtensionSource";

import { assembleLoomExtensionSource, LOOM_EXTENSION_PARTS } from "./loomExtension.ts";

const BLOCKS = [
  { type: "thinking", thinking: "Weighing it up.", thinkingSignature: "reasoning".repeat(40) },
  { type: "thinking", thinking: "Half done.", thinkingSignature: "update".repeat(40) },
  { type: "thinking", thinking: "[Redacted]", thinkingSignature: "sealed", redacted: true },
  { type: "thinking", thinking: "Unsigned." },
  { type: "text", text: "Done." },
];

/** Streams BLOCKS the way pi-ai's Anthropic provider does: a signature lands before the block ends. */
const FAKE_MODEL = `
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai";
const zero = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
export default function (pi) {
  pi.registerProvider("fake", {
    baseUrl: "http://127.0.0.1:9", apiKey: "fake", api: "fake-api",
    models: [{ id: "fake", name: "Fake", reasoning: true, input: ["text"], cost: zero, contextWindow: 1000000, maxTokens: 8000 }],
    streamSimple: (model) => {
      const stream = createAssistantMessageEventStream();
      const partial = { role: "assistant", content: [], api: model.api, provider: model.provider, model: model.id, usage: { ...zero, totalTokens: 0, cost: { ...zero, total: 0 } }, stopReason: "stop", timestamp: Date.now() };
      queueMicrotask(() => {
        stream.push({ type: "start", partial });
        for (const [contentIndex, { thinkingSignature, ...block }] of ${JSON.stringify(BLOCKS)}.entries()) {
          const kind = block.type;
          const content = block[kind];
          partial.content.push(block);
          stream.push({ type: kind + "_start", contentIndex, partial });
          stream.push({ type: kind + "_delta", contentIndex, delta: content, partial });
          if (thinkingSignature) block.thinkingSignature = thinkingSignature;
          stream.push({ type: kind + "_end", contentIndex, content, partial });
        }
        stream.push({ type: "done", reason: "stop", message: partial });
        stream.end();
      });
      return stream;
    },
  });
}
`;

const root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "pi-thinking-signature-"));
afterAll(() => NodeFS.rmSync(root, { recursive: true, force: true }));
const write = (name: string, text: string) => {
  const path = NodePath.join(root, name);
  NodeFS.writeFileSync(path, text);
  return path;
};

interface PiEvent {
  readonly type: string;
  readonly statusKey?: string;
  readonly statusText?: string;
  readonly assistantMessageEvent?: { readonly type: string; readonly contentIndex: number };
  readonly message?: { readonly role: string; readonly content: unknown };
}

const runPi = () =>
  new Promise<ReadonlyArray<PiEvent>>((resolve, reject) => {
    const cliPath = resolveBundledPiCliPath();
    if (cliPath === undefined) throw new Error("the bundled pi did not resolve");
    const { [T3_MCP_URL_ENV]: _url, [T3_MCP_BEARER_ENV]: _token, ...ambient } = process.env;
    const extensions = [
      write("fake-model.ts", FAKE_MODEL),
      write("loom.ts", assembleLoomExtensionSource(LOOM_EXTENSION_PARTS)),
    ].flatMap((path) => ["-e", path]);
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
        NodePath.join(root, "sessions"),
        ...extensions,
      ],
      {
        cwd: root,
        env: { ...ambient, HOME: root, PI_CODING_AGENT_DIR: NodePath.join(root, "agent") },
        stdio: ["pipe", "pipe", "pipe"],
        timeout: 30_000,
      },
    );
    let stderr = "";
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr += chunk));
    const events: Array<PiEvent> = [];
    NodeReadline.createInterface({ input: child.stdout }).on("line", (line) => {
      const event = JSON.parse(line) as PiEvent;
      events.push(event);
      if (event.type === "agent_settled") child.stdin.end();
    });
    child.on("error", reject);
    child.on("close", (status) =>
      events.some((event) => event.type === "agent_settled")
        ? resolve(events)
        : reject(new Error(`pi exited (${status}) before settling\n${stderr}`)),
    );
    child.stdin.write(`${JSON.stringify({ type: "prompt", message: "go" })}\n`);
  });

it("hands over each thinking block's signature head just before the block ends", async () => {
  const events = await runPi();
  const ends = events.flatMap((event, index) =>
    event.assistantMessageEvent?.type === "thinking_end" ? [events[index - 1]!] : [],
  );
  expect(ends.map(({ statusKey, statusText }) => [statusKey, statusText])).toEqual(
    BLOCKS.slice(0, 4).map((block) => [
      LOOM_THINKING_SIGNATURE_STATUS_KEY,
      block.redacted ? "" : (block.thinkingSignature ?? "").slice(0, THINKING_SIGNATURE_HEAD_CHARS),
    ]),
  );
  const stored = events.find(
    (event) => event.type === "message_end" && event.message?.role === "assistant",
  );
  expect(stored?.message?.content).toEqual(BLOCKS);
});
