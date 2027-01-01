// M3 Expressive for GNOME Shell.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Config from 'resource:///org/gnome/shell/misc/config.js';

import {schemeFor, wallpaperPath, sourceFromImageAsync, argbFromHex, hexFromArgb, FALLBACK_SOURCE} from './lib/color.js';
import {GtkTheme, gtkCss} from './lib/gtkTheme.js';
import {ShellTheme} from './lib/shellTheme.js';
import {Clock} from './lib/clock.js';
import {Motion} from './lib/motion.js';
import {Sliders} from './lib/slider.js';
import {WavyOsd} from './lib/osd.js';
import {Tray} from './lib/tray.js';
import {shapeTokens, sliderTokens} from './lib/shapes.js';

const SHELL_MAJOR = parseInt(Config.PACKAGE_VERSION, 10);

export default class M3Expressive extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._cancel = new Gio.Cancellable();
        this._bg = new Gio.Settings({schema_id: 'org.gnome.desktop.background'});
        this._iface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        this._gtk = new GtkTheme();
        this._shell = new ShellTheme(this.path,
            GLib.build_filenamev([GLib.get_user_cache_dir(), 'm3-expressive']));
        this._clock = new Clock(this._settings);
        this._clock.enable();
        this._motion = new Motion(this._settings);
        this._motion.enable();
        this._sliders = new Sliders();
        this._osd = new WavyOsd();
        this._tray = new Tray();

        this._signals = [
            [this._bg, this._bg.connect('changed::picture-uri', () => this._queueRefresh())],
            [this._bg, this._bg.connect('changed::picture-uri-dark', () => this._queueRefresh())],
            [this._iface, this._iface.connect('changed::color-scheme', () => this._queueRefresh())],
            ...['color-source', 'custom-color', 'variant', 'contrast', 'theme-shell', 'theme-gtk', 'gtk-shapes', 'icon-shape', 'slider-size']
                .map(k => [this._settings, this._settings.connect(`changed::${k}`, () => this._queueRefresh())]),
        ];
        this._lastGtk = null;
        this._refresh();
    }

    _queueRefresh() {
        // Wallpaper apps change both URIs back to back; coalesce into one refresh.
        if (this._refreshId)
            GLib.source_remove(this._refreshId);
        this._refreshId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
            this._refreshId = 0;
            this._refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    /** Source color: custom, or the wallpaper's (cached by path + mtime so login stays fast). */
    async _source(darkApps) {
        if (this._settings.get_string('color-source') === 'custom')
            return argbFromHex(this._settings.get_string('custom-color'));
        const path = wallpaperPath(this._bg, darkApps);
        if (!path)
            return argbFromHex(FALLBACK_SOURCE);
        let mtime = '0';
        try {
            mtime = String(Gio.File.new_for_path(path)
                .query_info('time::modified', Gio.FileQueryInfoFlags.NONE, null)
                .get_attribute_uint64('time::modified'));
        } catch {}
        const key = `${path}|${mtime}|`;
        const cached = this._settings.get_string('source-cache');
        if (cached.startsWith(key))
            return argbFromHex(cached.slice(key.length));
        const argb = await sourceFromImageAsync(path, this._cancel);
        const hex = argb === null ? null : hexFromArgb(argb);
        if (!this._settings)
            return null; // disabled while we waited
        console.log(`m3-expressive: source ${hex ?? `${FALLBACK_SOURCE} (fallback, no colorful pixels)`} from ${path}`);
        if (hex)
            this._settings.set_string('source-cache', key + hex);
        return argbFromHex(hex ?? FALLBACK_SOURCE);
    }

    async _refresh() {
        const darkApps = this._iface.get_string('color-scheme') === 'prefer-dark';
        const ticket = this._ticket = (this._ticket ?? 0) + 1;
        let source;
        try {
            source = await this._source(darkApps);
        } catch (e) {
            if (!e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                console.error(e);
            return; // cancelled by disable or a newer change
        }
        // Disabled meanwhile, or a newer change (wallpaper slideshows) superseded this one.
        if (source === null || ticket !== this._ticket || !this._settings)
            return;
        const opts = {
            variant: this._settings.get_string('variant'),
            contrast: this._settings.get_double('contrast'),
        };

        // GNOME 46's Shell is always dark, so the Shell always gets the dark scheme.
        if (this._settings.get_boolean('theme-shell')) {
            this._shell.apply((scheme => ({...scheme, ...shapeTokens(this._settings.get_string('icon-shape'), scheme), ...sliderTokens(this._settings.get_string('slider-size'))}))(schemeFor(source, {...opts, dark: true})));
            this._sliders.enable();
            this._osd.enable();
            this._tray.enable();
        } else {
            this._shell.unload();
            this._sliders.disable();
            this._osd.disable();
            this._tray.disable();
        }

        if (this._settings.get_boolean('theme-gtk')) {
            const scheme = schemeFor(source, {...opts, dark: darkApps});
            const cssVars = SHELL_MAJOR >= 47; // libadwaita 1.6 / GTK 4.16
            const css3 = gtkCss(scheme, {gtk: 3, dark: darkApps, cssVars});
            const shapes = this._settings.get_boolean('gtk-shapes');
            const css4 = gtkCss(scheme, {gtk: 4, dark: darkApps, cssVars, shapes});
            if (css3 + css4 !== this._lastGtk) {
                this._gtk.apply(3, css3);
                this._gtk.apply(4, css4);
                this._lastGtk = css3 + css4;
                this._reloadApps();
            }
        } else if (this._lastGtk !== null) {
            this._removeGtk();
        }
    }

    _removeGtk() {
        this._gtk.remove(3);
        this._gtk.remove(4);
        this._lastGtk = null;
        this._reloadApps();
    }

    /**
     * Running GTK apps only re-read gtk.css when the theme changes, so blink
     * gtk-theme and put it straight back. The original name is restored even
     * if we're disabled mid-blink.
     */
    _reloadApps() {
        // Off by default: on some setups (Ubuntu) the Shell reloads its whole theme when
        // gtk-theme changes, which stalls the desktop for seconds.
        if (this._blink || !this._settings.get_boolean('reload-apps'))
            return;
        const theme = this._iface.get_string('gtk-theme');
        this._blink = {theme};
        this._iface.set_string('gtk-theme', theme === 'Adwaita' ? 'HighContrast' : 'Adwaita');
        this._blink.id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 120, () => {
            this._iface.set_string('gtk-theme', theme);
            this._blink = null;
            return GLib.SOURCE_REMOVE;
        });
    }

    disable() {
        // The `unlock-dialog` session mode is declared only so the lock screen clock and password
        // field share this stylesheet; everything below is undone here, including on lock.
        this._cancel?.cancel();
        this._cancel = null;
        if (this._refreshId)
            GLib.source_remove(this._refreshId);
        this._refreshId = 0;
        this._signals.forEach(([obj, id]) => obj.disconnect(id));
        this._signals = [];
        if (this._lastGtk !== null)
            this._removeGtk();
        if (this._blink) {
            GLib.source_remove(this._blink.id);
            this._iface.set_string('gtk-theme', this._blink.theme);
            this._blink = null;
        }
        this._shell.unload();
        this._sliders.disable();
        this._osd.disable();
        this._tray.disable();
        this._clock.destroy();
        this._motion.disable();
        this._settings = null;
        this._bg = null;
        this._iface = null;
        this._gtk = null;
        this._shell = null;
        this._clock = null;
        this._motion = null;
        this._sliders = null;
        this._osd = null;
        this._tray = null;
    }
}
