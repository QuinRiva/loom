#!/usr/bin/env bash
# Redo each pull's upstream merge (pulls 15 to 19) and count the paths git could not merge:
# all paths, test paths, and the 78 fixture-only files with their conflict hunks.
# Run from the repo root: bash plans/upstream-test-stub-lines/evidence/conflicts.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
# pull, the commit that merged upstream
while read -r pull merge; do
  out="$(git merge-tree --write-tree --name-only "$merge^1" "$merge^2" || true)"
  tree="$(head -1 <<<"$out")"
  paths="$(sed 1d <<<"$out" | sed '/^$/,$d')"
  ours="$(grep -Fx -f "$here/fixture-only-files.txt" <<<"$paths" || true)"
  echo "pull $pull: $(wc -l <<<"$paths") conflicted paths, $(grep -cE '\.test\.tsx?$' <<<"$paths") test paths, $(grep -c . <<<"$ours" || true) of the 78"
  for f in $ours; do echo "    $(git show "$tree:$f" | grep -c '^<<<<<<<') hunks  $f"; done
done <<'PULLS'
15 fcd06d0b872
16 ce18ce2f047
17 d75e019bf7a
18 f80c2814802
19 702bc22d063
PULLS
