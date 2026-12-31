import { BackUpNowHandler } from '../Data/Application/BackUpNow/BackUpNowHandler';
import { ChooseBackupFolderHandler } from '../Data/Application/ChooseBackupFolder/ChooseBackupFolderHandler';
import { ConfigureBackupHandler } from '../Data/Application/ConfigureBackup/ConfigureBackupHandler';
import { ExportDataHandler } from '../Data/Application/ExportData/ExportDataHandler';
import { RestoreFromExportHandler } from '../Data/Application/RestoreFromExport/RestoreFromExportHandler';
import { NodeExportReader } from '../Data/Infrastructure/Backup/NodeExportReader';
import { SqliteDataDump } from '../Data/Infrastructure/Backup/SqliteDataDump';
import { JsonPendingRestore } from '../Data/Infrastructure/Persistence/JsonPendingRestore';
import { EXPORT_SHAPE } from '../Data/Infrastructure/Persistence/Sqlite/ExportTables';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import { backUpNowChannel } from '../Data/Presentation/Ipc/BackUpNowChannel';
import { chooseBackupFolderChannel } from '../Data/Presentation/Ipc/ChooseBackupFolderChannel';
import { configureBackupChannel } from '../Data/Presentation/Ipc/ConfigureBackupChannel';
import { exportDataChannel } from '../Data/Presentation/Ipc/ExportDataChannel';
import { restoreFromExportChannel } from '../Data/Presentation/Ipc/RestoreFromExportChannel';
import type { Native } from '../Shared/Presentation/Native/Native';
import type { Adapters, KernelConfig } from './Adapters';
import type { overviewHandlers } from './Overview';

export function restoreFromExportHandler(config: KernelConfig): RestoreFromExportHandler {
    return new RestoreFromExportHandler(new NodeExportReader(), new JsonPendingRestore(config.userDataDir), config.clock, EXPORT_SHAPE);
}

export function dataHandlers(shared: Adapters) {
    const { config, database, transaction, preferences, today, backupScheduler, backupStore, fileSystem } = shared;
    const dump = new SqliteDataDump(database);
    return {
        configureBackup: new ConfigureBackupHandler(preferences, backupStore, transaction, config.home),
        chooseBackupFolder: new ChooseBackupFolderHandler(preferences, backupStore, fileSystem, transaction, config.home),
        backUpNow: new BackUpNowHandler(
            preferences,
            backupStore,
            dump,
            backupScheduler,
            transaction,
            today,
            config.appVersion,
            config.home,
            config.logger,
        ),
        exportData: new ExportDataHandler(backupStore, dump, today, config.appVersion),
        restoreFromExport: restoreFromExportHandler(config),
    };
}

export function dataChannels(
    handlers: ReturnType<typeof dataHandlers> & Pick<ReturnType<typeof overviewHandlers>, 'showSettings'>,
    native: Native,
): AnyChannel[] {
    return [
        configureBackupChannel(handlers.configureBackup, handlers.showSettings),
        chooseBackupFolderChannel(handlers.chooseBackupFolder, handlers.showSettings, native.dialogs),
        backUpNowChannel(handlers.backUpNow),
        exportDataChannel(handlers.exportData, native.dialogs),
        restoreFromExportChannel(handlers.restoreFromExport, native.dialogs, native.lifecycle),
    ];
}
