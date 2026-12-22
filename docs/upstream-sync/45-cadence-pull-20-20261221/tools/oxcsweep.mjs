// oxc parse sweep: a binding declared twice (the doubled import esbuild's `parsesweep.mjs` cannot
// see), duplicate exports, bad syntax. Read-only; run from the worktree root:
//   node docs/upstream-sync/45-cadence-pull-20-20261221/tools/oxcsweep.mjs <tree> [list-file]
// [list-file] defaults to .artifacts/pull20-measure/both-modified-automerged.txt; non-TS is skipped.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
const main =
  NodeFS.globSync(
    "node_modules/.pnpm/oxc-parser@0.161.0/node_modules/oxc-parser/src-js/index.js",
  )[0] ??
  NodeFS.globSync("node_modules/.pnpm/oxc-parser@*/node_modules/oxc-parser/src-js/index.js")
    .sort()
    .at(-1);
const { parseSync } = await import(new URL(main, `file://${process.cwd()}/`).href);
const [tree, list = ".artifacts/pull20-measure/both-modified-automerged.txt"] =
  process.argv.slice(2);
const files = NodeFS.readFileSync(list, "utf8")
  .split(/\s+/)
  .filter((f) => /\.(ts|tsx|mts|mjs)$/.test(f));
let bad = 0,
  swept = 0;
for (const f of files) {
  const abs = NodePath.join(tree, f);
  if (!NodeFS.existsSync(abs)) continue;
  swept++;
  const src = NodeFS.readFileSync(abs, "utf8");
  for (const e of parseSync(f, src, { showSemanticErrors: true }).errors) {
    bad++;
    console.log(`${f}:${src.slice(0, e.labels?.[0]?.start ?? 0).split("\n").length} ${e.message}`);
  }
}
console.log(`swept ${swept} | errors ${bad}`);
