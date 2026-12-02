// The expressive clock: heavy + wide variable font in the top bar, optional left
// placement (Activities moves to the center), and a big clock in Quick Settings.
import Clutter from 'gi://Clutter';
import GnomeDesktop from 'gi://GnomeDesktop';
import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export const CLOCK_FONT = 'Google Sans Flex';
// Google Sans Flex axes: weight 100-1000, width 25-151, roundness 0-100.
const BAR_AXES = 'wght=820,wdth=112,ROND=100';
const BIG_AXES = 'wght=760,wdth=118,ROND=100';

/** Re-apply family + variation axes after every St restyle (St resets the font from CSS). */
function expressiveFont(label, axes) {
    const apply = () => {
        const desc = label.get_theme_node().get_font().copy();
        desc.set_family(CLOCK_FONT);
        desc.set_variations(axes);
        label.clutter_text.set_font_description(desc);
    };
    const id = label.connect_after('style-changed', apply);
    if (label.get_stage())
        apply();
    return () => {
        label.disconnect(id);
        // Passing null is rejected; the next restyle restores the theme's font.
        try {
            label.clutter_text.set_font_description(label.get_theme_node().get_font());
        } catch {} // label already destroyed
    };
}

/** Move a panel item's container; returns an undo that only acts if nobody else moved it since. */
function move(container, toBox, index) {
    const from = container.get_parent();
    const fromIndex = from.get_children().indexOf(container);
    from.remove_child(container);
    toBox.insert_child_at_index(container, index);
    return () => {
        if (container.get_parent() !== toBox)
            return; // another extension took over; leave it be
        toBox.remove_child(container);
        from.insert_child_at_index(container, Math.min(fromIndex, from.get_n_children()));
    };
}

export class Clock {
    constructor(settings) {
        this._settings = settings;
        this._undo = [];
        this._ids = ['heavy-clock', 'clock-position', 'quick-settings-clock']
            .map(k => settings.connect(`changed::${k}`, () => this._rebuild()));
    }

    enable() {
        this._rebuild();
    }

    _rebuild() {
        this._teardown();
        const panel = Main.panel;
        const dateMenu = panel.statusArea.dateMenu;
        const activities = panel.statusArea.activities;
        if (!dateMenu)
            return;

        if (this._settings.get_boolean('heavy-clock')) {
            dateMenu.add_style_class_name('m3e-clock');
            this._undo.push(() => dateMenu.remove_style_class_name('m3e-clock'));
            this._undo.push(expressiveFont(dateMenu._clockDisplay, BAR_AXES));
        }

        // Only rearrange the default layout; if another extension already moved things, respect it.
        if (this._settings.get_string('clock-position') === 'left' &&
            dateMenu.container.get_parent() === panel._centerBox &&
            activities?.container.get_parent() === panel._leftBox) {
            const at = panel._leftBox.get_children().indexOf(activities.container);
            this._undo.push(move(activities.container, panel._centerBox, 0));
            this._undo.push(move(dateMenu.container, panel._leftBox, at));
        }

        if (this._settings.get_boolean('quick-settings-clock'))
            this._addQuickSettingsClock();
    }

    _addQuickSettingsClock() {
        const menu = Main.panel.statusArea.quickSettings?.menu;
        if (!menu?.box)
            return;
        const header = new St.BoxLayout({style_class: 'm3e-qs-header', x_expand: true});
        const time = new St.Label({style_class: 'm3e-qs-time', y_align: Clutter.ActorAlign.CENTER});
        const date = new St.Label({style_class: 'm3e-qs-date', x_expand: true, y_align: Clutter.ActorAlign.CENTER});
        date.clutter_text.line_alignment = Pango.Alignment.RIGHT;
        header.add_child(time);
        header.add_child(date);

        // Ticks with Shell's wall clock (also on 12/24h changes); the date lives on the right,
        // so the big clock shows the time only.
        const wall = new GnomeDesktop.WallClock();
        const iface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        const update = () => {
            const now = GLib.DateTime.new_now_local();
            time.text = now.format(iface.get_string('clock-format') === '12h' ? '%l:%M' : '%R').trim();
            date.text = `${now.format('%A')}\n${now.format('%e %B').trim()}`;
        };
        update();
        const dateId = wall.connect('notify::clock', update);

        menu.box.insert_child_at_index(header, 0);
        const undoFont = expressiveFont(time, BIG_AXES);
        this._undo.push(() => {
            undoFont();
            wall.disconnect(dateId);
            wall.run_dispose();
            header.destroy();
        });
    }

    _teardown() {
        while (this._undo.length)
            this._undo.pop()();
    }

    destroy() {
        this._ids.forEach(id => this._settings.disconnect(id));
        this._teardown();
    }
}
