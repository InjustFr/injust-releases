import { describe, expect, it } from 'vitest';
import { translateError, type Translator } from './translateError';

const KNOWN: Record<string, string> = {
    'errors.shared.unexpected': 'Something went wrong. Try again.',
    'errors.shared.invalid_day': '“{day}” is not a valid date.',
    'validation.too_long': 'Too long.',
};

const translator: Translator = {
    te: (key) => key in KNOWN,
    t: (key, params = {}) =>
        (KNOWN[key] ?? key).replace(/\{(\w+)\}/g, (_, name: string) => {
            const value = params[name];
            return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
        }),
};

describe('translateError', () => {
    it('translates a domain key with its params', () => {
        expect(translateError({ type: 'shared.invalid_day', params: { day: '2026-02-30' }, violations: [] }, translator)).toBe(
            '“2026-02-30” is not a valid date.',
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
