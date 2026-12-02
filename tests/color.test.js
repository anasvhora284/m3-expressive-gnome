// gjs -m tests/color.test.js
import GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';
import {schemeFor, sourceFromPixels, sourceFromImage, ROLES, VARIANTS, argbFromHex} from '../extension/lib/color.js';
import {Hct} from '../extension/lib/vendor/mcu/hct/hct.js';
import {assert, done} from './assert.js';

const lum = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};

// Every role for every variant, both modes, is a hex color.
for (const variant of Object.keys(VARIANTS)) {
    for (const dark of [true, false]) {
        const s = schemeFor(argbFromHex('#3f7ea8'), {variant, dark});
        assert(Object.keys(s).length === ROLES.length, `${variant}/${dark}: all roles present`);
        assert(Object.values(s).every(v => /^#[0-9a-f]{6}$/.test(v)), `${variant}/${dark}: all roles are #rrggbb`);
        assert(contrast(s['primary'], s['on-primary']) >= 4.5, `${variant}/${dark}: on-primary readable on primary`);
        assert(contrast(s['surface'], s['on-surface']) >= 7, `${variant}/${dark}: on-surface readable on surface`);
    }
}

const dark = schemeFor(argbFromHex('#3f7ea8'), {dark: true});
const light = schemeFor(argbFromHex('#3f7ea8'), {dark: false});
assert(lum(dark['surface']) < 0.05 && lum(light['surface']) > 0.8, 'dark surface is dark, light surface is light');
assert(lum(dark['surface-container-lowest']) < lum(dark['surface-container-highest']), 'dark containers step up in tone');

// Source color follows the dominant hue of the pixels.
const hue = argb => Hct.fromInt(argb).hue;
const blueish = Array(900).fill(argbFromHex('#2b5876')).concat(Array(100).fill(argbFromHex('#c0392b')));
const h = hue(sourceFromPixels(blueish));
assert(h > 200 && h < 280, `dominant blue wins (hue ${h.toFixed(0)})`);

// End to end through a real image file.
const tmp = GLib.build_filenamev([GLib.get_tmp_dir(), 'm3e-test-wall.png']);
const pb = GdkPixbuf.Pixbuf.new(GdkPixbuf.Colorspace.RGB, false, 8, 64, 64);
pb.fill(0x7a4b9cff); // purple
pb.savev(tmp, 'png', [], []);
const fromFile = sourceFromImage(tmp);
assert(fromFile !== null && hue(fromFile) > 270 && hue(fromFile) < 340, `image source is purple (hue ${hue(fromFile).toFixed(0)})`);
assert(sourceFromImage('/nonexistent.png') === null, 'unreadable image returns null');
GLib.unlink(tmp);

done();
