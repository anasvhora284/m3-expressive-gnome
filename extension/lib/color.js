// Wallpaper -> source color -> Material 3 scheme.
// The scheme math is pure. Only sourceFromImage()/wallpaperPath() touch the system.
import Gio from 'gi://Gio';
import GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';

import {QuantizerCelebi} from './vendor/mcu/quantize/quantizer_celebi.js';
import {Score} from './vendor/mcu/score/score.js';
import {Hct} from './vendor/mcu/hct/hct.js';
import {MaterialDynamicColors} from './vendor/mcu/dynamiccolor/material_dynamic_colors.js';
import {SchemeTonalSpot} from './vendor/mcu/scheme/scheme_tonal_spot.js';
import {SchemeExpressive} from './vendor/mcu/scheme/scheme_expressive.js';
import {SchemeVibrant} from './vendor/mcu/scheme/scheme_vibrant.js';
import {SchemeNeutral} from './vendor/mcu/scheme/scheme_neutral.js';
import {SchemeContent} from './vendor/mcu/scheme/scheme_content.js';
import {SchemeFidelity} from './vendor/mcu/scheme/scheme_fidelity.js';
import {SchemeMonochrome} from './vendor/mcu/scheme/scheme_monochrome.js';
import {argbFromHex, hexFromArgb} from './vendor/mcu/utils/string_utils.js';

// Android 16's default is tonal spot.
export const VARIANTS = {
    tonal_spot: SchemeTonalSpot,
    expressive: SchemeExpressive,
    vibrant: SchemeVibrant,
    neutral: SchemeNeutral,
    content: SchemeContent,
    fidelity: SchemeFidelity,
    monochrome: SchemeMonochrome,
};

export const FALLBACK_SOURCE = '#4285f4';

// M3 color roles exposed to the templates as kebab-case tokens: {{surface-container-high}}.
export const ROLES = [
    'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer',
    'secondary', 'onSecondary', 'secondaryContainer', 'onSecondaryContainer',
    'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
    'error', 'onError', 'errorContainer', 'onErrorContainer',
    'background', 'onBackground', 'surface', 'onSurface', 'surfaceVariant', 'onSurfaceVariant',
    'surfaceDim', 'surfaceBright', 'surfaceContainerLowest', 'surfaceContainerLow',
    'surfaceContainer', 'surfaceContainerHigh', 'surfaceContainerHighest',
    'outline', 'outlineVariant', 'inverseSurface', 'inverseOnSurface', 'inversePrimary',
    'shadow', 'scrim', 'primaryFixed', 'primaryFixedDim', 'onPrimaryFixed', 'onPrimaryFixedVariant',
];

const kebab = s => s.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`);

/**
 * @param {number} sourceArgb
 * @param {{variant?: string, dark?: boolean, contrast?: number}} opts
 * @returns {Object<string, string>} kebab-case role -> '#rrggbb'
 */
export function schemeFor(sourceArgb, {variant = 'tonal_spot', dark = true, contrast = 0} = {}) {
    const Scheme = VARIANTS[variant] ?? SchemeTonalSpot;
    // 2025 = the M3 Expressive color spec; the library falls back to 2021 for variants it doesn't cover.
    const scheme = new Scheme(Hct.fromInt(sourceArgb), dark, contrast, '2025');
    const out = {};
    for (const role of ROLES)
        out[kebab(role)] = hexFromArgb(MaterialDynamicColors[role].getArgb(scheme));
    return out;
}

/** Pick the M3 source color from opaque ARGB pixels, like Android's wallpaper picker. */
export function sourceFromPixels(argbPixels) {
    const quantized = QuantizerCelebi.quantize(argbPixels, 128);
    const [best] = Score.score(quantized, {desired: 1, fallbackColorARGB: argbFromHex(FALLBACK_SOURCE)});
    return best;
}

/** @returns {number|null} source ARGB from a (small) pixbuf, or null if it has no usable pixels */
function sourceFromPixbuf(pb) {
    const {width, height, rowstride} = pb;
    const n = pb.get_n_channels();
    const alpha = pb.get_has_alpha();
    const px = pb.get_pixels();
    const argb = [];
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const i = y * rowstride + x * n;
            if (alpha && px[i + 3] < 255)
                continue;
            argb.push(((0xff << 24) | (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]) >>> 0);
        }
    }
    return argb.length ? sourceFromPixels(argb) : null;
}

// 128px is plenty for quantizing and keeps that step to a few ms.
const SAMPLE = 128;

/** @returns {number|null} source ARGB, or null if the image can't be read */
export function sourceFromImage(path) {
    try {
        return sourceFromPixbuf(GdkPixbuf.Pixbuf.new_from_file_at_scale(path, SAMPLE, SAMPLE, true));
    } catch {
        return null;
    }
}

/**
 * Same, but the slow part (decoding a 4K wallpaper) runs in GdkPixbuf's worker thread,
 * so the Shell's main loop never blocks.
 * @param {import('gi://Gio').Cancellable} [cancellable]
 * @returns {Promise<number|null>}
 */
export function sourceFromImageAsync(path, cancellable = null) {
    return new Promise(resolve => {
        let stream;
        try {
            stream = Gio.File.new_for_path(path).read(null);
        } catch {
            resolve(null);
            return;
        }
        GdkPixbuf.Pixbuf.new_from_stream_at_scale_async(stream, SAMPLE, SAMPLE, true, cancellable, (_, res) => {
            try {
                resolve(sourceFromPixbuf(GdkPixbuf.Pixbuf.new_from_stream_finish(res)));
            } catch {
                resolve(null);
            } finally {
                stream.close_async(GLib.PRIORITY_DEFAULT, null, null);
            }
        });
    });
}

/**
 * Resolve org.gnome.desktop.background to an image file path.
 * Handles file:// URIs and GNOME's XML slideshows (uses the first image).
 * @param {import('gi://Gio').Settings} bg
 * @param {boolean} dark
 */
export function wallpaperPath(bg, dark) {
    const uri = (dark && bg.get_string('picture-uri-dark')) || bg.get_string('picture-uri');
    if (!uri)
        return null;
    let path;
    try {
        path = uri.startsWith('file://') ? GLib.filename_from_uri(uri)[0] : uri;
    } catch {
        return null;
    }
    if (!path.endsWith('.xml'))
        return path;
    try {
        const [, bytes] = GLib.file_get_contents(path);
        const m = new TextDecoder().decode(bytes).match(/<file>\s*([^<]+?)\s*<\/file>/);
        return m ? m[1] : null;
    } catch {
        return null;
    }
}

export {argbFromHex, hexFromArgb};
