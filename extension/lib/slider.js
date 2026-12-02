// M3 Expressive sliders for Quick Settings: a thick track split by a tall bar handle,
// with a gap on each side of the handle and a stop dot at the end.
// GNOME draws sliders in code (BarLevel's repaint), so we repaint after it, on the
// same canvas. Colors and thickness still come from the stylesheet.
import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Slider} from 'resource:///org/gnome/shell/ui/slider.js';

const HANDLE_W = 4;   // bar handle width
const GAP = 6;        // space between the handle and each track part
const INNER_R = 2;    // corner radius of the track ends next to the handle
const STOP_R = 2;     // the stop dot at the end of the inactive track

/** Rounded rectangle with separate left and right corner radii. */
function pill(cr, x, y, w, h, rl, rr) {
    rl = Math.min(rl, w / 2, h / 2);
    rr = Math.min(rr, w / 2, h / 2);
    cr.newSubPath();
    cr.arc(x + w - rr, y + rr, rr, -Math.PI / 2, 0);
    cr.arc(x + w - rr, y + h - rr, rr, 0, Math.PI / 2);
    cr.arc(x + rl, y + h - rl, rl, Math.PI / 2, Math.PI);
    cr.arc(x + rl, y + rl, rl, Math.PI, 1.5 * Math.PI);
    cr.closePath();
}

function paint(area) {
    const node = area.get_theme_node();
    const [w, h] = area.get_surface_size();
    const track = Math.min(h, node.get_length('-barlevel-height'));
    const active = node.get_color('-barlevel-active-background-color');
    const inactive = node.get_color('-barlevel-background-color');
    const handle = node.get_foreground_color();
    // ponytail: volume overdrive (>100%) shows as a full track; GNOME's marker isn't redrawn.
    const v = Math.max(0, Math.min(1, area.value / (area.maximum_value || 1)));

    const cr = area.get_context();
    cr.setOperator(Cairo.Operator.CLEAR);
    cr.paint();
    cr.setOperator(Cairo.Operator.OVER);
    if (area.get_text_direction() === Clutter.TextDirection.RTL) {
        cr.translate(w, 0);
        cr.scale(-1, 1);
    }

    const y = (h - track) / 2, outer = track / 2;
    const hx = HANDLE_W / 2 + v * (w - HANDLE_W);
    const activeEnd = hx - HANDLE_W / 2 - GAP;
    const inactiveStart = hx + HANDLE_W / 2 + GAP;

    if (activeEnd > 0) {
        pill(cr, 0, y, activeEnd, track, outer, INNER_R);
        cr.setSourceColor(active);
        cr.fill();
    }
    if (inactiveStart < w) {
        pill(cr, inactiveStart, y, w - inactiveStart, track, INNER_R, outer);
        cr.setSourceColor(inactive);
        cr.fill();
        if (w - inactiveStart > track) {
            cr.arc(w - outer, h / 2, STOP_R, 0, 2 * Math.PI);
            cr.setSourceColor(active);
            cr.fill();
        }
    }
    pill(cr, hx - HANDLE_W / 2, 0, HANDLE_W, h, HANDLE_W / 2, HANDLE_W / 2);
    cr.setSourceColor(handle);
    cr.fill();
    cr.$dispose();
}

export class Sliders {
    constructor() {
        this._hooked = new Map(); // slider -> repaint handler id
    }

    enable() {
        const menu = Main.panel.statusArea.quickSettings?.menu;
        if (!menu || this._menuId)
            return;
        this._menu = menu;
        // Rescan on open: other extensions can add sliders after we start.
        this._menuId = menu.connect('open-state-changed', (_m, open) => open && this._scan());
        this._scan();
    }

    _scan() {
        const walk = actor => {
            if (actor instanceof Slider && !this._hooked.has(actor)) {
                this._hooked.set(actor, actor.connect_after('repaint', paint));
                actor.connect('destroy', () => this._hooked.delete(actor));
                actor.queue_repaint();
            }
            actor.get_children().forEach(walk);
        };
        walk(this._menu.box);
    }

    disable() {
        if (!this._menuId)
            return;
        this._menu.disconnect(this._menuId);
        this._menuId = 0;
        for (const [slider, id] of this._hooked) {
            slider.disconnect(id);
            slider.queue_repaint();
        }
        this._hooked.clear();
    }
}
