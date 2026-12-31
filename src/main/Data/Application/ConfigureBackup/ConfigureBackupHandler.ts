import type { SettingsView } from '../../../../contract/views';
import { LibraryPath } from '../../../Library/Domain/LibraryPath';
import { BackupFolderUnavailable } from '../../../Preferences/Domain/Exception/BackupFolderUnavailable';
import { BackupNotConfigured } from '../../../Preferences/Domain/Exception/BackupNotConfigured';
import type { PreferencesRepository } from '../../../Preferences/Domain/PreferencesRepository';
import type { ShowSettingsHandler } from '../../../Overview/Application/ShowSettings/ShowSettingsHandler';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { BackupStore } from '../BackupStore';

export class ConfigureBackupHandler {
    constructor(
        private readonly preferences: PreferencesRepository,
        private readonly store: BackupStore,
        private readonly transaction: Transaction,
        private readonly settings: ShowSettingsHandler,
        private readonly home: string,
    ) {}

    handle(enabled: boolean): SettingsView {
        this.transaction.run(() => {
            const preferences = this.preferences.get();
            if (enabled) {
                const folder = preferences.backup().folder;
                if (folder === null) {
                    throw new BackupNotConfigured();
                }
                if (!this.store.writable(folder)) {
                    throw new BackupFolderUnavailable(LibraryPath.display(folder, this.home));
                }
                preferences.enableBackup();
            } else {
                preferences.disableBackup();
            }
            this.preferences.save(preferences);
        });
        return this.settings.handle();
    }
}
