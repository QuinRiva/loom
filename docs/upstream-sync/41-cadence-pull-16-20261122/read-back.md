## Read-back: the six checks left unread after the deploy

Six checks after pull 16's deploy (23 Nov 2026) could not be read on the night, because the event each one checks had not happened yet. They went on issue #613 (from `follow-ups.md` rows 2, 7, 9, 54 and 56 and `deploy.md` items 7 and 11). This file records what each showed once read, so the outcome sits with the pull's record and not only in the issue's comments. Readings were taken read-only from the live install: the database, the journal, the trace files, `~/loom-releases/deploy-history.jsonl` and the service manager.

Last read 7 Dec 2026, about 15:40 UTC, on release `20261207-134953-714a00d` (pull 18).

| # | Check | Outcome | Evidence |
| --- | --- | --- | --- |
| 1 | `pr-limits.yml` scheduled runs (row 9) | **Pass** | Daily scheduled runs from 24 Nov all succeed, each logging `DRY_RUN: true` and "Dry run. 0 PRs read: nothing to do." (latest read: run 46469757872, 30 Nov). Its `pull_request_target` runs were dry too until 3 Dec; since then every one has ended in `startup_failure` (29 runs to 7 Dec), so on PRs it does not run at all. No labels, comments or closes. Read at pull 17's read-back |
| 2 | The next one-time scheduled task (`deploy.md` item 7) | **Pass, on time** | The task due 24 Nov 23:00 UTC created its run at 23:00:02 UTC and its row left `scheduled_tasks`. The 4-minute delay on 23 Nov did not recur, so it reads as a one-off of that restart. Read at pull 17's read-back |
| 3 | Root settlement on live data (row 54) | **Pass, both cases** | 37 roots without a PR auto-settled between 23 Nov and 1 Dec (command ids `server:auto-settle:…`), 17 of them at the next sweep. The root that opened #633 stayed unsettled for 12.5 h with the PR open and auto-settled 15 s after #633 merged. Read at pull 17's read-back |
| 4 | APK download token kept out of logs (row 7) | **Open: no real download yet** | See below |
| 5 | The new service launcher's first real start (row 2) | **Pass** | The host rebooted on 1 Dec (up since 05:00:34 UTC). The service's main process started at 05:04:21 UTC from release `20261125-035828-ef40088`'s `bin.mjs __service-launcher` on Node 26.13.1, with `"protocol": 4` in `service-state.json`, and carried the pull 17 and pull 18 deploys to `committed`. Read at pull 17's read-back |
| 6 | A message steered into a running turn around a restart (row 56, `deploy.md` item 11) | **Open: no such message yet** | See below |

### Item 4: the download token

The event has not happened for the current APK. `loom-714a00d.apk` (pull 18, built 7 Dec 14:12:34 UTC) has an access time 21 s before its modification time, on a `relatime` mount, so nothing has read the file since it was written: no phone has downloaded it. The previous APK, `loom-974b059.apk` (3 Dec), was last read on 6 Dec at 22:50:08 UTC. That may have been a phone download (Carl was active 4.5 minutes later, and no agent or terminal session on the host names the file), but no surviving log records it: the trace from then rotated out within the hour (#612). The server's trace files held about 19 minutes at the time of reading (15:17 to 15:36 UTC), with no `/loom/mobile/apk/` request in them.

What is known without a real download: the route (`apps/server/src/loom/http/loomAgentRoutes.ts`, the `GET /loom/mobile/apk/:token/:name` route with `redactedParams: ["token"]`) has its path redacted by the router when the route matches, before the handler checks the token (Effect's `HttpRouter`, `.repos/effect/packages/effect/src/http/HttpRouter.ts`, the `redactedPath` block on match). A real token and a made-up one take the same path to the span, and the made-up token sent to the live server on 23 Nov was recorded as `/loom/mobile/apk/REDACTED/…`. What stays unread is one real download's line, and whether the token shows up anywhere other than the request span.

To read it: an APK file's access time moving past its modification time says the first download has happened. Read the trace (`~/.t3/cockpit/userdata/logs/server.trace.ndjson*`) within about 15 minutes of that, since the files hold 15 to 25 minutes under load.

### Item 6: a message steered during a switch

No switch since pull 16 has had a message sent into a running turn. Switches read: 24 Nov, 25 Nov, the 1 Dec reboot, 1 Dec (pull 17), 3 Dec 08:46 and 08:55 UTC, 7 Dec (pull 18). In every window each user-role message started its own run and nothing was queued behind a running turn; the turns the switches cut each got exactly one "Continue where you left off" continuation (none on 3 Dec at 08:46, one on 3 Dec at 08:55, four on 7 Dec), and no run is left queued. No switch or restart has happened since the pull 18 switch at 13:53:31 UTC on 7 Dec (`loom-cockpit` main process unchanged since 1 Dec).

It needs someone to send or steer a thread while a deploy switches. The pass: answered once, nothing left queued (no "1 queued · … · Send now" row), and ideally its bubble in the cut turn not labelled "cancelled".
