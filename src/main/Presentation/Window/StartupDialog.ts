import { dialog } from 'electron';
import type { Language } from '../../Domain/Preferences/Language';
import { messagesFor } from './i18n/messages';

export type StartupFailure = 'newer' | 'damaged';

export interface StartupActions {
    reveal(): void;
    restore(path: string): boolean;
}

export const StartupDialog = {
    show(failure: StartupFailure, language: Language, actions: StartupActions): boolean {
        const messages = messagesFor(language);
        const startup = messages.startup;
        const buttons =
            failure === 'damaged' ? [startup.showInFinder, startup.restoreFromExport, startup.quit] : [startup.showInFinder, startup.quit];
        const quit = buttons.length - 1;
        for (;;) {
            const response = dialog.showMessageBoxSync({
                type: 'error',
                message: startup[failure].message,
                detail: startup[failure].detail,
                buttons,
                defaultId: quit,
                cancelId: quit,
            });
            if (response === 0) {
                actions.reveal();
                continue;
            }
            if (response !== quit) {
                const chosen = dialog.showOpenDialogSync({
                    title: messages.dialogs['restore-from-export'].title,
                    buttonLabel: messages.dialogs['restore-from-export'].button,
                    properties: ['openFile'],
                    filters: [{ name: messages.dialogs.exportFilter, extensions: ['json'] }],
                });
                const path = chosen?.[0];
                if (path !== undefined && actions.restore(path)) {
                    return true;
                }
                continue;
            }
            return false;
        }
    },
};
