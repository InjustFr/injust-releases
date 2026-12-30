import { describe, expect, it } from 'vitest';
import { inkChanges, inkStagger, inkTimeline } from './inkIn';

describe('inkChanges', () => {
    it('lists only the titles whose ink or final state changed, in order, and starts unseen songs at 0', () => {
        const seen = { a: { ink: 0.5, final: false }, b: { ink: 0.73, final: false }, c: { ink: 1, final: false } };
        const changes = inkChanges(
            [
                { id: 'a', ink: { ink: 0.5, final: false } },
                { id: 'b', ink: { ink: 0.88, final: false } },
                { id: 'c', ink: { ink: 1, final: true } },
                { id: 'd', ink: { ink: 0.34, final: false } },
                { id: 'e', ink: { ink: 0, final: false } },
            ],
            seen,
        );
        expect(changes.map((change) => [change.id, change.index, change.pressed, change.from.ink])).toEqual([
            ['b', 0, false, 0.73],
            ['c', 1, true, 1],
            ['d', 2, false, 0],
        ]);
    });
});

describe('ink-in timing', () => {
    it('staggers by 80 ms, at most 600 ms in all, and not at all for one title', () => {
        expect([inkStagger(0), inkStagger(1), inkStagger(2), inkStagger(5), inkStagger(16)]).toEqual([0, 0, 80, 80, 40]);
    });

    it('takes 1 200 ms for the demo EP on a first visit (four gaps, the ink, then the pressing)', () => {
        const tracks = [1, 0.88, 0.73, 0.5, 0.34].map((ink, index) => ({ id: String(index), ink: { ink, final: index === 0 } }));
        expect(inkTimeline(inkChanges(tracks, {}))).toEqual({ stagger: 80, total: 1200 });
        expect(inkTimeline([])).toEqual({ stagger: 0, total: 0 });
    });
});
