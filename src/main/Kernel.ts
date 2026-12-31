import { join } from 'node:path';
import { EditReleaseGenresHandler } from './Catalog/Application/EditReleaseGenres/EditReleaseGenresHandler';
import { CreateContributorHandler } from './Credits/Application/CreateContributor/CreateContributorHandler';
import { DeleteContributorHandler } from './Credits/Application/DeleteContributor/DeleteContributorHandler';
import { EditContributorHandler } from './Credits/Application/EditContributor/EditContributorHandler';
import { ListContributorsHandler } from './Credits/Application/ListContributors/ListContributorsHandler';
import { SetSongCreditsHandler } from './Studio/Application/SetSongCredits/SetSongCreditsHandler';
import { SaveReleaseSheetHandler } from './Distribution/Application/SaveReleaseSheet/SaveReleaseSheetHandler';
import { ShowReleaseSheetHandler } from './Distribution/Application/ShowReleaseSheet/ShowReleaseSheetHandler';
import { EditArtistIdentityHandler } from './Preferences/Application/EditArtistIdentity/EditArtistIdentityHandler';
import { EditSongLyricsHandler } from './Studio/Application/EditSongLyrics/EditSongLyricsHandler';
import { EditSongMetadataHandler } from './Studio/Application/EditSongMetadata/EditSongMetadataHandler';
import { RecordSacemDeclarationHandler } from './Studio/Application/RecordSacemDeclaration/RecordSacemDeclarationHandler';
import { CachedMediaHeaders } from './Library/Infrastructure/Files/CachedMediaHeaders';
import { NodeMediaHeaders } from './Library/Infrastructure/Files/NodeMediaHeaders';
import { SqliteContributorRepository } from './Credits/Infrastructure/Persistence/Sqlite/SqliteContributorRepository';
import { SqliteSongCreditsRepository } from './Credits/Infrastructure/Persistence/Sqlite/SqliteSongCreditsRepository';
import { editReleaseGenresChannel } from './Catalog/Presentation/Ipc/EditReleaseGenresChannel';
import { createContributorChannel } from './Credits/Presentation/Ipc/CreateContributorChannel';
import { deleteContributorChannel } from './Credits/Presentation/Ipc/DeleteContributorChannel';
import { editContributorChannel } from './Credits/Presentation/Ipc/EditContributorChannel';
import { listContributorsChannel } from './Credits/Presentation/Ipc/ListContributorsChannel';
import { setSongCreditsChannel } from './Studio/Presentation/Ipc/SetSongCreditsChannel';
import { saveReleaseSheetChannel } from './Distribution/Presentation/Ipc/SaveReleaseSheetChannel';
import { showReleaseSheetChannel } from './Distribution/Presentation/Ipc/ShowReleaseSheetChannel';
import { editArtistIdentityChannel } from './Preferences/Presentation/Ipc/EditArtistIdentityChannel';
import { editSongLyricsChannel } from './Studio/Presentation/Ipc/EditSongLyricsChannel';
import { editSongMetadataChannel } from './Studio/Presentation/Ipc/EditSongMetadataChannel';
import { recordSacemDeclarationChannel } from './Studio/Presentation/Ipc/RecordSacemDeclarationChannel';
import { MessageSheetLabels } from './Shared/Presentation/Window/i18n/MessageSheetLabels';
import { ClipFolderScanner } from './Publishing/Application/ClipFolderScanner';
import { ImportClipsHandler } from './Publishing/Application/ImportClips/ImportClipsHandler';
import { MarkClipsUsedHandler } from './Publishing/Application/MarkClipsUsed/MarkClipsUsedHandler';
import { PickClipHandler } from './Publishing/Application/PickClip/PickClipHandler';
import { PreviewClipImportHandler } from './Publishing/Application/PreviewClipImport/PreviewClipImportHandler';
import { SetPostClipsHandler } from './Publishing/Application/SetPostClips/SetPostClipsHandler';
import { ShowFootageHandler } from './Publishing/Application/ShowFootage/ShowFootageHandler';
import { ShowSeriesHandler } from './Publishing/Application/ShowSeries/ShowSeriesHandler';
import { ShowSeriesEpisodesHandler } from './Publishing/Application/ShowSeriesEpisodes/ShowSeriesEpisodesHandler';
import { CreateSeriesHandler } from './Publishing/Application/CreateSeries/CreateSeriesHandler';
import { EditSeriesHandler } from './Publishing/Application/EditSeries/EditSeriesHandler';
import { SetSeriesStateHandler } from './Publishing/Application/SetSeriesState/SetSeriesStateHandler';
import { DeleteSeriesHandler } from './Publishing/Application/DeleteSeries/DeleteSeriesHandler';
import { ChooseRhythmSeriesHandler } from './Publishing/Application/ChooseRhythmSeries/ChooseRhythmSeriesHandler';
import { showSeriesChannel } from './Publishing/Presentation/Ipc/ShowSeriesChannel';
import { showSeriesEpisodesChannel } from './Publishing/Presentation/Ipc/ShowSeriesEpisodesChannel';
import { createSeriesChannel } from './Publishing/Presentation/Ipc/CreateSeriesChannel';
import { editSeriesChannel } from './Publishing/Presentation/Ipc/EditSeriesChannel';
import { setSeriesStateChannel } from './Publishing/Presentation/Ipc/SetSeriesStateChannel';
import { deleteSeriesChannel } from './Publishing/Presentation/Ipc/DeleteSeriesChannel';
import { chooseRhythmSeriesChannel } from './Publishing/Presentation/Ipc/ChooseRhythmSeriesChannel';
import { TagClipsHandler } from './Publishing/Application/TagClips/TagClipsHandler';
import { UndoClipImportHandler } from './Publishing/Application/UndoClipImport/UndoClipImportHandler';
import { UnpickClipHandler } from './Publishing/Application/UnpickClip/UnpickClipHandler';
import { CachedVideoHeaders } from './Library/Application/CachedVideoHeaders';
import { NodeVideoHeaders } from './Library/Infrastructure/Files/NodeVideoHeaders';
import { SqliteSeriesRepository } from './Publishing/Infrastructure/Persistence/Sqlite/SqliteSeriesRepository';
import { SqliteShootRepository } from './Publishing/Infrastructure/Persistence/Sqlite/SqliteShootRepository';
import { SqliteClipRepository } from './Publishing/Infrastructure/Persistence/Sqlite/SqliteClipRepository';
import { importClipsChannel } from './Publishing/Presentation/Ipc/ImportClipsChannel';
import { markClipsUsedChannel } from './Publishing/Presentation/Ipc/MarkClipsUsedChannel';
import { pickClipChannel } from './Publishing/Presentation/Ipc/PickClipChannel';
import { previewClipImportChannel } from './Publishing/Presentation/Ipc/PreviewClipImportChannel';
import { setPostClipsChannel } from './Publishing/Presentation/Ipc/SetPostClipsChannel';
import { showFootageChannel } from './Publishing/Presentation/Ipc/ShowFootageChannel';
import { tagClipsChannel } from './Publishing/Presentation/Ipc/TagClipsChannel';
import { undoClipImportChannel } from './Publishing/Presentation/Ipc/UndoClipImportChannel';
import { unpickClipChannel } from './Publishing/Presentation/Ipc/UnpickClipChannel';
import { ConfigurePublishingHandler } from './Preferences/Application/ConfigurePublishing/ConfigurePublishingHandler';
import { AddPostHandler } from './Publishing/Application/AddPost/AddPostHandler';
import { DeletePostHandler } from './Publishing/Application/DeletePost/DeletePostHandler';
import { EditPostHandler } from './Publishing/Application/EditPost/EditPostHandler';
import { MovePostHandler } from './Publishing/Application/MovePost/MovePostHandler';
import { SwapPostsHandler } from './Publishing/Application/SwapPosts/SwapPostsHandler';
import { ReplacePostSeriesHandler } from './Publishing/Application/ReplacePostSeries/ReplacePostSeriesHandler';
import { StepVideos } from './Publishing/Application/StepVideos';
import { RestorePostDaysHandler } from './Publishing/Application/RestorePostDays/RestorePostDaysHandler';
import { FillPlanHandler } from './Publishing/Application/FillPlan/FillPlanHandler';
import { SetPostStatusHandler } from './Publishing/Application/SetPostStatus/SetPostStatusHandler';
import { SetVideoProgressHandler } from './Publishing/Application/SetVideoProgress/SetVideoProgressHandler';
import { MarkShootHandler } from './Publishing/Application/MarkShoot/MarkShootHandler';
import { PreviewShootHandler } from './Publishing/Application/PreviewShoot/PreviewShootHandler';
import { ShowPublishingHandler } from './Publishing/Application/ShowPublishing/ShowPublishingHandler';
import { StartPromotionHandler } from './Publishing/Application/StartPromotion/StartPromotionHandler';
import { StopPromotionHandler } from './Publishing/Application/StopPromotion/StopPromotionHandler';
import { SqlitePostRepository } from './Publishing/Infrastructure/Persistence/Sqlite/SqlitePostRepository';
import { SqliteSongPromotionRepository } from './Publishing/Infrastructure/Persistence/Sqlite/SqliteSongPromotionRepository';
import { configurePublishingChannel } from './Preferences/Presentation/Ipc/ConfigurePublishingChannel';
import { addPostChannel } from './Publishing/Presentation/Ipc/AddPostChannel';
import { deletePostChannel } from './Publishing/Presentation/Ipc/DeletePostChannel';
import { editPostChannel } from './Publishing/Presentation/Ipc/EditPostChannel';
import { movePostChannel } from './Publishing/Presentation/Ipc/MovePostChannel';
import { swapPostsChannel } from './Publishing/Presentation/Ipc/SwapPostsChannel';
import { replacePostSeriesChannel } from './Publishing/Presentation/Ipc/ReplacePostSeriesChannel';
import { restorePostDaysChannel } from './Publishing/Presentation/Ipc/RestorePostDaysChannel';
import { setPostStatusChannel } from './Publishing/Presentation/Ipc/SetPostStatusChannel';
import { setVideoProgressChannel } from './Publishing/Presentation/Ipc/SetVideoProgressChannel';
import { markShootChannel } from './Publishing/Presentation/Ipc/MarkShootChannel';
import { previewShootChannel } from './Publishing/Presentation/Ipc/PreviewShootChannel';
import { showPublishingChannel } from './Publishing/Presentation/Ipc/ShowPublishingChannel';
import { startPromotionChannel } from './Publishing/Presentation/Ipc/StartPromotionChannel';
import { stopPromotionChannel } from './Publishing/Presentation/Ipc/StopPromotionChannel';
import { ApplyTaskJournalHandler } from './Tasks/Application/ApplyTaskJournal/ApplyTaskJournalHandler';
import { ConfigureTaskSharingHandler } from './Tasks/Application/ConfigureTaskSharing/ConfigureTaskSharingHandler';
import { PublishTaskFeedHandler } from './Tasks/Application/PublishTaskFeed/PublishTaskFeedHandler';
import { SaveSuperProductivityPluginHandler } from './Tasks/Application/SaveSuperProductivityPlugin/SaveSuperProductivityPluginHandler';
import { TaskSharingScheduler } from './Tasks/Application/TaskSharingScheduler';
import { SyncMossyDewHandler } from './Tasks/Application/SyncMossyDew/SyncMossyDewHandler';
import { TaskSync } from './Tasks/Application/TaskSync';
import { TaskSharingViews } from './Tasks/Application/TaskSharingViews';
import { LibraryPath } from './Library/Domain/LibraryPath';
import type { Instant } from './Shared/Domain/Instant';
import { SqliteMossyDewLinkRepository } from './Tasks/Infrastructure/Persistence/Sqlite/SqliteMossyDewLinkRepository';
import { SqliteTaskSharingRepository } from './Tasks/Infrastructure/Persistence/Sqlite/SqliteTaskSharingRepository';
import { BundledPluginArchive } from './Tasks/Infrastructure/System/BundledPluginArchive';
import { HttpMossyDewApi } from './Tasks/Infrastructure/Http/HttpMossyDewApi';
import type { MossyDewEndpoint } from './Tasks/Infrastructure/Http/MossyDewRequest';
import { NodeJournalReader } from './Tasks/Infrastructure/System/NodeJournalReader';
import { NodeTaskFeedStore } from './Tasks/Infrastructure/System/NodeTaskFeedStore';
import { Sha256Digest } from './Tasks/Infrastructure/System/Sha256Digest';
import { configureTaskSharingChannel } from './Tasks/Presentation/Ipc/ConfigureTaskSharingChannel';
import { saveSpPluginChannel } from './Tasks/Presentation/Ipc/SaveSpPluginChannel';
import { MessageCatalogueTitles } from './Shared/Presentation/Window/i18n/MessageCatalogueTitles';
import { DeleteStatImportHandler } from './Stats/Application/DeleteStatImport/DeleteStatImportHandler';
import { ImportStatsHandler } from './Stats/Application/ImportStats/ImportStatsHandler';
import { MatchStatRowHandler } from './Stats/Application/MatchStatRow/MatchStatRowHandler';
import { PreviewStatsImportHandler } from './Stats/Application/PreviewStatsImport/PreviewStatsImportHandler';
import { RematchStatRowsHandler } from './Stats/Application/RematchStatRows/RematchStatRowsHandler';
import { ShowPromotionReviewHandler } from './Stats/Application/ShowPromotionReview/ShowPromotionReviewHandler';
import { ShowStatsHandler } from './Stats/Application/ShowStats/ShowStatsHandler';
import { UnmatchStatRowHandler } from './Stats/Application/UnmatchStatRow/UnmatchStatRowHandler';
import { NodeStatsFileReader } from './Stats/Infrastructure/Files/NodeStatsFileReader';
import { SqliteStatsRepository } from './Stats/Infrastructure/Persistence/Sqlite/SqliteStatsRepository';
import { deleteStatImportChannel } from './Stats/Presentation/Ipc/DeleteStatImportChannel';
import { importStatsChannel } from './Stats/Presentation/Ipc/ImportStatsChannel';
import { matchStatRowChannel } from './Stats/Presentation/Ipc/MatchStatRowChannel';
import { previewStatsImportChannel } from './Stats/Presentation/Ipc/PreviewStatsImportChannel';
import { rematchStatRowsChannel } from './Stats/Presentation/Ipc/RematchStatRowsChannel';
import { showPromotionReviewChannel } from './Stats/Presentation/Ipc/ShowPromotionReviewChannel';
import { showStatsChannel } from './Stats/Presentation/Ipc/ShowStatsChannel';
import { unmatchStatRowChannel } from './Stats/Presentation/Ipc/UnmatchStatRowChannel';
import type { Licence } from '../contract/channels';
import type { BootNoticeView } from '../contract/views';
import type { AppInfo, Versions } from './Shared/Application/AppInfo';
import { AcknowledgeReleaseDayHandler } from './Catalog/Application/AcknowledgeReleaseDay/AcknowledgeReleaseDayHandler';
import { AddNewSongToReleaseHandler } from './Catalog/Application/AddNewSongToRelease/AddNewSongToReleaseHandler';
import { AddTrackHandler } from './Catalog/Application/AddTrack/AddTrackHandler';
import { AttachSingleHandler } from './Catalog/Application/AttachSingle/AttachSingleHandler';
import { ChangeReleaseTypeHandler } from './Planning/Application/ChangeReleaseType/ChangeReleaseTypeHandler';
import { ChooseCoverHandler } from './Catalog/Application/ChooseCover/ChooseCoverHandler';
import { CreateReleaseHandler } from './Planning/Application/CreateRelease/CreateReleaseHandler';
import { DeleteReleaseHandler } from './Catalog/Application/DeleteRelease/DeleteReleaseHandler';
import { DetachSingleHandler } from './Catalog/Application/DetachSingle/DetachSingleHandler';
import { EditReleaseHandler } from './Catalog/Application/EditRelease/EditReleaseHandler';
import { ListReleasesHandler } from './Overview/Application/ListReleases/ListReleasesHandler';
import { PromoteTrackToSingleHandler } from './Planning/Application/PromoteTrackToSingle/PromoteTrackToSingleHandler';
import { RemoveTrackHandler } from './Catalog/Application/RemoveTrack/RemoveTrackHandler';
import { ReorderTracksHandler } from './Catalog/Application/ReorderTracks/ReorderTracksHandler';
import { RescheduleReleaseHandler } from './Catalog/Application/RescheduleRelease/RescheduleReleaseHandler';
import { SingleFamilies } from './Catalog/Application/SingleFamilies';
import { ShowReleaseHandler } from './Overview/Application/ShowRelease/ShowReleaseHandler';
import type { Clock } from './Shared/Application/Clock';
import { BackUpNowHandler } from './Data/Application/BackUpNow/BackUpNowHandler';
import { BackupScheduler } from './Data/Application/BackupScheduler';
import { ChooseBackupFolderHandler } from './Data/Application/ChooseBackupFolder/ChooseBackupFolderHandler';
import { ConfigureBackupHandler } from './Data/Application/ConfigureBackup/ConfigureBackupHandler';
import { ExportDataHandler } from './Data/Application/ExportData/ExportDataHandler';
import { RestoreFromExportHandler } from './Data/Application/RestoreFromExport/RestoreFromExportHandler';
import { AcceptLinkSuggestionsHandler } from './Library/Application/AcceptLinkSuggestions/AcceptLinkSuggestionsHandler';
import { AddLibraryRootHandler } from './Library/Application/AddLibraryRoot/AddLibraryRootHandler';
import { EditFileLinkHandler } from './Library/Application/EditFileLink/EditFileLinkHandler';
import { FileLinkPresenter } from './Library/Application/FileLinkPresenter';
import type { FileProbe } from './Library/Application/FileProbe';
import { FolderWalker } from './Library/Application/FolderWalker';
import { ImportSongFoldersHandler } from './Catalog/Application/ImportSongFolders/ImportSongFoldersHandler';
import { UndoSongFolderImportHandler } from './Catalog/Application/UndoSongFolderImport/UndoSongFolderImportHandler';
import { ResolveLibraryRootHandler } from './Library/Application/ResolveLibraryRoot/ResolveLibraryRootHandler';
import { LinkFilesHandler } from './Library/Application/LinkFiles/LinkFilesHandler';
import { LinkReader } from './Library/Application/LinkReader';
import { LinkTargets } from './Library/Application/LinkTargets';
import { LinkWriter } from './Library/Application/LinkWriter';
import { LocateMissingFileHandler } from './Library/Application/LocateMissingFile/LocateMissingFileHandler';
import { MoveLibraryRootHandler } from './Library/Application/MoveLibraryRoot/MoveLibraryRootHandler';
import { OpenLinkedMediaHandler } from './Library/Application/OpenLinkedMedia/OpenLinkedMediaHandler';
import { PreviewSongFolderImportHandler } from './Catalog/Application/PreviewSongFolderImport/PreviewSongFolderImportHandler';
import { RelinkFileHandler } from './Library/Application/RelinkFile/RelinkFileHandler';
import { RemoveLibraryRootHandler } from './Library/Application/RemoveLibraryRoot/RemoveLibraryRootHandler';
import { RenameLibraryRootHandler } from './Library/Application/RenameLibraryRoot/RenameLibraryRootHandler';
import { ResolveLinkedFileHandler } from './Library/Application/ResolveLinkedFile/ResolveLinkedFileHandler';
import { ScanLinkSuggestionsHandler } from './Overview/Application/ScanLinkSuggestions/ScanLinkSuggestionsHandler';
import { ShowLibraryHandler } from './Library/Application/ShowLibrary/ShowLibraryHandler';
import { LinkChoices } from './Library/Application/LinkChoices';
import { SongRemoval } from './Catalog/Application/SongRemoval';
import { SongFolderImportPlanner } from './Catalog/Application/SongFolderImportPlanner';
import { SongFolderScanner } from './Catalog/Application/SongFolderScanner';
import { AttachFileLinkHandler } from './Studio/Application/AttachFileLink/AttachFileLinkHandler';
import { UnlinkFileHandler } from './Library/Application/UnlinkFile/UnlinkFileHandler';
import type { Logger } from './Shared/Application/Logger';
import { ChooseAppearanceHandler } from './Preferences/Application/ChooseAppearance/ChooseAppearanceHandler';
import { CompleteOnboardingHandler } from './Preferences/Application/CompleteOnboarding/CompleteOnboardingHandler';
import { AddPlanStepHandler } from './Planning/Application/AddPlanStep/AddPlanStepHandler';
import { CatchUpPlanHandler } from './Planning/Application/CatchUpPlan/CatchUpPlanHandler';
import { DeletePlanStepHandler } from './Planning/Application/DeletePlanStep/DeletePlanStepHandler';
import { EditPlanStepHandler } from './Planning/Application/EditPlanStep/EditPlanStepHandler';
import { MovePlanStepHandler } from './Planning/Application/MovePlanStep/MovePlanStepHandler';
import { PinPlanStepHandler } from './Planning/Application/PinPlanStep/PinPlanStepHandler';
import { RestoreTemplateStepsHandler } from './Planning/Application/RestoreTemplateSteps/RestoreTemplateStepsHandler';
import { SetStepStatusHandler } from './Planning/Application/SetStepStatus/SetStepStatusHandler';
import { ShowNextHandler } from './Overview/Application/ShowNext/ShowNextHandler';
import { ChooseLanguageHandler } from './Preferences/Application/ChooseLanguage/ChooseLanguageHandler';
import { ShowSessionHandler } from './Preferences/Application/ShowSession/ShowSessionHandler';
import { ShowSettingsHandler } from './Overview/Application/ShowSettings/ShowSettingsHandler';
import { AddStageHandler } from './Studio/Application/AddStage/AddStageHandler';
import { ChooseFinalMasterHandler } from './Studio/Application/ChooseFinalMaster/ChooseFinalMasterHandler';
import { CompleteSongStagesHandler } from './Studio/Application/CompleteSongStages/CompleteSongStagesHandler';
import { CreateSongHandler } from './Studio/Application/CreateSong/CreateSongHandler';
import { DeleteSongHandler } from './Catalog/Application/DeleteSong/DeleteSongHandler';
import { DescribeStageHandler } from './Studio/Application/DescribeStage/DescribeStageHandler';
import { EditSongHandler } from './Studio/Application/EditSong/EditSongHandler';
import { ListSongsHandler } from './Overview/Application/ListSongs/ListSongsHandler';
import { RemoveStageHandler } from './Studio/Application/RemoveStage/RemoveStageHandler';
import { RenameStageHandler } from './Studio/Application/RenameStage/RenameStageHandler';
import { ReorderStagesHandler } from './Studio/Application/ReorderStages/ReorderStagesHandler';
import { SetStageStatusHandler } from './Studio/Application/SetStageStatus/SetStageStatusHandler';
import { ShelveSongHandler } from './Catalog/Application/ShelveSong/ShelveSongHandler';
import { ShowSongHandler } from './Overview/Application/ShowSong/ShowSongHandler';
import { UnshelveSongHandler } from './Studio/Application/UnshelveSong/UnshelveSongHandler';
import type { SystemLanguages } from './Shared/Application/SystemLanguages';
import { Today } from './Shared/Application/Today';
import type { UrlSchemes } from './Shared/Application/UrlSchemes';
import type { WindowStateStore } from './Shared/Application/WindowStateStore';
import type { PreferencesRepository } from './Preferences/Domain/PreferencesRepository';
import { NodeBackupStore } from './Data/Infrastructure/Backup/NodeBackupStore';
import { NodeExportReader } from './Data/Infrastructure/Backup/NodeExportReader';
import { SqliteDataDump } from './Data/Infrastructure/Backup/SqliteDataDump';
import { CachedFileProbe } from './Library/Infrastructure/Files/CachedFileProbe';
import { NodeFileSystem } from './Library/Infrastructure/Files/NodeFileSystem';
import { NodeMediaSource } from './Library/Infrastructure/Files/NodeMediaSource';
import { JsonPendingRestore } from './Data/Infrastructure/Persistence/JsonPendingRestore';
import { Migrator } from './Shared/Infrastructure/Persistence/Sqlite/Migrator';
import { EXPORT_SHAPE } from './Data/Infrastructure/Persistence/Sqlite/ExportTables';
import { SCHEMA_MIGRATIONS } from './Shared/Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { SqliteRestorer, type RestoreOutcome } from './Data/Infrastructure/Persistence/SqliteRestorer';
import { Snapshots } from './Shared/Infrastructure/Persistence/Sqlite/Snapshots';
import { SqliteCatalogReader } from './Publishing/Infrastructure/Persistence/Sqlite/SqliteCatalogReader';
import { SqliteDatabase } from './Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { SqliteDatabaseFacts } from './Data/Infrastructure/Persistence/Sqlite/SqliteDatabaseFacts';
import { SqliteFileLinkRepository } from './Library/Infrastructure/Persistence/Sqlite/SqliteFileLinkRepository';
import { SqliteLibraryRootRepository } from './Library/Infrastructure/Persistence/Sqlite/SqliteLibraryRootRepository';
import { SqliteLinkPaths } from './Library/Infrastructure/Persistence/Sqlite/SqliteLinkPaths';
import { SqlitePlanRepository } from './Planning/Infrastructure/Persistence/Sqlite/SqlitePlanRepository';
import { SqlitePreferencesRepository } from './Preferences/Infrastructure/Persistence/Sqlite/SqlitePreferencesRepository';
import { SqliteReleaseLinks } from './Catalog/Infrastructure/Persistence/Sqlite/SqliteReleaseLinks';
import { SqliteReleaseRepository } from './Catalog/Infrastructure/Persistence/Sqlite/SqliteReleaseRepository';
import { SqliteSongLinks } from './Studio/Infrastructure/Persistence/Sqlite/SqliteSongLinks';
import { SqliteSongRepository } from './Studio/Infrastructure/Persistence/Sqlite/SqliteSongRepository';
import { SqliteTransaction } from './Shared/Infrastructure/Persistence/Sqlite/SqliteTransaction';
import { JsonWindowStateStore } from './Shared/Infrastructure/System/JsonWindowStateStore';
import { acknowledgeReleaseDayChannel } from './Catalog/Presentation/Ipc/AcknowledgeReleaseDayChannel';
import { addNewSongToReleaseChannel } from './Catalog/Presentation/Ipc/AddNewSongToReleaseChannel';
import { addTrackChannel } from './Catalog/Presentation/Ipc/AddTrackChannel';
import { attachSingleChannel } from './Catalog/Presentation/Ipc/AttachSingleChannel';
import { changeReleaseTypeChannel } from './Planning/Presentation/Ipc/ChangeReleaseTypeChannel';
import { chooseCoverChannel } from './Catalog/Presentation/Ipc/ChooseCoverChannel';
import { createReleaseChannel } from './Planning/Presentation/Ipc/CreateReleaseChannel';
import { deleteReleaseChannel } from './Catalog/Presentation/Ipc/DeleteReleaseChannel';
import { detachSingleChannel } from './Catalog/Presentation/Ipc/DetachSingleChannel';
import { editReleaseChannel } from './Catalog/Presentation/Ipc/EditReleaseChannel';
import { listReleasesChannel } from './Overview/Presentation/Ipc/ListReleasesChannel';
import { promoteTrackToSingleChannel } from './Planning/Presentation/Ipc/PromoteTrackToSingleChannel';
import { removeTrackChannel } from './Catalog/Presentation/Ipc/RemoveTrackChannel';
import { reorderTracksChannel } from './Catalog/Presentation/Ipc/ReorderTracksChannel';
import { rescheduleReleaseChannel } from './Catalog/Presentation/Ipc/RescheduleReleaseChannel';
import { showReleaseChannel } from './Overview/Presentation/Ipc/ShowReleaseChannel';
import type { AnyChannel } from './Shared/Presentation/Ipc/Channel';
import { CommandQueue } from './Shared/Presentation/Ipc/CommandQueue';
import { Dispatcher } from './Shared/Presentation/Ipc/Dispatcher';
import { backUpNowChannel } from './Data/Presentation/Ipc/BackUpNowChannel';
import { chooseBackupFolderChannel } from './Data/Presentation/Ipc/ChooseBackupFolderChannel';
import { configureBackupChannel } from './Data/Presentation/Ipc/ConfigureBackupChannel';
import { exportDataChannel } from './Data/Presentation/Ipc/ExportDataChannel';
import { restoreFromExportChannel } from './Data/Presentation/Ipc/RestoreFromExportChannel';
import { ErrorMapper } from './Shared/Presentation/Ipc/ErrorMapper';
import { acceptLinkSuggestionsChannel } from './Library/Presentation/Ipc/AcceptLinkSuggestionsChannel';
import { addLibraryRootChannel } from './Library/Presentation/Ipc/AddLibraryRootChannel';
import { editFileLinkChannel } from './Library/Presentation/Ipc/EditFileLinkChannel';
import { importSongFoldersChannel } from './Catalog/Presentation/Ipc/ImportSongFoldersChannel';
import { undoSongFolderImportChannel } from './Catalog/Presentation/Ipc/UndoSongFolderImportChannel';
import { linkFilesChannel } from './Library/Presentation/Ipc/LinkFilesChannel';
import { locateMissingFileChannel } from './Library/Presentation/Ipc/LocateMissingFileChannel';
import { moveLibraryRootChannel } from './Library/Presentation/Ipc/MoveLibraryRootChannel';
import { previewSongFolderImportChannel } from './Catalog/Presentation/Ipc/PreviewSongFolderImportChannel';
import { relinkFileChannel } from './Library/Presentation/Ipc/RelinkFileChannel';
import { removeLibraryRootChannel } from './Library/Presentation/Ipc/RemoveLibraryRootChannel';
import { renameLibraryRootChannel } from './Library/Presentation/Ipc/RenameLibraryRootChannel';
import { scanLinkSuggestionsChannel } from './Overview/Presentation/Ipc/ScanLinkSuggestionsChannel';
import { showLibraryChannel } from './Library/Presentation/Ipc/ShowLibraryChannel';
import { unlinkFileChannel } from './Library/Presentation/Ipc/UnlinkFileChannel';
import { attachFileLinkChannel } from './Studio/Presentation/Ipc/AttachFileLinkChannel';
import { addPlanStepChannel } from './Planning/Presentation/Ipc/AddPlanStepChannel';
import { catchUpPlanChannel } from './Planning/Presentation/Ipc/CatchUpPlanChannel';
import { deletePlanStepChannel } from './Planning/Presentation/Ipc/DeletePlanStepChannel';
import { editPlanStepChannel } from './Planning/Presentation/Ipc/EditPlanStepChannel';
import { movePlanStepChannel } from './Planning/Presentation/Ipc/MovePlanStepChannel';
import { pinPlanStepChannel } from './Planning/Presentation/Ipc/PinPlanStepChannel';
import { restoreTemplateStepsChannel } from './Planning/Presentation/Ipc/RestoreTemplateStepsChannel';
import { setStepStatusChannel } from './Planning/Presentation/Ipc/SetStepStatusChannel';
import { showNextChannel } from './Overview/Presentation/Ipc/ShowNextChannel';
import { chooseAppearanceChannel } from './Preferences/Presentation/Ipc/ChooseAppearanceChannel';
import { chooseLanguageChannel } from './Preferences/Presentation/Ipc/ChooseLanguageChannel';
import { completeOnboardingChannel } from './Preferences/Presentation/Ipc/CompleteOnboardingChannel';
import { showSessionChannel } from './Preferences/Presentation/Ipc/ShowSessionChannel';
import { showSettingsChannel } from './Overview/Presentation/Ipc/ShowSettingsChannel';
import type { TrustPolicy } from './Shared/Presentation/Ipc/SenderGuard';
import { choosePathsChannel } from './Shared/Presentation/Ipc/Shell/ChoosePathsChannel';
import { openDataFolderChannel } from './Shared/Presentation/Ipc/Shell/OpenDataFolderChannel';
import { openExternalChannel } from './Shared/Presentation/Ipc/Shell/OpenExternalChannel';
import { showContextMenuChannel } from './Shared/Presentation/Ipc/Shell/ShowContextMenuChannel';
import { showLibraryRootChannel } from './Shared/Presentation/Ipc/Shell/ShowLibraryRootChannel';
import { setPageContextChannel } from './Shared/Presentation/Ipc/Shell/SetPageContextChannel';
import { openLicencesChannel } from './Shared/Presentation/Ipc/Shell/OpenLicencesChannel';
import { openLinkedFileChannel } from './Shared/Presentation/Ipc/Shell/OpenLinkedFileChannel';
import { revealLinkedFileChannel } from './Shared/Presentation/Ipc/Shell/RevealLinkedFileChannel';
import { quickLookLinkedFileChannel } from './Shared/Presentation/Ipc/Shell/QuickLookLinkedFileChannel';
import { addStageChannel } from './Studio/Presentation/Ipc/AddStageChannel';
import { chooseFinalMasterChannel } from './Studio/Presentation/Ipc/ChooseFinalMasterChannel';
import { completeSongStagesChannel } from './Studio/Presentation/Ipc/CompleteSongStagesChannel';
import { createSongChannel } from './Studio/Presentation/Ipc/CreateSongChannel';
import { deleteSongChannel } from './Catalog/Presentation/Ipc/DeleteSongChannel';
import { describeStageChannel } from './Studio/Presentation/Ipc/DescribeStageChannel';
import { editSongChannel } from './Studio/Presentation/Ipc/EditSongChannel';
import { listSongsChannel } from './Overview/Presentation/Ipc/ListSongsChannel';
import { removeStageChannel } from './Studio/Presentation/Ipc/RemoveStageChannel';
import { renameStageChannel } from './Studio/Presentation/Ipc/RenameStageChannel';
import { reorderStagesChannel } from './Studio/Presentation/Ipc/ReorderStagesChannel';
import { setStageStatusChannel } from './Studio/Presentation/Ipc/SetStageStatusChannel';
import { shelveSongChannel } from './Catalog/Presentation/Ipc/ShelveSongChannel';
import { showSongChannel } from './Overview/Presentation/Ipc/ShowSongChannel';
import { unshelveSongChannel } from './Studio/Presentation/Ipc/UnshelveSongChannel';
import type { Native } from './Shared/Presentation/Native/Native';

export const DATABASE_FILE = 'injust-releases.sqlite';

export interface KernelConfig {
    userDataDir: string;
    home: string;
    clock: Clock;
    appVersion: string;
    versions: Versions;
    systemLanguages: SystemLanguages;
    urlSchemes: UrlSchemes;
    logger: Logger;
    licences: Readonly<Record<Licence, string>>;
    spBridgeDir: string;
    pluginArchive: string;
}

export interface KernelHandlers {
    showSession: ShowSessionHandler;
    showSettings: ShowSettingsHandler;
    chooseLanguage: ChooseLanguageHandler;
    chooseAppearance: ChooseAppearanceHandler;
    completeOnboarding: CompleteOnboardingHandler;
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
    showLibrary: ShowLibraryHandler;
    addLibraryRoot: AddLibraryRootHandler;
    renameLibraryRoot: RenameLibraryRootHandler;
    moveLibraryRoot: MoveLibraryRootHandler;
    removeLibraryRoot: RemoveLibraryRootHandler;
    linkFiles: LinkFilesHandler;
    relinkFile: RelinkFileHandler;
    editFileLink: EditFileLinkHandler;
    unlinkFile: UnlinkFileHandler;
    attachFileLink: AttachFileLinkHandler;
    locateMissingFile: LocateMissingFileHandler;
    previewSongFolderImport: PreviewSongFolderImportHandler;
    importSongFolders: ImportSongFoldersHandler;
    undoSongFolderImport: UndoSongFolderImportHandler;
    resolveLibraryRoot: ResolveLibraryRootHandler;
    scanLinkSuggestions: ScanLinkSuggestionsHandler;
    acceptLinkSuggestions: AcceptLinkSuggestionsHandler;
    configureBackup: ConfigureBackupHandler;
    chooseBackupFolder: ChooseBackupFolderHandler;
    backUpNow: BackUpNowHandler;
    exportData: ExportDataHandler;
    restoreFromExport: RestoreFromExportHandler;
    resolveLinkedFile: ResolveLinkedFileHandler;
    openLinkedMedia: OpenLinkedMediaHandler;
    showPublishing: ShowPublishingHandler;
    startPromotion: StartPromotionHandler;
    stopPromotion: StopPromotionHandler;
    setPostStatus: SetPostStatusHandler;
    setVideoProgress: SetVideoProgressHandler;
    markShoot: MarkShootHandler;
    previewShoot: PreviewShootHandler;
    editPost: EditPostHandler;
    movePost: MovePostHandler;
    swapPosts: SwapPostsHandler;
    replacePostSeries: ReplacePostSeriesHandler;
    addPost: AddPostHandler;
    deletePost: DeletePostHandler;
    restorePostDays: RestorePostDaysHandler;
    fillPlan: FillPlanHandler;
    configurePublishing: ConfigurePublishingHandler;
    configureTaskSharing: ConfigureTaskSharingHandler;
    saveSuperProductivityPlugin: SaveSuperProductivityPluginHandler;
    publishTaskFeed: PublishTaskFeedHandler;
    applyTaskJournal: ApplyTaskJournalHandler;
    taskSync: TaskSync;
    previewStatsImport: PreviewStatsImportHandler;
    importStats: ImportStatsHandler;
    deleteStatImport: DeleteStatImportHandler;
    showStats: ShowStatsHandler;
    matchStatRow: MatchStatRowHandler;
    unmatchStatRow: UnmatchStatRowHandler;
    rematchStatRows: RematchStatRowsHandler;
    showPromotionReview: ShowPromotionReviewHandler;
    showReleaseSheet: ShowReleaseSheetHandler;
    saveReleaseSheet: SaveReleaseSheetHandler;
    editArtistIdentity: EditArtistIdentityHandler;
    editReleaseGenres: EditReleaseGenresHandler;
    editSongMetadata: EditSongMetadataHandler;
    editSongLyrics: EditSongLyricsHandler;
    recordSacemDeclaration: RecordSacemDeclarationHandler;
    listContributors: ListContributorsHandler;
    createContributor: CreateContributorHandler;
    editContributor: EditContributorHandler;
    deleteContributor: DeleteContributorHandler;
    setSongCredits: SetSongCreditsHandler;
    showFootage: ShowFootageHandler;
    previewClipImport: PreviewClipImportHandler;
    importClips: ImportClipsHandler;
    undoClipImport: UndoClipImportHandler;
    tagClips: TagClipsHandler;
    pickClip: PickClipHandler;
    unpickClip: UnpickClipHandler;
    setPostClips: SetPostClipsHandler;
    markClipsUsed: MarkClipsUsedHandler;
    showSeries: ShowSeriesHandler;
    showSeriesEpisodes: ShowSeriesEpisodesHandler;
    createSeries: CreateSeriesHandler;
    editSeries: EditSeriesHandler;
    setSeriesState: SetSeriesStateHandler;
    deleteSeries: DeleteSeriesHandler;
    chooseRhythmSeries: ChooseRhythmSeriesHandler;
}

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

        const transaction = new SqliteTransaction(database);
        const preferences = new SqlitePreferencesRepository(database);
        const today = new Today(config.clock);
        const app: AppInfo = { versions: config.versions, userDataDir: config.userDataDir, home: config.home };
        const bootNotice = (): BootNoticeView | null => notice;
        const backupScheduler = new BackupScheduler(() => preferences.get().backup().enabled, preferences.get().lastBackupAt());
        const backupStore = new NodeBackupStore();
        const dump = new SqliteDataDump(database);
        const songs = new SqliteSongRepository(database);
        const releases = new SqliteReleaseRepository(database);
        const plans = new SqlitePlanRepository(database);
        const stepVideos = new StepVideos(releases, plans);
        const linkPaths = new SqliteLinkPaths(database);
        const songLinks = new SqliteSongLinks(linkPaths);
        const links = new SqliteFileLinkRepository(database);
        const roots = new SqliteLibraryRootRepository(database);
        const posts = new SqlitePostRepository(database);
        const promotions = new SqliteSongPromotionRepository(database);
        const contributors = new SqliteContributorRepository(database);
        const credits = new SqliteSongCreditsRepository(database);
        const clips = new SqliteClipRepository(database);
        const shoots = new SqliteShootRepository(database);
        const seriesRepository = new SqliteSeriesRepository(database);
        const catalog = new SqliteCatalogReader(
            releases,
            songs,
            plans,
            links,
            roots,
            posts,
            promotions,
            preferences,
            config.clock,
            contributors,
            credits,
            clips,
            shoots,
            seriesRepository,
        );
        const showPublishing = new ShowPublishingHandler(catalog, today);
        const showSeries = new ShowSeriesHandler(catalog, today);
        const fillPlan = new FillPlanHandler(catalog, posts, transaction, today);
        const fileSystem = new NodeFileSystem();
        const probe = new CachedFileProbe(fileSystem, config.clock);
        const reader = new LinkReader(probe, config.urlSchemes, config.home);
        const stats = new SqliteStatsRepository(database);
        const showStats = new ShowStatsHandler(catalog, stats, today);
        const statsFiles = new NodeStatsFileReader();
        const showSong = new ShowSongHandler(catalog, reader, today, stats);
        const showReleaseSheet = new ShowReleaseSheetHandler(
            catalog,
            reader,
            new CachedMediaHeaders(new NodeMediaHeaders(), fileSystem),
            today,
        );
        const showRelease = new ShowReleaseHandler(catalog, reader, today, stats, showReleaseSheet);
        const showLibrary = new ShowLibraryHandler(roots, links, reader, probe, fileSystem);
        const families = new SingleFamilies(releases, songs);
        const removal = new SongRemoval(songs, releases);
        const releaseLinks = new SqliteReleaseLinks(linkPaths);
        const choices = new LinkChoices(songs, releases, releaseLinks);
        const presenter = new FileLinkPresenter(roots, songs, reader);
        const targets = new LinkTargets(songs, releases, plans, shoots);
        const writer = new LinkWriter(links, roots, targets, fileSystem, probe, reader, transaction, today);
        const resolveLinkedFile = new ResolveLinkedFileHandler(links, presenter, fileSystem);
        const walker = new FolderWalker(fileSystem);
        const importPlanner = new SongFolderImportPlanner(new SongFolderScanner(fileSystem, probe), catalog, preferences);
        const previewSongFolderImport = new PreviewSongFolderImportHandler(importPlanner, config.home);
        const videoHeaders = new CachedVideoHeaders(new NodeVideoHeaders(), fileSystem);
        const clipScanner = new ClipFolderScanner(fileSystem);
        const showFootage = new ShowFootageHandler(catalog, reader, videoHeaders, today);

        const showSession = new ShowSessionHandler(preferences, config.systemLanguages, config.appVersion, bootNotice);
        const sharing = new SqliteTaskSharingRepository(database);
        const taskScheduler = new TaskSharingScheduler(() => sharing.find()?.isEnabled() === true);
        const changes = (now: Instant): void => {
            backupScheduler.noteChange(now);
            taskScheduler.noteChange(now);
        };
        const titles = new MessageCatalogueTitles();
        const mossydew = (): MossyDewEndpoint | null => {
            const endpoint = sharing.find()?.mossydew() ?? null;
            const token = endpoint === null ? null : native.secrets.open(endpoint.token);
            return endpoint === null || token === null ? null : { url: endpoint.url, token };
        };
        const feedStore = new NodeTaskFeedStore(config.userDataDir);
        const journalReader = new NodeJournalReader(config.spBridgeDir);
        const pluginArchive = new BundledPluginArchive(config.pluginArchive);
        const publishTaskFeed = new PublishTaskFeedHandler(
            sharing,
            catalog,
            preferences,
            showSession,
            titles,
            new Sha256Digest(),
            feedStore,
            transaction,
            today,
            taskScheduler,
            config.logger,
        );
        const applyTaskJournal = new ApplyTaskJournalHandler(
            sharing,
            journalReader,
            catalog,
            plans,
            songs,
            posts,
            shoots,
            showSession,
            titles,
            transaction,
            today,
            changes,
            config.logger,
        );
        const mossydewLinks = new SqliteMossyDewLinkRepository(database);
        const syncMossyDew = new SyncMossyDewHandler(
            sharing,
            mossydewLinks,
            new HttpMossyDewApi(mossydew),
            publishTaskFeed,
            applyTaskJournal,
            transaction,
            today,
            taskScheduler,
            changes,
            config.logger,
        );
        const taskSync = new TaskSync(sharing, publishTaskFeed, applyTaskJournal, syncMossyDew);
        const taskSharingViews = new TaskSharingViews(sharing, feedStore, pluginArchive, applyTaskJournal, (path) =>
            LibraryPath.display(path, config.home),
        );
        const showSettings = new ShowSettingsHandler(
            showSession,
            preferences,
            new SqliteDatabaseFacts(database),
            today,
            app,
            config.systemLanguages,
            () => taskSharingViews.view(),
        );
        const listContributors = new ListContributorsHandler(contributors, credits);
        const handlers: KernelHandlers = {
            showSession,
            showSettings,
            chooseLanguage: new ChooseLanguageHandler(preferences, transaction, showSession),
            chooseAppearance: new ChooseAppearanceHandler(preferences, transaction, showSession),
            completeOnboarding: new CompleteOnboardingHandler(preferences, transaction, today, showSession),
            listReleases: new ListReleasesHandler(catalog, reader, today),
            showRelease,
            createRelease: new CreateReleaseHandler(releases, plans, transaction, today),
            editRelease: new EditReleaseHandler(releases, transaction, today, showRelease),
            rescheduleRelease: new RescheduleReleaseHandler(releases, transaction, today, showRelease),
            changeReleaseType: new ChangeReleaseTypeHandler(releases, plans, links, transaction, today, showRelease),
            deleteRelease: new DeleteReleaseHandler(releases, transaction),
            addTrack: new AddTrackHandler(releases, songs, families, transaction, today, showRelease),
            addNewSongToRelease: new AddNewSongToReleaseHandler(releases, songs, families, transaction, today, showRelease),
            removeTrack: new RemoveTrackHandler(releases, songs, families, transaction, today, showRelease),
            reorderTracks: new ReorderTracksHandler(releases, families, transaction, today, showRelease),
            promoteTrackToSingle: new PromoteTrackToSingleHandler(releases, songs, plans, families, transaction, today),
            attachSingle: new AttachSingleHandler(releases, families, transaction, today, showRelease),
            detachSingle: new DetachSingleHandler(releases, transaction, today, showRelease),
            chooseCover: new ChooseCoverHandler(releases, releaseLinks, transaction, today, showRelease),
            acknowledgeReleaseDay: new AcknowledgeReleaseDayHandler(releases, transaction, today, showRelease),
            listSongs: new ListSongsHandler(catalog, today),
            showSong,
            createSong: new CreateSongHandler(songs, transaction, today),
            editSong: new EditSongHandler(songs, transaction, today, showSong),
            deleteSong: new DeleteSongHandler(songs, removal, transaction, today),
            shelveSong: new ShelveSongHandler(songs, releases, transaction, today, showSong),
            unshelveSong: new UnshelveSongHandler(songs, transaction, today, showSong),
            setStageStatus: new SetStageStatusHandler(songs, transaction, today, showSong),
            addStage: new AddStageHandler(songs, transaction, today, showSong),
            renameStage: new RenameStageHandler(songs, transaction, today, showSong),
            describeStage: new DescribeStageHandler(songs, transaction, today, showSong),
            reorderStages: new ReorderStagesHandler(songs, transaction, today, showSong),
            removeStage: new RemoveStageHandler(songs, links, transaction, today, showSong),
            completeSongStages: new CompleteSongStagesHandler(songs, transaction, today, showSong),
            chooseFinalMaster: new ChooseFinalMasterHandler(songs, songLinks, transaction, today, showSong),
            showNext: new ShowNextHandler(catalog, reader, today),
            setStepStatus: new SetStepStatusHandler(plans, transaction, today, showRelease),
            addPlanStep: new AddPlanStepHandler(releases, plans, transaction, today, showRelease),
            editPlanStep: new EditPlanStepHandler(plans, transaction, showRelease),
            movePlanStep: new MovePlanStepHandler(releases, plans, transaction, showRelease),
            pinPlanStep: new PinPlanStepHandler(releases, plans, transaction, showRelease),
            deletePlanStep: new DeletePlanStepHandler(plans, transaction, showRelease),
            restoreTemplateSteps: new RestoreTemplateStepsHandler(releases, plans, transaction, today, showRelease),
            catchUpPlan: new CatchUpPlanHandler(releases, plans, transaction, today, showRelease),
            showLibrary,
            addLibraryRoot: new AddLibraryRootHandler(roots, links, fileSystem, probe, transaction, today, showLibrary),
            renameLibraryRoot: new RenameLibraryRootHandler(roots, transaction, showLibrary),
            moveLibraryRoot: new MoveLibraryRootHandler(roots, fileSystem, probe, transaction, showLibrary),
            removeLibraryRoot: new RemoveLibraryRootHandler(roots, links, probe, transaction, showLibrary),
            linkFiles: new LinkFilesHandler(targets, writer),
            relinkFile: new RelinkFileHandler(links, roots, fileSystem, probe, choices, transaction, today, presenter),
            editFileLink: new EditFileLinkHandler(links, choices, transaction, today, presenter),
            unlinkFile: new UnlinkFileHandler(links, transaction),
            attachFileLink: new AttachFileLinkHandler(links, songs, roots, transaction, presenter),
            locateMissingFile: new LocateMissingFileHandler(links, presenter, fileSystem, probe, walker, preferences),
            previewSongFolderImport,
            importSongFolders: new ImportSongFoldersHandler(importPlanner, songs, writer, probe, transaction, today),
            undoSongFolderImport: new UndoSongFolderImportHandler(songs, removal, links, probe, transaction, today),
            resolveLibraryRoot: new ResolveLibraryRootHandler(roots, probe),
            scanLinkSuggestions: new ScanLinkSuggestionsHandler(roots, catalog, walker, reader, probe, preferences),
            acceptLinkSuggestions: new AcceptLinkSuggestionsHandler(writer),
            configureBackup: new ConfigureBackupHandler(preferences, backupStore, transaction, showSettings, config.home),
            chooseBackupFolder: new ChooseBackupFolderHandler(preferences, backupStore, fileSystem, transaction, showSettings, config.home),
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
            restoreFromExport: Kernel.restoreHandler(config),
            resolveLinkedFile,
            openLinkedMedia: new OpenLinkedMediaHandler(links, roots, new NodeMediaSource()),
            showPublishing,
            startPromotion: new StartPromotionHandler(catalog, promotions, transaction, today, showPublishing),
            stopPromotion: new StopPromotionHandler(catalog, promotions, transaction, today, showPublishing),
            setPostStatus: new SetPostStatusHandler(catalog, posts, transaction, today, showPublishing),
            setVideoProgress: new SetVideoProgressHandler(catalog, posts, shoots, transaction, today, showPublishing),
            markShoot: new MarkShootHandler(catalog, posts, shoots, transaction, today, showPublishing),
            previewShoot: new PreviewShootHandler(catalog, today),
            editPost: new EditPostHandler(catalog, posts, shoots, transaction, today, showPublishing, stepVideos),
            movePost: new MovePostHandler(catalog, posts, seriesRepository, transaction, today, showPublishing, stepVideos, fillPlan),
            swapPosts: new SwapPostsHandler(catalog, posts, transaction, today, showPublishing, stepVideos),
            replacePostSeries: new ReplacePostSeriesHandler(catalog, posts, shoots, transaction, today, showPublishing),
            addPost: new AddPostHandler(
                songs,
                posts,
                transaction,
                today,
                showPublishing,
                catalog,
                clips,
                seriesRepository,
                stepVideos,
                fillPlan,
            ),
            deletePost: new DeletePostHandler(catalog, posts, transaction, today, showPublishing, clips, fillPlan),
            restorePostDays: new RestorePostDaysHandler(posts, seriesRepository, clips, stepVideos, transaction, today, showPublishing),
            fillPlan,
            configurePublishing: new ConfigurePublishingHandler(preferences, transaction, showSettings, today),
            configureTaskSharing: new ConfigureTaskSharingHandler(sharing, mossydewLinks, taskSync, transaction, showSettings),
            saveSuperProductivityPlugin: new SaveSuperProductivityPluginHandler(pluginArchive, backupStore, showSession, titles),
            publishTaskFeed,
            applyTaskJournal,
            taskSync,
            previewStatsImport: new PreviewStatsImportHandler(statsFiles, catalog, stats, today),
            importStats: new ImportStatsHandler(statsFiles, catalog, stats, posts, transaction, today),
            deleteStatImport: new DeleteStatImportHandler(stats, transaction, showStats),
            showStats,
            matchStatRow: new MatchStatRowHandler(catalog, stats, posts, transaction, today, showStats),
            unmatchStatRow: new UnmatchStatRowHandler(catalog, stats, posts, transaction, today, showStats),
            rematchStatRows: new RematchStatRowsHandler(catalog, stats, posts, transaction, today, showStats),
            showPromotionReview: new ShowPromotionReviewHandler(catalog, stats, today),
            showReleaseSheet,
            saveReleaseSheet: new SaveReleaseSheetHandler(showReleaseSheet, backupStore, showSession, new MessageSheetLabels()),
            editArtistIdentity: new EditArtistIdentityHandler(preferences, transaction, showSettings),
            editReleaseGenres: new EditReleaseGenresHandler(releases, transaction, today, showRelease),
            editSongMetadata: new EditSongMetadataHandler(songs, credits, transaction, today, showSong),
            editSongLyrics: new EditSongLyricsHandler(songs, transaction, today, showSong),
            recordSacemDeclaration: new RecordSacemDeclarationHandler(songs, transaction, today, showSong),
            listContributors,
            createContributor: new CreateContributorHandler(contributors, transaction, today, listContributors),
            editContributor: new EditContributorHandler(contributors, transaction, today, listContributors),
            deleteContributor: new DeleteContributorHandler(contributors, transaction, listContributors),
            setSongCredits: new SetSongCreditsHandler(songs, contributors, credits, transaction, showSong),
            showFootage,
            previewClipImport: new PreviewClipImportHandler(catalog, clipScanner, videoHeaders, preferences, config.home, today),
            importClips: new ImportClipsHandler(catalog, clipScanner, writer, clips, preferences, probe, transaction, today, shoots),
            undoClipImport: new UndoClipImportHandler(links, probe, transaction, shoots),
            tagClips: new TagClipsHandler(catalog, clips, transaction, today, showFootage),
            pickClip: new PickClipHandler(catalog, clips, posts, transaction, today, showFootage),
            unpickClip: new UnpickClipHandler(catalog, clips, transaction, today, showFootage),
            setPostClips: new SetPostClipsHandler(catalog, clips, posts, transaction, today, showFootage),
            markClipsUsed: new MarkClipsUsedHandler(catalog, clips, transaction, today, showFootage),
            showSeries,
            showSeriesEpisodes: new ShowSeriesEpisodesHandler(catalog, today),
            createSeries: new CreateSeriesHandler(seriesRepository, posts, transaction, today, showSeries),
            editSeries: new EditSeriesHandler(seriesRepository, posts, preferences, transaction, today, showSeries),
            setSeriesState: new SetSeriesStateHandler(seriesRepository, preferences, transaction, today, showSeries),
            deleteSeries: new DeleteSeriesHandler(seriesRepository, preferences, posts, transaction, showSeries, clips, shoots),
            chooseRhythmSeries: new ChooseRhythmSeriesHandler(seriesRepository, preferences, transaction, today, showSeries),
        };

        const channels: AnyChannel[] = [
            showSessionChannel(handlers.showSession),
            showSettingsChannel(handlers.showSettings),
            chooseLanguageChannel(handlers.chooseLanguage, native.menu),
            chooseAppearanceChannel(handlers.chooseAppearance, native.appearance),
            completeOnboardingChannel(handlers.completeOnboarding),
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
            showLibraryChannel(handlers.showLibrary),
            addLibraryRootChannel(handlers.addLibraryRoot),
            renameLibraryRootChannel(handlers.renameLibraryRoot),
            moveLibraryRootChannel(handlers.moveLibraryRoot),
            removeLibraryRootChannel(handlers.removeLibraryRoot),
            linkFilesChannel(handlers.linkFiles),
            relinkFileChannel(handlers.relinkFile),
            editFileLinkChannel(handlers.editFileLink),
            unlinkFileChannel(handlers.unlinkFile),
            attachFileLinkChannel(handlers.attachFileLink),
            locateMissingFileChannel(handlers.locateMissingFile),
            previewSongFolderImportChannel(handlers.previewSongFolderImport),
            importSongFoldersChannel(handlers.importSongFolders),
            undoSongFolderImportChannel(handlers.undoSongFolderImport),
            scanLinkSuggestionsChannel(handlers.scanLinkSuggestions),
            acceptLinkSuggestionsChannel(handlers.acceptLinkSuggestions),
            openLinkedFileChannel(handlers.resolveLinkedFile, native.shell),
            revealLinkedFileChannel(handlers.resolveLinkedFile, native.shell),
            quickLookLinkedFileChannel(handlers.resolveLinkedFile, native.shell),
            choosePathsChannel(native.dialogs),
            openExternalChannel(native.shell),
            openDataFolderChannel(native.shell, config.userDataDir),
            openLicencesChannel(native.shell, config.licences),
            configureBackupChannel(handlers.configureBackup),
            chooseBackupFolderChannel(handlers.chooseBackupFolder, native.dialogs),
            backUpNowChannel(handlers.backUpNow),
            exportDataChannel(handlers.exportData, native.dialogs),
            restoreFromExportChannel(handlers.restoreFromExport, native.dialogs, native.lifecycle),
            showContextMenuChannel(native.contextMenu),
            showLibraryRootChannel(handlers.resolveLibraryRoot, native.shell),
            setPageContextChannel(native.menu),
            showPublishingChannel(handlers.showPublishing),
            startPromotionChannel(handlers.startPromotion),
            stopPromotionChannel(handlers.stopPromotion),
            setPostStatusChannel(handlers.setPostStatus),
            setVideoProgressChannel(handlers.setVideoProgress),
            previewShootChannel(handlers.previewShoot),
            markShootChannel(handlers.markShoot),
            editPostChannel(handlers.editPost),
            movePostChannel(handlers.movePost),
            swapPostsChannel(handlers.swapPosts),
            replacePostSeriesChannel(handlers.replacePostSeries),
            addPostChannel(handlers.addPost),
            deletePostChannel(handlers.deletePost),
            restorePostDaysChannel(handlers.restorePostDays),
            configurePublishingChannel(handlers.configurePublishing),
            configureTaskSharingChannel(handlers.configureTaskSharing, native.secrets),
            saveSpPluginChannel(handlers.saveSuperProductivityPlugin, native.dialogs),
            previewStatsImportChannel(handlers.previewStatsImport),
            importStatsChannel(handlers.importStats),
            deleteStatImportChannel(handlers.deleteStatImport),
            showStatsChannel(handlers.showStats),
            matchStatRowChannel(handlers.matchStatRow),
            unmatchStatRowChannel(handlers.unmatchStatRow),
            rematchStatRowsChannel(handlers.rematchStatRows),
            showPromotionReviewChannel(handlers.showPromotionReview),
            showReleaseSheetChannel(handlers.showReleaseSheet),
            saveReleaseSheetChannel(handlers.saveReleaseSheet, native.dialogs),
            editArtistIdentityChannel(handlers.editArtistIdentity),
            editReleaseGenresChannel(handlers.editReleaseGenres),
            editSongMetadataChannel(handlers.editSongMetadata),
            editSongLyricsChannel(handlers.editSongLyrics),
            recordSacemDeclarationChannel(handlers.recordSacemDeclaration),
            listContributorsChannel(handlers.listContributors),
            createContributorChannel(handlers.createContributor),
            editContributorChannel(handlers.editContributor),
            deleteContributorChannel(handlers.deleteContributor),
            setSongCreditsChannel(handlers.setSongCredits),
            showFootageChannel(handlers.showFootage),
            previewClipImportChannel(handlers.previewClipImport),
            importClipsChannel(handlers.importClips),
            undoClipImportChannel(handlers.undoClipImport),
            tagClipsChannel(handlers.tagClips),
            pickClipChannel(handlers.pickClip),
            unpickClipChannel(handlers.unpickClip),
            setPostClipsChannel(handlers.setPostClips),
            markClipsUsedChannel(handlers.markClipsUsed),
            showSeriesChannel(handlers.showSeries),
            showSeriesEpisodesChannel(handlers.showSeriesEpisodes),
            createSeriesChannel(handlers.createSeries),
            editSeriesChannel(handlers.editSeries),
            setSeriesStateChannel(handlers.setSeriesState),
            deleteSeriesChannel(handlers.deleteSeries),
            chooseRhythmSeriesChannel(handlers.chooseRhythmSeries),
        ];

        const windowState = new JsonWindowStateStore(join(config.userDataDir, 'window-state.json'));

        const kernel = new Kernel(
            config,
            database,
            handlers,
            channels,
            preferences,
            backupScheduler,
            taskScheduler,
            windowState,
            new CommandQueue(),
            probe,
        );
        kernel.fillPlan();
        return kernel;
    }

    static restoreHandler(config: KernelConfig): RestoreFromExportHandler {
        return new RestoreFromExportHandler(new NodeExportReader(), new JsonPendingRestore(config.userDataDir), config.clock, EXPORT_SHAPE);
    }

    private static bootNotice(outcome: RestoreOutcome | null, logger: Logger): BootNoticeView | null {
        if (outcome === null || outcome.type === 'restored') {
            return outcome;
        }
        return { type: 'restore_failed', error: new ErrorMapper(logger).describe(outcome.error, 'Restore failed') };
    }

    static requestRestore(config: KernelConfig, path: string): void {
        Kernel.restoreHandler(config).handle(path);
    }

    dispatcher(guard: TrustPolicy): Dispatcher {
        const changes = {
            noteChange: (now: Instant): void => {
                this.backupScheduler.noteChange(now);
                this.taskScheduler.noteChange(now);
            },
        };
        return new Dispatcher(guard, this.queue, new ErrorMapper(this.config.logger), changes, this.config.clock, () => {
            this.fillPlan();
        });
    }

    fillPlan(): void {
        try {
            this.handlers.fillPlan.handle();
        } catch (error) {
            this.config.logger.error('Filling the publishing plan failed', error);
        }
    }

    close(): void {
        try {
            this.database.checkpoint();
        } finally {
            this.database.close();
        }
    }
}
