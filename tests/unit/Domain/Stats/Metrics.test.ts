import { describe, expect, it } from 'vitest';
import { Metrics } from '../../../../src/main/Domain/Stats/Metrics';

describe('Metrics (N4)', () => {
    it('keeps known keys in a fixed order, null for unknown, and refuses negative or non-finite values', () => {
        expect(Metrics.of({ shares: 2, views: null }).toJson()).toBe('{"views":null,"shares":2}');
        expect(() => Metrics.of({ views: -1 })).toThrow(RangeError);
        expect(() => Metrics.of({ views: Number.NaN })).toThrow(RangeError);
        expect(Metrics.fromJson('{"views":3,"unknown_key":4}').toRecord()).toEqual({ views: 3 });
        expect(() => Metrics.fromJson('[1]')).toThrow(RangeError);
    });

    it('sums known values, keeps unknown when every value is unknown', () => {
        const sum = Metrics.sum([Metrics.of({ views: 3, saves: null }), Metrics.of({ views: 4, saves: null, shares: 1 })]);
        expect(sum.toRecord()).toEqual({ views: 7, shares: 1, saves: null });
        expect(Metrics.sum([]).isEmpty()).toBe(true);
        expect(Metrics.sum([Metrics.of({ watch_hours: 0.1 }), Metrics.of({ watch_hours: 0.2 })]).get('watch_hours')).toBe(0.3);
    });
});
