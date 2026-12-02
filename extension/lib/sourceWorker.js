// Run as a separate process (gjs -m sourceWorker.js IMAGE): prints the wallpaper's
// source color as #rrggbb, or nothing. Decoding and quantizing a 4K wallpaper takes a
// moment, so it must never run inside the Shell's main loop.
import {sourceFromImage, hexFromArgb} from './color.js';
import {programArgs} from 'system';

const argb = sourceFromImage(programArgs[0]);
if (argb !== null)
    print(hexFromArgb(argb));
