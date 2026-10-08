import type { SettingsView } from '../../../../contract/views';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import { BackupFolderUnavailable } from '../../../Domain/Preferences/Exception/BackupFolderUnavailable';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { FileSystem } from '../../Library/FileSystem';
import type { ShowSettingsHandler } from '../../Preferences/ShowSettings/ShowSettingsHandler';
import type { Transaction } from '../../Transaction';
import type { BackupStore } from '../BackupStore';

export class ChooseBackupFolderHandler {
    constructor(
        private readonly preferences: PreferencesRepository,
        private readonly store: BackupStore,
        private readonly fileSystem: FileSystem,
        private readonly transaction: Transaction,
        private readonly settings: ShowSettingsHandler,
        private readonly home: string,
    ) {}

    async handle(chosen: string | null): Promise<SettingsView> {
        if (chosen === null) {
            return this.settings.handle();
        }
        const folder = await this.fileSystem.canonical(chosen);
        if (folder === null || (await this.fileSystem.stat(folder))?.isDirectory !== true || !this.store.writable(folder)) {
            throw new BackupFolderUnavailable(LibraryPath.display(LibraryPath.normalize(chosen), this.home));
        }
        this.transaction.run(() => {
            const preferences = this.preferences.get();
            preferences.backUpInto(folder);
            this.preferences.save(preferences);
        });
        return this.settings.handle();
    }
}
