// oxlint-disable effecttsgo/node-builtin-import -- streams a multi-MB jsonl line by line, as usageTranscriptReader.
/**
 * A pi session jsonl to calls and attributed items (plans/context-viz-experiment/plan.mdx §2.1). Per
 * call, input + cacheRead + cacheWrite is the whole prompt, so what entered between two valid calls is
 * exactly ctx(N) − ctx(N−1) − output(N−1); one item in the gap takes it all, several split it by
 * character weight. Reference implementation: `.artifacts/context-viz/analyse.py`.
 */
import * as NodeFS from "node:fs";
import * as NodeFSP from "node:fs/promises";
import * as NodeReadline from "node:readline";

import type {
  LoomContextCall,
  LoomContextIdleGap,
  LoomContextItem,
  LoomContextReport,
  LoomContextUserKind,
} from "@t3tools/contracts/contextUsage.loom";
import { isProgressUpdate } from "@t3tools/provider-pi/server/loom";

export const IMAGE_TOKENS = 1543;
// Labels cross the wire once per item on every thread open; 60 characters names a call.
const LABEL_CHARS = 60;
const IDLE_GAP_MINUTES = 60;
const KEPT_TYPES = ["message", "compaction", "usage", "session", "custom_message"].map(
  (type) => `"type":"${type}"`,
);
const LABEL_KEYS = [
  "path",
  "file_path",
  "pattern",
  "query",
  "url",
  "question",
  "threadId",
  "taskId",
  "title",
  "text",
  "name",
  "id",
  "command",
];

interface Usage {
  readonly input: number;
  readonly output: number;
  readonly cacheRead: number;
  readonly cacheWrite: number;
  readonly reasoning?: number;
  readonly cost: {
    readonly cacheRead: number;
    readonly cacheWrite: number;
    readonly total: number;
  };
}
type Block =
  | { readonly type: "text"; readonly text: string }
  | {
      readonly type: "thinking";
      readonly thinking: string;
      readonly thinkingSignature?: string;
    }
  | { readonly type: "image" }
  | {
      readonly type: "toolCall";
      readonly id: string;
      readonly name: string;
      readonly arguments: unknown;
    };
type Content = string | ReadonlyArray<Block>;
interface Entry {
  readonly type: string;
  readonly id: string;
  readonly timestamp: string;
  readonly cwd?: string;
  readonly summary?: string;
  /** Compactions only: the prompt and tools in effect, which lead the compacted context. */
  readonly systemMessage?: unknown;
  readonly kind?: string;
  readonly usage?: Usage;
  readonly content?: Content;
  readonly message?: {
    readonly role: string;
    readonly content: Content;
    readonly model?: string;
    readonly usage?: Usage;
    readonly stopReason?: string;
    readonly sections?: Record<string, string | null>;
    readonly toolsAdded?: ReadonlyArray<{ name: string; description: string; parameters: unknown }>;
    readonly toolsRemoved?: ReadonlyArray<{ name: string }>;
    readonly toolCallId?: string;
    readonly toolName?: string;
    readonly isError?: boolean;
  };
}

/** An item before its gap is attributed. */
type Pending = Pick<
  LoomContextItem,
  "id" | "kind" | "tool" | "label" | "at" | "chars" | "images" | "isError" | "userKind" | "message"
>;

/** The wire call plus what the reader needs and no view reads; stripped before the report leaves. */
interface Call extends LoomContextCall {
  readonly entryId: string;
  readonly reasoning: number;
  readonly readUnitUsd: number | null;
  readonly model: string | null;
  readonly blocks: ReadonlyArray<Block>;
}

export interface PiSessionContext extends Omit<LoomContextReport, "findings"> {
  /** Each tool call's arguments by toolCallId, for the rules that read them. */
  readonly toolArgs: ReadonlyMap<string, unknown>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const squash = (text: string) => text.split(/\s+/).filter(Boolean).join(" ");
const sum = (values: ReadonlyArray<number>) => values.reduce((a, b) => a + b, 0);

/** `total` across `weights` with cumulative rounding, so the parts sum to it exactly. */
const share = (total: number, weights: ReadonlyArray<number>): number[] => {
  const weightSum = sum(weights);
  let acc = 0;
  let given = 0;
  return weights.map((weight) => {
    acc += weightSum > 0 ? weight : 1;
    const upto = Math.round((total * acc) / (weightSum > 0 ? weightSum : weights.length));
    const part = upto - given;
    given = upto;
    return part;
  });
};

const contentOf = (content: Content) =>
  typeof content === "string"
    ? { text: content, images: 0 }
    : {
        text: content.map((block) => (block.type === "text" ? block.text : "")).join(""),
        images: content.filter((block) => block.type === "image").length,
      };

const userKindOf = (text: string): LoomContextUserKind =>
  text.startsWith("[T3 Workstream control plane")
    ? "control_plane_notice"
    : text.startsWith("Notification from thread")
      ? "child_notification"
      : text.startsWith("[Brief from") || text.startsWith("[From your parent")
        ? "agent_brief"
        : text.slice(0, 60).includes("[Consult")
          ? "consult"
          : "human";

const labelFor = (name: string, args: unknown, cwd: string | null): string => {
  if (!isRecord(args)) return String(args).slice(0, LABEL_CHARS);
  if (name === "bash") {
    const command = squash(String(args.command ?? ""));
    return (cwd === null ? command : command.replaceAll(cwd, "."))
      .replace(/^cd \.?(\/\S*)?\s*(&&|;)\s*/, (_, dir?: string) =>
        dir ? `${dir.replace(/^\/+/, "")}: ` : "",
      )
      .slice(0, LABEL_CHARS);
  }
  const key = LABEL_KEYS.find((candidate) => args[candidate]);
  if (key === undefined) return JSON.stringify(args.queries ?? args).slice(0, LABEL_CHARS);
  const value = squash(String(args[key]));
  return (cwd === null ? value : value.replaceAll(`${cwd}/`, "")).slice(0, LABEL_CHARS);
};

// Dollars to the micro-dollar and unit prices to six figures: float noise doubles the payload.
const usd = (value: number) => Math.round(value * 1e6) / 1e6;
const unitPrice = (cost: number, tokens: number) =>
  tokens > 0 ? Number((cost / tokens).toPrecision(6)) : null;

interface OutputBlock {
  readonly contentIndex: number;
  readonly kind: "assistant_thinking" | "assistant_text" | "tool_call_args";
  readonly tool: string | null;
  readonly label: string;
  readonly chars: number;
}

/** The thinking, text and tool-call items a call's output leaves in the window, dated at `next`. */
const assistantItems = (
  call: Call,
  next: Call,
  labels: ReadonlyMap<string, string>,
): LoomContextItem[] => {
  const blocks = call.blocks.flatMap((block, contentIndex): OutputBlock[] => {
    if (block.type === "thinking") {
      const label = squash(block.thinking.slice(0, 400));
      return [
        {
          contentIndex,
          kind: isProgressUpdate(block.thinkingSignature) ? "assistant_text" : "assistant_thinking",
          tool: null,
          label,
          chars: block.thinking.length,
        },
      ];
    }
    if (block.type === "text") {
      const label = squash(block.text.slice(0, 400));
      return [
        { contentIndex, kind: "assistant_text", tool: null, label, chars: block.text.length },
      ];
    }
    if (block.type !== "toolCall") return [];
    const chars = block.name.length + JSON.stringify(block.arguments ?? null).length;
    const label = labels.get(block.id) ?? block.name;
    return [{ contentIndex, kind: "tool_call_args", tool: block.name, label, chars }];
  });
  const thinking = blocks.filter((block) => block.kind === "assistant_thinking");
  const rest = blocks.filter((block) => block.kind !== "assistant_thinking");
  const thinkingTokens =
    rest.length === 0
      ? call.output
      : thinking.length === 0
        ? 0
        : call.reasoning > 0
          ? Math.min(call.reasoning, call.output)
          : Math.round(
              (call.output * sum(thinking.map((block) => block.chars))) /
                Math.max(1, sum(blocks.map((block) => block.chars))),
            );
  const thinkingShares = share(
    thinkingTokens,
    thinking.map((block) => block.chars),
  );
  const restShares = share(
    call.output - thinkingTokens,
    rest.map((block) => block.chars),
  );
  const tokens = new Map([
    ...thinking.map((block, index) => [block.contentIndex, thinkingShares[index]!] as const),
    ...rest.map((block, index) => [block.contentIndex, restShares[index]!] as const),
  ]);
  return blocks.map(({ contentIndex, label, ...block }) => ({
    ...block,
    id: `${call.entryId}:c${contentIndex}`,
    label: label.slice(0, LABEL_CHARS),
    at: next.at,
    tokens: tokens.get(contentIndex)!,
    measured: block.kind === "assistant_thinking" && thinking.length === 1 && call.reasoning > 0,
    images: 0,
    isError: false,
    firstSeenCall: next.index,
    carriedCalls: 0,
    inWindow: false,
    costToKeepUsd: null,
    userKind: null,
    message: { callIndex: call.index, contentIndex },
    wholeFile: false,
  }));
};

/** An item's tokens guessed from its characters, images apart. */
const weightOf = (item: Pending) =>
  item.chars / (item.kind === "tool_schema" ? 2.4 : item.kind === "tool_result" ? 2.6 : 2.8);

const isSystem = (item: Pending) => item.kind === "system_section" || item.kind === "tool_schema";

/** What a later system entry takes out of the window, by model: nothing, old schemas, or old both. */
const REWRITES: ReadonlyArray<(item: Pending) => boolean> = [
  () => false,
  (item) => item.kind === "tool_schema",
  () => true,
];

/** The gap's budget over its items: exact for one; else images reserved, then chars by weight. */
const attribute = (
  pending: ReadonlyArray<Pending>,
  budget: number,
  call: Call,
): LoomContextItem[] => {
  const images = sum(pending.map((item) => item.images));
  const reserve = Math.min(images * IMAGE_TOKENS, Math.max(budget, 0));
  const weights = pending.map(weightOf);
  const weightSum = sum(weights);
  const tokens = share(
    budget,
    pending.map(
      (item, index) =>
        (weightSum > 0 ? ((budget - reserve) * weights[index]!) / weightSum : 0) +
        (images > 0 ? (reserve * item.images) / images : 0),
    ),
  );
  return pending.map((item, index) => ({
    ...item,
    tokens: tokens[index]!,
    measured: pending.length === 1,
    firstSeenCall: call.index,
    carriedCalls: 0,
    inWindow: false,
    costToKeepUsd: null,
    wholeFile: false,
  }));
};

/** Reads a session file; null when it is absent. */
export const readPiSessionContext = async (path: string): Promise<PiSessionContext | null> => {
  if ((await NodeFSP.stat(path).catch(() => null)) === null) return null;
  const calls: Call[] = [];
  const items: LoomContextItem[] = [];
  const toolArgs = new Map<string, unknown>();
  const labels = new Map<string, string>();
  let pending: Pending[] = [];
  let compaction: { id: string; at: string; chars: number } | null = null;
  let prev: Call | null = null;
  // The sections and tools in effect, and the older copies the window still carries.
  const live = new Map<string, Pending>();
  let superseded: Pending[] = [];
  const supersededIds = new Set<string>();
  let rewrites = REWRITES[0]!;
  const keepsSections = new Set<string | null>();
  // Tokens per unit of weight: the weights fit Claude, and other tokenizers run well under them.
  let density = 1;
  let headChanged = false;
  const tokensById = new Map<string, number>();
  const lastCall = new Map<string, number>();
  let series = 0;
  let cwd: string | null = null;
  let malformedLines = 0;
  let negativeGaps = 0;
  let cacheWarmCount = 0;
  let cacheWarmCostUsd = 0;

  const add = (added: ReadonlyArray<LoomContextItem>) => {
    for (const item of added) tokensById.set(item.id, item.tokens);
    items.push(...added);
  };
  /** Sizes the prompt and tools from their characters alone; returns what that leaves of `total`. */
  const addGuessed = (head: ReadonlyArray<Pending>, total: number, call: Call) => {
    const tokens = Math.round(density * sum(head.map(weightOf)));
    add(attribute(head, tokens, call).map((item) => ({ ...item, measured: false })));
    return total - tokens;
  };

  const onCall = (entry: Entry, message: NonNullable<Entry["message"]>, usage: Usage) => {
    const blocks = typeof message.content === "string" ? [] : message.content;
    const toolCalls = blocks.filter((block) => block.type === "toolCall");
    for (const block of toolCalls) {
      toolArgs.set(block.id, block.arguments);
      labels.set(block.id, labelFor(block.name, block.arguments, cwd));
    }
    const ctx = usage.input + usage.cacheRead + usage.cacheWrite;
    const call: Call = {
      index: calls.length,
      entryId: entry.id,
      at: entry.timestamp,
      ctx,
      output: usage.output,
      reasoning: usage.reasoning ?? 0,
      input: usage.input,
      cacheRead: usage.cacheRead,
      cacheWrite: usage.cacheWrite,
      costUsd: usd(usage.cost.total),
      readUnitUsd: unitPrice(usage.cost.cacheRead, usage.cacheRead),
      writeUnitUsd: unitPrice(usage.cost.cacheWrite, usage.cacheWrite),
      valid: ctx > 0 && message.stopReason !== "error" && message.stopReason !== "aborted",
      toolCallIds: toolCalls.map((block) => block.id),
      series,
      model: message.model ?? null,
      blocks,
    };
    if (!call.valid) {
      calls.push(call);
      return;
    }
    for (const { id } of superseded) supersededIds.add(id);
    if (compaction !== null) {
      // The summary and the kept messages are one block: this call's size less the prompt and tools
      // that lead it, which are guessed from their characters.
      calls.push(call);
      const head = pending.filter(
        (item) => isSystem(item) && !(supersededIds.has(item.id) && rewrites(item)),
      );
      superseded = superseded.filter((item) => head.includes(item));
      const rest = addGuessed(head, ctx, call);
      items.push({
        id: compaction.id,
        kind: "compaction_base",
        tool: null,
        label: "Compacted: summary and kept messages",
        at: compaction.at,
        tokens: rest,
        measured: head.length === 0,
        chars: compaction.chars,
        images: 0,
        isError: false,
        firstSeenCall: call.index,
        carriedCalls: 0,
        inWindow: false,
        costToKeepUsd: null,
        userKind: null,
        message: null,
        wholeFile: false,
      });
      compaction = null;
    } else {
      const budget = prev === null ? ctx : ctx - prev.ctx - prev.output;
      calls.push(call);
      if (prev !== null) items.push(...assistantItems(prev, call, labels));
      else if (pending.some(isSystem)) {
        const images = IMAGE_TOKENS * sum(pending.map((item) => item.images));
        density = Math.max(ctx - images, 0) / sum(pending.map(weightOf)) || 1;
      }
      // A model that takes mid-conversation system messages gets a changed section or tool appended
      // in full and keeps the old one; any other gets its head rewritten, some for tools alone. The
      // file does not say which, so an old copy counts as kept unless the measured gap rules it out.
      const under = (rule: (item: Pending) => boolean) => {
        const out = superseded.filter(rule);
        const kept = pending.filter((item) => !out.includes(item));
        const freed = sum(out.map((item) => tokensById.get(item.id) ?? 0));
        const gap = budget + freed;
        const expected =
          density * sum(kept.map(weightOf)) + IMAGE_TOKENS * sum(kept.map((item) => item.images));
        return { rule, out, kept, gap, freed, expected, error: Math.abs(gap - expected) };
      };
      const appended = under(REWRITES[0]!);
      const tools = under(REWRITES[1]!);
      const all = under(REWRITES[2]!);
      const sectionsFreed = all.freed - tools.freed;
      // A cache read longer than the prompt and tools means none of them was rewritten.
      const head = sum([...live.values(), ...superseded].map(({ id }) => tokensById.get(id) ?? 0));
      const settled =
        (!headChanged && call.model === prev?.model) ||
        call.cacheRead > head ||
        appended.error <= appended.expected / 3;
      const best = settled
        ? appended
        : all.error < Math.min(tools.error, sectionsFreed / 4) && !keepsSections.has(call.model)
          ? all
          : tools.error < Math.min(appended.error, tools.freed / 4)
            ? tools
            : appended;
      if (headChanged && best !== all && best.error < sectionsFreed / 4)
        keepsSections.add(call.model);
      if (headChanged && superseded.length > 0) rewrites = best.rule;
      for (const { id } of best.out) if (tokensById.has(id)) lastCall.set(id, prev!.index);
      superseded = superseded.filter((item) => !best.out.includes(item));
      const { gap, kept } = best;
      if (gap < 0) negativeGaps += 1;
      // Something else left the window here, so the gap says nothing of the prompt's own size.
      const others = kept.filter((item) => !isSystem(item));
      if (gap < 0 && others.length > 0)
        add(attribute(others, addGuessed(kept.filter(isSystem), gap, call), call));
      else add(attribute(kept, gap, call));
    }
    pending = [];
    headChanged = false;
    prev = call;
  };

  const onEntry = (entry: Entry) => {
    const item = { id: entry.id, at: entry.timestamp, tool: null, isError: false, images: 0 };
    const userItem = (content: Content, userKind: (text: string) => LoomContextUserKind) => {
      const { text, images } = contentOf(content);
      const label = squash(text.slice(0, 400)).slice(0, LABEL_CHARS);
      const kind = "user_message";
      pending.push({
        ...item,
        kind,
        label,
        chars: text.length,
        images,
        userKind: userKind(text),
        message: null,
      });
    };
    const message = entry.message;
    if (entry.type === "session") cwd = entry.cwd ?? null;
    else if (entry.type === "usage" && entry.kind === "cache_warm") {
      cacheWarmCount += 1;
      cacheWarmCostUsd += entry.usage?.cost.total ?? 0;
    } else if (entry.type === "compaction") {
      compaction = { id: entry.id, at: entry.timestamp, chars: entry.summary?.length ?? 0 };
      series += 1;
      // Its checkpoint folds every earlier system entry into one, so older copies end here.
      superseded = [];
      pending = [];
      if (entry.systemMessage === undefined) live.clear();
      for (const [key, old] of live) {
        const copy = { ...old, id: `${entry.id}:${old.label}`, at: entry.timestamp };
        live.set(key, copy);
        pending.push(copy);
      }
    } else if (entry.type === "custom_message") userItem(entry.content ?? "", () => "extension");
    else if (message === undefined) return;
    else if (message.role === "user") userItem(message.content, userKindOf);
    else if (message.role === "system") {
      const replace = (key: string, next: Pending | null) => {
        const old = live.get(key);
        if (old === undefined && next === null) return;
        headChanged = true;
        if (old !== undefined) superseded.push(old);
        if (next === null) live.delete(key);
        else {
          live.set(key, next);
          pending.push(next);
        }
      };
      const copy = { ...item, userKind: null, message: null };
      for (const [section, text] of Object.entries(message.sections ?? {})) {
        const next: Pending = {
          ...copy,
          id: `${entry.id}:${section}`,
          kind: "system_section",
          label: section,
          chars: text?.length ?? 0,
        };
        replace(`section:${section}`, text ? next : null);
      }
      const added = (message.toolsAdded ?? []).filter(
        // pi records T3's hidden aliases (provider-pi's ALIAS_PREFIX) but never sends them to the model.
        ({ name }) => !name.startsWith("mcp__t3_code__"),
      );
      for (const { name } of message.toolsRemoved ?? []) replace(`tool:${name}`, null);
      for (const { name, description, parameters } of added)
        replace(`tool:${name}`, {
          ...copy,
          id: `${entry.id}:${name}`,
          kind: "tool_schema",
          tool: name,
          label: name,
          chars: JSON.stringify({ name, description, parameters }).length,
        });
    } else if (message.role === "toolResult") {
      const { text, images } = contentOf(message.content);
      const id = message.toolCallId ?? entry.id;
      pending.push({
        ...item,
        id,
        kind: "tool_result",
        tool: message.toolName ?? null,
        label: labels.get(id) ?? message.toolName ?? "",
        chars: text.length,
        images,
        isError: message.isError === true,
        userKind: null,
        message: null,
      });
    } else if (message.role === "assistant" && message.usage !== undefined) {
      onCall(entry, message, message.usage);
    }
  };

  const lines = NodeReadline.createInterface({
    input: NodeFS.createReadStream(path, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });
  for await (const line of lines) {
    // pi writes `type` first, so `{"type":"…"` at offset 1 picks the entries without parsing the rest.
    if (!KEPT_TYPES.some((type) => line.startsWith(type, 1))) continue;
    try {
      onEntry(JSON.parse(line) as Entry);
    } catch {
      malformedLines += 1;
    }
  }

  // Carried calls and cost to keep run from an item's first call to the end of its series.
  const validCalls = calls.filter((call) => call.valid);
  const position = new Map(validCalls.map((call, index) => [call.index, index]));
  const seriesEnd = new Map(validCalls.map((call, index) => [call.series, index]));
  const readUnitPrefix = [0];
  for (const call of validCalls)
    readUnitPrefix.push(readUnitPrefix.at(-1)! + (call.readUnitUsd ?? 0));

  const idleGaps: LoomContextIdleGap[] = validCalls.slice(1).flatMap((call, index) => {
    const minutes = (Date.parse(call.at) - Date.parse(validCalls[index]!.at)) / 60_000;
    if (!(minutes > IDLE_GAP_MINUTES)) return [];
    const cacheLapsed = call.cacheWrite >= 0.9 * call.ctx;
    const rewriteCostUsd = cacheLapsed ? usd(call.cacheWrite * (call.writeUnitUsd ?? 0)) : null;
    return [{ beforeCall: call.index, minutes: Math.round(minutes), cacheLapsed, rewriteCostUsd }];
  });

  const last = validCalls.at(-1);
  return {
    sessionPath: path,
    model: last?.model ?? null,
    calls: calls.map(
      ({ model: _m, blocks: _b, entryId: _e, reasoning: _r, readUnitUsd: _u, ...call }) => call,
    ),
    items: items.map((item) => {
      const first = calls[item.firstSeenCall]!;
      const from = position.get(first.index)!;
      const dropped = lastCall.get(item.id);
      const to = dropped === undefined ? seriesEnd.get(first.series)! : position.get(dropped)!;
      const reads = readUnitPrefix[to + 1]! - readUnitPrefix[from + 1]!;
      return {
        ...item,
        carriedCalls: to - from + 1,
        inWindow: to === validCalls.length - 1,
        ...(supersededIds.has(item.id) ? { superseded: true } : {}),
        costToKeepUsd:
          first.writeUnitUsd === null ? null : usd(item.tokens * (first.writeUnitUsd + reads)),
      };
    }),
    idleGaps,
    totals: {
      peakCtx: Math.max(0, ...calls.map((call) => call.ctx)),
      latestCtx: last?.ctx ?? 0,
      costUsd: usd(sum(calls.map((call) => call.costUsd))),
      cacheReadTokens: sum(calls.map((call) => call.cacheRead)),
      cacheWriteTokens: sum(calls.map((call) => call.cacheWrite)),
      cacheWarmCount,
      cacheWarmCostUsd: usd(cacheWarmCostUsd),
    },
    diagnostics: { malformedLines, negativeGaps, invalidCalls: calls.length - validCalls.length },
    toolArgs,
  };
};
