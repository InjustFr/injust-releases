import { describe, expect, it } from 'vitest';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { StatValues } from '../../../../src/main/Domain/Stats/StatValues';

describe('StatValues (N4)', () => {
    it.each([
        ['1234', 1234],
        ['1 234', 1234],
        ['1,234', 1234],
        ['1.234', 1234],
        ['1 234', 1234],
        ['1 234', 1234],
        ['0', 0],
    ])('reads the count %s as %i', (raw, value) => {
        expect(StatValues.integer(raw)).toEqual({ value, unreadable: false });
    });

    it.each(['', '-', '—', 'n/a', 'N/A', '  '])('reads %j as unknown, never 0', (raw) => {
        expect(StatValues.integer(raw)).toEqual({ value: null, unreadable: false });
    });

    it.each(['-5', 'abc', '12a', '1e3'])('reads %s as unknown and counts it as unreadable', (raw) => {
        expect(StatValues.integer(raw)).toEqual({ value: null, unreadable: true });
    });

    it('reads a decimal comma only in a semicolon file', () => {
        expect(StatValues.decimal('3,5', true).value).toBe(3.5);
        expect(StatValues.decimal('1.234,5', true).value).toBe(1234.5);
        expect(StatValues.decimal('41.2087', false).value).toBe(41.2087);
        expect(StatValues.decimal('3,5', false).value).toBe(35);
        expect(StatValues.decimal('1,234.5', false).value).toBe(1234.5);
        expect(StatValues.decimal('n/a', false)).toEqual({ value: null, unreadable: false });
    });

    it('reads ISO days and Meta dates, with two-digit years as 20YY', () => {
        expect(StatValues.iso('2026-07-10')?.toString()).toBe('2026-07-10');
        expect(StatValues.iso('2026-02-30')).toBeNull();
        expect(StatValues.metaParts('11/07/2025 08:52')).toEqual({ first: 11, second: 7, year: 2025, time: '08:52' });
        expect(StatValues.metaParts('9/29/25 10:00')).toEqual({ first: 9, second: 29, year: 2025, time: '10:00' });
        const parts = StatValues.metaParts('07/10/2026 9:05');
        expect(parts === null ? null : StatValues.meta(parts, false)?.day.toString()).toBe('2026-07-10');
        expect(parts === null ? null : StatValues.meta(parts, true)?.day.toString()).toBe('2026-10-07');
        expect(parts === null ? null : StatValues.meta(parts, true)?.time).toBe('09:05');
    });

    it('reads YouTube’s English and French dates', () => {
        expect(StatValues.named('Jan 15, 2026')?.toString()).toBe('2026-01-15');
        expect(StatValues.named('Jul 8, 2026')?.toString()).toBe('2026-07-08');
        expect(StatValues.named('10 juil. 2026')?.toString()).toBe('2026-07-10');
        expect(StatValues.named('1er août 2026')?.toString()).toBe('2026-08-01');
        expect(StatValues.named('Smarch 3, 2026')).toBeNull();
    });

    it('gives TikTok’s yearless days the year of their reference day, minus one when they would come after it', () => {
        expect(StatValues.yearless('July 16', Day.of('2026-09-28'))?.toString()).toBe('2026-07-16');
        expect(StatValues.yearless('December 30', Day.of('2027-01-03'))?.toString()).toBe('2026-12-30');
        expect(StatValues.yearless('January 2', Day.of('2027-01-03'))?.toString()).toBe('2027-01-02');
        expect(StatValues.yearless('16 juillet', Day.of('2026-09-28'))?.toString()).toBe('2026-07-16');
        expect(StatValues.yearless('February 29', Day.of('2028-03-01'))?.toString()).toBe('2028-02-29');
        expect(StatValues.yearless('February 29', Day.of('2027-03-01'))).toBeNull();
        expect(StatValues.yearless('Smarch 3', Day.of('2027-03-01'))).toBeNull();
    });
});
