// Rewrites named imports from `effect` and `@effect/platform-node` into the namespace imports
// `effecttsgo/prefer-namespace-import` requires (Appendix D, D.1). Reports only, unless --write.
//   node docs/upstream-sync/46-cadence-pull-21-20270102/tools/effectbarrels.mjs <checkout> [--write]
// A dynamic import() of a barrel is left: the rule does not report it. Exits 1 while a file is left.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import { installed, parse, run, statementSpan, walk } from "./codemod-lib.mjs";

const PACKAGE = /^(effect|@effect\/platform-node)(\/|$)/;
const DIST = {
  effect: installed("effect@*/node_modules/effect/dist"),
  "@effect/platform-node": installed(
    "@effect+platform-node@*/node_modules/@effect/platform-node/dist",
  ),
};
const ALIAS = { Array: "Arr" }; // upstream's one renamed namespace

const shapes = new Map();
/** What a module of the two packages exports: whole modules (`export * as X`), forwarded names, its own names. */
function shape(specifier) {
  if (shapes.has(specifier)) return shapes.get(specifier);
  const pkg = PACKAGE.exec(specifier)[1];
  const sub = specifier.slice(pkg.length + 1);
  const file = [`${sub}.js`, NodePath.join(sub, "index.js")]
    .map((f) => NodePath.join(DIST[pkg], f))
    .find((f) => NodeFS.existsSync(f));
  if (!file) return null;
  const out = readShape(file, pkg);
  shapes.set(specifier, out);
  return out;
}
function readShape(file, pkg) {
  const out = { modules: new Map(), own: new Set(), foreign: new Set(), open: false };
  const dir = NodePath.dirname(NodePath.relative(DIST[pkg], file));
  const to = (rel) => `${pkg}/${NodePath.join(dir, rel).replace(/\.js$/, "")}`;
  for (const n of parse(file, NodeFS.readFileSync(file, "utf8")).program.body) {
    const relative = n.source?.value.startsWith(".");
    if (n.type === "ExportAllDeclaration") {
      const sibling = /^@effect\/platform-node-shared\/(\w+)$/.exec(n.source.value);
      if (!n.exported && sibling) {
        // NodeCrypto and others forward the shared package whole; its names are theirs.
        const shared = NodePath.join(
          DIST[pkg],
          "../../platform-node-shared/dist",
          `${sibling[1]}.js`,
        );
        const inner = readShape(NodeFS.realpathSync(shared), pkg);
        for (const name of inner.own) out.own.add(name);
        out.open ||= inner.open;
      } else if (!n.exported || !relative) out.open = true;
      else out.modules.set(n.exported.name, { from: to(n.source.value), member: null });
    } else if (n.type === "ExportNamedDeclaration") {
      for (const s of n.specifiers) {
        if (relative)
          out.modules.set(s.exported.name, { from: to(n.source.value), member: s.local.name });
        else if (n.source) out.foreign.add(s.exported.name);
        else out.own.add(s.exported.name);
      }
      const d = n.declaration;
      for (const id of [d?.id, ...(d?.declarations ?? []).map((v) => v.id)])
        if (id) out.own.add(id.name);
    }
  }
  // A type-only export is absent from the .js, so names come from the declarations too.
  if (!NodeFS.existsSync(file.replace(/\.js$/, ".d.ts"))) return out;
  const dts = NodeFS.readFileSync(file.replace(/\.js$/, ".d.ts"), "utf8");
  for (const m of dts.matchAll(
    /^export (?:declare )?(?:abstract )?(?:type|interface|class|const|function|namespace|enum) (\w+)/gm,
  ))
    out.own.add(m[1]);
  return out;
}

const KEYS = new Set([
  "Property",
  "PropertyDefinition",
  "MethodDefinition",
  "TSPropertySignature",
  "TSMethodSignature",
  "AccessorProperty",
]);
const BINDS = new Set(["id", "params", "param", "name", "label", "rest"]);
/** Every use of `name`, or the node that makes a blind rename unsafe. */
function uses(program, name) {
  const at = [];
  let clash = null;
  const pattern = new Set();
  walk(program, (n, p, k) => {
    if ((n.type === "ObjectPattern" || n.type === "ArrayPattern") && k !== "left") pattern.add(n);
    if (n.type !== "Identifier" || n.name !== name) return;
    if (p.type === "ImportSpecifier" || p.type === "ImportNamespaceSpecifier") return;
    if (p.type === "MemberExpression" && k === "property" && !p.computed) return;
    if (p.type === "TSQualifiedName" && k === "right") return;
    if (KEYS.has(p.type) && k === "key" && !p.computed && !p.shorthand) return;
    if (p.type === "Property" && p.shorthand) {
      if (k === "key") at.push({ start: n.start, end: n.end, shorthand: true });
      return;
    }
    if (p.type === "ExportSpecifier" || p.type === "TSTypePredicate" || BINDS.has(k)) clash ??= n;
    else at.push({ start: n.start, end: n.end });
  });
  for (const o of pattern)
    walk(o, (n) => {
      if (n.type === "Identifier" && n.name === name) clash ??= n;
    });
  return { at, clash };
}

function transform({ text, ast }) {
  const edits = [],
    blocked = [],
    notes = [];
  const program = ast.program;
  const namespaces = new Map(); // module -> { local, type }
  for (const n of program.body)
    if (n.type === "ImportDeclaration" && n.specifiers[0]?.type === "ImportNamespaceSpecifier")
      namespaces.set(n.source.value, {
        local: n.specifiers[0].local.name,
        type: n.importKind === "type",
      });

  for (const n of program.body) {
    if (!n.source || !PACKAGE.test(n.source.value)) continue;
    if (n.type !== "ImportDeclaration") continue; // re-exports are outside the rule
    const specs = n.specifiers.filter((s) => s.type === "ImportSpecifier");
    if (!specs.length) continue;
    const from = n.source.value;
    const known = shape(from);
    const span = statementSpan(text, n);
    const block = (why) => blocked.push({ at: n.start, why });
    if (!known) block(`no module ${from} in the installed package`);
    else if (!span || specs.length !== n.specifiers.length)
      block("shares its line, or mixes a default import");
    else if (ast.comments.some((c) => c.start >= n.start && c.end <= n.end))
      block("holds a comment between the braces");
    else {
      const lines = new Map(); // module -> { local, type }
      const kept = [];
      for (const s of specs) {
        const name = s.imported.name;
        const isType = n.importKind === "type" || s.importKind === "type";
        const hit =
          known.modules.get(name) ?? (known.own.has(name) ? { from, member: name } : null);
        if (!hit) {
          if (known.open || known.foreign.has(name)) kept.push(text.slice(s.start, s.end));
          else block(`${from} exports no \`${name}\``);
          continue;
        }
        if (!hit.member) {
          lines.set(`${hit.from} ${s.local.name}`, {
            from: hit.from,
            local: s.local.name,
            type: isType,
          });
          continue;
        }
        // A member: reach it through its module's namespace.
        const last = hit.from.split("/").at(-1);
        const old = namespaces.get(hit.from);
        // `Platform…` is upstream's spelling where node:crypto already holds `NodeCrypto`.
        const free = (name) => {
          const taken = uses(program, name);
          return !taken.at.length && !taken.clash;
        };
        const names = [
          ALIAS[last] ?? last,
          ...(last.startsWith("Node") ? [`Platform${last}`] : []),
        ];
        const local = old?.local ?? names.find((name) => name === s.local.name || free(name));
        if (old?.type && !isType) {
          block(
            `\`${name}\` is a value and ${hit.from} is imported as a type: make that import a value`,
          );
          continue;
        }
        if (!local) {
          block(`\`${names[0]}\`, the namespace \`${name}\` needs, already names something here`);
          continue;
        }
        const found = uses(program, s.local.name);
        if (found.clash) {
          blocked.push({
            at: found.clash.start,
            why: `\`${s.local.name}\` is also declared or re-exported here`,
          });
          continue;
        }
        for (const u of found.at)
          edits.push({
            start: u.start,
            end: u.end,
            text: `${u.shorthand ? `${s.local.name}: ` : ""}${local}.${hit.member}`,
          });
        if (old) continue;
        const key = `${hit.from} ${local}`;
        lines.set(key, { from: hit.from, local, type: isType && (lines.get(key)?.type ?? true) });
      }
      if (kept.length)
        notes.push({
          at: n.start,
          why: `${kept.join(", ")} from ${from}: another package's name, which the rule allows`,
        });
      if (!lines.size && kept.length === specs.length) continue;
      const mark = span.comment ? ` ${span.comment}` : "";
      const out = [...lines.values()].map(
        (l) => `import ${l.type ? "type " : ""}* as ${l.local} from "${l.from}";${mark}`,
      );
      if (kept.length)
        out.push(
          `import ${n.importKind === "type" ? "type " : ""}{ ${kept.join(", ")} } from "${from}";${mark}`,
        );
      edits.push({ start: span.start, end: span.end, text: out.length ? out.join("\n") : null });
    }
  }
  return { edits, blocked, notes };
}

run({
  name: "effectbarrels",
  mentions: /import[^;"]*\{[^;"]*from "(effect|@effect\/platform-node)["/]/,
  // Where lint turns the rule off: generated GraphQL, plain JavaScript, the two Astro sites.
  ignore: (f) => /\.graphql\.ts$|\.[cm]?jsx?$|^apps\/(marketing|docs)\//.test(f),
  transform,
});
