import { describe, expect, it } from 'vitest';
import { groupByFriday } from './weeks';

describe('weeks', () => {
    it('groups agenda items into weeks ending on a Friday', () => {
        const days = ['2027-07-10', '2027-07-16', '2027-07-17', '2027-07-23', '2027-07-12'];
        expect(groupByFriday(days, (day) => day)).toEqual([
            { weekEnd: '2027-07-16', items: ['2027-07-10', '2027-07-16', '2027-07-12'] },
            { weekEnd: '2027-07-23', items: ['2027-07-17', '2027-07-23'] },
        ]);
    });
});
