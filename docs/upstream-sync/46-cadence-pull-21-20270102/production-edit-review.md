Status: complete

# Review of the integration tracks' production edits

Reviewer thread `thread:mcp:5451bce5-f412-4f66-b85d-9a7a5b36b408:workstream-scaffold:pull21-main-graph:6`. Read at `6d466063d3` against the merge commit `9341d460b3`. Reading only: no check, test, build or server ran. The one question, for each edit: did making a check or a test pass change what runs in production? For a fix that is meant to change behaviour, the question is whether the fix is right.

**Verdict: clean.** No edit changed production to satisfy a check or a test. The five intended behaviour fixes and the performance fix are right. One gap beside the relaunch fix is left as a follow-up, and one visible effect of upstream's new width rule is worth telling Carl.

## Wiring

- `apps/server/src/orchestration-v2/runtimeLayer.ts`: no change since the merge. The session composer's provide is at l.486, between the cleanup provide (l.482) and `layerLeaves` (l.487).
- `runtimeLayer.loom.test.ts`: no change since the merge. Against `origin/main` only its import lines differ.
- No layer, provide chain or default changed in any production file. `server.ts` and `ws.ts` are untouched.
- Two lint suppressions were added. One is in `ProviderSessionManager.ts`. The other, in `rightPanelWidth.ts`, replaces the one the old effect carried; the client track's "no suppressions" means no new kind.

## Every production file

| File | Changes what runs? | Disposition |
| --- | --- | --- |
| `apps/server/src/loom/orchestration/dispatcher/isolatedLaunch.ts` | Yes, on purpose | **Right**, with one gap; see below |
| `apps/server/src/loom/orchestration/quiescence.ts` | No, comment | OK |
| `apps/server/src/orchestration-v2/ProjectionStore.ts` | No, comment | OK |
| `apps/server/src/orchestration-v2/ProviderSessionManager.ts` | No, suppression | OK. `startEventPump` is a plain function in upstream too, and the reason given is true |
| `apps/server/src/provider/agentContextBudget.json` | No; only `AgentContextBudget.test.ts` reads it | OK |
| `apps/server/src/orchestration-v2/ProviderTurnStartService.ts` (S1, after the merge) | Yes | Right. A message's `loom` is its author; a turn item's is `heldForEarlierCall` |
| `apps/web/src/components/CommandPaletteThreadItems.tsx` (S1, after the merge) | Yes | Right. A heading without a match never leads, and no longer throws |
| `apps/web/src/components/diffs/StyledDiffCodeView.tsx` | Yes, on purpose | Right. Loom's `onPostRender` in `DiffPanel.tsx` reads the fourth argument |
| `apps/web/src/components/DiffPanel.tsx` | No | OK. A ref's identity is stable, so the effect runs as before |
| `apps/web/src/components/ChatMarkdown.tsx` | No, comment | OK |
| `apps/web/src/state/queries.ts` | Yes, on purpose | Right. The hold now ends when words or switches change, and still survives another environment connecting |
| `apps/web/src/components/Sidebar.tsx`, `CommandPalette.tsx` | Yes, on purpose | Right, and needed: each held the order by itself. These are the only two callers of `setFilters`. The highlight returning to the first row matches typing |
| `apps/web/src/loom/rightPanelWidth.ts`, `components/chat/ChatRightPanel.tsx` | Yes, on purpose | Right; see the note on saved widths |
| `apps/web/src/components/ui/toast.tsx` | Yes, on purpose | Right. It is the same rule the rows use to un-limit a toast (l.806) |
| `apps/web/src/loom/useLoomRightPanelSurfaces.ts`, `loom/context-viz/contextUsageStore.ts` | Renders less | Right. The outline leaves out only nodes and rows; both fields `isPiThread` reads are in it and a change to either still publishes |
| `apps/web/src/loom/pendingUserInputLoom.tsx` | No | OK. Same arithmetic, and the clock is still an input to it |
| This runbook's `tools/codemod-lib.mjs` | Not shipped | OK |

## The relaunch of a cut isolated launch

- **It relaunches the case.** Recovery writes `interrupted` for a `preparing` worktree run on a thread with no `worktreePath`. That run is never one recovery sends again itself, because the kickoff is `createdBy: "agent"`.
- **Once.** The relaunch's command id comes from the cut run's id, and the new run becomes the latest. Another restart during the new launch relaunches that one once, as before the pull.
- **A Stop stays stopped.** `run.interrupt` and `thread.stop` both reach `dispatchRunInterrupt`, which writes the `run_interrupt_request` item in the same commit as `interrupted`. A Stop that arrives after the restart writes it through `markStoppedRun`.
- **The test uses real statuses.** It dispatches a real `run.interrupt`, runs `ProviderRuntimeRecoveryService.reconcile("startup")`, and asserts that both runs read `interrupted` before the pass. The track's session shows it failing without the fix.
- **Nothing on sloth is waiting to be relaunched by surprise.** A read-only query found no isolated thread with an unstarted `interrupted` or `cancelled` run. The cockpit was not read.

### Gap, not blocking: Stop, then resume, then a restart

A resumed launch reuses the stopped run, and upstream marks the old Stop item `cancelled` rather than removing it (`Orchestrator.ts`, `dispatchPreparedRunRetry`). Loom's check counts any such item, so if a restart cuts the resumed checkout, the child is taken for stopped. `workstream_prompt` and the web's Retry both resume this way.

- **What someone sees:** the child sits silent, as in D1. Before the pull it was not relaunched either, but the run ended `cancelled`, so its parent got a quiet report.
- **Why it does not block:** it needs a Stop during a checkout, a resume, and then a restart during the second checkout. Prompting the child again recovers it.
- **Fix:** ask only for `completed` items, as upstream's `restartStopRequested` does (`turnItemStatuses: ["completed"]`), with the resumed case added to the test.
- **Hardening for the same edit:** the status is read from the pass's snapshot and the run is then read fresh. Checking the fresh run's status too would close a window of milliseconds in which a prompt has already resumed the launch and the pass queues a second kickoff.

## Note: panels already saved wide will open narrower once

Upstream now caps a saved width so that the chat column keeps 640 px, unless the saved value records that the user dragged past that. Widths saved by today's release are bare numbers and record nothing. So on a smaller window an existing wide panel opens narrower after the deploy, until it is dragged again. If the window is widened first, the narrower width is saved. This is upstream's rule for its own users too, and the track was right not to work around it. The live pass cannot show it unless its browser holds a bare number saved by the old build.
