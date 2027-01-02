## For deploy

First draft, S0, 2 Jan 2027, from the code, the SQL and read-only readings on sloth. Deploying is a separate act after the merge, started by Carl; nothing here is run by a session of this pull. Slots marked **S3:** and **S4:** are for those sessions to fill.

**Two machines.** This pull is made on sloth, which cannot reach the cockpit.

- **[cockpit]**: Carl's work VM. It deploys `main` first. After its five-minute watch it publishes the commit as the branch `cockpit-live`. Only Carl, or a thread there, can read anything on it.
- **[sloth]**: the home machine. It follows `cockpit-live` when Carl asks. A session here can read all of it.

Each line below names the machine whose reading confirms it.

### In one paragraph

Nothing has to be installed first on either machine. The cockpit deploys, then sloth. Each first boot runs upstream's migrations 174 to 192 and Loom's 1079: a few seconds on sloth, perhaps half a minute on the cockpit. The launcher protocol stays 4. After the switch only `loom-deploy back` goes back, and it loses what was written since. The cockpit's Slack bridge needs one file in this merge to come back up (item 9). Node 26.15.1 is advised for its security fixes, separately.

### In the order Carl would act

1. **What runs today.**
   - [sloth] `loom-deploy status --json`: `running` is `20261223-044951-2ef05e5`, phase `live`, protocol 4.
   - [sloth can see this about the cockpit] `git ls-remote https://github.com/QuinRiva/loom.git refs/heads/cockpit-live` names the last commit the cockpit accepted: `2ef05e5958`, the same one. The branch moves only after a watch passes, so the cockpit ran that commit when it was last published. Whether it has since gone back, and its ledger numbers, only the cockpit can say.

2. **What rides along.** Twelve merges are on `main` and not in either release. `git log --first-parent --oneline 2ef05e5958..origin/main`, run on 2 Jan:

   | Merge | What changes at or after the switch |
   | --- | --- |
   | #759 `558c1d2a7e` | **Loom migration 1079** (`loom_human_steps`). A finished thread leaves its steps for Carl on one list |
   | #754 `9435209edc` | finished threads leave the sidebar without being settled by hand |
   | #747 `971159dfee` | comments pinned on images in the full-screen view |
   | #745 `a794786cec` | in a pi thread, a tool call waits for the earlier calls of its message it depends on |
   | #671 `cc89a61873` | a parent hears when a child finishes while the parent is busy |
   | #758 `f32f700347` | Claude's progress updates show as messages, not thoughts |
   | #752 `ddee4b52be` | a stale rewrite of a goal's tasks no longer undoes others' changes |
   | #749 `ee34e43249` | the app's Stop flags a workstream thread again, and two other pull 19 leftovers |
   | #756 `70ca769739` | the Context panel shows superseded prompt copies as what they are |
   | #748 `696fd9333e` | `vp` run in another checkout uses that checkout's Vite+ |
   | #491 `9d2c4a155e` | the `t3 goal` command is gone |
   | #760 `2602511822` | documents only |

   `loom-deploy back` from the pull's release removes these too. **Before the shipper runs, repeat the command**: anything that lands meanwhile joins this list, and a Loom migration among it joins item 6.

3. **Node: nothing is required first.** The release pins Node 26.15.1. Sloth's service runs 26.13.1 and the cockpit ran 26.14.0 last week. Both install, build and start the release: the pin is a warning to the package manager, and no code checks it (section 5.3, which also says how that is known).
   - [sloth] **S3** (section 10, its **build**, **boot-slice** and **boot-ledger** lines): the deploy's own build line, once, on the service's Node 26.13.1, then the two boots of that build on the same Node. Boot A starts on a slice of real data, boot B on an empty home. `node -v` in the same environment goes beside the result, because the wrapper puts 26.15.1 first unless told not to. **Result (S3, 2 Jan), build:** passes on v26.13.1. **Boot A:** passes. **Boot B:** passes. Nothing checked the version, so this stays advice and not a step.
   - S3 does not repeat the deploy's `pnpm install --frozen-lockfile` on 26.13.1. What stands for it is two earlier releases that installed here on that Node with an unmet pin, and the trial start, which calls a deploy off before Loom is touched.
   - **If S3 finds that the build or a boot does refuse**, this line becomes a step: move the service to 26.15.1 before the deploy, as in "Moving a machine to Node 26.15.1" below.

4. **The build.**
   - [sloth] `~/loom-releases/deploy.json` builds the server and web client only. The last deploy here: 48 s to install, about 60 s to build, 7 min 21 s from start to `live`, five minutes of that the watch. **Memory is covered just below.**
   - [sloth] **S3** (section 10, its **build** line, run under a 6 GB cap): seconds and peak memory, copied from `heavy.log`. **Result:** 50 s and 51 s in two runs, peak 4.8 GB.
   - [cockpit] its own build and disk figures. Not readable here.

   **Memory during a deploy on sloth** (read from the deploy code, the unit settings and the journal on 2 Jan; nothing was run).
   - **Where it runs.** `loom-deploy deploy` starts one unit of its own, `loom-deploy.service`, and the fetch, the install, the build, the cutting of the slice and the trial server all run inside it. Loom runs in `loom-home.service`. So a memory kill in the install, the build or the trial **does not stop Loom**.
   - **Limit: none.** Neither unit has a memory cap. The deploy can take what the whole machine has, and the kernel gives its processes the same priority as Loom's own (a score of 200 each; agents' threads have 300 and go first).
   - **If the kernel kills one of the deploy's processes before the switch,** systemd stops the rest of the unit, and the deploy is called off. Loom stays on the old release with its database untouched. The reason shown may mislead: "Cancelled before the switch.", "The build failed (… exited 1)" or a failed trial start. `systemd-oomd` can also kill the whole unit at once; then nothing is written, `loom-deploy status` stays on `building` or `checking`, and `status --wait` gives up after ten quiet minutes. In each case free some memory and run `loom-deploy deploy` again.
   - **If the shortage is the whole machine's, Loom can be the one killed,** because the two have equal priority and the largest process goes first. Then Loom stops and systemd starts it again within seconds, and running turns are cut. The deploy itself carries on.
   - **From the switch on, the new release runs inside `loom-home.service`,** first boot and migrations included. A kill there stops Loom. The launcher, started again, finds the update unfinished and settles it: either the trial runs again or the old release and database come back.
   - **When not to start: below 7 GB `available` in `free -g`, with no check, build or test of an agent's running.** This is a working figure, not a measured one. The last deploys cannot justify one: their records hold times and no memory, and the journal no longer has the service lines of those minutes. All three ended `live`. Seven is the 6 GB cap S3 builds under, plus 1 GB. **S3 replaces it** with its measured build peak plus 2 GB, rounded up, and not less than 5 (3 GB for the trial server, 2 to spare). **Result:** 4.8 GB + 2 GB, rounded up: **7 GB stands, now measured.** On 2 Jan 10 GB was available, with swap full.

5. **The trial start (`checking`).** The new release cuts a slice of the live database with its own `migrate-dev-db`, which runs 174 to 192, and boots on it, which runs 1079. A failure here calls the deploy off with Loom untouched.
   - [sloth] `~/loom-releases/trial/<id>.result.json` holds `"reason": null`. [cockpit] the same, in its own store.

6. **First boot runs migrations 174 to 192 and Loom's 1079.** Nineteen of upstream's, none of which touches anything Loom made (section 5.5 has a row for each).
   - **Time** [sloth]: estimated 2 to 5 s on 1.71 GB. Last week's 36 took under two seconds of ledger time here. The new release answered twelve seconds after the switch began (04:52:00 to 04:52:12, read from `deploy-history.jsonl` and the watch's end time). **S3** (section 10, boot A: a slice of sloth's live file cut by the running release's own tool, so it starts at 173 and 1078): seconds for each migration over 0.02 s, from the server's start to its first answer, and the slice's row counts. **Result: 0.91 s for all twenty**, from a cold file, on a 1.17 GB slice; first answer 5.4 s after the start. Over 0.02 s: 174 with the read-ahead 0.35, 175 0.03, 176 0.07, 181 0.11, 184 0.02, 185 0.08, 186 0.03, 188 0.15. Slice against live: messages 10,567 / 15,623, turn items 119,277 / 170,706, events 34,102 / 59,463, runs 3,467 / 4,858, threads 983 / 1,334. The live file should take **under 2 s**.
   - **Time** [cockpit]: estimated 25 to 45 s on about 7 GB, budget 90 s; most of it is reading the file into memory once, and re-reading every message twice (181 and 188). **S3:** boot A's figures scaled by row count; it stays an estimate. **Result, an estimate: about 27 s, 38 s with a margin.** Sloth's figures times the cockpit's row counts of 22 Dec come to 7 s (messages are 17 times the slice's), plus the 19.5 s that pull 20 measured there for reading the file in. Under 120 s, so `startTimeoutSeconds` stays as it is.
   - Both are well inside the runner's 240 s start limit. If a boot passes 240 s, the launcher puts back the old release and database by itself. Then set `"startTimeoutSeconds": 900` in that machine's `deploy.json` and run `loom-deploy deploy --release <id>`.
   - While they run, a browser sees "Finishing update", "Step n of 19".
   - **Check** [sloth, after]: the ledgers read **192** and **1079** (173 and 1078 today). Sloth has no `sqlite3` program, so:

     ```sh
     python3 -c "import sqlite3,os,sys; c=sqlite3.connect('file:'+os.path.expanduser('~/.t3/loom-home/userdata/statev2.sqlite')+'?mode=ro',uri=True); [print(*r) for r in c.execute(sys.argv[1])]" "SELECT (SELECT MAX(migration_id) FROM effect_sql_migrations), (SELECT MAX(migration_id) FROM loom_sql_migrations)"
     ```

   - **Check** [sloth, after]: the same command with `"SELECT name FROM sqlite_master WHERE name IN ('launch_notices','provider_auto_update_releases','loom_human_steps','orchestration_v2_projection_messages_resuming_idx','idx_orch_events_stream_sequence') ORDER BY 1"` prints the first four names and not the last, which 185 drops.
   - **Check** [cockpit, after]: `sqlite3 "file:$HOME/.t3/cockpit/userdata/statev2.sqlite?mode=ro" "SELECT MAX(migration_id) FROM effect_sql_migrations; SELECT MAX(migration_id) FROM loom_sql_migrations"` prints 192 and 1079.
   - Upstream's ledger is behind on both machines, so this boot again does not prove that a Loom migration runs when upstream's ledger is current. **S3's boot B** does, on an empty home wound back to 192 and 1078, through the `t3` command and through the server (section B.5, "The boot proof"). **Result: passes both ways.** From 192 / 1078, `t3 auth session list` and a server start each reached 192 / 1079 and logged `1079_LoomHumanSteps`. Issue #721 item 4 stays open.

7. **At first boot Carl is asked nothing.** Browsers and linked machines stay signed in.
   - `keybindings.json` gains two rules, Ctrl+Tab and Ctrl+Shift+Tab for the next and previous thread (#63808), because his file has only the stock rule for each. They act in the desktop app; a browser keeps those keys for itself. [sloth] 112 rules today, 114 after. [cockpit] probably the same. **S4:** first start with a copy of sloth's file. **Result:** 112 rules before, 114 after; exactly those two added, none changed.
   - `settings.json`: no startup rewrite was found by reading. **S4:** compare before and after. **Result:** nothing that will happen on the live file. On the copy the server added the dev-only Replay provider and dropped the overrides of projects the slice left out.

8. **What starts without anyone asking.**
   - **Usage reporting stays on, now with levels** (#56412): Settings, General, Privacy & telemetry, with Minimal as the default, Full and Off. Neither machine's service file sets a level; sloth's settings have none [sloth]. What Carl wants here is a question for him in the headline.
   - The hourly look for a newer T3 Code continues and finds nothing: no upstream version sorts above Loom's `100.*`, and the download address leads nowhere.
   - The first read-aloud downloads a new speech program (#60974). The headless Chrome does not change.

9. **The Slack bridge** [cockpit only]. It imports the root of `@t3tools/contracts` through a link into the running release, and upstream deleted that root. The merge keeps one for it (`packages/contracts/src/slackBridge.loom.ts`, DL-4536). If that file or the `"."` line in the package's `exports` is missing, the bridge stops with `ERR_PACKAGE_PATH_NOT_EXPORTED` when it restarts after the switch. Loom itself stays up, except that a deploy started from Slack is then put back.
   - **Before shipping** [sloth]: `node -p 'require("./packages/contracts/package.json").exports["."]'` prints `./src/slackBridge.loom.ts`, and that file exists. **S3:** load the root from a scratch folder linked to the merged build, as the bridge does. **Result:** loads on v26.13.1, 2,649 names.
   - **After** [cockpit]: `curl -s http://127.0.0.1:13901/healthz` shows `"slack":"connected"` and `"loom":"connected"`.
   - It moves from Effect 4.2.0 to 4.2.2 at the same restart. Sloth has no bridge.

10. **The phone app** [cockpit only]. It is built there after the watch, in its own job, and offered to the phone when done. Sloth builds none (`mobile` is not in its `deploy.json`).

11. **The order of the two machines.** The cockpit first. When its watch passes, `cockpit-live` moves. Then, **when Carl says so** (23 Dec: "Ask me first"), on sloth: `loom-deploy deploy`, without `--wait`, and `loom-deploy status --wait` until it ends on `live:`. The switch stops every running thread on sloth, this pull's included. The `platform-update` skill has the rest: pi stays at 1.11.0 in this release, so the global pi moves only if it is not already there.

12. **Going back: through the tools only.** `loom-deploy back`, or the launcher's own put-back, restores the database copied at the switch. `2ef05e5` started by hand on the migrated file refuses and changes nothing: "does not support database migration 192_RunInstanceExecutionOrder. Its latest migration is 173." This is read in the release's code and was last run in pull 20; this pull does not run it again (section 10).

### Moving a machine to Node 26.15.1

Advised, not required, and not part of the deploy. Node 26.15.0 fixed four faults rated high, in TLS, HTTP/2 and key parsing; upstream now tests only on 26.15.1. It restarts Loom, so it is Carl's to approve.

- **[sloth], an agent can do it once he says so:** unpack the official tarball to `~/.local/share/loom-home/node-v26.15.1-linux-x64` beside the old one; install pnpm 12.26.0 into it (`PATH=<new>/bin:$PATH npm install -g pnpm@12.26.0`); replace the old folder's name with the new in `path` of `~/loom-releases/deploy.json`, in `PATH` and the comment of `~/.config/systemd/user/loom-home.service`, and in the wrappers `loom-deploy`, `loom` and `loom-pi` in `~/.local/bin`; then `systemctl --user daemon-reload` and a restart of `loom-home`. Keep the old folder until the new one has run for a day. To undo, put the name back. Done before the deploy, the deploy also builds with it.
- **[cockpit], Carl:** `n 26.15.1`, as he did for 26.13.1 in pull 16 (DL-2414). The launcher there keeps its old Node until the service restarts.

### What each machine can confirm afterwards

| Check | sloth, by a session here | cockpit, by Carl or a thread there |
| --- | --- | --- |
| The release runs the merge commit | `loom-deploy status --json`: `running` ends in its first seven characters, `phase` is `live`, `launcher.update.status` is `committed` | the same. From sloth: `cockpit-live` has moved to the commit |
| Ledgers 192 and 1079 | item 6 | item 6 |
| Migration time | `SELECT migration_id, created_at FROM effect_sql_migrations WHERE migration_id >= 174` through Python. Sloth's user journal keeps only a few days, so read the log lines the same day | `journalctl --user -u loom-cockpit`, 19 lines `Upgrading database` |
| Threads, sidebar, a pi turn | the journeys in section 9 on this machine's own Loom | Carl in use |
| Slack bridge, phone app, whole-day cache counts | no | yes |
| The link between the two Looms | a linked search from a sloth thread, with both machines on the new release and, in between, with only the cockpit on it | the same from its side |

### Risks S3 must clear

| Risk | Check | Clear when |
| --- | --- | --- |
| A migration file drifts from upstream | section 5.5's `cmp` lines | nothing printed |
| A Loom migration lands or is renumbered unnoticed | `LoomMigrations.ts` head; item 2's command again | 1079, no duplicate; or item 6 names the new one |
| The release refuses the service's Node | item 3 | the build and both boots pass on 26.13.1 |
| Some query still names the index 185 dropped (none does in the trial) | `git grep -n idx_orch_events_stream_sequence -- apps/server/src ':!apps/server/src/persistence/Migrations'` | nothing printed |
| Loom's lane skipped once upstream's is current | `Sqlite.test.ts`'s Loom case; boot B at 192 / 1078 | reaches 192 / 1079, from the server and from a `t3` command |
| A fresh database does not boot (180 recreates triggers that 1065 then drops) | boot B's first start, on an empty home | 192 / 1079, and no object named `orchestration_v2_message_search` or `orchestration_v2_message_search_*` |
| `loom-deploy` or the runner does not load | `launcherSeam.test.ts`, inside the server suite | all cases pass, protocol 4 |
| The Slack bridge has no root to import | item 9 | the root loads |
| The deploy runs sloth out of memory | item 4; the build's peak in `heavy.log` | the peak is written there and the starting figure set from it |
| Disk | `df -h /` on sloth: 741 GB free on 2 Jan | room for a release (2 to 5 GB) and a 1.7 GB copy |

**S3's results (2 Jan):** every row above is clear. `s3-record.md` has the figures. **Nothing for Carl to do before he deploys**, beyond item 4's 7 GB available on sloth.

**S4's live pass, for the deploy:** every journey passes (`s4-record.md`). Nothing new for Carl to do before he deploys.
