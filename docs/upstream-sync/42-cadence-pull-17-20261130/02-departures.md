## 2. Departures from pull 16's shape

Pull 16 was a fortnight of upstream and the largest merge so far; it needed a
lead, six lanes, two Gate 1 reviewers, gates on both integration tracks, four
Gate 2 reviewers, a fixes review, a separate final run and a ship-readiness
recap. Pull 17 is a week, between pulls 15 and 16 in size. This section
answers the two shape questions with the evidence from pull 16's own reports.

### 2.1 How S1 is cut: a lead and two lanes on one uncommitted merge

**The size.** 108 conflicted paths and 228 hunks, of which 13 are the
lockfile. About 101 hunks need a read of both sides (each zone file counts
its own); the rest are one-line unions or a side taken whole. 1,132 `loom:`
lines in conflicted files. On top of the hunks, about 25 edits sit outside
any marker (§7.3: renames that reach Loom lines, files that no longer
compile, re-homed docs). The doctrine is nine zone files, about 195 KB.

| Pull | Paths | Hunks (non-lockfile) | Both-sides reads | `loom:` lines | S1 shape | What Gate 1 found |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| 13 | 173 | 418 | about 281 | 1,091 | one coder | one dropped Loom line |
| 15 | 74 | 121 | n/a | 701 | one coder | clean |
| 16 | 193 | 457 | about 416 | 1,530 | lead and six lanes | server clean; client four one-line compile slips (DL-2210) |
| **17** | **108** | **215** | **about 101** | **1,132** | **lead and two lanes** | |

**The options.**

| Shape | For | Against |
| --- | --- | --- |
| One coder, whole tree (pull 15) | Nothing concurrent; proven at pull 15's size | About 1.8 times pull 15's hunks and 1.6 times its `loom:` lines, with nine zone files to hold; the session works from compacted rules by the second half, which is where pull 13's dropped line came from |
| **A lead and two lanes in parallel (chosen)** | Each lane is under one pull-15 S1 with fresh context for its four or three zone files; the split follows the server/client line the zone files and Gate 1 already use; wall-clock is the longer lane | Three writers in one worktree for a few hours; pull 16 ran seven with §7.2's rules and lost nothing |
| A lead and six lanes (pull 16) | Shortest wall-clock | Six cold starts to resolve 101 real hunks; several lanes would be smaller than their own start-up cost |
| Sequenced sessions on one uncommitted merge | Nothing concurrent | Wall-clock of one coder; the uncommitted tree sits for a day |

**The sessions** (units are pull 15's whole S1 = 121 non-lockfile hunks and
701 `loom:` lines, by the larger ratio):

| Session | Zones | Paths | Hunks | Both sides | `loom:` lines | Size |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| S1 lead, opening | B.1 config, manifests, lockfile, toolchain | 10 | 26 (13 lockfile) | 3 | 37 | 0.1, plus the merge and `vp i` |
| S1 server lane | B.3 server core, B.4 providers and usage, B.5 VCS and dev | 42 | 86 | 34 | 485 | 0.7 |
| S1 client lane | B.6 web chat, B.7 web panels, B.8 web sidebar, B.9 contracts, client and mobile | 41 | 93 | 52 | 579 | 0.8 |
| S1 lead, closing | B.2 docs and `AGENTS.md`, then the close | 15 | 23 | 12 | 31 | 0.2, plus the close |
| **total** | | **108** | **228** | **101** | **1,132** | **about 1.8 in sequence; about 0.8 wall-clock after the lead opens** |

The client lane is the heavier: `SidebarThreadRow.tsx` alone is 13 hunks
plus six edits outside them (B.8 estimates two to three hours for that
zone). If the orchestrator would rather not run concurrent writers, the same
four briefs run in sequence (§7.2). A lane is not split further: B.8 and B.9
share the row-layout contract, and B.3 to B.5 share the server's unmarked
edits.

### 2.2 Which later sessions earn their cost at this size

Pull 16's reports say which sessions found real defects. Kept, merged or cut
accordingly:

| Pull 16 session | What it found | This pull | Why |
| --- | --- | --- | --- |
| Gate 1, two reviewers (server; client) | Server: clean, plus a list of three tests S2a would otherwise misread as regressions. Client: four one-line compile slips, all of which S2's typecheck would also have shown | **One reviewer** | 64 flagged rows against about 140; the scripted `loom`-line sweep does the dropped-line check that matters, and the reviewer reads §7.5's list. Kept at all because a lost Loom line is invisible to typecheck |
| S2a (server) and S2b (web, plus mobile with client-runtime), each with its own gate | Both gates clean, no findings | **S2a and S2b kept, in parallel; their separate gates cut** | The tracks are real work (typecheck, the S2 lists in each zone file, the settlement guard, `families.ts`, the screenshot pass). Their gates found nothing; Gate 2 and S4 read the same tree after them |
| Gate 2, four reviewers of the silently merged files | Three real defects in 172 files (a file-index drop that made chips late, an `.mdx` save that hid later changes, a phone `.mdx` path), nothing else caught them | **Kept, four reviewers** | It is the one gate that found what nothing else did. 229 files this pull (a third more); Appendix C splits them into four groups of about 57. It now runs **in parallel with S2**, read-only: it reviews silently merged code, which S2 touches only where a typecheck fix or a zone file's S2 list sends it (for example `VcsStatusBroadcaster.test.ts`), so Gate 2's fixes coder starts from S2's commits and skips a DEFECT S2 already fixed |
| A separate review of Gate 2's fixes | Clean | **Cut** | The fix coder runs the tests beside each fix; S4 re-runs the behaviour live |
| S3 integrate, with a full cockpit database copy and per-migration timings | Green; boot times; a launcher cross-version run | **Kept, smaller** | All twelve migrations are trivial (§5.5), so no 5.5 GB copy: S3 boots on a `migrate-dev-db` slice and a fresh home, and boots the running release on the migrated slice to prove an old build started by hand tolerates the new schema (`back` itself restores the pre-switch copy). It runs **after** Gate 2's fixes and any catch-up merge, so it is also the final run |
| A separate final full run after the catch-up merge | Green; explained host-load failures | **Merged into S3** | S3 runs last before S4, on the tree that ships |
| S4 agent-run smoke | Two real defects: an annotation on a child's report landed in the parent's composer (DL-2413, DL-2400); a steer sent before a restart was delivered twice (DL-2401, DL-2402) | **Kept** | It found what nothing else could. Its fixes get a reviewer only if they touch an upstream file |
| Ship-readiness recap for Carl | No new findings; a summary of the records | **Cut** | S4's record and the orchestrator's hand-back carry it; a rulings batch (below) is the one document Carl gets |
| Rulings batch for Carl (`recaps/pull16-rulings/`) | Carl answered eight of fifteen only after the deploy | **Kept, short** | Nine rows, "all as recommended" is a complete answer; the orchestrator sends it as soon as the runbook passes its gate, since no row blocks S1 |
| Follow-ups seeding session | A table of 46 rows | **Cut** | Each session appends its own rows to `follow-ups.md` (§9); the post-deploy session gives every row an outcome |
| Post-deploy session | Checks read back from the live install; issues filed | **Kept** | It is where wrong deploy instructions were caught (issue #607 items 5 to 7) |

### 2.3 The other departures

- **§8.1 has nine rows, none blocking S1.** Four change what Carl sees or
  keeps (children's settlement, the changed-files card, Delete becoming
  permanent, the one-time Usage question), two are acts on the host (an
  attended restart, the deploy order), three are low-stakes (the trademark sentence, the sidebar pills,
  workflows off).
- **The pi runtime is its own seam (§6.18)**, owned by B.4, because 18
  upstream commits change it and three pi files conflict.
- **Two silent behaviour changes are named for Gate 2:** children's
  settlement (§6.1, ruled in §8.1) and run completion before checkpoint
  capture (§6.15).
- **`AGENTS.md` resolves to `HEAD`'s text** (plus five link paths), not to
  Loom's side of each hunk plus upstream's merged lines: upstream rewrote the
  shared text around Loom's sections this week, and the merged lines include
  policy that contradicts Loom's completion gate (§6.9).
- **No database copy** (§5.5) and **no Node change** (§5.3).
