// Duplicate object-literal keys, `case` labels and interface members via oxc's AST: what a silent
// merge of two sides' list entries leaves. Prints file:line kind name. Read-only; from the root:
//   node docs/upstream-sync/46-cadence-pull-21-20270102/tools/astdupes.mjs <tree> [list-file]
// Arguments as oxcsweep.mjs.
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
const keyName = (k, computed) =>
  !k || computed
    ? null
    : k.type === "Identifier"
      ? k.name
      : k.type === "Literal"
        ? String(k.value)
        : null;
let hits = 0,
  swept = 0;
for (const f of files) {
  const abs = NodePath.join(tree, f);
  if (!NodeFS.existsSync(abs)) continue;
  swept++;
  const src = NodeFS.readFileSync(abs, "utf8");
  const line = (o) => src.slice(0, o).split("\n").length;
  const report = (kind, name, node) => {
    hits++;
    console.log(`${f}:${line(node.start)} ${kind} ${name}`);
  };
  const walk = (n) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) return n.forEach(walk);
    if (n.type === "ObjectExpression") {
      const seen = new Set();
      for (const p of n.properties) {
        const k = p.type === "Property" && p.kind === "init" ? keyName(p.key, p.computed) : null;
        if (k === null) continue;
        if (seen.has(k)) report("object-key", k, p);
        else seen.add(k);
      }
    }
    if (n.type === "SwitchStatement") {
      const seen = new Set();
      for (const c of n.cases) {
        if (!c.test) continue;
        const t = src.slice(c.test.start, c.test.end);
        if (seen.has(t)) report("case", t, c);
        else seen.add(t);
      }
    }
    if (n.type === "TSInterfaceBody" || n.type === "TSTypeLiteral") {
      const seen = new Set();
      for (const m of n.body ?? n.members ?? []) {
        const k = m.type === "TSPropertySignature" ? keyName(m.key, m.computed) : null;
        if (k === null) continue;
        if (seen.has(k)) report("type-member", k, m);
        else seen.add(k);
      }
    }
    for (const v of Object.values(n)) if (v && typeof v === "object") walk(v);
  };
  walk(parseSync(f, src).program);
}
console.log(`files ${swept} | hits ${hits}`);
