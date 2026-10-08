import { describe, expect, it } from 'vitest';
import { KEY_CODES, keyParts, maskDuration, normaliseIsrc, parseBpm, parseDuration } from './traits';

describe('song traits', () => {
    it('lists the 24 keys in the stored form and maps them to i18n keys', () => {
        expect(KEY_CODES).toHaveLength(24);
        expect(KEY_CODES[0]).toBe('C:major');
        expect(keyParts('C#:minor')).toEqual({ tonic: 'Cs', mode: 'minor' });
        expect(keyParts('Bb:major')).toEqual({ tonic: 'Bb', mode: 'major' });
        expect(keyParts('H:minor')).toBeNull();
        expect(keyParts('D')).toBeNull();
    });

    it('reads a duration written as m:ss or as seconds', () => {
        expect(parseDuration('')).toBeNull();
        expect(parseDuration('4:12')).toBe(252);
        expect(parseDuration('59:59')).toBe(3599);
        expect(parseDuration('45')).toBe(45);
        expect(parseDuration('4:72')).toBe('invalid');
        expect(parseDuration('four')).toBe('invalid');
    });

    it('masks the duration field as m:ss while typing', () => {
        expect(maskDuration('4')).toBe('4');
        expect(maskDuration('41')).toBe('41');
        expect(maskDuration('412')).toBe('4:12');
        expect(maskDuration('4:125')).toBe('41:25');
        expect(maskDuration('ab12')).toBe('12');
    });

    it('upper-cases an ISRC and drops its hyphens and spaces', () => {
        expect(normaliseIsrc('frx-20 2612345')).toBe('FRX202612345');
        expect(normaliseIsrc('  ')).toBeNull();
    });

    it('reads a tempo with either decimal separator', () => {
        expect(parseBpm('142')).toBe(142);
        expect(parseBpm('142,5')).toBe(142.5);
        expect(parseBpm(96)).toBe(96);
        expect(parseBpm('')).toBeNull();
        expect(parseBpm('fast')).toBeNull();
    });
});
