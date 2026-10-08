import { describe, expect, it } from 'vitest';
import { InvalidUpc } from '../../../../src/main/Domain/Catalog/Exception/InvalidUpc';
import { RELEASE_TONES, ReleaseTones } from '../../../../src/main/Domain/Catalog/ReleaseTone';
import { Upc } from '../../../../src/main/Domain/Catalog/Upc';

describe('ReleaseTone (R5)', () => {
    it('cycles through the palette in order', () => {
        expect(RELEASE_TONES).toEqual(['berry', 'honey', 'moss', 'fjord', 'heather', 'blossom', 'lichen', 'rust']);
        expect([0, 1, 7, 8, 9, 17].map((count) => ReleaseTones.next(count))).toEqual(['berry', 'honey', 'rust', 'berry', 'honey', 'honey']);
    });
});

describe('Upc (R6)', () => {
    it('accepts 12 or 13 digits and removes spaces', () => {
        expect(Upc.of('123456789012').toString()).toBe('123456789012');
        expect(Upc.of(' 0 123456 789012 ').toString()).toBe('0123456789012');
        expect(Upc.of('123456789012').equals(Upc.of('1234 5678 9012'))).toBe(true);
    });

    it.each(['12345678901', '12345678901234', '12345678901A', '1234-5678-9012', ''])('refuses %j', (raw) => {
        expect(() => Upc.of(raw)).toThrow(InvalidUpc);
    });

    it('reports the trimmed input', () => {
        expect(() => Upc.of(' 123 ')).toThrow(expect.objectContaining({ key: 'release.invalid_upc', params: { upc: '123' } }));
    });
});
