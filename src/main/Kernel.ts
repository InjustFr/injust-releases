import { join } from 'node:path';
import { EditReleaseGenresHandler } from './Application/Catalog/EditReleaseGenres/EditReleaseGenresHandler';
import { CreateContributorHandler } from './Application/Credits/CreateContributor/CreateContributorHandler';
import { DeleteContributorHandler } from './Application/Credits/DeleteContributor/DeleteContributorHandler';
import { EditContributorHandler } from './Application/Credits/EditContributor/EditContributorHandler';
import { ListContributorsHandler } from './Application/Credits/ListContributors/ListContributorsHandler';
import { SetSongCreditsHandler } from './Application/Credits/SetSongCredits/SetSongCreditsHandler';
import { SaveReleaseSheetHandler } from './Application/Distribution/SaveReleaseSheet/SaveReleaseSheetHandler';
import { ShowReleaseSheetHandler } from './Application/Distribution/ShowReleaseSheet/ShowReleaseSheetHandler';
import { EditArtistIdentityHandler } from './Application/Preferences/EditArtistIdentity/EditArtistIdentityHandler';
import { EditSongLyricsHandler } from './Application/Studio/EditSongLyrics/EditSongLyricsHandler';
import { EditSongMetadataHandler } from './Application/Studio/EditSongMetadata/EditSongMetadataHandler';
import { RecordSacemDeclarationHandler } from './Application/Studio/RecordSacemDeclaration/RecordSacemDeclarationHandler';
import { CachedMediaHeaders } from './Infrastructure/Files/CachedMediaHeaders';
import { NodeMediaHeaders } from './Infrastructure/Files/NodeMediaHeaders';
import { SqliteContributorRepository } from './Infrastructure/Persistence/Sqlite/SqliteContributorRepository';
import { SqliteSongCreditsRepository } from './Infrastructure/Persistence/Sqlite/SqliteSongCreditsRepository';
import { editReleaseGenresChannel } from './Presentation/Ipc/Catalog/EditReleaseGenresChannel';
import { createContributorChannel } from './Presentation/Ipc/Credits/CreateContributorChannel';
import { deleteContributorChannel } from './Presentation/Ipc/Credits/DeleteContributorChannel';
import { editContributorChannel } from './Presentation/Ipc/Credits/EditContributorChannel';
import { listContributorsChannel } from './Presentation/Ipc/Credits/ListContributorsChannel';
import { setSongCreditsChannel } from './Presentation/Ipc/Credits/SetSongCreditsChannel';
import { saveReleaseSheetChannel } from './Presentation/Ipc/Distribution/SaveReleaseSheetChannel';
import { showReleaseSheetChannel } from './Presentation/Ipc/Distribution/ShowReleaseSheetChannel';
import { editArtistIdentityChannel } from './Presentation/Ipc/Preferences/EditArtistIdentityChannel';
import { editSongLyricsChannel } from './Presentation/Ipc/Studio/EditSongLyricsChannel';
import { editSongMetadataChannel } from './Presentation/Ipc/Studio/EditSongMetadataChannel';
import { recordSacemDeclarationChannel } from './Presentation/Ipc/Studio/RecordSacemDeclarationChannel';
import { MessageSheetLabels } from './Presentation/Window/i18n/MessageSheetLabels';
import { ClipFolderScanner } from './Application/Publishing/ClipFolderScanner';
import { ImportClipsHandler } from './Application/Publishing/ImportClips/ImportClipsHandler';
import { MarkClipsUsedHandler } from './Application/Publishing/MarkClipsUsed/MarkClipsUsedHandler';
import { PickClipHandler } from './Application/Publishing/PickClip/PickClipHandler';
import { PreviewClipImportHandler } from './Application/Publishing/PreviewClipImport/PreviewClipImportHandler';
import { SetPostClipsHandler } from './Application/Publishing/SetPostClips/SetPostClipsHandler';
import { ShowFootageHandler } from './Application/Publishing/ShowFootage/ShowFootageHandler';
import { ShowSeriesHandler } from './Application/Publishing/ShowSeries/ShowSeriesHandler';
import { ShowSeriesEpisodesHandler } from './Application/Publishing/ShowSeriesEpisodes/ShowSeriesEpisodesHandler';
import { CreateSeriesHandler } from './Application/Publishing/CreateSeries/CreateSeriesHandler';
import { EditSeriesHandler } from './Application/Publishing/EditSeries/EditSeriesHandler';
import { SetSeriesStateHandler } from './Application/Publishing/SetSeriesState/SetSeriesStateHandler';
import { DeleteSeriesHandler } from './Application/Publishing/DeleteSeries/DeleteSeriesHandler';
import { ChooseRhythmSeriesHandler } from './Application/Publishing/ChooseRhythmSeries/ChooseRhythmSeriesHandler';
import { showSeriesChannel } from './Presentation/Ipc/Publishing/ShowSeriesChannel';
import { showSeriesEpisodesChannel } from './Presentation/Ipc/Publishing/ShowSeriesEpisodesChannel';
import { createSeriesChannel } from './Presentation/Ipc/Publishing/CreateSeriesChannel';
import { editSeriesChannel } from './Presentation/Ipc/Publishing/EditSeriesChannel';
import { setSeriesStateChannel } from './Presentation/Ipc/Publishing/SetSeriesStateChannel';
import { deleteSeriesChannel } from './Presentation/Ipc/Publishing/DeleteSeriesChannel';
import { chooseRhythmSeriesChannel } from './Presentation/Ipc/Publishing/ChooseRhythmSeriesChannel';
import { TagClipsHandler } from './Application/Publishing/TagClips/TagClipsHandler';
import { UndoClipImportHandler } from './Application/Publishing/UndoClipImport/UndoClipImportHandler';
import { UnpickClipHandler } from './Application/Publishing/UnpickClip/UnpickClipHandler';
import { CachedVideoHeaders } from './Application/Library/CachedVideoHeaders';
import { NodeVideoHeaders } from './Infrastructure/Files/NodeVideoHeaders';
import { SqliteSeriesRepository } from './Infrastructure/Persistence/Sqlite/SqliteSeriesRepository';
import { SqliteShootRepository } from './Infrastructure/Persistence/Sqlite/SqliteShootRepository';
import { SqliteClipRepository } from './Infrastructure/Persistence/Sqlite/SqliteClipRepository';
import { importClipsChannel } from './Presentation/Ipc/Publishing/ImportClipsChannel';
import { markClipsUsedChannel } from './Presentation/Ipc/Publishing/MarkClipsUsedChannel';
import { pickClipChannel } from './Presentation/Ipc/Publishing/PickClipChannel';
import { previewClipImportChannel } from './Presentation/Ipc/Publishing/PreviewClipImportChannel';
import { setPostClipsChannel } from './Presentation/Ipc/Publishing/SetPostClipsChannel';
import { showFootageChannel } from './Presentation/Ipc/Publishing/ShowFootageChannel';
import { tagClipsChannel } from './Presentation/Ipc/Publishing/TagClipsChannel';
import { undoClipImportChannel } from './Presentation/Ipc/Publishing/UndoClipImportChannel';
import { unpickClipChannel } from './Presentation/Ipc/Publishing/UnpickClipChannel';
import { ConfigurePublishingHandler } from './Application/Preferences/ConfigurePublishing/ConfigurePublishingHandler';
import { AddPostHandler } from './Application/Publishing/AddPost/AddPostHandler';
import { DeletePostHandler } from './Application/Publishing/DeletePost/DeletePostHandler';
import { EditPostHandler } from './Application/Publishing/EditPost/EditPostHandler';
import { MovePostHandler } from './Application/Publishing/MovePost/MovePostHandler';
import { SwapPostsHandler } from './Application/Publishing/SwapPosts/SwapPostsHandler';
import { ReplacePostSeriesHandler } from './Application/Publishing/ReplacePostSeries/ReplacePostSeriesHandler';
import { StepVideos } from './Application/Publishing/StepVideos';
import { RestorePostDaysHandler } from './Application/Publishing/RestorePostDays/RestorePostDaysHandler';
import { FillPlanHandler } from './Application/Publishing/FillPlan/FillPlanHandler';
import { SetPostStatusHandler } from './Application/Publishing/SetPostStatus/SetPostStatusHandler';
import { SetVideoProgressHandler } from './Application/Publishing/SetVideoProgress/SetVideoProgressHandler';
import { MarkShootHandler } from './Application/Publishing/MarkShoot/MarkShootHandler';
import { PreviewShootHandler } from './Application/Publishing/PreviewShoot/PreviewShootHandler';
import { ShowPublishingHandler } from './Application/Publishing/ShowPublishing/ShowPublishingHandler';
import { StartPromotionHandler } from './Application/Publishing/StartPromotion/StartPromotionHandler';
import { StopPromotionHandler } from './Application/Publishing/StopPromotion/StopPromotionHandler';
import { SqlitePostRepository } from './Infrastructure/Persistence/Sqlite/SqlitePostRepository';
import { SqliteSongPromotionRepository } from './Infrastructure/Persistence/Sqlite/SqliteSongPromotionRepository';
import { configurePublishingChannel } from './Presentation/Ipc/Preferences/ConfigurePublishingChannel';
import { addPostChannel } from './Presentation/Ipc/Publishing/AddPostChannel';
import { deletePostChannel } from './Presentation/Ipc/Publishing/DeletePostChannel';
import { editPostChannel } from './Presentation/Ipc/Publishing/EditPostChannel';
import { movePostChannel } from './Presentation/Ipc/Publishing/MovePostChannel';
import { swapPostsChannel } from './Presentation/Ipc/Publishing/SwapPostsChannel';
import { replacePostSeriesChannel } from './Presentation/Ipc/Publishing/ReplacePostSeriesChannel';
import { restorePostDaysChannel } from './Presentation/Ipc/Publishing/RestorePostDaysChannel';
import { setPostStatusChannel } from './Presentation/Ipc/Publishing/SetPostStatusChannel';
import { setVideoProgressChannel } from './Presentation/Ipc/Publishing/SetVideoProgressChannel';
import { markShootChannel } from './Presentation/Ipc/Publishing/MarkShootChannel';
import { previewShootChannel } from './Presentation/Ipc/Publishing/PreviewShootChannel';
import { showPublishingChannel } from './Presentation/Ipc/Publishing/ShowPublishingChannel';
import { startPromotionChannel } from './Presentation/Ipc/Publishing/StartPromotionChannel';
import { stopPromotionChannel } from './Presentation/Ipc/Publishing/StopPromotionChannel';
import { ApplyTaskJournalHandler } from './Application/Tasks/ApplyTaskJournal/ApplyTaskJournalHandler';
import { ConfigureTaskSharingHandler } from './Application/Tasks/ConfigureTaskSharing/ConfigureTaskSharingHandler';
import { PublishTaskFeedHandler } from './Application/Tasks/PublishTaskFeed/PublishTaskFeedHandler';
import { SaveSuperProductivityPluginHandler } from './Application/Tasks/SaveSuperProductivityPlugin/SaveSuperProductivityPluginHandler';
import { TaskSharingScheduler } from './Application/Tasks/TaskSharingScheduler';
import { SyncMossyDewHandler } from './Application/Tasks/SyncMossyDew/SyncMossyDewHandler';
import { TaskSync } from './Application/Tasks/TaskSync';
import { TaskSharingViews } from './Application/Tasks/TaskSharingViews';
import { LibraryPath } from './Domain/Library/LibraryPath';
import type { Instant } from './Domain/Shared/Instant';
import { SqliteMossyDewLinkRepository } from './Infrastructure/Persistence/Sqlite/SqliteMossyDewLinkRepository';
import { SqliteTaskSharingRepository } from './Infrastructure/Persistence/Sqlite/SqliteTaskSharingRepository';
import { BundledPluginArchive } from './Infrastructure/System/BundledPluginArchive';
import { HttpMossyDewApi } from './Infrastructure/Http/HttpMossyDewApi';
import type { MossyDewEndpoint } from './Infrastructure/Http/MossyDewRequest';
import { NodeJournalReader } from './Infrastructure/System/NodeJournalReader';
import { NodeTaskFeedStore } from './Infrastructure/System/NodeTaskFeedStore';
import { Sha256Digest } from './Infrastructure/System/Sha256Digest';
import { configureTaskSharingChannel } from './Presentation/Ipc/Tasks/ConfigureTaskSharingChannel';
import { saveSpPluginChannel } from './Presentation/Ipc/Tasks/SaveSpPluginChannel';
import { MessageCatalogueTitles } from './Presentation/Window/i18n/MessageCatalogueTitles';
import { DeleteStatImportHandler } from './Application/Stats/DeleteStatImport/DeleteStatImportHandler';
import { ImportStatsHandler } from './Application/Stats/ImportStats/ImportStatsHandler';
import { MatchStatRowHandler } from './Application/Stats/MatchStatRow/MatchStatRowHandler';
import { PreviewStatsImportHandler } from './Application/Stats/PreviewStatsImport/PreviewStatsImportHandler';
import { RematchStatRowsHandler } from './Application/Stats/RematchStatRows/RematchStatRowsHandler';
import { ShowPromotionReviewHandler } from './Application/Stats/ShowPromotionReview/ShowPromotionReviewHandler';
import { ShowStatsHandler } from './Application/Stats/ShowStats/ShowStatsHandler';
import { UnmatchStatRowHandler } from './Application/Stats/UnmatchStatRow/UnmatchStatRowHandler';
import { NodeStatsFileReader } from './Infrastructure/Files/NodeStatsFileReader';
import { SqliteStatsRepository } from './Infrastructure/Persistence/Sqlite/SqliteStatsRepository';
import { deleteStatImportChannel } from './Presentation/Ipc/Stats/DeleteStatImportChannel';
import { importStatsChannel } from './Presentation/Ipc/Stats/ImportStatsChannel';
import { matchStatRowChannel } from './Presentation/Ipc/Stats/MatchStatRowChannel';
import { previewStatsImportChannel } from './Presentation/Ipc/Stats/PreviewStatsImportChannel';
import { rematchStatRowsChannel } from './Presentation/Ipc/Stats/RematchStatRowsChannel';
import { showPromotionReviewChannel } from './Presentation/Ipc/Stats/ShowPromotionReviewChannel';
import { showStatsChannel } from './Presentation/Ipc/Stats/ShowStatsChannel';
import { unmatchStatRowChannel } from './Presentation/Ipc/Stats/UnmatchStatRowChannel';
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
import { SingleFamilies } from './Application/Catalog/SingleFamilies';
import { ShowReleaseHandler } from './Application/Catalog/ShowRelease/ShowReleaseHandler';
import type { Clock } from './Application/Clock';
import { BackUpNowHandler } from './Application/Data/BackUpNow/BackUpNowHandler';
import { BackupScheduler } from './Application/Data/BackupScheduler';
import { ChooseBackupFolderHandler } from './Application/Data/ChooseBackupFolder/ChooseBackupFolderHandler';
import { ConfigureBackupHandler } from './Application/Data/ConfigureBackup/ConfigureBackupHandler';
import { ExportDataHandler } from './Application/Data/ExportData/ExportDataHandler';
import { RestoreFromExportHandler } from './Application/Data/RestoreFromExport/RestoreFromExportHandler';
import { AcceptLinkSuggestionsHandler } from './Application/Library/AcceptLinkSuggestions/AcceptLinkSuggestionsHandler';
import { AddLibraryRootHandler } from './Application/Library/AddLibraryRoot/AddLibraryRootHandler';
import { EditFileLinkHandler } from './Application/Library/EditFileLink/EditFileLinkHandler';
import { FileLinkPresenter } from './Application/Library/FileLinkPresenter';
import type { FileProbe } from './Application/Library/FileProbe';
import { FolderWalker } from './Application/Library/FolderWalker';
import { ImportSongFoldersHandler } from './Application/Library/ImportSongFolders/ImportSongFoldersHandler';
import { UndoSongFolderImportHandler } from './Application/Library/UndoSongFolderImport/UndoSongFolderImportHandler';
import { ResolveLibraryRootHandler } from './Application/Library/ResolveLibraryRoot/ResolveLibraryRootHandler';
import { LinkFilesHandler } from './Application/Library/LinkFiles/LinkFilesHandler';
import { LinkReader } from './Application/Library/LinkReader';
import { LinkTargets } from './Application/Library/LinkTargets';
import { LinkWriter } from './Application/Library/LinkWriter';
import { LocateMissingFileHandler } from './Application/Library/LocateMissingFile/LocateMissingFileHandler';
import { MoveLibraryRootHandler } from './Application/Library/MoveLibraryRoot/MoveLibraryRootHandler';
import { OpenLinkedMediaHandler } from './Application/Library/OpenLinkedMedia/OpenLinkedMediaHandler';
import { PreviewSongFolderImportHandler } from './Application/Library/PreviewSongFolderImport/PreviewSongFolderImportHandler';
import { RelinkFileHandler } from './Application/Library/RelinkFile/RelinkFileHandler';
import { RemoveLibraryRootHandler } from './Application/Library/RemoveLibraryRoot/RemoveLibraryRootHandler';
import { RenameLibraryRootHandler } from './Application/Library/RenameLibraryRoot/RenameLibraryRootHandler';
import { ResolveLinkedFileHandler } from './Application/Library/ResolveLinkedFile/ResolveLinkedFileHandler';
import { ScanLinkSuggestionsHandler } from './Application/Library/ScanLinkSuggestions/ScanLinkSuggestionsHandler';
import { ShowLibraryHandler } from './Application/Library/ShowLibrary/ShowLibraryHandler';
import { LinkChoices } from './Application/Library/LinkChoices';
import { SongRemoval } from './Application/Studio/SongRemoval';
import { SongFolderImportPlanner } from './Application/Library/SongFolderImportPlanner';
import { SongFolderScanner } from './Application/Library/SongFolderScanner';
import { AttachFileLinkHandler } from './Application/Library/AttachFileLink/AttachFileLinkHandler';
import { UnlinkFileHandler } from './Application/Library/UnlinkFile/UnlinkFileHandler';
import type { Logger } from './Application/Logger';
import { ChooseAppearanceHandler } from './Application/Preferences/ChooseAppearance/ChooseAppearanceHandler';
import { CompleteOnboardingHandler } from './Application/Preferences/CompleteOnboarding/CompleteOnboardingHandler';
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
import type { UrlSchemes } from './Application/UrlSchemes';
import type { WindowStateStore } from './Application/WindowStateStore';
import type { PreferencesRepository } from './Domain/Preferences/PreferencesRepository';
import { NodeBackupStore } from './Infrastructure/Backup/NodeBackupStore';
import { NodeExportReader } from './Infrastructure/Backup/NodeExportReader';
import { SqliteDataDump } from './Infrastructure/Backup/SqliteDataDump';
import { CachedFileProbe } from './Infrastructure/Files/CachedFileProbe';
import { NodeFileSystem } from './Infrastructure/Files/NodeFileSystem';
import { NodeMediaSource } from './Infrastructure/Files/NodeMediaSource';
import { JsonPendingRestore } from './Infrastructure/Persistence/JsonPendingRestore';
import { Migrator } from './Infrastructure/Persistence/Sqlite/Migrator';
import { EXPORT_SHAPE } from './Infrastructure/Persistence/Sqlite/ExportTables';
import { SCHEMA_MIGRATIONS } from './Infrastructure/Persistence/Sqlite/SchemaMigrations';
import { SqliteRestorer, type RestoreOutcome } from './Infrastructure/Persistence/SqliteRestorer';
import { Snapshots } from './Infrastructure/Persistence/Sqlite/Snapshots';
import { SqliteCatalogReader } from './Infrastructure/Persistence/Sqlite/SqliteCatalogReader';
import { SqliteDatabase } from './Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { SqliteDatabaseFacts } from './Infrastructure/Persistence/Sqlite/SqliteDatabaseFacts';
import { SqliteFileLinkRepository } from './Infrastructure/Persistence/Sqlite/SqliteFileLinkRepository';
import { SqliteLibraryRootRepository } from './Infrastructure/Persistence/Sqlite/SqliteLibraryRootRepository';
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
import { backUpNowChannel } from './Presentation/Ipc/Data/BackUpNowChannel';
import { chooseBackupFolderChannel } from './Presentation/Ipc/Data/ChooseBackupFolderChannel';
import { configureBackupChannel } from './Presentation/Ipc/Data/ConfigureBackupChannel';
import { exportDataChannel } from './Presentation/Ipc/Data/ExportDataChannel';
import { restoreFromExportChannel } from './Presentation/Ipc/Data/RestoreFromExportChannel';
import { ErrorMapper } from './Presentation/Ipc/ErrorMapper';
import { acceptLinkSuggestionsChannel } from './Presentation/Ipc/Library/AcceptLinkSuggestionsChannel';
import { addLibraryRootChannel } from './Presentation/Ipc/Library/AddLibraryRootChannel';
import { editFileLinkChannel } from './Presentation/Ipc/Library/EditFileLinkChannel';
import { importSongFoldersChannel } from './Presentation/Ipc/Library/ImportSongFoldersChannel';
import { undoSongFolderImportChannel } from './Presentation/Ipc/Library/UndoSongFolderImportChannel';
import { linkFilesChannel } from './Presentation/Ipc/Library/LinkFilesChannel';
import { locateMissingFileChannel } from './Presentation/Ipc/Library/LocateMissingFileChannel';
import { moveLibraryRootChannel } from './Presentation/Ipc/Library/MoveLibraryRootChannel';
import { previewSongFolderImportChannel } from './Presentation/Ipc/Library/PreviewSongFolderImportChannel';
import { relinkFileChannel } from './Presentation/Ipc/Library/RelinkFileChannel';
import { removeLibraryRootChannel } from './Presentation/Ipc/Library/RemoveLibraryRootChannel';
import { renameLibraryRootChannel } from './Presentation/Ipc/Library/RenameLibraryRootChannel';
import { scanLinkSuggestionsChannel } from './Presentation/Ipc/Library/ScanLinkSuggestionsChannel';
import { showLibraryChannel } from './Presentation/Ipc/Library/ShowLibraryChannel';
import { unlinkFileChannel } from './Presentation/Ipc/Library/UnlinkFileChannel';
import { attachFileLinkChannel } from './Presentation/Ipc/Library/AttachFileLinkChannel';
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
import { completeOnboardingChannel } from './Presentation/Ipc/Preferences/CompleteOnboardingChannel';
import { showSessionChannel } from './Presentation/Ipc/Preferences/ShowSessionChannel';
import { showSettingsChannel } from './Presentation/Ipc/Preferences/ShowSettingsChannel';
import type { TrustPolicy } from './Presentation/Ipc/SenderGuard';
import { choosePathsChannel } from './Presentation/Ipc/Shell/ChoosePathsChannel';
import { openDataFolderChannel } from './Presentation/Ipc/Shell/OpenDataFolderChannel';
import { openExternalChannel } from './Presentation/Ipc/Shell/OpenExternalChannel';
import { showContextMenuChannel } from './Presentation/Ipc/Shell/ShowContextMenuChannel';
import { showLibraryRootChannel } from './Presentation/Ipc/Shell/ShowLibraryRootChannel';
import { setPageContextChannel } from './Presentation/Ipc/Shell/SetPageContextChannel';
import { openLicencesChannel } from './Presentation/Ipc/Shell/OpenLicencesChannel';
import { openLinkedFileChannel } from './Presentation/Ipc/Shell/OpenLinkedFileChannel';
import { revealLinkedFileChannel } from './Presentation/Ipc/Shell/RevealLinkedFileChannel';
import { quickLookLinkedFileChannel } from './Presentation/Ipc/Shell/QuickLookLinkedFileChannel';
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
