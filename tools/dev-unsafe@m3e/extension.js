// Only ever installed into tools/nested.sh's isolated session.
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
export default class extends Extension {
    enable() {
        global.context.unsafe_mode = true;              // lets nested.sh call org.gnome.Shell.Eval
        // On Xvfb the Shell renders in software and inhibits animations; we need them to test motion.
        this._uninhibit = !St.Settings.get().enable_animations;
        if (this._uninhibit)
            St.Settings.get().uninhibit_animations();
    }
    disable() {
        global.context.unsafe_mode = false;
        if (this._uninhibit)
            St.Settings.get().inhibit_animations();
    }
}
