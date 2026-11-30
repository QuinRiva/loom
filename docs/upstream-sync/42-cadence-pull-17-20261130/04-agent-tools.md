## 4. Agent tools and prompt text: a quiet pull, and durable workflows beside Loom's workstreams

Pull 16 was the pull where upstream's new tools could have reached Loom's
agents; pull 17 is not. Upstream added five agent tools and re-described six,
and none of the new ones is offered to a Loom thread: four land in toolkits
Loom already withholds whole, and the fifth belongs to a new toolkit the server
hides from every thread. No pull request or CI tool was added, so DL-2418 has
nothing to act on. No new upstream text reaches pi's system prompt. The
largest upstream feature in this area, durable workflows, is a Labs feature
that is off by default and runs beside Loom's workstreams without touching
them; it has one §8.1 row, informational, with a default that needs no work.
Evidence and commands: `.artifacts/pull17-measure/findings/agents.md`.

### 4.1 What upstream added

Swept by `Tool.make(...)` in `apps/server/src/mcp/toolkits/*/tools.ts` and by
`server.addTool(...)` in `McpHttpServer.ts`. Nothing removed or renamed.

| Tool | Toolkit | Who upstream offers it to | Reaches a Loom thread? | PRs |
| --- | --- | --- | --- | --- |
| `t3_workflow` | `WorkflowToolkit` (new) | outside MCP clients and the `t3 workflow` CLI only (`EnabledWhen: hiddenFromThreads`) | no: never listed to a thread session; unclassified in `families.ts`, so `families.test.ts` fails until S2a classifies it | #38882, #42008, #42506, #42517 |
| `t3_mcp_servers_read`, `t3_mcp_server_update` | `EnvironmentToolkit` | every agent; update needs a full-access or default caller | no: toolkit withheld whole | #45306, #45175 |
| `t3_thread_handoff` | `OrchestratorToolkit` | agents, while Linked environments is on (off on the cockpit) | no: toolkit withheld whole | #44774 |
| `t3_thread_import` | `ProjectToolkit` | linked environments calling each other only | no: toolkit withheld whole | #44774 |
| `tool_call` | none (`server.addTool`) | sessions sending `t3-tool-exposure: deferred-proxy` (Antigravity over ACP) | no: pi never sends the header, and pi calls only what it registered | #39362 |

Re-described: `t3_environment_read` (machine load, #44713),
`comment_on_issue` (Jira Service Management internal notes, #39942),
`pull_request_review` (approving needs `expectedHeadSha`), `tool_search`
(mentions `tool_call`), all withheld; and two Loom exposes, both in the
`browser` capability behind `tool_search`:

| Tool | Bytes before → after | What changed |
| --- | --- | --- |
| `preview_status` | 255 → 218 | shorter; adds "No tab (`tabId:null`): try `preview_open`" |
| `preview_dialog` | 169 → 128 | HTTP sign-in prompts are user-only and dismissed by `authChallengeId`, a new optional input |

Upstream's prose, taken as written. Net about −43 bytes, paid only on a turn
that loaded the browser tools.

### 4.2 Why nothing reaches Loom threads, and the two lines S2a writes

The two layers are as pull 16 §4.2 describes: the server lists a tool to a
thread only if its `EnabledWhen` allows it, and pi registers every listed tool
`deferred` unless a role keeps it resident or `UPSTREAM_WITHHELD_TOOLS` in
`apps/server/src/mcp/toolkits/workstream/families.ts` hides it. The withheld
list reads whole toolkits (`namesOf(...)`), so the four new tools in
Environment, Orchestrator and Project are withheld by construction, and
`PULL_REQUESTS` stays the nine pinned base names with the rest of the PR
toolkit filtered into the withheld list (18 tools at both ends; DL-2418).

`WorkflowToolkit` is the only new toolkit. With no action it is in no list,
so `families.test.ts` ("every registered tool is in exactly one of …") fails:
the leak cannot ship silently, and here there is no leak to ship, because the
server never lists `t3_workflow` to a thread. S2a classifies it as withheld:

```ts
import { WorkflowToolkit } from "../workflow/tools.ts";
// in UPSTREAM_WITHHELD_TOOLS, after MessageToolkit:
    // Pull 17 §4: outside clients and the CLI only (hiddenFromThreads); classification only.
    WorkflowToolkit,
```

`families.test.ts`: import it; add it to the "withholds exactly …" expected
list and title; add a pull 17 loop asserting `t3_workflow`,
`t3_mcp_servers_read`, `t3_mcp_server_update`, `t3_thread_handoff` and
`t3_thread_import` are withheld. Nothing else in Loom's tool prose changes,
and no role's tool list changes.

`agentContextBudget.json` (upstream's byte count of the tool list an outside
client sees) moves from 60,374 to 63,083 upstream; Loom's file says 60,460
because Loom narrows `t3_thread_search`'s schema (+86). Upstream now also
leaves out `hiddenFromThreads` and `linkedCallersOnly` tools. S1 (B.4)
resolves `AgentContextBudget.test.ts` by Rule U: both import sets, and both
filters chained, Loom's `LOOM_TOOL_DEFS` filter first; takes upstream's two
prompt values (Loom never changed them); S2a re-measures
`mcpToolListJsonBytes` (expected about 63,169). What a Loom turn actually
carries is Loom's `agentContextLimit.test.ts`: its upstream-tool component is
the nine pinned PR tools, unchanged, so its limits move only with
`AGENTS.md` (capped at 29,762 bytes; B.1 re-measures the merged file).

### 4.3 Upstream text that would reach a pi agent

Nothing an agent reads changes inside a pull, and this pull needs no hunk to
keep it so.

| Text | Where it enters | Does a Loom agent read it? | Resolution |
| --- | --- | --- | --- |
| Orchestration sections: `T3_CODE_ORCHESTRATION_SECTIONS` becomes `t3CodeOrchestrationSections(nativeSubagents)`, with new lines for `t3_thread_handoff` and `t3_mcp_server_update` | `packages/provider-core/src/server/orchestrationInstructions.ts`, read by Codex and Claude | no: upstream did not touch the import lines in `mcpExtensionSource.ts`, so Loom's deletion merged silently (trial l.2 is Loom's DL-905 comment) | Pre-ruled (§8.2, DL-905). Gate 1 greps the merged file for `ORCHESTRATION_INSTRUCTIONS` and `PULL_REQUEST_LINKING` |
| Sender note on agent-sent messages | `withMessageSenderNote`, unchanged | no: Loom's pi skip auto-merged (trial `ProviderTurnStartService.ts` l.1329 to 1333, `ProviderTurnControlService.ts` l.463) | Pre-ruled (DL-2074, DL-2416). Gate 2 reads both lines |
| Environment context chip: "To move this thread, pass this environmentId to t3_thread_handoff. For other work, link it if needed with t3_environment_link …" | `packages/shared/src/composerContextReferences.ts`, on a message carrying an environment chip | only with Linked environments on (off on the cockpit); names two withheld tools, as the old text named one | Taken as shipped (§8.2), like pull 16's reply projection |
| Machine load (#44713) | `t3_environment_read` | no: withheld | none |
| Workflow step correction ("call `t3_submit_output` now …") | `apps/server/src/workflows/workflowAgent.ts` | only with workflows on and a pi step | follow-up (§4.4) |

One conflicted hunk in `packages/provider-pi/src/server/mcpExtensionSource.ts`
(trial @503) is the tool-registration line, not text: upstream's alias stub
(`"Same as mcp__t3-code__…"`, #41779) against Loom's `promptSnippet` and
`promptGuidelines`. Rule U: upstream's `description` and `parameters` lines
with Loom's two marked lines between them (B.4). Loom's withheld-tool check
still sits before the alias logic (trial l.462 to 463, auto-merged), so a
withheld tool's alias stays hidden.

### 4.4 Durable workflows beside Loom's workstreams

**What it is.** A TypeScript file in `<T3 home>/workflows/` (on the cockpit
`~/.t3/cockpit/workflows`, absent today) that the server runs durably: each
step's result is stored, a restart resumes where the run left off. Steps can
run code, launch an agent thread on any provider (hidden from thread lists),
ask a person a question (choices, described choices, required reasons, a kind;
#42008, #42515), wait for a signal, start another workflow, or queue for a
named pool (#42518). A run can name its subject, an issue, PR, thread or URL,
and shows on that issue's or PR's panel (#42517). 69 commits, 54 new files,
no conflicts.

**Who starts one.** A person with `t3 workflow start` or the Workflows page;
a schedule (`every`, `daily`) or a webhook declared in the file; a new issue
or PR on the project's forge; an outside agent through `t3_workflow`. An agent
inside a thread is meant to use the CLI from its shell; no `t3` binary is on
the cockpit's path and no Loom prose mentions it.

**Off by default.** `workflowsEnabled` in server settings, default `false`,
not a `T3CODE_FEATURE_FLAGS` flag; the cockpit's settings have no such key.
While off nothing loads or runs, the command-palette entry and the issue and
PR blocks render nothing, and `t3_workflow` answers that workflows are off.
Migrations 110, 113 to 115 and 117 to 119 still create empty `workflow_*`
tables. "Mail" in migration 117 is the buffer of signals sent before a run
waits on them, with who sent each; nothing sends email.

**Where it shows when on.** Its own page (`/workflows`; a Workflows tab on
mobile) with Needs you, Running and All tabs. Needs you is that page's list
of runs waiting on a person, narrowed by question kind. It is not a sidebar
or inbox filter, and Loom's inbox (`rowAttentionOf`, attention flags) is
untouched. A step's thread carries an "Open run" row.

| Loom feature | Upstream's nearest | Difference Carl would see |
| --- | --- | --- |
| Workstreams (children, gates, reports) | a workflow chaining agent steps | a workstream is built by agents as they go and every child is a thread with its own row and report; a workflow is a script written in advance and its agent threads live inside the run |
| `ask_user_question` cards, `withdraw_question` (Loom #622) | a script's `ask`, and `withdraw` ending its wait (#42506) | different objects; no name collision; a workflow question never raises a Loom card or flag, it shows only on the Workflows page |
| Scheduled tasks | `every`/`daily` triggers and webhooks inside a workflow | complementary, as upstream's own guide says (one prompt on a timer: scheduled task; several stages: workflow); scheduled-task hooks route as before |
| Attention flags, inbox, snooze | none | a run waiting on Carl is invisible from Loom's inbox |

**Loom state.** No Loom table is touched (the new tables are `workflow_*`;
Loom's ledger is `1001+`). Threads gain two optional upstream fields,
`workflowRun` and `lineage.workflowStep`, set only on threads a workflow
launches; `ShellStream.ts` already drops such threads from lists through
`isListedThreadLineage`, so they stay out of Loom's sidebar with no Loom line.

**If Carl turns it on without further work**, two things misbehave: a pi
agent step that declares a typed result is told to call `t3_submit_output`,
which every Loom pi thread has withheld (`ThreadToolkit`), so the step fails
and the run pauses; and a question such a step's agent raises with
`ask_user_question` sits on a thread no list shows. Both are the follow-up
named in the §8.1 row, not merge work.

### 4.5 Who does what

| Session | Work |
| --- | --- |
| S1 server lane (B.4) | `mcpExtensionSource.ts` hunk @503 (Rule U); `AgentContextBudget.test.ts` two hunks (Rule U, filters chained); `agentContextBudget.json` takes upstream's two prompt values |
| Gate 1 | reads the three above; greps the merged `mcpExtensionSource.ts` for orchestration and PR-linking text (none expected) |
| S2a | `families.ts` and `families.test.ts` (§4.2); re-measures `mcpToolListJsonBytes`; runs `agentContextLimit.test.ts` against the merged `AGENTS.md` |
| Gate 2 | reads the pi sender-note skip lines in `ProviderTurnStartService.ts` and `ProviderTurnControlService.ts` |
| S4 | a root's tool list holds no `t3_workflow`, `t3_mcp_server*`, `t3_thread_handoff` or `t3_thread_import`; Settings → Labs shows Workflows off; the Workflows page is not offered in the command palette |
