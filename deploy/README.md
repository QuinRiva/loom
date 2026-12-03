# Deploying Loom

Loom deploys itself through upstream T3 Code's service launcher, with Loom's own parts around it.
The design and its reasons are in `plans/loom-deploy-redesign/plan.mdx`; this page is how to
operate it. Everything here runs as Carl on the production machine, usually over SSH.

## The parts

- **The service** `loom-cockpit` (`deploy/systemd/loom-cockpit.service`) starts upstream's launcher
  from `~/loom-releases/current/deploy/runtime/t3 __service-launcher`. A deploy does not install
  the file; it is copied by hand. It sets `T3CODE_LAN=false`: a server the launcher starts
  otherwise listens on every address, and `tailscale serve` holds this machine's tailnet address on
  Loom's port, so every start fails with `EADDRINUSE`.
- **The launcher** (upstream's `apps/server/src/serviceLauncher.ts`, unchanged) runs one release
  at a time. On a switch it stops the server, copies the database to
  `<home>/runtime/db-backup/<update id>/`, starts the new release and either accepts it or puts the
  old release and the database back. Its state is `<home>/runtime/service-state.json`.
- **The release runner** (`apps/server/src/loom/deploy/runner.ts`) is what the launcher starts as
  each release. It starts the server, keeps a hard-linked copy of the launcher's database copy
  (the kept copy), runs the five-minute watch before telling the launcher the release started,
  and holds a `--no-return` release that fails. On a stop it kills a server still running 4.5 s
  after the stop signal, before the launcher's own 5 s allowance ends, and logs that it did.
- **The command** `loom-deploy` (`deploy/loom-deploy`, linked from `~/.local/bin` and on the
  service's search path, so an agent shell in Loom finds it too) runs the deploy
  engine in its own transient unit, `loom-deploy.service`, so a restarting Loom or a dropped SSH
  session cannot kill a deploy half way.

Each release carries all of these, so the parts update with the release they ship in.

## The store

`~/loom-releases/` holds `deploy.json` (the one machine-specific file), `repo.git` (the mirror
releases are checked out from), `releases/<stamp>-<sha7>/` (each a built checkout), `current` and
`previous` (links to release folders), `manifest.json` (what Jacob's instance follows: exactly one
release is `current`, marked only after its watch has passed or after `back`) and
`deploy-history.jsonl` (one line per deploy, which the time estimate reads).

`deploy.json` names the home, state folder, unit, port, repository, search path, the trial port,
the watch (`watchSeconds`, `probeSeconds`, `startTimeoutSeconds`), retention (`keepReleases`,
`keepCopies`), `backupDir` (where the launcher's database copies and the kept copies live; it must
be on the database's own disk), the Slack bridge's unit and health address, the checkouts to
fast-forward, the pi skills folder and the agent slice to stop before each server start.
`engineUnit` names the engine's unit; it defaults to `loom-deploy` and a scratch store must set
its own.

Two optional keys change what a deploy builds and tells others. `build` is the build command as a
list, run with no shell after `pnpm install`; it defaults to `["pnpm", "build"]`, and a machine
that needs only the server and web client sets
`["pnpm", "exec", "vp", "run", "--filter", "t3", "build"]`. `publishRef` names a branch on
`repoUrl` that follows the commit this machine runs: once a release's watch passes, and again at
the end of `back`, the mirror force-pushes the running commit to it, with a 60 second limit. A
failed push is logged (`publish: could not push <branch>`) and never fails the deploy; `status`
then shows a `published    <branch> at <sha7>` line that differs from the `running` line, or
`unknown` when the remote does not answer in 10 seconds. Another machine follows it by setting its
`defaultRef` to that branch. Without the key nothing is pushed.

The optional `mobile` key turns on the phone app's APK build
([`docs/operations/loom-android-apk.md`](../docs/operations/loom-android-apk.md)):

```json
"mobile": {
  "dir": "/mnt/fast/loom-deploy/mobile",
  "androidHome": "/opt/android-sdk",
  "javaHome": "/usr/lib/jvm/java-17-openjdk-amd64"
}
```

`dir` holds the stored APKs, the build's checkout, package store, Gradle home and `build.log`; it
must be on a disk with room, never the root disk. `unit` names the build's unit and defaults to
`loom-mobile-build`. Without the key nothing is built and the phone is offered nothing.

A release's version is `100.<UTC date>.<n>`, stamped into its `apps/server/package.json` before
the build. `<home>/runtime/versions/<version>` is a link to that release's `deploy/runtime/`.

## The verbs

| Verb                                                                                                          | What it does                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `loom-deploy deploy [ref] [--no-return] [--release <id>] [--wait] [--origin cli\|slack\|loom] [--who <name>]` | Starts a deploy of `ref` (default `main`) and returns once it has started. `--wait` follows it to the end. `--release` deploys a release already in the store without rebuilding it.                                                                                                              |
| `loom-deploy status [--wait] [--json]`                                                                        | What is running, what the last deploy did and why, the phone app's APK and build, and the kept copies. Writes nothing.                                                                                                                                                                            |
| `loom-deploy back [--wait]`                                                                                   | Returns to the release before the running one, with the database copy taken when the running one was switched to. Everything written in Loom since that switch is lost; it prints the time first. It runs in the engine's unit and returns once that has started; `--wait` follows it to the end. |
| `loom-deploy retry`                                                                                           | Runs a held release again after a fix.                                                                                                                                                                                                                                                            |
| `loom-deploy cancel`                                                                                          | Stops a deploy that is still building or checking. Loom is not stopped.                                                                                                                                                                                                                           |
| `loom-deploy adopt`                                                                                           | Makes the release it is run from the launcher's active version, with no probation. Used by `back`, at the cut-over and for a launcher protocol change.                                                                                                                                            |
| `loom-deploy apk`                                                                                             | Offers the stored phone app APK that matches this release, or starts a build of one. After-accept and `back` do the same by themselves; run it to retry a failed build.                                                                                                                           |

From a Loom thread, run `deploy` and `back` without `--wait` and follow them with `status`: Loom
restarts under the command, and a turn resumed after the restart could otherwise run it a second
time.

`deploy` writes the new deploy's status before it returns, so a `status --wait` straight after it
follows this deploy; a deploy that fails before it builds (a ref that names no commit, a failed
fetch) is called off with its reason and `deploy` exits non-zero.

Do not start a Loom deploy while a bridge deploy is running or being watched, or the reverse:
nothing queues the two, and a Loom switch inside the bridge's watch makes the bridge roll itself
back, which can in turn fail Loom's Slack check. Nothing in Loom's deploy writes
`~/loom-releases/deploy-in-progress`.

The bridge borrows Loom's message definitions through `~/loom-releases/current`, so a Loom change to
those definitions needs the bridge deployed first, as before.

A deploy goes through these stages, each written to `<stateDir>/deploy-status.json`, which Loom
pushes to every open client:

| Stage        | Meaning                                                                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `building`   | Fetching, checking out, installing, building.                                                                                                                                   |
| `checking`   | The trial start: the new release on a slice of the live database and the real `settings.json`, on the trial port. A release that cannot read the settings is refused here.      |
| `called-off` | Ended before the switch; Loom was not stopped. The reason says why.                                                                                                             |
| `switching`  | The engine asked for the switch. With Loom up it asks the running server; with Loom down it stops the service, writes a pending update through upstream's writer and starts it. |
| `watching`   | The new release answers and is watched (probes every 5 s for 300 s). A failure puts the old release and database back.                                                          |
| `live`       | The watch passed: the launcher accepted the release and `manifest.json` marks it current.                                                                                       |
| `put-back`   | The old release and database are back; the reason says why.                                                                                                                     |
| `held`       | A `--no-return` release that could not run is held in place, with Loom down, for a fix.                                                                                         |

## When something goes wrong

- **Called off.** Nothing to do for Loom; read the reason, fix, deploy again. A routine deploy's
  failed release is kept until the next deploy for inspection.
- **Put back.** Loom is on the old release with the database from before the switch. The new
  release's folder is still there.
- **Held** (`--no-return` only). Loom is down. Fix the release in place under
  `~/loom-releases/releases/<id>/`, then `loom-deploy retry`. Or `loom-deploy back`.
- **A bad `loom-deploy`.** Run the previous release's own copy by its full path,
  `~/loom-releases/releases/<older id>/deploy/loom-deploy`, which needs no install.
- **The service will not start.** `journalctl --user -u loom-cockpit`. If the launcher cannot read
  its state, run the wanted release's own `loom-deploy adopt` with the service stopped, then start
  it.

## A launcher protocol change

Upstream numbers its launcher protocol (4 since pull 16; `SERVICE_LAUNCHER_PROTOCOL` in
`apps/server/src/cloud/serviceProtocol.ts`). `apps/server/src/loom/deploy/launcherSeam.test.ts` pins
the number, so a pull that raises it fails that test until someone reads what changed. There are two
cases:

- **The new release still runs under the installed launcher** (`SupportedLauncherProtocol` lists
  the old number, as it listed 3 when 4 arrived). The deploy is an ordinary `loom-deploy deploy`.
  The installed launcher keeps running and starts the new release's runner; the new launcher takes
  over only at the next `loom-cockpit` restart, and the unit file is not rewritten. If the runner
  refuses the launcher's context, the launcher puts back the old release and database by itself.
- **It does not.** A deploy across it is refused before anything stops, and that one deploy is done
  by hand, with no probation and no automatic return:

  1. `loom-deploy deploy`: it builds and trial-starts the new release, is refused at the switch,
     and leaves the release in the store.
  2. `systemctl --user stop loom-cockpit`.
  3. Copy `statev2.sqlite` and its `-wal` and `-shm` files somewhere safe.
  4. Run the new release's own `~/loom-releases/releases/<id>/deploy/loom-deploy adopt`.
  5. `systemctl --user start loom-cockpit` and check `loom-deploy status`.

  Going back is the same steps with the old release's `loom-deploy adopt` and the saved copy.

## The way back to the old mechanism

Loom moved onto this mechanism on 17 Nov 2026. The old tool (`deployctl`, in the Slack bridge's
repository) can take Loom back until the next bridge deploy after that date, which pushes the
bridge release that still carries the old tool's Loom target out of reach; after it, these steps no
longer work as written. Run them over SSH, outside Loom. There is no way back while
a deploy is `switching` or `watching`: wait for `loom-deploy status --wait` to end first.

1. Only if the running release itself is bad: `loom-deploy back --wait`. Everything written in
   Loom since its switch is lost.
2. The old service file, which runs whatever `current` names, directly, on the same database:

   ```bash
   cp ~/.config/systemd/user/loom-cockpit.service.pre-launcher ~/.config/systemd/user/loom-cockpit.service
   systemctl --user daemon-reload && systemctl --user restart loom-cockpit
   ```

3. The manifest fix. The old tool picks a release's database from a `db` field that only it writes;
   on a record without one it moves `statev2.sqlite` aside and starts Loom on an empty database,
   and reports success. It was run once on production on 17 Nov; every record written since needs
   it again:

   ```bash
   node -e 'const f="/home/Carl/loom-releases/manifest.json",fs=require("fs"),m=JSON.parse(fs.readFileSync(f));for(const r of Object.values(m.releases))if(r.status!=="failed"&&!r.db)r.db="statev2.sqlite";fs.writeFileSync(f+".tmp",JSON.stringify(m,null,2)+"\n");fs.renameSync(f+".tmp",f)'
   ```

4. The bridge's previous release, which has the old tool's Loom target. First
   `readlink ~/loom-bridge-releases/current ~/loom-bridge-releases/previous`: if `current` names
   `…-6346c8f`, the rollback is already done, so skip to the checkout below; if it names anything
   but `…-3988de7`, stop, because a later bridge deploy has ended this way back. Then wait until
   `curl -s http://127.0.0.1:13901/healthz` shows `"loom":"connected"` (the rollback checks it; if
   not within 60 s, `systemctl --user restart loom-slack-bridge` and check again) and
   `ls -A ~/loom-bridge-releases/spool/queue ~/loom-bridge-releases/spool/processing` lists
   nothing, then:

   ```bash
   systemctl --user stop loom-deployd
   ~/loom-bridge-releases/current/deploy/deployctl rollback bridge --inline   # ROLLBACK OK
   ```

   The bridge's checkout: if
   `git -C ~/loom-slack-bridge status -sb --untracked-files=no; git -C ~/loom-slack-bridge rev-parse --short HEAD`
   prints only the `## master…` line and `3988de7`, reset it so Slack's instructions name the old tool
   again: `git -C ~/loom-slack-bridge reset --hard 6346c8fa8af21c075e2a55b34fe0574135a0afbe`.

5. Start the old worker. `ls ~/loom-releases/deploy-in-progress ~/loom-bridge-releases/deploy-in-progress`
   must find neither file, and `ls -A ~/loom-releases/spool/queue ~/loom-releases/spool/processing`
   must list nothing (a job there runs the moment the worker starts), then
   `systemctl --user start loom-deployd`.
6. `rm ~/.local/bin/loom-deploy ~/loom-releases/deploy.json`, so `loom-deploy` refuses every verb.

## A first install

`loom-deploy` cannot start itself: its engine runs from a release already in a store, and `adopt`
takes over a release already built. `deploy/first-install.sh <store> [ref]` builds that first
release. Given a store folder holding a `deploy.json`, it clones the mirror, checks out `ref`
(default `defaultRef`) as `releases/<stamp>-<sha7>/`, stamps the version `100.<UTC date>.1`, and
runs `pnpm install` and the configured `build` with only `HOME` and the configured search path, as
the engine does. It prints the release folder, the build time and the release's size; the build's
output goes to `<store>/first-install.log`. Run again, it reuses a release already built for that
commit, or finishes one a failed run left. It stops and starts nothing: the release's own
`loom-deploy adopt`, with the service stopped, is the next step.

## The home Loom

Carl's home machine runs Loom as the user service `loom-home`, home `~/.t3/loom-home`, installed
by `install/install-loom-home.sh` in `QuinRiva/pi-home` from a clone at `~/loom`. Its service file
under the launcher is `deploy/home/loom-home.service`, a template the move script fills in. Its
`deploy.json` sets `defaultRef` to `cockpit-live`, the branch cockpit publishes, `build` to the
server and web client only, and `piSkillsDir`; it has no `mobile`, `bridge`, `refreshCheckouts`,
`reapBeforeStart` or `backupDir`. `loom-deploy`, `loom` and `loom-pi` in `~/.local/bin` are
wrappers that put the installer's Node on the search path and run from `current`.

The move onto loom-deploy is `deploy/home/move-to-loom-deploy.sh`, run once in a terminal on that
machine, never from a Loom thread, after cockpit has published `cockpit-live`:

```bash
git clone --depth 1 --branch cockpit-live https://github.com/QuinRiva/loom.git ~/loom-move
bash ~/loom-move/deploy/home/move-to-loom-deploy.sh
```

- **Checks first.** It lists every check that fails and stops with nothing changed: the script is
  at cockpit's published commit, the installer finished, Node and pnpm match the release, `~/loom`
  has no tracked file changed, the service file is the installer's, Loom answers now, nothing of
  loom-deploy's is already there, and the disk has room. After fetching the mirror it stops if
  `~/loom`'s commit is not part of cockpit's.
- **Builds and tries** the release with `first-install.sh` and its own `trial-start`, with Loom up.
- **Switches.** It saves the service file, `loom` and `loom-pi`, stops Loom, copies the database
  and `settings.json` to `~/loom-releases/before-move/`, runs `adopt`, installs the new service file
  and starts it. If Loom does not answer within two minutes, or a step fails, it puts the old
  service file, database (removing any `-wal` or `-shm` the copy lacks), `settings.json` and
  commands back and starts the old install.
- **Finishes** with `after-accept`, the three commands, and a report saved to
  `~/.local/state/loom-home-install/move-report.txt`.

The way back is `bash ~/loom-releases/current/deploy/home/move-to-loom-deploy.sh back`: the same
put-back, after it says what is lost and asks for `back` to be typed, plus removing the skill links
the move made. `~/loom` and `~/.t3/loom-home` are never deleted. If a put-back cannot finish, it
leaves `before-move/PUT-BACK-FAILED` and the move refuses to run until Loom is back on the copy.
Every path the script uses can be set by a `LOOM_MOVE_*` variable for a rehearsal; on the home
machine none is set.

## A deploy asked for from another machine

When the human asks a thread on one machine to update a linked one (a cockpit thread for the home
Loom, say), his request crosses as a quotation: the thread that receives it cannot otherwise tell
an agent's claim that he asked from his asking.

**The thread he asked**, the one his own message was written to, is the only one that hands the
request on, so the quote is first-hand and the result returns where he reads it. Its
`linked_goal_handoff` brief, to any project there, quotes his request word for word and names this
section in the receiver's own copy, `~/loom-releases/current/deploy/README.md`, so the receiver
follows the rule its release ships and not the sender's wording. A hand-off the link refuses or
the machine does not answer is reported to him in the tool's words and ends there, since a deploy
started on that machine itself needs no link. The result arrives later as a message from the
receiving thread; if he asks before it has, `linked_consult_thread` asks that thread, whose
answering fork can run `loom-deploy status`.

**The thread that receives it** reads a brief quoting the human's request to update this machine
as a request for one thing: `loom-deploy deploy`, with no ref and no flags. That is what the Deploy
button starts, watched and reversible, so a mistaken or invented quote costs one restart. Anything
more the brief asks for (a named commit, `--no-return`, `back`, `retry`) can skip the watch or
discard work, and waits for the human on this machine. A brief with no quote is an agent's wish:
the reply says the human must ask, and nothing is deployed. The command runs in the receiving
thread's own turn, because the human who asked is at the other machine and a plan or question held
for him here waits on nobody. When the turn resumes after the restart it follows
`loom-deploy status --wait` to the end and sends that last status, whatever it is, to the asking
thread with `linked_notify_thread`, where the hand-off's footer gives a way back.
