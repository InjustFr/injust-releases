import { describe, expect, it } from 'vitest';
import { formatShare, parseShare, sharesFor, shareTotal } from './shares';

describe('PHONO shares (U8)', () => {
    it('reads a share in hundredths, with a point or a comma', () => {
        expect(parseShare('50')).toBe(5000);
        expect(parseShare('33.34')).toBe(3334);
        expect(parseShare('33,3')).toBe(3330);
        expect(parseShare(' 100 % ')).toBe(10000);
        expect(parseShare('')).toBeNull();
        expect(parseShare('0')).toBe('invalid');
        expect(parseShare('100.01')).toBe('invalid');
        expect(parseShare('12.345')).toBe('invalid');
        expect(parseShare('abc')).toBe('invalid');
    });

    it('writes a share with a point and two decimals (U14)', () => {
        expect(formatShare(10000)).toBe('100.00');
        expect(formatShare(3333)).toBe('33.33');
    });

    it('totals the shares and says when they make exactly 100 %', () => {
        expect(shareTotal(['34', '33', '33'])).toEqual({ bp: 10000, complete: true, any: true });
        expect(shareTotal(['50', '40'])).toEqual({ bp: 9000, complete: false, any: true });
        expect(shareTotal(['50', ''])).toEqual({ bp: 5000, complete: false, any: true });
        expect(shareTotal(['', ''])).toEqual({ bp: 0, complete: false, any: false });
    });

    it('gives a lone writer 100.00 % when shares are on and nothing is typed', () => {
        expect(sharesFor([''], true)).toEqual([10000]);
        expect(sharesFor(['50', '50'], true)).toEqual([5000, 5000]);
        expect(sharesFor(['50', ''], true)).toEqual([5000, null]);
        expect(sharesFor(['50', 'x'], true)).toBe('invalid');
        expect(sharesFor(['50', '50'], false)).toEqual([null, null]);
    });
});
