## 8. Pre-rulings

### 8.1 Questions for Carl

Seven rows, against five in pull 18. Each is here because upstream changed
something Carl would see or because the act is his: a setting on his machine,
his word on a PR, or (by the README's rule) an agent tool upstream added.
Every row has a recommended answer, and **S1 starts under the recommended
answers: no row blocks S1.** "All as recommended" is a complete ruling. Rows
are ordered by what rides on them.

Who waits on which row, if Carl has not ruled when it is reached: S3 runs its
commands on a downloaded Node 26.14.0 without moving the host (§5.3's recipe)
until row 1 is ruled; S1 starts without the four PRs of
row 2 and they rebase afterwards; rows 3 to 5 are applied in S1 under their
recommendation and each is one or two lines to reverse; rows 6 and 7 need no
edit under their recommendation. Things that need no ruling this time, because
Carl ruled the same way before, doctrine decides them, or upstream's change is
invisible on his install, are in §8.2: among them thread groups (off), pop-out
windows (desktop only), voice (no microphone on the cockpit's pages), linked
environments leaving Labs (his switch was on), the Labs consent prompt, the
archive page's search, the command agents run to check their work (DL-3507),
and the pi Settings → Tools build, which waits on his "ship it" in its own
goal and can land before or after this pull.

| Decision | Options, and what Carl sees or loses under each | Recommendation | Who waits; cost of a different ruling after S1 | Ruling |
| --- | --- | --- | --- | --- |
| **Node 26.14.0 on this host.** Node is the runtime behind everything on the cockpit machine: Loom's server, the deploy's build, the Slack bridge, pi, and the shell of every thread in every project here. All of them take it from one place (`~/.n/bin`, managed by `n`). Upstream moved from 26.13.1 to 26.14.0 this week for fixes to Node's built-in SQLite, which Loom's database runs on (#50496). Nothing in the repository refuses 26.13.1 (§5.3). | **Upgrade before S3** (`N_PREFIX=~/.n /opt/conda/bin/n 26.14.0`, seconds): S3's final run and the deploy's build both use upstream's Node. New shells for every project on the machine get it at once; Loom, the bridge and pi move when they next restart (the deploy restarts Loom and the bridge). A project of his own that pins an older Node is unaffected only if it uses its own version manager. Undone with `N_PREFIX=~/.n /opt/conda/bin/n 26.13.1`. **Upgrade only at the deploy:** the same end state, but S3 runs every command on a downloaded 26.14.0 (§5.3's recipe) and someone runs the upgrade command just before the deploy. **Stay on 26.13.1:** nothing changes on the machine, and Loom keeps working, but it runs a SQLite layer upstream no longer tests, and every later pull's run drifts further from upstream's. | Upgrade before S3, as he ruled for pull 16 ("Upgrade the host now", DL-2414). | S3. Until he rules, S3 downloads 26.14.0 and runs its commands under it (§5.3's recipe; the host's active Node does not move), so a later "stay" costs only S3's runs repeated on 26.13.1 (about an hour). A later "upgrade" after S3 ran on 26.13.1 costs the same. S1, S2, the eval and S4 run on the host's active Node either way and do not wait. | |
| **Four small Loom fixes waiting on Carl's "ship it": land them before the merge starts?** They are #670 (a test that fails if thread search stops being rebuilt after a database compaction), #673 (corrects the database size and a retired pointer in `AGENTS.md`), #682 (Loom's file and thread chips share upstream's one tooltip; a collapsed question's one-line header uses upstream's plain-text summary) and #685 (agents' test runs stop failing in their own shells for reasons unrelated to the change). Each is a few lines to a few dozen, reviewed by an agent, and merges cleanly into `main` today. Two more open PRs, the sidebar pills as row-editor items (#705) and Delete reaching Loom's records (#708), are better merged after the pull: both already conflict with `main`, upstream rewrote their files this week, and #708 needs a new migration number | **Land the four before S1:** the merge resolves two conflicts with their change already in (#682's header line, #685's test file), #670's test is in place to catch the one conflict where a dropped Loom line would break search only after a compaction, and S2 and S3 run the test suites without the agent-shell workaround pulls 16 to 18 each needed. **Leave them until after:** nothing breaks; each rebases once onto the merged tree, a few minutes each, and S2 and S3 use the workaround again | Land the four before S1 | Nobody waits: S1 starts either way. If he says no, or says nothing, they wait and rebase after the pull (follow-ups row 6) | |
| **Escape now stops the agent.** After the deploy, pressing Escape while an agent is working stops it, exactly as the Stop button does, whenever nothing is open for Escape to close and the cursor is not in a text field with text in it. The likeliest surprise is right after sending: the cursor sits in the now-empty message box, and Escape pressed to get rid of something stops the turn. Upstream turned this on for everyone (#50351); his settings file gains the shortcut on first start. Three Loom places (the plan document's section peek, the comment card on a plan, a pinned step in the Context panel's chart) would otherwise close and stop the agent at once; S1 fixes those so they only close. Stopping this way flags nothing on a Loom thread, as with the Stop button today (§6.53) | **Take as shipped:** one more way to stop; the risk is an accidental stop, after which he sends "carry on". **Off in Loom's defaults:** Escape never stops; a marked rule carried every pull, and he loses the shortcut. **Off for him only:** one line in his own `keybindings.json` (`{ "key": "escape", "command": "thread.stop", "when": "false" }`), no fork line, easy to undo | Take as shipped, with the three Loom fixes (DL-3527); if it bites, the one-line personal switch | Nobody waits. Either other ruling is one line (a Loom default or his own file) at any time, even after the deploy | |
| **Background-job notices in pi threads.** A background job is a long command an agent starts with `bg_start` (an eval, a build, a test run) and waits on while it does other work. Today, when one ends, the thread shows Loom's wake row naming the job ("Background job finished (exit 0): …"), and the agent reads the full result, exit line plus the last 20 log lines, in its own context. This week upstream started showing, as a row in the thread, any message an extension marks "for display". Loom's background-job messages are marked that way, so every job end would add a second row carrying that log tail. About 290 job ends a week across Carl's threads (§6.17). | **Filter Loom's job messages (recommended, applied in S1):** Carl sees what he sees today, one wake row per job; he loses nothing. Upstream's rows still appear for other extensions' messages. **Take upstream's as shipped:** each job end adds an info row under the wake row with the exit line and up to 20 log lines. Carl gains the tail inline without opening the agent's reply, at the cost of a second, long row about 290 times a week. **Show the notice and drop Loom's wake label:** one row per job, but the long one; Loom's compact label and its wake wording go, which is more work and changes what the agent's wake looks like. | Filter (DL-3518) | Nobody waits: S1 applies the filter. A different ruling later is deleting two lines in `packages/provider-pi/src/server/adapter.ts` (`message_end`), in a follow-up PR on `main` | |
| **Should a workstream root's sub-threads also be listed in upstream's new Subagents tab?** Upstream added a Subagents tab to the right panel, plus "Show subagents" in the command palette (#49751). It treats every Loom sub-thread as a subagent. So on a workstream root, Carl can open a tab listing its sub-threads with each one's status and latest output, alongside the Workstream tab. The phone's Agents view lists them too. Nothing appears in the root's conversation, and nothing opens unless he asks (or has turned on proactive panels). Clicking a sub-thread goes to it, as everywhere else (DL-3519; §6.41, §6.42) | **Keep them listed:** a quick live roster of a root's sub-threads on web and phone, next to Loom's Workstream graph. It is one more tab on roots, and nothing is lost. **Hide them:** no Subagents entry on a workstream root on web or phone, unless it also runs a provider's own subagents. The sub-threads stay in the Workstream tab, the sidebar and the pills. He loses the per-sub-thread output preview, which the Workstream tab does not show. This option adds a Loom filter to upstream's subagent list, carried every pull | Keep them listed | Nobody waits; S1 applies DL-3519's guard either way. A different ruling later is a small marked filter in the shared client code, plus a check of the phone's Agents view: under an hour of agent work | |
| **`t3_thread_force_stop`: a new upstream tool that force stops a thread's run when it ignores Stop** (#50935). It can kill the thread's agent process, and its own text says to use it only when the user asks. Upstream built it for agents outside T3 Code (the `t3` command line, an outside agent signed in over MCP), not for agents in threads. Loom's own way to stop a child is `workstream_stop`, which pauses a direct child's running turn and holds its queue; a run that ignores that is what the Force stop button in the thread is for, as today. **Withheld with no edit, twice over:** the tool sits in the orchestrator toolkit, which Loom's withhold list (`UPSTREAM_WITHHELD_TOOLS`) takes whole, and upstream hides it from every agent running in a thread and refuses the call if one makes it anyway (DL-3516) | **Withhold (no edit):** no Loom agent sees it; Carl force stops a stuck run with the button, as now; an outside agent he signs in could use it, within its own permissions, on any thread it can already stop or message. **Expose to Loom agents:** would need a Loom patch to upstream's handler, which rejects every caller in a thread, carried every pull; an orchestrator could then kill a child's pi process without Carl asking, which nothing in Loom's workflow needs | Withhold | Nobody waits. Nothing to edit under the recommendation; exposing it later is a handler patch plus a `families.ts` carve-out and an eval | |
| **`t3_thread_group`: a new upstream tool that puts a thread into a named group, or takes it out** (#51000, marked experimental). Groups are folders in the sidebar that can hold threads from different projects and machines; they belong to the new Labs → Thread groups switch, off on the cockpit. Loom already organises agent work as workstreams under a goal, with lineage and dependencies, which groups do not touch. **Withheld with no edit, twice over:** the tool sits in the thread toolkit, which Loom's withhold list takes whole, and upstream hides it and refuses calls while Labs → Thread groups is off (DL-3516) | **Withhold (no edit):** no Loom agent sees it; if Carl turns Thread groups on, he groups threads himself from the sidebar. **Expose to Loom agents:** needs a `families.ts` carve-out and Labs → Thread groups on; agents could then file threads, including ones from other workstreams and projects, into sidebar folders on their own, rearranging a sidebar only Carl arranges today; no Loom invariant breaks, but nothing in Loom's workflow asks for it | Withhold | Nobody waits. Nothing to edit under the recommendation; exposing it later is a one-family carve-out in `families.ts` plus an eval | |

### 8.2 Pre-rulings the runbook carries (not questions)

This section restates, amends or retires by name:
- every pull 18 §8.2 ruling;
- Carl's five rulings after pull 18 (DL-3251 to DL-3255, recorded in PR #664);
- every pull 18 decision-log row that set standing behaviour without reaching pull 18's §8.2.

[Appendix E](e-rulings-coverage.md) has one row per ruling, so a gate reviewer can tick each one. "New" marks a ruling this pull adds because doctrine or a standing rule already decides it. Each Superseded deletion is a DL row when its session makes it, unless a number is given.

How each file is marked:
- **Conflicted (B.n):** the hunk's resolution must keep what the ruling names.
- **Touched:** upstream changed the file this week and git merged it without a marker, so S2 and Gate 2 judge any change there against the ruling, not against upstream's side.
- **Upstream only:** upstream changed the file and Loom has no delta in it.
- **Not touched:** upstream did not change the file between `4cf5a21959` and `349fb6fb16`.

Trial lines are in the mid-merge tree (`t3-c3220eba-pull19-trial`).

**Merge mechanics**

- **Lockfile:** take upstream's `pnpm-lock.yaml` (33 hunks, B.1). Resolve `pnpm-workspace.yaml` and the manifests per B.1, then run `vp i` until a pass leaves the lockfile unchanged (DL-1220). Never hand-merge it.
  - **This pull the merge drops no Loom dependency line:** all 197 Loom-added lines in the 8 changed manifests are in the trial.
  - Bundled pi stays at 1.6.1 with its patch (trial `pnpm-workspace.yaml` l.48 to 50, l.291 to 292).
  - `minimumReleaseAge: 0` stays (l.127 to 130).
  - `pnpm-workspace.yaml` is touched. Lead, opening.
- **`onnxruntime-node` build flag (new, Superseded, DL-3510):** upstream now carries `onnxruntime-node: false` in `allowBuilds` for its dictation tagger (#53104), the same value as Loom's thread-search line.
  - The silent merge left the key twice: trial `pnpm-workspace.yaml` l.29 to 31 (Loom's) and l.35 to 36 (upstream's).
  - The lead deletes Loom's three lines and keeps upstream's, as the first edit and before `vp i`.
  - One `onnxruntime-node` build per process (DL-3511): `"@huggingface/transformers>onnxruntime-node": 1.31.1` goes under `overrides`, marked. Lead, opening.
- **`Migrations.ts`:** upstream verbatim (upstream only). Upstream adds **134 to 137** and edits no existing migration. **No new fork migration, and no edit to a fork migration this pull.**
  - 134 (#52612) rewrites `search_text` on stored messages and creates no trigger.
  - Loom's `loom_ts_messages_au` fires only on `payload_json` and `streaming`, so 1065's five drops stay complete (DL-3008; trial `1065_DropUpstreamMessageSearch.ts` l.12 to 17, not touched).
  - Loom's head is **1077** on `main` (1074 to 1077 came with PRs #657, #691, #711, #712).
  - Open PRs #701 and #716 each carry a 1078. Open #708 carries a 1074, which must be renumbered above the head before it merges.
- **Both migration ledgers run when either is behind (new, DL-3513):** #54688 gates `migrate` on `latest < BUILD_MIGRATION_HEAD` (trial `apps/server/src/persistence/Sqlite.ts` l.137; conflicted, B.5). Without Loom's clause, a Loom migration that ships between upstream pulls never runs.
  - The gate also reads Loom's ledger (`|| hasPendingLoomMigrations()`).
  - Loom's early return in `runMigrationsAsOwner` is Superseded by the gate (below).
  - Platform lane. Gate 1 reads.
- **A database from before pull 9's ledger split is refused (new, accepted):** `checkMigrations()` now runs before Loom's ledger reconciliation, so a pre-split database is refused rather than reconciled.
  - Every live and seeded database is already reconciled.
  - Recovery is booting the pull 18 release once.
  - A DL row when the platform lane makes it, and no code.
- **`UPSTREAM_BASE`:** S3 sets it to `349fb6fb16e912613cc789b375b16a283e10d3db` (now `4cf5a21959`, not touched).
- **`routeTree.gen.ts`** is regenerated at the close under the web plugin's options (DL-3037). The diff keeps Loom's routes and adds upstream's (not touched upstream). Lead, closing.
- **Files that cannot carry a `// loom:` marker:** pull 15's list stands; no addition to `unmarkedsweep.allow` (not touched).
- **`agentContextBudget.json`** (conflicted, B.4) takes upstream's values (6,264 / 8,068 / 64,177). S2a re-measures `mcpToolListJsonBytes` (DL-1654; expected about 64,263 with Loom's +86).
- **Translation (unchanged):**
  - The catalogues are upstream's, verbatim, and Loom never runs `i18n:generate` (DL-2416).
  - The translation-lint exclusion for Loom's own files (DL-2023) is intact at trial `vite.config.ts` l.891 to 902 (touched). Upstream's rule is now `error` and covers `apps/mobile-nitro/src/**`, which holds no Loom line.
  - Rule I18N's wrapped form is General Translation v12's tagged template (§7.1).
- **`check:changed`'s i18n step stays off (DL-3013, DL-3033):** trial `scripts/check-changed.ts` l.620 to 621, against upstream's `runI18n` at l.625 (conflicted, B.1 `c@619`). Keep Loom's two lines inside upstream's restructured block, and drop upstream's assignment.
- **Loom's gates follow upstream's one check (new, DL-3507, Rule E):** upstream deleted the root `typecheck`/`tc` scripts and every package's `typecheck` script (#53461, #53486). Its one command is `vp run check`, and plain `vp check` fails with an unknown `effecttsgo` plugin. A Loom line naming a removed command is rewritten with upstream's command, not restored.
  - Where it applies: `scripts/ship.ts` l.241 to 249 and `scripts/ship.test.ts` l.48 to 53 (Loom-only, not touched); `AGENTS.md`'s four command lines; the shipper role; the `ship` and `workstream-review-gate` skills; the operations docs.
  - "Types are clean" in every definition of done is `vp run check` for the tree, or `vp run check <paths>` for part of it.
  - S1 runs no check on the half-merged tree. Lead, closing.
  - Retires pull 18's "`pnpm ship` is untouched".
- **Upstream's mock ban, with Loom's existing mocks grandfathered (new, DL-3508):** `t3code/no-mock-soup-in-tests` applies to new Loom tests.
  - Loom's 39 existing mocking test files are listed in `oxlint-plugin-t3code/legacy-mock-soup-allowlist.loom.json`, read by one marked `excludeFiles` line in `vite.config.ts`.
  - S2a's first item.
- **Loom's Effect diagnostics take upstream's suppression form (new, DL-3509):** Loom's 106 `@effect-diagnostics` comments are rewritten by the scripted rewrite to `oxlint-disable[-next-line] effecttsgo/<rule> -- reason`, and stale ones are deleted. Each S2 track does its own paths.
  - Loom's two duplicate `mapError(() => new UsageLimitSourceError(…))` sites take upstream's reasoned suppression.
- **React Compiler** (no `useMemo`/`useCallback` in web files, DL-1273), **Effect reasons** (DL-1605) and **the jsdom allow-list** are unchanged:
  - Effect reasons: upstream's suppression form for `t3code/no-unreasoned-state-sync` is unchanged by #53486.
  - jsdom allow-list: 12 entries, intact at trial root `vite.config.ts` l.10 to 21 and used at l.613 and l.622 (touched). `apps/web/package.json`'s `c@123` keeps `jsdom`.
- **Catch-up merges are standing steps (DL-3003):** S3 opens with one, and there is a final one plus `git ls-remote origin refs/heads/main` immediately before the shipper (§9).
- **Rule T (amended, DL-3011, DL-3512):** this week's test rebuild around stories (#53201, #53528) is pull 18's #49319 again. A Loom case that is the only test of a Loom behaviour is never dropped:
  - S1 keeps it where it compiles without a harness, as a unit test or in place.
  - A keep that needs a harness or a story is S2a's, named in the zone file.
  - A kept case from a file upstream deleted goes to a Loom-only `*.loom.test.ts`.
  - Otherwise Loom's line goes with upstream's deleted block.
- **Upstream's project-index query-plan cases stay dropped (new):** #55088's case and its extended scripts case go with the 069-index family that Loom's 1065 removed (DL-2239, DL-2615). A DL row when S2a makes it.

**Agents: tools, prompt text, model-read files**

- **Tool exposure: unchanged.**
  - Upstream adds `t3_thread_force_stop` (OrchestratorToolkit) and `t3_thread_group` (ThreadToolkit). Both are withheld with no edit (DL-3516), because `UPSTREAM_WITHHELD_TOOLS` reads those toolkits' exports (trial `families.ts` l.152 to 173, not touched).
  - `families.ts` and `families.test.ts` need no edit.
  - `WorkflowToolkit` stays withheld (DL-2612, l.168), and `t3_workflow` gains only paging.
  - The nine pinned PR tools stay (DL-2418, l.117 to 128).
  - Issue, feedback, theme and message tools stay withheld (DL-2416).
  - Loom threads keep the capability set `["workstream", "pull-requests"]` (`loom/workstream/consult.ts` l.190). That set is on Loom's side of `ProviderSessionManager.ts` hunk 1 (trial l.857; conflicted, B.3) and must survive it.
- **A Loom child may watch its own PR (DL-471):** intact at trial `PullRequestWatchService.ts` l.159 (touched). The reactor's DL-474 parameter is intact beside `"moved"` (`PullRequestWatchReactor.ts` l.159, l.616 to 619; touched).
- **Pi's system prompt gets no orchestration or PR-linking text (DL-905), nor upstream's browser text (DL-3517):** intact at trial `mcpExtensionSource.ts` l.3. A withheld tool stays hidden under its `mcp__t3_code__` alias (l.722 to 771). The file is conflicted (B.4, `c@2`, `c@23`, `c@95`, `B@893`).
  - Keep Loom's `before_agent_start` (`reconcileDiscovery` only), its hidden-tools environment variable and its `post()` lines.
  - Drop upstream's `BROWSER_INSTRUCTIONS` (#31540), `ORCHESTRATION_INSTRUCTIONS` and `PULL_REQUEST_LINKING_INSTRUCTIONS` and their imports.
  - Keep upstream's `SKILL_TRAILING_PUNCTUATION` and `SCRIPT_PUNCTUATION` imports, and the exported `T3_MCP_BROWSER_TOOLS_ENV`.
  - Core lane.
- **Upstream's sender note is skipped for pi (DL-2074, DL-2416, re-homed by DL-3515):** #54670 moved the note out of `ProviderTurnStartService.ts` into the new upstream file `restartSteerPrompt.ts` (trial l.57), which joins carried steers.
  - B.3's `o@1753` hunk is therefore a move, not a deletion. Loom's pi skip and its `environmentId` (thread mentions name their machine) re-apply inside `restartSteerPrompt`. The caller passes the driver and the environment. Both edits are marked, and `restartSteerPrompt.ts` is outside any marker.
  - The steer path is intact at trial `ProviderTurnControlService.ts` l.447 to 451 (touched).
  - Without this, every pi message from another thread carries two author labels.
  - Core lane. Gate 1 reads.
- **Background-job messages stay out of pi's extension notices (new, DL-3518):** one marked line in `packages/provider-pi/src/server/adapter.ts` filters Loom's background-job messages out of #53387's extension notices. Applied in S1 under §8.1's recommendation. Core lane.
- **Model-read text (amended):** no role, addendum or Loom tool prose changes in meaning this pull. The shipper role and the `ship` and `workstream-review-gate` skills take the `vp run check` rename as a fact (DL-3507), and no eval case reaches them. Upstream's re-described tools reach pi as upstream wrote them.
- **`AGENTS.md` (amended):** `HEAD`'s text plus the four command-fact lines DL-3507 names (B.2). Not taken: upstream's "do not run repo-wide checks" (trial l.175, inside the conflict at l.136 to 179), its Languages bullet, the PR Verification rule, the test keep bar and the live-pass lines. The `apps/mobile-nitro` fact from pull 18 is in `HEAD`. Gate: `git diff HEAD -- AGENTS.md` is exactly those four lines. Lead, closing.
- **Per-thread MCP servers for pi threads:** superseded by Carl's ruling on Settings → Tools (below).
- **Text generation stays on pi through the hub (DL-2072):**
  - `disableExtensions: false` is intact at trial `textGeneration.ts` l.84 to 88 and l.118. The file is conflicted (B.4 `c@139`): Loom's cancel of extension dialogs (`extension_ui_request`) goes into upstream's plain `while` loop.
  - `status.ts` is not touched (l.224).
- **Bundled pi updates stay manual-only (DR-11):** the resolver moved into upstream's new `maintenance.ts` (#53846). Re-export `UPDATE`, or re-point Loom's test to it. Core lane.

**Unchanged, intact in the trial** (each Loom line named here is present in the mid-merge tree)

- **Standing settings defaults (DL-913):**
  - `autoResumeLimitedThreads: true` (trial `contracts/src/settings.ts` l.1577 to 1578).
  - Pi enabled by default and never in the disabled-by-default driver list (DL-84; l.2010 to 2017, outside the conflict).
  - The allow-list model fields: `LoomModelPreferenceFields` at l.405, `shared/src/serverSettings.ts` l.500 to 501 (touched), and web `modelSelection.ts` l.132.
  - `contextWindowMeterEnabled: true` in `settings.loom.ts` l.126 (not touched; DL-2411).
  
  `settings.ts` is conflicted (B.9, one `o@2493` hunk; see DL-3523). New upstream fields take upstream's defaults; "Upstream's new settings take upstream's defaults" below lists them.
- **`builtInDrivers.ts` is Pi-only:** trial `apps/server/src/provider/builtInDrivers.ts` l.17 (not touched).
- **Thread search keeps Loom's index (1065) with upstream's surfaces:**
  - `server.ts` l.271, l.888 (touched).
  - `ThreadSearch.ts` (conflicted, B.3 `c@407`, `c@429`): every Loom line kept; DL-2523's `Omit` is at l.720 to 721.
  - `DatabaseMaintenance.ts` (conflicted, B.5 `c@25`, `c@360`): `rebuildThreadSearchIndex` and its import stay, after `rebuildMessageSearch(sql)` inside upstream's new `rewrite` block (#54688, #54689). Gate 1 reads, because dropping it compiles (issue #598; PR #670 adds the test).
- **Rollup and the cold-shell join (DL-1715, DL-1650):**
  - `ProjectionStore.ts`'s join is intact at trial l.12522 to 12587 (touched, 2,723 lines of churn). Upstream's deferred projection writes are flushed before Loom's sidecar hook (DL-3537, #55130; S2a, Gate 2s reads).
  - `ShellStream.ts`'s DL-1404, DL-1650 and DL-200 lines are intact at l.43 to 463 (conflicted, B.3 `c@622`, a union).
- **`PreviewView` annotation survives unmount (DL-1214):** trial `PreviewView.tsx` l.121 to 127, l.245 to 246, l.800 to 848, l.902 (conflicted, B.7 `c@120`: keep the `previewAnnotationPicks` import).
- **"Star on GitHub" toast hidden (DL-1725):** trial `useComposerSend.ts` l.1826, with DT-67's title keep (l.1734) and the `/handoff` and `/retro` intercepts (l.907) (touched).
- **`/handoff` and `/retro` stay prompt-start only (new):** upstream's slash items now also open after a leading space (#54329). Loom's intercept regex stays anchored at the start (`composerIntercepts.ts` l.45, Loom-only).
- **Loom children open by navigation, not beside their parent (DL-2412, DL-2413, DL-2400): broken by #49751, re-applied by DL-3519.** Upstream's new Subagents panel (`ThreadSubagentsPanel.tsx`) and the activity banner's intent (`ThreadActivityBanners.tsx`) open a child beside its parent and bypass Loom's exemption.
  - The fix is one marked guard at the top of `openSideThread` in `apps/web/src/lib/sideChatPane.ts` (trial l.82; upstream only, an unmarked edit), so every entry point obeys it.
  - The old sites stay: `sideThread.ts` l.21, l.26 (not touched); `ThreadRelationshipsControl.tsx` l.972 (touched); `useThreadLifecycle.tsx` l.532 (conflicted, B.6 `c@531`: keep Loom's clause).
  - Web lane. Gate 1 reads.
- **Loom's SQL statement-span opt-in stays (DL-2505):** trial `observability/Observability.ts` l.19, l.83 to 84, beside `sampleRoutineSpans` (touched).
- **Comment-prune collateral, quarantine, cockpit worktrees trusted via host config:** as pull 15 (not re-measured this pull).
- **Not superseded, both kept:**
  - Loom #527 (a finished Loom root settles at its outcome time once its PR is known not to be open), beside upstream's #41116. Intact at trial `ThreadSettlementService.ts` l.214 to 249. The file is conflicted (B.3, four hunks): keep Loom's `loomSettlement.get(thread.id)?.blocker == null` and `awaitsLookup` lines, with upstream's `isDelegatedAppThread` renamed to `settlesWithoutTimer` (Rule E). `ThreadSettlementServiceV2`'s `export` is restored for `loom/prToolkit.test.ts` (Rule E).
  - Loom's auto-settle race guard, beside #29934's queued-wake wait: intact at trial `Orchestrator.ts` l.18174 to 18175 (conflicted, B.3, outside its four hunks).
  - **`KeepAwake`'s polkit latch (Loom #668) is not superseded:** upstream's `hold` still retries `holdOnce` forever. Loom's `holdUnlessRefused` is intact at trial `KeepAwake.ts` l.161 to 168 (conflicted, B.5 `c@160`: keep Loom's latch inside upstream's new work rules, #53574, #55053, #51700).
- **Setup scripts for agent-asked worktrees follow upstream (#42386):** a worktree an agent asks for below Full access skips the project's setup script, and now its git hooks too (#53385; #54929 changes nothing here). Every Loom thread runs Full access, so `bootstrap-worktree.sh` and the hooks run where they run today. Trial `WorktreeMcpService.ts` l.187 to 202, l.440 to 443 (upstream only).
- **Thread handoff and "Continue on another machine" stay as upstream ships them (amended):**
  - The cockpit has no cloud link. Since 9 Dec it has one live full-access link to another of Carl's machines, and Loom's cross-machine threads run over it, so upstream's handoff surfaces now have a target.
  - Upstream's environment agent tools stay withheld (`UPSTREAM_WITHHELD_TOOLS`, by construction).
  - `apps/server/src/peer/handoff/` holds no Loom line.
- **Re-imported provider thread ids take Loom's digest form:** `deriveId` at trial `IdAllocator.ts` l.209 to 275 (conflicted, B.4 `c@325`, `c@386`: both hunks keep Loom's `deriveId` calls). `pendingProviderThread` is taken in upstream's bounded form (a DL row when the core lane makes it).
- **Terminal cycling and DL-2670's order:**
  - Upstream's `ctrl+alt+[`/`]` in a focused terminal off macOS takes precedence over Loom's `mod+alt+[`/`]` tab switching there.
  - DL-2670's order (tab rules above terminal rules) is intact at trial `packages/shared/src/keybindings.ts` l.82 to 93 (touched). #53429's typed-symbol ranking does not reorder same-key rules.
  - The file-order part (DL-2702, PR #665's migration of older `keybindings.json` files) is at trial `apps/server/src/keybindings.ts` l.602 (conflicted, B.5 `c@601`: re-apply Loom's lines, Rule D).
- **Sidebar:**
  - Search results stay open after opening one, for Loom's result kinds too (#30278). The only `clearThreadSearch()` call is the Escape handler, trial `Sidebar.tsx` l.1761 to 1764.
  - **A lost connection outranks Loom's attention label (#25471):** upstream moved the status chain into `resolveThreadStatusPresentation`. B.8's `SidebarThreadRow.tsx` hunk @1030 re-applies Loom's attention override, and the arm where unfinished sub-threads read "Waiting", never "Done", onto that call. Upstream's `topStatus` connection check stays first (Rule D; Gate 1 reads).
  - The green and red `+N −N` stays off the card (#42576).
  - Side threads nest under their host and flagged threads stay in the inbox: trial `Sidebar.tsx` l.741, l.749, `Sidebar.logic.ts` l.1529 (hunk 1 adds the clause beside `!grouped.group`).
- **Phone:**
  - Loom's monospace text follows upstream's font setting (`font-mono`): `WorkstreamBadge.loom.tsx` l.96, l.154 and `ShelllessSearchResultRow.loom.tsx` l.84 (not touched).
  - **Loom's row badges and waiting-question line ride on upstream's configurable row:** trial `thread-list-v2-items.tsx` l.2346 (the waiting question in `error`) and l.2357 (`loomEntries`). B.10's `c@3144` hunk keeps the slot on #55035's two-argument `threadRowItemNode`.
  - Loom's attention labels sit inside upstream's new `STATUS_LABEL_BY_STATUS` (l.244 to 268), with the wrappers in `threadListV2.ts` (conflicted, B.10).
  - The Workflows tab is as shipped (not touched).
- **Files and panels:**
  - Rendered `.md` previews take upstream's piece renderer with Loom's wide-table bleed (`BleedFrame`, trial `FilePreviewPanel.tsx` l.1513 to 1610; conflicted, B.7, hunk 3 also adds `mathHtmlBlocks`).
  - Loom's `.mdx` renderer and 8 MB read stay (`FilePreviewPanel.tsx` l.1555 to 1583, `projectFilesQueryState.ts` l.25, l.86; touched).
  - Loom's wrapped base label in the Changes row stays (#627, trial `GitActionsControl.tsx` l.1776 to 1789; touched).
  - Loom's timeline rows stay unclipped (trial `MessagesTimeline.tsx` l.1805; conflicted, B.6, outside `c@782`).
  - The storage version stays 18 (below).
- **Docs:**
  - `docs/internals/glossary.md` stays a Loom-owned file holding only Loom's terms (DL-2504; not touched).
  - Loom's lines in `docs/operations/00_development.md` stay (l.5, l.52, and the DL-2416 marker at l.75; conflicted, B.2 `c@74`). So do those in `04_observability.md` (l.24, l.51; touched).
  - Upstream's `.coderabbit.config.ts` stays taken and inert (upstream only).
  - `docs/dev-site-testing.md` keeps `127.0.0.1` (DL-3035; not touched).
- **Spent, nothing to carry:**
  - `report:renders`.
  - Push-hook approval (#42535), stack auto-merge (#41809) and merges pinned to the opened commit (#41761).
  - Pull 17's Antigravity hub deletion and its legacy `thread:` id arm.
  - Every pull 18 Superseded deletion: the `VITEST` guard, the dev-runner `HOST` default, the `path[1] === "issue"` case (the trial line is upstream's own), `PROJECT_READ_ABSOLUTE_FILE_PATH_MAX_LENGTH`, `filterSidebarV2VisibleThreads` and `upsertFileSurface`'s regex copy are all absent from the trial.
  - "`pnpm ship` is untouched" is retired by DL-3507.

**Carl's rulings from pull 17, restated**

- **Children settle when they hand back, with a Loom guard (DL-2721):** a child that has not handed back does not settle on its own. Intact: `settleView` in `Orchestrator.loom.ts` l.462 to 474 (not touched), and its call in `ThreadSettlementService.ts` hunk @386 (B.3). Upstream's settlement changed only for scheduled checks with no reply (#53006) and snoozed groups (#51402).
- **The "N changed files" card stays gone (DL-2722):** `ChangedFilesTree` is absent at the target.
- **Usage asks once for Pi (DL-2723):** unchanged; the answer lives in Pi's server-side settings.
- **Delete is permanent (DL-2720):** unchanged. Loom's own records of a deleted thread are issue #636, now open PR #708. If a catch-up merge brings #708 in, it rides, and this line becomes "Delete clears Loom's and pi's copies too".
- **Loom's sidebar pills ride with the Provider item (DL-2726):** intact at trial `SidebarThreadRow.tsx` l.1782 (and l.2061 for one-line rows). Their own editor items are issue #635, now open PR #705. If a catch-up merge brings it in, the pills become two row-editor items, on the web and the phone.
- **Durable workflows taken as shipped, off (DL-2727):** stands (`workflowsEnabled` default `false`, trial `settings.ts` l.1588). This week's workflow commits are fixes behind the switch. The rehoming study waits on Carl in PR #641.
- **The README's unofficial-fork sentence (DL-2728):** intact at trial `README.md` l.5 (conflicted, B.2 `c@42`, outside the hunk).
- **Newer `main` PRs ride with the pull (DL-2415, DL-2725, DL-2729):** every Loom PR merged since pull 18 (#651 to #715) is in the base. So is any PR a catch-up merge brings in, each named in its DL row and in `deploy.md`.

**Carl's rulings from pull 18, restated** (his verdicts of 8 Dec on `recaps/pull18-rulings/recap.mdx`, recorded as DL-3251 to DL-3255 in PR #664)

- **Pi keeps its 30-minute idle release (DL-3251, applied by DL-3514).** Carl: "Review 1 · Pi's idle release: keep 30 minutes for pi → accept".
  - Upstream now gives pi a 30-minute runtime idle timeout too (#50837; trial `provider-pi/src/server/adapter.ts` l.124, l.4169; conflicted, B.4 `c@4172`).
  - `checkWhenIdle` takes Loom's per-thread timeout as a fourth parameter (#54061; `ProviderSessionManager.ts` l.741 to 746, an unmarked edit; core lane). Loom's long-cache roots keep `LONG_ROOT_IDLE_TIMEOUT_MS`, and MCP App wake keeps its value.
  - S1 keeps Loom's 30-minute short-retention value (`sessionComposerLive.ts` l.356, `cacheRetention.loom.ts` l.31; not touched).
  - S2a deletes it as Superseded by #50837 only if `sessionComposerLive.test.ts` still asserts 30 minutes without it. Either way Carl sees no change.
- **"Move to project…" taken as shipped, with a Loom refusal for a root with sub-threads (DL-3252, re-homed by DL-3521).** Carl: "Yeah, it's fine to land as a follow up". Landed in PR #692 (`a75089801d`, 8 Dec).
  - The authoritative refusal is the server's, intact at trial `apps/server/src/project/ThreadWorkspaceService.ts` l.211 to 221 (touched).
  - Upstream's new drag onto a folder (#53170) bypassed the menu gates, so the refusal moves into `canMoveThreadWorkspace` (`apps/web/src/state/threadWorkspace.ts`, upstream only; web lane).
  - The gates stay at:
    - `ThreadWorkspaceDialog.tsx` l.43 to 80 (touched).
    - `useThreadActionMenu.ts` l.60, l.203 (B.8).
    - `ChatView.tsx` l.55, l.1444, l.1476 (B.6).
    - `Sidebar.tsx` l.329, l.3368 (B.8; hunk @3365 keeps the clause beside `canMoveThreadWorkspace(thread)`).
    - Phone: `CommandPalette.tsx` l.73, l.368 to 370 (B.10), `thread-list-v2-items.tsx` l.1631 to 1638, now under More → Organize (B.10), and `ThreadWorkspaceSheet.tsx` l.40, l.76 (not touched).
    - The test in `runtimeLayer.test.ts` l.7564 to 7565, l.7717 (outside the markers).
  - The shared logic is `hasLoomChildren` in `packages/client-runtime/src/state/loom/workstream.ts`.
  - #53532 (a subagent no longer inherits its parent's move) is moot for Loom roots, because they cannot move.
- **Settings → Tools: make pi read it (DL-3253).** Carl: "I reckon we should make pi actually read it - that seems like the intended approch".
  - The build is finished on branch `t3/pi-use-settings-mcp-servers` (8 commits on `462e2f6598a`, local only, no PR) and waits only on his "ship it" in that goal's thread.
  - It shares one file with this merge, `packages/provider-pi/src/server/mcpInjection.ts` (adjacent to #31540's lines; keep both).
  - Upstream still says "Muse Code and Pi aren't supported yet" (`docs/user/tools.md` l.80 to 81).
  - Until the build ships, the page stays as upstream wrote it, hidden until Labs → MCP gateway is on (`useHasMcpGatewayEnvironment`, DL-3231), and inert for pi. Its new MCP startup-warning area fills only for Claude or Codex sessions.
  - Replaces "Per-thread MCP servers and skills for pi threads: only if Carl asks".
- **Deploys build only the server and web app (DL-3254).** Carl: "Review 4 · Deploys build only the server and web app → accept". Set: `~/loom-releases/deploy.json` has `"build": ["pnpm", "exec", "vp", "run", "--filter", "t3", "build"]`, and `t3#build` still exists at the target. This deploy builds that way, and S3 times that build. The desktop and Nitro apps are not built.
- **Second phone app: watch, and prepare where natural (DL-3255).** Carl: "Review 5 · Second phone app: watch, and prepare where natural → accept".
  - Watched this pull: upstream's store workflow still builds `apps/mobile` (`mobile-eas-production.yml` l.61, l.168). `apps/mobile-nitro` still ships under the trial id `com.t3tools.nitrotrial` (`mobile-nitro-cd.yml` l.4). It had 196 commits this week, against `apps/mobile`'s 194.
  - Loom has 0 lines in `apps/mobile-nitro`. DL-3171's optional `key` is at trial `client-runtime/src/state/threadSearch.ts` l.465.
  - **`apps/mobile-nitro` is inside the check and the install, not Loom's build:** `vp i` installs it and `vp run check` covers it. The deploy and the APK build use only `apps/mobile` (`apps/server/src/loom/deploy/mobile.ts`).
  - **The rule for this pull's coders:** new Loom phone logic that any lane, S2b or S4's fixes write goes in the shared client package (`packages/client-runtime/src/state/loom/`, or beside the shared function it changes) where that is natural, not in `apps/mobile`, so a port to the second app carries it. The likely case this pull is the phone's Agents view opening a sub-thread beside its root on a wide layout (`follow-ups.md` row 42): its guard belongs in `packages/client-runtime/src/sideThread.ts`'s `resolveMobileSideThreadPresentation`, not in the sheet. No S1 hunk needs it.
  - Prepared where natural so far: #692's gate logic is in `client-runtime/src/state/loom/workstream.ts`.
  - The standing check lives on issue #607 (`follow-ups.md` row 23). If PR #698 closes #607, the check needs another home the next S0 reads.

**Behaviour decided in pull 18, restated**

- **Snoozed finished Loom roots settle (DL-3015):** Loom's finished-root rule (trial `ThreadSettlementService.ts` l.241 to 249) runs before upstream's snooze check (l.256), so a root Carl snoozed after it finished settles at its outcome time. #51402 (a thread added to a snoozed group is snoozed with it) does not change the order.
- **The thread list's shared model (#48707):** Loom's side-thread nesting and inbox rule ride on upstream's `partitionThreadList` on the web (trial `Sidebar.tsx` l.740 to 749), and the phone's attention labels ride on `thread-status`. On the phone, `threadListV2.ts` is conflicted (B.10 `o@72`, `c@111`; wrappers @260 to 263, @313 to 316, guard @848). `client-runtime/src/state/threadStatus.ts` is touched by #53006 and #55062, with no new status.
- **The shell wire:** Loom's `loom: true` lives in upstream's `omission` object (`client-runtime/src/state/shell.ts` l.1198). Loom's row fields `openQuestions` and `workstream` are named in the patch schema and in the wire policy (`orchestrationV2ShellWire.ts` l.128 to 129: `openQuestions: "empty-array"`, `workstream: "keep"`), and the snapshot's `goals` is in the contracts (trial `orchestrationV2.ts` l.2940, with Loom's other lines at l.2723 and l.2858; touched, 893 lines of churn, Gate 2s reads).
- **Search: the project chip keeps its own Loom scope field (DL-3012, DL-3110, DL-3175):** trial `client-runtime/src/state/loom/threadSearch.ts` l.86 to 133 (not touched), and `state/threadSearch.ts` l.241.
- **Right-panel storage version 18 (DL-3016):** trial `rightPanelStore.ts` l.183 (conflicted, B.7 `c@361`, `B@1167`). Upstream is still 17 at the target.
- **Preview tabs (#49834)** taken as shipped; Loom's openers keep kept tabs.
- **Read aloud (#35910)** taken as shipped, off by default; this week's commits are highlighting and pronunciation fixes.
- **Cmd/Ctrl+Enter in an idle thread sends and moves to the next thread (#49032)** taken as shipped. It is already in Carl's `keybindings.json`. Issue #637 is fixed by PR #665.
- **The Welcome page's provider order (#49783)** taken as shipped: it appears only on a workspace with at most one thread, and on Loom its rows come from the pi-only provider list.
- **Restore an `export` an upstream file dropped when a Loom file imports it (DL-3009, DL-3051):** `decodeServiceState` (trial `cloud/serviceProtocol.ts` l.246 to 247) and `storageCleanupActivityAt` (`storageCleanup.ts` l.244 to 246), both touched and intact. This pull adds `ThreadSettlementServiceV2` (above). A deleted upstream constant is inlined, not restored. The same rule covers `lostdecls-automerged.txt` (9 files) and `loom-only-imports.md`.
- **Foreign-home guard on every checkout mutation (DL-2105, DL-3145):** intact at trial `CheckpointStore.ts` l.188, l.203 (not touched) and `GitVcsDriverCore.ts` l.4683 (touched). This pull it goes:
  - inside upstream's new `autoPullDefaultBranch` body (`VcsStatusBroadcaster.ts`, B.5, DL-3528);
  - into `serverRuntimeStartup.ts` (B.3).
  
  S2a checks this week's other new checkout writes (#53503's checkpoint renames, #54304's worktree cleanup) and adds the guard to each.
- **Loom's batched git status (DL-1614, DL-2102, DL-2548; DL-3528):** upstream's per-folder poll loop is dropped and Loom's per-repository batch stays (trial `VcsStatusBroadcaster.ts` l.943, l.1062; conflicted, B.5). Upstream's idle-poll sampling line joins Loom's poller. Platform lane.
- **Dev copies never carry per-instance work (DL-3146):** `PER_INSTANCE_TABLES` and the `^(workflow|cluster)_` prefix are intact at trial `persistence/threadTreeSlice.loom.ts` l.106 to 110 (not touched). Nothing to add this week (135's `gate_script` is a column).
- **Issue #607's carries keep their answers:** both scroll memories stay, and folder memory stays narrowed to Changed only. Upstream did not touch `previewPosition.ts`, `rememberedScroll.loom.ts` or `fileTreeExpansion.ts`. Pi patch 0001 (`infra/pi-patches/0001-pi-cwd-override-rpc-resume.patch`, not touched) is retired by open PR #698; until that merges, it stays.
- **Usage (unchanged):**
  - Loom's hub reader with its last-good-reading rule (DL-2080, DL-2081; `cliproxyApi.ts`, not touched).
  - The `enabledSource` guard (trial `UsageLimitSources.ts` l.440; touched), with the no-redirect line at l.597.
  - Loom's `retractUsageLimits` honours `published` (trial `managedProvider.ts` l.38 to 41, l.518; touched).
  - `loomJobs`' idle term and pin (pull 17) are unions in B.4's hunks 5 and 7.
- **A run-less (V1-imported) source has no starting message (DL-3140):** intact at trial `ProviderTurnStartService.ts` l.2230, l.2262, l.2283 (conflicted file, outside its two hunks).
- **Linked environments are always on (new, DL-3525, #52140), taken as shipped; Loom's linked-machine errors follow upstream's wording (DL-3143):**
  - `LoomLinkClient.ts` reads `PeerLinks.disabled` (a managed policy) instead of the retired switch.
  - Its refusal text and the peer-error string it matches (trial l.59, broken by #52140's rewording) follow upstream's, and `crossing.test.ts` l.721's case is re-pointed.
  - The exported transport messages are intact (l.55 to 56; `PeerMcpClient.ts` l.87).
  - Carl already had the switch on, so only the now-pointless Labs switch disappears. Platform lane.
- **Loom's own `t3` commands are feedback subjects; Codex replay ids reduce to their uuid (DL-3148):** trial `FeedbackReport.ts` l.217 to 230 (touched) and `effect-codex-app-server/src/replay.ts` l.200 (not touched).
- **The wire benchmark measures upstream's shell wire with `loom: false` (DL-3142):** trial `wireTransferBenchmark.integration.test.ts` l.305 (touched).
- **The web test environment answers `loom.threadShell` (DL-3176):** trial `apps/web/test/fakeEnvironment.ts` l.462 (touched). The silent merge dropped `assistantItem` and `emitThreadEvent` from that file (`lostdecls-automerged.txt`); S2b restores them if a Loom test uses them.
- **A goal-only change reaches the client's saved thread list (DL-3230):** trial `client-runtime/src/state/shell.ts` l.332 (touched by #49808 and #53062). Gate 2c reads #49808's reconnect path against it.
- **Follow-ups row 27 (a stale Tasks panel can delete a goal task): closed.**
  - PR #684 makes a panel edit change one task (`apps/web/src/loom/goalTaskEdits.ts`, `GoalTasksPanel.tsx`, not touched).
  - PR #660 resends goals on reconnect (`loom/projection/LoomGoalBroadcast.ts`, not touched). Its RPC lines are intact at `RpcAuthorization.ts` l.277 and `RpcInstrumentation.ts` l.300 (touched).
  - `RpcInstrumentation.ts` lost `rpcInstrumentationLayer` in the silent merge; Gate 2s confirms that was upstream's rename.
- **Settings → Tools stays gated by upstream (DL-3231):** see Carl's ruling above.

**Spent or retired, by name**

- **Mid-turn messages steer (DL-1463): retired.** `followUpBehavior` defaults to `steer` in upstream's own contract since #24718 (October). Trial `contracts/src/settings.ts` l.572 to 573 is upstream's line, so Loom carries nothing.
- **"Pi's idle release: per §8.1 row 1; S1 applies the recommendation"** (pull 18 behaviour line): spent, now Carl's ruling (DL-3251, DL-3514).
- **"The watched restart (DL-2724) is moot":** retired; nothing carries.
- **"Replay (dev) is unusable on Loom's pi-only registry"** (pull 18 DL-3232): retired. It is usable since Loom #703: the free Replay (dev) turn runs on a dev server seeded with real data, through the `isDevReplayInstance` arm in `ProviderSessionManager.ts` (B.3).
- **Pull 18's Superseded list** (`VITEST` guard DL-3014, dev-runner `HOST` default DL-3054, `path[1] === "issue"` DL-3055, `PROJECT_READ_ABSOLUTE_FILE_PATH_MAX_LENGTH`, `filterSidebarV2VisibleThreads` DL-3080, `upsertFileSurface`'s regex DL-3083, #49319's deleted test lines DL-3036): done in pull 18, and none came back.
- **"No new fork migration; one in-place edit of 1065; Loom's head stays 1073":** the 1065 edit is done (DL-3050). This pull's line is under `Migrations.ts`.
- **"`AGENTS.md`: `HEAD`'s text plus one fact (`apps/mobile-nitro`)":** that fact is in `HEAD`. This pull's line is above.
- **"No agent tool was added or dropped upstream this week":** a pull 18 measurement. This pull's is under "Tool exposure".
- **"`apps/mobile-nitro` taken as shipped and inert"** (pull 18 behaviour line): folded into Carl's ruling on the second phone app.
- **Pull 18's test-harness and type-follow rows** (DL-3053, DL-3110, DL-3141, DL-3147, DL-3172, DL-3173, DL-3215): spent. Each followed an upstream signature once, and the lines are on `main`.
- **Follow-ups row 6** (the move split): done by PR #692, re-homed this pull by DL-3521.
- **Follow-ups row 8** (the deploy build): done (DL-3254).
- **"`pnpm ship` is untouched":** retired by DL-3507.

**Behaviour (new this pull, decided by doctrine or by an earlier ruling)**

- **Thread groups taken as shipped, off; the Subagents panel taken as shipped (DL-3526):**
  - Thread groups (#51000): `threadGroupsEnabled` defaults to `false`. No Loom hunk, and the agent tool is hidden while the switch is off.
  - The Subagents panel (#49751) lists Loom children, with no Stop on Loom rows (that falls out of `sideThreadKindOf`). Opening one navigates (DL-3519). On the phone, upstream's Agents panel lists Loom sub-threads, taken as shipped.
  - §8.1 row on listing Loom children.
- **Esc stops a running turn (DL-3527, #50351), taken as shipped:** each of Loom's three Escape handlers outside a dialog calls `preventDefault`, so Escape closes the Loom thing and leaves the turn running. §8.1 row. Web lane.
- **Copied thread links open on Loom's own server (DL-3520, Loom #686):** `shareOrigin()` re-homes into `useActiveCopyReferenceTarget.ts` and the palette's copy-link block (#52141, #54976; trial `useActiveCopyReferenceTarget.ts`, upstream only, unmarked edit). Loom's page-origin links stay beside upstream's `appOrigins` (#53431). Web lane. Gate 1 reads.
- **Loom's archive search is Superseded by upstream's; Loom's nesting stays (DL-3522):** take upstream's box and filter (#55246). Re-apply Loom's nesting of children under their archived root (`archiveRowsOf`, a matched child keeping its ancestors), and keep the Find shortcut working (trial `ArchivedThreadsPanel.tsx`, conflicted, B.8, five hunks). Web lane.
- **Pop-out thread windows: desktop only, off:** `threadPopoutWindowsEnabled` defaults to `false`, under Labs (#49694, #51939). The cockpit's web and phone clients never show it. A DL row when S2b makes it.
- **Voice and dictation as shipped (#52979, #52526, #54148, #53104):**
  - The cockpit's pages are plain HTTP on the tailnet, so browsers offer no microphone there, before or after.
  - On the phone, the composer gains a mic and Settings → Voice → Enable dictation (on, stored on the device), and transcription stays on the phone.
  - Server-side English clean-up (a 27 MB ONNX tagger, downloaded on first use) runs only if dictation ever runs on the server.
  - A DL row when S2b makes it.
- **Linked environments always on:** see DL-3525 above.
- **Labs asks for consent once per device (#54902), taken as shipped:** `labsWarningAccepted` is a client setting, default `false`, so each browser and phone asks once. A DL row when S2b makes it.
- **Upstream's new settings take upstream's defaults** (the DL-913 rule):
  - `usageLimitsShowUsed: false`, `labsWarningAccepted: false`, `threadPopoutWindowsEnabled: false`, `threadGroupsEnabled: false`, `workflowsEnabled: false`.
  - **Prompt suggestions on by default and inert for pi:** `promptSuggestionsEnabled: true` (#53066, moved to Settings → Threads). Only Claude and Codex predict a next prompt, so nothing appears in pi threads.
  - **Background compaction for pi kept off:** `backgroundCompactionEnabled: false` (#52992, #53064, #55044). Upstream extends this one Labs switch to pi; Loom leaves it off and adds nothing.
- **Scheduled-task gate scripts taken as shipped (#50365):** a human-only Settings field, empty by default. `schedule_task` omits it, and Loom's `prompt_author_thread_id` (#691) sits beside `gate_script` in `ScheduledTaskService.ts` (B.3 unions). Migration 135 adds the column.
- **The merge queue taken as shipped (#53898):** the in-app Merge joins a repository's merge queue. Loom's repository has none, so nothing changes for Loom PRs or `pnpm ship`.
- **Quoting file lines beside Loom's Query and Comment: run both (#52099):** upstream's Quote/Comment toolbar is on a file's source view, and Loom's Query/Comment card is on the rendered `.mdx`. They are different surfaces with no shared key. The review-comment card's new file (`UserMessageReviewCommentCard.tsx`, #49477) narrows to `LineReviewCommentContext` (B.6).
- **The question-card redesign taken as shipped; Loom's rail keeps its radio (#53321, #53322, #55209):** upstream's question panel shows numbered option rows and deletes `OptionRadio`. Loom's open-questions rail (`apps/web/src/loom/openQuestions/OpenQuestionsRail.tsx`) keeps its round radio, re-homed into a Loom file. Loom's one-line summary (DT-36) and question age keep their places in `ComposerPendingUserInputPanel.tsx` (conflicted, B.6). Web lane.
- **Upstream refuses messages to an archived thread (#53062), taken as shipped:**
  - `message.dispatch`, run-output submit and checkpoint rollback refuse an archived or deleted thread (trial `Orchestrator.ts` l.8346, l.13981, l.16522).
  - Archiving a thread also closes its open questions.
  - No message on the cockpit has reached an archived thread after its archive time.
- **Usage-page period keys on macOS outrank Loom's tab jumps there (#54942), accepted:**
  - Upstream adds `mod+alt+3`/`mod+alt+4` for the Usage page's month and quarter on macOS (`usagePageOpen && isMac`). These are later rules, so on that page, on a Mac, they outrank Loom's `tab.jump.3`/`4`; nowhere else changes.
  - First boot rewrites Carl's saved `mod+shift+3`/`4` with `!isMac` and adds the Mac pair to `keybindings.json`.
- **The pre-split database refusal:** see "A database from before pull 9's ledger split is refused" above.
- **`apps/mobile-nitro` inside the check and the install, not Loom's build:** see Carl's ruling 5 above.

**Superseded Loom hunks this pull** (each a DL row when its session deletes it, unless numbered)

- **Loom's `allowBuilds` `onnxruntime-node` lines** (DL-3510): `pnpm-workspace.yaml` l.29 to 31, Superseded by upstream's line (#53104). Lead, opening.
- **Loom's archive search** (DL-3522, the search half): Loom's `ArchiveSearchInput` component and its query state go, Superseded by #55246. Nesting and Find stay. Web lane.
- **`LoomClientSettingsPatchFields`** (DL-3523): `contracts/src/settings.ts` B.9 `o@2493` (Loom 100 lines, upstream empty).
  - #54323 derives the patch type from `ClientSettings`, so Loom's five client settings stay patchable through `...LoomClientSettingsFields` (trial l.445).
  - Delete `LoomClientSettingsPatchFields` (`settings.loom.ts` l.130 to 135) and its `settings.ts` l.22 import.
  - Re-point `settings.loom.test.ts` l.16 and l.90 to `ClientSettings` decoding (Rule T).
  - Platform lane.
- **Loom's `RevisionImage`** (DL-3524): Loom's revision-keyed workspace image (`RevisionImage`, `useWorkspaceMutationRefresh` in `WorkspaceImagePreview`) is Superseded by #54097. Web lane.
- **Loom's part-less event id in `IdAllocator.ts`:** `event:<UUIDv4>` gives way to upstream's `event:<UUIDv7>` (#52984), and the trial's stray `NodeCrypto` import goes with it (DL-2610). Core lane.
- **The desktop preview `Manager.ts` comment and its test edit:** Loom's same-document pick guard (trial `apps/desktop/src/preview/Manager.ts` l.2602, B.10 `o@2601`) is Superseded by #50615. Loom's four `toBeUndefined` asserts in `Manager.test.ts` give way to upstream's `not.toHaveProperty` loop. Platform lane.
- **Loom's `Sqlite.ts` early return:** Superseded by upstream's migration gate (#54688) once DL-3513's clause is in (B.5 `o@95`). Platform lane.
- **`threadProjectGroup`:** dropped with #53110 (B.8). Loom's unmarked `getAppModelOptionsForInstance(settings, entry)` call shape takes upstream's. Web lane.
- **`rootIsVisible`:** replaced by upstream's `memberIsVisible`. Platform lane.
- **The right-panel store's `toggle` action:** gone with #51939. `fileMarkdownBaseDir` delegates to Loom's `documentBaseDir`. The Diff panel's review follow re-homes onto upstream's `threadRef` prop (the prop is the panel's own thread; `threadRef` inside the component is the followed review). Web lane.
- **Loom's short-retention idle arm** (DL-3514, conditional): `SHORT_IDLE_TIMEOUT_MS` and the short arm of `sessionComposerLive.ts` l.356. S2a deletes it only if the test still asserts 30 minutes without it.
- **Every Loom test line in a block #53201 or #53528 deleted that the zone files mark "drop"** (Rule T, DL-3512).

### 8.3 Findings that need no ruling now

Every follow-up S0 found is a row in [`follow-ups.md`](follow-ups.md) (rows 1 to 42); this section does not repeat them. The open `post-pull` issues, against this week's upstream:

- **Merge work this pull:** #598 item 2 (B.5: Loom's thread-search rebuild after `VACUUM` goes inside upstream's restructured compaction; row 3), #601 item 1 (B.6: the collapsed question's summary line; row 4), #609 (B.1: Loom's guard in `scripts/lib/cli-external-packages.test.ts` beside upstream's new `installScriptOnly`; row 24). PRs #670, #682 and #685 are the rest of each fix (§8.1).
- **Changed by upstream:** #612 may grow or shrink (#55202 makes request spans larger, #50503 thins browser spans; row 5); #652 item 2 now also waits on this week's launcher fixes (#52096, #54027, #54316; row 6) and item 1's phone list grows (row 1); #636's fix, PR #708, meets upstream's delete purging checkpoint rows (#55134) and keeping shared worktrees (#50790, #52039, #52116, #53454); #635's fix, PR #705, meets upstream's reworked sidebar and phone rows (#51379, #54214, #55035, #55043, #55201), while `threadRowLayout.ts` is unchanged so its item model still fits (row 22); #597's gate lines in `AGENTS.md` change under DL-3507, and its item 1 (the English-only rule) is unchanged (row 21).
- **Unchanged by upstream:** #607 (item 4, PR #698; the standing phone-app check read at this pull: store build `apps/mobile`, trial id `com.t3tools.nitrotrial`; row 23), #613 (items 4 and 6: this deploy is the next chance to read both; row 1 for item 4).
- **Carl's calls from earlier recaps:**
  - *Sidebar pills as row-editor items* (#635; pull 17's recap, PR #641): he ruled on 8 Dec in the intent brief behind PR #705 ("Yes, make them an editor item now"). The PR waits on him with three questions open. Changed by upstream this week (above); its rebase is row 22.
  - *Delete reaching Loom's records* (#636; PR #641): he ruled on 8 Dec ("Everything Loom and pi hold for it, including pi's session file") and on 9 Dec of PR #708 "Ship as is - I have no need whatsoever for secure delete, that's over-engineering I did not ask for". The PR waits on his merge. Changed by upstream this week (above); row 22.
  - *Moving workstreams onto upstream's durable workflows* (PR #641): unanswered. Outside this pull, unchanged by it: upstream's 33 workflow commits are fixes, right-to-left text and paging (#51185), and neither change the study said would reopen it (restarting a long run on a fresh history, adding work to a run from inside a thread).
  - *Moving two lines in his `keybindings.json`* (#637; PR #641): moot, PR #665 fixed it in code on 8 Dec. Changed by upstream: the Mac Usage shortcuts (row 2).
  - *"Show agent usage?" for pi* (PR #641): answered; the live settings hold `usageAccess: "allowed"` for pi.
  - *The host's Rust compiler* (pull 18 row 28): unanswered, recommended left as it is. Outside this pull, unchanged by it.
  - *Pi reading Settings → Tools* (pull 18, DL-3253): built on a branch, waiting on his word. Changed by upstream: an agent's MCP server can be turned off from its sign-in notice, for Claude and Codex only (#52997); row 16.
  - *PR #693, the review gate's rework clause*: he asked on 8 Dec for a discussion ("I think we need to have a discussion about this, I don't fully understand what issue we're addressing here, and what the value is"). Outside this pull, unchanged by it.
  - *Pull 17's and pull 18's post-deploy recaps* (PRs #641, #664) wait on his "ship it". Outside this pull, unchanged by it.
