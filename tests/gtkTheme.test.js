// gjs -m tests/gtkTheme.test.js
import GLib from 'gi://GLib';
import {applyBlock, removeBlock, gtkCss, GtkTheme, BEGIN} from '../extension/lib/gtkTheme.js';
import {schemeFor, argbFromHex} from '../extension/lib/color.js';
import {assert, done} from './assert.js';

// --- pure block logic: the user's content must round-trip byte-for-byte
const samples = [
    '',
    "@import 'colors.css';\n@import 'window_decorations.css';\n",
    "@import 'colors.css';",                       // no trailing newline
    'label { color: red; }\n\n\n',                 // trailing blank lines
    '/* user comment */\nwindow { padding: 2px; }\n',
];
for (const s of samples) {
    const once = applyBlock(s, '@define-color a #000000;');
    assert(once.includes(BEGIN), `block added to ${JSON.stringify(s)}`);
    assert(removeBlock(once) === s, `round-trips ${JSON.stringify(s)} -> ${JSON.stringify(removeBlock(once))}`);
    const twice = applyBlock(once, '@define-color a #ffffff;');
    assert(twice.split(BEGIN).length === 2, `re-apply replaces, never duplicates (${JSON.stringify(s)})`);
    assert(twice.includes('#ffffff') && !twice.includes('#000000'), 're-apply updates the colors');
    assert(twice.startsWith(s.replace(/\n*$/, '')), 'user content stays first and untouched');
}
assert(removeBlock('no block here\n') === 'no block here\n', 'remove is a no-op without our block');

// --- CSS content
const s = schemeFor(argbFromHex('#3f7ea8'), {dark: true});
const css4 = gtkCss(s, {gtk: 4, dark: true, cssVars: false});
const css4v = gtkCss(s, {gtk: 4, dark: true, cssVars: true});
const css3 = gtkCss(s, {gtk: 3, dark: true, cssVars: false});
const shaped4 = gtkCss(s, {gtk: 4, dark: true, cssVars: false, shapes: true});
const shaped3 = gtkCss(s, {gtk: 3, dark: true, cssVars: false, shapes: true});
assert(shaped4.includes('switch > slider') && !css4.includes('switch > slider'), 'shapes only when asked');
assert(!shaped3.includes('switch > slider'), 'GTK3 never gets shapes');
assert(shaped4.split('{').length === shaped4.split('}').length, 'shape CSS braces balanced');
assert(!shaped4.includes('undefined'), 'every role used by the shapes exists');
assert(css4.includes(`@define-color accent_bg_color ${s['primary']};`), 'gtk4 accent = primary');
assert(!css4.includes(':root'), 'no CSS variables for GTK < 4.16 (would spam warnings)');
assert(css4v.includes(`--accent-bg-color: ${s['primary']};`), 'CSS variables when supported');
assert(css3.includes('@define-color theme_selected_bg_color') && !css4.includes('theme_selected_bg_color'), 'legacy names only for gtk3');

// --- real files in a throwaway config dir
const dir = GLib.dir_make_tmp('m3e-XXXXXX');
const gtk4 = `${dir}/gtk-4.0/gtk.css`;
const original = "@import 'colors.css';\n@import 'window_decorations.css';\n";
GLib.mkdir_with_parents(`${dir}/gtk-4.0`, 0o755);
GLib.file_set_contents(gtk4, original);
const t = new GtkTheme(dir);
const read = p => new TextDecoder().decode(GLib.file_get_contents(p)[1]);

t.apply(4, css4);
assert(read(`${gtk4}.m3-expressive.bak`) === original, 'original backed up before first edit');
t.apply(4, css4.replace(s['primary'], '#123456'));
assert(read(`${gtk4}.m3-expressive.bak`) === original, 'backup not overwritten by later applies');
t.remove(4);
assert(read(gtk4) === original, 'disable restores gtk.css byte-for-byte');

// gtk-3.0 had no gtk.css: we create it, and removing leaves nothing behind.
t.apply(3, css3);
assert(GLib.file_test(`${dir}/gtk-3.0/gtk.css`, GLib.FileTest.EXISTS), 'creates gtk.css when missing');
assert(!GLib.file_test(`${dir}/gtk-3.0/gtk.css.m3-expressive.bak`, GLib.FileTest.EXISTS), 'no backup of a file that did not exist');
t.remove(3);
assert(!GLib.file_test(`${dir}/gtk-3.0/gtk.css`, GLib.FileTest.EXISTS), 'file we created is deleted on remove');

GLib.spawn_command_line_sync(`rm -rf ${dir}`);
done();
