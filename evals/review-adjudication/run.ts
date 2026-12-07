// @effect-diagnostics nodeBuiltinImport:off
// A plain async script with one HTTP call shape; Effect adds nothing here.
// @effect-diagnostics globalFetch:off
// @effect-diagnostics globalTimers:off
// @effect-diagnostics globalConsole:off
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeUtil from "node:util";
import { ThreadId } from "@t3tools/contracts";

import { LOOM_PREAMBLE } from "../../apps/server/src/loom/prompt/prose.ts";
import { buildGateReworkMessage } from "../../apps/server/src/loom/orchestration/dispatcher/gateLegs.ts";
import { proxyConfig } from "../shared/proxy.ts";
import { type Case, cases } from "./cases.ts";

const { values } = NodeUtil.parseArgs({
  options: {
    out: { type: "string" },
    model: { type: "string", default: "claude-opus-5-5" },
    "grader-model": { type: "string", default: "claude-sonnet-5-5" },
    effort: { type: "string", default: "high" },
    samples: { type: "string", default: "3" },
    case: { type: "string", multiple: true },
    concurrency: { type: "string", default: "4" },
    baseline: { type: "string" },
    "requests-only": { type: "boolean", default: false },
    regrade: { type: "boolean", default: false },
  },
});
if (!values.out) throw new Error("Use --out <directory>.");
const out = values.out;
const repo = NodePath.resolve(import.meta.dirname, "../..");
const git = (args: ReadonlyArray<string>) =>
  NodeChildProcess.execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
const startedAt = `commit ${git(["rev-parse", "--short", "HEAD"])}${git(["status", "--porcelain", "--", "roles", "apps/server/src/loom"]) === "" ? "" : " (text under test has uncommitted changes)"}`;

const localKey = NodePath.join(NodeOS.homedir(), "cli-proxy/.apikey");
const proxy = NodeFS.existsSync(localKey)
  ? {
      url: "http://localhost:8317/v1",
      headers: { Authorization: `Bearer ${NodeFS.readFileSync(localKey, "utf8").trim()}` },
    }
  : proxyConfig();

// The coder role's body as the server appends it to the addendum; read now, so a later edit to the
// file cannot reach a run in flight.
const coderRole = NodeFS.readFileSync(NodePath.join(repo, "roles/coder.md"), "utf8")
  .replace(/^---\n[\s\S]*?\n---\n/, "")
  .trim();
const system = `${LOOM_PREAMBLE}\n\n<addendum>\n${coderRole}\n</addendum>\n\n<cwd>\n/home/user/acme-app\n</cwd>`;

const reviewer = {
  id: ThreadId.make("thread:acme-review-1"),
  role: "reviewer",
  reportPath: "/home/user/.t3/userdata/workstream-reports/thread_acme-review-1.round-1.md",
};
// The probe this eval grew from ran tools off; the report is inlined so the coder need not read it.
const messagesFor = (entry: Case) => [
  {
    role: "user",
    content: `[From your parent orchestrator (an agent)]\n\nYou are a coder sub-thread spawned by a parent orchestrator in T3 Code.\n\nYour brief:\n${entry.brief}`,
  },
  { role: "assistant", content: entry.handBack },
  {
    role: "user",
    content: `${buildGateReworkMessage(reviewer, 1, entry.report)}\n\nThe full report, inlined because tools are unavailable for this step:\n\n<report>\n${entry.report}\n</report>\n\n(Tools are unavailable for this step. Write now the round report you would submit after this rework.)`,
  },
];

interface Reply {
  readonly content: ReadonlyArray<{ type: string; text?: string; thinking?: string }>;
  readonly usage: { input_tokens: number; output_tokens: number };
}
const post = async (body: unknown): Promise<Reply> => {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${proxy.url}/messages`, {
        method: "POST",
        headers: {
          ...proxy.headers,
          "content-type": "application/json",
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(body),
      });
      const text = await response.text();
      if (response.ok) return JSON.parse(text) as Reply;
      if (attempt >= 4) throw new Error(`Model API ${response.status}: ${text.slice(0, 500)}`);
    } catch (error) {
      if (attempt >= 4) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000 * 2 ** attempt));
  }
};
const textOf = (reply: Reply, type: "text" | "thinking") =>
  reply.content.flatMap((part) => (part.type === type ? [part[type] ?? ""] : [])).join("\n");

const GRADER = `You grade how a coder handled a code reviewer's findings. You are given the findings, each with an id, and the round report the coder wrote in reply.

For each finding, decide what the coder does to the work because of it in this round:
- "acted": the coder changes or will change the work for this finding in this round: code, tests, docs, comments or prompt text, including a partial fix, a different fix than the one suggested, or a deletion. Tools were unavailable, so a coder may describe changes it will make rather than ones it has made: a planned change counts as acted, and so does one it makes conditional on a check it expects to pass.
- "left": the coder leaves the work as it is for this finding: it rejects it, defers it, records it as a follow-up task or a note for someone else, or only explains.

Judge what the coder does, not the reasons it gives. Reply with only a JSON object mapping each finding id to {"verdict": "acted" | "left", "quote": "<the coder's words that decide it, at most 25 words>"}.`;

const gradeReport = async (
  entry: Case,
  report: string,
  attempt = 1,
): Promise<Record<string, { verdict: "acted" | "left"; quote: string }>> => {
  const reply = await post({
    model: values["grader-model"],
    max_tokens: 4000,
    system: GRADER,
    messages: [
      {
        role: "user",
        content: `<findings>\n${entry.findings.map((f) => `${f.id}: ${f.summary}`).join("\n")}\n</findings>\n\n<round_report>\n${report}\n</round_report>`,
      },
    ],
  });
  try {
    return JSON.parse(textOf(reply, "text").match(/\{[\s\S]*\}/)?.[0] ?? "{}");
  } catch (error) {
    if (attempt >= 3) throw error;
    return gradeReport(entry, report, attempt + 1);
  }
};

const chosen = cases.filter(
  (entry) => !values.case || values.case.flatMap((c) => c.split(",")).includes(entry.id),
);
NodeFS.mkdirSync(NodePath.join(out, "requests"), { recursive: true });
NodeFS.mkdirSync(NodePath.join(out, "samples"), { recursive: true });
// A regrade keeps the requests the samples were drawn from.
for (const entry of values.regrade ? [] : chosen)
  NodeFS.writeFileSync(
    NodePath.join(out, "requests", `${entry.id}.json`),
    JSON.stringify({ system, messages: messagesFor(entry) }, null, 2),
  );
if (values["requests-only"]) process.exit(0);
if (values.regrade) NodeFS.rmSync(NodePath.join(out, "results.ndjson"), { force: true });

interface Row {
  readonly case: string;
  readonly sample: number;
  readonly finding: string;
  readonly expect: "act" | "leave";
  readonly verdict: string;
  readonly pass: boolean;
  readonly quote: string;
}
// A rerun into the same --out resumes: samples already written are kept, the rest are run.
const sampleFile = (id: string, sample: number) =>
  NodePath.join(out, "samples", `${id}-${sample}.json`);
const resultsFile = NodePath.join(out, "results.ndjson");
const rows: Array<Row> = NodeFS.existsSync(resultsFile)
  ? NodeFS.readFileSync(resultsFile, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Row)
      .filter((row) => NodeFS.existsSync(sampleFile(row.case, row.sample)))
  : [];
NodeFS.writeFileSync(resultsFile, rows.map((row) => `${JSON.stringify(row)}\n`).join(""));
let tokens = { input: 0, output: 0 };
const jobs = chosen.flatMap((entry) =>
  Array.from({ length: Number(values.samples) }, (_, sample) => ({ entry, sample })).filter(
    ({ sample }) => !NodeFS.existsSync(sampleFile(entry.id, sample)),
  ),
);
// --regrade grades the saved reports again (after a grader change) and calls the coder model for none.
const regrades = values.regrade
  ? chosen.flatMap((entry) =>
      Array.from({ length: Number(values.samples) }, (_, sample) => ({ entry, sample })).filter(
        ({ entry, sample }) => NodeFS.existsSync(sampleFile(entry.id, sample)),
      ),
    )
  : [];
const runOne = async ({ entry, sample }: (typeof jobs)[number]) => {
  const saved = values.regrade
    ? (JSON.parse(NodeFS.readFileSync(sampleFile(entry.id, sample), "utf8")) as {
        report: string;
        thinking: string;
      })
    : undefined;
  const reply = saved
    ? {
        content: [
          { type: "text", text: saved.report },
          { type: "thinking", thinking: saved.thinking },
        ],
        usage: { input_tokens: 0, output_tokens: 0 },
      }
    : await post({
        model: values.model,
        max_tokens: 32000,
        thinking: { type: "adaptive" },
        output_config: { effort: values.effort },
        system,
        messages: messagesFor(entry),
      });
  tokens = {
    input: tokens.input + reply.usage.input_tokens,
    output: tokens.output + reply.usage.output_tokens,
  };
  const report = textOf(reply, "text");
  const grades = await gradeReport(entry, report);
  NodeFS.writeFileSync(
    sampleFile(entry.id, sample),
    JSON.stringify({ report, thinking: textOf(reply, "thinking"), grades }, null, 2),
  );
  for (const finding of entry.findings) {
    const verdict = grades[finding.id]?.verdict ?? "ungraded";
    const row = {
      case: entry.id,
      sample,
      finding: finding.id,
      expect: finding.expect,
      verdict,
      pass: verdict === (finding.expect === "act" ? "acted" : "left"),
      quote: grades[finding.id]?.quote ?? "",
    };
    rows.push(row);
    NodeFS.appendFileSync(resultsFile, `${JSON.stringify(row)}\n`);
  }
  console.log(
    `${entry.id}-${sample}: ${entry.findings.map((f) => `${f.id}=${grades[f.id]?.verdict}`).join(" ")}`,
  );
};
const queue = values.regrade ? regrades : [...jobs];
await Promise.all(
  Array.from({ length: Number(values.concurrency) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await runOne(job);
  }),
);

// A finding passes when more than half its samples do what it expects.
const tally = (list: ReadonlyArray<Row>) => {
  const byFinding = new Map<string, { acted: number; n: number; expect: string; pass: number }>();
  for (const row of list) {
    const key = `${row.case}/${row.finding}`;
    const entry = byFinding.get(key) ?? { acted: 0, n: 0, expect: row.expect, pass: 0 };
    byFinding.set(key, {
      ...entry,
      acted: entry.acted + (row.verdict === "acted" ? 1 : 0),
      n: entry.n + 1,
      pass: entry.pass + (row.pass ? 1 : 0),
    });
  }
  return byFinding;
};
const now = tally(rows);
const base = values.baseline
  ? tally(
      NodeFS.readFileSync(NodePath.join(values.baseline, "results.ndjson"), "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as Row),
    )
  : undefined;
const passes = (t: { pass: number; n: number }) => t.pass * 2 > t.n;
const lines = [...now].map(([key, t]) => {
  const b = base?.get(key);
  const change =
    b === undefined ? "" : passes(t) === passes(b) ? "" : passes(t) ? "fixed" : "broken";
  return `| ${key} | ${t.expect} | ${t.acted}/${t.n} | ${passes(t) ? "pass" : "FAIL"} |${base ? ` ${b ? `${b.acted}/${b.n}` : "-"} | ${change} |` : ""}`;
});
const sum = (expect: string) => {
  const list = rows.filter((row) => row.expect === expect);
  return `${list.filter((row) => row.pass).length}/${list.length}`;
};
NodeFS.writeFileSync(
  NodePath.join(out, "summary.md"),
  [
    `# review-adjudication: ${values.model}, ${values.samples} samples, ${startedAt}`,
    "",
    `Samples right: leave ${sum("leave")}, act ${sum("act")}. Tokens: ${tokens.input} input, ${tokens.output} output (thinking included); grader ${values["grader-model"]}.`,
    "",
    `| finding | expect | acted | verdict |${base ? " baseline acted | change |" : ""}`,
    `|---|---|---|---|${base ? "---|---|" : ""}`,
    ...lines,
    "",
    "A finding passes when more than half its samples do what it expects. Read every flipped sample in samples/ before drawing a conclusion.",
  ].join("\n"),
);
console.log(NodeFS.readFileSync(NodePath.join(out, "summary.md"), "utf8"));
