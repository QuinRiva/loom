## 8. Pre-rulings

### 8.1 Questions for Carl

Nine rows, against fifteen in pull 16. Each is here because upstream changed
something Carl would see or lose, or because the host needs an act only he
takes. Every row has a recommended answer, and **S1 starts under the
recommended answers: no row blocks S1.** The last column says who waits and
what a different ruling costs once S1 has run. "All as recommended" is a
complete ruling. Rows are ordered by what rides on them.

Who waits on which row, if Carl has not ruled when it is reached: S2a waits on
the first row (one clause and its test); the deploy waits on the deleted-history
row (a snapshot, if chosen, is taken before it), the watched restart and the
deploy order; nothing else waits. The rest change nothing in the tree under the
recommended answer.

| Decision | Options, and what Carl sees or loses under each | Recommendation | Who waits; cost of a different ruling after S1 | Ruling |
| --- | --- | --- | --- | --- |
| **Loom children now settle as soon as their own run ends, not with their root.** Upstream changed its settlement rule this week (#43558) so a finished subagent settles without waiting for its parent. Every Loom child counts as a subagent to upstream, so this silently reverses what pull 16 took ("a child settles once its root settles", DL-2250). Carl sees almost nothing either way: children have no sidebar rows, the root's badge counts outcomes, and a message to a settled child wakes it. What can be lost is Loom's automatic recovery: the one resume after a provider error and the usage-limit reroute both skip settled threads, so a child that fails can be settled before it is resumed and then sits failed until someone writes to it (14 children had failed runs in November) | **Take upstream's rule as merged:** about 250 finished children settle on the first sweep, then each child within a minute of its run ending; a failed or usage-limited child can miss its automatic resume (roughly a dozen a month, each a stalled workstream until noticed). **Take upstream's rule plus one Loom guard: a child with no outcome does not settle on its own:** children that handed back settle at once, as upstream intends; a child still on its brief (failed, limited, waiting on a person) stays unsettled, so recovery keeps working. **Keep pull 16's behaviour:** children settle only with their root, as today; one marked clause inside upstream's busiest file, re-merged every pull | Take upstream's rule plus the guard (§6.1). It keeps upstream's mechanism, keeps Loom's recovery, and the guard lives in a Loom-only file (`Orchestrator.loom.ts`) | S2a. No S1 hunk changes under any answer; each is one clause and one test in S2a |
| **The "N changed files" card under each assistant reply is gone** (upstream #41317, web and phone). Nothing in Loom depends on it; Loom's change review, author chips and file chips read other data. On the cockpit it appears about 50 times a day | **Take upstream's removal:** no card under a reply; a turn's changes are in the Diff panel's turn picker, a file-change row's "Open diff", or Thread details' "Changes" row. Loses the one-glance file list under the reply and the click straight to one file. **Keep the card as a Loom component:** no visible change; about 550 lines and its timeline plumbing carried by Loom for good, and the card would likely appear a moment after the reply rather than with it (upstream now completes a run before its checkpoint, #41362) | Take upstream's removal (§6.10). Carl ruled on a similar case in pull 16 (the diff tint, DL-2417): "T3 Code has a better *considered* design than loom (for UI elements)" | Nobody waits. Restoring it after S1 is a day's Loom-owned re-add, its own PR |
| **Delete becomes permanent, and deleting a root wipes its whole workstream's conversations.** Upstream now purges a deleted thread's conversation (turn items, messages, runs, events; the row stays, titled "Deleted thread") at once on Delete, and about a minute after this deploy's first boot it purges the 97 threads already deleted on the cockpit (33 of them Loom workstream threads; deleted between 30 Jun and 27 Nov; about 4,100 rows) (#42119, #42814). Loom deletes a root's live descendants with it (`apps/server/src/loom/orchestration/redrive.ts` l.262 to l.274, `cascade-delete`), so from now on deleting one root irreversibly removes every child's conversation too. Today all of it is still in the database. Kept either way: child reports (files under `userdata/workstream-reports/`) and Loom's own tables (workstream records, history, consults), which the purge does not touch | **Take as shipped:** Delete means gone; the 97 are purged a minute after boot; Archive stays the reversible way to clear a thread or a workstream. The only way back is `loom-deploy back` to the pre-switch database copy, which loses everything since the switch. **Take it, after a read-only snapshot of the 97:** before the deploy, copy just those threads' rows out of the live database into a file on `/mnt/fast` (a `CREATE TABLE … AS SELECT` slice through a read-only `ATTACH`, as `AGENTS.md` rule 2 allows; minutes, a few MB); the 97 stay recoverable by hand, future deletes are still permanent. **Keep Delete soft:** a marked Loom hunk that skips the purge in upstream's `ProjectionMaintenance.ts`; nothing changes for Carl; a fork line on a file upstream is actively changing, carried every pull, and deleted content keeps growing the database | Take it after the snapshot. The snapshot costs minutes and keeps 33 deleted workstream threads recoverable if any deletion was a mistake; from then on Delete meaning gone is what the word says, and Archive covers the reversible case | The deploy (the snapshot is taken before it). None to the tree for the first two; the third is a marked hunk in S2a |
| **Usage asks once before reading Pi's history.** Upstream now asks before reading each agent's usage history and sign-in (#43948). After the deploy, opening Usage shows "Show agent usage?" with one row, Pi, until he answers. The quota pill, the hub's bars and login alerts and Loom's per-thread spend do not go through it and keep reading | **Answer it himself:** one click on Allow and Usage reads as today. Claude Code and Codex CLI history from outside Loom (8 session files this month) drops off Usage, since Loom lists only pi. **Pre-seed the answer at deploy:** no question; an answer recorded on his behalf. **A Loom hunk that treats Pi as always allowed:** no question ever; a marked line carried every pull, overriding a consent upstream built on purpose | Answer it himself (§6.7): it is his consent to give and adds nothing to the fork | The deploy note only. Pre-seeding is a deploy step; the hunk is one marked line in S2a |
| **Restart the cockpit once, watched, before the deploy.** The service launcher running today is still the process started on 17 Nov from a release before pull 16. Pull 16's newer launcher, which this pull extends with five upstream fixes, has never started; it starts at the next `loom-cockpit` restart, whenever that happens, unattended unless Carl does it | **Restart once before the deploy, watched:** about 30 s of "reconnecting" today on today's release; if the new launcher misbehaves it is not tangled with the pull. **Skip it:** the deploy still works through the old launcher, as the 23 to 25 Nov deploys did; the new launcher's first start stays an unattended event at some later restart | Restart before the deploy (`deploy.md` item 1 has the commands and the check) | The deploy. No cost to the tree either way |
| **Deploy `main` first, or let Loom's newer PRs ride with the pull.** The cockpit runs PR #627. `main` adds #628 (documents) and #629 (Loom's bundled pi 1.5.1 → 1.6.1: GPT-6.2 Sol and Astra, Codex prompt-cache fixes) | **Let them ride:** one deploy fewer; rolling back the pull also returns to pi 1.5.1, and a pi-shaped problem after the deploy has two suspects. **Deploy `main` first:** a five-minute ordinary deploy now, so pi 1.6.1 is proven on its own and a rollback of the pull lands on it | Let them ride, as Carl chose for pull 16 (DL-2415: "No separate deploy; let them ride with the pull"). The rollback risk is small: the host's own pi is already 1.6.1 | The ship. None to the tree |
| **Loom's public repository and upstream's new trademark policy.** Upstream added `TRADEMARK.md` (#41898): a published fork must say prominently that it is unofficial, and remove T3 Code's name, logos and icons. `QuinRiva/loom` is public; its README says "a fork of T3 Code" but not "unofficial", and the app still carries T3 Code's name and icons | **Nothing now.** **One README sentence in the pull:** "Loom is an unofficial fork, not affiliated with or endorsed by T3 Tools, Inc." (README is Loom's own, human-read; a minute's work for S1). **Also rebrand the app's name and icons:** separate, large work, only if he wants the public repository to meet the policy fully | The README sentence in the pull (§6.9) | S1's closing lead adds it if ruled before it finishes; otherwise a follow-up. No cost to defer |
| **Where Loom's sidebar pills sit in upstream's new row editor.** Upstream made sidebar thread rows customisable (#42576: Settings → Appearance → Sidebar thread rows). With the default layout the cards look as today; Loom's sub-thread rollup and goal task count are hard-wired, not items in the editor | **Ride with the Provider icons:** cards as today; the two pills move and hide with "Provider" if he rearranges. **Make them their own editor items** ("Sub-threads", "Goal tasks"): placeable and hideable like any item; about 100 lines across five upstream files, a follow-up after the merge. **Drop them for upstream's "Running subagents":** loses the rollup, its popover and the goal count; upstream's item is always empty for pi | Ride with the Provider icons (§6.6); the second is purely additive later | Nobody waits. The second option after S1 is a follow-up, no rework |
| **Durable workflows (Settings → Labs).** Upstream's biggest feature this week: scripted automations that chain agent threads, code, schedules and questions to a person, survive restarts, and have their own Workflows page. Off by default, and off on the cockpit | **Take as shipped, off:** one new switch in Labs; nothing runs, no page appears, agents unchanged. **Hide the switch:** nothing visible; marked lines in an upstream settings panel every pull. **Adopt it:** make it Loom-shaped (questions into Loom's inbox, pi steps able to return results); its own goal after the merge. Turning it on without that work: runs and their questions live only on the Workflows page, and a pi step that returns a typed result fails and pauses | Take as shipped, off (§4.4) | Nobody waits. Hiding is a small S2b edit; adoption is separate work |

### 8.2 Pre-rulings the runbook carries (not questions)

Pull 16's standing rulings and Carl's rulings after it (DL-2410 to DL-2418)
are restated as amended. "New" marks a ruling this pull adds because doctrine
or a standing rule already decides it. Each Superseded deletion is a DL row
when its session makes it.

**Merge mechanics**

- **Lockfile:** take upstream's `pnpm-lock.yaml`, resolve `pnpm-workspace.yaml`
  and the manifests per B.1, then `vp i` until a pass leaves the lockfile
  unchanged (DL-1220). Never hand-merge its 13 hunks. **This pull the merge
  drops no Loom dependency silently** (all 154 Loom-added manifest lines are in
  the trial). Bundled pi stays at 1.6.1 (#629). Upstream removed
  `@napi-rs/keyring` (server) and `@effect/platform-node` (mobile); no Loom
  code imports either, and `knip.jsonc` drops the first.
- **`Migrations.ts`:** upstream verbatim (byte-identical in the trial).
  Upstream adds **109 to 120** and edits no existing migration (only the tests
  of 064, 066, 069). None touches an object a fork migration or Loom runtime
  reads (§5.5). **No fork migration this pull**; Loom's head stays 1072. The
  two-ledger migrator (`Sqlite.ts`, pull 16's both-setup-paths ruling) is
  untouched by upstream this week.
- **`UPSTREAM_BASE`:** S3 sets it to `46f558a487060d83b64b0415d1900e8199e7dfe2`.
- **`routeTree.gen.ts`** merged silently (both sides added routes); it is
  **regenerated** anyway, and the diff must keep Loom's routes and add
  upstream's (the Workflows page among them).
- **Files that cannot carry a `// loom:` marker:** pull 15's list stands; no
  addition to `unmarkedsweep.allow`. `agentContextBudget.json` takes
  upstream's values and S2a re-measures (DL-1654).
- **Translation catalogues:** upstream's, verbatim; Loom never runs
  `i18n:generate`. **The translation-lint exclusion for Loom's own files
  stays** (DL-2023, accepted by Carl in DL-2416); it survived the merge intact
  and exempts no upstream file.
- **React Compiler** (no `useMemo`/`useCallback` in web files, DL-1273),
  **Effect reasons** (DL-1605) and **the jsdom allow-list** (12 entries,
  survived): unchanged.
- **`report:renders` is dropped (new)** with the script upstream deleted
  (#43058); nothing in Loom calls it.

**Agents: tools, prompt text, model-read files**

- **Tool exposure (amended).** Every new upstream toolkit is classified in
  `families.ts`. **New:** `WorkflowToolkit` (`t3_workflow`) joins
  `UPSTREAM_WITHHELD_TOOLS` (S2a; `families.test.ts` fails until it does);
  `t3_mcp_servers_read`, `t3_mcp_server_update`, `t3_thread_handoff` and
  `t3_thread_import` are withheld by construction (their toolkits are withheld
  whole). PR and CI tools: all withheld, later additions too, without asking
  (DL-2418); none were added this week. Issue, feedback and theme tools and
  `send_to_user` stay withheld (DL-2416; the issue and theme questions remain
  unanswered and default to withheld). Loom threads keep the capability set
  `["workstream", "pull-requests"]` (merged silently, unchanged upstream).
- **A Loom child may watch its own PR (DL-471):** the marked clause in
  `PullRequestWatchService.ts` l.119 merged silently; Gate 1 confirms it.
- **Pi's system prompt gets no orchestration or PR-linking text (DL-905):**
  the strip merged silently (upstream did not touch those import lines); a
  withheld tool stays hidden under its `mcp__t3_code__` alias too. Upstream's
  #41779 (aliases declared with an empty schema and renamed at `message_end`)
  is taken: it is how pi's aliases stop counting twice (§6.18).
- **Upstream's sender note is skipped for pi** (DL-2074, accepted in
  DL-2416): the skip merged silently in `ProviderTurnStartService.ts` and
  `ProviderTurnControlService.ts`; Gate 2 reads both.
- **Model-read text:** no role file, addendum, skill or Loom tool prose
  changes in this pull. Upstream's own tool descriptions change as upstream
  wrote them (`preview_status`, `preview_dialog`). **`AGENTS.md` (amended):**
  the resolved file is `HEAD`'s text with exactly five link paths renamed to
  upstream's renumbered docs; upstream's silently merged rewrite of its
  shared text (#41330, about 40 lines, including a claim that review enforces
  the docs and "do not run repo-wide checks unless asked", which contradicts
  Loom's completion gate) is **not** taken (B.2). The gate is `git diff HEAD
  -- AGENTS.md` showing those five lines. The environment chip's new text
  naming `t3_thread_handoff` is taken as shipped (reaches pi only with linked
  environments on).
- **Text generation stays on pi through the hub:** `disableExtensions: false`
  and `status.ts`'s probe skip, both intact in the trial.

**Unchanged, intact in the trial** (pull 16's standing rulings, restated;
each Loom line named here is present in the mid-merge tree; "touched" means
upstream changed the file this week, so Gate 2 and S2 judge any change there
against the ruling, not against upstream's side)

- **Standing settings defaults** (DL-913): `autoResumeLimitedThreads: true`;
  pi enabled by default and never in the disabled-by-default driver list;
  allow-list model fields; `contextWindowMeterEnabled: true` as a Loom field
  in `packages/contracts/src/settings.loom.ts` (the ring stays, DL-2411).
  `settings.ts` touched (8 commits, #45175 among them; silently merged, Gate
  2's group 2b checks Pi-first defaults still win); `settings.loom.ts` not
  touched. New upstream fields take upstream's defaults
  (`sidebarRowLayout: {}`, `workflowsEnabled: false`, no `usageAccess`).
- **`builtInDrivers.ts` is Pi-only.** Not touched.
- **Thread search keeps Loom's index (1065)** with upstream's surfaces;
  upstream's tests over its own index are dropped with marked notes (Rule T).
  `ThreadSearch.ts` touched (12 commits; one hunk, B.3).
- **Rollup ruling (DL-1715) and the cold-shell join (DL-1650).**
  `ShellStream.ts` touched once, merged silently; `ProjectionStore.ts`'s
  cold-shell join intact (B.3).
- **`PreviewView` annotation survives unmount (DL-1214):** Loom's per-tab pick
  stays. `PreviewView.tsx` touched (4 commits; one hunk, B.7).
- **"Star on GitHub" toast hidden (DL-1725):** `useComposerSend.ts` touched (12
  commits, merged silently); Loom's line at trial l.1788 intact, with Loom's
  DT-67 title keep (l.1695) and `/handoff` and `/retro` intercepts.
- **Mid-turn messages steer (DL-1463);** upstream's slash-command and
  `/clear` queueing stay upstream's.
- **Loom children open by navigation, not beside their parent (DL-2412,
  DL-2413, DL-2400):** `sideThreadKindOf` returns null for a thread with a
  `workstream` record (`packages/client-runtime/src/sideThread.ts`, not
  touched); `ThreadRelationshipsControl.tsx` l.911's clause (touched, 5
  commits including #42671, merged silently, intact);
  `useThreadLifecycle.tsx`'s `shell?.source` (touched twice, merged
  silently). Side chats and provider subagents still open beside.
- **Comment-prune collateral, quarantine, cockpit worktrees trusted via host
  config:** as pull 15.

**Behaviour**

- **Children's settlement:** per the first §8.1 row. Under the
  recommendation, S2a adds the guard in `settleView` (`Orchestrator.loom.ts`)
  and re-points `loom/prToolkit.test.ts` "settle-on-merge" (follow-up 20 of
  pull 16, issue #598 item 1).
- **Not superseded, both kept:** Loom #527 (a finished Loom root stays
  unsettled while its PR is open) beside upstream's #41116 (inactive threads
  with an open PR are deferred, only with "keep pull requests" on); Loom's
  auto-settle race guard beside #29934's queued-wake wait; Loom's per-thread
  idle release (2 hours for long-retention roots) re-applied onto upstream's
  `idleTimeoutFor` (pi keeps 30 minutes: it declares no native resume).
- **Setup scripts for agent-asked worktrees follow upstream (new, #42386):** a
  worktree an agent asks for from a thread below Full access skips the
  project's setup script. Every Loom thread and scheduled task runs Full
  access, and children share their parent's worktree, so
  `bootstrap-worktree.sh` keeps running where it runs today. **Worktree layout
  command approvals need nothing:** no cockpit project declares a
  `worktreeLayout`, so migration 112's table stays empty (§6.2).
- **Push-hook approval (#42535), stack auto-merge (#41809) and merges pinned
  to the opened commit (#41761) are taken as merged (new):** they change only
  the app's own PR panel and the withheld PR tools; agents' shell `git push`
  and `pnpm ship` are untouched (§6.4).
- **Thread handoff and "Continue on another machine" stay as upstream ships
  them (new):** inert on the cockpit (linked environments off, 0 peer links;
  the agent tool withheld). A refusal for Loom threads is a follow-up, needed
  only if a second machine is ever linked (§6.5).
- **Usage (amended):** Loom's hub reader stays and runs Loom's
  last-good-reading rule only (DL-2080, DL-2081, accepted in DL-2416);
  upstream's HTTP quota source is taken and stays inert; **new:** Loom's hub
  login dialog refuses a non-`cliproxy` source (a marked guard, so an HTTP
  source's token is never sent as a hub key). The hub stops reading
  Antigravity with upstream's deletion (#43026); no Antigravity account
  exists on the cockpit hub.
- **A pi exit while a Loom background job runs is an error, not an idle stop
  (new):** one marked term in `adapter.ts` (`loomJobs.running === 0`), else
  #42196 turns it into a quiet stop and the job's wake never comes.
- **Re-imported provider thread ids take Loom's digest form (new):**
  `IdAllocator.ts` writes #44863's id with `deriveId`.
- **Loom's SQL statement-span opt-in stays this pull (new, DL-2505):**
  upstream's #43209 samples routine spans, but keeps every slow statement
  span, and the trace window is already the cockpit's binding limit (issue
  #612). Whether to delete `sqlStatementSpans.loom.ts` is a follow-up with a
  measurement after the deploy. Appendix C's "Superseded" reading of this
  seam is overruled.
- **Terminal cycling shortcut (new, #30664):** upstream's
  `ctrl+alt+[`/`]` while a terminal is focused on Linux and Windows takes
  precedence over Loom's `mod+alt+[`/`]` tab switching there; Loom made no
  deliberate choice about terminals (DL-2417's view).
- **Sidebar (new):** search results stay open after opening one, for Loom's
  result kinds too (#30278); a lost connection outranks Loom's attention
  label in a row's status (#25471); the green and red `+N −N` count of the
  latest run leaves the card with #42576 (base code, never Loom's choice).
- **Phone (new):** Loom's monospace text follows upstream's font setting
  (`font-mono`, #43840); Loom's row badges and waiting-question line ride on
  upstream's configurable row (Rule D, B.9); the Workflows tab and "Continue
  on another machine" are as shipped.
- **Files and panels (new):** rendered `.md` previews take upstream's piece
  renderer (#40631), Loom's wide-table bleed wrapped around it and Loom's own
  `.mdx` renderer and 8 MB read kept; the right-panel storage version stays
  17 (upstream did not bump); Loom's wrapped base label in Thread details'
  "Changes" row stays (a deliberate Loom #627 choice); Loom's unclipped
  timeline rows stay.
- **Issue #607's carries (new):** item 1, the two file-preview scroll
  memories, **both stay** (Loom's still carries `.mdx`, the Show
  changes/Edit landing line, chip-reveal suppression and wrapped-line
  restores; its `.md` half goes with the piece renderer); item 2, the Files
  tree folder memories: **upstream's in Everything, Loom's narrowed to
  Changed only** (a one-line key change, B.7; open folders become shared by
  threads in one worktree and survive a reload); item 3, the legacy `thread:`
  id arm in `ProviderOrchestrationAdapterInfrastructure.ts` and upstream's
  legacy-id test **go** under Rule T (S2a; 0 of 8,138 cockpit threads use the
  form); item 4, pi patch 0001 and its contract test, is **the next platform
  update's** (Carl accepted upstream's fork in DL-2416, but #629 re-derived the
  patch instead of removing it).
- **Docs (new):** `docs/internals/glossary.md` stays at its path as a
  Loom-owned file holding only Loom's terms (texts agents read name the path);
  Loom's lines in the deleted `docs/operations/development.md` and
  `observability.md` re-home into upstream's `00_development.md` and
  `04_observability.md` as marked lines; user docs take #43206's shape with
  Loom's lines re-applied, which also fixes issue #604 items 2, 3 and 7;
  upstream's `.coderabbit.config.ts` docs enforcement is taken and is inert in
  Loom (no CodeRabbit or Macroscope review runs on Loom PRs; `vp check` and
  `pnpm ship` do not read it).

**Superseded Loom hunks this pull** (each a DL row when its session deletes
it): model-slug search in the picker (`ModelPickerContent.tsx`,
`client-runtime/modelSearch.ts`; #42041); the `Omit` around the search
contract's `projectId` (`ThreadSearch.ts`; #44705 removed the collision); the
projects half of Loom #626 in `client-runtime/state/loom/threadSearch.ts`
(#44705 now sends `projectIds` on every search); `LOOM_DEFAULTS_AFTER_CHAT` in
`keybindings.test.ts` (upstream's cut-off helper); Loom's `.md` render branches
(#40631); Loom's folder memory in Everything mode (#607 item 2); Loom's two
hover-card pointer settings (#42671's shared tooltip); Loom's silent-probe keep
on `managedProvider.ts`'s new usage-only path; Loom's `projectAutoPullOverrides`
write in `ProjectService.ts` (#42128 writes the same value; S2a); Loom's
four-kind recovery list in `migrate-dev-db.ts` (upstream's six kinds).

### 8.3 Findings that need no ruling now (follow-ups)

Each is for after the merge. The post-deploy session gives every one an
outcome, as it does `follow-ups.md`'s rows.

- **Checks after the deploy:** the first settlement sweep's count and that no
  failed child was settled before its resume (§6.1); `providerInstances.pi.usageSources`
  still in `settings.json` after Carl answers the Usage question (§6.7); the
  trace window in hours, not minutes, now that upstream samples routine spans
  (issue #612, DL-2505); the Context panel's tool count on a new pi root,
  likely fixed by #41779 (issue #610); a consult under the `mcp__t3_code__`
  alias gets its card (issue #602 item 2); the deleted-thread purge's log line;
  one `html_preview` call (Chrome 158.0.8127.88 downloads).
- **Loom's SQL statement-span opt-in:** delete `sqlStatementSpans.loom.ts`
  and its wiring only if, with it off, the trace window holds (DL-2505).
- **Loom's own tables after the deleted-thread purge:** `loom_thread_workstream`,
  `loom_thread_history`, consults, peer messages and review snapshots keep a
  deleted thread's text. Carl's view on whether Delete should reach them
  (asked with the §8.1 deleted-history row's answer).
- **`threadTreeSlice.loom.ts` `PER_INSTANCE_TABLES`:** add upstream's
  `workflow_*` and `cluster_*` tables before anyone defines a workflow on the
  cockpit.
- **Workflows on Loom,** only if Carl wants them: questions into Loom's inbox,
  pi steps able to return typed results (`t3_submit_output`), whether Loom
  agents may start runs.
- **Loom's row pills as editor items** ("Sub-threads", "Goal tasks") on web
  and phone, only if Carl rules for it (§8.1); Loom's phone search rows
  honouring upstream's row layout.
- **A handoff refusal for Loom threads** in `ThreadHandoff.ts`, only if a
  second machine is ever linked.
- **Per-thread MCP servers and skills for pi threads,** only if Carl wants
  them to apply beside Loom's roles and skills (model-visible; evals).
- **Quoted-phrase search on Loom's index** (#37700), and the user-doc
  sentence that goes with it.
- **Issue #601's second half, now mechanical:** `FigureCell`, `ThreadMention`,
  `verifiedFileChips` and `CacheFuelRing` onto `SharedTooltipTrigger`.
- **Loom's batch git-status poller:** port #43027's narrower re-read check;
  read upstream's `t3-merge-base` key as well as `gh-merge-base`
  (pre-existing); give `makeCoalescingWorker` #43520's own-trace change.
- **`packages/shared/src/usageLimits.ts`:** Loom's hub helpers filter
  `kind === "cliproxy"` so an erroring HTTP source cannot hide a hub notice.
- **Model-read text, each its own PR under the `llm-instruction-change`
  rules:** the Loom sentence on UI strings for `AGENTS.md` and its stale
  database size (issue #597, still open); Loom's wording for Reply (issue
  #599, unchanged upstream); the scheduled-task label naming its task (issue
  #615); Loom's `promptSnippet` on the hidden alias (bytes); user docs that
  still describe agent PR and issue tools Loom withholds (add to issue #604).
- **Issue #607 item 4:** pi patch 0001 and `PiCwdOverride.contract.test.ts` at
  the next platform update.
- **The upstream re-imported-thread id in Loom's digest form** is done in S1
  (§8.2); `deriveReimportedProviderThread`'s other callers are ACP only.
- **Pull 16's open post-pull issues** (#596 to #615): this week's upstream
  fixes #610 and most of #602 item 2 (if S1 keeps #41779), changes #598 item 1
  (settlement, done in S2a under the §8.1 ruling), and turns #604 items 2, 3,
  4 and 7 and part of #597 into merge work (B.2, B.3). #596, #599, #600,
  #601, #603, #605, #606, #608, #609, #611 and #615 are unchanged by
  upstream; #612 is possibly eased (re-measure); #613 item 5 is the watched
  restart (§8.1).
