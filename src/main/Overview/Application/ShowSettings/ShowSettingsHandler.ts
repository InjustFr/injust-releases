import type { SettingsView, StatsConnectionView, TaskSharingView } from '../../../../contract/views';
import { LibraryPath } from '../../../Library/Domain/LibraryPath';
import type { PreferencesRepository } from '../../../Preferences/Domain/PreferencesRepository';
import type { AppInfo } from '../../../Shared/Application/AppInfo';
import type { SystemLanguages } from '../../../Shared/Application/SystemLanguages';
import type { DatabaseFacts } from '../../../Data/Application/DatabaseFacts';
import type { Today } from '../../../Shared/Application/Today';
import { settingsView } from '../../../Publishing/Application/PublishingViews';
import { EffectiveLanguage } from '../../../Preferences/Application/EffectiveLanguage';
import type { ShowSessionHandler } from '../../../Preferences/Application/ShowSession/ShowSessionHandler';

export class ShowSettingsHandler {
    constructor(
        private readonly session: ShowSessionHandler,
        private readonly preferences: PreferencesRepository,
        private readonly database: DatabaseFacts,
        private readonly today: Today,
        private readonly app: AppInfo,
        private readonly systemLanguages: SystemLanguages,
        private readonly taskSharing: () => TaskSharingView,
        private readonly statsConnections: () => StatsConnectionView[],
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
            statsConnections: this.statsConnections(),
            artist: { artistName: preferences.artist().name, labelName: preferences.artist().label },
            versions: { ...this.app.versions },
            dataFolder: this.app.userDataDir,
        };
    }
}
