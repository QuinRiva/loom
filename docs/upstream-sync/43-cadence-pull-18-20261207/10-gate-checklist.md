## 10. Gate and audit checklist for the end state

Each line names the session that ticks it and what "done" means. A session
appends its measured result after the `·` when it ticks the box.

- [ ] **markers** · S1 lead: 0 conflict markers in the tree; `parsesweep.mjs` clean over every changed TS file; `dangling.py` 0 outside known false positives (the `apps/mobile-nitro` generated files and fixture strings of Appendix D); the seven UD paths removed after their kept cases are re-homed; `routeTree.gen.ts` regenerated with Loom's and upstream's routes; one merge commit with the two parents of §1 ·
- [ ] **doclint** · S1 lead: `node apps/web/scripts/lint-plan.mjs recaps/pull17-rulings/recap.mdx` exits 0 on the merge commit (DL-3004); if not, the fix is S2b's first item ·
- [ ] **tree** · Gate 1: `git merge-tree` check of §13: nothing outside Appendix B, §7.3 and DL rows was edited ·
- [ ] **rule-d** · S1 lanes, Gate 1: for every Rule D file, every `loom`-bearing line of `origin/main`'s version is present in the merge or named in a DL row; every `o`, `A` and `B` hunk §7.1 names resolved as its zone file says ·
- [ ] **unmarked** · S1 lanes and lead, Gate 1: every edit in §7.3's four "Unmarked edits" rows made; `rg -n 'gt\("' apps/web/src apps/mobile/src` empty ·
- [ ] **tests-kept** · S1 lanes, Gate 1, S2: every Rule T keep of §6.1 and the zone files present on upstream's harness; S2's suites run them ·
- [ ] **superseded** · S1, S2, Gate 1: each Superseded deletion of §8.2 has a DL row and no caller left ·
- [ ] **agents-md** · S1 lead, Gate 1: `git diff HEAD~1 -- AGENTS.md` (against the first parent) is the one fact line; `README.md` unchanged; S2a: `agentContextLimit.test.ts` passes ·
- [ ] **i18n** · S1 lead: before switching it off, `vp run i18n:check` once on the merged tree after `vp i`, its result in DL-3013 (the off-switch rests on that run; if it passes, the switch is not made and DL-3013 says so); `scripts/check-changed.ts`'s i18n step is off and marked; S3: `vp run check:changed` on a one-file Loom change passes without an i18n step ·
- [ ] **ledger-fix** · S1 server lane, Gate 1, S2a: `1065_DropUpstreamMessageSearch.ts` drops the two thread triggers first; `vp test run apps/server/src/persistence/Migrations/1065_DropUpstreamMessageSearch.test.ts` passes; the server suites that run both ledgers in memory pass ·
- [ ] **deploy-seam** · S1 server lane, S3: `decodeServiceState` and `storageCleanupActivityAt` exported, marked; `vp test run apps/server/src/loom/deploy/launcherSeam.test.ts` passes at protocol 4 ·
- [ ] **tools** · S2a: `families`, `capabilities`, `registration` tests pass with no edit; `mcpToolListJsonBytes` re-measured (DL-1654, about 63,330) · S4: a new pi root lists the same T3 tools as on `origin/main` (37 for a root) and no MCP server from Settings → Tools ·
- [ ] **prompt-text** · Gate 1, S2a: DL-905's strip, the withheld-alias check and the pi sender-note skip intact (§8.2); no Loom prose changed ·
- [ ] **shell** · S1 (B.9, B.3), Gate 1, S2: `loom: true` in `shell.ts`'s `omission`; Loom's two fields in `OrchestrationV2ThreadShellPatch` and `THREAD_SHELL_WIRE_POLICY`; typecheck passes without excluding them · S4: a waiting question and a workstream record update live on a row; the sidebar shows goals after a reload ·
- [ ] **idle** · S1 server lane: `sessionComposerLive.ts` gives short-retention pi launches 30 minutes (or the §8.1 ruling); S2a: `loom/prompt/sessionComposerLive.test.ts` asserts it ·
- [ ] **search** · S1, S2: the chip field and line order of §7.3; `rankMessageMatches` widened; one search per phone surface · S4: the palette's project chip narrows results on web; a sidebar content hit on an old message jumps to it; recent searches recall a query with the switches off ·
- [ ] **settlement** · S2a: `ThreadSettlementService.test.ts` and `loom/prToolkit.test.ts` pass (DL-2721's guard unchanged); the snooze order accepted (DL-3015) · post-deploy: nothing to read beyond the guard ·
- [ ] **usage** · S2a: `cliproxyApi.test.ts`, `UsageLimitSources.test.ts` (the kept Loom cases), `UsageService.test.ts`, `managedProvider.test.ts` pass ·
- [ ] **pi** · S2a: `packages/provider-pi` suites, including the kept "ends the session in error when Pi exits while a Loom background job runs" and "names the model when Pi cannot load it"; `PiAdapterV2.loom.test.ts` and `status.loom.test.ts` with `exitStatus` · S4: a live pi turn loads a tool through `tool_search`, does a rewind and reads an image; one workstream tool call end to end ·
- [ ] **vcs** · S2a: `GitVcsDriverCore.test.ts` (#627's stacked base kept), `VcsStatusBroadcaster.test.ts` (the two poller cases), `GitManager.test.ts`, `migrate-dev-db.test.ts`, `dev-runner.test.ts` pass; the foreign-home guard on `copyCheckpointRefIfUnchanged` and `saveIndexRefresh`; `PER_INSTANCE_TABLES` has `pending_settle_scripts` and the `workflow_` and `cluster_` prefixes; `LoomLinkClient.ts`'s peer-error matches re-pointed and `crossing.test.ts` passes ·
- [ ] **sidebar** · S2b: `Sidebar.logic.test.ts`, `Sidebar.browser`, `Sidebar.search.browser`, `useThreadActionMenu.test.ts` pass; the `/preview` sidebar fixtures match `origin/main` · S4: side threads nest under their host and are not listed twice; a flagged thread sits in the inbox, not Working; the seeded root shows its rollup and goal count ·
- [ ] **panels** · S2b: `rightPanelStore` at version 18 loads a saved v17 layout; the ten kept B.7 cases pass; `FilePreviewPanel.browser.test.tsx` passes · S4: B.7's file journeys of pull 17 (DL-2700, DL-2701) and a preview tab in the Files tree (single click replaces, double click keeps); "Since your message" in the Diff panel shows the interval diff ·
- [ ] **mobile** · S2b: `apps/mobile` typecheck 0; `vp run lint:mobile` passes; mobile unit tests pass; a two-case `threadListV2.loom.test.ts` for the attention labels; `apps/mobile-nitro` typecheck result recorded (pass, or the generated-file gap named) ·
- [ ] **docs** · S1 lead: `docs/dev-site-testing.md` says `127.0.0.1`; `00_development.md`'s i18n line follows; no `AGENTS.md` link dangles ·
- [ ] **typecheck** · S2a, S2b, S3: `vp run typecheck` exit 0 in every package (S3 from a fresh install) ·
- [ ] **check** · S3: `vp check` 0 errors after `vp fmt`; `vp run knip:check` green ·
- [ ] **tests** · S3: full `vp test` for server, shared, contracts, provider-core, provider-pi, client-runtime, web (unit and browser), mobile, `@t3tools/scripts`; counts and minutes in `s3-record.md`; host failures named from issue #609, not rediscovered ·
- [ ] **build** · S3: `pnpm build` from a fresh install, timed, with the time `apps/docs` adds (§8.1 row 5); the bundle boots on a fresh home ·
- [ ] **sweep** · S1 lead and S3: `unmarkedsweep.sh` gate clean vs `origin/main`; `--report` audit of the whole fork vs the new base ·
- [ ] **lost** · S3: `lostdecls.py origin/main 4cf5a21959` and `whatismissing.sh`; every hit adjudicated as a DL row ·
- [ ] **ledger** · S3: `Migrations.ts` byte-identical; `LoomMigrations.ts` head still 1073; the merged build boots on a `migrate-dev-db` slice under `/mnt/fast/pull18/` (121 to 133 in `effect_sql_migrations`, thirteen `(n of 13)` lines and their seconds, nothing new in `loom_sql_migrations`); **on a fresh empty home** (reaches 133 / 1073; no `orchestration_v2_message_search%` object in `sqlite_master`); and the running release's build (`974b059`) boots on the migrated slice (warns only about unknown ids) ·
- [ ] **launcher** · S3: `launcherSeam.test.ts` at protocol 4 (upstream changed `serviceLauncher.ts`, `serviceProtocol.ts`, `pinnedRuntime.ts`) ·
- [ ] **overlap** · Gate 2 (two reviewers): the 223 silently merged files reviewed in Appendix C's two groups; every DEFECT fixed by the last S2 track before S3 ·
- [ ] **screens** · S2b (`/preview`) and S4 (dev-verify): the Loom surfaces of §9's two lists, screenshots in the session reports ·
- [ ] **live** · S4: the journeys of §9; ship-ready or the list of what is not ·
- [ ] **main** · orchestrator, immediately before the shipper: `git ls-remote origin refs/heads/main` equals the first parent of the branch's last catch-up merge (DL-3003) ·
- [ ] **bridge**, **apk** · deploy: the Slack bridge's health endpoint reports Slack and Loom connected after the switch; the APK build completes (`build.log`) and the phone installs it ·
