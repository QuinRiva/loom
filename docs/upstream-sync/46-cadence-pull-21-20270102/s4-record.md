## S4 record: the one live pass (2 January 2027, 15:13 to 16:10, sloth)

Thread `thread:mcp:5451bce5-f412-4f66-b85d-9a7a5b36b408:workstream-scaffold:pull21-main-graph:9`. Decision rows DL-4970 to DL-4975. Run on `cc3e86f61e` plus the one fix below.

**Result: every journey passes. One fault was found and fixed: each tool call still rendered the whole chat screen, through a second Loom hook.** Group A passes whole. Nothing that `origin/main` does was found missing.

### How it ran

One dev server at a time through `tools/heavy.sh` (peak 3.0 GiB), one background browser tab, both closed. Two homes, because one could not serve both halves:

- **A slice of sloth's data** (88 threads, with copies of Carl's `settings.json` and `keybindings.json`). The foreign-home guard refuses real agents there, so it served the reading journeys and `Replay (dev)`.
- **A fresh home with a small fixture repository**, for everything that needs real pi, a writable checkout or a restart. All turns ran on Haiku 5.5, for a few cents.

Restarts signalled the server process alone, as the service's `KillMode=mixed` does. Stopping the wrapper signals Git too, which is a different case (see the restart rows).

### The added journeys

| Journey | Result |
| --- | --- |
| Right panel width | **Pass.** 890 px held over a thread switch and a reload; so did 390 px. Another workstream kept its own |
| Diff panel | **Pass.** 16 changed files, all expanded, author marks on, off and on again: no error |
| "Clear all" | **Pass.** Five live, two of them another thread's: the button sits 12 px below the last toast, takes the click and clears all five |
| Tool calls and the chat screen | **Failed, fixed** (DL-4970). On `Replay (dev)`, renders per step fell from four to two, and the two left are the message's own. Typing and scrolling kept up. **On a real pi thread the gain is small** (DL-4971) |
| Restart during a checkout | **Pass.** Cut once: relaunched once, finished, parent told. Stopped: still stopped after two restarts. Stopped, resumed with Retry, then cut: relaunched once. When Git itself was killed first, the run ended `failed` and the parent was told |

### The list

| # | Result |
| --- | --- |
| 1, 2, 3 | Pass. Nineteen upstream migrations and 1079 ran on first start; no failed layer |
| 4, 5 | Pass. Real pi: root spawned a child, it submitted, the root was told, in about 30 s; the sidebar and the graph show it |
| 6 | Pass. The outcome is in the timeline; `loom_thread_history` went from 0 to 3 rows |
| 7 | Pass. Settled 2.9 s after opening |
| 8 | Pass. A's second run lists its own file only |
| 9 | Pass for a thread with its own worktree: one delivery. **The row's premise is wrong for an isolated child**: it refuses the message until it has launched, as on `main`, and the text stays in the composer (DL-4972) |
| 10 | Pass, on pi and on Replay. One steer, nothing queued |
| 11 | Pass, on #753; unlinked afterwards, and the watch ended |
| 12 | Pass. Pi is reported running from the worktree's own copy. "Update available" shows as text, with no button, as on `main` |
| 13 | Pass. `$apple` loaded, `$pear` from the history did not |
| 14 | Pass. The live figure equals the sum of finished messages and never fell |
| 15 | Pass. 79, with the four names |
| 16, 17, 19, 20 | Pass. The document another thread signed moved the view to that thread |
| 18 | Pass. `#727` and `src/other.ts` are links; Find marks both hits |
| 21 | Pass. "sloth is reconnecting", then the thread came back |
| 22, 23, 24 | Pass |
| 25 | Pass. A 1.1 MB plan with 5,599 headings rendered whole |
| 26, 27, 28 | Pass |
| 29 | Pass. Privacy reads Off and locked here, because the dev runner sets it, so the Minimal default was not seen |
| 30 | Pass, but up to a minute late without the resource monitor, as on sloth today (DL-4973) |
| 31 | Pass. Branch in 0.6 s, pull request 0.2 s later, no fetch for the switch; opening the Git menu fetched and corrected the counts |
| 32 | Pass. Refused in under a second, before touching the home |
| 33 | Pass. The prompt names the thread that wrote it |
| 34 | Pass. Refused and nothing touched. The refusal came from the agent session, one step before the checkpoint store's own guard |

### Not run here

The phone list, two linked machines, the Slack bridge and the desktop app, for the reasons in `09-verification.md`. "Sign in required" (DL-4670) was not tried. None has a new reader.
