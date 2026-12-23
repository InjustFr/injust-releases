import { describe, expect, it } from 'vitest';
import { dailyPath, dailyPoints, dailySummary } from './daily';

const day = (iso: string, streams: number | null) => ({ day: iso, streams, monthlyListeners: null, followers: null });
const days = [day('2027-10-01', 10), day('2027-10-02', 20), day('2027-10-04', 0), day('2027-10-06', 40)];

describe('daily figures', () => {
    it('lays every calendar day of the range out, a day missing from the files as a gap and never 0', () => {
        const points = dailyPoints(days, '2027-10-06', 'streams', 'all');
        expect(points.map((point) => point.value)).toEqual([10, 20, null, 0, null, 40]);
        expect(dailySummary(points)).toEqual({ min: 0, max: 40, gaps: 2 });
        const month = dailyPoints(days, '2027-10-06', 'streams', '28');
        expect([month.length, month[0]?.day, dailySummary(month).gaps]).toEqual([28, '2027-09-09', 24]);
        expect(dailyPoints([], '2027-10-06', 'streams', 'all')).toEqual([]);
        expect(dailySummary(dailyPoints(days, '2027-10-06', 'followers', 'all'))).toEqual({ min: null, max: null, gaps: 6 });
    });

    it('breaks the line at a gap and keeps a lone day visible', () => {
        expect(dailyPath(dailyPoints(days, '2027-10-06', 'streams', 'all'), 40)).toBe('M0 75 L1 50 M3 100h0 M5 0h0');
    });
});
