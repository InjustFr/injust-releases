import { Day } from '../../Shared/Domain/Day';

export interface ReadValue {
    readonly value: number | null;
    readonly unreadable: boolean;
}

export interface WallClock {
    readonly day: Day;
    readonly time: string | null;
}

export interface MetaDate {
    readonly first: number;
    readonly second: number;
    readonly year: number;
    readonly time: string | null;
}

const UNKNOWN = new Set(['', '-', '—', '–', 'n/a']);

const SPACES = /[\s\u00a0\u202f]/gu;

const MONTHS: ReadonlyMap<string, number> = new Map(
    (
        [
            [1, ['jan', 'january', 'janv', 'janvier']],
            [2, ['feb', 'february', 'fev', 'fevr', 'fevrier']],
            [3, ['mar', 'march', 'mars']],
            [4, ['apr', 'april', 'avr', 'avril']],
            [5, ['may', 'mai']],
            [6, ['jun', 'june', 'juin']],
            [7, ['jul', 'july', 'juil', 'juillet']],
            [8, ['aug', 'august', 'aout']],
            [9, ['sep', 'sept', 'september', 'septembre']],
            [10, ['oct', 'october', 'octobre']],
            [11, ['nov', 'november', 'novembre']],
            [12, ['dec', 'december', 'decembre']],
        ] as const
    ).flatMap(([month, names]) => names.map((name): [string, number] => [name, month])),
);

const pad = (value: number): string => String(value).padStart(2, '0');

const unknown = (raw: string): boolean => UNKNOWN.has(raw.trim().toLowerCase());

const read = (value: number | null): ReadValue => ({ value, unreadable: false });

const unreadable: ReadValue = { value: null, unreadable: true };

function monthOf(raw: string): number | null {
    const name = raw.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\.$/u, '');
    return MONTHS.get(name) ?? null;
}

function dayOf(year: number, month: number, day: number): Day | null {
    try {
        return Day.of(`${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`);
    } catch {
        return null;
    }
}

function time(hours: string | undefined, minutes: string | undefined): string | null {
    if (hours === undefined || minutes === undefined) {
        return null;
    }
    const h = Number(hours);
    const m = Number(minutes);
    return h <= 23 && m <= 59 ? `${pad(h)}:${pad(m)}` : null;
}

export const StatValues = {
    isUnknown(raw: string): boolean {
        return unknown(raw);
    },

    integer(raw: string): ReadValue {
        if (unknown(raw)) {
            return read(null);
        }
        const digits = raw.replace(SPACES, '').replace(/[.,]/gu, '');
        return /^\d+$/u.test(digits) ? read(Number(digits)) : unreadable;
    },

    decimal(raw: string, decimalComma: boolean): ReadValue {
        if (unknown(raw)) {
            return read(null);
        }
        const compact = raw.replace(SPACES, '');
        let normalised: string;
        if (decimalComma) {
            const mark = Math.max(compact.lastIndexOf(','), compact.lastIndexOf('.'));
            normalised = mark === -1 ? compact : `${compact.slice(0, mark).replace(/[.,]/gu, '')}.${compact.slice(mark + 1)}`;
        } else {
            normalised = compact.replace(/,/gu, '');
        }
        return /^\d+(\.\d+)?$/u.test(normalised) ? read(Number(normalised)) : unreadable;
    },

    iso(raw: string): Day | null {
        const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/u.exec(raw.trim());
        return match === null ? null : dayOf(Number(match[1]), Number(match[2]), Number(match[3]));
    },

    metaParts(raw: string): MetaDate | null {
        const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?)?$/u.exec(raw.trim());
        if (match === null) {
            return null;
        }
        const year = Number(match[3]);
        return {
            first: Number(match[1]),
            second: Number(match[2]),
            year: (match[3] ?? '').length === 2 ? 2000 + year : year,
            time: time(match[4], match[5]),
        };
    },

    meta(parts: MetaDate, dayFirst: boolean): WallClock | null {
        const day = dayFirst ? dayOf(parts.year, parts.second, parts.first) : dayOf(parts.year, parts.first, parts.second);
        return day === null ? null : { day, time: parts.time };
    },

    wallClock(raw: string): WallClock | null {
        const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/u.exec(raw.trim());
        if (match === null) {
            return null;
        }
        const day = dayOf(Number(match[1]), Number(match[2]), Number(match[3]));
        return day === null ? null : { day, time: time(match[4], match[5]) };
    },

    named(raw: string): Day | null {
        const text = raw.trim();
        const english = /^([\p{L}.]+)\s+(\d{1,2}),?\s+(\d{4})$/u.exec(text);
        if (english !== null) {
            const month = monthOf(english[1] ?? '');
            return month === null ? null : dayOf(Number(english[3]), month, Number(english[2]));
        }
        const french = /^(\d{1,2})(?:er)?\s+([\p{L}.]+)\s+(\d{4})$/u.exec(text);
        if (french !== null) {
            const month = monthOf(french[2] ?? '');
            return month === null ? null : dayOf(Number(french[3]), month, Number(french[1]));
        }
        return StatValues.iso(text);
    },

    yearless(raw: string, reference: Day): Day | null {
        const text = raw.trim();
        const english = /^([\p{L}.]+)\s+(\d{1,2})$/u.exec(text);
        const french = /^(\d{1,2})(?:er)?\s+([\p{L}.]+)$/u.exec(text);
        const month = english !== null ? monthOf(english[1] ?? '') : french !== null ? monthOf(french[2] ?? '') : null;
        const date = english !== null ? Number(english[2]) : french !== null ? Number(french[1]) : null;
        if (month === null || date === null) {
            return StatValues.iso(text);
        }
        const year = Number(reference.toString().slice(0, 4));
        const candidate = dayOf(year, month, date);
        if (candidate === null) {
            return dayOf(year - 1, month, date);
        }
        return candidate.isAfter(reference) ? dayOf(year - 1, month, date) : candidate;
    },
};
