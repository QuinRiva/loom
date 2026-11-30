## 5. Toolchain, Node and migrations

Both are quiet this pull. Measured, not estimated: the toolchain with the
target's own lint and format binaries, the migrations against the cockpit
database read in place. Evidence: `.artifacts/pull17-measure/findings/cfg.md`
and `deploy.md` (gitignored; Appendix A).

### 5.1 Translation

No new translation work. Upstream added a Polish catalogue (19k of the week's
32k catalogue lines) and translated its new surfaces; catalogues are taken
verbatim (§8.2). The `no-untranslated-copy` rule changed only its message.
Loom's exclusion block in the root `vite.config.ts` survived intact and
exempts no upstream file. Loom strings inside upstream components that a zone
file re-applies are wrapped like their neighbours (Rule I18N; the zone files
give the exact form, for example B.8's Done and Waiting arms).

### 5.2 vite-plus 1.4.0 → 1.8.0, Effect 4.1.5 → 4.1.6 (#42489, #44095)

| Tool | Before → after | Effect on Loom |
| --- | --- | --- |
| oxlint | 1.89.0 → 1.94.0 | **0 new findings on Loom code.** 12 new findings in upstream files, all fixed by #42489 itself (the trial carries the fixed versions) |
| `t3code/*` rules | one new rule, `no-layout-command-approval-writes` (#42386) | 0 on Loom code (Loom never imports the module); its exemption block sits beside Loom's `no-raw-mcp-registration: off` block in the root `vite.config.ts` (B.1, a union) |
| oxfmt | 0.74.0 → 0.79.0 | **2 Loom files reformat:** `evals/loom-handback/grade.ts`, `apps/mobile/src/lib/filePreview.test.ts`. `vp fmt` after the install fixes them, with any hunk lines S1 writes by hand |
| type-aware lint backend | `oxlint-tsgolint` → `tsrs` | none: Loom's lint options set `typeAware: false, typeCheck: false`; `vp run typecheck` runs `effect-tsgo`, unchanged (`@effect/tsgo` 0.67.1, `tsconfig.effect.json` unchanged) |
| Vitest | 5.0.5 → 5.1.1 | none found (no `userEvent` with fake timers on Loom lines) |
| Effect | 4.1.5 → 4.1.6 | type-level changes (`catchTag` data-first, `Match.*` handlers, `annotations.toCode` to `Codegen`) reach no Loom file; three Loom `Stream.merge` sites (`RerouteSweep.ts`, `LoomGoalBroadcast.ts` ×2) see the runtime change "start both input sides immediately". Upstream now patches `effect` itself (`patches/effect@4.1.6.patch`, the MCP Events extension, additive; `addTool` unchanged): S4 drives one workstream tool call from pi |
| knip | 6.34.0, unchanged | `knip.jsonc` drops `@napi-rs/keyring` (removed upstream) and keeps Loom's pi entry |
| pnpm on the cockpit | vite-plus 1.8 uses the pnpm first on `PATH` | the cockpit unit puts `~/.n/bin` (pinned pnpm 12.14.0) ahead of `/usr/bin`; keep that order |

**What S1's first `vp check` shows:** format failures until `vp fmt` runs;
any lint error after that comes from Loom lines re-applied onto upstream's
code, not from the bump. The lint and format numbers above were taken by
running oxlint 1.94.0 and oxfmt 0.79.0 from scratch over `HEAD` exactly as
`vp` invokes them; the same harness with the old binaries reproduces `vp`'s
own result (0 errors, 17 warnings, 0 files to format).

**Rule E** (mechanical refactors reaching Loom hunks): only the formatter.
Upstream's in-file renames that do reach Loom lines are listed per zone and
in Appendix D (`readLocalStatusRefSnapshot`, `resolveTimelineMinimapHitStripWidth`,
`THREAD_LIST_V2_MONO_FONT`, `useWorkspaceTabs`, `pruneSnapshot`).

### 5.3 Node

`engines.node` is 26.13.1 at the base, at `HEAD` and at the target; the host
runs v26.13.1 since 23 Nov (DL-2414). Nothing to do.

### 5.4 Dependencies

No Loom dependency is dropped silently (pull 16 lost two; this pull none: all
154 Loom-added lines in the seven `package.json` files and
`pnpm-workspace.yaml` are in the trial, and every Loom `catalog:` reference
keeps its entry). B.1 gives each manifest hunk. New upstream dependencies
arrive with the lockfile (`@noble/ciphers` for password-protected previews,
EPUB preview inputs, Expo and Clerk patch bumps).

### 5.5 Migrations 109 to 120 on the cockpit's database

`Migrations.ts` is byte-identical to upstream's in the trial (`git show
46f558a487:apps/server/src/persistence/Migrations.ts | cmp - <trial>` prints
nothing). It gains twelve entries and a progress readout on boot (#37209:
"(n of 12)"). No existing migration is edited in place. Ledgers on the cockpit
on 30 Nov: `effect_sql_migrations` 108, `loom_sql_migrations` 1072; Loom's
head on `HEAD` is still 1072, so no Loom PR since pull 16 added one.

**DL-1251's check is clean.** No new migration drops, renames or rebuilds a
table, column, index or trigger a fork migration (1001 to 1072) created or
Loom runtime reads. The one `DROP INDEX` (114) drops an index upstream
created in 110 on a new table. No table name collides (the cockpit has no
`workflow_*`, `issue_tracker_accounts`, `layout_command_approvals` or
`cluster_*` table). Loom's `loom_ts_threads_au` trigger fires on `UPDATE OF
title, deleted_at` only, so 116's column add does not touch the search index.

| # | PR | What it does | Cockpit rows | First-boot cost |
| --- | --- | --- | ---: | --- |
| 109 `IssueTrackerAccounts` | #39179 | new table; column on `issue_tracker_bindings` | 0 bindings | instant |
| 110 `Workflows` | #38882 | eleven `workflow_*` tables, five indexes | new | instant |
| 111 `SupersededRunAttemptIndex` | #41620 | partial index on run attempts | 12,740 (0 superseded) | one scan, under a second |
| 112 `LayoutCommandApprovals` | #42386 | new table | new | instant |
| 113 to 115, 117 to 119 | #42353, #42341, #42008, #42515, #42518, #42517 | workflow indexes, columns, pools, run subjects | empty | instant |
| 116 `ForkHistoryMembership` | #30044 | nullable column on `orchestration_v2_projection_threads` | 8,138 | instant (no rewrite) |
| 120 `PeerLinkReachabilityErrors` | #45137 | `UPDATE` clearing stale errors | 0 links | instant |

**First boot: under a second of migrations, so an ordinary switch.** For
comparison, pull 16's switch (28 migrations) took 38 s of "reconnecting" and
the ordinary deploy of 25 Nov 29 s, against the 240 s start budget. **S3 does
not copy the cockpit database this pull:** it boots the merged build on a
`migrate-dev-db` slice of real data and on a fresh home, and boots the
running release's build on the migrated slice to prove `back` (§9). The
database file is 5.47 GB plus WAL on `/mnt/fast`; it grows by kilobytes.

**A new background job a minute after boot:** the deleted-thread purge
(§6.20, `deploy.md` item 7).

**No Loom fork migration has to be written.** The only Loom migration in
sight is the approved consult-card fix (issue #602 item 1), post-pull work.

**Follow-up:** `threadTreeSlice.loom.ts` `PER_INSTANCE_TABLES` should list
upstream's `workflow_*` and `cluster_*` tables before anyone defines a workflow
on the cockpit, so a seeded dev home does not copy live schedules and runs.
