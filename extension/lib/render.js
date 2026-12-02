// Pure template rendering for the Shell stylesheet (no GNOME imports, so it's testable).

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/**
 * {{role}} -> #rrggbb
 * {{role@0.12}} -> rgba(r, g, b, 0.12)
 * {{base+layer@0.08}} -> base with an 8% layer on top, opaque (M3 state layers: hover, press).
 * Unknown roles throw, so a typo fails loudly in tests instead of shipping broken CSS.
 */
export function render(template, scheme) {
    const role = name => {
        if (!scheme[name])
            throw new Error(`stylesheet token {{${name}}} is not an M3 role`);
        return scheme[name];
    };
    return template.replace(/\{\{([a-z-]+)(?:\+([a-z-]+))?(?:@([0-9.]+))?\}\}/g, (_m, base, layer, alpha) => {
        const hex = role(base);
        if (layer) {
            const a = Number(alpha ?? 1), top = rgb(role(layer));
            const mixed = rgb(hex).map((c, i) => Math.round(c + (top[i] - c) * a));
            return `#${mixed.map(c => c.toString(16).padStart(2, '0')).join('')}`;
        }
        if (alpha === undefined)
            return hex;
        return `rgba(${rgb(hex).join(', ')}, ${alpha})`;
    });
}
