// Minimal assert for gjs tests: prints failures, exits non-zero if any failed.
import System from 'system';

let failed = 0, passed = 0;

export function assert(cond, msg) {
    if (cond) {
        passed++;
    } else {
        failed++;
        printerr(`FAIL: ${msg}`);
    }
}

export function done() {
    print(`${passed} passed, ${failed} failed`);
    if (failed)
        System.exit(1);
}
