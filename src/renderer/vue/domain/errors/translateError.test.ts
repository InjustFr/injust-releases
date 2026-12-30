import { describe, expect, it } from 'vitest';
import { createDayFormat } from '../dates/days';
import { translateError, type Translator } from './translateError';

const KNOWN: Record<string, string> = {
    'errors.shared.unexpected': 'Something went wrong. Try again.',
    'errors.shared.invalid_day': '“{day}” is not a valid date.',
    'errors.release.single_not_before_parent': '“{single}” must come out before “{parent}” ({day}).',
    'errors.release.single_shifted_into_past': 'Moving the singles too would put “{single}” on {day}, which is not after today.',
    'validation.too_long': 'Too long.',
};

const english = createDayFormat('en');

const translator: Translator = {
    te: (key) => key in KNOWN,
    t: (key, params = {}) =>
        (KNOWN[key] ?? key).replace(/\{(\w+)\}/g, (_, name: string) => {
            const value = params[name];
            return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
        }),
    day: (iso) => english.dayYear(iso),
};

describe('translateError', () => {
    it('translates a domain key with its params', () => {
        expect(translateError({ type: 'shared.invalid_day', params: { day: '2026-02-30' }, violations: [] }, translator)).toBe(
            '“2026-02-30” is not a valid date.',
        );
    });

    it('writes a domain day as a date, never as an ISO string', () => {
        expect(
            translateError(
                {
                    type: 'release.single_not_before_parent',
                    params: { single: 'Life’s So Fucked Up', parent: 'Untitled EP', day: '2027-07-30' },
                    violations: [],
                },
                translator,
            ),
        ).toBe('“Life’s So Fucked Up” must come out before “Untitled EP” (Fri 30 Jul 2027).');
        expect(
            translateError(
                { type: 'release.single_shifted_into_past', params: { single: 'Break Me', day: '2026-10-08' }, violations: [] },
                translator,
            ),
        ).toBe('Moving the singles too would put “Break Me” on Thu 8 Oct 2026, which is not after today.');
    });

    it('keeps the raw text of an invalid day, which is what Louis typed', () => {
        expect(translateError({ type: 'shared.invalid_day', params: { day: '2027-07-30' }, violations: [] }, translator)).toBe(
            '“2027-07-30” is not a valid date.',
        );
    });

    it('falls back to the unexpected message for an unknown key', () => {
        expect(translateError({ type: 'release.from_mars', params: {}, violations: [] }, translator)).toBe(
            'Something went wrong. Try again.',
        );
    });

    it('translates the first violation of a validation error', () => {
        expect(translateError({ type: 'validation', params: {}, violations: [{ path: 'title', key: 'too_long' }] }, translator)).toBe(
            'Too long.',
        );
        expect(translateError({ type: 'validation', params: {}, violations: [] }, translator)).toBe('Something went wrong. Try again.');
    });
});
