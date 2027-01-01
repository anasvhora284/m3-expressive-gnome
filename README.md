# M3 Expressive for GNOME

Material 3 Expressive for the GNOME desktop: Material You colors from your wallpaper,
Android 16-style Quick Settings, a big expressive clock, spring motion, and matching
GTK apps. One extension, no sudo, and it steps aside cleanly when you turn it off.

![Quick Settings with the expressive clock](docs/screenshots/quick-settings.png)

| Calendar and notifications | Apps (dark) | Apps (light) |
| --- | --- | --- |
| ![Calendar](docs/screenshots/calendar.png) | ![GTK4 apps, dark](docs/screenshots/apps-dark.png) | ![GTK4 apps, light](docs/screenshots/apps-light.png) |

## What you get

- **Material You colors.** A source color is picked from your wallpaper (or set by hand)
  and turned into a full M3 scheme with Google's own color library, 2025 spec. Seven
  styles: tonal spot, expressive, vibrant, neutral, content, fidelity, monochrome.
  Change the wallpaper and everything re-colors.
- **The Shell, M3 Expressive.** See-through top bar with pill chips, a heavy wide clock
  (Google Sans Flex) on the left, Quick Settings with a big clock, pill tiles, split
  buttons and the thick M3E slider, plus calendar, menus, notifications, volume and
  brightness pop-ups, overview, search, dialogs, switches, a grouped system-tray pill and
  the lock screen.
- **Spring motion.** Menus, Quick Settings, notifications, pop-ups and windows move on
  M3 Expressive springs (Expressive bounces, Standard doesn't). Turned off by
  GNOME's *Reduce animation*.
- **Apps that match.** GTK4/libadwaita apps get the same colors and M3 shapes: pill
  buttons, M3 switches and sliders, segmented list cards (Settings, preferences) and
  rounder popovers. GTK3 apps get the
  colors. Light and dark follow GNOME's style setting.
- **Shapes.** App-grid icons on squircle, circle, rounded, square, or cut shapes (cookie,
  sunny, flower, clover); Quick Settings tiles morph when toggled; slider thickness is
  adjustable; the screenshot tool becomes a floating toolbar.
- **Icons.** Pick any installed icon theme from the same settings window.

![Preferences](docs/screenshots/preferences.png)

## Install

```sh
git clone https://github.com/anasvhora284/m3-expressive-gnome
cd m3-expressive-gnome
./install.sh
```

The installer downloads Google Sans Flex (SIL Open Font License, checksum-verified)
into `~/.local/share/fonts`, installs the extension for your user and enables it.
On X11, press <kbd>Alt</kbd>+<kbd>F2</kbd>, type `r` and press Enter if GNOME asks
to reload; on Wayland, log out and back in once.

Settings: `gnome-extensions prefs m3-expressive@anasvhora284.github.io`

## Uninstall

```sh
./uninstall.sh
```

Removes the extension, the font, the cache and its settings, and takes its block out
of your `gtk.css` files.

## Plays well with others

- Your Shell theme (default, Yaru, or a User Themes theme) stays loaded underneath.
  Turning the extension off, or any part of it, brings it straight back.
- App theming is opt-in in the extensions.gnome.org build and switched on by `install.sh`.
  App colors live in a clearly marked block at the end of `~/.config/gtk-3.0/gtk.css`
  and `~/.config/gtk-4.0/gtk.css`. Your own lines are never touched, the block is
  removed on disable, and the original file is backed up once as
  `gtk.css.m3-expressive.bak`.
- Tested alongside Ubuntu Dock and Tiling Assistant. Another extension that restyles
  the same part (say, a different Quick Settings theme) can clash: switch that part
  off under *Apply to*. If another extension also hooks animations, both keep working.

## Compatibility

Built and tested on GNOME 46 (Ubuntu 24.04). GNOME 45, 47 and 48
are declared and expected to work, but haven't been tested yet: reports welcome.

## Development

```sh
for t in tests/*.test.js; do gjs -m "$t"; done   # unit tests (colors, gtk.css block, springs, stylesheet)
tools/nested.sh                                   # isolated nested GNOME Shell on a virtual display
tools/nested.sh eval 'Main.overview.show()'       # drive it
tools/nested.sh shot NAME                         # screenshot it
tools/nested.sh stop                              # also checks your real settings were untouched
tools/shots.sh                                    # regenerate the screenshots above
```

The nested Shell runs with its own D-Bus session, settings database and config
folders, so testing never touches your desktop.

## Credits

- [material-color-utilities](https://github.com/material-foundation/material-color-utilities)
  by Google, Apache-2.0 (vendored in `extension/lib/vendor/mcu`).
- [Google Sans Flex](https://github.com/google/fonts/tree/main/ofl/googlesansflex),
  SIL Open Font License 1.1 (downloaded at install).
- Screenshot wallpaper: *Fuji san* by amaral, from Ubuntu's wallpaper collection.

## License

GPL-3.0-or-later. See [LICENSE](LICENSE).
