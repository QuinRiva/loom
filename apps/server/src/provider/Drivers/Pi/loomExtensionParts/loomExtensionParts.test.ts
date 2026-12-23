// oxlint-disable effecttsgo/node-builtin-import, effecttsgo/global-timers -- the background-jobs cases run real processes on the wall clock.
// Loom's extension parts (plan track 3c, seam 3), each built exactly as 3a's assembler
// wraps it — `(pi, ctx) => { <source> }` — and driven through a stub pi. The search-guard
// cases are quarantine's searchGuardExtension.test.ts, unchanged but for the loader.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import { afterAll, afterEach, describe, expect, it } from "vite-plus/test";

import { LOOM_EXTENSION_PARTS, type LoomExtensionPart } from "../loomExtension.ts";
import { backgroundJobsPart } from "./backgroundJobs.ts";
import { commandGuardsPart } from "./commandGuards.ts";
import { searchGuardPart } from "./searchGuard.ts";

type Handler = (event: Record<string, unknown>, ctx: { cwd: string }) => unknown;

const CONSULT = "mcp__t3-code__consult_thread";

/**
 * Runs a part's body against a stub pi and `ctx` (and the assembled module's `loomFetch`, a free
 * variable in the part), returning the handlers it registered.
 */
const loadPart = (
  part: LoomExtensionPart,
  ctx: Record<string, unknown> = {},
  tools: ReadonlyArray<string | { name: string; description: string; parameters: unknown }> = [],
  loomFetch: (...args: ReadonlyArray<unknown>) => Promise<unknown> = () => Promise.resolve(null),
) => {
  const handlers = new Map<string, Handler>();
  const all = tools.map((tool) => (typeof tool === "string" ? { name: tool } : tool));
  const pi = {
    on: (event: string, handler: Handler) => handlers.set(event, handler),
    getAllTools: () => all,
    getActiveTools: () => all.map((tool) => tool.name),
    registerTool: () => undefined,
    sendMessage: () => undefined,
  };
  new Function("pi", "ctx", "loomFetch", part.source)(pi, ctx, loomFetch);
  return handlers;
};

let counter = 0;

// A Loom thread's session has the consult tool and tool_search; a plain pi session neither.
const loadGuard = (workstream = true) => {
  const handlers = loadPart(searchGuardPart, {}, workstream ? [CONSULT, "tool_search"] : []);
  return { toolCall: handlers.get("tool_call")!, toolResult: handlers.get("tool_result")! };
};

// A worktree path shaped like production: cockpit root > project > worktree.
const WORKTREE = "/home/u/.t3/cockpit/worktrees/loom/t3code-abc";
const ctx = { cwd: WORKTREE };

const bashCall = (command: string, extra?: Record<string, unknown>) => ({
  toolName: "bash",
  toolCallId: `tc-${counter++}`,
  input: { command, ...extra },
});

describe("search-guard part", () => {
  it("blocks an unbounded find over a foreign worktree (the motivating incident)", () => {
    const guard = loadGuard();
    const foreign = "/home/u/.roo/worktrees/PE-1593/data-pipeline-jobs";
    const result = guard.toolCall(
      bashCall(
        `cd ${foreign} && find . -name "mdx-review-blocks-spec.md" -not -path "*/node_modules/*"`,
      ),
      ctx,
    ) as { block?: boolean; reason?: string };
    expect(result?.block).toBe(true);
    expect(result?.reason).toContain(foreign);
    expect(result?.reason).toContain(CONSULT);
    expect(result?.reason).toContain("brief paths are authoritative");
    expect(result?.reason).toContain(
      "(0) if what you are hunting is a tool or a capability (a browser, a simulator, a linter a skill named), it is probably provided: `tool_search` loads loom's tools, and a skill's bundled files resolve against the skill's own directory, not your cwd; (1)",
    );
  });

  it("blocks unbounded find over vast roots: /, $HOME, worktree ancestors", () => {
    const guard = loadGuard();
    for (const root of [
      "/",
      NodeOS.homedir(),
      "/home/u/.t3/cockpit/worktrees", // strict ancestor of the worktree
      "/usr", // depth-1 dir
    ]) {
      const result = guard.toolCall(bashCall(`find ${root} -name x.md`), ctx) as {
        block?: boolean;
      };
      expect(result?.block, `should block find over ${root}`).toBe(true);
    }
  });
});

describe("command guards then pgrep rewrite, as assembled", () => {
  // pi's emitToolCall: every extension tool_call handler in registration order, on one shared
  // event, stopping at the first block.
  const toolCall = (command: string) => {
    const event = bashCall(command);
    for (const part of LOOM_EXTENSION_PARTS.filter((p) => p.source.includes(`pi.on("tool_call"`))) {
      const result = loadPart(part).get("tool_call")?.(event, ctx) as
        | { block?: boolean; reason?: string }
        | undefined;
      if (result?.block) return { reason: result.reason, command: event.input.command };
    }
    return { reason: undefined, command: event.input.command };
  };

  it("blocks pkill by pattern before the rewrite can hide it", () => {
    const out = toolCall("pkill -f marker; echo done");
    expect(out.reason).toMatch(/^Blocked by the t3 command guard: killing by pattern/);
    expect(out.reason).toContain("can kill another thread's process on this shared machine");
  });

  it("lets a self-matching pgrep through and rewrites it so it no longer matches its shell", () => {
    const marker = `loom-pgrep-assembled-${process.pid}`;
    const out = toolCall(
      `while pgrep -f "${marker} loop" >/dev/null; do exit 9; done; pgrep -f ${marker} || echo none`,
    );
    expect(out.reason).toBeUndefined();
    expect(out.command).not.toContain(marker);
    const result = NodeChildProcess.spawnSync(
      "bash",
      ["-c", `export LOOM_PREFIX=1\n${out.command}`],
      {
        encoding: "utf8",
      },
    );
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe("none");
  });
});

describe("command-guards part", () => {
  const HTML_PREVIEW = "mcp__t3-code__html_preview";
  /** Runs one bash call through the guard: the block reason, the command as run, and the note. */
  const run = (command: string, tools = [HTML_PREVIEW]) => {
    const handlers = loadPart(commandGuardsPart, {}, tools);
    const event = bashCall(command);
    const result = handlers.get("tool_call")!(event, ctx) as
      | { block: boolean; reason: string }
      | undefined;
    const after = handlers.get("tool_result")!(
      { toolName: "bash", toolCallId: event.toolCallId, content: [{ type: "text", text: "out" }] },
      ctx,
    ) as { content: Array<{ text: string }> } | undefined;
    return {
      reason: result?.reason,
      command: (event.input as { command: string }).command,
      note: after?.content
        .slice(1)
        .map((c) => c.text)
        .join(""),
    };
  };

  it("blocks killing by pattern", () => {
    for (const command of [
      `pkill -f vite`,
      `pkill node`,
      `pgrep -f vite | xargs kill`,
      `kill $(pgrep -f "vite --port 5173")`,
      `sleep 1; kill -9 \`pgrep node\``,
      `kill "$(pgrep -f vite)"`,
    ]) {
      expect(run(command).reason, command).toContain("killing by pattern");
    }
  });

  // The guard reads pi's group from /proc/self/stat; the stub runs it in this process, so the
  // test reads the same file rather than assuming the runner's group.
  const stat = NodeFS.readFileSync("/proc/self/stat", "utf8");
  const ownGroup = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[2]);

  it("blocks signalling pi's own process group, or a group it cannot rule out", () => {
    for (const command of [
      `kill -- -${ownGroup}`,
      `kill -TERM -${ownGroup}`,
      `kill -9 -- -${ownGroup}`,
      `kill -s TERM -${ownGroup}`,
      `sudo /bin/kill -KILL -- -${ownGroup}`,
      `kill -TERM -- -$(ps -o pgid= -p 2455179)`,
      `kill -- -"$(ps -o pgid= -p 42 | tr -d ' ')"`,
      `PGID=$(ps -o pgid= -p 42); kill -TERM -$PGID`,
      `kill -- "-$pgid"`,
      `kill -- -0`,
      `kill -TERM -1`,
    ]) {
      const reason = run(command).reason;
      expect(reason, command).toContain("this signals a whole process group");
      expect(reason, command).toContain("`kill -TERM -- -<pgid>`");
    }
  });

  it("quotes an unquoted heredoc delimiter whose body has backticks", () => {
    const out = run("cat <<EOF > msg.md\nRun `vp check` before shipping.\nEOF\ncurl -d @msg.md x");
    expect(out.command).toBe(
      "cat <<'EOF' > msg.md\nRun `vp check` before shipping.\nEOF\ncurl -d @msg.md x",
    );
    expect(out.note).toContain("(`<<EOF` became `<<'EOF'`)");
    const dash = run("cat <<-END\n\tuse `rg`\n\tEND");
    expect(dash.command).toBe("cat <<-'END'\n\tuse `rg`\n\tEND");
  });
});

describe("background-jobs part", () => {
  const SUBMIT = "mcp__t3-code__workstream_submit";
  const root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "pi-bg-jobs-test-"));
  afterAll(() => NodeFS.rmSync(root, { recursive: true, force: true }));
  // Every loaded instance adds a SIGTERM listener at session_start; session_shutdown removes it.
  const shutdowns: Array<() => void> = [];
  afterEach(() => shutdowns.splice(0).forEach((shutdown) => shutdown()));

  interface Sent {
    readonly message: { readonly customType: string; readonly content: string };
    readonly options: { readonly triggerTurn?: boolean; readonly deliverAs?: string };
  }
  type ToolResult = { content: Array<{ text: string }> };

  /** One pi process: the part's body against a stub pi, started on `sessionDir`'s session s1. */
  const load = (sessionDir = NodeFS.mkdtempSync(NodePath.join(root, "session-")), cwd = root) => {
    const handlers = new Map<string, (event: unknown, ext?: unknown) => unknown>();
    const tools = new Map<
      string,
      { execute: (...args: ReadonlyArray<unknown>) => Promise<ToolResult> }
    >();
    const sent: Array<Sent> = [];
    const statuses: Array<{ running: number; wake?: { summary: string; outcome: string } }> = [];
    let onSend = () => {};
    let pending = false;
    const pi = {
      on: (name: string, handler: (event: unknown, ext?: unknown) => unknown) =>
        handlers.set(name, handler),
      registerTool: (tool: { name: string; execute: () => Promise<ToolResult> }) =>
        tools.set(tool.name, tool),
      sendMessage: (message: Sent["message"], options: Sent["options"]) => {
        sent.push({ message, options });
        onSend();
      },
    };
    new Function("pi", "ctx", backgroundJobsPart.source)(pi, {});
    const ext = {
      cwd,
      ui: {
        setStatus: (key: string, text: string) => {
          expect(key).toBe("loom-jobs");
          statuses.push(JSON.parse(text));
        },
      },
      sessionManager: { getSessionDir: () => sessionDir, getSessionId: () => "s1" },
      hasPendingMessages: () => pending,
    };
    handlers.get("session_start")!({ type: "session_start" }, ext);
    const shutdown = () => handlers.get("session_shutdown")!({ type: "session_shutdown" }, ext);
    shutdowns.push(shutdown);
    const textOf = (result: ToolResult) => result.content[0]!.text;
    return {
      sessionDir,
      sent,
      statuses,
      shutdown,
      /** Resolves at the next sendMessage. */
      nextSend: () => new Promise<void>((resolve) => (onSend = resolve)),
      start: async (command: string, minMinutes = 0, maxMinutes = 1) => {
        const text = textOf(
          await tools
            .get("bg_start")!
            .execute(
              "call",
              { command, min_minutes: minMinutes, max_minutes: maxMinutes },
              undefined,
              undefined,
              ext,
            ),
        );
        const [, id, pid] = /^(?:Started|Background) job (j\w{4})(?: \(pid (\d+)\))?/.exec(text)!;
        return { text, id: id!, pid: Number(pid) };
      },
      wait: async (id: string, timeoutSeconds?: number, signal?: AbortSignal) =>
        textOf(
          await tools
            .get("bg_wait")!
            .execute(
              "call",
              { id, ...(timeoutSeconds === undefined ? {} : { timeout_s: timeoutSeconds }) },
              signal,
              undefined,
              ext,
            ),
        ),
      /** A prompt arriving while the turn runs (`streamingBehavior` set) or idle (unset). */
      input: (streamingBehavior?: "steer" | "followUp") =>
        handlers.get("input")!(
          { type: "input", text: "hello", source: "rpc", streamingBehavior },
          ext,
        ),
      /** Whether pi holds a queued message, which it sets once every input handler has resolved. */
      queue: (queued: boolean) => (pending = queued),
      submit: () =>
        handlers.get("tool_call")!({ toolName: SUBMIT, toolCallId: "s", input: {} }) as
          | { block: boolean; reason: string }
          | undefined,
    };
  };
  /** Resolves once `pid` has exited (tail checks it about once a second). */
  const exited = (pid: number) =>
    new Promise((resolve) =>
      NodeChildProcess.spawn("tail", [`--pid=${pid}`, "-f", "/dev/null"]).on("exit", resolve),
    );

  it("bg_wait returns the exit shape with the job's output, and nothing else is sent", async () => {
    const jobs = load();
    const { text, id } = await jobs.start("echo a; sleep 0.3; echo b", 0, 1);
    expect(text).toContain("Expected 0 to 1 min. bg_wait " + id + " returns when it exits;");
    const result = await jobs.wait(id, 30);
    expect(result).toMatch(
      new RegExp(
        `^Background job ${id} finished \\(exit 0\\) after 0 s, inside your 0 to 1 min: \`echo a; sleep 0.3; echo b\`\nLog: .*${id}\\.log \\(2 lines\\)\nLast 2 lines:\na\nb$`,
      ),
    );
    expect(jobs.sent).toEqual([]);
    expect(jobs.statuses.at(-1)).toEqual({ running: 0 });
    expect(await jobs.wait(id, 30)).toBe(result);
  });

  it("a timeout returns progress with growth, refuses a submit, and a later wait returns at exit", async () => {
    const jobs = load();
    const { id, pid } = await jobs.start("echo a; sleep 1; echo b", 0, 1);
    const progress = await jobs.wait(id, 0.4);
    expect(progress).toMatch(
      new RegExp(
        `^Job ${id} still running after 0 s \\(your bounds: 0 to 1 min\\)\\. Log: 1 line, 2 B; \\+1 line, \\+2 B since it started 0 s ago; last write 0 s ago\\.\nLast 1 line:\na$`,
      ),
    );
    const refused = jobs.submit();
    expect(refused?.block).toBe(true);
    expect(refused?.reason).toContain(
      `Refused: background job ${id} (\`echo a; sleep 1; echo b\`) is still running`,
    );
    expect(refused?.reason).toContain(
      `or stop it (\`kill -- -${pid}\`) and say so, then submit again.`,
    );
    expect(await jobs.wait(id, 30)).toContain(`Background job ${id} finished (exit 0)`);
    expect(jobs.submit()).toBeUndefined();
    expect(jobs.sent).toEqual([]);
  });

  it("a steer ends a wait early with the job untouched, and a later wait returns its exit", async () => {
    const jobs = load();
    const { id } = await jobs.start("echo a; sleep 2; echo b", 0, 1);
    const waiting = jobs.wait(id, 60);
    // An idle prompt or a follow-up is not held behind the wait, so it does not end it.
    jobs.queue(true);
    jobs.input();
    jobs.input("followUp");
    // oxlint-disable-next-line t3code/no-real-time-wait-in-tests -- a real subprocess job: proves the wait has not resolved within a short real window
    const held = new Promise((resolve) => setTimeout(resolve, 300, "still waiting"));
    expect(await Promise.race([waiting, held])).toBe("still waiting");
    jobs.queue(false);
    jobs.input("steer");
    // Another extension's input handler may await I/O before pi queues the steer; the result
    // must not reach pi's loop before the steer does, or it would wait for the next batch.
    let queued = false;
    setTimeout(() => (queued = jobs.queue(true)), 100);
    const early = await waiting;
    expect(queued).toBe(true);
    const line = `Returned early because a message arrived for you; it follows this result. The job is untouched: bg_wait ${id} again to keep waiting.`;
    expect(early).toMatch(
      new RegExp(`^Job ${id} still running after 0 s \\(your bounds: 0 to 1 min\\)\\. `),
    );
    expect(early.slice(early.indexOf("\nLast 1 line:"))).toBe(`\nLast 1 line:\na\n${line}`);
    expect(jobs.statuses.at(-1)).toEqual({ running: 1 });
    expect(jobs.submit()?.block).toBe(true);
    // A steer still queued when a wait starts (one sent while you wrote the call) returns it at once.
    expect((await jobs.wait(id, 60)).split("\n").at(-1)).toBe(line);
    jobs.queue(false);
    expect(await jobs.wait(id, 30)).toContain(`Background job ${id} finished (exit 0)`);
    expect(jobs.sent).toEqual([]);
  });

  it("an exit with nobody waiting wakes once, the status line carrying the summary first", async () => {
    const jobs = load();
    const sent = jobs.nextSend();
    const { id } = await jobs.start("echo done; exit 3", 0, 1);
    await sent;
    expect(jobs.sent).toHaveLength(1);
    expect(jobs.sent[0]!.options).toEqual({ triggerTurn: true });
    expect(jobs.sent[0]!.message.customType).toBe("loom-bg-job");
    expect(jobs.sent[0]!.message.content).toContain(`Background job ${id} finished (exit 3)`);
    expect(jobs.statuses).toEqual([
      { running: 0 },
      { running: 1 },
      {
        running: 0,
        wake: { summary: "Background job finished (exit 3): echo done; exit 3", outcome: "failed" },
      },
    ]);
    // A wait after the wake went out points at it instead of delivering the result twice.
    expect(await jobs.wait(id, 30)).toBe(
      `Background job ${id} finished (exit 3) after 0 s, before this call; its exit report was sent to you as a message, which follows this result if you have not seen it yet.`,
    );
    expect(jobs.sent).toHaveLength(1);
  });

  it("an aborted wait leaves the job running, and its exit then wakes", async () => {
    const jobs = load();
    const { id } = await jobs.start("sleep 0.3; echo late", 0, 1);
    const abort = new AbortController();
    const waiting = jobs.wait(id, 30, abort.signal);
    abort.abort();
    await expect(waiting).rejects.toThrow();
    const sent = jobs.nextSend();
    await sent;
    expect(jobs.sent[0]!.message.content).toContain("late");
  });

  it("a job killed with pi is never woken on, and the next session start reports it lost once", async () => {
    const first = load();
    const { id, pid } = await first.start("sleep 30", 10, 30);
    first.shutdown();
    await exited(pid);
    expect(first.sent).toEqual([]);
    const record = JSON.parse(
      NodeFS.readFileSync(NodePath.join(first.sessionDir, "jobs", "s1", `${id}.json`), "utf8"),
    );
    expect(record.exit).toBeNull();

    const second = load(first.sessionDir);
    expect(second.sent).toHaveLength(1);
    expect(second.sent[0]!.options).toEqual({ deliverAs: "nextTurn" });
    expect(second.sent[0]!.message.content).toMatch(
      new RegExp(
        `^Background job ${id} \\(\`sleep 30\`\\) was lost when this thread's pi process ended at \\d\\d:\\d\\d, 0 s into your 10 to 30 min; it was not restarted\\. Its log stops at .*${id}\\.log\\.\nThe log is empty\\.$`,
      ),
    );
    expect(await second.wait(id)).toBe(second.sent[0]!.message.content);
    expect(second.submit()).toBeUndefined();
    expect(load(first.sessionDir).sent).toEqual([]);
  });

  it("runs a job in a process group of its own, which session_shutdown stops whole", async () => {
    const jobs = load();
    // The job writes its group and a grandchild's pid here; reading a FIFO waits for the writer.
    // The grandchild outlives the 120 s test timeout, so a shutdown that misses it fails.
    const fifo = NodePath.join(jobs.sessionDir, "started");
    NodeChildProcess.execFileSync("mkfifo", [fifo]);
    const reported = NodeFS.promises.readFile(fifo, "utf8");
    const { pid } = await jobs.start(`sleep 600 & echo "$(ps -o pgid= -p $$) $!" > ${fifo}; wait`);
    const [group, grandchild] = (await reported).trim().split(/\s+/).map(Number);
    const stat = NodeFS.readFileSync("/proc/self/stat", "utf8");
    expect(group).toBe(pid);
    expect(group).not.toBe(Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[2]));
    jobs.shutdown();
    await exited(grandchild!);
  });
});
