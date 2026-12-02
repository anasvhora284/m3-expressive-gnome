// Tidies app indicators (the "system tray"): every tray button gets the m3e-tray class so
// the stylesheet can make them uniform round chips. GNOME's panel gives us no hook for
// this, so we tag buttons as they appear, wherever the user's tray extension puts them.
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const isTray = btn => !!btn?.child?.has_style_class_name?.('appindicator-box') ||
    !!btn?.has_style_class_name?.('tray-icon');

export class Tray {
    enable() {
        this._tagged = new Set();
        this._ids = [];
        for (const name of ['_leftBox', '_centerBox', '_rightBox']) {
            const box = Main.panel[name];
            if (!box)
                continue;
            this._ids.push([box, box.connect('actor-added', () => this._scan())]);
        }
        this._scan();
    }

    _scan() {
        for (const name of ['_leftBox', '_centerBox', '_rightBox']) {
            for (const bin of Main.panel[name]?.get_children() ?? []) {
                const btn = bin.child ?? bin;
                if (!this._tagged.has(btn) && isTray(btn)) {
                    btn.add_style_class_name('m3e-tray');
                    this._tagged.add(btn);
                }
            }
        }
    }

    disable() {
        for (const [box, id] of this._ids ?? [])
            box.disconnect(id);
        for (const btn of this._tagged ?? []) {
            try {
                btn.remove_style_class_name('m3e-tray');
            } catch {} // already destroyed
        }
        this._ids = [];
        this._tagged?.clear();
    }
}
