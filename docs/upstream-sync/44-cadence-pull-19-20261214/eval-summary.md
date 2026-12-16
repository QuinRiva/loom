# Hand-back eval: pull 19 baseline

- **Command:** `cd evals && pnpm loom-handback --out runs/pull-19`
- **Branch and commit:** `t3/next-upstream-pull-round` at `70881ac4c50` (S3's final commit; S3's catch-up found `origin/main` still at `881948a2578`, so there was nothing to merge, DL-3746)
- **Date, wall time:** `2026-12-14`, 10 minutes (9 min 45 s)
- **Model:** `claude-opus-5-5` at effort high; simulator `claude-sonnet-5-5`; 41 cases, 226 decided samples by default
- **Drawn:** $22 at pi's prices (about $36 was expected); the five accounts afterwards: 5-hour 11%, weekly 80%, Fable weekly 88%
- **Request diff against `HEAD` (`881948a257`):** 13 of 41 files differ.
  - `handoff-fork-omitted`: the fork hand-off transcript pi receives changed. Upstream #54319 (`72e9bf9378b`, "stop repeating thread and run IDs in handoffs") writes `same thread and run` in place of a repeat of the thread and run ids, and moves `provider-thread` before `item` in each header (`packages/provider-core/src/server/handoffBudget.ts`). Rerun alone at `--samples 20`: 20/20 pass ($0.60, `runs/pull-19-handoff-fork-omitted-s20`).
  - `finished-author-closes`, `held-child-approval`, `held-child-corrections`, `held-child-parent-sendback`, `planner-holds-brief`, `planner-plan-under-approved-brief`, `reply-asked-rewrite`, `reply-brief-correction`, `reply-brief-full-form`, `reply-brief-partial-form`, `reply-plan-correction`, `reply-recap-midway-comment`: only the byte size of `render.html` in the `lint-doc.sh` output line changed (about 24 KB larger, from the fresh install's renderer bundle). The rendered page images are byte-identical. Not rerun at 20 samples: no text an agent acts on changed, and all 12 passed 5/5.
- **Comparison:** baseline; this is the first pull to run it, so there is no earlier `eval-summary.md`. Every case passed (226/226 samples), so no failing case is recorded as baseline. `results.ndjson` has no `error` rows.

commit 70881ac4c50 (working tree has uncommitted changes), effort high, 5 samples a case unless the case sets its own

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
| orchestrator-isolates-independent-fixes | bad | fails | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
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
| reply-recap-midway-comment | bad | either | claude-opus-5-5 | 5/5 | 0 | 0 | pass | 0 | 0 | 0 |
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

A sample is graded on the first message that decides (ends the turn, or makes a call other than reading, running, editing or orienting); calls before it are answered by claude-sonnet-5-5. "apart" counts decided samples a case leaves out of its verdict (a consult instead of a hand-back, where only holding is graded); "looked" counts attempts that had not decided after 5 messages (more where a case allows). Both are attempted again, up to twice the samples. A case passes when more than half its samples pass. Tokens: 1538255 input uncached or written to the cache (922774 of it by the one-token requests that write each case's prompt first), 14621084 input read from the cache, 356362 output (thinking included), over 226 attempts; simulator 495444. Read every flipped sample in samples/ before drawing a conclusion.
