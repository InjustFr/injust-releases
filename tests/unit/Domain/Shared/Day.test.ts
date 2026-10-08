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

    it('reads the local day on both sides of the daylight saving changes', () => {
        const at = (iso: string, zone = 'Europe/Paris'): string => Day.at(Instant.of(iso), zone).toString();
        expect(at('2026-10-24T21:59:59Z')).toBe('2026-10-24');
        expect(at('2026-10-24T22:00:00Z')).toBe('2026-10-25');
        expect(at('2026-10-25T00:30:00Z')).toBe('2026-10-25');
        expect(at('2026-10-25T01:30:00Z')).toBe('2026-10-25');
        expect(at('2026-10-25T22:59:59Z')).toBe('2026-10-25');
        expect(at('2026-10-25T23:00:00Z')).toBe('2026-10-26');
        expect(at('2027-03-27T22:59:59Z')).toBe('2027-03-27');
        expect(at('2027-03-27T23:00:00Z')).toBe('2027-03-28');
        expect(at('2027-03-28T21:59:59Z')).toBe('2027-03-28');
        expect(at('2027-03-28T22:00:00Z')).toBe('2027-03-29');
        expect(at('2026-11-01T06:59:59Z', 'America/Los_Angeles')).toBe('2026-10-31');
        expect(at('2026-11-01T07:00:00Z', 'America/Los_Angeles')).toBe('2026-11-01');
        expect(at('2026-11-02T07:59:59Z', 'America/Los_Angeles')).toBe('2026-11-01');
        expect(at('2026-11-02T08:00:00Z', 'America/Los_Angeles')).toBe('2026-11-02');
    });

    it('reads the local day around the new year in every direction from UTC', () => {
        const at = (iso: string, zone: string): string => Day.at(Instant.of(iso), zone).toString();
        expect(at('2026-12-31T22:59:59Z', 'Europe/Paris')).toBe('2026-12-31');
        expect(at('2026-12-31T23:00:00Z', 'Europe/Paris')).toBe('2027-01-01');
        expect(at('2027-01-01T04:59:59Z', 'America/New_York')).toBe('2026-12-31');
        expect(at('2027-01-01T05:00:00Z', 'America/New_York')).toBe('2027-01-01');
        expect(at('2026-12-31T10:59:59Z', 'Pacific/Auckland')).toBe('2026-12-31');
        expect(at('2026-12-31T11:00:00Z', 'Pacific/Auckland')).toBe('2027-01-01');
        expect(at('2026-12-31T23:59:59Z', 'UTC')).toBe('2026-12-31');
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
        expect(Day.of('2027-03-27').daysUntil(Day.of('2027-03-29'))).toBe(2);
        expect(Day.of('2026-11-01').daysUntil(Day.of('2026-11-02'))).toBe(1);
        expect(Day.of('2027-03-26').plus(7).toString()).toBe('2027-04-02');
        expect(Day.of('2026-10-30').plus(-7).toString()).toBe('2026-10-23');
    });

    it('counts days across year boundaries and leap days', () => {
        expect(Day.of('2026-12-31').daysUntil(Day.of('2027-01-01'))).toBe(1);
        expect(Day.of('2027-01-08').plus(-56).toString()).toBe('2026-11-13');
        expect(Day.of('2026-01-01').daysUntil(Day.of('2027-01-01'))).toBe(365);
        expect(Day.of('2028-01-01').daysUntil(Day.of('2029-01-01'))).toBe(366);
        expect(Day.of('2028-02-28').daysUntil(Day.of('2028-03-01'))).toBe(2);
        expect(Day.of('2028-03-03').plus(-7).toString()).toBe('2028-02-25');
        expect(Day.of('2028-03-07').plus(-7).toString()).toBe('2028-02-29');
        expect(Day.of('1999-12-31').plus(1).toString()).toBe('2000-01-01');
        expect(Day.of('1969-12-31').plus(1).toString()).toBe('1970-01-01');
        expect(Day.of('1969-12-31').isoWeekday()).toBe(3);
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

    it('finds Fridays across the year boundary', () => {
        expect(Day.of('2026-12-26').fridayOnOrAfter().toString()).toBe('2027-01-01');
        expect(Day.of('2027-01-07').fridayOnOrBefore().toString()).toBe('2027-01-01');
        expect(Day.of('2026-12-31').fridayOnOrBefore().toString()).toBe('2026-12-25');
        expect(Day.of('2028-02-26').fridayOnOrAfter().toString()).toBe('2028-03-03');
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
