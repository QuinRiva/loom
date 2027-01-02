## 9 (continued). Verification: S4's one live pass, and what cannot be reached from sloth

Pull 20 ran four live passes and a screenshot pass; none changed any code
(§2.3). This pull runs **one pass**, after S3's suites and the eval, on S3's
tree, and spends it where reading cannot reach: this week's moved behaviours
and narrowed reads, each of which has a scripted proof already but has never
been seen working.

### Before the journeys

- **One dev server, through the wrapper, under `bg_start`:**
  `$R/tools/heavy.sh s4-dev 6G vp run dev --memory-limit-gb 5`. It holds the
  pull's heavy lock until it is stopped, so nothing else heavy runs during
  S4 (journey 32's one short command is the named exception, §13). Read the ports and the pairing URL from its output (`[dev-runner]`,
  `pairingUrl:`). Its home is the port-scoped directory under
  `.t3/dev-instances/`, seeded from a read-only slice of sloth's real data on
  first start. Stop it by stopping the background job.
- **The browser is Loom's own preview tooling** (`tool_search` "browser
  preview"). It runs inside Loom's service, outside the wrapper's cap: one
  tab, closed at the end.
- **`Replay (dev)`** gives free turns; use a real provider only where a
  journey names pi, and then pi's cheapest model.
- **A journey that fails** goes to the integration track that owns the file,
  as a fix with the test beside it and that package's check; the journey is
  rerun once. The dev server holds the heavy lock, so **stop it before any
  check or test a fix needs** and start it again after: collect the failures
  of a group, stop, fix and check, restart, rerun. A journey that cannot be run is named in `s4-record.md` with
  why and who can run it.
- Do not press the composer's microphone (a 731 MB model download).

### The list, in this order

**A. The base (ten minutes; stop here and report if any fails).**

1. The dev server starts and the web app loads, paired. The server log shows no failed layer or migration.
2. One `Replay (dev)` turn streams to the end in a new thread.
3. Settings opens; the command palette opens (Appendix D: a missing import would throw in both).
4. A root thread spawns a child with `workstream_spawn`; the child runs a turn and submits; the parent is told. The Workstream panel shows both.
5. The sidebar shows the child under its root with Loom's flags.

**B. Writes and reads upstream narrowed under Loom's lines (B.3).**

6. After journey 4, open the child's timeline: its outcome is listed, and `select count(*) from loom_thread_history` in the dev database has grown (Loom's tables written inside the commit, DL-4593).
7. Let a root finish with no open pull request, leave it unread, then open it: it moves to Settled within seconds (DL-4594).
8. Two children share one worktree. A runs; B edits a file; A runs again: A's second run does not list B's file (DL-4592).
9. Send a message to a child while its worktree is being prepared: it arrives once, under "[From the human]" (DL-4591).
10. Steer a running thread, then restart the dev server: the steer arrives once, and the composer shows no "1 queued" (DL-4602).
11. In a child thread, `watch_pull_request` on its own pull request succeeds (DL-4511). Use any open PR of the repository; unwatch afterwards.

**C. Pi (real provider, cheapest model).**

12. A new pi thread's process runs from Loom's bundled copy (`node_modules` under the worktree), and Settings → Providers lists pi alone with no update or uninstall button.
13. In a child whose next turn carries handed-off history, send a message starting with a `$skill`: that skill loads, and one named only in the history does not (DL-4630).
14. In a turn with a long tool call, the live spend equals the sum of the finished messages and does not drop when the next message starts (DL-4631).
15. The hidden-tool count is 79 and includes `message_user`, `user_status_update`, `t3_captain_thread` and `t3_thread_delegation_claims` (§4.7 has the command; 75 before the merge).

**D. Chat and composer (B.6).**

16. Type `!` and part of a thread's title with a space in it: the Threads menu opens, stays open over the space, and Enter inserts the thread. Then type `hello! there`: no menu, and Escape and the arrows work (DL-4650).
17. In a reply, click a `.ts` path (a pop-up opens), a plan `.mdx` (the side panel opens; add a comment), and an `.mdx` another thread wrote (the view moves to that thread) (DL-4515).
18. Open a plain `.md` file that mentions `#727` and names a file in running text: both are links, and Find still highlights (DL-4652).
19. A reply that names a bare file name the thread has touched shows it as a chip that opens the file (DL-4653). A thread link in a reply renders and opens (the undeclared `configuredHostedAppUrl`).
20. From the Workstream panel, "show where this happened" on a dispatch inside an old, folded turn: the turn opens and the row flashes.
21. Force a resync failure if the harness allows (stop the server briefly with a thread open): the thread shows a line of text, not a crash (DL-4655; last pull's one silent crash was here).

**E. Panels (B.7).**

22. Open a file the thread changed, click in the new side of the comparison, type a word, wait a second: the file on disk has it. Then type while an agent's command changes the same file: the "changed on disk" bar appears and the agent's text survives (DL-4681).
23. Click a code file in the chat, scroll, press "Open in panel": the panel shows the same line. In the pop-up's file tree choose an `.mdx` file: it opens in the side panel (DL-4682).
24. Reload with the right panel and the Diff panel set up: tabs, widths and the chosen base are as they were (storage versions 18 and 5).
25. Open a plan over 1 MB from the chat: it renders whole (DL-4618).

**F. Sidebar and settings (B.8).**

26. Search the sidebar for a word found in an archived thread and in a sub-thread, with both switches on: both rows show, nothing is listed twice, the arrows reach every row, Enter opens the highlighted one, and an archived thread opened this way does not bounce home.
27. Settings → Providers → Pi: turn on "Show only selected models", pick two quickly, reload: both are kept, and the model picker and the composer's @ menu show only those (DL-4561, DL-4562).
28. The thread tabs show a dot, not a word, for a working thread.
29. Settings search for "captains" finds nothing, and `/capt` in the composer offers nothing (DL-4512). Settings → General shows "Privacy & telemetry" at Minimal; Settings → Chat shows "Open file links in: Dialog".

**G. Server platform (B.5).**

30. Open a terminal and run `sleep 60`: the tab shows the running command and stops showing it when it ends (DL-4620).
31. In a worktree thread, `git switch` in the terminal: the branch and its pull request change within a second or two and the server log shows no fetch; then Refresh: same branch, right counts (DL-4614, DL-4616).
32. Start a second server on the running dev server's home, beside the dev server: `HEAVY_UNDER=s4-dev $R/tools/heavy.sh s4-second 1G node apps/server/src/bin.ts serve --base-dir <that home> --port <free>`. It is refused before it touches anything (DL-4611). `HEAVY_UNDER` is what lets it run while S4's own `s4-dev` holds the lock (§13); without it the command would wait an hour for that lock and give up. If it is *not* refused, stop it at once by stopping its wrapper and report.
33. Have an agent schedule a task and let it fire: the message names the thread that wrote the prompt (DL-4625).
34. On the dev server's copied database, restore a checkpoint in a thread whose checkout belongs to the live home: it is refused, and no `t3-index-` folder appears in that repository (DL-4550).

### Not reachable from sloth's dev server, and who can

Each is a row in `follow-ups.md` with its reader named.

| What | Why not here | Who |
| --- | --- | --- |
| **The phone list**: a thread awaiting acceptance shows its Loom label and stays in the inbox; search shows an archived root and lands on a picked message; a workstream screen opened straight after launch does not crash (DL-4710, DL-4672, DL-4691); B.10 lists the exact steps | No emulator on sloth; nobody can run the phone app here. These are the least-proven resolutions of the pull: scripted proofs only | Carl's phone after the deploy; the post-deploy session asks |
| Two linked machines: ask a thread on the other machine a question with its server stopped; the agent reads "… did not answer, so the question went unanswered. Ask again." (Appendix D, `LoomLinkClient.ts`) | Sloth has no linked machine | `crossing.test.ts` covers it in S3; live, a cockpit thread after the deploy |
| The Slack bridge comes back after the cockpit's switch (DL-4536) | The bridge runs on the cockpit | The cockpit, at its deploy (`deploy.md` item 9) |
| "Sign in required" after a sign-in expires (DL-4670) | Needs an expired session against a restarted server; try it if time allows | S4 if reachable, else the post-deploy session |
| The desktop app | Not installed here | Nobody this pull; unchanged from pull 20's follow-up 61 |

### Test sizes, for S3's one run of each suite

Pull 20's figures, on the cockpit's 16 cores with the default workers; sloth
runs four workers on 12 threads and nobody has timed it. Upstream's own test
code grew by about 120,000 lines this week and #67642 cut repeated database
set-up in its server tests.

| Suite | Pull 20: files / tests | Pull 20: time |
| --- | --- | --- |
| `apps/server` | 705 / 8,077 | 66.5 min |
| `apps/web` unit; browser | 421 / 5,615; 245 / 1,321 | 82 s; 116 s |
| `apps/mobile` | 290 / 2,551 | 163 s |
| `packages/client-runtime` | 232 / 2,057 | 29 s |
| `packages/shared` | 142 / 1,948 | 11 s |
| `apps/desktop` | 128 / 751 | 17 s |
| `packages/contracts`, `provider-core`, `provider-pi`, `scripts`, `evals` | 118 / 915 together | 37 s together |

From each package directory the command is now plain `vp test run` (upstream
moved the shared packages' test settings into `vite.package.config.ts`,
#68871); `apps/web` and `apps/mobile` keep their own projects (their `test`
task in `vite.config.ts` names them). S3 records, for each: files, tests,
seconds, peak memory.
