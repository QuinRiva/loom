## 0. Headline

Pull 20 is **one week of upstream with 60% more commits than last week, the
same merge work inside the conflict markers, and about twice the work outside
them, because upstream moved whole files this week and Loom's lines did not
follow.** Upstream shipped **3,269 commits** between pull 19's target
`349fb6fb16` (14 Dec) and `a2c6aa2394` (21 Dec): 2,370 fixes, 729 performance
changes, 75 features. Outside the vendored `.repos/` tree that is **5,716
files, +437k/−214k** (pull 19: 3,683 files, +243k/−165k; pull 18: 6,599
files).

**What the diff is made of.** Most of the bulk lands where Loom has no lines.
About +59k/−53k is one performance commit (#57312) that regenerated three
provider-protocol schema files. Four more commits are bulk, not behaviour:
the translation tooling upgrade (#54122, 811 files), upstream's second phone
app moving to a new UI kit (#56676, 807 files), the server test tree lifted
to a new directory (#55708, 519 files) and "V2" dropped from adapter names
(#55591, 194 files). Tests grew +150k/−83k, about half of it upstream moving
its suites off hand-built mocks onto real runtimes. The 729 performance
commits are small and spread out (skipped re-renders, 31 index migrations,
caching, lazy loading); the fixes cluster on web (746) and server (652). What
reaches Loom's lines is the **moves**: the test tree, the "V2" rename, shared
client code moved from the web app into packages (#58484, 226 files), client
state rebuilt as keyed services (#57524, 84 files), and pi's MCP extension
moved out of a template string into its own file (#61862).

The trial merge gives **139 conflicted paths / 283 hunks outside the
lockfile** (325 with its 42), **1,381 `loom:` lines** in conflicted files, and
**240 files** both sides changed that merged without a conflict. Pull 19 was
131 / 230 / 1,268 and 233; pull 18 174 / 324 / 1,380. 48 of the 139 paths are
tests (34 last week), so the source work is **201 hunks in 91 files, against
last week's 187 in 96**. Loom's `main` moved 14 PRs (#723 to #733) since pull
19 landed, and the cockpit is six of them behind `main`, so this deploy
carries those too.

No Loom line was lost as text in those 240 files (all 7,411 Loom-added lines
are present). What makes this pull more than routine, in
order of what rides on it:

1. **Five pieces of Loom code now belong in a file that has no conflict
   marker, and taking upstream's side compiles without them** (§7.1, Appendix
   D). The costly one is pi's MCP extension (DL-4012): without Loom's nine
   edits ported into upstream's new file, every pi agent would see about 72
   upstream tools Loom withholds, lose Loom's tool descriptions, get
   upstream's orchestration text in its prompt, and fail any tool call longer
   than five minutes (`consult_thread` among them). The others: the client's
   thread-list state (DL-4021: goals and live consults would vanish from the
   sidebar on web and phone), the phone's status names (DL-4038: "Needs
   guidance" and "Awaiting acceptance" would vanish from phone rows), the
   composer's `!` thread menu (DL-4028) and the chat path scanner (DL-4031).
   Each has its exact edit written out, a one-line check the first review
   runs (§7.5) and a live check before shipping (§9).
2. **Two breaks come before anything runs, and two stop the web build**
   (B.1, DL-4008, DL-4009, DL-4053): a duplicated key in `pnpm-workspace.yaml`
   stops the install (as last pull, on a different key), pi is listed twice
   in one manifest, and two web files import a name twice. All four merged
   without a conflict; all four are one-line deletions.
3. **Loom's database migrations keep running only if one marked clause goes
   inside upstream's new block** (`Sqlite.ts`, DL-4017). This deploy will not
   show whether it did: upstream's own thirty-six migrations open the gate
   regardless. A test boot before shipping is the only proof this pull
   (DL-4040).
4. **The first boot is heavier and one-way.** Thirty-six upstream migrations
   (pull 19: four) plus Loom's 1078: an estimated 20 to 60 s of migrations,
   so a switch of 1 to 2 minutes against last week's 50 s, inside the
   release runner's 240 s start limit; the full test run measures it and `deploy.md` says what to do if
   the figure is near the limit. The running release refuses the migrated
   database, so going back is through `loom-deploy` only (DL-4039).
5. **Upstream's "Suggest next prompt" now works for pi and is on by default**
   (§8.1 row 2, DL-4048). On Loom it cannot reuse the thread's prompt cache,
   so each suggestion is a full-price read of the conversation: about $530 a
   week of subscription quota at Carl's current use (estimated from measured
   turn counts; read, not run). The recommendation is that he switches it off
   before the deploy.
6. **The merge itself is split across four parallel coders, one more than
   last pull** (the server's core and pi are separate this time), and the
   reviews are last pull's, with the one that found last pull's worst defect
   now a standing step (§2). For the agents: S1 is a lead and four lanes,
   about 2.4 of pull 15's S1 in sequence and 0.7 wall-clock.
7. **Open PR #727 (the cut of Loom's own tests) lands before S1 opens or
   after the pull ships, never between** (§8.1 row 1, DL-4007). It changes
   the merge little (125 conflicted paths instead of 139) and is the one
   question with a deadline.

**What is not a problem this time** (each checked in the code; switches and defaults are read, not run, until the live checks of §9; the evidence is in §6):

- **The upstream migrations.** 31 of the 36 are indexes. The delegation, merge-back and remote-task ones (141, 145, 159, 166, 167, 173) index features that existed before pull 19 and add no second way to spawn work.
- **Workflows.** They are still a Labs switch, off. Carl's settings have no key for them, and their tools stay withheld from Loom threads.
- **The agent feedback default.** It moved to "When I ask", but `t3_feedback` stays withheld and pi never receives the feedback sentence.
- **Home Screen widgets.** They sit behind a server feature flag the cockpit does not set, and their three tools are withheld (DL-4011).
- **The reverts.** Six of the seven undo commits from the same week, among them the audio-reactive minimap and the per-account quota view. Only the question card's revert reaches anything pull 19 merged.
- **Codex's remembered approvals.** Only Codex offers the project-wide option.
- **The split of environment and worktree rows in thread details.** No Loom lines sit in those files.
- **Hiding Git actions.** Loom's worktree-bound branch sync still runs, because the default-visible Changes row keeps its component mounted.
- **The 77 terminal link-detection fixes.** They touch Loom only through one moved file whose three exports go back by name (DL-4031).
- **The translation run.** It keeps catalogue order.
- **Automatic provider CLI updates.** They arrive as a switch, off, and cannot update Loom's bundled pi.
- **The new hourly release check.** It can never find a Loom version (DL-4050).
- **Toolchain.** Node, pnpm and pi stay where they are.

**Upstream features that overlap a Loom one,** and what happens to each:

- **`/fork` (#56335) against Loom's fork, Query and side chat.** Taken as shipped beside Query and upstream's side chat, which stay, and the held Loom fork is retired (DL-4049).
- **One right-panel width in every thread (#53406) against Loom's one width per workstream.** Wired as an off switch, so off keeps Loom's behaviour (DL-4034).
- **"Only when a thread needs you" for notifications (#61466) against Loom's silence for finished workstream children.** The two compose and both stay.
- **The question card's return to radios (#55547) against pull 19's ruling and Loom's numbered-row rail.** The card is upstream's again (DL-4030), and the rail following it back is a follow-up.
- **Filled status icons and a blue Woke (#55647) against Loom's sidebar flags.** Loom's flags take upstream's icons and its status resolver, on web and phone (DL-4035).
- **Sidebar search recents and result navigation (#58774) against Loom's archived-root and sub-thread results.** Loom's rows feed upstream's navigation, and Loom's own copy is retired (DL-4036).
- **Agent feedback on by default (#59839) against Loom's withheld feedback tool.** The tool stays withheld.
- **Upstream's delegation and hand-off machinery, indexed this week, against `workstream_spawn` and Loom's hand-offs.** The tools stay withheld and nothing new reaches pi.
- **The overload warning's Move (#46872) against Loom's hand-offs.** Taken as shipped, with a follow-up on whether Move should refuse workstream children.
- **"Suggest next prompt" for pi (#55495) against Loom's composed pi session.** It runs without Loom's launch fields, so it cannot reuse the thread's cache, and it is a question for Carl (DL-4048).
- **Upstream's token counting for pi turns (#55788) against Loom's own.** Loom's is Superseded (DL-4014).
- **Upstream's Diff-panel comment box (#57049) against Loom's copy of the old one.** Loom's is Superseded (DL-4032).
- **Workflows against Loom's gated workstreams.** They do not meet: workflows stay off and withheld.

**What Carl will see change on deploy** (under the recommended rulings; everything read, not run, unless stated):

- **Pi threads:**
  - **Suggest next prompt.** After a turn he typed in a root pi thread, a grey predicted next message can appear in the empty composer: Tab on web and desktop, Space on the phone. It is on by default. Each suggestion starts a second pi that cannot reuse the thread's cache, costing about $530 a week of Claude quota at his current use. The recommendation is to switch off Settings → Threads → Suggest next prompt before the deploy (§8.1). Workstream children never show one.
  - **Tool calls appear as they are written.** A file write or edit shows its row as soon as the model starts writing it.
  - **Models, tools and prompt unchanged.** The model list, the default model, the tools and the prompt are as today. Pi stays 1.10.0 with Loom's patches.
- **Sidebar and search:**
  - **Filled status icons.** Every status has a filled icon. Loom's flags ("Needs you", "Accept?", "Error", "Yielded", "Brief needed") keep their words and amber with matching icons. "Woke" is blue, and he dismisses it from the snooze menu, not by clicking the label.
  - **Recent searches.** The empty search box shows recent searches, with "Clear search history". Archived-root and sub-thread results still work with the arrow keys.
  - **Environment filter.** The Projects menu gains an "All environments" filter once a second environment is connected.
  - **Ctrl+Tab.** In the desktop app only, Ctrl+Tab moves to the next thread; a browser is unaffected. A recent-threads switcher exists with no default key.
  - **Overload warning.** When the machine is badly overloaded, the sidebar warning offers Move for an idle thread to another machine.
  - **Side chats stay put.** Side chats can no longer be moved to another project.
- **Chat and composer:**
  - **Escape stops a running turn.** Escape in an empty message box now stops a running turn, as the Stop button does (DL-4051; read, not run, until the live checks).
  - **Question card.** The question card is back to round radios with the number key on the right (DL-4030). Loom's open-questions rail keeps its numbered rows for now.
  - **Pasted keys and secrets.** Pasting an API key turns it into a chip offering "Secure key" (kept in a private file on the server for about a day) or "Paste as is"; Ctrl/Cmd+Shift+V pastes plain text. `/secret` adds a secret to a message.
  - **`:skill` expansion.** Typing `:` and a skill name pastes that skill's instructions into the draft. `$` skills work as before.
  - **`/fork`.** `/fork` forks the thread from the last finished reply. Query, side chat, `/handoff` and `/retro` all stay (DL-4049).
  - **New shortcuts.** Ctrl+Shift+comma and Ctrl+Shift+period lower and raise reasoning effort. Previous or next turn and mark read or unread can be bound but have no key.
  - **Dictation.** The message box stays editable while he dictates.
- **Right panel, files and diffs:**
  - **Git actions hidden.** The commit, push and create-PR row is hidden in thread details unless he had saved that row. He turns it back on from the card's right-click menu or Settings → Appearance → Thread details. Push gains Cancel.
  - **Thread details split.** Environment and "Local checkout or worktree" become two rows.
  - **Pull requests.** PR details gain an Artifacts tab, and linked pull requests can be sorted.
  - **Files tree.** The row menu gains "Open in new tab".
  - **Terminal drawer.** It has a hide button. Pages a terminal command opens, such as a sign-in link, appear as a Browser tab in the thread.
  - **Diff comments.** The Diff panel's comment box is upstream's, and large diffs fill in faster.
- **Settings and Labs:**
  - **Agent feedback.** Settings → Maintenance gains Agent feedback, reading "When I ask". Pi agents still cannot use it, and nothing is sent unless he approves a card from another agent.
  - **New Labs switches.** Group color background and Broadcast mode are added, both off. Thread groups, background compaction, workflows and pop-out windows stay off.
  - **New switches, all off:**
    - "Only when a thread needs you" for notifications;
    - one right-panel width in every thread (off keeps Loom's one width per workstream, DL-4034);
    - open threads at your last message;
    - automatic provider CLI updates (it cannot touch Loom's pi);
    - Voice → Raw audio.
  - **Scheduled tasks.** Tasks that post into one thread gain a Delivery choice, Queue (default; his four tasks stay on it) or Steer or start, and show "Queued" while a run waits.
- **Usage:**
  - **Pi token counts.** Pi turn tokens are counted by upstream's code, and the Usage page and Loom's spend views agree.
  - **Usage command.** `t3 usage limits|tokens|cost` works on the host.
  - **Children after a usage limit.** Workstream children may start more slowly after a pi usage limit; roots and his own turns are never held.
- **Workstreams:**
  - **As today.** Child completions stay quiet, question alerts name the question, and Goal ▸ stays first in the thread menu.
  - **Loom work merged since the last deploy rides along:**
    - no false stall alarm while a model writes a long tool call;
    - no "looks wedged" flags, and the four standing ones are cleared;
    - agents lose the unused `thread_fork` tool;
    - the trimmed `AGENTS.md`.
- **On the phone, once Carl installs the rebuilt app** (the deploy does not update the app by itself; it rebuilds afterwards and he installs from the in-app notice, keeping his pairing):
  - filled status icons and a blue Woke;
  - "asked 5m ago" in lower case, ticking while the card is open, and "now" instead of "<1m";
  - pin from the title menu;
  - "Open diff" on a changed-file link;
  - hold the shutter for video with sound;
  - Settings → Tools lists MCP servers, which pi still ignores (issue #720);
  - thread groups gain group actions but stay a beta switch.
- **Unchanged:**
  - agents' tool lists and what they read; the three widget tools are withheld (DL-4011);
  - Home Screen widgets and workflows are off;
  - copied links open on the cockpit;
  - the `!` thread menu, `/handoff` and `/retro`;
  - Ctrl/Cmd+Enter;
  - the right panel's saved layout;
  - Cmd+Shift+C.
- **On the host:**
  - **No toolchain move.** No Node, pnpm or toolchain change (Node stays 26.14.0). The install fetches about 0.9 GB of new packages once.
  - **A longer switch.** About 1 to 2 minutes without Loom while the database is upgraded in 36 upstream steps plus Loom's 1078 (last pull: about 50 s). Whether a browser opened meanwhile shows a progress page is not known until S3's boot reads it.
  - **One-way upgrade.** Going back is through `loom-deploy back` only (DL-4039).
  - **Shortcuts file.** `keybindings.json` is rewritten once at first start: it gains the two reasoning-effort rules (110 to 112 rules) and his keys are unchanged.
  - **Hourly release check.** The server asks GitHub hourly whether upstream has a newer release and can never download one (DL-4050).
  - **New headless Chrome.** The first HTML preview downloads headless Chrome 159.

**Carl's decisions are the seven rows of §8.1**, each with a recommended
answer and a stated default; none blocks S1, and "all as recommended" is a
complete answer: whether PR #727 ships before the merge starts (the one row
with a deadline: with no answer the merge starts without it and #727 waits
until the pull has shipped); "Suggest next prompt" for pi (switch it off
before the deploy); the three new upstream agent tools for phone Home Screen
widgets (all withheld); when to run the laptop script that lets agents use a
phone emulator (after the full test run and before the live checks, when
the orchestrator says); and a heads-up
that five open Loom PRs wait until the pull ships. One act may fall to him at
deploy time: raising the release runner's start limit, only if the full test run measures the
migrations at over 120 s ([`deploy.md`](deploy.md)). Carl's earlier question
about side chats (DL-3818) is already ruled and closed (DL-4049).
