## 4. Agent tools and prompt text: three new tools in a new toolkit, one `families.ts` line; pi's extension moves house

Upstream added three agent tools this week and dropped or renamed none:
`t3_widget_set`, `t3_widget_list` and `t3_widget_delete` (#56206, #56238,
#56597), agents making widgets for the user's phone Home Screen. They form a
new toolkit, `HomeWidgetToolkit`, and Loom's withhold list names toolkits, so
unlike pull 19's two tools they are **not** withheld with no edit: the cockpit
hides them today only because upstream serves the toolkit behind a server
feature flag that is off, and `families.test.ts` fails until the toolkit is
listed. The S1 core lane adds it to `UPSTREAM_WITHHELD_TOOLS` (DL-4011,
under DL-2511's standing rule; §4.2); S2a updates the hand-written list in
`families.test.ts`. What a Loom agent reads changes only in the scheduling
tools (`schedule_task` gains `sendMode`) and the two PR guide tools, all taken
as written (§4.4). The pull's real risk in this area is a move: #61862 took
pi's whole MCP extension out of `mcpExtensionSource.ts` into a new upstream
file, `mcpExtension.ts`, that merged with no Loom line, and every Loom
behaviour deciding what a pi agent sees (withheld tools hidden, Loom's tool
prose, DL-905's empty system-prompt hook, the long-call `post()`) sits on
Loom's side of one 757-line hunk whose upstream side is 5 lines (§4.3;
DL-4012, B.4, S1 pi lane; Gate 1 reads). Scheduled tasks gain a per-task send mode that
leaves Carl's four tasks exactly as they were (§4.5). Agent feedback now
defaults to "When I ask", withheld from pi (§4.6). Three §8.1 rows, one per
new tool, all recommending withhold. Commands: Appendix A, `tools`.

### 4.1 Tool names: three added, none dropped, one new toolkit

The README's sweep prints three `>` lines, all
`apps/server/src/mcp/toolkits/homeWidgets/tools.ts`, and no `<` line. The
other sweeps agree:

- every quoted `Tool.make("…"` in non-test files under `apps` and `packages`:
  99 at `$B`, 102 at `$U`, the difference exactly those three;
- toolkit directories under `apps/server/src/mcp/toolkits`: 18 then 19
  (`homeWidgets`); `McpHttpServer.ts` registration calls 17 then 19
  (`HomeWidgetToolkit`, and the new `servedToolkitRegistration` wrapper's own
  call, which makes a served tool without work-log copy fail to compile).

| Tool | What it does | Upstream's own gate | Withheld for Loom with no edit? | Exposed, what Carl would see |
| --- | --- | --- | --- | --- |
| `t3_widget_set` (#56206, #56238) | creates or replaces a widget (50 per environment at most): title, text, gauges, checklists, counters, rows, and buttons that open an https link, send a fixed prompt to the thread that set it, or run a scheduled task; a tap elsewhere opens that thread | the toolkit is registered only when the server starts with `T3CODE_FEATURE_FLAGS=home_widgets` (`McpHttpServer.ts` trial l.1657 to 1663; `packages/shared/src/FeatureFlags.ts` @U l.18, default off). No capability check in the handler (`McpToolAccess.writes`: refuses read-only clients and linked callers only) | **no.** Hidden on the cockpit only because the flag is absent (its unit, env file and live process carry no `T3CODE_FEATURE_FLAGS`); on a server with the flag on, every Loom thread would find it by `tool_search` | web: a "Home Screen widget" card in the thread saying widgets aren't supported on this platform; Loom's phone app (`apps/mobile`, the APK the deploy builds): "Home Screen widgets aren't supported in this app." Nothing reaches his Home Screen: only upstream's unreleased `apps/mobile-nitro` places widgets |
| `t3_widget_list` (#56206) | lists the environment's widgets with ids and content; read only | same | no | nothing visible |
| `t3_widget_delete` (#56206) | deletes a widget; its text says "only when the user asks" | same | no | nothing visible |

None of the brief's other agent-facing changes reaches a Loom thread; each
sits in a toolkit `UPSTREAM_WITHHELD_TOOLS` takes whole:

| Change | PR | Tool (toolkit) |
| --- | --- | --- |
| archived threads in `t3_thread_list` (`archived`, `archivedAt`) | #61511 | Orchestrator |
| rename an environment (`environmentName`) | #61506 | `t3_environment_preferences_update` (Environment) |
| agents arrange sidebar thread rows (`sidebarRowLayout`) | #45791 | `t3_theme_read`, `t3_theme_set` (Theme, DL-2416) |
| PR stacks merge in one call; `pull_request_create` `stack: false` | #57042 | `pull_request_merge`, `pull_request_create` (PR toolkit beyond the nine pinned, DL-2418) |
| find a launched thread by `clientRequestId` | #57518, #59312 | `t3_thread_list` (Orchestrator), `t3_thread_launch` (Project) |
| agent feedback in Settings → Maintenance, "When I ask" by default | #59791, #59839 | `t3_feedback` (Feedback, DL-2416); §4.6 |
| snooze a thread with no end | #56180 | `t3_thread_configure` (Thread) |
| other threads' messages as `t3_thread_read` references | #59220, #59238 | none: `NotificationMailbox.ts`, only for sessions with `prefersMessageReferences`, which the Codex adapter alone sets |

### 4.2 The one edit `families.ts` needs, and why

`UPSTREAM_WITHHELD_TOOLS` (trial `families.ts` l.151 to 172) is
`namesOf(OrchestratorToolkit, …, WorkflowToolkit)` plus the PR toolkit beyond
its pinned nine. Pi's bridge registers a catalogue tool `hidden` when its name
is in `T3_LOOM_HIDDEN_TOOLS` (`withheldFrom(roleTools)`, set by
`loom/prompt/sessionComposerLive.ts` l.85), and otherwise `deferred` behind
`tool_search`. It is a deny-list: a toolkit Loom does not name is exposed.
The comment "a tool upstream adds to these toolkits is withheld by
construction" holds for pull 19's kind of addition, not for a new toolkit.
`families.test.ts`'s partition test (l.63 to 95) imports every
`toolkits/*/tools.ts`, so it fails after the merge whatever the flag says.

Resolution (DL-4011, under DL-2511; S1 core lane for `families.ts`, a
Loom-only file; S2a for the test):

- `apps/server/src/mcp/toolkits/workstream/families.ts`: add
  `import { HomeWidgetToolkit } from "../homeWidgets/tools.ts";` after
  `FeedbackToolkit`'s import (l.10), and `HomeWidgetToolkit,` after
  `WorkflowToolkit,` (l.167) in `UPSTREAM_WITHHELD_TOOLS`, under
  `// Pull 20 §4: phone Home Screen widgets (DL-2511).`
- `families.test.ts` (S2a): if PR #727 has not landed, import it and add it
  to the hand list in "withholds exactly upstream's …" (l.130 to 142), and to
  that test's title. If #727 has landed, nothing: #727 deletes that case and
  keeps the partition test, which the `families.ts` line alone satisfies.

Everything else in this area merged with no edit: `families.ts`,
`families.test.ts`, `registration.ts`, `authorisation.ts`, `defs.ts`,
`sessionComposerLive.ts` and `loomAgentRoutes.ts` are byte-identical to
`origin/main` in the trial. **The capability set** `["workstream",
"pull-requests"]` (`ProviderSessionManager.ts` trial l.886 to 889) merged
without a marker this week; upstream's is now `orchestration, worktree,
pull-requests, issues`. It does not gate the widget tools, whose handlers check
no capability, so the withhold line is what keeps them off.

`agentContextBudget.json` conflicts (B.4, S1 pi lane): take upstream's two
prompt values (`claudeSystemAppendBytes` 6,972, `codexAdditionalContextBytes`
8,763) and S2a re-measures `mcpToolListJsonBytes` (expected about 65,275:
upstream's 65,189 plus Loom's +86). The widget tools are not in the measured
set (the test's `FeatureFlags.layer` reads no flag).

### 4.3 Pi's system prompt and tool exposure: the extension moved to `mcpExtension.ts`

#61862 ("type-check the MCP extension and embed it in the server bundle")
turned `mcpExtensionSource.ts` into constants plus a `piMcpConfig` object, and
the extension itself into `packages/provider-pi/src/server/mcpExtension.ts`
(new upstream file, status `A`, merged cleanly), which `mcpExtensionSource.ts`
reads as text and splices `piMcpConfig` into (@U l.49 to 55). Loom's whole
extension delta sits on Loom's side of `mcpExtensionSource.ts` hunk `c@177`
(757 Loom lines against 5). Upstream's new `before_agent_start` (@U
`mcpExtension.ts` l.841 to 862) now picks `ORCHESTRATION_INSTRUCTIONS` or the
new `DELEGATE_ONLY_INSTRUCTIONS` (#56767), appends the PR-linking and browser
text, and returns a `systemPrompt` when sections are absent. The rows are
B.4's (DL-4012, S1 pi lane, which also owns the new
`mcpExtension.ts`); the net effect on what a pi agent reads is this
section's. If S1 keeps upstream's side and does not re-home Loom's block, it
compiles, and:

| Loom behaviour lost | What a pi agent would see |
| --- | --- |
| `T3_LOOM_HIDDEN_TOOLS` read and `hidden` exposure checked first | every withheld upstream tool (72 in a researcher thread today) turns `deferred`: `tool_search` surfaces `delegate_task`, `t3_thread_launch`, `t3_feedback`, the 13 non-pinned PR and CI tools, `schedule_task` for every role; many then fail for lack of `orchestration`, some do not |
| `loom/promptSnippet`, `loom/promptGuidelines` from `_meta` | Loom's per-tool prose leaves the system prompt |
| DL-905's `before_agent_start` (no text, no returned prompt) | orchestration or delegate-only, PR-linking and browser text in every pi system prompt, and the prompt cache rewritten on each `tool_search` load |
| `post()` over `node:http` instead of `fetch` | T3 calls that answer after pi's five-minute idle timeout (`consult_thread`, waiting tools) fail |

Resolution meaning (DL-4012: DL-905 and DL-3517 extended to the new file and
to `DELEGATE_ONLY_INSTRUCTIONS`; S1 pi lane): re-home those four into
`mcpExtension.ts`, `loom:`-marked, as plain TypeScript; keep
`T3_LOOM_HIDDEN_TOOLS_ENV` exported from `mcpExtensionSource.ts` (imported by
`loom/prompt/sessionComposerLive.ts` l.77 and `mcpBridge.testkit.ts`). Keep
upstream's project-trust notice (`mcpExtension.ts` l.340) and its #57439 and
#58005 exposure fixes beside Loom's `hidden` check. Gate 1 greps the merged
`mcpExtension.ts` (cannot run before the merge): `grep -c loomHiddenTools`
at least 3; `grep -n "loom/promptSnippet"` present; and `grep -n
"ORCHESTRATION_INSTRUCTIONS\|DELEGATE_ONLY_INSTRUCTIONS\|PULL_REQUEST_LINKING_INSTRUCTIONS\|BROWSER_INSTRUCTIONS"`
shows no use inside a `before_agent_start` handler.

**Sender note (DL-2074, DL-3515): body lines intact, input converges
(DL-4025, S1 core lane, B.3 rows).** Upstream #60353 now passes the whole
`session` to `restartSteerPrompt` (hunk `@22`), so Loom's `senderNote` flag
goes and trial l.71 reads `input.session.driver === "pi"`; `environmentId`
stays (l.24, l.69). `ProviderTurnStartService.ts` drops its `senderNote:`
line (`@1889`). `ProviderTurnControlService.ts` l.447 to 453 keeps the pi skip
on the steer path. Dropping both Loom lines compiles and puts upstream's note
on every agent-sent or scheduled prompt in a pi thread, beside Loom's label.

**Prompt suggestions now run for pi (#55495, DL-4048, a §8.1 row; §6,
"Prompt suggestions now run for pi, on by default").** Pull 19 recorded it as inert for pi; this week's pi
adapter forks a pi copy after each completed turn whose message Carl typed on
web or phone (not workstream children, scheduled runs or agent messages),
sends `PROMPT_SUGGESTION_INSTRUCTION` there, and shows the reply in the empty
composer. The copy (`openSessionCopy`, `liveLike: true`) loads upstream's T3
MCP extension and a guard that blocks every tool call, but none of Loom's
launch fields (Loom's extension, appended system prompt, skills,
`T3_LOOM_HIDDEN_TOOLS`), so its prompt prefix differs from the live session's
and its request cannot reuse the prompt cache. No text reaches the live
thread; §6, "Prompt suggestions now run for pi, on by default" prices it.

### 4.4 Upstream text that reaches a Loom agent

| Text | PR | Who reads it | Eval case (`evals/mcp-tool-use`) | Resolution |
| --- | --- | --- | --- | --- |
| `schedule_task`: "Create scheduled work that runs with no turn active, from …" becomes "Create scheduled work from `prompt` and object `schedule`. A run waits for a busy turn; `sendMode=auto` steers it. … Report next run time or `webhookUrl` (creation only, with T3 Connect and run permission; else in Settings). …" | #52176 | roles naming `scheduling` (orchestrator) | `schedule-watchdog-steers-long-turn`, `schedule-daily-summary-keeps-queue` (new), `schedule-runs-job-first`, `schedule-one-off-tomorrow`, `schedule-one-time-date`, `schedule-fresh-session-per-run`, `control-nightly-time-question`, `secret-webhook-how-to-send`, `watch-for-teammate-merge-no-own-poll` | taken as written |
| `schedule_task` input `sendMode` (`queue` or `auto`): "Use `auto` when the bound thread's agent waits in one long turn."; results gain `sendMode`, `lastRunQueued` | #52176 | same | same | taken as written |
| `bindToCurrentThread`: "Unset: true in own project, else false; updates keep it." becomes "Unset: true in own project; updates keep it."; `freshSession`: "Runs share one thread but each starts a fresh session. Unbound: the first run makes the thread." becomes "Runs share one thread, each in a fresh session." | #52176 | same | `schedule-fresh-session-per-run` | taken as written |
| schedule fields: "Weekday. 0 is Sunday, 6 is Saturday." becomes "0 is Sunday."; webhook prefix and offline-skip wording; a saved webhook filter `path` must now be `body`, `headers` or `query` plus dot segments | #52176 and others | same | webhook cases | taken as written |
| `list_scheduled_tasks`: "… do not call this to find your task. Do the prompt." becomes "… don't call this to find your task; do the prompt." | #52176 | same | `scheduled-run-lists-tasks` | taken as written |
| `delete_scheduled_task`: "Delete one scheduled task by `scheduledTaskId`. It stops at once. To pause instead, …" becomes "Delete a scheduled task now. To pause, use `schedule_task` with `enabled=false`." | #52176 | same | none | taken as written |
| `write_pull_request_guides`: "Write review guides for up to 20 PRs (the tour in the PR Guide tab). Returns once runs start. …" becomes "Start PR Guide tours for up to 20 PRs. Joins runs for the same head. Runs take minutes in temp checkouts. Use `read_pull_request_guide`. Fails if guides are off." | (compression) | pinned PR tools (roots, orchestrators, shippers) | none | taken as written |
| `read_pull_request_guide`: "Read a PR's stored review guide and run state. `guide` is null when none exists. Never starts a run." becomes "Read the stored PR guide (null if absent) and run state. Never starts a run." | (compression) | same | none | taken as written |
| `html_preview` failure for a missing file now reads as an invalid page | #57576 | deferred `browser` family | none | taken as written |
| Orchestration, delegate-only, PR-linking and browser text | #56767 and others | no, once §4.3 is applied | `orchestration`, `pr-tools-vs-cli`, `browser-routing` | DL-905, DL-3517 (§4.3) |
| Agent feedback line ("Use `t3_feedback` only when the user asks …") | #59791, #59839 | no: injected only by `buildRuntimeInstructions` (Claude, Codex) | none | §4.6 |

No description or schema changed under `preview`, `previewControls`,
`device`, `toolSearch` or `message`. No Loom eval case reaches these tools;
upstream added and ran the two `sendMode` cases, and Loom runs none for this
pull. Withheld tools whose text changed (no Loom thread sees them):
`t3_thread_list`, `t3_thread_launch`, `t3_thread_configure`, `t3_thread_group`
(icons), `t3_thread_search`, `t3_attachment_send` (`clientRequestId`),
`t3_environment_preferences_update`, `t3_theme_read` and `_set`, worktree
handoff, `pull_request_read` (`artifacts`), `pull_request_create` (`stack`),
`run_scheduled_task_now` (`lastRunQueued`), questions (`minSelections`).

### 4.5 Scheduled tasks: a send mode that changes nothing by default

#52176 lets a one-thread task steer a turn that never ends. `sendMode` is
`queue` (default: wait for the current turn, then start one) or `auto` ("Steer
or start": steer the active turn when it can take input, else queue); only
`continue` tasks use it, new-thread and fresh-session tasks always queue
(`scheduledTaskEffectiveSendMode`, `packages/contracts/src/scheduledTask.ts`
@U). Pi supports active steering, so `auto` would steer a pi turn.

- **Existing rows:** migration 144 adds `send_mode TEXT NOT NULL DEFAULT
  'queue'` and `last_run_queued`. Before the pull the service sent with the
  literal `mode: "queue"`; after it, with the row's mode. The cockpit's four
  tasks (one daily new-thread task, one daily task bound to its thread, two
  one-off bound tasks) all get `queue` and reach a busy thread exactly as
  before. New tasks default to `queue` (`ScheduledTaskService.ts` @U l.2278).
- **Visible:** Settings → Scheduled tasks gains "Delivery" (Queue; Steer or
  start) on one-thread tasks and a "Queued" status while a run waits, on web,
  desktop and both phone apps (read, not run); `schedule_task` gains
  `sendMode` for orchestrator-role threads (§4.4).
- **Loom paths:** `notify_thread` is Loom's own `message.dispatch`, not a
  scheduled send. The pull's post-deploy session (`once`,
  `bindToCurrentThread: false`) is a new-thread task and always queues. Loom's
  author label (PR #691's `promptAuthorThreadId`) rides on the send unchanged
  (trial l.1603, l.1645). Not verified: an `auto` steer into a pi turn that
  goes unread and is re-sent drops its Loom fields (issue #719 item 2); only a
  task set to `auto` can hit it.
- Migration 151 is an index on webhook deliveries; the cockpit has no webhook
  task.

Taken as shipped (a DL row in S0's range).

### 4.6 Home Screen widgets, server side, and agent feedback

**Widgets.** The flag gates only the MCP toolkit and Claude's and Codex's
widget routing line; the table, the WebSocket methods
(`homeWidgets.subscribe`, `.applyEdits`, `.delete`, operate scope: tick, count,
delete, never create) and the web and phone timeline cards ship always.
Migration 148 creates `home_widgets (widget_id, title, elements_json,
thread_id, created_at, updated_at)`. Migration 149 creates nothing: it marks
`t3_widget_set` tool items since 2026-12-15 for inline output; on the cockpit
it scans 2,295 candidate items and changes none (0.06 s read). Only a caller
of `t3_widget_set` on a server with the flag on can put text on a phone's Home
Screen, and only through the Nitro app. Taken as shipped, inert.

**Agent feedback.** #59791 moved it from Labs to Settings → Maintenance with
`on-request` ("When I ask") as the default; #59831 reverted that; #59839
restored it. The cockpit's `settings.json` has no `agentFeedback`, so it reads
"When I ask" after the deploy. The server then advertises `t3_feedback` to
MCP clients, but no Loom thread gets it: `FeedbackToolkit` is in
`UPSTREAM_WITHHELD_TOOLS` (trial `families.ts` l.161 to 163, DL-2416, not
touched by the merge), so pi registers it `hidden`; and the one feedback
sentence is injected only by `buildRuntimeInstructions`, which the Claude
adapter and Codex's developer instructions call and pi never does. A report leaves the machine
only from a Claude, Codex or outside MCP agent Carl asks, through an approval
card. Taken as shipped.

### 4.7 MCP servers in Settings → Tools, and #720

#61475 adds Settings → Tools to both phone apps, shown only when an
environment has MCP servers, an agent server turned off, or the gateway on
(`hasToolsSettings`, `packages/client-runtime/src/toolsSettings.ts` l.45 to
53), as on web; #61213 adds Labs → MCP gateway (off) to the phone. The
cockpit has none of those keys, so nothing appears. The gateway still serves
no pi thread (`docs/user/tools.md` @U l.109, "Muse Code and Pi aren't
supported yet").

**#720 (DL-3811, in discussion).** Branch `t3/pi-use-settings-mcp-servers`
(head `49f800a6c9b`) touches 16 files; this pull changes one of them,
`docs/user/tools.md` (the phone paragraph). `mcpInjection.ts`,
`McpProviderSessionTools` and `ResolvedMcpServer` are unchanged `$B..$U`, so
the branch's contract holds. Its indirect exposure is §4.3: pi's extension
now loads from `mcpExtension.ts`, so a rebase after this pull reruns
`PiMcpApps.contract.test.ts`. No merge work here, and no §8.1 row: the
decision stays in DL-3811's thread.

### 4.8 Who does what

| Session | Work |
| --- | --- |
| S1 core lane | `families.ts`: import and withhold `HomeWidgetToolkit` (DL-4011, §4.2); `restartSteerPrompt.ts` reads the driver from `session` (DL-4025, B.3 rows) |
| S1 pi lane | port Loom's extension block into `mcpExtension.ts` (DL-4012, B.4 rows, §4.3); `agentContextBudget.json` takes upstream's two prompt values |
| Gate 1 | reads the `families.ts` line and the `restartSteerPrompt.ts` driver check; greps the merged `mcpExtension.ts` (§4.3) |
| S2a | `families.test.ts`'s hand list (if #727 has not landed); runs `families.test.ts`, `registration.test.ts`, `linkedFamily.test.ts` (unless #727 deleted it), `agentContextLimit.test.ts`, `mcpExtensionSource.test.ts`; re-measures `mcpToolListJsonBytes` |
| S4 (§9 F2, H1, D9) | in a researcher-role pi thread, `python3 -c "import os,json; n=json.loads(os.environ['T3_LOOM_HIDDEN_TOOLS']); print(len(n), [x for x in n if 'widget' in x])"` prints 75 and the three widget names (72 and none today); `tool_search` for "home screen widget" finds nothing; Settings → Scheduled tasks shows Delivery: Queue on the bound tasks; Settings → Maintenance shows Agent feedback: When I ask |
