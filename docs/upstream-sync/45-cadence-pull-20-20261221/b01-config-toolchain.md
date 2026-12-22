## Appendix B.1: config, manifests, lockfile and toolchain (9 files, 53 hunks, 52 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

**Owner: S1 lead, opening.** The lead resolves this zone first, makes the two unmarked manifest edits below before anything installs (DL-4008, DL-4009), takes the lockfile and runs `vp i` until it is stable before the four S1 lanes (core, pi, web, platform) start. Decision-log rows the lead writes beyond the allocated ones take numbers from DL-4070 to DL-4089. The ordered steps are at the end of this file. **Gate 1 reads 4 rows here** (hunk rows; no unmarked edit is a read): the root `package.json` hunk, both `vite.config.ts` hunks (@912 is DL-4010) and the `scripts/dev-runner.ts` hunk.

**Headline.** Every conflict hunk here is a union or a rename (Rule E); nothing needs Carl. **The one thing that would stop S1 cold is outside the markers, and it is last pull's trap again:** `pnpm-workspace.yaml` merged silently with `protobufjs: false` twice under `allowBuilds` (trial l.29, Loom's, for pi's transitive SDKs; l.35, upstream's, from #61862, which made upstream depend on pi itself). Both YAML parsers refuse the file (`yaml`: "Map keys must be unique at line 35"; `js-yaml`: "duplicated mapping key (35:3)", measured on the trial file with both hunks resolved), so `vp i` cannot read the workspace until Loom's line goes (DL-4008). **Upstream now pins the same pi Loom bundles:** #61862 (21 Dec) adds `"@earendil-works/pi-coding-agent": "1.10.0"` as a type-only devDependency of `packages/provider-pi`, the version Loom's catalog already pins (#729), so Loom's pi patch (`patches/@earendil-works__pi-coding-agent@1.10.0.patch`, byte-identical to `HEAD`) applies to the one resolved pi and no version is in dispute. The side effect is a silently merged `packages/provider-pi/package.json` that lists pi in both `dependencies` (Loom's) and `devDependencies` (upstream's); pnpm 12.26.0 accepts that (scratch probe: `dependencies` wins, no warning), and the lead deletes upstream's line so the two cannot drift (DL-4009). **The merge drops no Loom dependency, override or patch:** all 197 Loom-added lines in the eight Loom-touched manifests (seven `package.json` files and `pnpm-workspace.yaml`; Appendix A's recipe, which Appendix E R3 and §8.2 also count) are in the trial tree (the pi catalog and patch lines, `@tabler/icons-react` and `jsdom` only inside the markers); the resolved workspace names 53 patch files and `patches/` holds exactly those 53; Loom's three patches (`pi-coding-agent@1.10.0`, `@ff-labs/fff-node@0.11.0`, `@pierre/diffs@1.7.0-beta.4`) are byte-identical to `HEAD` and upstream touched none of them; DL-3511's `onnxruntime-node` override is intact at trial l.237 to 238. **Toolchain: nothing moves.** Node 26.14.0, pnpm 12.26.0, vite-plus 1.9.0 (Vite core 8.4.0), `@vitest/browser` 5.1.2, `@effect/tsgo` 0.76.2, knip 6.53.0 and Effect 4.2.0 are the same at `$B`, `HEAD` and `$U`; the host already runs Node 26.14.0 and pnpm 12.26.0.

### Paths in this zone
- `apps/web/package.json` · 2 hunks · 0 · [1/1c@47] [2/1c@114]
- `knip.jsonc` · 1 hunk · 11 · [19/4c@207]
- `package.json` · 1 hunk · 0 · [3/1c@14]
- `packages/client-runtime/package.json` · 1 hunk · 0 · [3/7c@59]
- `packages/shared/package.json` · 1 hunk · 0 · [19/3c@417]
- `pnpm-lock.yaml` · 42 hunks · 0 · take upstream's whole
- `pnpm-workspace.yaml` · 2 hunks · 6 · [12/9c@41] [4/2c@311]
- `scripts/dev-runner.ts` · 1 hunk · 14 · [1/1c@839]
- `vite.config.ts` · 2 hunks · 21 · [4/1c@381] [31/1c@912]

None of the nine leaves the conflict set if PR #727 lands first (`.artifacts/pull20-measure/pr727/unmerged.txt` lists all nine); "If #727 lands first" below says which lines around them change.

### Per-hunk doctrine

#### `pnpm-lock.yaml` (42 hunks, 0 `loom:` lines)
Upstream's week (33 commits touch it): Nitro UI 0.4.0 to 0.6.1 (#56676), `@clerk/*` (#55499), alchemy 2.0.0-beta.88 and `@alchemy.run/aws` for the new `infra/state-key` (#56694, #56763), General Translation samsara.21 (#54122), `expo-camera` 58.0.14 (#56216), `@pierre/trees` patch (#59329), `culori`, `jszip`, `@pierre/icons` and `packages/terminal-ghostty` (#58484), pi 1.10.0 with `typebox` 1.3.27 and `protobufjs` (#61862), electron 44.12.2, workerd 1.20261117.1.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| all 42 | many | every bump | Loom's resolved deps: pi 1.10.0's patch hash, `@huggingface/transformers` 4.3.0 with `onnxruntime-web`, the web MDX set (`@mdx-js/mdx`, `remark-mdx`, `remark-frontmatter`, `recma-*`), `@tabler/icons-react`, `zod` 3, `@types/mdast`, the `@types/hast` 3.0.5 and `onnxruntime-node` overrides, Loom's `@ff-labs/fff-node` and `@pierre/diffs` patch hashes | take upstream (§8.2 **Lockfile**, DL-1220) | After every other B.1 hunk and both unmarked edits below: `git checkout --theirs pnpm-lock.yaml`, then `vp i` until a pass leaves it byte-identical. Never hand-merge. Pass 1 should change it only by Loom's dependencies (the list in "Loom side"; `google-auth-library` and `jsdom` are already in upstream's lockfile), pi moving from `devDependencies` to `dependencies` in the `packages/provider-pi` importer, and three patch hashes that must come out equal to `HEAD`'s: `@earendil-works/pi-coding-agent@1.10.0` `6a567671…`, `@ff-labs/fff-node@0.11.0` `669e640e…` (upstream's is `93f62a76…`), `@pierre/diffs@1.7.0-beta.4` `ae28dd3e…` (upstream's is `5eae399a…`); all three files are byte-identical to `HEAD`, and pnpm hashes the file. Expect DL-3551's drift too: a Loom-only dependency missing from upstream's lockfile resolves to the newest version in its manifest range (`minimumReleaseAge: 0`). With the override there is no `onnxruntime-node@1.30` or `onnxruntime-common@1.30` entry. Anything else in that diff is a manifest resolved wrongly | no |

#### `pnpm-workspace.yaml` (2 hunks, 6 `loom:` lines)
Upstream: alchemy beta.88 and `@alchemy.run/aws` (#56694, #56763), `@clerk/*` and the renamed `@clerk/expo-native-components@1.1.3` patch (#55499), `@distilled.cloud/*` rc.23, `@pierre/icons`, `culori`, `jszip`, `@types/culori` (#58484), `expo-camera` override and patch (#56216), `@pierre/trees` override and patch (#59329), the `alchemy` patch dropped (#56694), Nitro UI 0.6.1 patches with `nitro-ui-bundler` and `nitro-ui-runtime` added (#56676), `allowBuilds.protobufjs: false` (#61862), the `minimumReleaseAgeExclude` list re-cut. Loom's delta (`git diff $B HEAD -- pnpm-workspace.yaml`): the pi catalog pair and patch entry (#729), `minimumReleaseAge: 0`, the `@types/hast` and `onnxruntime-node` overrides (DL-3511), and two `allowBuilds` entries for pi's transitive SDKs (`"@google/genai": false` with a three-line comment, `protobufjs: false`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @41 | 12/9c | #56694, #56763, #55499 | Loom's four pi catalog lines (two `# loom:` comments, `"@earendil-works/pi-coding-agent": 1.10.0`, `"@earendil-works/pi-ai": 1.10.0`) inside base-text alchemy beta.85 and Clerk lines | U | Upstream's nine lines (`@alchemy.run/aws` to `@clerk/electron` 0.1.28) with Loom's four lines, comments included, inserted straight after `"@alchemy.run/test": 2.0.0-beta.88`. Keep both comments as they are (the first still holds: `apps/server` and `provider-pi` depend on it). Loom's catalog pin does a job upstream's exact devDependency pin does not: one version for `apps/server`, `provider-pi` and `evals`, kept equal to pi-ai | no |
| 2 @311 | 4/2c | #55499, #56694 | Loom's two pi patch lines (`# loom: pi-coding-agent patch (fork-only dependency)` and the `@earendil-works/pi-coding-agent@1.10.0` entry) between base-text Clerk and alchemy patch lines | U | Upstream's two lines with Loom's pair straight after the `@clerk/expo-native-components@1.1.3` line. Reword the comment, which #61862 made false: `# loom: Loom's patch to the pi it bundles; upstream pins the same version as a type-only devDependency of provider-pi.` | no |

#### `package.json` (1 hunk, 0 `loom:` lines)
#57576 adds `html-render:generate` (#61881 widened what it bundles) and an upstream dev tool adds `dev:fake-github`. `html-render:generate` merged outside the markers; `dev:fake-github` is the hunk. `check`, `check:changed`, `build`, `test`, `prepare`, `engines` and `packageManager` are unchanged from `$B` to `$U`.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @14 | 3/1c | `dev:fake-github` (`scripts/dev-fake-github.ts`) | `dev:seed`, `dev:seed:verify`, `dev:fake-hub` | U | Loom's three lines, then `"dev:fake-github": "node scripts/dev-fake-github.ts",`. `dev:fake-hub` (Loom's fake model proxy) and `dev:fake-github` are different tools. Loom's `cockpit`, `cockpit:build`, `loom-evals` and `ship` merged silently | reads (dropping Loom's three compiles and loses `vp run dev:seed`, which `AGENTS.md` and the dev-verify recipe name) |

#### `apps/web/package.json` (2 hunks, 0 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @47 | 1/1c | #58484 adds `@t3tools/terminal-ghostty` (the terminal moved into a package) | `"@tabler/icons-react": "^3.44.0",` (MDX plan block icons) | U | `"@t3tools/terminal-ghostty": "workspace:*",` then `"@tabler/icons-react": "^3.44.0",` (key order: `@t3…` sorts before `@ta…`) | no |
| 2 @114 | 2/1c | #54122 bumps `gt` | base-text `"gt": "3.0.0-samsara.16"` and Loom's `"jsdom": "^30.0.1"` | U, take upstream's `gt` | `"gt": "12.0.0-samsara.21",` then `"jsdom": "^30.0.1",`. Keeping the base-text `gt` would pin the old General Translation major beside packages on samsara.21. `jsdom` serves the jsdom allow-list in root `vite.config.ts` l.11 to 24 (12 tests; 6 if #727 lands) | no |

#### `packages/client-runtime/package.json` (1 hunk, 0 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @59 | 3/7c | #58484 adds `./relative-time` and `./weekday-label` | `./unanchored-file-references` → `src/unanchoredFileReferences.loom.ts` | U | Loom's three lines, a `},`, then upstream's seven lines; the shared `},` after the markers closes upstream's block. All three source files exist in the trial. Keep every Loom export key: upstream removed none from this file this week (`comm -23` of the `exports` keys at `$B` and `$U` is empty), so nothing of Loom's is displaced. Loom's own relative-time callers move to upstream's `./relative-time` under DL-4027 (S1 web lane for web files, S1 platform lane for phone files), not here | no |

#### `packages/shared/package.json` (1 hunk, 0 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @417 | 19/3c | adds `./questionAnswers` | five Loom exports: `./planCommentAnchor.loom`, `./documentViewerBridge.loom`, `./documentQuery.loom`, `./reviewAuthorship.loom`, `./scriptUsageTag` | U | Loom's nineteen lines, a `},`, then upstream's three; the `},` after the markers closes upstream's block. All six source files exist in the trial; no key is duplicated (checked with a duplicate-key JSON parse of the union). Keep every Loom export key: upstream removed none from this file (`comm -23` of the `exports` keys at `$B` and `$U` is empty) | no |

#### `vite.config.ts` (2 hunks, 21 `loom:` lines in the file)
#58982 lifted the inline `no-untranslated-copy` override into an exported `untranslatedCopy` constant (trial l.314 to 332), which the new `vite.i18n-audit.config.ts` imports so `vp run i18n:untranslated` lints with the same list. #54122 added the `packages/shared/src/testing/i18n.ts` setup file (`initializeGT`). #56221 and #58484 changed lint and test config; `s2-lint-conformance.md` covers them. Loom's other lines merged silently and are all present (26 lines containing `loom` at `HEAD` and in the trial, none missing): the jsdom allow-list (l.11 to 24) and its two `excludeFiles` (l.650, l.659), the mock-ban allow-list import (l.8 to 9) and `excludeFiles: [...legacyMockSoupAllowlist, ...loomMockSoupAllowlist]` (l.639, DL-3508; all 40 paths in `legacy-mock-soup-allowlist.loom.json` exist in the trial), the fmt ignores (l.421, l.428), the workstream registration block (l.715).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @381 | 4/1c | #54122 `testing/i18n.ts` setup file | `// loom: agent shells' commit trailers stay out of tests.` and the `agentEnv.loom.ts` setup file | U | Loom's four lines, then upstream's `i18n.ts` line. `agentEnv.loom.ts` deletes `LOOM_THREAD_ID` and `PI_SESSION_ID` so code under test does not commit with an agent's trailers; nothing upstream does that (upstream's `gitEnv.ts` and `providerEnv.ts` are unchanged this week) | reads (taking upstream's line alone compiles and lets tests sign commits as the agent) |
| 2 @912 | 31/1c | #58982 `untranslatedCopy` (DL-4010) | the whole inline override as at the base, plus Loom's English-only exclusions: `// loom: Loom's own surfaces are English-only (runbook 41 §5.1); upstream's strings stay gated.` and eleven globs (`apps/web/src/loom/**` to `**/*.loom.{ts,tsx}`) | D | Take upstream's `untranslatedCopy,` here. Move Loom's comment and eleven globs, unchanged, to the end of `untranslatedCopy.excludeFiles` (after `"packages/client-runtime/src/rpc/**",`, trial l.329), so the lint pass and the `i18n:untranslated` audit both skip Loom's surfaces. Every glob still matches a file in the trial. Keep upstream's comment above the constant (§8.2 **Translation**). Proof once resolved: `sed -n '/^export const untranslatedCopy/,/^};/p' vite.config.ts | grep -c loom` prints 4 and `grep -c '"t3code/no-untranslated-copy"' vite.config.ts` prints 1 (the trial prints 0 and 2; both run on a scratch copy resolved this way print 4 and 1). Dropping Loom's lines gives 1,257 `no-untranslated-copy` errors in 147 Loom files (measured by S0; §6, "Loom's English-only screens must stay out of the translation lint") | reads (keeping Loom's inline block instead compiles and puts Loom's English back into the audit's count; taking upstream's alone fails `vp run check` on every Loom surface) |

#### `knip.jsonc` (1 hunk, 11 `loom:` lines)
#57576 adds a `packages/shared` workspace entry for the HTML render generator's inputs. Loom's side is four workspace overrides: `packages/provider-pi` ignores pi as a dependency (`bundledPi.loom.ts` resolves it by string), and the three drivers Loom's Pi-only registry never registers (`provider-acp-registry`, `provider-fx`, `provider-kiro`, DL-1816) ignore their unused exports.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @207 | 19/4c | #57576 `packages/shared` entry | four Loom workspace entries | U | Loom's nineteen lines, a `},`, then upstream's four; the `},` after the markers closes upstream's entry. Every file Loom names exists in the trial. Keep Loom's pi `ignoreDependencies` as it is, whatever the S1 pi lane does under DL-4012: `mcpExtension.ts` (#61862) imports pi but nothing imports `mcpExtension.ts` (`mcpExtensionSource.ts` l.128 reads it as text), so under `knip:production` pi is still reached only by `bundledPi.loom.ts`'s string, and under `knip:check`, where tests may reach it, a redundant ignore is silent (`--no-config-hints`, `scripts/knip-check.ts` l.164) | no |

#### `scripts/dev-runner.ts` (1 hunk, 14 `loom:` lines in the file)
#59685 reserves an explicit server port when the runner picks a web port: the boolean `hasExplicitServerPort` became `explicitServerPort: number | undefined`, and every use in the file merged to the new name (trial l.575 to 630). Loom's delta discards a busy `--port` instead of binding it (`resolveRequestedPort`, l.758 to 779): `effectivePort` is the requested port when free, otherwise `undefined` and the runner falls back to offset scanning. Loom's port-scoped dev home, memory and seed lines merged silently and are all present.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @839 | 1/1c | #59685 | `hasExplicitServerPort: effectivePort !== undefined, // loom` | E | `explicitServerPort: effectivePort, // loom` (upstream's name, Loom's value). Upstream's `input.port` would reserve, and bind, a port Loom has just found busy, while l.870 still passes `effectivePort` | reads (`input.port` compiles and silently reverses Loom's busy-port fallback) |

### Silently merged files in this zone Gate 2 should read
- `pnpm-workspace.yaml`: the duplicate `protobufjs` key (S1 edit row 1). Every one of Loom's lines is present: the pi catalog and patch (in the markers), `minimumReleaseAge: 0` (l.143 to 146), the `@types/hast` override and DL-3511's `"@huggingface/transformers>onnxruntime-node": 1.31.1` (l.230 to 238). DL-3511 still applies: Loom's transformers is still 4.3.0 (pins `onnxruntime-node` 1.30.0) and upstream's `apps/server` still depends on 1.31.1. `minimumReleaseAgeExclude` changes stay inert under Loom's `minimumReleaseAge: 0`.
- `packages/provider-pi/package.json` (3 `loom` commits, #50768 and #61862 upstream): pi in both `dependencies` (Loom's `catalog:`) and `devDependencies` (upstream's `1.10.0`) (S1 edit row 2). Loom's five extra `exports` entries and upstream's `./server/driver` merged cleanly.
- `scripts/check-changed.ts` (8 upstream commits): Loom's switch is intact (`// loom: off…` and `const runI18n = false;`, trial l.650 to 651; DL-3013, §8.2 **`check:changed`'s i18n step stays off**). New since `$B`: an "HTML preview assets" step (`vp run html-render:generate --check`, l.690 to 691) whenever `@t3tools/shared` is affected or the generator changes. Loom never edited `packages/shared/src/htmlRender*`, so the committed `assets.generated.ts` matches its sources and the step passes.
- `third-party-licenses.config.json`: parses, no duplicate key; Loom's pi notices (l.721 to 760) stand, upstream lists no pi package.
- `scripts/lib/cli-external-packages.ts`: #59328 skips repeated names; Loom's `"onnxruntime-"` prefix (l.32 to 36) still covers upstream's two `onnxruntime-*` names. Harmless, leave both.
- `evals/package.json`, `apps/server/package.json`: every Loom line present; every trial manifest parses with no duplicate key and no package in two dependency sections except provider-pi's pi.

### Unmarked files S1 must edit

| File | Line (trial) | Edit |
| --- | --- | --- |
| `pnpm-workspace.yaml` | 14 to 17, 29 | **Before any install.** Delete Loom's `protobufjs: false` (l.29): upstream's identical line (l.35, #61862) does the job, and the duplicate stops `vp i`. Also delete Loom's three-line comment (`# pi transitive SDKs ship pre-built dist…`) and `"@google/genai": false` (l.14 to 17): `@google/genai` 3.6.1, the only version in either lockfile, has no install script (its `package.json` declares none), so the entry is inert, and with protobufjs now upstream's, Loom's `allowBuilds` delta goes to zero (Superseded, DL-4008). If a later pi brings a dependency with an unapproved build script, pnpm stops the install by name and the entry comes back then. Check: the `yaml` parse recipe below exits 0 |
| `packages/provider-pi/package.json` | 58 | Delete upstream's `"@earendil-works/pi-coding-agent": "1.10.0",` from `devDependencies`. Loom's `"@earendil-works/pi-coding-agent": "catalog:"` in `dependencies` (l.51) stays: `bundledPi.loom.ts` resolves the bundled pi at run time, so it is a runtime dependency, and the catalog keeps one version workspace-wide. Left in place, upstream's exact pin would silently diverge from the catalog at Loom's next pi bump. JSON cannot carry a marker (§8.2 **Files that cannot carry a `// loom:` marker**); DL-4009 records the deletion. Check: the manifest recipe below exits 0 |

### Left for the integration tracks (S2)
- **S2a, knip.** `vp run knip:check` after the install; expect it clean. Loom's `provider-pi` pi `ignoreDependencies` stays (knip row above).
- **S2b, `packages/terminal-ghostty`.** A new workspace package (#58484 moved the Ghostty terminal out of `apps/web`; source only, with `src/vendor/ghostty-vt.wasm` 774 KB and a 1.2 MB Nerd Font). The deploy's web build bundles it through `apps/web`'s import; no build step is added.
- **S3, `check:changed`.** S3's one-file `vp run check:changed HEAD` run now includes the HTML preview assets step when the file is under `packages/shared`; it should pass, and still show no i18n step.
- **S3, the deploy build.** `~/loom-releases/deploy.json` builds `pnpm exec vp run --filter t3 build`; `t3`'s build task still depends only on `@t3tools/web#build` at `$U` (`apps/server/vite.config.ts` l.96 to 99), so the deploy still builds the server and web only (§8.2 **Deploys build only the server and web app**). Under DL-4012 the server build reads `packages/provider-pi/src/server/mcpExtension.ts` into the bundle at build time (`apps/server/vite.config.ts` `define`), which a full checkout has.

### If #727 lands first
No hunk here changes. Around them: the jsdom allow-list in `vite.config.ts` drops to six entries and `legacy-mock-soup-allowlist.loom.json` to 25; `knip.jsonc` gains a `planLint.ts` entry under `apps/web`; `scripts/dev-runner.ts` stops exporting `resolveRequestedPort` (its test goes). Re-run the duplicate-key and patch checks as written; they do not depend on #727.

### The S1 lead's opening, in order

Every command runs from the worktree root, `/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-8790e70c2a81d0da`.

1. `df -h / /mnt/fast`: stop if `/` has under 15 GB free (§12).
2. `git fetch origin`, then `git ls-remote origin refs/heads/main` and `git rev-parse origin/main` print the same sha (if they differ after the fetch, stop: the local ref is stale, see §1's note on ref locks); `git cat-file -t a2c6aa2394b46c8830c8734fe9123af3617a30bf` prints `commit`. No fetch of `upstream`.
   - **If `origin/main` is still `afeeac241a2`:** go to step 3.
   - **If it moved:** `git merge --no-ff origin/main` (never a rebase), a DL row naming what came in, then: if a merged PR touched a conflicted path (compare `git diff --name-only afeeac241a2 origin/main` with Appendix B), re-make the trial worktree as below and check the conflict set against it before going on.
   - **If PR #727 has landed (DL-4007):** the conflict set is the 125 paths of `.artifacts/pull20-measure/pr727/unmerged.txt` and the zone files' "if #727 has landed" clauses apply. Re-make the trial worktree so the zone files' reference tree matches: `T=/home/Carl/.t3/cockpit/worktrees/loom/t3-42fbcd96-pull20-trial; git worktree remove --force "$T" && git worktree add --detach "$T" origin/main && (cd "$T" && git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff a2c6aa2394b46c8830c8734fe9123af3617a30bf; git diff --name-only --diff-filter=U | sort | diff - <(sort "$OLDPWD/.artifacts/pull20-measure/pr727/unmerged.txt"))` prints nothing (not run in S0 in this form: S0's second trial used the script beside that file, in its own worktree).
3. The merge command (§1): `git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff a2c6aa2394b46c8830c8734fe9123af3617a30bf`.
4. `git diff --name-only --diff-filter=U -- . ':!.repos' | wc -l` prints 139 (125 if #727 landed); otherwise stop and compare with Appendix B.
5. `pnpm-workspace.yaml`: the unmarked edit (row 1: delete l.14 to 17 and l.29), then hunks 1 and 2.
6. Parse it (exit 0, no output):
   `node -e 'const Y=require("./node_modules/.pnpm/node_modules/yaml");const d=Y.parseDocument(require("fs").readFileSync(process.argv[1],"utf8"));for(const e of d.errors)console.log(e.message.split("\n")[0]);process.exit(d.errors.length?1:0)' pnpm-workspace.yaml`
   (it uses the pre-merge install's `yaml`; on the trial with both hunks resolved and l.29 kept it prints "Map keys must be unique at line 35, column 3:" and exits 1).
7. The four manifest hunks (`package.json`, `apps/web/package.json`, `packages/client-runtime/package.json`, `packages/shared/package.json`) and the provider-pi edit (row 2).
8. `vite.config.ts`, `knip.jsonc` and `scripts/dev-runner.ts`. They must be marker-free before the install: the root `prepare` script runs `vp config --no-agent` after it.
9. Manifest check, exit 0 and no output (no unparsable file, no duplicate key, no package in two dependency sections):
   ```
   git ls-files -- '*package.json' ':!.repos' | python3 -c '
   import sys,json
   bad=0
   for f in sys.stdin.read().split():
       def hook(pairs,f=f):
           global bad
           ks=[k for k,_ in pairs]
           for k in {k for k in ks if ks.count(k)>1}: print("duplicate key",f,k); bad=1
           return dict(pairs)
       try: j=json.load(open(f),object_pairs_hook=hook)
       except Exception as e: print("unparsable",f,e); bad=1; continue
       secs=[s for s in ("dependencies","devDependencies","optionalDependencies") if s in j]
       for k in {k for s in secs for k in j[s]}:
           inn=[s for s in secs if k in j[s]]
           if len(inn)>1: print("in two sections",f,k,inn); bad=1
   sys.exit(bad)'
   ```
   Patch check, no output: `comm -3 <(grep -oE "patches/[^ \"']+\.patch" pnpm-workspace.yaml | sort -u) <(ls patches/*.patch | sort)`.
   No markers left in the zone: `grep -l '^<<<<<<<\|^>>>>>>>' package.json apps/web/package.json packages/client-runtime/package.json packages/shared/package.json pnpm-workspace.yaml vite.config.ts knip.jsonc scripts/dev-runner.ts` prints nothing.
10. `git add` the eight resolved files and `packages/provider-pi/package.json`.
11. `git checkout --theirs pnpm-lock.yaml`.
12. `vp i` under `bg_start` (pass 1 downloads about 0.9 GB, below; last pull's from-store install took 64 s). Then `sha256sum pnpm-lock.yaml`, `vp i` again, `sha256sum pnpm-lock.yaml`; repeat until two passes print the same sum.
13. Check the result:
    - Loom's three patch hashes equal `HEAD`'s (no output): `P="^  '@(earendil-works/pi-coding-agent|ff-labs/fff-node|pierre/diffs)@[^']+': [0-9a-f]{64}$"; diff <(git show afeeac241a2:pnpm-lock.yaml | grep -E "$P") <(grep -E "$P" pnpm-lock.yaml)`.
    - `grep -c "onnxruntime-node@1.30" pnpm-lock.yaml` prints 0; `ls node_modules/.pnpm | grep '^onnxruntime-node@'` lists only 1.31.1 (delete orphan 1.30 directories as DL-3552 did, if the pre-merge store left any).
    - The install log shows every patch applied and no `ERR_PNPM`; the `git diff --stat pnpm-lock.yaml` against upstream's (`git diff a2c6aa2394 -- pnpm-lock.yaml`) holds only what the lockfile row lists. A DL row in the lead's range (DL-4070 to DL-4089) for anything else.
14. `git add pnpm-lock.yaml`. `git diff --name-only --diff-filter=U -- . ':!.repos'` lists Appendix B's other zones' paths and nothing of B.1. Then `mkdir -p .artifacts/pull20-s1/resolved`, read `subscription_usage`, and the four S1 lanes start.
