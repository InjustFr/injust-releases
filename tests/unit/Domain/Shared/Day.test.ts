import { describe, expect, it } from 'vitest';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { InvalidDay } from '../../../../src/main/Domain/Shared/Exception/InvalidDay';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';

describe('Day', () => {
    it('parses strict ISO days and refuses impossible or loose ones', () => {
        expect(Day.of('2026-10-08').toString()).toBe('2026-10-08');
        expect(Day.of('2028-02-29').toString()).toBe('2028-02-29');
        for (const raw of ['2026-02-30', '2026-2-3', '2026-13-01', '2027-02-29', '', '2026-10-08T00:00:00Z']) {
            expect(() => Day.of(raw)).toThrow(InvalidDay);
        }
    });

    it('carries the refused day for the translation', () => {
        try {
            Day.of('2026-02-30');
            expect.unreachable();
        } catch (error) {
            expect(error).toBeInstanceOf(InvalidDay);
            expect((error as InvalidDay).key).toBe('shared.invalid_day');
            expect((error as InvalidDay).params).toEqual({ day: '2026-02-30' });
        }
    });

    it('reads the calendar day of an instant in a time zone around midnight', () => {
        const instant = Instant.of('2026-10-07T22:30:00Z');
        expect(Day.at(instant, 'Europe/Paris').toString()).toBe('2026-10-08');
        expect(Day.at(instant, 'America/Los_Angeles').toString()).toBe('2026-10-07');
        expect(Day.at(Instant.of('2026-10-08T10:59:00Z'), 'Pacific/Auckland').toString()).toBe('2026-10-08');
        expect(Day.at(Instant.of('2026-10-08T11:00:00Z'), 'Pacific/Auckland').toString()).toBe('2026-10-09');
        expect(Day.at(Instant.of('2026-10-08T06:59:00Z'), 'America/Los_Angeles').toString()).toBe('2026-10-07');
    });

    it('adds days across months and years', () => {
        expect(Day.of('2026-01-31').plus(1).toString()).toBe('2026-02-01');
        expect(Day.of('2026-12-31').plus(1).toString()).toBe('2027-01-01');
        expect(Day.of('2027-03-01').plus(-1).toString()).toBe('2027-02-28');
        expect(Day.of('2027-09-17').plus(-49).toString()).toBe('2027-07-30');
    });

    it('counts days across a daylight saving change', () => {
        expect(Day.of('2026-10-24').daysUntil(Day.of('2026-10-26'))).toBe(2);
        expect(Day.of('2026-10-26').daysUntil(Day.of('2026-10-24'))).toBe(-2);
    });

    it('compares days', () => {
        const day = Day.of('2026-10-08');
        expect(day.isBefore(Day.of('2026-10-09'))).toBe(true);
        expect(day.isAfter(Day.of('2026-10-07'))).toBe(true);
        expect(day.equals(Day.of('2026-10-08'))).toBe(true);
        expect(day.isBefore(day)).toBe(false);
    });

    it('knows ISO weekdays and Fridays', () => {
        expect(Day.of('2026-10-05').isoWeekday()).toBe(1);
        expect(Day.of('2026-10-08').isoWeekday()).toBe(4);
        expect(Day.of('2026-10-11').isoWeekday()).toBe(7);
        expect(Day.of('2027-01-01').isFriday()).toBe(true);
        expect(Day.of('2027-09-17').isFriday()).toBe(true);
        expect(Day.of('2026-10-08').isFriday()).toBe(false);
    });

    it('finds the Friday on or before a day', () => {
        expect(Day.of('2027-08-27').fridayOnOrBefore().toString()).toBe('2027-08-27');
        expect(Day.of('2027-08-26').fridayOnOrBefore().toString()).toBe('2027-08-20');
        expect(Day.of('2027-08-29').fridayOnOrBefore().toString()).toBe('2027-08-27');
    });

    it('finds the Friday that ends the week of a day', () => {
        expect(Day.of('2026-10-08').fridayOnOrAfter().toString()).toBe('2026-10-09');
        expect(Day.of('2026-10-09').fridayOnOrAfter().toString()).toBe('2026-10-09');
        expect(Day.of('2026-10-10').fridayOnOrAfter().toString()).toBe('2026-10-16');
        expect(Day.of('2026-10-11').fridayOnOrAfter().toString()).toBe('2026-10-16');
    });

    it('refuses fractional day offsets', () => {
        expect(() => Day.of('2026-10-08').plus(0.5)).toThrow(RangeError);
    });
});
