import { describe, expect, it } from 'vitest';
import { seriesView } from '../../testing/fixtures';
import { cadenceLine, everyOf, nextOnGrid } from './cadence';

describe('series cadence (Y4)', () => {
    it('reads 7 days as a weekday, 14 as every other one, anything else as N days', () => {
        expect(everyOf(7, '2027-07-06')).toEqual({ key: 'series.every.weekly', day: '2027-07-06' });
        expect(everyOf(14, '2027-07-06')).toEqual({ key: 'series.every.fortnightly', day: '2027-07-06' });
        expect(everyOf(3, '2027-07-06')).toEqual({ key: 'series.every.days', n: 3 });
        expect(everyOf(1, '2027-07-06')).toEqual({ key: 'series.every.days', n: 1 });
    });

    it('says the rhythm series is fed by the rhythm, and a series without cadence has no line', () => {
        expect(cadenceLine(seriesView({ feedsRhythm: true, firstOn: null }))).toEqual({ key: 'series.cadence.rhythm' });
        expect(cadenceLine(seriesView({ state: 'paused', firstOn: null }))).toBeNull();
        expect(cadenceLine(seriesView({ everyDays: 3, firstOn: '2027-07-09' }))).toEqual({
            every: { key: 'series.every.days', n: 3 },
            day: '2027-07-09',
        });
    });

    it('finds the first slot of a cadence on or after a day', () => {
        expect(nextOnGrid('2027-07-06', 7, '2027-07-02')).toBe('2027-07-06');
        expect(nextOnGrid('2027-07-06', 7, '2027-07-06')).toBe('2027-07-06');
        expect(nextOnGrid('2027-07-06', 7, '2027-07-07')).toBe('2027-07-13');
        expect(nextOnGrid('2027-07-06', 3, '2027-07-13')).toBe('2027-07-15');
    });
});
