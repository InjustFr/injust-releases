import { describe, expect, it } from 'vitest';
import { UnknownMusicalKey } from '../../../../src/main/Domain/Studio/Exception/UnknownMusicalKey';
import { MusicalKey } from '../../../../src/main/Domain/Studio/MusicalKey';

describe('MusicalKey', () => {
    it('S2 knows the 24 major and minor keys', () => {
        const keys = MusicalKey.all().map((key) => key.toString());
        expect(keys).toHaveLength(24);
        expect(new Set(keys).size).toBe(24);
        expect(keys).toContain('C:major');
        expect(keys).toContain('C#:minor');
        expect(keys).toContain('Bb:major');
        for (const key of keys) {
            expect(MusicalKey.of(key).toString()).toBe(key);
        }
    });

    it('S2 reads the tonic and the mode', () => {
        const key = MusicalKey.of(' Eb:minor ');
        expect(key.tonic).toBe('Eb');
        expect(key.mode).toBe('minor');
        expect(key.equals(MusicalKey.of('Eb:minor'))).toBe(true);
        expect(key.equals(MusicalKey.of('Eb:major'))).toBe(false);
    });

    it('S2 refuses anything else, with the key in the error', () => {
        for (const raw of ['H:major', 'C#', 'c#:minor', 'C#:Minor', 'Db:major', 'C:major:x', '', 'D♭:major']) {
            expect(() => MusicalKey.of(raw)).toThrow(UnknownMusicalKey);
        }
        try {
            MusicalKey.of('H:major');
            expect.unreachable();
        } catch (error) {
            expect((error as UnknownMusicalKey).params).toEqual({ key: 'H:major' });
        }
    });
});
