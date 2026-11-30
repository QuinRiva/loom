## Appendix B.1: config, manifests, lockfile and toolchain (10 files, 26 hunks, 12 `loom` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

**Headline.** Every hunk here is a union or a one-line supersession; nothing needs Carl. Unlike pull 16, **the merge drops no Loom dependency silently**: all 154 Loom-added lines in the eight manifests (`apps/server`, `apps/web`, `evals`, root, `client-runtime`, `provider-pi`, `shared` `package.json`, and `pnpm-workspace.yaml`) are present in the trial tree, every Loom `catalog:` reference (`@earendil-works/pi-coding-agent`, `remark-gfm`, `remark-parse`, `unified`) still has its catalog entry, and the only two dependencies upstream removed from a manifest (`@napi-rs/keyring` from `apps/server`, `@effect/platform-node` from `apps/mobile`) have no Loom importer. The toolchain bump (vite-plus 1.4.0 to 1.8.0: oxlint 1.89.0 to 1.94.0, oxfmt 0.74.0 to 0.79.0, Vitest 5.0.5 to 5.1.1) was measured by running the new oxlint and oxfmt binaries over `HEAD`: **zero new lint findings on Loom code** and **two Loom files to reformat** (§ Left for S2).

### Paths in this zone
- `apps/server/package.json` · 1 hunk · 0 `loom` lines · [2/1c]
- `apps/web/package.json` · 1 hunk · 0 · [1/1c]
- `apps/web/vite.config.ts` · 3 hunks · 2 · [3/0o] [7/1c] [5/1c]
- `evals/package.json` · 1 hunk · 2 · [3/1c]
- `knip.jsonc` · 2 hunks · 2 · [2/0o] [6/1c]
- `package.json` · 1 hunk · 1 · [2/2c]
- `packages/client-runtime/package.json` · 1 hunk · 2 · [3/3c]
- `pnpm-lock.yaml` · 13 hunks · 0 · take upstream's
- `pnpm-workspace.yaml` · 2 hunks · 2 · [5/3c] [6/4c]
- `vite.config.ts` · 1 hunk · 1 · [4/8c]

### Per-hunk doctrine

#### `pnpm-lock.yaml` (13 hunks, 0 `loom` lines)
Every upstream bump (#42489 vite-plus, #44095 Effect 4.1.6, Clerk, Expo, React Native, `@legendapp/list` 3.9.0, `@cursor/sdk` 1.5.2) against Loom's own dependency set.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| all 13 | many | every bump | Loom's resolved deps: pi 1.6.1 and its patch, the web MDX set, `@huggingface/transformers`, `google-auth-library`, `onnxruntime-node`, the `@types/hast` 3.0.5 override, the `@pierre/diffs` patch hash | take upstream (standing ruling, pull 16 §8.2, DL-1220) | `git checkout --theirs pnpm-lock.yaml` after the manifests below are resolved, then `vp i` until a pass leaves the lockfile byte-identical. Never hand-merge. Pass 1 should change it only by Loom's dependencies (the list in "Loom side") plus the re-hashed `@pierre/diffs@1.7.0-beta.4` patch (Loom's 14-line hunk in `patches/@pierre__diffs@1.7.0-beta.4.patch`, unchanged upstream). Anything else in that diff is a manifest resolved wrongly | no |

#### `pnpm-workspace.yaml` (2 hunks, 2 `loom` lines)
Upstream bumped Clerk (3.33.0, 6.47.0, 0.1.20) and re-cut four Expo and Clerk patches (expo-audio 58.0.12, expo-video 58.0.14, expo-network 58.0.5, Clerk native 0.4.8). Loom's pi 1.6.1 lines are PR #629's.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @45 | 5/3c | Clerk catalog bumps | `# loom: the bundled, patched pi (apps/server and provider-pi both depend on it)` and `"@earendil-works/pi-coding-agent": 1.6.1` (bundled pi, Loom #629) | U | Loom's two pi lines, then upstream's three: `"@clerk/backend": 3.33.0`, `"@clerk/clerk-js": 6.47.0`, `"@clerk/electron": 0.1.20`. Drop Loom's 3.27.0 / 6.42.3 / 0.1.10 lines (base text) | no |
| 2 @276 | 6/4c | Expo and Clerk patch re-cuts | four stale patch lines (base text, their files are renamed away in the trial) plus `# loom: pi-coding-agent patch (fork-only dependency)` and `"@earendil-works/pi-coding-agent@1.6.1": patches/@earendil-works__pi-coding-agent@1.6.1.patch` | U | Upstream's four lines (`expo-audio@58.0.12`, `expo-video@58.0.14`, `expo-network@58.0.5`, `"@clerk/expo-native-components@0.4.8"`), then Loom's two pi patch lines. Keep pi at **1.6.1** (Loom #629); the patch file is present in the trial | no |

Silently merged and correct: Loom's `allowBuilds` entries (`@google/genai`, `onnxruntime-node`, `protobufjs`), `minimumReleaseAge: 0`, the `@types/hast: 3.0.5` override; upstream's new `effect@4.1.6` patch (from #40774, a 4,085-line patch adding the MCP Events extension to `effect/ai` McpServer, which Loom's workstream tools register on), `@pierre/trees` catalog entry, `remark-cjk-friendly*`, `@vitest/browser` 5.1.1 patch, and the vite-plus 1.8.0 / core `8.3.8001` catalog lines.

#### `apps/server/package.json` (1 hunk, 0 `loom` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @39 | 2/1c | #44095 and the `@cursor/sdk` bump to 1.5.2 | old `"@cursor/sdk": "1.4.2"` (base) and `"@earendil-works/pi-coding-agent": "catalog:"` (bundled pi) | U | `"@cursor/sdk": "1.5.2",` then `"@earendil-works/pi-coding-agent": "catalog:",`. `@huggingface/transformers` and `google-auth-library` sit outside the markers and survived; upstream's removal of `@napi-rs/keyring` (#43026) merged cleanly and no Loom code imports it | no |

#### `apps/web/package.json` (1 hunk, 0 `loom` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @35 | 1/1c | #44008 adds `@noble/ciphers` (password-protected previews) | `"@mdx-js/mdx": "^3.1.1"` (the MDX plan viewer) | U | `"@mdx-js/mdx": "^3.1.1",` then `"@noble/ciphers": "2.4.0",`. Every other Loom web dependency (`@tabler/icons-react`, `remark-frontmatter`, `remark-gfm`, `remark-mdx`, `remark-parse`, `unified`, `zod`, `@types/mdast`, `jsdom`, `lint:plan`) is present outside the markers | no |

#### `packages/client-runtime/package.json` (1 hunk, 2 `loom` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @34 | 3/3c | adds the `./thread-row-layout` export | `./unanchored-file-references` export (`unanchoredFileReferences.loom.ts`, Loom #592) | U | Both blocks: Loom's `"./unanchored-file-references": { "types": …, "default": … },` then upstream's `"./thread-row-layout": { "types": "./src/threadRowLayout.ts", "default": "./src/threadRowLayout.ts" }` (the closing `},` after the markers serves the second). The 18 other Loom exports (`./reference-links` and 17 `./state/loom/*`) merged silently | no |

#### `evals/package.json` (1 hunk, 2 `loom` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @14 | 3/1c | adds `workflow-authoring` eval | `explainer-density`, `loom-handback`, `loom-handback:regrade` (Loom evals) | U | All four, each with a trailing comma: Loom's three, then `"workflow-authoring": "node --env-file-if-exists=../.env workflow-authoring/run.ts",`. Upstream's knip `evals` entry for its fixtures merged silently | no |

#### `package.json` (1 hunk, 1 `loom` line)
#43058 replaced the render-count benchmark (`scripts/render-metrics.ts`, its test and `apps/web/test/renderScenarios.renders.tsx`, all deleted) with one benchmark per surface; #42975 adds `mobile:metrics` (merged silently).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @38 | 2/2c | #43058: `report:server`, `report:client` | `"report:renders"` (base text) and `"loom-evals": "bash scripts/loom-evals/run.sh"` | U, `report:renders` superseded | `"report:server": "node scripts/metrics/server/server-metrics.ts",` `"report:client": "node scripts/metrics/web/client-metrics.ts",` then `"loom-evals": "bash scripts/loom-evals/run.sh",`. **Drop `report:renders`**: its script is deleted in the trial, and no Loom script, doc, role or skill calls it (`rg 'report:renders\|render-metrics'` outside these files finds nothing; `~/.pi/agent/skills` and pi-craft are clean too). Loom's `dev:seed*`, `dev:fake-hub`, `cockpit*`, `sync:repos`, `ship` merged silently; `engines.node` is 26.13.1 on both sides | no |

#### `knip.jsonc` (2 hunks, 2 `loom` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @86 | 2/0o | #43026 removed `@napi-rs/keyring` from `apps/server`'s `ignoreDependencies` (the server no longer reads the Antigravity keyring) | `"@napi-rs/keyring"` (base text) and `"@earendil-works/pi-coding-agent"` (bundled pi resolved by string) | `o` hunk: half an upstream deletion | Loom's pi line only. Drop `@napi-rs/keyring`: the trial's `apps/server/package.json` no longer declares it, so knip would report an unused ignore. The `// loom: bundledPi.loom.ts resolves…` comment above the array merged silently | no |
| 2 @121 | 6/1c | #43960/#44015: `src/epubPreviewMain.tsx!` entry for the EPUB preview page | `// loom: the mobile document viewer's page entry (document-viewer.html).` and the multi-line entry array with `src/loom/documentViewer/main.tsx` | U | Loom's comment, then `"entry": ["src/epubPreviewMain.tsx!", "scripts/warm-dep-cache.ts", "test/fixtures/**/*.mjs", "src/loom/documentViewer/main.tsx"],` (write it one entry per line as Loom did; `vp fmt` decides) | no |

Loom's knip blocks for `provider-pi`, `provider-acp-registry`, `provider-fx`, `provider-kiro` and its `apps/server` entries merged silently; their `src/server/driver.ts` files still exist upstream.

#### `vite.config.ts` (root; 1 hunk, 1 `loom` line)
#42386 adds `t3code/no-layout-command-approval-writes` (error) with an exemption block for `ws.ts`, `server.ts`, `ws.test.ts` and `TaskFolders.testkit.ts`. That and a message-text change in `no-untranslated-copy` (the doc moved to `docs/internals/14_i18n.md`) are the only lint config or rule changes in the range.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @434 | 4/8c | #42386 exemption block | `no-raw-mcp-registration: off` for Loom's workstream `registration.ts` | U | Loom's four inner lines, then close and open a block (`},` `{`), then upstream's eight inner lines. Two override objects, Loom's first | no |

Silently merged and verified in the trial: the 12-entry jsdom allow-list (`DOM_TEST_ENVIRONMENT_ALLOWLIST`) and both `excludeFiles` that use it; the fmt ignores (`.plans`, `plans/**`, `recaps/**`, `explainers/**`, `docs/upstream-sync/**/*.md`); and the 11-glob translation-lint exclusion block (pull 16 DL-2023/DL-2270, ruled by Carl in DL-2416). Every Loom-added line of `HEAD`'s file is present in the trial, no upstream file at the target matches any of the 11 exclusion globs, and all 12 allow-listed tests are Loom-only files present at `HEAD`.

#### `apps/web/vite.config.ts` (3 hunks, 2 `loom` lines)
#43058 deleted the `renders` test project (the only user of `node:fs/promises`); #42426 ("phones can pair through the web dev proxy again") deleted `DEV_PROXIED_ORIGIN_PRESERVING_PREFIXES` from `@t3tools/shared/devProxy` and sets `changeOrigin: false` for every proxied prefix; #43960/#44015 add the `epub-preview.html` build input.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @1 | 3/0o | #43058 removed `import * as NodeFSP` and its next-line diagnostic | `// loom: file-wide, …` comment, the file-wide `// @effect-diagnostics nodeBuiltinImport:off - …` directive, and `import * as NodeFSP from "node:fs/promises";` | `o` hunk: partly an upstream deletion | Keep Loom's two comment lines (the `.mdx` worker alias still reads the pnpm store with `node:fs`, `node:path`, `node:url`). **Drop the `NodeFSP` import**: its only use was the deleted render project, and an unused import fails `eslint/no-unused-vars` | reads |
| 2 @20 | 7/1c | #42426 narrows the devProxy import | `import * as NodeFS`, `NodePath`, `NodeURL` (the `.mdx` worker alias and the document-viewer input), and the two-name devProxy import | D | Loom's three `node:` imports, then upstream's `import { DEV_PROXIED_PATH_PREFIXES } from "@t3tools/shared/devProxy";`. Loom's `DEV_PROXIED_ORIGIN_PRESERVING_PREFIXES` import must go: the export is deleted upstream and its only use already merged to `changeOrigin: false` (trial line 435) | reads |
| 3 @464 | 5/1c | #43960/#44015 `input: ["index.html", "epub-preview.html"]` | `// loom: the mobile app's document viewer is a second, small page beside the app.` and the keyed `input` object (`index`, `document-viewer`) | U | Loom's comment and object with a third key: `"epub-preview": NodePath.resolve(import.meta.dirname, "epub-preview.html"),`. Vite names HTML outputs by path, so `dist/epub-preview.html` is the same file either form produces | reads |

Silently merged and correct: Loom's `decode-named-character-reference` alias and its resolver function, and Loom's Vitest guard on `devProxyTarget` (`process.env.VITEST ? undefined : …`, trial line 241). **Dev single-origin is intact**: the proxied prefixes are unchanged (`/api`, `/oauth`, `/.well-known`, `/ws`, `/mcp`), `/ws` and `/api` keep `ws: true`. The one behaviour change is `changeOrigin: false` on `/api` (it was `true`): the server now sees the browser's Host. No Loom-only server file reads the Host header, so nothing Loom-specific depends on the old value; S4's dev-verify pass over `vp run dev --share` from a second device is the proof.

### Silently merged files in this zone Gate 2 should read
- `pnpm-workspace.yaml` (outside the markers): `minimumReleaseAge: 0`, the `@types/hast` override and Loom's three `allowBuilds` lines must be present after resolution; they are in the trial.
- `vite.config.ts`: the jsdom allow-list, fmt ignores and the translation-lint exclusion block (above); all present.
- `apps/web/vite.config.ts`: `changeOrigin: false` on `/api` (above).
- `apps/mobile/vite.config.ts`: Loom's two `reactTests` entries (`MdxDocumentView.loom.test.tsx`, `ControlCard.loom.test.tsx`) beside upstream's twelve new ones; present.
- `packages/shared/package.json`: Loom's eleven exports; present.

### Unmarked files S1 must edit
None. No conflict-free file needs an edit for this zone's resolution to compile.

### Left for the integration tracks (S2)
- **`vp i` first, then `vp fmt`.** The install brings oxfmt 0.79.0, which reformats code that oxfmt 0.74.0 accepted (Prettier 3.10.1 underneath: an arrow function whose parameters fit now hugs the call, a chained call that fits goes on one line, `yield* a.pipe(…)` with an inner comment gets parentheses). Measured on `HEAD`: 18 files change, 16 of them upstream files that the target already formats; **2 are Loom's**: `evals/loom-handback/grade.ts` (Loom-only, 5 lines become 1) and `apps/mobile/src/lib/filePreview.test.ts` (5 Loom-added lines become 4). Any Loom line S1 writes by hand inside a hunk may also need it. `vp fmt` fixes all of it; `vp fmt --check` (part of `vp check`) fails until it runs.
- **Lint: expect nothing new from the toolchain.** oxlint 1.94.0 over `HEAD` with `HEAD`'s config reports 12 new findings, all in upstream files that #42489 itself fixed (3 `react/immutability`, 9 now-unused `react/purity`, `react/exhaustive-effect-dependencies`, `react/set-state-in-effect` and `react/static-components` disables) and all taken from upstream in the trial; **0 on Loom-only files or Loom-added lines**. The new `t3code/no-layout-command-approval-writes` rule can only fire on an import of `LayoutCommandApprovalWrites`, a module Loom has never referenced: 0. Whatever S1's first `vp check` lint pass shows is from Loom lines S1 rewrites onto upstream's shapes, or Loom strings inside upstream components (translation lint, other zones), not the version bump.
- **Typecheck.** vite-plus 1.7+ moves `vp check`'s type-aware lint and type check to tsrs, but Loom's config has `typeAware: false, typeCheck: false`, so neither runs; `vp run typecheck` uses `@effect/tsgo` 0.67.1, unchanged, and `tsconfig.effect.json` is unchanged. Effect 4.1.6's type-level changes (`Effect.catchTag` data-first inference, `Effect.catchReasons` exhaustive-handler inference, `Match.*` handlers now receive the selector's arguments, built-in `annotations.toCode` moved to `Codegen`) have no Loom-only exposure by grep except three `Stream.merge` sites (`loom/economics/RerouteSweep.ts`, `loom/projection/LoomGoalBroadcast.ts`) where both inputs now start immediately (a runtime change, not a type error; S4 covers the goal and economics views).
- **Vitest 5.1.1.** `userEvent` now advances fake timers while it runs (vitest#11242); upstream fixed its one affected test. No Loom-added line combines `userEvent` with fake timers.
- **Knip** (`vp run knip:check`) after `vp i`: knip 6.34.0 unchanged; expect it clean if the two knip hunks are resolved as above.
