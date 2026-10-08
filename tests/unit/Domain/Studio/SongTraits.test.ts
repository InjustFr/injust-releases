import { describe, expect, it } from 'vitest';
import { InvalidBpm } from '../../../../src/main/Domain/Studio/Exception/InvalidBpm';
import { InvalidDuration } from '../../../../src/main/Domain/Studio/Exception/InvalidDuration';
import { MusicalKey } from '../../../../src/main/Domain/Studio/MusicalKey';
import { SongTraits, type SongTraitsInput } from '../../../../src/main/Domain/Studio/SongTraits';

const traits = (input: Partial<SongTraitsInput>): SongTraits =>
    SongTraits.of({ bpm: null, key: null, tuning: null, durationSeconds: null, ...input });

describe('SongTraits', () => {
    it('S2 keeps every trait optional', () => {
        expect(traits({})).toEqual(SongTraits.none());
    });

    it('S2 accepts a tempo of 20 to 400 BPM, rounded to 2 decimals', () => {
        expect(traits({ bpm: 20 }).bpm).toBe(20);
        expect(traits({ bpm: 400 }).bpm).toBe(400);
        expect(traits({ bpm: 142.456 }).bpm).toBe(142.46);
        expect(traits({ bpm: 87.5 }).bpm).toBe(87.5);
        for (const bpm of [19.99, 400.01, 0, -120, Number.NaN, Number.POSITIVE_INFINITY]) {
            expect(() => traits({ bpm })).toThrow(InvalidBpm);
        }
    });

    it('S2 carries the refused tempo for the translation', () => {
        try {
            traits({ bpm: 401 });
            expect.unreachable();
        } catch (error) {
            expect((error as InvalidBpm).key).toBe('song.invalid_bpm');
            expect((error as InvalidBpm).params).toEqual({ bpm: 401 });
        }
    });

    it('S2 accepts a whole duration of 1 to 5999 seconds', () => {
        expect(traits({ durationSeconds: 1 }).durationSeconds).toBe(1);
        expect(traits({ durationSeconds: 5999 }).durationSeconds).toBe(5999);
        for (const durationSeconds of [0, 6000, 252.5, -3]) {
            expect(() => traits({ durationSeconds })).toThrow(InvalidDuration);
        }
    });

    it('S2 trims the tuning to 40 characters and clears it when blank', () => {
        expect(traits({ tuning: '  Half-step down ' }).tuning).toBe('Half-step down');
        expect(traits({ tuning: '   ' }).tuning).toBeNull();
        expect(traits({ tuning: 'x'.repeat(45) }).tuning).toHaveLength(40);
    });

    it('S2 keeps the key it is given', () => {
        expect(traits({ key: MusicalKey.of('C#:minor') }).key?.toString()).toBe('C#:minor');
    });
});
