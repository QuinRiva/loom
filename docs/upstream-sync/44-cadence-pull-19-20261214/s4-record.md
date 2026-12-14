## S4 record: agent-run smoke (2026-12-14)

Thread `thread:mcp:f76c69e9-788b-414d-b9b0-117a079863d8:workstream-scaffold:2d1f821f-36b8-410e-a64c-eb6332863723:6`, on tree `9f38af9ec8a` plus this session's commit `ccac6c11cd4` (Carl's ruling DL-3793, made as DL-3765). Decision rows DL-3765 to DL-3768. Screenshots, prompt captures and working notes are in this worktree's gitignored `.artifacts/pull19-s4/` (`notes.md` is the running log).

- **Instance.** One seeded dev-verify instance, `vp run dev:seed` into `.t3/s4/dev-instances/13960`, started with every `PI_*`, `T3_*`, `T3CODE_*` and `LOOM_*` variable unset (`.artifacts/pull19-s4/run-dev.sh`), server 13960, web 7351, Node 26.14.0. Copied in: the cockpit's `settings.json` without favourites, project overrides, guest sharing, usage sources and the embedding provider, with every model (default, text generation, the seven workstream presets, failover) set to Haiku 5.5 (pooled); the cockpit's `keybindings.json`; `hub-logins.json`. No `migrate-dev-db` slice this time: the slice's journeys (the foreign-home guard and its refusals) are read from S3's boot of the merged build on a slice (`.artifacts/pull19-s3/boot-boot1-cold.log`).
- **Browser.** T3's preview tab in its incognito profile. Results were read from the DOM, the dev database, pi's session files, the `prompt-debug/` captures and `/proc`; screenshots illustrate. The preview tab is never on screen, so the browser throttles it: screenshots and the virtualised timeline sometimes lag a few seconds, and twice a sent message showed only after a reload. That is the harness, not a finding.
- **Money.** About 20 short Haiku turns and one GPT-5.6 Luna turn. `Replay (dev)` works on Loom (DL-3535): the picker (`Ctrl+Alt+Shift+R`) and `window.t3dev.replay` both start it, so every journey that only needed a turn used it.
- **What `origin/main` does** was read from its code at `881948a257`.

### What Carl would see, in one place

| # | Result | What it means for Carl |
| --- | --- | --- |
| Pi threads keep their role, skills and idle time (the composer move, DL-3688, DL-3745) | **Pass** | A coder child spawned through `workstream_spawn` launched with the coder overlay, the workstream addendum and its 18 skills, read from the launched session's own `prompt-debug` capture. A long-cache root launched with `PI_CACHE_RETENTION=long` and Loom's 90-minute warm horizon, and its pi process was still loaded 37 minutes after its last turn and answered the next message from a warm cache |
| Escape stopping a running turn (B11, I5; the rulings card 1) | **Fails as described; upstream's own bug, not fixed here** | Escape typed in the message box never stops the turn, empty or not: the message box is a ProseMirror editor, which marks every Escape as handled, and upstream's stop handler then ignores it. Escape stops the turn when focus is outside every text field and nothing is open: it stopped with nothing focused, and did not with a toolbar button focused, because that button's tooltip counts as something open. So the card's "likeliest accident, right after you send" does not happen on this build; what remains is Escape after clicking somewhere outside a text field. Upstream's test drives a plain textarea, so it passes. The code is byte-identical to upstream `349fb6fb16`. Follow-ups row 44 |
| Carl's off switch for Escape (`{ "key": "escape", "command": "thread.stop", "when": "false" }`) | **Works only if added before the deploy** | Added to `keybindings.json` before the new server's first start, it survives that start (the server adds the default only for a command the file has no rule for) and Escape no longer stops a turn. Added after the deploy it does nothing, because the first start has already written upstream's rule for the same key and command and that rule still matches. After the deploy the switch is to change that written rule's `when` to `"false"`; deleting it brings it back at the next start. Every case was run live (DL-3767) |
| Background-job notices (Carl's ruling DL-3793) | **Made and passes (DL-3765, commit `ccac6c11cd4`)** | A job that ends while the agent is not waiting shows one row, "Background job finished (exit 0): …", and no second row with the log tail; the agent, asked next turn with no tool, quoted the exit line and the log's last line from its context. With the agent in `bg_wait` nothing changed. pi's session file records the message with `display: false` |
| Everything else run | **Pass, apart from three small notes** | Below. Nothing else found stands between this tree and "ship it" |

### The composer journey (run first, as the server track asked)

- Root `mcp:420bc2a7…` (Haiku, started by `t3 thread start`) called `workstream_spawn` once; child `thread:mcp:322f0b7a…:workstream-spawn:68474400…` answered CHILD-OK and submitted.
- The child's `userdata/prompt-debug/<id>.first.md` (copied to `.artifacts/pull19-s4/composer-child-prompt.md`): custom base prompt; appended system prompt with the work-model addendum, the child-thread paragraph, its identity line and "You are a coder sub-thread…" with the role's bullets and the shipping policy; "Skills (18)"; the user prompt opens with one `[From your parent orchestrator (an agent)]` label.
- `cache-retention-launches.jsonl`: the root `long`, the child `short` (`rootCacheLongShare` 1). The root's pi process environment: `PI_CACHE_RETENTION=long`, `PI_CACHE_WARMING_IDLE_MAX_MS=5400000`, `T3_MCP_URL` on the dev server.
- The idle half (G3, F4) used a later long root, `mcp:df5f0754…`, because a server restart at 21:20 (DL-3765's edit) ended the first root's process: its pi (pid 2051640) was still running at 22:02, 35 minutes after its last turn ended at 21:27; the message sent at 22:04 was answered by the same pid (no second launch row) with 48k tokens read from cache. The sidebar's cache icon read "Kept warm until ~11:21 PM (1-hour cache)". Upstream releases an idle session after 2 minutes, and Loom's short value is 30 minutes, so only the long-root value explains it.
- The root's 114 tools at launch are the same set as the cockpit's own root `ad8e65c4` (`tools-dev-root.txt`, `tools-cockpit-root.txt`), and its `T3_LOOM_HIDDEN_TOOLS` carries `t3_thread_force_stop` and `t3_thread_group`.

### Journeys

| Group | Result | Evidence and notes |
| --- | --- | --- |
| Before: Replay | **Pass** | "Showcase" from the picker streamed, asked for its write approval, reached Done in 32 s and wrote nothing to disk (`replay-showcase-approval.png`) |
| A1 groups off | **Pass** | Labs: Thread groups off. Root menu: Goal ▸ first, then Pin, Snooze, Settle, Mark unread, Rename…, Regenerate title, Continue on another machine…, Copy link, Copy other, Archive, Delete…; no "Add to group…", no "Move to project…" (a childless thread's menu has "Move to project…"); no group headings (`a1-d1-root-context-menu.png`) |
| A2 groups on (dev only) | **Pass** | With the switch on the root's menu gains "Add to group…"; a new group "S4 group" heads the sidebar with the root under it, its rollup `4/10 · 2!` and goal `2/6`, sub-threads not rows. The root needing input shows no status text, the known follow-up. Off again, the rows return (`a2-group-heading.png`) |
| A3 Subagents panel | **Pass** | "+" → Subagents and the palette's "Show subagents" both open it; ten sub-threads with status, no Stop button. A plain click and a Ctrl-click each replace the main view with the sub-thread, no side pane (DL-3519) (`a3-subagents-panel.png`, `a3-subagent-click-navigates.png`) |
| A4 banner | **Not run** | A coder child cannot reach `ask_user_question` until a human writes to it (Loom's rule), so the child went `needs_guidance`; after a human message it asked a non-blocking question, which raises no banner. Answering it (Pear) from the card worked and the child submitted |
| A5 Lineage | **Pass** | Thread details → Previous agents → "Review the parser" moves the main view |
| A6 timeline | **Pass** | The root shows Loom's Digest card for its child and no upstream inline subagent row; consult cards render on the seeded coder |
| B1 sender label | **Pass** | The child's kickoff reads "Sent by T3 Code · Kickoff brief" (`g1-child-kickoff-label.png`) |
| B2 receipts | **Half** | "Handed off" on the seeded root; no promoted query comment in the seed |
| B3 consult card | **Pass** | "Consulted … answered" cards on the seeded coder |
| B10 `!` menu | **Pass** | `!Fix` offers "Fixture follow-through (staged)"; `see @a.ts:12` opens nothing |
| B11 Escape | **Fails, see above** | The section peek half was not run (the seed has no `.mdx` plan) |
| B4 to B9, B12 | **Not run** | They rest on S2b's `/preview` fixtures (DL-3707) |
| C2 a child's own lines | **Pass** | The seeded coder's Diff opens on "Written by Add config loader" and names the other threads that touched the same files |
| C7 copy on a panel | **Pass** | Ctrl+Shift+C with Workstream active copies the thread link on `http://127.0.0.1:7351/threads/…` |
| C8 "+" menu | **Pass** | Goal tasks G, Workstream W, Context C, Subagents A (enabled on the root), Side chat S; a closed Workstream tab and a closed Subagents tab each come back with Ctrl+Shift+T |
| C1, C3 to C6, C9 | **Not run** | Review follow, interval diff, image reload, narrow header, quote, DL-2700/2701 |
| D1 root menu | **Pass** | As A1 |
| D2 drag a root | **Pass** | Boring sidebar on: a workstream root dropped on the other project's folder lands on no target and opens nothing; a plain thread dropped on "Seed Fixture Project" opens "Move thread to project" with that project chosen (`d2-plain-thread-move-dialog.png`) |
| D3 copy a link four ways | **Pass** | Sidebar "Copy link", title menu "Copy link", palette "Copy thread" (the runbook's "Copy thread link" is named "Copy thread" in both trees) and Ctrl+Shift+C with no panel all copy `http://127.0.0.1:7351/threads/<env>/<thread>` |
| D4 settle and snooze | **Pass** | Title menu Settle and Snooze (In 1 hour) each move to the next thread; Settle on an open seeded child settles with no error |
| D5 archive | **Pass** | Search "composer child": the archived root above, the child indented with ↳ and "coder"; Ctrl+F focuses the search box (`d5-archive-nesting.png`). A child whose root is not archived shows alone with its role, by design |
| D6 Waiting and Offline | **Half** | A root with unfinished sub-threads reads "Waiting"; with the server stopped the banner reads "carl-dev is reconnecting" and idle rows keep their labels, because upstream shows Offline only on rows at work (`resolveThreadConnectionStatus`) and none was |
| D8 sidebar search | **Pass** | "twin" with Sub-threads on: opening "S4 twin A" leaves the results and the query in place |
| D9 Labs warning | **Pass** | Shown once in the fresh profile (`d9-labs-consent.png`). Guest links was off because the copied settings left it out, so "still on" was not tested |
| D11 settings search | **Half** | "context meter" finds the Maintenance row; "deploy" finds nothing because the Deploy row shows only where a deploy is available (same on `origin/main`), a cockpit check |
| D7, D10, D12 | **Not run** | |
| E | **Cockpit after the deploy** | V4 by the way: the mic shows beside send on the dev instance (not pressed) |
| F1 background job | **Pass** | DL-3765 above (a 45 s job, not two minutes) |
| F2 codex to Claude | **Pass** | A GPT-5.6 Luna turn that ran `ls`, then `thread configure` to Haiku 5.5 and a question about it: a normal answer, no 400 |
| F3 Compact | **Pass with a note** | No error banner and no resume turn, but a red work row "Context compaction failed · Compaction failed: Nothing to compact (session too small)". It comes from pi's `compaction_end` event, a path #655 left in place, so `origin/main` shows the same; follow-ups row 45 |
| F4, G3 idle | **Pass** | Above |
| F5 Usage | **Pass** | Tokens by type shows Thinking and Other output; no limit bars because the copied settings carry no usage sources |
| G1, H1 author label | **Pass** | The kickoff and a later `workstream_prompt` each reach the child as `[From your parent orchestrator (an agent)]` with nothing else; no prompt capture on the instance contains "sent this message, not the user" (`h1-twinA-prompted.md`) |
| G4 spawn shows at once | **Pass** | The new root's row carried "3 sub-threads, 2 settled, 1 running" within seconds of the spawns |
| G5 archived root | **Pass** | Sending to an archived root: toast "Thread mcp:… is archived.", no turn, the text stays in the box |
| G2, G6 | **Not run** | No linked machine; no scheduled task to edit |
| H2 hidden tools | **Pass** | `tool_search` "force stop" returned only `preview_recording_stop`; "thread group" returned no `t3_thread_group` |
| H3 gate script | **Half** | The new-task form shows "Gate script · optional", empty; there was no task to edit |
| H4 settings | **Pass** | No Tools entry; Labs: MCP gateway, Thread groups, Background compaction off; no Linked environments switch (`h4-labs-switches.png`) |
| I1 Replay and the refusal | **Pass** | Replay above; a real pi turn on a copied database is refused with the "how to get a real turn" message (S3 boot 1 log) |
| I2 startup pull | **Pass** | S3 boot 1 log: "foreign-home guard refused a side effect" for `autoPullProjects.pullCurrentBranch`; nothing pulled |
| I5 Esc | **Fails, see above** | With nothing focused Esc stops the turn; in the message box it does not, empty or not |
| I6 keybindings page | **Pass** | "Thread: Stop · Esc" with upstream's `when`; the Usage month and quarter rows on Ctrl+Shift+3/4 (`!isMac`) and Ctrl+Alt+3/4 (`isMac`) (`i6-keybindings-esc-stop.png`) |
| I7 terminal | **Pass** | The terminal's shell (read from `/proc`) has the worktree's `node_modules/.bin` first in `PATH` and no AppImage variables |
| I3, I4, I8 | **Not run** | |
| J1 first boot | **Pass** | The cockpit's file gained exactly three changes: `!isMac` on the two Usage rules, the two `mod+alt+3/4` rules with `isMac`, and upstream's Escape rule; nothing else moved (`keybindings.before.json`, `keybindings.after-first-boot.json`). The leftover `linkedEnvironmentsEnabled` loaded without a warning |
| J2 Mac keys | **Not run** | No Mac |
| K1 bare link and `?` | **Pass** | Renders as the thread link "Deliver the workstream fixture" then `?`; the redirect URL stays text |
| K2 paste a link | **Pass** | Pastes as a chip with the thread's title |
| K3 sign-in | **Pass with a note** | A revoked session reloaded lands on the pair page. Revoked while open and then reconnected, the banner settles on "carl-dev is offline · T3 Code on carl-dev did not accept this device · Reconnect" and stops retrying; that banner and its wording are the same on `origin/main`. Loom's "Sign in required." is the status text in Settings and the palette, not this banner (`k3-revoked-live-banner.png`) |
| K4 Loom setting | **Pass** | Context meter off survives a reload |
| K5 | **Not run** | |
| L1 commit hook | **Pass** | `ccac6c11cd4` committed in this linked worktree with hooks on: `lint-staged.ts` ran, 2.2 s, no plugin or module error |
| L2 | **Not run** | |
| M1 pi turn | **Pass** | Tools listed, no "t3-code MCP unavailable", Background compaction off |
| M2 Fast | **Half** | Opus 5.5 offers Standard and Fast, Standard selected; other models not checked |
| M3 two children | **Pass** | Twins A and B finished within seconds; the root woke once with one digest carrying both and the third child's flag, and nothing stayed pending |
| M6 suggestions | **Pass** | "Suggest next prompt" on; pi threads showed none |
| M4, M5 | **Not run** | M5 is the tunnel, cockpit only |
| Base journeys | **Pass for what ran** | Cold shell and rollup: every load showed `4/10 · 2!` and `2/6`. Ask: answered Pear from the card, the child carried on. Stop: during `sleep 30`, "Run interrupted · Stopped by user", no Resume or Force stop. Children: as A5. Settlement: children that submitted settled at once. `loom-deploy --help` from the merged tree prints the verbs. Fresh-home boot: S3's boot 2. Not run: `/clear` (the preview tool's typing could not drive the slash menu), Visibility levels |
| Pop-out (DL-3702) | **Not reachable** | `threadPopoutsSupported` is `isElectron`, so the browser has no pop-out; it stays a visual check on Carl's desktop. The browser tests cover the crash |
| Reviewers' extra items | **Pass for what ran** | Non-blocking question: shown as a question card ("the agent carried on"), not "Input"; startup pull refusal: I2. Not run: batched Git status after a push, Mac tab keys, the phone items (Carl's) |

### Fixes

- **DL-3765, Carl's ruling DL-3793** (`ccac6c11cd4`): `display: false` at both `pi.sendMessage` sites in `apps/server/src/provider/Drivers/Pi/loomExtensionParts/backgroundJobs.ts` (Loom's own file); DL-3518's two marked lines deleted from `packages/provider-pi/src/server/adapter.ts` (**an upstream file**: it loses two Loom lines and gains none). `adapter.test.ts` 106/106, `loomExtensionParts/` 61/61, `loomExtension.test.ts` 12/12, `vp run check` on both files clean. §10 `pi-adapter`, §9 F1 and follow-ups row 14 updated.
- No other journey needed a code change.

### Also seen, not findings

- The archived root's Digest card names its archived child by raw id instead of title.
- The dev runner still cannot build its resource monitor (rustc 1.92 on the host); the server runs without process telemetry.
- Every edit under `apps/server` restarts the dev server and ends its pi processes; the idle check was rerun with no edits in between.
- Ctrl+K and typed text in the preview tab are unreliable right after a navigation; journeys were driven through the DOM where the keyboard failed.

### Verdict

**Fit to ship on `ccac6c11cd4`, with one thing for Carl to hear first:** the Escape card in the rulings recap describes behaviour this build does not have (Escape in the message box never stops a turn), and its off switch works only if added before the deploy. Nothing found is a regression from `origin/main` that this pull should fix.

Not exercised live: the mobile app (follow-ups row 1); the pop-out window (desktop only); the cockpit-only journeys of group E, M5 and D11's deploy row; and the "Not run" rows above, most of which rest on S2b's `/preview` pass or the suites.

## Second pass (2026-12-14, on `923d7cc706b`)

Thread `thread:mcp:e9cad2c0-6400-4276-a562-441d4eefc366:workstream-spawn:96fb5c89-dca8-4c77-abf9-dc5ff0fa5e71`, on the tree after the final catch-up merge (`7cc68c6c568`, #685, #682, #673). The same seeded home `.t3/s4/` and launcher as the first pass (server 13960, web 7351), restarted once for K5. About 22 short Haiku 5.5 turns. Running notes and the screenshots kept are in the gitignored `.artifacts/pull19-s4b/` (`notes.md`, `composer-child-prompt.md`, `c5-narrow-361.png`). No code changed.

**Every journey run passed.** Three halves could not be observed (below), and none of them is a failure.

| Group | Result | Evidence and notes |
| --- | --- | --- |
| Composer re-run (role, addendum, skills) | **Pass** | The S4 orchestrator root (Haiku) called `workstream_spawn` once. The coder child's own `prompt-debug/<id>.first.md` carries the work-model addendum, "You are a child thread", "You are a coder sub-thread" with the role's bullets and the shipping policy, and "Skills (18)", the same skill list as the first pass's capture (diff empty). Its user prompt opens with one `[From your parent orchestrator (an agent)]`, and no capture contains "sent this message, not the user". The child submitted `done` (`composer-child-prompt.md`) |
| C1 review follow | **Pass** | In "Add config loader"'s Diff, line 1 of `docs/config-plan.md` (written by the root) opened the author card; Open thread went to the root, labelled "The diff from "Add config loader", as you left it there". Its Turn submenu listed Turn 10 to 1 (the child has 10 turns, the root 12), and Turn 10's files were the child's (`docs/config-plan.md`, its own seed note). Back to review returned to the child; the root then showed no label, its own Changes scope and a Turn submenu starting at Turn 12 |
| C3 Since your message | **Pass** | A new pi thread: "Since your message · 10:35 PM" showed `notes/one.txt`; panel hidden, a turn wrote `notes/two.txt`; panel shown: "Since your message · 10:37 PM" with `notes/two.txt` only, not the branch diff. Changes picked, Diff tab closed and reopened from "+", and the panel hidden and shown: Changes each time |
| C4 images | **Pass** | `pic.png` open in Files. A turn that ran `ls -la && git status --short` and wrote another file left the same `<img>` node, src and no load event. A turn that ran `cp alt.png pic.png` replaced it (now 180 × 180); Refresh workspace files replaced it again. A `cp` from outside any turn waited for Refresh, which is upstream's trigger (#54097, DL-3524) |
| C5 narrow header | **Pass** | Panel dragged to 361 px: the base picker is the element under its own centre and opens the branch list; the toolbar row scrolls (`overflow-x: auto`, 156 px of content in 125 px) rather than covering it. Seen by the way: at that width the tab strip's scroll arrows cover the "+" button, so only Ctrl+T adds a panel; Loom adds no hunk to that layout, and `origin/main` has the same strip (`c5-narrow-361.png`) |
| C6 quote | **Pass** | A 12,000-line file outside the project, opened from an agent reply chip at `:4200`: triple-clicking line 4200 offered "Quote selection in composer", which added the chip "s4b-outside.ts L4200". In the Diff panel, line 1 of `notes/two.txt` opened the author card; Comment, then Quote, added "two.txt L1" |
| C9 DL-2700 | **Pass** | The outside file showed lines 4182 to 4217; after switching to another thread and back, still 4182 to 4217 |
| C9 DL-2701 | **Pass** | `big-table.md`, 1.3 MB of 252 fourteen-column tables, in the maximised panel at a 1,280 px window: a table 1,087 px wide against prose 708 px; scrolled to the end, "Table 252" and the end marker rendered; "Table 127" stayed in view across a thread switch. One single 1.3 MB table block renders as preformatted text instead, upstream's 128 KiB chunk limit |
| D7 flagged working thread | **Pass** | A thread that raised `needs_guidance` on itself, then ran `sleep 50`, stayed in the inbox as "Needs you · 34s"; an unflagged thread sleeping at the same time moved under "Working 1" |
| D9 Guest links still on | **Pass** | Guest links on, then `labsWarningAccepted` cleared from the browser's client settings (a fresh device's state): the Labs warning showed with Guest links on behind it, and after "I understand" Guest links was still on. Turned off again |
| D10 hidden model kept | **Pass** | "Show Claude Opus 5.5 (pooled) in the model picker" off. A seed thread on that model kept "Opus 5.5 (pooled)" in its composer, and its picker listed it without a search (109 rows scrolled), while a hidden model it never picked (Claude Opus 4.5) was absent. A Haiku thread's picker did not list Opus 5.5 (pooled). Switched back on |
| D12 PR number search | **Pass** | Sidebar search "708" put "Thread Deletion Purges All Stored Data #708" first |
| I3 setup card and state file | **Pass, one stage not seen** | The seed project got a setup action (run on worktree creation, wait before the agent). A message sent at once in New worktree mode showed "Setting up worktree…": Fetch base branch skipped, Check out files, Init submodules none, Setup, Start agent. `t3code-setup-state.json` went from `pending` to `ready` with exit 0 at 22:37:04.119, and the agent's first tool call printed what the script wrote. "Checking project" was not seen; the first read came about 15 s after sending. The script took 65 s because this host's interactive bash waits on a stale pyenv lock (below) |
| I4 PR panel | **Pass for what can be seen** | Open Loom PR #708, linked to a thread in the `server` project through `link_pull_request`: the panel shows its title, branches, "Resolve conflicts", 22 files, "1 of 6 passing" and the Summary, Timeline and Code tabs, and no merge-queue text anywhere. Merge was not pressed: it is a real PR, and conflicted |
| I8 large plan | **Pass** | A 1.14 MiB `.mdx` plan opened from an agent reply chip rendered as a plan (`plan-mdx`), from its H1 to its last heading and end marker, with no size refusal |
| K5 goal title after a restart | **Pass for survival; timing not observable** | Goal title edited in the root's Goal tasks panel: `loom_goals` and the browser's saved shell (`t3code:connection-runtime/shell`) carry only the new title. After the dev server stopped and started, a reload showed the new title in the panel and the old one nowhere. The sidebar shows no goal title (only the "2/6" badge) and the app does not load while the server is down, so "before the stream catches up" could not be watched |
| L2 check command | **Pass** | An agent in the `server` project, asked for a one-line test change finished "the way AGENTS.md says", ran `vp test run src/environmentTheme.test.ts` (exit 0) and `vp run check` from the worktree root (exit 0). It ran neither `vp check` nor `vp run typecheck`. Its edit restarted the dev server mid-turn, and Loom resumed the turn ("T3 Code restarted and resumed this turn"). The edit was reverted |
| M4 stop with a steer queued | **Pass** | During `bg_wait` (the agent moved `sleep 60` into a background job), a steer showed as a Steer row. Stop gave "Run interrupted · Stopped by user", and no turn started in the next 12 s; the next message was accepted and answered NEW-OK. Stop with a queued steer ends the pi process by design (`interruptTurn` terminates on `settleWhenIdle`), and the next message launched a fresh one |
| H3 edit a task | **Pass** | Task created (weekdays 09:00, "Next run in 10h"); Edit opens "Edit task" with an empty optional Gate script; Cancel leaves "Next run in 10h". Deleted afterwards |
| `/clear` | **Pass** | Typed with real keys, `/clear` from the slash menu showed "Your next message starts a fresh session"; the next message sat under a "New session" divider, read from an empty context, and was answered NONE-SEEN |
| Visibility levels | **Pass** | At Zen and at Hide all, the seeded root's timeline still shows Digest, Handed off, Deadlock, Stall nudge, Attention (both), Thread notification, Yield, Brief needed and the gate notices. Reset to Show all |
| #682 chip tooltips | **Pass** | One tooltip each, no `title` attribute, no `console.error`: a thread mention in an agent reply ("Done · Coder") and a consult card's thread chip (the thread's title). Existing file chips carry no tooltip by design; a missing-file chip could not be produced (a moved file's mention turns to plain code or keeps its link). The hidden tab delays real hovers, so the hover was dispatched as pointer events |
| #682 folded question | **Pass, on Loom's rail** | Pi's questions render in Loom's open-questions rail, not in upstream's composer panel that #682 changed (that panel shows only provider-native questions). Minimised, a question whose body had bold, inline code and a link reads "Pick2 · now · the agent is waiting": one line, no markup. Upstream's folded panel stays with S2b's preview fixture (B12) |
| B2 promotion receipt | **Not run** | Needs a code-query thread promoted into a comment; the seed has none |

**Not observed, and who can:**
- I3's "Checking project" stage: a faster first read on any instance.
- K5's paint before the stream: Carl on a slow connection.
- I4's Merge on an unconflicted PR: Carl, on a PR he means to merge.
- B2's promotion receipt: S2b's fixture.

**Host, not Loom:** `~/.pyenv/shims/.pyenv-shim` is a zero-byte lock left on 8 December. Every new interactive bash on this machine (terminals and setup scripts) waits for `pyenv-rehash`'s 60 s timeout because of it. Deleting the file clears it; this pass left it in place.
