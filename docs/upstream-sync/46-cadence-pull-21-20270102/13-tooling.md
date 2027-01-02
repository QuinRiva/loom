## 13. Tooling notes

Every command here was run once as written in an agent shell on sloth on 2 Jan
2027, from this worktree's root, unless its line says it needs the merged tree
or an install. `R` is this runbook's directory, `T` the trial worktree:

```sh
R=docs/upstream-sync/46-cadence-pull-21-20270102
T=/home/quinriva/.t3/loom-home/worktrees/loom/t3-a8aeb433-pull21-trial
B=a2c6aa2394b46c8830c8734fe9123af3617a30bf; U=acf6a7af00a8fcd76aad98a350a33bca03e21563
NODE="$HOME/.cache/loom-pull21/node-v26.15.1-linux-x64/bin"
```

### Heavy commands: one at a time, through `tools/heavy.sh`

**This is the rule that differs most from earlier pulls, and it binds every
session, gate reviewers included.** Carl, starting this pull: "on this machine
we're memory constrained so reduce how frequent VP check and that sort of thing
runs". Sloth has 22 GB shared with the house's services, about 11 GB available
on 2 Jan, and its swap is full.

- **What is heavy:** an install (`vp i`, `pnpm install`), any `vp run check`,
  `vp run knip:check`, `vp run lint:mobile`, a build, any `vp test`, a dev
  server, the eval, a boot of the server, a browser run, and `pnpm ship`.
  **What is not:** `git`, `rg`, `python3` and `node` on this runbook's scripts,
  `vp fmt <named files>`, the document linter, `unmarkedsweep.sh`.
- **Every heavy command is started as**
  `$R/tools/heavy.sh <label> <cap> <command…>`, under `bg_start` when it can
  take more than a couple of minutes. The wrapper takes the one lock all of
  this pull's sessions share (`~/.cache/loom-pull21/heavy.lock`; a second
  caller waits up to an hour and prints who holds it), refuses to start unless
  the machine has the cap plus 1 GiB available, runs the command in a memory
  cgroup of its own with no swap, puts Node 26.15.1 first on `PATH`, sets
  `GOMEMLIMIT` to 80% of the cap, stops anything the command leaves running,
  and appends one line to `~/.cache/loom-pull21/heavy.log`: label, cap, exit
  code, seconds, peak memory, whether it was killed for memory. Exit 137 means
  killed for memory; 75 means refused or the lock timed out; 143 means the
  wrapper itself was stopped.
- **Stopping a heavy run is stopping its wrapper.** A `SIGTERM`, `SIGINT` or
  `SIGHUP` to the wrapper (what stopping a `bg_start` job sends) stops the
  whole scope first, then writes the log line with the peak so far, then
  frees the lock: nothing keeps running unlocked. A wrapper killed outright
  (`SIGKILL`) cannot do that, so the next wrapper to take the lock first
  stops any `loom-heavy-*.scope` whose wrapper is gone and logs that it did.
  Never stop a heavy command by killing the command's own process and
  leaving the wrapper: the wrapper then reports the command's exit code as
  if it had failed by itself.
- **The one exception to "one at a time": `HEAVY_UNDER=<label>`.** A short
  command that has to run *beside* a long one the same session already holds
  the lock for is started as `HEAVY_UNDER=<the holder's label>
  $R/tools/heavy.sh <label> <cap> <command…>`. It skips the lock only while a
  live wrapper with that label holds it, and is otherwise refused (exit 75);
  the cap, the memory check and the log line are the same. The plan uses it
  once: S4's check that a second server on the dev server's home is refused
  (§9 journey 32), beside S4's own `s4-dev`. It is not a way round a lock
  another session holds.
- **Why a wrapper and not a habit.** Two things go wrong without it. A
  thread's shell runs in that thread's own systemd scope
  (`t3code-pi-<id>.scope`), whose `OOMPolicy` is `stop`: when the kernel kills
  a command there for memory, systemd stops the whole scope, which is the
  agent and its turn (three ship runs ended that way in December). And a
  command with no cap pushes the whole machine into memory pressure, where
  `systemd-oomd` kills a cgroup of its own choosing: on 27 Dec it was Loom's
  service, and it could as well be one of the house's. A command started
  through the wrapper is in a scope of its own (`loom-heavy-<pid>.scope`) with
  a hard cap, and is refused unless the cap fits in what is available: so it
  is killed at its cap, alone, before the machine is short, and the thread
  that started it is still there to read the result. Tried on 2 Jan, each with
  a cheap command: a Python process allocating 600 MB under a 200 MB cap was
  killed (exit 137, logged) while the calling thread and `loom-home.service`
  carried on; a second call waited for the first's lock; a 64 GB cap was
  refused; a process left behind by the command was stopped; `SIGTERM` to the
  wrapper of a running `sleep 60` left the scope inactive, a log line reading
  "stopped by a signal to the wrapper" with exit 143, and the lock free only
  after that; after `SIGKILL` to a wrapper its scope stayed active until the
  next wrapper stopped it and logged so; `HEAVY_UNDER=s4-dev` ran a command
  at once beside a holder labelled `s4-dev`, and was refused with another
  label or with no holder.
- **Caps to start from** (nothing here has been measured on the merged tree;
  the first measured pass, below, replaces these):

  | Command | Cap | Note |
  | --- | --- | --- |
  | `vp i` | `5G` | |
  | `vp run check <one package>` | `8G` | `apps/server` and `apps/web` are the large ones |
  | `vp run knip:check` | `6G` | once, in S3 |
  | the deploy's build line | `6G` | once, in S3 |
  | `vp test run` from a package directory | `6G`, with `VITEST_MAX_WORKERS=4` in front of `vp` | 12 cores would otherwise start 11 workers |
  | a boot of the server | `3G` | |
  | `vp run dev` (S4) | `6G`, and `--memory-limit-gb 5` | holds the lock for the whole live pass |
  | `pnpm ship …` | what is available minus 1 GiB, at least `12G` | the one whole-tree check; §12 says what to do when the machine cannot give it |

- **After exit 137, do not retry at the same size.** Narrow the command (fewer
  paths, fewer workers) or wait for memory, and write the kill in a DL row.
  After exit 75, read `free -g` and the lock's holder and wait; do not bypass
  the wrapper.
- **Batches, not edits.** A session fixes everything its saved check output
  names for a package, then runs that package's check once. Nobody runs a
  check to see whether one edit helped.
- **The first measured pass** (S1 lead, closing, straight after the merge
  commit) is the only time every Loom-touched package is checked before S3, and it is the
  measurement of what each package costs on this machine. It runs smallest
  first and saves each output, which the integration tracks work from instead
  of producing their own:

  ```sh
  mkdir -p .artifacts/pull21-s1/check
  for p in packages/contracts packages/shared packages/provider-core packages/provider-pi \
           packages/client-runtime scripts evals docs/upstream-sync/46-cadence-pull-21-20270102/tools \
           apps/desktop apps/mobile apps/web apps/server; do
    $R/tools/heavy.sh "first-pass $p" 8G vp run check "$p" > ".artifacts/pull21-s1/check/$(echo $p | tr / _).txt" 2>&1
  done
  tail -n 12 ~/.cache/loom-pull21/heavy.log     # seconds and peak per package: copy into a DL row
  ```

  (`vp run check <path>` also runs the marketing site's own type check each
  time; that is upstream's script and costs seconds.) This runbook's `tools/`
  is in the loop because its six JavaScript files are linted and formatted
  like any other: S0 formatted them with the pinned formatter borrowed from
  the running release and cut their comments to the comment rule's four
  lines, but could not run the linter, so a finding there is the lead's to
  fix before the ship meets it. The other provider and
  source-control packages carry no Loom line and are first checked in S3. If
  `apps/server` or `apps/web` is killed at 8G, the lead raises that one cap by
  2G once, and if it is killed again records it and leaves it to the
  orchestrator (§12).
- **At most four threads working at once** in any session, its lead included:
  each costs 150 to 200 MB before it runs anything.
- **`~/.cache/loom-pull21/`** holds the lock, the log and the private Node. The
  post-deploy session deletes it.

### Node

Upstream pins Node 26.15.1. Sloth's agent shells find 26.7.0 and the Loom
service runs 26.13.1; neither is changed by this pull (§5.3). Every command
that runs `node`, `pnpm`, `vp` or `git commit` (its hook runs `vp`) is
prefixed, because every tool call is a new shell:

```sh
export PATH="$HOME/.cache/loom-pull21/node-v26.15.1-linux-x64/bin:$PATH"; <command>
```

`heavy.sh` adds the prefix itself. `node -v` under it prints `v26.15.1`
(tried). The tarball is already unpacked; §5.3 has the four lines that fetched
it, should the directory be gone.

### The tools

- **`docs/upstream-sync/pull7-tools/`**: `sideresolve.py` (take one side of
  every hunk of a file, without touching the index), `union.py`, `hx.py`,
  `parsesweep.mjs`, `unmarkedsweep.sh` (also a ship gate), `lostdecls.py`.
- **`docs/upstream-sync/pull9-tools/`**: `classify.py`, `automerged.py`,
  `dangling.py`, `zones.py` (the captures of Appendix A).
- **This runbook's [`tools/`](tools/)**, all read-only except the two
  rewriters (and all light: none needs the wrapper):
  - `heavy.sh`: above.
  - `proofs.sh`: runs the "Scripted proofs" block of every zone file (or of
    the ones named) on the tree in the current directory and counts `ok`
    against `BAD`: 365 checks, seconds. Lanes run it on their own zone files,
    the closing lead and Gate 1 on all.
  - `names.cjs`: undeclared names, duplicate declarations and unused imports,
    one file at a time, with the TypeScript compiler borrowed from the
    running release (`TS_ROOT`); about three minutes over the 282 silently
    merged files, under 900 MB.
  - `hunks.py`, `peek.py`: hunk shapes of every conflicted file; both sides of
    each hunk of one file (`python3 $R/tools/peek.py $T <path> 40`).
  - `overlap.py`, `near.py`: the silently merged files with their `loom`
    counts, and the reading rank Appendix C uses (where upstream changed text
    within six lines of a Loom hunk).
  - `imports.py`, `nsimports.py`, `localorphans.py`, `oxcsweep.mjs`,
    `astdupes.mjs`: the scans of Appendix C and D. The two `.mjs` scans load
    oxc-parser from this worktree's install, or from `OXC_ROOT` when there is
    none (`OXC_ROOT=$HOME/loom-releases/current node $R/tools/oxcsweep.mjs $T`
    is how S0 ran them with nothing installed).
  - `composition.py`, `prdigest.sh`: what the upstream diff is made of; Loom's
    own merges since the last pull.
  - `contractsbarrel.mjs`, `effectbarrels.mjs`, with their shared
    `codemod-lib.mjs`: the two import rewriters of Appendix D, run by the S1
    lead at the close (`--dry-run` by default, `--write` to apply; under
    three seconds and 300 MB each, no install needed).
- **Measurement tools read `BASE` and `UP`** from the environment and default
  to this pull's commits.

### Reading and resolving

- **Reading a conflict.** `python3 $R/tools/peek.py . <path> 40` in the
  merging worktree (`$T` before the merge); `git show :1:<path>` (base), `:2:`
  (Loom), `:3:` (upstream); `git diff $B origin/main -- <path>` for Loom's
  whole delta in a file (the merge-base is an upstream commit, so Loom's side
  of a conflict is the entire fork delta there, not recent work); `git log
  --first-parent --format='%h %s' $B..$U -- <path>` for the upstream commits
  behind a hunk.
- **Never `git log -S`, `-G` or `-p` over the week's range.** This clone is
  partial (`blob:none`): those commands download thousands of file versions
  and set off a repack of the object store every worktree shares. One did on 2
  Jan and printed a false "probably due to repo corruption" line while packs
  were being swapped. List the commits that touched the file and `git show
  <commit> -- <path>` the likely ones. A file's content that is missing
  locally is fetched on first read, which is normal.
- **Code upstream moved to another file.** A hunk whose upstream side is empty
  or short is not a deletion until `git grep -n '<a distinctive line>' $U --
  apps packages` says the code is gone. Appendix D is the index of this
  week's moves.
- **Taking a side without touching the index** (lane coders): `python3
  docs/upstream-sync/pull7-tools/sideresolve.py theirs <path>` (or `ours`);
  `git show :3:<path> > <path>` takes upstream's whole file. `git checkout
  --theirs`, `git rm`, `git mv` and `git add` are the lead's.
- **`pnpm-lock.yaml`** is never hand-merged: `git checkout --theirs
  pnpm-lock.yaml`, B.1's manifests, then `vp i` until unchanged. B.1 ends with
  the ordered steps.

### Checks and tests

- **"Types are clean" is `vp run check <paths>`**: format, lint, type errors
  and the Effect rules in one pass. `vp run typecheck` does not exist, and
  plain `vp check` and `vp lint` stop with `Unknown plugin: 'effecttsgo'`.
  Without paths it checks the whole tree and needs about 12 GB (upstream's
  own `AGENTS.md` now says so; 12.6 GB measured here on 28 Dec): **only the
  ship runs it without paths.**
- **`vp run check:changed` is not used in this pull.** On a pull it covers
  nearly every package in one process; it was killed at a 10 GB cap here.
- **Tests run from the package directory**, through the wrapper, with few
  workers: `cd apps/server && VITEST_MAX_WORKERS=4 ../../$R/tools/heavy.sh
  s2a-tests 6G vp test run src/<file> …`. `VITEST_MAX_WORKERS` is read by
  upstream's new worker limit (#65198) on direct `vp test` runs. From the repo
  root `vp test run <dir>` matches by substring and collects gitignored
  scratch copies under `.artifacts/`. Never `vpr test -- <dir>`. The shared
  packages no longer need `--config ../../vite.config.ts --dir .`: upstream
  moved their test settings into `vite.package.config.ts` (#68871, B.1).
- **A suppression comment** is `// oxlint-disable-next-line <plugin>/<rule>
  -- reason`; Effect rules are `effecttsgo/<rule-in-kebab-case>`.
- **The pre-commit hook runs a typed lint on staged files.** The merge commit
  and every commit of more than a handful of files in this pull is
  `--no-verify`; the per-package check is the gate instead.
- **The document linter** (light): `node apps/web/scripts/lint-plan.mjs
  recaps/pull20-rulings/recap.mdx; echo "exit $?"`. On `origin/main` on 2 Jan
  it is not run by S0 (no install in this worktree); S1's close runs it once
  after the first install and records the result.
- **Gate 1's tree check** (2 s, light): `git -c merge.renameLimit=30000
  merge-tree --write-tree --no-messages HEAD^1 HEAD^2 | head -1` prints the
  tree of the merge the lead started from; `git diff --name-only <that tree>
  HEAD` must list only Appendix B's 211 paths, §7.3's unmarked edits, the
  files the two rewriters changed (Appendix D lists them) and the files a DL
  row names.
- **Never set these in a test run:** `RELAY_LIVE_URL`, `RELAY_LIVE_DEPLOY`,
  `ALCHEMY_STAGE`, `STAGE` (`RELAY_LIVE_DEPLOY=1` deploys a real relay stack).

### This machine

- **Sloth's live Loom** is `~/.t3/loom-home` (service `loom-home.service`,
  port 13900), on the release `~/loom-releases/current` names. Its database is
  `~/.t3/loom-home/userdata/statev2.sqlite`: read in place, read-only, and
  through Python, because sloth has no `sqlite3` program:
  `python3 -c "import sqlite3,os; c=sqlite3.connect('file:'+os.path.expanduser('~/.t3/loom-home/userdata/statev2.sqlite')+'?mode=ro',uri=True); print(c.execute('…').fetchall())"`.
  Never `immutable=1`, never a copy of the whole file, never a server started
  against it.
- **The cockpit cannot be reached from sloth**: no linked machine, no access
  to its database, threads or worktrees. Anything only the cockpit can read is
  a row in `follow-ups.md` with the cockpit named as its reader.
- **Disk** is not a constraint (`/` has 742 GB free). There is no `/mnt/fast`.
- **Fetching.** `git fetch origin` is short and safe in the foreground.
  Nobody fetches `upstream`: the pinned commit is in the object store.
- **A PR's file list** is `git diff --name-only origin/main...origin/<branch>`.
- **Dev servers and the browser.** `vp run dev` in this worktree uses its own
  port-scoped home under `.t3/dev-instances/`. `Replay (dev)` gives free
  turns. Only S4 starts a dev server, through the wrapper, and stops it by
  stopping the background job, which stops the wrapper and, through it, the
  whole scope (above). The browser Loom's preview tools drive runs
  outside any cap the wrapper sets: one tab, closed when done. Do
  not press the composer's microphone on a dev instance (a 731 MB model
  download).
- **Subscription.** Read `subscription_usage` before launching S1's lanes,
  the integration tracks and the eval.
