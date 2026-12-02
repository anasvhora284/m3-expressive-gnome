#!/usr/bin/env bash
# README screenshots, reproducible and free of personal data:
# stock wallpaper, no desktop icons, no dock, and generic network names.
#   tools/shots.sh [WALLPAPER]   -> docs/screenshots/*.png
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=/tmp/m3e-nested
OUT=docs/screenshots
WALL=${1:-/usr/share/backgrounds/Fuji_san_by_amaral.png}
N=tools/nested.sh
mkdir -p "$OUT"

M3E_WALL="file://$WALL" M3E_DISABLE="'ubuntu-dock@ubuntu.com'" $N stop >/dev/null 2>&1 || true
M3E_WALL="file://$WALL" M3E_DISABLE="'ubuntu-dock@ubuntu.com'" $N >/dev/null
sleep 8
# Generic labels instead of the machine's real Wi-Fi, VPN and device names.
$N eval '
Main.messageTray.getSources().forEach(s => s.destroy());
Main.overview.hide();
const names = {"Wi-Fi": "Home", "VPN": "Work", "Tether": "Phone", "Wired": ""};
const walk = a => {
    if (a.has_style_class_name?.("quick-toggle") && a.title in names && a.subtitle)
        a.subtitle = names[a.title];
    a.get_children().forEach(walk);
};
walk(Main.panel.statusArea.quickSettings.menu.box); ""' >/dev/null

shot() { $N shot "$1" >/dev/null; convert "$ROOT/shots/$1.png" ${2:+-crop "$2"} +repage "$OUT/$1.png"; }

sleep 1.5
$N eval 'Main.panel.statusArea.quickSettings.menu.toggle(); ""' >/dev/null; sleep 1.2
shot quick-settings
$N eval 'Main.panel.statusArea.quickSettings.menu.close(0); Main.panel.statusArea.dateMenu.menu.toggle(); ""' >/dev/null; sleep 1.2
shot calendar 900x640+0+0
$N eval 'Main.panel.statusArea.dateMenu.menu.close(0); Main.overview.show(); ""' >/dev/null; sleep 2
shot overview
$N eval 'Main.overview.hide(); ""' >/dev/null; sleep 1

gtk() { WAIT=9 tools/gtkshot.sh "$1" "${@:2}" >/dev/null; convert "$ROOT/shots/$1.png" -trim +repage "$OUT/$1.png"; }
gtk apps-dark gjs -m "$PWD/tools/gallery.js"
$N eval 'new imports.gi.Gio.Settings({schema_id: "org.gnome.desktop.interface"}).set_string("color-scheme", "default"); ""' >/dev/null; sleep 2
gtk apps-light gjs -m "$PWD/tools/gallery.js"
$N eval 'new imports.gi.Gio.Settings({schema_id: "org.gnome.desktop.interface"}).set_string("color-scheme", "prefer-dark"); ""' >/dev/null; sleep 2
gtk preferences gjs -m "$PWD/tools/prefs-preview.js"
$N stop
ls -1 "$OUT"
