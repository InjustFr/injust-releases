import { STATS_COLUMNS_MAX, STATS_FIELD_MAX } from '../../../../src/main/Domain/Stats/StatLimits';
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
        expect(StatText.rows(text, ',').rows).toEqual([
            ['a', 'b', 'c'],
            ['x, y', 'say "hi"', 'two\nlines'],
            ['1', '2'],
            ['3', '4', '5', '6'],
        ]);
        expect(StatText.rows('a;b\n1;2', ';').rows).toEqual([
            ['a', 'b'],
            ['1', '2'],
        ]);
        expect(StatText.rows('a,b\r1,2', ',').rows).toEqual([
            ['a', 'b'],
            ['1', '2'],
        ]);
    });

    it('reports a quote that is never closed instead of swallowing the rest of the file', () => {
        expect(StatText.rows('date,streams\n"2026-01-01,5\n2026-01-02,6\n', ',')).toMatchObject({ unterminated: true, overflow: false });
        expect(StatText.rows('a,"b"\n1,2', ',')).toMatchObject({ unterminated: false });
    });

    it('stops as soon as a table passes its row, column or field limit', () => {
        expect(StatText.rows('h\na\na\na\n', ',', 3)).toEqual({ rows: [], unterminated: false, overflow: true });
        expect(StatText.rows('h\na\na\n', ',', 3).overflow).toBe(false);
        expect(StatText.rows(`${','.repeat(STATS_COLUMNS_MAX)}\n`, ',').overflow).toBe(true);
        expect(StatText.rows(`h\n${'x'.repeat(STATS_FIELD_MAX + 1)}\n`, ',').overflow).toBe(true);
    });

    it('reads a field of quotes after leading spaces in linear time', () => {
        const size = Math.floor(STATS_FIELD_MAX / 2) - 1;
        const started = performance.now();
        const table = StatText.rows(`h,x\n${' '.repeat(size)}a${'"'.repeat(size)}`, ',');
        expect(performance.now() - started).toBeLessThan(500);
        expect(table.rows[1]?.[0]?.length).toBe(2 * size + 1);
    });
});
