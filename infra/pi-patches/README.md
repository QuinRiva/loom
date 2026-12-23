# Local patches to the pi CLI

This directory is the human-readable **source of truth** for _why_ Loom patches
pi (`@earendil-works/pi-coding-agent`) and how to re-derive each patch. pi ships
as compiled JS, so the patches target `dist/`. The surrounding procedure — which
pi version to pick, every other place the pi version and model ids live, and
the order to touch them in — is
[`docs/operations/platform-update.md`](../../docs/operations/platform-update.md);
this file covers only the patches.

## How the patch is actually applied (primary path)

Loom **bundles pi as a workspace dependency** and applies these patches
automatically at install time via pnpm's `patchedDependencies`:

- `pnpm-workspace.yaml`'s `catalog` pins `@earendil-works/pi-coding-agent` at an
  **exact** version (no `^`; `apps/server` and `packages/provider-pi` both take it
  as `catalog:`): the pnpm patch key is version-scoped, so a version bump that
  forgets the patch fails `pnpm install` loudly instead of silently shipping an
  unpatched pi.
- `pnpm-workspace.yaml` → `patchedDependencies` maps that exact version to
  `patches/@earendil-works__pi-coding-agent@<version>.patch` (generated from the
  patch below — see "Re-deriving").
- `packages/provider-pi`'s `resolveLoomPiBinaryPath()`
  (`src/server/bundledPi.loom.ts`) rewrites the default `pi`
  binary path to this copy's `bin.pi` once, where `PiDriver` builds its config,
  so every pi spawn — the RPC session, discovery, the version probe, text
  generation — and the update resolver run the bundled, patched binary, not
  whatever `pi` is on `PATH`. The path is spawned directly through its
  `#!/usr/bin/env node` shebang (POSIX only); an explicit `binaryPath` setting
  overrides it. Upstream's maintenance resolver treats the `node_modules` path
  as manual-only, so `pi update --self` is never offered for the bundled copy
  (`packages/provider-pi/src/server/maintenance.loom.test.ts`).

## ⚠️ Since pi 0.84, `bin.pi` is a pre-bundled file

pi used to ship `bin.pi = dist/cli.js`, the readable transpiled tree. From 0.84
it is `dist/bundle/cli.js`, an esbuild bundle of the whole CLI into
`dist/bundle/chunks/chunk-<hash>.js` files. The readable `dist/` tree still ships (it
is the package's `exports` entry), but **patching it alone leaves the binary
Loom runs unpatched** — silently, with no install-time error.

So each patch exists in two forms, and both are part of the pnpm patch:

- the readable diff below (`0002-…patch` … `0004-…patch`), applied to `dist/`;
- the same change applied to the bundle by `patch-bundle.mjs`, as anchored
  string replacements against the minified chunks. Since 0.99 the patches
  land in different chunks (the auth storage and the CLI's `main()` were split
  apart; 0.84–0.87 had one), so the script finds each patch's chunk by content.
  It is idempotent, writes nothing unless every anchor of every patch matches
  its expected count, and `node --check`s the result — so a pi bump whose
  bundle drifted fails loudly.

The two forms must stay behaviourally identical, which means reusing pi's own
helpers and constants in the bundle rather than re-implementing them (0003's
default is pi-ai's own `CACHE_WARMING_MAX_IDLE_AGE_MS` in both).

Keeping `bin.pi` on the bundle is deliberate: the unbundled entry boots ~275 ms
slower and holds ~23 MB more RSS per pi process (measured on 0.86.0), which Loom
pays on every spawned thread.

This replaces the old machine-state coupling where the patch lived only in a
global `npm i -g` install and any `pi update` silently reverted it.

## `apply.sh` — the global install

```bash
npm install -g @earendil-works/pi-coding-agent@<version>   # the bundled pin; not `pi update`
infra/pi-patches/apply.sh          # apply (idempotent): readable dist/, then the bundle
infra/pi-patches/apply.sh --check  # 000N: applied=yes … then each bundle target: already patched
infra/pi-patches/apply.sh --revert # back out the readable tree only — reinstall to undo the bundle
```

`apply.sh` patches the **globally installed** pi (`which pi`) in place. Loom's
runtime does not use that copy, but the global pi is still a required part of
every bump: `~/.pi/agent/auth.json` is shared by every pi process on the
machine, so an unpatched terminal pi writing it non-atomically can hand a
bundled cockpit thread an empty credential store — 0002 only works if _every_
writer has it. Terminal pi also shares the global `"cacheWarming": "idle"`
setting, and without 0004 its idle pings are silently dropped. Install the exact bundled version with `npm install -g` (so the
re-derived diffs below apply at zero offset; `pi update` installs latest and
`--all` also reinstalls extensions, wiping their patches), then run `apply.sh`.

On this path `apply.sh` deliberately leaves a `*.orig` beside each patched file
for emergency restore — keep them (the bundled path is different, see step 2).
The atomic-write harness in step 3 imports the global install by default, so
for this copy it runs unmodified. Running pi processes keep the old code;
nothing needs killing.

0002 was authored against pi **0.82.1** and 0003/0004 against **1.1.0**; all
three diffs apply to **1.11.0**
(the currently bundled pin). If a patch stops applying cleanly, upstream has
moved: re-derive it against the new dist rather than force-applying.

While the global install lags the bundled pin, `apply.sh` results on it say
nothing about the bundled copy.

## Re-deriving after a pi version bump

### 0. Check first whether the patch can be retired

Not optional, and it has paid off twice. Against the new pristine tarball
(`npm pack @earendil-works/pi-coding-agent@<newVersion>`):

- **0002** — if `dist/core/auth-storage.js` writes via `renameSync` (or any
  atomic replace) on _both_ the `withLock` and `withLockAsync` paths, drop the
  patch. `grep -n "writeFileSync\|renameSync" dist/core/auth-storage.js`.
- **0003** — if `dist/core/cache-warmer.js` already reads the idle horizon
  from configuration (an env var or setting), drop the patch and point Loom's
  composer at the upstream knob instead. If `MAX_IDLE_WARMING_AGE_MS` is gone or
  the idle deadline is measured differently, re-check the ping arithmetic in the
  0003 section before re-deriving.
- **0004** — if `cacheContextIsCurrent` in `dist/core/sdk.js` no longer compares
  messages by object identity, or `_refreshFinalizedContext` (`dist/core/agent-session.js`)
  keeps message objects when the projection is unchanged, drop the patch — after
  proving it with the 0004 harness (stock must then ping once).

Record the outcome here either way.

**1.0.2 outcomes.** 0002: still needed — both `withLock` and `withLockAsync`
write `auth.json` with plain `writeFileSync`, no `renameSync` anywhere.

**1.1.0 outcomes.** 0002 still needed: stock `auth-storage.js` is
byte-identical to 1.0.2 (`writeFileSync` on both lock paths, no `renameSync`).

**1.3.0 outcomes** (1.2.0 skipped). All still needed. 0002: stock
`auth-storage.js` only gained a Windows `EPERM` lock retry; both lock paths
still `writeFileSync` with no `renameSync`. 0003:
`cache-warmer.js` byte-identical to 1.1.0 (still the hard-coded
`MAX_IDLE_WARMING_AGE_MS`). 0004: `sdk.js` byte-identical (identity compare)
and `_refreshFinalizedContext` unchanged; the 0004 harness on the 1.3.0 bundle
with only 0004 reverted → repro no ping, `REPRO=off` control one ping at +54.0.

**1.5.1 outcomes** (1.4.x skipped). All still needed. 0002: both lock
paths still `writeFileSync` with no `renameSync`. 0003: the idle horizon moved into pi-ai as the exported
`CACHE_WARMING_MAX_IDLE_AGE_MS` (still a hard-coded 30 minutes, see 0003).
0004: `cacheContextIsCurrent` still compares by identity and
`_refreshFinalizedContext` is byte-identical; the 0004 harness on the 1.5.1
bundle with only 0004 reverted → repro no ping, `REPRO=off` one ping at +54.0.

**1.6.1 outcomes** (1.5.2 and 1.6.0 skipped). All still needed. 0002:
upstream only added a `!command` cache clear after `modify()`; both lock paths
still `writeFileSync` with no `renameSync`. 0003: `cache-warmer.js` byte-identical to 1.5.1. 0004: `sdk.js`
byte-identical and `_refreshFinalizedContext` unchanged; the 0004 harness on the 1.6.1 bundle
with only 0004 reverted → repro no ping, `REPRO=off` one ping at +54.0.

**1.10.0 outcomes** (1.7.0–1.9.1 skipped). All still needed. 0002:
`auth-storage.js` byte-identical to 1.6.1. 0003: `cache-warmer.js`
byte-identical to 1.6.1. 0004: `cacheContextIsCurrent` still compares by
identity and `_refreshFinalizedContext` is unchanged; the 0004 harness on the
1.10.0 bundle with only 0004 reverted → repro no ping, `REPRO=off` one ping
at +54.0.

**1.11.0 outcomes.** All still needed. 0002: `auth-storage.js`
byte-identical to 1.10.0. 0003: `cache-warmer.js` byte-identical to 1.10.0.
0004: `cacheContextIsCurrent` still compares by identity (`sdk.js` only moved
lines, so the diff was re-derived with content unchanged) and
`_refreshFinalizedContext` is unchanged; the 0004 harness on the 1.11.0
bundle with only 0004 reverted → repro no ping, `REPRO=off` one ping at +54.0.

### 1. Move the version pins

Both places matter:

- `pnpm-workspace.yaml` → `catalog` — the exact pin (no caret), and the
  `@earendil-works/pi-ai` pin beside it at the same version (apps/server prices
  script usage through it).
- `pnpm-workspace.yaml` → `patchedDependencies` — the version-scoped patch key.
  Remove the old entry; never leave both versions registered.

### 2. Regenerate the pnpm patch

`pnpm patch <pkg>@<newVersion>` refuses unless that version is **already
installed**, and both `pnpm install` and `pnpm patch` refuse while
`patchedDependencies` names a patch file that does not exist yet. So the new
version has to land unpatched first, and the entry stays out until
`patch-commit` writes it:

Use a worktree-local editable dir (e.g. `.artifacts/pi-patch-<newVersion>`)
rather than `/tmp`, and install with `CI=true vp i --no-frozen-lockfile`; the
`/tmp` paths below are the historical form.

```bash
# patchedDependencies entry removed (or commented out) until patch-commit:
pnpm install                       # resolves the new version, unpatched — the moment to run the
                                   # step-0 retirement proofs against stock (the harnesses)
rm -rf /tmp/pi-patch-<newVersion>  # never reuse a stale editable dir
pnpm patch @earendil-works/pi-coding-agent@<newVersion> --edit-dir /tmp/pi-patch-<newVersion>
diff -r --brief <pristine-tarball-dir> /tmp/pi-patch-<newVersion>   # must be empty
# 1. readable dist/ — every diff, at zero fuzz so an upstream drift fails here rather than in step 3:
for p in infra/pi-patches/000*.patch; do patch -p1 -F 0 -d /tmp/pi-patch-<newVersion> < "$p"; done
# 2. the bundle that bin.pi actually runs:
node infra/pi-patches/patch-bundle.mjs /tmp/pi-patch-<newVersion>
find /tmp/pi-patch-<newVersion> -name '*.orig' -delete  # `patch` backs a file up when a hunk lands at an offset
pnpm patch-commit /tmp/pi-patch-<newVersion>      # writes patches/… and registers the entry
pnpm install                                      # confirm every patch lands in the resolved copy
```

`pnpm patch-commit` moves the `patchedDependencies` entry away from its
`# loom:` comment (pnpm 12 appends it to the end of the block; older pnpm put it
above the comment in single quotes and re-spaced the `supportedArchitectures`
arrays): put it back under the comment, check `git diff pnpm-workspace.yaml`
shows only the pin and key changes, then `vp fmt pnpm-workspace.yaml`.
`patch-commit` does not delete the old version's `patches/…patch`; `git rm` it.

**Adding a patch without a version bump** is the same flow minus the pin
moves: `pnpm patch … --ignore-existing --edit-dir <dir>` gives a pristine copy
while the current entry stays registered, then apply every `000N` diff and
`patch-bundle.mjs` as above; `patch-commit` rewrites the patch file and the
lockfile's `patch_hash` only.

### 3. Re-derive the stored diffs and verify

Re-derive the `000N` diffs from the patched copy (`diff -u` against the pristine
tarball) so `infra/pi-patches/` applies to the new dist at zero offset, then:

- the stored diffs plus `patch-bundle.mjs`, applied to a fresh pristine tarball,
  reproduce the `patch-commit` tree byte for byte (`diff -r`), and re-running
  `patch-commit` on it leaves `patches/…patch` unchanged;
- `node --check` every patched file, the minified chunk included;
- the auth write is atomic in the copy Loom resolves. The decisive check is
  `atomic-window.mjs` from `/home/Carl/pi-craft/local-patches/authlock-repro/`
  (separate-process readers; in-process readers falsely report clean): every
  `zeroByte`/`unparseable`/`emptyObject` count must be 0. Its import is
  hard-coded to the global install; for the bundled copy point it at the
  resolved package (`readlink -f packages/provider-pi/node_modules/@earendil-works/pi-coding-agent`)
  instead. That exercises the readable tree — the bundle's write path is proven
  by `grep -c __loomWriteAuthAtomic` on the auth chunk (expect 2) with no raw
  `writeFileSync(this.authPath,next,AUTH_FILE_WRITE_OPTIONS)` left. Stock pi is dramatically dirty for
  calibration: on 0.87.1 the same harness reports ~4–9 k zero-byte and ~600–800
  unparseable reads per 4 s reader, alongside ~5–6 k good ones. A stock run
  reporting _millions_ of zero-byte reads is usually a stalled writer leaving the file
  truncated, not a wider window — rerun it rather than record it. Stock 0.99.2
  was the exception: ~2–3 M zero-byte, ~50–90 unparseable and ~300 good reads
  per reader on 3 of 3 runs, so there the unparseable count carries the
  calibration. Patched 0.99.2 reads ~7 k good and zero of everything else;
- the bundle honours `PI_CACHE_WARMING_IDLE_MAX_MS` (0003) and still sends an
  idle ping after a `turn_end` handler rebuilds the messages (0004) — see those
  sections for the free checks;
- `pnpm install` is idempotent (lockfile unchanged on a second run), and
  `vp run check` passes;
- every package pi pulls in has a license notice: `generateThirdPartyLicenseManifest`
  (`scripts/lib/third-party-licenses.ts`) over the web, server and desktop
  manifests succeeds. A new `@earendil-works/*` package has no LICENSE file and
  needs a `packageOverrides` entry in `third-party-licenses.config.json`.

All of the above must run in a worktree that has itself run `pnpm install`
since the bump: a sibling worktree that merely merged the commit still resolves
the **old** pi, and the model probes pass on it anyway (builtin models come from
`~/.pi/agent/models-store.json`, custom ones from the extensions). Assert
`grep '"version"' "$(readlink -f packages/provider-pi/node_modules/@earendil-works/pi-coding-agent)/package.json"`
before trusting any result.

## 0001 — retired

0001 added `--cwd <dir>` to headless `--session` resume and `cwdOverride` to
RPC `switch_session`, so a sub-thread whose worktree had been deleted could be
re-engaged: stock pi refuses to resume a session whose recorded cwd is gone. It
was retired at 1.10.0 because Loom no longer needs it: before a turn starts,
the server recreates a missing managed worktree at the same path
(`apps/server/src/workspace/restoreMissingWorktree.ts`), and when a session's
recorded cwd still differs from the thread's, the pi adapter forks it into the
thread's cwd with stock `--fork` (`sessionFileInCwd` in
`packages/provider-pi/src/server/adapter.ts`). The remaining patches keep their
numbers, so the gap is deliberate.

## 0002 — atomic `auth.json` write

**Symptom.** A thread dies at launch with `Model not found:
openai-codex/gpt-5.6-sol` (or any auth-gated provider's model), and stays broken
for that process's whole life; re-sending works because that is a _fresh_ pi
process. Loom's fan-out is the trigger — many pi processes boot while another is
writing or refreshing credentials.

**Root cause.** `FileAuthStorageBackend` writes `auth.json` with plain
`writeFileSync`, which opens `O_TRUNC` and then streams, so the file is
observably empty or partial for most of each write. `parseStorageData("")`
returns `{}` with no error, so that window is indistinguishable from a real
"no credentials" store for every reader that does not hold the lock — and pi has
several (`readStoredCredential`, `ReadOnlyAuthStorage`, plus any reader whose
lock acquisition loses to an in-flight OAuth refresh). Measured on stock 0.87.1:
~4–9 k zero-byte and ~600–800 unparseable observations per 4 s reader, ×3
readers, against ~5–6 k good reads — roughly one observation in two catches the
file mid-write. (The same harness on 0.86.0 reported ~8,000 / ~730; the absolute
counts track machine speed, the ratio is the point.)

**Fix.** `writeFileAtomic()` writes a sibling `auth.json.tmp-<pid>-<ts>` and
`renameSync()`s it over the target; `rename()` is atomic on POSIX, so a reader
sees either the complete old file or the complete new one. Used by both write
paths (`withLock`, `withLockAsync`). The temp file inherits the target's mode so
an administrator-managed mode survives the replace, cleanup removes it on
failure, and a crash between write and rename can no longer destroy `auth.json`.

**Deliberately NOT changed: the OAuth refresh holds the auth lock across its
network call.** It looks like the cleaner fix to refresh outside the lock and
compare-and-swap, but OpenAI Codex rotates the refresh token on every refresh:
the lock is what guarantees exactly one process refreshes while the others
re-check expiry under it and skip. Concurrent refreshes reuse a rotated token and
can trip OAuth reuse-detection, revoking the whole token family. Atomic write is
the entire scope.

The patch this was ported from (authored against 0.82.1, in
`/home/Carl/pi-craft/local-patches/`) also carried reader-side resilience — a
lock-free reload fallback and a `loadFailed` retry — because 0.82.1 read
`auth.json` **once**, in the `AuthStorage` constructor, under a ~200 ms lock
budget, and swallowed the failure forever. 0.86.0 rewrote that: `readLatestData()`
re-reads whenever the file revision changes, under a lock acquisition that
retries for up to 30 s, and a failed read caches no revision so the next read
retries. The stickiness is gone upstream, so only the atomic write was ported.

File: `dist/core/auth-storage.js` (plus the bundle). Not yet filed upstream;
confirmed still present in 0.87.1 — that file is byte-identical to 0.86.0, so
the patch applied unchanged and retirement was never on the table. Still present
in 0.99.2: both lock paths still `writeFileSync` with no rename, and the stored
diff re-derived byte-identical. Still present in 1.0.2 (same two call
sites, chunk `chunk-PDFMCAOZ.js`); the stored diff re-derived byte-identical
again, and `atomic-window.mjs` against the resolved 1.0.2 copy read ~6.9 k good
and zero zero-byte/unparseable/empty per reader. 1.1.0: `auth-storage.js`
byte-identical to 1.0.2 (auth chunk now `chunk-MXTZIDYW.js`), stored diff
byte-identical, and the harness against the resolved 1.1.0 copy read ~7.1 k
good and zero of everything else per reader. 1.3.0: upstream added a
Windows-only `EPERM` lock retry, shifting the hunks 5–12 lines (re-derived,
content unchanged); auth chunk `chunk-5GTPJSRI.js`; the harness against the
resolved 1.3.0 copy read ~6.9 k good and zero of everything else per reader.
1.5.1: hunks moved one line (re-derived, content unchanged); auth chunk
`chunk-4KSTFUIK.js`; the harness against the resolved 1.5.1 copy read ~9.9 k
good and zero of everything else per reader.
1.6.1: the stored diff applied at zero offset (unchanged); auth chunk
`chunk-DPMEYYP2.js`; the harness against the resolved 1.6.1 copy read ~10.1 k
good and zero of everything else per reader.
1.10.0: the stored diff applied at zero offset (unchanged); auth chunk
`chunk-SZMATOSV.js`; the harness against the resolved 1.10.0 copy read ~9.6–9.9 k
good and zero of everything else per reader.
1.11.0: the stored diff applied at zero offset (unchanged); auth chunk
`chunk-HUTWQTHQ.js`; the harness against the resolved 1.11.0 copy read ~9.9–10.4 k
good and zero of everything else per reader.

## 0003 — configurable idle cache-warming horizon (`PI_CACHE_WARMING_IDLE_MAX_MS`)

**Problem.** With `"cacheWarming": "idle"`, pi re-sends a thread's last
request with a one-token cap shortly before its prompt cache expires, but only
within a hard 30-minute idle horizon (`MAX_IDLE_WARMING_AGE_MS`). A 1-hour cache
refreshes at 54 minutes (90% of the TTL), so with stock pi it is **never**
idle-warmed: the turn settles and the warmer stops at once with "30-minute idle
safety limit reached". Loom wants 1-hour root threads kept warm past the hour.

**Fix.** Since 1.5.1 the horizon is pi-ai's exported
`CACHE_WARMING_MAX_IDLE_AGE_MS`; the patch leaves pi-ai alone and has its one
consumer, `CacheWarmer`, read `__loomIdleWarmingMaxMs()` instead:
`Number(process.env.PI_CACHE_WARMING_IDLE_MAX_MS) || CACHE_WARMING_MAX_IDLE_AGE_MS`,
evaluated at each deadline check, so it is set per pi process. (A function,
not a module constant, because in the bundle the default is an import from
pi-ai's chunk that an esbuild chunk cycle could leave uninitialised.) Unset,
empty, `0` or non-numeric all mean stock behaviour. The idle stop reason names
the configured horizon (`"90-minute idle safety limit reached"`) instead of the
hard-coded 30 minutes; unset, the text is unchanged. Loom's session composer
sets the variable for 1-hour roots only. pi's "cache refresh deadline missed"
and "conversation context changed" guards still apply to every ping. pi's
economics gate does too, except that Loom's extension (`cacheWarmingGate`)
answers `warm` to a 1-hour root's idle decision: pi prices a miss at the
5-minute write rate, which would skip the ~54-minute ping for most contexts.

**How the horizon counts, in pi 1.1.0–1.11.0** (`dist/core/cache-warmer.js`; 1.5.1 moved the constants and delay helper into pi-ai unchanged):

- Idle age is measured from `run.startedAt`, the moment the **last real
  session request was dispatched** (`CacheWarmer.start`, called from the
  agent's `streamFn` before each request — so in a tool loop it is the last
  request of the turn, not the user's message, and not the turn's end). Warm
  pings never move it.
- A ping is scheduled at `nextWarmAt = now + delayMs` (`delayMs` =
  `min(0.9 × TTL, TTL − 10 s)` = 54 min for a 1-hour cache), measured from the
  request's dispatch for the first ping and from the end of the previous ping
  for later ones.
- It is **dropped** when `nextWarmAt > startedAt + horizon` (strict `>`), or when
  `now >= startedAt + horizon`. So a ping is kept iff it falls at or before the
  horizon.

For a 1-hour cache that gives pings at ≈ 54, 108, 162 … minutes, each kept
while ≤ the horizon: 0 pings below ~54 min, **exactly one for a horizon between
~55 and ~107 minutes** (90 min = `5400000` is Loom's choice — the cache then
lives to ≈ 114 min), two up to ~161 minutes, three for 3 hours. (Exactly
54 min, `3240000`, schedules the ping only because the first schedule runs in
the same millisecond as the dispatch; do not rely on it.)

**Free check against the bundle.** No live model is needed: run the resolved
`bin.pi` in RPC mode with an isolated `PI_CODING_AGENT_DIR` whose
`settings.json` is `{"cacheWarming":"idle"}`, `PI_CACHE_RETENTION=long`, and a
throwaway extension registering a fake provider (custom `streamSimple`
returning a canned 200 k-token cache-write usage; model `promptCache: { short:
300, long: 3600 }`), under a `node --import` preload that runs `Date.now` and
`setTimeout` 400× fast. Send one `prompt`, then idle ~200 virtual minutes and
count the provider calls with `maxTokens: 1` (also visible as `cache_warm`
`entry_appended` events). On 1.1.0: unset → no ping; `5400000` → one ping at
+54.0 min; `10800000` → pings at +54.0, +108.0, +162.1 min. The
`/session`-equivalent status from the readable tree's `CacheWarmer` right after
the turn settles reads `Inactive (30-minute idle safety limit reached)` unset
and `Decision in 54m (… -> warm)` with `5400000`.

Files: `dist/core/cache-warmer.js` (plus the bundle: three anchors in the CLI
chunk, `chunk-MQWENWES.js` on 1.11.0 — each idle-deadline read once, the stop
reason twice — and the `__loomIdleWarmingMaxMs` header). On 1.3.0 through 1.11.0 the
0004 harness's `REPRO=off` run doubles as the 0003 check: one ping at +54.0
with `5400000` on the patched bundle, none on stock.
Upstreamable as a setting rather than an env var.

## 0004 — idle cache warming survives pi's post-turn message rebuild

**Problem.** With `"cacheWarming": "idle"`, every idle ping in a Loom pi
stopped with "conversation context changed"; only mid-run pings were ever sent.
Before each refresh pi checks the request is still current
(`cacheContextIsCurrent`, `dist/core/sdk.js`): same model, and every message
of the warmed request still at the same index of `agent.state.messages`,
compared **by object identity**. But after every turn `_commitBoundaryDrafts`
→ `_refreshFinalizedContext` (`dist/core/agent-session.js`) replaces
`agent.state.messages` with the session projection whenever any extension
handles `turn_end`, and the projection rebuilds custom messages (and summaries)
as new objects carrying the persisted entry's timestamp. Same content, new
objects, so the warmed run is never current once the turn settles. Carl's
global pi packages always register `turn_end` and add custom messages, so in
production all 248 `cache_warm` pings after idle warming was turned on were
mid-run.

**Fix.** A message counts as current if it is the same object, or its JSON with
`timestamp` blanked is equal (`sameRequestMessage`). The warm request's bytes
depend on content, not identity, and no pi-ai provider sends message
timestamps (the rebuilt custom message's timestamp is the entry's persistence
time, which can differ from the in-memory one by milliseconds). It stays
cheap: identical objects short-circuit, so only the rebuilt messages are
serialised, once per warming decision. A real change — an edited or compacted
prefix, a different model — still fails the check.

**Free check** (`/home/Carl/scratch/prompt-cache-idle-gap/pi-0004-harness/`:
the 0003 harness plus `repro.ts`, an empty `turn_end` handler and one custom
message per turn; `PI_ROOT=<pi root> node run.mjs <label> [compactAtMin]`).
For the "without 0004" run, copy the resolved package and replace the copy's
`node_modules` with a symlink to the `.pnpm/<package>/node_modules` directory
it came from; otherwise extensions fail to load with `Cannot find module 'jiti'`.
1-hour fake provider, `PI_CACHE_WARMING_IDLE_MAX_MS=5400000`, 100 idle virtual
minutes. On 1.1.0: without 0004, repro → no ping (control with `REPRO=off` →
one ping at +54.0); with 0004, repro → one ping at +54.0 and a `cache_warm`
entry; with 0004 and a compaction at +20 (`AGENT_DIR=agentdir-compact`) → no
ping. 1.3.0, 1.5.1, 1.6.1, 1.10.0 and 1.11.0 reproduce all four results (the "without 0004" runs on
the patched bundle with only the 0004 anchor reverted).

Files: `dist/core/sdk.js` (plus the bundle: one anchor in the CLI chunk,
`chunk-MQWENWES.js` on 1.11.0, and the `__loomSameRequestMessage` header).
Upstream issue drafted at `/home/Carl/scratch/prompt-cache-idle-gap/pi-upstream-issue.md`.

> Note: `pnpm patch` byte-compares the whole package, so
> `patches/@earendil-works__pi-coding-agent@<version>.patch` is ~0.6 MB — the
> edited minified chunk lines dominate it. The readable diffs in this directory
> are the reviewable form of the same change.
