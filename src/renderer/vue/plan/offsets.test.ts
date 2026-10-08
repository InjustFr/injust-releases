import { describe, expect, it } from 'vitest';
import { offsetLabel, weekOffsets } from './offsets';

describe('plan offsets', () => {
    it('labels days before, on and after release day', () => {
        expect(offsetLabel(-70)).toEqual({ key: 'plan.offset.before', n: 70 });
        expect(offsetLabel(0)).toEqual({ key: 'plan.offset.day', n: 0 });
        expect(offsetLabel(28)).toEqual({ key: 'plan.offset.after', n: 28 });
    });

    it('offers whole weeks from 16 before to 8 after release day, dated when D is set', () => {
        const offsets = weekOffsets('2027-09-17');
        expect(offsets).toHaveLength(25);
        expect(offsets[0]).toEqual({ weeks: -16, offsetDays: -112, day: '2027-05-28' });
        expect(offsets.find((offset) => offset.weeks === -5)?.day).toBe('2027-08-13');
        expect(offsets.find((offset) => offset.weeks === 0)).toEqual({ weeks: 0, offsetDays: 0, day: '2027-09-17' });
        expect(offsets.at(-1)).toEqual({ weeks: 8, offsetDays: 56, day: '2027-11-12' });
        expect(weekOffsets(null).every((offset) => offset.day === null)).toBe(true);
    });
});
