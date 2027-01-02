## 0. Headline

Pull 21 is **twelve days of upstream (21 Dec to 1 Jan), a merge half again as
large as last week's, run for the first time on sloth, where the checks that
were free on the cockpit can stop Loom.** Upstream shipped **3,153 commits**
between pull 20's target `a2c6aa2394` and `acf6a7af00`: 2,604 fixes, 353
performance changes, 99 features. That is **7,202 files, +510k/−456k**.

**The recommendation.** Open S1 under this runbook once it passes its gate.
Nothing found should stop it. Carl has thirteen rows in §8.1, none of which
blocks the merge; the one worth his attention early is row 1, **what happens
if sloth cannot run the ship's last whole-codebase check**, because without an
answer the merge may sit finished and unlanded while he is asked.

**What the diff is made of.** Two commits are bulk, not behaviour, and both
reach every Loom file: upstream **deleted the `@t3tools/contracts` barrel**
(#64051, 4,184 files: every import now names its module) and **made Effect's
sub-barrel imports a lint error** (#64050, 1,354 files). About 245,000 deleted
lines are translation catalogues changing format. The rest is real: a
rebuilt provider settings area (#65586), tiered telemetry (#56412), a new
"captains" feature (#67294, upstream's nearest thing to Loom's workstreams),
GitHub Copilot as a provider, a year-in-review page, many phone settings
screens, a dead-code sweep over 340 files (#62970), and 353 performance
commits, 178 of them on the server.

The trial merge gives **211 conflicted paths / 400 hunks outside the
lockfile**, **1,859 `loom:` lines** in conflicted files, and **282 files**
both sides changed that merged without a conflict. Pull 20 was 139 / 283 /
1,381 and 240. No Loom line was lost as text in the 282 (all 6,959 Loom-added
lines are present). What makes this pull more than routine, in order of what
rides on it:

1. **Upstream's speed work narrowed what feeds Loom's lines without touching
   them, and the result compiles.** This is new. Earlier pulls lost behaviour
   where code moved to another file; this week a query selects fewer fields, a
   write happens before the commit, a list loses the entries a Loom check
   walks. S0's research threads found about forty such places by tracing what
   each Loom line reads, and each now has an exact edit, a scripted proof and
   a live check. Left alone they would have cost, among others: Loom's record
   of outcomes and attention staying empty, finished roots never settling, a
   thread's diff showing a sibling's edits, forking an imported thread
   failing, a child unable to watch its own pull request, the composer's `!`
   thread menu never opening, typing in a changed file's comparison being
   lost on save, and Loom's own database steps not running from the `t3`
   command (§6, §7.3).
2. **Four things moved out from under Loom's lines**: the phone's
   whole thread-list logic (into a shared package; Loom's flags stay on the
   phone's side as wrappers, one of them behind an import with no marker),
   the provider settings card (deleted; Loom's "show only selected models"
   goes to the new page), sidebar search results (a new component), and the
   shared test configuration. Taking upstream's side compiles in each case
   (§7.4).
3. **One Loom file would stop the server from starting**:
   `LoomLinkClient.ts` reads, as it loads, an object upstream replaced. It is
   in no conflict. Appendix D has the fix, and the closing checklist and the
   first test S2a runs both name it.
4. **The two bulk import changes are done by script, not by hand**: 512 and
   74 of Loom's own files, rewritten at the close by two tools that were
   proven on a copy of the trial (every rewritten name exists where it now
   points; a second run changes nothing).
   **The runbook was tested as a whole before it was signed**: each research
   thread resolved its zone by script from its own rows, and S0 overlaid all
   of them on a copy of the trial and ran the rewriters: no conflict marker
   left in any of the 211 paths, all 364 scripted proofs holding, no
   undeclared name. Nothing there was type-checked or run, which is what the
   sessions after S1 are for.
5. **The machine.** Sloth has 22 GB shared with the house. The whole-codebase
   check peaks above 12 GB and was killed in 8 of 12 ships here; three kills
   took the agent's own session with them, and once the system's memory
   killer chose Loom's whole service. So every heavy command of this pull
   runs through one wrapper: one at a time, in a memory cage of its own, and
   refused when the cage does not fit in what is free (§13, tried). Checks run a
   package at a time and never per edit, full test suites once, the
   whole-codebase check once and only inside the ship (§2).
6. **Two machines deploy.** The cockpit deploys first and publishes; sloth
   follows and builds the same release itself. Nobody in this pull can read
   the cockpit. `deploy.md` says which machine confirms each line. The first
   boot runs nineteen upstream database steps and one of Loom's: a few seconds
   on sloth, an estimated half minute on the cockpit.
7. **The merge is cut into a lead and five lanes**, three working at a time,
   every lane under 0.8 of pull 15's whole merge. The reviews that read
   without running anything are all kept, because in three pulls they found
   every defect that compiled; the steps that ran heavy commands and found
   nothing are cut (§2.3).

**What is not a problem this time** (each checked in the code at the target;
read, not run, until the live checks of §9):

- **The upstream migrations.** Nineteen, none of which drops, changes or backfills anything a Loom migration made. No new Loom migration is needed.
- **Captains.** Off by default behind a hidden settings section; no migration, no table, no prompt text and no UI while off; its three tools land in tool sets Loom already withholds.
- **The four new agent tools.** All withheld with no edit.
- **"Suggest next prompt".** Carl's switch-off holds on sloth: the key, its default and its meaning are unchanged.
- **Node.** Upstream pins 26.15.1; the pull's commands use a private copy by a path prefix, and by reading the release still builds and starts on the service's 26.13.1 (S3 proves it).
- **The launcher.** Its protocol stays 4; the deploy is an ordinary one.
- **Keybindings.** Unchanged except two more defaults for next and previous thread, taken under his standing ruling.
- **Loom's three dependency patches.** All still match the versions the merged workspace resolves; the one that conflicts is rewritten by a script.
- **PR #727.** It cannot land unnoticed mid-pull: it conflicts with `main` today. It waits until the pull has shipped.
- **Upstream's Labs clean-up.** Loom has no switch in Labs; its own settings rows stay on Maintenance and General and stay searchable.
- **Automatic updates, the hourly release check, "removed machines".** None can reach Loom's bundled pi or its own deploy.

**Upstream features that overlap a Loom one,** and what happens to each:

- **Captains (#67294) against Loom's workstreams.** Both kept, captains off, nothing wired (DL-4512; §8.1 row 5).
- **File links opening in a pop-up (#63563) against Loom's documents in the side panel.** Split by kind: `.mdx` documents keep the side panel, other files follow upstream's new setting (DL-4515; row 3).
- **Upstream's Markdown parser for thread links and its terminal link finder against Loom's borrowed patterns.** Loom converges on upstream's and drops its own (DL-4553).
- **"Fold background updates" (Labs, off) against Loom's collapsed card for reports.** Both kept; upstream's stays off.
- **Sender names that link to their thread (#62957) against Loom's attribution line.** Both kept; upstream's old "Open thread" button goes as upstream removed it.
- **"Delete old tool calls" (Labs, off) against Loom's sub-threads.** Left off: it would treat every Loom child as disposable after two days (a follow-up before anyone turns it on).
- **Tool servers on demand and always shown (#64123, #64068) against open issue #720.** Taken as shipped; still inert for pi.
- **GitHub Copilot as a provider (#64534).** The provider registry stays pi-only; Copilot's usage reader is taken like every other.
- **Upstream moving sub-threads with their parent against Loom's refusal to move a workstream root's children.** Loom's refusal is kept this pull; a follow-up asks.
- **Upstream's `created_from` on scheduled tasks against Loom's prompt author.** Both kept, side by side in one table; converging is a follow-up.

**What Carl will see change on deploy** (under the recommended rulings; read,
not run, unless stated):

- **Opening files.** Clicking a code file, an image or a plain Markdown file in the chat opens a pop-up over the chat, with "Open in panel"; plans, recaps and other documents still open in the side panel. File paths in a pull request's or issue's description are no longer links.
- **Sidebar.** A gift icon, "Wrapped 2026", at the bottom (a year-in-review slideshow built from his own history; nothing is uploaded; no switch hides it). Reports and messages name the thread they came from as a link. Search puts the best message match first.
- **Chat.** The context meter moves during a turn for more pi models. Opening a side panel no longer squeezes the chat. Archiving a thread stops its running turn. On a very narrow Diff panel the toolbar wraps to a second row.
- **Settings.** Providers is rebuilt: a compact list and a page per provider ("Binary path" is now "Command"); Loom's "show only selected models" is on the new page. General gains "Privacy & telemetry" and "Hold phone alerts while you're at your computer"; Chat gains "Open file links in". Labs is shorter. The version number links to upstream's release page of that number.
- **Phone.** "Finished" alerts can wait two minutes while he is at a computer. Many settings that were web-only are on the phone. The Environments list is simpler.
- **Behind the scenes.** Agents watching a pull request are woken less for routine bot comments. A turn that adds more than 256 MB of new files is not checkpointed, and the thread says so. A worktree kept by clean-up can lose its installed packages, with a line in the thread. Long threads, archives and forks read far less history.
- **From Loom's own twelve merges that ride along** (`deploy.md` item 2): finished threads leave the sidebar without being settled by hand; steps left for him collect on one list; comments pinned on images; a parent hears when a child finishes while it is busy.

**For the agents.** S1 is about 3.2 of pull 15's S1 in sequence. The plan
contains sixteen kinds of heavy run, each named with its owner in the
README's "Heavy runs" table; nothing else heavy is run by anyone. What was cut
from pull 20's shape, and why, is §2.3.
