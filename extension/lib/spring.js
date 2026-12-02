// Damped-spring easing, the motion model behind Material 3 Expressive.
// Pure math: no GNOME imports, so it's testable with plain gjs.

// Jetpack Compose Material3 MotionScheme values (mass 1, unit-length move).
// GNOME ignores JS progress functions, so each spring also carries a cubic-bezier fitted to it
// (tools/fit-springs.py; within 2% of the true curve, checked by tests/spring.test.js) and
// played natively by Clutter for `ms` milliseconds.
export const SCHEMES = {
    expressive: {
        fastSpatial: {damping: 0.6, stiffness: 800, bezier: [0.319, 0.33, 0.151, 1.401], ms: 226},
        spatial: {damping: 0.8, stiffness: 380, bezier: [0.197, 0.054, 0.511, 1.035], ms: 214},
        slowSpatial: {damping: 0.8, stiffness: 200, bezier: [0.197, 0.008, 0.237, 1.214], ms: 416},
        fastEffects: {damping: 1, stiffness: 3800, bezier: [0.235, 0.175, 0.154, 0.969], ms: 109},
        effects: {damping: 1, stiffness: 1600, bezier: [0.23, 0.172, 0.153, 0.983], ms: 171},
        slowEffects: {damping: 1, stiffness: 800, bezier: [0.22, 0.189, 0.126, 1.044], ms: 270},
    },
    standard: {
        fastSpatial: {damping: 0.9, stiffness: 1400, bezier: [0.344, 0.257, 0.303, 0.921], ms: 129},
        spatial: {damping: 0.9, stiffness: 700, bezier: [0.225, 0.112, 0.225, 1.038], ms: 224},
        slowSpatial: {damping: 0.9, stiffness: 300, bezier: [0.223, 0.141, 0.168, 1.101], ms: 390},
        fastEffects: {damping: 1, stiffness: 3800, bezier: [0.235, 0.175, 0.154, 0.969], ms: 109},
        effects: {damping: 1, stiffness: 1600, bezier: [0.23, 0.172, 0.153, 0.983], ms: 171},
        slowEffects: {damping: 1, stiffness: 800, bezier: [0.22, 0.189, 0.126, 1.044], ms: 270},
    },
};

const SETTLE = 0.002; // stop once within 0.2% of the target: invisible at desktop scale

/** Position at time t (seconds) for a spring moving 0 -> 1 from rest. */
export function position({damping: z, stiffness: k}, t) {
    const w0 = Math.sqrt(k);
    if (z < 1) {
        const wd = w0 * Math.sqrt(1 - z * z);
        return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t));
    }
    // Critically damped (effects springs never overshoot).
    return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
}

/** Milliseconds until the spring stays within SETTLE of its target. */
export function settleMs(spring) {
    const {damping: z, stiffness: k} = spring;
    const w0 = Math.sqrt(k);
    if (z < 1) {
        // The oscillation envelope bounds the error, so solve it directly.
        const wd = w0 * Math.sqrt(1 - z * z);
        const amp = Math.hypot(1, z * w0 / wd);
        return Math.ceil(1000 * Math.log(amp / SETTLE) / (z * w0));
    }
    let t = 0;
    while (1 - position(spring, t) > SETTLE)
        t += 0.001;
    return Math.ceil(t * 1000);
}

/** Peak overshoot past the target (0 for critically damped). */
export function overshoot({damping: z}) {
    return z < 1 ? Math.exp(-Math.PI * z / Math.sqrt(1 - z * z)) : 0;
}
