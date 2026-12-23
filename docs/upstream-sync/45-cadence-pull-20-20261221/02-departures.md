## 2. Departures from pull 19's shape

Pull 19 was one week of upstream resolved by a lead and three lane coders cut
by coupling (the orchestration core with pi; web; the server platform with the
shared packages and the phone), one Gate 1 reviewer, S2a and S2b, two Gate 2
reviewers, a review of the integration tracks' production edits added
mid-pull, S3, the hand-back eval, S4 in two passes, and a post-deploy session.
Pull 20 is one week again: 60% more commits, a conflict surface about the same
size in source files and twice the size in tests, and far more code that
moved to another file. This section answers the two shape questions with the
evidence, then lists the other departures.

### 2.1 How S1 is cut: a lead and four lanes on one uncommitted merge

**The size.** 139 conflicted paths and 325 hunks, 42 of them the lockfile. Of
the 283 others, 82 sit in 48 test paths (tests, stories, test kits and
benchmarks; 7 of them files upstream deleted or moved whole, 1 a Loom story at
a path upstream's move also claims): Rule T calls, already ruled in the zone
files, most of them "take upstream's" under Carl's DL-3817. That leaves **201
hunks in 91 source and config files with 1,127 `loom:` lines, against pull
19's 187 hunks in 96 files with 1,137**. So the source work in the markers is
pull 19's size. What is larger is the work **outside** the markers: upstream
moved whole files and functions this week (§6, Appendix D), and 118
edits outside any marker follow Loom lines to their new homes or clear a
break the silent merge left (§7.3), against about 45 last pull. Three of them are whole-file moves where taking upstream's side of the
conflict compiles and silently drops everything Loom had there: pi's MCP
extension (757 Loom-side lines, now in a new file that merged with none of
them), the client shell state (19 `loom` lines, now in `environmentShells.ts`)
and the phone's status wrappers.

| Pull | Paths | Hunks (non-lockfile) | Of them in tests | `loom:` lines | S1 shape | What Gate 1 found |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| 15 | 74 | 121 | n/a | 701 | one coder | clean |
| 16 | 193 | 457 | n/a | 1,530 | lead and six lanes | server clean; client four one-line compile slips |
| 17 | 108 | 215 | few | 1,132 | lead and two lanes | nothing |
| 18 | 174 | 324 | 122 | 1,380 | lead and three lanes | nothing (two reviewers) |
| 19 | 131 | 230 | 43 | 1,268 | lead and three lanes | nothing |
| **20** | **139** | **283** | **82** | **1,381** | **lead and four lanes** | |

**The options.**

| Shape | For | Against |
| --- | --- | --- |
| A lead and three lanes cut as pull 19's (core with pi; web; platform with packages and phone) | Proven last week: each lane finished in 8 to 14 minutes and none ran short of context | The core lane would be 47 paths, 112 hunks and 540 `loom:` lines, 0.89 of pull 15's whole S1 against 0.6 last week, **before** its unmarked work: the port of Loom's nine edits into pi's moved extension, `ws.ts`'s re-split into per-group layers, about 20 other edits outside markers. The researcher who read every B.3 hunk judged it too much for one coder beside `Orchestrator.ts` (9,400 lines) and `ProjectionStore.ts` (14,000) |
| **A lead and four lanes: the core lane split in two (chosen)** | **Core** is B.3's 18 source files: the orchestration core and the wire, where a wrong resolution costs most, with nothing else in the coder's context. **Pi** is B.4 with B.3's 15 test paths: the pi adapter, the moved extension, lazy provider loading and usage, plus the server tests, which are mostly "take upstream's". The two share no conflicted file; their contracts are two §7.3 rows (`checkWhenIdle`'s fifth argument; the sender note). **Web** (B.6 to B.8) and **platform** (B.5, B.9, B.10) are as pull 19 cut them. Sizes 0.40, 0.54, 0.68, 0.64: every lane under one pull-15 S1 | Five writers in one worktree for under an hour; pull 16 ran seven and pulls 18 and 19 four with §7.2's rules and lost nothing. One more cold start |
| A lead and five lanes (the phone split from the platform lane) | The phone has 35 hunks of its own | The platform lane is 0.64 with it; the phone's contracts (status names, relative time, the shell state) are with the packages in the same lane, and splitting would turn them into cross-lane rows |
| Sequenced sessions on one uncommitted merge | Nothing concurrent | Wall-clock of about two and a half coders; the uncommitted tree sits for hours |

**The sessions** (units are pull 15's whole S1 = 121 non-lockfile hunks and
701 `loom:` lines, by the larger ratio; a test `o` hunk counts half):

| Session | Zones | Paths | Hunks (no lockfile) | Of them in tests | `loom:` lines | Size |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| S1 lead, opening | B.1 manifests, lockfile, config | 9 | 11 | 0 | 52 | 0.09, plus the merge, two edits before the first install, and `vp i` |
| S1 core lane | B.3's source: orchestration, the wire, the CLI entry | 18 | 43 | 0 | 279 | 0.40, plus 13 unmarked edits |
| S1 pi lane | B.4 providers, pi and usage; B.3's tests | 29 | 69 | 51 | 261 | 0.54, plus the extension port (DL-4012), the "V2" rename in Loom production files: 20 unmarked edits in all |
| S1 web lane | B.6 web chat, B.7 web panels, B.8 web sidebar and routes | 37 | 76 | 6 | 477 | 0.68, plus 42 unmarked edits |
| S1 platform lane | B.5 server platform, B.9 contracts, shared, client-runtime, B.10 mobile | 42 | 79 | 25 | 291 | 0.64, plus 30 unmarked edits |
| S1 lead, closing | B.2 docs, `AGENTS.md`, `evals/README.md`, then the close | 4 | 5 | 0 | 21 | 0.04, plus the close |
| **total** | | **139** | **283** | **82** | **1,381** | **about 2.4 in sequence; about 0.7 wall-clock after the lead opens** |

The web lane is the heaviest; it starts with B.8 (the sidebar status and
search rewrites, and the `useThreadShells` replacement the other two zones
lean on) while it is fresh; §7.2 names its split point if it runs long. The
platform lane starts with B.9 (the contracts the others lean on). If the
orchestrator would rather not run concurrent writers, the same six briefs run
in sequence (§7.2).

### 2.2 Which later sessions earn their cost at this size

Pull 19's reports and its orchestrator's review say which sessions found real
defects. Kept, merged or cut accordingly (DL-4005):

| Pull 19 session | What it found | This pull | Why |
| --- | --- | --- | --- |
| Gate 1, one reviewer at 104 "reads" rows | Nothing, as in pulls 17 and 18 | **One reviewer, starting with the `merge-tree` re-run (§13) and the scripted checks of §7.5** | 139 "reads" rows against 104 (§3, §7.5), because more resolutions compile while dropping a Loom behaviour. Each of those has a one-line scripted proof in its zone file (a `loom` count in the new home, a grep that must print a number); §7.5 collects them so the reviewer runs them first and reads second. If the orchestrator wants a split anyway, server (B.1 to B.5, B.9) against clients (B.6 to B.8, B.10) is the even line |
| S2a (server) and S2b (client), no gates | Both found real defects; S2a's move of Loom's session composer was pull 19's worst (below) | **Both kept, no gates** | S2a carries more than last pull: Loom's tests and test kits re-pointed at upstream's moved test tree (Appendix D), the mock ban's new reach, the story run. S2b carries about the same |
| Gate 2, two read-only reviewers | The server half found three compile-only defects the track already had; the client half none | **Two reviewers (2s, 2c), in parallel with S2, read-only; each writes its own file with a `Status:` line and notifies the S2 track that owns a defect directly** | 240 silently merged files, over the orchestrator's line of about 200: 119 for 2s, 121 for 2c. 729 `perf` commits this week make "merged cleanly, now dead" more likely than in any recent pull; Appendix C ranks the files where a `perf` commit rewrote a function a Loom line lives in |
| A review of the integration tracks' production edits, added mid-pull | The session composer unwired on the production root: every production pi thread with no role, skills or idle times, silently (DL-3745). The most valuable session of the pull | **A standing row, parallel with S3** | It reads what S2a and S2b changed outside tests and comments. Its row and S2a's both name `runtimeLayer.loom.test.ts` and the composer's place in `layerProduction`'s provide chain (§6), which is invisible from the code |
| Catch-up merge as S3's first step | `main` had moved | **Kept** | One open PR (#727) is large; §2.3 |
| S3 integrate (final full run), server suite 42.5 min, 75 min in all | Green; the boots | **Kept** | The boot that matters proves Loom's ledger runs when upstream's is current (DL-4040): this deploy does not prove it live, so S3's boot is the only proof |
| The hand-back eval, once on the merged branch | The baseline, 41 of 41 | **Kept; compares with pull 19's `eval-summary.md`** | The eval has 55 cases now (DL-4045) |
| S4 agent-run smoke, two passes (84 and 58 min) | One upstream behaviour for Carl; the second pass ran what the first left | **Two passes from the start**: pass 1 on S3's tree, pass 2 on the caught-up tree, starting with what pass 1 left and what neither of pull 19's passes ran | The second pass also covers what the catch-up merge brings |
| Final catch-up and `git ls-remote` check | `main` moved | **Kept**, immediately before the shipper | 18 Loom PRs are open; Appendix C's table says which touch the merge surface |
| Rulings batch for Carl | Answered within the day; he overruled five recommendations and questioned one carry | **Kept; its author records his answers in the decision log** | §8.1; none blocks S1 |
| Post-deploy session | Read back the deploy; filed issues | **Kept** | `../README.md`, "After the merge" |

### 2.3 PR #727, and the other departures

- **PR #727 lands before S1 opens or after the pull ships, never between
  (DL-4007).** Loom PR #727 ("cut Loom's own tests to upstream's keep bar",
  393 files: 125 deleted, 267 modified) is the test audit Carl's DL-3817 set
  off. It is open and mergeable and its "ship it" is his. A second trial
  merge with #727 landed first gives **125 conflicted paths / 311 markers /
  1,294 `loom:` lines** against 139 / 325 / 1,381: 14 paths vanish (13 tests
  and the Loom story), none appears, three test files change marker count.
  So S1 saves little either way. The saving is in S2a (Loom's own allowlist
  for the mock ban falls from 40 files to 23, and 8 files leave the re-point
  table) and in not colliding: 57 of #727's files are ones upstream also
  changed, 29 of them in this pull's conflict set. **Landing it between S1's
  open and the shipper is the one bad order**: the catch-up merge would
  conflict in up to 29 files S1 resolved and every Loom test S2a touched.
  The zone files are written against the current trial, with an "if #727
  has landed" clause on each affected row; where #727 drops a Loom test case,
  the row drops it too, so both orders end in the same tree. If Carl ships
  it before S1, the lead merges `origin/main` first, re-makes the trial
  worktree, and checks the conflict set against
  `.artifacts/pull20-measure/pr727/unmerged.txt`.
- **Two edits come before the first install, again.** `pnpm-workspace.yaml`
  merged silently with a duplicated `allowBuilds.protobufjs` key that stops
  `vp i` (last pull it was `onnxruntime-node`), and
  `packages/provider-pi/package.json` lists pi twice (DL-4008, DL-4009; B.1).
- **Two silently merged files stop the web build** (a name imported twice in
  each): `OpenInPicker.tsx` and `FilePreviewPanel.tsx` (DL-4053). The web
  lane deletes Loom's line in each.
- **No toolchain moves.** Node 26.14.0, pnpm 12.26.0, vite-plus, the type
  checker, knip and Effect are the same at the base, on `main` and at the
  target, and the host is already on that Node. No session needs an `n`
  prefix this pull (§5.1).
- **Rule T is sparing (DL-4047).** Carl, DL-3817: "I never *intentionally*
  wrote those test files - so we should consider whether those test files are
  actually valuable." A Loom test case in a conflict is kept only when it is
  the only test of a Loom behaviour that matters and it survives upstream's
  reorganisation cheaply; a drop of an only test is named in a DL row. Of the
  88 `loom:` lines in B.3's test paths, four are Loom test cases.
- **Convergence is merge work only where Carl sees no change.** DL-3816 is a
  lean, not a ruling: S1 converges on upstream where what he sees does not
  change or upstream's replacement is plainly equal and the Loom lines sit in
  a conflict anyway. A convergence that changes what he sees is a
  `follow-ups.md` row.
- **The deploy is one-way by hand (DL-4039).** The running release refuses a
  database that records upstream migration 173. Roll-back is through
  `loom-deploy`, which restores the pre-switch copy.
- **Disk is not the first risk** (§12): 223 GB free on `/`.
- **The S1 lead does not fetch `upstream`**, and compares `git ls-remote
  origin` with the local ref before merging (§1).
- **No database copy** (§5.5), as in pulls 17 to 19.
