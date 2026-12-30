import { describe, expect, it } from 'vitest';
import { clock, fromDecibels, levelMatch, rms, toDecibels } from './loudness';

const sine = (amplitude: number, length = 4800): Float32Array =>
    Float32Array.from({ length }, (_, index) => amplitude * Math.sin((2 * Math.PI * 440 * index) / 48_000));

describe('loudness', () => {
    it('measures the RMS of every channel together', () => {
        expect(rms([])).toBe(0);
        expect(rms([new Float32Array([1, -1, 1, -1])])).toBe(1);
        expect(rms([sine(1)])).toBeCloseTo(Math.SQRT1_2, 3);
        expect(rms([new Float32Array([1, 1]), new Float32Array([0, 0])])).toBeCloseTo(Math.SQRT1_2, 6);
    });

    it('converts between gain and decibels', () => {
        expect(toDecibels(2)).toBeCloseTo(6.02, 2);
        expect(fromDecibels(-6.0206)).toBeCloseTo(0.5, 3);
    });

    it('turns the louder slot down by the difference, rounded to a tenth of a decibel', () => {
        const mix = rms([sine(0.25)]);
        const master = rms([sine(0.5)]);
        const match = levelMatch(mix, master);
        expect(match.louder).toBe('B');
        expect(match.db).toBe(6);
        expect(match.gains.A).toBe(1);
        expect(match.gains.B).toBeCloseTo(0.5, 3);
        const reverse = levelMatch(master, mix);
        expect(reverse.louder).toBe('A');
        expect(reverse.gains.A).toBeCloseTo(0.5, 3);
    });

    it('leaves both slots alone when they are level or silent', () => {
        expect(levelMatch(0.5, 0.5)).toEqual({ louder: null, db: 0, gains: { A: 1, B: 1 } });
        expect(levelMatch(0.5, 0.5001)).toEqual({ louder: null, db: 0, gains: { A: 1, B: 1 } });
        expect(levelMatch(0, 0.5)).toEqual({ louder: null, db: 0, gains: { A: 1, B: 1 } });
    });

    it('prints a playback position as m:ss, or h:mm:ss past an hour', () => {
        expect(clock(0)).toBe('0:00');
        expect(clock(91.7)).toBe('1:31');
        expect(clock(252)).toBe('4:12');
        expect(clock(3723)).toBe('1:02:03');
        expect(clock(Number.NaN)).toBe('0:00');
    });
});
