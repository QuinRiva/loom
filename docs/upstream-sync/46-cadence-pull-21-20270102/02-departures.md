## 2. Departures from pull 20's shape

Pull 20 was a lead and four lane coders on one uncommitted merge, one Gate 1
reviewer, two integration tracks, two overlap reviewers, a review of the
tracks' production edits, a final full run, the hand-back eval, four passes of
live checks and a post-deploy session, all on a 62 GB machine where a check of
the whole tree took a minute and nobody counted them. Pull 21 runs on sloth,
which has 22 GB shared with the house and where that same check has been
killed for memory eight times in twelve. Carl's instruction: "on this machine
we're memory constrained so reduce how frequent VP check and that sort of
thing runs". So the shape changes in two ways: **how heavy commands run**
(§2.2), and **which standing steps survive** (§2.3). How S1 is cut comes
first, because the merge itself is larger than last week's.

### 2.1 How S1 is cut: a lead and five lanes, three at a time

**The size.** 211 conflicted paths and 436 hunks, 36 of them the lockfile. Of
the 400 others, 45 sit in 34 test paths, 22 are one identical three-line hunk
in each translation catalogue, and about 40 are a single import line that
conflicts only because upstream deleted the `@t3tools/contracts` barrel
(§6). That leaves about 290 hunks of real source work with 1,859 `loom:`
lines in the conflicted files, against pull 20's 201 hunks and 1,127 lines.

| Pull | Paths | Hunks (non-lockfile) | Of them in tests | `loom:` lines | S1 shape | What Gate 1 found |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| 15 | 74 | 121 | n/a | 701 | one coder | clean |
| 16 | 193 | 457 | n/a | 1,530 | lead and six lanes | four one-line compile slips |
| 17 | 108 | 215 | few | 1,132 | lead and two lanes | nothing |
| 18 | 174 | 324 | 122 | 1,380 | lead and three lanes | nothing |
| 19 | 131 | 230 | 43 | 1,268 | lead and three lanes | nothing silent |
| 20 | 139 | 283 | 82 | 1,381 | lead and four lanes | nothing silent |
| **21** | **211** | **400** | **45** | **1,859** | **lead and five lanes, three at a time** | |

**The sessions** (units are pull 15's whole S1, by the larger of hunks ÷ 121
and `loom:` lines ÷ 701; a test hunk with an empty upstream side counts half,
a catalogue hunk nothing; [`b-conflict-partition.md`](b-conflict-partition.md)
has the table and every path):

| Session | Zones | Paths | Hunks | Of them in tests | `loom:` lines | Size |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| S1 lead, opening | B.1 manifests, lockfile, config | 14 | 16 | 1 | 63 | 0.13, plus the merge and the first install |
| S1 packages lane | B.9 contracts, shared, client-runtime, terminal; B.10 mobile | 44 | 67 | 5 | 287 | 0.46 |
| S1 core lane | B.3's source: orchestration, the wire, agent tools | 20 | 58 | 0 | 314 | 0.48 |
| S1 chat lane | B.6 web chat, B.7 web panels | 36 | 80 | 9 | 532 | 0.76 |
| S1 server lane | B.4 providers, pi, usage; B.5 server platform; B.3's tests | 48 | 91 | 25 | 439 | 0.74 |
| S1 sidebar lane | B.8 web sidebar, settings, routes | 36 | 62 | 5 | 186 | 0.41 |
| S1 lead, closing | B.2 docs, `AGENTS.md`, evals; the two import rewriters; the close | 13 | 26 | 0 | 38 | 0.21, plus the close and the first measured pass |
| **total** | | **211** | **400** | **45** | **1,859** | **about 3.2 in sequence** |

**Why five lanes and not four or six.** Every lane is under 0.8 of a pull-15
S1, the size at which no lane has run short of context in four pulls. Four
lanes would put one of them over 1.1. The cut follows coupling: the phone's
thread-list rules moved into `packages/client-runtime` this week (Appendix
D), so the phone and the shared packages are one lane; the chat view and the
panels share the file-link change (§6); the sidebar and settings share the
rebuilt provider settings; pi, usage and the server platform share no
conflicted file with the core but do share the pull-request-watch exemption,
which §7.3 pins as a cross-lane contract.

**Why three at a time.** Each thread costs 150 to 200 MB before it runs
anything, and the orchestrator's budget is four working threads in a session,
its lead included. Lanes run nothing heavy: they edit text, take sides with
`sideresolve.py`, format the files they touched and run greps. So the lead
opens, then starts **packages, core and chat** (packages first in its own
order: B.9's contracts before B.10, because the others lean on them), and
starts **server** and **sidebar** as the first two lanes hand back. No lane
waits on another's output; the order only keeps the count at three.

**What the lead does that a lane must not:** every git command that writes
the index or the tree, the install, the two import rewriters over Loom's own
files (§7.2; they touch about 580 files and would collide with any lane still
editing), the merge commit, and the first measured pass.

### 2.2 How heavy commands run

The orchestrator's budget, adopted with three additions of S0's:

1. **One heavy command at a time across the whole pull, each in its own
   memory-capped cgroup**, through `tools/heavy.sh` (§13, tried on 2 Jan).
   S0's addition: a command killed for memory in a thread's own shell takes
   the thread's turn with it, and an uncapped one pushes the whole machine
   into pressure, where the system's memory killer chooses its own victim (on
   27 Dec, Loom's service). The wrapper gives the command a cgroup and a cap
   of its own and refuses to start it when the cap does not fit, so what dies
   is the command.
2. **Types and lint run a package at a time, at the end of a batch of fixes,
   never per edit.** The first pass after the merge commit is saved to files
   and the integration tracks work from those. That pass is also the
   measurement of what each package costs here: the wrapper logs seconds and
   peak memory for every run.
3. **The whole-tree check runs once, inside the ship.** S3 proves the same
   ground a package at a time.
4. **Full test suites run once, in S3**, with four workers. Before that, a
   session runs only the test files beside what it changed. (Pull 20 ran the
   66-minute server suite twice; the second run found nothing in three
   pulls.)
5. **Gate reviewers run nothing heavy.** They read, and run the scripted
   proofs, which are greps.
6. **At most four threads working at once** in any session.
7. S0's addition: **`GOMEMLIMIT` is set on every heavy command** (80% of its
   cap). The type checker is a Go program; a soft limit makes it collect
   garbage before it reaches the cap and cannot change a result. Whether it
   lowers the peak enough is one of the things the first measured pass shows.
8. S0's addition: **test runs set `VITEST_MAX_WORKERS=4`.** Upstream's new
   worker limit (#65198) only engages at 16 cores; sloth has 12 and would
   start 11 workers.
9. S0's addition: **a check budget per package in the integration tracks:
   three runs.** A fourth is a DL row saying why.

Every heavy run the plan contains, with who runs it, is the table in §9
(the README), "Heavy runs".

### 2.3 Which standing steps survive

Evidence: what each session found over pulls 18, 19 and 20, collected from
their decision logs and records (`.artifacts/pull21-measure/findings/carry.md`
section 10 has the tables). In three pulls, the three defects that compiled
and would have shipped were all found by **read-only** sessions: a crash in
the chat view on a resync (pull 20, the client overlap review), pi threads
starting with no role or skills (pull 19, the review of the integration
tracks' production edits), and an agent notice naming tools Loom withholds
(pull 20, the server overlap review). Everything the heavy steps found was
either a type error the per-package check reports anyway, or nothing.

| Pull 20 step | What it found in pulls 18 to 20 | This pull | Why |
| --- | --- | --- | --- |
| S1's whole-tree check after the commit | A count, used as a work list | **Replaced** by the first measured pass, a package at a time, saved | The whole-tree form is the one that gets killed here |
| Gate 1: one reviewer reads every marked row | Nothing silent in six pulls; one type error named in each of the last two | **Kept, narrower**: the tree check, Appendix E's script (217 checks in about a second), every zone file's scripted proofs, then a read of only the rows whose proof cannot be scripted and of this week's moves (§7.5) | More code moved out from under Loom lines this week than in any pull, which is the reason not to drop it; reading every row is what found nothing |
| Integration, server and client tracks | Real type and lint fixes every pull | **Kept, two tracks**, working from the saved first pass; three check runs a package; **no full suite** | The tracks' own full server suite (63 minutes) found no production defect; S3 runs it once |
| `/preview` screenshot pass in the client track | Nothing (two dev servers, 117 screenshots a side) | **Cut** | Found nothing; S4's one live pass opens the same screens on real data. Recovery from a missed visual defect is a small Loom fix after the deploy |
| Overlap review, two read-only reviewers | Two of the three silent defects | **Kept whole**, read in rank order (Appendix C) | Cheap and proven. It is not narrowed to the ranked files: pull 20's crash was in a file nothing had flagged |
| Review of the integration tracks' production edits | The worst defect of three pulls | **Kept** | Read-only |
| Catch-up merge before S3, and a final one before the ship | `main` had moved in one pull of three | **Kept** | Seconds when nothing moved |
| S3: fresh install from deleted `node_modules` | Nothing | **Cut**; S3 runs `vp i` once and requires the lockfile unchanged | A broken install shows on the release build, before anything switches |
| S3: whole-tree check | Nothing beyond the tracks' | **Cut**; the final pass is a package at a time and the ship runs the whole tree | §2.2 |
| S3: `vp run knip:check` | Unused exports in two pulls of three | **Kept, once** | The only check that sees an export left behind by a dropped test; nothing else runs it (CI is off) |
| S3: `check:changed` on a one-line change | Nothing | **Cut** | A self-test of a command this pull does not use |
| S3: `pnpm build` and the deploy's own build line | Nothing | **One kept**: the deploy's line, run on the service's Node 26.13.1 | Sloth builds each release itself at deploy time (`~/loom-releases/deploy.json`); a build that fails there fails in Carl's hands. The all-apps build is cut |
| S3: full suites, once more after the tracks | Nothing in the repeat | **Kept as the only full run** | §2.2 |
| S3: boot on a slice of the live database | The migration timing | **Kept**: it is the first-boot proof and sloth's own timing | Nineteen upstream migrations and Loom's 1079 run at the deploy |
| S3: boot proving Loom's migrations run when upstream's are current | The only proof of that rule | **Kept** | `Sqlite.ts`'s gate is rebuilt again this week and now has two branches (B.5) |
| S3: boot on an empty home; the old release refusing the new database; the launcher test alone | Nothing | **Cut** as separate steps | Every server test builds an empty database through both ledgers; the refusal is read in §5.7; `launcherSeam.test.ts` runs inside the server suite |
| S3: ship gate dry run | Nothing | **Cut** | The shipper runs the same code minutes later |
| Hand-back eval | Nothing in two runs ($22, $45) | **Kept, once** | `../README.md` makes it the one untargeted eval; this week three injected notes and the pi extension's text change (§4) |
| S4 live checks, four passes | No code changed in any pass; findings for Carl | **One pass**, after the eval, on this pull's moved behaviours, captains being absent, and a short base list (§9) | A dev server and a browser are the heaviest long-lived thing in the plan; the later passes re-ran what the first could not reach because of the harness |
| The phone list | Never run on any machine | **A `follow-ups.md` row** for Carl's phone after the deploy | Sloth has no emulator |
| Rulings batch; post-deploy session | Answers within the day; read-backs | **Kept** | `../README.md` |

### 2.4 PR #727, and the other departures

- **PR #727 (the cut of Loom's own tests) waits until the pull has shipped.**
  It is open, has not moved since 23 Dec, and GitHub now reports it
  conflicting with `main` itself (19 paths). Landing it first would need its
  own catch-up and a full server test run, the heaviest thing this machine
  does, before S1 could open. It touches 17 of this pull's conflicted paths
  and 29 silently merged files; landing it between S1 opening and the ship is
  still the one bad order (pull 20 §2.3). After the ship its thread rebases it
  across this week, import rewrite included. The zone files carry no "if #727
  has landed" clauses.
- **Two rewriters do what no lane should do by hand.** Upstream deleted the
  contracts barrel (#64051) and made Effect sub-barrel imports a lint error
  (#64050). About 507 of Loom's own files import the barrel and about 71 use
  a sub-barrel. `tools/contractsbarrel.mjs` and `tools/effectbarrels.mjs`
  rewrite them at the close (Appendix D).
- **The manifests are written by a script**, not merged by hand (B.1): two of
  them conflict over a thousand lines because upstream changed the notation
  of every `exports` entry.
- **Node moves for the pull's commands only** (§5.3): a private 26.15.1 by a
  path prefix. The deploy does not need it.
- **The deploy has two machines.** Carl deploys on the cockpit; sloth follows
  the release the cockpit publishes and builds it itself. `deploy.md` says
  which machine reads each thing back, and the post-deploy session runs on
  sloth.
- **Rule T stays sparing** (pull 20's DL-4047, carried): a Loom line that only
  keeps an upstream test building goes with that test.
- **No database copy**, as in pulls 17 to 20.
