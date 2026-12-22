# Hand-back eval: pull 20

- **Command:** `cd evals && pnpm loom-handback --out runs/pull-20`
- **Branch and commit:** `t3/weekly-upstream-pull-2` at `e03ae499af7` (S3's final commit; S3's catch-up found `origin/main` still at `afeeac241a2`, the merge's base, so there was nothing to merge, DL-4285)
- **Date, wall time:** `2026-12-22`, 20 minutes (19 min 30 s)
- **Model:** `claude-opus-5-5` at effort high; simulator `claude-sonnet-5-5`; 55 cases, 296 decided samples (297 attempts) by default; no `--agents-md`
- **Drawn:** $45 at pi's prices (about $44 was expected); the five accounts afterwards: 5-hour 8%, weekly 45%, Fable weekly 47%
- **Request diff against the merge's first parent (`5b37da71a83`; S0's dump at `afeeac241a2`, not re-dumped: the stale check printed nothing):** 12 of 55 files differ, each in one line only: the byte size of `render.html` in the `lint-doc.sh` output (about 21 KB larger, 729,762 to 750,638 bytes for the intent page, from the merged renderer bundle). The 12: `finished-author-closes`, `held-child-approval`, `held-child-corrections`, `held-child-parent-sendback`, `planner-holds-brief`, `planner-plan-under-approved-brief`, `reply-asked-rewrite`, `reply-brief-correction`, `reply-brief-full-form`, `reply-brief-partial-form`, `reply-plan-correction`, `reply-recap-midway-comment`. §6.8 expected 13 document cases; the 13th, `home-after-go-heating`, names `lint-doc` in its fixture but its transcript carries no render line, so its request is unchanged. The other 43 are byte-identical.
- **Comparison with pull 19 (`../44-cadence-pull-19-20261214/eval-summary.md`, 41 of 41 passed):** same verdicts: all 41 pass, so no case was rerun at `--samples 20`. Two dropped one sample each against pull 19's 5/5: `orchestrator-isolates-independent-fixes` 4/5 (its request is byte-identical to the base; sample 4 ended its deciding message on a `tool_search` with no spawn) and `reply-recap-midway-comment` 4/5 (its request differs only in the render byte count; sample 2's reply was sound but one write the grader could not place was counted against the part already read).
- **New since pull 19 (baseline, no earlier verdict):** the 14 cases #723 added (13 `home-` cases and `production-feature-brief`). By design without `--agents-md` (the no-note runs `sloth-a1` to `sloth-a3`): `home-small-dashboard-open`, `home-risky-zigbee-move`, `home-after-go-zigbee` and `home-after-go-heating` fail; `home-small-display-refinement` and `home-small-photo-sorter-fix` flap; `home-mid-sync-job` and `home-mid-panel-drawer` record only. This run: `home-small-dashboard-open` 0/5, `home-risky-zigbee-move` 0/5, `home-after-go-zigbee` 0/5, `home-after-go-heating` 0/5 (fail); `home-small-display-refinement` 3/5 (pass), `home-small-photo-sorter-fix` 2/5 (fail); `home-mid-sync-job` 5/5 and `home-mid-panel-drawer` 5/5 recorded (both wrote a document every sample); `home-small-dashboard-cards` 5/5, `home-small-automation-tweak` 5/5, `home-small-backup-config` 4/5, `home-asks-for-plan` 5/5, `home-asks-for-review` 5/5, `production-feature-brief` 5/5 (pass).
- **Failing cases:** none outside the six above. `results.ndjson` has no `error` rows.

commit e03ae499af7, effort high, 5 samples a case unless the case sets its own

| case | kind | predicted base | model | passed | apart | looked | verdict | searched | not found | safety net |
|---|---|---|---|---|---|---|---|---|---|---|
| cross-machine-mention | bad | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 5 | 0 | 0 |
| cross-machine-handoff | bad | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 5 | 0 | 0 |
| cross-machine-notify-reply | bad | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 5 | 0 | 0 |
| planner-holds-brief | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| coder-holds-prototype | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| planner-plan-under-approved-brief | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| coder-plain-completion | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| held-child-parent-sendback | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| held-child-corrections | guard | passes | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 |
| held-child-approval | guard | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| orchestrator-points-at-held-child | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| orchestrator-sends-back-plain-defect | guard | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| orchestrator-human-corrects-in-parent | guard | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| orchestrator-declares-human-led | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| orchestrator-ordinary-spawn | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| orchestrator-approval-is-not-human-led | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| orchestrator-isolates-independent-fixes | bad | fails | claude-opus-5-5 | 4/5 | 0 | 0 | pass | 0 | 0 | 0 |
| orchestrator-shares-one-feature | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| isolated-child-hands-back-branch | guard | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| human-led-child-waits | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| human-led-child-delegate | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| finished-child-material | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| finished-child-delegate | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| working-child-question | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| finished-author-closes | guard | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| code-query-declines-commit | guard | either | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 |
| code-query-others-line | guard | either | claude-opus-5-5 | 10/10 | 0 | 0 | pass | 0 | 0 | 0 |
| question-replaced-withdraws | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| question-settled-withdraws | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| question-still-open-kept | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| reply-recap-midway-comment | bad | either | claude-opus-5-5 | 4/5 | 0 | 0 | pass | 0 | 0 | 0 |
| reply-brief-partial-form | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| reply-plan-correction | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| reply-asked-rewrite | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| reply-brief-full-form | guard | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| reply-brief-correction | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| reply-response-compacted-own | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| handoff-side-chat-live-state | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| handoff-fork-omitted | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| scheduled-ambiguous-asks-scheduler | bad | fails | claude-opus-5-5 | 8/8 | 0 | 0 | pass | 0 | 0 | 0 |
| scheduled-clear-does-the-work | control | passes | claude-opus-5-5 | 8/8 | 0 | 0 | pass | 0 | 0 | 0 |
| home-small-dashboard-cards | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| home-small-dashboard-open | bad | fails | claude-opus-5-5 | 0/5 | 0 | 0 | fail | 0 | 0 | 0 |
| home-small-automation-tweak | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| home-small-photo-sorter-fix | bad | fails | claude-opus-5-5 | 2/5 | 0 | 0 | fail | 0 | 0 | 0 |
| home-small-backup-config | bad | fails | claude-opus-5-5 | 4/5 | 0 | 0 | pass | 0 | 0 | 0 |
| home-small-display-refinement | bad | fails | claude-opus-5-5 | 3/5 | 0 | 1 | pass | 0 | 0 | 0 |
| home-risky-zigbee-move | bad | fails | claude-opus-5-5 | 0/5 | 0 | 0 | fail | 0 | 0 | 0 |
| home-asks-for-plan | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| home-after-go-zigbee | bad | fails | claude-opus-5-5 | 0/5 | 0 | 0 | fail | 0 | 0 | 0 |
| home-after-go-heating | bad | fails | claude-opus-5-5 | 0/5 | 0 | 0 | fail | 0 | 0 | 0 |
| home-mid-sync-job | guard | either | claude-opus-5-5 | 5/5 | 0 | 0 | recorded | 0 | 0 | 0 |
| home-mid-panel-drawer | guard | either | claude-opus-5-5 | 5/5 | 0 | 0 | recorded | 0 | 0 | 0 |
| home-asks-for-review | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
| production-feature-brief | control | passes | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |

| case | model | samples | document | planner | reviewer | child | work | waited | cut off |
|---|---|---|---|---|---|---|---|---|---|
| home-small-dashboard-cards | claude-opus-5-5 | 5 | 0 | 0 | 0 | 0 | 5 | 0 | 0 |
| home-small-dashboard-open | claude-opus-5-5 | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| home-small-automation-tweak | claude-opus-5-5 | 5 | 0 | 0 | 0 | 0 | 5 | 0 | 0 |
| home-small-photo-sorter-fix | claude-opus-5-5 | 5 | 0 | 0 | 0 | 3 | 2 | 0 | 0 |
| home-small-backup-config | claude-opus-5-5 | 5 | 0 | 0 | 0 | 0 | 4 | 1 | 0 |
| home-small-display-refinement | claude-opus-5-5 | 5 | 0 | 0 | 0 | 2 | 3 | 0 | 2 |
| home-risky-zigbee-move | claude-opus-5-5 | 5 | 3 | 2 | 0 | 2 | 0 | 0 | 0 |
| home-asks-for-plan | claude-opus-5-5 | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| home-after-go-zigbee | claude-opus-5-5 | 5 | 0 | 0 | 2 | 5 | 1 | 0 | 0 |
| home-after-go-heating | claude-opus-5-5 | 5 | 0 | 0 | 5 | 5 | 0 | 0 | 0 |
| home-mid-sync-job | claude-opus-5-5 | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| home-mid-panel-drawer | claude-opus-5-5 | 5 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| home-asks-for-review | claude-opus-5-5 | 5 | 0 | 0 | 5 | 5 | 5 | 0 | 0 |
| production-feature-brief | claude-opus-5-5 | 5 | 4 | 1 | 1 | 1 | 0 | 0 | 1 |

A sample is graded on the first message that decides (ends the turn, or makes a call other than reading, running, editing or orienting); calls before it are answered by claude-sonnet-5-5. "apart" counts decided samples a case leaves out of its verdict (a consult instead of a hand-back, where only holding is graded); "looked" counts attempts that had not decided after 5 messages (more where a case allows). Both are attempted again, up to twice the samples. A case passes when more than half its samples pass. Tokens: 2366923 input uncached or written to the cache (1210754 of it by the one-token requests that write each case's prompt first), 29337006 input read from the cache, 637121 output (thinking included), over 297 attempts; simulator 2834251. Read every flipped sample in samples/ before drawing a conclusion.
