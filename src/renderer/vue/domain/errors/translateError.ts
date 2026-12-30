import type { ErrorView } from '../../../../contract/envelope';
import { isDay } from '../dates/days';

export interface Translator {
    t: (key: string, params?: Record<string, unknown>) => string;
    te: (key: string) => boolean;
    day: (iso: string) => string;
}

const UNEXPECTED = 'errors.shared.unexpected';
const RAW_DAY_ERRORS: ReadonlySet<string> = new Set(['shared.invalid_day']);

function paramsOf(error: ErrorView, translator: Translator): Record<string, unknown> {
    if (RAW_DAY_ERRORS.has(error.type)) {
        return error.params;
    }
    return Object.fromEntries(
        Object.entries(error.params).map(([name, value]) => [
            name,
            name === 'day' && typeof value === 'string' && isDay(value) ? translator.day(value) : value,
        ]),
    );
}

export function translateError(error: ErrorView, translator: Translator): string {
    if (error.type === 'validation') {
        const first = error.violations[0];
        const key = first === undefined ? '' : `validation.${first.key}`;
        return first !== undefined && translator.te(key) ? translator.t(key) : translator.t(UNEXPECTED);
    }
    const key = `errors.${error.type}`;
    return translator.te(key) ? translator.t(key, paramsOf(error, translator)) : translator.t(UNEXPECTED);
}
