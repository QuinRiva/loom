#!/usr/bin/env bash
# Upstream's own growth of apps/server/src/ws.test.ts across pulls 15 to 19: top-level cases
# (lines starting `it(`, `it.effect(`, `it.live.each(` and the like) before and after each pull's
# upstream range, and the lines upstream added and deleted.
# Run from the repo root: bash plans/upstream-test-stub-lines/evidence/upstream_cases.sh
set -euo pipefail
f=apps/server/src/ws.test.ts
cases() { git show "$1:$f" | grep -cE '^it(\.[a-z]+)*\('; }
prev="$(git merge-base fcd06d0b872^1 fcd06d0b872^2)"
# pull, the commit that merged upstream
while read -r pull merge; do
  tip="$(git rev-parse "$merge^2")"
  echo "pull $pull: top-level cases $(cases "$prev") -> $(cases "$tip"), upstream lines +$(git diff --numstat "$prev" "$tip" -- "$f" | cut -f1) -$(git diff --numstat "$prev" "$tip" -- "$f" | cut -f2)"
  prev="$tip"
done <<'PULLS'
15 fcd06d0b872
16 ce18ce2f047
17 d75e019bf7a
18 f80c2814802
19 702bc22d063
PULLS
