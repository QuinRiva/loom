#!/usr/bin/env node
// Measures re-sent prompt sections in pi session files: the evidence behind intent.mdx, kept so
// the same count can be taken on another machine. Read-only; streams each file.
//   node plans/context-file-copies/scan-sessions.mjs [sessionsDir=~/.pi/agent/sessions] [sinceISO]
import * as NodeCrypto from "node:crypto";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeReadline from "node:readline";

const root = process.argv[2] ?? NodePath.join(NodeOS.homedir(), ".pi", "agent", "sessions");
const since = process.argv[3] ?? "";
// List prices per million tokens, input / cache read / 5-minute cache write.
const PRICE = { fable: { r: 0.2, w: 10 }, opus: { r: 0.2, w: 5 }, sonnet: { r: 0.1, w: 2.5 } };
const priceOf = (model) => PRICE[Object.keys(PRICE).find((k) => model?.includes(k)) ?? "opus"];
const CHARS_PER_TOKEN = 2.27; // median over 77 copies appended alone on a warm cache, one machine, Dec 2026

const hash = (text) => NodeCrypto.createHash("sha1").update(text).digest("hex").slice(0, 10);
const filesIn = (section) =>
  [...section.matchAll(/<project_instructions path="([^"]*)">\n([\s\S]*?)\n<\/project_instructions>/g)].map(
    (m) => ({ path: m[1], hash: hash(m[2]) }),
  );
const quantile = (values, p) => [...values].sort((a, b) => a - b)[Math.floor(p * (values.length - 1))] ?? 0;

const sessions = [];
for (const dir of NodeFS.readdirSync(root)) {
  const full = NodePath.join(root, dir);
  if (!NodeFS.statSync(full).isDirectory()) continue;
  for (const name of NodeFS.readdirSync(full)) {
    if (!name.endsWith(".jsonl")) continue;
    const session = { file: NodePath.join(full, name), cwd: dir, last: "", models: {}, system: [], calls: [], compactions: [] };
    let line = 0;
    for await (const text of NodeReadline.createInterface({ input: NodeFS.createReadStream(session.file), crlfDelay: Infinity })) {
      line += 1;
      const head = text.slice(0, 220);
      const kind = /^\{"type":"([a-z_]+)"/.exec(head)?.[1];
      const wanted = head.includes('"role":"system"') || head.includes('"role":"assistant"');
      if (!wanted && kind !== "session" && kind !== "compaction") continue;
      let entry;
      try {
        entry = JSON.parse(text);
      } catch {
        continue;
      }
      if (entry.timestamp) session.last = entry.timestamp;
      if (entry.type === "session") session.cwd = entry.cwd ?? dir;
      else if (entry.type === "compaction") session.compactions.push(line);
      else if (entry.message?.role === "system") {
        const sections = entry.message.sections ?? {};
        session.system.push({
          line,
          key: `${entry.id}|${entry.timestamp}`,
          at: entry.timestamp,
          sizes: Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, v?.length ?? 0])),
          files: typeof sections.project_context === "string" ? filesIn(sections.project_context) : null,
        });
      } else if (entry.message?.role === "assistant" && entry.message.usage) {
        const u = entry.message.usage;
        const context = (u.input ?? 0) + (u.cacheRead ?? 0) + (u.cacheWrite ?? 0);
        if (context === 0) continue;
        const model = `${entry.message.provider}/${entry.message.model}`;
        session.models[model] = (session.models[model] ?? 0) + 1;
        session.calls.push({ line, context, read: u.cacheRead ?? 0, cost: u.cost?.total ?? 0 });
      }
    }
    if (session.last >= since) sessions.push(session);
  }
}

// A fork copies its parent's entries; each re-sent section is counted in the file that carried it longest.
const owner = new Map();
for (const s of sessions)
  for (const entry of s.system.slice(1)) {
    const after = s.calls.filter((c) => c.line > entry.line).length;
    if (!owner.has(entry.key) || after > owner.get(entry.key).after) owner.set(entry.key, { file: s.file, after });
  }

const bySection = {};
const byFile = {};
const byDay = {};
const totals = { threads: 0, copies: 0, chars: 0, cold: 0, warm: 0, costNow: 0, costFold: 0 };
const peakNow = [];
const peakFold = [];
for (const s of sessions) {
  const mine = s.system.slice(1).filter((e) => owner.get(e.key).file === s.file && e.at >= since);
  for (const e of mine)
    for (const [name, size] of Object.entries(e.sizes)) {
      const row = (bySection[name] ??= { updates: 0, chars: 0 });
      row.updates += 1;
      row.chars += size;
    }
  let known = new Map((s.system[0]?.files ?? []).map((f) => [f.path, f.hash]));
  for (const e of s.system.slice(1)) {
    if (!e.files) continue;
    if (mine.includes(e))
      for (const f of e.files)
        if (known.get(f.path) !== f.hash) {
          const label = `${f.path.replace(/t3-[0-9a-f]{8}-[0-9a-f]{16}/, "t3-*")} (${known.has(f.path) ? "changed" : "added"})`;
          byFile[label] = (byFile[label] ?? 0) + 1;
        }
    known = new Map(e.files.map((f) => [f.path, f.hash]));
  }
  const copies = mine.filter((e) => e.sizes.project_context);
  if (copies.length === 0) continue;
  totals.threads += 1;
  const price = priceOf(Object.entries(s.models).sort((a, b) => b[1] - a[1])[0]?.[0]);
  const peak = Math.max(...s.calls.map((c) => c.context), 1);
  let next = 0;
  let pileNow = 0;
  let pileFold = 0;
  let maxNow = 0;
  let maxFold = 0;
  s.calls.forEach((call, index) => {
    const prev = s.calls[index - 1];
    const cold = !prev || call.read < 0.5 * prev.context;
    if (prev && s.compactions.some((l) => l > prev.line && l < call.line)) pileNow = pileFold = 0;
    let added = 0;
    while (next < copies.length && copies[next].line < call.line) {
      const copy = copies[next++];
      added += copy.sizes.project_context / CHARS_PER_TOKEN;
      totals.copies += 1;
      totals.chars += copy.sizes.project_context;
      totals[cold ? "cold" : "warm"] += 1;
      const day = copy.at.slice(0, 10);
      byDay[day] = (byDay[day] ?? 0) + 1;
    }
    // As pi behaves: every earlier copy is carried, at the read price or (cold) the write price.
    totals.costNow += (pileNow * (cold ? price.w : price.r) + added * price.w) / 1e6;
    pileNow += added;
    // If old copies were dropped whenever the cache had already expired.
    if (cold) pileFold = 0;
    else {
      totals.costFold += (pileFold * price.r + added * price.w) / 1e6;
      pileFold += added;
    }
    maxNow = Math.max(maxNow, pileNow);
    maxFold = Math.max(maxFold, pileFold);
  });
  peakNow.push(maxNow / peak);
  peakFold.push(maxFold / peak);
}

const calls = sessions.reduce((n, s) => n + s.calls.length, 0);
const spend = sessions.reduce((n, s) => n + s.calls.reduce((m, c) => m + c.cost, 0), 0);
console.log(`${sessions.length} session files, ${calls} model calls, list-price spend $${spend.toFixed(0)}${since ? `, active since ${since}` : ""}`);
console.log("\nSections re-sent after a thread's first prompt (forks counted once):");
console.table(bySection);
console.log("Which always-loaded file differed in a re-sent project_context:");
console.table(Object.fromEntries(Object.entries(byFile).sort((a, b) => b[1] - a[1])));
console.log("Re-sent project_context copies per day:", JSON.stringify(Object.fromEntries(Object.entries(byDay).sort())));
console.log(
  `\n${totals.copies} copies in ${totals.threads} threads, ${totals.chars} chars, about ${Math.round(totals.chars / CHARS_PER_TOKEN)} tokens.`,
  `\nCache at the moment a copy arrived: already expired ${totals.cold}, still warm ${totals.warm}.`,
  `\nList-price cost of carrying the copies: $${totals.costNow.toFixed(0)}; if dropped whenever the cache had expired: $${totals.costFold.toFixed(0)}.`,
  `\nOld copies as a share of the thread's peak context, as pi behaves: median ${quantile(peakNow, 0.5).toFixed(2)}, p90 ${quantile(peakNow, 0.9).toFixed(2)}, max ${quantile(peakNow, 1).toFixed(2)}; threads at 25% or more: ${peakNow.filter((x) => x >= 0.25).length}.`,
  `\nThe same if dropped on an expired cache: p90 ${quantile(peakFold, 0.9).toFixed(2)}, max ${quantile(peakFold, 1).toFixed(2)}; threads at 25% or more: ${peakFold.filter((x) => x >= 0.25).length}.`,
);
