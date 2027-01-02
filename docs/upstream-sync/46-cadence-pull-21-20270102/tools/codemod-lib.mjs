// Shared by contractsbarrel.mjs and effectbarrels.mjs: load oxc, list the sources of a checkout,
// apply span edits, print the summary. Plain Node, no install needed.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

const argv = process.argv.slice(2);
export const WRITE = argv.includes("--write");
export const ROOT = NodePath.resolve(argv.find((a) => !a.startsWith("--")) ?? ".");

// The first root with an install wins: OXC_ROOT, the checkout, the current directory, the running release.
const ROOTS = [
  process.env.OXC_ROOT,
  ROOT,
  process.cwd(),
  `${NodeOS.homedir()}/loom-releases/current`,
];
export function installed(pattern) {
  for (const root of ROOTS.filter(Boolean)) {
    const hit = NodeFS.globSync(`node_modules/.pnpm/${pattern}`, { cwd: root }).sort().at(-1);
    if (hit) return NodePath.join(root, hit);
  }
  throw new Error(
    `no install holds ${pattern}; set OXC_ROOT to a checkout or release that has one`,
  );
}
const oxc = installed("oxc-parser@*/node_modules/oxc-parser/src-js/index.js");
const { parseSync } = await import(oxc);
export const parse = (file, text) => parseSync(file, text, { showSemanticErrors: true });

const SOURCE = /\.([cm]?[jt]s|[jt]sx)$/;
const SKIP_DIRS = new Set(["node_modules", ".git", ".repos", ".t3", ".artifacts", "dist"]);
function sources() {
  let top = "";
  try {
    top = NodeChildProcess.execFileSync("git", ["-C", ROOT, "rev-parse", "--show-toplevel"], {
      stdio: "pipe",
    })
      .toString()
      .trim();
  } catch {}
  if (top === NodeFS.realpathSync(ROOT)) {
    const args = ["-C", ROOT, "ls-files", "-z", "--cached", "--others", "--exclude-standard"];
    const all = NodeChildProcess.execFileSync("git", args, { maxBuffer: 1 << 28 })
      .toString()
      .split("\0");
    return [...new Set(all)].filter((f) => SOURCE.test(f) && !f.startsWith(".repos/")).sort();
  }
  const out = [];
  const visit = (dir) => {
    for (const e of NodeFS.readdirSync(NodePath.join(ROOT, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) visit(rel);
      } else if (SOURCE.test(e.name)) out.push(rel);
    }
  };
  visit("");
  return out.sort();
}

export function walk(node, visit, parent = null, key = "") {
  if (Array.isArray(node)) for (const n of node) walk(n, visit, parent, key);
  else if (node && typeof node === "object") {
    if (typeof node.type === "string") visit(node, parent, key);
    for (const k in node)
      if (k !== "type") walk(node[k], visit, node.type ? node : parent, node.type ? k : key);
  }
}

/** A statement plus its trailing `// comment`; null when other code shares the line. */
export function statementSpan(text, node) {
  let eol = text.indexOf("\n", node.end);
  if (eol < 0) eol = text.length;
  const rest = /^[ \t]*(\/\/.*?)?\r?$/.exec(text.slice(node.end, eol));
  const sol = text.lastIndexOf("\n", node.start - 1) + 1;
  if (!rest || text.slice(sol, node.start).trim()) return null;
  return { start: node.start, end: eol, comment: rest[1] ?? "" };
}

// oxfmt's shape at 100 columns: a lone name never breaks, a comment beside a name always does.
export function named(head, names, from, comment = "") {
  const tail = `} from "${from}";`;
  const trailing = comment ? ` ${comment}` : "";
  const line = `${head} { ${names.map((n) => n.text).join(", ")} ${tail}`;
  const loose = names.some((n) => n.comment);
  if (!loose && (names.length === 1 || line.length <= 100)) return line + trailing;
  const rows = names.map((n) => `  ${n.text},${n.comment ? ` ${n.comment}` : ""}\n`).join("");
  return `${head} {\n${rows}${tail}${trailing}`;
}

/** `text: null` deletes the whole line. */
export function applyEdits(text, edits) {
  for (const e of edits.toSorted((a, b) => b.start - a.start)) {
    let end = e.end;
    if (e.text === null) {
      end += 1;
      // Two blank lines left around a deleted line collapse to one.
      if (/(^|\n)\r?\n$/.test(text.slice(0, e.start)) && /^\r?\n/.test(text.slice(end))) end += 1;
    }
    text = text.slice(0, e.start) + (e.text ?? "") + text.slice(end);
  }
  return text;
}

/**
 * `transform({ file, text, ast })` returns `{ edits, blocked: [{ at, why }], notes: [{ at, why }] }`.
 * One blocked form leaves the whole file as it was.
 */
export function run({ name, mentions, ignore = () => false, transform }) {
  const changed = [],
    blocked = [],
    conflicted = [],
    notes = [];
  for (const file of sources()) {
    if (ignore(file)) continue;
    const abs = NodePath.join(ROOT, file);
    let text;
    try {
      text = NodeFS.readFileSync(abs, "utf8");
    } catch {
      continue; // listed by git, deleted on disk
    }
    if (!mentions.test(text)) continue;
    if (/^(<{7}|>{7})( |$)/m.test(text)) {
      conflicted.push(file);
      continue;
    }
    const ast = parse(file, text);
    const line = (at) => text.slice(0, at).split("\n").length;
    if (ast.errors.length) {
      blocked.push(
        `${file}:${line(ast.errors[0].labels?.[0]?.start ?? 0)} does not parse: ${ast.errors[0].message}`,
      );
      continue;
    }
    const r = transform({ file, text, ast });
    for (const n of r.notes ?? []) notes.push(`${file}:${line(n.at)} ${n.why}`);
    if (r.blocked.length) {
      for (const b of r.blocked) blocked.push(`${file}:${line(b.at)} ${b.why}`);
      continue;
    }
    if (!r.edits.length) continue;
    const next = applyEdits(text, r.edits);
    const bad = parse(file, next).errors[0];
    if (bad) {
      blocked.push(`${file}:0 left alone, the rewrite would not parse: ${bad.message}`);
      continue;
    }
    changed.push(file);
    if (WRITE) NodeFS.writeFileSync(abs, next);
  }
  const list = (title, rows) =>
    rows.length && console.log(`\n${title}\n${rows.map((r) => `  ${r}`).join("\n")}`);
  list(WRITE ? "rewritten" : "would rewrite", changed);
  list("left as they are, by design", notes);
  list("SKIPPED, conflict markers", conflicted);
  list("CANNOT REWRITE, file untouched, fix by hand", blocked);
  console.log(
    `\n${name} ${WRITE ? "--write" : "--dry-run"}: ${WRITE ? "rewritten" : "would rewrite"} ${changed.length} | cannot ${blocked.length} | conflicted ${conflicted.length} | notes ${notes.length}`,
  );
  process.exitCode = blocked.length || conflicted.length ? 1 : 0;
}
