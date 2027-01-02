// oxc parse sweep: a binding declared twice (the doubled import esbuild's `parsesweep.mjs` cannot
// see), duplicate exports, bad syntax. Read-only; run from the worktree root:
//   node docs/upstream-sync/46-cadence-pull-21-20270102/tools/oxcsweep.mjs <tree> [list-file]
// [list-file] defaults to .artifacts/pull21-measure/both-modified-automerged.txt; non-TS is skipped.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
// oxc-parser comes from this worktree's install, or from OXC_ROOT (any checkout or release with one,
// e.g. ~/loom-releases/current) when this worktree has none.
const root = process.env.OXC_ROOT ?? process.cwd();
const main = NodeFS.globSync(
  "node_modules/.pnpm/oxc-parser@*/node_modules/oxc-parser/src-js/index.js",
  {
    cwd: root,
  },
)
  .sort()
  .at(-1);
const { parseSync } = await import(new URL(main, `file://${root}/`).href);
const [tree, list = ".artifacts/pull21-measure/both-modified-automerged.txt"] =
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
