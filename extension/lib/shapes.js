// Shape presets for app icons and folders. Pure data, so it's testable and the same
// names are used by the stylesheet tokens, the settings and the preferences window.
export const ICON_SHAPES = {
    squircle: {label: 'Squircle', icon: 22, folder: 32, hover: 32},
    circle: {label: 'Circle', icon: 999, folder: 48, hover: 999},
    rounded: {label: 'Rounded square', icon: 14, folder: 22, hover: 22},
    square: {label: 'Square', icon: 6, folder: 12, hover: 10},
};

/** Extra stylesheet tokens ({{shape-icon}} …), merged into the color scheme before rendering. */
export function shapeTokens(name) {
    const s = ICON_SHAPES[name] ?? ICON_SHAPES.squircle;
    return {'shape-icon': `${s.icon}px`, 'shape-folder': `${s.folder}px`, 'shape-hover': `${s.hover}px`};
}
