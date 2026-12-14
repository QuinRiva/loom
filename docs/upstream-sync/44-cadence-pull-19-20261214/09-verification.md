## 9 (continued). Verification: S2b's `/preview` pass, S4's journeys, and the phone checks

The sequencing table in [`README.md`](README.md) names this file for S2b, S4 and the post-deploy session. Journeys run on a seeded dev-verify instance (`docs/dev-site-testing.md`; `vp run dev:seed`) unless a line says otherwise, and each says what a pass looks like. Groups are lettered; a journey is cited as, for example, B4. Where a line in §10 says "S4 journey 3" without a letter, it means the group for that line's area. **S4 does not press the composer's microphone on a dev instance** (on `localhost` the first press downloads a 731 MB speech model) and **never switches thread groups on on the cockpit**.

### Before the journeys

1. **Replay first (DL-3535).** On the seeded instance, start one `Replay (dev)` turn from the picker: it streams and reaches Done. If it does, journeys that only need a turn to run use Replay and cost nothing; journeys that need pi's behaviour (groups F, G, H and A4) use real pi turns on the cheapest model that works, about 25 last pull. If it does not, every live turn is a Haiku turn and S4 says so in its record.
2. **Pull 18's base journeys** ([`../43-cadence-pull-18-20261207/s4-record.md`](../43-cadence-pull-18-20261207/s4-record.md)): cold shell, rollup, search, ask, stop, clear, visibility, children, settlement (a handed-back child settles, one without an outcome does not), the fresh-home boot, `loom-deploy --help` from the merged tree.

### S4's journeys

#### A. Workstreams, sub-threads and thread groups (§6.40 to §6.42)

Run on a dev instance seeded with `vp run dev:seed`, which has a workstream root with children, using the dev-verify recipe. Never flip thread groups on the cockpit.

1. **Groups off.** Open Settings → Labs, then right-click a workstream root that has sub-threads. Pass: "Thread groups" is present and off. The menu shows Loom's goal entries first, no "Add to group…" and no "Move to project". The sidebar has no group headings.
2. **Groups on, dev instance only.** Switch it on, add that root to a new group, then switch it off again. Pass: the root sits under the heading with its rollup badge and goal count, and its sub-threads are not rows. Record whether a root that needs input shows any status text; none is expected, the known follow-up. With the switch off, the rows return to normal.
3. **Subagents panel.** On a root with a running sub-thread, open right panel + → "Subagents", and once more through the palette's "Show subagents". Pass: the sub-threads are listed with their status, with no Stop button on them. A plain click and a ⌘-click on one both move the main view to that sub-thread, with no tab beside the root (DL-3519).
4. **Banner.** Have a coder sub-thread ask a blocking question (pull 16 S4 recipe), so the root shows "Subagent needs input · … · Open question". Click it, then open the sub-thread's MDX report and choose "Comment on this block". Pass: the click goes to the sub-thread, and the chip lands in the sub-thread's composer, not the root's (DL-3519).
5. **Thread details.** In the Lineage list, plain-click a sub-thread. Pass: the main view goes to it (DL-2413 still holds).
6. **Timeline.** Read the root's conversation. Pass: Loom's consult and sub-thread cards are present, and there are no upstream inline subagent rows.


#### B. Chat and composer (§6.53 to §6.56)


1. A control or kickoff message in a Loom child shows its sender attribution (for example "Kickoff brief"), not the human's. Pass: as on `origin/main`.
2. A `/handoff` host shows its "Handed off" receipt; a promoted query comment shows the promotion receipt. Pass: both rows present in the timeline.
3. A root with a running Loom child: a consult the root made renders as the consult card. Pass: card, not a generic tool row.
4. Click "Open question" on the root's needs-input banner, then a child row in the Subagents panel. Pass: each navigates the main view to the child, no tab beside the root (DL-3519).
5. Select three lines in a code file in the right panel, Quote, send to a pi thread. Pass: a "File excerpt" card under the message; pi quotes the lines back.
6. On an MDX plan, answer a question block and record a review choice, send. Pass: each is a review-comment chip with text, never an empty "File excerpt" card.
7. A comment promoted from a query thread, opened from the user message. Pass: the "promoted from" link opens the query thread.
8. A reply with `[the state file](src/state.ts)`. Pass: renders as the words "the state file"; a click opens the file.
9. Rename a file a reply links to, then click its chip. Pass: the chip says it moved; nothing opens.
10. Type `!Fix` in the composer: the thread menu opens; type `see @a.ts:12`: no menu.
11. With a turn running, open a plan document's section peek and press Escape. Pass: the peek closes, the turn keeps running. Then press Escape in the empty composer. Pass: the turn stops.
12. Fold a pending question with a markdown body. Pass: the folded line shows plain text, not `**` or backticks.


#### C. Right panel, files and diffs (§6.44, §6.57 to §6.59)


1. **Review follow.** From a workstream root, follow a child's review in the Diff panel, open the Turn submenu and pick a turn. Pass: the "following" label shows; the turns, the checkpoints and the files are the child's, not the root's. Return, and the label clears.
2. **A child's own lines.** Open the Diff panel in a workstream child. Pass: it opens on the child's own lines (#709). A turn that touched files other threads also edited names those threads.
3. **Since your message.** Select it, hide the panel, run a turn, then show the panel. Pass: the interval diff shows, not the branch diff. Switch back to Changes, close the panel and reopen it. Pass: it opens on the scope last picked (#53158).
4. **Images.** Open a workspace PNG, then let an agent run a command that leaves it alone. Pass: no flicker or reload. Edit the file, or press Refresh workspace files. Pass: it reloads (DL-3524).
5. **Narrow header.** Drag the panel to about 360 px. Pass: the base picker stays clickable, and the toolbar scrolls instead of covering it (#683).
6. **Quote.** Select lines in a read-only file view (an out-of-workspace file or a `.mdx` raw view) and press Quote. Pass: a quoted chip lands in the composer. In the Diff panel, select lines. Pass: the author card opens; Comment then Quote adds the chip.
7. **Cmd+Shift+C (Ctrl+Shift+C).** With a `.mdx` document active, the copy is the document's path. With Goal tasks or Workstream active, it is the thread link, on Loom's own origin (DL-3520).
8. **"+" menu.** Pass: it shows Goal tasks (G), Workstream (W), Context (C), Subagents (A; enabled on a root with children) and Side chat (S). Click a child in Subagents. Pass: the app goes to the child, with no tab beside the root (DL-3519). Close a Workstream tab and a Subagents tab, then reopen each with the reopen-closed shortcut. Pass: both come back.
9. **Pull 18 regressions.** Re-run DL-2700 (an out-of-workspace file returns to its line after a thread switch) and DL-2701 (a table in a .md file over 1 MB bleeds wide). Pass: both as on `origin/main`.


#### D. Sidebar, palette, archive and settings (§6.43, §6.45 to §6.51)

1. Right-click a workstream root in the sidebar: Goal ▸ is first, the menu is the short text-only one, no "Move to project…". Pass: as described.
2. Drag that workstream root onto another project's folder: no highlight, no dialog. Drag a plain thread there: the Move dialog opens with that project chosen. Pass: both.
3. Copy a thread link four ways (sidebar menu "Copy link", title menu, palette "Copy thread link", Cmd/Ctrl+Shift+C with no panel open) and paste each: every link starts with Loom's own address, not the hosted app.
4. From the palette, Settle the open thread; then from the thread title menu, Snooze the open thread: each time the thread leaves and the next thread in the sidebar opens (or a new thread at the end of the list). Repeat Settle from the title menu on an open Loom child: it settles with no error. Pass: no error toast, the list moves on.
5. Settings → Archive: search a child's title; its root shows above it, the child indented with ↳ and its role; press Ctrl/Cmd+F on the page: the cursor lands in the search box. Pass: both.
6. A root whose sub-threads are still running and which has unread output shows "Waiting", not "Done"; stop the server briefly: rows show "Offline" over any Loom label. Pass: both.
7. Working shelf on: a working thread with a Loom flag sits in the inbox, not in Working. Pass: as described.
8. Sidebar search with Sub-threads on: open a result; the results stay open. Pass: as described.
9. Settings → Labs in a fresh browser profile: the "Labs features are not stable" dialog shows once; after "I understand", Guest links is still on. Pass: as described.
10. Open a thread whose model was hidden in Settings after the thread picked it: the thread keeps that model and the picker lists it. Pass: as described.
11. Search Settings for "deploy" and for "context meter": both Loom rows are found. Pass: both.
12. Palette or sidebar: search a PR number linked to a thread: that thread leads the title results. Pass: as described.


#### E. Links, sign-in and voice (§6.31 to §6.33, §6.60); on the cockpit after the deploy unless a line says otherwise

On the cockpit after the deploy unless stated.

1. **L1** Settings → Labs, then Settings → Environments → Linked environments. Pass: no Linked environments switch in Labs; the linked machine is listed and reachable.
2. **L2** In a pi thread, `tool_search` "linked machine", then a `linked_*` search on the linked machine. Pass: results come back; no "Settings → Labs" text in any reply.
3. **L3** Settings → Sharing & access: revoke a spare browser's session, then reload that browser. Pass: it shows "… session has expired. Sign in again to reconnect.", not a spinner that keeps reconnecting.
4. **L4** Phone, rebuilt app: Settings. Pass: no Linked environments switch, no T3 Connect sign-in offered. (Carl only.)
5. **L5** `sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "select count(*) from auth_sessions where revoked_at is null and expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')"` before and after the deploy. Pass: the deploy does not lower the count (allow for sessions that simply expire in between).
6. **V1** A thread's composer in a browser on the cockpit. Pass: no mic button, send works; Settings → Voice opens with an **Advanced** fold.
7. **V2** After the deploy, `ls ~/.t3/cockpit/userdata/speech` and the server log since start. Pass: no `speech` folder and no model download line.
8. **V3** Phone, rebuilt app: a thread, then Settings → Voice. Pass: mic beside send; **Enable dictation** on. One spoken test is Carl's; an agent cannot speak.
9. **V4** Dev instance only (dev-verify recipe, browser on `localhost`): a thread's composer. Pass: the mic shows beside send. **Do not press it**: on `localhost` the first press downloads the 731 MB speech model.


#### F. Pi threads (§6.16 to §6.22)

1. In a pi thread, ask the agent to run a two-minute command with `bg_start` and wait on it; a pass is one wake row naming the job when it ends and no extra row with a log tail (DL-3518, now by `display: false` rather than a filter: DL-3793, DL-3765), and the session stays loaded while the job runs.
2. In a pi thread that used a codex-family model, switch the model to Claude and send a message; a pass is a normal reply, no 400 about tool ids (the resume sanitiser, B.4 `adapter.ts` hunk 6).
3. In a fresh pi thread with one short exchange, press Compact; a pass is a completed turn with no error banner and no automatic resume turn (#655).
4. Leave a 1-hour-cache root idle past 30 minutes, then send a message; a pass is that its pi process was still loaded (no fresh launch in the server log before the reply) (DL-3514).
5. Open the Usage page; a pass is pi's token bar showing "Thinking" and "Other output", and the hub's usage-limit bars filling as before.


#### G. Orchestration (§6.10 to §6.12)


1. Hand a child work from an orchestrator, then read the child's first prompt in its thread. Pass: one author label, no upstream "sent by" note.
2. In a pi thread, mention a thread from a linked machine (when one exists; skip otherwise). Pass: the agent's prompt names that machine.
3. Open a long-cache root, let it go idle for 35 minutes, then send a message. Pass: it answers without a pi start, and the cache gauge reads warm. A 2-minute wait is not enough to prove this.
4. Spawn a child with `workstream_spawn`. Pass: the child's sidecar row and goal appear in the sidebar at once (the projection flush, DL-3537).
5. Archive a finished root, then try to send to it. Pass: the send fails with an error and no turn starts.
6. Edit a scheduled task. Pass: an empty "Gate script" field; saving keeps the prompt's author label on the next fire.


#### H. Agent tools and scheduled tasks (§4, §6.23, §6.24)

1. From a root, `notify_thread` (or `workstream_prompt`) a pi child and read the child's first message in its transcript: a pass is Loom's `[From your parent orchestrator (an agent)]`-style label and no `[T3 Code: … sent this message, not the user.]` line (DL-3515).
2. In a pi root, `tool_search` for "force stop" and "thread group": a pass is neither `t3_thread_force_stop` nor `t3_thread_group` offered (DL-3516).
3. Open Settings → Scheduled tasks and edit one of Carl's tasks without saving: a pass is an empty optional "Gate script" field and the task's next run time unchanged.
4. Open Settings: a pass is no Tools entry and no warning marker on the gear; Labs shows MCP gateway and Thread groups off.

#### I. Server platform and dev tooling (§6.26 to §6.30)


1. On a seeded dev instance, start one Replay (dev) turn from the picker: it streams and reaches Done with no checkpoint; a pi turn on the same instance is refused with the "how to get a real turn" message. Do this before relying on free turns.
2. On the same seeded instance, wait one poll interval with a worktree thread open: the server log shows no `git pull` and one "foreign-home guard refused a side effect" warning for `GitWorkflowService.autoPullDefaultBranch` if a copied checkout is behind its upstream; the copied checkout's HEAD does not move.
3. New worktree mode in a project with a setup script: send immediately; the setup card shows "Checking project" then the setup stages, `t3code-setup-state.json` in the new worktree reads succeeded before the agent's first tool call.
4. Open a thread with a pull request in Loom's repository: the panel shows no merge-queue state and Merge behaves as before.
5. In a running turn with the composer empty, press Esc: the turn stops. With text in the composer, Esc does not stop it.
6. Settings → Keybindings lists Esc for Stop and, on a Mac, Cmd+Alt+3/4 for the Usage period.
7. Open a terminal in a worktree thread: `echo $PATH` starts with that worktree's `node_modules/.bin`, and no AppImage variables are set.
8. Open an `.mdx` plan over 1 MiB from a chat file chip: it renders whole (Loom's plan read budget).


#### J. First boot and keybindings (§6.28, `deploy.md`)

1. Boot a seeded instance with the cockpit's `settings.json` and `keybindings.json` copied in: `keybindings.json` now has the Usage page's month and quarter on `mod+shift+3`/`mod+shift+4` with `usagePageOpen && !isMac` and two new `mod+alt+3`/`mod+alt+4` rules with `isMac`, and nothing else changed; the leftover `linkedEnvironmentsEnabled` in `settings.json` is ignored without an error.
2. On that instance, open the Usage page on a Mac (desktop or a Mac browser) and press Cmd+Alt+3, then Cmd+Alt+4: the period switches to month, then quarter, and no screenshot is taken.


#### K. Shared packages (§6.36 to §6.39)

1. In a dev instance, write a message containing a bare thread URL followed by `?`, and a thread URL inside a longer redirect URL. Pass: the first renders as a thread link; the second stays as written.
2. Copy a thread link from the sidebar menu, paste it into the composer and send. Pass: it pastes as a chip with the thread's title and opens on the dev server, not on the hosted app.
3. Delete the browser's session cookie (or revoke the session) and reload a paired tab. Pass: the connection shows "Sign in required", not an endless reconnecting spinner.
4. Change a client setting Loom owns (Settings → Maintenance → the context meter), reload. Pass: the setting persists.
5. Edit a goal's title from the Tasks panel only, reconnect the socket (stop and start the dev server), reload. Pass: the sidebar shows the edited title from the saved thread list before the stream catches up.

#### L. The check command (§6.1)

1. In a linked Loom worktree (not the main checkout), stage a one-line change to a `.ts` file and `git commit` with hooks on: the pre-commit hook runs `scripts/lint-staged.ts` (typed lint through `effect-tsgo vp lint`) and the commit lands in a few seconds. A pass has no `Unknown plugin: 'effecttsgo'` and no module error from the main checkout's packages.
2. Ask an agent thread to make a small server change and finish it the way `AGENTS.md` says: a pass is the agent running `vp run check <paths>` (not `vp check` or `vp run typecheck`) and reporting exit 0.

#### M. The week underneath (§6.13, §6.19, §6.20, §6.34, §6.52)


1. Open a pi thread and send one turn. A pass: the turn runs, its tools are listed, there is no "t3-code MCP unavailable" notice, and Settings → Labs shows "Background compaction", off.
2. Open the pi model picker on Opus 5.5, Fable 5.2 or Mythos 5.2. A pass: Fast and Standard are offered, Standard is selected, and the other pi models offer no Fast.
3. Start a workstream root that spawns two children which finish within seconds of each other. A pass: the root gets both child-finished notices, wakes once or twice with nothing left pending, and no message stays blocked behind a steer.
4. Stop a pi turn mid-tool with a steer queued, then send a new message. A pass: the stop holds (the thread is not restarted), and the new message is accepted and runs.
5. Over the tunnel, reload a browser tab that was signed in before the switch, then open a fresh pairing link in a private window. A pass: both are signed in without re-pairing.
6. Open Settings → Threads. A pass: "Suggest next prompt" is on, and a pi turn shows no suggestion.


### S2b's `/preview` screenshot pass

The harness is `docs/web-component-preview.md`; fixtures are in `apps/web/src/preview/fixtures.tsx` and the files beside it. One screenshot per fixture named below, compared by eye with the same fixture on `origin/main` `881948a257`. Where a group says no fixture covers its surfaces, S4's journeys are the only check.

- **A.** None cover these surfaces: nothing renders `ThreadSubagentsPanel`, `SidebarThreadGroup` or the grouped (outline) sidebar row. The `workstream-badge-*` fixtures (`apps/web/src/preview/workstreamFixtures.tsx`) cover `LoomRollupBadge` only. `loom-consult-card` and `loom-timeline-rows` (`loomPreviewGroups.tsx`) cover timeline cards these PRs do not change. Journeys 1 to 6 are the only check.
- **B.** `pending-user-input`, `loom-open-questions-rail`, `chat-markdown` (`thread-mention`, `scanned-path-verification`, `file-chip-states`, `skill-token-chips`), `user-message`, `loom-consult-card`, `loom-timeline-rows`, `loom-control-cards`, `loom-cross-machine`.
- **C.** `mdx-*` (the MDX renderer and `BleedFrame` chain; `mdx-split-diff-containers` and `mdx-diff-words` through the `@pierre/diffs` patch), `scanned-path-verification` and `file-chip-states` (the chat path scanner on upstream's new link patterns; a path with a typographic apostrophe may newly link), `loom-file-change-view`, `loom-goal-tasks-panel`, the workstream graph group. Pass: each matches `origin/main`'s screenshots, apart from the expected new links.
- **D.** none in this zone. The footer meter fixture (`apps/web/src/preview/fixtures.tsx` l.1730) and the Context meter settings rows (`contextVizFixtures.tsx`) render Loom-only components; the sidebar row, archive page and palette have no fixture and are covered by the journeys above.
- **E.** none in these seams.
- **F.** No `/preview` fixtures at risk from this zone.
- **G.** No `/preview` fixtures at risk from this zone.
- **I.** None in this zone (server-only).
- **M.** none from these seams.

### Phone checks only Carl can run

No agent on this host can drive the phone app. These are for Carl's phone or tablet after he installs the rebuilt app (`follow-ups.md` row 1 carries them to the post-deploy session; the list folds in item 1 of issue #652 and the checks pulls 17 and 18 left unrun).

**The phone pass** (the main list):

1. Before updating, the installed app loads the thread list, opens a thread and sends a short message against the merged server.
2. The in-app update notice offers the new build, which installs over the old one and keeps the pairing.
3. A thread with a Loom flag (a child awaiting acceptance, a root needing guidance) shows its Loom label and is not on the Working shelf.
4. A workstream root's row shows the sub-thread rollup and goal-tasks pill before the pull request item, lined up with the title.
5. Long-press a workstream root: More ▸ Organize has no "Move to project"; a childless thread has it.
6. A full swipe settles and a short swipe snoozes; Settings → Thread rows changes them.
7. Tap a thread's title: Snooze, Settle and Wake work, and the workstream breadcrumb stays under the bar, also while the custom snooze sheet is open.
8. A waiting question: the card leads with the question, shows "Asked N ago" at its top, collapses to an "N questions" chip and expands again.
9. On a workstream root, open Agents (palette, or the tablet inspector): its sub-threads are listed; opening one on a tablet replaces the root rather than opening beside it (note which it does).
10. Search: excerpts show their labels and the "Sub-thread:" line; the palette's project chip narrows threads; the sub-thread and archived chips narrow Home search and clearing the field resets them.
11. Usage: the failing-login banner (when a login fails) sits above the limits; the used/left choice flips the bars.
12. Composer: the mic sits beside send and turns into Stop while recording; Settings → Voice → Enable dictation is on; a dictated message transcribes.
13. Open a Markdown file: it opens rendered; upstream's quote-selected-lines bar appears only after View source.
14. From pull 18 and 17, still unrun: Select two finished roots and Settle settles both; a child's non-blocking question appears in the workstream view without a pull to refresh; on a tablet the workstream pane covers the list, the compose button floats over it and Back closes it; a relative file link not at the workspace root opens; hand-back cards render with no "N changed files" card; an `.mdx` attachment and the palette's fold row look right.

From the other areas, where not already above:

**A. Workstreams, sub-threads and thread groups.**

- On a phone with a hardware keyboard, open the palette's "Agents" on a workstream root. Pass: its sub-threads are listed.
- On a wide layout (tablet or unfolded), tap one. Record whether it opens beside the root or full screen (follow-up, not a gate).

**B. Chat and composer.** a message sent from the web with a quoted excerpt shows its excerpt card on the phone.

**D. Sidebar, palette, archive and settings.** the Labs consent screen on the phone (once, then the Labs list as before).


**E. Links, sign-in and voice.** L4, V3.


**I. Server platform and dev tooling.**

- On the phone, in a running turn, the stop action still works and a hardware keyboard's Esc stops it (if he uses one).

**J. First boot and keybindings.** install the rebuilt APK from the in-app notice; the app opens signed in and its thread list matches the web's.


### Test sizes and expected run times

Test files match `\.(test|spec|story)\.[cm]?[jt]sx?$` (`.repos/` excluded); cases are lines matching `^\s*(it|test|effectIt)(\.\w+)*\s*[(<]` (upstream's `test-delta.cjs` pattern; an `.each` counts once). "Merged" is `HEAD + ($U − $B)`, an estimate.

| Package | `$B` files / cases | `HEAD` | `$U` | Merged | Cases vs HEAD |
| --- | --- | --- | --- | --- | --- |
| `apps/server` | 549 / 4,868 | 674 / 5,822 | 571 / 4,848 | 696 / 5,802 | −0.3% (test lines 422k → ~372k) |
| of which `orchestration-v2` (stories included) | 125 / 1,614 | 141 / 1,717 | 139 / 1,290 | 155 / 1,393 | −19% |
| `apps/web`, non-browser | 358 / 1,441 | 407 / 1,882 | 370 / 1,741 | 419 / 2,182 | +16% |
| `apps/web`, browser | 218 / 611 | 222 / 636 | 228 / 785 | 232 / 810 | +27% |
| `packages/*` | 546 / 3,589 | 577 / 3,862 | 558 / 3,788 | 589 / 4,061 | +5% |
| of which `packages/client-runtime` | 197 / 1,328 | 209 / 1,420 | 201 / 1,442 | 213 / 1,534 | +8% |
| `apps/mobile` | 277 / 892 | 286 / 945 | 279 / 924 | 288 / 977 | +3% |
| `apps/mobile-nitro` | 56 / 223 | 56 / 223 | 61 / 225 | 61 / 225 | +1% |
| `apps/desktop` | 124 / 550 | 124 / 550 | 127 / 580 | 127 / 580 | +5% |

**Run-time expectations for S2a, S2b and S3** (pull 18's measured figures scaled by case count; the server by judgement):

| Suite | Pull 18 measured | Expect this pull | Why |
| --- | --- | --- | --- |
| Server (`apps/server`) | 52.7 min | about 53 min; do not plan for less | cases flat (5,822 → ~5,802) and test lines −12%, but 124 story cases replace about 450 deleted orchestration cases and each story builds the full `layerCore` graph on a fresh in-memory database |
| Web unit | 68 s | about 79 s | +16% cases |
| Web browser | 91 s | about 116 s | +27% cases, 10 more files |
| Mobile | 185 s | about 191 s | +3% cases |
| Client-runtime | 22 s | about 24 s | +8% cases |

S2a's first full server run also carries a one-off triage: upstream's 23 story files (124 cases) meet Loom's orchestrator for the first time, and each failure is resolved under Rule T (DL-3512). Budget it apart from the suite's run time. Upstream's `apps/server/src/testUtils/shardWeights.json` gives the 23 story files 128 s of the 1,926 s it records, on a scale that changed this week, so it is no basis for a comparison with `$B`.
