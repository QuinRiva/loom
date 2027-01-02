// Rewrites each import of the deleted `@t3tools/contracts` root into imports of the subpath that
// declares each name, in upstream's shape (Appendix D, D.1). Reports only, unless --write.
//   node docs/upstream-sync/46-cadence-pull-21-20270102/tools/contractsbarrel.mjs <checkout> [--write]
// Exits 1 while any file is left for a person.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import { ROOT, named, parse, run, statementSpan, walk } from "./codemod-lib.mjs";

const BARE = "@t3tools/contracts";
const SRC = NodePath.join(ROOT, "packages/contracts/src");
const manifest = JSON.parse(NodeFS.readFileSync(NodePath.join(SRC, "../package.json"), "utf8"));
const subpathOf = new Map(); // module file -> subpath (packages/contracts/package.json must be resolved first)
for (const [key, value] of Object.entries(manifest.exports)) {
  const target = typeof value === "string" ? value : (value.import ?? value.types);
  if (key !== ".") subpathOf.set(NodePath.basename(target), key.slice(2));
}

// name -> Map(module file -> "declares" | "forwards")
const homes = new Map();
const home = (name, file, how) => {
  const at = homes.get(name) ?? homes.set(name, new Map()).get(name);
  if (at.get(file) !== "declares") at.set(file, how);
};
const modules = NodeFS.readdirSync(SRC).filter(
  (f) =>
    f.endsWith(".ts") && !f.endsWith(".test.ts") && f !== "index.ts" && f !== "slackBridge.loom.ts",
);
const programs = new Map(
  modules.map((f) => {
    const { program, errors } = parse(f, NodeFS.readFileSync(NodePath.join(SRC, f), "utf8"));
    // A module that does not parse would read as one that exports nothing.
    if (errors.length)
      throw new Error(
        `packages/contracts/src/${f} does not parse (${errors[0].message}): resolve it first`,
      );
    return [f, program.body];
  }),
);
function exportsOf(file, add, seen = new Set()) {
  if (seen.has(file)) return;
  seen.add(file);
  const body = programs.get(file) ?? [];
  const imported = new Set(
    body
      .filter((n) => n.type === "ImportDeclaration")
      .flatMap((n) => n.specifiers.map((s) => s.local.name)),
  );
  for (const n of body) {
    if (n.type === "ExportAllDeclaration") {
      if (n.exported) add(n.exported.name, "declares");
      else if (n.source.value.startsWith("./"))
        exportsOf(n.source.value.slice(2), (name) => add(name, "forwards"), seen);
    } else if (n.type === "ExportNamedDeclaration") {
      for (const s of n.specifiers)
        add(s.exported.name, n.source || imported.has(s.local.name) ? "forwards" : "declares");
      const d = n.declaration;
      for (const id of [d?.id, ...(d?.declarations ?? []).map((v) => v.id)])
        if (id) add(id.name, "declares");
    }
  }
}
for (const f of modules) exportsOf(f, (name, how) => home(name, f, how));

/** The subpath that declares `name`; a module that only forwards it counts when no declaring one is public. */
function locate(name) {
  const at = [...(homes.get(name) ?? [])];
  if (!at.length) return { why: `no contracts module exports \`${name}\`` };
  for (const how of ["declares", "forwards"]) {
    const files = at.filter(([f, h]) => h === how && subpathOf.has(f)).map(([f]) => f);
    if (files.length > 1) return { why: `\`${name}\` is in two modules: ${files.join(", ")}` };
    if (files.length) return { sub: subpathOf.get(files[0]) };
  }
  return {
    why: `\`${name}\` is declared in ${at[0][0]}, which has no subpath in packages/contracts/package.json`,
  };
}

const specText = (s) => {
  const imported = s.imported ?? s.local;
  const other = s.imported ? s.local : s.exported;
  return imported.name === other.name ? imported.name : `${imported.name} as ${other.name}`;
};
function statement(keyword, names, sub, sort) {
  const types = names.every((n) => n.isType);
  const ordered = sort
    ? [...names.filter((n) => !n.isType), ...names.filter((n) => n.isType)]
    : names;
  const shared = names.every((n) => n.comment === names[0].comment) ? names[0].comment : null;
  return named(
    types ? `${keyword} type` : keyword,
    ordered.map((n) => ({
      text: !types && n.isType ? `type ${n.text}` : n.text,
      comment: shared === null ? n.comment : "",
    })),
    `${BARE}/${sub}`,
    shared ?? "",
  );
}

function transform({ text, ast }) {
  const edits = [],
    blocked = [];
  const body = ast.program.body;
  const block = (at, why) => blocked.push({ at, why });
  const hasComment = (n) => ast.comments.some((c) => c.start >= n.start && c.end <= n.end);
  /** names grouped by subpath, or reports */
  const group = (node, comment) => {
    const by = [];
    for (const s of node.specifiers) {
      if (s.type === "ImportNamespaceSpecifier" || s.type === "ImportDefaultSpecifier") {
        block(
          s.start,
          `\`${text.slice(s.start, s.end)}\` takes the whole barrel: import the modules it reads`,
        );
        continue;
      }
      const name = (s.imported ?? s.local).name;
      const { sub, why } = locate(name);
      if (why) block(s.start, why);
      else
        by.push({
          sub,
          text: specText(s),
          isType: [node.importKind, node.exportKind, s.importKind, s.exportKind].includes("type"),
          comment,
        });
    }
    return by;
  };

  const imports = body.filter((n) => n.type === "ImportDeclaration" && n.source.value === BARE);
  const spans = new Map();
  for (const n of body) {
    if (n.source?.value !== BARE) continue;
    const span = statementSpan(text, n);
    if (!span) block(n.start, "shares its line with other code");
    else if (hasComment(n)) block(n.start, "holds a comment between the braces");
    else if (n.type === "ExportAllDeclaration") block(n.start, "re-exports the whole barrel");
    else if (n.type === "ImportDeclaration" && !n.specifiers.length)
      block(n.start, "side-effect import of the barrel");
    else spans.set(n, span);
  }
  const wanted = Map.groupBy(
    imports.filter((n) => spans.has(n)).flatMap((n) => group(n, spans.get(n).comment)),
    (n) => n.sub,
  );
  const fresh = [];
  for (const [sub, names] of [...wanted].sort(([a], [b]) => (a < b ? -1 : 1))) {
    // A name imported twice in one file is one name; the value form wins.
    const unique = [...Map.groupBy(names, (n) => n.text).values()].map(
      (g) => g.find((n) => !n.isType) ?? g[0],
    );
    const old = body.find(
      (n) =>
        n.type === "ImportDeclaration" &&
        n.source.value === `${BARE}/${sub}` &&
        n.specifiers.length &&
        n.specifiers.every((s) => s.type === "ImportSpecifier"),
    );
    if (!old) {
      fresh.push(statement("import", unique, sub, true));
      continue;
    }
    const span = statementSpan(text, old);
    if (!span || hasComment(old)) {
      block(
        old.start,
        `cannot merge ${unique.map((n) => n.text).join(", ")} into this import: it holds a comment or shares its line`,
      );
      continue;
    }
    const kept = old.specifiers.map((s) => ({
      text: specText(s),
      isType: old.importKind === "type" || s.importKind === "type",
      comment: span.comment,
    }));
    const merged = [...kept, ...unique.filter((n) => !kept.some((k) => k.text === n.text))];
    edits.push({ start: span.start, end: span.end, text: statement("import", merged, sub, false) });
  }
  imports.forEach((n, i) => {
    if (!spans.has(n)) return;
    const { start, end } = spans.get(n);
    edits.push({ start, end, text: i === 0 && fresh.length ? fresh.join("\n") : null });
  });
  for (const n of body) {
    if (n.type !== "ExportNamedDeclaration" || !spans.has(n)) continue;
    const by = [...Map.groupBy(group(n, spans.get(n).comment), (x) => x.sub)].sort(([a], [b]) =>
      a < b ? -1 : 1,
    );
    const { start, end } = spans.get(n);
    edits.push({
      start,
      end,
      text: by.map(([sub, names]) => statement("export", names, sub, true)).join("\n"),
    });
  }

  // import("@t3tools/contracts") in its three forms, and vi.mock and friends.
  const respecify = (source, names, at) => {
    const found = names.map((name) => locate(name));
    for (const f of found) if (f.why) block(at, f.why);
    const subs = new Set(found.map((f) => f.sub));
    if (subs.size === 1 && found[0].sub)
      edits.push({ start: source.start, end: source.end, text: `"${BARE}/${found[0].sub}"` });
    else if (subs.size > 1)
      block(at, `one import() of names from ${[...subs].join(" and ")}: split it`);
  };
  const awaitedImport = (n) => {
    while (n?.type === "ParenthesizedExpression" || n?.type === "AwaitExpression")
      n = n.argument ?? n.expression;
    return n?.type === "ImportExpression" && n.source.value === BARE ? n : null;
  };
  const read = new Set(); // import() calls whose names were found
  walk(ast.program, (n) => {
    if (n.type === "VariableDeclarator" && n.id.type === "ObjectPattern" && awaitedImport(n.init)) {
      if (n.id.properties.some((p) => p.type !== "Property" || p.computed)) return;
      read.add(awaitedImport(n.init));
      respecify(
        awaitedImport(n.init).source,
        n.id.properties.map((p) => p.key.name),
        n.start,
      );
    } else if (n.type === "MemberExpression" && !n.computed && awaitedImport(n.object)) {
      read.add(awaitedImport(n.object));
      respecify(awaitedImport(n.object).source, [n.property.name], n.start);
    } else if (n.type === "ImportExpression" && n.source.value === BARE && !read.has(n)) {
      block(n.start, "import() of the whole barrel: name the modules it reads");
    } else if (n.type === "TSImportType" && n.source.value === BARE) {
      let q = n.qualifier;
      while (q?.left) q = q.left;
      if (q) respecify(n.source, [q.name], n.start);
      else block(n.start, "typeof import() of the whole barrel: name the module");
    } else if (n.type === "CallExpression" && n.arguments[0]?.value === BARE) {
      block(
        n.start,
        `${text.slice(n.callee.start, n.callee.end)}("${BARE}"): name the module it replaces`,
      );
    }
  });
  return { edits, blocked };
}

run({ name: "contractsbarrel", mentions: /["'`]@t3tools\/contracts["'`]/, transform });
