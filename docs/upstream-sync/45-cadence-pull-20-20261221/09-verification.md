## 9 (continued). Verification: S4's journeys, S2b's `/preview` pass, the phone checks and the test run times

The sequencing table in [`README.md`](README.md) names this file for S2b, S4 (both passes) and the post-deploy session. Journeys run on one seeded dev-verify instance (`docs/dev-site-testing.md`) unless a line says otherwise, and each says what to do, what a pass looks like and the seam it proves, cited as §6, "title" (or the zone file's row where no seam covers it). Groups are lettered and a journey is cited as, for example, D4. Every journey is in exactly one pass: **pass 1 has 47, pass 2 has 27** (group counts in the table below). Group E and the last list ("Not reachable on a dev instance") are for the post-deploy session and Carl, not S4.

Anything S4 reports to Carl about a key or a switch says whether it was run. DL-4051 (Escape in the message box) is **read, not run** until journey B3 runs it.

### Before the journeys

1. **The instance.** Pass 1 runs on S3's tree, pass 2 on the tree after the catch-up merge. Start `vp run dev` with every `PI_*`, `T3_*`, `T3CODE_*` and `LOOM_*` variable unset (pull 19's `.artifacts/pull19-s4/run-dev.sh` is the model), read the real ports from the `[dev-runner]` line, and let the first run seed the home from a read-only slice of the cockpit's database. Copy in the cockpit's `settings.json` without favourites, project overrides, guest sharing, usage sources and the embedding provider, with every model (default, text generation, the workstream presets, failover) set to Haiku 5.5 (pooled), and the cockpit's `keybindings.json` (110 rules on 22 Dec) **before the server's first start** (journey J1 reads what that start writes). The seeded home points at Carl's real checkouts, so it is a foreign home: expect about 30 wake turns refused by the foreign-home guard at boot (pull 19's S3), and journey I3 relies on it.
2. **The seed.** `vp run dev:seed` runs `apps/server/src/dev/seedWorkstream.ts`, which does not compile until S2a re-points it (trial l.63 imports `CodexAdapterV2.ts`, l.72 the moved replay harness; §10 `seed`). Pass: the seeded workstream (a root with children, a coder child with turns and commits, a child awaiting acceptance and a root needing guidance) appears in the sidebar with its children. Proves §6, "Upstream's test tree moved under Loom's tests".
3. **Replay first (DL-3535).** Start one `Replay (dev)` turn from the picker (`Ctrl+Alt+Shift+R`, or `window.t3dev.replay("showcase")`). Pass: it streams and reaches Done. Free turns work on a Loom dev server since Loom #703, so every journey that only needs a turn uses Replay. Journeys marked **pi** need pi's own behaviour and use real pi turns on Haiku 5.5 (pooled), the cheapest model that works (pull 19: about 20 per pass). If Replay does not reach Done, every live turn is a Haiku turn and `s4-record.md` says so.
4. **What S4 must not press on a dev instance.** The composer's microphone on `localhost` (the first press downloads the 731 MB default speech model; 2.35 GB if Cohere Transcribe 2 is selected); Settings → Voice → Download or Use model; any Update now, Update all, Update server or the sidebar's update control; Settings → Providers → Advanced → "Automatically update provider CLIs"; Move in the machine-load warning or "Continue on another machine…" on an instance linked to a real machine (each is a real move); Secure key with a real key. Thread groups go on only on the dev instance, never on the cockpit.
5. **Stop what you start, by the PID you tracked.** Use the harness's own stop for `vp run dev` (`vp` does not pass SIGTERM on); never kill by pattern. Every edit under `apps/server` restarts the dev server and ends its pi processes, so F9's idle wait runs with no edits in between. The preview tab is never on screen, so the browser throttles it: screenshots and the virtualised timeline can lag a few seconds (pull 19), which is the harness, not a finding.

### S4's journeys

| Group | Pass 1 | Pass 2 |
| --- | --- | --- |
| A. Workstreams and sub-threads | 2 | 2 |
| B. Chat and composer | 5 | 4 |
| C. Right panel, files and diffs | 12 | 6 |
| D. Sidebar, palette, archive and settings | 9 | 6 |
| E. Links, sign-in and updates (post-deploy, on the cockpit) | 0 | 0 |
| F. Pi threads | 8 | 1 |
| G. Orchestration | 2 | 0 |
| H. Agent tools and scheduled tasks | 0 | 2 |
| I. Server platform and dev tooling | 3 | 1 |
| J. First boot and keybindings | 2 | 0 |
| K. Shared packages | 3 | 3 |
| L. The week underneath | 1 | 2 |
| **Total** | **47** | **27** |

**Pass 1** (S3's tree) runs the journeys that prove a silent loss first, in this order: F1, F2 and F3 (pi's prompt and tools after the extension port; start F3's long wait first and run the rest while it waits), I3, D4 and D5 (flags on rows), K1 and K2 (goals and consults after the shell-state move), B2 (the `!` menu), D3 and C8 (copied links), C4 (the Diff comment box), B3 (Escape), A2 (the conversation jump), B1; then the rest of pass 1 in group order. **Estimate: 85 to 100 minutes** (pull 19's first pass: about 50 checks in 84 minutes; this one has 47, with more prompt captures to read), and 15 to 25 Haiku turns.

**Pass 2** (the caught-up tree) starts with any pass 1 journey left unrun, then spot-checks what the catch-up merge brought (the journeys whose files it touched), then its own 27: the journeys neither of pull 19's passes ran (A4, B9, H1, I4, K6, L2; B3's peek half and D4's Offline half sit in pass 1 beside the silent-loss checks they share a set-up with) and those needing the most set-up. Start F9's 35-minute idle and H1's scheduled fire first and run the rest while they wait. **Estimate: 70 to 85 minutes** (pull 19's second pass: 22 journeys in 58 minutes), about 15 Haiku turns; plus 40 to 50 minutes for the phone list if the emulator runs (below).

#### A. Workstreams and sub-threads

1. [pass 1] Open the Workstream panel on the seeded root and start a Replay turn in one of its children. Pass: the child's row and its last-message preview update while it runs, with no reload, and the Goal tasks panel lists the goal. Proves B.8 LI-1, the Loom-only `apps/web/src/loom/threadShells.ts` (DL-4026), which the Workstream panel and Goal tasks read every thread shell through.
2. [pass 1] **pi** In a root whose newest turn is long (an orchestrator turn that spawns a child part-way through), reload the page cold, then use "show me where this happened" on that child in the Workstream panel. Pass: the timeline lands on the dispatch row, not on the turn's first message. Proves §6, ""Show me where this happened" and the gaps in long turns" (B.6 unmarked edit 10).
3. [pass 2] In an isolated child that has a finished grandchild in its checkout, use "Restore files" on an earlier turn. Pass: the restore is allowed. Proves B.3's `CheckpointRestoreSafety.ts` hunk 2 (#712's exemption re-homed into upstream's `isStoppedPeer`).
4. [pass 2] **pi** Subagent banner (pull 19's A4, never run). Write to a coder child first (a child reaches `ask_user_question` only after a human writes to it), then have it ask a blocking question, so the root shows "Subagent needs input · … · Open question". Click it, then open the child's MDX report and choose "Comment on this block". Pass: the click goes to the child, and the chip lands in the child's composer, not the root's. Proves DL-3519.

#### B. Chat and composer

1. [pass 1] In the seeded root, find an orchestrator message that mentions a child. Pass: the mention shows the child's status dot; clicking it opens the child in the main view, not beside the root. Proves §6, "Thread mentions and the preview-annotation gate after upstream's narrow subscriptions" (DL-4029, DL-3519).
2. [pass 1] In the composer type `!Fix`, then `see !Fix @a.ts:12`, then `!Fix $5`, then `:` and part of a skill name. Pass: the first opens the Threads menu; the second and third open nothing; the last opens the skill list. Proves §6, "The `!` thread menu after upstream moved the composer's trigger detector" (DL-4028) and §6, "The composer this week: `:skill` expansion, secrets and pasted keys".
3. [pass 1] Escape. Have an agent write an `.mdx` plan and open it in the right panel (the seed has none). With a turn running (Replay is enough), open a plan section's peek and press Escape. Pass: the peek closes and the turn keeps running (DL-3527). Then click into the empty message box and press Escape. Pass: the turn stops and "Stopping" shows. Start another turn, type text and press Escape: it does not stop; open the `!` menu and press Escape: the menu closes and the turn does not stop. Last, Ctrl+Enter (Cmd+Enter on a Mac) sends a message as before the deploy. Record exactly what each press did: this is the first run of DL-4051 (pull 19 found Escape in the box never stopped a turn). Proves §6, "Escape in the empty message box stops a running turn".
4. [pass 1] **pi** Ask a pi thread to ask one single-choice and one multi-choice question. Pass: round radios and checkboxes with the key at the right, Loom's one-line summary and the question's age still shown; folded, the question reads as plain text, not markdown; Loom's rail beside it still shows numbered rows; the sidebar row reads "Input · <age>". Proves §6, "The question card goes back to radios" (DL-4030).
5. [pass 1] Read the seeded root's and coder's timelines. Pass: the "Handed off" receipt, a consult card and a control message's sender line ("Sent by T3 Code · Kickoff brief") render; wheeling over the context panel's rail scrolls the chat. Proves §6, "Threads can open at the last message, and activity rows name commands and file creation".
6. [pass 2] **pi** In a pi thread with one finished reply, type `/`. Pass: the menu lists `/side`, `/btw`, `/fork`, `/clear`, `/handoff`, `/retro` and `/secret`; `/fork` is absent while the agent is working. Proves §6, "Upstream's /fork beside Loom's Query, side chat and /handoff" (DL-4049).
7. [pass 2] Paste `OPENAI_API_KEY=sk-test-000000000000` into the message box. Pass: it becomes a chip, and "Paste as is" puts the text back. Paste it again, choose Secure key and do not send. Pass: the draft holds ``OPENAI_API_KEY (saved in `…/secrets/files/<hex>`; …)`` and not the value, and the file exists under the dev home's `userdata/secrets/files/` with mode 600. Proves §6, "The composer this week: `:skill` expansion, secrets and pasted keys" and §6, "What leaves the machine: guest sharing, secrets, broadcast mode, TanStack Source".
8. [pass 2] **pi** Select text in a pi reply, then a passage of an MDX plan in the right panel. Pass: the reply offers Cite and "Ask in side chat"; the plan offers Comment and Query ("Ask the author's fork"). Proves §6, "Upstream's /fork beside Loom's Query, side chat and /handoff".
9. [pass 2] **pi** Promotion receipt (pull 19's B2 second half, never run). On a plan passage choose Query, then Promote to author. Pass: the author's timeline shows the promotion receipt, and its "promoted from" link opens the query thread. Proves §6, "Upstream's /fork beside Loom's Query, side chat and /handoff" (DL-4049: Query stays).

#### C. Right panel, files and diffs

On the seeded root and its coder child (turns and commits), in full: pull 19's first pass ran short here.

1. [pass 1] **Review follow.** From the root, follow the child's review in the Diff panel, open the Turn submenu and pick a turn. Pass: the "following" label shows, and the turns, checkpoints and files are the child's. Return, and the label clears. Proves B.7's `DiffPanel.tsx` hunks 1 to 3 (Gate 1 reads).
2. [pass 1] **A child's own lines.** Open the Diff panel in the coder child. Pass: it opens on "Written by <child>", the "Written by" toggle is in the header, and a turn that touched files other threads edited names those threads. Proves B.7's `DiffPanel.tsx` rows (#709).
3. [pass 1] **Since your message.** Select it, hide the panel, run a turn, show the panel. Pass: the interval diff, not the branch diff. Pick Changes, close and reopen the panel. Pass: it opens on Changes. Proves B.7's `DiffPanel.tsx` rows (#53158's scope).
4. [pass 1] **Author card, comment box and quote.** Select lines in the Diff panel, type a question in the author card and press Comment. Pass: upstream's comment box opens holding the question, and Comment adds a review chip; Quote on the card adds a quote chip. With "Written by" off, selecting lines opens upstream's box directly, with Quote. Proves §6, "The Diff panel's comment box and Loom's author card" (DL-4032).
5. [pass 1] **Quote outside the diff.** Select lines in an out-of-workspace file and in a `.mdx` raw view, and press Quote. Pass: a quote chip each time. Proves B.7's `AnnotatableCodeView.tsx` rows.
6. [pass 1] **Change keys.** In the whole-file change view press `[` and `]`. Pass: they step through the changes and type nothing into the composer. Proves §6, "Region-owned keys: `data-loom-keys` and `aria-keyshortcuts`" (DL-4052).
7. [pass 1] **Base directory.** Have an agent write a `.md` and a `.mdx` in a subfolder, each with a relative image, and open both. Pass: both images show. Proves §6, "Markdown base directory converges on upstream's rule" (DL-4033).
8. [pass 1] **Copy on a panel.** Ctrl+Shift+C (Cmd+Shift+C) with a `.mdx` document active, then with Goal tasks and with Workstream active. Pass: the first copies the document's path; the others copy the thread link on Loom's own origin (the dev server's address), not the hosted app's. Proves §6, "Goal menu, copied links and Move to project after upstream's menu changes" (DL-3520).
9. [pass 1] **The "+" menu and reopen.** Pass: it shows Goal tasks (G), Workstream (W), Context (C), Subagents (A, enabled on a root with children) and Side chat (S); a closed Workstream tab and a closed Subagents tab each come back with the reopen-closed shortcut. Proves B.7's right-panel rows.
10. [pass 1] **Right panel width.** Size the panel in the root, open its child, then another workstream. Pass: the child keeps the root's width, the other workstream its own. Turn on Settings → Appearance → "Use one right panel width in every thread". Pass: one width everywhere. Turn it off again. Proves §6, "Right panel width: upstream's switch beside Loom's per-workstream width" (DL-4034).
11. [pass 1] **Chat file chips.** Have an agent reply naming a bare path in prose, the same path in a code block, and an absolute path outside the workspace. Pass: all three become chips that open the file; the outside file reads and lists as before. Proves §6, "Terminal link patterns moved into a package" (DL-4031) and §6, "The WebSocket handlers split into per-group layers" (Loom's DL-89 file handlers).
12. [pass 1] **Narrow header.** Drag the panel to about 360 px. Pass: the base picker stays clickable, the toolbar scrolls instead of covering it, and "vs" stays on one line. Proves §6, "Narrow Diff header against upstream's comparison-label fix".
13. [pass 2] **Files tree.** Right-click a file. Pass: "Open in new tab" opens a kept tab; "Changed only" still shows change marks. Proves B.7's file-browser rows.
14. [pass 2] **Thread details and Git actions.** Open a repository thread's details card, then switch the worktree's branch in a terminal. Pass: Git actions are hidden and Changes is shown (#57973); the branch label follows the switch (Loom's worktree-bound sync in `GitActionsControl.tsx` still mounted). Proves §6, "Pull requests and Git actions this week".
15. [pass 2] **Large diff.** On a branch with 40 or more changed files, all unfolded, scroll fast to the end; repeat with "Since your message". Pass: files fill in without a one-by-one cascade, and folding works. Proves B.7's `DiffPanel.tsx` rows against upstream's diff performance work.
16. [pass 2] **Inline diff edit.** Type in the new side of the whole-file change view. Pass: the edit applies, and comments above it move with their lines. Proves §6, "The Diff panel's comment box and Loom's author card".
17. [pass 2] **Annotation.** In a Browser tab, start Annotate, switch thread and back. Pass: the pick is still live, and no panel opens over the annotation pop-up while it is open; Cancel ends it (DL-1214). Proves §6, "Thread mentions and the preview-annotation gate after upstream's narrow subscriptions" (DL-4029).
18. [pass 2] **Pull 18 regressions.** An out-of-workspace file returns to its line after a thread switch (DL-2700); a table in a `.md` over 1 MB bleeds wide (DL-2701). Pass: both as on `origin/main`.

#### D. Sidebar, palette, archive and settings

1. [pass 1] Right-click the seeded workstream root in the sidebar, then open its header menu and the palette's thread menu. Pass: Goal ▸ is first and opens its two items; no "Move to project…" in any of the three (a childless thread's menu has it). Proves §6, "Goal menu, copied links and Move to project after upstream's menu changes".
2. [pass 1] Drag the root onto another project's folder, then drag a plain thread there. Pass: the root is refused with no dialog; the plain thread opens the Move dialog with that project chosen. Same seam as D1.
3. [pass 1] Copy a thread link four ways (sidebar "Copy link", the header menu, the palette's thread copy, Ctrl+Shift+C with no panel open) and copy a thread mention; paste each. Pass: every one starts with the dev server's own address, not the hosted app's. Same seam as D1 (DL-3520).
4. [pass 1] **Flags on rows.** Pass: the root flagged `needs_guidance` reads "Needs you" in amber with the filled user-alert icon and does not fade; it stays in the inbox; the root of the held child carries the amber `· 1!` pill, whose popover lists the held child. Then start a Replay turn on the flagged root and stop the dev server while it runs. Pass: that working row reads "Reconnecting" or "Offline" over its Loom label (pull 19 saw idle rows only: upstream shows Offline only on rows at work); after the restart it reads "Needs you" again. Proves §6, "Row status: Loom's flags inside upstream's shared status helper" and §6, "Waiting on you versus background work, and Loom's flags" (DL-4035).
5. [pass 1] A root whose sub-threads are still running and which has an unread finished turn. Pass: it reads "Waiting", not "Done". Same seams as D4.
6. [pass 1] With Sub-threads on, search a phrase that hits an archived root and a sub-thread. Pass: the arrow keys move through every row kind, Enter opens each, the results stay open, and Escape clears. Proves §6, "Sidebar search: recent searches meet Loom's archived-root and sub-thread results" (DL-4036).
7. [pass 1] Settings → Archive: search a child's title, then press Ctrl+F (Cmd+F). Pass: its root shows above it, the child indented with ↳ and its role; Ctrl+F puts the cursor in the search box. Proves B.8's archive rows (DL-3522).
8. [pass 1] Open an archived root from thread search. Pass: it reads "Archived N ago" with Unarchive beside it. Proves §6, "Relative times moved into the shared client package" (DL-4027).
9. [pass 1] **Settings as shipped.** Read Settings → Labs, Maintenance, Providers → Advanced and the settings list. Pass: Labs shows Workflows, Thread groups, Background compaction, Group color background and Broadcast mode, all off, and no group headings in the sidebar; Maintenance → Agent feedback reads "When I ask"; "Automatically update provider CLIs" is shown and off; there is no Home Screen widgets entry. Change nothing. Proves §6, "Thread groups and row arrangement", §6, "Upstream's workflows stay off and withheld", §6, "Agent feedback defaults to "When I ask"; pi still cannot send it", §6, "Updates: the hourly release check and the provider auto-update switch", §6, "Home Screen widgets made by agents".
10. [pass 2] Focus the empty sidebar search box. Pass: recent searches list; Enter or a click on one fills the box; "Clear search history" empties the list. Same seam as D6.
11. [pass 2] Snooze any thread for one minute and wait. Pass: the row reads "Woke" in blue with a filled alarm icon; clicking the label does not dismiss it; the row's snooze menu has "Dismiss Woke notification". Proves §6, "Waiting on you versus background work, and Loom's flags".
12. [pass 2] In the palette choose a project chip, then type. Pass: thread titles narrow to that project. Proves B.8's `CommandPalette.tsx` rows.
13. [pass 2] Open a workstream root whose workspace folder is missing (rename the seeded project's folder, then put it back). Pass: the warning offers no "Continue without project". Same seam as D1.
14. [pass 2] With project sorting by recent activity, ask a question in a document query on a thread whose project is not first. Pass: the project order does not change. Proves §6, "Side threads in the project order" (DL-4037).
15. [pass 2] Ask the server to move a workstream root that has sub-threads, and a side chat, to another project, by any client path that still offers a move (the menus hide it for a root, so this is the server's own refusal; from the browser console's RPC client if nothing else reaches it). Pass: the root is refused with "This thread has sub-threads, which cannot move with it."; the side chat with upstream's "Side chats cannot change projects." If no path reaches the server, record "not reachable" and rely on Gate 1's read of `apps/server/src/project/ThreadWorkspaceService.ts` (trial l.215 to 229). Proves B.5's `ThreadWorkspaceService.ts` row.

#### E. Links, sign-in and updates: on the cockpit after the deploy (post-deploy session)

Not S4 journeys and not in the counts above; listed so S4 does not try them on a dev instance.

1. A browser on the cockpit: a thread's composer and Settings → Voice. Pass: no microphone button; a Raw audio switch, off. Read only. Proves §6, "Voice: Raw audio and new models, off and inert for pi".
2. Two hours after the deploy: `ls ~/.t3/cockpit/userdata/speech; journalctl --user -u loom-cockpit --since "-2h" --no-pager | grep -E 'Server update ready to install|Could not stage a server update'`. Pass: no `speech` folder and no "ready to install" line (run on 22 Dec: no folder, no line). Proves §6, "Nothing updates the server or pi by itself" (DL-4050).
3. In a pi thread, mention a thread from the linked machine. Pass: the agent's prompt names that machine (DL-4025). Then Projects menu → uncheck the linked environment. Pass: its projects and threads leave the sidebar and the cockpit's workstream roots keep their pills; check it again.
4. Over the tunnel, reload a tab signed in before the switch, and open a fresh pairing link in a private window. Pass: both signed in without re-pairing.
5. Search Settings for "deploy". Pass: the Deploy row is found (pull 19's D11; it shows only where a deploy is available).
6. `sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*) from auth_sessions where revoked_at is null and expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')"` before and after the deploy (22 Dec: 6). Pass: the deploy does not lower it, allowing for sessions that simply expire.
7. The first `html_preview` after the deploy. Pass: it downloads Chrome 159 into `~/.t3/cockpit/tools/chrome-headless-shell/linux64/159.0.8154.112/` and renders (22 Dec: only the two 158 builds there; #607 item 5).
8. `grep -c workflowsEnabled ~/.t3/cockpit/userdata/settings.json` prints 0 (22 Dec: 0), or the key is `false`. Proves §6, "Upstream's workflows stay off and withheld".
9. `python3 -c 'import json; print(len(json.load(open("/home/Carl/.t3/cockpit/userdata/keybindings.json"))))'` prints 112 (22 Dec: 110), the two effort rules J1 saw appended and nothing else. Proves §6, "Keybinding defaults keep Loom's order on upstream's new fields".

#### F. Pi threads

1. [pass 1] **pi** **What a pi agent reads.** From an S4 orchestrator root, `workstream_spawn` one child with a role (a coder). Read the child's `userdata/prompt-debug/<thread>.first.md`. Pass: the role overlay, the workstream addendum and its skills are present, and the system prompt has no "T3 Code orchestration", pull-request-linking or "T3 Code browser" text. Run first. Proves §6, "Loom's session composer at the production root" and §6, "What a pi agent reads after the merge" (DL-4012 port (i), DL-905).
2. [pass 1] **pi** **Withheld tools.** In that child (a researcher-role thread does as well), run `python3 -c "import os,json; n=json.loads(os.environ['T3_LOOM_HIDDEN_TOOLS']); print(len(n), [x for x in n if 'widget' in x])"`, then `tool_search` for "home screen widget", "delegate task" and "send feedback", then ask it to call a tool its role withholds. Pass: `75` and the three `t3_widget_*` names; no `t3_widget_*`, `delegate_task` or `t3_feedback` in the results; it cannot see or call the withheld tool under either name. Proves §6, "Pi's MCP extension is now a real file, and Loom's edits must be ported into it" and §6, "Three Home Screen widget tools, withheld by one line in `families.ts`" (DL-4011, DL-4012).
3. [pass 1] **pi** **A long tool call.** Have a pi thread hold a T3 tool past five minutes (`bg_wait` on a six-minute `sleep` job, or `consult_thread` on a large thread). Start it first. Pass: the call returns its answer, not a fetch timeout. Proves §6, "Pi's MCP extension is now a real file, and Loom's edits must be ported into it" (`post()` over `node:http`).
4. [pass 1] **pi** Ask the model to write a file of a few hundred lines. Pass: a write row appears while the call is still being written, before it runs, and the thread is not flagged as stalled. Proves §6, "Tool calls shown while the model writes them, and Loom's stall heartbeat" (DL-4013).
5. [pass 1] **pi** Press Compact on a pi thread too short to compact. Pass: the turn ends completed with no error banner and no automatic resume turn (#655; pull 19 saw a red "Nothing to compact" work row, which is pi's own and stays). Proves §6, "Pi's turn tokens: upstream now sums them".
6. [pass 1] **pi** After a pi turn ends, read its row in the dev home's `loom_usage_ledger`; then stop a turn before any reply. Pass: the row's tokens equal the turn's `turnTokenUsage`; the stopped turn writes no row. Proves §6, "Pi's turn tokens: upstream now sums them" (DL-4014).
7. [pass 1] **pi** Start any pi turn and read the provider status and the pi process's argv (`/proc/<pid>/cmdline`). Pass: pi reports 1.10.0 from Loom's bundled copy; no pi on `PATH` is spawned. Proves §6, "Pi's adapter loads lazily, and must still spawn Loom's bundled pi" (DL-4015).
8. [pass 1] **pi** Prompt suggestions. In a root pi thread, type a message and let the turn finish; then look in a workstream child after an agent-sent turn. Pass, if "Suggest next prompt" is on: a greyed suggestion appears in the root's empty composer and Tab accepts it; none appears in the child. If Carl has ruled it off: no suggestion and no second pi process starts. Proves §6, "Prompt suggestions now run for pi, on by default" (DL-4048).
9. [pass 2] **pi** Leave a long-cache pi root idle 35 minutes with no server edit, then send. Pass: its pi process was not released at 30 minutes (no fresh launch in the log) and it answers from a warm cache (cache-read tokens above 0). A 2-minute wait proves nothing. Proves §6, "Pi's per-thread idle release" (DL-4023).

#### G. Orchestration

1. [pass 1] **pi** From the S4 root, `notify_thread` the F1 child while it is busy, and read the child's next message in its transcript. Pass: it opens with Loom's `[From your parent orchestrator (an agent)]` label only, and no `[T3 Code: … sent this message, not the user.]` line. Proves §6, "What a pi agent reads after the merge" (DL-4025).
2. [pass 1] **pi** In a pi thread, reply to an earlier answer with a Reply chip, then send `/fork` after that reply (or switch the thread's provider and back). Pass: a new thread holds the history up to that reply, its breadcrumb says it was forked from the source, and the source is unchanged; the fork's first prompt (`prompt-debug`) names no `t3_thread_read`, and its agent does not try to call it. Proves §6, "Hand-offs to pi would point at `t3_thread_read` again" (DL-4043) and §6, "Upstream's /fork beside Loom's Query, side chat and /handoff".

#### H. Agent tools and scheduled tasks

1. [pass 2] **pi** Settings → Scheduled tasks: create a task bound to a pi thread, check its Delivery field, set it to fire within minutes, and start a long turn in that thread before it fires. Pass: Delivery reads Queue; the fire queues behind the turn, its row shows "queued" in between, and it starts when the turn ends; the run's first message is the prompt with the task's author label and no `[T3 Code: scheduled task …]` line; editing the task shows an empty optional Gate script and the next run time unchanged. Delete the task. Proves §6, "Scheduled tasks bound to a thread" and §6, "Scheduled tasks gain a send mode that changes nothing by default" (pull 19's G6 and H3 halves, never run).
2. [pass 2] **pi** Have a pi thread call `watch_pull_request` on an open Loom PR (read only; never merge). Pass: the watch shows as background work under the status line and expands inline with the PR's title, checks and author readable. Proves §6, "Waiting on you versus background work, and Loom's flags".

#### I. Server platform and dev tooling

1. [pass 1] Mark a provider exhausted (a usage-limit mark), then load Settings → Providers fresh. Pass: the card shows the mark at once, not only after a status update. Proves §6, "The WebSocket handlers split into per-group layers" (the exhaustion overlay, DL-4022).
2. [pass 1] After an agent turn in a worktree thread, open the branch picker. Pass: Loom's `refs/t3/loom-*` refs do not appear, and the picker does not reload after the turn alone. Proves B.5's VCS rows.
3. [pass 1] **Foreign home.** On this instance (seeded from the cockpit), open a thread in a project whose folder is one of Carl's live checkouts, type in its composer (#57169 prepares a checkpoint while you compose) and wait two status-poll intervals. Pass: `ls "$(git -C <checkout> rev-parse --path-format=absolute --git-common-dir)" | grep -E 't3-refresh|t3-checkpoint-prep'` prints nothing (run on 22 Dec against Carl's `/home/Carl/loom` checkout: nothing), and the server log shows the foreign-home guard refusing `GitVcsDriver.saveIndexRefresh` and `CheckpointStore.prepareProjectCheckpoint`. Proves §6, "The foreign-home guard on Git's index refresh" (DL-4018) and DL-4054.
4. [pass 2] New worktree mode in a project with a setup script: send at once and read the setup card within a few seconds. Pass: "Checking project" shows before the setup stages, and `t3code-setup-state.json` reads ready before the agent's first tool call (pull 19's I3, whose first stage was never seen).

#### J. First boot and keybindings

1. [pass 1] **First start with Carl's files.** Before the instance's first start, `cp` the cockpit's `keybindings.json` aside; after the start, diff the two and read the server log. Pass: two rules appended, Ctrl+Shift+, and Ctrl+Shift+. for the composer's reasoning effort (110 rules to 112), nothing else moved, no Ctrl+Tab rules added (his file already binds both commands), and no settings warning in the log. Fills `deploy.md` item 8's S4 slot. Proves §6, "Keybinding defaults keep Loom's order on upstream's new fields" (DL-4020).
2. [pass 1] Settings → Keybindings, then the composer. Pass: the reasoning-effort shortcuts are listed and lower and raise the effort; Loom's Mod+Alt+] and Mod+Alt+[ still move between thread tabs. Same seam as J1.

#### K. Shared packages

1. [pass 1] On the seeded root's goal, edit a task's text, then reload the page. Pass: the edit shows in the goal tree and the sidebar's goal badge, with no other change. Proves §6, "The client's shell state moved to a new file without Loom's lines" (DL-4021, DL-3230).
2. [pass 1] **pi** Open a thread whose agent is consulting another (F3's `consult_thread` does), then search for an archived root. Pass: the live-consult chip shows while the consult runs, and Loom's cached rows (shell-less threads) still list in search. Same seam as K1.
3. [pass 1] Delete the browser's session cookie, keep the tab, then reload. Pass: the open tab stops retrying (pull 19: it settled on "… did not accept this device · Reconnect"); the reload lands on the pair page; Settings and the palette show "Sign in required". Proves B.9's `connection/driver.ts` row (both probes).
4. [pass 2] Open a new thread from a scheduled task (H1's) and from a Loom hand-off (`/handoff`). Pass: each first message keeps Loom's origin label and control card. Proves §6, "The contracts are backward compatible both ways" (`initialMessage.loom`).
5. [pass 2] Save a Loom server setting (Settings → workstream model presets) and reload. Pass: it persists. Same seam as K4 (`ServerSettingsPatch`).
6. [pass 2] Goal title before the stream (pull 19's K5, timing never observed). Edit a goal title from the Tasks panel, stop and start the dev server, reload with the network throttled in the tab. Pass: the sidebar paints the edited title from the saved thread list before the stream catches up; if the paint cannot be watched, record that the old title appears nowhere. Same seam as K1 (the skip-persist `goals` clause).

#### L. The week underneath

1. [pass 1] Pull 18's base journeys, as pull 19 ran them: cold shell and rollup (the root's badge and goal count on every load), ask (answer a question from its card), stop (during `sleep 30`: "Run interrupted · Stopped by user", no Resume), `/clear` with real keys, children, settlement (a handed-back child settles, one without an outcome does not), visibility levels (Loom's cards stay at Zen and Hide all), and `loom-deploy --help` from the merged tree. Pass: each as on `origin/main`.
2. [pass 2] Open the pi model picker. Pass: it lists pi's own catalogue, with no upstream Claude-driver entries; on Fable 5.2 and Mythos 5.2 Fast and Standard are offered with Standard selected (pull 19 checked Opus 5.5 only); other pi models offer no Fast; a new pi thread made with the default-model setting cleared opens on Opus 5.5 (`cliproxy/claude-opus-5-5`). Proves §6, "Claude Opus 5.6 and Sonnet 5.6".
3. [pass 2] Turn on Settings → General → "Only when a thread needs you", then let a root and a workstream child finish. Pass: no completion alert for either; a question in a child still alerts with its header. Turn it off. Proves §6, "A switch to quiet finished turns sits beside Loom's quiet children".

#### The phone list on the emulator (pass 2, only if it runs)

Only if the emulator runs by S4 pass 2 (`ls /dev/kvm` prints the device; on 22 Dec it does not, and it will not until Carl runs the laptop script that restarts the VM, §8.1 and `deploy.md` item 14). Then, on `loom-fold-16`, install the dev client with `vp run mobile:install android` (its native fingerprint changes this pull, so the first run rebuilds it locally, about 9 minutes), pair it with the S4 instance and run phone checks 3 to 16 and 18 to 21 below against the seeded workstream. Pass: each as stated. If it does not run, S4 skips this and the phone list is a `follow-ups.md` row for the post-deploy session.

#### Not reachable on a dev instance, and who can

- **Merge from the app** on a real, unconflicted PR: Carl, on a PR he means to merge (#721 item 2).
- **Mac keys** (Cmd+Alt+3 and Cmd+Alt+4 on the Usage page): Carl on a Mac (#721 item 2).
- **The desktop pop-out** (Labs, off): Carl, only if he uses pop-outs.
- **Ctrl+Tab's switcher** shows a flagged root as "Needs you", not its run state (DL-4035): desktop app only (browsers keep Ctrl+Tab), so Carl on the desktop app.
- **Group E**: the post-deploy session on the cockpit.
- **Pull 19's B4 to B9 and B12**: rest on S2b's `/preview` fixtures by design.

### S2b's `/preview` screenshot pass

The harness is `docs/web-component-preview.md`. **The `/preview` route does not load at all until three S1 web lane edits land:** `apps/web/src/preview/fileChangeViewFixtures.tsx` l.16 and l.73 still import and name `ClaudeAdapterV2.ts` (DL-4016; Vite cannot resolve the `?raw` import, a build error, not a type error), `apps/web/src/preview/loomPreviewGroups.tsx` imports `GoalTasksPanel`, which reads `useThreadShells` (DL-4026, B.8 LI-1: the new `apps/web/src/loom/threadShells.ts`), and `apps/web/src/preview/spendTableFixtures.tsx` imports `SpendTableView`, which uses the old relative-time helper (DL-4027, B.8 LI-2). If `/preview` does not load when S2b opens it, that is an S1 defect for S2b to fix first, not a skipped pass.

One screenshot per fixture below, compared by eye with the same fixture on `origin/main` `afeeac241a2` (pull 19: 118 fixtures each side, 102 identical, the rest explained). Fixture ids are the trial's lines.

| Fixture (file, line) | What it must show |
| --- | --- |
| `pending-user-input` (`fixtures.tsx` l.1782) | The expected change: radios with the key at the right and the agent's header back, as upstream (DL-4030) |
| `chat-markdown` (`fixtures.tsx` l.1813): `inline-code-file-links`, `prose-and-code-path-links` and its streaming twin, `scanned-path-verification`, `file-chip-states`, `thread-mention` | As `origin/main`: paths link through the terminal package's patterns (DL-4031); a path with a typographic apostrophe may newly link; the thread mention keeps its status dot (DL-4029) |
| `loom-control-cards`, `loom-timeline-rows`, `loom-consult-card` (`loomPreviewGroups.tsx` l.274, l.332, l.355) | As `origin/main` |
| `loom-goal-tasks-panel`, `loom-goal-threads-section` (`loomPreviewGroups.tsx` l.364, l.379) | As `origin/main`, through `threadShells.ts` |
| `loom-open-questions-rail` (`loomPreviewGroups.tsx` l.401) | Unchanged: Loom's rail keeps numbered rows |
| `loom-file-change-view` (`fileChangeViewFixtures.tsx` l.79) | Renders its large file (now `ClaudeAdapter.ts`, so the content differs and the layout must not); Loom's author card over upstream's `AnnotatableCodeView` (DL-4032) |
| `mdx-markdown-rendered`, `mdx-card-bleed` (`fixtures.tsx` l.1370, l.1430) | Relative images resolve from the file's own directory (DL-4033); the bleed frame as before |
| `mdx-split-diff-containers`, `mdx-diff-words`, `mdx-annotation`, `mdx-query-pins` (`fixtures.tsx` l.1507, l.1555, l.1762, l.1039) | As `origin/main` |
| `spend-table-*` (`spendTableFixtures.tsx` l.159 to l.191) | As `origin/main`; relative times read as before (DL-4027) |
| `workstream-badge-*`, `workstream-badge-yield`, `workstream-badge-real-rows` (`workstreamFixtures.tsx`, l.586, l.593) | As `origin/main` |

No fixture renders a sidebar row with a Loom flag, the Workstream panel, the `!` menu, the Diff panel's live comment box or the question card's sidebar line: journeys D4, A1, B2, C4 and B4 are the only check. Groups F to L are server or behaviour journeys with no fixture at risk.

### Phone checks

**For an agent on the emulator once it runs, or for Carl on his phone.** The emulator is `loom-fold-16` (Pixel 9 Pro Fold: folded is a phone, unfolded a tablet) with the dev client; Carl uses the deploy's APK. **Phone-only (Carl):** checks 1 and 2 (the deploy's APK is built for arm64 only and does not install on the x86_64 emulator), 17 (a real camera), the dictation half of 18 (a real voice) and, if he uses one, a hardware keyboard's Esc stopping a turn. These replace the phone list on issue #721 (which folds in #652's and pull 17's).

1. **Update in place.** After the deploy, wait for the app's "new build is ready" notice and install from it. Pass: it installs over the old app, opens without asking to pair again, and Settings shows the new build.
2. **The old app before updating.** Before check 1, open the old app. Pass: it connects, lists threads and shows the notice.
3. **Send a message** in any thread. Pass: it is answered once.
4. **A Loom flag on a row.** Find a child awaiting acceptance or a root needing guidance. Pass: its row shows its Loom label ("Accept?" or "Needs you", the labels every client takes from `packages/client-runtime/src/state/loom/rollup.ts` l.58 to 64) with a filled icon, not Working or Done; it is in the inbox, not on the Working shelf, and does not fade.
5. **A workstream root's row.** Pass: the sub-thread rollup and goal-tasks pill show before the pull request item, lined up with the title.
6. **Move guard.** Long-press a workstream root, then More ▸ Organize. Pass: no "Move to project"; a childless thread has it. A side chat's workspace sheet has no "Continue without project".
7. **Home search.** Search a word that appears in a sub-thread's report. Pass: the sub-thread row sits under its root; an archived root appears and opens; the sub-thread, archived and project chips each narrow the list; clearing the field resets them. On Android with no results, the chips stay visible.
8. **Tablet sidebar search** (unfolded, or a tablet). Pass: as check 7, in the sidebar.
9. **Command palette** (hardware keyboard, Cmd+K). Pass: the project chip narrows threads; on the new-task screen with a project chosen, the chip names that project; a fold row unfolds in place; "MCP servers", where it shows, opens Settings → Tools.
10. **A waiting question.** Pass: the card leads with the question, shows "asked N ago" at its top (lowercase, and it updates while open), collapses to an "N questions" chip and expands again. Its row's second line reads "<question header> · 5m" in indigo.
11. **Control cards.** Open a Loom child with a brief and a hand-back. Pass: both render as cards, not raw text; control bubbles carry their channel's colour.
12. **File links.** In an agent message, tap a relative link to a file not at the workspace root. Pass: it opens. Long-press a link to a file the thread changed. Pass: "Open diff" opens the review at that turn.
13. **"Show where it was dispatched"** from a child in the workstream view. Pass: the root opens at the spawn.
14. **The thread title menu.** Pass: Pin/Unpin, Snooze, Settle and Wake work; the workstream breadcrumb stays under the bar, also while the custom snooze sheet is open.
15. **Agents view** on a workstream root (palette Agents, or the tablet inspector). Pass: its sub-threads are listed. Note whether one opens beside the root or replaces it on a wide layout (a note for Carl, not pass or fail).
16. **Markdown and MDX.** Open a `.md` file. Pass: it opens rendered, and the quote-selected-lines bar appears after View source. Open an `.mdx` attachment. Pass: Loom's document view.
17. **Camera** (real camera). Hold the shutter in the composer's camera. Pass: a video with sound attaches; Android asks for the microphone with the new wording.
18. **Composer.** Pass: the mic sits beside send and becomes Stop while recording; Settings → Voice → Enable dictation is on; a dictated message transcribes; in a running turn the stop action works.
19. **Usage.** Pass: with a failing login, its banner sits above the limits; the used/left choice flips the bars.
20. **Settings.** Pass: Settings → Tools shows only once an environment has an MCP server, a turned-off agent server or the gateway on, which the cockpit has none of, so no Tools page there (pi still ignores those servers, issue #720); Settings → Labs shows its consent once, with Thread groups and MCP gateway off; there is no Home Screen widgets entry.
21. **Still unrun from pulls 17 and 18.** Pass: selecting two finished roots and tapping Settle settles both; a child's non-blocking question appears in the workstream view without a pull to refresh; on a tablet the workstream pane covers the list and Back closes it; hand-back cards render with no "N changed files" card.

From the other areas, not already above:

- A root with a held child shows its workstream badge in amber with `· 1!` (DL-4035).
- A thread with a watched PR: its background-work sheet lists the watch readably (H2's phone side).
- After a goal edit made on the web (K1), the goal tree shows on the phone's home list with the app reopened (DL-4021).
- A thread row updated seconds ago reads "now", not "<1m" (DL-4027).
- The composer's `/` menu offers `/fork`; Settings → Voice shows Raw audio off where shown, and Enable dictation as before (DL-4049).

### Test sizes and expected run times

Test files match `\.(test|spec|story)\.[cm]?[jt]sx?$` (`.repos/` excluded); cases are lines matching `^\s*(it|test|effectIt)(\.\w+)*\s*[(<]` (an `.each` counts once). "Merged" is `origin/main + ($U − $B)`, an estimate before PR #727. Counted on 22 Dec with `.artifacts/pull20-measure/scratch/verify/testsizes.sh` (read-only `git ls-tree` and `git grep`).

| Package | `$B` files / cases | `origin/main` | `$U` | Merged | Cases vs `origin/main` |
| --- | --- | --- | --- | --- | --- |
| `apps/server` (with `stories/`, `replays/`, `testkit/`) | 571 / 4,848 | 702 / 5,801 | 575 / 5,636 | 706 / 6,589 | +14% |
| `apps/web`, non-browser | 370 / 1,741 | 419 / 2,182 | 372 / 2,202 | 421 / 2,643 | +21% |
| `apps/web`, browser | 228 / 785 | 232 / 809 | 241 / 1,029 | 245 / 1,053 | +30% |
| `packages/*` | 558 / 3,788 | 589 / 4,056 | 592 / 4,209 | 623 / 4,477 | +10% |
| of which `packages/client-runtime` | 201 / 1,442 | 213 / 1,534 | 220 / 1,545 | 232 / 1,637 | +7% |
| `apps/mobile` | 279 / 924 | 288 / 977 | 281 / 984 | 290 / 1,037 | +6% |
| `apps/mobile-nitro` | 61 / 225 | 61 / 225 | 65 / 268 | 65 / 268 | +19% |
| `apps/desktop` | 127 / 580 | 127 / 580 | 127 / 636 | 127 / 636 | +10% |
| `evals` | 7 / 47 | 9 / 90 | 8 / 50 | 10 / 93 | +3% |
| `scripts` | 34 / 131 | 35 / 150 | 36 / 140 | 37 / 159 | +6% |

**Run times for S2a, S2b and S3** (pull 19's S3 measured each suite from its package directory in one 75-minute run, the server suite 42.5 minutes of it):

| Suite | Pull 19 measured (S3) | Expect this pull | Why |
| --- | --- | --- | --- |
| `apps/server` | 42.5 min, 703 files / 7,216 tests (S2a: 44.8 min) | 47 to 55 min; **budget an hour** | cases +14%; test code 413,663 lines in the trial against about 373,000 on `origin/main`, and more of it now builds real SQLite, Git and the production `layerCore` instead of mocks (§6, "The server suite runs longer"); PR #727 first saves about 3 min |
| `apps/web` unit | 75 s | about 90 s | cases +21% |
| `apps/web` browser | 101 s, in one pass at load 18 | about 130 s | cases +30%, 13 more files |
| `apps/mobile` (unit and react) | 147 s | about 155 s | cases +6% |
| `packages/client-runtime` | 22 s | about 25 s | cases +7%; it now also collects its 14 `stories/**/*.story.ts` |
| `apps/desktop` | 18 s | about 20 s | cases +10% |
| `packages/shared`, `packages/contracts`, `provider-core`, `provider-pi`, `@t3tools/scripts` | 10 s, 2 s, 3 s, 5 s, 9 s | about the same | small changes |
| `@t3tools/evals` (new to the list) | not run | seconds (not measured) | 10 files in the merged tree, 2 of them Loom's (`loom-handback/run.test.ts`, `explainer-density/run.test.ts`) |

S3's whole run: about 85 to 95 minutes. Anything over a couple of minutes runs under `bg_start`.

**S3's suite list:** `apps/server`, `packages/shared`, `packages/contracts`, `packages/provider-core`, `packages/provider-pi`, `@t3tools/scripts`, `packages/client-runtime`, `apps/web` (unit and browser), `apps/mobile`, `apps/desktop` and, new this pull, `@t3tools/evals` (`cd evals && vp test run --config ../vite.config.ts --dir .`; after the merge). **Each runs from its own package directory** (`cd apps/server && vp test run`): from the repo root, `vp test run <dir>` matches by substring and collects the gitignored scratch copies under `.artifacts/`; never `vpr test -- <dir>`. `apps/mobile-nitro` is S2b's, recorded only (§10 `nitro-check`). S2a also runs `cd apps/server && vp test run stories replays` once as its story triage (13 story files, about 171 cases on Loom's `layerCore`), budgeted apart from the suite.

**Flaky under S3's load, passing alone.** `apps/web/src/components/files/BrowserDocumentFrame.browser.test.tsx`, the `apps/web/src/components/chat/MessagesTimeline.browser.test.tsx` case "stays at the end when a shorter question reveals an unmeasured earlier reply" (trial l.352) and `apps/web/src/loom/documentViewer/DocumentViewerApp.network.browser.test.tsx` each failed once under load in pull 19's S2b and passed in its S3. A failure of one of these is rerun alone (`cd apps/web && vp test run <file>`) and recorded, not fixed.

**Host-only failures (tolerated, DL-3748).** `apps/server/src/peer/PeerLinks.test.ts` "reaches a peer saved under a host name while other peers' names do not resolve" (l.338) and "reaches a peer by host name while unseen slow names are held and more names queue" (l.382) dial `localhost.` with the trailing dot, which this host does not resolve (`getent hosts localhost.` exits 2, run 22 Dec). They are named in `s3-record.md`, not rediscovered. The `GitVcsDriverCore` "hooks off" case fails only with `loom-bin` on `PATH`, which S3 keeps off.

**Environment variables that stay unset in every test run:** `RELAY_LIVE_URL`, `RELAY_LIVE_DEPLOY` (`RELAY_LIVE_DEPLOY=1` deploys and destroys a real relay stack: upstream's `infra/relay/stories/LiveStage.e2e.test.ts`, #56590), `ALCHEMY_STAGE` and `STAGE`; for `launcherSeam.test.ts` also the agent shell's `LOOM_*`, `T3*` and `PI_*` (DL-2694's method); and `loom-bin` off `PATH`.
