import type { Language } from '../../../../Preferences/Domain/Language';
import en from './en.json';
import fr from './fr.json';

export type MainMessages = typeof en;

const MESSAGES: Record<Language, MainMessages> = { en, fr };

export function messagesFor(language: Language): MainMessages {
    return MESSAGES[language];
}
