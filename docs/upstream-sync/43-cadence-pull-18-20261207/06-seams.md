## 6. Seams, read and recorded

Each seam is a place where upstream's week meets a Loom behaviour. Every one
was read on both sides by a research thread (their notes are in
`.artifacts/pull18-measure/findings/`, gitignored; their commands are in
Appendix A); what follows is what S1, S2, the gates and Carl need from them.
Hunk-level resolutions live in the zone files (Appendix B); this section says
why. "Trial l.N" is a line of the mid-merge trial file.

Seams the brief did not list and research found: §6.2 (migration 130 against
Loom's 1065), §6.3 (pi's idle release), §6.4 (the shell wire's exhaustive
lists and the subscription flag), §6.6 (the thread list moved into
client-runtime), §6.16's preview tabs and storage version, §6.21's
`127.0.0.1` dev origin, and the un-exports in §6.24.

### 6.1 Upstream deleted about 21,000 tests (#49319, `c4c0b716c2e`, 2,491 files)

**What upstream did.** "delete 21k low-value tests so CI runs faster and
flakes less", then #49340 wrote a "keep bar" into its `AGENTS.md` and
`docs/internals/15_testing.md` (a fix's proof need not become a permanent
test). Repo-wide, test case lines fall 40% (24,104 at `HEAD` to 14,417 in the
trial) but test files only 8.5% (2,648 to 2,423); on the server, cases fall
32% and files 3.5%.

**No rule, lint or budget rejects Loom's tests.** The only machinery is an
advisory PR comment (`.github/scripts/test-delta.cjs` through `pr-size.yml`),
whose runs end in `startup_failure` on Loom's repository. The keep bar is
policy text in upstream's `AGENTS.md`; Loom's `AGENTS.md` does not take it
(§6.19, B.2).

**Where it meets Loom.** 77 of the 174 conflicted paths are tests (122 hunks,
326 `loom:` lines); 89 of the 99 `o` hunks are upstream deleting the test or
`describe` block a Loom line sat in; 7 UD paths are whole test files Loom
edited and upstream deleted. Rule T this pull (§7.1) asks of each: does the
Loom line test a Loom behaviour, and is it that behaviour's only test? If so
it is kept and re-homed on upstream's surviving harness (issue #598 is what
dropping the only test of a Loom behaviour costs); otherwise it goes with
upstream's block. The zone files apply it hunk by hunk. Kept, because each is
the only test of a Loom behaviour:

| Zone | Kept Loom tests |
| --- | --- |
| B.3 | the DL-1708 restart-continuation steer; the Zed remote editor; the `loomAllowList` helper |
| B.4 | the last-good-reading service test and Loom's two hub-login tests (`UsageLimitSources.test.ts`); "names the status, not the body" (now `hubRefusal`'s test) and Loom's traffic-header block (`cliproxyApi.test.ts`); "keeps fed usage windows" (`managedProvider.test.ts`); "ends the session in error when Pi exits while a Loom background job runs" (`adapter.test.ts`); "names the model when Pi cannot load it" (`textGeneration.test.ts`) |
| B.5 | the repository batch's fork-PR choice (`GitManager.test.ts`); a stacked branch compared with its base (#627, `GitVcsDriverCore.test.ts`); the repository poller, two cases (`VcsStatusBroadcaster.test.ts`); `migrate-dev-db` refusing a database a live server holds |
| B.6 | the cases the zone file lists under its Rule T table (control-message author, held-thread mention, Loom chips) |
| B.7 | ten cases: the graph tab, directory links, absolute-path files, retired artefact tabs, closed Loom tabs, tab commands, DL-2700, the image refresh, DL-1214 (needs `act` and the `annotation()` helper back) |
| B.8 | the cases the zone file lists; one duplicate in `ProjectDefaultsSettings.logic.test.ts` dropped because `modelSelection.test.ts` keeps the "hidden default" case |
| B.9 | sign-in reclassification, Pi MCP App tool names, bounded worker intake, the document-comment note (#645), context records with absent optional fields, Loom's settings defaults, workstream presets |
| B.10 | the cases the zone file lists |

**Loom-only tests.** Of 213 Loom-only test files, one imports a name upstream
removed (`launcherSeam.test.ts`, `decodeServiceState`, §6.24) and two need
Effect 4.2.0's `exitStatus` (§6.10). The only helper #49319 deleted
(`testUtils/fakeWsl.ts`) is used by no Loom line. 25 Loom cases sit in 52
silently merged test files #49319 cut; all survive, and two of those files
need an import back (`TestClock` in `WorkspaceEntries.test.ts`, `Cause` in
`client-runtime/src/state/assets.test.ts`).

**Run time.** Per-file setup dominates, so run time falls far less than the
case count: S3's server suite is estimated at 65 to 80 minutes against pull
17's 92 (§12). Issue #609 shrinks: four of the upstream tests it lists as
flaky on this host are gone; the `GitManager` agent-shell failure and the
`loom-bin/git` loop remain.

### 6.2 Migration 130 against Loom's 1065: a fresh database cannot boot

**The break.** Upstream's 130 `CleanMessageSearchIndex` (#47191) recreates the
message-search triggers, now five: the old three plus
`orchestration_v2_message_search_thread_exclude` and `_thread_include`,
`AFTER UPDATE ON orchestration_v2_projection_threads`, whose bodies write the
message-search table. On an empty database the upstream lane runs first (to
133), then Loom's 1065 drops the old three triggers and the table, leaving the
two new triggers naming a missing table. SQLite then refuses every `UPDATE`
of the threads table and every later `ALTER TABLE … RENAME` or `DROP COLUMN`
anywhere, so fork migration 1067 (`DROP COLUMN last_route`) fails and the
server never starts. Reproduced in Node 26.13.1's SQLite with the same shape
(`.artifacts/pull18-measure/scratch/search/dangling-trigger.mjs`).

**Who hits it.** Every new install, every empty dev home (`--no-seed`), and
every server test that runs both ledgers on `Sqlite.layerMemory`; Loom's own
`1065_DropUpstreamMessageSearch.test.ts` fails as a canary. **Not the
cockpit:** 1065 ran there on 27 Oct, the table is gone, and 130's helpers
return at once when `sqlite_master` has no `orchestration_v2_message_search`.

**Resolution (S1 server lane, DL-3008).** Two `DROP TRIGGER IF EXISTS` lines
(`…_thread_exclude`, `…_thread_include`) at the top of
`apps/server/src/persistence/Migrations/1065_DropUpstreamMessageSearch.ts`,
before the existing three. It must be an in-place edit of 1065: a new 1074
would run after 1067, which fails first. Safe for every existing database:
where 1065 is recorded the table is gone, so 130 cannot have created the two
triggers. Loom's head stays 1073; `Migrations.ts` stays byte-identical. Do not
"fix" the 1065 test by narrowing its assertion. A database booted from an
unfixed merge is broken for good: delete it. S3 proves the fix with a fresh
empty home (§10 `ledger`).

### 6.3 Pi's idle release: 30 minutes becomes 2 (#49083, silent)

**What upstream did.** #49083 (`a36b40bdb0e`) has pi declare
`canResumeAfterRestart: true` (trial `packages/provider-pi/src/server/adapter.ts`
l.3642). `ProviderSessionManager.idleTimeoutFor` (trial l.698 to 706) gives such
runtimes 2 minutes instead of 30. It merges silently and compiles.

**Where it meets Loom.** Loom's per-thread release (2 hours for long-cache
roots, from `sessionComposerLive.ts`) still wins where set
(`ProviderSessionManager.ts` l.1970, l.2044). Every other pi thread falls to 2
minutes. Pi's idle prompt-cache warming (pi patches 0003 and 0004,
`docs/operations/prompt-cache-retention.md`) needs a live process for up to
30 minutes and first pings at about 4.5 minutes, so it never fires. On the
cockpit last week, 141 turns on short-cache threads came 2 to 30 minutes after
the thread's previous turn: all would start a fresh pi process first, and the
93 at 5 to 30 minutes would find their cache cold and pay a full cache write
(1.25 times input against a 0.1 times read). It breaks the premise of pull
17's §8.2 line "pi keeps 30 minutes: it declares no native resume".

**Resolution.** §8.1's first row; recommended and assumed by S1: keep 30
minutes with one line in the Loom-only
`apps/server/src/loom/prompt/sessionComposerLive.ts:323` (every short-retention
pi launch gets a 30-minute `idleTimeoutMs`) plus a constant in
`cacheRetention.loom.ts` (B.3 "Unmarked files"). Upstream's
`canResumeAfterRestart: true` stays as shipped.

### 6.4 The shell wire: Loom's flag and fields (#48467, #49735, #49741, #49730), and the `[NBR]` series

**Two silent losses, both in the contracts and client-runtime lane.**

- **The shell subscription's `loom: true` flag.** #49735 now matches every
  stream item to the exact subscribe input it stored. Keeping Loom's two return
  objects in `packages/client-runtime/src/state/shell.ts` hunk 2 compiles and
  leaves every client's shell empty; taking upstream's side without the flag
  compiles and leaves the sidebar with no goals. Fix: one `loom: true` line in
  upstream's `omission` object (trial l.1173), which every return carries
  (B.9).
- **Loom's two thread-row fields on the delta path.** #48467 added
  `OrchestrationV2ThreadShellPatch` (`orchestrationV2.ts` trial l.2703) and
  `THREAD_SHELL_WIRE_POLICY` (`orchestrationV2ShellWire.ts` l.54), both
  exhaustive by type, without Loom's `openQuestions` and `workstream`.
  Typecheck fails until they are added, which is the safe direction. The
  danger is a fix that excludes them: the patch schema strips keys it does
  not name (verified with `effect/Schema` encode and decode), so a waiting
  question or a workstream record would stop updating live on its row. Fix:
  name both fields, `// loom:` (B.9 "Unmarked files"; B.3 agrees, §7.3).

**The shell stream's merge work (B.3).** Upstream's subagent chain trim
(#49741), long-gap change-log resume (#49730) and wire options (#48467) each
need Loom's cold-shell keep (DL-1404, DL-1650), goal items (DL-200) and card
step boundaries re-applied in a new place; all Gate 1 reads. Loom's
step-boundary carve-out moves into `isSubagentTranscriptEvent`, which also
makes the long-gap resume honour it. #49730 makes issue #605 (a goal edited
while a client was away stays stale) more frequent, since fewer reconnects
take a full snapshot.

**The `[NBR]` series** (#48506 previews of settled reasoning, subagent and
checkpoint bodies; #48522 folded turns deferred behind "Worked for" anchors;
#48507 scoped PR refreshes and incremental usage queries; #48480 gated diff
fetches and trimmed VCS status; #48490 incremental terminal attach; #49433
fewer projection reads; #49791, #48244, #46799). Loom's server code reads
projections, not wire forms. No Loom renderer reads the bodies #48506 trims
(the Context panel join reads `type`, `nativeItemRef` and `ordinal`,
`apps/web/src/loom/context-viz/join.ts` l.112 to 129; consult cards read
`dynamic_tool` items). #48522 hides more of a folded turn until it is
expanded: Loom's timeline splice is unaffected (user and control messages are
never deferred), and "show me where this happened" on a consult inside a
deferred fold pages back before it unfolds (slower, not broken; it belongs
with issue #602 item 1). The Context panel's prose rows on a thread with
folded completed turns are an S4 check.

**Old clients keep working.** Every saving is opt-in by a flag the new client
sends (`compactShell`, `compactIds`, `acceptShellDeltas`,
`compactItemBodies`, `deferTurns`, `acceptTextDeltas`, sparse settings,
terminal `afterSequence`) or a capability the server advertises
(`wsAckWindow`). `WS_METHODS` gains 8 and loses none; `environmentHttp.ts`
gains 14 endpoints and loses none; new payload fields are optional. An open
browser tab and the current phone build get the old wire, still with Loom's
`loom: true`, until they reload. A live old-APK session was not run.

### 6.5 Thread search (#47191, #46285, #45130; migration 130)

**Loom keeps its index (1065) with upstream's surfaces, as before.**
`ThreadSearch.ts` merged silently with all seven Loom lines; Loom's index is
served by `ThreadSearchLoom.layer` (`server.ts` trial l.838). Upstream's
`ThreadSearch.test.ts` cases over its own index stay dropped (DL-2615,
DL-2239); upstream's query-plan test calls `messageHitsQuery`, which Loom
made private, so it would not compile if taken (B.3).

- **#47191 hides no Loom child that was findable before.** Loom children are
  subagents (7,274 on the cockpit); they were never title-search candidates
  (`isListedThreadLineage`), content search runs on Loom's index, which never
  reads `searchableThreadCondition`, and `thread_search` uses that index. No
  §8.1 question.
- **#47191 renamed the scope's `projectIds` to `projectIdsByEnvironment`, and
  Loom's project chip would silently stop narrowing.** The chip reaches the
  scope through spreads TypeScript does not check, and the key's decode drops
  it. Contract (§7.3, DL-3012): the chip keeps its own Loom scope field
  `projectIds` in `packages/client-runtime/src/state/loom/threadSearch.ts`,
  spread after upstream's per-environment line so the chip still overrides a
  surface's picker (B.9); the web sidebar's own picker takes upstream's
  `projectIdsByEnvironment` (B.8); the phone's re-application converts the chip
  to `projectIdsByEnvironment` inside `useFilteredThreadSearch.loom.ts` (B.10).
  Both reach every environment's request. This reverses pull 17's Superseded
  line for the projects half of Loom #626.
- **One message search per phone surface.** Upstream's
  `useThreadListSearchMatches` now runs its own search; Loom's surfaces already
  search through `useFilteredThreadSearch`. Taken whole, the list searches
  twice per keystroke and ranks on the unfiltered result, so the chips appear
  to do nothing. B.10 splits Loom's hook and feeds upstream's through one
  optional `loomScope` input (Gate 1 reads).
- **`rankMessageMatches` gained `source?: "user" | "assistant"`;** Loom's
  index sends eight sources, so the sidebar, both palettes and the phone fail
  typecheck (loudly). Widen the constraint in
  `packages/shared/src/paletteSearch.ts` with a `// loom:` line (phone and
  packages lane, §7.3).
- **#46285 (jump directly to an old match) works on Loom's index** and improves
  Loom's result clicks: it needs a message id, which Loom's index returns. The
  web wiring merged silently (`ChatView.tsx` trial l.733).
- **#45130 (recent searches) does not collide with Loom's chips:** it stores
  query text only. Loom's shell-less and sub-thread rows should remember the
  query too, and web's "Enter with no results" check should count Loom's rows
  (B.8, `Sidebar.tsx` trial l.1745 to 1759).
- **Pull 17's follow-up row 4 had a wrong premise.** On Loom, quoted phrases
  are never missed; they are simply not narrowed (Loom's index ignores
  quotes). Restated as a capability gap in `follow-ups.md`.
- **Migration 130** is §6.2.

### 6.6 The thread list moved into client-runtime (#48707): two web rules and the phone's attention labels

#48707 moved list membership, shelves, order, status and search ranking from
the web sidebar and the phone's own copy into
`packages/client-runtime/src/state/threadList.ts` and `thread-status`
(`partitionThreadList`, `filterVisibleThreadListThreads`,
`resolveThreadListStatus`, `resolveThreadListRowStatus`,
`shouldRecedeThreadListRow`). Loom rules that lived in the replaced code fall
out without a conflict on the lines that matter, and still compile:

- **Web:** side threads nest under their host row (`isTopLevelRow`, inside the
  deleted `filterSidebarV2VisibleThreads`), and a flagged thread stays in the
  inbox, not the Working shelf (`rowAttentionOf`). Forgotten, on the cockpit
  13 live document-query side threads would show twice and 7 handoff drafters
  would appear as rows. B.8 re-homes both as arguments to
  `partitionThreadList` plus one helper in `Sidebar.logic.loom.ts` (edits A to
  D; Gate 1 reads).
- **Phone:** "Needs guidance", "Awaiting acceptance" and Loom's other labels
  (3d-3) vanish because `resolveThreadListV2RowStatus =
  resolveThreadListRowStatus` merged outside the markers (`threadListV2.ts`
  trial l.423). B.10 adds two thin wrappers, a guard on `partitionThreadList`'s
  `isWorking`, and an emphasis mapping so a flagged row neither fades nor
  recedes. No phone test covers it (the #598 pattern): S2b adds a two-case
  `threadListV2.loom.test.ts`.
- Renames reach Loom-only files: `resolveSidebarThreadStatus` →
  `resolveThreadListStatus` (`CacheFuelRing.tsx`, `CacheHoverBlock.tsx`,
  `GoalThreadsSection.tsx`), `shouldRecedeSidebarThread` →
  `shouldRecedeThreadListRow` (Appendix D).

### 6.7 Translation library move (#46460, General Translation v12; #46875)

**What changed.** `gt` is now a tagged template (`` gt`Discard draft` ``),
values are `` ${{ name }} ``, context is `` gt({ context: "…" })`Open` ``.
The v12 types reject `gt("…")`, `gt("…", { … })`, `$context` and the
two-argument `msg("…", { … })`. Upstream's call-form uses went from 2,084 to 0.
**46 Loom lines use the old form:** 27 on Loom's side of hunks (B.6, B.7, B.8,
B.10) and **19 outside any marker** in 11 files, six of them silently merged
(`ComposerContextSheet.tsx`, `PendingUserInputCard.tsx`, `ChatComposer.tsx`,
`ProviderModelsSection.tsx`, `toast.tsx`, `KeybindingsSettings.logic.ts`).
Read from v12's published types; no typecheck was run. Each lane converts the
lines in its files (§7.3); a missed one fails typecheck or, if the call form
still compiles, may show a raw `{age}` placeholder.

**Rule I18N this pull:** a Loom string inside an upstream component is wrapped
like its neighbours, in v12's tagged form; Loom-only files stay English and
excluded. The translation-lint exclusion for Loom's files (DL-2023, accepted
in DL-2416) survives at trial `vite.config.ts` l.658 to 669 with the same 11
globs, and Loom-only files import no GT package, so the new build-time GT
compiler has nothing to process in them.

**`check:changed` would fail on every Loom change.** #49123 makes `vp run
check:changed` run `i18n:check` (`gt generate --check`) whenever web, mobile or
desktop is affected. Loom's wrapped strings never enter the catalogues
(DL-2416: "Deploy Loom" is in neither side's `en.json`), so it fails, and its
message tells agents to run `i18n:generate`, the act pull 16 ruled out.
Loom's `AGENTS.md` tells every agent to run `check:changed` before pushing.
Resolution (S1 lead, §8.2, DL-3013): one marked line in
`scripts/check-changed.ts` l.619 to 621 (`const runI18n = false;`) and the
matching doc line in `docs/operations/00_development.md` l.73. No test
asserts the step (#49319 deleted it); `pnpm ship` and the hooks are not
affected. Issue #597's item 1 (an `AGENTS.md` sentence on Loom's English-only
strings, now in v12's terms) stays a follow-up for its own PR.

### 6.8 A second phone app, `apps/mobile-nitro` (#49141, #49508, #49239)

**`apps/mobile` is still the app upstream ships.** `apps/mobile-nitro` is a
trial port to Nitro UI ("A trial port of the mobile client … reuses
`@t3tools/client-runtime` unchanged"), shipped to TestFlight under
`com.t3tools.nitrotrial` (`.github/workflows/mobile-nitro-cd.yml`). The store
pipelines (`mobile-eas-production.yml`, `mobile-eas-production-build.yml`,
`mobile-android-apk.yml`, the fingerprint check) all build `apps/mobile`. 74
upstream commits touched Nitro this week; since 5 Dec upstream lands each
phone feature in both apps in one PR.

**For Loom it is inert, with a workspace cost.** Loom's APK build
(`apps/server/src/loom/deploy/mobile.ts` l.460 to 482) prebuilds and builds
`apps/mobile` only; the root `build` script skips Nitro (no `build` script).
But it is a workspace member (`pnpm-workspace.yaml` l.2 to 3): `vp i` fetches
its dependencies, and `vp run typecheck` and `vp run test` include its 522
TS files and 56 test files. Its typecheck imports two gitignored
`*.generated.ts` files (`PreviewStream.tsx`, `DeviceStreamWebView.tsx`);
whether it passes in a fresh checkout is not verified (S2b, §12). The #49141
moves out of `apps/mobile` reach Loom at `dispatchJump.loom.ts` and the
`ThreadRouteScreen.tsx` hunk (Appendix D).

**If upstream retires `apps/mobile`** (no stated plan; "trial" is still in the
README): Loom's phone delta is 84 files, +8,075/−159 (44 `*.loom.*` files,
+7,092: the workstream screen, Tasks tab, lane rows, hand-back and control
cards, search chips, the MDX view, the in-app APK update notice), plus 40
upstream files edited. Client-runtime's Loom state (28 files, +3,775) would
carry over. A port is several weeks of agent work, a rebuilt APK pipeline and
a phone pass the agent host cannot run. §8.1 has the row; the signal to watch
is `mobile-eas-production.yml` moving to Nitro or Nitro taking the store id.

### 6.9 The phone this week: thread list on the web's model, folders, multi-select, compose, native build

After installing the rebuilt APK Carl sees the web sidebar's look on the phone
(#48707): shelf headers with counts, "Setting up", "Working" and "Waiting"
labels, "Show N more" for older settled; Select for bulk Settle, Snooze, Wake,
Pin and Archive (#49756; a bulk Settle settles selected Loom roots as a swipe
does, since Loom blocks only automatic settling); compose on every tab
(#49806; on an Android tablet the button now floats over the workstream pane);
recent searches; "Boring sidebar (group by project)" under Labs, off
(#49717); streaming haptics now off by default (#49810). Loom's row badges,
waiting-question line (#635 unchanged), workstream screen, Tasks tab and
hand-back cards survive as B.10 re-applies them; search chips and attention
labels need §6.5 and §6.6.

**The APK rebuilds in full, as every Loom APK build does.** The deploy never
reuses native builds by fingerprint: `apkBuild` always runs a fresh checkout,
`expo prebuild --clean` and all 2,024 Gradle tasks (pull 17: 15 min 47 s;
3 Dec: 10 min 12 s). This week adds more native inputs than a JS-only week
(`expo-speech` for read aloud, `@clerk/expo-native-components` 1.0.0,
libghostty-vt 1.0.2 `.so` files, the `withAndroidFreshLaunchIntent` plugin, a
GT Babel plugin), so the build is likelier to fail at prebuild or Gradle.
Whether Clerk 1.0.0 needs a newer compile SDK than `/opt/android-sdk` holds is
not verified. The old APK keeps working against the new server if it fails.

### 6.10 Effect 4.2.0 and the toolchain (#47767)

- **Three Loom lines need Effect 4.2.0's `exitStatus`** on fake process
  handles (`ChildProcessSpawner.makeHandle` now requires it):
  `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` l.156
  and l.1220, `packages/provider-pi/src/server/status.loom.test.ts` l.40
  (B.1 "Unmarked files" gives the edits; the server lane makes them). Nothing
  else Loom-only is exposed by grep; `McpServer.addTool`, which every Loom
  workstream tool rides, is unchanged. S2's typecheck is the proof.
- **The patched Effect MCP server is upstream's, not Loom's**
  (`patches/effect@4.2.0.patch`, the MCP Events extension). All three Effect
  patches (`effect`, `@effect/vitest`, `@effect/platform-node-shared`)
  dry-run clean against the 4.2.0 tarballs. Loom patches only pi 1.6.1 and
  `@pierre/diffs`.
- **No toolchain change:** vite-plus 1.8.0, Node 26.13.1, pnpm 12.14.0,
  `@effect/tsgo` 0.67.1, knip 6.34.0 on both sides. No new lint rule; two
  widened rules (`no-global-process-runtime`, `no-inline-schema-compile`) hit
  no Loom code. `knip:check` is now `node scripts/knip-check.ts`; a new
  `report:wire`; nothing Loom runs calls a removed script.
- **No Loom dependency dropped silently:** all 190 Loom-added manifest lines are
  in the trial (23 only inside markers). The only Loom importer of a removed
  package is the `GrokDriver` import on Loom's side of `builtInDrivers.ts`
  hunk 1 (B.4 drops it).
- **The Slack bridge** (`~/loom-slack-bridge`, running from
  `~/loom-bridge-releases/current`) borrows Effect and contracts from
  `~/loom-releases/current` through symlinks, so it moves to 4.2.0 when it
  restarts at the switch. Its 21 contract names and 6 RPCs exist in the trial;
  its Effect calls were not checked against 4.2.0 (§12, `deploy.md`).
- `.repos/effect` is still 4.1.6 (upstream did not sync it): a follow-up.

### 6.11 MCP servers in Settings → Tools (#47948) and the Labs MCP gateway (#47943)

Neither adds an agent tool, and **a pi thread's tool list and system prompt do
not change after the deploy** (§4). Both rewrite the user's list of MCP
servers handed to each provider session; Loom's pi adapter reads only T3's
own `endpoint` and `authorizationHeader` (`mcpInjection.ts` l.332 to 336),
never that list, and upstream's guide says Pi is not supported. The gateway
defaults off; the cockpit's `settings.json` has no `mcpServers` and no gateway
key. **What Carl sees:** a Settings → Tools page that lists, under "Found in
your agents", the four MCP servers in his Claude Code config with Add
buttons; adding one reaches no pi thread, and the page does not say so (§8.1).
Pull 17's standing ruling holds: per-thread MCP servers and skills for pi
threads only if Carl asks.

### 6.12 Workflows as one workspace (#48616) and hide unused navigation entries (#45136)

With workflows off in Labs (`workflowsEnabled` absent from the cockpit's
`settings.json`, so off), this week's workflow UI adds nothing outside the
`/workflows` page: no sidebar entry, notification or badge; the palette's
"Open workflows" appears only when an environment has workflows on. #45136 is
a manual per-device menu (Settings → General → Sidebar → Navigation entries)
for Pull requests, Issues and Usage; it hides nothing by default and has no
Loom entry. The workflow tools stay withheld (DL-2612; the toolkit's name and
single tool are unchanged); migrations 122, 123, 125 and 131 add empty tables
(issue #639 item 4 grows, §6.21). On Carl's open question (PR #641's study
recommends not rehoming workstreams onto workflows): upstream now has its own
decision inbox for workflow questions, the counterpart of Loom's question
cards, which bears on the study without settling it; nothing here asks for an
answer.

### 6.13 Threads move between projects, missing folders recovered (#47234)

"Move to project…" arrives in the thread menu, the command palette and the
phone, for every thread except subagents, which upstream refuses to move.
Every Loom child is a subagent, so on a workstream root it moves only the
root: the root goes to the destination project's main folder (or a chosen
folder), its children stay in the old worktree and project, the goal stays
filed under the old project, and later children spawn in the root's new
folder rather than a worktree. No agent tool can trigger it. A split tree is
recoverable by moving the root back. Missing-folder recovery is upstream's and
meets no Loom line (Loom's setup state and #650's plain-folder hand-off are
untouched). §8.1 asks whether to refuse the move for a root with Loom
children; recommended: take as shipped now, the refusal as a follow-up.

### 6.14 Scheduled tasks, settlement, restarts (migrations 126 to 129) and snooze (#46857)

Migrations 126 to 129 serve upstream's scheduled-task and settle-script code,
which Loom uses unmodified (the cockpit has 2 scheduled tasks and no project
uses settle scripts). The DL-2721 guard in `Orchestrator.loom.ts`, #527 beside
#41116, and Loom's redrive, error-resume and usage-limit paths are untouched.
B.5 keeps upstream's `commandWritten` in `ProjectSetupScriptRunner.ts`, which
`ThreadSettlementService.ts` l.887 reads to clear a queued settle script.

**One behaviour change (accepted, §8.2, DL-3015).** #46857 moved the snooze
check out of `isAutoSettlementCandidate` to after the pull-request rule
(`ThreadSettlementService.ts` trial l.283, l.419). Loom's finished-root rule
(l.270 to 281) returns before it, so a Loom root Carl snoozed after it finished
now settles at its outcome time instead of staying in Snoozed, as upstream now
settles a snoozed thread whose PR merged. 0 such roots on the cockpit today.
Reverting is moving one `if`.

### 6.15 Tool call details (#45877) and the web timeline

#45877 edits the tool-call inspector, labels and expand scrolling in place.
Consult cards still route through `isConsultToolItem`; handoff and promotion
receipts are not tool items; it neither fixes nor worsens #602 or #610. Six
B.6 hunks compile and silently drop a Loom behaviour if taken from upstream's
side (Gate 1 reads): `MessagesTimeline.tsx` @764 (receipts), `ChatView.tsx`
@3711 (the archived-root status line), `MarkdownThreadLink.tsx` (held-thread
mentions), `TimelineUserMessageRow.tsx` (control messages labelled "You"),
`ChatMarkdown.tsx` hunk 3 (the unanchored inline-code chip moves into
upstream's new `MarkdownCode`), `useComposerMenuItems.ts` (`!` thread
matches). `reviewCommentContext.ts`'s 196/0 `o` hunk is Loom's union schema
and parser, not a move: keep it, drop only the base `interface DiffReviewLine`
(#47431). Read aloud's `fileLinkChip` change breaks the Loom-only
`verifiedFileChips.tsx` loudly (§6.17).

### 6.16 Files, the Diff panel and the right panel (#49470, #47797, #49834, #48480, #49105)

- **No overlap with Loom's file features.** #49470 adds "Load anyway" in the
  large-file viewers on remote connections (text over 256 MB; images, PDF and
  Office over their limits); it has no server side and does not touch Loom's
  8 MB `.mdx` read or the Mermaid-only 1 MB notice (`truncatedReadShown`).
  #47797 adds "Add to chat" to attachment previews and never touches
  `rightPanelStore.ts`.
- **Preview tabs (#49834).** One click in the Files tree opens an italic tab
  the next click replaces; double-click or an edit keeps it. Upstream put the
  logic in `openFile`, but every Loom opener goes through `upsertFileSurface`,
  so the logic moves there (B.7 hunks 7, 10, 11 and an unmarked edit). Chat
  links, document links and Loom's out-of-project explorer still open kept
  tabs. `SingletonSurfaceKind` excludes upstream's new `workflow-run` tab.
- **Right-panel storage version goes to 18 (DL-3016).** Both sides say 17 for
  different shapes (upstream bumped 16 to 17 in #49105 on 4 Dec to de-duplicate
  host-less PR tabs). Zustand migrates only on a version change, so at 17
  Carl's saved layout would never get upstream's clean-up; at 18 the shared
  normaliser runs once and his layout still loads.
- **The Diff panel (#48480) is where a plausible resolution breaks silently.**
  Upstream's retained `preview` must be fed by Loom's switch
  (`loomReview?.query`) or the panel shows the branch diff while "Since your
  message" is selected (hunk 2 plus one line at trial l.678). Upstream's
  `useClientSettings` must sit above Loom's `.mdx` early return in
  `FilePreviewPanel.tsx` hunk 4; DiffPanel hunk 8 is mis-paired by git.
  `diffPanelStore.ts`'s Loom migrate must return upstream's third persisted
  field.
- **Pull 17's S4 fixes re-run:** DL-2701's bleed wrap sits in
  `WorkspaceLargeTextPreview`, which #49470 edited; DL-2700 measures the view
  hunk 9 changes. Issues #611 and #638 are unchanged upstream. Issue #607's
  carries keep their answers: both scroll memories stay (a replaced preview
  tab forgets its Loom position), folder memory stays narrowed to Changed
  only.

### 6.17 Read aloud (#35910)

Off by default on every client: until Carl picks a voice in Settings → Voice →
Read aloud there is no button, player or "Read from here". Works for pi
threads. Data leaves the machine only once a provider is picked: hosted voices
send the reply text from the server to xAI, OpenRouter or ElevenLabs using the
dictation keys (Carl's settings have none); "System" uses the browser's or
phone's voices (some Chromium network voices send text to Google); "Local"
downloads a 49 MB runtime and a 190 MB model from GitHub and Hugging Face onto
the server (`packages/audio-cpp`). The cost paid regardless: `expo-speech` in
the APK and the server's new dependencies (B.1). One Loom-only file breaks
loudly: `fileLinkChip` gained `spoken: boolean` as its third parameter
(#50245), which `apps/web/src/loom/verifiedFileChips.tsx` typed as
`className`; on `origin/main` that slot already passed the media path into the
missing-file chip's CSS class, a latent bug the edit removes (B.6). Taken as
shipped (§8.2).

### 6.18 Providers, environments and sign-in (#46363, #49783, #39361, #48546, #49354, #49799, #49448, #49166)

- **Grok's adapter replaced by an SDK** (#46363, 171 files, −14,038 lines):
  deletes `@t3tools/provider-grok`. `builtInDrivers.ts` stays Pi-only with the
  dead `GrokDriver` import dropped. #46363 did not touch `managedProvider.ts`;
  that file's hunks are #39361, #48546, #48745 and #49172 (B.4 hunks 4 and 5
  are Gate 1 reads; Loom's `retractUsageLimits` now honours `published`).
- **Welcome-page install and sign-in (#49783), update notices (#39361),
  Antigravity probes (#48546) change nothing Carl sees.** The Welcome page
  opens only on a workspace with at most one thread; its rows and the new
  "Set up" chat banner come from the server's provider list, which on Loom is
  pi only. On a fresh install it would list Claude Code, Codex and
  Antigravity first and pi under "found"; taken as shipped (§8.2). #39361
  fixes the existing update pill; "Pi can be updated" continues (npm has pi
  1.8.0 against the bundled 1.6.1) until the platform update.
- **Pi runtime:** 11 upstream commits touch pi (`git log $B..$U --
  packages/provider-pi apps/server/src/provider/Drivers/Pi`); the one that
  matters is #49083 (§6.3). The `loomJobs.running === 0` idle term, #41779's
  alias handling, the DL-905 strip and Loom's MCP app support (#633) are
  intact. #49258 makes pi ask before more tool calls below Full access; every
  Loom thread runs Full access.
- **Usage numbers:** no Loom number changes (hub bars, #647's spend table,
  #646's `subscription_usage`); upstream's own transcript totals may shift
  slightly (#47992 model-alias buckets, #47972 out-of-range timestamps
  skipped).
- **Environments:** #49448 and #49166 are T3 Connect features; the cockpit's
  bundle has an empty `relayUrl` and no cloud link, so nothing needs approving
  again and no pairing is at risk; no auth table or session code changed.
  **#49799:** every device now shows the name the server reports, so a name
  Carl gave the cockpit on one device reverts to `carl-dev` until he renames it
  once in Settings → Environments (a deploy note). Pinned favourite
  environments (#49354) are additive.
- **Loom's linked-machine tools (#642):** `apps/server/src/loom/link/LoomLinkClient.ts`
  matches upstream's peer-error sentences by exact text, which #46225
  reworded; nothing breaks on the cockpit (0 peer links) but `crossing.test.ts`
  fails until S2a re-points the matches (server lane's S2 list).

### 6.19 Docs: the docs site (#44630), `AGENTS.md`, `README.md`

- **`docs/user/` did not move.** Upstream's new `apps/docs` (Blume) reads it
  in place; only `docs/user/README.md` gained front matter, which Loom does
  not edit. No typecheck or test cost. **But `pnpm build`, the cockpit deploy's
  default, now also builds that site** (marketing's build depends on it), and
  `~/loom-releases/deploy.json` sets no `build` key: §8.1 asks whether to
  build only the server and web client.
- **`AGENTS.md` and `README.md` have no silently merged upstream lines this
  week** (pull 17 had about 40). Loom's side of all five hunks reproduces
  `HEAD`; the resolved `AGENTS.md` is `HEAD` plus one fact (`apps/mobile-nitro`
  in "Where code lives"); upstream's Languages bullet, "do not run repo-wide
  checks", the PR Verification rule and the test keep bar are not taken.
  `README.md` keeps DL-2728's unofficial-fork sentence (trial l.5).
- `docs/dev-site-testing.md` must flip its `localhost` advice (§6.21).

### 6.20 Keybindings (DL-2670, #49032, #50074)

Loom's thread-tab block still sits above upstream's terminal-cycling rules
(`packages/shared/src/keybindings.ts` trial l.81 to 92), and #50074's faster
lookup still lets the last matching rule win; issue #637's hand edit is still
the fix on Carl's existing file. **New for Carl (#49032):** Cmd/Ctrl+Enter in
an idle thread sends and jumps to the next thread (plain Enter still sends and
stays; while a turn runs, Cmd+Enter keeps the opposite queue or steer action).
It is added to his `keybindings.json` at first start; Settings → Keybindings
→ Unassign removes it. Taken as shipped (§8.2).

### 6.21 Dev tooling and dev data (#46519, `dev-runner`, `migrate-dev-db`)

- **Dev servers now announce and bind `127.0.0.1`, not `localhost` (#46519).**
  Loom's `docs/dev-site-testing.md` l.105 to 134 says "Always use
  `localhost`", and Loom's banner in `scripts/dev-runner.ts` l.896 to 898 still
  prints `localhost`; both flip in this pull (unmarked edits, §7.3) or every
  dev-verify run starts on the wrong origin. Loom's `HOST=127.0.0.1` default
  (l.411 to 416) and its tests are Superseded by upstream's
  `T3CODE_DEV_WEB_HOST`.
- DL-1500 and DL-2108 (port-scoped dev home; a worktree's `.t3` outranks
  `T3CODE_HOME`) and DL-1608 are intact; `migrate-dev-db` keeps its
  `$T3CODE_HOME` default; B.5 takes upstream's
  `MigrateDevDbDestinationBusyError` and drops the resurrected
  `MigrateDevDbServerRunningError`.
- **Dev copies and new tables.** `migrate-dev-db` and `t3 loom-migrate` would
  copy `pending_settle_scripts` (129) and two more `workflow_*` tables (122,
  131); harmless today (0 workflow runs, and the foreign-home guard refuses a
  copied settle script). S2a adds them, with the `workflow_` and `cluster_`
  prefixes, to `PER_INSTANCE_TABLES` in `threadTreeSlice.loom.ts` (issue #639
  item 4).
- **Two new upstream git mutations skip Loom's foreign-home guard (DL-2105):**
  `CheckpointStore.copyCheckpointRefIfUnchanged` (#48231) and the status-read
  index swap `saveIndexRefresh` (#49875, which briefly takes `.git/index.lock`
  in agents' worktrees). S2a guards both.

### 6.22 Deploy consequences

`deploy.md` holds the detail. In short: an ordinary `loom-deploy deploy`
(launcher protocol stays 4; no restart owed, the 1 Dec reboot started the
current launcher, so pull 17's watched-restart ruling DL-2724 is moot);
thirteen migrations in about 2 to 3 s (133 reads 14,281 tool rows, 93 MB, and
rewrites none on the cockpit, whose database is 5.88 GB, not over 10 GB); about
30 to 40 s of handover; Effect 4.2.0 for Loom and the Slack bridge; a full APK
rebuild; only #650 rides along; after the watch passes, `cockpit-live` moves to
the pull for the home Loom's next deploy (#649). `loom-deploy` itself needs
`decodeServiceState` re-exported (§6.24), or every verb from the new release
fails to load, `back` included.

### 6.23 Loom PRs since pull 17 (#640 to #650)

Nine PRs merged after pull 17's merge (`ac68ac210a`): 146 files, +14,341/−805
(`tools/prdigest.sh`). Those that meet upstream's week:

| PR | What | Meets |
| --- | --- | --- |
| #642 | threads hand off, message and consult across linked machines | 13 files upstream also changed; conflicted `ProviderReplayHarness.ts` and `composerContextReferences(.test).ts`; silently merged `ProviderTurnStartService.ts`, `runtimeLayer.ts`, `ThreadLaunchService.ts` (Gate 2s reads them, days old); `LoomLinkClient.ts` against #46225's reworded peer errors (§6.18) |
| #645 | document comments answered in chat; a full form counts as approval | `composerContextReferences.ts` and `reviewCommentContext.test.ts` conflicts; B.9 keeps the document-comment note test |
| #646 | `subscription_usage` tool | `knip.jsonc` (merged) |
| #647 | Usage table grouped by workstream, goal or thread | `server.ts` (merged; two layer pipes now sit at Effect's 20-step limit, trial l.828 and l.1016: the next Loom layer there must be grouped) |
| #640, #644, #648, #649, #650 | redeploy message, eval cache, a recap, `loom-deploy` for sloth, plain-folder hand-offs | nothing upstream changed |

### 6.24 Silent breaks and un-exports

Appendix C lists seven silent breaks in the 223 silently merged files and the
two outside them; each has its edit and lane in §7.3:

- `decodeServiceState` (`apps/server/src/cloud/serviceProtocol.ts` l.246) and
  `storageCleanupActivityAt` were un-exported by #49319 in files Loom never
  edited; `loom-deploy`'s `cli.ts` l.564 and `launcherSeam.test.ts` l.300, and
  `ReviewSnapshotService.ts`, import them. Restore `export` with a `// loom:`
  comment (doctrine: Rule E, §8.2).
- `MISSING_FILE_ACCESS_MESSAGE` was deleted from
  `packages/client-runtime/src/state/assets.ts`; Loom's phone
  `WorkspaceFilePreviewError.tsx` (B.10) imports it. Inline upstream's sentence,
  do not restore the export.
- `TestClock` in `WorkspaceEntries.test.ts` and `Cause` in
  `client-runtime/src/state/assets.test.ts`: imports #49319 removed with
  upstream's own tests.
- Three Loom strings in GT's old call form in silently merged files (§6.7).
- `revisionedQuery` moved to `@t3tools/client-runtime/state/revisionedQuery`
  (#46714): `AuthorCard.tsx`, `useLoomAuthorship.ts` (Appendix D).

### 6.25 Smaller upstream changes Carl or agents meet

- **Model-read text that reaches pi** (upstream's prose, taken as written):
  six of the nine pinned PR tools' target fields and `link_pull_request`'s
  description (about −180 bytes for roots, orchestrators and shippers),
  `schedule_task`'s dedupe note, `html_preview`, two tool results (§4.5).
- **Loom's baseline refs and upstream's private-ref filter (#49422):**
  upstream filters its checkpoint refs out of the branch picker's ref
  snapshot; Loom's `refs/t3/loom-baseline/` and `loom-review` refs are not
  filtered, so each Loom turn forces one extra branch-list read. Cost only; a
  follow-up.
- **Loom's batched git status never sets `refsRevision` (#47608),** so an open
  branch picker does not reload after a background fetch on Loom: a follow-up.
- **`FileChangeView.tsx` keeps `resolveDiffThemeName`;** upstream's views moved
  to `useDiffThemeName` (#46111), so an imported VS Code theme colours
  upstream's code views but not Loom's change view: a follow-up.
- **Upstream's trace sampling and terminal changes** (#50339, #48971, #49147)
  may lengthen the trace window (issue #612); DL-2505's opt-in stays and the
  post-deploy session re-measures.
