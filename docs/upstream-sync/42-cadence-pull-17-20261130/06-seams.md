## 6. Seams, read and recorded

One subsection per place where an upstream change lands on a Loom feature.
Agent tools and durable workflows are §4; toolchain and migrations §5. Each
subsection says what upstream shipped, what it lands on, what happens if S1
does nothing special, and the resolution, with the zone file that carries the
hunk-level work. The research behind each is in
`.artifacts/pull17-measure/findings/<key>.md` (gitignored; Appendix A).

### 6.1 Loom children settle when their own run ends (#43558, silent)

- **Upstream:** `getSettlementCandidates` in `ProjectionStore.ts` (trial
  l.9224 to l.9246) gains an arm: a subagent thread settles once its latest
  run has ended and no task record for it is running or undelivered. It
  merged with no conflict marker; `ThreadSettlementService.ts` conflicts only
  on four small unions (B.3).
- **Lands on:** pull 16's DL-2250 ("a Loom child settles once its root
  settles", upstream #19665 taken). Every Loom child is stored as a subagent
  of its parent, and Loom children have no task record (0 of 6,949 on the
  cockpit; `orchestration_v2_projection_subagents` is empty), so for them the
  new arm is "the run ended". Loom's own blockers in `settleView`
  (`apps/server/src/orchestration-v2/Orchestrator.loom.ts:424`: awaiting its
  orchestrator, unfinished sub-threads) still hold.
- **If nothing is done:** about 250 finished children under live roots settle
  on the first sweep (251 by a read-only count on 30 Nov: 237 completed, 11
  interrupted, 2 cancelled, 1 failed), then each child within a minute of its
  run ending. Recovery skips settled threads (`errorResume.ts:70`,
  `RerouteSweep.ts:185`) and both sweeps tick every minute, so a failed or
  usage-limited child can be settled before it is resumed.
- **Resolution:** §8.1's first row; recommended: upstream's rule plus a guard
  in `settleView` that a child without an outcome does not auto-settle (a
  Loom-only file, one clause, one test, S2a). An edge for the implementer: a
  child with no outcome under a parent that is itself settled or archived
  would then never auto-settle (about 4 threads today); exempt a non-live
  parent if it is cheap. S2a also re-points `loom/prToolkit.test.ts`
  "settle-on-merge" to the ruled rule, with a positive assertion (pull 16
  follow-up 20, issue #598 item 1).
- **Pull 16's #527 and upstream's #41116 both stay** (B.3; §8.2).

### 6.2 Worktree layout commands and setup scripts (#42386, migration 112)

- **The premise in the brief did not hold: nothing stalls.** A "layout
  command" is only `worktreeLayout.create` / `remove` in a repository's
  `t3.json`, run when a worktree is made or removed; it waits for a person's
  approval (migration 112's `layout_command_approvals`). It is not the
  project's setup script. None of the 11 cockpit projects declares a
  `worktreeLayout`, so the table stays empty and nothing waits.
- **The same PR adds a separate rule for setup scripts:** when an agent asks
  for a worktree (`ThreadLaunchService`), the project's saved setup script is
  skipped unless the asking thread is in Full access and default mode. It
  skips; it never waits. Every cockpit thread created since 20 Nov is
  `full-access` / `default`, and so are the 3 scheduled tasks, so
  `goal_handoff` roots and scheduled worktree tasks keep running
  `scripts/bootstrap-worktree.sh` and writing `t3code-setup-state.json`.
  Workstream children share their parent's worktree and never had a setup run
  to lose.
- **`ProjectSetupScriptRunner.ts`** (B.5, one hunk): Loom's
  `t3code-setup-state.json` writer is kept as a union with upstream's change.
- **Resolution:** taken as merged, no Loom exemption (§8.2). A Loom exemption
  for plan-mode orchestrators handing off is a follow-up only on request.

### 6.3 MCP servers and skills per thread (#45175, #45306, #45362)

Upstream lets a person (and an agent, through `t3_mcp_server_update`) add MCP
servers and disable skills per thread, with defaults in Settings. The pi
adapter does not read the new per-thread tool settings; the defaults are
empty; the two new agent tools sit in the withheld `EnvironmentToolkit`; the
one new instruction line is in the orchestration block DL-905 keeps out of
pi's prompt. **Inert for pi; nothing to resolve** (B.4). Applying per-thread
MCP servers to pi threads is a follow-up that would compete with Loom's roles
and skills, so it needs Carl's view and evals.

### 6.4 Pushing and merging (#42535, #41809, #41761)

- **Push-hook approval (#42535)** applies to pushes the app itself runs when
  creating a PR through the withheld PR tools. Agents' shell `git push`,
  Loom's commit and pre-push hooks and `pnpm ship` (`scripts/ship.ts`) are
  untouched, and nothing in them prompts a person. Loom threads run
  `full-access` in any case.
- **Stack auto-merge (#41809)** and **merges pinned to the commit the PR panel
  showed (#41761)** change the in-app PR panel only. Carl's one visible
  change: if an agent pushes between his opening the PR panel and pressing
  Merge, the panel refuses with "Review the new commits first".
- `.t3code/ship.json`, the shipper role and DL-2418 (no agent merge tool) are
  unaffected. **Taken as merged** (§8.2). `GitVcsDriver` gains a required
  `pushHooks` member; Loom's test mocks of the driver need it (S2a).

### 6.5 Threads across machines (#44774, #44775, #24917; migrations 116, 120)

Hand a thread off to a linked environment, "Continue on another machine" from
the thread menu, and settle and snooze queued while a thread's machine is
offline. Moving a Loom root or child would orphan its workstream (the goal and
child graph stay on the cockpit and the moved-away thread refuses messages),
but it cannot happen on the cockpit: linked environments are off
(`linkedEnvironmentsEnabled` unset), `peer_environment_links` has 0 rows, and
`t3_thread_handoff` is withheld from Loom threads by construction. Migration
116 adds a nullable column to threads (fork history; Loom's forks fall back
correctly) and 120 clears stale peer errors on an empty table. **Left as
upstream ships them** (§8.2); a server-side refusal for workstream threads in
`apps/server/src/peer/handoff/ThreadHandoff.ts` is a follow-up if a second
machine is ever linked. Offline settle and snooze queueing (#24917) helps the
phone and needs nothing.

### 6.6 Customisable sidebar rows (#42576), the palette and the sidebar's other changes

- **Upstream:** a row layout per client (`ClientSettings.sidebarRowLayout`,
  default `{}`, which resolves to the old card), edited in Settings →
  Appearance → Sidebar thread rows, on web and phone. It also removed the
  latest run's `+N −N` count from the card.
- **Loom's row additions** (`SidebarThreadRow.tsx`, 13 hunks, the heaviest
  web file) land as hard-wired parts of upstream's items, not new items: the
  sub-thread rollup and the goal task count inside the Provider item (the one
  item upstream moves to the title line when the bottom line is empty, which
  is Loom's DL-1721 behaviour); the waiting question's header in the
  Environment item's place; its wait age in the status; the cache ring after
  the new machine-load icon. Six of these edits sit in silently merged text
  outside the hunks (B.8 edits A to F). With the default layout Carl's cards
  look as today, minus `+N −N`.
- **Traps if taken naively** (B.8): git paired upstream's Done arm with
  Loom's Waiting arm in hunk 4; Loom's search list still wraps results in a
  `TooltipProvider` upstream removed; Loom's side of `Sidebar.tsx` hunk 4 opens
  the results `<ul>` twice; the `useThreadActionMenu.ts` 43/0 hunk is a move
  (#40742 split the menu into items and display), not a deletion.
- **Phone:** the same layout model on mobile (`thread-list-v2-items.tsx`
  hunk 2, 150/3): Loom's waiting-question line and badges re-applied through
  upstream's `error` prop and a one-prop Loom slot on `ThreadRowLines` (B.9).
  Web and phone land the same way.
- **The editor question** is §8.1's seventh row.
- **Palette:** `CommandPaletteThreadItems.tsx` is a whole-file Rule D (B.8).
  Cmd+K gains settle, pin and snooze for the open thread (#40742), without
  Loom's Goal submenu.

### 6.7 Usage: consent before reading history (#43948) and HTTP quota sources (#41291)

- **Consent** is stored per provider instance in `settings.json`
  (`usageAccess`). The cockpit's `pi` instance has none, so after the deploy
  Usage shows one question for Pi until Carl answers (§8.1). It gates
  `UsageService`'s history read only: Loom's hub source
  (`UsageLimitSources`), the subscription poller and the spend ledger do not
  go through it, so the quota pill, hub bars, login alerts and per-thread
  spend keep reading. Claude Code and Codex CLI history from outside Loom
  drops off Usage permanently, since Loom lists only pi and the app never
  asks about the others.
- **HTTP quota sources cannot replace Loom's hub reader:** no login state, no
  carry-forward of the last good reading, no credits or routing, nothing for
  the one-year token seat. Loom's reader stays (§8.2); its login dialog gets
  a guard refusing non-`cliproxy` sources (B.4).
- **The hub's Antigravity reader is deleted upstream (#43026):** Loom's side
  of `cliproxyApi.ts` hunks 1 and 2 carries the deleted module's import; drop
  it with three Antigravity tests.
- **Compile break outside a marker:** `readAccounts` now returns `{ accounts,
  unreadProviders }` (#43782); Loom's listing block in `UsageLimitSources.ts`
  must return `{ ...read, accounts: read.accounts.map(…) }` (B.4).
- After Carl answers, S4 or the post-deploy session confirms
  `providerInstances.pi.usageSources` is still in `settings.json` (the answer
  is saved by rewriting the whole instance from the client's copy).

### 6.8 Machine load warnings (#44713, #45273)

Agents learn a machine's load only through `t3_environment_read`, whose
toolkit is withheld from Loom threads. No text reaches pi: **no hard break,
nothing to strip.** Carl sees a hideable warning in the sidebar and on rows
when the cockpit is short on memory or disk, or overloaded (calm on 30 Nov:
CPU 7 %, IO 1.7 %, 111 GB free).

### 6.9 Docs pruning (#41330), the user-docs copy pass (#43206), the trademark policy (#41898)

- **The three UD paths** (B.2): `docs/internals/glossary.md` stays at its path
  as a Loom-owned file with only Loom's three term sections and a pointer to
  upstream's `00_glossary.md`, because `AGENTS.md`, the in-repo `cold-reader`
  skill and pi-craft's `domain-modeling` skill name the path (the last tells
  agents to write terms there, in another repository). This departs from the
  doctrine default of moving Loom's lines to the new home (DL-2504).
  `docs/operations/development.md` and `observability.md` are deleted and
  their Loom lines (git 2.41 prerequisite, the port-scoped dev home, the SQL
  statement-span opt-in) re-home as marked lines into upstream's
  `00_development.md` and `04_observability.md`, which have no conflict, so
  the closing lead edits them deliberately.
- **`AGENTS.md`:** the real work is outside the markers. About 40 upstream
  lines merge silently: new documentation policy, a table claiming "code
  review enforces" the docs (untrue in Loom), a heading renamed over Loom's
  "Test data", the security line twice, and inside a hunk "Do not run
  repo-wide checks (`vp check` …) unless asked", which contradicts Loom's
  completion gate. Resolution: `HEAD`'s file plus five link paths (B.2; §8.2).
  Loom's `AGENTS.md` is under the 29,762-byte cap `agentContextLimit.test.ts`
  holds; S2a re-runs it.
- **Links:** only the five `AGENTS.md` paths would mislead an agent; README's
  two and `docs/README.md`'s lists are fixed in their hunks; plans, recaps and
  explainers are dated records and keep their links.
- **Docs enforcement:** a CodeRabbit config (`.coderabbit.config.ts`) and
  Macroscope prompt paths, not a CI step or lint. Inert in Loom; taken.
- **Trademark:** §8.1's sixth row.

### 6.10 The changed-files card under assistant turns (#41317)

Deleted on web and phone (`ChangedFilesTree.tsx` and its plumbing). Nothing
in Loom reads it: Loom's review views, author chips, file chips, the
start-of-run baseline and context-viz read other data, and B.6's hunks merge
the deletion with no edit. Loses about 50 cards a day (338 in 170 threads
since 23 Nov). §8.1's second row.

### 6.11 One shared tooltip (#42671, 149 files)

`Tooltip`, `TooltipTrigger` and `TooltipPopup` are still exported unchanged;
the 32 Base UI tooltips in 27 Loom-only files compile and look the same, and
none is nested in an upstream trigger. Two conflicted files
(`TimelineUserMessageRow.tsx`, `UserMessageContextChips.tsx`) no longer
compile with Loom's side, because upstream removed their imports; both
resolve to upstream's shape with Loom's lines re-applied (B.6). Loom's two
hover-card pointer settings on the sidebar row are superseded (B.8). Issue
#601's second half (Loom's chips on the shared tooltip) stays a follow-up,
now mechanical; worth doing for `FigureCell`, `ThreadMention`,
`verifiedFileChips` and `CacheFuelRing` (one tooltip per row or link).
Upstream's sidebar hover cards open after 600 ms instead of 150 ms.

### 6.12 Files and diffs (#44008, #40631, #44374, #43254, #44517, #41505; issue #607 items 1 and 2)

- **Password-protected previews (#44008)** touch no Loom web file.
- **Large files load in full (#40631):** rendered `.md` previews move to
  upstream's piece renderer (`ChunkedMarkdown`), Superseded; Loom's wide-table
  bleed (`BleedFrame`) wraps it through a new `className` parameter; Loom's
  `.mdx` branch, 8 MB read and preload stay. The "first 1 MB" notice takes
  upstream's narrower condition (B.7 hunk 9, plus an edit at about l.1700).
- **A silent break typecheck cannot see:** `FilePreviewPanel.tsx` hunk 10.
  Upstream's read-only source view puts a `display: contents` div between
  Loom's wrapper and the scrolling element, so Loom's
  `element?.firstElementChild` would hand its scroll memory a div that never
  scrolls. Fix: select `.file-preview-virtualizer`. Only S4's scroll journey
  proves it.
- **Upstream's shared reveal counter (#44517)** must be carried by hand into
  Loom's `upsertFileSurface` in `rightPanelStore.ts` (about l.439, outside the
  hunk). The right-panel storage version stays 17 (upstream did not bump), so
  Carl's saved layout loads with no migration.
- **#41505** (images in documents at the worktree root or in timestamped
  folders) must also go into Loom's `documentBaseDir` in
  `mdx-plan/planDocument.ts` (`lastSeparator + 1`), or upstream's new test
  fails and those documents lose images.
- **Issue #607 item 1, two scroll memories: keep both.** The issue's test
  now passes for code and `.md`: since #44374 and #43254 upstream's memory
  alone survives a thread switch there. Loom's still carries four things
  upstream lacks: `.mdx` documents, Show changes and Edit landing on the same
  line (`carryFilePlace`), a chip-opened file not jumping back to the chip's
  line on remount, and restores to the right line with word wrap on. Loom's
  `.md` half goes with the piece renderer.
- **Issue #607 item 2, two folder memories: narrow Loom's to Changed only.**
  Upstream's stored memory covers Everything (unmount, thread switch, reload);
  upstream has nothing for Changed only, which is the case Carl reported.
  "Per thread" came from an agent's brief, not from Carl. One line in
  `FileBrowserPanel.tsx` (about l.615) and a comment in `treeExpansion.ts`.
  Carl sees open folders in Everything shared by threads in one worktree (a
  parent and its children) and kept across a reload. One line to revert.

### 6.13 Issue trackers (#38003, #39179, #39942; migration 109)

Jira Cloud, several Linear accounts and Jira Service Management arrive inside
the withheld `IssuesToolkit`: no agent change; Carl can connect them in
Settings and see them on the Issues page. `report-loom-issue` uses `gh` and
is unaffected. Migration 109 adds a table and a column on an empty table.

### 6.14 Dev tooling (`migrate-dev-db.ts`, `dev-runner.test.ts`)

- `migrate-dev-db.ts` hunk 3: git paired upstream's renamed header
  (`pruneSnapshot` → `resumableThreadIds`) with Loom's (`pruneSnapshot` →
  `selectKeptSlice`); unless the header at trial l.466 is also renamed back to
  `selectKeptSlice`, the file declares `pruneSnapshot` twice. Hunk 2 drops
  upstream's re-added `ensureNotInUse` and helpers (Loom's copy lives in
  `threadTreeSlice.loom.ts`). Upstream's six-kind recovery list supersedes
  Loom's four (Loom's missed restart continuations and unread steers, so a
  seeded dev home could resume those threads on boot).
- **New `--drop-resumable`** deletes rows in place but refuses only `~/.t3`,
  not `$T3CODE_HOME`. One marked line (trial l.401) defaults it to
  `$T3CODE_HOME`, as the rest of the file does (AGENTS.md rule 2).
- `dev-runner.test.ts`: Loom's expectations re-applied onto upstream's new
  inputs (B.5). The dev single-origin proxy is intact; `/api` now forwards the
  browser's Host header (#42426), which no Loom server code reads (B.1).

### 6.15 Checkpoints: run completion before capture (#41362) and the capture's range (#42473)

- **#42473** makes a checkpoint capture return a `range` measured from the
  previous checkpoint. Taken verbatim, `CheckpointService.ts` would then skip
  Loom's start-of-run baseline ref when a range is present, and other
  threads' edits in a shared worktree return to a Loom thread's run summary
  (P3-17). It compiles and looks right. Fix (B.3): use the range only when
  `diffBaseRef === previousCheckpointRef`; `apps/server/src/loom/baseline.test.ts`
  is the proof.
- **#41362** completes a run when the provider turn ends, before its
  checkpoint lands. Loom code that reads a turn's checkpoint at run completion
  (`loom/review/ReviewSnapshotService.ts`, a parent wake reading a child's
  diff) must tolerate it arriving later. No known break; Gate 2 reads it.

### 6.16 Thread search (#44705, #37700, Loom #626)

#44705 scopes message search to the selected projects by always sending
`projectIds`, which supersedes the projects half of Loom #626 on the client
(B.9) and removes the name collision Loom's `Omit` existed for on the server
(B.3). Loom's server already applies `projectIds` in `ThreadSearch.loom.ts`.
Upstream's quoted-phrase search (#37700) runs over upstream's index, which
Loom dropped (1065): whether Loom's index honours quotes is a follow-up, and
B.2 adds the user-doc sentence about quotes only if it does. Eleven other
upstream search fixes complement #626.

### 6.17 The phone: fonts, rows, native rebuild (#43840, #42576, #45789)

- **Compile breaks in files with no conflict** (B.9, owner: the S1 client
  lane): `THREAD_LIST_V2_MONO_FONT` was removed by #43840 (configurable
  fonts); `WorkstreamBadge.loom.tsx`, `ShelllessSearchResultRow.loom.tsx` and
  Loom's line in `thread-list-v2-items.tsx` hunk 2 use `font-mono` instead.
  `AndroidWorkspaceSidebar.android.tsx` l.99 reads `workspace.state.selectedTab`
  but #45789 removed `workspace`; it becomes `selectedTab`.
- **Hunks that are moves:** `ThreadRouteScreen.tsx` 117/0 (upstream inlined
  `renderThreadRouteBody`, #43024; drop the 117 lines and move the one Loom
  prop onto upstream's `<ThreadHeader>`); `ThreadFilesRouteScreen.tsx` hunk 2
  19/0 (#40631 moved `fileQuery`; re-apply `workspaceFileReadInput` there).
- **Native fingerprint changes:** Expo 58 patches, Reanimated 4.8 / Worklets
  0.14, upstream's builds of screens and enriched-markdown, the Meslo font
  bundled natively, Kotlin and Swift edits in seven modules. The deploy
  rebuilds the APK in full; S4's `vp run mobile:install` builds a dev client
  once.
- Loom's #614, #616, #617 workstream view, Tasks tab and hand-back cards look
  and behave as today once B.9 is followed.

### 6.18 Pi runtime (18 upstream commits; `adapter.ts`, `mcpExtensionSource.ts`, `rpc.ts` conflict)

Owned by B.4. The agent-visible one is **#41779**: T3 tool aliases
(`mcp__t3_code__…`) are declared to the model with an empty schema and tool
calls are renamed to the public name at `message_end`. The bundled pi 1.6.1
supports `message_end` results, so it runs. Effects: pi's context stops
carrying every T3 schema twice, so Carl's context ring reads a little lower
on pi threads, issue #610 (the Context panel counts hidden aliases) is likely
fixed, and #602's second item (a consult called under the alias gets no card)
largely is. S1 must keep #41779's lines in `mcpExtensionSource.ts` (B.4,
Rule U with Loom's `promptSnippet`/`promptGuidelines`). None of the 18
commits touches the steer stash (DL-2401, DL-2402), `reportedError`, restart
continuation or the fork cut. #42196 (pi exiting while idle ends as stopped)
needs Loom's background-job term (§8.2). Upstream pins no pi version, and
everything it calls exists in 1.6.1. #41174 (idle sessions released after 2
minutes) applies only to providers declaring native resume, which pi does
not. S4 runs one live pi turn that loads a tool through `tool_search`, does a
rewind and reads an image.

### 6.19 Loom PRs since pull 16 (#614 to #629)

15 PRs, 172 files, +13,826/−1,999 (`prdigest.md`). The ones that touch files
upstream also changed, and where each is checked:

| PR | What | Touches | Checked by |
| --- | --- | --- | --- |
| #614, #616, #617 | phone workstream view, hand-back cards, Tasks tab | `thread-list-v2-items.tsx`, `ThreadRouteScreen.tsx`, `Stack.tsx`; silently merged `ThreadFeed.tsx` | B.9; #614's Android sidebar line is a compile break (§6.17) |
| #619 | goal task count pill on sidebar rows | `SidebarThreadRow.tsx` | B.8 (§6.6) |
| #620 | diff tint taken from upstream; post-deploy recap | `UserMessageContextChips.tsx` | B.6 |
| #624 | `#N` links open the PR | `ChatMarkdown.tsx` (merged silently, intact) | B.6; Gate 2 (`GitHubIssueTracker.test.ts` against #41795) |
| #626 | thread search switches | `ThreadSearch.ts`, palette files, mobile search; 7 silently merged files | B.3, B.8, B.9 (§6.16) |
| #627 | Changes on Automatic compares a stacked branch with its parent | `GitVcsDriverCore.ts`, `DiffPanel.tsx`, `GitActionsControl.tsx`, `source-control.md` | B.5, B.7, B.6, B.2; its wrapped base label is kept (§8.2) |
| #629 | bundled pi 1.6.1 | lockfile, `pnpm-workspace.yaml` | B.1 |

#618, #621, #622, #623, #625 and #628 touch nothing upstream changed in a way
that conflicts; #623's split-diff widening sits in the silently merged
`index.css` (Gate 2).

### 6.20 Smaller upstream changes Carl or agents meet

- **Deleted-thread purge (#42814, #42119):** about a minute after the first
  boot, the content of the cockpit's 97 deleted threads (about 4,100 rows) is
  purged; Delete removes a thread's history at once from then on. Loom's own
  tables (`loom_thread_workstream`, `loom_thread_history`, consults, peer
  messages, review snapshots) keep their text (a follow-up for Carl's view).
- **Terminal cycling (#30664):** `ctrl+alt+[`/`]` in a focused terminal on
  Linux and Windows shadows Loom's tab switching there (§8.2).
- **A 1 MiB request-body limit (#41747)** applies to upstream's
  `EnvironmentHttpApi` only; Loom's routes (`loom/http/loomAgentRoutes.ts`,
  deploy routes) are outside it. Gate 2 confirms where they mount.
- **HTML preview subresources (#43042)** must sit at or below the page's own
  folder; the `.artifacts/` rule (one subdirectory per artefact) already
  complies.
- **Effect's MCP server is patched upstream** (`patches/effect@4.1.6.patch`,
  additive; `addTool` unchanged). Every Loom workstream tool rides it: S4
  drives one workstream tool call end to end from pi.
