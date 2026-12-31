import { app, dialog, type BrowserWindow, type OpenDialogOptions } from 'electron';
import { dirname, join } from 'node:path';
import type { DialogFolderStore } from '../../Application/DialogFolderStore';
import type { Language } from '../../../Preferences/Domain/Language';
import { messagesFor } from '../Window/i18n/messages';
import { OpenPurpose, SavePurpose, type Dialogs } from './Dialogs';

type OpenProperties = NonNullable<OpenDialogOptions['properties']>;

const PROPERTIES: Record<OpenPurpose, OpenProperties> = {
    [OpenPurpose.LinkFiles]: ['openFile', 'multiSelections'],
    [OpenPurpose.LogicProject]: ['openFile'],
    [OpenPurpose.Folder]: ['openDirectory'],
    [OpenPurpose.Relink]: ['openFile', 'openDirectory'],
    [OpenPurpose.LibraryRoot]: ['openDirectory'],
    [OpenPurpose.ImportFolder]: ['openDirectory'],
    [OpenPurpose.StatsFiles]: ['openFile', 'multiSelections'],
    [OpenPurpose.FootageFolder]: ['openDirectory'],
    [OpenPurpose.BackupFolder]: ['openDirectory', 'createDirectory'],
    [OpenPurpose.RestoreFromExport]: ['openFile'],
};

export class ElectronDialogs implements Dialogs {
    private readonly lastFolders: Record<string, string>;

    constructor(
        private readonly window: () => BrowserWindow | null,
        private readonly language: () => Language,
        private readonly folders: DialogFolderStore,
    ) {
        this.lastFolders = folders.load();
    }

    async openPaths(purpose: OpenPurpose): Promise<string[] | null> {
        const messages = messagesFor(this.language()).dialogs;
        const options: OpenDialogOptions = {
            title: messages[purpose].title,
            buttonLabel: messages[purpose].button,
            properties: PROPERTIES[purpose],
        };
        const lastFolder = this.lastFolders[purpose];
        if (lastFolder !== undefined) {
            options.defaultPath = lastFolder;
        }
        if (purpose === OpenPurpose.LogicProject) {
            options.filters = [{ name: messages.logicFilter, extensions: ['logicx'] }];
        }
        if (purpose === OpenPurpose.StatsFiles) {
            options.filters = [{ name: messages.statsFilter, extensions: ['csv', 'txt', 'zip'] }];
        }
        if (purpose === OpenPurpose.RestoreFromExport) {
            options.filters = [{ name: messages.exportFilter, extensions: ['json'] }];
        }
        const owner = this.window();
        const result = owner === null ? await dialog.showOpenDialog(options) : await dialog.showOpenDialog(owner, options);
        const first = result.filePaths[0];
        if (result.canceled || first === undefined) {
            return null;
        }
        this.lastFolders[purpose] = dirname(first);
        this.folders.save(this.lastFolders);
        return result.filePaths;
    }

    async savePath(purpose: SavePurpose, defaultName: string): Promise<string | null> {
        const messages = messagesFor(this.language()).dialogs;
        const plugin = purpose === SavePurpose.SavePlugin;
        const sheet = purpose === SavePurpose.SaveReleaseSheet;
        const options = {
            title: messages[purpose].title,
            buttonLabel: messages[purpose].button,
            defaultPath: plugin || sheet ? join(app.getPath(plugin ? 'downloads' : 'documents'), defaultName) : defaultName,
            filters: plugin
                ? [{ name: messages.pluginFilter, extensions: ['zip'] }]
                : sheet
                  ? [{ name: messages.textFilter, extensions: ['txt'] }]
                  : [{ name: messages.exportFilter, extensions: ['json'] }],
            properties: ['createDirectory', 'showOverwriteConfirmation'] as ('createDirectory' | 'showOverwriteConfirmation')[],
        };
        const owner = this.window();
        const result = owner === null ? await dialog.showSaveDialog(options) : await dialog.showSaveDialog(owner, options);
        return result.canceled || result.filePath === '' ? null : result.filePath;
    }
}
