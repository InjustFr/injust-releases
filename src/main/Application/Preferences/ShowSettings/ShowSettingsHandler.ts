import type { SettingsView, TaskSharingView } from '../../../../contract/views';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import type { AppInfo } from '../../AppInfo';
import type { SystemLanguages } from '../../SystemLanguages';
import type { DatabaseFacts } from '../../Data/DatabaseFacts';
import type { Today } from '../../Today';
import { settingsView } from '../../Publishing/PublishingViews';
import { EffectiveLanguage } from '../EffectiveLanguage';
import type { ShowSessionHandler } from '../ShowSession/ShowSessionHandler';

export class ShowSettingsHandler {
    constructor(
        private readonly session: ShowSessionHandler,
        private readonly preferences: PreferencesRepository,
        private readonly database: DatabaseFacts,
        private readonly today: Today,
        private readonly app: AppInfo,
        private readonly systemLanguages: SystemLanguages,
        private readonly taskSharing: () => TaskSharingView,
    ) {}

    handle(): SettingsView {
        const preferences = this.preferences.get();
        const backup = preferences.backup();
        const databasePath = this.database.path();
        return {
            ...this.session.handle(),
            systemLanguage: EffectiveLanguage.of(null, this.systemLanguages()),
            backup: {
                enabled: backup.enabled,
                folder: backup.folder,
                displayFolder: backup.folder === null ? null : LibraryPath.display(backup.folder, this.app.home),
                lastBackupAt: preferences.lastBackupAt()?.toString() ?? null,
                lastError: preferences.lastBackupError(),
                nextFileName: `injust-releases-${this.today.date().toString()}.json`,
            },
            database: {
                path: databasePath,
                displayPath: LibraryPath.display(databasePath, this.app.home),
                sizeBytes: this.database.sizeBytes(),
                schemaVersion: this.database.schemaVersion(),
            },
            publishing: settingsView(preferences.publishing()),
            taskSharing: this.taskSharing(),
            artist: { artistName: preferences.artist().name, labelName: preferences.artist().label },
            versions: { ...this.app.versions },
            dataFolder: this.app.userDataDir,
        };
    }
}
