## 4. Agent tools and prompt text: no new tools, and MCP servers get a settings page pi does not read

Upstream added no agent tool this week and dropped none. The two large MCP
features, a Settings → Tools page that manages and imports MCP servers
(#47948) and a Labs MCP gateway that signs in to them for agents (#47943),
add settings, RPCs and an HTTP relay, not tools; their one change to a tool
is an `oauth` field on `t3_mcp_server_update`, which Loom withholds. Neither
reaches a pi thread: Loom's pi adapter never reads the user's MCP server list,
upstream's own guide says "Muse Code and Pi aren't supported yet", the gateway
is off by default, and the cockpit's `settings.json` has no `mcpServers`.
What a Loom agent reads changes in four small places, all upstream prose
taken as written: six of the nine pinned PR tools' target fields and
`link_pull_request`'s description (about 180 bytes shorter, roots,
orchestrators and shippers), `schedule_task`'s dedupe note (same length),
`html_preview` (same length, on load) and two tool results. Nothing new
enters pi's system prompt; DL-905 and DL-2074 are intact in the trial.
Durable workflows stay withheld from agents with no edit. `families.test.ts`
needs no change. One §8.1 row, informational: the new Settings → Tools page.
Evidence and commands: `.artifacts/pull18-measure/findings/tools.md`.

### 4.1 Tool names: none added, none dropped

The README's sweep (`Tool.make(` in `apps/server/src/mcp/toolkits`) prints
nothing, and that is right, not a miss. Checked three ways:

- every `Tool.make("…"` and `Tool.make(<const>` in `apps` and `packages`
  (tests excluded), sorted, is identical at `$B` and `$U`: 100 entries, the
  99 toolkit tools plus `orchestrator_capabilities` in
  `apps/server/src/peer/RemoteDelegation.ts`;
- `McpHttpServer.ts`'s `server.addTool(...)` call sites are the same at both
  ends: two register toolkit tools by `tool.name` (`preview_snapshot` and
  `registerImageTool`), one registers `tool_call`, so they add no name;
- no toolkit directory was added or removed under
  `apps/server/src/mcp/toolkits/` (the two deleted files are tests).

The 15 new files under `apps/server/src/mcp/` are services, not toolkits:
`AgentMcpServers.ts` (reads agents' own config files for Settings → Tools),
`McpGateway.ts` and `McpGatewayHttp.ts` (the gateway relay on
`/mcp/up/<name>`), `McpClientOAuth.ts`, `McpServerIcons.ts`,
`McpSignInNotices.ts`, `mcpGatewayPolicy.ts`, `mcpUpstreamDestination.ts` and
`ToolFailures.ts` (failure codes for analytics and feedback reports).

So §8.1 has no per-tool row this pull. Re-described tools:

| Tool | Toolkit | PR | What changed | Reaches a Loom thread? |
| --- | --- | --- | --- | --- |
| `link_pull_request` | PullRequests (pinned) | #48739 | drops "and settles the thread on merge" (−32 bytes) | yes, resident for roots, orchestrators, shippers |
| `link_pull_request`, `unlink_pull_request`, `watch_pull_request`, `unwatch_pull_request`, `write_pull_request_guides`, `read_pull_request_guide` | PullRequests (pinned) | #49683 | target fields: `url` gains "Custom HTTP(S) URLs also need repository and number."; `repository` and `number` lose their notes (about −25 bytes per tool) | yes, same roles |
| `schedule_task` (webhook `dedupe`) | Orchestrator, carved out as `SCHEDULING` | #47601 | "Replay and coalesce key templates." becomes "Key templates such as {{body.id}}." (same length); a bad key's error now names the placeholders | yes, roots and orchestrators |
| `html_preview` | Html (`browser` capability) | #45877 | "Check an HTML page" becomes "Check HTML"; `appearance` "Default dark." becomes "Override viewer mode." (net 0) | only after `tool_search` loads it |
| `preview_recording_start` | Preview (`browser`) | #45974 | result gains `maxSizeBytes` | in the result of a call |
| `device_open` | Device (`devices`) | #46221 | result names other threads holding the device | in the result of a call |
| `t3_background_wait` | Orchestrator | #47243 | shorter text; `anthropic/alwaysLoad` meta | no: withheld |
| `t3_thread_wait`, `t3_thread_read` | Orchestrator, Thread | #47243, #47602 | `timeoutMs` note; a `note` on cut-off items | no: withheld |
| `t3_mcp_server_update` | Environment | #46510, #47948 | `oauth` field and its mention | no: withheld |
| `pull_request_create`, `pull_request_merge` | PullRequests | #46233, #47726 | `head` input; merge `state` may be null, with `note` | no: withheld (DL-2418) |
| `t3_workflow` | Workflow | #48534 | result gains `alreadyDelivered` | no: withheld (DL-2612) |

Upstream's figure for the tool list an outside client sees
(`agentContextBudget.json` `mcpToolListJsonBytes`) moves from 63,083 to
63,244 (#46233 +70, #46510 +426, #47243 −3, #48739 −32, #49683 −300).

### 4.2 Why nothing new reaches pi, and what S2a writes

The two layers are as pull 16 §4.2 describes. No name was added, so
`UPSTREAM_WITHHELD_TOOLS` (`apps/server/src/mcp/toolkits/workstream/families.ts`,
trial l.152 to 169, `WorkflowToolkit` at l.168) and `PULL_REQUESTS` (the nine
pinned names, l.117) are correct with no edit, and `families.test.ts`
("every registered tool is in exactly one of …", pull 17's loop at l.163)
passes unchanged. S2a writes nothing in either file; it runs the test as
usual.

`agentContextBudget.json` conflicts (B.4, @2): take upstream's two prompt
values (`claudeSystemAppendBytes` 6,348, `codexAdditionalContextBytes` 7,936;
Loom never changes them) and re-measure `mcpToolListJsonBytes` in S2a
(expected about 63,330: upstream's 63,244 plus Loom's +86 `t3_thread_search`
narrowing). `AgentContextBudget.test.ts` merged silently: Loom's
`LOOM_TOOL_DEFS` filter and upstream's `hiddenFromThreads` and
`linkedCallersOnly` filters stand at trial l.190 to 201; upstream's new
mocks (`McpSignIn`, `WorkspaceFolders`, `ThreadViewers.layer`) and its
renamed always-load case came in beside them. What a Loom turn carries is
`apps/server/src/loom/prompt/agentContextLimit.test.ts`: its PR-tool
component shrinks by about 180 bytes and its limits are ceilings, so it
needs nothing beyond its usual run against the merged `AGENTS.md` (B.2).

### 4.3 MCP servers in Settings → Tools, and the Labs MCP gateway

**What upstream built.** MCP servers an environment gives its agents
(`mcpServers` in `settings.json`, pull 17's #45306) now have a page,
Settings → Tools (#47948, 92 files): add, edit and remove servers, mark a
value Secret, fill in an OAuth client. Its "Found in your agents" section
reads the MCP servers Claude, Codex, Grok Build, Kiro, Antigravity and fx
load from their own config files on the machine
(`apps/server/src/mcp/AgentMcpServers.ts`, read-only) and offers **Add**,
which copies one into T3's list. Nothing is imported without that click.
The Labs MCP gateway (#47943, `mcpGatewayEnabled`, default `false`) has T3
sign in to HTTP servers itself and points each agent session at
`/mcp/up/<name>` on T3's own endpoint, adding the upstream token on the
last hop.

**Why pi is untouched.** Both features work by rewriting
`McpProviderSessionConfig.tools`, the user's server list each provider
session is handed (`ProviderSessionManager.ts` `routeThroughGateway`, upstream
l.719 to 740). Loom's pi adapter takes only `endpoint` and
`authorizationHeader` from that config, for the `t3-code` server itself
(`packages/provider-pi/src/server/mcpInjection.ts` l.332 to 336); it never
reads `tools`, at `origin/main` or at `$U`. Upstream's guide says so:
"Muse Code and Pi aren't supported yet" (`docs/user/tools.md`), and
`disabledSkills` applies only to Claude, Codex and OpenCode.
`AgentMcpServers.ts` has no pi entry, so pi's own MCP servers (where Loom's
MCP app panels, #633, live) are neither listed nor touched. The gateway's
`/mcp/up/` route is a separate path from `/mcp`; the `t3-code` server's tool
list does not change with it on or off.

**On the cockpit.** `~/.t3/cockpit/userdata/settings.json` has no
`mcpServers`, no `mcpGatewayEnabled`, no `disabledSkills`, and its three
`projectSettingsOverrides` carry only scripts, auto-pull and a model.
Provider instances: pi only. So after the deploy every pi thread's tool list
is what it was.

**What Carl sees.** A new Settings → Tools page (web and desktop; the phone
gets only the server icons in transcripts), showing "No MCP servers" under
MCP servers and, under Found in your agents, the four servers in
`~/.claude.json` (no Codex servers in `~/.codex/config.toml`). Opening it
makes the server fetch each HTTP server's icon or favicon. Labs gains an "MCP
gateway" switch, off. If he adds a server, it is saved and reaches no thread
he runs: the page does not say pi is unsupported. That is the §8.1 row.

**Standing ruling restated (pull 17 §6.3, §8.3).** Per-thread and
per-environment MCP servers and skill switches stay inert for pi; applying
them to pi threads is a follow-up only if Carl wants them beside Loom's roles
and skills (model-visible; evals). This week's page is that same feature
with a UI; the ruling stands unchanged.

### 4.4 Durable workflows: still withheld, nothing new for agents

`WorkflowToolkit` is unchanged in name and place
(`apps/server/src/mcp/toolkits/workflow/tools.ts`), still one tool,
`t3_workflow`, still `hiddenFromThreads`; #48534 adds `alreadyDelivered` to
its result. No new way for an agent in a thread to start or answer a run:
`t3_submit_output` text in `workflowAgent.ts` is byte-identical, and the
`t3-workflows` skill (`skills/t3-workflows/SKILL.md`, #48777 reworded its
webhook row) has no `pi_global` flag, so `installPiSkills` never links it.
#48616 rebuilds the Workflows page as one workspace with in-place decisions;
it is still behind `workflowsEnabled` (default `false`, absent on the
cockpit). Migrations 122 (`workflow_opened_run_receipts`), 123 and 125
(indexes) and 131 (`workflow_run_result_previews`) create empty tables and
indexes. **Ruling (DL-2612, DL-2727) stands:** `WorkflowToolkit` withheld,
workflows taken as shipped and off; Carl's rehoming question stays a
follow-up. The two new tables join pull 17's `PER_INSTANCE_TABLES`
follow-up (issue #639).

### 4.5 Upstream text that would reach a pi agent

| Text | Where it enters | Does a Loom agent read it? | Resolution |
| --- | --- | --- | --- |
| PR target fields and `link_pull_request` description (#49683, #48739) | tool schemas, resident | yes: roots, orchestrators, shippers | taken as written; one prompt-cache miss per role after the deploy, as every pull |
| `schedule_task` dedupe note and its error (#47601) | tool schema, resident | yes: roots, orchestrators | taken as written |
| `html_preview`, `preview_recording_start`, `device_open` results (#45877, #45974, #46221) | deferred tools and their results | only on load or call | taken as written |
| `PULL_REQUEST_LINKING_INSTRUCTIONS`: "prefer pull_request_* tools … if the user asks for a CLI, use it" | `runtimeInstructions.ts`, Codex and Claude | no: DL-905 strip intact (trial `mcpExtensionSource.ts` l.2 and l.698) | pre-ruled (§8.2) |
| Device instructions (`id` becomes `deviceId`) | `orchestrationInstructions.ts`, Codex and Claude | no: same strip | pre-ruled |
| Sender note on agent-sent messages | `withMessageSenderNote`, call sites unchanged | no: Loom's pi skip merged silently (trial `ProviderTurnStartService.ts` l.1454 to 1458, `ProviderTurnControlService.ts` l.466 to 469) | pre-ruled (DL-2074); Gate 2 reads both |
| Environment chip and reply projection | `packages/shared/src/composerContextReferences.ts` | wording unchanged; inline-code examples of context links now go literally (#46723) | B.9 resolves the file's two hunks; issue #599 (reply names withheld `t3_thread_read`) still open, not fixed upstream |
| Portable handoff summary (#45716, #48951) | `packages/provider-core/src/server/handoffBudget.ts` | only when a thread's history moves onto pi as text | taken as written |
| PR content prompt (#48762, `textGenerationPrompts.ts`) | text generation, which runs on pi | only with custom PR instructions | taken as written |
| `.agents/skills/launch-video`, `test-t3-mobile` bodies (#49623, #49328) | skills pi loads from a Loom-repo cwd | bodies only, on load; descriptions unchanged | taken as written |
| `AGENTS.md` (4 upstream edits) | the repo's agent file | per B.2's row | B.2 |

`packages/provider-pi/src/server/mcpExtensionSource.ts` merged silently:
upstream's #49258 checks that an auto-accepted edit stays in the workspace
and asks otherwise. It changes nothing for Loom: all 8,498 cockpit threads
are `default` interaction mode and 8,495 are `full-access`, which returns
before the check (the three `approval-required` ones were last updated more
than 14 days ago). #49258's "Pi does not support dedicated Plan mode"
refusal likewise meets no Loom thread.

### 4.6 Who does what

| Session | Work |
| --- | --- |
| S1 server lane (B.4) | `agentContextBudget.json` takes upstream's two prompt values |
| Gate 1 | greps the merged `mcpExtensionSource.ts` for orchestration and PR-linking text (none expected) |
| S2a | runs `families.test.ts` (no edit expected); re-measures `mcpToolListJsonBytes`; runs `agentContextLimit.test.ts` |
| Gate 2 | reads the pi sender-note skip in `ProviderTurnStartService.ts` and `ProviderTurnControlService.ts` |
| S4 | a root's tool list is unchanged in names; Settings → Tools opens and lists no MCP servers; Labs shows MCP gateway and Workflows off |
