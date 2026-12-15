## 0. Headline

Pull 19 is **one week of upstream, the same merge work as pull 18 in source
files and a third of it in tests, with fewer conflicts and more traps outside
them.** Upstream shipped **2,040 commits** between pull 18's target
`4cf5a21959` (6 Dec) and `349fb6fb16` (14 Dec): 1,775 fixes, 120 performance
changes, 88 features. Outside the vendored `.repos/` tree that is **3,683
files, +243k/−165k**, about half of pull 18's 6,599 files and close to pull
17's 3,288. No single commit dominates as last week's three did. The diff is
source (+127k/−37k: server 41k, web 33k, packages 20k, the trial phone app
16k, phone 11k) and tests (+89k/−121k), and the tests are the story: upstream
**rebuilt its server tests as "stories" and deleted about 45,000 lines of
mock-heavy ones** (#53201, #53528), **banned mocks in new tests**, and
**rebuilt lint and type checking into one command** (#53486, #53461), which
removes the two commands every Loom agent runs before it calls work done.

The trial merge gives **131 conflicted paths / 230 hunks outside the lockfile**
(263 with its 33), **1,268 `loom:` lines** in conflicted files, and **233
files** both sides changed that merged without a conflict. Pull 17 was 108 /
215 / 1,132; pull 18 was 174 / 324 / 1,380. Only 34 of the 131 paths are tests
(77 last week), so the real work is **187 hunks in 96 source files**, last
week's 202 in 96, in smaller pieces. Loom's `main` moved 28 PRs (#654 to #715)
since pull 18 landed, and the cockpit runs its tip.

No Loom line was lost as text in the silent merge (all 7,885 Loom-added lines
in those 233 files are present). What makes this pull more than routine, in
order of what rides on it:

1. **Loom's own checks stop working unless S1 re-points them** (§6.1,
   DL-3507). After the merge `vp run typecheck` does not exist and plain
   `vp check` stops on an unknown plugin. `pnpm ship`, `AGENTS.md`'s completion
   gate, the shipper role and two skills all name them, so this pull could not
   ship itself. The fix is a command rename to upstream's `vp run check`, made
   in the merge commit. S2 then rewrites 106 lint suppression comments and
   grandfathers 39 Loom test files against the mock ban (DL-3508, DL-3509).
2. **Two breaks come before anything runs** (§6.5, §6.70): a duplicated key in
   `pnpm-workspace.yaml` stops the install, and a doubled import stops the web
   build. Both merged without a conflict; both are one-line deletions.
3. **Loom's database migrations would silently stop running** after this
   deploy (§6.9, DL-3513): upstream now migrates only when its own list is
   behind. One marked clause fixes it; S3 proves it on a built server.
4. **About thirty resolutions or omissions would compile and silently drop a
   Loom behaviour**, more than any recent pull, and most are not in a conflict
   at all, because upstream moved code into new files and Loom's lines did not
   follow (§6.71, Appendix D). The ones Carl would feel: every prompt an agent
   sends a pi thread would carry two author labels (§6.10); long-cache roots
   would lose their 2-hour warm cache (§6.11); a sub-thread would open beside
   its root instead of replacing it (§6.42); copied thread links would open
   upstream's hosted app instead of the cockpit (§6.43); a workstream root
   could be dragged to another project (§6.45); an expired browser would spin
   instead of asking to sign in (§6.39). Each has its fix in a zone file and
   is a Gate 1 read and an S4 journey (§7.5).
5. **S1 is a lead and three lanes**, cut by coupling (core with pi; web;
   platform with packages and phone), about 2.0 of pull 15's S1 in sequence
   and 0.9 wall-clock (§2.1). Gate 1 goes back to one reviewer; Gate 2 keeps
   two, told the known breaks up front; the hand-back eval runs once on the
   merged branch for the first time (§2.2).

What is not a problem this time (§6.74): agent tools (two added, both hidden
from Loom's agents with no edit, §4); pi's tool list and prompt (unchanged
once two re-homes land); Effect (stays 4.2.0, so the Slack bridge needs
nothing); the four migrations on the cockpit (seconds; none meets Loom's
search index, §5.5); the launcher (protocol 4, no restart owed, §6.67); old
browser tabs and the installed phone app (nothing removed from the wire,
§6.37); thread groups, pop-out windows and background compaction (all behind
switches that are off); linked environments and sign-in (nothing to
re-approve, nothing new leaves the machine, §6.32); the second phone app
(still a trial, §6.62); the six test files upstream deleted under Loom's edits
(no Loom test of a Loom behaviour is lost, §6.4).

**Upstream features that overlap a Loom one:** the Subagents panel against
Loom's workstream children and tab (taken as shipped, with children listed and
still opening by navigation; §6.41, §6.42); thread groups against workstreams
and goals (shipped, off; §6.40); upstream's archive search against Loom's
(upstream's, with Loom's nesting; §6.46); quoting file lines against Loom's
document Query and Comment (both, side by side; §6.54); the copy-link hook
against Loom's own-server links (Loom's origin re-homed into it; §6.43);
drag-to-move against the workstream refusal (the refusal covers the drag;
§6.45); upstream's 30-minute pi idle release against Loom's (same value,
Loom's per-thread timeout still wins; §6.11); pi's extension notices against
Loom's background-job wake row (Loom's filtered out; §6.17); upstream's
unchanged-image keep against Loom's (upstream's; §6.59); the mock ban against
Loom's tests (existing ones grandfathered, new ones follow it; §6.3); gate
scripts beside Loom's scheduled-task labels (both, no action; §6.23).

**What Carl will see change on deploy** (under the recommended rulings):

- **Pi threads:** tools, prompts and the warm cache are as today. **Esc stops
  a running turn** when the composer is empty or unfocused (on; §8.1). Queued
  messages can be reordered. The model picker offers **Fast** for Opus 5.5,
  Fable 5.2 and Mythos 5.2 (off unless chosen; §6.20). A rewind drops the
  discarded turn from the context meter. Background jobs add no new rows
  (§8.1).
- **Sidebar and search:** the thread menu is shorter and grouped (Organize,
  Hand off, Copy link), with Goal ▸ still first. Settling or snoozing from the
  palette or title menu jumps to the next thread. A plain thread can be
  dragged onto another project's folder to move it; a workstream root cannot.
  Searching a PR or issue number ranks its linked threads first. Copied links
  still open on his own server.
- **Chat and composer:** question options become numbered rows. Selected file
  lines can be quoted into the composer. Attached files show as cards above
  the message. A link with its own words shows those words, not a file chip.
- **Right panel, files and diffs:** the "+" menu gains **Subagents**, which
  lists a root's sub-threads; clicking one opens it as today (§8.1).
  Cmd+Shift+C copies what the panel shows, otherwise the thread link. The
  Diff panel opens on the scope he last picked.
- **Settings and Labs:** Labs asks once per browser and device to accept that
  its features are unstable; what is on stays on. New Labs switches, all off:
  thread groups, background compaction (now including pi), pop-out windows
  (desktop app only). The Linked environments switch is gone; links stay on.
  "Suggest next prompt" is on but works only for Claude and Codex. Archive
  gains a search box, with sub-threads still nested under their root.
  Scheduled tasks gain an optional gate script.
- **Usage:** thinking tokens are shown apart from other output, pi included.
  Pooled weekly limits are averaged in one row. On a Mac, the Usage page's
  month and quarter shortcuts become Cmd+Alt+3 and Cmd+Alt+4.
- **Workstreams:** as today. Sub-threads open by navigation and settle with
  their roots, and the move refusal covers dragging.
- **On the phone, after installing the rebuilt app:** a shorter long-press
  menu, Snooze and Settle from the title, swipe actions he can change,
  questions with their answers beside them, an Agents view listing a root's
  sub-threads, and the mic beside Send (dictation on, transcribed on the
  phone). No phone pass has run since pull 16; §9's list is the one to run. Not from the pull: the phone's session on the cockpit expires by itself on 15 December (30 days after its last pairing), so it will ask to pair again whatever happens to this merge.
- **Unchanged:** agents' tool lists and everything they read, apart from the
  one check command; the inbox, pills and question rail; Delete; voice on the
  web (the cockpit's plain-HTTP pages get no microphone, as today).
- **On the host:** Node 26.14.0 (§8.1) and pnpm 12.26.0. Four upstream
  migrations and no Loom one, so about 30 to 40 s of handover. His
  `keybindings.json` is rewritten once at first start (Esc added; the Usage
  shortcuts). The launcher is unchanged and no restart is owed. The phone app
  rebuilds.

**Carl's decisions are the seven rows of §8.1**, each with a recommended
answer; none blocks S1, and "all as recommended" is a complete answer: Node
26.14.0 on the host before S3; whether four small Loom PRs waiting on his word
land before the merge starts; Esc stopping a running turn; whether background
jobs add a second row in pi threads; whether a root's sub-threads are listed in
the new Subagents tab; and the two new upstream agent tools (both withheld).
One thing outside the table waits on him too and meets this pull only at one
file: the pi Settings → Tools build he asked for after pull 18 is finished on
its own branch and waits on his "ship it" (§8.2).
