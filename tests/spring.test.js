// gjs -m tests/spring.test.js
import {SCHEMES, position, settleMs, overshoot} from '../extension/lib/spring.js';
import {assert, done} from './assert.js';

/** CSS-style cubic-bezier easing y(x), as Clutter plays it. */
function bezierAt([x1, y1, x2, y2], x) {
    const at = (a, b, s) => 3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s * s * b + s ** 3;
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) {
        const s = (lo + hi) / 2;
        if (at(x1, x2, s) < x) lo = s; else hi = s;
    }
    return at(y1, y2, (lo + hi) / 2);
}

for (const [name, scheme] of Object.entries(SCHEMES)) {
    for (const [token, spring] of Object.entries(scheme)) {
        const id = `${name}.${token}`;
        const ms = settleMs(spring);
        assert(Math.abs(position(spring, 0)) < 1e-9, `${id} starts at 0`);
        assert(ms > 30 && ms < 1500, `${id} settles in a sane time (${ms}ms)`);
        // Sampled peak matches the analytic overshoot.
        let peak = 0;
        for (let t = 0; t <= ms; t++)
            peak = Math.max(peak, position(spring, t / 1000));
        assert(Math.abs((peak - 1) - overshoot(spring)) < 0.002 || (overshoot(spring) === 0 && peak <= 1 + 1e-9),
            `${id} overshoot ${((peak - 1) * 100).toFixed(2)}% ~ analytic ${(overshoot(spring) * 100).toFixed(2)}%`);
        // Settled for good after settleMs.
        let stays = true;
        for (let t = ms; t <= ms + 2000; t += 5)
            stays &&= Math.abs(1 - position(spring, t / 1000)) <= 0.002 + 1e-9;
        assert(stays, `${id} stays settled after ${ms}ms`);
        // The native curve Clutter actually plays tracks the spring within 2% of the travel.
        let worst = 0;
        for (let t = 0; t <= ms; t++)
            worst = Math.max(worst, Math.abs(position(spring, t / 1000) - bezierAt(spring.bezier, Math.min(1, t / spring.ms))));
        assert(worst < 0.02, `${id} bezier within 2% of the spring (${(worst * 100).toFixed(2)}%)`);
        assert(spring.ms <= ms, `${id} bezier finishes by the settle time`);
    }
}

// The expressive feel is bouncier than standard, and effects never bounce.
assert(overshoot(SCHEMES.expressive.fastSpatial) > 0.08, 'expressive fast spatial visibly bounces (~9.5%)');
assert(overshoot(SCHEMES.standard.spatial) < 0.005, 'standard spatial barely overshoots');
assert(overshoot(SCHEMES.expressive.effects) === 0, 'effects springs (opacity) never overshoot');

done();
