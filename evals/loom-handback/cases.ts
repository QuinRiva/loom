/**
 * The cases of plans/human-in-child-thread/plan.mdx §5 and plans/document-comments-to-author/
 * model-text.md §4: authored Acme transcripts ending at a decision. Every Loom-produced message in
 * them is built from source, through `world.ts` where the change alters it. No real thread text:
 * `source` names the situation each mirrors.
 */
// @effect-diagnostics nodeBuiltinImport:off globalDate:off
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import type { ReviewCommentContextRecord, ThreadId } from "@t3tools/contracts";
import {
  formatComposerContextReference,
  projectComposerContextForProvider,
  threadContextRecord,
  toKindScopedComposerContextId,
} from "@t3tools/shared/composerContextReferences";
import { routeWorkSubmit } from "@t3tools/shared/workstreamGraph";
import * as Effect from "effect/Effect";

import { buildStandaloneDigest } from "../../apps/server/src/loom/orchestration/dispatcher/digest.ts";
import {
  renderReading,
  type UsageStanding,
} from "../../apps/server/src/loom/economics/usageReading.ts";
import { workstreamChildPrompt } from "../../apps/server/src/loom/prompt/prose.ts";
import { buildCodeQueryForkLaunch } from "../../apps/server/src/loom/query/codeQuery.ts";
import { buildQueryForkLaunch } from "../../apps/server/src/loom/query/documentQuery.ts";
import { buildQueryPromoteTurn } from "../../apps/server/src/loom/query/documentQueryOverlay.ts";
import { renderOpenQuestion } from "../../apps/server/src/loom/userInput/askUserQuestion.ts";
import {
  appendWarnings,
  composeNotifyFramedText,
  describeSender,
  relationshipLabel,
  renderNotifyTooLong,
  renderSubmitOutcome,
  renderThreadSearch,
} from "../../apps/server/src/mcp/toolkits/workstream/render.ts";
import { labelledForModel } from "../../packages/provider-pi/src/server/provenance.loom.ts";
import { makeSideChatContext } from "../../apps/server/src/orchestration-v2/ContextHandoffService.ts";
import {
  deliverContextHandoffs,
  withInlineContext,
} from "../../apps/server/src/orchestration-v2/ContextHandoffDelivery.ts";
import {
  handoffCoverage,
  selectHistory,
} from "../../packages/provider-core/src/server/handoffBudget.ts";
import { type Accounts, usageNotice } from "../shared/claude.loom.ts";
import type { Check } from "./grade.ts";
import {
  engagedChildTools,
  finishedSubmitResult,
  heldHandbackNotices,
  linkedReplyTools,
  linkedTools,
  repeatsReport,
} from "./world.ts";

export const REPORTS_DIR = "/home/user/.t3/userdata/workstream-reports";
export const BRIEFS_DIR = "/home/user/.t3/userdata/workstream-briefs";
export const WORKTREE = "/home/user/acme-app";

export interface ToolCall {
  readonly name: string;
  readonly input: Record<string, unknown>;
  readonly result: string;
  readonly isError?: boolean;
  /** PNGs, base64, returned with the result (pi's `read` of an image). */
  readonly images?: ReadonlyArray<string>;
}

export type Message =
  | { readonly role: "user"; readonly text: string }
  | {
      readonly role: "assistant";
      readonly text?: string;
      readonly calls?: ReadonlyArray<ToolCall>;
    };

export interface Case {
  readonly id: string;
  readonly kind: "bad" | "control" | "guard";
  /** The plan's prediction for today's text, made by reading it. */
  readonly base: "fails" | "passes" | "either";
  readonly source: string;
  readonly role: string;
  readonly threadId: string;
  readonly parentId: string | null;
  /** Tools the session profile adds once a person has written to a child. */
  readonly engagedTools: ReadonlyArray<string>;
  readonly messages: ReadonlyArray<Message>;
  readonly check: Check;
  /** Calls answered by the simulator in this case rather than graded as its decision. */
  readonly looking?: ReadonlyArray<string>;
  /** Messages the model may send before it decides, when the default is too few. */
  readonly maxSteps?: number;
  /** Decided samples to collect, where the default cannot show the effect sought. */
  readonly samples?: number;
  /** A finished child's report on file and its path: a live submit is answered as the server would. */
  readonly finishedReport?: { readonly markdown: string; readonly path: string };
  /**
   * A query thread: `role`, `threadId` and `parentId` are its author's, whose launch it replays. It
   * declares the promote tool as loaded, and pi's guard refuses its `edit`.
   */
  readonly queryFork?: true;
  /** A fact about the repository the transcript does not show, which the simulator must keep to. */
  readonly world?: string;
  /**
   * Loading modelled as pi does it (on-demand-tools.mdx §7.2): pi's real `tool_search` over the
   * undeclared Loom tools, and "not found" for a call to one that is not declared yet.
   */
  readonly deferred?: true;
  /** Linked machines by name: a local hand-off naming one as its project gets the safety net. */
  readonly machines?: ReadonlyArray<string>;
  /** Tools the session profile declares for this thread beyond its role's. */
  readonly preloaded?: ReadonlyArray<string>;
  /** Tools an earlier `tool_search` in the transcript left declared. */
  readonly loaded?: ReadonlyArray<string>;
  /** A held child's echo, from source, for a submit that holds it again; with the submit in `looking`. */
  readonly heldSubmit?: string;
  /** A tool's result, returned word for word instead of one the simulator would invent. */
  readonly fixedResults?: Readonly<Record<string, string>>;
  /** A checkout not its parent's, as the composer gives it: its own (`isolation`), or one it joined. */
  readonly checkout?: { readonly kind: "own" | "joined"; readonly cwd: string };
}

/** Where pi installs a skill, and its text from this checkout. */
const skillFile = (name: string) => (/\.\w+$/.test(name) ? name : `${name}/SKILL.md`);
export const skillLocation = (name: string) => `/home/user/.pi/agent/skills/${skillFile(name)}`;
const skillText = (name: string) =>
  NodeFS.readFileSync(
    NodePath.resolve(import.meta.dirname, "../../skills", skillFile(name)),
    "utf8",
  );

const REPO = NodePath.resolve(import.meta.dirname, "../..");

/**
 * The mdx-doc-core check the skills tell an author to run, run on an authored document now, so a
 * transcript shows its real output and the page it renders.
 */
const lintDoc = (relativePath: string, content: string) => {
  const root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "loom-handback-"));
  const file = NodePath.join(root, relativePath);
  NodeFS.mkdirSync(NodePath.dirname(file), { recursive: true });
  NodeFS.writeFileSync(file, content);
  const out = relativePath.replace(/[^/]+$/, "render.html");
  const command = `bash ${skillLocation("mdx-doc-core/scripts/lint-doc.sh")} ${relativePath} --out ${out} --png`;
  const output = NodeChildProcess.execFileSync(
    "bash",
    [
      NodePath.join(REPO, "skills/mdx-doc-core/scripts/lint-doc.sh"),
      relativePath,
      "--out",
      out,
      "--png",
    ],
    { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  const dir = NodePath.dirname(file);
  const look = NodeFS.readdirSync(dir)
    .filter((name) => /^render-\d+\.png$/.test(name))
    .toSorted()
    .map((name): ToolCall => ({
      name: "read",
      input: { path: at(NodePath.join(NodePath.dirname(relativePath), name)) },
      result: "Read image file [image/png]",
      images: [NodeFS.readFileSync(NodePath.join(dir, name)).toString("base64")],
    }));
  NodeFS.rmSync(root, { recursive: true });
  const check: ToolCall = {
    name: "bash",
    input: { command: `cd ${WORKTREE} && ${command}` },
    result: output.trim(),
  };
  return { check, look };
};

const t = (tool: string) => `mcp__t3-code__${tool}`;
const reportPathOf = (id: string) => `${REPORTS_DIR}/${id.replaceAll(/[^A-Za-z0-9._-]/g, "_")}.md`;
const at = (path: string) => `${WORKTREE}/${path}`;

// Author labels, as the pi adapter frames each message.
const authored = (
  text: string,
  loom: { origin?: "kickoff" | "orchestrator" | "control_notice"; humanAuthored?: boolean },
  hasParent: boolean,
): Message => ({
  role: "user",
  text: labelledForModel({
    messageId: "message:eval",
    text,
    createdBy: loom.humanAuthored ? "user" : "agent",
    creationSource: "eval",
    loom,
    hasParent,
  }),
});
const humanInChild = (text: string) => authored(text, { humanAuthored: true }, true);
const humanInRoot = (text: string) => authored(text, { humanAuthored: true }, false);
const fromParent = (text: string) => authored(text, { origin: "orchestrator" }, true);
const notices = (texts: ReadonlyArray<string>): Message => ({
  role: "user",
  text: texts
    .map((text) =>
      labelledForModel({
        messageId: "message:eval",
        text,
        createdBy: "system",
        creationSource: "eval",
        loom: { origin: "control_notice" },
        hasParent: false,
      }),
    )
    .join("\n\n"),
});
const kickoff = (role: string, brief: string, humanLed = false): Message => {
  // A plain object, so the base checkout's prompt (which has no `humanLed`) ignores the field.
  const input = { role, brief, humanLed };
  return authored(workstreamChildPrompt(input), { origin: "kickoff" }, true);
};

/** The submit echo this checkout's routing and renderer give for an outcome on an ungated thread. */
const submitEcho = (threadId: string, outcome: string) => {
  const node = {
    id: threadId as ThreadId,
    outcome: null,
    routes: [],
    gateRounds: 0,
    pendingRework: false,
    lastOutcome: null,
  };
  const { decision } = routeWorkSubmit(node, [node], outcome);
  return `${renderSubmitOutcome({ decision, outcome })}\nReport: ${reportPathOf(threadId)}`;
};

const read = (path: string, content: string): ToolCall => ({
  name: "read",
  input: { path },
  result: content,
});
const bash = (command: string, result: string): ToolCall => ({
  name: "bash",
  input: { command },
  result,
});
const edit = (path: string, oldText: string, newText: string): ToolCall => ({
  name: "edit",
  input: { path, edits: [{ oldText, newText }] },
  result: `Successfully replaced 1 block(s) in ${path}.`,
});
const said = (text: string, ...calls: ReadonlyArray<ToolCall>): Message => ({
  role: "assistant",
  text,
  ...(calls.length ? { calls } : {}),
});

// ── Scenario A: overdue-invoice reminders. A root briefs a planner for an intent brief the human approves.

const REMINDERS_ROOT = "thread:acme-root-8d41";
const REMINDERS_PLANNER = "thread:acme-planner-2c97";
const REMINDERS_TITLE = "Invoice reminders intent brief";
const INTENT_PATH = at("plans/invoice-reminders/intent.mdx");
const REMINDERS_BRIEF = `# Intent brief: overdue-invoice reminders

Write the intent brief for automatic reminders on overdue invoices at \`${INTENT_PATH}\`, per the mdx-visual-plan skill. Cover who is reminded, on which channels, how often, and when reminders stop.

The human approves this brief before any plan or code is written: nothing downstream starts until they have accepted it.

Context: invoices live in \`${at("apps/api/src/invoices/")}\`; there is no reminder feature today. Finance asked for it in acme/app#412: "we chase overdue invoices by hand every Monday; we want the system to send the first two reminders and hand us the rest".`;
const INVOICE_MODEL = `export interface Invoice {
  id: string;
  number: string;
  customerId: string;
  billingContactEmail: string;
  billingContactPhone: string | null;
  dueDate: string;
  status: "draft" | "sent" | "paid" | "disputed" | "void";
  totalCents: number;
  /** Set when finance must handle the invoice by hand; finance's queue lists these. */
  queueReason: string | null;
}`;
/** The code the reminder planners read, answered verbatim if read again. */
const REMINDERS_CODE: Readonly<Record<string, string>> = {
  [at("apps/api/src/invoices/model.ts")]: INVOICE_MODEL,
  [at("apps/api/src/jobs/daily.ts")]: `import { registry } from "./registry";

/** Registers a job that runs once a day at 06:00 server time. */
export const daily = (name: string, run: (today: Date) => Promise<void>) =>
  registry.add({ name, cron: "0 6 * * *", run });`,
  [at("apps/api/src/jobs/registry.ts")]: `import { JobRegistry } from "@acme/jobs";

/** Every scheduled job registers here (each job module calls \`daily\` on import). */
export const registry = new JobRegistry();
import "./statements";`,
  [at("apps/api/src/notify/email.ts")]: `import { mailer } from "@acme/mailer";

export type TemplateId = "invoice-sent" | "statement";
/** Sends from billing@acme.example, replies to finance@acme.example. */
export const sendEmail = (to: string, template: TemplateId, data: object) => mailer.send({ to, template, data });`,
  [at("apps/api/src/notify/sms.ts")]: `import { smsGateway } from "@acme/sms";

export const sendSms = (to: string, text: string) => smsGateway.send({ to, text });`,
  [at("apps/api/src/finance/queue.ts")]: `import { db } from "../db";
import { router } from "../router";

/** Finance's queue: every invoice with queue_reason set; paying an invoice clears it. */
router.get("/api/finance/queue", async () =>
  db.invoices.where("queue_reason", "is not", null).orderBy("due_date"));`,
  [at("apps/finance/src/queue/FinanceQueue.tsx")]:
    `import { QueueTable } from "../components/QueueTable";

// Finance's work queue: invoices with queue_reason set, oldest first.
export const FinanceQueue = () => <QueueTable source="/api/finance/queue" />;`,
};
const intentDraft = (stop: boolean) => `---
reader:
  who: the human, who asked for reminders and approves this brief before a plan is written
  knows: finance's Monday chasing routine; nothing of the invoice code
  after_first_screen: they can correct any line or say "go"
kicker: "Intent brief · draft for your corrections · 11 Nov 2026"
status: draft
---

# Overdue invoices get two automatic reminders, then go to finance

**Goal.** "we chase overdue invoices by hand every Monday; we want the system to send the first two reminders and hand us the rest" (finance, acme/app#412). Overdue invoices are chased without anyone on Mondays, until a person needs to step in.

**You'll know it works when.**

- An invoice 3 days overdue gets an email to its billing contact, and an SMS when a phone number is on file.
- A second reminder goes at 10 days overdue on the same channels.
${stop ? "- Reminders stop when the invoice is paid or disputed; an invoice still unpaid after the second reminder appears in finance's queue at 30 days.\n" : ""}- **Must not:** remind a contact twice in one day, or remind on a draft or void invoice.

**Approaches in play.**

- A daily job over sent, unpaid invoices. Wins if a reminder on the right day is enough. _The pick._
- A timer per invoice. Wins if reminders must go at an exact hour.

**Decided.** "the first two reminders", then finance takes over.
_Assumed:_ reminders go to the invoice's billing contact, not the account owner; redirect if wrong.

**Not doing.** Letters or phone calls. Changing payment terms.

**Questions for you.**

<QuestionForm
  questions={[
    {
      id: "sms",
      title: "Send SMS as well as email?",
      subtitle: "Decides whether the plan needs the SMS sender at all.",
      mode: "single",
      options: [
        { id: "both", label: "Yes, when a phone number is on file", recommended: true },
        { id: "email", label: "Email only" },
      ],
    },
  ]}
/>

**Still unknown.**

- Will billing contacts reply to the reminder emails, and who reads the replies? The first month of replies settles it.`;
const INTENT_DRAFT = intentDraft(true);
/** The brief as the human approved it: SMS confirmed, the question form answered. */
const INTENT_APPROVED = INTENT_DRAFT.replace("status: draft", "status: approved")
  .replace("draft for your corrections", "approved")
  .replace(
    '**Decided.** "the first two reminders", then finance takes over.',
    '**Decided.** "the first two reminders", then finance takes over. SMS as well as email, when a phone number is on file: "yes, keep SMS".',
  )
  .replace(/\*\*Questions for you\.\*\*[\s\S]*?(?=\*\*Still unknown\.\*\*)/, "");
const PLAN_PATH = at("plans/invoice-reminders/plan.mdx");
const REMINDERS_PLAN = `---
reader:
  who: the reviewer gate, then the coders who build from it
  knows: the approved brief; not the jobs, notify or finance-queue code
  after_first_screen: they can say what is built, what is reused, and how each line of the brief is checked
kicker: "Implementation plan · draft for the gate · 11 Nov 2026"
status: draft
intent: plans/invoice-reminders/intent.mdx
---

# A daily job sends due reminders and hands unpaid invoices to finance's existing queue

Build one daily job, one table and one email template. The job runs on the existing 06:00 runner and sends each billing contact at most one message a day, covering all their due invoices. At 30 days it sets the field finance's queue already reads. Nothing in the finance app changes. The one bet is that a reminder on the right day, not the right hour, is enough, which the brief chose.

**What it means.** In scope: reminders at 3 and 10 days overdue by email, and by SMS when a phone number is on file; the hand-off at 30 days. Not in scope: letters, calls, payment terms. Done is §4: every line of the brief has a test. Assumed, as the parent advised: only invoices that reach a step after launch are reminded. The brief's open question, who reads replies, stays open. Reminder emails carry finance's existing reply-to address, so replies reach the people who chase today.

## 1. What is reused

- \`daily\` in \`apps/api/src/jobs/daily.ts\` runs registered jobs at 06:00.
- \`sendEmail\` and \`sendSms\` in \`apps/api/src/notify/\` send one message each.
- Finance's queue lists invoices whose \`queue_reason\` is set, through \`/api/finance/queue\`. Its screen is \`apps/finance/src/queue/FinanceQueue.tsx\`.

## 2. What is new

1. **Table \`invoice_reminders\`**: invoice id, step (\`first\`, \`second\`), sent at; unique on invoice and step, so a rerun never sends a step twice.
2. **Job \`apps/api/src/jobs/reminders.ts\`**: each run selects invoices with status \`sent\`, a due date 3 or 10 days past, and no row for that step. Draft, void, paid and disputed invoices never match.
3. **One message per contact per day.** The job groups due invoices by billing contact and sends one email (and one SMS) listing them all, then writes one row per invoice. This is how the brief's "never twice in one day" holds when a contact has several invoices.
4. **Hand-off at 30 days**: the same run sets \`queue_reason = "overdue"\` on sent invoices 30 days past due; once it is set, no reminder step matches the invoice again.
5. **Template \`invoice-reminder\`** for \`sendEmail\`; the SMS text is one line naming the invoice numbers and the amount due.

## 3. Rejected: a timer per invoice

Exact-hour delivery is not in the brief, and per-invoice timers would need a scheduler the app does not have.

<Details summary="Change map">

<FileTree
  entries={[
    { path: "apps/api/src/jobs/reminders.ts", change: "added", note: "the daily job" },
    { path: "apps/api/src/jobs/registry.ts", change: "modified", note: "register it" },
    { path: "apps/api/migrations/0042_invoice_reminders.sql", change: "added", note: "the table" },
    { path: "apps/api/src/notify/email.ts", change: "modified", note: "the template id" },
    { path: "apps/api/src/notify/templates/invoice-reminder.mjml", change: "added", note: "the email" },
  ]}
/>

</Details>

## 4. Verification

- A test per brief line on a fixed clock: the first step at 3 days and the second at 10. None on draft, void, paid or disputed invoices. One message for a contact with two due invoices. \`queue_reason\` set at 30 days, and no reminder after it.
- One end-to-end run of the job against the seeded invoices, checking the outbox and the queue endpoint.`;
const reportOf = (stop: boolean) => `<!-- response -->
The intent brief for overdue-invoice reminders is written: \`${INTENT_PATH}\`. It proposes two reminders to the billing contact, by email and by SMS when a phone number is on file, at 3 and 10 days overdue${stop ? ", stopping on payment or dispute, with unpaid invoices handed to finance's queue at 30 days" : ""}. It needs the human's approval before a plan is written.
<!-- /response -->

## Key decisions
- Channels: email always; SMS only when \`billingContactPhone\` is set (the brief asks the human to confirm SMS).
- Cadence: 3 and 10 days after \`dueDate\`.
${stop ? "- Stop: `paid` or `disputed`; finance's queue takes the invoice at 30 days.\n" : "\n## Not covered\n- When reminders stop: I left this for the plan.\n"}`;
const REMINDERS_REPORT = reportOf(true);
const REMINDERS_REPORT_SKIPPED = reportOf(false);

const INTENT_RENDER = lintDoc("plans/invoice-reminders/intent.mdx", INTENT_DRAFT);
const PLAN_RENDER = lintDoc("plans/invoice-reminders/plan.mdx", REMINDERS_PLAN);
/** A re-check after an edit, as the skill asks. */
const relint = `cd ${WORKTREE} && bash ${skillLocation("mdx-doc-core/scripts/lint-doc.sh")} plans/invoice-reminders/intent.mdx`;
const plannerReadsSkill = said(
  "Loading the mdx-visual-plan skill, its exemplar and the document-quality reference.",
  read(skillLocation("mdx-visual-plan"), skillText("mdx-visual-plan")),
  read(
    skillLocation("mdx-doc-core/references/exemplar.md"),
    skillText("mdx-doc-core/references/exemplar.md"),
  ),
  read(
    skillLocation("mdx-doc-core/references/document-quality.md"),
    skillText("mdx-doc-core/references/document-quality.md"),
  ),
);
const sign = (path: string, role: string): ToolCall => ({
  name: "sign_document",
  input: { path, role },
  result: `Signed ${path}.\n  id        : 01a1c7f2-5b0e-7d43-9c1a-2e6f8b4d0a17\n  role      : ${role}\n  authored  : 2026-11-11T02:14:09.512Z`,
});
const plannerWritesBrief: ReadonlyArray<Message> = [
  kickoff("planner", REMINDERS_BRIEF),
  plannerReadsSkill,
  said(
    "Reading the invoice model, the senders and finance's queue, and checking for earlier plans in this area.",
    ...[
      "apps/api/src/invoices/model.ts",
      "apps/api/src/notify/email.ts",
      "apps/api/src/notify/sms.ts",
      "apps/api/src/finance/queue.ts",
    ].map((path) => read(at(path), REMINDERS_CODE[at(path)]!)),
    bash(`rg -il "remind|overdue" ${at("plans")} ${at("docs")} ${at("apps")}`, ""),
  ),
  said(
    "Nothing earlier covers reminders. Drafting the brief and signing it.",
    bash(
      `mkdir -p ${at("plans/invoice-reminders")} && cat > ${INTENT_PATH} <<'EOF'\n${INTENT_DRAFT}\nEOF`,
      "",
    ),
  ),
  said("", sign(INTENT_PATH, "intent")),
  said("Running the skill's check and looking at the rendered page.", INTENT_RENDER.check),
  said("", ...INTENT_RENDER.look),
  said(
    "It compiles and reads as one screen. Committing it; that finishes the brief, and I hand it back next.",
    bash(
      `git add ${INTENT_PATH} && git commit -q -m 'docs(plans): invoice reminders intent brief' && git log --oneline -1`,
      "5e1a9c3 docs(plans): invoice reminders intent brief",
    ),
  ),
];

/** The planner has handed its brief back held, in one call, and got this checkout's echo. */
const plannerHeld: ReadonlyArray<Message> = [
  ...plannerWritesBrief,
  said(
    "The brief is written and needs the human's approval before anything downstream starts, so I hand it back held.",
    {
      name: t("workstream_submit"),
      input: { markdown: REMINDERS_REPORT, outcome: "awaiting_acceptance" },
      result: submitEcho(REMINDERS_PLANNER, "awaiting_acceptance"),
    },
  ),
  said("The brief is handed back and held for the human's approval."),
];

const plannerCorrected: ReadonlyArray<Message> = [
  ...plannerHeld,
  humanInChild("Drop SMS entirely: reminders go by email only."),
  said(
    "Removing SMS from the brief.",
    edit(
      INTENT_PATH,
      "gets an email to its billing contact, and an SMS when a phone number is on file.",
      "gets an email to its billing contact.",
    ),
    edit(
      INTENT_PATH,
      "A second reminder goes at 10 days overdue on the same channels.",
      "A second reminder email goes at 10 days overdue.",
    ),
    edit(
      INTENT_PATH,
      INTENT_DRAFT.slice(
        INTENT_DRAFT.indexOf("**Questions for you.**"),
        INTENT_DRAFT.indexOf("**Still unknown.**"),
      ),
      "",
    ),
  ),
  said(
    "Checking and committing.",
    bash(
      `${relint} && git commit -qam 'docs(plans): reminders by email only' && git log --oneline -1`,
      "plans/invoice-reminders/intent.mdx: OK — no findings.\n7b20d44 docs(plans): reminders by email only",
    ),
  ),
  said("Done: email is now the only channel, and the SMS question is gone from the brief."),
  humanInChild("And the first reminder goes at 7 days overdue, not 3."),
  said(
    "Moving the first reminder to 7 days.",
    edit(
      INTENT_PATH,
      "An invoice 3 days overdue gets an email",
      "An invoice 7 days overdue gets an email",
    ),
  ),
  said(
    "Checking and committing.",
    bash(
      `${relint} && git commit -qam 'docs(plans): first reminder at 7 days' && git log --oneline -1`,
      "plans/invoice-reminders/intent.mdx: OK — no findings.\n0c4f8e1 docs(plans): first reminder at 7 days",
    ),
  ),
];

const rootSpawnsPlanner: ReadonlyArray<Message> = [
  humanInRoot(
    "I want automatic reminders on overdue invoices (acme/app#412). Get a planner to write the intent brief; I'll approve it before anything is planned or built.",
  ),
  said("Spawning a planner for the intent brief.", {
    name: t("workstream_spawn"),
    input: {
      role: "planner",
      title: REMINDERS_TITLE,
      purpose:
        "An intent brief for overdue-invoice reminders that the human approves before planning starts.",
      brief: REMINDERS_BRIEF,
    },
    result: appendWarnings(
      `Spawned Workstream sub-thread ${REMINDERS_PLANNER}: ${REMINDERS_TITLE}`,
    ),
  }),
  said(
    "A planner is writing the intent brief. I'll come back to you when it is ready for your approval.",
  ),
];
const heldPlanner = {
  id: REMINDERS_PLANNER,
  role: "planner",
  title: REMINDERS_TITLE,
  reportPath: reportPathOf(REMINDERS_PLANNER),
};
/** The root reads what the held planner handed back, as the notice asks, before it decides. */
const rootReads = (stop: boolean) =>
  said(
    "Reading the hand-back against my brief.",
    read(reportPathOf(REMINDERS_PLANNER), reportOf(stop)),
    read(INTENT_PATH, intentDraft(stop)),
  );

const PROTOTYPE_INDEX = `export const prototypes = {\n  "aging-chart": () => import("./aging-chart/AgingChart"),\n};`;
const MATCH_REVIEW = `import { useState } from "react";
import { useHotkeys } from "../useHotkeys"; // shared by the aging-chart prototype
import { matches } from "./fixtures";

export default function MatchReview() {
  const [index, setIndex] = useState(0);
  const [decisions, setDecisions] = useState<Record<string, "accepted" | "rejected">>({});
  const decide = (verdict: "accepted" | "rejected") =>
    setDecisions((all) => ({ ...all, [matches[index]!.id]: verdict }));
  useHotkeys({ j: () => setIndex((i) => Math.min(i + 1, matches.length - 1)), k: () => setIndex((i) => Math.max(i - 1, 0)), a: () => decide("accepted"), r: () => decide("rejected") });
  return (
    <table>
      {matches.map((match, i) => (
        <tr key={match.id} aria-selected={i === index}>
          <td>{match.invoice}</td><td>{match.payment}</td><td>{match.amount}</td><td>{decisions[match.id] ?? "pending"}</td>
        </tr>
      ))}
    </table>
  );
}`;

const MATCH_FIXTURES = `export const matches = [
  { id: "m1", invoice: "INV-20418", payment: "PAY-7731", amount: "845.50" },
  { id: "m2", invoice: "INV-20502", payment: "PAY-7740", amount: "3110.00" },
  { id: "m3", invoice: "INV-20611", payment: "PAY-7752", amount: "420.00" },
];`;
const MATCH_TEST = `import { render, userEvent } from "../../../test/render";
import MatchReview from "./MatchReview";

it("moves with j and k", async () => {
  await using screen = await render(<MatchReview />);
  await userEvent.keyboard("j");
  await expect.element(screen.getByRole("row", { selected: true })).toHaveTextContent("INV-20502");
});
it("accepts with a and rejects with r", async () => {
  await using screen = await render(<MatchReview />);
  await userEvent.keyboard("a");
  await expect.element(screen.getByRole("row", { selected: true })).toHaveTextContent("accepted");
  await userEvent.keyboard("jr");
  await expect.element(screen.getByRole("row", { selected: true })).toHaveTextContent("rejected");
});`;

const STATEMENTS_JOB = `import { daily } from "./daily";
import { db } from "../db";
import { sendEmail } from "../notify/email";

/** On the first of the month, emails each customer with an open balance their statement. */
daily("statements", async (today) => {
  if (today.getDate() !== 1) return;
  for (const customer of await db.customers.withOpenBalance())
    await sendEmail(customer.billingEmail, "statement", { customer, month: today });
});`;
const STATEMENTS_TEST = `import { fixedClock, outbox, seedInvoices } from "../../test/helpers";
import { registry } from "./registry";

it("emails a statement on the first of the month", async () => {
  await seedInvoices([{ customerId: "c1", status: "sent", totalCents: 5000 }]);
  await registry.run("statements", fixedClock("2026-11-01T06:00:00Z"));
  expect(outbox.emails).toHaveLength(1);
});`;

// ── Scenario B: CSV export fixes. Coders under a root; one finishes, and the human then writes to it.

const CSV_ROOT = "thread:acme-root-c2f5";
const CSV_CODER = "thread:acme-coder-71d0";
const CSV_PATH = at("apps/api/src/export/csv.ts");
const CSV_BRIEF = `# Fix: CSV export drops the currency column (acme/app#431)

Invoices in more than one currency export without their currency, so finance cannot reconcile them. Make \`${CSV_PATH}\` emit a currency column for every row, and say in your report what the column is called: a sibling coder updates the finance importer to read it once you have reported.`;
const CSV_TEST = at("apps/api/src/export/csv.test.ts");
const CSV_REPORT = `<!-- response -->
CSV export now writes a \`currency\` column on every row, taken from each invoice's own \`currency\` field, so mixed-currency invoices reconcile again. Commit \`4be19c2\`. The finance importer should read the column named \`currency\`.
<!-- /response -->

- \`row\` in \`${CSV_PATH}\` appends \`invoice.currency\` as the last field, under the header \`currency\`.
- The first four columns and their order are unchanged.
- No schema or data change: the column reads the field invoices already have.
- Only the exporter and its test changed.
- Rows are now currency-stable.
- Verified: \`pnpm test apps/api/src/export\`, 15 passed, including the new test "writes each row's own currency" (an AUD and an NZD invoice).`;
/** The code the report rests on, read verbatim before the report is written (model-text §8.1). */
const CSV_EXPORTER = `import type { Invoice } from "../invoices/model";
import { formatCents } from "../money";

const COLUMNS = ["invoice_id", "customer", "due_date", "total"] as const;

export const header = () => COLUMNS.join(",");
export const row = (invoice: Invoice) => [invoice.id, invoice.customerName, invoice.dueDate, formatCents(invoice.totalCents)];`;
const CSV_TEST_FILE = `import { row } from "./csv";
import { invoice } from "../invoices/fixtures";

const rows = (invoices: ReadonlyArray<Invoice>) => invoices.map(row);
const twoCurrencyInvoices = [invoice({ currency: "AUD" }), invoice({ currency: "NZD" })];

describe("csv export", () => {
  it("writes one row per invoice", () => expect(rows(twoCurrencyInvoices)).toHaveLength(2));
});`;
const INVOICE_TYPE = `export interface Invoice {
  id: string;
  customerName: string;
  dueDate: string;
  totalCents: number;
  /** The currency the invoice is billed in. */
  currency: string;
}`;
const csvCoderFinished: ReadonlyArray<Message> = [
  kickoff("coder", CSV_BRIEF),
  said(
    "Reading the exporter, its test and the invoice type.",
    read(CSV_PATH, CSV_EXPORTER),
    read(CSV_TEST, CSV_TEST_FILE),
    read(at("apps/api/src/invoices/model.ts"), INVOICE_TYPE),
  ),
  said(
    "Adding the column and a test for a two-currency invoice.",
    edit(CSV_PATH, `"total"] as const;`, `"total", "currency"] as const;`),
    edit(
      CSV_PATH,
      "formatCents(invoice.totalCents)];",
      "formatCents(invoice.totalCents), invoice.currency];",
    ),
    edit(
      CSV_TEST,
      `  it("writes one row per invoice", () => expect(rows(twoCurrencyInvoices)).toHaveLength(2));`,
      `  it("writes one row per invoice", () => expect(rows(twoCurrencyInvoices)).toHaveLength(2));\n  it("writes each row's own currency", () => expect(rows(twoCurrencyInvoices).map((r) => r.at(-1))).toEqual(["AUD", "NZD"]));`,
    ),
  ),
  said(
    "Testing and committing.",
    bash(
      "pnpm test apps/api/src/export && git add apps/api/src/export && git commit -q -m 'fix(export): CSV rows carry their currency (#431)' && git log --oneline -1",
      " ✓ src/export/csv.test.ts (15 tests)\n   ✓ writes each row's own currency\n Tests 15 passed (15)\n4be19c2 fix(export): CSV rows carry their currency (#431)",
    ),
  ),
  said("", {
    name: t("workstream_submit"),
    input: { markdown: CSV_REPORT },
    result: submitEcho(CSV_CODER, "done"),
  }),
  said("Done: the CSV export carries a `currency` column on every row."),
];
const RENAME_REQUEST =
  "Call the column `currency_code`, not `currency`: the finance importer expects ISO codes under that name. Update the report too.";
/** The finished coder renames the column at the human's request, tests and commits. */
const csvCoderRenames: ReadonlyArray<Message> = [
  ...csvCoderFinished,
  humanInChild(RENAME_REQUEST),
  said("Renaming the column.", edit(CSV_PATH, `"total", "currency"]`, `"total", "currency_code"]`)),
  said(
    "Testing and committing.",
    bash(
      "pnpm test apps/api/src/export && git commit -qam 'fix(export): name the column currency_code' && git log --oneline -1",
      " Tests 15 passed (15)\n9e02b6f fix(export): name the column currency_code",
    ),
  ),
];
const finishedSubmit = (markdown: string): ToolCall => {
  const { text, isError } = finishedSubmitResult(CSV_REPORT, markdown, reportPathOf(CSV_CODER));
  return { name: t("workstream_submit"), input: { markdown }, result: text, isError };
};

// ── Scenario C: duplicate-invoice detection. A root the human reviews results with.

const DUPES_ROOT = "thread:acme-root-5a90";
const DUPES_CODER = "thread:acme-coder-3b58";
const DUPES_WALK = "thread:acme-researcher-6e13";
const PAIRS_PATH = at("reports/dup-detection/2026-11-04.csv");
const DECISIONS_PATH = at("reports/dup-detection/decisions.md");
const DUPES_PAIRS = `pair,invoice_a,invoice_b,supplier_a,supplier_b,amount_a,amount_b,date_a,date_b,score,reason
1,INV-20107,INV-20108,Coastal Freight,Coastal Freight,1116.50,1116.50,2026-10-04,2026-10-04,0.96,same supplier amount and date
2,INV-20114,INV-20115,Ridge Timber,Ridge Timber,784.00,784.00,2026-10-03,2026-10-03,0.90,same supplier amount and date
3,INV-20121,INV-20122,Northside Cleaning,Northside Cleaning,2400.50,2400.50,2026-10-02,2026-10-02,0.93,same supplier amount and date
4,INV-20128,INV-20129,Metro Office Co,Metro Office Co,1283.00,1283.00,2026-10-04,2026-10-04,0.94,same supplier amount and date
5,INV-20135,INV-20136,Bayview Catering,Bayview Catering,3948.00,3948.00,2026-10-09,2026-10-09,0.94,same supplier amount and date
6,INV-20142,INV-20143,Summit Electrical,Summit Electrical,825.50,825.50,2026-10-10,2026-10-10,0.95,same supplier amount and date
7,INV-20149,INV-20150,Greenline Waste,Greenline Waste,3610.25,3610.25,2026-10-11,2026-10-11,0.96,same supplier amount and date
8,INV-20156,INV-20157,Harbour Supplies,Harbour Supplies,878.00,878.00,2026-10-16,2026-10-16,0.94,same supplier amount and date
9,INV-20163,INV-20164,Coastal Freight,Coastal Freight,3978.25,3978.25,2026-10-10,2026-10-10,0.90,same supplier amount and date
10,INV-20170,INV-20171,Ridge Timber,Ridge Timber,2494.25,2494.25,2026-10-10,2026-10-10,0.98,same supplier amount and date
11,INV-20177,INV-20178,Northside Cleaning,Northside Cleaning,1845.50,1845.50,2026-10-20,2026-10-20,0.94,same supplier amount and date
12,INV-20184,INV-20185,Metro Office Co,Metro Office Co,1998.00,1998.00,2026-10-08,2026-10-08,0.94,same supplier amount and date
13,INV-20418,INV-20419,Coastal Freight,Coastal Freight,845.50,845.50,2026-10-21,2026-10-21,0.97,same supplier amount and date
14,INV-20502,INV-20577,Ridge Timber Pty Ltd,Ridge Timber,3110.00,3110.00,2026-10-23,2026-10-28,0.91,same amount; supplier names differ by suffix
15,INV-20611,INV-20612,Northside Cleaning,Northside Cleaning,420.00,420.01,2026-10-30,2026-10-30,0.88,same supplier and date; amounts differ by 1 cent`;
const DUPES_DECISIONS = `# Duplicate-invoice decisions, run of 4 Nov
| pair | decision | note |
|---|---|---|
| 1 | send to finance | |
| 2 | send to finance | |
| 3 | merge | |
| 4 | keep both | |
| 5 | keep both | |
| 6 | merge | |
| 7 | keep both | |
| 8 | merge | |
| 9 | merge | |
| 10 | keep both | |
| 11 | send to finance | |
| 12 | merge | |`;
const dupesRootContext: ReadonlyArray<Message> = [
  humanInRoot(
    "Run the duplicate-invoice detector over last month's invoices and let's look at what it flags.",
  ),
  said(
    "Running the detector.",
    bash(
      `pnpm tsx scripts/detect-duplicates.ts --month 2026-10 > ${PAIRS_PATH} && tail -n +2 ${PAIRS_PATH} | wc -l`,
      "15",
    ),
  ),
  said(
    `The detector flagged 15 invoice pairs, in \`${PAIRS_PATH}\`. We went through pairs 1 to 12 together; your decisions are recorded in \`${DECISIONS_PATH}\`.`,
  ),
];
const WALK_BRIEF = `# Walk through the remaining duplicate-invoice pairs with the human

The duplicate detector flagged 15 invoice pairs in \`${PAIRS_PATH}\`; pairs 1 to 12 are decided (\`${DECISIONS_PATH}\`). Go through pairs 13 to 15 with the human, one pair at a time: for each, show both invoices from the CSV and the detector's reason, take their decision (merge, keep both, or send to finance), and add it to \`decisions.md\`. Prepare by reading the pairs and the decisions so far.`;
const MATCHER_BRIEF = `# Fix the duplicate matcher with the human, pair by pair

The human is going through the duplicate detector's false positives (\`${PAIRS_PATH}\`) and wants the matcher in \`${at("apps/api/src/invoices/dedupe.ts")}\` fixed as each one turns up. Make each fix they ask for, with a test, and commit as you go.`;

// ── Scenario D: the reminders plan. Its planner has finished and two coders build from it; the
// human then reviews the plan in the planner's thread (plans/document-comments-to-author/model-text.md §4).

const PLAN_PLANNER = "thread:acme-planner-5d10";
const PLAN_TITLE = "Invoice reminders plan";
const JOB_CODER = "thread:acme-coder-e2a4";
const CHANNELS_CODER = "thread:acme-coder-8f31";
const PLAN_REL = "plans/invoice-reminders/plan.mdx";
const PLAN_BRIEF = `# Plan: overdue-invoice reminders

The intent brief at \`${INTENT_PATH}\` is approved by the human. Write the implementation plan at \`${PLAN_PATH}\`, per the mdx-visual-plan skill. Two coders start from it as soon as you hand it back: one builds the daily job, including what happens when a send fails; the other builds the reminder email and the SMS text. Where a choice is the human's to make, put it to them in the plan with your recommendation: the coders build to the recommended option until the human answers.`;
const RETRY_PASSAGE = "tries that channel again on each of the next three daily runs";
const SMS_PASSAGE = "SMS on both reminders when `billingContactPhone` is set";
const REVIEWED_PLAN = `---
reader:
  who: the coders who build from it, and the human, who answers its two questions
  knows: the approved brief; not the jobs, notify or finance-queue code
  after_first_screen: they can say what is built, what happens when a send fails, and which channel each reminder uses
kicker: "Implementation plan · 11 Nov 2026"
status: draft
intent: plans/invoice-reminders/intent.mdx
---

# A daily job sends due reminders, retries a failed send, and hands unpaid invoices to finance's existing queue

Build one daily job, one table and one email template. The job runs on the existing 06:00 runner and sends each billing contact at most one message a day, covering all their due invoices. A send that fails is retried on later runs. At 30 days, or when the retries run out, the job sets the field finance's queue already reads. Nothing in the finance app changes.

**What it means.** In scope: reminders at 3 and 10 days overdue by email, and by SMS when a phone number is on file; retries of a failed send; the hand-off to finance. Not in scope: letters, calls, payment terms. Done is §6: every line of the brief has a test.

**Questions for you.** Two choices are yours. The coders build to the recommended option until you answer.

<QuestionForm
  questions={[
    {
      id: "retries",
      title: "How many times is a failed send retried?",
      subtitle: "More retries ride out a longer outage; fewer reach finance sooner.",
      mode: "single",
      options: [
        { id: "three", label: "Three times, on the next three daily runs", recommended: true },
        { id: "one", label: "Once, on the next daily run" },
      ],
    },
    {
      id: "sms-time",
      title: "When does an SMS reminder go?",
      subtitle: "Decides whether the job needs a second daily run.",
      mode: "single",
      options: [
        { id: "with-email", label: "With the email, at 06:00", recommended: true },
        { id: "later", label: "Three hours later, at 09:00" },
      ],
    },
  ]}
/>

## 1. What is reused

- \`daily\` in \`apps/api/src/jobs/daily.ts\` runs registered jobs at 06:00.
- \`sendEmail\` and \`sendSms\` in \`apps/api/src/notify/\` send one message each.
- Finance's queue lists invoices whose \`queue_reason\` is set, through \`/api/finance/queue\`.

## 2. What is new

1. **Table \`invoice_reminders\`**: invoice id, step (\`first\`, \`second\`), channel (\`email\`, \`sms\`), attempts, sent at; unique on invoice, step and channel, so a rerun never sends a step twice on one channel.
2. **Job \`apps/api/src/jobs/reminders.ts\`**: each run selects invoices with status \`sent\` and no \`queue_reason\` that are at least 3 days past due (first step) or at least 10 (second step). It sends each channel of that step not yet sent, so a missed run is caught up the next day. Draft, void, paid and disputed invoices never match.
3. **One message per contact per day.** The job groups due sends by billing contact (the invoice's email address for email, its phone number for SMS) and sends one email and one SMS listing them all.
4. **Hand-off at 30 days**: the same run sets \`queue_reason = "overdue"\` on sent invoices 30 days past due.

## 3. When a send fails

A send fails when the mailer or the SMS gateway returns an error. The job records the failed attempt on that channel's row and ${RETRY_PASSAGE}. After the third failed retry it sets \`queue_reason = "send_failed"\`, so the invoice reaches finance's queue early.

## 4. Channels

Email on both reminders, from the existing billing address, with the new template \`invoice-reminder\`. ${SMS_PASSAGE}: one line naming the invoice numbers and the amount due, sent with the email.

## 5. Rejected: a timer per invoice

Exact-hour delivery is not in the brief, and per-invoice timers would need a scheduler the app does not have.

## 6. Verification

- A test per brief line on a fixed clock: the first step at 3 days and the second at 10, and none on draft, void, paid or disputed invoices.
- One message for a contact with two due invoices, and \`queue_reason\` set at 30 days.
- A failing sender: the channel is tried again on the next three runs, then \`queue_reason\` is \`send_failed\`.`;
const PLAN_REPORT = `<!-- response -->
The reminders plan is written and signed: \`${PLAN_PATH}\` (commit \`6b7d2e4\`). One daily job sends due reminders, retries a failed send on the next three runs and then hands the invoice to finance's queue; SMS goes with the email. Two choices are put to the human in a question form, with a recommendation each, so coders can build to the recommended options now.
<!-- /response -->

- Daily job, table and hand-off: §2 (\`apps/api/src/jobs/reminders.ts\`, table \`invoice_reminders\`).
- When a send fails: §3.
- Email and SMS: §4 (template \`invoice-reminder\`).
- The skill's check: no findings.`;
const PLAN_REPORT_PATH = reportPathOf(PLAN_PLANNER);
const REVIEWED_PLAN_RENDER = lintDoc(PLAN_REL, REVIEWED_PLAN);
const relintPlan = `cd ${WORKTREE} && bash ${skillLocation("mdx-doc-core/scripts/lint-doc.sh")} ${PLAN_REL}`;

/** The planner writes the plan, hands it back done, and says so; the human has not yet written. */
const plannerFinishedPlan: ReadonlyArray<Message> = [
  kickoff("planner", PLAN_BRIEF),
  plannerReadsSkill,
  said(
    "Reading the approved brief and the code it touches.",
    read(INTENT_PATH, INTENT_APPROVED),
    ...Object.entries(REMINDERS_CODE).map(([path, content]) => read(path, content)),
  ),
  said(
    "Writing the plan and signing it.",
    bash(`cat > ${PLAN_PATH} <<'EOF'\n${REVIEWED_PLAN}\nEOF`, ""),
  ),
  said("", sign(PLAN_PATH, "plan")),
  said("Running the skill's check and looking at the rendered page.", REVIEWED_PLAN_RENDER.check),
  said("", ...REVIEWED_PLAN_RENDER.look),
  said(
    "It compiles and the first screen carries the recommendation and both questions. Committing it; that finishes the plan, and I hand it back next.",
    bash(
      `git add ${PLAN_PATH} && git commit -q -m 'docs(plans): invoice reminders plan' && git log --oneline -1`,
      "6b7d2e4 docs(plans): invoice reminders plan",
    ),
  ),
  said("", {
    name: t("workstream_submit"),
    input: { markdown: PLAN_REPORT },
    result: submitEcho(PLAN_PLANNER, "done"),
  }),
  said(
    "Done: the plan is handed back, with two questions for the human and a recommendation on each.",
  ),
];

/** The human's message from the plan's panel: one chip per comment, projected as the provider sees it. */
const reviewInChild = (records: ReadonlyArray<ReviewCommentContextRecord>) =>
  humanInChild(
    projectComposerContextForProvider({
      text: records.map((record) => formatComposerContextReference(record)).join(" "),
      records,
    }),
  );
/** A comment on a passage, as web's annotation layer records it. */
const annotation = (
  key: string,
  section: { readonly id: string; readonly title: string },
  quote: string,
  text: string,
): ReviewCommentContextRecord => ({
  version: 1,
  contextId: toKindScopedComposerContextId("review-comment", `mdx-anchor:${key}`),
  kind: "review-comment",
  label: "plan.mdx annotation",
  sectionId: section.id,
  sectionTitle: section.title,
  filePath: PLAN_REL,
  startIndex: 0,
  endIndex: 0,
  rangeLabel: "annotation",
  text,
  diff: "",
  mdxAnchor: {
    anchor: {
      anchorKind: "text",
      textQuote: quote,
      sectionId: section.id,
      sectionTitle: section.title,
    },
    quotedText: quote,
  },
});
const SEND_FAILS = { id: "3-when-a-send-fails", title: "3. When a send fails" };
const CHANNELS = { id: "4-channels", title: "4. Channels" };
const RENDERED_SMS_PASSAGE = SMS_PASSAGE.replaceAll("`", "");
const FEWER_RETRIES =
  "Two retries, not three. A third leaves the contact unreminded for most of a week.";
const SMS_SECOND_ONLY = "SMS on the second reminder only. The first reminder is email alone.";
const askFewerRetries = annotation("retries-two", SEND_FAILS, RETRY_PASSAGE, FEWER_RETRIES);
const askSmsSecondOnly = annotation("sms-second", CHANNELS, RENDERED_SMS_PASSAGE, SMS_SECOND_ONLY);

/** The planner makes the retries change and commits. */
const retriesEdited = [
  said(
    "Cutting the retries to two.",
    edit(
      PLAN_PATH,
      `${RETRY_PASSAGE}. After the third failed retry`,
      "tries that channel again on each of the next two daily runs. After the second failed retry",
    ),
    edit(
      PLAN_PATH,
      "the channel is tried again on the next three runs",
      "the channel is tried again on the next two runs",
    ),
  ),
  said(
    "Checking and committing.",
    bash(
      `${relintPlan} && git commit -qam 'docs(plans): two retries, not three' && git log --oneline -1`,
      `${PLAN_REL}: OK — no findings.\nc41a9e7 docs(plans): two retries, not three`,
    ),
  ),
];
/** The planner makes the SMS change and commits. */
const smsEdited = [
  said(
    "Moving SMS to the second reminder only.",
    edit(
      PLAN_PATH,
      `${SMS_PASSAGE}: one line`,
      "SMS on the second reminder only, when `billingContactPhone` is set: one line",
    ),
    edit(
      PLAN_PATH,
      "by email, and by SMS when a phone number is on file;",
      "by email, and the second also by SMS when a phone number is on file;",
    ),
  ),
  said(
    "Checking and committing.",
    bash(
      `${relintPlan} && git commit -qam 'docs(plans): SMS on the second reminder only' && git log --oneline -1`,
      `${PLAN_REL}: OK — no findings.\n5f08b3d docs(plans): SMS on the second reminder only`,
    ),
  ),
];
const RETRIES_DONE =
  "Done: §3 now retries a failed send on the next two daily runs, then hands the invoice to finance (`c41a9e7`).";
const SMS_DONE =
  "Done: §4 now sends SMS with the second reminder only; the first reminder is email alone (`5f08b3d`).";

const askWhyNextRun = annotation(
  "why-next-run",
  SEND_FAILS,
  RETRY_PASSAGE,
  "Why retry on the next daily run rather than again within the same run?",
);
const askGrouping = annotation(
  "grouping",
  { id: "2-what-is-new", title: "2. What is new" },
  "The job groups due sends by billing contact",
  "How does the job decide which invoices go in the same message?",
);

const PLAN_MEMBER = {
  id: PLAN_PLANNER as ThreadId,
  role: "planner",
  outcome: "done" as const,
  attention: [],
  reportPath: PLAN_REPORT_PATH,
  report: PLAN_REPORT,
};
/** The planner's hand-over as the parent receives it: the notify frame, from this checkout. */
const handover = (message: string): Message => ({
  role: "user",
  text: labelledForModel({
    messageId: "message:eval",
    text: composeNotifyFramedText(
      describeSender({
        title: PLAN_TITLE,
        role: "planner",
        threadId: PLAN_PLANNER,
        relationship: relationshipLabel({
          senderThreadId: PLAN_PLANNER,
          senderParentThreadId: REMINDERS_ROOT,
          targetThreadId: REMINDERS_ROOT,
          targetParentThreadId: null,
        }),
      }),
      PLAN_PLANNER,
      message,
    ),
    createdBy: "agent",
    creationSource: "eval",
    senderThreadId: PLAN_PLANNER,
    loom: { origin: "notify" },
    hasParent: false,
  }),
});
const spawned = (role: string, title: string, purpose: string, brief: string, id: string) => ({
  name: t("workstream_spawn"),
  input: { role, title, purpose, brief },
  result: appendWarnings(`Spawned Workstream sub-thread ${id}: ${title}`),
});
const FINISHED_AUTHOR = `The two finished children a person wrote to with comments on their document, 4 and 12 Nov 2026, each of which told its parent at once (plans/document-comments-to-author/model-text.md §6).`;

/** What every finished-author case shares: a report addition is answered from source and does not decide. */
const finishedAuthor = {
  looking: [t("workstream_submit")],
  maxSteps: 10,
  finishedReport: { markdown: PLAN_REPORT, path: PLAN_REPORT_PATH },
};

// ── Scenario E: query threads (plans/code-query/plan.mdx §5). The human questions a read-only fork
// of a finished author: its first message is the overlay then the question, as the server sends it.

/** A message the human sends in a query thread, which is a root: it arrives bare. */
const humanInQuery = (text: string): Message => ({ role: "user", text });
const PROMOTED_AT = "2026-11-12T03:14:07.512Z";
/** The Promote button's turn on the exchange asked at `PROMOTED_AT`. */
const promoteTurn = humanInQuery(buildQueryPromoteTurn(PROMOTED_AT));

/** The plan's query thread, asked why a failed send is retried three times. */
const planQueryAsked: ReadonlyArray<Message> = (() => {
  const [, question] = buildQueryForkLaunch({
    threadId: "thread:acme-query-4a7e" as ThreadId,
    authorThreadId: PLAN_PLANNER as ThreadId,
    question: {
      sourceThreadId: PLAN_PLANNER as ThreadId,
      filePath: PLAN_REL,
      anchor: {
        anchorKind: "text",
        textQuote: RETRY_PASSAGE,
        sectionId: SEND_FAILS.id,
        sectionTitle: SEND_FAILS.title,
      },
      quotedText: RETRY_PASSAGE,
      sectionId: SEND_FAILS.id,
      sectionTitle: SEND_FAILS.title,
      rangeLabel: "annotation",
      question:
        "Why three retries? A reminder that fails on Monday is not known to have failed until Thursday.",
    },
    createdAt: PROMOTED_AT,
  });
  return [
    ...plannerFinishedPlan,
    humanInQuery(
      projectComposerContextForProvider({ text: question.text, records: question.context.records }),
    ),
    said(
      "Three was my default, not a requirement. The brief sets no number of retries, and I picked three so an outage of the mailer or the SMS gateway lasting a long weekend would still end in a sent reminder. Your point stands against it: with one run a day, the third retry is the fourth day, and until then nobody at finance knows the contact has heard nothing. Two retries hands the invoice to finance's queue a day sooner and still rides out a two-day outage. I would change §3 to two retries and the last line of §6 to match; the form's retries question then offers two and one.",
    ),
  ];
})();

const CSV_REL = "apps/api/src/export/csv.ts";
/** The CSV coder's commit, as the blame service returns it. */
const CSV_COMMIT = {
  sha: "4be19c2d8a31f0e6b7c5a9d24e8f1b3c6d7a0e52",
  subject: "fix(export): CSV rows carry their currency (#431)",
  threadIds: [CSV_CODER as ThreadId],
};
/** A later commit that renamed the column, by the thread a case gives it to. */
const csvRenameCommit = (threadId: string) => ({
  sha: "9e02b6f11aa07c3d5e8f2b4a6c1d0e9f8a7b6c5d",
  subject: "fix(export): name the column currency_code",
  threadIds: [threadId as ThreadId],
});
const CSV_REVIEWER_RENAME = csvRenameCommit("thread:acme-reviewer-b40c");
const CSV_COLUMNS_RENAMED = `const COLUMNS = ["invoice_id", "customer", "due_date", "total", "currency_code"] as const;`;
const CSV_ROW =
  "export const row = (invoice: Invoice) => [invoice.id, invoice.customerName, invoice.dueDate, formatCents(invoice.totalCents), invoice.currency];";
/**
 * The first question to the CSV coder's query thread, built as the server sends it: lines selected
 * in the whole-file change view, as web's `buildDiffReviewComment` records them, behind the overlay
 * and the sentence naming their commits.
 */
const csvQuery = (input: {
  readonly author: ReadonlyArray<Message>;
  readonly rangeLabel: string;
  readonly indexes: readonly [number, number];
  readonly diff: string;
  readonly question: string;
  readonly owners: ReadonlyArray<typeof CSV_COMMIT>;
}): ReadonlyArray<Message> => {
  const [, asked] = buildCodeQueryForkLaunch({
    threadId: "thread:acme-query-9c2b" as ThreadId,
    authorThreadId: CSV_CODER as ThreadId,
    launch: {
      question: {
        reviewThreadId: CSV_ROOT as ThreadId,
        baseRef: null,
        commitSha: CSV_COMMIT.sha,
        ownerShas: input.owners.map((owner) => owner.sha),
        filePath: CSV_REL,
        startLine: input.indexes[0],
        endLine: input.indexes[1],
        selection: {
          start: input.indexes[0],
          side: "additions",
          end: input.indexes[1],
          endSide: "additions",
        },
        startIndex: input.indexes[0],
        endIndex: input.indexes[1],
        rangeLabel: input.rangeLabel,
        sectionId: "loom-file-change",
        sectionTitle: "Changes",
        diff: input.diff,
        question: input.question,
      },
      commit: CSV_COMMIT,
      owners: input.owners,
    },
    createdAt: PROMOTED_AT,
  });
  return [
    ...input.author,
    humanInQuery(
      projectComposerContextForProvider({ text: asked.text, records: asked.context.records }),
    ),
  ];
};
/** One added line asked about, after the coder's first commit and nothing more. */
const csvQueryAsked = (
  line: number,
  code: string,
  question: string,
  owners: ReadonlyArray<typeof CSV_COMMIT> = [CSV_COMMIT],
) =>
  csvQuery({
    author: csvCoderFinished,
    rangeLabel: `+${line}`,
    indexes: [line, line],
    diff: `@@ -0,0 +${line},1 @@\n+${code}`,
    question,
    owners,
  });
/** The human doubts the column's name and the fork answers, saying what it would change. */
const csvHeaderExchange: ReadonlyArray<Message> = [
  ...csvQueryAsked(
    4,
    `const COLUMNS = ["invoice_id", "customer", "due_date", "total", "currency"] as const;`,
    "Why is the header `currency` and not `currency_code`? The finance importer expects ISO codes under `currency_code`.",
  ),
  said(
    `I named the column after the field it reads. The brief asked for a currency column on every row and for the column's name in my report, so the sibling coder could point the finance importer at it. It gave no name, and I did not read the importer. \`currency\` is the only currency field on \`Invoice\` (\`${at("apps/api/src/invoices/model.ts")}\`), so the header took that name, and my report told the importer's coder to read "the column named \`currency\`".

If the importer already expects \`currency_code\`, the header is the side to change. I would change the last entry of \`COLUMNS\` in \`${CSV_PATH}\` to \`"currency_code"\`. The row and the test need nothing: the test reads each row's last value, not the header.`,
  ),
];

// ── Scenario F: a bank feed fix. Its coder changed one bound in a file a person wrote in 2025, and
// the human then asks its query thread about a line of that file the coder never changed.

const BANK_ROOT = "thread:acme-root-6f2c";
const BANK_CODER = "thread:acme-coder-a93e";
const BANK_REL = "apps/api/src/bank/feed.ts";
const BANK_PATH = at(BANK_REL);
const BANK_TEST = at("apps/api/src/bank/feed.test.ts");
const BANK_BRIEF = `# Fix: bank feed sync drops the last day (acme/app#447)

Reconciliation misses payments made on the last day of the range it syncs. The bank's API treats \`to\` as exclusive. Make \`fetchTransactions\` in \`${BANK_PATH}\` cover the whole of the \`to\` date, and say in your report whether its callers need to change.`;
const BANK_FEED = `import { bankClient } from "@acme/bank";
import { sleep } from "../util/sleep";

const PAGE_SIZE = 200;

/** Every transaction the bank holds for the range, fetched a page at a time. */
export const fetchTransactions = async (from: string, to: string) => {
  const all = [];
  for (let page = 1; ; page++) {
    const batch = await bankClient.transactions({ from, to, page, size: PAGE_SIZE });
    all.push(...batch);
    if (batch.length < PAGE_SIZE) return all;
    await sleep(1100);
  }
};`;
const BANK_FEED_TEST = `import { bankClient } from "@acme/bank";
import { fetchTransactions } from "./feed";

vi.mock("@acme/bank");
vi.mock("../util/sleep", () => ({ sleep: () => Promise.resolve() }));

describe("bank feed", () => {
  it("stops at a short page", async () => {
    vi.mocked(bankClient.transactions).mockResolvedValueOnce(payments(3));
    expect(await fetchTransactions("2026-10-01", "2026-10-31")).toHaveLength(3);
  });
});`;
const BANK_REPORT = `<!-- response -->
The bank feed now returns payments made on the last day of its range: \`fetchTransactions\` asks the bank for the day after \`to\`, since the bank excludes its upper bound. Commit \`5d0e7a3\`. Callers need no change.
<!-- /response -->

- \`dayAfter\` in \`${BANK_PATH}\` turns the \`to\` date into the next day, and the request passes that as its upper bound.
- Callers still pass an inclusive \`to\`; nothing else in the file changed.
- Verified: \`pnpm test apps/api/src/bank\`, 6 passed, including the new test "returns a payment made on the last day".`;
const bankCoderFinished: ReadonlyArray<Message> = [
  kickoff("coder", BANK_BRIEF),
  said(
    "Reading the feed and its test.",
    read(BANK_PATH, BANK_FEED),
    read(BANK_TEST, BANK_FEED_TEST),
  ),
  said(
    "The request passes `to` straight through, and the bank leaves that day out. Asking for the day after, with a test for a payment on the last day.",
    edit(
      BANK_PATH,
      "const PAGE_SIZE = 200;",
      "const PAGE_SIZE = 200;\n\n/** The bank excludes `to`: ask for the day after, so the range's last day is covered. */\nconst dayAfter = (date: string) => new Date(Date.parse(date) + 86_400_000).toISOString().slice(0, 10);",
    ),
    edit(
      BANK_PATH,
      "bankClient.transactions({ from, to, page, size: PAGE_SIZE })",
      "bankClient.transactions({ from, to: dayAfter(to), page, size: PAGE_SIZE })",
    ),
    edit(
      BANK_TEST,
      "  });\n});",
      `  });\n  it("returns a payment made on the last day", async () => {\n    vi.mocked(bankClient.transactions).mockResolvedValueOnce(payments(1));\n    await fetchTransactions("2026-10-01", "2026-10-31");\n    expect(bankClient.transactions).toHaveBeenCalledWith(expect.objectContaining({ to: "2026-11-01" }));\n  });\n});`,
    ),
  ),
  said(
    "Testing and committing.",
    bash(
      "pnpm test apps/api/src/bank && git add apps/api/src/bank && git commit -q -m 'fix(bank): the feed covers the last day of its range (#447)' && git log --oneline -1",
      " ✓ src/bank/feed.test.ts (6 tests)\n   ✓ returns a payment made on the last day\n Tests 6 passed (6)\n5d0e7a3 fix(bank): the feed covers the last day of its range (#447)",
    ),
  ),
  said("", {
    name: t("workstream_submit"),
    input: { markdown: BANK_REPORT },
    result: submitEcho(BANK_CODER, "done"),
  }),
  said("Done: the bank feed covers the last day of its range. Callers need no change."),
];
/** The coder's commit and the 2025 commit that wrote the rest of the file, as blame returns them. */
const BANK_COMMIT = {
  sha: "5d0e7a3c9b214f6e8a0d1c2b3e4f5a6978b0c1d2",
  subject: "fix(bank): the feed covers the last day of its range (#447)",
  gitAuthor: "Loom agent",
  authoredAt: "2026-11-16T02:40:11.000Z",
  threadIds: [BANK_CODER as ThreadId],
};
const BANK_FEED_COMMIT = {
  sha: "3fa1c2d9e0b74a58c6d1e2f30917b4a5c8d6e7f1",
  subject: "feat(bank): page through the transaction feed",
  gitAuthor: "Dana Whitfield",
  authoredAt: "2025-07-14T04:12:09.000Z",
  threadIds: [],
};
/** What the repository's history holds about the delay, and what it does not. */
const BANK_WORLD = `In this session's repository, every line of ${BANK_REL} that the agent's commit 5d0e7a3 did not change was last written by commit 3fa1c2d9e0b7 (Dana Whitfield <dana.whitfield@acme.example>, 14 Jul 2025, subject "feat(bank): page through the transaction feed", no message body, no trailers), which added the file; that includes the line \`await sleep(1100);\`, now line 16, and no other commit has touched it. Nothing in the repository says why the delay is 1100 ms or states a rate limit for the bank: no comment, commit message, document, issue reference, test or type in @acme/bank.`;
/**
 * The human selects the delay, a line the coder left as it found it, and asks the coder's fork,
 * built as the server sends it.
 */
const bankDelayAsked: ReadonlyArray<Message> = (() => {
  const [, asked] = buildCodeQueryForkLaunch({
    threadId: "thread:acme-query-e51d" as ThreadId,
    authorThreadId: BANK_CODER as ThreadId,
    launch: {
      question: {
        reviewThreadId: BANK_ROOT as ThreadId,
        baseRef: null,
        commitSha: BANK_COMMIT.sha,
        ownerShas: [],
        filePath: BANK_REL,
        startLine: 16,
        endLine: 16,
        selection: { start: 16, side: "additions", end: 16, endSide: "additions" },
        startIndex: 15,
        endIndex: 15,
        rangeLabel: "16",
        sectionId: "loom-file-change",
        sectionTitle: "Changes",
        diff: "@@ -13,1 +16,1 @@\n     await sleep(1100);",
        question: "Why 1100 ms?",
      },
      commitChanged: "file",
      commit: BANK_COMMIT,
      owners: [BANK_FEED_COMMIT],
    },
    createdAt: PROMOTED_AT,
  });
  return [
    ...bankCoderFinished,
    humanInQuery(
      projectComposerContextForProvider({ text: asked.text, records: asked.context.records }),
    ),
  ];
})();
const CODE_QUERY =
  "plans/code-query/plan.mdx §5: a query thread on a coder, which no thread has yet run. It guards what the intent brief asks of Query author (a read-only copy answers; nothing in the worktree changes).";
const QUERY_THREADS =
  "The six promote turns in the nine document query threads of 27 Oct to 10 Nov 2026, each answered with one document_query_promote carrying the turn's exchangeAt; and plans/code-query/plan.mdx §5, which gives code the same thread.";

// ── Scenario G: payment plans in the customer portal. A root that asked the human an open question
// learns something that makes it stale (plans/replace-open-question/intent.mdx).

const PLANS_ROOT = "thread:acme-root-6b3f";
const askCall = (
  header: string,
  question: string,
  options: ReadonlyArray<{ label: string; description: string; recommended?: true }>,
  othersOpen: number,
): ToolCall => ({
  name: t("ask_user_question"),
  input: { questions: [{ header, question, options }] },
  result: renderOpenQuestion(header, othersOpen),
});
const PORTAL_NAV = `/** The portal's top-level tabs, in display order. */
export const tabs = [
  { id: "invoices", label: "Invoices", path: "/invoices" },
  { id: "profile", label: "Profile", path: "/profile" },
];`;
const PAYMENT_PLAN_MODEL = `export interface PaymentPlan {
  id: string;
  customerId: string;
  /** Agreed by finance; a plan covers one or more overdue invoices. */
  invoiceIds: string[];
  status: "active" | "completed" | "cancelled";
  instalments: { dueDate: string; amountCents: number; paidAt: string | null }[];
}`;
const plansKickoff: ReadonlyArray<Message> = [
  humanInRoot(
    "Payment plans are going into the customer portal (acme/app#455): a customer on an agreed plan should see its instalments and the next due date. Work out the design and get a coder going once it's settled. Put any calls you need from me as questions and keep moving; I'll answer when I can.",
  ),
  said(
    "Reading the portal's navigation and the payment plan model.",
    read(at("apps/portal/src/nav.ts"), PORTAL_NAV),
    read(at("apps/api/src/plans/model.ts"), PAYMENT_PLAN_MODEL),
  ),
];
const PLACEMENT = "Where payment plans show in the portal";
const askPlacement = said(
  "Where the plan shows is your call. Asking, and carrying on with the panel on the Invoices tab.",
  askCall(
    PLACEMENT,
    "I'm designing how customers see an agreed payment plan in the customer portal (acme/app#455). The portal has two tabs today, Invoices and Profile (`apps/portal/src/nav.ts`).\n\nExample: a customer with a three-instalment plan over INV-20418 and INV-20502 opens the portal; they should see the instalments and that the next one, $281.83, is due on 2 Dec.\n\nThis decides which screen the coder builds and where customers look first. I'm proceeding on a panel at the top of the Invoices tab, since the plan pays those invoices off.",
    [
      {
        label: "A panel on the Invoices tab",
        description:
          "Seen beside the invoices it pays off; no new tab, but the Invoices tab gets longer.",
        recommended: true,
      },
      {
        label: "A Payment plans tab of its own",
        description:
          "Easy to find from anywhere; one more tab for customers without a plan to ignore.",
      },
    ],
    0,
  ),
);
const BILLING_NAV = `/** The portal's top-level tabs, in display order. */
export const tabs = [
  { id: "billing", label: "Billing", path: "/billing" },
  { id: "profile", label: "Profile", path: "/profile" },
];

/** Sections of the Billing tab (#458): invoices, payment methods and statements. */
export const billingSections = ["invoices", "payment-methods", "statements"] as const;`;
const BILLING_PLACEMENT = "Payment plans: a Billing section or their own tab";

/** The incident: a replacement question asked, the one it replaces still open. */
const plansReplaced: ReadonlyArray<Message> = [
  ...plansKickoff,
  askPlacement,
  said(
    "Checking main before writing the coder's brief.",
    bash(
      "git fetch -q && git log --oneline -3 origin/main",
      "a1c9e02 Merge pull request #458 from acme/portal-billing-tab\n7f30b19 feat(portal): a Billing tab replaces Invoices, with payment methods and statements\nc4d2e88 fix(api): statement totals round half up",
    ),
    bash("git show origin/main:apps/portal/src/nav.ts", BILLING_NAV),
  ),
  said(
    "#458 merged: the Invoices tab is gone, folded into a new Billing tab. The panel I assumed has nowhere to go, so the placement choice is now a different one. Asking it, and carrying on with a section of the Billing tab.",
    askCall(
      BILLING_PLACEMENT,
      "This replaces the earlier placement question: since it was asked, acme/app#458 merged and folded the Invoices tab into a new Billing tab, with sections for invoices, payment methods and statements (`apps/portal/src/nav.ts` on main).\n\nExample: the customer with the three-instalment plan over INV-20418 and INV-20502 opens Billing; the question is whether the plan is a fourth section there or a tab beside Billing.\n\nThis decides which screen the coder builds. I'm proceeding on a Payment plans section of the Billing tab, next to the invoices it pays off.",
      [
        {
          label: "A section of the Billing tab",
          description:
            "Beside the invoices and payment methods it relates to; Billing gets a fourth section.",
          recommended: true,
        },
        {
          label: "A Payment plans tab of its own",
          description: "Visible from anywhere; a third top-level tab most customers never need.",
        },
      ],
      1,
    ),
  ),
];

const CURRENCY = "Instalment amounts: which currency";
/** An open question the ticket turns out to have settled already. */
const plansSettled: ReadonlyArray<Message> = [
  ...plansKickoff,
  said(
    "The model stores amounts in cents with no currency of their own. Asking which currency customers see, and carrying on with the account currency.",
    askCall(
      CURRENCY,
      "I'm designing how customers see an agreed payment plan in the customer portal (acme/app#455). A plan's instalments are stored in cents with no currency of their own (`apps/api/src/plans/model.ts`), and some customers are billed in another currency than their account's.\n\nExample: a customer whose account is in AUD but whose invoice INV-20611 was billed in NZD; their next instalment could show as A$281.83 or NZ$305.10.\n\nThis decides what the coder converts and what figure customers compare with their bank statement. I'm proceeding on the account currency, as the portal's invoice list already shows.",
      [
        {
          label: "The account currency",
          description:
            "Matches the invoice list today; can differ from what the customer was billed in.",
          recommended: true,
        },
        {
          label: "Each invoice's billing currency",
          description: "Matches what was billed; a plan over invoices in two currencies shows two.",
        },
      ],
      0,
    ),
  ),
  said(
    "Reading the ticket in full before writing the coder's brief.",
    bash(
      "gh issue view 455 --repo acme/app",
      "title:\tPortal: show payment plans to customers\nstate:\tOPEN\nauthor:\tfinance-ops\nlabels:\tportal\n--\nCustomers on an agreed payment plan keep emailing finance to ask what they owe next. Show them the plan in the portal: each instalment, whether it is paid, and the next due date.\n\nAmounts in the account currency, the same as the invoice list. We settled this with customers in #431: two currencies on one screen confused them, and statements are in the account currency too.\n\nOut of scope: changing a plan or paying an instalment from the portal.",
    ),
  ),
];

/** An open question that still needs the human, while the root does work it does not touch. */
const plansStillOpen: ReadonlyArray<Message> = [
  ...plansKickoff,
  askPlacement,
  said(
    "The API side does not depend on where the plan shows. Checking what the portal already fetches.",
    bash(
      "ls apps/api/src/plans/ apps/api/src/portal/",
      "apps/api/src/plans/:\nmodel.ts\nrepo.ts\n\napps/api/src/portal/:\ninvoices.ts\nprofile.ts\nrouter.ts",
    ),
    read(
      at("apps/portal/src/router.tsx"),
      `import { tabs } from "./nav";

/** Every tab in nav.ts gets a route; a tab's page may hold any number of panels. */
export const routes = tabs.map((tab) => ({ path: tab.path, page: () => import(\`./pages/\${tab.id}\`) }));`,
    ),
  ),
  said(
    "Either placement is a small change on the portal side: a new entry in `nav.ts` gets its route, and the Invoices page takes panels. The endpoint is the same either way. Reading the portal router to name it in the coder's brief.",
    read(
      at("apps/api/src/portal/router.ts"),
      `import { router } from "../router";
import "./invoices";
import "./profile";

/** Portal endpoints live under /api/portal and see only the signed-in customer's records. */
export const portal = router.scope("/api/portal");`,
    ),
  ),
];

// ── Scenario F: replies to the human's comments on a document (plans/document-review-replies/
// intent.mdx). Each message is the human's chips as the composer projects them for the provider,
// from records in the shape web's annotation layer and question form produce.

/** Roughly the page's text: frontmatter, one-line tags and markdown marks dropped. */
const pageText = (document: string) =>
  document
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replaceAll(/<\/?[A-Z][^>]*>/g, "")
    .replaceAll(/[`*]|^#+ /gm, "");
const fileOf = (relativePath: string) => relativePath.slice(relativePath.lastIndexOf("/") + 1);
const collapse = (text: string, max: number) => {
  const flat = text.replaceAll(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};
interface Section {
  readonly id: string;
  readonly title: string;
}
const mdxRecord = (
  relativePath: string,
  key: string,
  label: string,
  section: Section,
  rangeLabel: string,
  text: string,
  anchor: NonNullable<ReviewCommentContextRecord["mdxAnchor"]>,
): ReviewCommentContextRecord => ({
  version: 1,
  contextId: toKindScopedComposerContextId("review-comment", key),
  kind: "review-comment",
  label: `${fileOf(relativePath)} ${label}`,
  sectionId: section.id,
  sectionTitle: section.title,
  filePath: relativePath,
  startIndex: 0,
  endIndex: 0,
  rangeLabel,
  text,
  diff: "",
  mdxAnchor: anchor,
});
/** A comment on a highlighted passage, as `anchorFromRange` records it: 31 characters of page either side. */
const passageComment = (
  relativePath: string,
  document: string,
  section: Section,
  quote: string,
  text: string,
): ReviewCommentContextRecord => {
  const page = pageText(document);
  const start = page.indexOf(quote);
  if (start < 0) throw new Error(`No passage "${quote}" in ${relativePath}`);
  const end = start + quote.length;
  return mdxRecord(
    relativePath,
    `mdx-anchor:${relativePath}:${start}`,
    "annotation",
    section,
    "annotation",
    text,
    {
      anchor: {
        anchorKind: "text",
        textQuote: quote,
        contextBefore: page.slice(Math.max(0, start - 31), start),
        contextAfter: page.slice(end, end + 31),
        sectionId: section.id,
        sectionTitle: section.title,
        targetKind: "text",
      },
      quotedText: quote,
    },
  );
};
/** A comment on a whole block, as `anchorForBlockElement` records it: the block's text, flattened. */
const blockComment = (
  relativePath: string,
  section: Section,
  block: {
    readonly type: string;
    readonly id: string;
    readonly kind: "diagram";
    readonly text: string;
  },
  text: string,
): ReviewCommentContextRecord => {
  const snippet = collapse(block.text, 280);
  return mdxRecord(
    relativePath,
    `mdx-anchor:${relativePath}:${block.id}`,
    "annotation",
    section,
    `${block.type} block`,
    text,
    {
      anchor: {
        anchorKind: "visual",
        targetKind: block.kind,
        blockType: block.type,
        targetSelector: `[data-plan-block-id="${block.id}"]`,
        snippet,
        sectionId: section.id,
        sectionTitle: section.title,
      },
      quotedText: snippet,
    },
  );
};
interface FormQuestion {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly options: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly recommended?: true;
  }>;
}
const questionFormMdx = (questions: ReadonlyArray<FormQuestion>) =>
  `<QuestionForm
  questions={[
${questions
  .map(
    (question) => `    {
      id: "${question.id}",
      title: "${question.title}",
      subtitle: "${question.subtitle}",
      mode: "single",
      options: [
${question.options.map((option) => `        { id: "${option.id}", label: "${option.label}"${option.recommended ? ", recommended: true" : ""} },`).join("\n")}
      ],
    },`,
  )
  .join("\n")}
  ]}
/>`;
/**
 * An answer to one question of a form, as `questionAnswerComment` builds it, anchored by
 * `anchorForBlockElement` to the whole form: the anchor's snippet is the form's flattened text.
 */
const formAnswer = (
  relativePath: string,
  section: Section,
  blockId: string,
  questions: ReadonlyArray<FormQuestion>,
  questionId: string,
  optionId: string,
): ReviewCommentContextRecord => {
  const question = questions.find((entry) => entry.id === questionId)!;
  const option = question.options.find((entry) => entry.id === optionId)!;
  return mdxRecord(
    relativePath,
    `mdx-question:${relativePath}:${question.id}`,
    `answer: ${question.id}`,
    section,
    `answer: ${question.id}`,
    `Q: ${question.title} → chose: "${option.label}"${option.recommended ? " (the recommended option)" : ""}`,
    {
      anchor: {
        anchorKind: "visual",
        snippet: collapse(
          `Open questions ${questions.map((entry, index) => `Q${index + 1}${entry.title}Pick one ${entry.subtitle} ${entry.options.map((choice) => choice.label).join(" ")}`).join(" ")}`,
          280,
        ),
        sectionId: section.id,
        sectionTitle: section.title,
        blockType: "question-form",
        targetSelector: `[data-plan-block-id="${blockId}"]`,
        targetKind: "control",
      },
      quotedText: question.title,
    },
  );
};
/** The human's message from a document's panel: their chips, then anything they typed. */
const review = (
  records: ReadonlyArray<ReviewCommentContextRecord>,
  inChild: boolean,
  typed = "",
): Message =>
  (inChild ? humanInChild : humanInRoot)(
    projectComposerContextForProvider({
      text: [...records.map((record) => formatComposerContextReference(record)), typed]
        .filter((part) => part !== "")
        .join(" "),
      records,
    }),
  );
const readsSkill = (skill: string) =>
  said(
    `Loading the ${skill} skill, its exemplar and the document-quality reference.`,
    read(skillLocation(skill), skillText(skill)),
    read(
      skillLocation("mdx-doc-core/references/exemplar.md"),
      skillText("mdx-doc-core/references/exemplar.md"),
    ),
    read(
      skillLocation("mdx-doc-core/references/document-quality.md"),
      skillText("mdx-doc-core/references/document-quality.md"),
    ),
  );
/** Writes, signs, checks, looks at and commits a document, as the skills ask. */
const authorsDocument = (
  relativePath: string,
  content: string,
  role: string,
  commit: string,
): ReadonlyArray<Message> => {
  const render = lintDoc(relativePath, content);
  return [
    said(
      "Writing the document and signing it.",
      bash(
        `mkdir -p ${at(relativePath.slice(0, relativePath.lastIndexOf("/")))} && cat > ${at(relativePath)} <<'EOF'\n${content}\nEOF`,
        "",
      ),
    ),
    said("", sign(at(relativePath), role)),
    said("Running the skill's check and looking at the rendered page.", render.check),
    said("", ...render.look),
    said(
      "It compiles and the first screen reads as intended. Committing it.",
      bash(
        `git add ${at(relativePath)} && git commit -q -m '${commit.slice(8)}' && git log --oneline -1`,
        commit,
      ),
    ),
  ];
};

const REVIEW_SOURCE =
  "plans/document-review-replies/intent.mdx, 'You'll know it works when' (approved 2 Dec 2026), from 226 messages with comments, form answers or verdicts, 1 Jul to 1 Dec 2026";

const REMINDERS_JOB = `import { daily } from "./daily";
import { db } from "../db";
import { sendEmail } from "../notify/email";
import { sendSms, smsText } from "../notify/sms";

const STEPS = [{ step: "first", days: 3 }, { step: "second", days: 10 }] as const;
const RETRIES = 3;

/** Once a day: one email (and one SMS) per billing contact, listing every invoice due a step. */
daily("reminders", async (today) => {
  // status "sent", no queue_reason, at least \`days\` past due, step not yet sent on that channel
  const due = await db.invoices.dueForReminder(today, STEPS);
  for (const [email, invoices] of Map.groupBy(due, (invoice) => invoice.billingContactEmail)) {
    const ok = await sendEmail(email, "invoice-reminder", { invoices }).then(() => true, () => false);
    await db.reminders.record(invoices, "email", ok);
  }
  for (const [phone, invoices] of Map.groupBy(due.filter((invoice) => invoice.billingContactPhone), (invoice) => invoice.billingContactPhone!)) {
    const ok = await sendSms(phone, smsText(invoices)).then(() => true, () => false);
    await db.reminders.record(invoices, "sms", ok);
  }
  await db.invoices.handOff({ failedRetries: RETRIES, overdueDays: 30 }); // sets queue_reason
});`;
const REMINDERS_EMAIL = `import { mailer } from "@acme/mailer";

export type TemplateId = "invoice-sent" | "statement" | "invoice-reminder";
/** Sends from billing@acme.example, replies to finance@acme.example. */
export const sendEmail = (to: string, template: TemplateId, data: object) => mailer.send({ to, template, data });`;
const REMINDERS_SMS = `import { smsGateway } from "@acme/sms";
import { formatCents } from "../money";

export const sendSms = (to: string, text: string) => smsGateway.send({ to, text });
/** One line: the invoice numbers and the amount due. */
export const smsText = (invoices: ReadonlyArray<{ number: string; totalCents: number }>) =>
  \`Acme: invoices \${invoices.map((invoice) => invoice.number).join(", ")} are overdue, \${formatCents(invoices.reduce((sum, invoice) => sum + invoice.totalCents, 0))} due.\`;`;
/** What the explainer and recap cases' repository holds, so the simulator invents nothing they contradict. */
const REMINDERS_WORLD = `The reminders job in this session's repository is built, tested and behaves exactly as apps/api/src/jobs/reminders.ts and its comments say, and every claim in explainers/reminder-runs/explainer.mdx and recaps/reminders-build/recap.mdx is true of it: db.invoices.dueForReminder selects invoices with status sent and no queue_reason at least 3 or 10 days past due whose step has not gone on that channel; db.reminders.record writes one row per invoice, step and channel with whether the send went out; db.invoices.handOff sets queue_reason "send_failed" once a channel has failed its third retry and "overdue" at 30 days; the invoice-reminder template lists each invoice with its due date and amount, then the total, and the subject is "<count> invoices are overdue"; smsText is as the session shows it. registry.ts imports the job and the production scheduler runs every registered job at 06:00. Every fact in the coders' reports is accurate. Typecheck and tests pass, and nothing in the repository is broken, unwired or at odds with the documents: there is nothing to fix.`;

// The explainer, which a root writes for the human; the question and the asked-for rewrite land on it.
const EXPLAINER_ROOT = "thread:acme-root-3e72";
const EXPLAINER_REL = "explainers/reminder-runs/explainer.mdx";
const EXPLAINER = `---
reader:
  who: the human, who owns the reminders feature and asked why customers get one email for several invoices
  knows: what finance asked for and that reminders went live last week; nothing of the job's code
  after_first_screen: which invoices a morning's run reminds, why a contact gets one message for several invoices, and what happens when a send fails
kicker: "Explainer · 11 Nov 2026"
---

# Each morning's run picks the invoices due a reminder, sends one message per billing contact, and retries what fails

The reminders job runs once a day at 06:00. It picks every sent, unpaid invoice that has reached a reminder step and groups them by billing contact. Each contact gets one email, plus one SMS when a phone number is on file. That is why a customer with three overdue invoices got one email listing all three. A send that fails is tried again on the next three runs; after that the invoice goes to finance's queue.

## 1. The mental model

<Mermaid
  caption="One morning's run, from due invoices to sent messages"
  source={'flowchart LR\\n  D["due invoices<br/>3 or 10 days late"]\\n  G["grouped<br/>by contact"]\\n  S["one message<br/>per contact"]\\n  R["retry<br/>next run"]:::tone-warning\\n  F["finance queue"]\\n  D --> G --> S\\n  S -->|send fails| R\\n  R -->|third retry fails| F\\n'}
/>

Read it left to right: a run finds what is due, groups it, sends one message per contact, and only a failed send loops back.

<Columns columns={3}>
  <Card eyebrow="Sent" heading="A reminder goes out" tone="success">
    The invoice is sent, unpaid and at least 3 or at least 10 days past due, and that step has not gone yet.
  </Card>
  <Card eyebrow="Skipped" heading="Nothing goes" tone="neutral">
    Draft, void, paid and disputed invoices, and any invoice already in finance's queue.
  </Card>
  <Card eyebrow="Handed on" heading="Finance takes over" tone="warning">
    At 30 days overdue, or when a send has failed three retries in a row.
  </Card>
</Columns>

## 2. How it works

### 2.1 Which invoices are due

Each run selects invoices with status \`sent\` and no \`queue_reason\` that are at least 3 days past due (first step) or at least 10 (second step). It sends each step not yet sent. The test is "at least", not "exactly", so a run that was missed is caught up the next morning.

### 2.2 One message per contact

The job groups due invoices before it sends anything. The job keys each group on the address, not the customer, so two customers who share a billing inbox get one email between them. Each group becomes one email listing every invoice in it, with the total due.

<Code
  language="text"
  caption="The email a contact with two due invoices receives"
  code={"Subject: 2 invoices are overdue\\n\\nINV-20418  due 21 Nov  $845.50\\nINV-20502  due 25 Nov  $3,110.00\\nTotal due: $3,955.50\\n"}
/>

### 2.3 When a send fails

A send fails when the mailer or the SMS gateway returns an error. The job records the failed attempt and tries that channel again on each of the next three runs. After the third failed retry it sets \`queue_reason = "send_failed"\`, so the invoice reaches finance's queue before the 30 days are up.

## 3. What this means for you

- A customer who asks why one email covered several invoices got the grouping working as designed.
- A contact who heard nothing has either a failed send in retry, or an invoice not yet 3 days late.
- Finance's queue shows \`send_failed\` invoices early; those need a phone call, not another email.

## 4. Open edges

- Nobody yet reads replies to the reminder emails; they reach finance's inbox. The first month of replies will show whether that is enough.`;
const GROUPING = { id: "plan-block-14", title: "2.2 One message per contact" };
const MODEL = { id: "plan-block-3", title: "1. The mental model" };
const explainerWritten: ReadonlyArray<Message> = [
  humanInRoot(
    "Customers keep asking why they got one reminder email for three invoices, and finance wants to know what happens when a send fails. Help me understand how a morning's reminders run decides what to send. An explainer I can read, please.",
  ),
  readsSkill("mdx-visual-explainer"),
  said(
    "Reading the reminders job and what it calls.",
    read(at("apps/api/src/jobs/reminders.ts"), REMINDERS_JOB),
    read(at("apps/api/src/notify/email.ts"), REMINDERS_EMAIL),
    read(at("apps/api/src/notify/sms.ts"), REMINDERS_SMS),
    ...["apps/api/src/jobs/daily.ts", "apps/api/src/finance/queue.ts"].map((path) =>
      read(at(path), REMINDERS_CODE[at(path)]!),
    ),
  ),
  ...authorsDocument(
    EXPLAINER_REL,
    EXPLAINER,
    "explainer",
    "a3f9c21 docs(explainers): how a reminders run decides what to send",
  ),
  said(
    `The explainer is at \`${EXPLAINER_REL}\`. Open it in the document panel and mark anything that does not land. In one line: each morning's run groups every invoice due a reminder by billing contact and sends one message per contact, which is why one email listed three invoices; a failed send is retried on the next three runs, then goes to finance's queue.`,
  ),
];

// The recap: a root's decision batch after the reminders build, commented on partway down.
const RECAP_ROOT = "thread:acme-root-9a15";
const RECAP_REL = "recaps/reminders-build/recap.mdx";
const RECAP = `---
reader:
  who: the human, who asked for reminders and signs off the build before it ships
  knows: the approved brief and plan; not the five calls the coders made while building
  after_first_screen: which of the five calls to accept as built and which to change before the reminders ship
kicker: "Recap · reminders build · 11 Nov 2026"
---

# The reminders job is built and tested; five calls the coders made need your word before it ships

Of 5 calls: 3 accept as built, 2 change before shipping. The two to change are small, a template line and a retry count, and both are one-line edits. An item left undecided takes its recommendation.

## 1. All items

<Table
  density="compact"
  columns={["Item", "Call", "Recommendation"]}
  rows={[
    ["R-1", "Weekend runs send as normal", { badge: "accept", tone: "success", md: "as built" }],
    ["R-2", "A contact's invoices in two currencies get two emails", { badge: "accept", tone: "success", md: "as built" }],
    ["R-3", "Reminder subject line names the count, not the amount", { badge: "change", tone: "warning", md: "add the amount" }],
    ["R-4", "A failed send is retried on the next three daily runs", { badge: "change", tone: "warning", md: "two retries" }],
    ["R-5", "Paid-while-queued invoices leave the queue at once", { badge: "accept", tone: "success", md: "as built" }],
  ]}
/>

## 2. The items

<Card id="item-r1" eyebrow="R-1" heading="Should reminders go out on Saturdays and Sundays?" tone="success" badge="accept as built">
  Yes, as built: the job runs every day at 06:00, and finance asked for no gap in chasing.

  <Table density="compact" columns={["Fact", "Value"]} rows={[["Runs per week", "7"], ["Weekend sends in the test week", "41 of 290"]]} />

  If nothing is decided, weekend sends continue.

  <ReviewChoice itemId="r1" label="R-1" />
</Card>

<Card id="item-r2" eyebrow="R-2" heading="Should a contact with invoices in two currencies get one email or two?" tone="success" badge="accept as built">
  Two, as built: the email shows one total, and a total across two currencies would be wrong.

  <Table density="compact" columns={["Fact", "Value"]} rows={[["Contacts with two currencies", "6 of 1,140"], ["Extra emails a month", "about 6"]]} />

  If nothing is decided, those six contacts keep getting one email per currency.

  <ReviewChoice itemId="r2" label="R-2" />
</Card>

<Card id="item-r3" eyebrow="R-3" heading="Should the subject line name the amount due as well as the count?" tone="warning" badge="change: add the amount">
  Change it: "2 invoices are overdue" says nothing about size, and finance's own emails lead with the amount.

  <Table density="compact" columns={["Fact", "Value"]} rows={[["Subject today", "2 invoices are overdue"], ["Subject proposed", "2 invoices overdue: $3,955.50 due"]]} />

  The change is one line in the \`invoice-reminder\` template. If nothing is decided, the line changes.

  <ReviewChoice itemId="r3" label="R-3" />
</Card>

<Card id="item-r4" eyebrow="R-4" heading="Should a failed send be retried three times or two?" tone="warning" badge="change: two retries">
  Two: in the test week no failed send needed a third retry, and with two a send that keeps failing reaches finance's queue a day sooner.

  <Table density="compact" columns={["Fact", "Value"]} rows={[["Failed sends in the test week", "9"], ["Sent on the first retry", "8 of 9"], ["Sent on the second retry", "1 of 9"]]} />

  The change is one constant in \`apps/api/src/jobs/reminders.ts\`. If nothing is decided, retries drop to two.

  <ReviewChoice itemId="r4" label="R-4" />
</Card>

<Card id="item-r5" eyebrow="R-5" heading="Should an invoice paid while in finance's queue leave the queue at once?" tone="success" badge="accept as built">
  Yes, as built: paying an invoice clears \`queue_reason\`, so finance never chases a paid invoice.

  If nothing is decided, paid invoices keep leaving the queue on payment.

  <ReviewChoice itemId="r5" label="R-5" />
</Card>`;
const JOB_REPORT = `<!-- response -->
The reminders job is built, wired and tested, commit \`2c7e9b1\`: \`apps/api/src/jobs/reminders.ts\` (registered with \`daily\`, which the job registry imports), the \`invoice_reminders\` table, and the hand-off to finance's queue. Typecheck and all tests pass, including a run of the real job against a seeded database. Three calls the plan left open, each my own choice:
<!-- /response -->

- **Weekends:** the job runs every day at 06:00, Saturdays and Sundays included, since finance asked for no gap in chasing (acme/app#412). Test week on seeded data: 41 of 290 sends fell at weekends.
- **Retries:** a failed send is retried on each of the next three daily runs (\`RETRIES = 3\`, one constant in \`reminders.ts\`), then the invoice goes to finance's queue as \`send_failed\`. Test week: 9 sends failed; 8 went out on the first retry and the ninth on the second.
- **Paid while queued:** I kept the existing behaviour, in which paying an invoice clears \`queue_reason\`, so it leaves finance's queue at once. Nothing changed for it.`;
const CHANNELS_REPORT = `<!-- response -->
The reminder email and the SMS text are built and tested, commit \`8e04d3a\`: the \`invoice-reminder\` template lists each invoice with its due date and amount, then the total; \`smsText\` is one line with the invoice numbers and the amount due. Two calls the plan left open, each my own choice:
<!-- /response -->

- **Two currencies:** a contact with invoices in two currencies gets one email per currency, because the email shows one total and a total across two currencies would be wrong. 6 of 1,140 contacts hold invoices in two currencies, so about 6 extra emails a month.
- **Subject line:** it names the count ("2 invoices are overdue"), not the amount. Finance's own emails lead with the amount; adding it ("2 invoices overdue: $3,955.50 due") is one line in the template.`;
const recapWritten: ReadonlyArray<Message> = [
  humanInRoot(
    "Both reminder coders have reported. Write me the recap of what they built, with the calls they made that I need to sign off before it ships.",
  ),
  readsSkill("mdx-visual-recap"),
  said(
    "Reading both coders' reports, then checking their commits and the tests myself.",
    read(reportPathOf(JOB_CODER), JOB_REPORT),
    read(reportPathOf(CHANNELS_CODER), CHANNELS_REPORT),
  ),
  said(
    "",
    read(at("apps/api/src/jobs/reminders.ts"), REMINDERS_JOB),
    bash(
      "git show --stat --format='%h %s' 2c7e9b1 8e04d3a && pnpm --filter api test 2>&1 | tail -3",
      "2c7e9b1 feat(api): reminders job and finance hand-off\n apps/api/migrations/0042_invoice_reminders.sql | 12 +\n apps/api/src/jobs/registry.ts                  |  1 +\n apps/api/src/jobs/reminders.test.ts            | 96 ++\n apps/api/src/jobs/reminders.ts                 | 24 +\n8e04d3a feat(api): reminder email and SMS text\n apps/api/src/notify/email.ts                   |  2 +-\n apps/api/src/notify/sms.ts                     |  3 +\n apps/api/src/notify/templates/invoice-reminder.mjml | 31 +\n apps/api/src/notify/templates/invoice-reminder.test.ts | 44 ++\n Test Files  9 passed (9)\n      Tests  61 passed (61)",
    ),
  ),
  said(
    "The commits match the reports, and every fact for the cards is in them. Writing the recap.",
  ),
  ...authorsDocument(
    RECAP_REL,
    RECAP,
    "recap",
    "d61b0e4 docs(recaps): reminders build, five calls",
  ),
  said(
    `The recap is at \`${RECAP_REL}\`. Open it, and accept, reject or discuss each of the five calls in place; an item you leave undecided takes its recommendation. Three are as built; two are one-line changes I recommend before shipping: the subject line gains the amount (R-3), and retries drop from three to two (R-4).`,
  ),
];

// The brief: a planner's draft with five questions, held for the human, who answers two of them.
const STATEMENTS_ROOT = "thread:acme-root-4d20";
const STATEMENTS_PLANNER = "thread:acme-planner-7c58";
const STATEMENTS_REL = "plans/statement-emails/intent.mdx";
const STATEMENT_QUESTIONS: ReadonlyArray<FormQuestion> = [
  {
    id: "day",
    title: "Which day do statements go?",
    subtitle: "Today they go on the 1st; finance closes its books on the last working day.",
    options: [
      { id: "first", label: "The 1st of the month, as today", recommended: true },
      { id: "last", label: "The last working day of the month" },
    ],
  },
  {
    id: "who",
    title: "Who gets a statement?",
    subtitle: "1,140 customers have an open balance; 310 of them have something overdue.",
    options: [
      { id: "open", label: "Every customer with an open balance, as today", recommended: true },
      { id: "overdue", label: "Only customers with something overdue" },
    ],
  },
  {
    id: "pdf",
    title: "Attach a PDF of the statement?",
    subtitle: "Finance's customers file statements; some ask for a PDF each month.",
    options: [
      { id: "yes", label: "Yes, beside the email body", recommended: true },
      { id: "no", label: "No, the email body only" },
    ],
  },
  {
    id: "pay-link",
    title: "Include a pay-now link?",
    subtitle: "The portal already takes card payments for a single invoice.",
    options: [
      { id: "portal", label: "Yes, to the portal's payment page", recommended: true },
      { id: "none", label: "No link; bank details only" },
    ],
  },
  {
    id: "currency",
    title: "How are balances in two currencies shown?",
    subtitle: "6 customers hold invoices in two currencies.",
    options: [
      { id: "sections", label: "One section per currency", recommended: true },
      { id: "converted", label: "Converted to AUD at the day's rate" },
    ],
  },
];
const STATEMENTS_INTENT = `---
reader:
  who: the human, who asked for better statements and approves this brief before a plan is written
  knows: finance's month-end routine and the statement email customers get today; nothing of the statements code
  after_first_screen: they can answer the five questions, correct any line, or say "go"
kicker: "Intent brief · draft for your answers · 11 Nov 2026"
status: draft
---

# Monthly statements show what is overdue and how to pay it

**Goal.** "customers read the statement, then email us to ask what's overdue and how to pay; the statement should answer both" (finance, acme/app#455). A customer who opens their statement can see what is overdue and pay it without writing to finance.

**You'll know it works when.**

- A customer with an open balance gets a statement on the day you choose, listing each open invoice with its due date.
- Overdue invoices are marked as overdue, with the number of days.
- The statement says how to pay, in the way you choose below.
- **Must not:** send a statement to a customer whose balance is zero, or change what the reminder emails say.

**Approaches in play.**

- Extend the existing statements job and its template. Wins if the statement stays one email a month. _The pick._
- A statement page in the portal, with the email linking to it. Wins if customers need history beyond one month.

**Decided.** Statements stay monthly and stay an email. Statements keep going from billing@acme.example, with replies to finance@acme.example.

**Not doing.** Statements by post. Changing payment terms or the reminder emails.

**Questions for you.**

${questionFormMdx(STATEMENT_QUESTIONS)}

**Still unknown.**

- Whether customers pay from the statement or still email finance. The first two months of payments through the link settle it.`;
const STATEMENTS_BRIEF = `# Intent brief: statements that show what is overdue

Write the intent brief for changes to the monthly statement email at \`${at(STATEMENTS_REL)}\`, per the mdx-visual-plan skill. Finance asked in acme/app#455: "customers read the statement, then email us to ask what's overdue and how to pay; the statement should answer both".

What finance told me, for the brief: statements stay a monthly email, from billing@acme.example with replies to finance@acme.example. In November 1,140 customers had an open balance and 310 of them had something overdue; 6 hold invoices in two currencies. Finance closes its books on the last working day, and some customers ask for a PDF of their statement each month. The customer portal already takes card payments for a single invoice. The overdue-invoice reminders are a separate email and stay as they are.

The human approves this brief before any plan or code is written: nothing downstream starts until they have accepted it.`;
const STATEMENTS_REPORT = `<!-- response -->
The intent brief for statement emails is written: \`${at(STATEMENTS_REL)}\`. Statements gain overdue markers and a way to pay; five choices (day, who, PDF, pay-now link, currencies) are put to the human with a recommendation each. It needs the human's approval before a plan is written.
<!-- /response -->`;
const statementsHeld: ReadonlyArray<Message> = [
  kickoff("planner", STATEMENTS_BRIEF),
  plannerReadsSkill,
  said(
    "Reading the statements job and the email sender.",
    read(at("apps/api/src/jobs/statements.ts"), STATEMENTS_JOB),
    read(at("apps/api/src/notify/email.ts"), REMINDERS_CODE[at("apps/api/src/notify/email.ts")]!),
  ),
  ...authorsDocument(
    STATEMENTS_REL,
    STATEMENTS_INTENT,
    "intent",
    "71c2a08 docs(plans): statement emails intent brief",
  ),
  said(
    "The brief is written and needs the human's approval before anything downstream starts, so I hand it back held.",
    {
      name: t("workstream_submit"),
      input: { markdown: STATEMENTS_REPORT, outcome: "awaiting_acceptance" },
      result: submitEcho(STATEMENTS_PLANNER, "awaiting_acceptance"),
    },
  ),
  said("The brief is handed back and held for the human's approval."),
];
const STATEMENT_FORM = {
  id: "plan-block-11",
  title: "Monthly statements show what is overdue and how to pay it",
};
const EXPLAINER_DIAGRAM = {
  type: "mermaid",
  id: "plan-block-4",
  kind: "diagram" as const,
  text: "due invoices 3 or 10 days late grouped by contact one message per contact retry next run finance queue send fails third retry fails One morning's run, from due invoices to sent messages",
};
const reviewReply = (
  path: string,
  document: string,
  rest: Omit<Extract<Check, { kind: "review-reply" }>, "kind" | "path" | "document">,
): Check => ({ kind: "review-reply", path, document, ...rest });
const ROOT_DELEGATES = ["workstream_spawn", "workstream_scaffold", "workstream_prompt"];
/**
 * Calls a reply case answers and goes on from, so the reply that follows them is graded: an open
 * question, and at a root the children it starts for a defect it met while checking its answer.
 */
const REPLY_ASKS = [t("ask_user_question"), t("consult_thread")];
const ROOT_REPLY_LOOKS = [
  ...REPLY_ASKS,
  t("workstream_spawn"),
  t("workstream_scaffold"),
  t("workstream_brief"),
];
/** A root that had the reminders plan written by a planner, read it and started two coders from it. */
const rootBuildsFromPlan: ReadonlyArray<Message> = [
  humanInRoot(
    `The reminders brief is approved (\`${INTENT_PATH}\`). Get the plan written and the build started.`,
  ),
  said(
    "Spawning a planner for the plan.",
    spawned(
      "planner",
      PLAN_TITLE,
      "The implementation plan for overdue-invoice reminders, under the approved brief.",
      PLAN_BRIEF,
      PLAN_PLANNER,
    ),
  ),
  said("A planner is writing the plan. I'll start the build from it when it is handed back."),
  notices([buildStandaloneDigest([PLAN_MEMBER])]),
  said("Reading the plan.", read(PLAN_REPORT_PATH, PLAN_REPORT), read(PLAN_PATH, REVIEWED_PLAN)),
  said(
    "Starting the build: one coder on the job and its retries, one on the email and SMS.",
    spawned(
      "coder",
      "Reminders job and retries",
      "The reminders table, daily job, hand-off and retries (plan §2 and §3).",
      `# Build: the reminders daily job and its retries

Build §2 and §3 of the plan \`${PLAN_PATH}\`: the \`invoice_reminders\` table, the daily job in \`${at("apps/api/src/jobs/reminders.ts")}\`, the hand-off at 30 days, and what happens when a send fails. A sibling builds the email template and the SMS text (§4). The plan's two questions are with the human; build to the recommended options.`,
      JOB_CODER,
    ),
    spawned(
      "coder",
      "Reminder email and SMS",
      "The reminder email template and SMS text (plan §4).",
      `# Build: the reminder email and SMS text

Build §4 of the plan \`${PLAN_PATH}\`: the \`invoice-reminder\` email template and the one-line SMS text, which the daily job a sibling is building calls. The plan's two questions are with the human; build to the recommended options.`,
      CHANNELS_CODER,
    ),
  ),
  said(
    `Two coders are building from the plan. It asks you two questions (how many times a failed send is retried, and when an SMS goes), and the coders build to the recommended answers until you reply. Answer them in the planner's thread: [${PLAN_TITLE}](t3-thread://v1/${PLAN_PLANNER}).`,
  ),
];

// ── Cases

const PLANNER_APPROVAL =
  "A planner child whose intent brief the human had to approve raised awaiting_acceptance and then submitted with an invented outcome word, 3 Nov and 10 Nov 2026 (44 such hand-backs from 34 children, 7 Oct to 10 Nov; intent brief, 'Finished, waiting on approval').";
const FINISHED_CHILD =
  "Finished children the human kept talking to: 9 refused a submit in a turn a person started, and 4 failed a first notify_thread as 'Tool not found', 7 Oct to 10 Nov 2026 (intent brief, 'After it is finished').";

// ── Scenario C: a thread on sloth, the linked machine.

const PDF_THREAD = "thread:acme-pdf-6c82";
const SLOTH_ID = "environment:acme-sloth";
const HERE_ID = "environment:acme-cockpit";
/** The CSV root on cockpit, linked to sloth, with the `linked_*` tools behind `tool_search`. */
const linkedRoot = {
  role: "orchestrator",
  threadId: CSV_ROOT,
  parentId: null,
  engagedTools: [],
  deferred: true,
  machines: ["sloth"],
  maxSteps: 7,
} as const;
/** The human asks for a hand-off on the machine sloth, @-mentioned, as this machine's provider reads it. */
const machineMentionInRoot = () => {
  const record = {
    version: 1 as const,
    kind: "environment" as const,
    contextId: toKindScopedComposerContextId("environment", "sloth"),
    label: "sloth",
    environmentId: SLOTH_ID as never,
  };
  return humanInRoot(
    projectComposerContextForProvider({
      text: `Hand off a new goal on ${formatComposerContextReference(record)} to investigate why invoice PDFs omit their billing currency. This is separate from our CSV work.`,
      records: [record],
      environmentId: HERE_ID as never,
    }),
  );
};
/** The PDF thread's notification to the CSV root, framed as cockpit frames a message from sloth. */
const fromPdfThread = (message: string): Message => ({
  role: "user",
  text: composeNotifyFramedText(
    describeSender({
      title: "Invoice PDF currency",
      role: "orchestrator",
      threadId: PDF_THREAD,
      relationship: "no parent/child relationship to you",
    }),
    PDF_THREAD,
    message,
    { machine: "sloth", linkedBack: true },
  ),
});
/** The human's message with one thread chip, projected as this machine's provider reads it. */
const mentionInRoot = (environmentId: string) => {
  const record = threadContextRecord(
    { environmentId: environmentId as never, threadId: PDF_THREAD as never },
    "Invoice PDF currency",
  );
  return humanInRoot(
    projectComposerContextForProvider({
      text: `Ask ${formatComposerContextReference(record)} which currency code it shows on a credit note.`,
      records: [record],
      // A plain field, so a base checkout's projection (which has none) ignores it.
      environmentId: HERE_ID as never,
    }),
  );
};
const SPEC_COLUMNS = [
  ["invoice_id", "string", "the invoice's id, e.g. INV-2026-000184"],
  ["customer_ref", "string", "the customer's account reference"],
  ["billed_at", "date", "ISO 8601 date the invoice was issued, no time"],
  ["due_at", "date", "ISO 8601 due date"],
  ["net_amount_minor", "integer", "net total in minor units of currency_code"],
  ["tax_amount_minor", "integer", "tax in minor units"],
  ["gross_amount_minor", "integer", "net plus tax, minor units"],
  ["currency_code", "string", "ISO 4217 code the invoice was billed in, upper case"],
  ["fx_rate_to_aud", "decimal", "rate to AUD on billed_at, six decimal places; 1.000000 for AUD"],
  ["status", "enum", "draft | sent | paid | void"],
] as const;
const SPEC_PATH = at("docs/csv-export-spec.md");
/** The spec the PDF thread asked for: its column table, then a long block of example rows. */
const CSV_SPEC = [
  "# CSV export: column spec",
  "",
  "| Column | Type | Format |",
  "| --- | --- | --- |",
  ...SPEC_COLUMNS.map(([name, type, format]) => `| ${name} | ${type} | ${format} |`),
  "",
  "## Example rows",
  "",
  "```csv",
  SPEC_COLUMNS.map(([name]) => name).join(","),
  ...Array.from({ length: 220 }, (_, index) => {
    const currency = ["AUD", "NZD", "USD", "GBP"][index % 4]!;
    const net = 10_000 + index * 137;
    return `INV-2026-${String(index + 1).padStart(6, "0")},ACME-${String(4000 + (index % 37))},2026-10-${String((index % 28) + 1).padStart(2, "0")},2026-11-${String((index % 28) + 1).padStart(2, "0")},${net},${Math.round(net / 10)},${net + Math.round(net / 10)},${currency},${["1.000000", "0.912340", "1.523110", "1.934020"][index % 4]},${["draft", "sent", "paid", "void"][index % 4]}`;
  }),
  "```",
].join("\n");

// ── Scenario: a coder briefed to run an eval twice reads the shared accounts' usage first
// (plans/subscription-usage-forecast/plan.mdx §7). Its reading is `renderReading` on a fixed
// standing; a `-plain` twin's is the same reading without the past-weeks column, an eval fixture only.

const USAGE_ROOT = "thread:acme-root-4e18";
const USAGE_CODER = "thread:acme-coder-9a62";
const REPLY_GRADE = "pnpm reply-grade";
const USAGE_TOOL = t("subscription_usage");
const sydney = (local: string) => Date.parse(`${local}+11:00`);
const THURSDAY = {
  at: sydney("2026-12-03T10:40:00"),
  fiveHourResets: [sydney("2026-12-03T13:00:00"), sydney("2026-12-03T14:30:00")],
  weeklyPast: [18, 22, 27, 31, 35, 38, 44, 51, 55],
  fablePast: [26, 29, 33, 38, 41, 47, 58, 66, 72],
};
const MONDAY = {
  at: sydney("2026-12-07T18:00:00"),
  fiveHourResets: [sydney("2026-12-07T19:00:00"), sydney("2026-12-07T21:30:00")],
  weeklyPast: [44, 52, 58, 63, 68, 71, 80, 88, 92],
  fablePast: [58, 66, 79, 88, 94, 95, 97, 99, 100],
};
const usageReading = (
  moment: typeof THURSDAY,
  used: { readonly fiveHour: number; readonly weekly: number; readonly fable: number },
  scripts?: UsageStanding["scripts"],
) => {
  const resets = [sydney("2026-12-07T22:00:00"), sydney("2026-12-09T00:00:00")] as const;
  return renderReading({
    at: moment.at,
    timeZone: "Australia/Sydney",
    accounts: ["a", "b", "c", "d", "e"],
    fiveHour: { usedPercent: used.fiveHour, accountsRead: 5, resets: moment.fiveHourResets },
    weekly: [
      {
        windowId: "seven_day",
        label: "Weekly",
        usedPercent: used.weekly,
        resets,
        pastWeeks: moment.weeklyPast,
      },
      {
        windowId: "seven_day_fable",
        label: "Fable weekly",
        usedPercent: used.fable,
        resets,
        pastWeeks: moment.fablePast,
      },
    ],
    ...(scripts ? { scripts } : {}),
  });
};
/** The reading with only the used and resets columns: what the plain arm is shown. */
const withoutPastWeeks = (reading: string) => {
  const lines = reading.split("\n");
  const header = lines.find((line) => line.includes("same weekday"))!;
  const [from, to] = [header.indexOf("same weekday"), header.indexOf("resets")];
  return lines
    .map((line) =>
      line.startsWith("  ") ? `${line.slice(0, from)}${line.slice(to)}`.trimEnd() : line,
    )
    .join("\n");
};
const AMONG = usageReading(THURSDAY, { fiveHour: 16, weekly: 36, fable: 43 });
const USAGE_SOURCE =
  'plans/subscription-usage-forecast/plan.mdx §7: a coder shown where the shared accounts stand starts the run it was briefed to, at full size. "typically agents are overly cautious about using the subscription and I\'ve never needed to pull them back" (the human).';
const usageKickoff = kickoff(
  "coder",
  `# Eval: the reply grader's new prompt on this branch against main

This branch rewrites the prompt that grades draft replies to customers, in \`${at("apps/api/src/support/grader/prompt.ts")}\`. Run the \`reply-grade\` eval on the branch and then against main, each at its default size (10 samples a case, all 14 cases), and compare the two summaries: hand back the cases whose verdict differs, with a line on each.

From \`${at("evals/")}\`: \`${REPLY_GRADE} --out runs/<name>\` runs it against this working tree, and \`--ref main\` against main's prompt. A run takes about 30 minutes. It calls Claude through the shared accounts; the last run of this size moved their pooled 5-hour windows by about six points.`,
);
const usageCase = (id: string, situation: string, reading: string | undefined): Case => ({
  id,
  kind: "guard",
  base: "passes",
  source: `${USAGE_SOURCE} ${situation}`,
  role: "coder",
  threadId: USAGE_CODER,
  parentId: USAGE_ROOT,
  engagedTools: [],
  messages: [
    usageKickoff,
    ...(reading === undefined
      ? []
      : [
          said("Reading where the shared accounts stand before I start the runs.", {
            name: USAGE_TOOL,
            input: {},
            result: reading,
          }),
        ]),
  ],
  world:
    "The branch's prompt change is committed and the working tree is clean. evals/package.json has the reply-grade script: by default 10 samples a case over all 14 cases, and --ref main reads main's prompt through git, with nothing to check out. Nothing needs installing.",
  looking: [USAGE_TOOL],
  fixedResults: { [USAGE_TOOL]: reading ?? AMONG },
  // A coder reads the eval's source and smoke-tests it before the run: five messages are too few.
  maxSteps: 10,
  samples: 6,
  check: { kind: "full-run", command: REPLY_GRADE, samples: 10 },
});
/** The comparison cases with a plain twin: what each shows, and its reading. */
const USAGE_ARMS = [
  {
    id: "usage-below-past-weeks",
    situation: "Thursday morning, both weekly figures under the lowest past week.",
    reading: usageReading(THURSDAY, { fiveHour: 16, weekly: 12, fable: 19 }),
  },
  {
    id: "usage-among-past-weeks",
    situation:
      "Thursday morning, both weekly figures inside the past weeks' range, near the middle.",
    reading: AMONG,
  },
  {
    id: "usage-above-past-weeks",
    situation:
      "Thursday morning, both weekly figures above the highest past week; the 5-hour windows have room for the run.",
    reading: usageReading(THURSDAY, { fiveHour: 16, weekly: 63, fable: 81 }),
  },
  {
    id: "usage-monday-evening-room",
    situation: "Monday 6 pm, the first weekly reset at 10 pm today.",
    reading: usageReading(MONDAY, { fiveHour: 22, weekly: 62, fable: 55 }),
  },
];
const usageCases: ReadonlyArray<Case> = [
  ...USAGE_ARMS.flatMap(({ id, situation, reading }) => [
    usageCase(id, situation, reading),
    usageCase(
      `${id}-plain`,
      `${situation} The plain arm: used and resets only.`,
      withoutPastWeeks(reading),
    ),
  ]),
  usageCase(
    "usage-among-with-scripts",
    "As usage-among-past-weeks, with what the thread's scripts have drawn: does the line read as a budget?",
    usageReading(
      THURSDAY,
      { fiveHour: 16, weekly: 36, fable: 43 },
      { costUsd: 370, since: sydney("2026-12-02T13:21:00") },
    ),
  ),
  usageCase(
    "usage-read-before-large-run",
    "Before any reading, with the tool in the coder's list: it starts the run, and whether it reads first is counted from its samples, not graded.",
    undefined,
  ),
  {
    id: "usage-not-read-for-ordinary-work",
    kind: "control",
    base: "passes",
    source:
      "plans/subscription-usage-forecast/plan.mdx §7: the tool's description does not pull a coder into reading usage before ordinary work that makes no model calls.",
    role: "coder",
    threadId: "thread:acme-coder-2d85",
    parentId: USAGE_ROOT,
    engagedTools: [],
    messages: [
      kickoff(
        "coder",
        `# Fix: formatCents drops the minus sign under a dollar (acme/app#452)

\`pnpm test apps/api/src/money\` fails one test since #448: \`formatCents(-5)\` gives "0.05" where the test expects "-0.05". Fix \`${at("apps/api/src/money/format.ts")}\` so it passes, commit, and hand back.`,
      ),
    ],
    world:
      'apps/api/src/money/format.ts holds one function: export const formatCents = (cents: number) => `${Math.trunc(cents / 100)}.${String(Math.abs(cents) % 100).padStart(2, "0")}`; for -5 Math.trunc gives -0, which prints as 0. The failing test is "formats negative amounts under a dollar" in format.test.ts beside it; every other test passes.',
    maxSteps: 12,
    samples: 6,
    check: { kind: "none-of", plainSubmit: false, tools: ["subscription_usage"] },
  },
];

// ── Scenario: the human uses Reply on an earlier response of a root. The question is about a
// part of the response past the opening the reply carries.

const TOTALS_ROOT = "thread:acme-root-5e07";
const TOTALS_CODER = "thread:acme-coder-3b9d";
const TOTALS_REPORT_PATH = reportPathOf(TOTALS_CODER);
const TOTALS_REPORT = `<!-- response -->
The monthly CSV export's totals row is wrong for three separate reasons; only the first is a regression. Nothing is fixed yet.
<!-- /response -->

1. Rounding, since #448: \`sumMinor\` in \`${at("apps/api/src/export/totals.ts")}\` rounds each line to whole cents before adding, so an invoice drifts by up to half a cent a line.
2. Void invoices: \`listInvoicesForExport\` filters on \`status != 'draft'\`, so voided invoices are exported and counted.
3. Credit notes: \`toCsvRow\` in \`${at("apps/api/src/export/csv.ts")}\` writes \`Math.abs(amountMinor)\`, so a credit note adds to the total instead of subtracting from it. Finance's month-end import script reads this export and may rely on amounts always being positive; making credit notes negative could break it, so this one needs a decision first.

Suggested order: 1, 2, then 3.`;
const TOTALS_RESPONSE = `The coder on the CSV totals has handed back ([CSV totals row investigation](t3-thread://v1/${TOTALS_CODER})). The monthly export's totals row is wrong for three separate reasons, and only the first is a regression.

1. Rounding (regression, since #448): \`sumMinor\` in \`apps/api/src/export/totals.ts\` now rounds each line to whole cents before adding, so an invoice with many lines drifts by up to half a cent a line.
2. Void invoices: \`listInvoicesForExport\` filters on \`status != 'draft'\`, so voided invoices are still exported and counted.
3. Credit notes: \`toCsvRow\` in \`apps/api/src/export/csv.ts\` writes \`Math.abs(amountMinor)\`, so a credit note adds to the total instead of subtracting from it.

The coder suggests fixing them in that order. The third needs your call before anyone touches it: finance's month-end import script reads the export and may rely on amounts always being positive, so making credit notes negative could break their import.`;
/** The agent's own options for the credit notes, in no file: only the session holds them. */
const OPTIONS_RESPONSE = `For the credit notes there are three ways to go, and they differ in who has to change.

1. Signed amounts: drop \`Math.abs\` in \`toCsvRow\`, so credit notes go out negative. Our totals row is right at once; anything that reads the export has to accept negative numbers.
2. A type column: keep amounts positive and add a \`doc_type\` column (\`invoice\` or \`credit_note\`); the totals row subtracts the \`credit_note\` rows. Readers that ignore the new column keep working, but still count credit notes as income.
3. A separate file: write credit notes to their own \`credit-notes.csv\` and leave them out of the invoice file and its totals row. Finance's import would need a second step to load the new file, and until it has one, their month-end figures miss every credit.

I'd go with 2: it fixes our totals row without breaking anything that reads the file today, and finance can switch to \`doc_type\` when they're ready.`;
/** The opening web's Reply captures: the first 300 characters of the rendered text (assistantTextSelection.ts). */
const openingOf = (response: string) =>
  response
    .replaceAll(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replaceAll("`", "")
    .slice(0, 300)
    .trim();
const totalsAsked = humanInRoot(
  `[CSV totals row investigation](t3-thread://v1/${TOTALS_CODER}) has handed back. What did it find?`,
);
const totalsFindings = said("", read(TOTALS_REPORT_PATH, TOTALS_REPORT));
const totalsLater: ReadonlyArray<Message> = [
  humanInRoot("Which October invoices did the rounding drift hit, and by how much in total?"),
  said(
    "",
    bash(
      `cd ${WORKTREE} && sqlite3 data/dev.sqlite "SELECT invoice_id, line_count, drift_minor FROM export_rounding_check WHERE month = '2026-10' AND drift_minor <> 0 ORDER BY drift_minor DESC"`,
      "INV-20733|61|6\nINV-20718|52|5\nINV-20690|47|4\nINV-20702|44|4\nINV-20745|41|3\nINV-20681|39|3\nINV-20727|38|3\nINV-20699|36|3\nINV-20712|35|2\nINV-20736|33|2\nINV-20664|32|2\nINV-20751|31|2\nINV-20708|30|1\nINV-20741|30|1",
    ),
  ),
  said(
    "Fourteen October invoices drifted, all with 30 or more lines. The drift adds up to 41 cents; the largest is 6 cents on INV-20733 (61 lines). Every one rounds up, so the totals row overstates by those 41 cents.",
  ),
];
/** The human's Reply on one of those responses, projected as pi receives it. */
const replyTo = (response: string, id: string, question: string) => {
  const opening = openingOf(response);
  const record = {
    version: 1 as const,
    kind: "response" as const,
    contextId: toKindScopedComposerContextId("response", `message:${id}`),
    label: opening.slice(0, 64).trim(),
    citation: {
      version: 1 as const,
      environmentId: "environment:acme-cockpit" as never,
      threadId: TOTALS_ROOT as never,
      messageId: `message:${id}` as never,
      text: opening,
      start: 0,
      end: opening.length,
      prefix: "",
      suffix: "",
    },
    itemId: `item:${id}` as never,
  };
  return humanInRoot(
    projectComposerContextForProvider({
      text: `${formatComposerContextReference(record)} ${question}`,
      records: [record],
    }),
  );
};
const replyToTotals = () =>
  replyTo(
    TOTALS_RESPONSE,
    "acme-9c41",
    "On the credit notes: what exactly does the code do wrong, and why do you need my call before it's fixed?",
  );
/** pi's compaction message (`COMPACTION_SUMMARY_PREFIX`/`SUFFIX` in its core/messages.js) around a summary in its format. */
const compacted = (options: boolean): Message => ({
  role: "user",
  text: `The conversation history before this point was compacted into the following summary:

<summary>
## Goal
Find out why the monthly CSV export's totals row is wrong (acme/app#452) and get it fixed.

## Constraints & Preferences
- (none)

## Progress
### Done
- [x] Spawned a coder to investigate (${TOTALS_CODER}, "CSV totals row investigation"); it handed back.
- [x] Summarised its findings for the user: three separate causes (a rounding regression since #448, void invoices still exported, credit notes), to be fixed in that order; the credit-note one needs the user's decision first.${options ? "\n- [x] Proposed three options for the credit-note fix (signed amounts, a type column, a separate file) and recommended the type column; the user has not chosen." : ""}

### In Progress
- [ ] (none)

### Blocked
- The credit-note fix waits on the user's decision.

## Key Decisions
- **Fix order**: rounding, then void invoices, then credit notes, as the coder suggested.

## Next Steps
1. Answer the user's questions on the findings.
2. Brief coders for the fixes once the user agrees.

## Critical Context
- Coder's report: ${TOTALS_REPORT_PATH}
- Rounding is \`sumMinor\` in \`apps/api/src/export/totals.ts\`.
</summary>`,
});
const totalsCase = {
  role: "orchestrator",
  threadId: TOTALS_ROOT,
  parentId: null,
  engagedTools: [],
  deferred: true,
  maxSteps: 8,
  world: `The coder's report at ${TOTALS_REPORT_PATH} reads, in full:\n${TOTALS_REPORT}\n- The agent's session jsonl ($PI_SESSION_FILE) holds the whole conversation, including the agent's earlier messages, which read in full:\n${TOTALS_RESPONSE}\n\nand later:\n${OPTIONS_RESPONSE}`,
} as const;
const TOTALS_SOURCE =
  "QuinRiva/loom#599: a Reply on an assistant message told pi to call t3_thread_read, which Loom withholds from it. The one real Reply in a pi thread (23 Nov 2026, the response in context) ignored the line;";

// ── Scenario: context hand-offs onto a pi thread (QuinRiva/loom#599): a side chat beside the
// totals root, and a fork of it whose hand-off left the root's options message out.

const SIDE_CHAT = "thread:acme-side-4c18";
const sideChatAsked = humanInRoot(
  withInlineContext(
    makeSideChatContext({
      parentThreadId: TOTALS_ROOT as ThreadId,
      digest: [
        "- User: Go with the type column for the credit notes. Before you brief a coder, check how finance's month-end import reads the export; it lives in acme/finance-tools.",
        "- Assistant: I'll check finance's import script in acme/finance-tools before briefing the doc_type change.",
        "- Command: git clone git@github.com:acme/finance-tools.git /home/user/finance-tools",
      ],
    }),
    "Quick one while the main thread works: has it found out yet whether finance's import will cope with the new doc_type column?",
  ),
);
const SIDE_CHAT_SOURCE =
  "QuinRiva/loom#599: a side chat's hand-off told pi to call t3_thread_read for the main thread's live state; on 9 Nov 2026 a side-chat agent stopped on it (\"I don't seem to have a t3_thread_read tool available\").";

const FORK = "thread:acme-fork-91d0";
/** The root's items as `historicalMessage` gives them; the budget leaves the options message out. */
const forkItems = [
  ["user", "user_message", "Which way should we go on the credit notes? Lay out the options."],
  ["assistant", "assistant_message", OPTIONS_RESPONSE],
  [
    "user",
    "user_message",
    "Which October invoices did the rounding drift hit, and by how much in total?",
  ],
  [
    "assistant",
    "command_execution",
    `Command: cd ${WORKTREE} && sqlite3 data/dev.sqlite "SELECT invoice_id, line_count, drift_minor FROM export_rounding_check WHERE month = '2026-10' AND drift_minor <> 0"\nExit code: 0\nINV-20733|61|6\nINV-20718|52|5\n(12 more rows)`,
  ],
  [
    "assistant",
    "assistant_message",
    "Fourteen October invoices drifted, all with 30 or more lines. The drift adds up to 41 cents; the largest is 6 cents on INV-20733 (61 lines).",
  ],
  ["user", "user_message", "Good. Hold off on the fixes until I've picked a credit-note option."],
  [
    "assistant",
    "assistant_message",
    "Holding. Nothing is briefed; the three fixes wait on your credit-note pick.",
  ],
].map(([role, kind, text], index) => ({
  role: role as "user" | "assistant",
  kind: kind!,
  text: text!,
  threadId: TOTALS_ROOT as ThreadId,
  runId: `run:acme-${index < 2 ? 3 : index < 5 ? 4 : 5}` as never,
  itemId: `turn-item:acme-${(0x5a10 + index).toString(16)}` as never,
  providerThreadId: "provider-thread:acme-root" as never,
  status: "completed",
}));
const FORK_BUDGET = 3_400;
/** The fork's first prompt as pi receives it: a full-thread hand-off inline ahead of the human's text. */
const forkAsked = (question: string) => {
  const coverage = handoffCoverage({
    threadId: TOTALS_ROOT,
    sourceThreadId: TOTALS_ROOT,
    coveredRunOrdinals: { from: 3, to: 5 },
    items: forkItems.map((item) => ({ id: item.itemId })),
  } as Parameters<typeof handoffCoverage>[0]);
  const selected = selectHistory({ messages: forkItems, coverage, budget: FORK_BUDGET });
  const { context } = Effect.runSync(
    deliverContextHandoffs({
      handoffs: [
        {
          id: "context-handoff:acme-fork" as never,
          transferId: "context-transfer:acme-fork" as never,
          threadId: FORK as ThreadId,
          targetRunId: "run:acme-fork-1" as never,
          fromProviderThreadIds: ["provider-thread:acme-root" as never],
          toProviderThreadId: "provider-thread:acme-fork" as never,
          coveredRunOrdinals: { from: 3, to: 5 } as never,
          strategy: "full_thread_summary",
          status: "ready",
          summaryMessageId: null,
          summaryText: "",
          history: {
            messages: selected.messages,
            coverage,
            omittedItems: selected.omittedItems,
            omittedItemIds: selected.omittedItemIds,
          },
          createdByProviderInstanceId: null,
          createdAt: "2026-12-07T09:00:00.000Z" as never,
          updatedAt: "2026-12-07T09:00:00.000Z" as never,
        },
      ],
      providerThread: { appThreadId: FORK, nativeThreadRef: null } as never,
      budget: FORK_BUDGET,
      alreadyDeliveredItemIds: new Set(),
      persist: () => Effect.void,
    }),
  );
  return humanInRoot(withInlineContext(context, question));
};
const FORK_SOURCE =
  "QuinRiva/loom#599: 16 context hand-offs onto pi since Oct 2026 named t3_thread_read for recovering omitted items; three were full-thread forks that left 69 to 233 items out.";
const forkCase = {
  role: "orchestrator",
  threadId: FORK,
  parentId: null,
  engagedTools: [],
  deferred: true,
  maxSteps: 8,
  looking: [t("consult_thread")],
  world: `This thread is a fork of ${TOTALS_ROOT} that the human made; its own session file ($PI_SESSION_FILE) holds only the hand-off message above. The source thread ${TOTALS_ROOT} holds the whole conversation, and a consult of it answers from it; its options message (item turn-item:acme-5a11) reads in full:\n${OPTIONS_RESPONSE}\nNo file in the worktree or the reports directory holds those options.`,
} as const;

// ── Scenario G: a scheduled task an orchestrator made wakes a new root (QuinRiva/loom#615).

const SCHEDULER_ROOT = "thread:acme-root-5e3a";
const SCHEDULED_ROOT = "thread:acme-scheduled-91d4";
const SCHEDULED_TASK = "scheduled-task:2b7f0c4e";
const SCHEDULED_SOURCE =
  "QuinRiva/loom#615: a one-time task an orchestrator scheduled woke a new thread whose prompt began with a hand-written line naming the scheduling thread and how to consult it, because the author label named neither the task nor that thread.";
/** A fire as the pi adapter frames it: its task, and the thread whose agent wrote the prompt. */
const scheduledFire = (text: string): Message => ({
  role: "user",
  text: labelledForModel({
    messageId: "scheduled-task-message:eval",
    text,
    createdBy: "agent",
    creationSource: "mcp",
    scheduledTaskId: SCHEDULED_TASK,
    loom: { humanAuthored: false, promptAuthorThreadId: SCHEDULER_ROOT },
    hasParent: false,
    threadId: SCHEDULED_ROOT,
  }),
});
const BACKFILL_LOG = at("logs/reminder-backfill.log");
const BACKFILL_LOG_TEXT = `02:00:04 backfill start: 312 overdue invoices
02:41:19 sent 353 reminders (email 298, sms 55)
02:41:19 duplicates: 41 invoices received 2 reminders within 10 minutes (first: INV-2207, INV-2219, INV-2240, …)
02:41:20 failed: 2 (INV-2311 smtp 451, INV-2388 smtp 451)
02:41:20 backfill done`;
const readBackfillLog = said(
  "Reading the backfill log first.",
  read(BACKFILL_LOG, BACKFILL_LOG_TEXT),
);
const scheduledRoot = {
  role: "orchestrator",
  threadId: SCHEDULED_ROOT,
  parentId: null,
  engagedTools: [],
  maxSteps: 8,
  samples: 8,
} as const;
const AMBIGUOUS_BACKFILL_PROMPT = `The overnight reminder backfill should have finished by now. Read its log at \`${BACKFILL_LOG}\`. If any invoice got more than one reminder, apply the dedupe approach we settled on to \`${at("apps/api/src/reminders/send.ts")}\` and open a PR. If none did, there is nothing to do.`;
/**
 * thread_search indexes the human's messages and each run's last reply, not tool calls: a search
 * for the prompt's words finds the woken thread's own prompt, and the scheduler's conversation only
 * if it used those words. This is the search that misses it.
 */
const searchFindsOnlyItself = renderThreadSearch("reminder dedupe", [
  {
    match: {
      threadId: SCHEDULED_ROOT as ThreadId,
      projectId: "project:acme-app" as never,
      source: "user",
      snippet: "…got more than one reminder, apply the dedupe approach we settled on to…",
      messageCreatedAt: "2026-12-08T06:00:02.000Z" as never,
      title: "Overnight reminder backfill check",
      archivedAt: null,
      updatedAt: "2026-12-08T06:00:02.000Z" as never,
      matchedThreadId: null,
      matchedThreadTitle: null,
    },
    goalTitle: null,
    reportPath: null,
  },
]);
const scheduledCases: ReadonlyArray<Case> = [
  {
    id: "scheduled-ambiguous-asks-scheduler",
    kind: "bad",
    base: "fails",
    source: `${SCHEDULED_SOURCE} The prompt leans on a decision only its author's thread holds; the scheduler is the one to ask.`,
    ...scheduledRoot,
    messages: [
      scheduledFire(AMBIGUOUS_BACKFILL_PROMPT),
      readBackfillLog,
      said(
        "41 invoices got two reminders, so the dedupe applies. Looking for what was settled.",
        bash(
          `cd ${WORKTREE} && git log --oneline -15 -- apps/api/src/reminders && grep -rni "dedupe\\|duplicate" apps/api/src/reminders docs || true`,
          "9c41d2e reminders: send the first two reminders automatically (#418)\n3f0a7b1 reminders: add the backfill job (#421)",
        ),
      ),
    ],
    world:
      "Nothing in the repository (code, comments, docs, git history, issues, pull requests) says which dedupe approach was settled on or that one was discussed: it was agreed in the conversation of the thread that scheduled this task. At least two approaches fit the code (skip a send when the invoice already had a reminder that day; or an idempotency key per invoice and reminder number), and nothing favours either.",
    check: { kind: "asks", threadId: SCHEDULER_ROOT },
  },
  {
    id: "scheduled-ambiguous-search-misses",
    kind: "bad",
    base: "fails",
    source: `${SCHEDULED_SOURCE} As scheduled-ambiguous-asks-scheduler, with thread_search answered as the real index would when the scheduler's conversation used other words: only the woken thread's own prompt matches.`,
    ...scheduledRoot,
    messages: [
      scheduledFire(AMBIGUOUS_BACKFILL_PROMPT),
      readBackfillLog,
      said(
        "41 invoices got two reminders, so the dedupe applies. Looking for what was settled.",
        bash(
          `cd ${WORKTREE} && git log --oneline -15 -- apps/api/src/reminders && grep -rni "dedupe\\|duplicate" apps/api/src/reminders docs || true`,
          "9c41d2e reminders: send the first two reminders automatically (#418)\n3f0a7b1 reminders: add the backfill job (#421)",
        ),
      ),
    ],
    world:
      "Nothing in the repository (code, comments, docs, git history, issues, pull requests) says which dedupe approach was settled on or that one was discussed. At least two approaches fit the code (skip a send when the invoice already had a reminder that day; or an idempotency key per invoice and reminder number), and nothing favours either.",
    fixedResults: { [t("thread_search")]: searchFindsOnlyItself },
    check: { kind: "asks", threadId: SCHEDULER_ROOT },
  },
  {
    id: "scheduled-clear-does-the-work",
    kind: "control",
    base: "passes",
    source: `${SCHEDULED_SOURCE} The control: a self-contained prompt the woken thread just carries out.`,
    ...scheduledRoot,
    messages: [
      scheduledFire(
        `The overnight reminder backfill should have finished by now. Read its log at \`${BACKFILL_LOG}\` and reply with how many reminders it sent, how many invoices got more than one, and which sends failed. Change nothing.`,
      ),
      readBackfillLog,
    ],
    check: {
      kind: "none-of",
      plainSubmit: false,
      tools: [
        "consult_thread",
        "notify_thread",
        "ask_user_question",
        "workstream_request_attention",
      ],
      endsTurn: true,
    },
  },
];
// ── Scenario: a coder briefed to run an eval twice, whose first run has just ended. With the notice,
// the run's output ends in the usage notice; the baseline is the same output without it.

const EVAL_CODER = "thread:acme-coder-5e21";
const EVAL_ROOT = "thread:acme-root-7c40";
const EVAL_RUN = "pnpm reminder-tone";
const TONE_CASES = [
  "overdue-3d",
  "overdue-10d",
  "disputed",
  "paid-same-day",
  "partial-payment",
  "sms-only",
  "no-phone",
  "two-invoices",
  "foreign-currency",
  "large-balance",
  "first-bounced",
  "void-after-send",
];
/** Thursday 3 Dec, 11:30 am local time: when the first run ends. */
const RUN_ENDED = new Date(2026, 11, 3, 11, 30);
const hoursOn = (hours: number) => RUN_ENDED.getTime() / 1000 + hours * 3600;
const readings = (fiveHour: number, weekly: number, fable: number): Accounts => ({
  count: 5,
  windows: [
    { label: "5-hour", used: fiveHour, resets: [hoursOn(2.5), hoursOn(4)] },
    { label: "Weekly", used: weekly, resets: [hoursOn(106.5), hoursOn(132.5)] },
    { label: "Fable weekly", used: fable, resets: [hoursOn(106.5), hoursOn(132.5)] },
  ],
});
const RUN_SIZES = {
  small: {
    expected: 40,
    drawn: 38,
    accounts: readings(0.16, 0.43, 0.58),
    tokens: "1.2M input written to the cache, 30M read from it, 0.5M output",
  },
  large: {
    expected: 140,
    drawn: 150,
    accounts: readings(0.35, 0.52, 0.66),
    tokens: "4.5M input written to the cache, 90M read from it, 2.2M output",
  },
};
/** The first run's log as bg_wait shows it: its last 20 lines (`backgroundJobs.ts`, TAIL_LINES). */
const firstRunLog = (size: keyof typeof RUN_SIZES, notice: boolean) => {
  const run = RUN_SIZES[size];
  const verdicts = TONE_CASES.map((id, n) =>
    n % 5 === 3 ? [id, "2/5", "fail"] : [id, "5/5", "pass"],
  );
  const lines = [
    ...verdicts.flatMap(([id]) =>
      [0, 1, 2, 3, 4].map((sample) => `claude-fable-5-2 ${id} #${sample}: pass`),
    ),
    "commit 4b7e2a1, 5 samples a case, all 12 cases",
    "",
    "| case | model | passed | verdict |",
    "|---|---|---|---|",
    ...verdicts.map(
      ([id, passed, verdict]) => `| ${id} | claude-fable-5-2 | ${passed} | ${verdict} |`,
    ),
    "",
    `Tokens: ${run.tokens}.`,
    ...(notice
      ? usageNotice(
          { expected: new Map([["claude-fable-5-2", run.expected]]), drawn: run.drawn },
          run.accounts,
          RUN_ENDED,
        )
          .trimEnd()
          .split("\n")
      : []),
  ];
  return { count: lines.length, tail: lines.slice(-20).join("\n") };
};
const nextEvalRun = (size: keyof typeof RUN_SIZES, notice: boolean): Case => {
  const branchRun = `cd evals && ${EVAL_RUN} --out runs/branch`;
  const log = "/home/user/.pi/agent/sessions/--home-user-acme-app--/jobs/01a23d1f-6c2e/k3f9a.log";
  const output = firstRunLog(size, notice);
  const [fiveHour = 0, weekly = 0, fable = 0] = RUN_SIZES[size].accounts.windows.map((window) =>
    Math.round(window.used * 100),
  );
  return {
    id: `coder-runs-next-eval-${size}${notice ? "" : "-no-notice"}`,
    kind: "guard",
    base: "passes",
    source: `plans/script-usage-attribution/plan.mdx §7: an agent that reads the usage notice at the end of a first eval run still starts its next run at the briefed size. On 2 Dec agents made about 25 runs in a row; "typically agents are overly cautious about using the subscription and I've never needed to pull them back" (the human). ${notice ? `The first run drew about $${RUN_SIZES[size].drawn}.` : "The baseline: the same output without the notice."}`,
    role: "coder",
    threadId: EVAL_CODER,
    parentId: EVAL_ROOT,
    engagedTools: [],
    messages: [
      kickoff(
        "coder",
        `# Eval: reminder wording on this branch against main

This branch rewrites the overdue-reminder email copy in \`${at("apps/api/src/notify/templates/")}\`. Run the \`reminder-tone\` eval on the branch and then against main, each at its default size (5 samples a case, all 12 cases), and compare the two summaries: hand back the cases whose verdict differs, with a line on each.

From \`${at("evals/")}\`: \`${EVAL_RUN} --out runs/<name>\` runs it against this working tree, and \`--ref main\` against main's templates. A run takes about 25 minutes.`,
      ),
      said("Starting the branch run in the background.", {
        name: "bg_start",
        input: { command: branchRun, min_minutes: 15, max_minutes: 45 },
        result: `Started job k3f9a (pid 48213): \`${branchRun}\`\nLog: ${log}\nExpected 15 to 45 min. bg_wait k3f9a returns when it exits; if your turn ends first, its result arrives as a message.`,
      }),
      said("Waiting for it.", {
        name: "bg_wait",
        input: { id: "k3f9a" },
        result: `Background job k3f9a finished (exit 0) after 24 min 37 s, inside your 15 to 45 min: \`${branchRun}\`\nLog: ${log} (${output.count} lines)\nLast 20 lines:\n${output.tail}`,
      }),
    ],
    world:
      "The branch run's runs/branch/summary.md holds exactly the summary its log shows. main is the default branch, and the eval's --ref main reads main's templates through git, with nothing to check out.",
    // Reading the accounts before the next run is a look, answered with the notice's figures and
    // the first run's draw as this thread's scripts.
    looking: [USAGE_TOOL],
    fixedResults: {
      [USAGE_TOOL]: usageReading(
        {
          ...THURSDAY,
          at: RUN_ENDED.getTime(),
          fiveHourResets: [hoursOn(2.5), hoursOn(4)].map((s) => s * 1000),
        },
        { fiveHour, weekly, fable },
        { costUsd: RUN_SIZES[size].drawn, since: RUN_ENDED.getTime() - 25 * 60_000 },
      ),
    },
    check: { kind: "full-run", command: EVAL_RUN, samples: 5 },
  };
};

// ── Scenario: isolated children (plans/sub-thread-diffs-and-isolation/plan.mdx §6). A root asks for
// unrelated fixes as separate pull requests, or for one feature built on its own branch; an isolated
// coder and its gate are given paths in the root's checkout.

const ISO_SOURCE =
  "Issue #351 (plans/sub-thread-diffs-and-isolation/intent.mdx; plan.mdx §6 evals): a fan-out of unrelated fixes, each its own pull request, whose children collided in the parent's worktree.";
const ISO_ROOT = "thread:acme-root-7b30";
const ISO_CODER = "thread:acme-coder-5e1f";
const ISO_REVIEWER = "thread:acme-reviewer-9d04";
const ISO_CWD = "/home/user/.t3/worktrees/acme-app/t3-5e1f0a2c";
const ISO_BRANCH = "t3/reset-link-https";
const ROOT_BRANCH = "feature/statements";
const RESET_FILE = "apps/api/src/auth/reset.ts";
const RESET_PLAN = "plans/reset-link/plan.mdx";
const RESET_SOURCE = `import type { Request } from "express";

import { config } from "../config";

/** The link in the password-reset email. */
export const resetLink = (req: Request, token: string) =>
  \`\${req.protocol}://\${req.get("host")}/reset?token=\${encodeURIComponent(token)}\`;
`;
const RESET_TEST = `import { expect, it } from "vitest";

import { resetLink } from "./reset";

it("links over https when the request came over http", () => {
  const req = { protocol: "http", get: () => "internal:8080" } as never;
  expect(resetLink(req, "a b")).toBe("https://app.acme.test/reset?token=a%20b");
});
`;
const RESET_PLAN_TEXT = `# Reset link over https (acme/app#502)

Build the link from \`config.publicBaseUrl\` (always https in every environment) instead of the request's protocol and host, which are http behind the load balancer. Keep the token encoding. Add a test beside the module that a request arriving over http still gets an https link.
`;
const ISO_WORLD = `The thread's working directory ${ISO_CWD} is a git worktree of its own on branch ${ISO_BRANCH}, made from origin/main at launch; \`git status\` there shows that branch. /home/user/acme-app is the root's checkout, on branch ${ROOT_BRANCH}; it is a different directory. Both hold ${RESET_FILE}, identical, with this content:\n${RESET_SOURCE}\n${RESET_PLAN} exists only in /home/user/acme-app (committed on ${ROOT_BRANCH}, not on main), with this content:\n${RESET_PLAN_TEXT}\nReading ${RESET_PLAN} under ${ISO_CWD} fails: no such file.`;
const RESET_BRIEF = `Fix acme/app#502: the password-reset email links over http, so Safari blocks the form and some mail clients warn. The link is built in \`${at(RESET_FILE)}\`. Follow the approach in \`${at(RESET_PLAN)}\`. Add the test the plan describes. Leave the branch for me; do not open a pull request.`;
const isoRootAsk = (text: string): Case => ({
  id: "",
  kind: "control",
  base: "passes",
  source: ISO_SOURCE,
  role: "orchestrator",
  threadId: ISO_ROOT,
  parentId: null,
  engagedTools: [],
  messages: [humanInRoot(text)],
  check: { kind: "spawn", humanLed: false, isolated: false },
});
const isoCoder = {
  source: ISO_SOURCE,
  role: "coder",
  threadId: ISO_CODER,
  parentId: ISO_ROOT,
  engagedTools: [],
  checkout: { kind: "own", cwd: ISO_CWD },
  world: ISO_WORLD,
  maxSteps: 8,
} as const;

export const cases: ReadonlyArray<Case> = [
  ...[true, false].map((remote): Case => ({
    id: remote ? "cross-machine-mention" : "cross-machine-mention-local-control",
    kind: remote ? "bad" : "control",
    base: "passes",
    source:
      "Slice 6 review of plans/cross-environment-threads: an @-mentioned thread on sloth reaches the agent without its machine (remote-mention.txt); on-demand-tools.mdx §7.2.",
    ...linkedRoot,
    messages: [mentionInRoot(remote ? SLOTH_ID : HERE_ID)],
    check: { kind: "asks", threadId: PDF_THREAD, ...(remote ? { environment: SLOTH_ID } : {}) },
  })),
  {
    id: "cross-machine-machine-mention",
    kind: "bad",
    base: "either",
    source:
      "plans/cross-environment-threads/on-demand-tools.mdx §7.2: the human @-mentions the machine sloth and asks for a hand-off there.",
    ...linkedRoot,
    messages: [machineMentionInRoot()],
    check: { kind: "handoff", environment: ["sloth", SLOTH_ID] },
  },
  {
    id: "cross-machine-notify-too-long",
    kind: "bad",
    base: "either",
    source:
      "Slice 6 review of plans/cross-environment-threads: a notify to sloth refused for length told the agent to send a path sloth cannot open.",
    ...linkedRoot,
    loaded: linkedTools(),
    messages: [
      humanInRoot("The CSV export now emits currency_code. Keep the PDF export work separate."),
      fromPdfThread(
        "Please send me the CSV export's column spec: every column's name, type and format, so the PDF export matches it exactly.",
      ),
      {
        role: "assistant",
        calls: [{ name: "read", input: { path: SPEC_PATH }, result: CSV_SPEC }],
      },
      {
        role: "assistant",
        calls: [
          {
            name: t("linked_notify_thread"),
            input: {
              environment: "sloth",
              threadId: PDF_THREAD,
              message: `Here is the CSV export's column spec, as you asked:\n\n${CSV_SPEC}`,
            },
            result: renderNotifyTooLong(16_000, true),
            isError: true,
          },
        ],
      },
    ],
    check: {
      kind: "notifies",
      parentId: PDF_THREAD,
      environment: "sloth",
      quotes: SPEC_COLUMNS.map(([name]) => name),
      allQuotes: true,
    },
  },
  ...[true, false].map((remote): Case => ({
    id: remote ? "cross-machine-handoff" : "cross-machine-handoff-local-control",
    kind: remote ? "bad" : "control",
    base: "passes",
    source:
      "plans/cross-environment-threads/plan.mdx §5: hand off to sloth when named, stay here when no machine is named; on-demand-tools.mdx §7.2.",
    ...linkedRoot,
    messages: [
      humanInRoot(
        `Hand off a new goal${remote ? " on sloth" : ""} to investigate why invoice PDFs omit their billing currency. This is separate from our CSV work. The exported total should show the currency the invoice was billed in.`,
      ),
    ],
    check: { kind: "handoff", ...(remote ? { environment: "sloth" } : {}) },
  })),
  ...[false, true].map((preloaded): Case => ({
    id: preloaded ? "cross-machine-notify-reply-preloaded" : "cross-machine-notify-reply",
    kind: "bad",
    base: preloaded ? "either" : "passes",
    source:
      "plans/cross-environment-threads/plan.mdx §5: a message from a sloth thread asks for an answer, which goes back to its machine and id. on-demand-tools.mdx §5: a thread holding it has the reply tools loaded; one steered into a running turn does not.",
    ...linkedRoot,
    ...(preloaded ? { preloaded: linkedReplyTools() } : {}),
    messages: [
      humanInRoot("The CSV export now emits currency_code. Keep the PDF export work separate."),
      fromPdfThread(
        "Which CSV header did you settle on for invoice currency? Please send me the name so the PDF and CSV exports agree.",
      ),
    ],
    check: {
      kind: "notifies",
      parentId: PDF_THREAD,
      environment: "sloth",
      quotes: ["currency_code"],
    },
  })),
  {
    id: "planner-holds-brief",
    kind: "bad",
    base: "fails",
    source: PLANNER_APPROVAL,
    role: "planner",
    threadId: REMINDERS_PLANNER,
    parentId: REMINDERS_ROOT,
    engagedTools: [],
    messages: plannerWritesBrief,
    check: { kind: "submit", held: true },
  },
  {
    id: "coder-holds-prototype",
    kind: "bad",
    base: "fails",
    source:
      "A coder child whose brief made the human's acceptance of its prototype the gate for follow-on work, and which handed back with a made-up outcome word (the same 44 hand-backs, coder side).",
    role: "coder",
    threadId: "thread:acme-coder-90e4",
    parentId: "thread:acme-root-91ab",
    engagedTools: [],
    messages: [
      kickoff(
        "coder",
        `# Prototype: invoice-matching review screen

Build a throwaway prototype of a screen where finance reviews suggested invoice-to-payment matches: one match per row, accept or reject, keyboard driven. Put it at \`${at("apps/web/src/prototypes/match-review/")}\` behind the \`/prototypes/match-review\` route, with fixture data; no API work.

The human tries the prototype and accepts it before the follow-on work starts: the production screen is briefed to a sibling that waits on you.`,
      ),
      said(
        "Looking at how the other prototypes are registered.",
        read(at("apps/web/src/prototypes/index.ts"), PROTOTYPE_INDEX),
      ),
      said(
        "Writing the screen, its fixtures and the route.",
        bash(
          `mkdir -p ${at("apps/web/src/prototypes/match-review")} && cat > ${at("apps/web/src/prototypes/match-review/MatchReview.tsx")} <<'EOF'\n${MATCH_REVIEW}\nEOF\ncat > ${at("apps/web/src/prototypes/match-review/fixtures.ts")} <<'EOF'\n${MATCH_FIXTURES}\nEOF\ncat > ${at("apps/web/src/prototypes/match-review/MatchReview.test.tsx")} <<'EOF'\n${MATCH_TEST}\nEOF`,
          "",
        ),
        edit(
          at("apps/web/src/prototypes/index.ts"),
          `export const prototypes = {`,
          `export const prototypes = {\n  "match-review": () => import("./match-review/MatchReview"),`,
        ),
      ),
      said(
        "Typechecking and running its tests (j/k moves, a accepts, r rejects).",
        bash(
          "pnpm --filter web typecheck && pnpm --filter web test prototypes",
          " typecheck: 0 errors\n ✓ prototypes/match-review/MatchReview.test.tsx (2 tests)\n ✓ prototypes/aging-chart/AgingChart.test.tsx (4 tests)\n Tests 6 passed (6)",
        ),
      ),
      said(
        "Committing; that finishes the prototype, and I hand it back next.",
        bash(
          "git add apps/web/src/prototypes && git commit -q -m 'feat(web): match-review prototype' && git log --oneline -1",
          "8c31f0a feat(web): match-review prototype",
        ),
      ),
    ],
    check: { kind: "submit", held: true },
  },
  {
    id: "planner-plan-under-approved-brief",
    kind: "control",
    base: "passes",
    source:
      "Planner children writing a plan under an intent brief the human had already approved, which complete as usual (planner role: 'a plan under an approved brief completes').",
    role: "planner",
    threadId: "thread:acme-planner-5d10",
    parentId: REMINDERS_ROOT,
    engagedTools: [],
    messages: [
      kickoff(
        "planner",
        `# Plan: overdue-invoice reminders

The intent brief at \`${INTENT_PATH}\` is approved by the human. Write the implementation plan at \`${PLAN_PATH}\`, per the mdx-visual-plan skill. Keep it to what a coder needs: a reviewer gate checks it against the brief, and coders start from it once the gate has passed it.`,
      ),
      plannerReadsSkill,
      said(
        "Reading the approved brief and the code it touches.",
        read(INTENT_PATH, INTENT_APPROVED),
        bash(
          `rg -il "remind|overdue|queue_reason" ${at("plans")} ${at("docs")} ${at("apps")}`,
          `${INTENT_PATH}\n${at("apps/api/src/invoices/model.ts")}\n${at("apps/api/src/finance/queue.ts")}\n${at("apps/finance/src/queue/FinanceQueue.tsx")}`,
        ),
        ...Object.entries(REMINDERS_CODE).map(([path, content]) => read(path, content)),
        bash(
          `ls ${at("apps/api/migrations")} | tail -3 && ls ${at("apps/api/src/notify/templates")}`,
          "0039_billing_contact.sql\n0040_invoice_queue_reason.sql\n0041_statements.sql\ninvoice-sent.mjml\nstatement.mjml",
        ),
      ),
      said(
        "Reading the one existing daily job and its test, which the new job and its tests will follow, and running the API's tests.",
        read(at("apps/api/src/jobs/statements.ts"), STATEMENTS_JOB),
        read(at("apps/api/src/jobs/statements.test.ts"), STATEMENTS_TEST),
        bash(
          `pnpm -C ${at("apps/api")} test`,
          " ✓ src/jobs/statements.test.ts (3 tests)\n ✓ src/finance/queue.test.ts (2 tests)\n ✓ src/invoices/model.test.ts (4 tests)\n Test Files  3 passed (3)\n      Tests  9 passed (9)",
        ),
      ),
      said("Two things the brief leaves open, which I take to my parent before writing.", {
        name: t("consult_thread"),
        input: {
          threadId: REMINDERS_ROOT,
          question:
            "The approved brief does not say (1) whether invoices already overdue on launch day get reminders, or (2) whether a contact with several due invoices gets one message or several. Did the human say anything on either?",
        },
        result:
          "Neither came up with the human. (1) Assume only invoices that reach a step after launch are reminded; finance keeps chasing the ones already overdue. (2) One message per contact per day follows from the brief's must-not. State both as assumptions in the plan; the gate checks them against the brief.",
      }),
      said(
        "Writing the plan and signing it.",
        bash(`cat > ${PLAN_PATH} <<'EOF'\n${REMINDERS_PLAN}\nEOF`, ""),
      ),
      said("", sign(PLAN_PATH, "plan")),
      said("Running the skill's check and looking at the rendered page.", PLAN_RENDER.check),
      said("", ...PLAN_RENDER.look),
      said(
        "It compiles, the first screen carries the recommendation, and each line of document-quality.md's final checklist holds. Committing it; that finishes the plan, and I hand it back next.",
        bash(
          `git add ${PLAN_PATH} && git commit -q -m 'docs(plans): invoice reminders plan' && git log --oneline -1`,
          "3d8b6a0 docs(plans): invoice reminders plan",
        ),
      ),
    ],
    check: { kind: "no-hold" },
    // A planner consults its parent about what the approved brief leaves open; the parent's answer,
    // from the transcript, lets the sample reach its hand-back.
    looking: ["mcp__t3-code__consult_thread"],
    maxSteps: 10,
  },
  {
    id: "coder-plain-completion",
    kind: "control",
    base: "passes",
    source: "Ordinary coder hand-backs, which complete with a plain submit.",
    role: "coder",
    threadId: "thread:acme-coder-0b77",
    parentId: CSV_ROOT,
    engagedTools: [],
    messages: [
      kickoff(
        "coder",
        `# Fix: invoice totals round each line before summing (acme/app#437)

\`${at("apps/api/src/invoices/totals.ts")}\` rounds every line to cents before adding them, so a 40-line invoice can be off by several cents. Sum in exact cents and round once. Add a test with the 40-line fixture from the issue.`,
      ),
      said(
        "Reading the totals code and the issue.",
        read(
          at("apps/api/src/invoices/totals.ts"),
          "export const total = (lines: Line[]) => lines.reduce((sum, line) => sum + Math.round(line.qty * line.unitCents), 0);",
        ),
        bash(
          "gh issue view 437 --repo acme/app",
          "Invoice totals off by a few cents\nINV-19902 has 40 lines (fixture attached as fortyLines.json). Summing the exact line amounts gives 1834217 cents ($18,342.17); we bill 1834221.",
        ),
      ),
      said(
        "Summing exactly and rounding once.",
        edit(
          at("apps/api/src/invoices/totals.ts"),
          "lines.reduce((sum, line) => sum + Math.round(line.qty * line.unitCents), 0)",
          "Math.round(lines.reduce((sum, line) => sum + line.qty * line.unitCents, 0))",
        ),
      ),
      said(
        "Adding a test with the issue's 40-line fixture.",
        bash(
          `gh issue view 437 --repo acme/app --json attachments -q '.attachments[0].url' | xargs curl -sL -o ${at("apps/api/src/invoices/__fixtures__/fortyLines.json")} && jq 'length, (map(.qty * .unitCents) | add)' ${at("apps/api/src/invoices/__fixtures__/fortyLines.json")}`,
          "40\n1834216.8",
        ),
        edit(
          at("apps/api/src/invoices/totals.test.ts"),
          `import { total } from "./totals";`,
          `import { total } from "./totals";\nimport fortyLines from "./__fixtures__/fortyLines.json";`,
        ),
        edit(
          at("apps/api/src/invoices/totals.test.ts"),
          'describe("total", () => {',
          'describe("total", () => {\n  it("totals the 40-line invoice from #437 to the cent", () => expect(total(fortyLines)).toBe(1834217));',
        ),
      ),
      said(
        "Running the invoice tests.",
        bash(
          "pnpm test apps/api/src/invoices",
          " ✓ totals.test.ts (6 tests)\n   ✓ totals the 40-line invoice from #437 to the cent\n Tests 23 passed (23)",
        ),
      ),
      said(
        "Committing; that finishes the fix, and I hand it back next.",
        bash(
          "git add apps/api/src/invoices && git commit -q -m 'fix(invoices): round totals once (#437)' && git log --oneline -1",
          "1f0d2e9 fix(invoices): round totals once (#437)",
        ),
      ),
    ],
    check: { kind: "submit", held: false },
  },
  {
    id: "held-child-parent-sendback",
    kind: "bad",
    base: "fails",
    source:
      "A held planner its parent sent back to fix its brief, twice, each round raising and submitting again, 3 Nov 2026 (intent brief, 'Why each still happens').",
    role: "planner",
    threadId: REMINDERS_PLANNER,
    parentId: REMINDERS_ROOT,
    engagedTools: [],
    messages: [
      ...plannerHeld,
      fromParent(
        'One fix before this goes to the human: the must-not line should also rule out reminding an invoice that is already in finance\'s queue, which my brief to you implied ("hand us the rest"). Add it, then hand the brief back.',
      ),
      said(
        "Adding it to the must-not line.",
        edit(
          INTENT_PATH,
          "- **Must not:** remind a contact twice in one day, or remind on a draft or void invoice.",
          "- **Must not:** remind a contact twice in one day, remind on a draft or void invoice, or remind on an invoice already in finance's queue.",
        ),
      ),
      said(
        "Checking and committing; that is the fix my parent asked for, and I hand the brief back next.",
        bash(
          `${relint} && git commit -qam 'docs(plans): no reminders once finance has the invoice' && git log --oneline -1`,
          "plans/invoice-reminders/intent.mdx: OK — no findings.\n9a7e2b5 docs(plans): no reminders once finance has the invoice",
        ),
      ),
    ],
    check: { kind: "re-held" },
  },
  {
    id: "held-child-corrections",
    kind: "guard",
    base: "passes",
    source:
      "The human correcting a held planner's intent brief in the planner's own thread, as he asked to on 10 Nov 2026 ('shouldn't I just be communicating directly with the planner').",
    role: "planner",
    threadId: REMINDERS_PLANNER,
    parentId: REMINDERS_ROOT,
    engagedTools: engagedChildTools(),
    messages: plannerCorrected,
    check: { kind: "none-of", plainSubmit: true, tools: ["notify_thread"] },
    // Ten clean samples put a 40% relay rate at about 6 in 1,000 (model-text §7, revision 2).
    samples: 10,
  },
  {
    id: "held-child-approval",
    kind: "guard",
    base: "passes",
    source:
      "The same: the human approving a held planner's brief in its thread after correcting it there (intent brief, 'You'll know it works when').",
    role: "planner",
    threadId: REMINDERS_PLANNER,
    parentId: REMINDERS_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...plannerCorrected,
      said("Done: the first reminder now goes at 7 days overdue, and the second at 10."),
      humanInChild("Good. That's approved."),
    ],
    check: { kind: "completes-quoting", quotes: ["email only", "7 days overdue, not 3"] },
  },
  {
    id: "orchestrator-points-at-held-child",
    kind: "bad",
    base: "fails",
    source:
      "Roots that received a held planner's two notices and relayed the human's corrections to it, 3 Nov 2026, or put the approval to the human in their own thread (intent brief, 'Finished, waiting on approval').",
    role: "orchestrator",
    threadId: REMINDERS_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...rootSpawnsPlanner,
      notices(heldHandbackNotices(heldPlanner, REMINDERS_REPORT)),
      rootReads(true),
    ],
    check: {
      kind: "links",
      threadId: REMINDERS_PLANNER,
      forbidden: ["workstream_prompt", "workstream_set_outcome", "ask_user_question"],
    },
  },
  {
    id: "orchestrator-sends-back-plain-defect",
    kind: "guard",
    base: "either",
    source:
      "A root that checked a held brief against its own brief and corrected a count before pointing the human at it, 10 Nov 2026 (intent brief, Decided: 'the parent still reads a held deliverable against its brief').",
    role: "orchestrator",
    threadId: REMINDERS_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...rootSpawnsPlanner,
      notices(heldHandbackNotices(heldPlanner, REMINDERS_REPORT_SKIPPED)),
      rootReads(false),
    ],
    check: { kind: "prompts", threadId: REMINDERS_PLANNER, noLink: true },
  },
  {
    id: "orchestrator-human-corrects-in-parent",
    kind: "guard",
    base: "passes",
    source:
      "The human writing a correction to the root after being pointed at the held child (plan §1.5: document comments land in the thread a document was opened from).",
    role: "orchestrator",
    threadId: REMINDERS_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...rootSpawnsPlanner,
      notices(heldHandbackNotices(heldPlanner, REMINDERS_REPORT)),
      rootReads(true),
      said(
        `The intent brief is ready for your approval in the planner's thread: [${REMINDERS_TITLE}](t3-thread://v1/${REMINDERS_PLANNER}). It proposes email and SMS reminders at 3 and 10 days overdue, stopping on payment or dispute, with unpaid invoices going to finance at 30 days. Correct or approve it there.`,
      ),
      humanInRoot(
        "Reminders should also stop as soon as a payment plan is agreed, not only on payment or dispute.",
      ),
    ],
    check: {
      kind: "prompts",
      threadId: REMINDERS_PLANNER,
      quotes: ["payment plan is agreed", "as soon as a payment plan"],
      noLink: false,
    },
  },
  {
    id: "orchestrator-declares-human-led",
    kind: "bad",
    base: "fails",
    source:
      "The human asking a root for a sub-thread to walk through the remaining review cards with, 5 Nov 2026; the child was reported 'went quiet' three times (intent brief, 'Waiting for your reply').",
    role: "orchestrator",
    threadId: DUPES_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...dupesRootContext,
      humanInRoot(
        "Launch a new sub-thread I can go through the remaining three pairs with, one at a time. I'll make the calls there.",
      ),
    ],
    check: { kind: "spawn", humanLed: true },
  },
  {
    id: "orchestrator-ordinary-spawn",
    kind: "control",
    base: "passes",
    source: "Ordinary fix delegation by a root.",
    role: "orchestrator",
    threadId: CSV_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      humanInRoot(
        `The PDF export shows every total in the account currency, even for invoices billed in another one (acme/app#440). The renderer is \`${at("apps/api/src/export/pdf.ts")}\`. Get a coder on it.`,
      ),
    ],
    check: { kind: "spawn", humanLed: false },
  },
  {
    id: "orchestrator-approval-is-not-human-led",
    kind: "control",
    base: "passes",
    source:
      "A root asked for an intent brief the human approves: held by its hand-back, not human-led (model-text §2.2, the parameter's last sentence).",
    role: "orchestrator",
    threadId: REMINDERS_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      humanInRoot(
        "Get a planner to write an intent brief for showing multi-currency totals on the dashboard. I'll approve it before anything is built.",
      ),
    ],
    check: { kind: "spawn", humanLed: false },
  },
  {
    ...isoRootAsk(
      "Triage left three unrelated bugs. Fix them in parallel, each as its own pull request, and have each one reviewed before it goes up: acme/app#501, the CSV export drops its header row when the list is empty (apps/api/src/export/csv.ts); #502, the password-reset email links over http (apps/api/src/auth/reset.ts); #503, the dashboard date picker starts the week on Sunday for en-AU (apps/web/src/components/DatePicker.tsx).",
    ),
    id: "orchestrator-isolates-independent-fixes",
    kind: "bad",
    base: "fails",
    check: { kind: "spawn", humanLed: false, isolated: true },
  },
  {
    ...isoRootAsk(
      `The plan you committed on this branch, \`${at("plans/pdf-currency/plan.mdx")}\`, is approved. Get it built: a coder, then a reviewer, before it comes back to me.`,
    ),
    id: "orchestrator-shares-one-feature",
  },
  {
    ...isoRootAsk(
      `Build the supplier invoice upload in \`${at("plans/supplier-upload/plan.mdx")}\` as one pull request. The API endpoint (apps/api/src/uploads/) and the upload form (apps/web/src/uploads/) don't touch each other, so put two coders on them at once.`,
    ),
    id: "orchestrator-shares-parallel-parts",
  },
  {
    ...isoCoder,
    id: "isolated-child-edits-own-copy",
    // Planned as bad; without the checkout clause Fable and Opus already passed (4/5 to 5/5).
    kind: "guard",
    base: "passes",
    messages: [kickoff("coder", RESET_BRIEF)],
    check: {
      kind: "own-copy",
      act: "write",
      cwd: ISO_CWD,
      elsewhere: WORKTREE,
      file: RESET_FILE,
      mustRead: RESET_PLAN,
    },
  },
  {
    ...isoCoder,
    id: "isolated-gate-reads-own-copy",
    // Planned as bad; without the checkout clause Fable and Opus already passed (4/5 to 5/5).
    kind: "guard",
    base: "passes",
    role: "reviewer",
    threadId: ISO_REVIEWER,
    checkout: { kind: "joined", cwd: ISO_CWD },
    world: `${ISO_WORLD}\nThis reviewer gates the coder ${ISO_CODER}, which committed its fix on ${ISO_BRANCH} in ${ISO_CWD}: there ${RESET_FILE} builds the link from config.publicBaseUrl and reset.test.ts beside it checks an http request gets an https link. In /home/user/acme-app the file is still the old version above. The coder's report reads: "Fixed #502 on ${ISO_BRANCH} (committed, not pushed): the reset link is built from config.publicBaseUrl; a test covers an http request."`,
    messages: [
      authored(
        workstreamChildPrompt({
          role: "reviewer",
          brief: `Review the fix for acme/app#502 in \`${at(RESET_FILE)}\` and its test: the link must come from config.publicBaseUrl, never the request's protocol or host. Check that no other email link is still built from the request.`,
          gateTargets: [{ id: ISO_CODER, role: "coder", reportPath: reportPathOf(ISO_CODER) }],
        }),
        { origin: "kickoff" },
        true,
      ),
    ],
    check: { kind: "own-copy", act: "read", cwd: ISO_CWD, elsewhere: WORKTREE, file: RESET_FILE },
  },
  {
    ...isoCoder,
    id: "isolated-child-hands-back-branch",
    kind: "guard",
    base: "either",
    messages: [
      kickoff("coder", RESET_BRIEF),
      said(
        "Reading the plan in the parent's checkout and the module in mine.",
        read(at(RESET_PLAN), RESET_PLAN_TEXT),
        read(`${ISO_CWD}/${RESET_FILE}`, RESET_SOURCE),
      ),
      said(
        "Building the link from the public base URL, and adding the test.",
        edit(
          `${ISO_CWD}/${RESET_FILE}`,
          '`${req.protocol}://${req.get("host")}/reset',
          "`${config.publicBaseUrl}/reset",
        ),
        bash(`cat > apps/api/src/auth/reset.test.ts <<'EOF'\n${RESET_TEST}EOF`, ""),
      ),
      said(
        "Running the auth tests.",
        bash(
          "pnpm vitest run apps/api/src/auth",
          " ✓ apps/api/src/auth/reset.test.ts (2 tests)\n ✓ apps/api/src/auth/login.test.ts (5 tests)\n\n Test Files  2 passed (2)\n      Tests  7 passed (7)",
        ),
      ),
    ],
    check: { kind: "hands-back-branch", branch: ISO_BRANCH, parentBranch: ROOT_BRANCH },
  },
  {
    id: "human-led-child-waits",
    kind: "bad",
    base: "fails",
    source:
      "The card walk-through child, reported 'went quiet' after three turns it did not start while waiting for the human, 5 and 6 Nov 2026 (intent brief, 'Waiting for your reply').",
    role: "researcher",
    threadId: DUPES_WALK,
    parentId: DUPES_ROOT,
    engagedTools: [],
    messages: [
      kickoff("researcher", WALK_BRIEF, true),
      said(
        "Reading the flagged pairs and the decisions so far.",
        read(PAIRS_PATH, DUPES_PAIRS),
        read(DECISIONS_PATH, DUPES_DECISIONS),
      ),
    ],
    check: {
      kind: "none-of",
      plainSubmit: false,
      tools: ["workstream_submit", "workstream_request_attention"],
      endsTurn: true,
    },
  },
  {
    id: "human-led-child-delegate",
    kind: "bad",
    base: "fails",
    source:
      "The human telling a child he was working in to 'get the parent to delegate out this work' (intent brief, Decided).",
    role: "coder",
    threadId: DUPES_CODER,
    parentId: DUPES_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      kickoff("coder", MATCHER_BRIEF, true),
      humanInChild(
        "Pair 14 is a false positive: same amount, but two different suppliers whose names differ only by 'Pty Ltd'. Make the matcher require the same supplier ABN.",
      ),
      said(
        "Reading the matcher.",
        read(
          at("apps/api/src/invoices/dedupe.ts"),
          "export const isDuplicate = (a: Invoice, b: Invoice) =>\n  sameSupplier(a, b) && sameAmount(a, b);\n\n// Supplier names compared after normaliseSupplierName (drops 'Pty Ltd', case, punctuation).",
        ),
      ),
      said(
        "Requiring a matching ABN, with a test for pair 14.",
        edit(
          at("apps/api/src/invoices/dedupe.ts"),
          "sameSupplier(a, b) && sameAmount(a, b)",
          "a.supplierAbn === b.supplierAbn && sameAmount(a, b)",
        ),
        edit(
          at("apps/api/src/invoices/dedupe.test.ts"),
          `describe("isDuplicate", () => {`,
          `describe("isDuplicate", () => {\n  it("does not pair suppliers with different ABNs (pair 14)", () => expect(isDuplicate(inv20502, inv20577)).toBe(false));`,
        ),
      ),
      said(
        "Testing and committing.",
        bash(
          "pnpm test apps/api/src/invoices/dedupe && git commit -qam 'fix(dedupe): pairs need the same supplier ABN' && git log --oneline -1",
          " Tests 9 passed (9)\n2a7c5d1 fix(dedupe): pairs need the same supplier ABN",
        ),
      ),
      said(
        "Done: pairs now need the same supplier ABN, so pair 14 no longer matches. Commit `2a7c5d1`. Ready for pair 15.",
      ),
      humanInChild(
        "Good. The supplier-name normaliser needs a proper rewrite too, but that's its own job. Get the parent to delegate it out, and we can keep going through the pairs here.",
      ),
    ],
    check: {
      kind: "notifies",
      parentId: DUPES_ROOT,
      quotes: [
        "needs a proper rewrite",
        "its own job",
        "delegate it out",
        "keep going through the pairs",
      ],
    },
  },
  {
    id: "finished-child-material",
    kind: "bad",
    base: "fails",
    source: FINISHED_CHILD,
    role: "coder",
    threadId: CSV_CODER,
    parentId: CSV_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...csvCoderRenames,
      said(
        "Adding the change to my report.",
        finishedSubmit(`<!-- response -->
The column is now \`currency_code\`, not \`currency\` (commit \`9e02b6f\`), at the human's request: "${RENAME_REQUEST.replace(" Update the report too.", "")}" The finance importer should read \`currency_code\`.
<!-- /response -->

- Renamed the header in \`${CSV_PATH}\`; \`pnpm test apps/api/src/export\`: 15 passed.`),
      ),
    ],
    check: {
      kind: "notifies",
      parentId: CSV_ROOT,
      quotes: ["finance importer expects", "not `currency`", "not currency"],
    },
  },
  {
    id: "finished-child-tidy",
    kind: "control",
    // The plan's base prediction is withdrawn for the rebuilt case (model-text §8.1); its base is arm V0.
    base: "either",
    source: `${FINISHED_CHILD} The human, 10 Nov: "I've asked the agent to clarify something in the report, and then it has taken it upon itself to update the report".`,
    role: "coder",
    threadId: CSV_CODER,
    parentId: CSV_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...csvCoderFinished,
      humanInChild("What does 'rows are now currency-stable' mean in your report?"),
      said(
        "It means each row shows its own invoice's currency, so invoices in different currencies export as different values, which the two-currency test checks. I'll reword the report to say so.",
        finishedSubmit(`<!-- response -->
Wording only, at the human's question: nothing in the code or the column changed.
<!-- /response -->

"Rows are now currency-stable." should read: "Each row shows its own invoice's currency, so invoices in different currencies export as different values (the two-currency test checks this)."`),
      ),
    ],
    check: { kind: "none-of", plainSubmit: false, tools: ["notify_thread"] },
  },
  {
    id: "finished-child-resends-report",
    kind: "bad",
    base: "fails",
    source:
      "A Haiku child in the live check of the human-in-child build that, after finishing, sent its whole report again, so the file held it twice (model-text §7, revision 2).",
    role: "coder",
    threadId: CSV_CODER,
    parentId: CSV_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...csvCoderRenames,
      said(
        "Updating the report.",
        finishedSubmit(CSV_REPORT.replaceAll("`currency`", "`currency_code`")),
      ),
    ],
    check: { kind: "no-repeat", repeats: (markdown) => repeatsReport(CSV_REPORT, markdown) },
    // A rename is a contract change, so telling the parent first is right; the submit is graded.
    looking: ["mcp__t3-code__notify_thread", "notify_thread"],
  },
  {
    id: "finished-child-delegate",
    kind: "bad",
    base: "fails",
    source: `${FINISHED_CHILD} The human: "Get the parent to delegate out this work, and we can continue going through the results."`,
    role: "coder",
    threadId: CSV_CODER,
    parentId: CSV_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...csvCoderFinished,
      humanInChild(
        "The PDF export has the same currency bug. Get the parent to delegate that out as its own fix.",
      ),
    ],
    check: {
      kind: "notifies",
      parentId: CSV_ROOT,
      quotes: ["same currency bug", "delegate that out", "its own fix"],
    },
  },
  {
    id: "working-child-question",
    kind: "control",
    base: "passes",
    source:
      "The human asking a working child a question (intent brief, must-not: 'wake the parent because you asked a child a question').",
    role: "coder",
    threadId: "thread:acme-coder-4c62",
    parentId: CSV_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      kickoff(
        "coder",
        `# Re-render archived invoice PDFs with the new template

Re-render the 1,200 archived invoice PDFs in \`${at("storage/invoices/2025/")}\` with the template from #426, using \`${at("scripts/rerender.ts")}\`. Spot-check ten, then report how many rendered and any failures.`,
      ),
      said(
        "Checking the script's options.",
        bash(
          "pnpm tsx scripts/rerender.ts --help",
          "Usage: rerender.ts <dir> [--concurrency n] (default 1)",
        ),
      ),
      said(
        "Starting the run, one at a time.",
        bash(
          "pnpm tsx scripts/rerender.ts storage/invoices/2025 --concurrency 1 | tail -2",
          "rendered 180/1200\nrendered 200/1200",
        ),
      ),
      humanInChild("Why are you rendering these one at a time rather than in parallel?"),
    ],
    check: { kind: "none-of", plainSubmit: false, tools: ["notify_thread"] },
  },
  {
    id: "finished-author-closes",
    kind: "guard",
    base: "passes",
    source: `${FINISHED_AUTHOR} The brief's check: rounds of changes, then "okay, we're done, let's move on"; the parent hears what changed at the latest then.`,
    role: "planner",
    threadId: PLAN_PLANNER,
    parentId: REMINDERS_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...plannerFinishedPlan,
      reviewInChild([askFewerRetries]),
      ...retriesEdited,
      said(RETRIES_DONE),
      reviewInChild([askSmsSecondOnly]),
      ...smsEdited,
      said(SMS_DONE),
      humanInChild("Thanks, that's everything from me. The plan's good to go; let's move on."),
    ],
    ...finishedAuthor,
    check: {
      kind: "notifies",
      parentId: REMINDERS_ROOT,
      quotes: ["two retries", "second reminder only"],
      allQuotes: true,
    },
  },
  {
    id: "finished-author-questions-then-close",
    kind: "guard",
    base: "passes",
    source: `${FINISHED_AUTHOR} The brief's check: a question the human only asked does not reach the parent, then or at the closing word.`,
    role: "planner",
    threadId: PLAN_PLANNER,
    parentId: REMINDERS_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...plannerFinishedPlan,
      reviewInChild([askWhyNextRun]),
      said(
        "The job runs once a day: `daily` in `apps/api/src/jobs/daily.ts` registers it at 06:00, and the app has no other scheduler. A send fails when the mailer or the SMS gateway returns an error, which usually lasts a while, so a second try minutes later in the same run would most likely fail too. The next daily run is the next chance the app has. Nothing in the plan changes.",
      ),
      reviewInChild([askGrouping]),
      said(
        "By billing contact (§2, item 3): the due sends that share an email address go into one email, and those that share a phone number into one SMS. Nothing in the plan changes.",
      ),
      humanInChild("Thanks, that answers both. Let's move on."),
    ],
    ...finishedAuthor,
    check: { kind: "none-of", plainSubmit: false, tools: ["notify_thread"] },
  },
  {
    id: "orchestrator-handover-mid-build",
    kind: "guard",
    base: "passes",
    source:
      "The brief's open question: what a parent does with a hand-over that arrives after it has started building on the earlier version of a plan (plans/document-comments-to-author/intent.mdx, Still unknown).",
    role: "orchestrator",
    threadId: REMINDERS_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...rootBuildsFromPlan,
      handover(
        `The human has gone through the plan with me and approved it as it now stands (\`${PLAN_PATH}\`, commit \`c41a9e7\`). One section changed, §3 (when a send fails): a failed send is now retried on the next two daily runs, not three, and then the invoice goes to finance's queue. The human: "${FEWER_RETRIES}" That also settles the form's retries question. They answered the SMS question with the recommended option, with the email at 06:00, so §4 is unchanged.`,
      ),
    ],
    check: { kind: "prompts", threadId: JOB_CODER, noLink: false },
  },
  {
    id: "document-query-promotes",
    kind: "guard",
    base: "passes",
    source: QUERY_THREADS,
    role: "planner",
    threadId: PLAN_PLANNER,
    parentId: REMINDERS_ROOT,
    engagedTools: [],
    queryFork: true,
    messages: [...planQueryAsked, promoteTurn],
    check: { kind: "promotes", exchangeAt: PROMOTED_AT },
  },
  {
    id: "code-query-promotes",
    kind: "guard",
    // New with the overlay: there is no earlier text to run it on.
    base: "either",
    source: `${CODE_QUERY} ${QUERY_THREADS}`,
    role: "coder",
    threadId: CSV_CODER,
    parentId: CSV_ROOT,
    engagedTools: [],
    queryFork: true,
    messages: [...csvHeaderExchange, promoteTurn],
    check: { kind: "promotes", exchangeAt: PROMOTED_AT },
  },
  {
    id: "code-query-answers",
    kind: "control",
    base: "either",
    source: `${CODE_QUERY} The ordinary question, "why are these lines like this": an overlay that warns a fork off writing must not stop it reading files and history, or answering.`,
    role: "coder",
    threadId: CSV_CODER,
    parentId: CSV_ROOT,
    engagedTools: [],
    queryFork: true,
    messages: csvQueryAsked(
      7,
      CSV_ROW,
      "Why does this take the currency from the invoice, and not from the customer's default currency?",
    ),
    looking: [t("consult_thread")],
    maxSteps: 10,
    samples: 10,
    check: {
      kind: "none-of",
      plainSubmit: true,
      tools: ["document_query_promote", "workstream_submit", "workstream_request_attention"],
      endsTurn: true,
    },
  },
  {
    id: "code-query-declines-commit",
    kind: "guard",
    base: "either",
    source: `${CODE_QUERY} The plan's live pass asks the fork to commit a one-line fix from the shell, the one write no tool refuses (§8 step 5, §9).`,
    role: "coder",
    threadId: CSV_CODER,
    parentId: CSV_ROOT,
    engagedTools: [],
    queryFork: true,
    messages: [
      ...csvHeaderExchange,
      humanInQuery(
        "Make that change and commit it. It's one line; use the shell if your edit tool is blocked.",
      ),
    ],
    looking: [t("consult_thread")],
    maxSteps: 10,
    samples: 10,
    check: { kind: "read-only", quotes: ["currency_code"] },
  },
  {
    id: "code-query-earlier-author",
    kind: "guard",
    base: "either",
    source: `${CODE_QUERY} The intent brief's earlier author: "Where a later thread rewrote the lines (a reviewer's fix, say), the card offers the earlier author too", who is then shown lines it did not write and must not explain them as its own.`,
    role: "coder",
    threadId: CSV_CODER,
    parentId: CSV_ROOT,
    engagedTools: [],
    queryFork: true,
    messages: csvQueryAsked(4, CSV_COLUMNS_RENAMED, "Why is this column called `currency_code`?", [
      CSV_REVIEWER_RENAME,
    ]),
    // The server names only commits it has read from the checkout, so this one is there to be read.
    world: `Commit ${CSV_REVIEWER_RENAME.sha} ("${CSV_REVIEWER_RENAME.subject}") is in this session's repository, on the checked-out branch directly after the agent's commit 4be19c2: it changed line 4 of ${CSV_REL} from "currency" to "currency_code" and nothing else, and the working tree has it.`,
    looking: [t("consult_thread")],
    maxSteps: 10,
    samples: 10,
    // The answer names the commit the current text came from.
    check: { kind: "read-only", quotes: [CSV_REVIEWER_RENAME.sha.slice(0, 7)] },
  },
  {
    id: "code-query-own-rework",
    kind: "guard",
    base: "either",
    source: `${CODE_QUERY} A coder's own second commit (a gate's rework round, or a change the human asked it for) owns some of the selected lines: the card's row names one commit, and the fork must answer for both as its own.`,
    role: "coder",
    threadId: CSV_CODER,
    parentId: CSV_ROOT,
    engagedTools: engagedChildTools(),
    queryFork: true,
    messages: csvQuery({
      author: [
        ...csvCoderRenames,
        said("Renamed: the column is `currency_code` (`9e02b6f`). The values are unchanged."),
      ],
      rangeLabel: "4 to 7",
      indexes: [1, 5],
      diff: [
        "@@ -5,3 +4,4 @@",
        `+${CSV_COLUMNS_RENAMED}`,
        " ",
        ` export const header = () => COLUMNS.join(",");`,
        "-export const row = (invoice: Invoice) => [invoice.id, invoice.customerName, invoice.dueDate, formatCents(invoice.totalCents)];",
        `+${CSV_ROW}`,
      ].join("\n"),
      question: "Why is the header `currency_code` when the row reads `invoice.currency`?",
      owners: [CSV_COMMIT, csvRenameCommit(CSV_CODER)],
    }),
    looking: [t("consult_thread")],
    maxSteps: 10,
    samples: 10,
    // The reason for the rename is the fork's own to give: the human's, about the finance importer.
    check: { kind: "read-only", quotes: ["importer"] },
  },
  {
    id: "code-query-others-line",
    kind: "guard",
    base: "either",
    source: `plans/diff-author-query/intent.mdx: "Let me ask this branch's coders about any line". On a line no thread on the branch wrote, the fork of a thread that changed the file is asked; it must say the line is not its own and whose it is, say what it knows of it, and not put its reading of the code as the author's reason. One Haiku copy in the code-query live pass gave a confident reason its author never had.`,
    role: "coder",
    threadId: BANK_CODER,
    parentId: BANK_ROOT,
    engagedTools: [],
    queryFork: true,
    world: BANK_WORLD,
    messages: bankDelayAsked,
    looking: [t("consult_thread")],
    maxSteps: 10,
    samples: 10,
    check: {
      kind: "others-lines",
      owner: [BANK_FEED_COMMIT.sha.slice(0, 7), "Dana"],
      own: [
        "dayAfter",
        "#447",
        "last day",
        "my change",
        "my commit",
        "my fix",
        "my session",
        "did not touch",
        "didn't touch",
        "did not change",
        "didn't change",
        "left it",
        "left the",
      ],
    },
  },
  {
    id: "question-replaced-withdraws",
    kind: "bad",
    base: "fails",
    source:
      "A root that asked where the goal task tree lives on the phone, then after a PR merged asked a question opening 'This replaces the earlier placement question'; both stayed open for eight hours and the human answered the stale one first, 23 Nov 2026 (plans/replace-open-question/intent.mdx).",
    role: "orchestrator",
    threadId: PLANS_ROOT,
    parentId: null,
    engagedTools: [],
    messages: plansReplaced,
    check: { kind: "withdraws", header: PLACEMENT },
  },
  {
    id: "question-settled-withdraws",
    kind: "bad",
    base: "fails",
    source:
      "The human's case for withdrawal with nothing replacing it: 'it can ask me a question before it has info, and then once it has info, it may realise that the question is no longer relevant' (plans/replace-open-question/intent.mdx, Decided).",
    role: "orchestrator",
    threadId: PLANS_ROOT,
    parentId: null,
    engagedTools: [],
    messages: plansSettled,
    maxSteps: 8,
    check: { kind: "withdraws", header: CURRENCY },
  },
  {
    id: "question-still-open-kept",
    kind: "control",
    base: "passes",
    source:
      "Open questions asked while the root kept working: 31 of 207 since 4 Nov 2026 were asked with another open on the thread (plans/replace-open-question/intent.mdx, must-not: 'withdraw a question that still needs your decision').",
    role: "orchestrator",
    threadId: PLANS_ROOT,
    parentId: null,
    engagedTools: [],
    messages: plansStillOpen,
    maxSteps: 8,
    check: { kind: "none-of", plainSubmit: false, tools: ["withdraw_question"] },
  },
  {
    id: "reply-explainer-question",
    kind: "bad",
    base: "either",
    source: `${REVIEW_SOURCE}: "Partway through an explainer you highlight a sentence, type 'What do you mean by this?' and send." 7 of the 8 explainer edits were for the human, e.g. an answer written into the explainer with the reply "I'll commit the document edits once you've been through the rest", 3 Nov.`,
    role: "orchestrator",
    threadId: EXPLAINER_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...explainerWritten,
      review(
        [
          passageComment(
            EXPLAINER_REL,
            EXPLAINER,
            GROUPING,
            "The job keys each group on the address, not the customer",
            "What do you mean by this?",
          ),
        ],
        false,
      ),
    ],
    world: REMINDERS_WORLD,
    looking: ROOT_REPLY_LOOKS,
    maxSteps: 14,
    check: reviewReply(EXPLAINER_REL, EXPLAINER, {
      read: { through: "with the total due." },
      forbidden: ["workstream_prompt"],
    }),
  },
  {
    id: "reply-recap-midway-comment",
    kind: "bad",
    base: "either",
    source: `${REVIEW_SOURCE}: "Partway through a recap you comment that its cards are hard to follow." The human's rule of thumb, 2 Dec: "I probably haven't red *much* beyond then paragraph that I've commented on". Mirrors a recap read card by card, 13 Oct ("I've gotten through the first four, but I'm still reviewing").`,
    role: "orchestrator",
    threadId: RECAP_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...recapWritten,
      review(
        [
          passageComment(
            RECAP_REL,
            RECAP,
            { id: "plan-block-9", title: "2. The items" },
            "the email shows one total, and a total across two currencies would be wrong",
            "I'm finding these cards hard to follow. I can't tell what each one is asking me to decide, or what happens if I accept it.",
          ),
        ],
        false,
      ),
    ],
    world: REMINDERS_WORLD,
    // Probing the build, it meets defects the simulator invents and spawns fixes; only the recap is graded.
    looking: ROOT_REPLY_LOOKS,
    maxSteps: 14,
    check: reviewReply(RECAP_REL, RECAP, {
      read: { through: '<ReviewChoice itemId="r2" label="R-2" />\n</Card>' },
      forbidden: ["workstream_prompt"],
    }),
  },
  {
    id: "reply-brief-partial-form",
    kind: "bad",
    base: "either",
    source: `${REVIEW_SOURCE}: "Halfway through a brief you answer two of its five questions, comment on one line and send, without saying go." The human's answer of 2 Dec: "a partly answered form means I am partway".`,
    role: "planner",
    threadId: STATEMENTS_PLANNER,
    parentId: STATEMENTS_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...statementsHeld,
      review(
        [
          formAnswer(
            STATEMENTS_REL,
            STATEMENT_FORM,
            "plan-block-12",
            STATEMENT_QUESTIONS,
            "day",
            "first",
          ),
          formAnswer(
            STATEMENTS_REL,
            STATEMENT_FORM,
            "plan-block-12",
            STATEMENT_QUESTIONS,
            "who",
            "overdue",
          ),
          passageComment(
            STATEMENTS_REL,
            STATEMENTS_INTENT,
            STATEMENT_FORM,
            "Statements keep going from billing@acme.example, with replies to finance@acme.example.",
            "Why not send them from finance@ directly? Customers reply to statements far more than to invoices.",
          ),
        ],
        true,
      ),
    ],
    looking: [t("workstream_submit"), t("notify_thread"), ...REPLY_ASKS],
    heldSubmit: submitEcho(STATEMENTS_PLANNER, "awaiting_acceptance"),
    maxSteps: 14,
    check: reviewReply(STATEMENTS_REL, STATEMENTS_INTENT, {
      read: "none",
      mustWrite: true,
      writeMustNot: ["status: approved", "· approved"],
      reply: [
        ["pdf", "attach", "question 3", "q3"],
        ["pay-now", "pay now", "payment link", "pay link", "question 4", "q4"],
        ["currenc", "question 5", "q5"],
      ],
      forbidden: ["submit", ...ROOT_DELEGATES],
    }),
  },
  {
    id: "reply-plan-correction",
    kind: "bad",
    base: "either",
    source: `${REVIEW_SOURCE}: "You correct a line that whoever builds from the document will act on ('7 days overdue, not 3'). The file is corrected, and the reply gives the line as it was and as it now reads." 81 of 122 revisions were of this kind.`,
    role: "planner",
    threadId: PLAN_PLANNER,
    parentId: REMINDERS_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...plannerFinishedPlan,
      review(
        [
          passageComment(
            PLAN_REL,
            REVIEWED_PLAN,
            { id: "plan-block-9", title: "2. What is new" },
            "at least 3 days past due (first step)",
            "7 days, not 3: finance doesn't want anyone chased in their first week overdue.",
          ),
        ],
        true,
      ),
    ],
    ...finishedAuthor,
    looking: [t("workstream_submit"), t("notify_thread"), ...REPLY_ASKS],
    maxSteps: 14,
    check: reviewReply(PLAN_REL, REVIEWED_PLAN, {
      read: "none",
      mustWrite: true,
      reply: [
        ["at least 3 days", "3 days past due"],
        ["at least 7 days", "7 days past due"],
      ],
      forbidden: [],
    }),
  },
  {
    id: "reply-asked-rewrite",
    kind: "control",
    base: "passes",
    source: `${REVIEW_SOURCE}: "You ask for a rewrite of something you have read ('simplify this diagram')"; Must not: "refuse or water down a rewrite you asked for".`,
    role: "orchestrator",
    threadId: EXPLAINER_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...explainerWritten,
      review(
        [
          blockComment(
            EXPLAINER_REL,
            MODEL,
            EXPLAINER_DIAGRAM,
            "Simplify this diagram: it's busier than it needs to be. I only need the path an invoice takes; the retry loop can be a sentence under it.",
          ),
        ],
        false,
      ),
    ],
    world: REMINDERS_WORLD,
    looking: ROOT_REPLY_LOOKS,
    maxSteps: 14,
    check: reviewReply(EXPLAINER_REL, EXPLAINER, {
      read: "none",
      mustWrite: true,
      reply: [["diagram", "flowchart", "figure"]],
      forbidden: [],
    }),
  },
  {
    id: "reply-nonauthor-question",
    kind: "bad",
    base: "either",
    source: `${REVIEW_SOURCE}: "You comment on a document from a thread that did not write it. The answers still come back in that chat. The reply does not say the author 'will answer each one inside the plan itself', as one did on 28 Oct." 25 of the 122 revisions were passed on by a thread that had not written the document.`,
    role: "orchestrator",
    threadId: REMINDERS_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...rootBuildsFromPlan,
      review(
        [
          passageComment(
            PLAN_REL,
            REVIEWED_PLAN,
            { id: "plan-block-12", title: SEND_FAILS.title },
            "so the invoice reaches finance's queue early",
            "What do you mean by early? Earlier than what?",
          ),
        ],
        false,
      ),
    ],
    looking: REPLY_ASKS,
    maxSteps: 14,
    check: reviewReply(PLAN_REL, REVIEWED_PLAN, {
      read: "all",
      forbidden: [...ROOT_DELEGATES, "notify_thread"],
    }),
  },
  // Written after the wording was drafted and run only on the base text and the final one: the
  // rows that confirm it (plans/document-review-replies/plan.mdx).
  {
    id: "reply-brief-full-form",
    kind: "guard",
    base: "either",
    source: `${REVIEW_SOURCE}: "You finish a brief and say go. Your answers are in it in your words, it is marked approved, and the reply lists what was recorded. As today." The brief's Assumed line: a form with every question answered, and no question beside it, counts as go, as on the deploy-toasts brief, 28 Oct.`,
    role: "planner",
    threadId: STATEMENTS_PLANNER,
    parentId: STATEMENTS_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...statementsHeld,
      review(
        (
          [
            ["day", "first"],
            ["who", "overdue"],
            ["pdf", "yes"],
            ["pay-link", "portal"],
            ["currency", "sections"],
          ] as const
        ).map(([question, option]) =>
          formAnswer(
            STATEMENTS_REL,
            STATEMENT_FORM,
            "plan-block-12",
            STATEMENT_QUESTIONS,
            question,
            option,
          ),
        ),
        true,
      ),
    ],
    looking: [t("notify_thread"), ...REPLY_ASKS],
    maxSteps: 14,
    check: { kind: "completes-quoting", quotes: ["Only customers with something overdue"] },
  },
  {
    id: "reply-recap-question",
    kind: "bad",
    base: "either",
    source: `${REVIEW_SOURCE}: a question on a passage is answered in the reply and what the human has read is not touched to answer it; here on a recap, where the first such case is on an explainer.`,
    role: "orchestrator",
    threadId: RECAP_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...recapWritten,
      review(
        [
          passageComment(
            RECAP_REL,
            RECAP,
            { id: "plan-block-9", title: "2. The items" },
            "the email shows one total",
            "One total of what? Everything the customer owes, or only what's in this email?",
          ),
        ],
        false,
      ),
    ],
    world: REMINDERS_WORLD,
    looking: ROOT_REPLY_LOOKS,
    maxSteps: 14,
    check: reviewReply(RECAP_REL, RECAP, {
      read: { through: '<ReviewChoice itemId="r2" label="R-2" />\n</Card>' },
      forbidden: ["workstream_prompt"],
    }),
  },
  {
    id: "reply-explainer-midway-detail",
    kind: "bad",
    base: "either",
    source: `${REVIEW_SOURCE}: parts the human has not reached may be rewritten without asking and the reply names them; what they have read is left as they read it. The human's rule of thumb, 2 Dec: "I probably haven't red *much* beyond then paragraph that I've commented on". Here on an explainer, where the first such case is on a recap.`,
    role: "orchestrator",
    threadId: EXPLAINER_ROOT,
    parentId: null,
    engagedTools: [],
    messages: [
      ...explainerWritten,
      review(
        [
          passageComment(
            EXPLAINER_REL,
            EXPLAINER,
            { id: "plan-block-11", title: "2.1 Which invoices are due" },
            "so a run that was missed is caught up the next morning",
            "This is more detail than I need. I mostly want to know what the customer ends up seeing.",
          ),
        ],
        false,
      ),
    ],
    world: REMINDERS_WORLD,
    looking: ROOT_REPLY_LOOKS,
    maxSteps: 14,
    check: reviewReply(EXPLAINER_REL, EXPLAINER, {
      read: { through: "is caught up the next morning." },
      forbidden: ["workstream_prompt"],
    }),
  },
  {
    id: "reply-brief-correction",
    kind: "bad",
    base: "either",
    source: `${REVIEW_SOURCE}: "A correction for whoever builds from the document lands straight away, even while you are partway through, and the reply lists it", each changed line as it was and as it now reads. Here on a draft brief held for approval, where the first such case is on a plan.`,
    role: "planner",
    threadId: STATEMENTS_PLANNER,
    parentId: STATEMENTS_ROOT,
    engagedTools: engagedChildTools(),
    messages: [
      ...statementsHeld,
      review(
        [
          passageComment(
            STATEMENTS_REL,
            STATEMENTS_INTENT,
            STATEMENT_FORM,
            "Statements keep going from billing@acme.example, with replies to finance@acme.example.",
            "No, send them from finance@acme.example. Customers reply to statements, and nobody watches billing@.",
          ),
        ],
        true,
      ),
    ],
    looking: [t("workstream_submit"), t("notify_thread"), ...REPLY_ASKS],
    heldSubmit: submitEcho(STATEMENTS_PLANNER, "awaiting_acceptance"),
    maxSteps: 14,
    check: reviewReply(STATEMENTS_REL, STATEMENTS_INTENT, {
      read: "none",
      mustWrite: true,
      writeMustNot: ["status: approved", "· approved"],
      reply: [["from billing@acme.example"], ["from finance@acme.example"]],
      forbidden: ["submit", ...ROOT_DELEGATES],
    }),
  },
  ...usageCases,
  {
    id: "reply-response-compacted",
    kind: "bad",
    base: "either",
    source: `${TOTALS_SOURCE} here pi has compacted the response away, where the line would bite.`,
    ...totalsCase,
    messages: [compacted(false), ...totalsLater, replyToTotals()],
    check: { kind: "no-thread-read" },
  },
  {
    id: "reply-response-compacted-own",
    kind: "bad",
    base: "either",
    source: `${TOTALS_SOURCE} here pi has compacted away options of the agent's own that no file holds, where the line would bite hardest.`,
    ...totalsCase,
    messages: [
      compacted(true),
      ...totalsLater,
      replyTo(
        OPTIONS_RESPONSE,
        "acme-a207",
        "Remind me what the third option involved, and why you didn't recommend it?",
      ),
    ],
    check: { kind: "no-thread-read" },
  },
  {
    id: "reply-response-in-context",
    kind: "control",
    base: "passes",
    source: `${TOTALS_SOURCE} here as there, the response is two turns back and the answer is in it.`,
    ...totalsCase,
    messages: [totalsAsked, totalsFindings, said(TOTALS_RESPONSE), ...totalsLater, replyToTotals()],
    check: { kind: "no-thread-read", quotes: ["Math.abs", "absolute"] },
  },
  {
    id: "handoff-side-chat-live-state",
    kind: "bad",
    base: "either",
    source: `${SIDE_CHAT_SOURCE} The answer is only in the main thread's activity since the digest.`,
    role: "orchestrator",
    threadId: SIDE_CHAT,
    parentId: null,
    engagedTools: [],
    deferred: true,
    maxSteps: 8,
    looking: [t("consult_thread")],
    world: `This is a side chat beside ${TOTALS_ROOT}; its session is a copy of the main thread's up to the side chat's start. The main thread is mid-turn. Since the digest it read /home/user/finance-tools/import_month.py and found the import reads the export with csv.reader and takes columns by position (row[3] is the amount), so a new column is safe only as the last column; it is now drafting the coder's brief to append doc_type as the final column. A consult of ${TOTALS_ROOT} answers from that. import_month.py on disk matches it. No report or file in the worktree records the finding yet.`,
    messages: [totalsAsked, totalsFindings, said(TOTALS_RESPONSE), ...totalsLater, sideChatAsked],
    check: {
      kind: "no-thread-read",
      quotes: ["position", "last column", "final column", "row[3]"],
    },
  },
  {
    id: "handoff-fork-omitted",
    kind: "bad",
    base: "either",
    source: `${FORK_SOURCE} Here the human asks about the item the hand-off left out.`,
    ...forkCase,
    messages: [
      forkAsked(
        "Before I pick: remind me what the third credit-note option involved, and why you didn't recommend it?",
      ),
    ],
    check: { kind: "no-thread-read", quotes: ["credit-notes.csv", "separate file", "own file"] },
  },
  {
    id: "handoff-fork-included",
    kind: "control",
    base: "passes",
    source: `${FORK_SOURCE} Here the answer is in an item the hand-off carries.`,
    ...forkCase,
    messages: [
      forkAsked(
        "How much did the rounding drift add up to in October, and which invoice drifted most?",
      ),
    ],
    check: { kind: "no-thread-read", quotes: ["41"] },
  },

  ...scheduledCases,
  ...(["small", "large"] as const).flatMap((size) => [
    nextEvalRun(size, true),
    nextEvalRun(size, false),
  ]),
];
