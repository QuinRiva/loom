## Appendix B.1: config, manifests, lockfile and toolchain (7 files, 49 hunks, 10 `loom:` lines)

Read with §7 (the rules), §8 (the rulings) and the cross-zone table in §7.3. Written from a read of both sides of every hunk in the trial merge; "@line" numbers are lines of the mid-merge trial file and move as hunks resolve. A row marked "reads" in the last column is on Gate 1's list.

**S0 note.** The three `exitStatus` edits under "Unmarked files S1 must edit" are made by the S1 server lane, not the lead (§7.3); this file's other rows are the lead's.

**Headline.** Every manifest hunk is a union; one Loom hunk is superseded; nothing needs Carl. **The merge drops no Loom dependency silently**: all 190 Loom-added lines in the eight Loom-touched manifests (`apps/server`, `apps/web`, `evals`, root, `client-runtime`, `provider-pi`, `shared` `package.json`, and `pnpm-workspace.yaml`) are present in the trial tree; 23 of them sit only inside conflict markers (the bundled-pi and `google-auth-library` server lines, `jsdom`, `loom-evals`, the four `packages/shared` exports, and the four pi lines in `pnpm-workspace.yaml`), so the resolutions below must keep them. Every Loom `catalog:` reference resolves (`@earendil-works/pi-coding-agent` from Loom's own catalog line; `remark-gfm`, `remark-parse`, `unified` from upstream's). Upstream removed five dependency entries from manifests (`@t3tools/provider-grok` from `apps/server` and `client-runtime`, the whole `packages/provider-grok`, and `@t3tools/provider-testing` / `@effect/platform-node` devDependencies from `provider-fx` and `provider-kiro`); the only Loom importer is the Grok driver import in `apps/server/src/provider/builtInDrivers.ts` (B.4's hunk 1, §7.3). **The toolchain is unchanged** apart from Effect: vite-plus 1.8.0 (so oxlint, oxfmt and Vitest unchanged), Node 26.13.1, pnpm 12.14.0, `@effect/tsgo` 0.67.1, knip 6.34.0 (now patched). **Effect 4.1.6 to 4.2.0 (#47767)** is the one toolchain change with Loom exposure: `ChildProcessSpawner.makeHandle` now requires an `exitStatus` field, which fails typecheck at three sites in two Loom-only test files (§ Unmarked files S1 must edit). All three Effect patches (`effect`, `@effect/vitest`, `@effect/platform-node-shared`, all upstream's, re-cut to 4.2.0) apply cleanly to the 4.2.0 tarballs; Loom patches none of them. Gate 1 reads the `apps/web/vite.config.ts` hunk (a supersession) and the `packages/shared/package.json` hunk (four Loom exports live only inside the markers).

### Paths in this zone
- `apps/server/package.json` · 2 hunks · 0 `loom:` lines · [2/2c@38] [1/3c@76]
- `apps/web/package.json` · 1 hunk · 0 · [2/1c@122]
- `apps/web/vite.config.ts` · 1 hunk · 5 (1 in the hunk) · [4/5c·L1@247]
- `package.json` · 1 hunk · 0 · [1/1c@40]
- `packages/shared/package.json` · 1 hunk · 0 · [15/7c@375]
- `pnpm-lock.yaml` · 41 hunks · 0 · take upstream's whole
- `pnpm-workspace.yaml` · 2 hunks · 5 (2 in the hunks) · [5/3c·L1@46] [3/1c·L1@283]

### Per-hunk doctrine

#### `pnpm-lock.yaml` (41 hunks, 0 `loom:` lines)
Every upstream bump this week (#47767 Effect 4.2.0, Clerk 3.36.0 / 6.50.1 / 0.1.25 / expo-native-components 1.0.0, `@cursor/sdk` 1.5.5, General Translation v12 #46460, the `apps/mobile-nitro` workspace and its `nitro-ui-*` 0.3.0 set #49141, Blume 2.2.7 for `apps/docs` #44630, `@opencode-ai/sdk` 1.15.13, `katex`, `koffi`, `@breezystack/lamejs`) against Loom's own dependency set.

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| all 41 | many | every bump | Loom's resolved deps: pi 1.6.1 and its patch, the web MDX set, `@huggingface/transformers`, `onnxruntime-node`, `google-auth-library`, `jsdom`, the `@types/hast` 3.0.5 override, the `@pierre/diffs` patch hash | take upstream (standing ruling, pull 16 §8.2, DL-1220) | `git checkout --theirs pnpm-lock.yaml` after the six manifest hunks below are resolved, then `vp i` until a pass leaves the lockfile byte-identical. Never hand-merge. Pass 1 should change it only by Loom's dependencies (the list in "Loom side") plus a re-hashed `@pierre/diffs@1.7.0-beta.4` patch: the patch file merged silently as Loom's `VirtualizedFileDiff.js` hunk plus upstream's new `RowSource.js` and `parsePatchFiles.js` hunks (#48057, #47084), so its content, and hash, is neither side's. Anything else in that diff is a manifest resolved wrongly | no |

#### `pnpm-workspace.yaml` (2 hunks, 5 `loom:` lines in the file)
Upstream bumped Effect to 4.2.0 (#47767: every `@effect/*` catalog line, `effect`, and the three Effect patch entries renamed), Clerk, `@cursor/sdk` 1.5.5, dropped the four GT patches and the `gt-react-native` override (#46460), added `apps/mobile-nitro/Modules/*` to `packages:` (#49141), and patch entries for `knip@6.34.0`, `@opencode-ai/sdk@1.15.13` and four `nitro-ui-*` packages. Loom's pi lines are PR #629's (pi 1.6.1).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @46 | 5/3c | Clerk catalog bumps (#48714 and later) | `# loom: the bundled, patched pi (apps/server and provider-pi both depend on it)` and `"@earendil-works/pi-coding-agent": 1.6.1` (Loom #629), then base-text Clerk 3.33.0 / 6.47.0 / 0.1.20 | U | Loom's two pi lines, then upstream's three: `"@clerk/backend": 3.36.0`, `"@clerk/clerk-js": 6.50.1`, `"@clerk/electron": 0.1.25`. Drop the three base-text Clerk lines | no |
| 2 @283 | 3/1c | #48714 Clerk expo-native-components 1.0.0 (patch renamed, content identical) | base-text `"@clerk/expo-native-components@0.4.8"` line, then `# loom: pi-coding-agent patch (fork-only dependency)` and `"@earendil-works/pi-coding-agent@1.6.1": patches/@earendil-works__pi-coding-agent@1.6.1.patch` | U | Upstream's `"@clerk/expo-native-components@1.0.0": patches/@clerk__expo-native-components@1.0.0.patch`, then Loom's two pi patch lines. Drop the 0.4.8 line: its patch file is renamed away in the trial (it is the one `patchedDependencies` path with no file). After resolution all 48 referenced patch files exist and every file under `patches/` is referenced | no |

Silently merged and correct: Loom's `allowBuilds` lines (`@google/genai`, `onnxruntime-node`, `protobufjs`), `minimumReleaseAge: 0` (upstream's new `minimumReleaseAgeExclude` entries for the GT `samsara` prereleases and `nitro-*` stay inert under it), the `@types/hast: 3.0.5` override; upstream's `effect@4.2.0` patch (the MCP Events extension on `effect/ai`, which Loom's workstream tools register beside; `McpServer.addTool`'s signature is unchanged in 4.2.0), `@effect/vitest@4.2.0` and `@effect/platform-node-shared@4.2.0` patches, `jsonc-parser` and `@formatjs/intl-*` catalog lines, the `react-native-image-viewing` package extension and the `@vitejs/plugin-react>oxc-transform-react` peer rule.

#### `apps/server/package.json` (2 hunks, 0 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @38 | 2/2c | #35704 `@cursor/sdk` 1.5.5; #35910 (read-aloud) adds `@breezystack/lamejs` | `"@cursor/sdk": "1.5.2"` (pull 17's bump, superseded) and `"@earendil-works/pi-coding-agent": "catalog:"` (bundled pi, Loom #629) | U | `"@breezystack/lamejs": "1.2.7",` `"@cursor/sdk": "1.5.5",` then `"@earendil-works/pi-coding-agent": "catalog:",`. The pi line exists only inside the markers | no |
| 2 @76 | 1/3c | #47948 adds `jsonc-parser`; #35910 adds `katex`, `koffi` | `"google-auth-library": "10.9.1"` (thread-search embedder dependencies, `67e2374a4d8`) | U | `"google-auth-library": "10.9.1",` then upstream's `"jsonc-parser": "catalog:",` `"katex": "^0.18.2",` `"koffi": "3.3.6",` (alphabetical; `vp fmt`'s `sortPackageJson` would reorder anyway). The Loom line exists only inside the markers. `@huggingface/transformers` and `onnxruntime-node` sit outside the markers and survived; upstream's removal of `@t3tools/provider-grok` and the `record:grok-replay` script merged cleanly (B.4 owns the Grok import) | no |

#### `apps/web/package.json` (1 hunk, 0 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @122 | 2/1c | #46460 General Translation v12: `gt` 2.27.0 to `3.0.0-samsara.16` | base-text `"gt": "2.27.0"` and `"jsdom": "^30.0.1"` (Loom's jsdom tests, `7364cd72449`) | U | `"gt": "3.0.0-samsara.16",` then `"jsdom": "^30.0.1",`. The jsdom line exists only inside the markers; without it the 12 jsdom tests on the root allow-list (`vite.config.ts` l.8 to 20) fail to start. Upstream's `gt-react` 12, `@generaltranslation/compiler` and `diff` 9.0.0 lines merged outside the markers. What GT v12 means for Loom's strings is the docs researcher's §5.1 | no |

#### `apps/web/vite.config.ts` (1 hunk, 5 `loom:` lines in the file)
#46738 ("browser tests no longer reach the live server through T3CODE_PORT") gates the dev proxy on `mode !== "test"` (trial l.536), the same fix as Loom's DL-1700 guard (`5289ef4f440`, pull 14). #46519 adds a `backendHost` parameter (`T3CODE_HOST`) to `resolveDevProxyTarget` and makes the target numeric loopback (`127.0.0.1` or `[::1]`).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @247 | 4/5c | #46519 `resolveDevProxyTarget(T3CODE_PORT, T3CODE_HOST, configuredWsUrl)` | `// loom: never under Vitest: …` and `const devProxyTarget = process.env.VITEST ? undefined : resolveDevProxyTarget(process.env.T3CODE_PORT, configuredWsUrl);` | Superseded | Take upstream's five lines whole; drop Loom's comment and the `process.env.VITEST` ternary. `devProxyTarget`'s only use is the proxy block at trial l.536, which upstream now skips under Vitest (`mode` is `"test"` in every Vitest run), so the browser projects never proxy to a live server either way. Do not keep both: Loom's two-argument call no longer matches the three-parameter function and fails typecheck. §8.2 line: "the browser-test proxy guard (DL-1700) is upstream's `mode !== "test"` from pull 18" | reads |

Silently merged and correct: Loom's three `node:` imports, the `.mdx` worker alias and its `decode-named-character-reference` resolver (trial l.517), and the keyed `rolldownOptions.input` with `index`, `document-viewer` and `epub-preview` (trial l.575 to 579). Upstream's new `gtCompiler()` build plugin (l.471) and its test-file-aware project selection (`cliTestFiles`) sit beside them. Dev single-origin is intact: the proxied prefixes are unchanged and still come from `DEV_PROXIED_PATH_PREFIXES`.

#### `package.json` (1 hunk, 0 `loom:` lines)
#48543 (wire benchmarks) adds `report:wire`; #46016 replaced the three knip scripts with `"knip:check": "node scripts/knip-check.ts"` (merged outside the markers; the `knip:check:all` task left root `vite.config.ts`, and knip left the pre-commit `staged` hook).

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @40 | 1/1c | #48543 `report:wire` | `"loom-evals": "bash scripts/loom-evals/run.sh"` (Loom's weekly outcome dashboard, `d8a126b9b43`) | U | `"report:wire": "node scripts/metrics/wire/wire-metrics.ts",` then `"loom-evals": "bash scripts/loom-evals/run.sh",`. Loom's `dev:seed*`, `dev:fake-hub`, `cockpit*` and `ship` merged silently; `engines.node` is 26.13.1 on both sides. No Loom script, doc, role or skill calls `knip:check:files`, `knip:check:exports` or `knip:check:all` (`git grep` outside `package.json`, `vite.config.ts` and upstream's `scripts/check-changed*.ts` finds nothing; `~/.pi/agent/skills` and pi-craft are clean) | no |

#### `packages/shared/package.json` (1 hunk, 0 `loom:` lines)

| Hunk | Shape | Upstream PR | Loom side | Rule | Resolution | Gate 1 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 @375 | 15/7c | #49141 `./diffExcerpt`, #47431 `./reviewCommentFormat` | four Loom exports: `./planCommentAnchor.loom` (`c92d8c1a0a5`), `./documentViewerBridge.loom` (`c36e952e664`), `./documentQuery.loom` (`735d635801a`), `./reviewAuthorship.loom` (`54c6f75d873`; its closing `},` is the one after the markers) | U | Loom's four blocks, each closed with `},`, then upstream's `"./diffExcerpt": { "types": "./src/diffExcerpt.ts", "import": "./src/diffExcerpt.ts" },` and `"./reviewCommentFormat": { "types": "./src/reviewCommentFormat.ts", "import": "./src/reviewCommentFormat.ts"` (the `},` after the markers closes it). All four Loom exports exist only inside the markers; a dropped one breaks every Loom importer of that subpath (web, mobile, server) at typecheck. Check the file parses (`node -e 'JSON.parse(require("fs").readFileSync("packages/shared/package.json"))'`) | reads |

### Silently merged files in this zone Gate 2 should read
- `pnpm-workspace.yaml` (outside the markers): `minimumReleaseAge: 0`, the `@types/hast` override and Loom's three `allowBuilds` lines; all present in the trial.
- `vite.config.ts` (root; 21 Loom lines, #45941, #49141): the 12-entry jsdom allow-list (all 12 files exist in the trial), both `excludeFiles` that use it, the fmt ignores, Loom's `no-raw-mcp-registration: off` block for the workstream `registration.ts` (l.445) and the translation-lint exclusion block (l.658 to 669); upstream added `apps/mobile-nitro` to `TEST_CONFIG_PACKAGES` and to the translation-lint `files`, and repo-root runs that name files now set up only the owning projects. Loom's own tests in `packages/*` run in the `root` project, which the filter keeps whenever a named file is outside the listed packages.
- `apps/mobile/vite.config.ts`: Loom's two `reactTests` entries (`MdxDocumentView.loom.test.tsx`, `ControlCard.loom.test.tsx`) at l.34 to 35; present.
- `packages/client-runtime/package.json` (53 Loom lines; #49141 added exports beside them): parses with no duplicate keys; all 76 Loom-added lines present.
- `knip.jsonc`: Loom's 15 lines (the `apps/server` entries, `ignoreIssues`, the bundled-pi `ignoreDependencies`, the `provider-pi` / `provider-acp-registry` / `provider-fx` / `provider-kiro` blocks) beside #44630's `apps/docs` entry; the new `scripts/knip-check.ts` reads the same config and its export-workspace list is the old script's minus `provider-grok`.
- `patches/@pierre__diffs@1.7.0-beta.4.patch`: Loom's hunk at the top (`VirtualizedFileDiff.js`, the edit-session layout anchor) and upstream's two new hunks in other files; distinct `diff --git` sections, so the patch stays well formed. `vp i` applying it without error is the proof.

### Unmarked files S1 must edit
Effect 4.2.0 adds a required `exitStatus` member to `ChildProcessHandle` (`effect/src/process/ChildProcessSpawner.ts` l.112 of the 4.2.0 tarball; `makeHandle` takes `Omit<ChildProcessHandle, typeof HandleTypeId>`). Upstream added it to every fake handle in its own tests (#47767, 30 files). Three fake handles in Loom-only test files lack it and fail `vp run typecheck`. Loom-only files, so no `loom:` marker is needed:

| File | Line (HEAD) | Edit |
| --- | --- | --- |
| `apps/server/src/orchestration-v2/Adapters/PiAdapterV2.loom.test.ts` | 156 (`makeHandle` with `exitCode: Effect.never`) | add `exitStatus: Effect.never,` after `exitCode` |
| same file | 1220 (`exitCode: Effect.never`) | add `exitStatus: Effect.never,` after `exitCode` |
| `packages/provider-pi/src/server/status.loom.test.ts` | 40 (`exitCode: args.includes("--version") ? Effect.succeed(ExitCode(0)) : Effect.never`) | add `exitStatus: args.includes("--version") ? Effect.succeed({ _tag: "Exited", code: ChildProcessSpawner.ExitCode(0) }) : Effect.never,` (upstream's form in `packages/provider-pi/src/server/status.test.ts`) |

Found by `grep -l makeHandle` over every file Loom added since the base (1,536 files) and every Loom-added line in upstream files; these are the only fake handles (`isRunning:` finds the same three).

### Left for the integration tracks (S2)
- **`vp i` first.** The workspace gains `apps/mobile-nitro`, its eight `Modules/*` packages, `apps/docs` and `packages/audio-cpp`; the install downloads the `nitro-hermes` Linux binary and the `nitro-ui-*` set. No new `allowBuilds` entry is needed for Loom's deps.
- **Typecheck.** Beyond the three edits above, expect nothing from Effect 4.2.0 on Loom code: no export that Loom-only code imports was removed or renamed (every `export declare` of `Effect`, `Layer`, `Schema`, `http/HttpClient` and the rest changed only by optional parameters), `McpServer.addTool` and `McpSchema.Tool` are unchanged, and no Loom code uses the APIs upstream had to change (`instanceof McpSchema.InputRequired`, an `ENOTDIR` defect check, `fd?.type` on extra stdio fds). `apps/mobile-nitro` now joins `vp run typecheck` and `vp test` through its own `vite.config.ts` tasks (1,023 tracked files, 56 test files): S2's first full typecheck is slower and any failure there is upstream's.
- **Lint and format: nothing new from the toolchain.** vite-plus 1.8.0 is unchanged, so oxlint and oxfmt are too. Upstream added no lint rule; two rules widened. `t3code/no-global-process-runtime` now also flags destructuring (`const { platform } = process`) and `t3code/no-inline-schema-compile` now also matches an aliased `import * as S from "effect/Schema"`. Neither pattern occurs in Loom code (`git grep` for both over `HEAD`: 0 Loom hits; the only alias is in `scripts/knip-schemas.test.ts`, which upstream deleted).
- **Knip.** `vp run knip:check` now runs `scripts/knip-check.ts` (one cached pass, patched knip); expect it clean if the six manifest hunks are resolved as above.
- **Deploy build (for S4 and the deploy section).** `loom-deploy`'s default build is `pnpm build`, which is `vp run --filter './apps/*' build`; after the merge that builds `apps/docs` (Blume, #44630) because `apps/marketing`'s build task now depends on `@t3tools/docs#build`. Loom does not serve either site. Carl's `~/loom-releases/deploy.json` sets no `build`, so the first deploy pays for the Blume build. See the findings file, seam "Scripts".
