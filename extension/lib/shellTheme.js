// Renders stylesheet.tmpl.css with the M3 scheme and loads it on top of the
// current Shell theme (user-theme or default). Unloading leaves the theme untouched.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';

import {render} from './render.js';

export class ShellTheme {
    constructor(templatePath, cacheDir) {
        this._template = new TextDecoder().decode(GLib.file_get_contents(templatePath)[1]);
        this._cacheDir = cacheDir;
        this._file = null;
        GLib.mkdir_with_parents(cacheDir, 0o700);
    }

    get _theme() {
        return St.ThemeContext.get_for_stage(global.stage).get_theme();
    }

    apply(scheme) {
        const css = render(this._template, scheme);
        // St caches stylesheets per file, so every change gets a fresh name.
        const name = `shell-${GLib.compute_checksum_for_string(GLib.ChecksumType.SHA1, css, -1).slice(0, 12)}.css`;
        const file = Gio.File.new_for_path(GLib.build_filenamev([this._cacheDir, name]));
        if (this._file?.equal(file))
            return;
        GLib.file_set_contents(file.get_path(), css);
        this._theme.load_stylesheet(file);
        this.unload();
        this._file = file;
    }

    unload() {
        if (!this._file)
            return;
        this._theme.unload_stylesheet(this._file);
        try {
            this._file.delete(null);
        } catch {}
        this._file = null;
    }
}
