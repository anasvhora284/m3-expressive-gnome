#!/usr/bin/env bash
# Removes everything install.sh added and restores the user's GTK files exactly.
set -euo pipefail
cd "$(dirname "$0")"

UUID=m3-expressive@anasvhora284.github.io
EXT_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$UUID"

# Disabling runs the extension's own cleanup (GTK blocks, Shell styles, panel layout).
gnome-extensions disable "$UUID" 2>/dev/null || true

# Safety net if the Shell wasn't running it: strip our gtk.css blocks with the same code.
if [ -d "$EXT_DIR" ] || [ -d extension ]; then
    lib=$([ -d "$EXT_DIR" ] && echo "$EXT_DIR/lib" || echo "$PWD/extension/lib")
    gjs -m /dev/stdin <<EOF
import {GtkTheme} from 'file://$lib/gtkTheme.js';
const t = new GtkTheme();
t.remove(3);
t.remove(4);
EOF
fi

gnome-extensions uninstall "$UUID" 2>/dev/null || rm -rf "$EXT_DIR"
rm -rf "${XDG_DATA_HOME:-$HOME/.local/share}/fonts/m3-expressive" "${XDG_CACHE_HOME:-$HOME/.cache}/m3-expressive"
fc-cache -f >/dev/null 2>&1 || true
dconf reset -f /org/gnome/shell/extensions/m3-expressive/ 2>/dev/null || true
echo "M3 Expressive removed. Backups of your original gtk.css (if any) are kept as gtk.css.m3-expressive.bak."
