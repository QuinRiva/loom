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
