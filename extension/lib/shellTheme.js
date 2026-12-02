// Renders stylesheet.tmpl.css (and the SVG assets it points to with asset://NAME)
// with the M3 scheme and loads it on top of the current Shell theme (user-theme or
// default). Unloading leaves the theme untouched.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {render} from './render.js';

export const ASSETS = ['toggle-on', 'toggle-off', 'tile', 'tile-hover'];
const read = path => new TextDecoder().decode(GLib.file_get_contents(path)[1]);

export class ShellTheme {
    constructor(extensionDir, cacheDir) {
        this._template = read(`${extensionDir}/stylesheet.tmpl.css`);
        this._assets = Object.fromEntries(ASSETS.map(a => [a, read(`${extensionDir}/assets/${a}.svg`)]));
        this._cacheDir = cacheDir;
        this._file = null;
        GLib.mkdir_with_parents(cacheDir, 0o700);
        // Leftovers from a Shell that crashed or was killed before disable().
        const dir = Gio.File.new_for_path(cacheDir);
        for (const info of dir.enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null))
            if (info.get_name().startsWith('shell-'))
                dir.get_child(info.get_name()).delete(null);
    }

    get _theme() {
        return St.ThemeContext.get_for_stage(global.stage).get_theme();
    }

    apply(scheme) {
        const svgs = Object.entries(this._assets).map(([a, svg]) => [a, render(svg, scheme)]);
        let css = render(this._template, scheme);
        // St caches stylesheets and images per file, so every change gets fresh names.
        const hash = GLib.compute_checksum_for_string(GLib.ChecksumType.SHA1,
            css + svgs.map(([, svg]) => svg).join(''), -1).slice(0, 12);
        const path = suffix => GLib.build_filenamev([this._cacheDir, `shell-${hash}${suffix}`]);
        const file = Gio.File.new_for_path(path('.css'));
        if (this._file?.equal(file))
            return;
        for (const [a, svg] of svgs) {
            GLib.file_set_contents(path(`-${a}.svg`), svg);
            css = css.replaceAll(`asset://${a}`, `file://${path(`-${a}.svg`)}`);
        }
        GLib.file_set_contents(file.get_path(), css);
        this._theme.load_stylesheet(file);
        this.unload();
        this._file = file;
    }

    unload() {
        if (!this._file)
            return;
        this._theme.unload_stylesheet(this._file);
        const base = this._file.get_path().replace(/\.css$/, '');
        for (const p of [`${base}.css`, ...ASSETS.map(a => `${base}-${a}.svg`)])
            GLib.unlink(p);
        this._file = null;
    }
}
