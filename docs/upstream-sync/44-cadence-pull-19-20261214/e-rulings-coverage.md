## Appendix E: every pull 18 standing ruling, and where pull 19 restates or retires it

Both earlier review gates (pull 17's and pull 18's) sent the runbook back for the same must-fix. §8.2 said the previous pull's standing rulings "are restated", and about eight were missing. A missing ruling leaves a Gate 2 or S2 reader no recorded reason to keep Loom's choice when upstream's silently merged code changes it. This appendix makes the check mechanical: one row per ruling, each pointing at the §8.2 bullet that restates, amends or retires it.

The rows were cut in three sets:
- **R1 to R126:** pull 18's `08-pre-rulings.md` §8.2, split into atomic rulings (one per behaviour, so a bullet with three clauses is three rows), in its order.
- **C1 to C5:** Carl's five rulings after pull 18 (DL-3251 to DL-3255).
- **D1 to D27:** the pull 18 decision-log and follow-up rows that set standing behaviour without reaching its §8.2.

How the file column is read:
- **Conflicted (B.n):** the file is in `unmerged.txt`, and its zone file's hunk must keep what the ruling names.
- **Touched:** upstream changed the file and git merged it without a marker (a Gate 2 read).
- **Upstream only:** upstream changed the file and Loom has no delta in it.
- **Not touched:** `git diff --quiet 4cf5a21959 349fb6fb16 -- <path>`.

Trial lines are in the mid-merge tree. The new rulings this pull adds are §8.2's last three groups, not rows here.

| # | Pull 18 ruling (first words) | Status this pull | Trial file and line | Conflicted (zone), touched, or not touched | Where in §8.2 |
| --- | --- | --- | --- | --- | --- |
| R1 | Lockfile: take upstream's `pnpm-lock.yaml` … `vp i` until unchanged (DL-1220) | intact | `pnpm-lock.yaml` (33 hunks) | conflicted (B.1) | Merge mechanics: Lockfile |
| R2 | Never hand-merge its hunks | intact | `pnpm-lock.yaml` | conflicted (B.1) | Merge mechanics: Lockfile |
| R3 | The merge drops no Loom dependency silently | restated, re-measured: 197 of 197 Loom manifest lines present | 8 manifests and `pnpm-workspace.yaml` | touched or conflicted (B.1) | Merge mechanics: Lockfile |
| R4 | Bundled pi stays at 1.6.1 with its patch | intact | `pnpm-workspace.yaml` l.48 to 50, l.291 to 292 | touched | Merge mechanics: Lockfile |
| R5 | `minimumReleaseAge: 0` stays | intact | `pnpm-workspace.yaml` l.127 to 130 | touched | Merge mechanics: Lockfile |
| R6 | `Migrations.ts`: upstream verbatim | intact | `apps/server/src/persistence/Migrations.ts` | upstream only | Merge mechanics: `Migrations.ts` |
| R7 | Upstream adds 121 to 133, edits none | amended: 134 to 137, none edited | `apps/server/src/persistence/Migrations/134_…` to `137_…` | upstream only (new files) | Merge mechanics: `Migrations.ts` |
| R8 | No new fork migration; one in-place edit of 1065 (DL-3008) | amended: no fork migration and no edit this pull; 1065 complete against 134 | `1065_DropUpstreamMessageSearch.ts` l.12 to 17 | not touched | Merge mechanics: `Migrations.ts`; Spent or retired |
| R9 | Loom's head stays 1073 | amended: head is 1077 | `LoomMigrations.ts` l.89 to 92 | not touched | Merge mechanics: `Migrations.ts` |
| R10 | Two-ledger migrator untouched by upstream | amended: `LoomMigrations.ts` untouched, but upstream's new gate skips Loom's lane unless DL-3513 is applied | `Sqlite.ts` l.137; `LoomMigrations.ts` | conflicted (B.5) / not touched | Merge mechanics: Both migration ledgers run when either is behind |
| R11 | `UPSTREAM_BASE`: S3 sets it | amended to `349fb6fb16` | `docs/upstream-sync/UPSTREAM_BASE` | not touched | Merge mechanics: `UPSTREAM_BASE` |
| R12 | `routeTree.gen.ts` regenerated at the close | intact | `apps/web/src/routeTree.gen.ts` | not touched | Merge mechanics: `routeTree.gen.ts` |
| R13 | Files that cannot carry a marker: pull 15's list; no `unmarkedsweep.allow` addition | intact | `docs/upstream-sync/unmarkedsweep.allow` | not touched | Merge mechanics: Files that cannot carry a `// loom:` marker |
| R14 | `agentContextBudget.json` takes upstream's values | amended values: 6,264 / 8,068 / 64,177 | `apps/server/src/provider/agentContextBudget.json` l.2 | conflicted (B.4) | Merge mechanics: `agentContextBudget.json` |
| R15 | S2a re-measures `mcpToolListJsonBytes` (DL-1654) | amended expectation: about 64,263 | same | conflicted (B.4) | Merge mechanics: `agentContextBudget.json` |
| R16 | Catalogues upstream's, verbatim; never `i18n:generate` (DL-2416) | intact | catalogues under `apps/*/src/i18n` | not touched by Loom | Merge mechanics: Translation |
| R17 | Translation-lint exclusion for Loom's files (DL-2023) | intact, moved | `vite.config.ts` l.891 to 902 | touched | Merge mechanics: Translation |
| R18 | Rule I18N's form is GT v12's tagged template | intact | doctrine (§7.1) | n/a, doctrine | Merge mechanics: Translation |
| R19 | DL-3013: `check:changed`'s i18n step off | intact only if B.1 `c@619` keeps Loom's two lines | `scripts/check-changed.ts` l.620 to 621 | conflicted (B.1) | Merge mechanics: `check:changed`'s i18n step stays off |
| R20 | React Compiler (DL-1273) | intact | doctrine; lint rule in `vite.config.ts` | touched | Merge mechanics: React Compiler, Effect reasons, the jsdom allow-list |
| R21 | Effect reasons (DL-1605) | intact; suppression form unchanged by #53486 | doctrine | n/a, doctrine | Merge mechanics: React Compiler, Effect reasons, the jsdom allow-list |
| R22 | jsdom allow-list, 12 entries | intact | `vite.config.ts` l.10 to 21, l.613, l.622 | touched | Merge mechanics: React Compiler, Effect reasons, the jsdom allow-list |
| R23 | Catch-up merges are standing steps (DL-3003) | intact | procedure (§9) | n/a, procedure | Merge mechanics: Catch-up merges are standing steps |
| R24 | Tool exposure: unchanged | intact | `apps/server/src/mcp/toolkits/workstream/families.ts` l.117 to 173 | not touched | Agents: Tool exposure |
| R25 | No agent tool added or dropped upstream this week | amended: two added, withheld by construction (DL-3516) | `families.ts` l.152 to 173 | not touched | Agents: Tool exposure; Spent or retired |
| R26 | `families.ts` and `families.test.ts` need no edit | intact | `families.ts`, `families.test.ts` | not touched | Agents: Tool exposure |
| R27 | `WorkflowToolkit` withheld (DL-2612) | intact | `families.ts` l.168 | not touched | Agents: Tool exposure |
| R28 | Nine pinned PR tools stay (DL-2418) | intact | `families.ts` l.117 to 128 | not touched | Agents: Tool exposure |
| R29 | Issue, feedback, theme and message tools withheld (DL-2416) | intact | `families.ts` l.163 to 166 | not touched | Agents: Tool exposure |
| R30 | Capability set `["workstream", "pull-requests"]` | intact only if B.3's `ProviderSessionManager.ts` hunk 1 keeps it | `loom/workstream/consult.ts` l.190; `ProviderSessionManager.ts` l.857 | not touched / conflicted (B.3) | Agents: Tool exposure |
| R31 | A Loom child may watch its own PR (DL-471) | intact | `apps/server/src/pullRequest/PullRequestWatchService.ts` l.159 | touched | Agents: A Loom child may watch its own PR |
| R32 | Reactor's DL-474 parameter is a union with `"moved"` | intact | `PullRequestWatchReactor.ts` l.159, l.616 to 619 | touched | Agents: A Loom child may watch its own PR |
| R33 | Pi's system prompt gets no orchestration or PR-linking text (DL-905) | intact only if B.4's four hunks keep Loom's lines; extended to browser text (DL-3517) | `packages/provider-pi/src/server/mcpExtensionSource.ts` l.3 | conflicted (B.4) | Agents: Pi's system prompt gets no orchestration or PR-linking text |
| R34 | Withheld tool hidden under its `mcp__t3_code__` alias | intact | `mcpExtensionSource.ts` l.722 to 771 | conflicted (B.4), outside hunks | Agents: Pi's system prompt gets no orchestration or PR-linking text |
| R35 | #41779's alias handling intact | intact | `mcpExtensionSource.ts` l.722 to 755 | conflicted (B.4), outside hunks | Agents: Pi's system prompt gets no orchestration or PR-linking text |
| R36 | Sender note skipped for pi (DL-2074): turn-start call site | broken by #54670, re-homed into `restartSteerPrompt.ts` (DL-3515) | `ProviderTurnStartService.ts` `o@1753`; `restartSteerPrompt.ts` l.57 | conflicted (B.3) / upstream only (new file) | Agents: Upstream's sender note is skipped for pi |
| R37 | Sender note skipped for pi: steer call site | intact | `ProviderTurnControlService.ts` l.447 to 451 | touched | Agents: Upstream's sender note is skipped for pi |
| R38 | Model-read text: no role, addendum, skill or Loom tool prose changes | amended: the shipper role and two skills take the `vp run check` rename (DL-3507) | roles and skills (outside the trial) | n/a | Agents: Model-read text (amended) |
| R39 | Upstream's re-described tools reach pi as written | intact | upstream toolkits | upstream only | Agents: Model-read text (amended) |
| R40 | `AGENTS.md`: `HEAD`'s text plus one fact | amended: `HEAD` plus four command-fact lines (DL-3507) | `AGENTS.md` l.136 to 179 | conflicted (B.2) | Agents: `AGENTS.md` (amended); Spent or retired |
| R41 | Upstream's Languages bullet, "do not run repo-wide checks", PR Verification, keep bar not taken | intact only if B.2 resolves the hunk that way | `AGENTS.md` l.175 (upstream side) | conflicted (B.2) | Agents: `AGENTS.md` (amended) |
| R42 | Per-thread MCP servers and skills for pi: only if Carl asks | superseded by Carl's ruling (C3) | `packages/provider-pi/src/server/mcpInjection.ts` | upstream only | Agents: Per-thread MCP servers for pi threads; Carl's rulings from pull 18: Settings → Tools |
| R43 | Text generation on pi through the hub: `disableExtensions: false` (DL-2072) | intact only if B.4 `c@139` keeps the dialog cancel | `packages/provider-pi/src/server/textGeneration.ts` l.84 to 88, l.118 | conflicted (B.4) | Agents: Text generation stays on pi through the hub |
| R44 | `status.ts`'s probe skip | intact | `packages/provider-pi/src/server/status.ts` l.224 | not touched | Agents: Text generation stays on pi through the hub |
| R45 | `autoResumeLimitedThreads: true` (DL-913) | intact | `packages/contracts/src/settings.ts` l.1577 to 1578 | conflicted (B.9), outside the hunk | Unchanged: Standing settings defaults |
| R46 | Pi enabled by default, not in the disabled list | intact | `settings.ts` l.2010 to 2017 | conflicted (B.9), outside the hunk | Unchanged: Standing settings defaults |
| R47 | Allow-list model fields | intact | `settings.ts` l.405; `packages/shared/src/serverSettings.ts` l.500 to 501 | conflicted (B.9) / touched | Unchanged: Standing settings defaults |
| R48 | `contextWindowMeterEnabled: true` (DL-2411) | intact; its patch field Superseded (DL-3523) | `packages/contracts/src/settings.loom.ts` l.126 | not touched | Unchanged: Standing settings defaults; Superseded Loom hunks this pull |
| R49 | New upstream fields take upstream's defaults | intact; this week's fields listed | `settings.ts` l.1563 to 1657 | conflicted (B.9) | Behaviour (new this pull): Upstream's new settings take upstream's defaults |
| R50 | `builtInDrivers.ts` is Pi-only | intact | `apps/server/src/provider/builtInDrivers.ts` l.17 | not touched | Unchanged: `builtInDrivers.ts` is Pi-only |
| R51 | Thread search keeps Loom's index (1065) with upstream's surfaces | intact only if B.5's `DatabaseMaintenance.ts` hunk keeps `rebuildThreadSearchIndex` | `server.ts` l.271, l.888; `DatabaseMaintenance.ts` l.26, l.370 | touched / conflicted (B.5) | Unchanged: Thread search keeps Loom's index (1065) with upstream's surfaces |
| R52 | DL-2523's `Omit` | intact | `apps/server/src/orchestration-v2/ThreadSearch.ts` l.720 to 721 | conflicted (B.3), outside hunks | Unchanged: Thread search keeps Loom's index (1065) with upstream's surfaces |
| R53 | Rollup (DL-1715) and cold-shell join (DL-1650) | intact; flush before Loom's hook (DL-3537) | `ProjectionStore.ts` l.12522 to 12587 | touched | Unchanged: Rollup and the cold-shell join |
| R54 | `ShellStream.ts` re-applies DL-1404, DL-1650, DL-200 | intact | `ShellStream.ts` l.43 to 463, l.623 | conflicted (B.3) | Unchanged: Rollup and the cold-shell join |
| R55 | `PreviewView` annotation survives unmount (DL-1214) | intact only if B.7 `c@120` keeps the per-tab import | `apps/web/src/components/preview/PreviewView.tsx` l.121 to 127, l.800 to 848 | conflicted (B.7) | Unchanged: `PreviewView` annotation survives unmount |
| R56 | "Star on GitHub" toast hidden (DL-1725) | intact | `apps/web/src/components/chat/useComposerSend.ts` l.1826 | touched | Unchanged: "Star on GitHub" toast hidden |
| R57 | DT-67's title keep | intact | `useComposerSend.ts` l.1734 | touched | Unchanged: "Star on GitHub" toast hidden |
| R58 | `/handoff` and `/retro` intercepts | intact; prompt-start only beside #54329 | `useComposerSend.ts` l.907; `composerIntercepts.ts` l.45 | touched / not touched | Unchanged: "Star on GitHub" toast hidden; `/handoff` and `/retro` stay prompt-start only |
| R59 | Mid-turn messages steer (DL-1463) | retired: upstream's own default since #24718 | `packages/contracts/src/settings.ts` l.572 to 573 (upstream's line) | conflicted (B.9), outside the hunk | Spent or retired: Mid-turn messages steer |
| R60 | Loom children open by navigation (DL-2412, DL-2413, DL-2400) | broken by #49751, re-applied by DL-3519 | `apps/web/src/lib/sideChatPane.ts` l.82; `sideThread.ts` l.21, l.26; `ThreadRelationshipsControl.tsx` l.972; `useThreadLifecycle.tsx` l.532 | upstream only / not touched / touched / conflicted (B.6) | Unchanged: Loom children open by navigation, not beside their parent |
| R61 | SQL statement-span opt-in (DL-2505) | intact | `apps/server/src/observability/Observability.ts` l.19, l.83 to 84 | touched | Unchanged: Loom's SQL statement-span opt-in stays |
| R62 | Comment-prune collateral: as pull 15 | restated, not re-measured | as pull 15 | n/a | Unchanged: Comment-prune collateral, quarantine, cockpit worktrees |
| R63 | Quarantine: as pull 15 | restated, not re-measured | as pull 15 | n/a | Unchanged: Comment-prune collateral, quarantine, cockpit worktrees |
| R64 | Cockpit worktrees trusted via host config: as pull 15 | restated, not re-measured | host config | n/a | Unchanged: Comment-prune collateral, quarantine, cockpit worktrees |
| R65 | #527 finished root settles at outcome time beside #41116 | intact only if B.3's four hunks keep Loom's lines | `ThreadSettlementService.ts` l.214 to 249 | conflicted (B.3) | Unchanged: Not superseded, both kept |
| R66 | Auto-settle race guard beside #29934 | intact | `Orchestrator.ts` l.18174 to 18175 | conflicted (B.3), outside hunks | Unchanged: Not superseded, both kept |
| R67 | Third half (pi's 30-minute idle release) is §8.1 row 1 | moved: Carl's ruling (C1), applied by DL-3514 | `sessionComposerLive.ts` l.356 | not touched | Carl's rulings from pull 18: Pi keeps its 30-minute idle release |
| R68 | Setup scripts for agent-asked worktrees follow upstream (#42386) | intact; extended to git hooks by #53385 | `apps/server/src/mcp/WorktreeMcpService.ts` l.187 to 202, l.440 to 443 | upstream only | Unchanged: Setup scripts for agent-asked worktrees follow upstream |
| R69 | Thread handoff and "Continue on another machine" as shipped, inert | amended: one live peer link since 9 Dec; surfaces as shipped, agent tools withheld | `apps/server/src/peer/handoff/`; `families.ts` | upstream only / not touched | Unchanged: Thread handoff and "Continue on another machine" |
| R70 | Re-imported ids take Loom's digest form (`deriveId`) | intact; `pendingProviderThread` in upstream's bounded form | `packages/provider-core/src/server/IdAllocator.ts` l.209 to 275 | conflicted (B.4) | Unchanged: Re-imported provider thread ids take Loom's digest form |
| R71 | Terminal cycling precedence (#30664, DL-2417) | intact | `packages/shared/src/keybindings.ts` l.92 to 93 | touched | Unchanged: Terminal cycling and DL-2670's order |
| R72 | DL-2670's order (tab rules above terminal rules) | intact; new Mac Usage-page overlap (#54942) | `packages/shared/src/keybindings.ts` l.82 to 93; `apps/server/src/keybindings.ts` l.602 | touched / conflicted (B.5) | Unchanged: Terminal cycling and DL-2670's order |
| R73 | Sidebar search results stay open (#30278) | intact | `apps/web/src/components/Sidebar.tsx` l.1761 to 1764 | conflicted (B.8), outside hunks | Unchanged: Sidebar |
| R74 | A lost connection outranks Loom's attention label (#25471) | intact only if B.8 hunk @1030 re-applies onto `resolveThreadStatusPresentation` | `apps/web/src/components/sidebar/SidebarThreadRow.tsx` @1030 | conflicted (B.8) | Unchanged: Sidebar |
| R75 | `+N −N` stays off the card (#42576) | intact | `SidebarThreadRow.tsx` | conflicted (B.8), outside hunks | Unchanged: Sidebar |
| R76 | Phone monospace follows upstream's font setting (#43840) | intact | `WorkstreamBadge.loom.tsx` l.96, l.154; `ShelllessSearchResultRow.loom.tsx` l.84 | not touched | Unchanged: Phone |
| R77 | Phone row badges and waiting-question line on upstream's row | intact only if B.10 `c@3144` keeps the slot | `apps/mobile/src/features/threads/thread-list-v2-items.tsx` l.2346, l.2357 | conflicted (B.10) | Unchanged: Phone |
| R78 | Workflows tab as shipped (phone) | intact | `apps/mobile/src/features/workflows/` | not touched | Unchanged: Phone |
| R79 | `.md` previews: upstream's renderer with `BleedFrame` | intact | `apps/web/src/components/files/FilePreviewPanel.tsx` l.1513 to 1610 | conflicted (B.7) | Unchanged: Files and panels |
| R80 | Loom's `.mdx` renderer and 8 MB read | intact | `FilePreviewPanel.tsx` l.1555 to 1583; `projectFilesQueryState.ts` l.25, l.86 | conflicted (B.7) / touched | Unchanged: Files and panels |
| R81 | Wrapped base label in the Changes row (#627) | intact | `apps/web/src/components/GitActionsControl.tsx` l.1776 to 1789 | touched | Unchanged: Files and panels |
| R82 | Timeline rows stay unclipped | intact | `apps/web/src/components/chat/MessagesTimeline.tsx` l.1805 | conflicted (B.6), outside the hunk | Unchanged: Files and panels |
| R83 | Storage version line amended to 18 (DL-3016) | intact | `apps/web/src/rightPanelStore.ts` l.183 | conflicted (B.7) | Unchanged: Files and panels; Behaviour decided in pull 18: Right-panel storage version 18 |
| R84 | `glossary.md` Loom-owned (DL-2504) | intact | `docs/internals/glossary.md` | not touched | Unchanged: Docs |
| R85 | Re-homed lines in `00_development.md` and `04_observability.md` | intact | `00_development.md` l.5, l.52, l.75; `04_observability.md` l.24, l.51 | conflicted (B.2) / touched | Unchanged: Docs |
| R86 | `.coderabbit.config.ts` taken and inert | intact | `.coderabbit.config.ts` | upstream only | Unchanged: Docs |
| R87 | Spent: `report:renders`; #42535, #41809, #41761; `pnpm ship` untouched; Antigravity, `thread:` arm | spent, except "`pnpm ship` untouched", retired by DL-3507 | `scripts/ship.ts` l.241 to 249 | not touched | Unchanged: Spent, nothing to carry; Merge mechanics: Loom's gates follow upstream's one check |
| R88 | Children settle when they hand back (DL-2721) | intact | `Orchestrator.loom.ts` l.462 to 474; `ThreadSettlementService.ts` @386 | not touched / conflicted (B.3) | Carl's rulings from pull 17: Children settle when they hand back |
| R89 | "N changed files" card stays gone (DL-2722) | intact | `ChangedFilesTree` absent at the target | n/a (absent) | Carl's rulings from pull 17: The "N changed files" card stays gone |
| R90 | Usage asks once for Pi (DL-2723) | intact | Pi's server-side `settings.json` entry | n/a | Carl's rulings from pull 17: Usage asks once for Pi |
| R91 | Delete is permanent (DL-2720); #636 | intact; changes if PR #708 rides | upstream's purge | n/a | Carl's rulings from pull 17: Delete is permanent |
| R92 | Sidebar pills ride with the Provider item (DL-2726); #635 | intact; changes if PR #705 rides | `SidebarThreadRow.tsx` l.1782, l.2061 | conflicted (B.8), outside hunks | Carl's rulings from pull 17: Loom's sidebar pills ride with the Provider item |
| R93 | Durable workflows as shipped, off (DL-2727) | intact | `packages/contracts/src/settings.ts` l.1588 | conflicted (B.9), outside the hunk | Carl's rulings from pull 17: Durable workflows taken as shipped, off |
| R94 | README unofficial-fork sentence (DL-2728) | intact | `README.md` l.5 | conflicted (B.2), outside the hunk | Carl's rulings from pull 17: The README's unofficial-fork sentence |
| R95 | Newer `main` PRs ride with the pull (DL-2415, DL-2725, DL-2729) | intact | `prdigest.md` (#651 to #715) | n/a, procedure | Carl's rulings from pull 17: Newer `main` PRs ride with the pull |
| R96 | Watched restart (DL-2724) moot | retired | none | n/a | Spent or retired |
| R97 | Pi's idle release: per §8.1 row 1 | spent: Carl ruled (C1) | `sessionComposerLive.ts` l.356 | not touched | Spent or retired; Carl's rulings from pull 18: Pi keeps its 30-minute idle release |
| R98 | Snoozed finished Loom roots settle (DL-3015) | intact | `ThreadSettlementService.ts` l.241 to 256 | conflicted (B.3), outside hunks | Behaviour decided in pull 18: Snoozed finished Loom roots settle |
| R99 | Thread list's shared model (#48707) | intact | `Sidebar.tsx` l.740 to 749; `apps/mobile/src/features/threads/threadListV2.ts` | conflicted (B.8) / conflicted (B.10) | Behaviour decided in pull 18: The thread list's shared model |
| R100 | Shell wire: `loom: true` in `omission`; `openQuestions`, `workstream` named | intact | `packages/contracts/src/orchestrationV2.ts` l.2723, l.2858, l.2940; `client-runtime/src/state/shell.ts` l.1198 | touched | Behaviour decided in pull 18: The shell wire |
| R101 | Search project chip keeps its own Loom scope field (DL-3012) | intact | `packages/client-runtime/src/state/loom/threadSearch.ts` l.86 to 133 | not touched | Behaviour decided in pull 18: Search: the project chip keeps its own Loom scope field |
| R102 | Right-panel storage version 18 (DL-3016) | intact | `apps/web/src/rightPanelStore.ts` l.183 | conflicted (B.7) | Behaviour decided in pull 18: Right-panel storage version 18 |
| R103 | Preview tabs (#49834) as shipped; Loom openers keep kept tabs | intact | `rightPanelStore.ts` (`upsertFileSurface`) | conflicted (B.7) | Behaviour decided in pull 18: Preview tabs |
| R104 | Read aloud (#35910) as shipped, off | intact | `packages/contracts/src/settings.ts` l.635 | conflicted (B.9), outside the hunk | Behaviour decided in pull 18: Read aloud |
| R105 | Cmd/Ctrl+Enter sends and moves to next (#49032) | intact | `packages/shared/src/keybindings.ts` | touched | Behaviour decided in pull 18: Cmd/Ctrl+Enter in an idle thread |
| R106 | DL-2670 intact; issue #637 unchanged | amended: #637 fixed by PR #665 | `apps/server/src/keybindings.ts` l.602 | conflicted (B.5) | Behaviour decided in pull 18: Cmd/Ctrl+Enter in an idle thread; Unchanged: Terminal cycling and DL-2670's order |
| R107 | Welcome page's provider order (#49783) | intact | upstream's Welcome route | upstream only | Behaviour decided in pull 18: The Welcome page's provider order |
| R108 | `apps/mobile-nitro` taken as shipped and inert | intact; folded into C5 | `apps/mobile-nitro/` (0 Loom lines) | upstream only | Carl's rulings from pull 18: Second phone app; Spent or retired |
| R109 | Restore an `export` an upstream file dropped when a Loom file imports it | intact; adds `ThreadSettlementServiceV2` | `cloud/serviceProtocol.ts` l.246 to 247; `storageCleanup.ts` l.244 to 246 | touched | Behaviour decided in pull 18: Restore an `export` |
| R110 | A deleted upstream constant is inlined, not restored | intact | doctrine | n/a, doctrine | Behaviour decided in pull 18: Restore an `export` |
| R111 | Foreign-home guard on every checkout mutation (DL-2105) | intact; adds `autoPullDefaultBranch` and `serverRuntimeStartup.ts` | `CheckpointStore.ts` l.188, l.203; `GitVcsDriverCore.ts` l.4683 | not touched / touched | Behaviour decided in pull 18: Foreign-home guard on every checkout mutation |
| R112 | Dev copies never carry per-instance work | intact | `apps/server/src/persistence/threadTreeSlice.loom.ts` l.106 to 110 | not touched | Behaviour decided in pull 18: Dev copies never carry per-instance work |
| R113 | #607: both scroll memories stay | intact | `previewPosition.ts`, `rememberedScroll.loom.ts` | not touched | Behaviour decided in pull 18: Issue #607's carries keep their answers |
| R114 | #607: folder memory narrowed to Changed only | intact | `fileTreeExpansion.ts` | not touched | Behaviour decided in pull 18: Issue #607's carries keep their answers |
| R115 | #607: pi patch 0001 waits for the platform update | amended: retired by open PR #698 | `infra/pi-patches/0001-pi-cwd-override-rpc-resume.patch` | not touched | Behaviour decided in pull 18: Issue #607's carries keep their answers |
| R116 | Usage: hub reader, last-good-reading (DL-2080, DL-2081) | intact | `apps/server/src/usage/cliproxyApi.ts` | not touched | Behaviour decided in pull 18: Usage (unchanged) |
| R117 | Usage: `enabledSource` refuses non-`cliproxy` | intact | `apps/server/src/usage/UsageLimitSources.ts` l.440 | touched | Behaviour decided in pull 18: Usage (unchanged) |
| R118 | Usage: #46617's no-redirect joins `management()` | intact | `UsageLimitSources.ts` l.597 | touched | Behaviour decided in pull 18: Usage (unchanged) |
| R119 | Usage: `retractUsageLimits` honours `published` | intact | `packages/provider-core/src/server/managedProvider.ts` l.38 to 41, l.518 | touched | Behaviour decided in pull 18: Usage (unchanged) |
| R120 | Superseded: `VITEST` guard (DL-1700) | spent, absent | `apps/web/vite.config.ts` | touched | Spent or retired |
| R121 | Superseded: web-dev `HOST=127.0.0.1` default and two tests | spent, absent | `scripts/dev-runner.ts` | not touched | Spent or retired |
| R122 | Superseded: `path[1] === "issue"` case | spent; the line is upstream's | `gitHubGraphQlClient.ts` l.94 | upstream only | Spent or retired |
| R123 | Superseded: `PROJECT_READ_ABSOLUTE_FILE_PATH_MAX_LENGTH` | spent, absent | `git grep` empty | n/a (absent) | Spent or retired |
| R124 | Superseded: `filterSidebarV2VisibleThreads` | spent, absent | `git grep` empty | n/a (absent) | Spent or retired |
| R125 | Superseded: `upsertFileSurface` regex copy | spent | `rightPanelStore.ts` | conflicted (B.7) | Spent or retired |
| R126 | Superseded: #49319's deleted test lines | spent; this pull's equivalent is Rule T (DL-3512) | zone files | n/a | Merge mechanics: Rule T (amended); Spent or retired |
| C1 | Carl: pi's idle release stays 30 minutes (DL-3251) | intact; upstream now matches (#50837); `checkWhenIdle` parameter (DL-3514) | `sessionComposerLive.ts` l.356; `ProviderSessionManager.ts` l.741 to 746; `provider-pi/src/server/adapter.ts` l.4169 | not touched / conflicted (B.3) / conflicted (B.4) | Carl's rulings from pull 18: Pi keeps its 30-minute idle release |
| C2 | Carl: move-to-project as shipped, refusal as follow-up (DL-3252) | intact; landed in #692; re-homed into `canMoveThreadWorkspace` (DL-3521) | `ThreadWorkspaceService.ts` l.211 to 221; `state/threadWorkspace.ts` | touched / upstream only | Carl's rulings from pull 18: "Move to project…" taken as shipped, with a Loom refusal |
| C3 | Carl: Settings → Tools, make pi read it (DL-3253) | built on branch `t3/pi-use-settings-mcp-servers`, waiting on his "ship it"; nothing in the merge | `packages/provider-pi/src/server/mcpInjection.ts` | upstream only | Carl's rulings from pull 18: Settings → Tools: make pi read it |
| C4 | Carl: deploy builds server and web only (DL-3254) | set | `~/loom-releases/deploy.json` `build` | n/a (host file) | Carl's rulings from pull 18: Deploys build only the server and web app |
| C5 | Carl: second phone app, watch and prepare (DL-3255) | watched; holds | `.github/workflows/mobile-eas-production.yml` l.61, l.168; `mobile-nitro-cd.yml` l.4 | not touched / upstream only | Carl's rulings from pull 18: Second phone app: watch, and prepare where natural |
| D1 | DL-3008 / DL-3050: 1065 drops two triggers | intact; no further edit for 134 | `1065_DropUpstreamMessageSearch.ts` l.12 to 17 | not touched | Merge mechanics: `Migrations.ts` |
| D2 | DL-3009 / DL-3051: two exports restored | intact | `cloud/serviceProtocol.ts` l.246 to 247; `storageCleanup.ts` l.244 to 246 | touched | Behaviour decided in pull 18: Restore an `export` |
| D3 | DL-3013 / DL-3033: i18n step off, measured | intact if B.1 keeps it | `scripts/check-changed.ts` l.620 to 621 | conflicted (B.1) | Merge mechanics: `check:changed`'s i18n step stays off |
| D4 | DL-3014, DL-3054, DL-3055, DL-3080, DL-3083: Superseded deletions done | spent | see R120 to R125 | see R120 to R125 | Spent or retired |
| D5 | DL-3015: snoozed finished roots | intact | `ThreadSettlementService.ts` l.241 to 256 | conflicted (B.3), outside hunks | Behaviour decided in pull 18: Snoozed finished Loom roots settle |
| D6 | DL-3016: storage version 18 | intact | `rightPanelStore.ts` l.183 | conflicted (B.7) | Behaviour decided in pull 18: Right-panel storage version 18 |
| D7 | DL-3019 / DL-3034: `AGENTS.md` | amended (DL-3507) | `AGENTS.md` l.136 to 179 | conflicted (B.2) | Agents: `AGENTS.md` (amended) |
| D8 | DL-3035: dev docs read `127.0.0.1` | intact | `docs/dev-site-testing.md` l.112 | not touched | Unchanged: Docs |
| D9 | DL-3037: `routeTree.gen.ts` regenerated with plugin options | intact | `apps/web/src/routeTree.gen.ts` | not touched | Merge mechanics: `routeTree.gen.ts` |
| D10 | DL-3052 / DL-3144: `SHORT_IDLE_TIMEOUT_MS` | intact in S1; S2a's conditional deletion (DL-3514) | `cacheRetention.loom.ts` l.31; `sessionComposerLive.ts` l.356 | not touched | Carl's rulings from pull 18: Pi keeps its 30-minute idle release; Superseded Loom hunks this pull |
| D11 | DL-3053, DL-3110, DL-3141, DL-3147, DL-3172, DL-3173, DL-3215: one-time follows | spent | lines on `main` | n/a | Spent or retired |
| D12 | DL-3140: run-less source has no starting message | intact | `ProviderTurnStartService.ts` l.2230, l.2262, l.2283 | conflicted (B.3), outside hunks | Behaviour decided in pull 18: A run-less (V1-imported) source has no starting message |
| D13 | DL-3142: wire benchmark `loom: false` | intact | `apps/server/integration/wireTransferBenchmark.integration.test.ts` l.305 | touched | Behaviour decided in pull 18: The wire benchmark measures upstream's shell wire |
| D14 | DL-3143: LoomLinkClient matches exported messages | broken in part by #52140 (the hard-coded off-there string), re-applied by DL-3525 | `apps/server/src/loom/link/LoomLinkClient.ts` l.55 to 59 | not touched (upstream reworded its source) | Behaviour decided in pull 18: Linked environments are always on |
| D15 | DL-3145: guards on `copyCheckpointRef*` and `saveIndexRefresh` | intact | `CheckpointStore.ts` l.203; `GitVcsDriverCore.ts` l.4683 | not touched / touched | Behaviour decided in pull 18: Foreign-home guard on every checkout mutation |
| D16 | DL-3146: `workflow_`/`cluster_` prefixes | intact | `threadTreeSlice.loom.ts` l.109 to 110 | not touched | Behaviour decided in pull 18: Dev copies never carry per-instance work |
| D17 | DL-3148: `t3` commands as feedback subjects; Codex replay ids | intact | `FeedbackReport.ts` l.217 to 230; `effect-codex-app-server/src/replay.ts` l.200 | touched / not touched | Behaviour decided in pull 18: Loom's own `t3` commands are feedback subjects |
| D18 | DL-3171: no Loom code in `apps/mobile-nitro`; optional `key` | intact (0 lines) | `packages/client-runtime/src/state/threadSearch.ts` l.465 | touched | Carl's rulings from pull 18: Second phone app |
| D19 | DL-3176: fake environment answers `loom.threadShell` | intact | `apps/web/test/fakeEnvironment.ts` l.462 | touched | Behaviour decided in pull 18: The web test environment answers `loom.threadShell` |
| D20 | DL-3230: goal-only change reaches the saved list | intact | `packages/client-runtime/src/state/shell.ts` l.332 | touched | Behaviour decided in pull 18: A goal-only change reaches the client's saved thread list |
| D21 | DL-3231: Tools page gated by MCP gateway | intact | `apps/web/src/components/settings/useAvailableSettingsSearchItems.ts` l.34 | touched | Carl's rulings from pull 18: Settings → Tools; Behaviour decided in pull 18: Settings → Tools stays gated by upstream |
| D22 | DL-3011: Rule T for deleted test blocks | amended for #53201, #53528 (DL-3512) | zone files | n/a | Merge mechanics: Rule T (amended) |
| D23 | Follow-ups row 27: Tasks panel deletes an unseen task | closed by #684, #660 | `apps/web/src/loom/goalTaskEdits.ts`; `loom/projection/LoomGoalBroadcast.ts` | not touched | Behaviour decided in pull 18: Follow-ups row 27 |
| D24 | Follow-ups row 7: watch `apps/mobile-nitro` | standing, holds | `mobile-eas-production.yml`; `mobile-nitro-cd.yml` | not touched / upstream only | Carl's rulings from pull 18: Second phone app |
| D25 | Follow-ups row 6: move split | done (#692), re-homed (DL-3521) | `ThreadWorkspaceService.ts` l.211 to 221 | touched | Spent or retired; Carl's rulings from pull 18: "Move to project…" |
| D26 | Follow-ups row 8: deploy build | done | `~/loom-releases/deploy.json` | n/a (host file) | Spent or retired |
| D27 | Follow-ups row 29: pi reads Settings → Tools | built, waiting on Carl's "ship it" | branch `t3/pi-use-settings-mcp-servers` | n/a (unmerged branch) | Carl's rulings from pull 18: Settings → Tools: make pi read it |
