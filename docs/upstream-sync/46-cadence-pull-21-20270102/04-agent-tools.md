## 4. Agent tools and prompt text: four new tools, all withheld with no edit; one injected note to rewrite

Upstream added four agent tools since the base and renamed or dropped none:
`message_user`, `user_status_update` and `t3_captain_thread` (all from
"captains", #67294) and `t3_thread_delegation_claims` (#70432, for linked
machines). All four landed in toolkits Loom already withholds whole
(`MessageToolkit`, `ThreadToolkit`), and no new toolkit directory appeared, so
`families.ts` and `families.test.ts` need **no edit** this pull (DL-4510).
Each tool also has a gate of its own that no Loom thread passes.

Three things here are not mechanical:

1. **The captain flag and Loom's PR-watch exemption meet in one conflict**
   (`ProviderSessionManager.ts` trial l.1037 to 1087). Taking upstream's side
   compiles and stops every Loom child from watching its own PR (§4.3,
   DL-4511).
2. **Three new notes tell the agent to use a tool pi threads do not have**
   (`t3_thread_organize`, `pull_request_merge`). They merge with no marker and
   reach Loom threads (§4.4, DL-4513).
3. **Upstream's pi extension text gained a captain branch inside Loom's two
   hunks** in `mcpExtension.ts`; Loom's empty system-prompt hook stays (§4.3).

Everything was read at the target, not run. The commands are in §4.7.

### 4.1 Tool names: four added, none dropped or renamed, no new toolkit

The README's sweep, with `upstream/main` replaced by the pinned target:

```
$ U=acf6a7af00a8fcd76aad98a350a33bca03e21563
$ tools() { git grep -o 'Tool\.make([^,]*' "$1" -- apps/server/src/mcp/toolkits ':!*.test.ts' | cut -d: -f2-; }
$ diff <(tools "$(cat docs/upstream-sync/UPSTREAM_BASE)") <(tools $U) | grep '^[<>]'
> apps/server/src/mcp/toolkits/message/tools.ts:Tool.make(MESSAGE_USER_TOOL_NAME
> apps/server/src/mcp/toolkits/message/tools.ts:Tool.make(USER_STATUS_UPDATE_TOOL_NAME
> apps/server/src/mcp/toolkits/thread/tools.ts:Tool.make("t3_captain_thread"
> apps/server/src/mcp/toolkits/thread/tools.ts:Tool.make("t3_thread_delegation_claims"
```

`MESSAGE_USER_TOOL_NAME` is `message_user` and `USER_STATUS_UPDATE_TOOL_NAME`
is `user_status_update` (`packages/shared/src/toolOutput.ts` @U). A sweep for
quoted names only finds two of the four. The toolkit directories are the same
18 on both sides.

| Tool | Toolkit file | What it does | Upstream's own gate | Seen by a Loom thread with no edit? | The edit that would withhold it |
| --- | --- | --- | --- | --- | --- |
| `message_user` (#67294) | `message/tools.ts` | a captain's only way to speak: sends the user a Markdown message, optionally with a question and up to six choices | `captainsOnly`: listed only to a session with the `captain` capability; the handler checks it again (`requireCaptain`) | **No.** `MessageToolkit` is in `UPSTREAM_WITHHELD_TOOLS` (`families.ts` on `origin/main`) | none needed: `MessageToolkit,` is already listed |
| `user_status_update` (#67294) | `message/tools.ts` | sets the one-line status under a captain's title in the sidebar | same | **No**, same reason | none needed |
| `t3_captain_thread` (#67294) | `thread/tools.ts` | a captain takes over one of the user's threads, or gives it back | `captainsOnly`, and refused unless the caller is a captain | **No.** `ThreadToolkit` is withheld whole | none needed: `ThreadToolkit,` is already listed |
| `t3_thread_delegation_claims` (#70432) | `thread/tools.ts` | lists or releases threads that claim a parent on a linked machine; called by the other server, not by a model | `linkedCallersOnly` | **No**, same reason | none needed |

**Expected count.** `T3_LOOM_HIDDEN_TOOLS` holds 75 names in a researcher
thread today and should hold **79** after the merge.

**How a new toolkit would be registered at the target.** Unchanged from pull
20: `servedToolkitRegistration(Toolkit, handlers)` in `McpHttpServer.ts`
(trial l.1807 to 1895), which needs work-log copy for each tool. Loom's list
is a deny-list of toolkits, so a new directory would be exposed until
`families.ts` names it, and `families.test.ts`'s partition test fails until it
does. No new directory this week.

**Changed tools in toolkits Loom withholds** (no Loom thread sees any of it):

| Change | PR | Tool |
| --- | --- | --- |
| delegate a task to another project on the same machine | #70330 | `delegate_task` |
| `auto` stated as the default send mode; `queue` described as "later work" | several | `t3_thread_send` |
| patches over 16,000 characters saved to a file; long bot comments shortened; `settleThread` on merge | several | `pull_request_read`, `pull_request_merge`, `pull_request_create`, `pull_request_update` |
| `eager` MCP servers; machine pressure can be `unknown` | #64123 and others | Environment tools |
| stop a turn to send a queued skill | #69653 | `t3_queue` |
| settling or archiving yourself applies at turn end | several | `t3_thread_organize` |
| shorter project list rows | several | `t3_project_list` |
| no `git worktree add` in place of a handoff | #67386 | worktree handoff |

### 4.2 `families.ts`: no edit (DL-4510)

`families.ts` and `families.test.ts` in the trial are byte-identical to
`origin/main`. The comment there, "a tool upstream adds to these toolkits is
withheld by construction", holds for all four. The test's hand-written list
names toolkits, not tools, so it also passes unchanged. S2a runs it.

`agentContextBudget.json` conflicts (b04, S1 server lane): take upstream's two
prompt values (`claudeSystemAppendBytes` 6,934, `codexAdditionalContextBytes`
8,725). S2a re-measures `mcpToolListJsonBytes`; expect about 68,170
(upstream's 68,084 plus Loom's usual 86).

### 4.3 Where captains meet Loom's session code

A captain is a thread with a role flag. Upstream's `prepareMcpSession` adds
the capability `captain` to such a thread's MCP credential; the MCP server
then lists and accepts only 22 named tools (`captainTools.ts`), and pi is
launched with `T3_CAPTAIN=1`. The switch is off by default, so none of this
happens on Loom; the code still merges and must not disturb what sits beside
it.

**`ProviderSessionManager.ts` (b03; DL-4511; Gate 1 reads).** Loom's hunk at
trial l.1073 exempts a Loom child (a thread with a workstream row) from
upstream's `subagent` mark, which is what lets it watch its own PR (DL-305,
DL-471, DL-474). Upstream moved that computation up, outside the markers, to
l.1037. The Loom exemption must move into it; keeping both blocks declares
`subagent` twice, and keeping only upstream's drops the exemption. Write:

```ts
const { subagent, captain } = yield* Effect.gen(function* () {
  const { captain, lineage } = yield* projectionStore.getThread(threadId);
  const parentId =
    lineage.relationshipToParent === "subagent" ? lineage.parentThreadId : null;
  // loom: a Loom child (workstream row) is not upstream's delegated subagent: it may watch PRs (DL-305/471/474)
  const loomChild =
    parentId !== null &&
    Option.isSome(loomStore) &&
    (yield* loomStore.value.getWorkstream(threadId).pipe(
      Effect.map((row) => row !== null),
      Effect.orElseSucceed(() => true),
    ));
  return {
    // A captain's threads see their work through, as threads of the user do.
    subagent:
      parentId !== null &&
      !loomChild && // loom:
      (yield* projectionStore.getThread(parentId)).captain == null,
    captain: captain != null,
  };
})
```

and keep upstream's `Effect.catch` after it. The credential comparison at
l.1114 keeps **both** lines: Loom's `resolved.client?.access ===
client?.access` and upstream's `resolved.capabilities.has("captain") ===
captain`. Loom's capability set (`"workstream"`, `"pull-requests"`, l.1031)
merged without a marker and stays.

**`PullRequestWatchService.ts` @171 (b05).** The same exemption on the watch
itself: keep Loom's `thread.workstream === undefined` in the outer condition
and upstream's parent lookup inside it.

**`mcpExtension.ts` @730 and @941 (b04).** At l.730 keep both: Loom's
`loomHiddenTools` and upstream's `canDefer`. At l.941 Loom's side is empty on
purpose (DL-905, DL-4012): no orchestration, PR-linking or browser text in
pi's system prompt. Upstream's first line there (`if (env(CAPTAIN_ENV) ===
"1") return undefined;`) changes nothing when the hook adds no text, so Loom's
side is taken whole. At l.773 the `hidden` check stays first, ahead of
upstream's deferral.

**A new message to pi before some prompts (#67041, #69377; DL-4523).** When a
prompt carries handed-off history, or a `$` inside code, upstream's pi adapter
first sends `/t3-inline-context <lengths>`, a command its MCP extension
registers, so the skill loader ignores those parts. It is text only the
extension reads. It works on Loom as long as the extension is loaded and the
command registration in `mcpExtension.ts` is kept; if either is missing, the
line goes to the model as a prompt. The S1 server lane checks that Loom's prompt
hooks in `adapter.ts` (held steers, l.871 to 900) do not count it as a user
message.

### 4.4 Three new notes that name a tool Loom withholds (DL-4513)

Upstream now tells agents how to keep a thread open once its PR ends, naming
tools Loom registers `hidden`, so a pi agent is told to call something it
cannot find. All three reach Loom threads: Loom agents use
`watch_pull_request` and `unlink_pull_request`, and a watch wake is an ordinary
message.

| Note | When it is added | Where (trial) |
| --- | --- | --- |
| `PULL_REQUEST_ENDED_CLOSING` (#64594) | every "was merged" or "was closed" wake | `pullRequestWatch.ts` l.752, used l.770 and l.814 |
| `SNOOZED_WAKE_NOTE` (#69222) | a PR-watch wake on a thread snoozed "Indefinitely" | `pullRequestWatch.ts` l.756, used in `ProviderTurnStartService.ts` l.2423 |
| `UNLINKED_PULL_REQUEST_NEXT` (#65881) | the result of `unlink_pull_request` | `mcp/toolkits/pullRequests/tools.ts` l.329 |

Neither file has a conflict marker, so these are unmarked edits (S1 core
lane). Same rule as DL-4043 in pull 20, which dropped the `t3_thread_read`
recipe from pi hand-offs: keep the fact, drop the call. Replace the three
constants' text:

```ts
// loom: states the fact only; Loom threads lack the tool upstream names here (DL-4513).
export const PULL_REQUEST_ENDED_CLOSING =
  "A merged or closed PR can settle this thread when your turn ends. If you leave work unfinished or need the user's answer, say so plainly in your reply.";

// loom: as above (DL-4513).
export const SNOOZED_WAKE_NOTE =
  "This thread is snoozed with no end time, and this wake does not end the snooze, so the user will not see your reply until they wake the thread. Do not snooze it again.";

// in mcp/toolkits/pullRequests/tools.ts
// loom: pull_request_merge is withheld from Loom threads (DL-4513).
export const UNLINKED_PULL_REQUEST_NEXT =
  "Do not relink. A branch merge can still settle this thread.";
```

Change the text only. `combinePullRequestWatchWakes` cuts the closing off by
comparing with the constant, so an empty string would break it. Proof:
`grep -c t3_thread_organize apps/server/src/orchestration-v2/pullRequestWatch.ts`
prints `0` (2 if the edit was forgotten). S2a re-points any upstream test or
story that quotes the old sentences. The fourth such note,
`OPENED_PULL_REQUEST_NEXT`, is returned only by `pull_request_create`, which is
withheld, and stays as upstream wrote it.

### 4.5 Every other change to text a pi thread reads

Rule (DL-4514, carrying DL-905, DL-3517 and DL-4012): upstream's prose is
taken as written in upstream's files and Loom's is left alone.

| Text | Who reads it on Loom | What changed | Resolution |
| --- | --- | --- | --- |
| `schedule_task` description | roles naming `scheduling` (orchestrator) | now opens "Schedule only if asked; to watch, wait here."; documents webhook placeholders (`{{body.path}}`, `{{headers.name}}`, `{{query.name}}`, `{{body}}`, `{{request}}`, marked untrusted) | as written |
| `html_preview`, `html_render` page rules (#63119) | any thread that loads the browser family by `tool_search` | says up front that viewport-height units (`vh`, `vb`, `vmax` and variants) are rejected, relative paths do not load, and local images are inlined in full-access threads only. The height rejection itself is not new | as written |
| preview dialog answer | same | no longer mentions `promptText` | as written |
| `link_pull_request`, `unlink_pull_request(s)`, `unwatch_pull_request`, `write_pull_request_guides`, `read_pull_request_guide` | roots, orchestrators, shippers | shortened; "Needs url or number" added | as written |
| PR-watch wake bodies | threads that watch a PR | approval and failure notices combined; routine Vercel, Codex and CodeRabbit comments no longer wake the agent; a conflict that existed before the watch is reported | as written |
| PR-ended, snoozed and unlinked notes | same | new, §4.4 | **Loom text** |
| Thread-title prompt | the text-generation model, for every thread | keep the user's own subject noun; titles of referenced threads supplied; the model may decline to rename | as written |
| Sender note from a linked machine | a pi thread only through a provider-switch history | adds "You are running on …, not on that environment" | as written; live sends still skip it (DL-2074, DL-4025) |
| Attached thread from another machine | pi threads given such a mention | starts from the newest page of `t3_thread_read` | conflict row in b09; Loom's threads here go inline (DL-752) |
| `/t3-inline-context` | pi's extension, not the model | §4.3 | kept |
| Prompt-suggestion instruction | the copy pi starts after a typed turn, if the setting is on | unchanged; explanations such as "nothing to suggest" are now discarded (#69668) | as written; Carl's switch-off stands (DL-4330) |
| Orchestration, delegate-only, PR-linking and browser sections | **nobody on pi** | rewritten; a child may now watch a PR if it has the tool | taken in upstream's file, not injected (DL-905) |
| Captain's brief, per-message note, "you have not replied" nudge | **nobody**, while the switch is off | new (`captain.ts`) | as written, inert (§4.6) |
| `SECRET_FILE_NOTE` (fingerprint reader advice for `sudo`) | **nobody**: part of `request_secret`, withheld | new | as written |

No text changed under `device` or `previewControls`.

**Instruction files in the repository.** `AGENTS.md` conflicts (3 hunks, b02)
and stays Loom's whole file (DL-4044). Upstream rewrote its own; one fact in it
matters on this machine and is worth carrying into the runbook's environment
notes: **`vp run check` with no paths needs about 12 GB of memory**, and
upstream now caps its own ad hoc jobs with `systemd-run --user --scope -p
MemoryMax=4G -p MemorySwapMax=0`. `.agents/skills/test-t3-app`,
`test-t3-mobile` and `launch-video` merged without a marker and are offered to
every agent working in this repository. They now say `vp run dev --home-dir
.t3`, while Loom's `AGENTS.md` says `vp run dev` uses a port-scoped home under
`.t3/dev-instances/`. Both are isolated from the live database; taken as
written, with a follow-up to reconcile them.

### 4.6 What a Loom pi thread would be offered if captains were turned on

Nothing usable. Of the 22 tools a captain may call, a Loom root orchestrator
would see five: `watch_pull_request`, `unwatch_pull_request`, `schedule_task`,
`list_scheduled_tasks` and `delete_scheduled_task`. `message_user`, its only
way to speak, is hidden by Loom's withhold list, and so is `delegate_task`,
which would also be refused because Loom credentials carry no `orchestration`
capability. Meanwhile the server would stop listing every Loom tool
(`workstream_*`, `goal_*`, `consult_thread`, `notify_thread`), since none is
among the 22, and the chat would hide whatever the agent writes. The thread
falls silent. The full study and the row for Carl are in the findings file
`.artifacts/pull21-measure/findings/features.md`.

### 4.7 Who does what

| Session | Work |
| --- | --- |
| S1 core lane | the `subagent`/`captain` block and the credential comparison in `ProviderSessionManager.ts` (§4.3, DL-4511); the three constants in `pullRequestWatch.ts` and `pullRequests/tools.ts` (§4.4, DL-4513, **no marker**) |
| S1 server lane (B.4) | `mcpExtension.ts` @730 (both) and @941 (Loom's empty side); the prompt path in `adapter.ts`; `agentContextBudget.json` takes upstream's two prompt values |
| S1 server lane (B.5) | `PullRequestWatchService.ts` @171 |
| Gate 1 | the proofs below |
| S2a | `families.test.ts` (expect no change), `mcpExtensionSource.test.ts`, the PR-watch tests; re-measures `mcpToolListJsonBytes` |
| S4 | in a researcher-role pi thread: `python3 -c "import os,json; n=json.loads(os.environ['T3_LOOM_HIDDEN_TOOLS']); print(len(n), [x for x in n if 'captain' in x or 'message_user' in x or 'status_update' in x or 'claims' in x])"` prints 79 and the four names. A Loom child calls `watch_pull_request` on its own PR and is not refused |

Scripted proofs, on the resolved files:

| Command | Expected | If the Loom behaviour was dropped |
| --- | --- | --- |
| `grep -c 'getWorkstream(threadId)' apps/server/src/orchestration-v2/ProviderSessionManager.ts` | at least 1, inside the `subagent` block | 0 |
| `grep -c 'const subagent = yield\*' apps/server/src/orchestration-v2/ProviderSessionManager.ts` | 0 (one declaration, upstream's) | 1: declared twice |
| `grep -c 'client?.access === client?.access' apps/server/src/orchestration-v2/ProviderSessionManager.ts` | 1 | 0 |
| `grep -c 'thread.workstream === undefined' apps/server/src/pullRequest/PullRequestWatchService.ts` | at least 1 | 0 |
| `grep -c 't3_thread_organize' apps/server/src/orchestration-v2/pullRequestWatch.ts` | 0 | 2 |
| `grep -A1 'UNLINKED_PULL_REQUEST_NEXT =' apps/server/src/mcp/toolkits/pullRequests/tools.ts \| grep -c pull_request_merge` | 0 | 1 |
| `grep -c 'loomHiddenTools' packages/provider-pi/src/server/mcpExtension.ts` | at least 3 | fewer |
| `grep -c 'piMcpConfig.ORCHESTRATION_INSTRUCTIONS\|piMcpConfig.PULL_REQUEST_LINKING_INSTRUCTIONS' packages/provider-pi/src/server/mcpExtension.ts` | 0 | 2 |
| `grep -c 'INLINE_CONTEXT_COMMAND' packages/provider-pi/src/server/mcpExtension.ts` | 1 | 0: the command line would reach the model |
