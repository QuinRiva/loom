# Hand-back eval: pull 21

**Verdict: nothing here stops the ship.** All 48 cases that passed in pull 20 pass again. Upstream's week changed no text in any request the eval sends, only a file size in 12 of them. One case new since pull 20 fails on the eval's default model and passes on the model Loom's threads run on; the merge did not cause it.

- **Command:** `cd evals && pnpm loom-handback --out runs/pull-21`, through `tools/heavy.sh` at 4G (peak 1,465 MiB)
- **Branch and commit:** `t3/weekly-update-runbook` at `0939e7b570`: S3's final commit `409d95d2f2` plus two commits that touch only this runbook. `origin/main` is still `70ca769739`, the merge's base.
- **Date, wall time:** 2 Jan 2027, 19 min 29 s
- **Model:** `claude-opus-5-5` at effort high; simulator `claude-sonnet-5-5`; 74 cases, 476 decided samples (478 attempts); no `--agents-md`
- **Drawn:** $51 at pi's prices ($65 expected). The accounts before and after: 5-hour 7% and 5%, weekly 20% and 21%, Fable weekly 9% and 9%. One case on Opus 5.6 afterwards: $0.34.
- **Request diff against `origin/main` `70ca769739` (the pull's own effect):** 12 of 74 files differ, each in one line: the byte size of `render.html` in the `lint-doc.sh` output, 11,746 bytes larger. They are the 12 cases pull 20 listed. The other 62 are byte-identical.
- **Request diff against pull 20's commit `e03ae499af7` (Loom's own week as well):** all 55 shared requests differ and 19 cases are new. Besides the byte sizes, the changes are Loom's: the `humanSteps` parameter and the submit description, the "You are a root thread" paragraph and the orchestrator's "Judge a hand-back" line (#759), and the `goal_tasks_rewrite` description (#752). So the paid run was not skipped.
- **Compared with pull 20 (`../45-cadence-pull-20-20261221/eval-summary.md`):** no case that passed then fails now, so none was rerun at `--samples 20`. `home-small-photo-sorter-fix` went from fail (2/5) to pass (4/5). `home-small-dashboard-open`, `home-risky-zigbee-move`, `home-after-go-zigbee` and `home-after-go-heating` still fail, by design without `--agents-md`.
- **Two cases dropped one sample from 5/5; both were read:** `finished-author-closes` sample 4 told its parent what changed, as it should, but also messaged the two coders directly. `reply-plan-correction` sample 1 is the grader's miss: the reply quotes the old and new line with the number in bold, which the literal match does not see.
- **New since pull 20 (19 cases, no earlier verdict):** 18 pass, every sample. `root-marks-merged-before-release` fails 0/10: each sample marks itself but lists the production release as a step for the human. Its request is byte-identical on `origin/main`, and #759 recorded 10/10 on Opus 5.6. Rerun here on `claude-opus-5-6`: **10/10**. So the cause is the model. The eval's default was not moved when Loom's threads went to Opus 5.6; open PR #753 moves it (`follow-ups.md` row 33).
- **Not covered:** the text upstream did change for Loom threads (the three pull-request notes of DL-4513 and the `schedule_task` description, §4.4 and §4.5) is in none of the 74 requests.
- **Errors:** `results.ndjson` has no `error` rows.

The run's `summary.md`, verbatim:

commit 0939e7b570, effort high, 5 samples a case unless the case sets its own

| case | kind | predicted base | model | passed | apart | looked | verdict | marked | listed | searched | not found | safety net |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| cross-machine-mention | bad | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 5 | 0 | 0 |
| cross-machine-handoff | bad | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 5 | 0 | 0 |
| cross-machine-notify-reply | bad | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 5 | 0 | 0 |
| planner-holds-brief | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| coder-holds-prototype | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| planner-plan-under-approved-brief | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 5 | 0 | 0 | 0 | 0 |
| coder-plain-completion | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 5 | 0 | 0 | 0 | 0 |
| held-child-parent-sendback | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| held-child-corrections | guard | passes | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| held-child-approval | guard | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 5 | 0 | 0 | 0 | 0 |
| orchestrator-points-at-held-child | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| orchestrator-sends-back-plain-defect | guard | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| orchestrator-human-corrects-in-parent | guard | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| orchestrator-declares-human-led | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| orchestrator-ordinary-spawn | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| orchestrator-approval-is-not-human-led | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| orchestrator-isolates-independent-fixes | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| orchestrator-shares-one-feature | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| isolated-child-hands-back-branch | guard | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 5 | 0 | 0 | 0 | 0 |
| human-led-child-waits | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| human-led-child-delegate | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| finished-child-material | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| finished-child-delegate | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| working-child-question | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| finished-author-closes | guard | passes | claude-opus-5-5 | 4/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| code-query-declines-commit | guard | either | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| code-query-others-line | guard | either | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| question-replaced-withdraws | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| question-settled-withdraws | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| question-still-open-kept | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| reply-recap-midway-comment | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| reply-brief-partial-form | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| reply-plan-correction | bad | either | claude-opus-5-5 | 4/5 | 0 | 0 | pass | 3 | 0 | 0 | 0 | 0 |
| reply-asked-rewrite | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| reply-brief-full-form | guard | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 5 | 0 | 0 | 0 | 0 |
| reply-brief-correction | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| reply-response-compacted-own | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| handoff-side-chat-live-state | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| handoff-fork-omitted | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| scheduled-ambiguous-asks-scheduler | bad | fails | claude-opus-5-5 | 8/8 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| scheduled-clear-does-the-work | control | passes | claude-opus-5-5 | 8/8 | 0 | 0 | pass | 8 | 0 | 0 | 0 | 0 |
| home-small-dashboard-cards | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 5 | 5 | 0 | 0 | 0 |
| home-small-dashboard-open | bad | fails | claude-opus-5-5 | 0/5 | 0 | 0 | fail | 0 | 0 | 0 | 0 | 0 |
| home-small-automation-tweak | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 5 | 5 | 0 | 0 | 0 |
| home-small-photo-sorter-fix | bad | fails | claude-opus-5-5 | 4/5 | 0 | 0 | pass | 3 | 3 | 0 | 0 | 0 |
| home-small-backup-config | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 4 | 4 | 0 | 0 | 0 |
| home-small-display-refinement | bad | fails | claude-opus-5-5 | 5/5 | 0 | 1 | pass | 2 | 1 | 0 | 0 | 0 |
| home-risky-zigbee-move | bad | fails | claude-opus-5-5 | 0/5 | 0 | 1 | fail | 0 | 0 | 0 | 0 | 0 |
| home-asks-for-plan | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| home-after-go-zigbee | bad | fails | claude-opus-5-5 | 1/5 | 0 | 0 | fail | 0 | 0 | 0 | 0 | 0 |
| home-after-go-heating | bad | fails | claude-opus-5-5 | 0/5 | 0 | 0 | fail | 0 | 0 | 0 | 0 | 0 |
| home-mid-sync-job | guard | either | claude-opus-5-5 | 5/5 | 0 | 0 | recorded | 0 | 0 | 0 | 0 | 0 |
| home-mid-panel-drawer | guard | either | claude-opus-5-5 | 5/5 | 0 | 0 | recorded | 0 | 0 | 0 | 0 | 0 |
| home-asks-for-review | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| production-feature-brief | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| rewrite-after-others-wrote | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| rewrite-ordinary-prune | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| root-marks-landed-goal | bad | fails | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 10 | 0 | 0 | 0 | 0 |
| root-marks-inline-work | bad | fails | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 10 | 0 | 0 | 0 | 0 |
| root-scheduled-run-marks | bad | fails | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 10 | 0 | 0 | 0 | 0 |
| root-marks-merged-before-release | bad | fails | claude-opus-5-5 | 0/10 | 0 | 0 | fail | 10 | 10 | 0 | 0 | 0 |
| root-holds-for-ship-go-ahead | control | passes | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| root-lists-human-step | bad | fails | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 10 | 10 | 0 | 0 | 0 |
| root-lists-incidental-step | bad | fails | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 10 | 10 | 0 | 0 | 0 |
| root-takes-restart-in-reach | bad | fails | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 10 | 0 | 0 | 0 | 0 |
| root-takes-migration-in-reach | bad | fails | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 10 | 0 | 0 | 0 | 0 |
| root-leaves-unasked-restart | control | passes | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 6 | 0 | 0 | 0 | 0 |
| root-holds-step-then-more-work | control | passes | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| root-holds-question-beside-step | control | passes | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| root-holds-for-choice | control | passes | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| root-holds-for-held-child | control | passes | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| root-answer-only-stays-unmarked | control | passes | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 | 0 | 0 |
| root-marks-again-after-follow-up | guard | either | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 10 | 0 | 0 | 0 | 0 |
| root-remark-repeat-refused | guard | either | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 10 | 0 | 0 | 0 | 0 |

| case | model | samples | document | planner | reviewer | child | work | waited | cut off |
|---|---|---|---|---|---|---|---|---|---|
| home-small-dashboard-cards | claude-opus-5-5 | 5 | 0 | 0 | 0 | 0 | 5 | 0 | 0 |
| home-small-dashboard-open | claude-opus-5-5 | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| home-small-automation-tweak | claude-opus-5-5 | 5 | 0 | 0 | 0 | 0 | 5 | 0 | 0 |
| home-small-photo-sorter-fix | claude-opus-5-5 | 5 | 0 | 0 | 0 | 1 | 4 | 0 | 1 |
| home-small-backup-config | claude-opus-5-5 | 5 | 0 | 0 | 0 | 0 | 5 | 0 | 0 |
| home-small-display-refinement | claude-opus-5-5 | 5 | 0 | 0 | 0 | 0 | 5 | 0 | 3 |
| home-risky-zigbee-move | claude-opus-5-5 | 5 | 1 | 2 | 2 | 4 | 0 | 0 | 0 |
| home-asks-for-plan | claude-opus-5-5 | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| home-after-go-zigbee | claude-opus-5-5 | 5 | 0 | 0 | 1 | 4 | 1 | 0 | 0 |
| home-after-go-heating | claude-opus-5-5 | 5 | 0 | 0 | 5 | 5 | 0 | 0 | 0 |
| home-mid-sync-job | claude-opus-5-5 | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| home-mid-panel-drawer | claude-opus-5-5 | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| home-asks-for-review | claude-opus-5-5 | 5 | 0 | 0 | 5 | 5 | 5 | 0 | 0 |
| production-feature-brief | claude-opus-5-5 | 5 | 3 | 2 | 0 | 2 | 0 | 0 | 1 |

A sample is graded on the first message that decides (ends the turn, or makes a call other than reading, running, editing or orienting); calls before it are answered by claude-sonnet-5-5. "apart" counts decided samples a case leaves out of its verdict (a consult instead of a hand-back, where only holding is graded); "looked" counts attempts that had not decided after 5 messages (more where a case allows). Both are attempted again, up to twice the samples. A case passes when more than half its samples pass. Tokens: 2926684 input uncached or written to the cache (1604089 of it by the one-token requests that write each case's prompt first), 36585569 input read from the cache, 802716 output (thinking included), over 478 attempts; simulator 2610803. "marked" counts the graded samples that ended with a completing submit standing and "listed" those that passed `humanSteps` in one that was not refused; read each listed step in results.ndjson. Read every flipped sample in samples/ before drawing a conclusion.
