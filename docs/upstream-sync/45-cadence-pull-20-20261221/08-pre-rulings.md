## 8. Pre-rulings

### 8.1 Questions for Carl

Seven rows, as in pull 19. Each is here because upstream changed something
Carl would see or pay for, because the act is his (his word on a PR, a
setting on his machine, a script only he can run), or because, by the
README's rule, upstream added an agent tool. Every row has a recommended
answer and says what happens with no answer. **S1 starts under those
defaults: no row blocks it.** "All as recommended" is a complete ruling. The
rows are ordered by when the answer is needed.

Who waits on which row if Carl has not ruled when it is reached:

- **Row 1 (PR #727)** is the only row with a deadline before S1. If it is
  unanswered when this runbook passes its gate, the S1 lead opens on today's
  tree and #727 waits until the pull has shipped (DL-4007). A yes after S1
  has opened is the same as a no.
- **Row 2 (prompt suggestions)** is a switch on his machine. Nothing in the
  pull waits; the cost starts at the deploy if the switch is still on.
- **Rows 3 to 5 (the widget tools)** are withheld by the S1 core lane under
  the standing rule (DL-4011, DL-2511). Exposing them later is one list
  entry and a server switch.
- **Row 6 (the emulator script)** is wanted between S3 and S4. If it has not
  been run when S4's second pass starts, that pass runs without the phone
  list, which falls to the post-deploy session or to Carl's phone.
- **Row 7** is a heads-up under an instruction he has already given.

Anything in a row about a key, a switch or a default was read in the code,
not run, unless it says otherwise; S4 runs each (§9).

| # | Decision | What happens with no answer | Options (what Carl sees and loses under each) | Recommended | Who waits | Cost of a different ruling later |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | **When the cut of Loom's own tests lands (PR #727, DL-4007).** The PR deletes 1,411 of the 1,823 test cases Loom added, so weekly merges conflict less; nothing in the app changes. It already waits on Carl's "ship it" (its recap's follow-ups were decided on 18 Dec) | The pull starts on today's tree and #727 waits until the pull has shipped | **Before the merge starts:** this merge has 125 conflicted files instead of 139 and the test sessions re-point fewer Loom tests; he loses nothing he uses. **After the pull ships:** the merge carries every Loom test through this week, and #727 is then rebased across 3,269 upstream commits by its own thread. **In the middle (not offered):** a 393-file catch-up into a half-merged tree | Ship it before the merge starts | The merge's opening session, which starts only once this is answered or the orchestrator applies the default | After the merge has opened, the only order left is "after the pull ships": the merge's work on Loom's tests is not saved, and #727's rebase grows |
| 2 | **Should Loom predict his next message after each turn he types in a pi thread?** Upstream's "Suggest next prompt" (#55495) now works for pi and is on by default (DL-4048). For each suggestion the server starts a throwaway copy of the conversation and asks the same model on his pooled Claude accounts. On Loom the copy lacks Loom's system prompt additions, so it cannot reuse the prompt cache | It turns on with the deploy: about 200 extra full-conversation model calls a week on his root threads, about $530 a week of subscription quota (a fifth on top of the week's $2,490), and a second pi process after each of his turns. Workstream children are never affected | **Off:** nothing new appears; he loses a feature he has never had on pi. **On as shipped:** after each of his turns, a grey predicted next message in the empty composer (Tab, or Space on the phone, to use it), at about $530 a week. **On, made cheap:** the same, with one Loom line so the copy matches the live session and reuses its cache, about $19 a week; untested (Loom's own extensions would start in the copy too), so it is a follow-up, not merge work | **Off, switched by Carl in Settings → Threads → "Suggest next prompt" before the deploy** (the switch is in the build he runs now). Read, not run | Nobody: it is a setting, not code; every session proceeds. S4 checks for no ghost text after a turn | None either way: on is one switch; the cheap form is one marked line in `packages/provider-pi/src/server/adapter.ts` plus a week's measurement, any time |
| 3 | **Should Loom's agents be able to make a widget for his phone's Home Screen?** (`t3_widget_set`, #56206, #56238). Upstream added a tool that lets an agent create a Home Screen widget: a title with text, progress gauges, checklists, counters, and buttons that open a link, send a fixed message to the thread that made it, or run a scheduled task. Upstream offers it only on servers started with a feature switch that is off on the cockpit, and only upstream's unreleased phone app can put a widget on a Home Screen; Loom's phone app says "Home Screen widgets aren't supported in this app." | The S1 core lane withholds it (DL-4011, under the standing rule that new upstream tool sets are withheld unless Carl says otherwise). No Loom agent sees it | **Withhold:** nothing changes for him; he loses a feature he cannot use on his phone today. **Expose:** agents could create widgets, but nothing would appear on his Home Screen until Loom ships a phone app that can place them; on web each attempt leaves a "not supported on this platform" card in the thread. Needs the server switch turned on and a Loom change to list the tool | Withhold | Nobody | Exposing later: the server switch, one Loom list entry, an eval case, and a phone app that shows widgets |
| 4 | **Should Loom's agents be able to list his phone's Home Screen widgets?** (`t3_widget_list`, #56206). Read only: every widget's title, content and id | Withheld with the one above (DL-4011) | **Withhold:** nothing changes. **Expose:** only useful together with the first tool | Withhold | Nobody | As above, with the first tool |
| 5 | **Should Loom's agents be able to delete one of his Home Screen widgets?** (`t3_widget_delete`, #56206). Its own text tells agents to use it only when the user asks | Withheld with the one above (DL-4011) | **Withhold:** nothing changes. **Expose:** only useful together with the first tool | Withhold | Nobody | As above, with the first tool |
| 6 | **When to run the laptop script that lets agents use a phone emulator on the VM (DL-4056).** It turns on nested virtualisation and restarts the VM (a plain reboot does not do it), so agents can run the phone checks Carl has been asked to walk since pull 17. The restart cuts every running thread; Loom starts itself again. The script is staged on the VM at `~/vm-nested-virt/laptop/enable-nested-virt-from-laptop.sh` and is run from his laptop, signed in to the cloud console as himself; the thread that staged it gave him the one-line command | Nothing changes: the phone checks stay his, on his phone, after the deploy, as for the last three pulls | **After the final full test run and before the agents' live checks (between the sessions this runbook calls S3 and S4; the orchestrator says when, most likely the day the merge starts):** the second round of live checks runs the phone list on an emulated Pixel and an emulated foldable (about 30 to 40 minutes to set up, plus about 9 minutes to rebuild the phone dev app for this pull); the restart cuts only the threads idle between sessions. **After the pull ships:** the post-deploy session runs the phone list instead, on the deployed build. **Not at all:** he walks the list himself. Under any option a few checks stay his: the update installing over his own app, dictating real speech, a hardware keyboard's Esc | After the final full test run and before the live checks, when the orchestrator says | S4's second pass (the phone list); otherwise the post-deploy session | None: any later time works. It must never be run while the merge, its fixes or the full test run are under way (sessions S1 to S3), or during a deploy |
| 7 | **Heads-up, not a new ruling: open PRs held until the pull ships (DL-4055).** Carl's instruction of 8 Dec covers it: "Merge each batch as I approve it, unless you need to hold because merge order is important (assuming I just haven't gotten to the ones that should be merged first)." (his message in the thread "Overnight GitHub Issue Backlog Burn-down", 8 Dec 09:55 AEDT). #705 (sidebar row items), #708 (Delete reaches Loom's records), #681 (dev-server notes in `AGENTS.md`), #491 (delete the goal CLI) and #423 (file-browser download) each touch files this merge rewrites, so they wait and are rebased after it. #698 (retire pi patch 0001) is closed: #733 already did it on 22 Dec | They are held and #698 is closed | **Hold (as above):** each lands later, after one rebase. **Merge one now:** the merge re-resolves its files, and the PR may need its own rebase anyway (#705 and #708 already conflict with `main`) | Hold the five; close #698 | Nobody: Loom-only PRs (#679, #676, #688, #669, #672, #717, #732) can still land during the pull | Small: one more catch-up for that PR's files |

### 8.2 Pre-rulings the runbook carries (not questions)

This section restates, amends or retires by name:
- every pull 19 §8.2 ruling (126 bullets);
- every row of pull 19's Appendix E (pull 18's rulings and Carl's rulings after pull 18);
- every pull 19 decision-log row that set standing behaviour without reaching its §8.2;
- Carl's rulings after pull 19's runbook (DL-3785 to DL-3794, DL-3810 to DL-3818), his answers in `recaps/pull-19-post-deploy/recap.mdx` §7, and his verdicts in `recaps/side-chat-vs-query/recap.mdx`;
- the Loom PRs merged since pull 19 that changed a ruling's subject (#725, #726, #729, #731, #733, #714, #701).

[Appendix E](e-rulings-coverage.md) has one row per inherited ruling (R1 to R208, C1 to C5, D1 to D27; 240 in all), each with the trial line that must survive the merge, and a gate reviewer ticks the rows. Rulings that are new this pull are in the last two groups here, not in Appendix E. DL numbers DL-4007 to DL-4056 are S0's; a Superseded deletion without one is a DL row in the deleting session's range.

How each file is marked:
- **Conflicted (B.n):** the hunk's resolution must keep what the ruling names. `[L c@N]` means the line is only on Loom's side of the hunk opening at line N.
- **Touched:** upstream changed the file this week and git merged it without a marker, so S2 and Gate 2 judge any change there against the ruling, not against upstream's side.
- **Upstream only:** upstream changed the file and Loom has no delta in it.
- **Not touched:** upstream did not change the file between `349fb6fb16` and `a2c6aa2394`.

Trial lines are in the mid-merge tree (`t3-42fbcd96-pull20-trial`). The sessions are named as in §2: S1 lead, opening; S1 core lane; S1 pi lane; S1 web lane; S1 platform lane; S1 lead, closing.

**Merge mechanics**

- **Lockfile:** take upstream's `pnpm-lock.yaml` (42 hunks, B.1). Resolve `pnpm-workspace.yaml` and the manifests per B.1, then run `vp i` until a pass leaves the lockfile unchanged (DL-1220). Never hand-merge it. S1 lead, opening.
  - **The merge drops no Loom dependency line by accident:** all 197 Loom-added lines in the changed manifests and `pnpm-workspace.yaml` are in the trial. Two go on purpose before the first install: Loom's `allowBuilds.protobufjs` (a duplicate key since #61862) and its inert `"@google/genai": false` (DL-4008), and upstream's pi `devDependencies` line in `packages/provider-pi/package.json`, so pi is listed once (DL-4009).
  - `minimumReleaseAge: 0` stays (trial l.146, outside hunks).
- **Bundled pi is 1.10.0 with its patch (amended, #729, #733):** keep Loom's pin (trial `pnpm-workspace.yaml` l.48, B.1 `c@41`) and its one patch line (l.314, `c@311`). Pi still spawns from that bundled, patched copy only if `config: effectiveConfig` moves inside upstream's lazy `create` in pi's `driver.ts` (DL-4015; S1 pi lane; Gate 1 reads).
- **`onnxruntime-node`: one build per process (DL-3511):** `"@huggingface/transformers>onnxruntime-node": 1.31.1` stays under `overrides` (trial l.237 to 238, outside hunks). Still needed: `@huggingface/transformers` is Loom's dependency only.
- **`Migrations.ts`:** upstream verbatim (upstream only). Upstream adds **138 to 173** and **edits 134** (#58296: paging order only; the cockpit's data matches a fresh install's).
  - **Loom's head is 1078** (`1078_ClearLooksWedgedFlags.ts`, #701; trial `LoomMigrations.ts` l.93). No new fork migration this pull.
  - **Upstream's CJK message index stays (DL-4042):** 163 (#59700) adds `orchestration_v2_message_cjk_search` and five triggers that fire only for messages with CJK letter pairs (1 of the cockpit's 181,726). Loom's 1065 does not drop them, and no Loom migration is added this pull; a follow-up measures the write cost.
- **Both migration ledgers run when either is behind (DL-3513, DL-4017):** Loom's clause (`|| (yield* hasPendingLoomMigrations())`, trial `Sqlite.ts` l.133, Loom's side of B.5 `c@124`) goes into upstream's new `temp_store = FILE` block (#57965), and Loom's stale `temp_store = MEMORY` line is dropped. S1 platform lane; Gate 1 reads. This deploy does not prove it live, because upstream's own ledger is behind and opens the gate; S3's boot of a home at 173 / 1077 is the proof (DL-4040).
- **A database from before pull 9's ledger split is refused (DL-3631):** stands, no code.
- **`UPSTREAM_BASE`:** S3 sets it to `a2c6aa2394b46c8830c8734fe9123af3617a30bf` (now `349fb6fb16`, not touched).
- **`routeTree.gen.ts`** is regenerated at the close under the web plugin's options (DL-3037; not touched upstream). S1 lead, closing.
- **Files that cannot carry a `// loom:` marker (amended, #733):** pull 15's list, less the three recorded Pi transcripts #733 removed with patch 0001. Every listed path exists in the trial. `apps/server/src/provider/model-manifest.json` is still listed though Loom has no delta in it now; harmless, and pruning it is a follow-up.
- **`agentContextBudget.json`** (B.4 `c@2`) takes upstream's values: **6,972 / 8,763 / 65,189**. S2a re-measures `mcpToolListJsonBytes` (DL-1654) and records the figure; no expectation is given, because Loom's tool list lost `thread_fork` (#731) and gains nothing from the withheld widget tools (DL-4011).
- **Translation (amended: the exclusion moves):**
  - The catalogues are upstream's, verbatim, and Loom never runs `i18n:generate` (DL-2416).
  - **The translation-lint exclusion for Loom's own files (DL-2023) re-homes (DL-4010):** upstream moved the rule into `export const untranslatedCopy` (trial root `vite.config.ts` l.316 to 331), and B.1 `c@912`'s upstream side is `untranslatedCopy,`. Take that line, and put Loom's comment and its 11 globs (trial l.929 to 940) into `untranslatedCopy.excludeFiles`, marked. S1 lead, opening; Gate 1 reads.
  - Rule I18N's wrapped form is upstream's current General Translation form (#54122).
- **`check:changed`'s i18n step stays off (DL-3013, DL-3033):** intact at trial `scripts/check-changed.ts` l.650 to 651 (now touched, not conflicted).
- **Loom's gates follow upstream's one check (DL-3507):** `vp run check` everywhere a Loom line names a check (trial `scripts/ship.ts` l.242; root `package.json` l.40, B.1). "Types are clean" is `vp run check` for the tree, or `vp run check <paths>`. S1 runs no check on the half-merged tree; the closing lead records the first one.
- **Upstream's mock ban, with Loom's existing mocks grandfathered (DL-3508, amended by DL-4046):** Loom's list is read at trial root `vite.config.ts` l.639 (outside hunks). The ban now covers test kits (#56221) and upstream emptied its server allowlist (#55477): four Loom harness paths join Loom's list as S2a's first step, and a Loom `Layer.mock` in an upstream test is replaced by the real Loom layer or a narrow `Layer.succeed`, or dropped under Rule T, by the session its zone row names.
- **Loom's Effect diagnostics take upstream's suppression form (DL-3509):** no `@effect-diagnostics` comment is left on `main`; any that comes in a Loom line this pull is rewritten the same way.
- **React Compiler** (no `useMemo`/`useCallback` in web files, DL-1273), **Effect reasons** (DL-1605) and **the jsdom allow-list** (12 entries, trial root `vite.config.ts` l.11 to 24, used at l.650 and l.659) are unchanged.
- **Catch-up merges are standing steps (DL-3003):** S3 opens with one, and there is a final one plus `git ls-remote origin refs/heads/main` immediately before the shipper (§9).
- **Rule T, under Carl's keep bar (DL-3512, DL-3817, DL-4047):** Carl: "I never *intentionally* wrote those test files - so we should consider whether those test files are actually valuable." A Loom test case is kept only when it is the only test of a Loom behaviour that matters and it survives upstream's reorganisation cheaply; a drop of such a case is named in its zone row, never silent. This pull's application is §7.1, "Rule T". **PR #727** lands before S1 opens or after the pull ships, never between (DL-4007); every zone row it touches carries both outcomes. It deletes four of pull 19's five re-homed tests (DL-3673).
- **Upstream's project-index query-plan cases stay dropped (DL-3572):** Loom's one-line notes in `ThreadSearch.test.ts` (B.3 `c@199`, `c@700`) stay; upstream's cases that read 069's index go with it. S1 pi lane.
- **Procedure carried from pull 19:** every session stops below 15 GB free on `/` (DL-3536); S4 confirms one Replay (dev) turn before relying on free turns (DL-3535); the hand-back eval runs after S3 with **55 cases**, on the default model without `--agents-md`, and the cases that fail or flap by design in that mode are named in `eval-summary.md`'s header (DL-4045); the two host-only `PeerLinks.test.ts` cases are tolerated and named (DL-3748, issue #719 item 5); the `agentEnv.loom.ts` test setup (#685) stays beside upstream's `i18n.ts` (root `vite.config.ts` B.1 `c@381`, a union; S1 lead, opening).

**Agents: tools, prompt text, model-read files**

- **Tool exposure (amended):**
  - **`thread_fork` is retired (#731):** Carl accepted retiring the held fork tool (side-chat recap, item C). It is gone from `families.ts`, and pi's `forkThread` is upstream's again: no session brings back Loom's O3 cut (`piThreadForkPath`, `forkCallPath`) from an older Loom side.
  - **Upstream's phone widget tools are withheld (DL-4011):** `HomeWidgetToolkit` (`t3_widget_set`, `t3_widget_list`, `t3_widget_delete`; trial `apps/server/src/mcp/toolkits/homeWidgets/tools.ts` l.55, registered in `McpHttpServer.ts` l.1658) is in none of `families.ts`'s lists, so it is not withheld by construction. It joins `UPSTREAM_WITHHELD_TOOLS` (S1 core lane, an unmarked edit; §8.1 recommends withhold). The hand-written list in `families.test.ts` is S2a's.
  - `UPSTREAM_WITHHELD_TOOLS` (trial `families.ts` l.151 to 172, not touched) still takes `OrchestratorToolkit` and `ThreadToolkit` whole, so **`t3_thread_force_stop` and `t3_thread_group` stay hidden** (Carl, DL-3791: "Review 6 · t3_thread_force_stop: keep it hidden from Loom's agents → accept"; DL-3792: "Review 7 · t3_thread_group: keep it hidden from Loom's agents → accept").
  - `WorkflowToolkit` stays withheld (DL-2612, l.167). The nine pinned PR tools stay (DL-2418, l.116 to 127). Issue, feedback, theme and message tools stay withheld (DL-2416, l.162 to 165), so agents do not get `t3_feedback`.
  - Loom threads keep the capability set `["workstream", "pull-requests"]` (`loom/workstream/consult.ts` l.190; `ProviderSessionManager.ts` l.888, B.3 outside hunks).
- **A Loom child may watch its own PR (DL-471):** intact at trial `PullRequestWatchService.ts` l.161 (touched). The reactor's DL-474 parameter is intact beside `"moved"` (`PullRequestWatchReactor.ts` l.644 to 650; l.996 is Loom's side of B.3 `c@995`; S1 core lane).
- **Pi's system prompt gets no orchestration, PR-linking or browser text (DL-905, DL-3517, re-homed by DL-4012):** upstream moved pi's MCP extension out of the template string in `mcpExtensionSource.ts` into a real file, `packages/provider-pi/src/server/mcpExtension.ts` (#61862), which merged with **none** of Loom's lines: its `before_agent_start` (trial l.841 to 850) adds `ORCHESTRATION_INSTRUCTIONS`, `PULL_REQUEST_LINKING_INSTRUCTIONS` and `BROWSER_INSTRUCTIONS`. Loom's nine edits are ported into `mcpExtension.ts`: the empty system-prompt hook, withheld tools staying hidden under their `mcp__t3_code__` alias, Loom's per-tool prose, `post()` over `node:http`. Resolving `mcpExtensionSource.ts`'s three hunks alone compiles and drops all of it. S1 pi lane; Gate 1 reads.
- **Upstream's sender note is skipped for pi (DL-2074, DL-3515, amended by DL-4025):** `restartSteerPrompt.ts` (B.3 `c@22`) reads the driver from upstream's `session` input, and Loom's `senderNote` flag goes; `ThreadLaunchService.ts`'s `linkedSender` lines are upstream's own now (#56853), and only Loom's `loom` field stays. The steer path is intact at `ProviderTurnControlService.ts` l.449 (touched). Without it, every pi message from another thread carries two author labels. S1 core lane.
- **Pi hand-offs carry no `t3_thread_read` pointer (new, DL-4043):** the `t3_thread_read` recipe is dropped, marked, from the two lines of `ContextHandoffService.ts`'s `withContextSources` that add it (#55802, #58239; an early return would leave unreachable code, which lint rejects) (issue #599). S1 core lane; Gate 2s reads.
- **Background-job messages are not marked for display (Carl, DL-3793; retires DL-3518):** Carl: "Stop marking them, and remove the filter". `backgroundJobs.ts` l.226 and l.306 send `display: false`; `packages/provider-pi/src/server/adapter.ts` carries no `loom-bg-job` filter, and no session brings it back from an older Loom side.
- **Pi's turn end and open tool calls (DL-3571):** pi's turn end closes only the calls upstream does not keep open (provider-pi `adapter.ts` l.2361, Loom's side of B.4 `c@2355`). S1 pi lane; Gate 1 reads.
- **A model writing a tool call is activity (#714, DL-4013):** provider-pi `adapter.ts` l.2765 (`loomHooks.toolCallWriting(…)`, outside hunks) and `loomAdapterHooks.loom.ts` l.65, l.89. The heartbeat no longer returns before upstream's streamed-tool-call branches (#58583). Without it, Loom's stall check flags a thread whose model is writing a long tool call. S1 pi lane.
- **Loom's session composer is supplied at the production root only (DL-3688, DL-3745):** trial `runtimeLayer.ts` l.478 to 481 (touched): `Layer.provide(LoomSessionComposerLive)` below the cleanup provide and above `Layer.provideMerge(layerLeaves)`. Gate 2s reads the order; `runtimeLayer.loom.test.ts` guards it.
- **Model-read text:** no role, addendum or Loom tool prose changes in meaning this pull. Upstream's re-described tools reach pi as upstream wrote them.
- **`AGENTS.md` (amended, #726):** under DL-4044, `AGENTS.md` is `HEAD`'s whole file (`git show HEAD:AGENTS.md > AGENTS.md`), because one upstream line merged silently at trial l.98. `HEAD` is #726's trimmed text (Carl, DL-3813: "…it seems that if the same behaviour if the same-ish behaviour can be achieved with a reduction to agents.md, then we should do it."). Upstream's prose is not taken, and the English-only sentence stays out (Carl, DL-3812: "Review Leave the UI strings sentence out of AGENTS.md and close #597 → accept"). Gate: `git diff HEAD -- AGENTS.md` is empty. S1 lead, closing.
- **Text generation stays on pi through the hub (DL-2072):** `disableExtensions: false` and the dialog cancel are intact at trial `textGeneration.ts` l.88 and l.145 (now not touched); `status.ts` l.224 (touched).
- **Bundled pi updates stay manual-only (DR-11):** upstream's resolver refuses a `node_modules` path (`packages/provider-pi/src/server/maintenance.ts`, not touched). Loom's `maintenance.loom.test.ts` pins it; #727 deletes that test, after which upstream's refusal is the only guard.

**Unchanged, intact in the trial** (each Loom line named here is present in the mid-merge tree)

- **Standing settings defaults (DL-913):** `autoResumeLimitedThreads: true` (trial `contracts/src/settings.ts` l.1609); pi enabled by default and never in the disabled list (DL-84; l.2052, l.2059); the allow-list model fields (`settings.ts` l.406, `shared/src/serverSettings.ts` l.535 to 536, web `modelSelection.ts` l.132, with DL-3603's kept model at l.138 and l.149); `contextWindowMeterEnabled: true` (`settings.loom.ts` l.126). `settings.ts` is conflicted (B.9), all of these outside its hunks.
- **`builtInDrivers.ts` is Pi-only:** the registry (trial l.32, `[PiDriver]`) is outside B.4's `c@1`, which is imports only. Loom's import lines take upstream's new `…/server/driver` subpaths (Rule E, #50768). S1 pi lane.
- **Thread search keeps Loom's index (1065) with upstream's surfaces:** `rebuildThreadSearchIndex` stays after upstream's rebuild in `DatabaseMaintenance.ts` (trial l.401, Loom's side of B.5 `c@400`; S1 platform lane). **No test guards it:** #670 was closed unmerged (DL-3794), so Gate 1 reads `c@400` each pull. DL-2523's `Omit` is at `ThreadSearch.ts` l.970.
- **Rollup and the cold-shell join (DL-1715, DL-1650):** `ProjectionStore.ts` (now B.3, Loom lines outside its hunks; S1 core lane), with deferred writes flushed before Loom's hook (DL-3675, `touchesLoomProjection` l.3258). `ShellStream.ts`'s DL-1404 lines (l.43, l.324, l.329; now touched): Gate 2s reads.
- **`PreviewView` annotation survives unmount (DL-1214):** trial `PreviewView.tsx` l.125, l.244 (now touched).
- **"Star on GitHub" toast hidden (DL-1725):** trial `useComposerSend.ts` l.1885, with DT-67's title keep (l.1792) (touched).
- **`/handoff` and `/retro` stay prompt-start only:** the send-time intercept (`useComposerSend.ts` l.957) and the anchored regex (`composerIntercepts.ts` l.45, not touched).
- **Loom children open by navigation, not beside their parent (DL-2412, DL-2413, DL-2400, DL-3519):** the guard in `openSideThread` (`apps/web/src/lib/sideChatPane.ts` l.89, not touched), and the old sites (`ThreadRelationshipsControl.tsx` l.1007, `useThreadLifecycle.tsx` l.534, both touched). Any new upstream entry point that opens a side thread without `openSideThread` is an S1 web lane read.
- **Loom's SQL statement-span opt-in stays (DL-2505):** trial `Observability.ts` l.19, l.83 (not touched).
- **Comment-prune collateral, quarantine, cockpit worktrees trusted via host config:** as pull 15 (not re-measured).
- **Not superseded, both kept:**
  - Loom #527 (a finished root settles at its outcome time once its PR is known not to be open), beside #41116: trial `ThreadSettlementService.ts` l.444 to 452 outside hunks, and `.filter(awaitsLookup)` at l.556, Loom's side of B.3 `c@555`, ahead of upstream's new branch-or-PR filter. S1 core lane.
  - Loom's auto-settle race guard: `Orchestrator.ts` l.18950 (B.3, outside hunks).
  - `KeepAwake`'s polkit latch (#668): `holdUnlessRefused`, trial `KeepAwake.ts` l.163 to 182 (Loom's side of B.5 `c@162`) and l.388 (`c@387`). S1 platform lane. Whether to keep it at all is a follow-up for Carl, not a §8.1 row.
- **Setup scripts for agent-asked worktrees follow upstream (#42386):** `WorktreeMcpService.ts` upstream only.
- **Thread handoff and "Continue on another machine" stay as upstream ships them:** `apps/server/src/peer/handoff/` holds no Loom line; upstream's environment agent tools stay withheld.
- **Re-imported provider thread ids take Loom's digest form:** `deriveId` at trial `IdAllocator.ts` l.212 to 307 (now not touched), with the test's 44-character bound (DL-3670, `IdAllocator.test.ts` l.17, l.34). Open PR #727 edits `IdAllocator.ts`.
- **Terminal cycling and DL-2670's order (amended, DL-4020):** upstream's keybindings are taken (DL-3786); Loom #665's ordering is rebuilt on upstream's renamed fields and its write-back of raw file entries (#57904, #57905) in `apps/server/src/keybindings.ts` (Loom's side of B.5 `c@616`). The precedence lines in `packages/shared/src/keybindings.ts` (l.83, l.173) are touched and intact. S1 platform lane.
- **Sidebar:**
  - Search results stay open after opening one (#30278): `clearThreadSearch()` is called only from the Escape handler and the clear button (`Sidebar.tsx` l.1879, l.3994). Loom's archived-root and sub-thread rows feed upstream's `searchResultKeys` and `highlightSearchResult`, and Loom's own highlight code is Superseded (DL-4036). S1 web lane.
  - **A lost connection outranks Loom's attention label (#25471), amended by DL-4035:** Loom's attention-flag override goes inside upstream's `resolveSidebarThreadStatus`, after its connection check, so Ctrl+Tab's switcher shows it too; unfinished sub-threads still read "Waiting". Loom's flag labels take upstream's filled icons and the `icon: null` carry is retired, on web and phone. Loom's lines are on Loom's side of `SidebarThreadRow.tsx` B.8 `c@1149` (51/13). S1 web lane (web), S1 platform lane (phone); Gate 1 reads.
  - The green and red `+N −N` stays off the card (#42576): upstream's default layout has no diff item (`packages/shared/src/sidebarRowLayout.ts` l.49 to 62); nothing Loom carries.
  - Side threads nest under their host and flagged threads stay in the inbox: the nesting rides on `partitionThreadList` (`Sidebar.tsx` l.781); the project-sort half is in "Re-homes this pull".
- **Phone:**
  - Loom's monospace text follows upstream's font setting (`WorkstreamBadge.loom.tsx` l.96, l.154; `ShelllessSearchResultRow.loom.tsx` l.84; not touched).
  - Loom's row badges, waiting-question line and attention labels ride on upstream's row: see "Re-homes this pull" (both files were renamed, DL-4038). The phone's "Asked N ago" is Superseded by upstream's `askedAgo` (DL-4027; S1 platform lane).
  - The Workflows tab is as shipped.
- **Files and panels:**
  - Rendered `.md` previews take upstream's renderer with Loom's `BleedFrame` (trial `FilePreviewPanel.tsx` l.1518 to 1614, now touched); Loom's `.mdx` renderer and 8 MB read stay (l.1514 to 1580; `projectFilesQueryState.ts` l.25, l.86).
  - Loom's wrapped base label in the Changes row (#627, `GitActionsControl.tsx` l.1817 to 1830, touched).
  - Timeline rows stay unclipped (`MessagesTimeline.tsx` l.128, B.6 outside hunks).
  - Folder memory stays narrowed to Changed only (#607): `FileBrowserPanel.tsx` l.89 to 90, l.214, l.246 to 251 (B.7). Pull 19 named `fileTreeExpansion.ts`, which carries no Loom line.
  - Both scroll memories stay (`previewPosition.ts`, `rememberedScroll.loom.ts`, not touched).
  - The right panel: storage version 18 (below); no `toggle` action (DL-3601); the Diff panel follows the review through `routedThreadRef` and `loomFollow` (`DiffPanel.tsx` l.302, l.337 to 338, outside hunks; DL-3600). **Markdown base directory (amended, DL-4033):** `FileMarkdownPreview.tsx` is upstream's whole file, Loom's `.mdx` renderer points at `fileMarkdownBaseDir`, and Loom's `documentBaseDir` goes (reverses DL-3602). S1 web lane.
- **Docs:** `docs/internals/glossary.md` stays Loom-owned (DL-2504); Loom's lines in `00_development.md` (l.5, l.52, l.87; now touched) and `04_observability.md` (l.24, l.51); `.coderabbit.config.ts` taken and inert; `docs/dev-site-testing.md` keeps `127.0.0.1` (DL-3035, l.112).
- **Server test follows from pull 19 (DL-3670 to DL-3690):** each Loom line in an upstream test stays where it is, marked: `PullRequestWatchReactor.test.ts` one root per project (l.673, l.1141); `GitWorkflowService.ts`'s `remoteStatuses` (B.5, l.84 to 746); `LoomMigrations.test.ts` (l.405, l.618); `cliproxyApi.test.ts` (B.4); `askUserQuestion.test.ts` (l.180, l.240); `ws.test.ts` (B.3, five hunks; S1 pi lane); `isolatedCheckout.ts`'s `orDie` (l.39). Moved by git with their files: `apps/server/testkit/ProviderReplayHarness.ts` (l.22, l.246, l.282) and `AcpAdapter.test.ts` (l.4081).

**Re-homes this pull** (Appendix D has each; the owning session edits outside markers, marked)

- **Pi's MCP extension:** see "Pi's system prompt gets no orchestration, PR-linking or browser text" (DL-4012; S1 pi lane).
- **Loom's shell-wire `omission` and the goal-only cache write (DL-3230) move to `environmentShells.ts` (DL-4021):** #57524 moved the client's shell state out of `packages/client-runtime/src/state/shell.ts` into `environmentShells.ts`, and B.9 `c@30` is 1,320 Loom lines against 3. Take upstream's side of both `shell.ts` hunks, then make Loom's five edits in `environmentShells.ts`: `loom: true` in `omission` (@1183), `snapshot.goals === lastPersisted.snapshot.goals` in the persisted-snapshot check (@339), the unsequenced-item routing (@607), and the imports. Without the second, a goal edit never reaches the saved thread list after a resume; its only test is dropped, so Gate 1 and S4 carry it. S1 platform lane; Gate 1 reads.
- **Side threads nest under their host when the sidebar sorts projects (DL-4037, R139):** upstream deleted `sortSidebarV2ProjectGroups` (#55593, #57149), so B.8's `o@1487` (55 Loom lines, upstream's side empty) is a move. Loom's `sidebarTopLevelThreads(…)` wraps `rawThreads` in upstream's `filterVisibleThreadListThreads` call, trial `apps/web/src/hooks/useSidebarProjectGroups.ts` l.77 (upstream only), the `visible` scope only. Without it, under the default project order, a project moves up when a document query or a `/handoff` drafter in it is its newest thread (read, not run). Dropping the hunk compiles. S1 web lane; Gate 1 reads.
- **The translation-lint exclusion goes into `untranslatedCopy` (DL-4010):** see Translation.
- **Phone rows (DL-4038):** `thread-list-v2-items.tsx` is now `thread-list-items.tsx` (Loom's badges l.1620 to 1621, Loom's side of B.10 `c@1617`; attention labels l.196, l.345; move-to-project gate l.174, l.1732), and `threadListV2.ts` is now `threadList.ts` (Loom's status wrappers and search item kinds take upstream's post-"V2" names). S1 platform lane; Gate 1 reads `threadList.ts`.
- **The wire benchmark (DL-3142)** is now `apps/server/benchmarks/wireTransferBenchmark.integration.test.ts` (B.5), with `loom: false` at l.103 to 110. S1 platform lane.
- **The foreign-home guard moves inside `saveIndexRefresh` (DL-4018):** see "Foreign-home guard on every checkout mutation".
- **"V2" dropped from adapter names (#55591, DL-4016):** Rule E in every Loom file: production files in S1 (the pi lane, and `fileChangeViewFixtures.tsx` in the web lane), tests and test kits in S2a.
- **`sender-note.loom.story.ts`** moved with upstream's stories to `apps/server/stories/` by git's directory-rename detection; it is dropped, with S2a's one-off proof run (B.3).

**Carl's rulings from pull 17, restated**

- **Children settle when they hand back, with a Loom guard (DL-2721):** `settleView` in `Orchestrator.loom.ts` l.461 (not touched), called through `loomSettleBlockers` in `ThreadSettlementService.ts` l.59 and l.444.
- **The "N changed files" card stays gone (DL-2722):** `ChangedFilesTree` is absent from the trial.
- **Usage asks once for Pi (DL-2723):** unchanged.
- **Delete is permanent (DL-2720):** unchanged. Loom's own records of a deleted thread are issue #636, open PR #708, held until the pull ships; it takes migration 1079 after the pull.
- **Loom's sidebar pills ride with the Provider item (DL-2726):** `SidebarThreadRow.tsx` l.1185 (Loom's side of B.8 `c@1149`) and l.1881. Their own editor items are open PR #705, held until the pull ships.
- **Durable workflows taken as shipped, off (DL-2727):** `workflowsEnabled` default `false` (trial `settings.ts` l.1633).
- **The README's unofficial-fork sentence (DL-2728):** `README.md` l.5 (now not touched).
- **Newer `main` PRs ride with the pull (DL-2415, DL-2725, DL-2729):** #722 to #733 are in the base; so is any PR a catch-up merge brings, each named in its DL row and in `deploy.md`.

**Carl's rulings from pull 18, restated**

- **Pi keeps its 30-minute idle release (DL-3251, DL-3514, DL-3676, DL-4023):** `checkWhenIdle` takes Loom's per-thread timeout as its **fifth** argument (`ProviderSessionManager.ts` l.755 to 765; l.760 and l.2183 are Loom's side of B.3 `c@759`, `c@2180`). S1 core lane, with the pi lane's adapter side. Loom's short value stays (`cacheRetention.loom.ts` l.30, `sessionComposerLive.ts` l.356; not touched), because removing it changes what its test asserts.
- **"Move to project…" taken as shipped, with a Loom refusal for a root with sub-threads (DL-3252, DL-3521):** **the server's refusal is now inside a conflict**: `ThreadWorkspaceService.ts` l.216 to 220, Loom's side of B.5 `c@215` (S1 platform lane); Gate 1 reads. The client gates: `state/threadWorkspace.ts` l.94 (`c@92`), `ThreadWorkspaceDialog.tsx` l.45, l.57, l.90, `useThreadActionMenu.ts` l.107, `Sidebar.tsx` l.3546 (all B.8, Loom's side; S1 web lane); `ChatView.tsx` l.1492 (B.6, outside hunks); phone `CommandPalette.tsx` l.63 to 70 (B.10 `c@62`), `ThreadWorkspaceSheet.tsx` l.82 (`c@81`), `thread-list-items.tsx` l.174, l.1732 (S1 platform lane). Shared logic: `hasLoomChildren` (`client-runtime/src/state/loom/workstream.ts` l.31).
- **Settings → Tools: make pi read it (DL-3253; now in discussion, DL-3811):** Carl: "I'll check with the thread that built it directly - can you link me to that thread". The build is on branch `t3/pi-use-settings-mcp-servers` (`49f800a6c9b`, 8 Dec, unmerged); issue #720. Nothing in the merge. Upstream changed what shows the page: it appears when the MCP gateway is on, an agent's server is turned off, or any server is configured (`hasToolsSettings`; `useAvailableSettingsSearchItems.ts` l.34, touched), and #61475 adds the page to both phone apps. Upstream still says "Muse Code and Pi aren't supported yet" (`docs/user/tools.md` l.109 to 110).
- **Deploys build only the server and web app (DL-3254):** `~/loom-releases/deploy.json`'s `build` is `pnpm exec vp run --filter t3 build`; `t3#build` exists at the target (`apps/server/vite.config.ts` l.96 to 98).
- **Second phone app: watch, and prepare where natural (DL-3255):** watched this pull: the store workflow still builds `apps/mobile` (`mobile-eas-production.yml` l.61, l.168), `apps/mobile-nitro` still ships as `com.t3tools.nitrotrial` (`mobile-nitro-cd.yml` l.4), and had 294 commits this week against `apps/mobile`'s 287. Loom has 0 lines in `apps/mobile-nitro/src`. New Loom phone logic goes in `packages/client-runtime` where natural. **`apps/mobile-nitro` is inside the check and the install, not Loom's build** (restated): `vp i` installs it and S2b runs `vp run check` on it and records the result (a failure of upstream's own there is a DL row, not an edit), while the deploy and the APK build use only `apps/mobile`. The standing check lives on issue #607.

**Carl's rulings from pull 19 and after**

- **Escape stops a running agent, taken as shipped (DL-3527, DL-3785, amended by DL-4051):** Carl: "Review 1 · Escape stops a running agent: take as shipped, with the three Loom overlays fixed → accept". The three Loom handlers keep `preventDefault` (`MdxPlanAnnotationLayer.tsx` l.1287, `questionRefs.tsx` l.197, `GrowthView.tsx` l.78; not touched). After this deploy Escape typed in the message box also stops a running turn (#56736, #56737), taken as shipped under DL-3786; this retires DL-3767's "never stops from the message box" (pull 19 follow-up row 44). Read, not run, until S4.
- **Upstream keybinding changes are taken as shipped (DL-3786):** Carl: "I'm really not attached to loom's keybinds - I have in never requested or set a specific keybind (other then ctrl/cmd+enter on the composer). So generally speaking, unless there's something serious that I should be aware of, we should just accept upstream keybind changes." A keybinding change is not a §8.1 row unless something serious rides on it; a Loom handler that must not double-fire is still merge work. His one shortcut is Ctrl/Cmd+Enter in the composer (#49032). The Mac Usage-page keys (#54942) stand. DL-3786 asked for this rule in `docs/upstream-sync/README.md`; until it is there, this bullet is its home.
- **The Subagents tab keeps a root's sub-threads listed (DL-3526, DL-3788):** Carl: "Review 3 · The Subagents tab: keep a root's sub-threads listed → accept". Thread groups stay off (`threadGroupsEnabled` default `false`, trial `settings.ts` l.1631).
- **Node 26.14.0 on the host (DL-3790):** Carl: "Review 5 · Node 26.14.0 on the cockpit machine: upgrade now → accept". Upstream still pins 26.14.0 (`package.json` `engines`); nothing to do.
- **Phone checks move to an Android emulator (DL-3810):** Carl: "Let's make the changes that we need to make to the VM to install the android emulator to actually test these.  Then we can do a reboot." Not in place yet (no `/dev/kvm` on the host until Carl runs a script that restarts the VM), so the phone checks are for an agent on the emulator once it runs, or for Carl on his phone (issue #721).
- **Converge on upstream: a lean, not a standing ruling (DL-3816):** Carl: "Should we just make them consistent - a number of differences like this are just me developing a semantically similar concept prior to upstream developing it, and having slight different approaches". S1 converges only where what Carl sees does not change, or where upstream's replacement is plainly equal and the Loom lines sit inside a conflict anyway; a convergence that changes what he sees or removes a behaviour is a follow-up ("Carl's call" or "agent work after the deploy"). PR #725 built his four answers: the open-questions rail took numbered rows (row 18; since reversed by upstream, see "The question card"), Quote is one step on Loom's comment card (row 19), Loom's git-status poller takes upstream's idle back-off (row 28; `VcsStatusBroadcaster.ts` l.55, l.1044 to 1122, touched; its test in B.5 `o@168`, `c@222`), and the Goal entry has an icon only where its neighbours do (row 36; `sidebarGoalActions.ts` l.55).
- **Loom's tests (DL-3817):** see Rule T.
- **Side chat and Query: keep both; the held fork retires (DL-3818, closed by DL-4049):** Carl raised it on 16 Dec: "A big thing that I've noted, is that upstream implemented a "ask in a sidechat" - this seems to duplicate the fork to chat that I already have (at least the intent, if not the mechanism) - so we should assess deprecating my version". He ruled the same day in `recaps/side-chat-vs-query/recap.mdx` §5, which records: "Accepted: keep Query alongside side chat"; "Accepted: leave upstream's side chat on"; "Accepted: retire it as a separate change" (the held fork, done by #731); "Accepted: keep consults, `/handoff`, `/retro` and forked children"; and for the middle path, "Not answered; takes the recommendation" (Query stays on its own mechanism). Upstream's `/fork` (#56335) is taken as shipped.

**Behaviour decided in pull 18, restated**

- **Snoozed finished Loom roots settle (DL-3015):** Loom's finished-root rule (trial `ThreadSettlementService.ts` l.304) runs before upstream's `isSnoozed` check (l.314). Upstream's new clause in `isAutoSettlementCandidate` (l.232 to 236) excludes a thread kept active unless it is snoozed, and does not change the order.
- **The thread list's shared model (#48707):** Loom's nesting and inbox rule ride on `partitionThreadList` (`Sidebar.tsx` l.781); the phone side is re-homed (DL-4038).
- **The shell wire:** Loom's row fields are named in the wire policy (`orchestrationV2ShellWire.ts` l.129 to 130, touched) and in the contracts (`orchestrationV2.ts`, B.9); `loom: true` re-homes (DL-4021).
- **Search: the project chip keeps its own Loom scope field (DL-3012):** `client-runtime/src/state/loom/threadSearch.ts` l.101 to 128 (not touched).
- **Right-panel storage version 18 (DL-3016):** trial `rightPanelStore.ts` l.181 (B.7, outside hunks). Upstream is still 17. Upstream's "one width in every thread" switch (#53406, off) is wired; off keeps Loom's per-workstream width (DL-4034; S1 web lane).
- **Preview tabs (#49834)** taken as shipped; Loom's openers keep kept tabs (`upsertFileSurface`).
- **Read aloud (#35910)** taken as shipped, off.
- **Cmd/Ctrl+Enter in an idle thread sends and moves to the next thread (#49032)** taken as shipped; Carl's one named shortcut (DL-3786) (`packages/shared/src/keybindings.ts`, touched).
- **The Welcome page's provider order (#49783)** taken as shipped.
- **Restore an `export` an upstream file dropped when a Loom file imports it (DL-3009, DL-3051):** `decodeServiceState` (`cloud/serviceProtocol.ts` l.254 to 255) and `storageCleanupActivityAt` (`storageCleanup.ts` l.255), touched and intact. This pull's cases are `lostdecls-automerged.txt` and `loom-only-imports.md`. A deleted upstream constant is inlined, not restored.
- **Foreign-home guard on every checkout mutation (DL-2105, DL-3145, amended by DL-4018 and DL-4019):** **both guard files now conflict:** `CheckpointStore.ts` l.19 to 26, l.103 (Loom's side of B.3 `c@16`, `c@100`; S1 core lane) and `GitVcsDriverCore.ts` l.87 to 93, l.2198, l.2211, l.3517 (Loom's side of B.5 `c@86`, `c@2196`, `c@2210`, `c@3515`; S1 platform lane). Gate 1 reads each. The guard moves inside `saveIndexRefresh`, which upstream's status rewrite now calls from two unguarded places (DL-4018); upstream's batched `deleteCheckpointRefs` is taken and Loom's lock-retry variant is Superseded (DL-4019). Intact in touched files: `VcsStatusBroadcaster.ts` l.882, `serverRuntimeStartup.ts` l.37 to 40.
- **Dev copies never carry per-instance work (DL-3146, DL-3633, DL-4041):** `PER_INSTANCE_TABLES` and the `^(workflow|cluster)_` prefix (`threadTreeSlice.loom.ts` l.96, l.110, not touched); `migrate-dev-db.ts`'s `--root` on `memberIsVisible` (l.176 to 186). Migration 161's bucket table joins `TRIGGER_MAINTAINED_TABLES` in `loomMigrate.loom.ts`, with its test (DL-4041, S2a).
- **Usage (unchanged):** the hub reader (`cliproxyApi.ts`, touched); the `enabledSource` guard and no-redirect line (`UsageLimitSources.ts` l.484 to 518, now B.4); `retractUsageLimits` honours `published` (`managedProvider.ts` l.39 to 42, now B.4). S1 pi lane.
- **A run-less (V1-imported) source has no starting message (DL-3140):** `ProviderTurnStartService.ts` l.1891 to 1892, Loom's side of B.3 `c@1889`. S1 core lane.
- **Loom's own `t3` commands are feedback subjects; Codex replay ids reduce to their uuid (DL-3148):** `FeedbackReport.ts` l.230 to 245; `replay.ts` l.200 (both touched).
- **The wire benchmark measures upstream's shell wire with `loom: false` (DL-3142):** re-homed by git (above).
- **The web test environment answers `loom.threadShell` (DL-3176):** `apps/web/test/fakeEnvironment.ts` l.463 to 464 (touched).
- **A goal-only change reaches the client's saved thread list (DL-3230):** re-homed (DL-4021, above).
- **Follow-ups row 27 stays closed:** PR #684 moved the edit logic into `GoalTasksPanel.tsx` and `apps/server/src/loom/wsMethods.ts` (pull 19 named `goalTaskEdits.ts`, which #684 deleted); its RPC lines are intact (`RpcAuthorization.ts` l.279 to 288, `RpcInstrumentation.ts` l.305 to 310, touched).

**Behaviour decided in pull 19, restated**

- **Loom's batched git status (DL-1614, DL-2102, DL-2548, DL-3528), amended by #725:** one poll per repository, now with upstream's idle back-off (Carl's DL-3816 row 28).
- **Linked environments are always on (DL-3525); Loom's errors follow upstream's wording (DL-3143, DL-3636):** `LoomLinkClient.ts` reads `links.disabled` (l.92 to 93, l.101 to 102; not touched). **Pull 19's "nothing new leaves the machine" is amended (DL-4050):** the server's hourly check for a newer upstream release (#55829) is left as shipped; it is new traffic off the machine, but it can never stage a version, because Loom's are `100.*`.
- **Copied thread links open on Loom's own server (DL-3520):** `useActiveCopyReferenceTarget.ts` l.14, l.167, l.265 (touched) and the web palette's copy block (B.8).
- **Archive:** upstream's search box and filter, with Loom's nesting of children under their archived root (`archiveRowsOf`, `ArchivedThreadsPanel.tsx` l.48 to 49, touched; DL-3522).
- **Pop-out thread windows: desktop only, off** (`threadPopoutWindowsEnabled` default `false`, l.592); Loom's usage chip works in one (`useSidebarVisibleIfProvided`, `ui/sidebar.tsx` l.121, l.1052; DL-3702).
- **Voice and dictation as shipped (DL-3529).**
- **Labs consent:** `labsWarningAccepted` default `false` (l.559), so each browser and phone asks once.
- **Upstream's new settings take upstream's defaults (DL-913, DL-3538), amended by DL-4048:** background compaction for pi stays off (`backgroundCompactionEnabled` l.1641 to 1643). **"Prompt suggestions inert for pi" no longer holds:** "Suggest next prompt" runs for pi (#55495), on by default (`promptSuggestionsEnabled` l.1639); a §8.1 row. This week's other new fields take upstream's defaults; B.9's `settings.ts` rows list them.
- **Scheduled-task gate scripts as shipped (#50365):** Loom's `prompt_author_thread_id` sits beside `gate_script` in `ScheduledTaskService.ts` (B.3, l.273 to 283, l.499 to 511; S1 core lane). Upstream's 144 adds a send mode; the zone checks Loom's column reaches each new insert.
- **The merge queue as shipped (#53898).**
- **Quoting lines (amended, DL-4032):** the Diff panel's comment box is upstream's composer and store (#57049); Loom's 31-line copy of the old draft box is Superseded. Upstream's composer carries the same Quote action, so Quote stays one step, and Loom's author card still shares the draft as its question. Loom's Query and Comment on a rendered `.mdx` run beside it. S1 web lane; Gate 1 reads.
- **The question card (retired and reversed, DL-4030):** upstream reverted its question card from numbered rows back to radios (#55547), so pull 19's "numbered rows" ruling and its `OptionRadio` re-home are retired and the card is upstream's. Loom's open-questions rail, which #725 moved to numbered rows to match, now differs again; following it back is a follow-up. Loom's one-line summary and question age stay in `ComposerPendingUserInputPanel.tsx` l.282 (Loom's side of B.6 `c@277`; S1 web lane).
- **Upstream refuses messages to an archived thread (#53062).**

**New this pull, decided by doctrine or an earlier ruling** (S0's numbers; the zone files hold the rows)

- **PR #727's order (DL-4007):** before S1 opens, or held until the pull has shipped; never between.
- **Loom's token counts are Superseded by upstream's (DL-4014):** `loomTokens` gives way to #55788's `turnTokenUsage`; `UsageLedgerReactor.ts` gains a guard for `usageStatus: "unavailable"`. S1 pi lane.
- **`ws.ts`'s handler layers (DL-4022):** upstream's per-group handler layers (#56170) are taken; Loom's 36 lines go back in five places. S1 core lane; Gate 1 reads the provider-exhaustion overlay.
- **`t3 goal` and `t3 loom-migrate` become lazy CLI entries (DL-4024).** S1 core lane.
- **Loom's web callers of the deleted `useThreadShells` (DL-4026):** `workstreamState.ts` and `GoalTasksPanel.tsx` read every shell through a new Loom-only `apps/web/src/loom/threadShells.ts`; `ControlDigestRow.tsx` reads upstream's `useQuietThreadShells()` (B.8 LI-1). S1 web lane.
- **Relative times (DL-4027):** Loom's callers import from `@t3tools/client-runtime/relative-time`. S1 web lane (web), S1 platform lane (phone).
- **Loom's `!` thread menu (DL-4028)** becomes a web-only wrapper over upstream's shared trigger detector (#57744). S1 web lane; Gate 1 reads.
- **`ThreadMention` and the preview-annotation gate read their own atoms (DL-4029).** S1 web lane.
- **Terminal links (DL-4031):** Loom's three path patterns become marked exports in `packages/terminal-ghostty/src/links.ts`, imported by `chatPathScan.ts`. S1 web lane; the closing lead's `git rm`.
- **The deploy is one-way by hand (DL-4039):** release `8124321` refuses a database at 173 (#54688); roll-back is through `loom-deploy` only.
- **Pi hand-offs carry no `t3_thread_read` pointer (DL-4043):** see Agents.
- **`data-loom-keys` is Superseded by `aria-keyshortcuts` (DL-4052).** S1 web lane.
- **The two doubled imports that stop the web build (DL-4053):** Loom's line deleted in `OpenInPicker.tsx` and `FilePreviewPanel.tsx`. S1 web lane.

**Spent or retired, by name**

- **"Background-job messages stay out of pi's extension notices" (DL-3518):** retired by Carl's DL-3793 (above).
- **"The question card's options are numbered rows" and "Loom's rail keeps its radio":** both retired, the first by DL-4030 (upstream's revert), the second by #725.
- **"Escape typed in the message box never stops a turn" (DL-3767):** retired by DL-4051.
- **`fileMarkdownBaseDir` delegating to `documentBaseDir` (DL-3602):** reversed by DL-4033.
- **Pi patch 0001 (`0001-pi-cwd-override-rpc-resume.patch`):** retired by #733; open PR #698, which was to do this, is closed as superseded.
- **"`families.ts` and `families.test.ts` need no edit":** a pull 19 measurement; false this pull (DL-4011).
- **Pull 19's Superseded deletions**, all absent from the trial: Loom's `allowBuilds` `onnxruntime-node` lines (DL-3510), `ArchiveSearchInput` (DL-3522), `LoomClientSettingsPatchFields` (DL-3523), `RevisionImage` (DL-3524), the part-less `event:` id (upstream's UUIDv7 at `IdAllocator.ts` l.363; the `NodeCrypto` import stays for `deriveId`), the desktop `Manager.ts` comment (DL-3632), `Sqlite.ts`'s early return, `threadProjectGroup` (DL-3603), `rootIsVisible` (DL-3633), the right-panel `toggle` action (DL-3601), and the Rule T drops of #53201 and #53528.
- **Carl's one-off acts:** the two failed release folders deleted (DL-3814); the pull 17 and 18 recaps merged (DL-3815); the four small fixes (#682, #673, #685 merged; #670 closed; DL-3794); the `AGENTS.md` trims (DL-3813, done by #726).
- **Pull 19's catch-up reads (DL-3800 to DL-3804):** spent.
- **Every earlier spent line** (pull 18's Superseded list, "`pnpm ship` is untouched", mid-turn steer DL-1463, the watched restart, "Replay (dev) is unusable", follow-ups rows 6 and 8): stays spent; none came back.

**Converge candidates (DL-3816; flagged, not decided: each is a `follow-ups.md` row)**

- Loom's 30-minute short-retention idle value (`cacheRetention.loom.ts` l.30) equals upstream's pi idle timeout (#50837); its only job is what its test asserts.
- Loom's `deriveId` digest ids against upstream's bounded id form (#54685): Loom's job is stable ids for re-imported threads; open PR #727 edits `IdAllocator.ts`, so read it first.
- Loom's thread-search index (1065) against upstream's message search, which now finds two-character CJK words (163): Loom's index covers Loom's result kinds; whether upstream's could replace it is a separate study, not a merge question.
- The `model-manifest.json` line in `unmarkedsweep.allow`: Loom no longer has a delta there.
### 8.3 Findings that need no ruling now

Every follow-up S0 found is a row in [`follow-ups.md`](follow-ups.md); this
section does not repeat them. The nine open `post-pull` issues, against this
week's upstream (`docs/upstream-sync/README.md`, "The next pull's S0"):

- **None becomes merge work this pull.** Where an issue's file is in
  conflict, the fault sits outside every hunk or its fix is a PR waiting on
  Carl, and folding that into the merge commit would ship an unruled change.
- **#607** (four Loom carries to test for removal; the standing check of
  upstream's second phone app). All four are settled: Loom's preview scroll
  memory stays (it restores `.mdx`, Show changes and Edit to the same line,
  which upstream's does not; DL-2573); Loom's folder memory stays, already
  narrowed to the Changed-only view (DL-2575); the legacy thread-id lines
  went in pull 17; pi patch 0001 was retired by #733, so **PR #698 is
  superseded and is closed**. The issue stays open only for the standing
  check, which is read each pull (§6, "The second phone app and Home Screen
  widgets"): upstream's own `AGENTS.md` now calls `apps/mobile-nitro` the
  client that "will supersede" `apps/mobile` and ships nightly Android builds
  of it to testers, while the store build still comes from `apps/mobile`.
  Nothing Loom builds or ships has moved. Its item 5 bites again: upstream
  moves the server's headless Chrome from 158 to 159 ([`deploy.md`](deploy.md)).
- **#612** (the trace file holds about 20 minutes). Unchanged by upstream;
  its fix is open PR #679, which touches Loom-only files. Any check read from
  the trace after the deploy is read within 20 minutes of its event.
- **#613, #652, #721** (earlier pulls' checks that wait on a phone or an
  event). They stay issues. The post-deploy session re-reads them; this
  deploy can read #613 item 6 (a message steered into a running turn during
  a switch) and, if Carl runs the emulator script (§8.1 row 6), #652 item 2
  (the launcher's next restart) and the phone list. **#721 item 4 is not
  proved by this deploy** (DL-4040): upstream's ledger is behind, so its own
  clause opens the migration gate and Loom's 1078 runs regardless. Expect
  the ledgers to read 173 / 1078 afterwards; the proof of DL-3513 is S3's
  boot of a home at 173 / 1077, and its first live proof is the next deploy
  that ships only a Loom migration.
- **#635** (Loom's sub-thread and goal pills are not sidebar row-editor
  items). Its fix is open PR #705, a feature with three questions open to
  Carl. The zones keep today's placement. Upstream made row item ids a closed
  list this week (#45791), so #705's rebase after the pull needs two marked
  ids in `packages/shared/src/sidebarRowLayout.ts`.
- **#636** (Delete leaves Loom's records). Its fix is open PR #708, which
  Carl ruled "Ship as is" on 9 Dec. Its migration number is stale (1074 to
  1078 exist on `main`); it takes 1079 after the pull.
- **#719** (five small Loom faults after pull 19). Items 1, 2 and 4 are
  unchanged by upstream and outside every conflict hunk; they stay on the
  issue. Item 1 (a stop from the app no longer flags needs guidance) will be
  met more often once Escape in the empty message box stops a turn (§6,
  "Escape in the empty message box stops a running turn"). Item 3's
  `AGENTS.md` half was fixed by #726; the remaining stale check command is
  in another repository (a `follow-ups.md` row). Item 5 (two `PeerLinks`
  tests that fail only on this host) still holds: S2a and S3 list both as
  known host-only failures.
- **#720** (pi ignores the MCP servers on Settings → Tools; DL-3811, still
  in discussion). The approved build sits on an unpushed branch and shares
  one file with this pull, `docs/user/tools.md`. When it ships it meets pi's
  moved extension (DL-4012). Unchanged otherwise.

Carl's rulings since pull 19's runbook that this section's reader may look
for, and where they are: the side-chat assessment (DL-3818) is **ruled and
closed** (DL-4049, §8.2 "Carl's rulings from pull 19 and after"); the Android
emulator (DL-3810) is staged and waits on one script only he can run (§8.1
row 6); "converge on upstream" (DL-3816) and "Loom's tests" (DL-3817) are
applied through §7.1.
