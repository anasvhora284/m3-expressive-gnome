// M3 Expressive springs for Shell transitions.
// We let GNOME set up each animation exactly as it normally does, then swap the
// timing of its transitions for a spring-fitted curve that Clutter plays natively.
// No GNOME animation code is copied, and no JS runs per frame.
import Clutter from 'gi://Clutter';
import Graphene from 'gi://Graphene';
import Meta from 'gi://Meta';
import St from 'gi://St';
import * as BoxPointer from 'resource:///org/gnome/shell/ui/boxpointer.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {OsdWindow} from 'resource:///org/gnome/shell/ui/osdWindow.js';
import {SCHEMES} from './spring.js';

const NOT_PROPS = new Set(['duration', 'delay', 'mode', 'repeatCount', 'autoReverse',
    'animationRequired', 'onComplete', 'onStopped']);
const SPATIAL = new Set(['scale-x', 'scale-y', 'translation-x', 'translation-y', 'x', 'y', 'width', 'height']);

/**
 * Which spring token an ease() on this actor should use, or null to leave it alone.
 * Only JS-side checks: GNOME sometimes eases actors that were just destroyed, and
 * calling into those logs "already disposed" warnings.
 */
function tokenFor(actor) {
    if (actor instanceof Meta.WindowActor)
        return 'spatial';
    if (actor instanceof BoxPointer.BoxPointer || actor instanceof OsdWindow ||
        actor === Main.messageTray?._bannerBin)
        return 'fastSpatial';
    return null;
}

export class Motion {
    constructor(settings) {
        this._settings = settings;
        this._origEase = null;
    }

    enable() {
        const self = this;
        const orig = this._origEase = Clutter.Actor.prototype.ease;
        this._active = true;
        this._wrapper = function (props) {
            orig.call(this, props);
            if (!self._active)
                return;
            try {
                self._springify(this, props);
            } catch (e) {
                // Never let styling break an animation callback chain.
                logError(e, 'm3-expressive: motion');
            }
        };
        Clutter.Actor.prototype.ease = this._wrapper;
    }

    _springify(actor, props) {
        const mode = this._settings.get_string('motion');
        if (mode === 'off' || !St.Settings.get().enable_animations)
            return;
        const token = tokenFor(actor);
        if (!token)
            return;
        const scheme = SCHEMES[mode] ?? SCHEMES.expressive;
        // Exits (fading out) never bounce: M3 uses effects springs for leaving content.
        const leaving = props.opacity === 0;
        const spatial = leaving ? scheme.effects : scheme[token];
        const effects = leaving ? scheme.fastEffects : scheme.effects;
        const slow = St.Settings.get().slow_down_factor;

        for (const key of Object.keys(props)) {
            if (NOT_PROPS.has(key))
                continue;
            const name = key.replace(/_/g, '-');
            const t = actor.get_transition(name);
            if (!t)
                continue;
            const spring = SPATIAL.has(name) ? spatial : effects;
            const [x1, y1, x2, y2] = spring.bezier;
            t.set_cubic_bezier_progress(new Graphene.Point({x: x1, y: y1}), new Graphene.Point({x: x2, y: y2}));
            t.set_duration(Math.round(spring.ms * slow));
        }
    }

    disable() {
        this._active = false;
        // If another extension wrapped ease() after us, unhooking would drop their wrapper;
        // stay in the chain as a pass-through instead.
        if (Clutter.Actor.prototype.ease === this._wrapper)
            Clutter.Actor.prototype.ease = this._origEase;
    }
}
