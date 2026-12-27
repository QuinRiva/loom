/**
 * Vite+ commands that follow the shell's directory. A spawned shell's PATH names its starting
 * checkout's `node_modules/.bin` for good, and that `vp` run in another checkout loads two copies
 * of Vite+, so every test file fails before a test runs. These shims go ahead of that entry.
 */
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

/** The package's three bins. Other tools load one copy whichever checkout they come from. */
const CHECKOUT_TOOLS = ["vp", "vpr", "vpx"] as const;

/**
 * Runs the nearest `node_modules/.bin/<name>` at or above the directory, as Node resolves packages.
 * With none, it runs the next match after its own PATH entry, so two shims cannot loop, and says so
 * when that is some other checkout's.
 */
const CHECKOUT_TOOL_SHIM_SOURCE = `#!/bin/sh
# Loom's Vite+ shim (apps/server/src/loom/workstream/checkoutTools.ts): runs the current
# directory's own vp, vpr or vpx, not the one of the checkout this shell started in.
name=\${0##*/}
start=$(pwd -P)
if [ "$1" = -C ] && [ -d "$2" ]; then start=$(CDPATH= cd -- "$2" && pwd -P); fi
dir=$start
while :; do
  bin=\${dir%/}/node_modules/.bin
  if [ -f "$bin/$name" ] && [ -x "$bin/$name" ]; then
    PATH=$bin:$PATH
    export PATH
    exec "$bin/$name" "$@"
  fi
  [ -n "\${dir%/}" ] || break
  dir=\${dir%/*}
done
set -f
real=
IFS=:
for dir in $PATH; do
  [ -n "$dir" ] || continue
  if [ "$dir/$name" -ef "$0" ]; then real=; continue; fi
  [ -z "$real" ] && [ -f "$dir/$name" ] && [ -x "$dir/$name" ] || continue
  real=$dir/$name
done
unset IFS
set +f
if [ -z "$real" ]; then
  echo "$name: not installed in $start or any directory above it, nor on PATH. Install that checkout's dependencies first." >&2
  exit 127
fi
case $real in
  */node_modules/.bin/*)
    echo "$name: $start has no $name of its own (no node_modules/.bin/$name there or above), so this is $real. If it cannot load the project, run \\\`vp install\\\` there first." >&2 ;;
esac
exec "$real" "$@"
`;

/** Writes the shims into `dir` (only when their bytes changed) and returns `dir`, the PATH entry. */
export const materializeCheckoutTools = Effect.fn("loom.materializeCheckoutTools")(function* (
  dir: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.makeDirectory(dir, { recursive: true });
  for (const name of CHECKOUT_TOOLS) {
    const shim = path.join(dir, name);
    const existing = yield* fs.readFileString(shim).pipe(Effect.orElseSucceed(() => ""));
    if (existing !== CHECKOUT_TOOL_SHIM_SOURCE)
      yield* fs.writeFileString(shim, CHECKOUT_TOOL_SHIM_SOURCE);
    yield* fs.chmod(shim, 0o755);
  }
  return dir;
});
