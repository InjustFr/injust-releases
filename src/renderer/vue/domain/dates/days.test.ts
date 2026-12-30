import { describe, expect, it } from 'vitest';
import {
    addDays,
    createDayFormat,
    daysBetween,
    fridayOnOrAfter,
    fridayOnOrBefore,
    isDay,
    isFriday,
    localToday,
    nearestFriday,
    relativeDay,
    sentenceCase,
    suggestedFriday,
    weekdayOf,
} from './days';

describe('days', () => {
    it('does calendar arithmetic across months, years and leap days', () => {
        expect(addDays('2027-07-01', 78)).toBe('2027-09-17');
        expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
        expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
        expect(addDays('1969-12-31', 1)).toBe('1970-01-01');
        expect(daysBetween('2027-07-01', '2027-09-17')).toBe(78);
        expect(daysBetween('2027-09-17', '2027-07-01')).toBe(-78);
    });

    it('validates calendar days', () => {
        expect(isDay('2027-09-17')).toBe(true);
        expect(isDay('2027-02-30')).toBe(false);
        expect(isDay('17/09/2027')).toBe(false);
    });

    it('finds Fridays, a Friday being its own week end', () => {
        expect(weekdayOf('2027-09-17')).toBe(5);
        expect(isFriday('2027-09-17')).toBe(true);
        expect(fridayOnOrAfter('2027-07-01')).toBe('2027-07-02');
        expect(fridayOnOrAfter('2027-07-02')).toBe('2027-07-02');
        expect(fridayOnOrAfter('2027-07-03')).toBe('2027-07-09');
        expect(fridayOnOrBefore('2027-09-15')).toBe('2027-09-10');
        expect(fridayOnOrBefore('2027-09-17')).toBe('2027-09-17');
    });

    it('suggests the nearest Friday', () => {
        expect(nearestFriday('2027-09-15')).toBe('2027-09-17');
        expect(nearestFriday('2027-09-13')).toBe('2027-09-10');
        expect(nearestFriday('2027-09-18')).toBe('2027-09-17');
        expect(nearestFriday('2027-09-14')).toBe('2027-09-17');
        expect(nearestFriday('2027-09-17')).toBe('2027-09-17');
    });

    it('never suggests a Friday that would make an upcoming release out (R3)', () => {
        expect(suggestedFriday('2026-10-12', '2026-10-10', 'before')).toBe('2026-10-16');
        expect(suggestedFriday('2026-10-12', '2026-10-09', 'before')).toBe('2026-10-16');
        expect(suggestedFriday('2026-10-12', '2026-10-08', 'before')).toBe('2026-10-09');
        expect(suggestedFriday('2026-10-13', '2026-10-10', 'nearest')).toBe('2026-10-16');
        expect(suggestedFriday('2026-10-12', '2026-10-08', 'nearest')).toBe('2026-10-09');
        expect(suggestedFriday('2026-10-07', '2026-10-10', 'before')).toBe('2026-10-02');
        expect(suggestedFriday('2026-10-07', '2026-10-10', 'nearest')).toBe('2026-10-09');
        expect(suggestedFriday('2026-10-10', '2026-10-10', 'before')).toBe('2026-10-09');
    });

    it('reads the local day of a date', () => {
        expect(localToday(new Date(2026, 9, 8, 23, 59))).toBe('2026-10-08');
    });

    it('describes a day relative to today', () => {
        expect(relativeDay('2027-06-18', '2027-07-01', true)).toEqual({ kind: 'late', days: 13 });
        expect(relativeDay('2027-07-01', '2027-07-01', false)).toEqual({ kind: 'today' });
        expect(relativeDay('2027-07-02', '2027-07-01', false)).toEqual({ kind: 'tomorrow' });
        expect(relativeDay('2027-07-09', '2027-07-01', false)).toEqual({ kind: 'in', days: 8 });
        expect(relativeDay('2027-06-30', '2027-07-01', false)).toEqual({ kind: 'yesterday' });
    });
});

describe('day formats', () => {
    const en = createDayFormat('en');
    const fr = createDayFormat('fr');

    it('writes short days without the year of today, and with any other year', () => {
        expect(en.day('2027-07-30', '2027-07-01')).toBe('Fri 30 Jul');
        expect(en.day('2027-09-17', '2027-07-01')).toBe('Fri 17 Sep');
        expect(en.day('2028-01-07', '2027-07-01')).toBe('Fri 7 Jan 2028');
        expect(fr.day('2027-07-30', '2027-07-01')).toBe('ven. 30 juil.');
    });

    it('writes days with their year, full dates and months', () => {
        expect(en.dayYear('2027-09-17')).toBe('Fri 17 Sep 2027');
        expect(fr.dayYear('2027-09-17')).toBe('ven. 17 sept. 2027');
        expect(en.longDate('2027-09-17')).toBe('Friday 17 September 2027');
        expect(fr.longDate('2027-09-17')).toBe('vendredi 17 septembre 2027');
        expect(en.monthYear('2027-09-17')).toBe('Sep 2027');
        expect(fr.monthYear('2027-09-17')).toBe('sept. 2027');
        expect(en.weekday('2027-09-15')).toBe('Wednesday');
        expect(fr.weekday('2027-09-15')).toBe('mercredi');
    });

    it('starts a sentence with a capital, as French dates do not', () => {
        expect(sentenceCase(fr.longDate('2027-07-01'))).toBe('Jeudi 1 juillet 2027');
        expect(sentenceCase(en.longDate('2027-07-01'))).toBe('Thursday 1 July 2027');
        expect(sentenceCase('')).toBe('');
    });

    it('joins names and formats numbers in each language', () => {
        expect(en.list(['A', 'B', 'C'])).toBe('A, B and C');
        expect(fr.list(['A', 'B', 'C'])).toBe('A, B et C');
        expect(en.number(5.8, 1)).toBe('5.8');
        expect(fr.number(5.8, 1)).toBe('5,8');
        expect(en.percent(88)).toBe('88%');
        expect(fr.percent(88)).toBe('88\u00a0%');
        expect(fr.number(1204)).toBe('1\u00a0204');
        expect(en.number(1204)).toBe('1,204');
        expect(en.listParts(['A', 'B'])).toEqual([
            { type: 'element', value: 'A', index: 0 },
            { type: 'literal', value: ' and ', index: null },
            { type: 'element', value: 'B', index: 1 },
        ]);
    });
});
