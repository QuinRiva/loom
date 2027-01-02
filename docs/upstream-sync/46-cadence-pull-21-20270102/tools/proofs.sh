#!/usr/bin/env bash
# Run every zone file's scripted proofs on the tree in the current directory. Light: greps only.
#
#   docs/upstream-sync/46-cadence-pull-21-20270102/tools/proofs.sh [zone-file …]
#
# For each zone file (default: every b*.md of this runbook) it takes the fenced bash block(s) under
# "### Scripted proofs", runs them from the current directory, and counts the lines each prints:
# "ok …" holds, "BAD …" or "FAIL …" does not. It prints every line that is not ok, then one total a
# file. Exit 1 when any check fails. Run it from the root of the tree to judge: the merging worktree
# after S1's lanes finish (lane coders, on their own zone file), the merge commit (Gate 1), or the
# trial (where the conflicted rows must fail: that is how S0 knew each check bites).
set -uo pipefail
R=$(cd "$(dirname "$0")/.." && pwd)
files=("$@"); [ ${#files[@]} -eq 0 ] && files=("$R"/b[0-9]*.md)
bad_total=0
for f in "${files[@]}"; do
  block=$(awk '/^### Scripted proofs/{s=1;next} s&&/^### /{s=0} s&&/^```(bash|sh)[ \t]*$/{c=1;next} s&&c&&/^```[ \t]*$/{c=0;print "";next} s&&c{print}' "$f")
  if [ -z "$block" ]; then echo "$(basename "$f"): no scripted-proof block"; continue; fi
  out=$(bash -c "$block" 2>&1)
  ok=$(printf '%s\n' "$out" | grep -c '^ok')
  bad=$(printf '%s\n' "$out" | grep -cE '^(BAD|FAIL)')
  other=$(printf '%s\n' "$out" | grep -vcE '^(ok|BAD|FAIL)|^$')
  printf '%s\n' "$out" | grep -vE '^ok|^$' | sed "s|^|  |"
  echo "$(basename "$f"): $ok ok, $bad not ok$( [ "$other" -gt 0 ] && echo ", $other other line(s) to read" )"
  bad_total=$((bad_total + bad))
done
[ "$bad_total" -eq 0 ]
