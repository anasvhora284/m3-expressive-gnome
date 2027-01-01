#!/usr/bin/env bash
# M3 Expressive for GNOME: user-level install. No sudo; nothing outside $HOME.
#   ./install.sh            install or update
#   ./uninstall.sh          remove everything this installed
set -euo pipefail
cd "$(dirname "$0")"

UUID=m3-expressive@anasvhora284.github.io
FONT_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/fonts/m3-expressive"
# Google Sans Flex (SIL OFL 1.1), pinned to a google/fonts commit and verified.
FONT_COMMIT=fa826bb2a3e26df8c1bee99351fc0d039aeed7d2
FONT_URL="https://raw.githubusercontent.com/google/fonts/$FONT_COMMIT/ofl/googlesansflex"
FONT_FILE='GoogleSansFlex%5BROND%2Copsz%2Cslnt%2Cwdth%2Cwght%5D.ttf'
FONT_SHA256=a9ac770798857d5e8ac593ced42b22e40a7c08cec98319f92b0eccc2783a77ba

say() { printf '\033[1m==>\033[0m %s\n' "$*"; }

command -v gnome-extensions >/dev/null || { echo "gnome-extensions not found: is this a GNOME desktop?" >&2; exit 1; }
shell_major=$(gnome-shell --version | grep -oE '[0-9]+' | head -1)
if [ "$shell_major" -lt 45 ] || [ "$shell_major" -gt 48 ]; then
    echo "GNOME Shell $shell_major isn't supported yet (45-48)." >&2
    exit 1
fi

say "Installing Google Sans Flex"
if [ ! -f "$FONT_DIR/GoogleSansFlex.ttf" ] || ! echo "$FONT_SHA256  $FONT_DIR/GoogleSansFlex.ttf" | sha256sum -c --status; then
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    curl -fsSL "$FONT_URL/$FONT_FILE" -o "$tmp/GoogleSansFlex.ttf"
    curl -fsSL "$FONT_URL/OFL.txt" -o "$tmp/OFL.txt"
    echo "$FONT_SHA256  $tmp/GoogleSansFlex.ttf" | sha256sum -c --status || { echo "Font checksum mismatch; aborting." >&2; exit 1; }
    mkdir -p "$FONT_DIR"
    mv "$tmp/GoogleSansFlex.ttf" "$tmp/OFL.txt" "$FONT_DIR/"
    fc-cache -f "$FONT_DIR" >/dev/null
fi

say "Installing the extension"
glib-compile-schemas extension/schemas
pack=$(mktemp -d)
gnome-extensions pack extension --force --out-dir "$pack" \
    --extra-source=lib --extra-source=assets --extra-source=stylesheet.tmpl.css >/dev/null
gnome-extensions install --force "$pack/$UUID.shell-extension.zip"
rm -rf "$pack"

# The store build leaves app theming off; this installer is the full version, so turn it on
# unless the user has already chosen.
dir="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions/$UUID"
if [ -z "$(dconf read /org/gnome/shell/extensions/m3-expressive/theme-gtk 2>/dev/null)" ]; then
    gsettings --schemadir "$dir/schemas" set org.gnome.shell.extensions.m3-expressive theme-gtk true || true
fi

if gnome-extensions enable "$UUID" 2>/dev/null; then
    say "Enabled. Done!"
else
    say "Installed. GNOME needs to load it once:"
    if [ "${XDG_SESSION_TYPE:-}" = x11 ]; then
        echo "    press Alt+F2, type r, press Enter; then run: gnome-extensions enable $UUID"
    else
        echo "    log out and back in; then run: gnome-extensions enable $UUID"
    fi
fi
echo "Settings: gnome-extensions prefs $UUID"
