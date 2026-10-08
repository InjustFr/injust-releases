import { describe, expect, it } from 'vitest';
import { groupByFriday, planWeekOf } from './weeks';

describe('weeks', () => {
    it('groups agenda items into weeks ending on a Friday', () => {
        const days = ['2027-07-10', '2027-07-16', '2027-07-17', '2027-07-23', '2027-07-12'];
        expect(groupByFriday(days, (day) => day)).toEqual([
            { weekEnd: '2027-07-16', items: ['2027-07-10', '2027-07-16', '2027-07-12'] },
            { weekEnd: '2027-07-23', items: ['2027-07-17', '2027-07-23'] },
        ]);
    });

    it('counts plan weeks from release day, closing each week on D’s weekday', () => {
        expect(planWeekOf(0)).toBe(0);
        expect(Object.is(planWeekOf(-3), 0)).toBe(true);
        expect(planWeekOf(-7)).toBe(-1);
        expect(planWeekOf(-70)).toBe(-10);
        expect(planWeekOf(-69)).toBe(-9);
        expect(planWeekOf(2)).toBe(1);
        expect(planWeekOf(7)).toBe(1);
        expect(planWeekOf(8)).toBe(2);
    });
});
