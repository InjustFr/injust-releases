import { join } from 'node:path';
import type { Licence } from '../contract/channels';
import type { BootNoticeView } from '../contract/views';
import type { AppInfo, Versions } from './Application/AppInfo';
import { AcknowledgeReleaseDayHandler } from './Application/Catalog/AcknowledgeReleaseDay/AcknowledgeReleaseDayHandler';
import { AddNewSongToReleaseHandler } from './Application/Catalog/AddNewSongToRelease/AddNewSongToReleaseHandler';
import { AddTrackHandler } from './Application/Catalog/AddTrack/AddTrackHandler';
import { AttachSingleHandler } from './Application/Catalog/AttachSingle/AttachSingleHandler';
import { ChangeReleaseTypeHandler } from './Application/Catalog/ChangeReleaseType/ChangeReleaseTypeHandler';
import { ChooseCoverHandler } from './Application/Catalog/ChooseCover/ChooseCoverHandler';
import { CreateReleaseHandler } from './Application/Catalog/CreateRelease/CreateReleaseHandler';
import { DeleteReleaseHandler } from './Application/Catalog/DeleteRelease/DeleteReleaseHandler';
import { DetachSingleHandler } from './Application/Catalog/DetachSingle/DetachSingleHandler';
import { EditReleaseHandler } from './Application/Catalog/EditRelease/EditReleaseHandler';
import { ListReleasesHandler } from './Application/Catalog/ListReleases/ListReleasesHandler';
import { PromoteTrackToSingleHandler } from './Application/Catalog/PromoteTrackToSingle/PromoteTrackToSingleHandler';
import { RemoveTrackHandler } from './Application/Catalog/RemoveTrack/RemoveTrackHandler';
import { ReorderTracksHandler } from './Application/Catalog/ReorderTracks/ReorderTracksHandler';
import { RescheduleReleaseHandler } from './Application/Catalog/RescheduleRelease/RescheduleReleaseHandler';
import { ShowReleaseHandler } from './Application/Catalog/ShowRelease/ShowReleaseHandler';
import type { Clock } from './Application/Clock';
import { BackupScheduler } from './Application/Data/BackupScheduler';
import type { Logger } from './Application/Logger';
import { ChooseAppearanceHandler } from './Application/Preferences/ChooseAppearance/ChooseAppearanceHandler';
import { AddPlanStepHandler } from './Application/Planning/AddPlanStep/AddPlanStepHandler';
import { CatchUpPlanHandler } from './Application/Planning/CatchUpPlan/CatchUpPlanHandler';
import { DeletePlanStepHandler } from './Application/Planning/DeletePlanStep/DeletePlanStepHandler';
import { EditPlanStepHandler } from './Application/Planning/EditPlanStep/EditPlanStepHandler';
import { MovePlanStepHandler } from './Application/Planning/MovePlanStep/MovePlanStepHandler';
import { PinPlanStepHandler } from './Application/Planning/PinPlanStep/PinPlanStepHandler';
import { RestoreTemplateStepsHandler } from './Application/Planning/RestoreTemplateSteps/RestoreTemplateStepsHandler';
import { SetStepStatusHandler } from './Application/Planning/SetStepStatus/SetStepStatusHandler';
import { ShowNextHandler } from './Application/Planning/ShowNext/ShowNextHandler';
import { ChooseLanguageHandler } from './Application/Preferences/ChooseLanguage/ChooseLanguageHandler';
import { ShowSessionHandler } from './Application/Preferences/ShowSession/ShowSessionHandler';
import { ShowSettingsHandler } from './Application/Preferences/ShowSettings/ShowSettingsHandler';
import { AddStageHandler } from './Application/Studio/AddStage/AddStageHandler';
import { ChooseFinalMasterHandler } from './Application/Studio/ChooseFinalMaster/ChooseFinalMasterHandler';
import { CompleteSongStagesHandler } from './Application/Studio/CompleteSongStages/CompleteSongStagesHandler';
import { CreateSongHandler } from './Application/Studio/CreateSong/CreateSongHandler';
import { DeleteSongHandler } from './Application/Studio/DeleteSong/DeleteSongHandler';
import { DescribeStageHandler } from './Application/Studio/DescribeStage/DescribeStageHandler';
import { EditSongHandler } from './Application/Studio/EditSong/EditSongHandler';
import { ListSongsHandler } from './Application/Studio/ListSongs/ListSongsHandler';
import { RemoveStageHandler } from './Application/Studio/RemoveStage/RemoveStageHandler';
import { RenameStageHandler } from './Application/Studio/RenameStage/RenameStageHandler';
import { ReorderStagesHandler } from './Application/Studio/ReorderStages/ReorderStagesHandler';
import { SetStageStatusHandler } from './Application/Studio/SetStageStatus/SetStageStatusHandler';
import { ShelveSongHandler } from './Application/Studio/ShelveSong/ShelveSongHandler';
import { ShowSongHandler } from './Application/Studio/ShowSong/ShowSongHandler';
import { UnshelveSongHandler } from './Application/Studio/UnshelveSong/UnshelveSongHandler';
import type { SystemLanguages } from './Application/SystemLanguages';
import { Today } from './Application/Today';
import type { WindowStateStore } from './Application/WindowStateStore';
import type { PreferencesRepository } from './Domain/Preferences/PreferencesRepository';
import { StatMissingLinks } from './Infrastructure/Files/StatMissingLinks';
import { Migrator } from './Infrastructure/Persistence/Sqlite/Migrator';
import { SCHEMA_MIGRATIONS } from './Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { Snapshots } from './Infrastructure/Persistence/Sqlite/Snapshots';
import { SqliteCatalogReader } from './Infrastructure/Persistence/Sqlite/SqliteCatalogReader';
import { SqliteDatabase } from './Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { SqliteDatabaseFacts } from './Infrastructure/Persistence/Sqlite/SqliteDatabaseFacts';
import { SqliteLinkPaths } from './Infrastructure/Persistence/Sqlite/SqliteLinkPaths';
import { SqlitePlanRepository } from './Infrastructure/Persistence/Sqlite/SqlitePlanRepository';
import { SqlitePreferencesRepository } from './Infrastructure/Persistence/Sqlite/SqlitePreferencesRepository';
import { SqliteReleaseLinks } from './Infrastructure/Persistence/Sqlite/SqliteReleaseLinks';
import { SqliteReleaseRepository } from './Infrastructure/Persistence/Sqlite/SqliteReleaseRepository';
import { SqliteSongLinks } from './Infrastructure/Persistence/Sqlite/SqliteSongLinks';
import { SqliteSongRepository } from './Infrastructure/Persistence/Sqlite/SqliteSongRepository';
import { SqliteTransaction } from './Infrastructure/Persistence/Sqlite/SqliteTransaction';
import { JsonWindowStateStore } from './Infrastructure/System/JsonWindowStateStore';
import { acknowledgeReleaseDayChannel } from './Presentation/Ipc/Catalog/AcknowledgeReleaseDayChannel';
import { addNewSongToReleaseChannel } from './Presentation/Ipc/Catalog/AddNewSongToReleaseChannel';
import { addTrackChannel } from './Presentation/Ipc/Catalog/AddTrackChannel';
import { attachSingleChannel } from './Presentation/Ipc/Catalog/AttachSingleChannel';
import { changeReleaseTypeChannel } from './Presentation/Ipc/Catalog/ChangeReleaseTypeChannel';
import { chooseCoverChannel } from './Presentation/Ipc/Catalog/ChooseCoverChannel';
import { createReleaseChannel } from './Presentation/Ipc/Catalog/CreateReleaseChannel';
import { deleteReleaseChannel } from './Presentation/Ipc/Catalog/DeleteReleaseChannel';
import { detachSingleChannel } from './Presentation/Ipc/Catalog/DetachSingleChannel';
import { editReleaseChannel } from './Presentation/Ipc/Catalog/EditReleaseChannel';
import { listReleasesChannel } from './Presentation/Ipc/Catalog/ListReleasesChannel';
import { promoteTrackToSingleChannel } from './Presentation/Ipc/Catalog/PromoteTrackToSingleChannel';
import { removeTrackChannel } from './Presentation/Ipc/Catalog/RemoveTrackChannel';
import { reorderTracksChannel } from './Presentation/Ipc/Catalog/ReorderTracksChannel';
import { rescheduleReleaseChannel } from './Presentation/Ipc/Catalog/RescheduleReleaseChannel';
import { showReleaseChannel } from './Presentation/Ipc/Catalog/ShowReleaseChannel';
import type { AnyChannel } from './Presentation/Ipc/Channel';
import { CommandQueue } from './Presentation/Ipc/CommandQueue';
import { Dispatcher } from './Presentation/Ipc/Dispatcher';
import { ErrorMapper } from './Presentation/Ipc/ErrorMapper';
import { addPlanStepChannel } from './Presentation/Ipc/Planning/AddPlanStepChannel';
import { catchUpPlanChannel } from './Presentation/Ipc/Planning/CatchUpPlanChannel';
import { deletePlanStepChannel } from './Presentation/Ipc/Planning/DeletePlanStepChannel';
import { editPlanStepChannel } from './Presentation/Ipc/Planning/EditPlanStepChannel';
import { movePlanStepChannel } from './Presentation/Ipc/Planning/MovePlanStepChannel';
import { pinPlanStepChannel } from './Presentation/Ipc/Planning/PinPlanStepChannel';
import { restoreTemplateStepsChannel } from './Presentation/Ipc/Planning/RestoreTemplateStepsChannel';
import { setStepStatusChannel } from './Presentation/Ipc/Planning/SetStepStatusChannel';
import { showNextChannel } from './Presentation/Ipc/Planning/ShowNextChannel';
import { chooseAppearanceChannel } from './Presentation/Ipc/Preferences/ChooseAppearanceChannel';
import { chooseLanguageChannel } from './Presentation/Ipc/Preferences/ChooseLanguageChannel';
import { showSessionChannel } from './Presentation/Ipc/Preferences/ShowSessionChannel';
import { showSettingsChannel } from './Presentation/Ipc/Preferences/ShowSettingsChannel';
import type { TrustPolicy } from './Presentation/Ipc/SenderGuard';
import { openExternalChannel } from './Presentation/Ipc/Shell/OpenExternalChannel';
import { openLicencesChannel } from './Presentation/Ipc/Shell/OpenLicencesChannel';
import { addStageChannel } from './Presentation/Ipc/Studio/AddStageChannel';
import { chooseFinalMasterChannel } from './Presentation/Ipc/Studio/ChooseFinalMasterChannel';
import { completeSongStagesChannel } from './Presentation/Ipc/Studio/CompleteSongStagesChannel';
import { createSongChannel } from './Presentation/Ipc/Studio/CreateSongChannel';
import { deleteSongChannel } from './Presentation/Ipc/Studio/DeleteSongChannel';
import { describeStageChannel } from './Presentation/Ipc/Studio/DescribeStageChannel';
import { editSongChannel } from './Presentation/Ipc/Studio/EditSongChannel';
import { listSongsChannel } from './Presentation/Ipc/Studio/ListSongsChannel';
import { removeStageChannel } from './Presentation/Ipc/Studio/RemoveStageChannel';
import { renameStageChannel } from './Presentation/Ipc/Studio/RenameStageChannel';
import { reorderStagesChannel } from './Presentation/Ipc/Studio/ReorderStagesChannel';
import { setStageStatusChannel } from './Presentation/Ipc/Studio/SetStageStatusChannel';
import { shelveSongChannel } from './Presentation/Ipc/Studio/ShelveSongChannel';
import { showSongChannel } from './Presentation/Ipc/Studio/ShowSongChannel';
import { unshelveSongChannel } from './Presentation/Ipc/Studio/UnshelveSongChannel';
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
    listReleases: ListReleasesHandler;
    showRelease: ShowReleaseHandler;
    createRelease: CreateReleaseHandler;
    editRelease: EditReleaseHandler;
    rescheduleRelease: RescheduleReleaseHandler;
    changeReleaseType: ChangeReleaseTypeHandler;
    deleteRelease: DeleteReleaseHandler;
    addTrack: AddTrackHandler;
    addNewSongToRelease: AddNewSongToReleaseHandler;
    removeTrack: RemoveTrackHandler;
    reorderTracks: ReorderTracksHandler;
    promoteTrackToSingle: PromoteTrackToSingleHandler;
    attachSingle: AttachSingleHandler;
    detachSingle: DetachSingleHandler;
    chooseCover: ChooseCoverHandler;
    acknowledgeReleaseDay: AcknowledgeReleaseDayHandler;
    listSongs: ListSongsHandler;
    showSong: ShowSongHandler;
    createSong: CreateSongHandler;
    editSong: EditSongHandler;
    deleteSong: DeleteSongHandler;
    shelveSong: ShelveSongHandler;
    unshelveSong: UnshelveSongHandler;
    setStageStatus: SetStageStatusHandler;
    addStage: AddStageHandler;
    renameStage: RenameStageHandler;
    describeStage: DescribeStageHandler;
    reorderStages: ReorderStagesHandler;
    removeStage: RemoveStageHandler;
    completeSongStages: CompleteSongStagesHandler;
    chooseFinalMaster: ChooseFinalMasterHandler;
    showNext: ShowNextHandler;
    setStepStatus: SetStepStatusHandler;
    addPlanStep: AddPlanStepHandler;
    editPlanStep: EditPlanStepHandler;
    movePlanStep: MovePlanStepHandler;
    pinPlanStep: PinPlanStepHandler;
    deletePlanStep: DeletePlanStepHandler;
    restoreTemplateSteps: RestoreTemplateStepsHandler;
    catchUpPlan: CatchUpPlanHandler;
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
        const songs = new SqliteSongRepository(database);
        const releases = new SqliteReleaseRepository(database);
        const plans = new SqlitePlanRepository(database);
        const linkPaths = new SqliteLinkPaths(database);
        const songLinks = new SqliteSongLinks(database);
        const catalog = new SqliteCatalogReader(releases, songs, plans);
        const showSong = new ShowSongHandler(catalog, today);
        const missingLinks = new StatMissingLinks(linkPaths);
        const showRelease = new ShowReleaseHandler(catalog, missingLinks, today);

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
            listReleases: new ListReleasesHandler(catalog, missingLinks, today),
            showRelease,
            createRelease: new CreateReleaseHandler(releases, plans, transaction, today),
            editRelease: new EditReleaseHandler(releases, transaction, today, showRelease),
            rescheduleRelease: new RescheduleReleaseHandler(releases, transaction, today, showRelease),
            changeReleaseType: new ChangeReleaseTypeHandler(releases, plans, transaction, today, showRelease),
            deleteRelease: new DeleteReleaseHandler(releases, transaction),
            addTrack: new AddTrackHandler(releases, songs, transaction, today, showRelease),
            addNewSongToRelease: new AddNewSongToReleaseHandler(releases, songs, transaction, today, showRelease),
            removeTrack: new RemoveTrackHandler(releases, songs, transaction, today, showRelease),
            reorderTracks: new ReorderTracksHandler(releases, transaction, today, showRelease),
            promoteTrackToSingle: new PromoteTrackToSingleHandler(releases, songs, plans, transaction, today),
            attachSingle: new AttachSingleHandler(releases, songs, transaction, today, showRelease),
            detachSingle: new DetachSingleHandler(releases, transaction, today, showRelease),
            chooseCover: new ChooseCoverHandler(releases, new SqliteReleaseLinks(linkPaths), transaction, today, showRelease),
            acknowledgeReleaseDay: new AcknowledgeReleaseDayHandler(releases, transaction, today, showRelease),
            listSongs: new ListSongsHandler(catalog, today),
            showSong,
            createSong: new CreateSongHandler(songs, transaction, today),
            editSong: new EditSongHandler(songs, transaction, today, showSong),
            deleteSong: new DeleteSongHandler(songs, releases, transaction, today),
            shelveSong: new ShelveSongHandler(songs, releases, transaction, today, showSong),
            unshelveSong: new UnshelveSongHandler(songs, transaction, today, showSong),
            setStageStatus: new SetStageStatusHandler(songs, transaction, today, showSong),
            addStage: new AddStageHandler(songs, transaction, today, showSong),
            renameStage: new RenameStageHandler(songs, transaction, today, showSong),
            describeStage: new DescribeStageHandler(songs, transaction, today, showSong),
            reorderStages: new ReorderStagesHandler(songs, transaction, today, showSong),
            removeStage: new RemoveStageHandler(songs, songLinks, transaction, today, showSong),
            completeSongStages: new CompleteSongStagesHandler(songs, transaction, today, showSong),
            chooseFinalMaster: new ChooseFinalMasterHandler(songs, songLinks, transaction, today, showSong),
            showNext: new ShowNextHandler(catalog, missingLinks, today),
            setStepStatus: new SetStepStatusHandler(plans, transaction, today, showRelease),
            addPlanStep: new AddPlanStepHandler(releases, plans, transaction, today, showRelease),
            editPlanStep: new EditPlanStepHandler(plans, transaction, showRelease),
            movePlanStep: new MovePlanStepHandler(releases, plans, transaction, showRelease),
            pinPlanStep: new PinPlanStepHandler(releases, plans, transaction, showRelease),
            deletePlanStep: new DeletePlanStepHandler(plans, transaction, showRelease),
            restoreTemplateSteps: new RestoreTemplateStepsHandler(releases, plans, transaction, today, showRelease),
            catchUpPlan: new CatchUpPlanHandler(releases, plans, transaction, today, showRelease),
        };

        const channels: AnyChannel[] = [
            showSessionChannel(handlers.showSession),
            showSettingsChannel(handlers.showSettings),
            chooseLanguageChannel(handlers.chooseLanguage, native.menu),
            chooseAppearanceChannel(handlers.chooseAppearance, native.appearance),
            listReleasesChannel(handlers.listReleases),
            showReleaseChannel(handlers.showRelease),
            createReleaseChannel(handlers.createRelease),
            editReleaseChannel(handlers.editRelease),
            rescheduleReleaseChannel(handlers.rescheduleRelease),
            changeReleaseTypeChannel(handlers.changeReleaseType),
            deleteReleaseChannel(handlers.deleteRelease),
            addTrackChannel(handlers.addTrack),
            addNewSongToReleaseChannel(handlers.addNewSongToRelease),
            removeTrackChannel(handlers.removeTrack),
            reorderTracksChannel(handlers.reorderTracks),
            promoteTrackToSingleChannel(handlers.promoteTrackToSingle),
            attachSingleChannel(handlers.attachSingle),
            detachSingleChannel(handlers.detachSingle),
            chooseCoverChannel(handlers.chooseCover),
            acknowledgeReleaseDayChannel(handlers.acknowledgeReleaseDay),
            listSongsChannel(handlers.listSongs),
            showSongChannel(handlers.showSong),
            createSongChannel(handlers.createSong),
            editSongChannel(handlers.editSong),
            deleteSongChannel(handlers.deleteSong),
            shelveSongChannel(handlers.shelveSong),
            unshelveSongChannel(handlers.unshelveSong),
            setStageStatusChannel(handlers.setStageStatus),
            addStageChannel(handlers.addStage),
            renameStageChannel(handlers.renameStage),
            describeStageChannel(handlers.describeStage),
            reorderStagesChannel(handlers.reorderStages),
            removeStageChannel(handlers.removeStage),
            completeSongStagesChannel(handlers.completeSongStages),
            chooseFinalMasterChannel(handlers.chooseFinalMaster),
            showNextChannel(handlers.showNext),
            setStepStatusChannel(handlers.setStepStatus),
            addPlanStepChannel(handlers.addPlanStep),
            editPlanStepChannel(handlers.editPlanStep),
            movePlanStepChannel(handlers.movePlanStep),
            pinPlanStepChannel(handlers.pinPlanStep),
            deletePlanStepChannel(handlers.deletePlanStep),
            restoreTemplateStepsChannel(handlers.restoreTemplateSteps),
            catchUpPlanChannel(handlers.catchUpPlan),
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
