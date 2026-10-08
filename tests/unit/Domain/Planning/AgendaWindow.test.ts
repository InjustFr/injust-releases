import { describe, expect, it } from 'vitest';
import { AgendaWindow } from '../../../../src/main/Domain/Planning/AgendaWindow';
import { Day } from '../../../../src/main/Domain/Shared/Day';

const day = (iso: string): Day => Day.of(iso);
const bucket = (deadline: string, today: string): string => AgendaWindow.bucket(day(deadline), day(today));

describe('AgendaWindow (D3, D4 with weeks ending on Friday)', () => {
    it.each([
        ['2026-10-05', 'Mon', '2026-10-09', '2026-10-16'],
        ['2026-10-06', 'Tue', '2026-10-09', '2026-10-16'],
        ['2026-10-07', 'Wed', '2026-10-09', '2026-10-16'],
        ['2026-10-08', 'Thu', '2026-10-09', '2026-10-16'],
        ['2026-10-09', 'Fri', '2026-10-09', '2026-10-16'],
        ['2026-10-10', 'Sat', '2026-10-16', '2026-10-23'],
        ['2026-10-11', 'Sun', '2026-10-16', '2026-10-23'],
    ])('on %s (%s) this week ends on %s and next week on %s', (today, _weekday, weekEnd, nextWeekEnd) => {
        expect(AgendaWindow.weekEnd(day(today)).toString()).toBe(weekEnd);
        expect(AgendaWindow.nextWeekEnd(day(today)).toString()).toBe(nextWeekEnd);
        expect(bucket(day(today).plus(-1).toString(), today)).toBe('overdue');
        expect(bucket(today, today)).toBe('thisWeek');
        expect(bucket(weekEnd, today)).toBe('thisWeek');
        expect(bucket(day(weekEnd).plus(1).toString(), today)).toBe('nextWeek');
        expect(bucket(nextWeekEnd, today)).toBe('nextWeek');
        expect(bucket(day(nextWeekEnd).plus(1).toString(), today)).toBe('later');
        expect(bucket(day(today).plus(56).toString(), today)).toBe('later');
        expect(bucket(day(today).plus(57).toString(), today)).toBe('beyond');
    });

    it('a Friday is the end of its own week', () => {
        expect(bucket('2026-10-09', '2026-10-09')).toBe('thisWeek');
        expect(bucket('2026-10-10', '2026-10-09')).toBe('nextWeek');
        expect(bucket('2026-10-16', '2026-10-09')).toBe('nextWeek');
        expect(bucket('2026-10-17', '2026-10-09')).toBe('later');
    });

    it('a Saturday starts a new week that ends on the next Friday', () => {
        expect(bucket('2026-10-16', '2026-10-10')).toBe('thisWeek');
        expect(bucket('2026-10-17', '2026-10-10')).toBe('nextWeek');
        expect(bucket('2026-10-09', '2026-10-10')).toBe('overdue');
    });

    it('crosses the year boundary', () => {
        expect(AgendaWindow.weekEnd(day('2026-12-26')).toString()).toBe('2027-01-01');
        expect(AgendaWindow.weekEnd(day('2026-12-31')).toString()).toBe('2027-01-01');
        expect(AgendaWindow.nextWeekEnd(day('2026-12-31')).toString()).toBe('2027-01-08');
        expect(AgendaWindow.horizon(day('2026-12-31')).toString()).toBe('2027-02-25');
        expect(bucket('2027-01-01', '2026-12-31')).toBe('thisWeek');
        expect(bucket('2027-01-02', '2026-12-31')).toBe('nextWeek');
        expect(bucket('2026-12-30', '2026-12-31')).toBe('overdue');
        expect(bucket('2027-02-25', '2026-12-31')).toBe('later');
        expect(bucket('2027-02-26', '2026-12-31')).toBe('beyond');
    });

    it('is not shifted by daylight saving changes', () => {
        expect(AgendaWindow.weekEnd(day('2027-03-27')).toString()).toBe('2027-04-02');
        expect(bucket('2027-04-02', '2027-03-27')).toBe('thisWeek');
        expect(bucket('2027-04-03', '2027-03-27')).toBe('nextWeek');
        expect(AgendaWindow.weekEnd(day('2026-10-24')).toString()).toBe('2026-10-30');
        expect(bucket('2026-10-30', '2026-10-24')).toBe('thisWeek');
        expect(bucket('2026-10-31', '2026-10-24')).toBe('nextWeek');
        expect(AgendaWindow.horizon(day('2026-10-24')).toString()).toBe('2026-12-19');
    });

    it('counts the leap day', () => {
        expect(AgendaWindow.weekEnd(day('2028-02-26')).toString()).toBe('2028-03-03');
        expect(bucket('2028-02-29', '2028-02-26')).toBe('thisWeek');
        expect(AgendaWindow.horizon(day('2028-02-01')).toString()).toBe('2028-03-28');
    });
});
