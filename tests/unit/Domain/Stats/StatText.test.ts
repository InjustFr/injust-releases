import { describe, expect, it } from 'vitest';
import { StatText } from '../../../../src/main/Domain/Stats/StatText';

const bytes = (...values: number[]): Uint8Array => Uint8Array.from(values);

describe('StatText (N2)', () => {
    it('reads a UTF-8 byte-order mark and drops it', () => {
        expect(StatText.decode(Uint8Array.from([0xef, 0xbb, 0xbf, ...Buffer.from('date,streams')]))).toEqual({
            text: 'date,streams',
            encodingNote: null,
        });
    });

    it('reads UTF-16 LE and BE with their byte-order marks', () => {
        expect(StatText.decode(Uint8Array.from([0xff, 0xfe, ...Buffer.from('Néon', 'utf16le')])).text).toBe('Néon');
        const be = Buffer.from('Néon', 'utf16le').swap16();
        expect(StatText.decode(Uint8Array.from([0xfe, 0xff, ...be])).text).toBe('Néon');
    });

    it('falls back to Western (Windows-1252) when the bytes are not UTF-8, and says so', () => {
        expect(StatText.decode(bytes(0x4e, 0xe9, 0x6f, 0x6e, 0x20, 0x80))).toEqual({ text: 'Néon €', encodingNote: 'western' });
        expect(StatText.decode(Buffer.from('Néon')).encodingNote).toBeNull();
    });

    it('takes the most frequent delimiter of the header line outside quotes, ties to the comma', () => {
        expect(StatText.delimiter('a;b;c\n1,2;3;4')).toBe(';');
        expect(StatText.delimiter('a\tb\tc')).toBe('\t');
        expect(StatText.delimiter('"a;b;c",d')).toBe(',');
        expect(StatText.delimiter('a;b,c')).toBe(',');
        expect(StatText.delimiter('single')).toBe(',');
    });

    it('parses RFC 4180: quoted commas, doubled quotes, line breaks, CRLF, ragged rows and blank lines', () => {
        const text = 'a,b,c\r\n"x, y","say ""hi""","two\nlines"\r\n\r\n1,2\n3,4,5,6\n';
        expect(StatText.rows(text, ',')).toEqual([
            ['a', 'b', 'c'],
            ['x, y', 'say "hi"', 'two\nlines'],
            ['1', '2'],
            ['3', '4', '5', '6'],
        ]);
        expect(StatText.rows('a;b\n1;2', ';')).toEqual([
            ['a', 'b'],
            ['1', '2'],
        ]);
        expect(StatText.rows('a,b\r1,2', ',')).toEqual([
            ['a', 'b'],
            ['1', '2'],
        ]);
    });
});
