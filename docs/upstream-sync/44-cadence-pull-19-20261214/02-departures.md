## 2. Departures from pull 18's shape

Pull 18 was one week of upstream resolved by a lead and three lane coders
(server; web; phone with the shared packages), with two Gate 1 reviewers in
the end, S2a and S2b, two Gate 2 reviewers and its fixes folded into the last
S2 track. Pull 19 is one week again, the same size in source and a third the
size in tests. This section answers the two shape questions with the evidence
from pull 18's reports and its orchestrator.

### 2.1 How S1 is cut: a lead and three lanes on one uncommitted merge, cut by coupling

**The size.** 131 conflicted paths and 263 hunks, 33 of them the lockfile. Of
the 230 others, 43 sit in 34 test paths (six of them files upstream deleted
whole): Rule T calls, already ruled in the zone files, with four keeps for S1
and five re-homes left to S2a (§6.4). That leaves **187 hunks in 96 source and
config files with 1,137 `loom:` lines, against pull 18's 202 hunks in 96 files
with 1,054**. The hunks are smaller than last week's (57 with a side of 20
lines or more, against 139), but about 45 edits sit outside any marker (§7.3),
most of them Loom lines following code upstream moved to another file. The
doctrine is ten zone files, about 300 KB.

| Pull | Paths | Hunks (non-lockfile) | Of them in tests | `loom:` lines | S1 shape | What Gate 1 found |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| 15 | 74 | 121 | n/a | 701 | one coder | clean |
| 16 | 193 | 457 | n/a | 1,530 | lead and six lanes | server clean; client four one-line compile slips |
| 17 | 108 | 215 | few | 1,132 | lead and two lanes | nothing |
| 18 | 174 | 324 | 122 | 1,380 | lead and three lanes | nothing (two reviewers) |
| **19** | **131** | **230** | **43** | **1,268** | **lead and three lanes** | |

**The options.**

| Shape | For | Against |
| --- | --- | --- |
| A lead and two lanes, server and client (pull 17) | Fewest cold starts; the path count is nearer pull 17's than pull 18's | The client lane would be B.6 to B.10: 118 hunks and 730 `loom:` lines, 1.04 of pull 15's S1 before its unmarked edits, and the web zones carry most of those. The server lane would hold all three server zones, which the researcher who read every B.3 hunk judged too much beside both B.4 and B.5 |
| A lead and three lanes cut as pull 18's (server; web; phone and packages) | Proven last week | Lopsided this week: server 0.8, web 0.85, phone and packages 0.23. The third lane would be smaller than its own start-up, and the server lane would again hold the costliest files beside 27 unrelated platform hunks |
| **A lead and three lanes cut by coupling (chosen)** | **Core** (B.3 with B.4): the orchestration core and the pi adapter, where a wrong resolution costs most and where this week's contracts cross (the idle release, the sender note, the test harness). **Web** (B.6 to B.8). **Platform** (B.5 with B.9 and B.10): persistence, VCS, keybindings, the shared packages and the phone, loosely coupled to the core and holding both halves of the keybindings and links work. Sizes 0.6, 0.85, 0.45: every lane under one pull-15 S1, the heaviest judgement in the lane with the most room | Four writers in one worktree for a few hours; pulls 16 and 18 ran that with §7.2's rules and lost nothing. The platform lane spans server and client files; its zones are disjoint by file and its contracts are §7.3 rows |
| Sequenced sessions on one uncommitted merge | Nothing concurrent | Wall-clock of about two coders; the uncommitted tree sits for most of a day |

**The sessions** (units are pull 15's whole S1 = 121 non-lockfile hunks and
701 `loom:` lines, by the larger ratio; a test `o` hunk counts half):

| Session | Zones | Paths | Hunks (no lockfile) | Of them in tests | `loom:` lines | Gate 1 "reads" rows | Size |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| S1 lead, opening | B.1 manifests, lockfile, scripts | 7 | 6 | 1 | 7 | 2 | 0.05, plus the merge, two edits before the first install, and `vp i` |
| S1 core lane | B.3 server core and wire, B.4 providers and pi | 39 | 74 | 22 | 411 | 41 | 0.6, plus about 10 unmarked edits and four test keeps |
| S1 web lane | B.6 web chat, B.7 web panels, B.8 web sidebar and settings | 42 | 90 | 6 | 598 | 36 | 0.85, plus about 20 unmarked edits |
| S1 platform lane | B.5 server platform, B.9 contracts, shared, client-runtime, B.10 mobile and desktop | 38 | 55 | 14 | 240 | 22 | 0.45, plus about 10 unmarked edits |
| S1 lead, closing | B.2 docs, `AGENTS.md`, `README.md`, then the gate-command edits and the close | 5 | 5 | 0 | 12 | 3 | 0.05, plus the close |
| **total** | | **131** | **230** | **43** | **1,268** | **104** | **about 2.0 in sequence; about 0.9 wall-clock after the lead opens** |

The web lane is the heaviest; it starts with B.8 (the row and archive
rewrites, and the copy hook the other two zones lean on) while it is fresh;
§7.2 names its split point if it runs long. If the orchestrator would rather
not run concurrent writers, the same five briefs run in sequence (§7.2).

### 2.2 Which later sessions earn their cost at this size

Pull 18's reports and its orchestrator's review say which sessions found real
defects. Kept, merged or cut accordingly (DL-3505):

| Pull 18 session | What it found | This pull | Why |
| --- | --- | --- | --- |
| Gate 1, split in two at 114 "reads" rows | Nothing in either half, as pull 17's single reviewer found nothing | **One reviewer, with the `merge-tree` re-run (§13) and the scripted `loom`-line sweep** | About 104 rows, at the orchestrator's line for one reviewer. The scripted checks do what a second reader would; if the orchestrator wants a split anyway, core and platform (B.1 to B.5, B.9, B.10: 68 rows) against web (B.6 to B.8: 36 rows) is the line |
| S2a (server) and S2b (client), no gates | Both found real defects | **Both kept, no gates** | This pull they also carry the lint conformance of §6.1 (about 100 files), the story-harness re-homes of §6.4 (S2a) and the first run of upstream's stories against Loom's orchestrator |
| Gate 2, two read-only reviewers | One real defect (`/handoff` and `/retro` from V1-imported threads), read first because its type error was named in the reviewer's rows | **Two reviewers (2s, 2c), in parallel with S2, read-only; each writes its own file with a `Status:` line; the merge's known breaks and expected type errors are named in Appendix C up front** | 233 files; 128 for 2s, 105 for 2c |
| Gate 2's fixes, folded into whichever S2 track finished last | Worked, but a server defect could land on the client track | **Routed by half: 2s's defects to S2a, 2c's to S2b** | The track that owns the file fixes it and runs the tests beside it |
| Catch-up merge before S3, a session | Mechanical | **S3's first step**, not a session | One fewer cold start; S3's full run then proves the caught-up tree |
| S3 integrate (final full run), server suite 52.7 min | Green; boot checks | **Kept** | The boot that matters this time proves Loom's ledger still runs when upstream's is current (DL-3513, §6.9) |
| S4 agent-run smoke and fixes | One fix | **Kept** | This pull's silent losses are mostly visible only live (§9's journeys) |
| No eval run | n/a | **New: the whole hand-back eval runs once on the merged branch, after S3 and in parallel with S4** (`../README.md`, "Before the shipper") | Pull 18 left no `eval-summary.md`; this pull records the baseline (§6.8, DL-3532) |
| Final catch-up and `git ls-remote` check | `main` moved | **Kept**, immediately before the shipper | 32 Loom PRs are open; §6.73's table says which touch the merge surface |
| Rulings batch for Carl | Answered within the day | **Kept, short** | Seven rows (§8.1), none blocking S1; "all as recommended" is a complete answer |
| Post-deploy session | Read back the deploy; filed issues | **Kept** | `../README.md`, "After the merge" |

### 2.3 The other departures

- **"Types are clean" is `vp run check`, not `vp run typecheck` (DL-3507).**
  Upstream removed the root `typecheck` script and every per-package one;
  plain `vp check` and `vp lint` now stop on an unknown plugin. Every
  definition of done here names `vp run check` (the tree) or `vp run check
  <paths>` (part of it), and the S1 lead's closing re-points Loom's own gates
  (`pnpm ship`, `AGENTS.md`, the shipper role, two skills, the operations
  docs) in the merge commit, or this pull could not ship itself (§6.1).
- **Two edits come before the first install.** `pnpm-workspace.yaml` merged
  silently with a duplicated key that stops `vp i`, and two
  `onnxruntime-node` builds would otherwise share one process (DL-3510,
  DL-3511; B.1). The lead makes both before `vp i`.
- **One fix outside any conflict would stop Loom's future migrations from
  running** (`Sqlite.ts`, DL-3513). It is S1's, a Gate 1 read and an S3 boot
  check.
- **Rule T has two speeds (DL-3512).** A kept Loom test that compiles as a
  unit is S1's; one that needs upstream's rebuilt harness or a story is
  S2a's, because S1 runs no check. None is dropped.
- **Node moves on the host** (26.13.1 to 26.14.0), a §8.1 row. Only S3 needs
  the new one; until Carl rules, S3 runs its commands under it with §5.3's
  recipe and every other session uses the host's active Node (DL-3531).
- **Disk is the first risk** (§12): `/` had 64 to 68 GB free at S0, against
  148 GB at pull 18's.
- **S4's live turns may be free.** `Replay (dev)` has been usable on a Loom
  dev server since Loom #703 (the orchestrator's premise that it is not was
  true before that PR); S4 confirms one Replay turn before relying on it and
  falls back to Haiku turns, about 25 last pull (§6.30, DL-3535).
- **The S1 lead does not fetch `upstream`** (§1, DL-3503).
- **No database copy** (§5.5), as in pulls 17 and 18.
