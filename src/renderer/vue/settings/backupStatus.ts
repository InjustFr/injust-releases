import type { Translator } from '../errors/translateError';

export function backupErrorText(message: string, folder: string, translator: Translator): string {
    const key = `errors.${message}`;
    return translator.te(key) ? translator.t(key, { folder }) : message;
}
