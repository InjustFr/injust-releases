import type { ErrorView } from '../../../contract/envelope';

export interface Translator {
    t: (key: string, params?: Record<string, unknown>) => string;
    te: (key: string) => boolean;
}

const UNEXPECTED = 'errors.shared.unexpected';

export function translateError(error: ErrorView, translator: Translator): string {
    if (error.type === 'validation') {
        const first = error.violations[0];
        const key = first === undefined ? '' : `validation.${first.key}`;
        return first !== undefined && translator.te(key) ? translator.t(key) : translator.t(UNEXPECTED);
    }
    const key = `errors.${error.type}`;
    return translator.te(key) ? translator.t(key, error.params) : translator.t(UNEXPECTED);
}
