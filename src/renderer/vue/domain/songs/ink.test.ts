import { describe, expect, it } from 'vitest';
import { releaseRef, songSummary } from '../../testing/fixtures';
import { inkOf, releaseInk, releaseInks } from './ink';

describe('ink', () => {
    it('maps progress to ink linearly, and is final only when finished with a final master', () => {
        expect(inkOf({ progress: 88, state: 'in_progress', hasFinalMaster: false })).toEqual({ ink: 0.88, final: false });
        expect(inkOf({ progress: 0, state: 'idea', hasFinalMaster: false })).toEqual({ ink: 0, final: false });
        expect(inkOf({ progress: 100, state: 'finished', hasFinalMaster: false })).toEqual({ ink: 1, final: false });
        expect(inkOf({ progress: 100, state: 'finished', hasFinalMaster: true })).toEqual({ ink: 1, final: true });
        expect(inkOf({ progress: 120, state: 'finished', hasFinalMaster: true }).ink).toBe(1);
    });

    it('gives a release the mean ink of its tracks, or full ink once out', () => {
        expect(releaseInk([{ ink: 1 }, { ink: 0.88 }, { ink: 0.73 }, { ink: 0.5 }, { ink: 0.34 }], false)).toBeCloseTo(0.69);
        expect(releaseInk([], false)).toBe(0);
        expect(releaseInk([{ ink: 0.2 }], true)).toBe(1);
    });

    it('computes every release ink from the songs that list it', () => {
        const ep = releaseRef({ id: 'ep' });
        const single = releaseRef({ id: 'single', type: 'single' });
        const out = releaseRef({ id: 'old', out: true });
        const inks = releaseInks(
            [
                songSummary({ id: 'a', progress: 100, state: 'finished', hasFinalMaster: true, releases: [ep, single] }),
                songSummary({ id: 'b', progress: 50, releases: [ep] }),
            ],
            [ep, single, out, releaseRef({ id: 'empty' })],
        );
        expect(Object.fromEntries(inks)).toEqual({ ep: 0.75, single: 1, old: 1, empty: 0 });
    });
});
