import { describe, expect, it } from 'vitest';
import { kindPhrase, readyCounts } from './ready';

describe('ready sentence', () => {
    it('lists the kinds with ready clips, in the stock’s order', () => {
        expect(
            readyCounts({
                kinds: [
                    { kind: 'guitar_playthrough', ready: 3, picked: 1, used: 0 },
                    { kind: 'performance', ready: 0, picked: 0, used: 2 },
                    { kind: 'mood_broll', ready: 2, picked: 0, used: 0 },
                ],
            }),
        ).toEqual([
            { kind: 'guitar_playthrough', n: 3 },
            { kind: 'mood_broll', n: 2 },
        ]);
        expect(readyCounts(undefined)).toEqual([]);
    });

    it('names one clip by its kind and several by the plural', () => {
        const names = { name: () => 'performance', plural: () => 'performances' };
        expect(kindPhrase(1, 'performance', names)).toBe('performance');
        expect(kindPhrase(2, 'performance', names)).toBe('performances');
    });
});
