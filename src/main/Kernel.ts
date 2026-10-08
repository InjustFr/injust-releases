import { join } from 'node:path';
import type { Licence } from '../contract/channels';
import type { BootNoticeView } from '../contract/views';
import type { AppInfo, Versions } from './Application/AppInfo';
import type { Clock } from './Application/Clock';
import { BackupScheduler } from './Application/Data/BackupScheduler';
import type { Logger } from './Application/Logger';
import { ChooseAppearanceHandler } from './Application/Preferences/ChooseAppearance/ChooseAppearanceHandler';
import { ChooseLanguageHandler } from './Application/Preferences/ChooseLanguage/ChooseLanguageHandler';
import { ShowSessionHandler } from './Application/Preferences/ShowSession/ShowSessionHandler';
import { ShowSettingsHandler } from './Application/Preferences/ShowSettings/ShowSettingsHandler';
import type { SystemLanguages } from './Application/SystemLanguages';
import { Today } from './Application/Today';
import type { WindowStateStore } from './Application/WindowStateStore';
import type { PreferencesRepository } from './Domain/Preferences/PreferencesRepository';
import { Migrator } from './Infrastructure/Persistence/Sqlite/Migrator';
import { SCHEMA_MIGRATIONS } from './Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { Snapshots } from './Infrastructure/Persistence/Sqlite/Snapshots';
import { SqliteDatabase } from './Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { SqliteDatabaseFacts } from './Infrastructure/Persistence/Sqlite/SqliteDatabaseFacts';
import { SqlitePreferencesRepository } from './Infrastructure/Persistence/Sqlite/SqlitePreferencesRepository';
import { SqliteTransaction } from './Infrastructure/Persistence/Sqlite/SqliteTransaction';
import { JsonWindowStateStore } from './Infrastructure/System/JsonWindowStateStore';
import type { AnyChannel } from './Presentation/Ipc/Channel';
import { CommandQueue } from './Presentation/Ipc/CommandQueue';
import { Dispatcher } from './Presentation/Ipc/Dispatcher';
import { ErrorMapper } from './Presentation/Ipc/ErrorMapper';
import { chooseAppearanceChannel } from './Presentation/Ipc/Preferences/ChooseAppearanceChannel';
import { chooseLanguageChannel } from './Presentation/Ipc/Preferences/ChooseLanguageChannel';
import { showSessionChannel } from './Presentation/Ipc/Preferences/ShowSessionChannel';
import { showSettingsChannel } from './Presentation/Ipc/Preferences/ShowSettingsChannel';
import type { TrustPolicy } from './Presentation/Ipc/SenderGuard';
import { openExternalChannel } from './Presentation/Ipc/Shell/OpenExternalChannel';
import { openLicencesChannel } from './Presentation/Ipc/Shell/OpenLicencesChannel';
import type { Native } from './Presentation/Native/Native';

export const DATABASE_FILE = 'injust-releases.sqlite';

export interface KernelConfig {
    userDataDir: string;
    home: string;
    clock: Clock;
    appVersion: string;
    versions: Versions;
    systemLanguages: SystemLanguages;
    logger: Logger;
    licences: Readonly<Record<Licence, string>>;
}

export interface KernelHandlers {
    showSession: ShowSessionHandler;
    showSettings: ShowSettingsHandler;
    chooseLanguage: ChooseLanguageHandler;
    chooseAppearance: ChooseAppearanceHandler;
}

export class Kernel {
    private constructor(
        readonly config: KernelConfig,
        readonly database: SqliteDatabase,
        readonly handlers: KernelHandlers,
        readonly channels: readonly AnyChannel[],
        readonly preferences: PreferencesRepository,
        readonly backupScheduler: BackupScheduler,
        readonly windowState: WindowStateStore,
        readonly queue: CommandQueue,
    ) {}

    static databasePath(userDataDir: string): string {
        return join(userDataDir, DATABASE_FILE);
    }

    static boot(config: KernelConfig, native: Native): Kernel {
        const database = SqliteDatabase.open(Kernel.databasePath(config.userDataDir));
        try {
            new Migrator(config.clock, new Snapshots(join(config.userDataDir, 'snapshots'), config.clock)).migrate(
                database,
                SCHEMA_MIGRATIONS,
            );
        } catch (error) {
            database.close();
            throw error;
        }

        const transaction = new SqliteTransaction(database);
        const preferences = new SqlitePreferencesRepository(database);
        const today = new Today(config.clock);
        const app: AppInfo = { versions: config.versions, userDataDir: config.userDataDir, home: config.home };
        const bootNotice = (): BootNoticeView | null => null;

        const showSession = new ShowSessionHandler(preferences, config.systemLanguages, config.appVersion, bootNotice);
        const handlers: KernelHandlers = {
            showSession,
            showSettings: new ShowSettingsHandler(
                showSession,
                preferences,
                new SqliteDatabaseFacts(database),
                today,
                app,
                config.systemLanguages,
            ),
            chooseLanguage: new ChooseLanguageHandler(preferences, transaction, showSession),
            chooseAppearance: new ChooseAppearanceHandler(preferences, transaction, showSession),
        };

        const channels: AnyChannel[] = [
            showSessionChannel(handlers.showSession),
            showSettingsChannel(handlers.showSettings),
            chooseLanguageChannel(handlers.chooseLanguage, native.menu),
            chooseAppearanceChannel(handlers.chooseAppearance, native.appearance),
            openExternalChannel(native.shell),
            openLicencesChannel(native.shell, config.licences),
        ];

        const backupScheduler = new BackupScheduler(() => preferences.get().backup().enabled, preferences.get().lastBackupAt());
        const windowState = new JsonWindowStateStore(join(config.userDataDir, 'window-state.json'));

        return new Kernel(config, database, handlers, channels, preferences, backupScheduler, windowState, new CommandQueue());
    }

    dispatcher(guard: TrustPolicy): Dispatcher {
        return new Dispatcher(guard, this.queue, new ErrorMapper(this.config.logger), this.backupScheduler, this.config.clock);
    }

    close(): void {
        try {
            this.database.checkpoint();
        } finally {
            this.database.close();
        }
    }
}
