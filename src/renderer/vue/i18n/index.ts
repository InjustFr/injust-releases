import { createI18n, type PostTranslationHandler, type VueMessageType } from 'vue-i18n';
import type { Language } from '../../../contract/views';
import { collectMessages, twoFormsCountingZeroAsOne, type MessageTree } from './messages';
import { tidyStops } from './stops';

const files = import.meta.glob<MessageTree>('./*/*.json', { eager: true, import: 'default' });
const catalogues = import.meta.glob<MessageTree>('../../../contract/catalogues/*/*.json', { eager: true, import: 'default' });

export const MESSAGES = collectMessages({ ...files, ...catalogues });

const postTranslation: PostTranslationHandler<VueMessageType> = (translated) =>
    typeof translated === 'string' ? tidyStops(translated) : translated;

export function createI18nFor(language: Language) {
    return createI18n({
        legacy: false,
        locale: language,
        fallbackLocale: 'en',
        messages: MESSAGES,
        pluralRules: { fr: twoFormsCountingZeroAsOne },
        missingWarn: false,
        fallbackWarn: false,
        postTranslation,
    });
}

export type AppI18n = ReturnType<typeof createI18nFor>;
