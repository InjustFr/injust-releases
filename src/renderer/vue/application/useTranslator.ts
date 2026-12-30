import type { Translator } from '../domain/errors/translateError';
import { useDayFormat } from './useDayFormat';

export interface Messages {
    t: (key: string, params: Record<string, unknown>) => string;
    te: (key: string) => boolean;
}

export function translatorOf(messages: Messages): Translator {
    const format = useDayFormat();
    return {
        t: (key, params) => messages.t(key, params ?? {}),
        te: (key) => messages.te(key),
        day: (iso) => format.value.dayYear(iso),
    };
}
