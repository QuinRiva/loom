#!/usr/bin/env bash
# Builds a store's first release, which loom-deploy cannot do for itself (deploy/README.md,
# "A first install"). Loom is not stopped or touched; `loom-deploy adopt` in the release is the
# next step.
#
#   bash first-install.sh <store> [ref]    <store>/deploy.json must exist; ref defaults to its defaultRef
#
# Run again, it reuses the release already built for the same commit, or finishes one a failed run left.
set -euo pipefail

[ -f "${1:-}/deploy.json" ] || { echo "usage: first-install.sh <store> [ref]; <store>/deploy.json must exist." >&2; exit 2; }
store=$(cd "$1" && pwd -P)
# deploy.json's value for a key, or the default given as JSON; a list prints one item per line.
setting() {
	python3 -c 'import json, sys
value = json.load(open(sys.argv[1])).get(sys.argv[2], json.loads(sys.argv[3]))
print("\n".join(value) if isinstance(value, list) else value)' "$store/deploy.json" "$1" "$2"
}
repo=$(setting repoUrl '""')
ref=${2:-$(setting defaultRef '"main"')}
path=$(setting path '"/usr/local/bin:/usr/bin:/bin"')
mapfile -t build < <(setting build '["pnpm", "build"]')
mirror=$store/repo.git
log=$store/first-install.log

[ -e "$mirror/HEAD" ] || git clone --quiet --bare "$repo" "$mirror"
git -C "$mirror" fetch --quiet --prune origin '+refs/heads/*:refs/heads/*'
sha=$(git -C "$mirror" rev-parse --verify --quiet "${ref#origin/}^{commit}") \
	|| { echo "$ref names no commit in $repo." >&2; exit 1; }

dir=""
for candidate in "$store"/releases/*-"${sha:0:7}"; do
	if [ "$(git -C "$candidate" rev-parse HEAD 2>/dev/null)" = "$sha" ]; then dir=$candidate; fi
done
if [ -n "$dir" ] && [ -f "$dir/apps/server/dist/bin.mjs" ]; then
	echo "release  $dir (already built)"
	exit 0
fi
if [ -z "$dir" ]; then
	dir=$store/releases/$(date -u +%Y%m%d-%H%M%S)-${sha:0:7}
	mkdir -p "$store/releases"
	git -C "$mirror" worktree add --quiet --detach "$dir" "$sha"
fi
cd "$dir"
python3 -c 'import json, sys
file, version = sys.argv[1], sys.argv[2]
pkg = json.load(open(file))
if not str(pkg.get("version", "")).startswith("100."):
    pkg["version"] = version
    open(file, "w").write(json.dumps(pkg, indent=2, ensure_ascii=False) + "\n")' \
	apps/server/package.json "100.$(date -u +%Y%m%d).1"

# The engine's environment: HOME and the configured search path, nothing else.
step() {
	env -i HOME="$HOME" PATH="$path" CI=true "$@" >>"$log" 2>&1 && return 0
	echo "$* failed in $dir. The last lines of $log:" >&2
	tail -n 30 "$log" >&2
	exit 1
}
echo "Installing and building $(git rev-parse --short HEAD) with: ${build[*]} (several minutes; log: $log)"
SECONDS=0
step pnpm install --frozen-lockfile
step "${build[@]}"
[ -f apps/server/dist/bin.mjs ] && [ -f apps/server/dist/client/index.html ] \
	|| { echo "The build finished without the server or its web client; see $log." >&2; exit 1; }
echo "release  $dir"
echo "version  $(python3 -c 'import json; print(json.load(open("apps/server/package.json"))["version"])')"
echo "built    in $((SECONDS / 60))m $((SECONDS % 60))s, $(du -sh "$dir" | cut -f1) on disk"
