#!/usr/bin/env bash
# Run a nested GNOME Shell with the extension, fully isolated from the real session:
# its own session bus, dconf database, extensions dir, GTK config and cache under $ROOT,
# drawn on a private virtual X display (Xvfb) so nothing appears on the real screen.
#   tools/nested.sh [WxH]       start (default 1600x900); prints the X window id
#   tools/nested.sh shot NAME   screenshot the nested window to $ROOT/shots/NAME.png
#   tools/nested.sh eval JS     run JS inside the nested Shell
#   tools/nested.sh run CMD...  run a client (e.g. a GTK app) inside the nested session
#   tools/nested.sh stop
set -euo pipefail
ROOT=${M3E_NESTED_ROOT:-/tmp/m3e-nested}
REPO=$(cd "$(dirname "$0")/.." && pwd)
UUID=m3-expressive@anasvhora284.github.io
VDISPLAY=${M3E_DISPLAY:-:87}

env_for_session() {
    export XDG_CONFIG_HOME=$ROOT/config XDG_DATA_HOME=$ROOT/data XDG_CACHE_HOME=$ROOT/cache
    export XDG_STATE_HOME=$ROOT/state
}

# Snapshot of the real settings, minus wallpaper URIs (wallpaper rotators change those on their own).
real_dconf() { dconf dump / | grep -v '^picture-uri'; }

case "${1:-start}" in
stop)
    # Kill by PID only (pattern-matching kills can hit the caller's own shell).
    for p in $(pgrep -x gnome-shell -a | awk '/--wayland-display m3e-nested-0/{print $1}'); do kill "$p"; done
    for f in pid xvfb.pid; do [ -f "$ROOT/$f" ] && kill "$(cat "$ROOT/$f")" 2>/dev/null || true; rm -f "$ROOT/$f"; done
    # The private bus and everything it activated (portals, gvfs, evolution, tracker…)
    # outlive the Shell; find them by the session's environment and stop them too.
    for p in $(pgrep -u "$USER"); do
        { tr '\0' '\n' < "/proc/$p/environ"; } 2>/dev/null |
            grep -qE "^(XDG_CONFIG_HOME=$ROOT/config|XDG_CACHE_HOME=$ROOT/cache|WAYLAND_DISPLAY=m3e-nested-0|DISPLAY=$VDISPLAY)\$" &&
            echo "$p"
    done | xargs -r kill -9 2>/dev/null || true
    if [ -f "$ROOT/real-dconf.before" ]; then
        real_dconf > "$ROOT/real-dconf.after"
        if ! diff -q "$ROOT/real-dconf.before" "$ROOT/real-dconf.after" >/dev/null; then
            echo "WARNING: the real dconf database changed during the nested run:" >&2
            diff "$ROOT/real-dconf.before" "$ROOT/real-dconf.after" >&2 || true
            locked=$(gdbus call --session --dest org.gnome.ScreenSaver --object-path /org/gnome/ScreenSaver \
                --method org.gnome.ScreenSaver.GetActive 2>/dev/null || true)
            [ "$locked" = "(true,)" ] && echo "NOTE: the real screen is locked; GNOME disables extensions on lock, which changes their settings." >&2
            exit 3
        fi
        rm -f "$ROOT/real-dconf.before" "$ROOT/real-dconf.after"
    fi
    ;;
shot)
    wid=$(cat "$ROOT/wid")
    mkdir -p "$ROOT/shots"
    import -display "$VDISPLAY" -window "$wid" "$ROOT/shots/$2.png"
    echo "$ROOT/shots/$2.png"
    ;;
eval)
    # Run JS inside the nested Shell (needs the dev-unsafe helper): tools/nested.sh eval 'Main.overview.show()'
    . "$ROOT/session.env"
    DBUS_SESSION_BUS_ADDRESS=$DBUS_SESSION_BUS_ADDRESS gdbus call --session --dest org.gnome.Shell \
        --object-path /org/gnome/Shell --method org.gnome.Shell.Eval "$(python3 -c 'import json,sys; print(json.dumps(sys.argv[1]))' "$2")"
    ;;
run)
    shift
    env_for_session
    # shellcheck disable=SC1091
    . "$ROOT/session.env"
    # Xvfb has no GPU: render GTK4 in software.
    WAYLAND_DISPLAY=$NESTED_WAYLAND GDK_BACKEND=wayland GSK_RENDERER=cairo DISPLAY= "$@" &
    ;;
*)
    size=${1:-1600x900}
    "$0" stop || true   # warnings already printed
    # Every run starts from fresh settings (only ever wiped under /tmp).
    case "$ROOT" in /tmp/?*) rm -rf "${ROOT:?}"/{config,data,cache,state} ;; esac
    mkdir -p "$ROOT"/{config,data/gnome-shell/extensions,cache,state}
    ln -sfn "$REPO/extension" "$ROOT/data/gnome-shell/extensions/$UUID"
    ln -sfn "$REPO/tools/dev-unsafe@m3e" "$ROOT/data/gnome-shell/extensions/dev-unsafe@m3e"
    # M3E_MIRROR=1: reproduce the real desktop (its extensions, their settings, themes) to
    # check how we sit next to them. Daemons that would clash with the real session stay out.
    rm -f "$ROOT/mirror.ini"
    if [ -n "${M3E_MIRROR:-}" ]; then
        real_ext="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions"
        for d in "$real_ext"/*; do
            case "$(basename "$d")" in "$UUID"|gsconnect@*|GPaste@*|x11gestures@*) continue ;; esac
            ln -sfn "$d" "$ROOT/data/gnome-shell/extensions/$(basename "$d")"
        done
        ln -sfn "${XDG_DATA_HOME:-$HOME/.local/share}/icons" "$ROOT/data/icons"
        dconf dump /org/gnome/ > "$ROOT/mirror.ini"   # read-only copy, loaded into the private db
    fi
    # Fonts: fontconfig looks in $XDG_DATA_HOME/fonts, so share the real (read-only) one.
    ln -sfn "${XDG_DATA_HOME:-$HOME/.local/share}/fonts" "$ROOT/data/fonts"
    glib-compile-schemas "$REPO/extension/schemas"
    # Seed wallpaper + extension list in the isolated dconf, inside a private bus.
    cat > "$ROOT/inner.sh" <<EOF
set -e
$(declare -f env_for_session)
ROOT=$ROOT; env_for_session
case "\$XDG_CONFIG_HOME" in "$ROOT"/*) ;; *) echo "refusing: XDG_CONFIG_HOME not isolated" >&2; exit 1;; esac
echo "NESTED_WAYLAND=m3e-nested-0" > \$ROOT/session.env
echo "DBUS_SESSION_BUS_ADDRESS=\$DBUS_SESSION_BUS_ADDRESS" >> \$ROOT/session.env
if [ -f "\$ROOT/mirror.ini" ]; then
    dconf load /org/gnome/ < "\$ROOT/mirror.ini"
    gsettings set org.gnome.shell enabled-extensions "\$(gsettings get org.gnome.shell enabled-extensions | sed "s/]\$/, 'dev-unsafe@m3e']/")"
else
    gsettings set org.gnome.shell enabled-extensions "['$UUID', 'dev-unsafe@m3e']"
fi
# Desktop icons would show the real ~/Desktop in screenshots; M3E_DISABLE adds more (e.g. the Ubuntu dock).
# Appended to whatever is there (the mirrored list keeps the real desktop's choices).
dis=\$(gsettings get org.gnome.shell disabled-extensions); dis=\${dis#@as }
add="'ding@rastersoft.com'\${M3E_DISABLE:+, \$M3E_DISABLE}"
[ "\$dis" = "[]" ] && dis="[\$add]" || dis="\${dis%]}, \$add]"
gsettings set org.gnome.shell disabled-extensions "\$dis"
gsettings set org.gnome.shell disable-user-extensions false
gsettings set org.gnome.desktop.interface color-scheme prefer-dark
gsettings set org.gnome.desktop.background picture-uri "\${M3E_WALL:-$(gsettings get org.gnome.desktop.background picture-uri | tr -d "'")}"
gsettings set org.gnome.desktop.background picture-uri-dark "\${M3E_WALL:-$(gsettings get org.gnome.desktop.background picture-uri-dark | tr -d "'")}"
gsettings set org.gnome.shell welcome-dialog-last-shown-version '999'
# The extension ships with app theming off (store build); the tests exercise the full version.
gsettings --schemadir $REPO/extension/schemas set org.gnome.shell.extensions.m3-expressive theme-gtk true
# No file indexing: a fresh index per run would crawl the whole home folder.
gsettings set org.freedesktop.Tracker3.Miner.Files index-recursive-directories "[]"
gsettings set org.freedesktop.Tracker3.Miner.Files index-single-directories "[]"
gsettings set org.freedesktop.Tracker3.Miner.Files crawling-interval -2
MUTTER_DEBUG_DUMMY_MODE_SPECS=$size exec gnome-shell --nested --wayland --wayland-display m3e-nested-0 --no-x11
EOF
    # Canary: the real settings database must not change while we test.
    real_dconf > "$ROOT/real-dconf.before"
    w=${size%x*}; h=${size#*x}
    Xvfb "$VDISPLAY" -screen 0 "$((w + 64))x$((h + 64))x24" -nolisten tcp >"$ROOT/xvfb.log" 2>&1 &
    echo $! > "$ROOT/xvfb.pid"
    sleep 1
    export DISPLAY=$VDISPLAY
    # Export the isolated dirs BEFORE starting the private bus: dconf-service is
    # bus-activated and inherits the bus's environment, not inner.sh's.
    ( env_for_session; exec setsid dbus-run-session -- bash "$ROOT/inner.sh" ) > "$ROOT/shell.log" 2>&1 &
    echo $! > "$ROOT/pid"
    for _ in $(seq 60); do
        wid=$(DISPLAY=$VDISPLAY xdotool search --pid "$(pgrep -n -f 'gnome-shell --nested' || echo 0)" 2>/dev/null | tail -1 || true)
        [ -n "${wid:-}" ] && break
        sleep 0.5
    done
    [ -n "${wid:-}" ] || { echo "nested shell did not start; see $ROOT/shell.log" >&2; exit 1; }
    echo "$wid" > "$ROOT/wid"
    echo "nested shell up: window $wid, log $ROOT/shell.log"
    ;;
esac
