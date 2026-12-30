import { dialog } from 'electron';
import type { Language } from '../../../Preferences/Domain/Language';
import { messagesFor } from './i18n/messages';

export type StartupFailure = 'newer' | 'damaged' | 'failed';

export interface StartupActions {
    reveal(): void;
    showLog(): void;
    restore(path: string): boolean;
}

type StartupButton = 'showInFinder' | 'showLogFile' | 'restoreFromExport' | 'quit';

const BUTTONS: Readonly<Record<StartupFailure, readonly StartupButton[]>> = {
    newer: ['showInFinder', 'quit'],
    damaged: ['showInFinder', 'restoreFromExport', 'quit'],
    failed: ['showLogFile', 'quit'],
};

export const StartupDialog = {
    show(failure: StartupFailure, language: Language, actions: StartupActions): boolean {
        const messages = messagesFor(language);
        const startup = messages.startup;
        const buttons = BUTTONS[failure];
        const quit = buttons.length - 1;
        for (;;) {
            const response = dialog.showMessageBoxSync({
                type: 'error',
                message: startup[failure].message,
                detail: startup[failure].detail,
                buttons: buttons.map((button) => startup[button]),
                defaultId: quit,
                cancelId: quit,
            });
            const chosenButton = buttons[response] ?? 'quit';
            if (chosenButton === 'showInFinder') {
                actions.reveal();
                continue;
            }
            if (chosenButton === 'showLogFile') {
                actions.showLog();
                continue;
            }
            if (chosenButton === 'restoreFromExport') {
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
