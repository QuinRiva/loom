## 4. Agent tools and prompt text: two new tools, both withheld; the sender note moves house

Upstream added two agent tools this week and dropped none:
`t3_thread_force_stop` (#50935) and `t3_thread_group` (#51000). Both join
toolkits `UPSTREAM_WITHHELD_TOOLS` reads whole, and upstream hides each from
agents in threads itself, so no Loom thread sees either and `families.ts` and
`families.test.ts` need no edit (DL-3516). What a Loom agent reads changes in a few
small result and schema texts (§4.4), all taken as written. Two Loom
behaviours sit on Loom's side of conflict hunks whose upstream side moved or
grew, and a wrong pick compiles: upstream's browser guidance would enter pi's
system prompt (DL-3517, extending DL-905, §4.5) and upstream's sender note
would come back on every agent-sent or scheduled prompt in a pi thread,
because the turn-start text now lives in a new upstream file (DL-3515,
re-homing DL-2074, §4.3). Both are the S1 core lane's. #50365's gate scripts
change nothing for agents or for Carl's two scheduled tasks (§4.6). Carl's
ruling 3, pi reading Settings → Tools servers (DL-3253), is built on its own
branch and waits only on his "ship it"; upstream shipped no pi support (§4.7).
Two §8.1 rows, one per new tool, both recommending withhold. Commands: Appendix A, `tools`.

### 4.1 Tool names: two added, none dropped

The README's sweep prints `t3_thread_force_stop` (orchestrator toolkit) and
`t3_thread_group` (thread toolkit), and this time the files agree:

- every `Tool.make(` in non-test files under `apps` and `packages`, sorted:
  100 at `$B`, 102 at `$U`, the difference exactly those two;
- every non-test `"t3_*"` string under `apps/server/src/mcp`: the same two
  added, none gone;
- no toolkit directory added or removed; `McpHttpServer.ts`'s nine
  `server.addTool(` sites are unchanged. The only new files under
  `apps/server/src/mcp` are `spawnGroup.ts` (puts a launched child in its
  parent's thread group) and a test.

| Tool | Toolkit | What it does | Upstream's own gate | Withheld for Loom with no edit? | Could it break a Loom invariant if exposed? |
| --- | --- | --- | --- | --- | --- |
| `t3_thread_force_stop` (#50935) | Orchestrator (trial `orchestrator/tools.ts` l.331, l.418; handler `orchestrator/handlers.ts` l.314) | force stops a named run that ignored Stop, killing the agent process if need be; "Use only when the user asks" | `EnabledWhen: hiddenFromThreads`, and `OrchestratorMcpService.forceStopThread` refuses any caller with a thread ("Force stop requires an external MCP client.") | yes, `namesOf(OrchestratorToolkit)` (trial `families.ts` l.154) | no: no thread caller can use it even if Loom exposed it. Outside OAuth agents and the CLI can now force stop a Loom child within their modes; they could already interrupt and message it |
| `t3_thread_group` (#51000, EXPERIMENTAL) | Thread (trial `thread/tools.ts` l.84, l.292; handler `thread/handlers.ts` l.544) | puts a thread in a named cross-project, cross-machine sidebar group, or takes it out | `EnabledWhen: hiddenWhileThreadGroupsOff`, and the handler refuses while Labs → Thread groups (`threadGroupsEnabled`, default `false`, absent on the cockpit) is off | yes, `namesOf(ThreadToolkit)` (trial `families.ts` l.155) | not an invariant: groups are sidebar folders, not lineage, goals or dependencies; exposed, agents could regroup Carl's sidebar across workstreams, which only he does today |

Loom's own `workstream_stop` is an interrupt that holds a direct child's
queue (`handlers/stop.ts`); a run that ignores Stop stays the human's Force
stop in the UI, which predates this pull. Both are withheld by construction
(DL-3516), and exposing either would take a patch to upstream's handler for no
Loom use. §8.1 still carries one row per tool, as the README requires,
recommending withhold.

### 4.2 Why nothing new reaches pi, and what S2a writes

`families.ts` and `families.test.ts` are Loom-only files the merge leaves
alone (trial byte-identical to `origin/main`; every relative import and named
toolkit export resolves at `$U`). `PULL_REQUESTS` (the nine pinned names,
l.117), `SCHEDULING` (l.130) and `UPSTREAM_WITHHELD_TOOLS` (l.152 to 173) are
right with no edit, and "every registered tool is in exactly one of …" reads
the toolkits at run time, so it passes unchanged. No new toolkit was
registered: the two tools are one-line additions to existing `Toolkit.make`
lists in files that merged silently. S2a writes nothing in either file; it runs
`families.test.ts`, `registration.test.ts`, `linkedFamily.test.ts` and
`agentContextLimit.test.ts` as usual.

`agentContextBudget.json` conflicts (B.4, S1 core lane): take upstream's two prompt
values (`claudeSystemAppendBytes` 6,264, `codexAdditionalContextBytes` 8,068;
Loom never changes them) and re-measure `mcpToolListJsonBytes` in S2a
(expected about 64,263: upstream's 64,177 plus Loom's +86). Neither new tool
adds a byte to a Loom thread's list.

**The capability set is the linchpin.** Loom threads get
`["workstream", "pull-requests"]` (plus `preview`, `device`, `background-wait`
when on), on Loom's side of the `ProviderSessionManager.ts` hunk at trial l.841
to 996; upstream's side now reads `orchestration, worktree, pull-requests,
issues` on a reshaped destructuring that adds `mcpProject`. Taking upstream's
set would hide every Loom workstream tool (Loom PR #675's
`workstreamCallersOnly` needs `workstream`) and grant the orchestration
toolkit's server permission. Rule D; Gate 1 reads.

**Outside MCP agents (Loom PR #675): intact.** `registration.ts` and
`authorisation.ts` are byte-identical to `origin/main`;
`LoomToolkitRegistrationLive` is still mounted (trial `McpHttpServer.ts`
l.129, l.1686); upstream's OAuth agent still gets `thread: undefined` and no
`workstream` (`auth/McpOAuth.ts` @U l.652 to 656).

### 4.3 The sender note and machine-named mentions move into `restartSteerPrompt.ts`

#54670 ("carry unread steers into Codex restarts") replaced the block in
`ProviderTurnStartService.ts` that composed a turn's prompt with a call to
`restartSteerPrompt` (new upstream file
`apps/server/src/orchestration-v2/restartSteerPrompt.ts`), which runs
`projectComposerContextForProvider({text, records})` and
`withMessageSenderNote` on every message with no driver check. Loom's side of
the trial hunk at `ProviderTurnStartService.ts` l.1752 to 1765 carries two
behaviours the new file lacks: `environmentId, // loom: thread mentions name
their machine` and the pi skip of the sender note (DL-2074). Upstream's side
of that hunk is empty, so taking it compiles.

Resolution (DL-3515; S1 core lane, the row is in B.3 `o@1753`): keep upstream's call and
give `restartSteerPrompt` two `loom:`-marked inputs, the environment id passed
through to `projectComposerContextForProvider` and a flag set from
`session.driver !== "pi"` that skips `withMessageSenderNote`; then delete
Loom's old block. A missed re-home shows as `environmentId` and
`withMessageSenderNote` left unused in `ProviderTurnStartService.ts`. Missed,
every workstream kickoff, `notify_thread`, consult and scheduled fire in a pi
thread would open with `[T3 Code: the agent in T3 thread "…" sent this
message, not the user.]` (or the scheduled-task variant) as well as Loom's own
`[From your parent orchestrator (an agent)]`-style label from
`provenance.loom.ts`. The steer path (`ProviderTurnControlService.ts` l.448 to
451) merged with its skip intact. Gate 1 reads the re-home; Gate 2 reads
both call sites.

### 4.4 Upstream text that reaches a Loom agent

| Text | PR | Where it enters | Does a Loom agent read it? | Eval case | Resolution |
| --- | --- | --- | --- | --- | --- |
| `unwatch_pull_request` result: "This thread stays snoozed until {t}, so it is not back in the user's inbox. If you hand the work back, say the thread is snoozed rather than in their inbox."; `snoozedUntil` on the watch result | #52266 | pinned PR tool results | yes, roots, orchestrators, shippers, when the thread is snoozed (Loom threads snooze while babysitting) | none | taken as written |
| `list_thread_pull_requests` result `mergeQueue` | #53898 | pinned PR tool result | yes | none | taken as written |
| `list_scheduled_tasks` omits `prompt` unless `scheduledTaskId` is given | #52386 | `scheduling` toolset result | roles naming `scheduling` | `mcp-tool-use` `scheduled-run-lists-tasks` | taken as written |
| `html_preview` `path`: "Absolute path to a full HTML document, not a fragment." (was "Absolute .html file path."); `html` loses "Inline HTML." | #52734 | deferred `browser` family | only after `tool_search` | `visual-preview` `path-to-html-fragment-file` | taken as written |
| `html_render` layout guide: "Use fluid widths; wrap wide tables in overflow-x:auto divs." | #54135 | deferred `browser` family | only after `tool_search` | `visual-preview` `inline-visual-wide-table-scrolls-page` | taken as written |
| `device_*` results `openedAs` | #51711 | deferred `devices` family | only on call | `device-manager` | taken as written |
| Thread title prompt ("the durable subject they share"), automated notices left out of title context | #52940 | text generation, which runs on pi on the cockpit | the title model, not thread agents | `thread-titles` `outgrown-opening`, `outgrown-opening-detailed`, `review-umbrella`, `referenced-thread-startup` | taken as written |
| PR body attribution only on an explicit request | #51894 | text generation | only when it writes a PR body | `pr-content` `*-producer` | taken as written |
| Portable handoff header "same thread and run" | #54319, #54975 | `handoffBudget.ts` (merged silently) | only when history moves onto pi as text | none | taken as written |
| Browser guidance (`T3_CODE_BROWSER_TOOL_INSTRUCTIONS`) | #31540 | pi's system prompt via `mcpExtensionSource.ts` | no, if DL-905's strip is kept (§4.5) | `browser-routing` | not taken (DL-3517) |
| PR-linking and orchestration instructions | #50336, #53642, #54393, #52140, #54772, #52304 | `runtimeInstructions.ts`, `orchestrationInstructions.ts` | no: DL-905 | `pr-tools-vs-cli`, `orchestration`, `themes`, `device-manager` | pre-ruled (§8.2) |
| Sender note | #54670 (moved) | `restartSteerPrompt.ts` | no, once §4.3 is applied | `loom-handback` (kickoff labels) | DL-3515 (§4.3) |

Withheld tools whose text changed (no Loom thread sees them): `t3_thread_send`,
`t3_background_wait` (`needsUserAction`), `t3_queue`, `t3_thread_launch`
(`notifyOnCompletion`, its own workspace schema, `instanceId`-first model
selection #52562), `t3_thread_configure`, `t3_project_create` and `_update`,
`t3_attachment_prepare_upload`, `t3_workflow` (paging), `t3_thread_list` and
`_read` results, `orchestrator_capabilities` (`refresh`).

#50365 (`1e37ea4d893`), named in the brief for "trim boundary MCP/prompt
payloads", changes no tool description and no prompt text: the trim is
`deferMcpTools: "proxy"` for non-Claude ACP registry agents, fx and Kiro.

### 4.5 Pi's system prompt: DL-905 now meets a conflict

Pull 18 merged `mcpExtensionSource.ts` silently; this week it conflicts in four
hunks (B.4 `c@2`, `c@23`, `c@95`, `B@893`; S1 core lane). DL-3517 extends
DL-905 to the new text. Upstream adds
`T3_CODE_BROWSER_TOOL_INSTRUCTIONS` to the `before_agent_start` injection when
the new `T3_MCP_BROWSER_TOOLS` env var is `1`, which `mcpInjection.ts` sets
whenever the session holds `preview` (Loom threads do when browser access is
on). Meaning of the resolution: keep Loom's `before_agent_start`
(`reconcileDiscovery` only, no returned prompt, for the prompt-cache reason in
its comment), so the browser text is not taken; drop upstream's
`BROWSER_INSTRUCTIONS`, `ORCHESTRATION_INSTRUCTIONS` and
`PULL_REQUEST_LINKING_INSTRUCTIONS` constants and their imports; keep
upstream's `SKILL_TRAILING_PUNCTUATION` and `SCRIPT_PUNCTUATION` imports (the
new skill pattern uses them), the exported `T3_MCP_BROWSER_TOOLS_ENV`
(`mcpInjection.ts` imports it) and every compaction and fast-mode addition,
beside `T3_LOOM_HIDDEN_TOOLS_ENV`. Loom's own `browser` capability phrase and
addendum already say what the browser text says. Gate 1 greps the merged file
for `ORCHESTRATION_INSTRUCTIONS`, `PULL_REQUEST_LINKING` and
`BROWSER_INSTRUCTIONS` (none expected).

### 4.6 Scheduled-task gate scripts

#50365 adds an optional shell command that runs before each timed run (not Run
now, not webhooks) in the task's project folder or bound worktree, 60 s
timeout; exit 0 starts the agent, anything else skips that occurrence.
Migration 135 adds a null `gate_script` column. Agents cannot set one:
`schedule_task`'s input (`OrchestratorMcpSaveScheduledTaskInput`) has no such
field, and upstream's `docs/internals/04_environment-auth.md` says so. The
field is the human's, in Settings → Scheduled tasks on web, desktop and both
phone apps. Loom PR #691's prompt-author column meets it in two union hunks in
`ScheduledTaskService.ts` (@818, @1938; every column list already holds both).
The cockpit has two scheduled tasks, both enabled, no webhooks, so no gate
script: they fire as before. Taken as shipped.

### 4.7 MCP servers in Settings, and Carl's ruling 3

**MCP warnings and notices.** #54291 moves MCP startup warnings from chat to
Settings → Tools with a marker on the Settings gear; #52997 lets a sign-in
notice turn an agent's own MCP server off; #51141 syncs dismissals across
devices. All three are fed only by the Claude and Codex adapters (no pi file
produces `McpStartupFailure` or a sign-in notice). A pi thread shows what it
showed before: Loom's extension notifies "t3-code MCP unavailable: …" when its
connection fails at session start, which reaches the chat only during a turn;
upstream's #53387 shows extension notices that arrive just after a turn but
deliberately not startup ones (`adapter.ts` @U l.2435). Carl, running only pi,
sees no Settings warnings. Labs → MCP gateway is still off by default
(`mcpGatewayEnabled` `false`), absent on the cockpit, as are `mcpServers` and
`threadGroupsEnabled`. The Tools page itself stays out of Settings, settings
search and the palette on the cockpit: upstream's `useHasMcpGatewayEnvironment`
(trial `useAvailableSettingsSearchItems.ts` l.32) shows it only when the
gateway is on, a server is saved, an agent server is turned off, or an agent
reports an MCP failure, and none of those holds for a pi-only install
(DL-3231's finding, widened this week by #52997 and #54291).

**Ruling 3 (pi reads the page's servers).** Built: goal "Pi reads Settings
Tools servers", branch `t3/pi-use-settings-mcp-servers` (8 commits on
`462e2f6598a`, local only, no PR); its thread says it "is waiting only on Carl
saying 'ship it'". Upstream shipped no pi support (`docs/user/tools.md` still
"Muse Code and Pi aren't supported yet"; outside PR pingdotgg/t3code#50385
open), so the Loom goal stands. The branch shares one file with this merge,
`packages/provider-pi/src/server/mcpInjection.ts`, where upstream's
`T3_MCP_BROWSER_TOOLS` lines sit beside its `T3_PI_MCP_SERVERS` lines: keep
both. Its startup-notice hold in `mcpApps.ts` is still needed after #53387.
Until it ships, the page stays inert for pi threads. §8.2 restates the ruling
("Settings → Tools: make pi read it", DL-3253); it needs no §8.1 row, only
Carl's "ship it" in that goal's thread, before or after pull 19 (whichever
lands second keeps both sides of `mcpInjection.ts` and re-runs the branch's
contract case).

### 4.8 Who does what

| Session | Work |
| --- | --- |
| S1 core lane | re-home the pi sender-note skip and `environmentId` into `restartSteerPrompt.ts` (DL-3515, §4.3); keep Loom's capability set in `ProviderSessionManager.ts` (§4.2); union `ScheduledTaskService.ts` @818 and @1938 (§4.6); `agentContextBudget.json` takes upstream's two prompt values; `mcpExtensionSource.ts` per DL-3517 (§4.5) |
| Gate 1 | reads the `restartSteerPrompt` re-home and the capability set; greps the merged `mcpExtensionSource.ts` for orchestration, PR-linking and browser text (none expected) |
| S2a | runs `families.test.ts` (no edit expected), `registration.test.ts`, `linkedFamily.test.ts`, `agentContextLimit.test.ts`; re-measures `mcpToolListJsonBytes` |
| Gate 2 (2s) | reads both sender-note call sites (`restartSteerPrompt.ts`, `ProviderTurnControlService.ts` l.448 to 451) |
| S4 | a root's tool list is unchanged in names; a `notify_thread` to a pi child arrives with Loom's label only; Settings → Scheduled tasks shows an empty Gate script field; Labs shows Thread groups and MCP gateway off |
