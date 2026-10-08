import { describe, expect, it } from 'vitest';
import { InvalidIsrc } from '../../../../src/main/Domain/Studio/Exception/InvalidIsrc';
import { Isrc } from '../../../../src/main/Domain/Studio/Isrc';

describe('Isrc', () => {
    it('S2 uppercases and removes hyphens and spaces', () => {
        expect(Isrc.of('FRX202612345').toString()).toBe('FRX202612345');
        expect(Isrc.of('fr-x20-26-12345').toString()).toBe('FRX202612345');
        expect(Isrc.of(' FR X20 26 12345 ').toString()).toBe('FRX202612345');
        expect(Isrc.of('QZ9AB2600001').toString()).toBe('QZ9AB2600001');
        expect(Isrc.of('fr-x20-26-12345').equals(Isrc.of('FRX202612345'))).toBe(true);
    });

    it('S2 refuses anything that is not 2 letters, 3 alphanumerics and 7 digits', () => {
        for (const raw of ['FRX20261234', 'FRX2026123456', '1RX202612345', 'FRX2026A2345', 'FR_X202612345', '']) {
            expect(() => Isrc.of(raw)).toThrow(InvalidIsrc);
        }
        try {
            Isrc.of(' nope ');
            expect.unreachable();
        } catch (error) {
            expect((error as InvalidIsrc).key).toBe('song.invalid_isrc');
            expect((error as InvalidIsrc).params).toEqual({ isrc: 'nope' });
        }
    });
});
