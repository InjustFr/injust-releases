import { dialog } from 'electron';
import type { Language } from '../../Domain/Preferences/Language';
import { messagesFor } from './i18n/messages';

export type StartupFailure = 'newer' | 'damaged';

export const StartupDialog = {
    show(failure: StartupFailure, language: Language, reveal: () => void): void {
        const messages = messagesFor(language).startup;
        const response = dialog.showMessageBoxSync({
            type: 'error',
            message: messages[failure].message,
            detail: messages[failure].detail,
            buttons: [messages.showInFinder, messages.quit],
            defaultId: 1,
            cancelId: 1,
        });
        if (response === 0) {
            reveal();
        }
    },
};
