import { describe, expect, it } from 'vitest';
import { barcode, BARCODE_MODULES, type Bar } from './barcode';

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

function modules(bars: readonly Bar[]): string {
    const cells = Array.from({ length: BARCODE_MODULES }, () => '0');
    for (const bar of bars) {
        for (let x = bar.x; x < bar.x + bar.width; x += 1) {
            cells[x] = '1';
        }
    }
    return cells.join('');
}

function decode(bars: readonly Bar[]): string {
    const all = modules(bars);
    const left = Array.from({ length: 6 }, (_, index) => all.slice(3 + index * 7, 10 + index * 7));
    const right = Array.from({ length: 6 }, (_, index) => all.slice(50 + index * 7, 57 + index * 7));
    const parity = left.map((code) => (L.includes(code) ? 'L' : 'G')).join('');
    const first = PARITY.indexOf(parity);
    const leftDigits = left.map((code) => (L.includes(code) ? L.indexOf(code) : G.indexOf(code)));
    const rightDigits = right.map((code) => R.indexOf(code));
    return [first, ...leftDigits, ...rightDigits].join('');
}

describe('barcode', () => {
    it('encodes an EAN-13 that decodes back to its digits, with guards at both ends and the centre', () => {
        const code = barcode('4006381333931');
        expect(code?.format).toBe('ean13');
        const bars = code?.bars ?? [];
        expect(decode(bars)).toBe('4006381333931');
        const all = modules(bars);
        expect([all.slice(0, 3), all.slice(45, 50), all.slice(92)]).toEqual(['101', '01010', '101']);
        expect(bars.filter((bar) => bar.guard)).toHaveLength(6);
        expect(code?.groups).toEqual(['4', '006381', '333931']);
    });

    it('encodes a UPC-A as the EAN-13 with a leading zero and groups it 1-5-5-1', () => {
        const code = barcode('036000291452');
        expect(code?.format).toBe('upca');
        expect(decode(code?.bars ?? [])).toBe('0036000291452');
        expect(code?.groups).toEqual(['0', '36000', '29145', '2']);
    });

    it('ignores spaces and refuses anything but 12 or 13 digits', () => {
        expect(barcode('0 36000 29145 2')?.format).toBe('upca');
        expect(barcode('12345')).toBeNull();
        expect(barcode('40063813339310')).toBeNull();
        expect(barcode('40063813339a1')).toBeNull();
    });
});
