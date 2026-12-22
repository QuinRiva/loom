#!/usr/bin/env python3
"""Loom lines that lean on a local name upstream removed from the same file.

For each silently merged TS file: identifiers on Loom-added lines (diff of upstream's blob against
the merged file) that upstream's own lines used in Loom's blob but no non-Loom line of the merged
file uses any more. A hit is a candidate (a renamed local, a dropped field, a retired helper such as
`Layer.mock`), read by hand; keywords and generic words are noise.

Read-only. Run from the worktree root:
  python3 docs/upstream-sync/45-cadence-pull-20-20261221/tools/localorphans.py <tree> [loom-rev] [list-file]
<tree>: the checkout to read; [loom-rev]: HEAD before the merge commit, HEAD^1 after it (default HEAD);
[list-file]: default .artifacts/pull20-measure/both-modified-automerged.txt.
"""
import collections, os, re, subprocess, sys, tempfile

T = os.path.abspath(sys.argv[1])
LOOM = sys.argv[2] if len(sys.argv) > 2 else "HEAD"
LIST = sys.argv[3] if len(sys.argv) > 3 else ".artifacts/pull20-measure/both-modified-automerged.txt"
BASE, UP = os.environ.get("BASE", "349fb6fb16"), os.environ.get("UP", "a2c6aa2394")
git = lambda *a: subprocess.run(["git", *a], capture_output=True, text=True, errors="replace").stdout
ID = re.compile(r"[A-Za-z_$][A-Za-z0-9_$]{2,}")
KW = set("const let var function return import export from type interface await yield async true false null undefined "
         "this new typeof void else case break default switch class extends readonly string number boolean unknown never "
         "keyof Effect Schema props for".split())


def strip(line):
    line = re.sub(r"//.*$", "", line)
    line = re.sub(r'"(?:\\.|[^"\\])*"', '""', line)
    line = re.sub(r"'(?:\\.|[^'\\])*'", "''", line)
    return re.sub(r"`[^`]*`", "``", line)


def added_lines(rev, path, target_text):
    """1-based line numbers of `target_text` that are added relative to `rev:path`."""
    with tempfile.TemporaryDirectory() as d:
        a, b = os.path.join(d, "a"), os.path.join(d, "b")
        open(a, "w").write(git("show", f"{rev}:{path}"))
        open(b, "w").write(target_text)
        out = subprocess.run(["git", "diff", "--no-index", "-U0", a, b], capture_output=True, text=True, errors="replace").stdout
    res, ln = set(), 0
    for l in out.splitlines():
        m = re.match(r"^@@ -\S+ \+(\d+)", l)
        if m:
            ln = int(m[1]); continue
        if l.startswith("+") and not l.startswith("+++"):
            res.add(ln); ln += 1
    return res


for p in open(LIST).read().split():
    if not p.endswith((".ts", ".tsx")) or not os.path.exists(os.path.join(T, p)): continue
    merged = open(os.path.join(T, p), errors="replace").read(); ml = merged.splitlines()
    loom_t = added_lines(UP, p, merged)                 # Loom's lines, merged-file coordinates
    head = git("show", f"{LOOM}:{p}"); hl = head.splitlines()
    loom_h = added_lines(BASE, p, head)                 # Loom's lines, Loom-blob coordinates
    up_merged = collections.Counter(x for i, l in enumerate(ml, 1) if i not in loom_t for x in ID.findall(strip(l)))
    up_head = collections.Counter(x for i, l in enumerate(hl, 1) if i not in loom_h for x in ID.findall(strip(l)))
    hits = collections.defaultdict(list)
    for i in sorted(loom_t):
        for x in set(ID.findall(strip(ml[i - 1]))):
            if x not in KW and up_head[x] > 0 and up_merged[x] == 0: hits[x].append(i)
    for x, ls in hits.items():
        print(f"{p}: `{x}` on Loom l.{','.join(map(str, ls[:6]))}")
