## 8. Pre-rulings

### 8.1 Questions for Carl

Five rows, against nine in pull 17. Each is here because upstream changed
something Carl would see, pay for or one day have to rebuild, or because a
setting on the live install is his. Every row has a recommended answer, and
**S1 starts under the recommended answers: no row blocks S1.** "All as
recommended" is a complete ruling. Rows are ordered by what rides on them.

Who waits on which row, if Carl has not ruled when it is reached: nobody
waits on rows 1 to 4 (S1 applies row 1's recommendation; a different answer is
one line in S2a); the deploy note waits on row 5, after S3 has timed the build.
Things that need no ruling this time, because Carl ruled the same way before
or upstream's change is invisible on his install, are in §8.2 (the deploy
order, read aloud, Cmd+Enter, snoozed finished roots, the Welcome page).

| Decision | Options, and what Carl sees or loses under each | Recommendation | Who waits; cost of a different ruling after S1 | Ruling |
| --- | --- | --- | --- | --- |
| **How long an idle pi thread keeps its pi process.** Upstream now shuts an idle agent down after 2 minutes, rather than 30, for any agent that can resume from its saved session, and this week pi says it can (#49083). Today every pi thread that is not a long-cache root stays up for 30 minutes after its last turn, and pi keeps its prompt cache warm for that half hour. Last week 141 turns on such threads came 2 to 30 minutes after the previous one: under upstream's rule each would wait a few seconds for pi to start, and the 93 that came 5 to 30 minutes later would pay to rebuild their prompt cache (about 12 times the price of reading it for that prompt). Long-cache roots keep Loom's 2 hours either way (§6.3) | **Keep 30 minutes for pi:** nothing changes; a child or root he comes back to within half an hour answers at once on a warm cache. Loses upstream's memory saving (idle pi processes stay up to 30 minutes, as today). One line in a Loom-only file. **Take upstream's 2 minutes:** fewer pi processes on the VM; a thread idle over 2 minutes pauses for a pi start on its next turn, and one idle 5 to 30 minutes also pays a full cache write; the sidebar's cache gauge may show "kept warm" for a minute or two after the process has gone. **A middle value** (for example 10 minutes): between the two; Carl picks the number | Keep 30 minutes. Cache warming is a deliberate Loom investment, the memory is what the VM carries today, and upstream's change is a general memory saving, not a fix for anything Loom hit | Nobody waits: S1's server lane makes the recommended edit (`sessionComposerLive.ts`). A different answer is one line in S2a, or later |
| **"Move to project…" now appears on every root thread, and on a workstream root it would split the workstream.** Upstream added moving a thread to another project from the thread menu, the command palette and the phone (#47234). It moves one thread at a time and refuses sub-threads, so moving a Loom root moves only the root: its children stay behind in the old worktree and project, its goal stays filed under the old project, and new children would start in the destination project's main folder rather than a worktree. No agent can trigger it; moving the root back undoes it (§6.13) | **Take it as shipped:** the item shows on every root; moving a root that has children splits its tree, and nothing warns. **Take it, plus a Loom refusal for a root with sub-threads:** the item is hidden and the server refuses for a thread with Loom children; plain roots and childless threads still move. A few lines in a Loom module and one menu condition, as a follow-up. **Move the whole workstream and its goal together:** real feature work, its own goal | Take it as shipped now, and file the refusal as a follow-up (`follow-ups.md` row 6). It is a deliberate act Carl would rarely take, and a split tree is recoverable | Nobody waits. S1 resolves no hunk differently under any answer; the refusal is the same small change before or after the deploy |
| **Upstream is trialling a second phone app.** This week upstream added `apps/mobile-nitro`, a port of the phone app to a different native toolkit, shipped to TestFlight under a separate trial app id. The App Store and Play builds, and Loom's own APK, still come from the current app, and upstream now lands each phone feature in both. If upstream retires the current app, Loom's phone features (the workstream screen, Tasks tab, hand-back and control cards, search chips, the document view, the in-app update notice: about 7,100 lines of Loom phone UI) and Loom's self-hosted APK build would need porting: several weeks of agent work plus a phone pass only Carl can run (§6.8) | **Watch:** each pull's phone researcher checks whether upstream's store build has moved to the new app; nothing changes now; if it moves, a port becomes its own goal then. **Prepare now:** as Loom phone work comes up, put its logic in the shared client package rather than the phone app, so a future port is smaller; slightly more work per phone change, no visible difference. **Port early:** start the port before upstream decides; weeks of work that may be wasted if the trial is dropped | Watch, and prepare opportunistically: new Loom phone logic goes in the shared client package where that is natural (`follow-ups.md` row 7). Nothing in this pull changes | Nobody waits; no cost to the tree under any answer |
| **A Settings → Tools page for MCP servers that Loom's pi threads do not use.** After the deploy, Settings gains a Tools page. It shows "No MCP servers" and, under "Found in your agents", the four MCP servers in his Claude Code configuration, each with an Add button. Adding one saves it, but no pi thread gets it: upstream has not taught its pi support to read this list, and the page does not say so (its help page does). Labs also gains an "MCP gateway" switch, off, which only matters for servers on this page (#47948, #47943; §6.11) | **Take as shipped:** the page and the switch appear; nothing changes for any agent; the risk is adding a server there and expecting pi to use it. **Hide the Tools page:** no page; one or two marked lines in upstream's settings navigation, carried every pull. **Make pi read it:** pi threads get the servers added there; its own goal with evals, because it puts more tools beside Loom's roles | Take as shipped. It costs nothing, and hiding it adds a fork line to a page upstream is actively building | Nobody waits. Hiding is a small S2b edit, or later |
| **Should the cockpit's deploys build only the server and web app?** A deploy runs the whole repository's build. After this pull that also builds upstream's new documentation site (#44630), on top of the marketing site it already builds; Loom serves neither. The setting is in `~/loom-releases/deploy.json`, the live install's configuration, which is why this is his (§6.19) | **Leave it:** deploys take longer by an amount S3 measures, and a deploy fails if the docs site fails to build; nothing else changes. **Build only the server and web app** (`"build": ["pnpm", "exec", "vp", "run", "--filter", "t3", "build"]`, the form `deploy/README.md` already documents): faster deploys, one fewer way to fail, nothing visible lost | Build only the server and web app, once S3 has timed `pnpm build`; an agent sets it on his word | The deploy note, after S3. A different answer later is a one-line settings change |

### 8.2 Pre-rulings the runbook carries (not questions)

Every pull 17 §8.2 ruling and Carl's rulings after it (DL-2720 to DL-2729)
are restated below as amended, or marked spent. "New" marks a ruling this pull adds because doctrine
or a standing rule already decides it. Each Superseded deletion is a DL row
when its session makes it. "Touched" means upstream changed the file this
week, so S2 and Gate 2 judge any change there against the ruling, not against
upstream's side.

**Merge mechanics**

- **Lockfile:** take upstream's `pnpm-lock.yaml`, resolve
  `pnpm-workspace.yaml` and the manifests per B.1, then `vp i` until a pass
  leaves the lockfile unchanged (DL-1220). Never hand-merge its 41 hunks.
  **This pull the merge drops no Loom dependency silently** (all 190
  Loom-added manifest lines are in the trial). Bundled pi stays at 1.6.1 with
  its patch; `minimumReleaseAge: 0` stays.
- **`Migrations.ts`:** upstream verbatim (byte-identical in the trial).
  Upstream adds **121 to 133** and edits no existing migration. **No new fork
  migration; one in-place edit of fork migration 1065** (two trigger drops,
  §6.2, DL-3008); Loom's head stays 1073. The two-ledger migrator is
  untouched by upstream this week.
- **`UPSTREAM_BASE`:** S3 sets it to `4cf5a21959a864e427b32ad3c3f442f25f49942c`.
- **`routeTree.gen.ts`** is regenerated at the close; the diff keeps Loom's
  routes and adds upstream's.
- **Files that cannot carry a `// loom:` marker:** pull 15's list stands; no
  addition to `unmarkedsweep.allow`. `agentContextBudget.json` takes
  upstream's values (6,348 / 7,936 / 63,244) and S2a re-measures
  `mcpToolListJsonBytes` (DL-1654; expected about 63,330).
- **Translation (amended):** catalogues are upstream's, verbatim; Loom never
  runs `i18n:generate` (DL-2416); the translation-lint exclusion for Loom's
  own files stays (DL-2023), intact at trial `vite.config.ts` l.658 to 669.
  **New:** Rule I18N's wrapped form is General Translation v12's tagged
  template (§6.7, §7.1). **New (DL-3013):** `check:changed`'s i18n step is
  turned off by one marked line in `scripts/check-changed.ts`, because it
  fails on every Loom tree for the reason DL-2416 accepted.
- **React Compiler** (no `useMemo`/`useCallback` in web files, DL-1273),
  **Effect reasons** (DL-1605) and **the jsdom allow-list** (12 entries,
  intact at trial `vite.config.ts` l.8 to 20): unchanged.
- **Catch-up merges are standing steps (new, DL-3003):** one before S3, and a
  final one plus `git ls-remote origin refs/heads/main` immediately before the
  shipper (§9).

**Agents: tools, prompt text, model-read files**

- **Tool exposure:** unchanged. **No agent tool was added or dropped upstream
  this week** (§4.1; the README's grep was right). `families.ts` and
  `families.test.ts` need no edit. `WorkflowToolkit` stays in
  `UPSTREAM_WITHHELD_TOOLS` (DL-2612, trial `families.ts` l.168); the nine
  pinned PR tools stay (DL-2418, l.117); issue, feedback, theme and message
  tools stay withheld (DL-2416). Loom threads keep the capability set
  `["workstream", "pull-requests"]`.
- **A Loom child may watch its own PR (DL-471):** intact at
  `PullRequestWatchService.ts` l.144 (touched); the reactor's DL-474
  parameter is a union with #46571's `"moved"`.
- **Pi's system prompt gets no orchestration or PR-linking text (DL-905):**
  intact (trial `mcpExtensionSource.ts` l.2, l.698 to 703); a withheld tool
  stays hidden under its `mcp__t3_code__` alias (l.545, l.565 to 566);
  #41779's alias handling intact.
- **Upstream's sender note is skipped for pi** (DL-2074, DL-2416): intact in
  both call sites (trial `ProviderTurnStartService.ts` l.1454 to 1458,
  `ProviderTurnControlService.ts` l.466 to 469; both touched, silently
  merged; Gate 2s reads).
- **Model-read text:** no role file, addendum, skill or Loom tool prose
  changes in this pull. Upstream's own re-described tools reach pi as
  upstream wrote them (§4.5). **`AGENTS.md` (amended):** `HEAD`'s text plus
  one fact (`apps/mobile-nitro` in "Where code lives"); upstream's Languages
  bullet, "do not run repo-wide checks", the PR Verification rule and the test
  keep bar are not taken. Gate: `git diff HEAD -- AGENTS.md` is that one line.
- **Per-thread MCP servers and skills for pi threads** (pull 17 §6.3): only
  if Carl asks; Settings → Tools is §8.1 row 4.
- **Text generation stays on pi through the hub:** `disableExtensions:
  false` and `status.ts`'s probe skip intact (DL-2072).

**Unchanged, intact in the trial** (pull 17's standing rulings, restated;
each Loom line named here is present in the mid-merge tree)

- **Standing settings defaults (DL-913):** `autoResumeLimitedThreads: true`
  (trial `settings.ts` l.1567 to 1568); pi enabled by default and never in the
  disabled-by-default driver list (B.9's `settings.ts` hunk @1975 keeps it;
  taking upstream's line breaks it); allow-list model fields
  (`LoomModelPreferenceFields` @405, `shared/src/serverSettings.ts` @485 to
  486); `contextWindowMeterEnabled: true` in `settings.loom.ts` l.126 (not
  touched; DL-2411). `settings.ts` touched (8 commits). New upstream fields
  take upstream's defaults (`mcpGatewayEnabled: false`, `environmentName: ""`,
  read-aloud off, `githubStarPromptDismissed: false`).
- **`builtInDrivers.ts` is Pi-only** (touched: B.4 drops the dead
  `GrokDriver` import).
- **Thread search keeps Loom's index (1065) with upstream's surfaces**
  (`server.ts` trial l.838; `ThreadSearch.ts` touched, all seven Loom lines
  intact; §6.5). DL-2523's `Omit` intact at `ThreadSearch.ts` l.690.
- **Rollup (DL-1715) and the cold-shell join (DL-1650):** `ProjectionStore.ts`'s
  join intact at trial l.11975 to 12041; `ShellStream.ts` touched, its four
  hunks re-apply DL-1404, DL-1650 and DL-200 (B.3).
- **`PreviewView` annotation survives unmount (DL-1214):** `PreviewView.tsx`
  touched (#46418, silently merged), Loom's per-tab pick intact at trial
  l.118 to 124; its only test is kept and re-homed (B.7).
- **"Star on GitHub" toast hidden (DL-1725):** `useComposerSend.ts` touched,
  intact at trial l.1806, with DT-67's title keep (l.1715) and the `/handoff`
  and `/retro` intercepts (l.900).
- **Mid-turn messages steer (DL-1463):** `followUpBehavior` default `steer`
  intact (`contracts/src/settings.ts` l.570 to 571); upstream's #49707 rebinds
  "send oldest queued now" to Ctrl+Enter.
- **Loom children open by navigation, not beside their parent (DL-2412,
  DL-2413, DL-2400):** `sideThread.ts` not touched (l.21, l.26);
  `ThreadRelationshipsControl.tsx` touched, clause intact at trial l.959;
  `useThreadLifecycle.tsx` touched, intact at l.519.
- **Loom's SQL statement-span opt-in stays (DL-2505):** `Observability.ts`'s
  hunk keeps `withoutSqlStatementSpans` beside #50339's `sampleRoutineSpans`.
- **Comment-prune collateral, quarantine, cockpit worktrees trusted via host
  config:** as pull 15.
- **Not superseded, both kept:** Loom #527 (a finished Loom root settles at its
  outcome time once its PR is known not to be open) beside upstream's #41116
  (inactive threads with an open PR deferred); intact at trial
  `ThreadSettlementService.ts` l.244, l.274, l.445 (touched, silently merged).
  Loom's auto-settle race guard beside #29934's queued-wake wait; intact at
  trial `Orchestrator.ts` l.17458 (touched, conflicted; B.3). The third half
  of pull 17's line (pi's 30-minute idle release) is now §8.1 row 1.
- **Setup scripts for agent-asked worktrees follow upstream (#42386):** a
  worktree an agent asks for below Full access skips the project's setup
  script; every Loom thread runs Full access, so `bootstrap-worktree.sh` runs
  where it runs today. Intact at trial `WorktreeMcpService.ts` l.191, l.468
  (touched twice this week; B.5 and `follow-ups.md` row 19).
- **Thread handoff and "Continue on another machine" stay as upstream ships
  them:** inert on the cockpit (no cloud link, 0 peer links; the agent tools
  withheld). `apps/server/src/peer/handoff/` touched (17 commits), no Loom
  line in it.
- **Re-imported provider thread ids take Loom's digest form:** `deriveId` in
  `packages/provider-core/src/server/IdAllocator.ts` l.204, l.219, l.251 (not
  touched).
- **Terminal cycling (#30664, DL-2417's view):** upstream's `ctrl+alt+[`/`]`
  while a terminal is focused off macOS takes precedence over Loom's
  `mod+alt+[`/`]` tab switching there; with DL-2670's order intact at trial
  `packages/shared/src/keybindings.ts` l.84 to 92 (touched, 6 commits; §6.20).
- **Sidebar:** search results stay open after opening one, for Loom's result
  kinds too (#30278; the only `clearThreadSearch()` is the Escape handler,
  trial `Sidebar.tsx` l.1763); **a lost connection outranks Loom's attention
  label in a row's status (#25471)**, intact at trial `SidebarThreadRow.tsx`
  l.1016 to 1032 once B.8 hunk 1 keeps `upstreamRunStatus`; the green and red
  `+N −N` stays off the card (#42576). All three files touched; B.8.
- **Phone:** Loom's monospace text follows upstream's font setting
  (`font-mono`, #43840), intact at `WorkstreamBadge.loom.tsx` l.96, l.154 and
  `ShelllessSearchResultRow.loom.tsx` l.84; **Loom's row badges and
  waiting-question line ride on upstream's configurable row** (the waiting
  question in `error`, `loomEntries` before the Pull request item), intact at
  trial `thread-list-v2-items.tsx` l.1933 to 1971 and l.2708, with B.10 hunk 2
  keeping the slot on #48707's `alignToTitleLine` call; the Workflows tab is
  as shipped (touched, 6 commits, no Loom line).
- **Files and panels:** rendered `.md` previews take upstream's piece
  renderer with Loom's wide-table bleed (`BleedFrame`, trial
  `FilePreviewPanel.tsx` l.1361) wrapped around it; Loom's `.mdx` renderer and
  8 MB read stay (B.7, `projectFilesQueryState.ts` hunk 1); Loom's wrapped base
  label in the Changes row stays (#627, trial `GitActionsControl.tsx` l.1788;
  touched, 11 commits, silently merged; Gate 2c); Loom's timeline rows stay
  unclipped (trial `MessagesTimeline.tsx` l.1683; touched, B.6). The storage
  version line is amended to 18 (DL-3016, below).
- **Docs:** `docs/internals/glossary.md` stays at its path as a Loom-owned file
  holding only Loom's terms (DL-2504; not touched); Loom's re-homed lines in
  `docs/operations/00_development.md` and `04_observability.md` stay (2 marked
  lines each in the trial; `00_development.md` touched by #49123, see DL-3013);
  upstream's `.coderabbit.config.ts` stays taken and inert (no CodeRabbit
  review runs on Loom PRs).
- **Spent, nothing to carry:** `report:renders` dropped in pull 17 (no script
  left); push-hook approval (#42535), stack auto-merge (#41809) and merges
  pinned to the opened commit (#41761) stay as merged and touch only the app's
  PR panel and the withheld PR tools; `pnpm ship` is untouched. Pull 17's
  Antigravity hub deletion and its legacy `thread:` id arm (#607 item 3) are
  done.

**Carl's rulings from pull 17, restated**

- **Children settle when they hand back, with a Loom guard (DL-2721):** a child
  that has not handed back does not settle on its own (`settleView` in
  `Orchestrator.loom.ts`, not touched upstream); intact. Upstream's settlement
  rule is unchanged this week apart from snooze (below).
- **The "N changed files" card stays gone (DL-2722):** `ChangedFilesTree` is
  absent at the target.
- **Usage asks once for Pi (DL-2723):** unchanged upstream; still Carl's one
  click if not yet given.
- **Delete is permanent (DL-2720):** unchanged; Loom's own records of a
  deleted thread are issue #636, Carl's call outside this pull.
- **Loom's sidebar pills ride with the Provider item (DL-2726):** intact at
  `SidebarThreadRow.tsx` l.1531 and l.1686; their own editor items are issue
  #635 (upstream's editor changed only its labels this week).
- **Durable workflows taken as shipped, off (DL-2727):** stands; nothing new
  is visible with the switch off (§6.12). The rehoming study waits on Carl
  (PR #641's recap), outside this pull.
- **The README's unofficial-fork sentence (DL-2728):** intact at trial
  `README.md` l.5; `git diff HEAD -- README.md` is empty.
- **Newer `main` PRs ride with the pull (DL-2415, DL-2725, DL-2729), new
  for #650:** Carl chose this three times; #650 (goal hand-offs into a plain
  folder start there) rides, and so does any PR a catch-up merge brings in,
  each named in its DL row and in `deploy.md`.
- **The watched restart (DL-2724) is moot:** the 1 Dec host reboot started
  the protocol-4 launcher, which has carried three switches since.

**Behaviour (new, decided by doctrine or by an earlier ruling)**

- **Pi's idle release:** per §8.1 row 1; S1 applies the recommendation.
- **Snoozed finished Loom roots settle (DL-3015):** #46857 moved upstream's
  snooze check after the pull-request rule; Loom's finished-root rule runs
  first, so a root Carl snoozed after it finished settles at its outcome time,
  as upstream now settles a snoozed thread whose PR merged. Accepted; 0 such
  roots today; reverting is one moved `if` in `ThreadSettlementService.ts`.
- **The thread list's shared model (#48707):** Loom's side-thread nesting and
  inbox rule (web) and attention labels (phone) re-home onto upstream's
  `partitionThreadList` and `thread-status` (Rule D, §6.6).
- **The shell wire:** Loom's `loom: true` lives in upstream's `omission`
  object; Loom's `openQuestions` and `workstream` are named in the patch
  schema and wire policy (§6.4).
- **Search:** the project chip keeps its own Loom scope field (§7.3,
  DL-3012), reversing pull 17's Superseded line for the projects half of
  Loom #626.
- **Right-panel storage version 18 (DL-3016):** both sides said 17 for
  different shapes; 18 runs the shared normaliser once.
- **Preview tabs (#49834)** taken as upstream ships them, through the project
  Files tree; Loom's openers keep kept tabs.
- **Read aloud (#35910)** taken as shipped, off by default (§6.17).
- **Cmd/Ctrl+Enter in an idle thread sends and moves to the next thread
  (#49032)** taken as shipped; it is added to `keybindings.json` at first
  start, and Settings → Keybindings removes it (§6.20). DL-2670 (tab rules
  above terminal rules) intact; issue #637 unchanged.
- **The Welcome page's provider order (#49783)** taken as shipped: it appears
  only on a workspace with at most one thread, and on Loom its rows come from
  the pi-only provider list.
- **`apps/mobile-nitro` taken as shipped and inert:** Loom neither builds nor
  deploys it (§6.8).
- **Restore an `export` an upstream file dropped when a Loom file imports it**
  (`decodeServiceState`, `storageCleanupActivityAt`; marked; Rule E); a
  deleted upstream constant is inlined, not restored
  (`MISSING_FILE_ACCESS_MESSAGE`).
- **Foreign-home guard on every checkout mutation (DL-2105):** S2a adds it to
  upstream's two new mutations (`copyCheckpointRefIfUnchanged`,
  `saveIndexRefresh`, §6.21).
- **Dev copies never carry per-instance work:** S2a adds
  `pending_settle_scripts` and the `workflow_` and `cluster_` prefixes to
  `PER_INSTANCE_TABLES` (issue #639 item 4, §6.21).
- **Issue #607's carries keep their answers:** both scroll memories stay;
  folder memory stays narrowed to Changed only; pi patch 0001 waits for the
  platform update. Upstream did not touch `previewPosition.ts`,
  `rememberedScroll.loom.ts` or `fileTreeExpansion.ts` this week.
- **Usage (unchanged):** Loom's hub reader with its last-good-reading rule
  (DL-2080, DL-2081); the `enabledSource` guard refuses a non-`cliproxy`
  source; #46617's no-redirect line joins Loom's `management()`; Loom's
  `retractUsageLimits` honours `published` (B.4, new DL row).

**Superseded Loom hunks this pull** (each a DL row when its session deletes
it): Loom's `process.env.VITEST` dev-proxy guard (DL-1700; upstream's `mode
!== "test"`, #46738; B.1); Loom's web-dev `HOST=127.0.0.1` default and its two
tests (`scripts/dev-runner.ts` l.411 to 416; upstream's `T3CODE_DEV_WEB_HOST`,
#46519; B.5); Loom's `path[1] === "issue"` not-found case in
`gitHubGraphQlClient.ts` (#49353; B.5); `PROJECT_READ_ABSOLUTE_FILE_PATH_MAX_LENGTH`
(upstream's `PROJECT_FILE_PATH_MAX_LENGTH`, the same 4096; B.9);
`filterSidebarV2VisibleThreads` (deleted with upstream's move, Loom's rules
re-homed; B.8); Loom's copy of the path-normalising regex in
`upsertFileSurface` (upstream's `normalizeWorkspaceFilePath`; B.7); every
Loom test line in a block #49319 deleted that the zone files mark "drop"
(Rule T).

### 8.3 Findings that need no ruling now

Every follow-up S0 found is a row in [`follow-ups.md`](follow-ups.md) (rows 1
to 22); this section does not repeat them. The open `post-pull` issues, against
this week's upstream:

- **Merge work this pull:** #639 item 4 (dev copies and workflow tables, S2a);
  #598's pattern recurs on the phone (attention labels, S2b adds the test).
- **Changed by upstream:** #609 shrinks (four of its flaky upstream tests are
  deleted; the `GitManager` agent-shell failure and the `loom-bin/git` loop
  remain); #605 becomes more frequent (#49730, §6.4); #612 may ease (#50339,
  #48971, #49147; the post-deploy session re-measures); #602 item 1 bites
  slightly more often under #48522 (§6.4).
- **Unchanged by upstream:** #596, #597 (now with v12's form for item 1, and
  the database is 5.88 GB), #599, #600, #601, #603, #604 (item 1 open; items 2,
  3 and 7 fixed and intact), #606, #607 (item 4), #608, #610, #611, #613
  (items 4 and 6: this deploy is the next chance to read both), #615, #635,
  #636, #637, #638.
- **Carl's calls from pull 17's post-deploy recap that are still open**
  (moving two lines in his `keybindings.json`, #637; Delete reaching Loom's
  records, #636; the pills as editor items, #635; the workflows study) are
  outside this pull and unchanged by it.
