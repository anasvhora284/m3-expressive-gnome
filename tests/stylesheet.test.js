// gjs -m tests/stylesheet.test.js
import GLib from 'gi://GLib';
import {render} from '../extension/lib/render.js';
import {schemeFor, argbFromHex, VARIANTS} from '../extension/lib/color.js';
import {ICON_SHAPES, shapeTokens, sliderTokens, SLIDER_SIZES} from '../extension/lib/shapes.js';
import {assert, done} from './assert.js';

const tmpl = new TextDecoder().decode(GLib.file_get_contents('extension/stylesheet.tmpl.css')[1]);
for (const variant of Object.keys(VARIANTS)) {
    const css = render(tmpl, {...schemeFor(argbFromHex('#3f7ea8'), {variant, dark: true}), ...shapeTokens('squircle'), ...sliderTokens('thick')});
    assert(!css.includes('{{'), `${variant}: every token rendered`);
    assert(css.split('{').length === css.split('}').length, `${variant}: braces balanced`);
}
const s = {...schemeFor(argbFromHex('#3f7ea8'), {dark: true}), ...shapeTokens('circle'), ...sliderTokens('thin')};
for (const name of Object.keys(ICON_SHAPES))
    assert(!render(tmpl, {...s, ...shapeTokens(name, s), ...sliderTokens('medium')}).includes('{{'), `shape ${name} renders`);

// Every asset the stylesheet points at exists and renders (shellTheme.js turns asset://NAME into a file).
const assetsUsed = [...new Set([...tmpl.matchAll(/asset:\/\/([a-z-]+)/g)].map(m => m[1]))];
assert(assetsUsed.length > 0, 'stylesheet uses SVG assets');
for (const a of assetsUsed) {
    const [ok, bytes] = GLib.file_get_contents(`extension/assets/${a}.svg`);
    const svg = render(new TextDecoder().decode(bytes), s);
    assert(ok && svg.startsWith('<svg') && !svg.includes('{{'), `asset ${a}.svg renders`);
}
assert(render('a{{primary@0.5}}', s).startsWith('argba('), 'alpha tokens become rgba()');
assert(render('{{primary+on-primary@0.08}}', {primary: '#000000', 'on-primary': '#ffffff'}) === '#141414',
    'state layer mixes 8% of the layer over the base');
assert(render('{{primary+on-primary@0}}', s) === s.primary, 'a 0% layer is the base color');
let threw = false;
try { render('{{not-a-role}}', s); } catch { threw = true; }
assert(threw, 'unknown token throws instead of shipping broken CSS');
threw = false;
try { render('{{primary+nope@0.1}}', s); } catch { threw = true; }
assert(threw, 'unknown layer role throws too');
done();
