import { join } from 'node:path';
import type { TaskSharingScheduler } from './Tasks/Application/TaskSharingScheduler';
import type { Instant } from './Shared/Domain/Instant';
import type { BootNoticeView } from '../contract/views';
import type { BackupScheduler } from './Data/Application/BackupScheduler';
import type { FileProbe } from './Library/Application/FileProbe';
import type { Logger } from './Shared/Application/Logger';
import type { WindowStateStore } from './Shared/Application/WindowStateStore';
import type { PreferencesRepository } from './Preferences/Domain/PreferencesRepository';
import { Migrator } from './Shared/Infrastructure/Persistence/Sqlite/Migrator';
import { SCHEMA_MIGRATIONS } from './Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { SqliteRestorer, type RestoreOutcome } from './Data/Infrastructure/Persistence/SqliteRestorer';
import { Snapshots } from './Shared/Infrastructure/Persistence/Sqlite/Snapshots';
import { SqliteDatabase } from './Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { JsonWindowStateStore } from './Shared/Infrastructure/System/JsonWindowStateStore';
import type { AnyChannel } from './Shared/Presentation/Ipc/Channel';
import type { CommandQueue } from './Shared/Presentation/Ipc/CommandQueue';
import { Dispatcher } from './Shared/Presentation/Ipc/Dispatcher';
import { ErrorMapper } from './Shared/Presentation/Ipc/ErrorMapper';
import type { TrustPolicy } from './Shared/Presentation/Ipc/SenderGuard';
import type { Native } from './Shared/Presentation/Native/Native';
import { adapters, type Adapters, type KernelConfig } from './Wiring/Adapters';
import { sharedChannels } from './Wiring/Shared';
import { preferencesChannels, preferencesHandlers, showSessionHandler } from './Wiring/Preferences';
import { creditsChannels, creditsHandlers } from './Wiring/Credits';
import { libraryChannels, libraryHandlers } from './Wiring/Library';
import { studioChannels, studioHandlers } from './Wiring/Studio';
import { catalogChannels, catalogHandlers } from './Wiring/Catalog';
import { planningChannels, planningHandlers } from './Wiring/Planning';
import { publishingChannels, publishingHandlers } from './Wiring/Publishing';
import { statsChannels, statsHandlers } from './Wiring/Stats';
import { dataChannels, dataHandlers, restoreFromExportHandler } from './Wiring/Data';
import { distributionChannels, distributionHandlers } from './Wiring/Distribution';
import { overviewChannels, overviewHandlers } from './Wiring/Overview';
import { tasksChannels, tasksHandlers } from './Wiring/Tasks';

export type { KernelConfig };

export const DATABASE_FILE = 'injust-releases.sqlite';

function buildHandlers(shared: Adapters, notice: BootNoticeView | null, native: Native) {
    const showSession = showSessionHandler(shared, notice);
    const distribution = distributionHandlers(shared, showSession);
    const stats = statsHandlers(shared, native);
    const overview = overviewHandlers(
        shared,
        showSession,
        distribution.showReleaseSheet,
        () => tasks.sharingView(),
        () => stats.connectionViews.all(),
    );
    const { showSettings } = overview;
    const earlier = {
        ...preferencesHandlers(shared, showSession),
        ...creditsHandlers(shared),
        ...libraryHandlers(shared),
        ...studioHandlers(shared),
        ...catalogHandlers(shared),
        ...planningHandlers(shared),
        ...publishingHandlers(shared),
        ...stats,
        ...dataHandlers(shared),
        ...distribution,
        ...overview,
    };
    const tasks = tasksHandlers(shared, showSession, showSettings, native);
    return { ...earlier, ...tasks.handlers };
}

export type KernelHandlers = ReturnType<typeof buildHandlers>;

export class Kernel {
    private constructor(
        readonly config: KernelConfig,
        readonly database: SqliteDatabase,
        readonly handlers: KernelHandlers,
        readonly channels: readonly AnyChannel[],
        readonly preferences: PreferencesRepository,
        readonly backupScheduler: BackupScheduler,
        readonly taskScheduler: TaskSharingScheduler,
        readonly windowState: WindowStateStore,
        readonly queue: CommandQueue,
        readonly probe: FileProbe,
        private readonly noteChange: (now: Instant) => void,
    ) {}

    static databasePath(userDataDir: string): string {
        return join(userDataDir, DATABASE_FILE);
    }

    static boot(config: KernelConfig, native: Native): Kernel {
        const notice = Kernel.bootNotice(
            new SqliteRestorer(Kernel.databasePath(config.userDataDir), config.userDataDir, config.clock, config.logger).applyPending(),
            config.logger,
        );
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

        const shared = adapters(config, database);
        const handlers = buildHandlers(shared, notice, native);
        const channels: AnyChannel[] = [
            ...sharedChannels(handlers, native, config),
            ...preferencesChannels(handlers, native),
            ...creditsChannels(handlers),
            ...libraryChannels(handlers),
            ...studioChannels(handlers),
            ...catalogChannels(handlers),
            ...planningChannels(handlers),
            ...publishingChannels(handlers),
            ...statsChannels(handlers),
            ...dataChannels(handlers, native),
            ...distributionChannels(handlers, native),
            ...overviewChannels(handlers),
            ...tasksChannels(handlers, native),
        ];

        const windowState = new JsonWindowStateStore(join(config.userDataDir, 'window-state.json'));

        const kernel = new Kernel(
            config,
            database,
            handlers,
            channels,
            shared.preferences,
            shared.backupScheduler,
            shared.taskScheduler,
            windowState,
            shared.queue,
            shared.probe,
            shared.changes,
        );
        kernel.fillPlan();
        return kernel;
    }

    private static bootNotice(outcome: RestoreOutcome | null, logger: Logger): BootNoticeView | null {
        if (outcome === null || outcome.type === 'restored') {
            return outcome;
        }
        return { type: 'restore_failed', error: new ErrorMapper(logger).describe(outcome.error, 'Restore failed') };
    }

    static requestRestore(config: KernelConfig, path: string): void {
        restoreFromExportHandler(config).handle(path);
    }

    dispatcher(guard: TrustPolicy): Dispatcher {
        return new Dispatcher(
            guard,
            this.queue,
            new ErrorMapper(this.config.logger),
            { noteChange: this.noteChange },
            this.config.clock,
            () => {
                this.fillPlan();
            },
        );
    }

    fillPlan(): void {
        try {
            this.handlers.fillPlan.handle();
        } catch (error) {
            this.config.logger.error('Filling the publishing plan failed', error);
        }
    }

    close(): void {
        Object.values(this.handlers.signInStats).forEach((signIn) => {
            signIn.stop();
        });
        this.handlers.refreshStats.stop();
        try {
            this.database.checkpoint();
        } finally {
            this.database.close();
        }
    }
}
