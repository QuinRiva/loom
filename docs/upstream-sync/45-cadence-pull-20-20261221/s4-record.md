## S4 record: agent-run smoke, first pass (2026-12-22)

Thread `thread:mcp:538a6b2b-e192-43b6-82cd-ec4dd3560bff:workstream-scaffold:12f52f40-a729-44a6-a301-5c38f9727395:1`, on tree `e03ae499af7` (S3's final commit; the hand-back eval's `9499bed7b14` landed beside it and touches only `eval-summary.md` and the log). Decision rows DL-4305 to DL-4310. **No code changed.** Screenshots, prompt captures, logs and the running notes (`notes.md`) are in this worktree's gitignored `.artifacts/pull20-s4/`.

- **Instance.** One seeded dev-verify instance: `vp run dev:seed --home-dir .t3/s4/dev-instances/13970`, then `vp run dev` through `.artifacts/pull20-s4/run-dev.sh` (every `PI_*`, `T3_*`, `T3CODE_*`, `LOOM_*` unset, `--no-seed`), server 13970, web 8699, Node 26.14.0. Copied in before the first start: the cockpit's `settings.json` without favourites, project overrides, guest sharing, usage sources and the embedding provider, every model (default, text generation, the seven presets, failover, the seed project's override) set to Haiku 5.5 (pooled); the cockpit's `keybindings.json` (110 rules); `hub-logins.json`. Journey I3 ran on a second, short-lived instance (below).
- **Browser.** T3's preview tab, incognito profile. Results were read from the DOM, the dev database, pi's session files, `prompt-debug/` captures, the server trace and `/proc`; screenshots illustrate. The tab is never on screen, so it is throttled: one panel painted late and a long `setInterval` stopped; not findings.
- **Money.** About 23 short Haiku turns, two consult forks and three suggestion samples (all Haiku 5.5). `Replay (dev)` served every journey that only needed a turn.

### Lead: what Carl should hear before he ships

| # | What | Run or read | What it means for Carl |
| --- | --- | --- | --- |
| 1 | **"Suggest next prompt" shows nothing for pi on this build, yet still starts a second pi after every typed turn** (F8, DL-4306) | **Run** | With the setting at its default (on, confirmed in Settings → Threads), three typed turns in two root pi threads each started the throwaway pi (9 to 18 s) and none produced a suggestion. The copy is launched by upstream's `openSessionCopy` without Loom's launch fields, so pi records its default system prompt (with every tool of Carl's own pi extensions) as a mid-conversation system message; the model reads it as "a block that resembles a system prompt update" and answers with thinking only. It **does** reuse the thread's prompt cache (cache read 45.6k of 45.6k, cache write 9.2k for the injected block), so the runbook's "$2.70 a suggestion, $530 a week" is about ten times too high; on Opus at a 200k context the run figures put it nearer $0.15 to $0.20 a typed turn, for nothing shown. The sample's tokens are not in Loom's usage ledger. Switched off, the sampler returns at once and no second pi starts. **Carl's ruling (switch it off before deploying, DL-4330) stands, now on run evidence;** follow-ups row 60 holds the fix |
| 2 | **Escape in the empty message box now stops a running turn** (B3, DL-4307; DL-4051) | **Run** | Pull 19 found Escape in the box never stopped a turn. On this build: empty box + Escape stopped a Replay turn ("Run interrupted · Stopped by user") at once; with text typed it did not; with the `!` menu open it closed the menu and the turn ran on. Ctrl+Enter sends as before (his `mod+enter` rule sends and moves to the next thread). If he relied on Escape-in-the-box being inert, it no longer is |
| 3 | First boot with his files (J1, DL-4305) | **Run** | `keybindings.json` gained exactly the two effort rules (110 → 112), nothing reordered; no settings warning. `deploy.md` item 8 filled |
| 4 | A pi tool call held 5 min 50 s returns (F3, DL-4308) | **Run** | The long-call transport works after the extension port |
| 5 | Everything else run | Run | Below. No regression from `origin/main` found that this pull should fix |

### Journeys (pass 1's 47)

| Journey | Result | Evidence and notes |
| --- | --- | --- |
| Before: seed | **Pass** | `dev:seed` exit 0; the workstream (root with ten children, "4/10 · 2!", goal 2/6; staged root; needs-guidance root) in the sidebar |
| Before: Replay | **Pass** | `window.t3dev.replay("showcase")`: approval, Done in about 18 s, nothing written (`git status` clean) |
| F1 what a pi agent reads | **Pass** | S4 orchestrator root (Haiku, `t3 thread start`) called `workstream_spawn` once. The coder child's `prompt-debug/<id>.first.md` (`f1-child-prompt.md`): custom base prompt; appended work-model addendum, the child paragraph, "You are a coder sub-thread" with the role's bullets; "Skills (18)"; user prompt opens with one `[From your parent orchestrator (an agent)]`. No `<pull_request_linking>`, orchestration or browser block in either capture; PR tool names appear only as tool entries. The child's 83 tools are pull 19's 84 less `thread_fork` (#731); the root has 112 |
| F2 withheld tools | **Pass** | In the coder child: `75 ['t3_widget_set', 't3_widget_list', 't3_widget_delete']`; `tool_search` "home screen widget", "delegate task", "send feedback" returned no `t3_widget_*`, `delegate_task` or `t3_feedback`; `schedule_task` (withheld from coders) "not found" as `mcp__t3-code__schedule_task` and `mcp__t3_code__schedule_task`. The root's list holds 72 (it has more tools) |
| F3 long tool call | **Pass** | The root's `consult_thread` on the child, whose fork ran a 340 s Python sleep: call 05:59:50.341Z → result 06:05:40.167Z (5 min 49.8 s), answer `SLEPT-OK`, no fetch timeout. A literal `sleep 340` is refused inside the fork by Loom's command guard, by design (DL-4308) |
| F4 write row while written | **Pass** | 600-line `write`: the Write row showed 2.7 s after sending, the file landed 45 s later; the row read Working throughout, no stall flag |
| F5 Compact too short | **Pass, as pull 19** | No error banner, no resume turn; pi's own red row "Context compaction failed · Nothing to compact (session too small)" |
| F6 usage ledger | **Pass with a note** | Ledger rows equal pi's per-message usage (e.g. 4 / 23,400 / 21,727 / 443). A turn stopped before any reply wrote an **all-zero** row: pi records an "aborted" assistant message with zero usage, so `turnTokenUsage` is not "unavailable" and DL-4014's guard does not skip it. `origin/main`'s `loomTokens` counted the same message, so the same zero row by reading; costs nothing (DL-4309) |
| F7 bundled pi | **Pass** | Providers card: Pi v1.10.0, Authenticated; binary path `pi` (the bundled copy); `resolveLoomPiBinaryPath('pi')` at runtime resolves to `node_modules/.pnpm/@earendil-works+pi-coding-agent@1.10.0_patch_hash=6a5676…/dist/bundle/cli.js`. The process argv cannot be read (pi retitles itself to `pi`), and the global pi is also 1.10.0 |
| F8 Suggest next prompt | **Run: no suggestion when on; off works** | Lead row 1. Exactly what ran: default on; typed turns in "S4 orchestrator root" (two) and a new root "Weekend Python projects" (two, conversational); `PiAdapter.samplePromptSuggestion` spans 17.9 s, 8.9 s, 9.2 s, 11.6 s, all Success; the copy's session file captured from `/tmp/t3-pi-suggestion-*` (`.artifacts/pull20-s4/sugg/`) shows the injected system message and a thinking-only reply. Child: no sampler run for agent-sent child turns. Off (Settings → Threads → Suggest next prompt): the next typed turn's sampler span took 0 ms, `/proc` showed no second pi and no temp dir |
| G1 notify a busy child | **Pass** | A new busy child received "Notification from thread «S4 orchestrator root» (thread, …; your parent orchestrator), sent via mcp__t3-code__notify_thread: S4 G1 ping. …" (`render.ts` l.354, the same as `origin/main`); its kickoff opens with one `[From your parent orchestrator (an agent)]`; no capture contains "sent this message, not the user". Notify and prompt to a finished child are refused, by design |
| G2 fork after a Reply | **Pass** | Reply chip on an answer, a reply, then `/fork` ("Fork from the last response"): new thread with the history including the last reply, "Forked from conversation" and lineage to the source; its first prompt names no `t3_thread_read`; the source has no trace of the fork's turn |
| I3 foreign home | **Pass** | Second instance: `vp run migrate-dev-db --base-dir .t3/s4fh` (read-only slice of the cockpit, 5 projects), `apps/server/dist/bin.mjs serve --port 13980`. Typed in the composer of a `loom` thread and waited 2.5 min: the guard refused `GitVcsDriver.saveIndexRefresh` ×2 and `CheckpointStore.prepareProjectCheckpoint` ×2 (targets `/home/Carl/loom` and a loom worktree) and `autoPullProjects.pullCurrentBranch`; `/home/Carl/loom`'s git common dir held no `t3-refresh` or `t3-checkpoint-prep` entry before or after (`i3-foreign-home-server.log`). Instance stopped, home deleted |
| D4 flags on rows | **Pass** | "Needs you" amber (`text-warning-foreground`) with the filled user-alert icon, opacity 1, in the inbox; the seed root's `· 2!` pill popover lists "Config intent brief · Accept?" and "Survey checkpoint refs · Yielded" (the seed has two held, not one) (`d4-flags-pill-popover.png`). A Replay turn on the flagged root kept "Needs you · 1s"; with the server stopped mid-turn the row read **Reconnecting** with the banner "carl-dev is reconnecting"; after the restart "Needs you" again, no re-pair |
| D5 Waiting | **Pass** | The seed root with blocked and running children reads "Waiting" |
| K1 goal edit | **Pass** | Task text edited in Goal tasks; after reload the edit shows and the badges stay 2/6 |
| K2 live consult, cached rows | **Pass** | While F3 ran, the root showed "Consulted S4 coder child · 3m 39s · waiting" with the fork's live bash row (`k2-live-consult-chip.png`); the archived root and its children list in search (D6) |
| B2 `!` menu | **Pass** | `!Fix` opens the Threads menu; `see !Fix @a.ts:12` and `!Fix $5` open nothing; `:mdx-vi` opens the skill list |
| D3 copied links | **Pass (four ways)** | Sidebar Copy link, header Copy link, palette "Copy thread", Ctrl+Shift+C with no panel: each `http://127.0.0.1:8699/threads/<env>/<thread>`. A "copy mention" entry was not found (Copy other: Thread ID, Branch, Path) |
| C8 copy on a panel | **Half** | Ctrl+Shift+C with Workstream and with Goal tasks active copies the thread link on 127.0.0.1:8699. The `.mdx` half needs a document: not run |
| C4 comment box | **Half** | A line in the Diff opened Loom's author card (author, commit, Query author, Open thread, Quote, Comment); Comment opened upstream's "Add a comment…" box, and its Comment added the chip "config-plan.md L1"; Quote on the card added a quote chip. With authors hidden, the gutter click opened nothing in the harness: not observed |
| B3 Escape | **Pass (core); peek half not run** | Lead row 2 (DL-4307), on a `bench-stream` Replay. The plan-peek half needs an `.mdx` plan: not run |
| A2 show where | **Partial** | After a cold reload, the Workstream graph's "Show where it was dispatched" on the busy child scrolled the timeline to its "Workstream spawn" row; the turn was short, so the long-turn gap case is not proven |
| B1 mention | **Pass** | An orchestrator reply with two thread mentions: each shows its status icon (green check, Done); clicking opens the child in the main view, no side pane |
| A1 Workstream panel | **Pass** | Seed root's Workstream panel while a Replay ran in "Add config loader" (switched with `t3 thread configure --provider devReplay`): the row read "0s ago · live turn in progress · thinking / Ran command", updating without reload; Goal tasks lists the goal |
| B4 question card | **Pass on Loom's card** | A pi `ask_user_question` with two questions renders Loom's card: header, "now · the agent is waiting", 1/2, numbered rows with the recommended default, own-words field; Loom's rail numbered; sidebar "Input · now" with the header as second line. Radios and checkboxes are upstream's panel for provider-native questions, which pi does not use (as pull 19). Answered Pear and Red; the agent replied with both. A second multi-choice pick did not register in the harness |
| B5 receipts and rail | **Pass** | Seed root "Handed off"; seed coder "Sent by T3 Code · Kickoff brief" and two "Consulted" cards; a wheel over the context rail scrolled the chat (2,595 → 1,996 px) |
| C2 a child's own lines | **Pass** | The seeded coder's Diff opens on "Written by Add config loader 2", lists the other authors and "Its edit tools changed these; their commits name other threads too" |
| C9 "+" menu and reopen | **Pass** | On a pi root: Goal tasks G, Workstream W, Context C, Subagents A (disabled with no children), Side chat S; on the seed root Subagents is enabled; a closed Subagents and a closed Workstream tab each came back with Ctrl+Shift+T |
| C10 panel width | **Half** | Seed root sized to 641 px; its child kept 641; another workstream sized to 617; the seed root back at 641. The Appearance switch was not toggled |
| C1, C3, C5, C6, C7, C11, C12 | **Not run** | Context and time: C1 (the author card stopped opening after authors were toggled, harness), C3 (interval diff after a turn), C5 and C7 and C11 (need agent-written files and replies), C6 (`[`/`]` keys), C12 (narrow header). For pass 2 |
| D1 Goal menu | **Pass** | Sidebar and header menus on roots with children: Goal first (Open goal tasks, Rename goal…), no "Move to project…" |
| D2 drag a root | **Pass** | Boring sidebar on (dev only, off again): the root dropped on another project's header opened nothing; a plain thread opened "Move thread to project" (cancelled; which project it preselected was not read) |
| D6 sidebar search | **Pass with a note** | "S4 orchestrator" with Archived and Sub-threads on: the archived root and a sub-thread; ArrowDown moved root → sub-thread; Enter opened the sub-thread; the results stayed open; Escape cleared. **For pass 2:** under the hits the list also showed recent threads that do not match; not judged against `origin/main` |
| D7 archive | **Pass** | Settings → Archive, "busy": the root above, the child indented with "coder"; Ctrl+F focused the search box |
| D8 archived status | **Pass** | An archived thread reads "Archived 2m ago" with Unarchive, counting up from "just now" (DL-4233) |
| D9 settings as shipped | **Pass** | Labs consent once; Workflows, Thread groups, Background compaction, Group color background, Broadcast mode (and Boring sidebar, Guest links, MCP gateway, Simlock) off; no group headings; Agent feedback "When I ask"; "Automatically update provider CLIs" shown and off; no Home Screen widgets entry |
| I1 exhaustion mark | **Not reachable here** | Marks are in memory, set only by the reroute sweep on a classified limit failure; nothing on a dev instance produces one. For pass 2 or the post-deploy session |
| I2 branch picker | **Half** | The seed repo has 216 `refs/t3/*` refs; the picker lists its 4 branches and none of them. "Does not reload after the turn" not observed |
| J1 first start | **Pass** | Lead row 3 |
| J2 keybindings | **Pass** | Composer: Decrease/Increase Effort (Ctrl+Shift+, and .) and Tab: Next/Previous (Ctrl+Alt+] and [) listed; in the composer the keys moved Haiku's effort Low → Medium → High → Low → Off (the first press from the default "Thinking" went to "Max", upstream's cycling). The tab keys were listed, not exercised |
| K3 sign-in | **Pass (two halves)** | Session revoked (`t3 auth session revoke`) with the tab open: the banner settled on "carl-dev is offline · T3 Code on carl-dev did not accept this device · Reconnect" and stayed; the reload landed on the pair page. "Sign in required" in the palette was not seen |
| L1 base journeys | **Pass for what ran** | Cold shell and rollup: every load showed "4/10 · 2!" and "2/6". Ask: B4. Stop: "Run interrupted · Stopped by user", no Resume. `/clear` typed: "Your next message starts a fresh session". Children and settlement: both children submitted and the root read "2/2 settled". `loom-deploy`: `deploy/loom-deploy` and `cli.ts` are unchanged from `origin/main`; the installed wrapper prints its verbs. Visibility levels not run |

### Fixes

None. Nothing run is a Loom file the merge broke. The one defect found (F8) is in an upstream file and changes behaviour; it went to the orchestrator at once and is follow-ups row 60.

### For pass 2

Start with C1, C3, C5 to C7, C8's `.mdx` half, C10's switch, C11, C12, B3's peek, A2 on a long turn, I1 if anything can mark a provider, and D6's tail of non-matching rows. Then pass 2's own list.

### Also seen, not findings

- The dev runner still cannot build its resource monitor (rustc 1.92).
- pi sessions of a dev instance land in the host's own `~/.pi/agent/sessions/` (pi's default agent directory), as before.
- A context delta rendered as "+-774" after a turn that shrank context.
- The tab froze for about 45 s once while a `bench-stream` Replay streamed in another thread (a stress scenario).

## S4 record: second pass (2026-12-22, 18:03 to 18:54 AEDT)

Thread `thread:mcp:538a6b2b-e192-43b6-82cd-ec4dd3560bff:workstream-scaffold:12f52f40-a729-44a6-a301-5c38f9727395:2`, on `3e037d813d4`. `git fetch origin` at the start: `origin/main` still `afeeac241a2` (equal to `git ls-remote`), so the catch-up merge brought nothing and there was nothing to spot-check. Same seeded home (`.t3/s4/`), same `run-dev.sh`, a fresh default-profile tab. Decision rows DL-4311 to DL-4315. **No code changed.** Running notes: `.artifacts/pull20-s4/notes-pass2.md`. Money: 4 Haiku 5.5 (pooled) turns of our own (F9 ×2, the docs writer, the H1 fire) plus two queued `sleep` turns in "Weekend Python projects"; Replay for every other turn.

### Lead: what Carl should hear before he ships

| # | What | Run or read | What it means for Carl |
| --- | --- | --- | --- |
| 1 | Nothing run in pass 2 shows a Loom behaviour lost in the merge | Run | The right panels (Diff follow, author card with and without authors, interval diff, change keys, narrow header, width switch, MDX images, copied paths, file links) all behave as on `origin/main` |
| 2 | **Sidebar search's extra rows are Loom's own semantic hits, unchanged by the merge** (D6, DL-4311) | Read, and run to identify the rows | Under the real hits, rows with no excerpt are the embedder's nearest roots, fused into the results by Loom's `ThreadSearch.loom.ts` ("a root only the semantic side found"). That file, `ThreadEmbedder.loom.ts` and the client's `searchThreadList` are byte-identical to `origin/main`. On the dev home only 9 threads are embedded, so the top 50 nearest is every thread; on the cockpit they are nearer to the query |
| 3 | A pi root keeps its warm cache after 35 idle minutes (F9, DL-4313) | Run | Same pi process at 35 min 13 s, cache read 45,149 tokens on the next turn |
| 4 | A scheduled task bound to a pi thread queues behind a running turn (H1, DL-4314) | Run | Row read "Queued", fired the moment the turn ended, with Loom's author label and no `[T3 Code: …]` line |
| 5 | The runbook's pasted-key example is not a key (B7, DL-4312) | Run | `sk-test-000000000000` is plain text by design (only real key shapes are caught); a realistic fake was caught, secured to a mode-600 file, and "Paste as is" put it back |

### Journeys

| Journey | Result | Evidence and notes |
| --- | --- | --- |
| C1 review follow | **Pass** | Fresh page, seed root's Diff, `src/lexer.ts` line 1, author card (Lexer with review gate, `8f6cbca`), Open thread: the child opens with "Back to review" and "The diff from "Deliver the workstream fixture", as you left it there". The Turn submenu lists the reviewing root's 12 turns and Turn 12 shows the root's file, as pull 19's C1 (there the child reviewed). Back to review: no label, no Back button |
| C3 since your message | **Pass** | The entry appears only after a message typed in the web composer (CLI-sent messages are not human). Selected it, hid the panel, changed `src/parser.ts` during a Replay turn, showed the panel: "Since your message · 6:25 PM" with only `src/parser.ts`. Changes, panel closed and opened: still Changes |
| C4 hidden authors | **Pass** | Hide authors (header loses "Written by"); a plain gutter click opens nothing, as on `origin/main` (no `onLineSelectionEnd` without the card); the line's gutter "+" opens upstream's "Add a comment…" box with Cancel, Quote, Comment; Quote adds "Review comment, lexer.ts L1" |
| C5 quote outside the diff | **Not observed (harness)** | The out-of-workspace README opened from its chat link with a source view; the Quote toolbar reads pierre's editor selection, which neither a triple-click nor Shift+Arrow from the harness set |
| C6 change keys | **Pass** | `src/long.ts` (two changes), whole-file view, focus on the change surface: `]` scrolled 0 → 4134, `[` back to 0, composer empty. Clicking code text in a writable view places an edit caret, and then `[` types into the file (C16's editor, by design) |
| C7 base directory | **Pass** | `docs/s4/notes.md` shows its `img/dot.png`; the `.mdx` image resolves to `<worktree>/docs/s4/img/dot.png` (200, 48 px) |
| C8 `.mdx` half | **Pass** | `plan.mdx` active, Ctrl+Shift+C copied `docs/s4/plan.mdx` |
| C10 Appearance switch | **Pass** | Off: root 362 px, another thread 539 px. On: both 539; resizing one to 480 moved the other. Off again |
| C11 chat file chips | **Pass** | Bare prose path, code-block path and an absolute path outside the workspace each a link with the resolved absolute path; the prose one opened the file |
| C12 narrow header | **Pass** | Panel at 362 px: "vs" one line (13 × 16 px), base picker on top and opens, toolbar scrolls (188/163) |
| A2 long turn | **Owner: post-deploy** | Follow-ups row 61 |
| B3 peek half | **Pass** | A `QuestionForm` ref chip in `plan.mdx`; with a Replay turn running, the peek opened and Escape closed it; Stop still shown, turn ran on |
| I2 no-reload half | **Owner: post-deploy** | Follow-ups row 61 |
| I1 exhaustion mark | **Owner: post-deploy** | Follow-ups row 61 |
| D6 tail | **Unchanged by the merge** | Lead row 2 (DL-4311) |
| H1 scheduled task | **Pass** | Lead row 4: Delivery "Queue"; fire at 07:11:00Z queued behind two `sleep` turns, ran at 07:13:16Z; prompt capture "[Scheduled-task prompt (task …), written earlier by the human]"; an edited interval task kept an empty Gate script and its `next_run_at`; both tasks gone |
| F9 idle release | **Pass** | Lead row 3 |
| D10 recent searches | **Pass** | Focused empty box lists the search and "Clear search history"; click and Enter fill the box; Clear empties it |
| D11 Woke | **Pass** | "Woke" in blue (`text-info-foreground`) with a filled alarm icon; the row's snooze menu opens with "Dismiss Woke notification", which clears it. On hover the status slot becomes Settle, so a mouse click "on the label" settles the thread (that happened once here) |
| D12 palette project chip | **Pass** | "server" typed: the Seed Fixture Project chip removed the server project's threads |
| B6 `/` menu | **Half** | `/secret`, `/side`, `/btw`, `/fork`, `/clear`, `/handoff`, `/retro` listed; "absent while working" not run (row 61) |
| B7 pasted key | **Pass** | Lead row 5 |
| B8 selection actions | **Pass** | A pi reply: Cite, Ask in side chat; a plan passage: Comment, Query |
| B9 promotion, D14 project order | **Not completed (harness)** | The Query box opened ("Ask this thread's fork") but its submit never reached the server in the harness, with no error shown; row 61 |
| C13 Files tree | **Pass** | "Changed only · 6" with A/M marks; right-click: Open in new tab, Download, Copy path, Copy mention, Add to chat; the new tab is kept (upright, not the italic preview) |
| C16 inline edit | **Half** | A key typed in the new side landed in the file on disk at once; comments moving with their lines not run (row 61) |
| K5 Loom server setting | **Not reachable as written** | No web control edits the workstream model presets (`apps/web/src` has none); the patch round-trip rests on S3's suites |
| L2 pi model picker | **Half** | Only pi's catalogue; Fable 5.2 offers Standard (selected) and Fast, Sonnet 5.6 offers neither; Mythos 5.2 is not in this dev home's catalogue; the cleared-default half not run (row 61) |
| A3, A4, C14, C15, C17, C18, D13, D15, H2, I4, K4, K6, L3 | **Owner: post-deploy** | Not run for time. Follow-ups row 61 |
| Phone list | **Owner: post-deploy** | `/dev/kvm` still absent; follow-ups row 1, check 13 named |

### Fixes

None. Nothing run failed in a Loom file.

### Left on the dev home, then deleted

"Replay: bench-stream" settled by a mis-click, a docs-writer worktree with test files, a stray review chip in the seed root's composer, one secured fake key: all deleted with `.t3/s4/` at the end.

## S4 record: third pass (2026-12-22, 18:58 to 19:46 AEDT)

Thread `thread:mcp:538a6b2b-e192-43b6-82cd-ec4dd3560bff:workstream-spawn:cbc023fe-a9c2-479f-bdbc-f7d020073b4a`, on `932af396a3e` (`origin/main` still `afeeac241a2`). Follow-ups row 61's list, on a fresh seeded home (`.t3/s4/`, same `run-dev.sh`, settings with Haiku everywhere), an incognito tab. Decision rows DL-4316 to DL-4322. **No code changed.** Running notes: `.artifacts/pull20-s4/notes-pass3.md`. Money: 31 metered turns, $4.44, most of it one Sonnet 5.5 turn of 13 large tool calls built for A2; the rest Haiku 5.5.

### Lead: what Carl should hear before he ships

| # | What | Run or read | What it means for Carl |
| --- | --- | --- | --- |
| 1 | Nothing run in pass 3 shows a Loom behaviour lost in the merge | Run | Query and promotion, the project order with queries, restore in an isolated child, the server's move refusals, the missing-folder warning and Quote in source views all behave as designed |
| 2 | The three "harness" journeys were the harness (DL-4316, DL-4317) | Run | Query's submit reaches the server from the keyboard; Quote works once a real selection exists. Pass 2's Query miss is most likely the card's Query button sitting at the bottom edge of an 800 px tab when the block is near the panel's foot |
| 3 | `/fork` while a turn runs: hidden only once the running turn has replied (DL-4319) | Run | Upstream's rule. Before the turn's first reply, `/fork` is still offered and forks the previous reply |
| 4 | "Suggest next prompt" did show a suggestion for pi this time (DL-4321) | Run (seen) | Pass 1 saw none. His ruling to switch it off before deploying stands |
| 5 | Restore files refuses in the seeded project, by the seed's layout (DL-4318) | Run and read | Dev-only: the seed's project folder holds its own worktrees. Not on the cockpit |

### Journeys

| Journey | Result | Evidence and notes |
| --- | --- | --- |
| A2 long turn | **In part** | DL-4320: no gap reachable on a dev instance (finished turns fold; a gap needs over 150 work items in the newest turn); the jump unfolded the turn and tool group with the spawn row on screen. Gap case: follow-ups row 61 |
| A3 restore in an isolated child | **Pass** | DL-4318: project outside the worktrees folder; "Revert files too" ran, files left the working tree, no refusal |
| B6 second half | **Pass** | DL-4319: `/fork` gone once the running turn replied; still offered before it |
| B9 promotion receipt | **Pass** | DL-4316: keyboard submit; Promote to author; author's chip; "Promoted from Query: plan.mdx" opens the query thread |
| C5 Quote outside the diff | **Pass** | DL-4317: script-set selection, real Quote click; `.mdx` source and an out-of-workspace report each give a chip |
| C14 details card and branch | **Pass** | Worktree thread: no Git actions, Changes shown; `git switch -c` in a shell and the card read the new branch |
| D13 missing folder | **Pass** | A worktree thread's folder is recreated on its next turn, so the seed root (folder = project folder): folder moved, turn failed without a model call, "Workspace folder missing" offers Choose folder and Check again, no "Continue without project". Folder restored |
| D14 project order | **Pass** | DL-4316: order A3 > Seed held through a query, live and after reload |
| D15 server's move refusals | **Pass** | The real Move dialog of a plain thread with its request's thread id swapped in the outgoing WebSocket frame: the root gets "This thread has sub-threads, which cannot move with it.", a side chat "Side chats cannot change projects." |
| I2 second half | **Pass** | Picker open through a pi turn, with a WebSocket hook: no `vcs.*` or branch request after the turn ended; no `refs/t3/*` listed |
| K6 goal title before the stream | **Pass (fallback)** | Goal renamed, server stopped by its captured process group and restarted, cold reloads polled every 250 ms: the old title appears nowhere; this sidebar shows only the badge, and the tab cannot be throttled from the harness |
| L2 cleared default | **Pass (draft)** | Default model removed from settings: a new thread in a project without an override opens on "Opus 5.5 (pooled)". Not sent |
| A4, C15, C16 comment half, C17, C18, H2, I4, K4 `/handoff`, L3 | **Not run** | Context ran short; follow-ups row 61 |
| I1 | **Owner: post-deploy** | Follow-ups row 62 |

### Left behind

Nothing running: the dev server stopped by its process group, no process with a cwd in the home, ports 13970 and 8699 free, the preview tab closed, `.t3/s4/` deleted.

## S4 record: fourth pass (2026-12-22, 19:52 to 21:10 AEDT)

Thread `thread:mcp:538a6b2b-e192-43b6-82cd-ec4dd3560bff:workstream-spawn:f35f3b90-4968-4af5-9b90-54c92f4a979e`, on `14eabebaf76` (`origin/main` still `afeeac241a2`). Follow-ups row 61's list, on a fresh seeded home (`.t3/s4/`, same `run-dev.sh`, Haiku settings, an incognito tab); A2 on a second, guarded instance (the 14:29 dist build, newer than the last code commit) over a `migrate-dev-db --root` slice of this pull's own workstream. Decision rows DL-4323 to DL-4328. **No code changed.** Running notes: `.artifacts/pull20-s4/notes-pass4.md`. Money: 19 metered Haiku 5.5 rows in the dev ledger, $0.06 by its count; Replay for the rest.

### Lead: what Carl should hear before he ships

| # | What | Run or read | What it means for Carl |
| --- | --- | --- | --- |
| 1 | Nothing run in pass 4 shows a Loom behaviour lost in the merge | Run | The subagent banner, comments on a child's MDX, `/handoff`, the PR watch, the 45-file diff, inline edits with comments, the out-of-workspace line and the 1 MB table all behave as designed |
| 2 | A child's question raises a system alert only once its parent has run since the question, and the alert does not name the question (DL-4325) | Run, then read | Existing behaviour, not a merge loss: the same code is on `origin/main`. In the run, the alert came about 8 minutes later, after Loom's slow-tool digest woke the root, and read "Input needed: <root title>". The root's banner and Loom's pill show the question at once. Follow-ups row 64 |
| 3 | "Show where it was dispatched" into a long turn opens the right tool group but stops at its top (DL-4324) | Run on real data, then read | Existing behaviour: an open tool group is one timeline row, so a dispatch 180 items into it stays below the fold. The "gap" case the runbook worried about cannot happen below 500 items in a turn. Follow-ups row 63 |
| 4 | A child's non-blocking question gives the root no banner (DL-4323) | Run | By design: only a blocking question, or a live run, flags the parent |

### Journeys

| Journey | Result | Evidence and notes |
| --- | --- | --- |
| A4 subagent banner and comments | **Pass** | DL-4323: a blocking question in the seed coder (written to from the web composer) put "Subagent needs input · Add config loader · Open question" on the root. The click opened the child in the main view, not beside the root. "Comment on this block" on the child's `recap.mdx` put the chip in the child's composer; the root's draft stayed empty |
| K4 `/handoff` half | **Pass** | Source thread: "Handed off · Add loader comment to src/config.ts · launched". The new root's first message folds as "Agent ▸ Context: …", with `loom.humanAuthored: false` and the sender id stored, and its prompt reads "[Brief from another agent (thread …), not from the human]". `handedOffRoot.ts` matches `origin/main` |
| A2 gap case | **Not reachable; landing limit recorded** | DL-4324: real data, guarded slice. No gap at 291 items, because a turn loads whole up to 500. The jump opened the fold and the tool group but scrolled to the group's top |
| L3 "Only when a thread needs you" | **Pass for completions; child half with two limits** | DL-4325: with the switch off, root completions alert; with it on, three root completions and the child completions stay quiet. The child's question alerted with the switch on and off, but only after the parent ran, and without its header |
| H2 PR watch | **Pass** | `watch_pull_request` on #738 (read only): "Waiting · Watching pull request #738 · Details · Stop". Details opens inline with the title and +1,768,192 −1,025,501. The tooltip shows "quinriva/loom #738 · Open", the branches and "@QuinRiva". No checks count shows because #738 has no checks (upstream shows it only when there are some). The watch was stopped after |
| C15 large diff | **Pass** | 45 new files, "Expand all files", 37,800 px. Scrolling fast to the end took 420 ms and the last file's lines were in view on landing; every 1,800 px step had 58 to 62 lines in view within two frames. Folding a file worked. "Since your message" showed the same 45, folds kept |
| C16 comment half | **Pass** | Comment on changed line 20 of a committed file, then a line inserted above it in the whole-file view: the edit was on disk at once, the comment card moved under the new line 21, and the composer chip came to read "file02.ts L21". Seen, not judged: on an all-new file the comment card stopped rendering after the same edit |
| C17 annotation | **Cannot be run by an agent here** | DL-4326: Annotate is offered only in the desktop app's own browser tabs (`PreviewView.tsx`: `!isServerTab`, the same line as `origin/main`). The web client's Browser tabs are server tabs, and this VM has no desktop shell. Follow-ups row 61 |
| C18 pull 18 regressions | **Pass (both)** | DL-2700: an out-of-workspace `:1085` link opened at lines 1073 to 1096 and came back there after a sidebar thread switch. DL-2701: in a 1.2 MB Markdown file at a 2,400 px window the prose is 848 px and the table 1,440 px; it renders to its last section |
| I4 setup card | **Half** | DL-4326: setup state read `ready` (10:00:31.989Z) before the agent's first tool call, which read it, and "S4 setup … exited with 0" ran before "Start agent". "Check project and base branch" was never seen in a 50 ms poll from before the send, the same as pull 19. The server strips that stage and leaves it to a client placeholder. Follow-ups row 61 |

### Left behind

Nothing running. The dev server was stopped by the PID tree captured at spawn and the guarded instance by its captured PID; ports 13970, 8699 and 13980 are free and no process has a cwd in either home. Both preview tabs are closed, and `.t3/s4/` and `.t3/s4fh/` are deleted.
