// GTK3/GTK4 app colors without clobbering the user's gtk.css.
// We own exactly one marked block at the end of each gtk.css; everything else is theirs.
import GLib from 'gi://GLib';

export const BEGIN = '/* >>> m3-expressive: managed block, removed when the extension is disabled. Do not edit inside. >>> */';
export const END = '/* <<< m3-expressive <<< */';

const BLOCK_RE = new RegExp(`\\n?${escape(BEGIN)}[\\s\\S]*?${escape(END)}\\n?`, 'g');

function escape(s) {
    return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** Insert or replace our block. The user's content is never reordered or edited. */
export function applyBlock(text, body) {
    const block = `${BEGIN}\n${body.trim()}\n${END}\n`;
    const rest = removeBlock(text);
    // Exactly one '\n' separates their content from ours; removeBlock() strips just that.
    return rest ? `${rest}\n${block}` : block;
}

/** Remove our block and the one separator newline we added; nothing else changes. */
export function removeBlock(text) {
    return text.replace(BLOCK_RE, '');
}

const rgba = (hex, a) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return `rgba(${r}, ${g}, ${b}, ${a})`;
};

/**
 * libadwaita / adw-gtk3 named colors from an M3 scheme.
 * Mapping follows M3 surface roles: window = surface container, content = surface,
 * navigation = container low, cards/dialogs = container high, menus = container.
 */
export function adwColors(s, dark) {
    return {
        accent_color: s['primary'],
        accent_bg_color: s['primary'],
        accent_fg_color: s['on-primary'],
        destructive_color: s['error'],
        destructive_bg_color: s['error'],
        destructive_fg_color: s['on-error'],
        error_color: s['error'],
        error_bg_color: s['error'],
        error_fg_color: s['on-error'],
        window_bg_color: s['surface-container'],
        window_fg_color: s['on-surface'],
        view_bg_color: s['surface'],
        view_fg_color: s['on-surface'],
        headerbar_bg_color: s['surface-container'],
        headerbar_fg_color: s['on-surface'],
        headerbar_border_color: s['outline-variant'],
        headerbar_backdrop_color: s['surface-container'],
        headerbar_shade_color: rgba(s['shadow'], dark ? 0.36 : 0.12),
        sidebar_bg_color: s['surface-container-low'],
        sidebar_fg_color: s['on-surface'],
        sidebar_backdrop_color: s['surface-container-low'],
        sidebar_shade_color: rgba(s['shadow'], dark ? 0.25 : 0.07),
        card_bg_color: s['surface-container-high'],
        card_fg_color: s['on-surface'],
        card_shade_color: rgba(s['shadow'], dark ? 0.36 : 0.07),
        dialog_bg_color: s['surface-container-high'],
        dialog_fg_color: s['on-surface'],
        popover_bg_color: s['surface-container'],
        popover_fg_color: s['on-surface'],
        popover_shade_color: rgba(s['shadow'], dark ? 0.25 : 0.07),
        thumbnail_bg_color: s['surface-container-high'],
        thumbnail_fg_color: s['on-surface'],
        shade_color: rgba(s['shadow'], dark ? 0.25 : 0.07),
        scrollbar_outline_color: rgba(s['shadow'], dark ? 0.5 : 0.1),
    };
}

/** Pre-libadwaita names many GTK3 themes still read (Yaru, Breeze, adw-gtk3). */
function legacyGtk3(s) {
    return {
        theme_bg_color: s['surface-container'],
        theme_fg_color: s['on-surface'],
        theme_base_color: s['surface'],
        theme_text_color: s['on-surface'],
        theme_selected_bg_color: s['primary'],
        theme_selected_fg_color: s['on-primary'],
        theme_unfocused_bg_color: s['surface-container'],
        theme_unfocused_fg_color: s['on-surface'],
        theme_unfocused_base_color: s['surface'],
        theme_unfocused_text_color: s['on-surface'],
        theme_unfocused_selected_bg_color: s['primary'],
        theme_unfocused_selected_fg_color: s['on-primary'],
        insensitive_bg_color: s['surface-container-low'],
        insensitive_fg_color: rgba(s['on-surface'], 0.38),
        insensitive_base_color: s['surface-container-low'],
        borders: s['outline-variant'],
        unfocused_borders: s['outline-variant'],
    };
}

/**
 * @param {Object<string,string>} s M3 scheme (kebab-case roles)
 * @param {{gtk: 3|4, dark: boolean, cssVars: boolean}} o cssVars: libadwaita >= 1.6 (GNOME 47+)
 */
export function gtkCss(s, {gtk, dark, cssVars}) {
    const named = {...adwColors(s, dark), ...(gtk === 3 ? legacyGtk3(s) : {})};
    let css = Object.entries(named).map(([k, v]) => `@define-color ${k} ${v};`).join('\n');
    if (gtk === 4 && cssVars) {
        // libadwaita 1.6 reads CSS variables; the @define-color names above are its compat layer.
        const vars = Object.entries(adwColors(s, dark))
            .map(([k, v]) => `  --${k.replace(/_/g, '-')}: ${v};`).join('\n');
        css += `\n:root {\n${vars}\n}`;
    }
    return css;
}

/** File side: applies/removes the block in <configDir>/gtk-{3,4}.0/gtk.css. */
export class GtkTheme {
    constructor(configDir = GLib.get_user_config_dir()) {
        this._configDir = configDir;
    }

    _path(gtk) {
        return GLib.build_filenamev([this._configDir, `gtk-${gtk}.0`, 'gtk.css']);
    }

    _read(path) {
        try {
            return new TextDecoder().decode(GLib.file_get_contents(path)[1]);
        } catch {
            return null; // no gtk.css yet
        }
    }

    _write(path, text) {
        GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o755);
        // Atomic: a crash mid-write can't leave the user with half a gtk.css.
        GLib.file_set_contents(path, text);
    }

    /** @param {3|4} gtk  @param {string} css body for our block */
    apply(gtk, css) {
        const path = this._path(gtk);
        const current = this._read(path);
        const bak = `${path}.m3-expressive.bak`;
        // Back up the user's original once, before our first edit ever.
        if (current !== null && !current.includes(BEGIN) && !GLib.file_test(bak, GLib.FileTest.EXISTS))
            this._write(bak, current);
        const next = applyBlock(current ?? '', css);
        if (next !== current)
            this._write(path, next);
    }

    remove(gtk) {
        const path = this._path(gtk);
        const current = this._read(path);
        if (current === null || !current.includes(BEGIN))
            return;
        const rest = removeBlock(current);
        if (rest === '')
            GLib.unlink(path); // we created this file; leave nothing behind
        else
            this._write(path, rest);
    }
}
