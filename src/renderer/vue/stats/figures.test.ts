import { describe, expect, it } from 'vitest';
import { coverageOf, figuresOf, latestBySource, SOCIAL_METRICS } from './figures';

describe('stats figures', () => {
    it('keeps known figures in the order asked and drops unknown ones, never shown as 0', () => {
        expect(figuresOf({ shares: 12, views: 1203, saves: null }, SOCIAL_METRICS.instagram)).toEqual([
            { key: 'views', value: 1203 },
            { key: 'shares', value: 12 },
        ]);
        expect(figuresOf({ views: 0 }, ['views'])).toEqual([{ key: 'views', value: 0 }]);
        expect(figuresOf({}, ['views'])).toEqual([]);
    });

    it('reads each source’s latest as-of day from its imports', () => {
        const imports = [
            { source: 'instagram' as const, asOf: '2027-10-17' },
            { source: 'spotify' as const, asOf: '2027-10-14' },
            { source: 'spotify' as const, asOf: '2027-10-20' },
        ];
        expect([...latestBySource(imports)]).toEqual([
            ['instagram', '2027-10-17'],
            ['spotify', '2027-10-20'],
        ]);
        expect(coverageOf(imports)).toEqual({
            known: [
                { source: 'spotify', day: '2027-10-20' },
                { source: 'instagram', day: '2027-10-17' },
            ],
            missing: ['tiktok', 'youtube_shorts'],
        });
    });
});
