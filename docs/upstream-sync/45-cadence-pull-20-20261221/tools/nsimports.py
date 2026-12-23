#!/usr/bin/env python3
"""Namespace uses of names a module no longer exports: for every `import * as X from "<spec>"` in the
Loom-only files and the silently merged files, each `X.Name` must be exported by the target
(following `export *` and `export {..} from`). `tools/imports.py` checks named imports only, so it
cannot see these (pull 20: nine `ProviderAdapter.ProviderAdapterV2*` uses in four Loom-only files).

Read-only. Run from the worktree root (git revisions resolve there):
  python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/nsimports.py <tree> [loom-rev] [list-file]
<tree> is the checkout to read (the trial before the merge commit, the branch worktree after it);
[loom-rev] is Loom's side (HEAD before the merge commit, HEAD^1 after it; default HEAD);
[list-file] lists the silently merged paths (default .artifacts/pull20-measure/both-modified-automerged.txt).
Hits inside strings and comments (span names) are printed too and are read by hand.
"""
import collections, json, os, re, subprocess, sys

TRIAL = os.path.abspath(sys.argv[1])
LOOM = sys.argv[2] if len(sys.argv) > 2 else "HEAD"
LIST = sys.argv[3] if len(sys.argv) > 3 else ".artifacts/pull20-measure/both-modified-automerged.txt"
BASE, UP = os.environ.get("BASE", "349fb6fb16"), os.environ.get("UP", "a2c6aa2394")

git = lambda *a, cwd=None: subprocess.run(["git", *a], capture_output=True, text=True, cwd=cwd).stdout
ls = lambda rev: set(git("ls-tree", "-r", "--name-only", rev).split("\n")) - {""}
SRC = re.compile(r"^(apps|packages|scripts|evals)/.*\.(ts|tsx|mjs)$")
head_files, up_files, base_files = ls(LOOM), ls(UP), ls(BASE)
loom_only = sorted(f for f in head_files - up_files if SRC.match(f))
carried = [f for f in loom_only if f in base_files]
genuine = [f for f in loom_only if f not in base_files]
unmerged = set(git("diff", "--name-only", "--diff-filter=U", cwd=TRIAL).split())
BUILTIN = set("assert async_hooks buffer child_process cluster console constants crypto dgram diagnostics_channel dns domain events fs http http2 https inspector module net os path perf_hooks process punycode querystring readline repl stream string_decoder sys timers tls trace_events tty url util v8 vm wasi worker_threads zlib".split())


def read(p):
    try:
        return open(os.path.join(TRIAL, p), errors="replace").read()
    except OSError:
        return None


# workspace packages: name -> (dir, exports map), from the trial tree (stage 2 + 3 when conflicted)
def pkg_json_variants(p):
    txt = read(p)
    try:
        return [json.loads(txt)]
    except (TypeError, ValueError):
        return [json.loads(s) for s in (git("show", f":{n}:{p}", cwd=TRIAL) for n in (2, 3)) if s.strip()]

PKGS = {}
for pj in [f for f in head_files | up_files if re.match(r"^(apps|packages)/[^/]+/package\.json$", f)]:
    if read(pj) is None: continue
    for d in pkg_json_variants(pj):
        name, ex = d.get("name"), d.get("exports") or {}
        if not name: continue
        cur = PKGS.setdefault(name, (os.path.dirname(pj), {}))
        if isinstance(ex, dict):
            for k, v in ex.items():
                tgt = v if isinstance(v, str) else (v.get("import") or v.get("types") or v.get("default")) if isinstance(v, dict) else None
                if tgt: cur[1].setdefault(k, tgt)

# every dependency name declared by any package.json at UP (and at HEAD, for the "Loom declares it" column)
def declared(rev):
    out = collections.defaultdict(set)
    for pj in (f for f in (up_files if rev == UP else head_files) if f.endswith("package.json") and "node_modules" not in f and not f.startswith(".repos/")):
        try:
            d = json.loads(git("show", f"{rev}:{pj}"))
        except ValueError:
            continue
        for fld in ("dependencies", "devDependencies", "peerDependencies", "optionalDependencies"):
            for k in d.get(fld) or {}: out[k].add(pj)
        if d.get("name"): out[d["name"]].add(pj)
    return out


EXTS = ["", ".ts", ".tsx", ".mts", ".d.ts", ".js", ".mjs", ".json", "/index.ts", "/index.tsx", "/index.js"]
def resolve_file(path):
    path = os.path.normpath(path)
    stems = [path] + ([re.sub(r"\.(m?js|jsx)$", "", path)] if re.search(r"\.(m?js|jsx)$", path) else [])
    for s in stems:
        for e in EXTS:
            if os.path.isfile(os.path.join(TRIAL, s + e)): return s + e
    return None

def resolve(spec, frm):
    spec = spec.split("?")[0]
    if spec.startswith("."): return resolve_file(os.path.join(os.path.dirname(frm), spec)), "rel"
    if spec.startswith("~/"): return resolve_file("apps/web/src/" + spec[2:]), "rel"
    m = re.match(r"^(@t3tools/[^/]+)(/.*)?$", spec)
    if m and m.group(1) in PKGS:
        d, ex = PKGS[m.group(1)]
        key = "." + (m.group(2) or "")
        if key in ex: return resolve_file(os.path.join(d, ex[key])), "pkg"
        return None, f"not in {m.group(1)} exports"
    return None, "bare"

DECL = re.compile(r"^\s*export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:abstract\s+)?(?:const|let|var|function\*?|class|interface|type|enum|namespace)\s+([A-Za-z_$][\w$]*)", re.M)
BRACE = re.compile(r"export\s+(?:type\s+)?\{([^}]*)\}", re.S)
STAR = re.compile(r"""export\s+\*\s+(?:as\s+(\w+)\s+)?from\s+["']([^"']+)["']""")
_exports = {}
def exports(path, depth=0):
    if path in _exports: return _exports[path]
    _exports[path] = names = set()
    src = read(path) or ""
    names.update(DECL.findall(src))
    if re.search(r"^\s*export\s+default\b", src, re.M): names.add("default")
    for body in BRACE.findall(src):
        for part in re.sub(r"//[^\n]*|/\*.*?\*/", "", body, flags=re.S).split(","):
            part = re.sub(r"^\s*type\s+", "", part.strip())
            if part: names.add(part.split(" as ")[-1].strip())
    for ns, spec in STAR.findall(src):
        if ns: names.add(ns)
        elif depth < 8:
            tgt, _ = resolve(spec, path)
            if tgt: names |= exports(tgt, depth + 1)
    return names

_up = {}
def up_exports(path, depth=0):  # the same export scan over upstream's blob, following relative `export *`
    if path in _up: return _up[path]
    _up[path] = names = set()
    src = git("show", f"{UP}:{path}")
    names.update(DECL.findall(src))
    if re.search(r"^\s*export\s+default\b", src, re.M): names.add("default")
    for body in BRACE.findall(src):
        for part in re.sub(r"//[^\n]*|/\*.*?\*/", "", body, flags=re.S).split(","):
            part = re.sub(r"^\s*type\s+", "", part.strip())
            if part: names.add(part.split(" as ")[-1].strip())
    for ns, spec in STAR.findall(src):
        if ns: names.add(ns)
        elif spec.startswith(".") and depth < 8:
            p = os.path.normpath(os.path.join(os.path.dirname(path), spec))
            stem = re.sub(r"\.(m?js)$", "", p)
            tgt = next((c for c in (p, stem + ".ts", stem + ".tsx", stem + "/index.ts") if c in up_files), None)
            if tgt: names |= up_exports(tgt, depth + 1)
    return names

IMP = re.compile(r"""(?:^|[;\n])\s*(import|export)\s+(type\s+)?([^;'"]*?)\s*from\s*["']([^"']+)["']""", re.S)
SIDE = re.compile(r"""(?:^|\n)\s*import\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|vi\.mock\(\s*["']([^"']+)["']""")
def specifiers(src):
    for kind, _t, clause, spec in IMP.findall(src):
        named, default = [], None
        mb = re.search(r"\{([^}]*)\}", clause)
        if mb:
            for part in re.sub(r"//[^\n]*|/\*.*?\*/", "", mb.group(1), flags=re.S).split(","):
                part = re.sub(r"^\s*type\s+", "", part.strip())
                if part: named.append(part.split(" as ")[0].strip())
        head = re.sub(r"\{[^}]*\}", "", clause).strip().rstrip(",").strip()
        if kind == "import" and head and not head.startswith("*"): default = head.split(",")[0].strip()
        yield spec, named, default
    for g in SIDE.findall(src):
        yield next(s for s in g if s), [], None


silent = open(LIST).read().split()
files = [f for f in genuine + [s for s in silent if s.endswith((".ts", ".tsx"))] if f not in unmerged]
NS = re.compile(r"""import\s+(?:type\s+)?\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s*["']([^"']+)["']""")
SKIP = {"ts", "tsx", "js", "mjs", "json", "md", "Service", "Type", "Encoded"}
hits = 0
for f in files:
    s = read(f)
    if s is None: continue
    for ns, spec in NS.findall(s):
        tgt, how = resolve(spec, f)
        if not tgt or not tgt.endswith((".ts", ".tsx")): continue
        ex = exports(tgt)
        for m in re.finditer(r"(?<![\w$./\-])" + re.escape(ns) + r"\.([A-Za-z_$][\w$]*)", s):
            if m[1] in ex or m[1] in SKIP: continue
            hits += 1
            print(f"{f}:{s[:m.start()].count(chr(10)) + 1} {ns}.{m[1]} -> {tgt}{' (conflicted)' if tgt in unmerged else ''}{' [silent]' if f in silent else ''}")
print("files", len(files), "hits", hits)
