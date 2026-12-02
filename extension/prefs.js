import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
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

export default class M3ExpressivePrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const s = this.getSettings();
        window.set_default_size(620, 720);

        // ── Colors
        const look = new Adw.PreferencesPage({title: 'Look', icon_name: 'applications-graphics-symbolic'});
        const colors = new Adw.PreferencesGroup({
            title: 'Colors',
            description: 'Material You colors for the Shell and your apps.',
        });
        colors.add(choiceRow(s, 'color-source', 'Color source', [
            ['wallpaper', 'Wallpaper', 'Picked from your background, like Android'],
            ['custom', 'Custom color', 'Use the color below'],
        ]));

        const customRow = new Adw.ActionRow({title: 'Custom color'});
        const picker = new Gtk.ColorDialogButton({
            dialog: new Gtk.ColorDialog({with_alpha: false}),
            valign: Gtk.Align.CENTER,
        });
        const rgba = new Gdk.RGBA();
        rgba.parse(s.get_string('custom-color'));
        picker.rgba = rgba;
        picker.connect('notify::rgba', () => {
            const {red, green, blue} = picker.rgba;
            const hex = `#${[red, green, blue].map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`;
            s.set_string('custom-color', hex);
        });
        customRow.add_suffix(picker);
        customRow.activatable_widget = picker;
        const syncCustom = () => (customRow.sensitive = s.get_string('color-source') === 'custom');
        syncCustom();
        s.connect('changed::color-source', syncCustom);
        colors.add(customRow);
        colors.add(choiceRow(s, 'variant', 'Style', VARIANTS));

        // Android's three contrast levels.
        const LEVELS = [[0, 'Standard'], [0.5, 'Medium'], [1, 'High']];
        const contrast = new Adw.ComboRow({title: 'Contrast', model: Gtk.StringList.new(LEVELS.map(l => l[1]))});
        const syncContrast = () => {
            const v = s.get_double('contrast');
            contrast.selected = LEVELS.reduce((best, l, i) =>
                Math.abs(l[0] - v) < Math.abs(LEVELS[best][0] - v) ? i : best, 0);
        };
        syncContrast();
        contrast.connect('notify::selected', () => {
            if (s.get_double('contrast') !== LEVELS[contrast.selected][0])
                s.set_double('contrast', LEVELS[contrast.selected][0]);
        });
        const contrastId = s.connect('changed::contrast', syncContrast);
        contrast.connect('destroy', () => s.disconnect(contrastId));
        colors.add(contrast);
        look.add(colors);

        // ── Icons: GNOME's own icon theme setting, offered here so the look is set in one place.
        const icons = new Adw.PreferencesGroup({title: 'Icons'});
        const iface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        const themes = iconThemes();
        const current = iface.get_string('icon-theme');
        if (!themes.includes(current))
            themes.unshift(current);
        icons.add(choiceRow(iface, 'icon-theme', 'Icon theme',
            themes.map(t => [t, t, t === 'Adwaita' ? 'GNOME default' : ''])));
        look.add(icons);

        // ── Clock
        const clock = new Adw.PreferencesGroup({title: 'Clock'});
        clock.add(switchRow(s, 'heavy-clock', 'Expressive clock', 'Heavy, wide Google Sans Flex in the top bar'));
        clock.add(choiceRow(s, 'clock-position', 'Clock position', [
            ['left', 'Left', 'Activities moves to the center'],
            ['center', 'Center', 'GNOME’s default layout'],
        ]));
        clock.add(switchRow(s, 'quick-settings-clock', 'Big clock in Quick Settings'));
        look.add(clock);

        // ── What gets themed
        const parts = new Adw.PreferencesGroup({
            title: 'Apply to',
            description: 'Turning a part off restores GNOME’s own look for it.',
        });
        parts.add(switchRow(s, 'theme-shell', 'GNOME Shell', 'Top bar, Quick Settings, menus, notifications, overview'));
        parts.add(switchRow(s, 'theme-gtk', 'Apps (GTK3 and GTK4)',
            'Adds a marked block to your gtk.css; your own content is never touched'));
        const shapes = switchRow(s, 'gtk-shapes', 'App shapes',
            'Pill buttons, M3 switches and sliders in GTK4 apps (GTK3 apps get colors only)');
        s.bind('theme-gtk', shapes, 'sensitive', Gio.SettingsBindFlags.GET);
        parts.add(shapes);
        const reload = switchRow(s, 'reload-apps', 'Recolor open apps instantly',
            'Off: apps pick up new colors when reopened. On: they update live, but the desktop may stall for a moment');
        s.bind('theme-gtk', reload, 'sensitive', Gio.SettingsBindFlags.GET);
        parts.add(reload);
        look.add(parts);
        window.add(look);

        // ── Motion
        const motionPage = new Adw.PreferencesPage({title: 'Motion', icon_name: 'emblem-system-symbolic'});
        const motion = new Adw.PreferencesGroup({
            title: 'Animations',
            description: 'Spring physics from Material 3 Expressive. If “Reduce animation” is on in Accessibility, nothing bounces.',
        });
        motion.add(choiceRow(s, 'motion', 'Animation style', MOTION));
        motionPage.add(motion);
        window.add(motionPage);
    }
}
