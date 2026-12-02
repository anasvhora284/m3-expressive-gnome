// Tidies app indicators (the "system tray"): every tray button gets the m3e-tray class so
// the stylesheet can make them uniform round chips. GNOME's panel gives us no hook for
// this, so we tag buttons as they appear, wherever the user's tray extension puts them.
// Neighbouring tray buttons form one pill: the ends are round, the joints are tight.
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

// App indicators keep their box as a plain child (not St.Button.child); old-style tray icons carry 'tray-icon'.
const isTray = btn => !!btn?.has_style_class_name?.('tray-icon') ||
    !!btn?.get_children?.().some(c => c.has_style_class_name?.('appindicator-box'));

export class Tray {
    enable() {
        this._tagged = new Set();
        this._watched = new Map();
        this._ids = [];
        for (const name of ['_leftBox', '_centerBox', '_rightBox']) {
            const box = Main.panel[name];
            if (!box)
                continue;
            this._ids.push([box, box.connect('child-added', () => this._scan())],
                [box, box.connect('child-removed', () => this._scan())]);
        }
        this._scan();
    }

    _scan() {
        const BOXES = ['_leftBox', '_centerBox', '_rightBox'];
        for (const name of BOXES) {
            const bins = (Main.panel[name]?.get_children() ?? []).filter(b => {
                if (!this._watched.has(b)) // hidden items must not split a run: rescan when one toggles
                    this._watched.set(b, b.connect('notify::visible', () => this._scan()));
                return b.visible;
            });
            const buttons = bins.map(bin => bin.child ?? bin);
            // Runs of consecutive tray buttons share one pill.
            let run = [];
            const close = () => {
                run.forEach((btn, i) => {
                    for (const c of ['m3e-tray-first', 'm3e-tray-last'])
                        btn.remove_style_class_name(c);
                    if (i === 0)
                        btn.add_style_class_name('m3e-tray-first');
                    if (i === run.length - 1)
                        btn.add_style_class_name('m3e-tray-last');
                });
                run = [];
            };
            for (const btn of buttons) {
                if (isTray(btn)) {
                    btn.add_style_class_name('m3e-tray');
                    this._tagged.add(btn);
                    run.push(btn);
                } else {
                    close();
                }
            }
            close();
        }
    }

    disable() {
        for (const [box, id] of this._ids ?? [])
            box.disconnect(id);
        for (const btn of this._tagged ?? []) {
            try {
                for (const c of ['m3e-tray', 'm3e-tray-first', 'm3e-tray-last'])
                    btn.remove_style_class_name(c);
            } catch {} // already destroyed
        }
        for (const [b, id] of this._watched ?? []) {
            try { b.disconnect(id); } catch {} // already destroyed
        }
        this._watched?.clear();
        this._ids = [];
        this._tagged?.clear();
    }
}
