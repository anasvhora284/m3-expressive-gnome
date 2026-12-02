// Shape presets for app icons and folders. Pure data, so it's testable and the same
// names are used by the stylesheet tokens, the settings and the preferences window.
// Plain shapes are CSS corner radii. "Cut" shapes (cookie, flower…) can't be done with
// corners, so they are drawn as an SVG tile behind the icon (see assets/tile*.svg).
export const ICON_SHAPES = {
    squircle: {label: 'Squircle', icon: 22, folder: 32, hover: 32},
    circle: {label: 'Circle', icon: 999, folder: 48, hover: 999},
    rounded: {label: 'Rounded square', icon: 14, folder: 22, hover: 22},
    square: {label: 'Square', icon: 6, folder: 12, hover: 10},
    cookie: {label: 'Cookie', icon: 0, folder: 32, hover: 0, wave: [9, 0.06]},
    sunny: {label: 'Sunny', icon: 0, folder: 32, hover: 0, wave: [8, 0.09]},
    flower: {label: 'Flower', icon: 0, folder: 32, hover: 0, wave: [5, 0.14]},
    clover: {label: 'Clover', icon: 0, folder: 32, hover: 0, wave: [4, 0.16]},
};

export const TILE = 114; // px: the size of a grid icon tile

/** Outline of a wavy shape as SVG path data in a TILE x TILE box: r = 1 + a·cos(nθ), normalised. */
export function wavePath([n, a], size = TILE) {
    const max = 1 + a, pts = [];
    for (let i = 0; i < 120; i++) {
        const th = i / 120 * 2 * Math.PI, r = (1 + a * Math.cos(n * th)) / max * size / 2;
        pts.push(`${(size / 2 + Math.sin(th) * r).toFixed(1)} ${(size / 2 - Math.cos(th) * r).toFixed(1)}`);
    }
    return `M${pts.join('L')}Z`;
}

/**
 * Extra stylesheet tokens ({{shape-icon}} …), merged into the color scheme before rendering.
 * `scheme` supplies the tile colors for plain shapes; cut shapes use an SVG tile instead.
 */
export function shapeTokens(name, scheme = {}) {
    const s = ICON_SHAPES[name] ?? ICON_SHAPES.squircle;
    const cut = !!s.wave;
    const rgba = (role, a) => {
        const h = scheme[role] ?? '#000000';
        return `rgba(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ')}, ${a})`;
    };
    return {
        'shape-icon': `${s.icon}px`, 'shape-folder': `${s.folder}px`, 'shape-hover': `${s.hover}px`,
        'tile-path': wavePath(s.wave ?? [4, 0]),
        'tile-image': cut ? 'url("asset://tile")' : 'none',
        'tile-image-hover': cut ? 'url("asset://tile-hover")' : 'none',
        'tile-bg': cut ? 'transparent' : rgba('surface-container-high', 0.55),
        'tile-bg-hover': cut ? 'transparent' : (scheme['secondary-container'] ?? '#000000'),
        'tile-bg-active': cut ? 'transparent' : (scheme['secondary-container'] ?? '#000000'),
    };
}

/** Quick Settings slider thickness presets (M3 Expressive XS / S / M): track and drawing-area height in px. */
export const SLIDER_SIZES = {
    thin: {label: 'Thin', track: 16, area: 40},
    medium: {label: 'Medium', track: 24, area: 48},
    thick: {label: 'Thick', track: 40, area: 60},
};
export const sliderTokens = name => {
    const z = SLIDER_SIZES[name] ?? SLIDER_SIZES.thin;
    return {'slider-track': `${z.track}px`, 'slider-area': `${z.area}px`};
};
