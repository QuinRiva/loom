#!/usr/bin/env bash
# One heavy command at a time on this machine, in its own memory-capped cgroup.
#
#   docs/upstream-sync/46-cadence-pull-21-20270102/tools/heavy.sh <label> <cap> <command> [args…]
#   e.g.  tools/heavy.sh s1-close-check-server 9G vp run check apps/server
#
# Why: a thread's shell runs in that thread's own systemd scope (t3code-pi-<id>.scope), whose
# OOMPolicy is "stop": when the kernel kills a command there for memory, systemd stops the whole
# scope, which is the agent and its turn. And with no cap at all, a heavy command pushes the whole
# machine into memory pressure, where systemd-oomd kills a cgroup of its own choosing: on 27 Dec it
# was Loom's service. A command started through this wrapper runs in a transient scope of its own
# with a hard cap, so it is killed at the cap, alone, before the machine is short, and the thread
# that started it is still there to read the result (section 13, "Heavy commands").
#
# What it does, in order:
#   1. takes the one lock every pull-21 session shares (waits up to HEAVY_WAIT seconds, default 3600);
#   2. refuses (exit 75) unless MemAvailable is at least the cap plus 1 GiB;
#   3. runs the command in a scope with MemoryMax=<cap>, no swap, and the highest OOM score, with the
#      pull's Node 26.15.1 first on PATH (section 5.3) and GOMEMLIMIT at 80% of the cap unless already
#      set (the type checker is a Go program; the limit makes it collect garbage before it reaches the cap);
#   4. stops anything the command left running in the scope;
#   5. appends one line to heavy.log: label, cap, exit code, seconds, peak memory, whether it was killed for memory.
# Exit code: the command's own; 137 when it was killed for memory; 75 when refused or the lock timed out.
set -uo pipefail
if [ $# -lt 3 ]; then sed -n '2,6p' "$0"; exit 64; fi
label=$1; cap=$2; shift 2
state=${LOOM_HEAVY_DIR:-$HOME/.cache/loom-pull21}
mkdir -p "$state"
exec 9>"$state/heavy.lock"
if ! flock -n 9; then
  echo "heavy: waiting for the lock, held by: $(cat "$state/heavy.holder" 2>/dev/null || echo unknown)" >&2
  flock -w "${HEAVY_WAIT:-3600}" 9 || { echo "heavy: gave up waiting for the lock" >&2; exit 75; }
fi
echo "$label (wrapper pid $$, since $(date '+%F %T'), cwd $PWD)" > "$state/heavy.holder"
cap_kb=$(( $(numfmt --from=iec "$cap") / 1024 ))
avail_kb=$(awk '/^MemAvailable:/{print $2}' /proc/meminfo)
if [ "$avail_kb" -lt $(( cap_kb + 1048576 )) ]; then
  echo "heavy: refused: MemAvailable is $(( avail_kb / 1024 )) MiB, and $label needs its cap ($cap) plus 1 GiB. Nothing was run." >&2
  echo "$(date '+%F %T') | $label | cap $cap | REFUSED avail $(( avail_kb / 1024 )) MiB | $*" >> "$state/heavy.log"
  rm -f "$state/heavy.holder"; exit 75
fi
node_dir=${LOOM_PULL_NODE:-$HOME/.cache/loom-pull21/node-v26.15.1-linux-x64/bin}
[ -x "$node_dir/node" ] && export PATH="$node_dir:$PATH"
export GOMEMLIMIT="${GOMEMLIMIT:-$(( cap_kb * 8 / 10 / 1024 ))MiB}"
unit="loom-heavy-$$"; stats=$(mktemp "$state/stats.XXXXXX"); start=$(date +%s)
# fd 9 is closed for the command, so a process it leaves behind cannot keep the lock.
systemd-run --user --scope --quiet --unit="$unit" -p MemoryMax="$cap" -p MemorySwapMax=0 -- \
  choom -n 1000 -- bash -c '
    stats=$1; shift
    "$@"; rc=$?
    cg=/sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)
    echo "$(cat "$cg/memory.peak" 2>/dev/null || echo 0) $(awk "/^oom_kill /{print \$2}" "$cg/memory.events" 2>/dev/null || echo 0)" > "$stats"
    exit $rc' _ "$stats" "$@" 9>&-
rc=$?
result=$(systemctl --user show "$unit.scope" -p Result --value 2>/dev/null)
systemctl --user stop "$unit.scope" 2>/dev/null; systemctl --user reset-failed "$unit.scope" 2>/dev/null
read -r peak kills < "$stats" 2>/dev/null || { peak=0; kills=0; }
rm -f "$stats" "$state/heavy.holder"
peak_text="peak $(( ${peak:-0} / 1048576 )) MiB"
# A memory kill stops the whole scope, so the command's own exit code and peak are never written.
if [ "$result" = "oom-kill" ]; then rc=137; kills="yes"; peak_text="peak at the cap"; fi
line="$(date '+%F %T') | $label | cap $cap | exit $rc | $(( $(date +%s) - start )) s | $peak_text | killed for memory: ${kills:-0} | $(echo "$*" | tr '\n' ' ' | cut -c1-200)"
echo "$line" >> "$state/heavy.log"; echo "heavy: $line" >&2
exit $rc
