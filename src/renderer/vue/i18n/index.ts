import { createI18n } from 'vue-i18n';
import type { Language } from '../../../contract/views';
import { collectMessages, twoFormsCountingZeroAsOne, type MessageTree } from './messages';

const files = import.meta.glob<MessageTree>('./*/*.json', { eager: true, import: 'default' });

export const MESSAGES = collectMessages(files);

export function createI18nFor(language: Language) {
    return createI18n({
        legacy: false,
        locale: language,
        fallbackLocale: 'en',
        messages: MESSAGES,
        pluralRules: { fr: twoFormsCountingZeroAsOne },
        missingWarn: false,
        fallbackWarn: false,
    });
}

export type AppI18n = ReturnType<typeof createI18nFor>;
