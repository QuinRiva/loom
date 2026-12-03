#!/usr/bin/env bash
# Moves the home Loom that pi-home's install-loom-home.sh installed onto loom-deploy, once
# (deploy/README.md, "The home Loom"; plans/sloth-loom-deploy/plan.mdx section 4). Run it in a
# terminal on the machine, as yourself, never from a Loom thread:
#
#   bash ~/loom-move/deploy/home/move-to-loom-deploy.sh                       the move
#   bash ~/loom-releases/current/deploy/home/move-to-loom-deploy.sh back      back to the old install
#
# Every check runs before anything changes. The old install and Loom's home folder are never
# deleted. Each path below has the home machine's value unless its variable is set (rehearsals).
set -euo pipefail

SELF=$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd -P)
OLD=${LOOM_MOVE_OLD:-$HOME/loom}
LOOM_HOME=${LOOM_MOVE_HOME:-$HOME/.t3/loom-home}
UNIT=${LOOM_MOVE_UNIT:-loom-home}
STORE=${LOOM_MOVE_STORE:-$HOME/loom-releases}
STATE=${LOOM_MOVE_INSTALLER_STATE:-$HOME/.local/state/loom-home-install}
BIN=${LOOM_MOVE_BIN:-$HOME/.local/bin}
PI_SKILLS=${LOOM_MOVE_PI_SKILLS:-$HOME/.pi/agent/skills}
REPO=${LOOM_MOVE_REPO:-https://github.com/QuinRiva/loom.git}
EXTRA_SETTINGS=${LOOM_MOVE_SETTINGS:-"{}"}
BRANCH=cockpit-live
INSTALLED_AT=b9d92b0df709ba9a833e7734cdd3028c63a18c3e
UNIT_FILE=$HOME/.config/systemd/user/$UNIT.service
SAVED=$STORE/before-move
DB=$LOOM_HOME/userdata/statev2.sqlite
SETTINGS=$LOOM_HOME/userdata/settings.json
MADE_HERE=$STORE/.made-by-move-to-loom-deploy
NODE_BIN=$(cat "$STATE/node_bin" 2>/dev/null || true)
PORT=$(cat "$STATE/port" 2>/dev/null || true)
PROBE_PORT=${LOOM_MOVE_PROBE_PORT:-$PORT}

say() { printf '%s\n' "$*"; }
head_line() { printf '\n== %s\n' "$*"; }
stop() { printf '\nSTOPPED: %s\n' "$*" >&2; exit 1; }
answers() { [ "$(curl -s -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$1/.well-known/t3/environment" || true)" = 200 ]; }
accepts() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
wait_answering() { # port: up to two minutes
	local until=$((SECONDS + 120))
	while [ "$SECONDS" -lt "$until" ]; do answers "$1" && return 0; sleep 2; done
	return 1
}
short() { git -C "$1" rev-parse --short HEAD; }
gb() { awk -v k="$1" 'BEGIN { printf "%.1f GB", k / 1048576 }'; }
not_in_thread() {
	[ "$(id -u)" != 0 ] || stop "run this as yourself, not as root or with sudo."
	[ -z "${LOOM_THREAD_ID:-}${T3CODE_THREAD_ID:-}" ] \
		|| stop "this is a Loom thread's shell, and the script restarts Loom, which would end the thread under it. Run it in a terminal on this machine (or over ssh)."
}

# The service file pi-home's installer wrote (install/loom-home.service, unchanged since 23 Nov),
# with its placeholders and %h filled in as the installer and systemd do. Comments are left out.
installer_unit() {
	sed -e "s|NODE_BIN|$NODE_BIN|g" -e "s|T3CODE_PORT=13900|T3CODE_PORT=$PORT|" \
		-e "s|%h/loom/|$OLD/|" -e "s|%h/.t3/loom-home|$LOOM_HOME|" -e "s|%h|$HOME|g" <<'EOF'
[Unit]
Description=Loom (home)
After=network-online.target
Wants=network-online.target
StartLimitIntervalSec=0

[Service]
Type=simple
WorkingDirectory=%h
Environment=T3CODE_HOME=%h/.t3/loom-home
Environment=T3CODE_PORT=13900
Environment=T3CODE_LAN=true
Environment=T3CODE_AUTO_BOOTSTRAP_PROJECT_FROM_CWD=false
Environment=PATH=NODE_BIN:%h/.local/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/snap/bin
EnvironmentFile=-%h/.config/house/env
ExecStart=NODE_BIN/node %h/loom/apps/server/dist/bin.mjs serve
Restart=always
RestartSec=5
TimeoutStopSec=30
KillMode=mixed

[Install]
WantedBy=default.target
EOF
}
without_comments() { sed "s|%h|$HOME|g" "$@" | grep -v -e '^[[:space:]]*#' -e '^[[:space:]]*$'; }

# The put-back, for a move that did not answer and for `back` later. The database goes back as the
# engine's restoreCopy puts it back: each saved file over the live one, and a live -wal or -shm the
# copy lacks removed, so SQLite never replays the new release's pages onto the old database.
put_back() { # why
	trap - ERR INT TERM HUP
	set +e
	head_line "Putting the old install back: $1"
	failed() {
		: >"$SAVED/PUT-BACK-FAILED"
		stop "the put-back did not finish: $1. Loom may be down. The copy from before the move is in $SAVED (database*, settings.json, $UNIT.service, loom, loom-pi); do not run the move again until Loom is back on it. Paste this output into a cockpit thread."
	}
	systemctl --user stop "$UNIT"
	! accepts "$PORT" || failed "something still accepts connections on port $PORT after stopping $UNIT, so the database was not touched"
	cp "$SAVED/$UNIT.service" "$UNIT_FILE" && systemctl --user daemon-reload || failed "could not restore $UNIT_FILE"
	if [ -e "$SAVED/copied" ]; then
		local suffix
		for suffix in "" -wal -shm; do
			if [ -e "$SAVED/database$suffix" ]; then
				cp "$SAVED/database$suffix" "$DB$suffix" || failed "could not copy $SAVED/database$suffix over $DB$suffix"
			else
				rm -f "$DB$suffix"
			fi
		done
		if [ -e "$SAVED/settings.json" ]; then
			cp "$SAVED/settings.json" "$SETTINGS" || failed "could not restore $SETTINGS"
		else
			rm -f "$SETTINGS"
		fi
		sync
		say "Database and settings.json are the copy taken at $(cat "$SAVED/copied")."
	fi
	rm -f "$LOOM_HOME/runtime/service-state.json" "$BIN/loom-deploy"
	cp -p "$SAVED/loom" "$SAVED/loom-pi" "$BIN/" || failed "could not restore $BIN/loom and $BIN/loom-pi"
	systemctl --user start "$UNIT" || failed "systemctl --user start $UNIT failed"
	wait_answering "$PORT" || failed "the old install did not answer on port $PORT within two minutes (journalctl --user -u $UNIT)"
	say "The old install ($(short "$OLD")) answers on port $PORT."
	set -e
}

go_back() {
	not_in_thread
	[ -e "$SAVED/copied" ] && [ -e "$SAVED/$UNIT.service" ] || stop "there is no copy from a move in $SAVED, so there is nothing to go back to."
	grep -q -- '__service-launcher' "$UNIT_FILE" 2>/dev/null || stop "$UNIT does not run under loom-deploy, so there is nothing to go back from."
	[ -n "$PORT" ] || stop "the installer's state ($STATE/port) is missing, so the port to check is unknown."
	local engine
	engine=$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1])).get("engineUnit", "loom-deploy"))' "$STORE/deploy.json")
	[ "$(systemctl --user is-active "$engine" || true)" != active ] \
		&& ! grep -q '"status": *"pending"' "$LOOM_HOME/runtime/service-state.json" 2>/dev/null \
		|| stop "a loom-deploy deploy is running or being watched. Wait for 'loom-deploy status --wait' to end, then run this again."
	say "This goes back to the old install at $OLD ($(short "$OLD")) and puts Loom's database and"
	say "settings.json back to the copy taken at the move, $(cat "$SAVED/copied")."
	say "Everything written in Loom since then is lost: threads, messages, projects, settings, pairings."
	read -r -p "Type back to go ahead: " answer
	[ "$answer" = back ] || stop "nothing was changed."
	# Loom's own skills were linked into pi's skills folder by the move; the old install had none.
	python3 - "$PI_SKILLS" "$STORE" <<'EOF'
import json, os, sys
skills, store = sys.argv[1], os.path.realpath(sys.argv[2])
marker = os.path.join(skills, ".loom-managed.json")
if os.path.exists(marker):
    for name in json.load(open(marker)).get("managed", []):
        link = os.path.join(skills, name)
        if os.path.islink(link) and os.path.abspath(os.path.join(skills, os.readlink(link))).startswith(store + "/"):
            os.unlink(link)
    os.unlink(marker)
EOF
	put_back "you asked to go back"
	say ""
	say "Back on the old install. The store at $STORE is left as it was; delete it when you are sure."
}

[ "${1:-}" != back ] || { go_back; exit 0; }
[ -z "${1:-}" ] || stop "unknown argument '$1'. Run it with no argument to move, or with 'back' to go back."

# ---------------------------------------------------------------- checks: nothing changes here

head_line "Checking this machine (nothing changes until every check passes)"
not_in_thread
if grep -q -- '__service-launcher' "$UNIT_FILE" 2>/dev/null; then
	stop "$UNIT already runs under loom-deploy, so there is nothing to move. Update it with 'loom-deploy deploy'; go back to the old install with: bash $STORE/current/deploy/home/move-to-loom-deploy.sh back"
fi
[ ! -e "$SAVED/PUT-BACK-FAILED" ] || stop "an earlier put-back did not finish ($SAVED/PUT-BACK-FAILED). Get Loom back on the copy in $SAVED first, then delete that file."

problems=()
problem() { problems+=("$*"); }
for tool in git curl python3 systemctl systemd-run setpriv; do
	command -v "$tool" >/dev/null || problem "$tool is not installed. It ships with Ubuntu; ask in a cockpit thread before installing anything."
done
systemctl --user show-environment >/dev/null 2>&1 || problem "no systemd user session is reachable. Run this from a normal login (a terminal or ssh), not from su or sudo."

script_sha=$(git -C "$SELF" rev-parse HEAD 2>/dev/null || true)
if ! published=$(GIT_TERMINAL_PROMPT=0 timeout 30 git ls-remote "$REPO" "refs/heads/$BRANCH" 2>/dev/null | cut -f1); then
	problem "could not reach $REPO to read $BRANCH. Check this machine's internet connection and run again."
elif [ -z "$script_sha" ]; then
	problem "this script is not in a git checkout. Fetch it with: git clone --depth 1 --branch $BRANCH $REPO ~/loom-move"
elif [ -z "$published" ]; then
	problem "cockpit has not published $BRANCH yet. On cockpit, add \"publishRef\": \"$BRANCH\" to ~/loom-releases/deploy.json and deploy; then fetch this script again."
elif [ "$published" != "$script_sha" ]; then
	problem "cockpit has deployed again since this script was fetched ($BRANCH is ${published:0:7}, this script is ${script_sha:0:7}). Fetch it again: rm -rf ~/loom-move && git clone --depth 1 --branch $BRANCH $REPO ~/loom-move"
else
	say "  $BRANCH is ${published:0:7}, the commit this script was fetched at."
fi

if ! grep -qx 'Install the service' "$STATE/steps" 2>/dev/null || ! grep -qx 'Start Loom' "$STATE/steps" 2>/dev/null \
	|| [ -z "$NODE_BIN" ] || [ -z "$PORT" ]; then
	problem "$STATE does not record a finished install-loom-home.sh (its steps, node_bin and port), so this is not the machine the script is for."
elif ! node_version=$("$NODE_BIN/node" --version 2>/dev/null) || ! pnpm_version=$(PATH="$NODE_BIN:$PATH" "$NODE_BIN/pnpm" --version 2>/dev/null); then
	problem "node or pnpm does not run from $NODE_BIN, where the installer put them."
else
	read -r want_node want_pnpm < <(python3 -c 'import json, sys
pkg = json.load(open(sys.argv[1]))
print(pkg["engines"]["node"], pkg["packageManager"].split("@")[1].split("+")[0])' "$SELF/../../package.json") || true
	if [ "$node_version" != "v$want_node" ] || [ "$pnpm_version" != "$want_pnpm" ]; then
		problem "this machine has Node $node_version and pnpm $pnpm_version; the release needs Node v$want_node and pnpm $want_pnpm. Upgrading them is a by-hand step first; ask in a cockpit thread."
	else
		say "  Node $node_version and pnpm $pnpm_version, as the release needs. Loom's port is $PORT."
	fi
fi

old_sha=$(git -C "$OLD" rev-parse HEAD 2>/dev/null || true)
if [ -z "$old_sha" ]; then
	problem "$OLD is not a git checkout, so this is not the install the script expects."
elif [ -n "$(git -C "$OLD" status --porcelain --untracked-files=no)" ]; then
	problem "files tracked in $OLD have been changed by hand: $(git -C "$OLD" status --porcelain --untracked-files=no | head -n 5 | tr '\n' ' '). Paste this into a cockpit thread before going on."
else
	say "  $OLD runs ${old_sha:0:7}$([ "$old_sha" = "$INSTALLED_AT" ] && echo ", the commit the installer pinned" || echo ", a later update by hand; the installer pinned ${INSTALLED_AT:0:7}"), with no tracked file changed."
fi
for wrapper in loom loom-pi; do
	[ -f "$BIN/$wrapper" ] || problem "$BIN/$wrapper, which the installer wrote, is missing."
done

fragment=$(systemctl --user show -p FragmentPath --value "$UNIT" 2>/dev/null || true)
if [ "$fragment" != "$UNIT_FILE" ]; then
	problem "systemd reads $UNIT from '${fragment:-nowhere}', not $UNIT_FILE as the installer wrote it."
elif ! differences=$(diff <(installer_unit | without_comments) <(without_comments "$UNIT_FILE")); then
	problem "$UNIT_FILE is not the file the installer wrote, and the move would drop what differs ('<' installer, '>' this machine):
$differences"
fi
[ -z "$(systemctl --user show -p DropInPaths --value "$UNIT" 2>/dev/null)" ] \
	|| problem "$UNIT has drop-in files ($(systemctl --user show -p DropInPaths --value "$UNIT")), which the move would keep without checking."
[ "$(systemctl --user is-enabled "$UNIT" 2>/dev/null || true)" = enabled ] || problem "$UNIT is not enabled, so it would not start at boot. Run: systemctl --user enable $UNIT"
if [ "$(systemctl --user is-active "$UNIT" 2>/dev/null || true)" != active ] || [ -z "$PORT" ] || ! answers "$PORT"; then
	problem "Loom is not running and answering on port ${PORT:-unknown} now, and a failed move must have a working Loom to go back to. Start it (systemctl --user start $UNIT) and run this again."
fi

[ ! -e "$STORE" ] || [ -e "$MADE_HERE" ] || problem "$STORE already exists and this script did not make it. Move it away or find out what it is first."
[ ! -e "$LOOM_HOME/runtime/service-state.json" ] || problem "$LOOM_HOME/runtime/service-state.json exists, so a launcher has run on this home before. Paste this into a cockpit thread."
[ ! -e "$BIN/loom-deploy" ] || problem "$BIN/loom-deploy already exists. Move it away or find out what it is first."
[ ! -e "$PI_SKILLS/.loom-managed.json" ] || problem "$PI_SKILLS/.loom-managed.json exists: another Loom store already links its skills there, and the move would take them over."

old_kb=$(du -sk "$OLD" 2>/dev/null | cut -f1 || true)
db_kb=$(du -ck "$DB"* 2>/dev/null | tail -n 1 | cut -f1 || true)
free_kb=$(df -Pk "$(dirname "$STORE")" | awk 'NR == 2 { print $4 }')
need_kb=$((3 * ${old_kb:-0} + 2 * ${db_kb:-0} + 2 * 1048576))
say "  Disk: $(gb "$free_kb") free; the move needs about $(gb "$need_kb") (the old install is $(gb "${old_kb:-0}"), the database $(gb "${db_kb:-0}"))."
[ "$free_kb" -ge "$need_kb" ] || problem "there is not enough free disk: $(gb "$free_kb") free, about $(gb "$need_kb") needed. Free some space and run again."

if [ "${#problems[@]}" -gt 0 ]; then
	printf '\nNothing was changed. Each of these needs fixing first:\n' >&2
	printf -- '- %s\n' "${problems[@]}" >&2
	exit 1
fi

# ---------------------------------------------------------------- build beside the running Loom

head_line "Building the new release beside the running Loom (Loom keeps running)"
mkdir -p "$STORE"
: >"$MADE_HERE"
python3 - "$STORE/deploy.json" "$EXTRA_SETTINGS" "$LOOM_HOME" "$UNIT" "$PORT" "$REPO" "$BRANCH" "$NODE_BIN" "$PI_SKILLS" <<'EOF'
import json, sys
file, extra, home, unit, port, repo, branch, node_bin, skills = sys.argv[1:]
settings = {
    "home": home,
    "unit": unit,
    "port": int(port),
    "repoUrl": repo,
    "defaultRef": branch,
    "path": f"{node_bin}:/usr/local/bin:/usr/bin:/bin",
    "build": ["pnpm", "exec", "vp", "run", "--filter", "t3", "build"],
    "piSkillsDir": skills,
    **json.loads(extra),
}
if "mobile" in settings:
    sys.exit("STOPPED: the settings would turn on the phone app's build (a mobile key); this machine must not build it.")
open(file, "w").write(json.dumps(settings, indent=2) + "\n")
EOF
[ -e "$STORE/repo.git/HEAD" ] || git clone --quiet --bare "$REPO" "$STORE/repo.git"
git -C "$STORE/repo.git" fetch --quiet --prune origin '+refs/heads/*:refs/heads/*'
git -C "$STORE/repo.git" merge-base --is-ancestor "$old_sha" "$script_sha" 2>/dev/null \
	|| stop "${old_sha:0:7}, which Loom here runs, is not part of cockpit's ${script_sha:0:7}, so Loom's database here may be newer than the release can read. Nothing in Loom changed. Paste this into a cockpit thread."
build_start=$SECONDS
PATH="$NODE_BIN:$PATH" bash "$SELF/../first-install.sh" "$STORE" "$script_sha" \
	|| stop "the build failed (above). Nothing in Loom changed. Paste this into a cockpit thread."
build_seconds=$((SECONDS - build_start))
release=$(ls -d "$STORE"/releases/*-"${script_sha:0:7}" | tail -n 1)
[ -f "$release/apps/server/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js" ] \
	|| stop "the release has no bundled pi where the loom-pi command would point. Nothing in Loom changed. Paste this into a cockpit thread."

say "Trying the release on a slice of this machine's database and its settings.json (up to three minutes)..."
(cd "$release" && env -i HOME="$HOME" PATH="$NODE_BIN:/usr/local/bin:/usr/bin:/bin" \
	"$NODE_BIN/node" apps/server/src/loom/deploy/cli.ts "$release" trial-start) >"$STORE/trial-start.log" 2>&1 \
	|| stop "the release did not start on this machine's data: $(tail -n 1 "$STORE/trial-start.log" | sed 's/\.$//'). Nothing in Loom changed; the full log is $STORE/trial-start.log. Paste this into a cockpit thread."
say "Trial start passed."

# ---------------------------------------------------------------- the switch

head_line "Switching (Loom is down from here until it answers again, usually under a minute)"
mkdir -p "$SAVED"
rm -f "$SAVED"/database* "$SAVED/settings.json" "$SAVED/copied"
cp -p "$UNIT_FILE" "$SAVED/$UNIT.service"
cp -p "$BIN/loom" "$BIN/loom-pi" "$SAVED/"
trap 'put_back "a step of the switch failed (line $LINENO)"; exit 1' ERR
trap 'put_back "the script was interrupted"; exit 1' INT TERM HUP
down_start=$SECONDS
switched_at=$(date +%s)
systemctl --user stop "$UNIT"
if accepts "$PORT"; then
	trap - ERR INT TERM HUP
	systemctl --user start "$UNIT"
	stop "something still accepts connections on port $PORT after stopping $UNIT, so nothing was copied or changed and $UNIT was started again. Paste this into a cockpit thread."
fi
for suffix in "" -wal -shm; do
	if [ -e "$DB$suffix" ]; then cp "$DB$suffix" "$SAVED/database$suffix"; fi
done
if [ -e "$SETTINGS" ]; then cp "$SETTINGS" "$SAVED/settings.json"; fi
sync
date '+%Y-%m-%d %H:%M:%S %Z' >"$SAVED/copied"
PATH="$NODE_BIN:$PATH" "$release/deploy/loom-deploy" adopt
sed -e "s|@STORE@|$STORE|g" -e "s|@LOOM_HOME@|$LOOM_HOME|g" -e "s|@NODE_BIN@|$NODE_BIN|g" -e "s|@PORT@|$PORT|g" \
	"$release/deploy/home/loom-home.service" >"$UNIT_FILE.new"
mv "$UNIT_FILE.new" "$UNIT_FILE"
systemctl --user daemon-reload
systemctl --user start "$UNIT"
if ! wait_answering "$PROBE_PORT"; then
	say "Loom did not answer on port $PROBE_PORT within two minutes. The last lines of its log:"
	journalctl --user -u "$UNIT" --since "@$switched_at" -n 40 --no-pager 2>/dev/null | grep -v -i -e pair -e token || true
	put_back "the new release did not answer"
	stop "the move did not take, and the old install is back. The built release stays in $STORE, so a run after a fix does not rebuild. Paste this output into a cockpit thread."
fi
trap - ERR INT TERM HUP
down_seconds=$((SECONDS - down_start))

# ---------------------------------------------------------------- finish

head_line "Finishing (Loom is up)"
PATH="$NODE_BIN:$PATH" "$release/deploy/loom-deploy" after-accept \
	|| say "  note: after-accept failed (above); Loom runs, but run it again: PATH=$NODE_BIN:\$PATH $release/deploy/loom-deploy after-accept"
write_command() { # name, body
	printf '#!/bin/sh\n%s\n' "$2" >"$BIN/$1.new" && chmod +x "$BIN/$1.new" && mv "$BIN/$1.new" "$BIN/$1"
}
write_command loom "# Loom's command line for the home install, from loom-deploy's current release. The four refused
# commands belong to upstream T3 Code's installer and would download a different program over it.
case \"\${1:-}\" in up|update|service|uninstall) echo \"loom \$1 is not for this install; use loom-deploy.\" >&2; exit 2 ;; esac
export T3CODE_HOME=\"$LOOM_HOME\"
export PATH=\"$NODE_BIN:\$PATH\"
exec node \"$STORE/current/apps/server/dist/bin.mjs\" \"\$@\""
write_command loom-pi "# The patched pi that Loom bundles, from loom-deploy's current release. Never run a bare \"loom-pi update\".
export PATH=\"$NODE_BIN:\$PATH\"
exec node \"$STORE/current/apps/server/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js\" \"\$@\""
write_command loom-deploy "# loom-deploy (deploy/README.md), from the current release, with this machine's Node.
export PATH=\"$NODE_BIN:\$PATH\"
exec \"$STORE/current/deploy/loom-deploy\" \"\$@\""
python3 -c 'import json, sys; sys.exit("mobile" in json.load(open(sys.argv[1])))' "$STORE/deploy.json" \
	|| say "  WARNING: $STORE/deploy.json has a mobile key; remove it before the next deploy."

{
	say "Moved $(hostname)'s Loom onto loom-deploy at $(date '+%Y-%m-%d %H:%M %Z')."
	say "  from     ${old_sha:0:7} in $OLD$([ "$old_sha" = "$INSTALLED_AT" ] && echo " (the installer's commit)")"
	say "  to       ${script_sha:0:7}, release $(basename "$release") ($(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["version"])' "$release/apps/server/package.json"))"
	say "  build    $((build_seconds / 60))m $((build_seconds % 60))s; release $(du -sh "$release" | cut -f1), store $(du -sh "$STORE" | cut -f1), $(gb "$(df -Pk "$STORE" | awk 'NR == 2 { print $4 }')") free"
	say "  down     ${down_seconds}s"
	say "  copy     the database and settings.json from before the switch are in $SAVED"
	say "  back     bash $STORE/current/deploy/home/move-to-loom-deploy.sh back"
	say ""
	PATH="$NODE_BIN:$PATH" "$BIN/loom-deploy" status 2>&1 || true
} >"$STORE/move-report.txt"
cp "$STORE/move-report.txt" "$STATE/move-report.txt" 2>/dev/null || true
head_line "Report (saved to $STATE/move-report.txt): paste it into a cockpit thread"
cat "$STORE/move-report.txt"
say ""
say "Open Loom at the address you use now, on your phone and your desk, and check your threads are there."
