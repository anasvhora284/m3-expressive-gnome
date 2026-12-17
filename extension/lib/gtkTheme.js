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
 * M3 Expressive shapes for GTK4/libadwaita. User CSS outranks the theme regardless of
 * specificity, so every general rule that would break a layout is reset right after it
 * (linked groups keep tight inner corners, like M3E split buttons).
 */
export function adwShapes(s) {
    return `
button.text-button, button.image-text-button, button.suggested-action, button.destructive-action,
button.pill, menubutton > button.text-button, dropdown > button { border-radius: 999px; }
button.image-button, button.circular { border-radius: 999px; }
.linked:not(.vertical) > button, .linked:not(.vertical) > menubutton > button,
.linked:not(.vertical) > dropdown > button, .linked:not(.vertical) > entry,
.linked:not(.vertical) > spinbutton { border-radius: 6px; }
.linked:not(.vertical) > button:first-child, .linked:not(.vertical) > :first-child > button,
.linked:not(.vertical) > entry:first-child { border-top-left-radius: 999px; border-bottom-left-radius: 999px; }
.linked:not(.vertical) > button:last-child, .linked:not(.vertical) > :last-child > button,
.linked:not(.vertical) > entry:last-child { border-top-right-radius: 999px; border-bottom-right-radius: 999px; }
.linked.vertical > * { border-radius: 6px; }
.linked.vertical > :first-child { border-top-left-radius: 16px; border-top-right-radius: 16px; }
.linked.vertical > :last-child { border-bottom-left-radius: 16px; border-bottom-right-radius: 16px; }

entry, spinbutton, searchbar entry { border-radius: 12px; }
popover > contents { border-radius: 20px; }
popover.menu > contents { border-radius: 16px; }
popover.menu modelbutton { border-radius: 12px; }
.card { border-radius: 20px; }
.boxed-list, list.boxed-list { border-radius: 20px; }
.boxed-list > row:first-child { border-top-left-radius: 20px; border-top-right-radius: 20px; }
.boxed-list > row:last-child { border-bottom-left-radius: 20px; border-bottom-right-radius: 20px; }

/* Switch: tall outlined track; the handle is the same box in both states (no layout
   shift) and grows from 16 to 24px by giving up its transparent border. */
switch {
  border-radius: 999px;
  padding: 2px;
  border: 2px solid ${s['outline']};
  background-color: ${s['surface-container-highest']};
}
switch:checked { border-color: ${s['primary']}; background-color: ${s['primary']}; }
switch > slider {
  min-width: 24px; min-height: 24px;
  border: 4px solid transparent;
  background-clip: padding-box;
  background-color: ${s['outline']};
  box-shadow: none;
  transition: all 200ms cubic-bezier(0.2, 0, 0, 1);
}
switch:checked > slider { border-width: 0; background-color: ${s['on-primary']}; }
switch:disabled { opacity: 0.38; }

/* Slider: thick track, tall bar handle. */
scale.horizontal > trough { min-height: 16px; border-radius: 999px; }
scale.vertical > trough { min-width: 16px; border-radius: 999px; }
scale > trough > highlight { border-radius: 999px; }
scale > trough > slider {
  border-radius: 2px;
  background-color: ${s['primary']};
  box-shadow: none;
  border: none;
}
scale.horizontal > trough > slider { min-width: 4px; min-height: 44px; margin: -14px -2px; }
scale.vertical > trough > slider { min-width: 44px; min-height: 4px; margin: -2px -14px; }

/* Navigation: pill rows, selected one in the secondary container (M3 navigation drawer). */
.navigation-sidebar > row, listview.navigation-sidebar > row, .sidebar-pane row {
  border-radius: 999px;
  margin: 2px 8px;
  padding-left: 6px;
}
.navigation-sidebar > row:selected, listview.navigation-sidebar > row:selected, .sidebar-pane row:selected {
  background-color: ${s['secondary-container']};
  color: ${s['on-secondary-container']};
  font-weight: 700;
}
list.rich-list > row:selected, list > row.activatable:selected { border-radius: 16px; }

/* Checkboxes and radios. */
check { border-radius: 8px; min-width: 20px; min-height: 20px; }
radio { border-radius: 999px; min-width: 20px; min-height: 20px; }
check:checked, radio:checked, check:indeterminate { background-color: ${s['primary']}; color: ${s['on-primary']}; border-color: ${s['primary']}; }

/* Tabs and view switchers: pills. */
tabbar tab, tabbox tab { border-radius: 999px; margin: 4px 2px; }
tabbar tab:selected, tabbox tab:selected { background-color: ${s['secondary-container']}; color: ${s['on-secondary-container']}; }
.view-switcher > button, viewswitcher button.toggle { border-radius: 999px; }
.view-switcher > button:checked, viewswitcher button.toggle:checked { background-color: ${s['secondary-container']}; color: ${s['on-secondary-container']}; }
.toolbar .toggle:checked, button.toggle:checked { background-color: ${s['secondary-container']}; color: ${s['on-secondary-container']}; }

/* Lists as M3 segmented cards: separate rows with a thin gap, big outer corners and small
   inner ones (Settings, preference pages, Files lists). */
list.boxed-list, .boxed-list { background: none; box-shadow: none; border: none; outline: none; }
.boxed-list > row, list.boxed-list > row {
  background-color: ${s['surface-container-high']};
  border: none;
  border-radius: 6px;
  margin: 0 0 2px 0;
}
.boxed-list > row:first-child { border-top-left-radius: 22px; border-top-right-radius: 22px; }
.boxed-list > row:last-child { border-bottom-left-radius: 22px; border-bottom-right-radius: 22px; margin-bottom: 0; }
.boxed-list > row:only-child { border-radius: 22px; }
.boxed-list > row.activatable:hover { background-color: ${rgba(s['on-surface'], 0.08)}; }
.boxed-list > row.activatable:active { background-color: ${rgba(s['on-surface'], 0.12)}; }
.boxed-list > row.expander { border-radius: 6px; }
.boxed-list > row + row { border-top: none; }
row.activatable:focus-visible, button:focus-visible, entry:focus-within { outline: 2px solid ${s['primary']}; outline-offset: 1px; }
headerbar entry, headerbar searchentry, headerbar .search { border-radius: 999px; }
preferencesgroup > box > label.title, .heading { font-weight: 700; }

/* Dialogs and banners. */
window.dialog.message, window.messagedialog, window.dialog { border-radius: 28px; }
/* Alert responses: inset pills instead of edge-to-edge cells split by separator lines. */
window.messagedialog .response-area > separator, dialog.alert .response-area > separator { background: none; }
window.messagedialog .response-area > button, dialog.alert .response-area > button {
  border-radius: 999px; margin: 0 4px 18px; background-color: ${s['surface-container-highest']};
}
window.messagedialog .response-area > button:hover, dialog.alert .response-area > button:hover { background-color: ${s['surface-bright']}; }
window.messagedialog .response-area:not(.compact) > button:first-child, dialog.alert .response-area:not(.compact) > button:first-child { margin-left: 18px; }
window.messagedialog .response-area:not(.compact) > button:last-child, dialog.alert .response-area:not(.compact) > button:last-child { margin-right: 18px; }
window.messagedialog .response-area.compact > button, dialog.alert .response-area.compact > button { margin: 0 18px 8px; }
window.messagedialog .response-area.compact > button:first-child, dialog.alert .response-area.compact > button:first-child { margin-bottom: 18px; }
banner > revealer > widget { border-radius: 16px; }
toast { border-radius: 999px; }
.osd, .app-notification { border-radius: 20px; }
scrollbar > range > trough > slider { border-radius: 999px; }
searchbar > revealer > box { border-radius: 0 0 24px 24px; }
progressbar > trough, progressbar > trough > progress { border-radius: 999px; }
progressbar.horizontal > trough, progressbar.horizontal > trough > progress { min-height: 8px; }
`;
}

/**
 * @param {Object<string,string>} s M3 scheme (kebab-case roles)
 * @param {{gtk: 3|4, dark: boolean, cssVars: boolean, shapes?: boolean}} o
 *   cssVars: libadwaita >= 1.6 (GNOME 47+); shapes: M3 shapes (GTK4 only)
 */
export function gtkCss(s, {gtk, dark, cssVars, shapes = false}) {
    const named = {...adwColors(s, dark), ...(gtk === 3 ? legacyGtk3(s) : {})};
    let css = Object.entries(named).map(([k, v]) => `@define-color ${k} ${v};`).join('\n');
    if (gtk === 4 && cssVars) {
        // libadwaita 1.6 reads CSS variables; the @define-color names above are its compat layer.
        const vars = Object.entries(adwColors(s, dark))
            .map(([k, v]) => `  --${k.replace(/_/g, '-')}: ${v};`).join('\n');
        css += `\n:root {\n${vars}\n}`;
    }
    if (gtk === 4 && shapes)
        css += adwShapes(s);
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
