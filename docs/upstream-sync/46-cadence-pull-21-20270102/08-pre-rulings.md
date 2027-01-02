## 8. Pre-rulings

### 8.1 Questions for Carl

Thirteen rows. Each is here because upstream changed something Carl would see
or pay for, because the act is his (a deploy, a setting on his machines, his
word on where the merge lands), or because, by the README's rule, upstream
added an agent tool. Every row has a recommended answer and says what happens
with no answer. **S1 starts under those defaults: no row blocks it.** "All as
recommended" is a complete ruling. The rows are ordered by when the answer is
needed. Anything in a row about a switch or a default was read in the code,
not run, unless it says otherwise.

Who waits on which row if Carl has not ruled when it is reached:

- **Row 1 (where the merge lands if sloth cannot run the last check)** is
  reached only at the very end, and on 2 Jan's memory figures it **will** be
  reached: the check needs 13 GB free and sloth had 10 to 11. The shipper then
  stops and the merge waits, proven but not landed, for his answer. An answer
  in advance saves that wait.
- **Row 2 (deploy today's `main` first)** is useful only before the pull
  ships; after that it is moot.
- **Rows 3 and 4 (file links, usage reporting)** are settings. Nothing in the
  pull waits; the default applies at the deploy.
- **Rows 5 to 9 (captains and the four new tools)** are withheld with no edit.
- **Row 10 (Node on sloth)** is an act of his on the machine, any time.
- **Rows 11 to 13** are heads-up lines under instructions he has already
  given, or a question only the cockpit can answer.

| # | Decision | What happens with no answer | Options (what Carl sees and loses under each) | Recommended | Who waits | Cost of a different ruling later |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | **If sloth cannot finish the last check, where does the merge land?** Every change lands through `pnpm ship`, which first checks the whole codebase in one pass. On sloth that one pass needs about 12 GB of free memory; the machine had about 11 GB free on 2 Jan, and 8 of the 12 ships attempted here since 27 Dec were killed for memory (open issues #750 and #755). This pull checks everything a package at a time beforehand, which fits, but the last whole pass is part of the ship and is not an agent's to skip | The shipper tries once, with every other thread idle and in a memory cage, so that a failure ends the check and nothing else. The cage needs 13 GB free to start at all, and sloth had 10 to 11 GB free on 2 Jan, so **as things stand the attempt is refused before it runs**. Either way the pull then stops: merged on its branch, proven a package at a time, not on `main`. It waits for this answer | **Land it from the cockpit:** the branch is pushed, and a thread on the cockpit VM (62 GB) runs the ship there. No rule is bent; it needs him to start that thread, because sloth cannot reach the cockpit. **Free memory on sloth for about five minutes:** he names house services that may be stopped while the check runs (the media stack is the largest), and the shipper stops and restarts exactly those. **Accept the package-by-package proof:** a one-line Loom change lets this one ship skip the whole-pass check; the same files have then all been checked, in thirteen groups and not one pass | Land it from the cockpit if the one attempt on sloth fails | The shipper, and only if the attempt fails | None: the three options stay open until one is taken |
| 2 | **Deploy today's `main` before the pull lands?** Twelve Loom changes merged since 23 Dec are on `main` and not yet running on either machine (the list is in `deploy.md` item 2; one of them adds a Loom database step). If nothing is deployed first, they arrive together with the whole upstream week | The pull's deploy carries the twelve with it | **Deploy `main` now, on the cockpit and then sloth:** the twelve arrive alone, so a fault after the pull's deploy is the pull's and not theirs; and it is the first live proof, owed since pull 19, that Loom's own database steps run on a server whose upstream steps are already current. It costs one more deploy on each machine (about seven minutes each, most of it the watch). **Do nothing:** one deploy instead of two; the proof of the database rule stays the test boot the pull runs before shipping | Deploy `main` first if it is convenient this week; the pull does not depend on it | Nobody | After the pull ships the chance is gone; the test boot still stands |
| 3 | **When he clicks a file in the chat, should it open over the chat or in the side panel?** Today every file opens in the side panel. Upstream now opens it in a large pop-up over the chat, with an "Open in panel" button, and leaves the side panel showing whatever was there (#63563). A new setting chooses: Settings → Chat → "Open file links in". Plans, recaps and other interactive documents open in the side panel under either answer, because commenting on them and answering their questions needs it (DL-4515) | Files open in the pop-up; documents stay in the side panel | **Pop-up for files, side panel for documents:** upstream's default with that one exception. A quick look no longer replaces the panel he was reading; reading a file beside the chat takes one more click. Files named on a control card or in his own messages, and anything clicked inside a document, still open in the side panel. **Side panel for everything, as today:** nothing changes; Loom ships the setting the other way round, one line to carry in each weekly merge | The first: it follows his standing rule that new upstream settings take upstream's defaults, and he can switch it himself, per device | Nobody. S4 clicks a code file, a plan and a document another thread wrote | None: it is a setting |
| 4 | **Should his Loom servers keep sending usage data to the makers of T3 Code?** They already do, and have since before this update: anonymous events to `ingest.t3.codes` (which model ran, how long a turn took, token counts, app version, under a random install number). By upstream's own guide they never hold messages, file contents or project names. Until now the only way to stop it was a variable in the service file. Upstream now offers three levels in Settings → General → "Privacy & telemetry" (#56412): Off, Minimal (where everyone starts; close to what is sent today) and Full (adds custom model names, changed setting names, tool-use counts, performance figures and automatic error reports) | It stays at Minimal on both machines. The update does not raise it | **Off:** nothing is sent, and connection diagnostics stop too. No Loom feature depends on it. He sets it once in Settings; it applies to the connected servers, and a server that is offline then has to be checked when it is back (or `T3CODE_TELEMETRY_ENABLED=false` in each service file). **Minimal:** as today. **Full:** helps upstream fix bugs; his custom model names could identify his setup | Off. The data describes a modified app, so it helps upstream little, and it matches his rule for the house of no third party in the path where that is feasible. He has not been asked this before | Nobody | None: it is a setting, on each machine |
| 5 | **Should Loom use upstream's new "captains"?** Upstream added a way for one thread to run his other threads: he talks to the "captain", it hands out the work and reports back (#67294). It is their version of what Loom's orchestrator threads already do. It arrives switched off, in a settings section that stays hidden until someone types a secret phrase into settings search. If it were switched on in Loom, the thread he made a captain would stop answering: the chat hides everything a captain writes except messages sent with one special tool, which Loom does not give its agents (DL-4512) | It stays off and hidden. Nothing of it appears to him or to an agent | **Leave it off:** Loom's orchestrators keep working as now; he loses nothing he has today. **Make it work beside Loom's orchestrators:** two ways to run threads from a thread, with different panels and rules, and Loom would hand its agents about 17 tools it deliberately hides. A separate project. **Borrow its ideas later:** for example an orchestrator keeping one line of "where things stand" on its sidebar row; small, Loom-only, independent of this update | Leave it off | Nobody | None now. Making it work later is the separate project |
| 6 | **Should Loom's agents get `message_user`?** (#67294.) A captain's only way to speak: it sends him a message, optionally with a question and up to six choices. Upstream offers it only to a captain | Withheld with no edit: it lands in a tool set Loom already hides (DL-4510) | **Withhold:** nothing changes. **Expose:** meaningless without captains (row 5); Loom's agents speak in the thread and ask through Loom's own question tool | Withhold | Nobody | With row 5 |
| 7 | **Should Loom's agents get `user_status_update`?** (#67294.) Sets the one-line status under a captain's title in the sidebar | Withheld with no edit, as above | **Withhold:** nothing changes. **Expose:** only with captains. The idea (a status line an orchestrator writes) is the one worth borrowing as Loom work | Withhold | Nobody | With row 5 |
| 8 | **Should Loom's agents get `t3_captain_thread`?** (#67294.) A captain takes over one of his threads, or gives it back | Withheld with no edit: the whole thread tool set is hidden | **Withhold:** nothing changes. **Expose:** only with captains | Withhold | Nobody | With row 5 |
| 9 | **Should Loom's agents get `t3_thread_delegation_claims`?** (#70432.) Lists or releases threads that claim a parent on a linked machine. It is called by the other server, not by a model | Withheld with no edit, as above | **Withhold:** nothing changes; Loom's own links between machines do not use it. **Expose:** no use | Withhold | Nobody | None |
| 10 | **Move sloth's Loom to Node 26.15.1?** Upstream now builds and tests only on 26.15.1. Sloth's Loom runs on 26.13.1 and, by reading, the new release builds and starts on it; the pull proves that with a build and two test boots before shipping. But 26.15.0 fixed four security faults rated high (two in TLS, one in HTTP/2, one in reading certificate files), and nothing older is supported upstream now. In November he chose to upgrade the cockpit at once when the same question came up there (DL-2414); nobody has asked about sloth | The deploy goes ahead on 26.13.1 | **Move it, as its own step after this deploy:** one restart of Loom on sloth, about a minute; `deploy.md` has the steps ("Moving a machine to Node 26.15.1"). **Move it before the deploy:** the same, with the new release never running on the old Node. **Leave it:** nothing changes until something requires it | Move it, as its own step after this deploy has settled. The cockpit ran 26.14.0 last week and wants the same | Nobody, unless the pull's test build fails on 26.13.1, in which case it becomes a step before the deploy | None |
| 11 | **Heads-up: "finished" alerts on his phone can wait two minutes.** If he is using Loom on a computer when an agent finishes, the phone now waits up to two minutes before alerting, and stays quiet if he reads the thread in that time (#70434, on by default). Questions, approvals and failures still alert at once. It applies only where phone alerts are set up | It is on | **Keep it:** fewer alerts for things he is already looking at. **Turn it off:** Settings → General → "Hold phone alerts while you're at your computer"; every finished turn alerts straight away, as now | Keep it | Nobody | None: it is a setting |
| 12 | **Heads-up, not a new ruling: open PRs held until the pull ships.** His instruction of 8 Dec covers it: "Merge each batch as I approve it, unless you need to hold because merge order is important". #727 (the cut of Loom's own tests) now conflicts with `main` itself and would need its own catch-up and a full test run before it could land, so it waits and is rebased after the pull. #423 (download files), #705 (sidebar row items), #681 (dev-server notes) and #708 (Delete reaches Loom's records; it takes database step 1080) each touch files this merge rewrites and wait likewise. #753 (evals on Opus 5.6) touches one documentation file and can land before the merge starts | They are held; #753 may land | **Hold (as above):** each lands later, after one rebase. **Merge one now:** the merge re-resolves its files | Hold the five | Nobody | Small |
| 13 | **Did pull 20's after-deploy check run on the cockpit?** Each pull ends with a session that reads the deployed system back and gives every leftover item an outcome. Pull 20 shipped and was deployed on 23 Dec, but sloth holds no trace of that session: no thread, no recap, no issue. Its threads are on the cockpit, which sloth cannot see | This pull's after-deploy session, on sloth, gives each of pull 20's 64 leftover rows an outcome as far as sloth can (`.artifacts/pull21-measure/findings/carry.md` already has a status for all 64), and puts what only the cockpit can read on one issue for a thread there | **Say it ran:** the cockpit's record stands and this pull only adds its own. **Say it did not, or say nothing:** as in the previous column | Say nothing unless he knows it ran | The post-deploy session | None |

### 8.2 Pre-rulings the runbook carries (not questions)

[Appendix E](e-rulings-coverage.md) is this section this pull: one row per
standing ruling (269: the 234 pull 20 carried and 35 new ones from pull 20's
own sessions, Loom PRs merged since, and Carl's answers to last week's batch,
DL-4330 to DL-4349), each with Carl's words where the source quotes them, a
check a reviewer can run on the merged tree, and what this week's trial merge
does to the files that carry it. Its introduction lists the thirteen rulings a
correct-looking resolution would lose and the script that checks all 217
conditions in about a second. Nothing settled is asked again.

What changed standing this pull, each by a numbered decision:

- **Retired:** the guard against a sub-thread's pull-request watch being ended
  by upstream (upstream removed what it guarded against, DL-4554); Loom's
  exports of the terminal's path patterns (DL-4553); pull 20's correction to
  how packages run tests (DL-4557); the half of last week's lazy-command
  ruling that covered `t3 goal`, which Loom PR #491 deleted (DL-4566).
- **Amended:** the foreign-home guard now covers four more Git writers
  (DL-4550, DL-4612, DL-4613); Loom's migration clause sits in two branches
  (DL-4563, DL-4610); the agent-notice rule (no instruction to call a withheld
  tool) covers three more texts (DL-4513, DL-4551, DL-4552); a finished root
  settles on its outcome whoever links its pull request (DL-4596, after Loom
  #754).
- **Kept against a recommendation to change:** Loom's refusal to move a
  workstream root's sub-threads to another project stays this pull although
  upstream now moves sub-threads with their parent (DL-4567; a follow-up
  asks); Loom's own start-of-run snapshot stays, because upstream reverted
  its own (DL-4592; pull 20's follow-up 25 is withdrawn).
- **New upstream settings take upstream's defaults** (the standing rule):
  captains off, telemetry Minimal, phone-alert hold on, "Delete old tool
  calls" off, "Fold background updates" off, file links in the pop-up except
  documents (DL-4512, DL-4515 to DL-4520).
- **Files that cannot carry a `// loom:` marker:** pull 20's list, plus the
  22 translation catalogues' one Loom string and
  `packages/contracts/package.json`'s eight Loom `exports` lines (JSON). The
  sweep's allow-list (`docs/upstream-sync/unmarkedsweep.allow`) is updated by
  the closing lead if the sweep names them.

### 8.3 Findings that need no ruling now

Every follow-up S0 found is a row in [`follow-ups.md`](follow-ups.md); this
section does not repeat them.

**The open `post-pull` issues** (`../README.md`, "The next pull's S0"; eight
on 2 Jan): **none becomes merge work.** Where an issue's file is in conflict,
its fix is a PR waiting on Carl or sits in Loom-only files, and folding it
into the merge commit would ship an unruled change.

| Issue | State against this pull |
| --- | --- |
| #607 the standing check of upstream's second phone app; four carries | Stays. Read for this pull: the store build is still `apps/mobile`; the second app still ships as the trial app |
| #612 the trace file keeps about 15 minutes | Stays. Its fix, PR #679, is Loom-only files |
| #613 one check left from pull 16 | Stays. Readable at this deploy if anyone messages a thread during the switch |
| #635 Loom's pills in the row editor | Stays. `SidebarThreadRow.tsx` conflicts (B.8), but the fix is PR #705, held |
| #636 Delete leaves Loom's records | Stays. The fix is PR #708, held |
| #652 pull 18's checks | Stays. Item 2 passed on 23 Dec; items 3 and 4 remain |
| #720 pi and Settings → Tools | Stays, with Carl. Upstream's tool-server page now always shows and still does nothing for pi (DL-4518); the issue's unpushed branch must be re-read against this week's code before it ships |
| #721 pull 19's checks | Stays. Its item 4 is the live proof row 2 above would give |

Outside the label, issues #750 and #755 (the whole-tree check is killed for
memory on sloth) are what §13's wrapper and row 1 answer for this pull;
re-measuring after the merge is a `follow-ups.md` row.

**Pull 20's own leftovers.** Pull 20 was deployed on 23 Dec (sloth has run a
release containing it since 04:52 UTC that day), and no trace of its
post-deploy session exists on sloth. All 64 rows of its `follow-ups.md` have a
status in `.artifacts/pull21-measure/findings/carry.md` section 11, from what
sloth can read. The rows this pull's merge touches: row 45 (the borrowed path
patterns) becomes merge work and is closed by DL-4553; row 25 (delete Loom's
start-of-run snapshot) is withdrawn by DL-4592; rows 13, 16, 18, 19, 37, 51
and 64 name files that conflict this week and are **kept as they are today**
by the zone rows, because each is Carl's call or a change in what he sees.
The rest are carried into this pull's `follow-ups.md` as one row pointing at
that table.
