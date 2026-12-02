// Wavy progress for the volume/brightness pop-up (M3 Expressive "wavy progress indicator").
// The active part is a travelling sine wave; the rest is a flat track with a stop dot.
// It only animates while the pop-up is on screen.
import Cairo from 'cairo';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {OsdWindowManager} from 'resource:///org/gnome/shell/ui/osdWindow.js';

const AMPLITUDE = 3, WAVELENGTH = 22, SPEED = 2.2, STROKE = 6, GAP = 6;

function paint(area, phase) {
    const node = area.get_theme_node();
    const [w, h] = area.get_surface_size();
    const active = node.get_color('-barlevel-active-background-color');
    const track = node.get_color('-barlevel-background-color');
    const v = Math.max(0, Math.min(1, area.value / (area.maximum_value || 1)));
    const cr = area.get_context();
    cr.setOperator(Cairo.Operator.CLEAR);
    cr.paint();
    cr.setOperator(Cairo.Operator.OVER);
    cr.setLineCap(Cairo.LineCap.ROUND);
    cr.setLineWidth(STROKE);

    const pad = STROKE / 2 + AMPLITUDE;          // keep the round caps inside the canvas
    const x0 = STROKE / 2, x1 = w - STROKE / 2;
    const split = x0 + (x1 - x0) * v;
    const y = h / 2;
    if (split - x0 > 1) {
        cr.setSourceColor(active);
        // Fade the wave in from a flat line so tiny values don't look jagged.
        const amp = Math.min(AMPLITUDE, (split - x0) / 8);
        cr.moveTo(x0, y + amp * Math.sin(-phase));
        for (let x = x0 + 1; x <= split - GAP / 2 + 0.01; x += 1)
            cr.lineTo(x, y + amp * Math.sin(((x - x0) / WAVELENGTH) * 2 * Math.PI - phase));
        cr.stroke();
    }
    if (x1 - split > GAP + STROKE) {
        cr.setSourceColor(track);
        cr.moveTo(split + GAP / 2 + STROKE / 2, y);
        cr.lineTo(x1, y);
        cr.stroke();
        cr.setSourceColor(active);
        cr.arc(x1, y, 1.5, 0, 2 * Math.PI);
        cr.fill();
    }
    void pad;
    cr.$dispose();
}

export class WavyOsd {
    enable() {
        const self = this;
        this._hooked = new Map(); // level actor -> [handler id, timer id]
        this._orig = OsdWindowManager.prototype.show;
        this._wrapper = function (...args) {
            self._scan();
            return self._orig.apply(this, args);
        };
        OsdWindowManager.prototype.show = this._wrapper;
        this._scan();
    }

    _scan() {
        for (const win of Main.osdWindowManager?._osdWindows ?? []) {
            const level = win._level;
            if (!level || this._hooked.has(level))
                continue;
            const start = GLib.get_monotonic_time();
            const rec = {id: level.connect_after('repaint', a =>
                paint(a, ((GLib.get_monotonic_time() - start) / 1e6) * SPEED * 2 * Math.PI / 2.5)), timer: 0};
            // Repaint ~30 fps while visible; the timer stops itself when the pop-up hides.
            rec.timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 33, () => {
                if (win.visible && level.mapped)
                    level.queue_repaint();
                return GLib.SOURCE_CONTINUE;
            });
            this._hooked.set(level, rec);
            level.connect('destroy', () => {
                GLib.source_remove(rec.timer);
                this._hooked.delete(level);
            });
        }
    }

    disable() {
        if (!this._orig)
            return;
        if (OsdWindowManager.prototype.show === this._wrapper)
            OsdWindowManager.prototype.show = this._orig;
        this._orig = null;
        for (const [level, rec] of this._hooked) {
            level.disconnect(rec.id);
            GLib.source_remove(rec.timer);
            level.queue_repaint();
        }
        this._hooked.clear();
    }
}
