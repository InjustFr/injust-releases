import { describe, expect, it } from 'vitest';
import { freeDays, nextFreeDay, videoDay } from './videos';

const at = (...days: number[]) => days.map((day) => ({ day, kind: null }));

describe('Series videos (R23, R24)', () => {
    it('names a day as a weekday, with its week above 7, otherwise by its rank from the first video', () => {
        expect(videoDay(4, 1, 7, '2027-07-06')).toEqual({ weekday: '2027-07-09', week: null, n: 4 });
        expect(videoDay(11, 1, 14, '2027-07-06')).toEqual({ weekday: '2027-07-16', week: 2, n: 11 });
        expect(videoDay(5, 3, 10, '2027-07-06')).toEqual({ weekday: null, week: null, n: 3 });
    });

    it('offers the free days of the period from the first video, the next one wrapping, none when full', () => {
        expect(freeDays(at(3, 4), 4)).toEqual([5, 6]);
        expect(nextFreeDay(at(1, 7), 7)).toBe(2);
        expect(nextFreeDay(at(1, 2), 2)).toBeNull();
    });
});
