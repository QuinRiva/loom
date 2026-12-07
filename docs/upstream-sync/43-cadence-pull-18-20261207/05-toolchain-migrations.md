## 5. Toolchain, Node and migrations

### 5.1 Translation

Upstream moved to General Translation v12 (#46460) and dropped its four GT
patches. Catalogues are upstream's, verbatim; Loom never runs `i18n:generate`
(DL-2416). The v12 call form, the 46 Loom lines it reaches, Rule I18N and the
`check:changed` step are §6.7.

### 5.2 Effect 4.1.6 → 4.2.0 (#47767); vite-plus and the rest unchanged

§6.10 has the detail. In one line each: three Loom-only fake process handles
need `exitStatus`; all three Effect patches are upstream's and dry-run clean
against the 4.2.0 tarballs; vite-plus 1.8.0, pnpm 12.14.0, `@effect/tsgo`
0.67.1 and knip 6.34.0 are unchanged; no new lint rule; `knip:check` now runs
`node scripts/knip-check.ts`; a new `report:wire` script. Typecheck after the
lockfile step (S2) is the only proof that type inference changes in 4.2.0 do
not reach Loom code; no Effect 4.2.0 changelog was found, and `.repos/effect`
is still 4.1.6 (a follow-up).

### 5.3 Node

Unchanged at 26.13.1 on both sides and on the host (`n` manages it under
`~/.n`). Nothing to install by hand.

### 5.4 Dependencies

- **Removed upstream:** `@t3tools/provider-grok` (`apps/server`,
  `packages/client-runtime`; #46363), `@t3tools/provider-testing` and
  `@effect/platform-node` from two provider packages Loom does not touch
  (#49319). The only Loom importer is the `GrokDriver` line on Loom's side of
  `builtInDrivers.ts` hunk 1, which B.4 drops.
- **New workspace members:** `apps/mobile-nitro` and its
  `apps/mobile-nitro/Modules/*` (a new `packages:` glob), `apps/docs` (Blume),
  `packages/audio-cpp` (read aloud's local engine, typecheck only). Nitro joins
  `vp i` (Nitro UI 0.3.0 and per-platform Hermes binaries), typecheck, test,
  lint and fmt; it has no `build`, so deploys do not build it (§6.8).
- **New server dependencies** (read aloud and MCP settings):
  `@breezystack/lamejs`, `katex`, `koffi`, `jsonc-parser`, `smol-toml`,
  `speech-rule-engine`, `tldts`, `@t3tools/audio-cpp`; web gains GT v12
  (`gt-react` 12, `gt` 3, `@generaltranslation/compiler`), `diff` 9.0.0 and
  `speech-rule-engine`. B.1 unions them with Loom's manifest lines.
- **Clerk** patch bumps and `@clerk/expo-native-components` 0.4.8 → 1.0.0
  (native, §6.9); Loom imports no Clerk package. `@cursor/sdk` 1.5.5
  supersedes pull 17's 1.5.2 on Loom's side of `apps/server/package.json`.
- **Loom's manifest lines:** all 190 Loom-added lines of `HEAD`'s manifests are
  in the trial (23 only inside markers, each named in B.1). Bundled pi stays at
  1.6.1 with its patch; `minimumReleaseAge: 0` stays.

### 5.5 Migrations 121 to 133 on the cockpit's database

`Migrations.ts` is byte-identical to upstream's in the trial (`cmp` prints
nothing). It gains thirteen entries; no existing migration is edited. Each
runs in its own transaction with an `Upgrading database (n of 13)` line.

Cockpit, 7 Dec 16:53: ledgers `effect_sql_migrations` **120**,
`loom_sql_migrations` **1073** (`1073_LoomUsageReadings` arrived with release
`0451572` on 3 Dec). `statev2.sqlite` is 5,875,789,824 bytes plus a 44 MB WAL,
on `/dev/sda` bind-mounted at `~/.t3/cockpit/userdata` (the same disk as
`/mnt/fast`). The figure "over 10 GB" in the root `AGENTS.md` and in this
pull's brief is stale (issue #597).

**DL-1251's check** (does a migration touch a table, index or trigger a fork
migration created or dropped, or that Loom runtime reads?): one finding, 130
against 1065 on fresh databases (§6.2). Otherwise clean. No new object or
column name collides with a Loom one. 132's index is upstream's own: Loom's
`orchestration_command_receipts` queries filter on `command_id` (the primary
key) or `aggregate_kind, aggregate_id` (`cli/loomMigrate.loom.ts` l.161, served
by `idx_orch_command_receipts_aggregate` per `EXPLAIN QUERY PLAN`), and Loom
reads `result_sequence` only to remap it on a tree import. Loom's
`loom_ts_threads_*` triggers on the threads table are untouched by 124's
index.

| # | PR | What it does | Cockpit rows / size | First-boot cost |
| --- | --- | --- | ---: | --- |
| 121 `AgentFeedbackErrorCode` | #46222 | `ADD COLUMN error_code`, index on `agent_feedback(subject, created_at)` | 0 | instant |
| 122 `WorkflowOpenedRunReceipts` | #46474 | new table | new | instant |
| 123 `WorkflowRunTagIndex` | #46905 | index on `workflow_runs` | 0 | instant |
| 124 `PullRequestThreadIndex` | #46901 | partial index on `orchestration_v2_projection_threads` (`json_type(payload,'$.pullRequests[0]')`) | 8,498 rows, 18.3 MB (212 match) | one scan, under a second |
| 125 `WorkflowRunReferenceLookup` | #47163 | two indexes on `workflow_run_references` | 0 | instant |
| 126 `ScheduledTaskPendingOutcome` | #47732 | two nullable columns on `scheduled_tasks` | 2 | instant |
| 127 `ScheduledRunPromptIndex` | #48256 | partial expression index on `orchestration_v2_projection_runs` | 14,219 rows, 20.2 MB (13 match) | one scan, under a second |
| 128 `RunRestartContinuationIndex` | #48925 | partial expression index on the same table | same (72 match) | one scan, under a second |
| 129 `PendingSettleScripts` | #48910 | new table `pending_settle_scripts(thread_id PK, settled_at)` | new | instant |
| 130 `CleanMessageSearchIndex` | #47191 | recreate the message-search triggers (now five) and rebuild the FTS index, only where `orchestration_v2_message_search` exists | table absent since 1065 | **no-op on the cockpit**; breaks a fresh database without the 1065 fix (§6.2) |
| 131 `WorkflowRunResultPreviews` | #49484 | new table | new | instant |
| 132 `DropCommandReceiptSequenceIndex` | #49433 | `DROP INDEX IF EXISTS idx_orch_command_receipts_sequence` | index 1.6 MB, 121,273 receipts | instant |
| 133 `StripStoredToolOutputImageBytes` | #49777 | rewrite `dynamic_tool` turn items and `turn-item.updated` events to drop image bytes no view serves; not reversible | 14,281 candidate items (93.0 MB, largest 741 KB) and 11 events; **0 with an image body** | **1.7 to 2.2 s** (read-only replay of its exact paging and loads, warm); 0 rows rewritten |

**133 in detail.** It pages `orchestration_v2_projection_turn_items` by rowid
(`type = 'dynamic_tool' AND instr(payload_json,'image') > 0`, 200 a page),
strips only `data`, `blob` or `base64` string values of 64 or more base64
characters inside image-like objects, and updates only rows that changed; then
the same over `orchestration_events`. Pi stores tool images as
`{"type":"image","mimeType":…,"attachmentId":…}` with no body, so a
`json_tree` count of such values across all candidates is 0. The replay
(`.artifacts/pull18-measure/scratch/migrations/time133.mjs`, no `UPDATE`) read
72 pages in 2,239 ms then 1,688 ms; the events pass took 94 ms. A cold read of
the 2.56 GB turn-items table took 82 s alongside a `dbstat` scan, but the
launcher's copy of the database just before the new server starts leaves it in
the page cache (62 GB RAM, 45 GB cache). One transaction, no writes, so no WAL
growth. While migrations run the new server answers 503 "Upgrading database (n
of 13)"; the old one has stopped.

**All thirteen take about 2 to 3 s.** Expect about 30 to 40 s of handover, as
in the three switches since 2 Dec (27, 27 and 36 s).

**Does S3 need a full copy?** No. Nothing here scales with the database except
133's read, now measured in place. S3 boots three times (§10 `ledger`): a
`migrate-dev-db` slice; **a fresh empty home**, which proves the 1065 fix and
is where this pull's migration risk sits; and the running release's build
(`974b059`) on the migrated slice, to prove old code started by hand still
starts.

**Does this pull need a fork migration?** No new one. One in-place edit of
1065 (§6.2); Loom's head stays 1073.
