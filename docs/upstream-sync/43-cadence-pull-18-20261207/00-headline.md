## 0. Headline

Pull 18 is **one week of upstream, huge on disk, between pulls 16 and 17 in
merge work, with more quiet traps than either.** Upstream shipped **2,018
commits** between pull 17's target `46f558a487` (29 Nov) and `4cf5a21959`
(6 Dec): 1,831 fixes, 85 performance changes, 50 features. Outside the
vendored `.repos/` tree that is **6,599 files, +877k/−627k**, twice pull 17's
3,288 files, and three commits make most of it: upstream **deleting about
21,000 tests** (#49319: tests are −389k/+135k lines across 2,451 files),
**moving its translation library** to General Translation v12 (#46460: every
catalogue rewritten, +360k/−165k), and a **trial port of the phone app to a
second app**, `apps/mobile-nitro` (#49141 and follow-ups: 146k lines of new
source). Shipped source otherwise grows about 180k lines (web 45k, server 44k,
packages 37k, phone 23k).

The trial merge gives **174 conflicted paths / 324 hunks outside the lockfile**
(365 with its 41), **1,380 `loom:` lines** in conflicted files, and **223
files** both sides changed that merged without a conflict. 77 of the 174 paths
are tests, and 89 hunks are upstream deleting a test block Loom had edited, a
quick keep-or-drop call each; the real work is **202 hunks in 96 source
files**, about twice pull 17's. Pull 16 was 193 paths / 457 hunks / 1,530
lines; pull 17 was 108 / 215 / 1,132. Loom's `main` moved 9 PRs (#640 to #650)
since pull 17 landed.

No Loom line was lost as text in the silent merge (all 7,111 Loom-added lines
in those 223 files are present). What makes this pull more than routine, in
order of what rides on it:

1. **A fresh database cannot boot after the merge** unless S1 adds two lines
   to Loom's migration 1065 (§6.2): upstream's migration 130 leaves two
   triggers that Loom's own migration orphans. The cockpit is unaffected;
   every new install, empty dev home and in-memory server test is. The fix is
   S1's and S3 proves it on a fresh home.
2. **At least six resolutions would compile and silently drop a Loom
   behaviour** (§6.3 to §6.6, §6.15): the shell subscription that carries
   goals, Loom's two live row fields on upstream's new delta path, the search
   project chip, the sidebar's side-thread and inbox rules, the phone's
   attention labels, pi's 30-minute idle release. Each has its fix in a zone
   file and is a Gate 1 read and an S4 journey.
3. **About 45 edits sit outside any conflict marker** (§7.3), the largest
   share 46 Loom strings that use the translation library's retired call form
   (§6.7), and two upstream un-exports without which `loom-deploy` cannot load
   from the new release (§6.24).
4. **S1 is a lead and three lanes** (server; web; phone with the shared
   packages), about 2.3 of pull 15's S1 in sequence and 0.9 wall-clock (§2.1).
   Gate 2 drops to two reviewers and its fixes fold into S2 (§2.2).

What is not a problem this time: agent tools (none added or dropped; pi's tool
list and prompt are unchanged, §4); Effect 4.2.0 (three lines of Loom test code,
the patched MCP server is upstream's and applies cleanly, §6.10); Node and
vite-plus (unchanged); the thirteen migrations on the cockpit (about 2 to 3 s;
the image-stripping one rewrites nothing on a 5.88 GB database, §5.5); the
launcher (protocol unchanged, no restart owed, §6.22); old browser tabs and
the old phone app (every wire saving is opt-in, §6.4); the second phone app
(inert for Loom unless upstream retires the current one, §6.8); workflows (still
invisible with the switch off, §6.12); environments and sign-in (nothing to
re-approve, §6.18).

**Upstream features that overlap a Loom one:** upstream's shared thread-list
model against Loom's sidebar and phone rules (§6.6); upstream's search scope
against Loom's project chip (§6.5); pi's new resume flag against Loom's cache
warming (§6.3); "Move to project" against workstream trees (§6.13); Settings
→ Tools against Loom's pi MCP setup (§6.11); preview tabs against Loom's file
openers (§6.16); upstream's dev-host change against Loom's dev docs (§6.21);
upstream's decision inbox for workflows beside Loom's question cards (§6.12,
no action).

**What Carl will see change on deploy** (under the recommended rulings):

- **Pi threads: nothing.** Tool lists, prompts and the 30-minute warm cache
  are as today (§8.1 row 1 keeps the last).
- **Sidebar and search:** a search hit on an old message jumps straight to it;
  the search box remembers recent searches; results also match project names;
  "Move to project…" in the thread menu and Cmd+K (on a workstream root it
  moves the root only: §8.1 row 2); a "Navigation entries" menu in Settings →
  General → Sidebar can hide Pull requests, Issues or Usage. Rows look as
  today, Loom's pills and labels included.
- **Files:** a single click in the Files tree opens an italic preview tab that
  the next click replaces (double-click or edit to keep it); very large files
  offer "Load anyway" over a remote connection; attachment previews gain "Add
  to chat".
- **Chat:** tool call details and previews read better; **Cmd/Ctrl+Enter in an
  idle thread sends and jumps to the next thread** (plain Enter unchanged; the
  shortcut can be removed in Settings → Keybindings).
- **Settings:** a Tools page listing the MCP servers in his Claude Code
  configuration, which pi does not use (§8.1 row 4); Labs gains an "MCP
  gateway" switch (off); Voice gains Read aloud (off until he picks a voice);
  pinned favourite environments; renaming an environment once renames it on
  every device, so **a name he gave the cockpit on one device reverts to
  `carl-dev`** until he renames it once.
- **Workstreams:** a root he snoozed after it finished now settles at its
  outcome time instead of waiting in Snoozed (none today).
- **On the phone**, after installing the rebuilt app: the web sidebar's look
  (shelf headers with counts, "Setting up", "Working", "Waiting"), Select for
  bulk Settle and Snooze, compose on every tab (on an Android tablet the
  button floats over the workstream pane), recent searches, a "Boring sidebar"
  Labs option, streaming haptics off by default; Loom's workstream screen,
  Tasks tab, pills and hand-back cards as today.
- **Unchanged:** agents' tool lists and everything agents read; Loom's
  workstreams, inbox and question cards; Usage's numbers; Delete; `pnpm ship`.
- **On the host:** Node unchanged; Effect moves to 4.2.0, for Loom and the
  Slack bridge, which restarts on it by itself; thirteen migrations in about 2
  to 3 s, so about 30 to 40 s of handover and a few seconds of reconnecting;
  no restart owed; the phone app rebuilds in full; the deploy also builds
  upstream's docs site unless he rules row 5; #650 rides along.

**Carl's decisions are the five rows of §8.1**, each with a recommended
answer; none blocks S1, and "all as recommended" is a complete answer. Row 1
(pi's idle release) is applied in S1 under its recommendation and is one line
to reverse; row 5 (what a deploy builds) is a setting on his live install,
best answered after S3 has timed the build.
