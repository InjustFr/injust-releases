import { STATS_COLUMNS_MAX, STATS_FIELD_MAX } from './StatLimits';

export type EncodingNote = 'western';

export type Delimiter = ',' | ';' | '\t';

export interface DecodedText {
    readonly text: string;
    readonly encodingNote: EncodingNote | null;
}

export interface TableText {
    readonly rows: string[][];
    readonly unterminated: boolean;
    readonly overflow: boolean;
}

const DELIMITERS: readonly Delimiter[] = [',', ';', '\t'];

const WINDOWS_1252: readonly number[] = [
    0x20ac, 0x81, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030, 0x160, 0x2039, 0x152, 0x8d, 0x17d, 0x8f, 0x90, 0x2018,
    0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0x9d, 0x17e, 0x178,
];

function western(bytes: Uint8Array): string {
    let text = '';
    for (const byte of bytes) {
        text += String.fromCharCode(byte >= 0x80 && byte <= 0x9f ? (WINDOWS_1252[byte - 0x80] ?? byte) : byte);
    }
    return text;
}

const startsWith = (bytes: Uint8Array, prefix: readonly number[]): boolean => prefix.every((byte, index) => bytes[index] === byte);

function decodeWith(label: string, bytes: Uint8Array, fatal: boolean): string {
    return new TextDecoder(label, { fatal, ignoreBOM: false }).decode(bytes);
}

function headerLine(text: string): string {
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
        const char = text[index];
        if (char === '"') {
            quoted = !quoted;
        } else if (!quoted && (char === '\n' || char === '\r')) {
            return text.slice(0, index);
        }
    }
    return text;
}

export const StatText = {
    decode(bytes: Uint8Array): DecodedText {
        if (startsWith(bytes, [0xef, 0xbb, 0xbf])) {
            return { text: decodeWith('utf-8', bytes.subarray(3), false), encodingNote: null };
        }
        if (startsWith(bytes, [0xff, 0xfe])) {
            return { text: decodeWith('utf-16le', bytes.subarray(2), false), encodingNote: null };
        }
        if (startsWith(bytes, [0xfe, 0xff])) {
            return { text: decodeWith('utf-16be', bytes.subarray(2), false), encodingNote: null };
        }
        try {
            return { text: decodeWith('utf-8', bytes, true), encodingNote: null };
        } catch {
            return { text: western(bytes), encodingNote: 'western' };
        }
    },

    delimiter(text: string): Delimiter {
        const line = headerLine(text);
        const counts = new Map<Delimiter, number>(DELIMITERS.map((delimiter) => [delimiter, 0]));
        let quoted = false;
        for (const char of line) {
            if (char === '"') {
                quoted = !quoted;
            } else if (!quoted && (char === ',' || char === ';' || char === '\t')) {
                counts.set(char, (counts.get(char) ?? 0) + 1);
            }
        }
        let best: Delimiter = ',';
        for (const delimiter of DELIMITERS) {
            if ((counts.get(delimiter) ?? 0) > (counts.get(best) ?? 0)) {
                best = delimiter;
            }
        }
        return best;
    },

    rows(text: string, delimiter: Delimiter, maxRows = Number.POSITIVE_INFINITY): TableText {
        const rows: string[][] = [];
        let row: string[] = [];
        let field = '';
        let quoted = false;
        const state = { blank: true, hit: false };
        let index = 0;
        const pushField = (): void => {
            row.push(field);
            field = '';
            state.blank = true;
            if (row.length > STATS_COLUMNS_MAX) {
                state.hit = true;
            }
        };
        const append = (char: string): void => {
            field += char;
            if (state.blank && char.trim() !== '') {
                state.blank = false;
            }
            if (field.length > STATS_FIELD_MAX) {
                state.hit = true;
            }
        };
        const endRow = (): void => {
            pushField();
            if (row.length > 1 || (row[0] ?? '') !== '') {
                rows.push(row);
                if (rows.length > maxRows) {
                    state.hit = true;
                }
            }
            row = [];
        };
        while (index < text.length && !state.hit) {
            const char = text[index] ?? '';
            if (quoted) {
                if (char === '"') {
                    if (text[index + 1] === '"') {
                        append('"');
                        index += 2;
                        continue;
                    }
                    quoted = false;
                } else {
                    append(char);
                }
                index += 1;
                continue;
            }
            if (char === '"' && state.blank) {
                field = '';
                quoted = true;
            } else if (char === delimiter) {
                pushField();
            } else if (char === '\r') {
                endRow();
                if (text[index + 1] === '\n') {
                    index += 1;
                }
            } else if (char === '\n') {
                endRow();
            } else {
                append(char);
            }
            index += 1;
        }
        if (state.hit) {
            return { rows: [], unterminated: false, overflow: true };
        }
        if (field !== '' || row.length > 0 || quoted) {
            endRow();
        }
        return { rows, unterminated: quoted, overflow: state.hit };
    },
};
