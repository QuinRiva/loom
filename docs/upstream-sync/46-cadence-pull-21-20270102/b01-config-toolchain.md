## Appendix B.1: config, manifests, lockfile and toolchain (14 files, 52 hunks)

Read with section 7 (the rules), section 8 (the rulings) and section 5 (`05-toolchain-migrations.md`: the Node recipe every session uses). Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

**Owner: S1 lead, opening.** The lead resolves this zone first, takes the lockfile and installs until it is stable, and only then starts the lanes. The ordered steps are at the end of this file. **Gate 1 reads 7 rows here**: the `apps/web` scripts hunk, the `evals` hunk, the `provider-pi` hunk, the second `@pierre/diffs` patch hunk, `check-changed.ts`, `dev-runner.ts` and `vite.config.ts`. Every one has a scripted proof.

**Headline.** Nothing here needs Carl, and nothing silently merged would stop the install: the trial `pnpm-workspace.yaml` has no duplicated key once its one hunk is resolved, no manifest lists a package in two sections after the steps below, every `catalog:` reference has a catalog entry, every `file:` tarball exists, and the workspace names 63 patch files where `patches/` holds exactly those 63 (all checked on the trial). Four things are not mechanical:

1. **The thousand-line `exports` conflicts are a change of notation.** #62970 (22 Dec) rewrote every entry of every package's `exports` map from `{"types": "./src/x.ts", "import": "./src/x.ts"}` to `"./src/x.ts"`. Loom only ever added keys. So a 40-line script takes upstream's file and adds Loom's keys back in the new notation (DL-4530). It resolves all six conflicted manifests and the contracts one at once, and was run on the trial: 20 Loom subpaths survive in `client-runtime`, 13 in `shared`, 5 in `provider-pi`.
2. **Loom's test setup line follows moved code.** The 40-line side of the `vite.config.ts` hunk is base text that #68871 moved to a new file, `vite.package.config.ts`, which has no marker. Loom's one line in it, the setup file that stops tests signing commits as the agent, must be added there by hand (DL-4534).
3. **Upstream's package test scripts are gone, and keeping one is an error.** `test` became a task in `vite.config.ts`; Vite+ refuses a task name that is also a `package.json` script ("but not both", its `docs/guide/run.md`). Loom's side of four hunks still shows the old `"test"` script. It is base text, not Loom's, and goes (DL-4531).
4. **The contracts package has no root export any more, and Carl's Slack bridge imports the root** (DL-4536, below). The bridge runs on the cockpit from a symlink into the running release's `packages/contracts`, and every pull since 15 recorded that it uses `from "@t3tools/contracts"`. Without a root export it stops with `ERR_PACKAGE_PATH_NOT_EXPORTED` when it restarts at the switch. The lead keeps Loom's old barrel under a Loom name as the package's root export.

### Paths in this zone

- `apps/server/package.json` · 2 hunks · [3/1c@42] [2/1c@81] · script
- `apps/web/package.json` · 2 hunks · [2/0o@13] [3/2c@114] · script
- `evals/package.json` · 1 hunk · [6/1c@16] · script
- `packages/client-runtime/package.json` · 1 hunk · [1047/333c@25] · script
- `packages/provider-pi/package.json` · 1 hunk · [43/5c@6] · script
- `packages/shared/package.json` · 1 hunk · [843/213c@14] · script
- `patches/@pierre__diffs@1.7.0-beta.4.patch` · 2 hunks · [1/1c@99] [15/28c@476] · script
- `pnpm-lock.yaml` · 36 hunks · upstream's whole, then the install
- `pnpm-workspace.yaml` · 1 hunk · [5/0o@42]
- `knip.jsonc` · 1 hunk · [6/6c@131]
- `scripts/check-changed.ts` · 1 hunk · [2/6c@664]
- `scripts/dev-runner.ts` · 1 hunk · [4/8c@350]
- `scripts/dev-runner.test.ts` · 1 hunk · [13/11c@314]
- `vite.config.ts` · 1 hunk · [40/1c@350]

Also touched by the lead, with no marker: `packages/contracts/package.json`, `packages/contracts/src/slackBridge.loom.ts` (new), `vite.package.config.ts`.

### Per-hunk doctrine

#### The manifests: `apps/server`, `apps/web`, `evals`, `packages/client-runtime`, `packages/provider-pi`, `packages/shared` (8 hunks)

Upstream: #62970 (exports notation), #64051 (contracts), #63181, #63523, #63599, #63812 and #63949 (package `test` scripts became cached tasks), #63729 (Cursor SDK 1.7.0), #44856 (`ffi-rs` 1.3.7), #59024 (General Translation 12.0.0 stable), #65247 (`oxc-transform-react`), #64534 (the new `packages/provider-copilot`). Neither map is generated and there is no generator; neither side is sorted. Every line Loom adds is a whole new key, except one deletion (upstream's pi pin in `provider-pi`, DL-4537).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `apps/server` 1 @42 | 3/1c | #63729 | `@earendil-works/pi-ai`, `@earendil-works/pi-coding-agent` (`catalog:`) beside base-text Cursor SDK 1.5.5 | U | Script. Upstream's `"@cursor/sdk": "1.7.0"` and Loom's two pi lines | no (a missing one fails the type check) |
| `apps/server` 2 @81 | 2/1c | #44856 | `"google-auth-library": "10.9.1"` beside base-text `ffi-rs` 1.3.2 | U | Script. Upstream's `"ffi-rs": "1.3.7"` and Loom's line. `@huggingface/transformers` merged on its own and the script keeps it | no |
| `apps/web` 1 @13 | 2/0o | #63599 | `"lint:plan"`; the `"test"` line under it is base text | U, drop base text | Script. Keep `lint:plan`, drop `test` (DL-4531) | reads (dropping `lint:plan` compiles; the plan, recap and explainer skills run it) |
| `apps/web` 2 @114 | 3/2c | #59024, #65247 | `"jsdom": "^30.0.1"` beside base-text `gt` and `oxc-transform-react` | U | Script. Upstream's two versions and Loom's `jsdom` | no |
| `evals` 1 @16 | 6/1c | #63949 | `explainer-density`, `loom-handback`, `loom-handback:regrade`, `review-adjudication`; the `"test"` line is base text | U, drop base text | Script. Keep the four, drop `test` | reads (scripts are not type-checked) |
| `client-runtime` 1 @25 | 1047/333c | #62970 and 106 new upstream subpaths | 20 keys: `./unanchored-file-references`, `./reference-links` and 18 under `./state/loom/` | E | Script. Upstream's map with the 20 in the short form. Upstream removed no key | no (a missing subpath fails the type check; proof 2 checks anyway) |
| `provider-pi` 1 @6 | 43/5c | #62970, #63949 | 5 keys (`./server/adapter`, `./server/rpc`, `./server/mcpInjection`, `./server/mcpExtensionSource`, `./server/loom`); outside the marker, pi as a runtime dependency | E | Script. Also deletes upstream's `"@earendil-works/pi-coding-agent": "1.10.0"` from `devDependencies`: Loom bundles 1.11.0 from the catalog (DL-4537, as DL-4009 last week) | reads (with pi only in `devDependencies` it compiles, and the bundled pi is the unpatched 1.10.0) |
| `shared` 1 @14 | 843/213c | #62970 and 16 new upstream subpaths | 13 keys: `./shipPolicy`, `./t3codeConfig`, `./imagePins.loom`, `./planCommentAnchor.loom`, `./documentViewerBridge.loom`, `./documentQuery.loom`, `./reviewAuthorship.loom`, `./scriptUsageTag`, `./usageWindowId`, `./workstreamGraph`, `./workstreamDependencies`, `./loomSeedFixture.loom`, `./workstreamStart.loom` | E | Script. Upstream removed no key | no (as `client-runtime`) |

**The manifest script** (DL-4530). Save as `.artifacts/pull21-s1/manifests.py` and run from the worktree root. It reads base, Loom and upstream from git, never the working file, so it can be run again at any time; it stops if Loom ever changed a value instead of adding one. It prints 60 `+` and `-` lines (59 additions and the one deletion) and must print no `NO SOURCE` line.

```python
import json, os, subprocess, sys
B, L, U = 'a2c6aa2394', 'origin/main', 'acf6a7af00'
OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
FILES = ['apps/server', 'apps/web', 'evals', 'packages/client-runtime', 'packages/contracts',
         'packages/provider-pi', 'packages/shared']
CONTRACTS = ['composerContext.loom', 'contextUsage.loom', 'loomLink.loom', 'orchestrationV2.loom',
             'plan', 'rpc.loom', 'settings.loom']
raw = lambda r, p: subprocess.check_output(['git', 'show', f'{r}:{p}'], text=True)
# {types: x, import|default: x} becomes x, upstream's form since #62970
short = lambda v: next(iter(v.values())) if isinstance(v, dict) and len(set(v.values())) == 1 else v
text = lambda j: json.dumps(j, indent=2, ensure_ascii=False) + '\n'
for d in FILES:
    f = d + '/package.json'
    base, loom, up = (json.loads(raw(r, f)) for r in (B, L, U))
    assert text(up) == raw(U, f), f'{f}: not plain two-space JSON at U'
    for s in ('exports', 'scripts', 'dependencies', 'devDependencies'):
        x, y, z = base.get(s, {}), loom.get(s, {}), dict(up.get(s, {}))
        for k in x:
            if k not in y and z.pop(k, None) is not None: print('-', f, s, k)
        keys = list(y)
        for i, k in enumerate(keys):
            assert k not in x or x[k] == y[k], f'Loom changed a value: {f} {s} {k}'
            if k in x: continue
            assert k not in z, f'both sides added {f} {s} {k}'
            print('+', f, s, k)
            items, prev = list(z.items()), keys[i - 1] if i else None
            at = list(z).index(prev) + 1 if prev in z else len(items)   # after Loom's own neighbour
            items.insert(at, (k, short(y[k]))); z = dict(items)
        if s.endswith('ependencies'): z = dict(sorted(z.items()))
        if z: up[s] = z
    if d == 'packages/contracts':
        up['exports'] |= {f'./{m}': f'./src/{m}.ts' for m in CONTRACTS}
        up['exports']['.'] = './src/slackBridge.loom.ts'
        up['exports'] = dict(sorted(up['exports'].items()))
    for k, v in up.get('exports', {}).items():
        if not os.path.exists(f'{d}/{v}'): print('NO SOURCE', f, k, v)
    os.makedirs(f'{OUT}/{d}', exist_ok=True)
    open(f'{OUT}/{f}', 'w').write(text(up))
```

Expected results, first 16 characters of `sha256sum`: server `3fb99ef76e947ae4`, web `8a6f7235d9b46b72`, evals `97708260617d2ff1`, client-runtime `1d317cc54d4a3fa5`, contracts `28228d6d9e1ca60e`, provider-pi `f2a29427f32384f3`, shared `26d539f24d930c0c`. They hold while `origin/main` is `70ca769739`; if it moved, read the script's output instead.

#### `packages/contracts/package.json` (no marker, 0 hunks)

Upstream's map lists 86 modules. The script adds the seven Loom-only modules and the root, in sorted order:

```json
    ".": "./src/slackBridge.loom.ts",
    "./composerContext.loom": "./src/composerContext.loom.ts",
    "./contextUsage.loom": "./src/contextUsage.loom.ts",
    "./loomLink.loom": "./src/loomLink.loom.ts",
    "./orchestrationV2.loom": "./src/orchestrationV2.loom.ts",
    "./plan": "./src/plan.ts",
    "./rpc.loom": "./src/rpc.loom.ts",
    "./settings.loom": "./src/settings.loom.ts",
```

Four upstream modules have no subpath: `orchestrationV2IdTable`, `orchestrationV2ShellWire`, `relayHostRequests`, `threadTags`. Checked: no name a marker-free Loom file imports from the old barrel is declared only in one of them.

**The root export for the Slack bridge (DL-4536).** `packages/contracts/src/index.ts` is a modify/delete conflict (zone b09 lists it with 0 hunks). Resolve it here: move Loom's version to `packages/contracts/src/slackBridge.loom.ts` and delete `index.ts`. Its 90 `export *` lines all name modules that still exist at `$U`, and no name is declared twice across them, so it loads as it did. Put this above the first line:

```ts
// The package's root export, for the cockpit's Slack bridge only: it is a separate repository that
// imports `@t3tools/contracts` through a link into the running release. Nothing in this repository
// imports it (lint refuses). Delete it with the "." export once the bridge imports subpaths.
```

The bridge cannot be moved to subpaths first: the release it links to today exports only the root, `./relay` and `./settings`. **The root export hides a missed import from the type checker**, so the codemod's proof is the grep in proof 3, not a clean type check.

#### `patches/@pierre__diffs@1.7.0-beta.4.patch` (2 hunks)

Upstream: #63236 and #63323 (editor and line selection in a popped-out thread), #66622, #70538. Loom's delta against the base is two edits: the scroll anchor in `VirtualizedFileDiff.js` (a file upstream does not patch) and, in `editor.js`, handing focus back to the text when the find panel closes.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @99 | 1/1c | all four | the blob id on `editor.js`'s `index` line | D | Script: the merged file's id, `d7b077d7…` | no (git ignores it when applying) |
| 2 @476 | 15/28c | #63323 | Loom's `@@ -3359,17 …` hunk, which absorbs base hunk `@@ -3370,6` | D | Script: all three upstream hunks, and Loom's hunk at its new offset (`+3475,21`) in place of upstream's `@@ -3370,6 +3486,7 @@` line | reads (upstream's side applies cleanly and loses the focus hand-back) |

The script takes upstream's patch and re-applies the two edits; it does not need an install. Checked without one: the published package was recovered by reversing Loom's patch on the running release's copy (its two blob ids match the patch's `index` lines), and the resulting patch gives byte for byte the same tree as upstream's patch plus Loom's two edits. Save as `.artifacts/pull21-s1/pierre.py`:

```python
import subprocess
p='patches/@pierre__diffs@1.7.0-beta.4.patch'
show=lambda s:subprocess.check_output(['git','show',f'{s}:{p}'],text=True)
loom,up=show('70ca769739'),show('acf6a7af00a8fcd76aad98a350a33bca03e21563')
cut=lambda t,a,b:t[t.index(a):t.index(b,t.index(a))]
head=cut(loom,'diff --git a/dist/components/VirtualizedFileDiff.js','diff --git a/dist/components/web-components.js')
hunk=cut(loom,'@@ -3359,17 +3462,21 @@',' \t\tthis.#searchPanel = searchPanel;\n').replace('+3462,21','+3475,21')
old='@@ -3370,6 +3486,7 @@ var Editor = class {\n'
assert up.count(old)==1
out=head+up.replace(old,hunk).replace('ea104eb008371bc0c55877df2f8721ae9a49a779','d7b077d7cf8f8203161d325ff52f27f316dad970')
open(p,'w').write(out)
```

`sha256sum` of the result is `26869481f27032cb56a4226abdf150564fc674837cd6e90e617036a4b38e4aa7`, and pnpm writes that same number into the lockfile as the patch's hash.

#### `pnpm-workspace.yaml` (1 hunk)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @42 | 5/0o | #63131 | two pi catalog pins (1.11.0) each with its `# loom:` comment; `"@clerk/backend": 3.39.0` under them is base text | U, drop base text | Loom's four pi lines, without the `@clerk/backend` line (DL-4532): upstream calls Clerk over HTTP now, and no manifest or override names the package | no (without the pins `pnpm` stops at the first `catalog:` reference) |

#### `pnpm-lock.yaml` (36 hunks)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| all 36 | many | every bump | Loom's resolved dependencies | take upstream | After everything else in this zone: `git checkout --theirs pnpm-lock.yaml`, then install until a pass leaves it byte-identical. Never hand-merge. Against upstream's file, pass 1 may change only: pi 1.10.0 becoming 1.11.0 (eight `@earendil-works/*` packages); the three patch hashes of step 14; the two Loom overrides (`@types/hast`, `onnxruntime-node`); and these packages appearing: `@huggingface/transformers` 4.3.0 with `jinja`, `tokenizers`, `onnxruntime-web` and a second `onnxruntime-common`; `@mdx-js/mdx` with its `recma-*`, `esast-*`, `estree-util-*`, `rehype-recma`, `remark-mdx`, `remark-frontmatter`; `@tabler/icons*`; `zod` 3.25.76. `google-auth-library` and `jsdom` are already in upstream's file. A Loom-only range (`^`) resolves to today's newest version, because Loom's release-age gate is off (DL-3551's drift): accept it unless it fails a peer range, and then pin to the version in `origin/main`'s lockfile | no |

#### `knip.jsonc` (1 hunk)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @131 | 6/6c | #56858 (Wrapped) | `"src/loom/documentViewer/main.tsx"` in the `apps/web` entry list, with its comment | U | Upstream's seven lines, then `        "src/loom/documentViewer/main.tsx",` as the last entry; above `"entry"` write `// loom: documentViewer/main.tsx is the mobile document viewer's page entry (document-viewer.html).` The line after the markers closes the list | no (knip reports the file) |

Loom's other nine `loom:` lines in the file merged silently and stand. **No entry for the new `packages/provider-copilot`** (DL-4543): `builtInDrivers.ts` lists upstream's `CopilotDriver` among the usage readers, and if zone b04 keeps that, as Loom keeps every other reader, the driver has an importer.

#### `scripts/check-changed.ts` (1 hunk)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @664 | 2/6c | upstream checks each app's catalogue on its own | `const runI18n = false;` under Loom's comment (DL-2416, DL-3013) | E | Loom's comment line, then `  const i18nApps: ReadonlyArray<string> = [];`. The use at trial l.716 already reads `i18nApps` (DL-4538) | reads (upstream's side compiles and turns the step back on, which fails on every Loom tree) |

#### `scripts/dev-runner.ts` and `scripts/dev-runner.test.ts` (2 hunks)

Upstream now recognises `~/.t3/` with a trailing slash as the live home, by comparing resolved paths.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| `.ts` 1 @350 | 4/8c | the trailing-slash fix | the live-home guard applies to desktop development only, because Loom gives every browser instance its own folder (DL-1500) | D | Loom's three comment lines, then the block below. Not upstream's `const path` line: Loom already declares `path` above, and a second one does not compile (DL-4539) | reads (upstream's side, with its `path` line removed, compiles and puts every dev server back on one shared database) |
| `.test.ts` 1 @314 | 13/11c | the same | the same expectations with Loom's per-port folders | T | Loom's side, plus upstream's new case in Loom's form, before the last line: `assert.equal(yield* homeFor("~/.t3/", "dev:desktop"), undefined);` | no |

```ts
  const isLiveHome =
    path.resolve(resolvedBaseDir) === path.resolve(yield* HostProcess.HomeDirectory, ".t3");
  if (isDesktopMode && isLiveHome) {
```

#### `vite.config.ts` (1 hunk)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @350 | 40/1c | #68871 moved the shared test settings to `vite.package.config.ts`; #65198 added a worker limit to them | the inline block as at the base, with Loom's `agentEnv.loom.ts` setup file | D | Upstream's one line, `...packageConfig.test,`. Then the unmarked edit to `vite.package.config.ts` below | reads (taking upstream's line alone compiles, and tests run from an agent's shell sign their commits as that agent) |

Keeping Loom's inline block would not even load: `cachedInclude`, `TEST_EXCLUDE` and the `NodeURL` import are gone. Loom's other lines merged silently and are all present: the jsdom list (12 tests) and its two uses, the mock-ban list import and its use (all 44 paths exist), the English-only globs, the format ignores, the workstream registration block.

### Lint rules that changed this week

Read by comparing the rule tables from `$B` to `$U`, and counted with a script over the trial's marker-free and conflicted files. "Loom-only" is a file that does not exist upstream.

| Change | What it flags | Loom-only files | Shared files still to change |
| --- | --- | ---: | --- |
| `effecttsgo/prefer-namespace-import` off to error (#64050), for packages `effect` and `@effect/platform-node` | `import { HttpClient } from "effect/http"` and the like. `@effect/vitest` and `@effect/atom-react` barrels stay legal | **71** (78 imports: `reactivity` 42, `http` 13, `process` 8, `testing` 6, `cli` 3, `platform-node` 3, `rpc`, `socket`, `ai` 1 each) | 3, all conflicted: `mcp/toolkits/thread/tools.ts`, `usage/cliproxyApi.ts`, `ws.ts` |
| `no-restricted-imports` gains `@t3tools/contracts` (#64051) | any import of the package root | **508** | 42, all conflicted; the codemod covers the Loom-only ones |
| `no-restricted-imports` on the server gains `@t3tools/shared/*Copy` | the server importing translated copy | **0** | 0 |
| `t3code/no-raw-mcp-registration` | tests may name `McpServer` only as a namespace import | **0** tests. `mcp/toolkits/workstream/registration.ts` is exempt from it but is one of the 71 | 0 |
| Mock-ban allow-list loses four paths | none of them a file Loom edits | 0 | 0 |
| Oxlint 1.96.0 to 1.99.0 and the Effect build 0.76.2 to 0.80.0 (#65247) | no rule name changes in the config, but the same names now report more. Upstream's own bump had to change or suppress lines in about 15 source files, for: `react/exhaustive-effect-dependencies` (a dependency the effect does not read), `react/set-state-in-effect`, `react/immutability`, `react/static-components`, `react/no-array-index-key`, `no-unused-private-class-members` | **cannot be counted by reading.** Exposure: 50 Loom-only web and phone files hold 76 effects (44 files are web); no Loom-only file has a private class member | the first `vp run check` shows them |

Formatting does not move: upstream pins Oxfmt at 0.81.0 under Vite+ 1.12.0. Translation catalogues gain their own format rule (one line per short message).

### Unmarked files

| File | Line (trial) | Edit |
| --- | --- | --- |
| `vite.package.config.ts` | 65, before `fromRoot("./packages/shared/src/testing/i18n.ts"),` | Add two lines: `      // loom: agent shells' commit trailers stay out of tests.` and `      fromRoot("./packages/shared/src/testing/agentEnv.loom.ts"),` (DL-4534). The file is now the whole test configuration of 36 packages and the base of the root one, so this covers what Loom's line covered before, `apps/server` included |
| `packages/contracts/package.json` | the `exports` map | The eight lines above, by the script |
| `packages/contracts/src/index.ts` | whole file | Becomes `slackBridge.loom.ts` (DL-4536) |
| `pnpm-workspace.yaml` | the comment above `"@earendil-works/pi-coding-agent@1.11.0": patches/…` | Now false (upstream pins 1.10.0, Loom 1.11.0). Write `  # loom: Loom's patch to the pi it bundles (catalog pin above); upstream's own pin, a type-only devDependency of provider-pi, is deleted there.` |

**Loom lines that must survive in the manifests.** All 201 lines Loom adds to these files are in the trial, inside or outside a marker (counted with `git diff $B origin/main`): root `package.json` 8 (`dev:seed`, `dev:seed:verify`, `dev:fake-hub`, `cockpit`, `cockpit:build`, `loom-evals`, `ship`, and the comma before it), `apps/server` 4, `apps/web` 11, `evals` 5, `client-runtime` 80, `provider-pi` 21, `shared` 52, `pnpm-workspace.yaml` 20 (the pi pins and patch, `minimumReleaseAge: 0`, the `@types/hast` and `onnxruntime-node` overrides, their comments). The root `package.json` merged without a marker and is right as it stands: Loom's scripts, Node 26.15.1, the Effect build 0.80.0.

**Loom's three dependency patches.** All three still match the version the merged workspace resolves:

| Patch | Version resolved | State |
| --- | --- | --- |
| `@earendil-works/pi-coding-agent@1.11.0` | 1.11.0 (Loom's catalog, the only pi left once upstream's pin goes) | untouched; hash stays `7c81f48b4408…` |
| `@ff-labs/fff-node@0.11.0` | 0.11.0 (upstream override) | untouched upstream this week; hash stays `669e640e6714…` |
| `@pierre/diffs@1.7.0-beta.4` | 1.7.0-beta.4 | conflicted, resolved above; new hash `26869481f270…` |

`infra/pi-patches/` (the global pi's patches) is not touched by this pull.

### Left for the integration session

- **Test commands changed.** `vp test run --config ../../vite.config.ts --dir .` inside a package no longer describes how packages test. From each package directory it is `vp test run`, or `vp run --filter <name> test` for the cached task. Last week's suite list (`09-verification.md`, `s3-record.md`) uses the old form.
- **Test memory.** `testWorkerLimit()` (#65198) now caps workers in every package. Let it stand; it is what this machine needs.
- **Knip.** `packages/*` reports unused exports of entry files, and the root export is now an entry nothing in the repository uses. If `knip:check` lists names from `slackBridge.loom.ts`, give `packages/contracts` its own entry with `"includeEntryExports": true` and `"ignoreIssues": { "src/slackBridge.loom.ts": ["exports", "types"] }`, marked `// loom:`.
- **New lint reports** from Oxlint 1.99 (table above).
- **`apps/server` and the Copilot SDK.** `packages/provider-copilot` brings `@microsoft/copilot-sdk` 2.0.16 and `koffi` 3.3.8 into the server bundle; `apps/server/vite.config.ts` has a plugin that removes the SDK's in-process part. Loom does not edit that file. The deploy's own build line shows whether the bundle still resolves.

### Silently merged files in this zone the overlap review should read

- `apps/web/vite.config.ts`: Loom's worker alias for `decode-named-character-reference` and its three page inputs stand beside upstream's new `test` task. Nothing of Loom's moved. Check only that `tasks` holds `test` and that no `test` script is left in the manifest.
- `third-party-licenses.config.json`: parses; Loom's 150 lines stand.
- `scripts/check-changed.ts` and `scripts/dev-runner.ts` outside their hunks: Loom's busy-port fallback, per-port home and seeding lines are all present. Upstream's telemetry change beside them is correct as merged.
- `apps/mobile/vite.config.ts`, `apps/server/scripts/migrate-dev-db.ts`: only import lines and a worker limit changed upstream.

### Scripted proofs

Run from the worktree root on the resolved files. Each was run on a scratch copy resolved as above and printed the value shown.

1. Workspace: save as `.artifacts/pull21-s1/yamlcheck.py` and run `python3 .artifacts/pull21-s1/yamlcheck.py`; it prints `63 patches, 1.11.0 0 3.0.5 False` and exits 0. It stops on a duplicated key. (There is no `node_modules` to borrow a parser from; PyYAML 6.0.2 is installed here.)

   ```python
   import sys,yaml
   class L(yaml.SafeLoader): pass
   def m(l,n,deep=False):
       d={}
       for k,v in n.value:
           kk=l.construct_object(k)
           if kk in d: sys.exit(f'duplicate key {kk} at line {k.start_mark.line+1}')
           d[kk]=l.construct_object(v,deep=True)
       return d
   L.add_constructor('tag:yaml.org,2002:map',m); y=yaml.load(open('pnpm-workspace.yaml'),L)
   print(len(y['patchedDependencies']),'patches,',y['catalog']['@earendil-works/pi-coding-agent'],y['minimumReleaseAge'],y['overrides']['@types/hast'],'@clerk/backend' in y['catalog'])
   ```

2. Exports: save as `.artifacts/pull21-s1/exportsproof.py`. It prints `client-runtime loom 20 total 372 wrong []`, `shared loom 13 total 234 wrong []`, `provider-pi loom 5 total 10 wrong []`, `contracts loom 0 total 94 wrong []`. It lists any Loom subpath that is missing or points elsewhere, any upstream one changed, and any whose file does not exist.

   ```python
   import json, subprocess, os
   show = lambda r, f: json.loads(subprocess.check_output(['git', 'show', f'{r}:{f}']))['exports']
   one = lambda v: next(iter(v.values())) if isinstance(v, dict) else v
   for p in ('client-runtime', 'shared', 'provider-pi', 'contracts'):
       f = f'packages/{p}/package.json'
       b, l, u, m = show('a2c6aa2394', f), show('origin/main', f), show('acf6a7af00', f), json.load(open(f))['exports']
       loom = [k for k in l if k not in b]
       bad = [k for k in loom if one(l[k]) != m.get(k)] + [k for k in u if m.get(k) != u[k]]
       bad += [k for k, v in m.items() if not os.path.exists(f'packages/{p}/{v}')]
       print(p, 'loom', len(loom), 'total', len(m), 'wrong', bad)
   ```

3. No import of the contracts root, after the codemod (not at the opening): `git grep -nE "(from|import\() ?[\"']@t3tools/contracts[\"']" -- apps packages scripts evals infra oxlint-plugin-t3code | wc -l` prints 0.
4. `apps/web`: `grep -c '"lint:plan"' apps/web/package.json` prints 1. No stale test script: `grep -l '"test":' apps/web/package.json evals/package.json packages/provider-pi/package.json packages/shared/package.json packages/client-runtime/package.json packages/contracts/package.json` prints nothing.
5. `evals`: `grep -c 'loom-handback\|explainer-density\|review-adjudication' evals/package.json` prints 4.
6. `provider-pi`: `python3 -c 'import json;j=json.load(open("packages/provider-pi/package.json"));print(j["dependencies"].get("@earendil-works/pi-coding-agent"),"@earendil-works/pi-coding-agent" in j["devDependencies"])'` prints `catalog: False`.
7. Diffs patch: `grep -c 'loom:' 'patches/@pierre__diffs@1.7.0-beta.4.patch'` prints 2, `grep -c getOwnerDocument` on it prints 8 (upstream's), and its `sha256sum` is the one above.
8. `check-changed.ts`: `grep -c 'const i18nApps: ReadonlyArray<string> = \[\];' scripts/check-changed.ts` prints 1 and `grep -c runI18n scripts/check-changed.ts` prints 0.
9. `dev-runner.ts`: `sed -n '/^export const createDevRunnerEnv/,/^});/p' scripts/dev-runner.ts | grep -c 'T3CODE_HOME: resolvedHome\|if (isDesktopMode && isLiveHome)\|const path = yield'` prints 3, and the same `sed` piped to `grep -c 'output.T3CODE_HOME = resolvedBaseDir'` prints 0.
10. Tests stay unsigned: `grep -c 'agentEnv.loom.ts' vite.package.config.ts` prints 1 and `grep -c 'packageConfig.test,' vite.config.ts` prints 1. Loom's lint lines: `grep -c 'DOM_TEST_ENVIRONMENT_ALLOWLIST\|loomMockSoupAllowlist' vite.config.ts` prints 5; `sed -n '/^export const untranslatedCopy/,/^};/p' vite.config.ts | grep -c loom` prints 4.
11. `knip.jsonc`: `grep -c 'loom:' knip.jsonc` prints 11, and `grep -c 'documentViewer/main.tsx",\|mobileWrappedEntry' knip.jsonc` prints 2.

#### The same proofs as one block

`tools/proofs.sh` runs this block from the root of the tree to judge. It prints one line a check and needs no install; what only an install shows (the three patch hashes in the lockfile, no second pi) stays in step 14 of the opening. **One line cannot hold at the opening:** "no import of the contracts root" is for after the closing lead's two rewriters. Of the 29 checks, **on the scratch resolution (`.artifacts/pull21-measure/resolved/deploy/`) 28 are `ok` and 1 is `BAD`, that line, because its package sources are the trial's; on the unresolved trial 11 are `ok` and 18 `BAD`**. With upstream's side of every hunk and no unmarked edit, the plausible wrong answer, 13 are `ok` and 16 `BAD`. After the rewriters all 29 must be `ok`.

```bash
p() { got=$(eval "$3" 2>&1 | tail -1); [ "$got" = "$1" ] && echo "ok   $2" || echo "BAD  $2: want $1, got $(echo "$got" | cut -c1-120)"; }
ws() { python3 - <<'PY'
import yaml
class L(yaml.SafeLoader): pass
def m(l, n, deep=False):
    d = {}
    for k, v in n.value:
        kk = l.construct_object(k)
        if kk in d: raise SystemExit(f'duplicate key {kk} at line {k.start_mark.line + 1}')
        d[kk] = l.construct_object(v, deep=True)
    return d
L.add_constructor('tag:yaml.org,2002:map', m)
try: y = yaml.load(open('pnpm-workspace.yaml'), L)
except yaml.YAMLError as e: raise SystemExit(f'does not parse: {type(e).__name__}')
print(y['catalog'].get('@earendil-works/pi-coding-agent'), y['catalog'].get('@earendil-works/pi-ai'), y.get('minimumReleaseAge'), y['overrides'].get('@types/hast'), y['overrides'].get('@huggingface/transformers>onnxruntime-node'), '@clerk/backend' in y['catalog'])
PY
}
# Loom subpaths in one package's exports map: how many, and any that is missing, changed or has no file
sub() { P=$1 python3 - <<'PY'
import json, os, subprocess
p = os.environ['P']; f = f'packages/{p}/package.json'
show = lambda r: json.loads(subprocess.check_output(['git', 'show', f'{r}:{f}']))['exports']
one = lambda v: next(iter(v.values())) if isinstance(v, dict) else v
b, l, u = show('a2c6aa2394'), show('70ca769739'), show('acf6a7af00')
try: m = json.load(open(f))['exports']
except ValueError: raise SystemExit('does not parse')
loom = [k for k in l if k not in b and p != 'contracts']
bad = [k for k in loom if one(l[k]) != m.get(k)] + [k for k in u if m.get(k) != u[k]]
bad += [k for k, v in m.items() if not os.path.exists(f'packages/{p}/{one(v)}')]
print(len(loom), 'wrong:', len(set(bad)))
PY
}
# dependencies and scripts Loom adds to the six manifests, with Loom's values
deps() { python3 - <<'PY'
import json, subprocess
show = lambda r, f: json.loads(subprocess.check_output(['git', 'show', f'{r}:{f}']))
n, bad = 0, []
for d in ('apps/server', 'apps/web', 'evals', 'packages/client-runtime', 'packages/provider-pi', 'packages/shared'):
    f = d + '/package.json'; b, l = show('a2c6aa2394', f), show('70ca769739', f)
    try: m = json.load(open(f))
    except ValueError: bad.append(d); continue
    for s in ('scripts', 'dependencies', 'devDependencies'):
        for k, v in l.get(s, {}).items():
            if k not in b.get(s, {}): n += 1; bad += [k] if m.get(s, {}).get(k) != v else []
print(n, 'missing:', len(bad))
PY
}
# every manifest in the tree: parses, no duplicate key, no package in two sections
tree() { find . \( -name node_modules -o -name .repos -o -name .artifacts -o -name .git \) -prune -o -name package.json -print | python3 -c '
import sys, json
bad = 0
for f in sys.stdin.read().split():
    def hook(pairs):
        global bad
        ks = [k for k, _ in pairs]; bad += len(ks) != len(set(ks)); return dict(pairs)
    try: j = json.load(open(f), object_pairs_hook=hook)
    except ValueError: bad += 1; continue
    secs = [set(j.get(s, {})) for s in ("dependencies", "devDependencies", "optionalDependencies")]
    bad += sum(map(len, secs)) != len(set().union(*secs))
print(bad)'; }
runner() { sed -n '/^export const createDevRunnerEnv/,/^});/p' scripts/dev-runner.ts; }
D='patches/@pierre__diffs@1.7.0-beta.4.patch'
p 0 'no conflict marker left in the zone' "grep -lE '^(<<<<<<<|>>>>>>>) ' {apps/server,apps/web,evals,packages/client-runtime,packages/provider-pi,packages/shared,packages/contracts}/package.json \"\$D\" pnpm-workspace.yaml pnpm-lock.yaml vite.config.ts vite.package.config.ts knip.jsonc scripts/check-changed.ts scripts/dev-runner.ts scripts/dev-runner.test.ts | wc -l"
p '1.11.0 1.11.0 0 3.0.5 1.31.1 False' '1 workspace: one of each key, Loom pins and overrides' ws
p 0 '1 workspace names exactly the patch files there are' "comm -3 <(grep -oE 'patches/[^ \"]+\\.patch' pnpm-workspace.yaml | sort -u) <(ls patches/*.patch | sort) | wc -l"
p '20 wrong: 0' '2 exports: client-runtime' 'sub client-runtime'
p '13 wrong: 0' '2 exports: shared' 'sub shared'
p '5 wrong: 0' '2 exports: provider-pi' 'sub provider-pi'
p '0 wrong: 0' '2 exports: contracts, upstream 86 and a file behind each' 'sub contracts'
p 8 '2 exports: contracts, seven Loom modules and the root' "grep -cE '^    \"(\\.|\\./(composerContext\\.loom|contextUsage\\.loom|loomLink\\.loom|orchestrationV2\\.loom|plan|rpc\\.loom|settings\\.loom))\": \"\\./src/' packages/contracts/package.json"
p 90 '2 the Slack bridge root holds the old barrel' "cat packages/contracts/src/slackBridge.loom.ts | grep -c '^export \\*'"
p gone '2 the old barrel file is gone' '[ -e packages/contracts/src/index.ts ] && echo there || echo gone'
p 0 '3 AFTER THE REWRITERS: no import of the contracts root' "grep -rlE --include='*.ts' --include='*.tsx' --include='*.mts' --include='*.mjs' --exclude-dir=node_modules --exclude-dir=dist \"(from|import\\() ?[\\\"']@t3tools/contracts[\\\"']\" \$(ls -d apps packages scripts evals infra oxlint-plugin-t3code 2>/dev/null) | wc -l"
p '21 missing: 0' '4, 5, 6 manifests: every Loom dependency and script' deps
p 0 '4 manifests: no stale test script' "grep -l '\"test\":' apps/web/package.json evals/package.json packages/{client-runtime,contracts,provider-pi,shared}/package.json | wc -l"
p 0 '6 provider-pi: upstream pi pin deleted' "grep -c '\"@earendil-works/pi-coding-agent\": \"1' packages/provider-pi/package.json"
p 0 'every manifest: parses, no key twice, no package in two sections' tree
p 2 '7 diffs patch: both Loom edits' "grep -c '^+.*// loom:' \"\$D\""
p 8 '7 diffs patch: upstream pop-out edits' "grep -c getOwnerDocument \"\$D\""
p 26869481f27032cb56a4226abdf150564fc674837cd6e90e617036a4b38e4aa7 '7 diffs patch: as checked against the package' "sha256sum \"\$D\" | cut -d' ' -f1"
p 1 '8 check-changed: translation step off' "grep -c 'const i18nApps: ReadonlyArray<string> = \\[\\];' scripts/check-changed.ts"
p 0 '8 check-changed: old name gone' 'grep -c runI18n scripts/check-changed.ts'
p 3 '9 dev-runner: a folder per port, guard for desktop only' "runner | grep -c 'T3CODE_HOME: resolvedHome\\|if (isDesktopMode && isLiveHome)\\|const path = yield'"
p 0 '9 dev-runner: not the shared home' "runner | grep -c 'output.T3CODE_HOME = resolvedBaseDir'"
p 1 '9 dev-runner test: trailing slash' "grep -c 'homeFor(\"~/.t3/\", \"dev:desktop\")' scripts/dev-runner.test.ts"
p 1 '10 tests do not sign as the agent' 'grep -c agentEnv.loom.ts vite.package.config.ts'
p 1 '10 root config uses the shared test settings' "grep -c 'packageConfig.test,' vite.config.ts"
p 5 '10 lint: jsdom and mock lists' "grep -c 'DOM_TEST_ENVIRONMENT_ALLOWLIST\\|loomMockSoupAllowlist' vite.config.ts"
p 4 '10 lint: Loom screens stay English-only' "sed -n '/^export const untranslatedCopy/,/^};/p' vite.config.ts | grep -c loom"
p 11 '11 knip: Loom entries' "grep -c 'loom:' knip.jsonc"
p 2 '11 knip: both page entries' "grep -c 'documentViewer/main.tsx\",\\|mobileWrappedEntry' knip.jsonc"
```

### The S1 lead's opening, in order

Every command runs from `/home/quinriva/.t3/loom-home/worktrees/loom/t3-a8aeb433-7b70ddd1f79c8966`. `H` below is `docs/upstream-sync/46-cadence-pull-21-20270102/tools/heavy.sh`, the wrapper that runs one heavy command at a time in a memory-capped cgroup of its own (section 13).

1. **Room.** `df -h /` shows at least 20 GB free (741 GB on 2 Jan), and `free -g` shows at least 6 GB available.
2. **Node** (section 5.3). `ls ~/.cache/loom-pull21/node-v26.15.1-linux-x64/bin/node`; if it is missing, run the one-time setup there. Each tool call is a new shell, so **start every command that runs `node`, `pnpm`, `vp` or `git commit` with**
   `export PATH="$HOME/.cache/loom-pull21/node-v26.15.1-linux-x64/bin:$PATH";`
   Check once: with that prefix, `node -v; pnpm -v; command -v vp` prints `v26.15.1`, `12.26.0` and `/home/quinriva/.local/bin/vp`.
3. **The refs.** `git fetch origin main`, then `git rev-parse origin/main` prints `70ca769739…`, and `git cat-file -t acf6a7af00a8fcd76aad98a350a33bca03e21563` prints `commit`. No fetch of `upstream`.
   - If `origin/main` moved: `git merge --no-ff origin/main` (never a rebase) and a decision-log row naming what came in. If `git diff --name-only 70ca769739 origin/main` names a path in `.artifacts/pull21-measure/unmerged.txt`, re-make the trial worktree as section 1 says and compare the conflict set before going on.
4. **The merge:** `git -c rerere.enabled=false -c merge.renameLimit=30000 merge --no-commit --no-ff acf6a7af00a8fcd76aad98a350a33bca03e21563`. The clone is partial, so git may fetch missing files while it runs; that is normal.
5. `git diff --name-only --diff-filter=U | sort | diff - <(sort .artifacts/pull21-measure/unmerged.txt)` prints nothing (211 paths). Otherwise stop and compare with Appendix B.
6. `mkdir -p .artifacts/pull21-s1/resolved`, and copy the four scripts of this file, saved as printed here: `cp .artifacts/pull21-measure/resolved/deploy/scripts-to-copy/*.py .artifacts/pull21-s1/` (`manifests.py`, `pierre.py`, `yamlcheck.py`, `exportsproof.py`). The resolved files lie beside them under `.artifacts/pull21-measure/resolved/deploy/`, to compare with.
7. **The contracts root.** `git show origin/main:packages/contracts/src/index.ts > packages/contracts/src/slackBridge.loom.ts`, add the three comment lines on top, `git rm -q packages/contracts/src/index.ts`.
8. **The manifests.** `python3 .artifacts/pull21-s1/manifests.py`, then proofs 2, 4, 5 and 6.
9. **The diffs patch.** `python3 .artifacts/pull21-s1/pierre.py`, then proof 7.
10. **`pnpm-workspace.yaml`:** the hunk and the comment. Proof 1. Then `comm -3 <(grep -oE "patches/[^ \"']+\.patch" pnpm-workspace.yaml | sort -u) <(ls patches/*.patch | sort)` prints nothing.
11. **The rest by hand:** `vite.config.ts` with `vite.package.config.ts`, `knip.jsonc`, `scripts/check-changed.ts`, `scripts/dev-runner.ts`, `scripts/dev-runner.test.ts`. They must be free of markers before the install, because the root `prepare` script loads the config after it. Proofs 8 to 11.
12. Manifest check over the whole tree, exit 0 and no output:

    ```sh
    git ls-files -- '*package.json' ':!.repos' | sort -u | python3 -c '
    import sys, json
    bad = 0
    for f in sys.stdin.read().split():
        def hook(pairs, f=f):
            global bad
            ks = [k for k, _ in pairs]
            for k in {k for k in ks if ks.count(k) > 1}: print("duplicate key", f, k); bad = 1
            return dict(pairs)
        try: j = json.load(open(f), object_pairs_hook=hook)
        except Exception as e: print("unparsable", f, e); bad = 1; continue
        secs = [s for s in ("dependencies", "devDependencies", "optionalDependencies") if s in j]
        for k in {k for s in secs for k in j[s]}:
            inn = [s for s in secs if k in j[s]]
            if len(inn) > 1: print("in two sections", f, k, inn); bad = 1
    sys.exit(bad)'
    ```

    `grep -l '^<<<<<<<\|^>>>>>>>' apps/server/package.json apps/web/package.json evals/package.json packages/*/package.json patches/*.patch pnpm-workspace.yaml vite.config.ts vite.package.config.ts knip.jsonc scripts/check-changed.ts scripts/dev-runner.ts scripts/dev-runner.test.ts` prints nothing. Then `git add` those files and `packages/contracts/src/slackBridge.loom.ts`.
13. **The lockfile and the first install.** `git checkout --theirs pnpm-lock.yaml`. Then under `bg_start`:
    `export PATH="$HOME/.cache/loom-pull21/node-v26.15.1-linux-x64/bin:$PATH"; $H s1-install 5G vp i`
    (write `$H` out). Upstream adds 73 package versions for this machine that `origin/main`'s lockfile does not have; the rest are in the shared store already, because sloth's releases use it. Loom's last three release installs here took 12 to 48 s. If the wrapper reports 75, memory was short and nothing ran: wait and try again. If it stops on a peer range, it names the package: see the lockfile row.
14. `sha256sum pnpm-lock.yaml`, the same install again (label `s1-install-2`), `sha256sum pnpm-lock.yaml`; repeat until two agree. Then:
    - `grep -E "^  '@(earendil-works/pi-coding-agent|ff-labs/fff-node|pierre/diffs)@[^']+': [0-9a-f]{64}$" pnpm-lock.yaml` prints three lines, with the hashes `7c81f48b4408…`, `669e640e6714…` and `26869481f270…`;
    - `grep -c 'pi-coding-agent@1.10.0' pnpm-lock.yaml` and `grep -c 'onnxruntime-node@1.30' pnpm-lock.yaml` each print 0;
    - the install log shows no `ERR_PNPM`. A warning that the engine is unsupported means the Node prefix was forgotten;
    - `git diff acf6a7af00 -- pnpm-lock.yaml | grep -E "^\+  '?[^ ]+@[^ ]+:$"` lists only what the lockfile row names. A decision-log row for anything else.
15. `docs/upstream-sync/46-cadence-pull-21-20270102/tools/proofs.sh docs/upstream-sync/46-cadence-pull-21-20270102/b01-config-toolchain.md` prints one `BAD` line, the import of the contracts root, and 28 `ok`. `git add pnpm-lock.yaml`. `git diff --name-only --diff-filter=U` lists the other zones' paths and nothing of this one. The lanes start.
