import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {schemeFor, argbFromHex, FALLBACK_SOURCE} from './lib/color.js';
import {ICON_SHAPES, wavePath} from './lib/shapes.js';
import {SCHEMES, position} from './lib/spring.js';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const VARIANTS = [
    ['tonal_spot', 'Tonal spot', 'Android default: calm, colorful accents'],
    ['expressive', 'Expressive', 'Playful hue shifts'],
    ['vibrant', 'Vibrant', 'Saturated, punchy'],
    ['neutral', 'Neutral', 'Mostly grey with a hint of color'],
    ['content', 'Content', 'Stays close to the wallpaper'],
    ['fidelity', 'Fidelity', 'Matches the wallpaper color exactly'],
    ['monochrome', 'Monochrome', 'Black, white and grey'],
];
const MOTION = [
    ['expressive', 'Expressive', 'Bouncy springs, like Android 16'],
    ['standard', 'Standard', 'Calm springs, no visible bounce'],
    ['off', 'Off', 'Keep GNOME’s own animations'],
];

/** Combo row bound to a string/enum key. */
function choiceRow(settings, key, title, items) {
    const row = new Adw.ComboRow({
        title,
        model: Gtk.StringList.new(items.map(i => i[1])),
    });
    const sync = () => {
        row.selected = Math.max(0, items.findIndex(i => i[0] === settings.get_string(key)));
        row.subtitle = items[row.selected][2] ?? '';
    };
    sync();
    row.connect('notify::selected', () => {
        if (items[row.selected][0] !== settings.get_string(key))
            settings.set_string(key, items[row.selected][0]);
        row.subtitle = items[row.selected][2] ?? '';
    });
    const id = settings.connect(`changed::${key}`, sync);
    row.connect('destroy', () => settings.disconnect(id));
    return row;
}

function switchRow(settings, key, title, subtitle = '') {
    const row = new Adw.SwitchRow({title, subtitle});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

/** Installed icon themes (folders with an index.theme that has icon directories), sorted. */
function iconThemes() {
    const dirs = [GLib.build_filenamev([GLib.get_home_dir(), '.icons']),
        ...[GLib.get_user_data_dir(), ...GLib.get_system_data_dirs()].map(d => GLib.build_filenamev([d, 'icons']))];
    const found = new Set();
    for (const dir of dirs) {
        let children;
        try {
            children = Gio.File.new_for_path(dir).enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null);
        } catch {
            continue;
        }
        for (const info of children) {
            const name = info.get_name();
            const index = new GLib.KeyFile();
            try {
                index.load_from_file(GLib.build_filenamev([dir, name, 'index.theme']), GLib.KeyFileFlags.NONE);
                if (index.get_string('Icon Theme', 'Directories') && name !== 'default' && name !== 'hicolor')
                    found.add(name);
            } catch {}
        }
    }
    return [...found].sort((a, b) => a.localeCompare(b));
}


const CSS = `
.m3e-swatch { min-width: 22px; min-height: 22px; border-radius: 999px; }
.m3e-shape { min-width: 44px; min-height: 44px; background: @accent_bg_color; }
.m3e-shape-tile { padding: 10px; border-radius: 20px; }
.m3e-hero { padding: 18px 6px 6px 6px; }
.m3e-hero .title { font-size: 26pt; font-weight: 800; }
.m3e-stage { background: alpha(@accent_bg_color, 0.12); border-radius: 28px; }
`;

/** Five role dots (primary, secondary, tertiary, container, surface) for one style. */
function swatches(scheme) {
    const box = new Gtk.Box({spacing: 4, valign: Gtk.Align.CENTER});
    const provider = new Gtk.CssProvider();
    const roles = ['primary', 'secondary', 'tertiary', 'primary-container', 'surface-container-highest'];
    provider.load_from_string(roles.map((r, i) => `.sw${i} { background: ${scheme[r]}; }`).join('\n'));
    roles.forEach((_r, i) => {
        const dot = new Gtk.Box({css_classes: ['m3e-swatch', `sw${i}`]});
        dot.get_style_context().add_provider(provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
        box.append(dot);
    });
    return box;
}

/** Source color the swatches preview: custom, the cached wallpaper color, or the fallback. */
function sourceHex(s) {
    if (s.get_string('color-source') === 'custom')
        return s.get_string('custom-color');
    const m = /\|(#[0-9a-f]{6})$/i.exec(s.get_string('source-cache'));
    return m ? m[1] : FALLBACK_SOURCE;
}

/** A square that springs from circle to rounded square and back: the motion settings, visible. */
function motionStage(settings) {
    const area = new Gtk.DrawingArea({content_width: 320, content_height: 120, hexpand: true, css_classes: ['m3e-stage']});
    let t0 = 0, forward = true, tick = 0;
    const spring = () => {
        const mode = settings.get_string('motion');
        return (SCHEMES[mode] ?? SCHEMES.expressive).fastSpatial;
    };
    area.set_draw_func((_a, cr, w, h) => {
        const p = t0 ? position(spring(), (GLib.get_monotonic_time() - t0) / 1e6) : 1;
        const k = forward ? p : 1 - p;
        const size = 40 + 30 * k, r = size / 2 * (1 - 0.65 * k);
        const x = 30 + (w - 60 - size) * k, y = (h - size) / 2;
        const c = area.get_color();
        cr.setSourceRGBA(c.red, c.green, c.blue, 1);
        cr.newSubPath();
        cr.arc(x + size - r, y + r, r, -Math.PI / 2, 0);
        cr.arc(x + size - r, y + size - r, r, 0, Math.PI / 2);
        cr.arc(x + r, y + size - r, r, Math.PI / 2, Math.PI);
        cr.arc(x + r, y + r, r, Math.PI, 1.5 * Math.PI);
        cr.closePath();
        cr.fill();
    });
    const play = () => {
        forward = !forward;
        t0 = GLib.get_monotonic_time();
        if (tick)
            area.remove_tick_callback(tick);
        tick = area.add_tick_callback(() => {
            area.queue_draw();
            if ((GLib.get_monotonic_time() - t0) / 1e6 > 1.2) {
                tick = 0;
                return GLib.SOURCE_REMOVE;
            }
            return GLib.SOURCE_CONTINUE;
        });
    };
    const click = new Gtk.GestureClick();
    click.connect('pressed', play);
    area.add_controller(click);
    return {area, play};
}

export default class M3ExpressivePrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const s = this.getSettings();
        window.set_default_size(680, 820);
        const css = new Gtk.CssProvider();
        css.load_from_string(CSS);
        Gtk.StyleContext.add_provider_for_display(window.get_display?.() ?? Gdk.Display.get_default(), css,
            Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);

        const hero = (title, text) => {
            const g = new Adw.PreferencesGroup();
            const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 4, css_classes: ['m3e-hero']});
            box.append(new Gtk.Label({label: title, xalign: 0, css_classes: ['title']}));
            box.append(new Gtk.Label({label: text, xalign: 0, wrap: true, css_classes: ['dim-label']}));
            g.add(box);
            return g;
        };

        // ───────── Colors
        const colors = new Adw.PreferencesPage({name: 'colors', title: 'Colors', icon_name: 'applications-graphics-symbolic'});
        colors.add(hero('Colors', 'Material You, generated from your wallpaper. Everything re-colors when it changes.'));
        const source = new Adw.PreferencesGroup({title: 'Source'});
        source.add(choiceRow(s, 'color-source', 'Color source', [
            ['wallpaper', 'Wallpaper', 'Picked from your background, like Android'],
            ['custom', 'Custom color', 'Use the color below'],
        ]));
        const customRow = new Adw.ActionRow({title: 'Custom color'});
        const picker = new Gtk.ColorDialogButton({dialog: new Gtk.ColorDialog({with_alpha: false}), valign: Gtk.Align.CENTER});
        const rgba = new Gdk.RGBA();
        rgba.parse(s.get_string('custom-color'));
        picker.rgba = rgba;
        picker.connect('notify::rgba', () => {
            const {red, green, blue} = picker.rgba;
            s.set_string('custom-color', `#${[red, green, blue].map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`);
        });
        customRow.add_suffix(picker);
        customRow.activatable_widget = picker;
        const syncCustom = () => (customRow.sensitive = s.get_string('color-source') === 'custom');
        syncCustom();
        s.connect('changed::color-source', syncCustom);
        source.add(customRow);
        colors.add(source);

        // One row per style, each previewing the palette it would make from the current source.
        const styles = new Adw.PreferencesGroup({title: 'Style', description: 'Tap a style to use it.'});
        const src = argbFromHex(sourceHex(s));
        let first = null;
        const radios = [];
        for (const [id, title, sub] of VARIANTS) {
            const row = new Adw.ActionRow({title, subtitle: sub, activatable: true});
            row.add_prefix(swatches(schemeFor(src, {variant: id, dark: true})));
            const check = new Gtk.CheckButton({valign: Gtk.Align.CENTER});
            if (first)
                check.group = first;
            else
                first = check;
            check.active = s.get_string('variant') === id;
            check.connect('toggled', () => check.active && s.set_string('variant', id));
            row.add_suffix(check);
            row.activatable_widget = check;
            radios.push([id, check]);
            styles.add(row);
        }
        const syncVariant = () => radios.forEach(([id, c]) => (c.active = s.get_string('variant') === id));
        s.connect('changed::variant', syncVariant);
        colors.add(styles);

        const LEVELS = [[0, 'Standard'], [0.5, 'Medium'], [1, 'High']];
        const contrastGroup = new Adw.PreferencesGroup({title: 'Contrast'});
        const contrast = new Adw.ComboRow({title: 'Contrast level', model: Gtk.StringList.new(LEVELS.map(l => l[1]))});
        const syncContrast = () => {
            const v = s.get_double('contrast');
            contrast.selected = LEVELS.reduce((b, l, i) => (Math.abs(l[0] - v) < Math.abs(LEVELS[b][0] - v) ? i : b), 0);
        };
        syncContrast();
        contrast.connect('notify::selected', () => {
            if (s.get_double('contrast') !== LEVELS[contrast.selected][0])
                s.set_double('contrast', LEVELS[contrast.selected][0]);
        });
        s.connect('changed::contrast', syncContrast);
        contrastGroup.add(contrast);
        colors.add(contrastGroup);
        window.add(colors);

        // ───────── Shapes
        const shapes = new Adw.PreferencesPage({name: 'shapes', title: 'Shapes', icon_name: 'view-grid-symbolic'});
        shapes.add(hero('Shapes', 'The corners of your apps and folders, and the clock.'));
        const iconGroup = new Adw.PreferencesGroup({title: 'App icons and folders', description: 'Shown in the app grid and the overview.'});
        const tiles = new Gtk.FlowBox({max_children_per_line: 4, min_children_per_line: 4, selection_mode: Gtk.SelectionMode.NONE, row_spacing: 8, column_spacing: 8, halign: Gtk.Align.CENTER, margin_top: 6, margin_bottom: 6});
        const shapeCss = new Gtk.CssProvider();
        shapeCss.load_from_string(Object.entries(ICON_SHAPES)
            .filter(([, v]) => !v.wave).map(([id, v]) => `.m3e-shape-${id} { border-radius: ${Math.round(Math.min(v.icon, 22) * (id === 'squircle' ? 0.65 : id === 'rounded' ? 0.6 : 1))}px; }`).join('\n'));
        let shapeFirst = null;
        const shapeButtons = [];
        for (const [id, v] of Object.entries(ICON_SHAPES)) {
            let preview;
            if (v.wave) {
                // Cut shapes can't be corner radii: draw the outline.
                preview = new Gtk.DrawingArea({content_width: 44, content_height: 44, halign: Gtk.Align.CENTER});
                const pts = wavePath(v.wave, 44).slice(1, -1).split('L').map(p => p.split(' ').map(Number));
                preview.set_draw_func((area, cr) => {
                    const c = area.get_color();
                    pts.forEach(([x, y], i) => (i ? cr.lineTo(x, y) : cr.moveTo(x, y)));
                    cr.closePath();
                    cr.setSourceRGBA(c.red, c.green, c.blue, 0.85);
                    cr.fill();
                });
            } else {
                preview = new Gtk.Box({css_classes: ['m3e-shape', `m3e-shape-${id}`], halign: Gtk.Align.CENTER, hexpand: false});
                preview.get_style_context().add_provider(shapeCss, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
            }
            const col = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 6, css_classes: ['m3e-shape-tile'], width_request: 96});
            col.append(preview);
            col.append(new Gtk.Label({label: v.label, css_classes: ['caption']}));
            const b = new Gtk.ToggleButton({child: col, css_classes: ['flat']});
            if (shapeFirst)
                b.group = shapeFirst;
            else
                shapeFirst = b;
            b.active = s.get_string('icon-shape') === id;
            b.connect('toggled', () => b.active && s.set_string('icon-shape', id));
            shapeButtons.push([id, b]);
            tiles.append(b);
        }
        s.connect('changed::icon-shape', () => shapeButtons.forEach(([id, b]) => (b.active = s.get_string('icon-shape') === id)));
        iconGroup.add(tiles);
        shapes.add(iconGroup);

        const sliders = new Adw.PreferencesGroup({title: 'Sliders'});
        sliders.add(choiceRow(s, 'slider-size', 'Slider thickness', [
            ['thin', 'Thin', 'Quick Settings volume and brightness'],
            ['medium', 'Medium', ''],
            ['thick', 'Thick', 'Big and bold'],
        ]));
        shapes.add(sliders);

        const clock = new Adw.PreferencesGroup({title: 'Clock'});
        clock.add(switchRow(s, 'heavy-clock', 'Expressive clock', 'Heavy, wide Google Sans Flex in the top bar'));
        clock.add(choiceRow(s, 'clock-position', 'Clock position', [
            ['left', 'Left', 'Activities moves to the center'],
            ['center', 'Center', 'GNOME’s default layout'],
        ]));
        clock.add(switchRow(s, 'quick-settings-clock', 'Big clock in Quick Settings'));
        shapes.add(clock);
        window.add(shapes);

        // ───────── Motion
        const motionPage = new Adw.PreferencesPage({name: 'motion', title: 'Motion', icon_name: 'media-playback-start-symbolic'});
        motionPage.add(hero('Motion', 'Spring physics from Material 3 Expressive. “Reduce animation” in Accessibility turns it all off.'));
        const demo = new Adw.PreferencesGroup({title: 'Preview', description: 'Tap to play.'});
        const stage = motionStage(s);
        demo.add(stage.area);
        const replay = () => stage.play();
        s.connect('changed::motion', replay);
        motionPage.add(demo);
        const motion = new Adw.PreferencesGroup({title: 'Animations'});
        motion.add(choiceRow(s, 'motion', 'Animation style', MOTION));
        motionPage.add(motion);
        window.add(motionPage);

        // ───────── Apps & icons
        const apps = new Adw.PreferencesPage({name: 'apps', title: 'Apps', icon_name: 'application-x-executable-symbolic'});
        apps.add(hero('Apps and icons', 'What gets themed, and which icon pack your apps use.'));
        const parts = new Adw.PreferencesGroup({
            title: 'Apply to',
            description: 'Turning a part off restores GNOME’s own look for it.',
        });
        parts.add(switchRow(s, 'theme-shell', 'GNOME Shell', 'Top bar, Quick Settings, menus, notifications, overview'));
        parts.add(switchRow(s, 'theme-gtk', 'Apps (GTK3 and GTK4)',
            'Off by default. On: writes a marked block to ~/.config/gtk-3.0 and gtk-4.0 gtk.css. Your own lines are never touched, and the block is removed when you turn this off'));
        const gtkShapes = switchRow(s, 'gtk-shapes', 'App shapes',
            'Pill buttons, M3 switches and sliders in GTK4 apps (GTK3 apps get colors only)');
        s.bind('theme-gtk', gtkShapes, 'sensitive', Gio.SettingsBindFlags.GET);
        parts.add(gtkShapes);
        const reload = switchRow(s, 'reload-apps', 'Recolor open apps instantly',
            'Off: apps pick up new colors when reopened. On: live, but the desktop may stall for a moment');
        s.bind('theme-gtk', reload, 'sensitive', Gio.SettingsBindFlags.GET);
        parts.add(reload);
        apps.add(parts);

        const icons = new Adw.PreferencesGroup({title: 'Icon pack', description: 'Any installed icon theme. Material Symbols-style packs work well.'});
        const iface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        const themes = iconThemes();
        const current = iface.get_string('icon-theme');
        if (!themes.includes(current))
            themes.unshift(current);
        icons.add(choiceRow(iface, 'icon-theme', 'Icon theme', themes.map(t => [t, t, t === 'Adwaita' ? 'GNOME default' : ''])));
        apps.add(icons);
        window.add(apps);

        // ───────── About
        const about = new Adw.PreferencesPage({name: 'about', title: 'About', icon_name: 'help-about-symbolic'});
        about.add(hero('M3 Expressive', `Version ${this.metadata['version-name'] ?? ''}. Material 3 Expressive for GNOME.`));
        const links = new Adw.PreferencesGroup();
        const repo = new Adw.ActionRow({title: 'Source code and issues', subtitle: this.metadata.url, activatable: true});
        repo.connect('activated', () => Gtk.show_uri(window, this.metadata.url, Gdk.CURRENT_TIME));
        links.add(repo);
        const lic = new Adw.ActionRow({title: 'License', subtitle: 'GPL-3.0-or-later. Color library by Google (Apache-2.0); Google Sans Flex (OFL).'});
        links.add(lic);
        about.add(links);
        window.add(about);
    }
}
