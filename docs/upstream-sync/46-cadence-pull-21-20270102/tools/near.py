#!/usr/bin/env python3
"""Rank the silently merged files for the overlap review: where did upstream change text next to a Loom hunk?

Usage (from the worktree root):  python3 <this dir>/near.py <capture-dir> <merged-tree> [loom-rev]
Reads <capture-dir>/silent-overlap.json (tools/overlap.py). For each file, in the merged file's line numbers:
  Loom hunks     = hunks of  diff(upstream target -> merged)   what the merge carries over upstream
  upstream hunks = hunks of  diff(Loom's side     -> merged)   what the merge brought over Loom
  near           = Loom hunks with an upstream hunk within 6 lines, below the file's import block
                   (this week's two bulk import rewrites, #64051 and #64050, sit beside every Loom import)
Also counts the upstream `perf` and `refactor` commits that touched the file (the two bulk rewrites
excluded), and assigns a reading rank:
  H  a near hit in a file a perf or refactor commit touched, or `loom` lines x churn >= 2000
  M  any other near hit, or `loom` lines x churn >= 500
  L  the rest
Writes <capture-dir>/near.json and near.md. Read-only.
"""
import json, os, re, subprocess, sys
O, T = sys.argv[1], os.path.abspath(sys.argv[2])
LOOM = sys.argv[3] if len(sys.argv) > 3 else "HEAD"
BASE, UP = os.environ.get("BASE", "a2c6aa2394"), os.environ.get("UP", "acf6a7af00")
HUNK = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@")
def hunks(rev, path):
    blob = subprocess.run(["git", "show", f"{rev}:{path}"], capture_output=True)
    if blob.returncode: return []
    p = subprocess.run(["diff", "-U0", "-", os.path.join(T, path)], input=blob.stdout, capture_output=True)
    out = []
    for l in p.stdout.decode(errors="replace").split("\n"):
        m = HUNK.match(l)
        if m:
            s, n = int(m.group(1)), int(m.group(2) or 1)
            out.append((s, s + max(n, 1) - 1))
    return out
rows = []
for f in json.load(open(f"{O}/silent-overlap.json")):
    p = f["path"]
    lh, uh = hunks(UP, p), hunks(LOOM, p)
    try: text = open(os.path.join(T, p), errors="replace").read().split("\n")
    except OSError: text = []
    imp_end = max([i for i, l in enumerate(text[:400], 1) if re.match(r"^(import |} from |export \* from )", l)] or [0])
    near = [h for h in lh if h[0] > imp_end and any(u[0] - 6 <= h[1] and h[0] <= u[1] + 6 for u in uh)]
    log = subprocess.run(["git", "log", "--first-parent", "--format=%s", f"{BASE}..{UP}", "--", p], capture_output=True, text=True).stdout.split("\n")
    perf = sum(1 for s in log if s.startswith("perf")); ref = sum(1 for s in log if s.startswith("refactor") and "#64051" not in s)
    score = f["head"] * f["churn"]
    rank = "H" if (near and (perf or ref)) or score >= 2000 else "M" if near or score >= 500 else "L"
    rows.append(dict(path=p, zone=f["zone"], loom=f["head"], loom_hunks=len(lh), near=len(near), near_lines=[h[0] for h in near][:8],
                     churn=f["churn"], commits=f["commits"], perf=perf, refactor=ref, rank=rank, top=f["top"]))
json.dump(rows, open(f"{O}/near.json", "w"), indent=1)
order = {"H": 0, "M": 1, "L": 2}
rows.sort(key=lambda r: (order[r["rank"]], -r["near"], -r["loom"] * r["churn"]))
with open(f"{O}/near.md", "w") as w:
    w.write("| Rank | File | `loom` | Loom hunks | near | at lines | churn | commits | perf | refactor | largest upstream commit |\n| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- |\n")
    for r in rows:
        w.write(f"| {r['rank']} | `{r['path']}` | {r['loom']} | {r['loom_hunks']} | {r['near']} | {', '.join(map(str, r['near_lines']))} | {r['churn']} | {r['commits']} | {r['perf']} | {r['refactor']} | {r['top'][:110]} |\n")
c = {k: sum(1 for r in rows if r["rank"] == k) for k in "HML"}
print(f"files {len(rows)} | H {c['H']} M {c['M']} L {c['L']} | Loom hunks {sum(r['loom_hunks'] for r in rows)} | near {sum(r['near'] for r in rows)} in {sum(1 for r in rows if r['near'])} files")
