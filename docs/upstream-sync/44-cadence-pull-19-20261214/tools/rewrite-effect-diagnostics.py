#!/usr/bin/env python3
"""Rewrite `// @effect-diagnostics[-next-line] rule:off - reason` comments to Oxlint's form (DL-3509).

`// @effect-diagnostics nodeBuiltinImport:off - why` becomes
`// oxlint-disable effecttsgo/node-builtin-import -- why`; the `-next-line` form keeps its suffix.
Dry run by default (prints every rewrite and the lines it could not parse); `--write` edits in place.
Run from the repo root of the merged tree, with the track's paths:

  python3 docs/upstream-sync/44-cadence-pull-19-20261214/tools/rewrite-effect-diagnostics.py [--write] <path> ...

A comment without a reason is rewritten without one; `t3code/require-suppression-reason` then
reports it until a `-- reason` or an own-line comment above is added. Lines it cannot parse
(code before the comment, or a string literal) are printed as UNMATCHED and left alone.
"""
import re
import subprocess
import sys

# Upstream's own fixture: the test asserts that this comment is reported.
SKIP = {"oxlint-plugin-t3code/rules/require-suppression-reason.test.ts"}
PATTERN = re.compile(
    r"^(?P<indent>\s*)//\s*@effect-diagnostics(?P<next>-next-line)?\s+"
    r"(?P<rules>(?:[A-Za-z]+:off\s*)+)(?:(?:--|-|\u2014)\s*(?P<reason>.*))?$"
)


def kebab(name: str) -> str:
    return re.sub(r"(?<!^)(?=[A-Z])", "-", name).lower()


write = "--write" in sys.argv
paths = [arg for arg in sys.argv[1:] if arg != "--write"] or ["."]
files = subprocess.run(
    ["git", "grep", "-l", "@effect-diagnostics", "--", *paths, ":!.repos"],
    capture_output=True,
    text=True,
).stdout.split()
rewritten = without_reason = unmatched = 0
for path in files:
    if path in SKIP or not path.endswith((".ts", ".tsx", ".mts", ".cts")):
        continue
    lines = open(path, encoding="utf8").read().split("\n")
    changed = False
    for index, line in enumerate(lines):
        if "@effect-diagnostics" not in line:
            continue
        match = PATTERN.match(line)
        if match is None:
            unmatched += 1
            print(f"UNMATCHED {path}:{index + 1}: {line.strip()}")
            continue
        rules = ", ".join(f"effecttsgo/{kebab(rule.split(':')[0])}" for rule in match["rules"].split())
        reason = (match["reason"] or "").strip()
        new = f"{match['indent']}// oxlint-disable{match['next'] or ''} {rules}" + (f" -- {reason}" if reason else "")
        print(f"{path}:{index + 1}\n  - {line.strip()}\n  + {new.strip()}")
        lines[index] = new
        changed = True
        rewritten += 1
        without_reason += not reason
    if changed and write:
        open(path, "w", encoding="utf8").write("\n".join(lines))
print(
    f"{rewritten} rewritten ({without_reason} without a reason), {unmatched} unmatched"
    + ("" if write else "; dry run, pass --write to edit"),
    file=sys.stderr,
)
