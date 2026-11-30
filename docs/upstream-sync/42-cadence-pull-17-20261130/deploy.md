## For deploy

Written in S0 from the SQL, the trees and read-only readings of the live
database and host on 30 Nov 2026; S3 and S4 amend the timings and findings.
The mechanism is `loom-deploy` (`deploy/README.md`), a human-initiated act
after the merge. Nothing here is run by a session of this pull.

In the order Carl would act:

1. **Before the deploy: restart the cockpit once, watched** (Carl ruled
   to do it himself, DL-2724). The
   service launcher running today is still the process started on 17 Nov
   from release `b0e4fd7` (pre-pull-16, protocol 3, on the old Node binary;
   its release folder has since been pruned from the store). Pull 16's
   protocol-4 launcher, which this pull extends with five upstream fixes
   (it rebuilds a missing `service-state.json`, answers "committed" before
   dropping the database copy, restores systemd-oomd's watch after a
   reload), has never started; it will first start at the next restart of
   `loom-cockpit`, unattended unless Carl does it. Doing it now, on today's
   release and before the pull's code, separates the two if anything
   misbehaves. Over SSH, outside Loom: `systemctl --user restart
   loom-cockpit`, then check the launcher process, not `loom-deploy
   status` (see item 9): `P=$(systemctl --user show -p MainPID --value
   loom-cockpit); ps -o lstart= -p $P; tr '\0' ' ' </proc/$P/cmdline` names
   `releases/20261125-035828-ef40088/…` with a start time of the restart,
   and `cat ~/.t3/cockpit/runtime/service-state.json` reads `"protocol": 4`.
   Expect about 30 s of "reconnecting". If skipped, the deploy below still
   works: it goes through the old launcher, as the 23, 24 and 25 Nov deploys
   did.
2. **`main`'s five newer Loom PRs ride with this pull's deploy.** The
   cockpit runs `20261125-035828-ef40088` (#627). The branch carries #628
   (documents only) and #629 (Loom's bundled pi 1.5.1 → 1.6.1: GPT-6.2 Sol
   and Astra, Codex prompt-cache fixes), which Carl ruled ride along
   (DL-2725), and, since the catch-up merge (DL-2740), #631 (a usage-limited
   pi thread waits for its quota reset; a pooled model reads available only
   on an account that can serve it) and #632 (a working thread is no longer
   flagged as stuck, and a stale flag clears itself), which Carl also
   ruled ride along (DL-2729). #633 (MCP app panels in Pi threads: a
   Pi thread's MCP App shows its panel, and a stopped Pi thread's agent
   restarts quietly when a panel needs it) landed on `main` after that
   answer and rides with the ship too, through the second catch-up merge
   (DL-2742). None has a migration. So `loom-deploy back` from the pull's
   release also removes #631, #632 and #633 and returns to
   pi 1.5.1 as well as to pre-pull code, and a pi-shaped regression after
   the deploy may be the bump's rather than upstream's (since pi 1.6.0,
   extension events reach Loom's pi adapter during a session switch). The
   rollback itself is safe: the global pi on this host is already 1.6.1 and
   shares `~/.pi`, so its settings migration has already run under the
   current 1.5.1, and Loom's settings name `gpt-6.1-sol`, which both know.
3. **Node is unchanged** (26.13.1, root `package.json` `engines.node` at
   both ends; the host runs v26.13.1). Nothing to install by hand.
4. **The build.** `vp i` brings Effect 4.1.6 (now carrying upstream's own
   `effect` patch), Vite+ 1.8.0 and the rest from the lockfile. **The phone
   app is rebuilt in full**: Expo 58.0.26, `expo-modules-core` 58.1.0,
   Reanimated 4.8.0, new `react-native-screens` and
   `react-native-enriched-markdown` tarballs and a changed Android config
   plugin change the native fingerprint, so the APK step runs a clean
   prebuild and a full Gradle build; React Native stays 0.88.1, which built
   on this host in pull 16. Watch `build.log` and the post-build checks. The
   old APK keeps working against the new server.
5. **The switch: an ordinary `loom-deploy deploy`.** The launcher protocol
   stays 4 (`SupportedLauncherProtocol` is still 3 or 4), so the hand
   procedure in `deploy/README.md` ("A launcher protocol change") is not
   needed. Upstream changed `serviceLauncher.ts` and `pinnedRuntime.ts`, so
   S3 ran `apps/server/src/loom/deploy/launcherSeam.test.ts`: 12/12 pass at
   protocol 4, from a fresh install with the agent shell's launcher context
   unset (DL-2694).
   If the new runner refuses the context, the launcher puts back the old
   release and the old database by itself.
6. **First boot runs upstream migrations 109 to 120** (the live database is
   at 108 / 1072) and no Loom migration. All twelve are new tables, column
   adds, or indexes and updates over small or empty tables (the largest
   scan is 12,740 run-attempt rows), so they take under a second. Expect
   **about 30 s of "reconnecting"** in all, as on 25 Nov (29 s: the stop
   and the launcher's 5.5 GB database copy, then 5 s to listen), against
   the deploy's 240 s limit; pull 16's switch, with 28 migrations, took
   38 s. Nothing a Loom migration created is touched. **S3 measured
   (DL-2694):** on a 2.2 GB `migrate-dev-db` slice of the cockpit (2,494
   threads) the twelve ran in 0.10 to 0.17 s in all (111, the run-attempt
   index, the longest at 0.07 s), with the twelve `Upgrading database (n of
   12)` lines; the built server answered HTTP 8.1 s after spawn on a home
   the release had already used, as the cockpit's is. S4 runs no deploy, so the
   post-deploy session reads the seconds from the hand-off to `Listening on`
   in `journalctl --user -u loom-cockpit`, and the `progress: n of 12` lines.
7. **One minute after the boot, the server purges the 97 deleted threads.**
   Upstream now removes a deleted thread's conversation (turn items,
   messages, nodes, runs, events past its tombstone; the row stays, titled
   "Deleted thread"), and the first compaction runs a minute after this
   boot because its stamp file is new (`userdata/compacted-at-v2`). On the
   cockpit that is about 4,100 rows, deleted in the background in batches of
   50. The log line is "Compacted orchestration history" with
   `purgedRowCount`. From now on, Delete removes a thread's history at once,
   and because Loom deletes a root's live children with it, deleting a root
   removes its whole workstream's conversations (child reports on disk and
   Loom's own tables stay). **Carl ruled (DL-2720): take it as shipped,
   with no copy of the 97 beforehand** ("Nah, I deleted them, I thought
   they were already deleted"). Nothing to do before the deploy; the
   post-deploy session confirms the log line.
8. **At first boot Carl is asked nothing.** Browsers, the phone app and the
   Slack bridge stay signed in. The bridge restarts by itself after the
   switch on the new release's contracts and Effect 4.1.6 (it links both
   from `~/loom-releases/current`); all 21 names it imports from contracts
   and all 6 RPCs it calls are unchanged.
9. **How to confirm what is running** (corrected from pull 16, issue #607):
   - **The Slack bridge came back**: there is no Slack message for a deploy
     (the bridge has had no deploy code since mid-November). The proof is
     `curl -s http://127.0.0.1:13901/healthz` showing `"slack":"connected"`
     and `"loom":"connected"`, its journal (`journalctl --user -u
     loom-slack-bridge` shows the stop, the restart and "bridge daemon
     running"), and `loom-deploy status --json`'s `bridge` field.
   - **Which launcher is running**: not `loom-deploy status --json`'s
     `launcher.protocol`, which reports the protocol of the code reading the
     state file (4), whatever the file or the running process holds. Read
     the service's main process instead: its start time (`ps -o lstart=
     -p $P`) and the release path in its arguments (`/proc/$P/cmdline`), and
     the `"protocol"` in `~/.t3/cockpit/runtime/service-state.json`. After
     a deploy without item 1's restart, the launcher is still the 17 Nov
     `b0e4fd7` process; the new one starts at the next restart.
   - **The server's headless browser** (`html_preview`, `preview_*`): the
     server runs its own pinned Chrome for Testing headless shell, which
     this pull moves from 158.0.8127.36 to **158.0.8127.88**
     (`apps/server/src/preview/PreviewBrowser.ts` `VERSION`). It downloads
     it on first use, about 132 MB from `storage.googleapis.com`, into
     `~/.t3/cockpit/tools/chrome-headless-shell/linux64/`, so the first call
     after the deploy is slower. Playwright only drives it, and `playwright
     install chromium` does not affect it. If it fails, the cause is that
     download: network access to the Chrome for Testing bucket, or disk
     space under `~/.t3/cockpit/tools` (on `/`). One `html_preview` call
     from a thread on the new release is the check.
10. **What starts happening without anyone asking:** the deleted-thread
    purge (item 7); finished Loom children settling on their own rather
    than with their root (upstream #43558, §6.1 and the §8.1 row on it):
    under the recommended ruling the first sweep settles the finished
    children that have handed back (at most 251 candidates on 30 Nov, fewer
    once the guard holds those without an outcome), and every later child
    settles within a minute of its hand-back; upstream's workflow engine
    stays off (no definition files in the T3 home), so its new tables stay
    empty.
11. **After:** Carl installs the rebuilt APK from the in-app notice.
12. **Rollback.** Both the launcher's automatic put-back and `loom-deploy
    back` restore the pre-switch database copy, so old code never meets the
    new schema through the deploy tools; the cost is Loom writes since the
    switch, and the deleted threads' history comes back with the copy (the
    purge runs again within six hours of the next forward deploy, since its
    new stamp file survives the return). `back` lands on `ef40088` with pi 1.5.1 if #629 rode along
    (item 2). Old code started by hand on the migrated database logs that
    109 to 120 are unknown to it and ignores their tables and columns: S3
    booted `ef40088`'s server on the migrated slice and it answered HTTP in
    5.6 s, with that one warning and one "ignoring invalid keybinding
    entry" warning for each of the `terminal.previous` and `terminal.next`
    bindings the new build adds to `keybindings.json`, which `back` does not
    restore (DL-2694).
13. **Steers across the switch** (pull 16 S4, issue #613 item 6). The switch
    is a restart. After the deploy, read one thread that was steered during
    the switch: answered once, no "1 queued · … · Send now" row for a steer
    the resumed turn already answered.
    S4 ran it on a dev restart: a steer sent during `sleep 40` was answered
    once by the resumed turn, with nothing held.
14. **What S4 found for the deploy to watch** (`s4-record.md`):
    - **Usage asks once.** The Usage page shows "Show agent usage?" for Pi
      until Carl clicks Allow (DL-2723); the answer is stored in Pi's
      `providerInstances` entry in `settings.json` (`usageAccess`) and the
      question does not come back. The hub's five accounts list under Limits.
    - **Terminal keys off macOS.** On a Linux or Windows browser, Ctrl+Alt+[
      and ] in a focused terminal switch thread tabs, not terminals, because
      the cockpit's `keybindings.json` predates the merge (follow-up row 7).
      The first boot adds the `terminal.previous` and `terminal.next` lines to
      that file (item 12 notes `back` keeps them).
    - **"Open in → Zed (remote)"** needs `LOOM_ZED_SSH_HOST` in the service's
      environment, as today; the merged build lists it when set.
    - **Two S4 fixes ride along** (`2dd2925076`): a file from another
      worktree keeps its scroll position across a thread switch, and wide
      tables in a Markdown file over 1 MB bleed as in smaller ones.

### On the host (headline bullets)

- **On the host:** Node unchanged (26.13.1); 12 upstream migrations on first
  boot, under a second, so about 30 s of "reconnecting" as in an ordinary
  deploy; the 97 deleted threads lose their history a minute after boot; the
  server downloads Chrome 158.0.8127.88 for its headless browser on first
  use; the phone app rebuilds in full; the Slack bridge restarts on Effect
  4.1.6 by itself; the launcher stays protocol 4, and the protocol-4
  launcher has still never started (restart the cockpit once, watched,
  before or after the deploy).
- **Rides along (Carl ruled, DL-2725 and DL-2729):** #629, Loom's bundled pi 1.6.1, so
  `back` also returns to pi 1.5.1; and #631 and #632 (usage-limit waits,
  the stuck-thread flag), which `back` also removes.

### Risks S3 must clear or check on disk first

| Risk | Check | Clear when |
| --- | --- | --- |
| `Migrations.ts` drifts from upstream during resolution | `git show $U:apps/server/src/persistence/Migrations.ts \| cmp - apps/server/src/persistence/Migrations.ts` on the merge commit | Prints nothing |
| A launcher change breaks Loom's runner or adopt | `vp test run apps/server/src/loom/deploy/launcherSeam.test.ts` | All pass at protocol 4 |
| A Loom migration is wrongly added or renumbered | `LoomMigrations.ts` head is still `1072` | Unchanged |
| The bridge cannot decode the new contracts | The 21 contract names and 6 `WS_METHODS` keys exist in the merged `packages/contracts` (grep, as in Appendix A) | All present |
| Disk for the build and the switch copy | `df -h / /mnt/fast` | `/` has room for a 5.3 G release (111 G free on 30 Nov); `/mnt/fast` for a 5.5 G copy (85 G free) |
| The new settlement arm settles Loom children at the first sweep | §6.1; count with the read-only query in Appendix A | Carl's ruling recorded (or the recommendation applied) and S2a's guard test passes |

**S3 cleared all six on 1 Dec (DL-2694, `s3-record.md`):** `Migrations.ts`
is byte-identical to `46f558a487`'s; `launcherSeam.test.ts` 12/12 at
protocol 4; `LoomMigrations.ts` head 1072, and the migrated slice's
`loom_sql_migrations` still 72 rows to 1072; all 21 contract names and the 6
`WS_METHODS` keys the bridge uses are in the merged `packages/contracts`;
`/` had 82 to 102 GB free (other threads move it) and `/mnt/fast` 83 to
85 GB through the run;
S2a's settlement guard test (`prToolkit.test.ts`) passes in the full server
run.
