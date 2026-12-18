"""Loom's lines in the 78 fixture-only upstream test files, by kind.

Run from the repo root: `python3 plans/upstream-test-stub-lines/evidence/sizing.py [ref]` (default HEAD).
Prints the totals and writes standing-hunks.tsv (one row per hunk) beside this file.
"""
import collections, os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from standing_kinds import KINDS

BASE = "349fb6fb16e912613cc789b375b16a283e10d3db"  # docs/upstream-sync/UPSTREAM_BASE after pull 19
FILES = [l.strip() for l in open(os.path.join(HERE, "fixture-only-files.txt")) if l.strip()]
WS = "apps/server/src/ws.test.ts"


def hunks(ref):
    out = subprocess.run(["git", "diff", "-U0", BASE, ref, "--", *FILES],
                         capture_output=True, text=True, check=True).stdout
    res, f = [], None
    for line in out.split("\n"):
        if line.startswith("+++ b/"): f = line[6:]
        elif line.startswith("@@"): res.append({"file": f, "added": [], "removed": 0})
        elif line.startswith("+") and not line.startswith("+++"): res[-1]["added"].append(line[1:])
        elif line.startswith("-") and not line.startswith("---"): res[-1]["removed"] += 1
    return res


def main():
    ref = sys.argv[1] if len(sys.argv) > 1 else "HEAD"
    by = collections.defaultdict(list)
    for h in hunks(ref): by[h["file"]].append(h)
    lines, files, ws, rows, removed = collections.Counter(), collections.defaultdict(set), collections.Counter(), [], 0
    for f, hs in by.items():
        ks = KINDS[f]
        assert len(ks) == len(hs), f"{f}: {len(hs)} hunks, {len(ks)} classified"
        for i, (h, k) in enumerate(zip(hs, ks), 1):
            n = len(h["added"]); removed += h["removed"]
            parts = k if isinstance(k, dict) else {k: n}
            assert sum(parts.values()) == n, f"{f} hunk {i}: {n} added lines, split sums to {sum(parts.values())}"
            for kind, v in parts.items():
                lines[kind] += v
                if v: files[kind].add(f)
                if f == WS: ws[kind] += v
            first = h["added"][0].strip()[:90] if h["added"] else "(upstream lines removed only)"
            rows.append(f"{f}\t{i}\t{'+'.join(parts)}\t{n}\t{h['removed']}\t{first}")
    with open(os.path.join(HERE, "standing-hunks.tsv"), "w") as fh:
        fh.write("file\thunk\tkind\tadded\tremoved\tfirst_added_line\n" + "\n".join(rows) + "\n")
    total = sum(lines.values())
    print(f"{len(by)} files, {len(rows)} hunks, {total} Loom lines added, {removed} upstream lines removed or replaced ({ref} against {BASE[:11]})")
    print("kind\tlines\tshare\tfiles\tin ws.test.ts")
    for kind, v in lines.most_common():
        print(f"{kind}\t{v}\t{v / total:.0%}\t{len(files[kind])}\t{ws[kind]}")


if __name__ == "__main__":
    main()
