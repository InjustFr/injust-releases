import type { DayString, Language } from '../../../../contract/views';

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;
const FRIDAY = 5;
const WEEK = 7;

export function isDay(value: string): boolean {
    const match = DAY_PATTERN.exec(value);
    if (match === null) {
        return false;
    }
    return fromEpochDay(epochDay(value)) === value;
}

export function epochDay(day: DayString): number {
    const match = DAY_PATTERN.exec(day);
    if (match === null) {
        throw new RangeError(`Not a day: ${day}`);
    }
    const [, year = '', month = '', date = ''] = match;
    return Math.round(Date.UTC(Number(year), Number(month) - 1, Number(date)) / MS_PER_DAY);
}

export function fromEpochDay(value: number): DayString {
    return new Date(value * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(day: DayString, days: number): DayString {
    return fromEpochDay(epochDay(day) + days);
}

export function daysBetween(from: DayString, to: DayString): number {
    return epochDay(to) - epochDay(from);
}

export function weekdayOf(day: DayString): number {
    return new Date(epochDay(day) * MS_PER_DAY).getUTCDay();
}

export function isFriday(day: DayString): boolean {
    return weekdayOf(day) === FRIDAY;
}

export function fridayOnOrAfter(day: DayString): DayString {
    return addDays(day, (FRIDAY - weekdayOf(day) + WEEK) % WEEK);
}

export function fridayOnOrBefore(day: DayString): DayString {
    return addDays(day, -((weekdayOf(day) - FRIDAY + WEEK) % WEEK));
}

export function nearestFriday(day: DayString): DayString {
    const before = fridayOnOrBefore(day);
    const after = fridayOnOrAfter(day);
    return daysBetween(before, day) <= daysBetween(day, after) ? before : after;
}

export function suggestedFriday(day: DayString, today: DayString, prefer: 'before' | 'nearest'): DayString {
    const candidate = prefer === 'before' ? fridayOnOrBefore(day) : nearestFriday(day);
    const upcoming = daysBetween(today, day) > 0;
    return upcoming && daysBetween(today, candidate) <= 0 ? fridayOnOrAfter(day) : candidate;
}

export function sentenceCase(text: string): string {
    const [first = '', ...rest] = Array.from(text);
    return `${first.toLocaleUpperCase()}${rest.join('')}`;
}

export function yearOf(day: DayString): number {
    return Number(day.slice(0, 4));
}

export function localToday(now: Date = new Date()): DayString {
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const date = String(now.getDate()).padStart(2, '0');
    return `${String(now.getFullYear())}-${month}-${date}`;
}

export type Relative =
    { kind: 'late'; days: number } | { kind: 'today' } | { kind: 'tomorrow' } | { kind: 'in'; days: number } | { kind: 'yesterday' };

export function relativeDay(day: DayString, today: DayString, overdue: boolean): Relative {
    const days = daysBetween(today, day);
    if (overdue || days < -1) {
        return { kind: 'late', days: Math.max(1, -days) };
    }
    if (days === -1) {
        return { kind: 'yesterday' };
    }
    if (days === 0) {
        return { kind: 'today' };
    }
    if (days === 1) {
        return { kind: 'tomorrow' };
    }
    return { kind: 'in', days };
}

const DATE_LOCALE: Record<Language, string> = { en: 'en-US', fr: 'fr-FR' };
const TEXT_LOCALE: Record<Language, string> = { en: 'en-GB', fr: 'fr-FR' };

export interface DayFormat {
    day: (day: DayString, today: DayString) => string;
    dayYear: (day: DayString) => string;
    longDate: (day: DayString) => string;
    monthYear: (day: DayString) => string;
    weekday: (day: DayString) => string;
    list: (names: readonly string[]) => string;
    listParts: (names: readonly string[]) => ListPart[];
    number: (value: number, fractionDigits?: number) => string;
    percent: (value: number, fractionDigits?: number) => string;
}

export interface ListPart {
    type: 'element' | 'literal';
    value: string;
    index: number | null;
}

const NARROW_SPACE = /\u202f/g;
const NO_BREAK_SPACE = '\u00a0';

type Part = 'weekday' | 'day' | 'month' | 'year';

export function createDayFormat(language: Language): DayFormat {
    const locale = DATE_LOCALE[language];
    const textLocale = TEXT_LOCALE[language];
    const formatters = new Map<string, Intl.DateTimeFormat>();
    const formatter = (options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
        const key = JSON.stringify(options);
        const known = formatters.get(key);
        if (known !== undefined) {
            return known;
        }
        const created = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
        formatters.set(key, created);
        return created;
    };
    const parts = (day: DayString, options: Intl.DateTimeFormatOptions, order: readonly Part[]): string => {
        const date = new Date(epochDay(day) * MS_PER_DAY);
        const found = formatter(options).formatToParts(date);
        return order
            .map((type) => found.find((part) => part.type === type)?.value ?? '')
            .filter((value) => value !== '')
            .join(' ');
    };
    const short: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' };
    const lists = new Intl.ListFormat(textLocale, { type: 'conjunction' });

    return {
        day: (day, today) =>
            yearOf(day) === yearOf(today)
                ? parts(day, short, ['weekday', 'day', 'month'])
                : parts(day, { ...short, year: 'numeric' }, ['weekday', 'day', 'month', 'year']),
        dayYear: (day) => parts(day, { ...short, year: 'numeric' }, ['weekday', 'day', 'month', 'year']),
        longDate: (day) =>
            parts(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, ['weekday', 'day', 'month', 'year']),
        monthYear: (day) => parts(day, { month: 'short', year: 'numeric' }, ['month', 'year']),
        weekday: (day) => parts(day, { weekday: 'long' }, ['weekday']),
        list: (names) => lists.format(names),
        listParts: (names) => {
            let element = 0;
            return lists.formatToParts(names).map((part): ListPart => {
                if (part.type === 'element') {
                    element += 1;
                    return { type: 'element', value: part.value, index: element - 1 };
                }
                return { type: 'literal', value: part.value, index: null };
            });
        },
        number: (value, fractionDigits = 0) =>
            new Intl.NumberFormat(textLocale, { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits })
                .format(value)
                .replace(NARROW_SPACE, NO_BREAK_SPACE),
        percent: (value, fractionDigits = 0) =>
            new Intl.NumberFormat(textLocale, { style: 'percent', maximumFractionDigits: fractionDigits })
                .format(value / 100)
                .replace(NARROW_SPACE, NO_BREAK_SPACE),
    };
}
