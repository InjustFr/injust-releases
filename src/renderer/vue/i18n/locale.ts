import type { Language } from '../../../contract/views';

export interface LanguageOption {
    value: Language;
    intl: string;
}

export const LANGUAGES: readonly LanguageOption[] = [
    { value: 'en', intl: 'en-GB' },
    { value: 'fr', intl: 'fr-FR' },
];

export function intlLocaleOf(language: Language): string {
    return LANGUAGES.find((known) => known.value === language)?.intl ?? 'en-GB';
}
