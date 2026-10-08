import type { Translator } from '../errors/translateError';

const UNEXPECTED = 'errors.shared.unexpected';

export function backupErrorText(message: string, folder: string, translator: Translator): string {
    const key = `errors.${message}`;
    return translator.te(key) ? translator.t(key, { folder }) : translator.t(UNEXPECTED);
}
