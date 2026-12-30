import type { DayString, SheetCheckView, SheetFieldView } from '../../../../contract/views';
import { formatDuration } from '../releases/durations';

export interface SheetWords {
    t: (key: string, params?: Record<string, unknown>, plural?: number) => string;
    dayYear: (day: DayString) => string;
    number: (value: number, digits?: number) => string;
    language: (code: string) => string;
    list: (names: readonly string[]) => string;
}

const DISTROKID_FILLS: readonly string[] = ['release.label', 'release.upc', 'track.isrc'];

const EMPTY_TEXT: Readonly<Record<string, string>> = {
    'release.label': 'sheet.value.labelDefault',
    'release.upc': 'sheet.value.upcAssigned',
    'track.isrc': 'sheet.value.isrcGenerated',
};

const SUBJECT_ROWS: readonly string[] = ['work.role', 'work.ipi', 'work.coad', 'work.share'];

export const fieldLabelKey = (field: Pick<SheetFieldView, 'key'>): string => `sheet.field.${field.key}`;

export const missingKey = (field: Pick<SheetFieldView, 'key'>): string =>
    field.key === 'track.explicit' ? 'sheet.notDecided' : 'sheet.notSet';

export function emptyText(field: Pick<SheetFieldView, 'key'>, words: Pick<SheetWords, 't'>): string {
    const key = EMPTY_TEXT[field.key];
    return key === undefined ? words.t('sheet.empty') : words.t(key);
}

export function copyReason(field: Pick<SheetFieldView, 'key' | 'copy'>): string | null {
    if (field.copy !== null) {
        return null;
    }
    return DISTROKID_FILLS.includes(field.key) ? 'sheet.copyDistroKid' : 'sheet.copyNothing';
}

export const lineCount = (text: string): number => text.split('\n').length;

export function valueText(field: Pick<SheetFieldView, 'key' | 'value' | 'copy'>, words: SheetWords): string {
    const value = field.value;
    switch (value.type) {
        case 'text':
            if (field.key === 'track.pro') {
                return field.copy === null ? words.t('sheet.value.proNoIpi') : words.t('sheet.value.pro', { ipi: field.copy });
            }
            return value.text;
        case 'day':
            return field.key === 'release.previous'
                ? words.t('sheet.value.previouslyYes', { day: words.dayYear(value.day) })
                : words.dayYear(value.day);
        case 'duration':
            return formatDuration(value.seconds);
        case 'boolean':
            return words.t(value.value ? 'sheet.value.yes' : 'sheet.value.no');
        case 'language':
            return words.language(value.code);
        case 'count':
            return words.number(value.n);
        case 'share':
            return words.t('sheet.value.share', { share: words.number(value.bp / 100, 2) });
        case 'file':
            return value.facts === null ? value.name : words.t('sheet.value.file', { name: value.name, facts: value.facts });
        case 'lines': {
            const n = lineCount(value.text);
            return words.t('sheet.value.lines', { n }, n);
        }
        case 'none':
            return '';
    }
}

function decimalText(raw: string | number | undefined, words: SheetWords): string {
    const value = Number(raw);
    if (!Number.isFinite(value)) {
        return String(raw ?? '');
    }
    const digits = Number.isInteger(value) ? 0 : Number.isInteger(value * 10) ? 1 : 2;
    return words.number(value, digits);
}

export function checkText(check: SheetCheckView, words: SheetWords): string {
    const params = check.params;
    switch (check.key) {
        case 'lyrics.lowercase': {
            const n = Number(params['n'] ?? 0);
            return words.t('sheet.check.lyrics.lowercase', { n }, n);
        }
        case 'cover.colour':
            return words.t('sheet.check.cover.colour', { colour: words.t(`sheet.value.colour.${String(params['colour'] ?? '')}`) });
        case 'language.mixed': {
            const codes = String(params['languages'] ?? '')
                .split(',')
                .map((code) => code.trim())
                .filter((code) => code !== '');
            return words.t('sheet.check.language.mixed', { languages: words.list(codes.map((code) => words.language(code))) });
        }
        case 'audio.rate': {
            const rate = params['rate'] === undefined ? null : decimalText(params['rate'], words);
            const bits = params['bits'] === undefined ? null : String(params['bits']);
            if (rate !== null && bits !== null) {
                return words.t('sheet.check.audio.rate', { rate, bits });
            }
            return rate !== null ? words.t('sheet.check.audio.rateOnly', { rate }) : words.t('sheet.check.audio.bitsOnly', { bits });
        }
        default:
            return words.t(`sheet.check.${check.key}`, { ...params });
    }
}

export interface SheetRow {
    field: SheetFieldView;
    label: boolean;
    sub: boolean;
}

export function sheetRows(fields: readonly SheetFieldView[]): SheetRow[] {
    return fields.map((field, index) => {
        const previous = index === 0 ? null : (fields[index - 1] ?? null);
        const sub = SUBJECT_ROWS.includes(field.key) && field.subject !== null;
        return { field, label: sub || previous?.key !== field.key, sub };
    });
}

export const isFileCheck = (check: Pick<SheetCheckView, 'level'>): boolean => check.level === 'file';
