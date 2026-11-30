## 0. Headline

Pull 17 is **one week of upstream, between pulls 15 and 16 in size, and
mostly quiet where Loom lives.** Upstream shipped **2,067 commits** between
pull 16's target `a09738fb43` (22 Nov) and `46f558a487` (29 Nov): 1,883
fixes, 88 features, 43 performance changes, one revert that undoes a
Claude-only change. Outside the vendored `.repos/` tree that is 3,288 files,
+302k/−57k. About 115k lines of it is shipped source and 118k tests; the rest
is 20k of benchmark and scenario scripts that never ship, 32k of translation
catalogues (19k of them a new Polish one), and upstream pruning its internal
docs (docs shrink by 11k lines). The trial merge gives **108 conflicted paths
/ 215 hunks outside the lockfile** (228 with its 13; 3 docs upstream deleted
that Loom edits),
**1,132 `loom:` lines** in conflicted files and **229 files** both sides
changed that merged without a conflict. Pull 15 was 74 paths / 121 hunks /
701 lines; pull 16 was 193 / 457 / 1,530. Loom's `main` moved 15 PRs (#614 to
#629) since pull 16 landed.

The silent merge lost no Loom line as text (all 7,861 lines Loom added to
those 229 files are present). What makes this pull more than routine, in
order of what rides on it:

1. **Loom children would start settling as soon as their run ends, not with
   their root**, through an upstream rule that merges with no conflict
   (#43558, §6.1). Carl sees almost nothing, but a failed child could be
   settled before Loom's automatic resume reaches it. One §8.1 row; the
   recommendation keeps upstream's rule with a one-clause Loom guard.
2. **About 25 edits sit outside any conflict marker** (§7.3): renames that
   reach Loom lines, four silently merged files that do not compile, one
   checkpoint change that compiles and silently brings other threads' edits
   back into a Loom run's summary (§6.15), a file-preview scroll memory that
   would quietly stop working (§6.12), and an `AGENTS.md` whose shared text
   upstream rewrote around Loom's sections, including a line telling agents
   not to run `vp check` (§6.9). Each has an owner and a fix in the zone
   files.
3. **Eighteen upstream commits change the pi runtime** (§6.18). The
   agent-visible one stops pi carrying every T3 tool schema twice; it is
   compatible with Loom's bundled pi 1.6.1 and likely fixes two open Loom
   issues (#610, half of #602).
4. **S1 is a lead and two lanes** (server; client) on one uncommitted merge,
   about 1.8 of pull 15's S1 in sequence, 0.8 wall-clock (§2.1). Pull 16's
   later sessions are cut where its reports show they found nothing (§2.2).

What is not a problem this time: the toolchain (vite-plus 1.8, Effect 4.1.6:
0 new lint findings on Loom code, 2 files to reformat, measured with the new
binaries), Node (unchanged at 26.13.1), migrations (twelve, all new tables or
column adds, under a second on the cockpit's database), agent tools (five
new, none reaches a Loom thread; one line in `families.ts`), worktree layout
approvals (they never apply to Loom's setup script, so agent-spawned
worktrees do not stall, §6.2), push-hook approvals and stacked merges (the
app's PR panel only; `pnpm ship` untouched, §6.4), handing a thread to
another machine (inert: no linked machine), and durable workflows (off by
default, §4.4).

**Upstream features that overlap a Loom one:** durable workflows against
workstreams, question cards and scheduled tasks (§4.4); customisable sidebar
rows against Loom's row pills and question header (§6.6); usage consent and
HTTP quota sources against Loom's hub reader (§6.7); upstream's settlement
rule against "children settle with their root" (§6.1); one shared tooltip
against Loom's chips (§6.11); the removed changed-files card (§6.10);
upstream's scroll and folder memories against Loom's (issue #607, §6.12);
project-scoped search against Loom #626 (§6.16); model-id search in the
picker (superseded); project auto-pull saving (superseded); "Continue on
another machine" shares only a word with Loom's `/handoff`.

**What Carl will see change on deploy** (under the recommended rulings):

- **No "N changed files" card under assistant replies**, on web or phone; a
  turn's changes are in the Diff panel, a file-change row's "Open diff", or
  Thread details' "Changes" row.
- **Usage asks once** "Show agent usage?" for Pi; one click on Allow and it
  reads as before. The quota pill and hub bars never stop.
- **Sidebar cards look as today, minus the green and red `+N −N`** of the
  latest run; Settings → Appearance gains a "Sidebar thread rows" editor
  (Loom's pills follow the Provider item); a pin button on hover; a
  machine-load icon when the VM is short on memory or disk (hideable); a lost
  connection shows "Reconnecting" over Loom's attention label; search results
  stay open after opening one; sidebar hover cards open after 600 ms instead
  of 150 ms (one shared tooltip).
- **Files:** big files open in full (a Markdown report or log over 1 MB renders
  to the end); logs, CSV and notebooks keep their place across a thread
  switch; images in documents at the worktree root or in timestamped folders
  load; in "Everything" the Files tree keeps open folders across a reload,
  shared by a parent and its children; Office, PDF and zip previews ask for a
  password; files download from chat links and the Files panel; several
  right-panel tabs can be selected and closed together.
- **Chat and composer:** code blocks in replies can be previewed; tables copy
  as aligned text or PNG; threads open at their end and switch in one frame;
  draw on an image before sending; attach a folder; steer the next queued
  message from an empty composer.
- **Cmd+K** settles, pins and snoozes the open thread; a thread can be snoozed
  indefinitely; search understands more of older settled threads.
- **Settings:** a Labs switch for Workflows (off); Jira Cloud, Jira Service
  Management and more than one Linear account for the Issues page; rename
  saved environments; a provider CLI update button; an HTML preview width;
  Polish in the language list; Pi gets a "Usage access" switch.
- **Pi threads:** the startup step shows while pi starts; "(empty response)"
  no longer appears; rewinds after a session switch land correctly; the
  context ring reads a little lower (T3's tool schemas stop counting twice).
- **Finished Loom children settle once they hand back** rather than with their
  root (invisible in the sidebar; a failed child stays unsettled so it can
  still be resumed).
- **In a focused terminal on Linux**, `Ctrl+Alt+[`/`]` cycles terminals
  instead of switching tabs.
- **On the phone**, after installing the rebuilt APK: font choices, a thread
  rows page, faster Android tab switches, EPUB previews, and Loom's workstream
  screen, Tasks tab and hand-back cards as today.
- **Unchanged:** agents' tool lists and everything agents read; Loom's
  workstreams, inbox and question cards; `pnpm ship`; the context ring.
- **On the host:** Node unchanged; twelve migrations in under a second, so
  about 30 s of "reconnecting" as in any deploy; about a minute after boot the
  97 threads Carl deleted earlier lose their conversation for good, unless he
  takes the snapshot §8.1 recommends; from then on Delete removes history at
  once, and deleting a root removes its whole workstream's conversations
  (child reports on disk stay);
  the first browser-tool call downloads Chrome 158.0.8127.88 (about 132 MB);
  the phone app rebuilds in full; the Slack bridge restarts on Effect 4.1.6
  by itself; Loom's bundled pi 1.6.1 rides along unless deployed first.

**Carl's decisions are the nine rows of §8.1**, each with a recommended
answer; none blocks S1, and "all as recommended" is a complete answer. The
one S2a waits on is children's settlement. Three are acts before the deploy (a snapshot of the
deleted threads' history, a watched restart of the cockpit, whether `main`
deploys first); the deleted-history row is the one irreversible step.
