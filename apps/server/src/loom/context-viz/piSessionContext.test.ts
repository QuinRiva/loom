// oxlint-disable effecttsgo/node-builtin-import -- the cache-warm case writes a variant fixture to a temp dir.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { IMAGE_TOKENS, readPiSessionContext } from "./piSessionContext.ts";

const fixture = (name: string) => NodePath.join(import.meta.dirname, "fixtures", name);
const read = async (path: string) => (await readPiSessionContext(path))!;
const byId = async (name: string) => {
  const session = await read(fixture(name));
  return { session, item: (id: string) => session.items.find((item) => item.id === id)! };
};

describe("readPiSessionContext", () => {
  it("gives a gap with one item the whole measured budget", async () => {
    const { item } = await byId("identity.jsonl");
    expect(item("t1")).toMatchObject({ tokens: 1000, measured: true, firstSeenCall: 1 });
  });

  it("splits a shared gap by characters and sums to the budget", async () => {
    const { item } = await byId("identity.jsonl");
    expect([item("t2").tokens, item("t3").tokens]).toEqual([3000, 1000]);
    expect(item("t2").measured || item("t3").measured).toBe(false);
  });

  it("reserves image tokens before the character split", async () => {
    const { session, item } = await byId("identity.jsonl");
    const [prev, call] = [session.calls[2]!, session.calls[3]!];
    expect(item("t4").tokens).toBe(IMAGE_TOKENS + 100);
    expect(item("t4").tokens + item("t5").tokens).toBe(call.ctx - prev.ctx - prev.output);
  });

  it("rolls an aborted call's items into the next valid gap", async () => {
    const { session, item } = await byId("identity.jsonl");
    expect(session.calls[5]!.valid).toBe(false);
    expect(item("e014")).toMatchObject({ firstSeenCall: 6, userKind: "control_plane_notice" });
    expect(item("e014").tokens + item("e016").tokens).toBe(22863 - 22143 - 120);
    expect(session.diagnostics).toEqual({ malformedLines: 0, negativeGaps: 0, invalidCalls: 1 });
  });

  it("attributes every token of the latest prompt", async () => {
    for (const name of ["identity.jsonl", "compaction.jsonl"]) {
      const { session } = await byId(name);
      const inWindow = session.items.filter((item) => item.inWindow);
      expect(inWindow.reduce((sum, item) => sum + item.tokens, 0)).toBe(session.totals.latestCtx);
    }
  });

  it("gives pi's hidden T3 tool aliases no schema item", async () => {
    const alias = {
      name: "mcp__t3_code__read",
      description: "Same as mcp__t3-code__read.",
      parameters: { type: "object", properties: {} },
    };
    const lines = NodeFS.readFileSync(fixture("identity.jsonl"), "utf8")
      .split("\n")
      .map((line) => line.replace('"toolsAdded":[', `"toolsAdded":[${JSON.stringify(alias)},`));
    const path = NodePath.join(
      NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "context-viz-")),
      "s.jsonl",
    );
    NodeFS.writeFileSync(path, lines.join("\n"));
    const session = await read(path);
    const schemas = session.items.filter((item) => item.kind === "tool_schema");
    expect(schemas.length).toBeGreaterThan(0);
    expect(schemas.filter((item) => item.tool === alias.name)).toEqual([]);
  });

  it("counts a progress update as the message it is shown as, not as thinking", async () => {
    const update = {
      type: "thinking",
      thinking: "Two of the five files are done.",
      thinkingSignature: Buffer.from("\x08\x04B\tnarration\x12\x0c", "latin1").toString("base64"),
    };
    const lines = NodeFS.readFileSync(fixture("identity.jsonl"), "utf8").replace(
      '{"type":"text","text":"Looking."}',
      JSON.stringify(update),
    );
    const path = NodePath.join(
      NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "context-viz-")),
      "s.jsonl",
    );
    NodeFS.writeFileSync(path, lines);
    const { items } = await read(path);
    expect([0, 1].map((index) => items.find((item) => item.id === `e003:c${index}`)?.kind)).toEqual(
      ["assistant_thinking", "assistant_text"],
    );
  });

  describe("a later system entry", () => {
    // The update lands in the gap before the call at 22863, which measures 600 tokens.
    const withUpdate = async (addendum: string, cacheRead = 22143) => {
      const update = JSON.stringify({
        type: "message",
        id: "sys2",
        timestamp: "2026-10-28T01:02:00.000Z",
        message: {
          role: "system",
          content: "",
          sections: { addendum },
          toolsRemoved: [{ name: "demo_schedule_task" }],
        },
      });
      const lines = NodeFS.readFileSync(fixture("identity.jsonl"), "utf8").split("\n");
      const at = lines.findIndex((line) => line.includes("Try again."));
      const path = NodePath.join(
        NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "context-viz-")),
        "s.jsonl",
      );
      const rest = lines
        .slice(at)
        .map((line) =>
          line.replace(
            '"cacheRead":22143,"cacheWrite":720',
            `"cacheRead":${cacheRead},"cacheWrite":${22863 - cacheRead}`,
          ),
        );
      NodeFS.writeFileSync(path, [...lines.slice(0, at), update, ...rest].join("\n"));
      const session = await read(path);
      const inWindow = session.items.filter((entry) => entry.inWindow);
      expect(inWindow.reduce((sum, entry) => sum + entry.tokens, 0)).toBe(session.totals.latestCtx);
      return (id: string) => session.items.find((entry) => entry.id === id)!;
    };

    it("keeps what it re-sends when the gap shows it appended", async () => {
      const item = await withUpdate("a shorter addendum");
      for (const id of ["e001:addendum", "e001:demo_schedule_task"]) {
        expect(item(id)).toMatchObject({ inWindow: true, superseded: true });
      }
      expect(item("sys2:addendum")).toMatchObject({ inWindow: true, firstSeenCall: 6 });
      expect(item("sys2:addendum").superseded).toBeUndefined();
    });

    it("retires what it replaces or removes when the gap shows a rewritten head", async () => {
      const { item: base } = await byId("identity.jsonl");
      const { tokens, chars } = base("e001:addendum");
      const freed = tokens + base("e001:demo_schedule_task").tokens;
      const messages = base("e014").chars + base("e016").chars;
      // Sized so that the 600-token gap is this addendum and the messages, less what it and the
      // removal retire; the call is cold, as a rewritten head leaves it.
      const size = Math.round(((600 + freed) * chars) / tokens) - messages;
      const item = await withUpdate("x".repeat(size), 0);
      for (const id of ["e001:addendum", "e001:demo_schedule_task"]) {
        expect(item(id)).toMatchObject({ inWindow: false, superseded: true, carriedCalls: 5 });
      }
      expect(item("sys2:addendum")).toMatchObject({ inWindow: true, firstSeenCall: 6 });
    });
  });

  describe("a section that keeps changing", () => {
    // 2,800 characters weigh 1,000 tokens; the head's other section weighs 100.
    const V = (letter: string) => letter.repeat(2800);
    const at = "2026-10-28T01:02:00.000Z";
    const system = (id: string, sections: Record<string, string>) => ({
      type: "message",
      id,
      timestamp: at,
      message: { role: "system", content: "", sections },
    });
    const user = (id: string) => ({
      type: "message",
      id,
      timestamp: at,
      message: { role: "user", content: "x".repeat(28) },
    });
    const call = (id: string, ctx: number, model = "demo-model-1", cacheRead = 0) => ({
      type: "message",
      id,
      timestamp: at,
      message: {
        role: "assistant",
        model,
        content: [{ type: "text", text: "ok" }],
        stopReason: "stop",
        usage: {
          input: 0,
          output: 10,
          cacheRead,
          cacheWrite: ctx - cacheRead,
          cost: { cacheRead: 0, cacheWrite: 0, total: 0 },
        },
      },
    });
    const copies = async (entries: ReadonlyArray<object>) => {
      const path = NodePath.join(
        NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "context-viz-")),
        "s.jsonl",
      );
      NodeFS.writeFileSync(path, entries.map((entry) => JSON.stringify(entry)).join("\n"));
      const session = await read(path);
      const inWindow = session.items.filter((entry) => entry.inWindow);
      expect(inWindow.reduce((sum, entry) => sum + entry.tokens, 0)).toBe(session.totals.latestCtx);
      const contexts = inWindow.filter((entry) => entry.label === "project_context");
      return {
        superseded: contexts.filter((entry) => entry.superseded).map((entry) => entry.id),
        current: contexts.filter((entry) => !entry.superseded),
        base: inWindow.find((entry) => entry.kind === "compaction_base"),
      };
    };
    const twoChanges = [
      system("s1", { addendum: "a".repeat(280), project_context: V("1") }),
      user("u1"),
      call("a1", 1110),
      system("s2", { project_context: V("2") }),
      user("u2"),
      call("a2", 2130),
      system("s3", { project_context: V("3") }),
      user("u3"),
      call("a3", 3150),
    ];

    it("counts every older copy the window still carries", async () => {
      const { superseded, current } = await copies(twoChanges);
      expect(superseded).toEqual(["s1:project_context", "s2:project_context"]);
      expect(current).toMatchObject([{ id: "s3:project_context", tokens: 1000 }]);
    });

    it("counts a copy sent only by a call that failed", async () => {
      const { superseded, current } = await copies([
        ...twoChanges,
        system("s4", { project_context: V("4") }),
        call("a4", 0),
        system("s5", { project_context: V("5") }),
        user("u5"),
        call("a5", 5170),
      ]);
      expect(superseded).toEqual([
        "s1:project_context",
        "s2:project_context",
        "s3:project_context",
        "s4:project_context",
      ]);
      expect(current.map((entry) => entry.id)).toEqual(["s5:project_context"]);
    });

    // In each, the gap before the last call is what a rewritten head would leave: a short message.
    it("keeps the old copy when the call read past the prompt from cache", async () => {
      const long = { role: "user", content: "x".repeat(28_000) };
      const change = [
        system("s1", { project_context: V("1") }),
        { ...user("u1"), message: long },
        call("a1", 11_000),
        system("s2", { project_context: V("2") }),
        user("u2"),
      ];
      const cold = await copies([...change, call("a2", 11_020)]);
      expect(cold.superseded).toEqual([]);
      const warm = await copies([...change, call("a2", 11_020, "demo-model-1", 10_900)]);
      expect(warm.superseded).toEqual(["s1:project_context"]);
    });

    it("keeps the old copies when the same model has kept one before", async () => {
      const { superseded } = await copies([
        ...twoChanges,
        system("s4", { project_context: V("4") }),
        user("u4"),
        call("a4", 3160 - 3000 + 1010),
      ]);
      expect(superseded).toEqual([
        "s1:project_context",
        "s2:project_context",
        "s3:project_context",
      ]);
    });

    it("keeps the old copy when a large message leaves both readings possible", async () => {
      const { superseded } = await copies([
        system("s1", { project_context: V("1") }),
        user("u1"),
        call("a1", 1010),
        system("s2", { project_context: V("2") }),
        { ...user("u2"), message: { role: "user", content: "x".repeat(14_000) } },
        call("a2", 1010 + 10 + 5000),
      ]);
      expect(superseded).toEqual(["s1:project_context"]);
    });

    it("sizes a new copy by the density this session's tokenizer showed", async () => {
      // At half the usual tokens per character, an appended copy fits a rewrite at the usual one.
      const { superseded } = await copies([
        system("s1", { project_context: V("1") }),
        user("u1"),
        call("a1", 505),
        system("s2", { project_context: V("2") }),
        user("u2"),
        call("a2", 505 + 10 + 505),
      ]);
      expect(superseded).toEqual(["s1:project_context"]);
    });

    it("leaves the current copy current until a call has sent the change", async () => {
      const { superseded, current } = await copies([
        ...twoChanges,
        system("s4", { project_context: V("4") }),
        user("u4"),
        call("a4", 0),
      ]);
      expect(superseded).toEqual(["s1:project_context", "s2:project_context"]);
      expect(current.map((entry) => entry.id)).toEqual(["s3:project_context"]);
    });

    it("drops all of them when a model that takes one head reads the thread", async () => {
      // The two older copies (2,000) leave as one of 1,000 and a short message arrive.
      const { superseded, current } = await copies([
        ...twoChanges,
        system("s4", { project_context: V("4") }),
        user("u4"),
        call("a4", 3160 - 3000 + 1010, "demo-model-2"),
      ]);
      expect(superseded).toEqual([]);
      expect(current.map((entry) => entry.id)).toEqual(["s4:project_context"]);
    });

    it("keeps them, at a sane size, when the prompt shrinks for another reason", async () => {
      const { superseded, current } = await copies([
        ...twoChanges.slice(0, 2),
        { ...user("big"), message: { role: "user", content: "x".repeat(28_000) } },
        call("a0", 11_110),
        ...twoChanges.slice(3, 5),
        call("a2", 3000),
      ]);
      expect(superseded).toEqual(["s1:project_context"]);
      expect(current).toMatchObject([{ tokens: 1000, measured: false }]);
    });

    it("starts again at a compaction, whose checkpoint is the copy a later change supersedes", async () => {
      const compacted = [
        ...twoChanges,
        {
          type: "compaction",
          id: "cmp",
          timestamp: at,
          summary: "s".repeat(280),
          systemMessage: { role: "system", content: "" },
        },
        user("u4"),
        call("a4", 1500),
      ];
      expect(await copies(compacted)).toMatchObject({
        superseded: [],
        current: [{ id: "cmp:project_context", tokens: 1000, measured: false }],
        base: { tokens: 400, measured: false },
      });
      const { superseded, current } = await copies([
        ...compacted,
        system("s5", { project_context: V("5") }),
        user("u5"),
        call("a5", 2520),
      ]);
      expect(superseded).toEqual(["cmp:project_context"]);
      expect(current.map((entry) => entry.id)).toEqual(["s5:project_context"]);
    });
  });

  it("opens a new series at a compaction with one measured base item", async () => {
    const { session, item } = await byId("compaction.jsonl");
    expect(session.calls.map((call) => [call.ctx, call.series])).toEqual([
      [5000, 0],
      [7100, 0],
      [3000, 1],
      [3560, 1],
    ]);
    expect(session.items.filter((entry) => entry.firstSeenCall === 2)).toEqual([
      expect.objectContaining({
        id: "cmp001",
        kind: "compaction_base",
        tokens: 3000,
        measured: true,
      }),
    ]);
    expect(item("c1").carriedCalls).toBe(1);
  });

  it("counts a cache-warm ping without touching the context", async () => {
    const source = fixture("identity.jsonl");
    const dir = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "context-viz-"));
    const cold = NodePath.join(dir, "no-warm.jsonl");
    const lines = NodeFS.readFileSync(source, "utf8").split("\n");
    NodeFS.writeFileSync(cold, lines.filter((line) => !line.includes('"cache_warm"')).join("\n"));
    const [warm, without] = [await read(source), await read(cold)];
    expect([warm.totals.cacheWarmCount, without.totals.cacheWarmCount]).toEqual([1, 0]);
    const strip = (session: typeof warm) => ({
      calls: session.calls,
      items: session.items,
      totals: { ...session.totals, cacheWarmCount: 0, cacheWarmCostUsd: 0 },
    });
    expect(strip(warm)).toEqual(strip(without));
  });
});
