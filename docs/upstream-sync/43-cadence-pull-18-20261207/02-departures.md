## 2. Departures from pull 17's shape

Pull 17 was one week of upstream resolved by a lead and two lane coders, with
one Gate 1 reviewer, S2a and S2b, four Gate 2 reviewers and a separate fixes
session. Pull 18 is one week again, but upstream's week was larger where Loom
lives. This section answers the two shape questions with the evidence from
pull 17's reports and its orchestrator.

### 2.1 How S1 is cut: a lead and three lanes on one uncommitted merge

**The size.** 174 conflicted paths and 365 hunks, 41 of them the lockfile.
Of the 324 others, 122 sit in 77 test files and 89 of those are `o` hunks
where upstream deleted the test block a Loom line sat in (§6.1): each is a
Rule T call (keep and re-home, or drop), quick once the zone file has ruled it.
That leaves 202 hunks in 96 source files, about twice pull 17's real work, and
1,380 `loom:` lines (1,054 in source files). On top of the hunks, about 45
edits sit outside any marker (§7.3: GT v12 rewrites, the 1065 trigger fix,
three re-homed Loom rules, two `export`s, import moves), against pull 17's 25.
The doctrine is ten zone files, about 320 KB.

| Pull | Paths | Hunks (non-lockfile) | Of them test `o` hunks | `loom:` lines | S1 shape | What Gate 1 found |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| 15 | 74 | 121 | n/a | 701 | one coder | clean |
| 16 | 193 | 457 | n/a | 1,530 | lead and six lanes | server clean; client four one-line compile slips |
| 17 | 108 | 215 | few | 1,132 | lead and two lanes | nothing |
| **18** | **174** | **324** | **89** | **1,380** | **lead and three lanes** | |

**The options.**

| Shape | For | Against |
| --- | --- | --- |
| A lead and two lanes (pull 17) | Proven last week; fewest cold starts | The client lane would be B.6 to B.10: 196 hunks, 872 `loom:` lines and both clients' re-homed list logic (§6.6), about 1.45 of pull 15's S1, more than one coder has held without working from compacted rules |
| **A lead and three lanes (chosen)** | Server; web; phone with contracts, shared and client-runtime. Each lane is under one pull-15 S1, and the phone lane holds the packages its re-applications lean on (the search scope, the shell flag, the status wrappers all meet in `packages/client-runtime`) | Four writers in one worktree for a few hours; pull 16 ran seven with §7.2's rules and lost nothing |
| A lead and four or more lanes | Shorter wall-clock | B.6, B.7 and B.8 share `Sidebar.tsx`'s search wiring and the GT v12 sweep; split further, lanes would be smaller than their own start-up cost |
| Sequenced sessions on one uncommitted merge | Nothing concurrent | Wall-clock of about 2.3 coders; the uncommitted tree sits for a day |

**The sessions** (units are pull 15's whole S1 = 121 non-lockfile hunks and
701 `loom:` lines, by the larger ratio; a test `o` hunk counts half):

| Session | Zones | Paths | Hunks | Of them tests | `loom:` lines | Gate 1 "reads" rows | Size |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| S1 lead, opening | B.1 manifests, lockfile, Vite config | 7 | 49 (41 lockfile) | 0 | 10 | 2 | 0.1, plus the merge and `vp i` |
| S1 server lane | B.3 server core and wire, B.4 providers and usage, B.5 VCS, projects, dev | 56 | 114 | 69 | 489 | 43 | 0.7, plus about 12 unmarked edits |
| S1 web lane | B.6 web chat, B.7 web panels, B.8 web sidebar and settings | 63 | 124 | 37 | 597 | 40 | 0.9, plus about 20 unmarked edits (GT v12, sidebar edits A to D, preview tabs) |
| S1 phone and packages lane | B.9 contracts, shared, client-runtime, B.10 mobile and desktop | 45 | 72 | 16 | 275 | 26 | 0.55, plus the phone search split and status wrappers |
| S1 lead, closing | B.2 docs, `AGENTS.md`, `README.md`, then the close | 3 | 6 | 0 | 9 | 3 | 0.1, plus the close |
| **total** | | **174** | **365** | **122** | **1,380** | **114** | **about 2.3 in sequence; about 0.9 wall-clock after the lead opens** |

The web lane is the heaviest; it starts with B.8 (the re-homed sidebar rules)
while it is fresh; §7.2 names its split point (B.8 and B.7; B.6) if it runs
long. If the orchestrator would rather not run concurrent
writers, the same five briefs run in sequence (§7.2). The phone and packages
lane is not merged into the web lane: `packages/client-runtime` is where
three of this pull's silent losses meet (§6.4 to §6.6), and a lane that holds
both clients' list code plus the packages would be the two-lane option's
1.45.

### 2.2 Which later sessions earn their cost at this size

Pull 17's reports and its orchestrator's review say which sessions found real
defects. Kept, merged or cut accordingly:

| Pull 17 session | What it found | This pull | Why |
| --- | --- | --- | --- |
| Gate 1, one reviewer | Nothing; its `git merge-tree` re-run, proving nothing outside the conflict list was hand-edited, was cheap and worth keeping | **One reviewer, with the `merge-tree` check (§13) and the scripted `loom`-line sweep** | A lost Loom line is invisible to typecheck, and this pull has more compile-clean losses than any recent one (§6.4 to §6.6). 114 "reads" rows against 64; if the orchestrator wants a split, server (B.1 to B.5, 48 rows) and client (B.6 to B.10, 66 rows) is the line |
| S2a (server) and S2b (client), no gates | Both found real defects | **Both kept, no gates** | Typecheck after the merge, the S2 lists in each zone file, kept-test re-points, the foreign-home guards, `PER_INSTANCE_TABLES`, the GT v12 leftovers, the `/preview` pass. S2b may split into web and phone if S1's hand-backs leave much |
| Gate 2, four reviewers of silently merged files | Two found nothing; the other two found the same defect | **Two reviewers (server; client), in parallel with S2, read-only** | 223 files; Appendix C splits them 111 / 112 with read-first lists |
| Gate 2's separate fixes session | Mostly bookkeeping: S2 had already fixed five of its six defects | **Folded into whichever S2 track finishes last** | That track reads `clean-overlap-review.md`, skips a DEFECT already fixed (DL row), fixes the rest with tests beside them; no separate review |
| Catch-up merges of `origin/main` | `main` moved twice, the second time after Carl said "ship it" | **Two standing rows: one before S3, one final catch-up plus `git ls-remote origin refs/heads/main` immediately before the shipper** (DL-3003) | Not a contingency any more |
| S3 integrate (final full run), server suite 92 min | Green; boot times | **Kept, after Gate 2's fixes and the first catch-up**; a fresh empty home is its key boot this time (§6.2) | Server suite estimated at 65 to 80 minutes (§6.1); no full database copy needed (§5.5) |
| S4 agent-run smoke and fixes | Two real defects (DL-2700, DL-2701) | **Kept** | Re-runs pull 17's file journeys (§6.16) and adds this pull's silent-loss checks (§9) |
| Rulings batch for Carl | Answered within the day | **Kept, short** | Five rows (§8.1); "all as recommended" is a complete answer |
| Post-deploy session | Read back the deploy; filed issues | **Kept**, now on `main` in [`../README.md`](../README.md)'s "After the merge", corrected from pull 17's run (DL-3007) | |

### 2.3 The other departures

- **The document linter is checked at S1's close (DL-3004):** `node
  apps/web/scripts/lint-plan.mjs recaps/pull17-rulings/recap.mdx` straight
  after the merge commit; pull 17 found it broken only when a document needed
  linting.
- **S0's own follow-ups are rows in `follow-ups.md`**, and §8.3 only cites
  them (pull 17's post-deploy session found three items counted twice across
  the two lists).
- **Two fixes outside any conflict carry a fresh-install or deploy failure**
  and are S1's, not S2's: the 1065 trigger lines (§6.2) and `decodeServiceState`
  (§6.24). Both are Gate 1 reads and S3 boot checks.
- **No database copy** (§5.5) and **no Node change** (§5.3), as in pull 17.
