# M3 Expressive for GNOME: plan

A GNOME Shell extension that gives the whole desktop the Material 3 Expressive
(Android 16) look: colors from the wallpaper, M3 shapes, a heavy expressive clock,
and spring motion, plus matching GTK3/GTK4 app colors.
Approved look: `docs/mockups/approved-look.html` ("A + C": Pixel-faithful base
with the expressive clock, mixed-shape accents and bouncier springs).

## Ground rules

- **Never break someone's desktop.** Disabling the extension restores everything
  it changed. User files are never overwritten: GTK colors go in a marked block
  inside `gtk.css`, and the original file is backed up once before the first edit.
- **Alongside, not instead.** Works with user-theme, Blur my Shell, dash-to-dock,
  rounded-window-corners and Just Perfection. No other extension is required.
- **User-level only.** No sudo; nothing written outside `$HOME`.
- **Open assets only.** Google Sans Flex (OFL) and Material Symbols (Apache-2.0).
  Never ship proprietary Google Sans.
- **GNOME 45 to 48, X11 and Wayland.** Developed on GNOME 46 (Ubuntu 24.04, X11).
- **Accessibility:** if GNOME's "Reduce animation" is on, there's no bounce.
  Contrast follows the M3 scheme.

## Architecture

```
extension/                    uuid: m3-expressive@anasvhora284.github.io
  extension.js                enable/disable: wires the modules below
  prefs.js                    Adw preferences window
  schemas/                    GSettings: color source, scheme, motion, parts on/off
  lib/color.js                wallpaper -> source color -> M3 scheme (light + dark)
  lib/vendor/mcu/             material-color-utilities (Apache-2.0), vendored ESM
  lib/shellTheme.js           renders stylesheet template with the scheme, loads/unloads it in St
  lib/gtkTheme.js             managed block in ~/.config/gtk-{3,4}.0/gtk.css + one-time backup
  lib/motion.js               M3 Expressive springs applied to Shell transitions
  lib/clock.js                heavy variable-font clock in the panel and Quick Settings
  stylesheet.tmpl.css         Shell CSS with {{token}} placeholders
install.sh / uninstall.sh     user-level: extension + fonts
tools/nested.sh               isolated nested Shell for testing and screenshots
tests/                        gjs tests (color engine, gtk.css block manager, springs)
```

## Phases

- **P0 Foundation:** repo, nested test harness, color engine and tests, GTK
  managed block and tests, GSettings schema, prefs skeleton, install/uninstall.
- **P1 Shell look:** top-bar chips, heavy clock (left) with Activities in the
  center, Quick Settings (big clock header, pill tiles with icon circles, thick
  sliders), menus, calendar, notifications, OSD, dash/dock, overview search, dialogs.
- **P2 Motion:** springs for window open/close/minimize, menus, Quick Settings,
  notifications, OSD and the overview; button squish; respects Reduce animation.
- **P3 Polish:** M3E slider drawing (bar handle with a gap), mixed-shape accents,
  icon theme picker, light mode, a details audit, multi-monitor and HiDPI checks.
- **P4 Release:** README with screenshots and GIFs, LICENSE (GPL-3.0), an
  extensions.gnome.org zip, and the GitHub repo (the push happens only with the
  owner's go-ahead).

## Status

- 2026-12-02: plan written; P0 started.
- 2026-12-02: P0 verified in an isolated nested Shell (tools/nested.sh, on Xvfb).
  Lessons baked into the code:
  - St drops `font-family` lists longer than two entries, and the UI root ignores it;
    the font is set on each top-level group.
  - Extension stylesheets outrank the Shell theme regardless of specificity or
    `!important`, so theme colors only leak where we never set a property (focus
    rings now covered for every focusable widget).
  - GNOME 46 ignores JS transition progress functions; springs are fitted
    cubic-beziers played natively by Clutter (tools/fit-springs.py, <2% error).
- 2026-12-02: P1 Shell look done (QS split buttons, M3E slider repaint, switches as
  per-scheme SVGs, entries, overview, OSD, calendar). P3 partly: GTK4 shapes with a
  switch, icon theme picker, contrast levels, light mode checked. P4 prep: README,
  LICENSE, reproducible screenshots (tools/shots.sh: stock wallpaper, no personal data).
  Not pushed yet. Open: GNOME 45/47/48 testing, overview/workspace motion
  (St.Adjustment eases), app-grid polish.
