import { EditReleaseGenresHandler } from '../Catalog/Application/EditReleaseGenres/EditReleaseGenresHandler';
import { editReleaseGenresChannel } from '../Catalog/Presentation/Ipc/EditReleaseGenresChannel';
import { AcknowledgeReleaseDayHandler } from '../Catalog/Application/AcknowledgeReleaseDay/AcknowledgeReleaseDayHandler';
import { AddNewSongToReleaseHandler } from '../Catalog/Application/AddNewSongToRelease/AddNewSongToReleaseHandler';
import { AddTrackHandler } from '../Catalog/Application/AddTrack/AddTrackHandler';
import { AttachSingleHandler } from '../Catalog/Application/AttachSingle/AttachSingleHandler';
import { ChooseCoverHandler } from '../Catalog/Application/ChooseCover/ChooseCoverHandler';
import { DeleteReleaseHandler } from '../Catalog/Application/DeleteRelease/DeleteReleaseHandler';
import { DetachSingleHandler } from '../Catalog/Application/DetachSingle/DetachSingleHandler';
import { EditReleaseHandler } from '../Catalog/Application/EditRelease/EditReleaseHandler';
import { RemoveTrackHandler } from '../Catalog/Application/RemoveTrack/RemoveTrackHandler';
import { ReorderTracksHandler } from '../Catalog/Application/ReorderTracks/ReorderTracksHandler';
import { RescheduleReleaseHandler } from '../Catalog/Application/RescheduleRelease/RescheduleReleaseHandler';
import type { ShowReleaseHandler } from '../Overview/Application/ShowRelease/ShowReleaseHandler';
import { ImportSongFoldersHandler } from '../Catalog/Application/ImportSongFolders/ImportSongFoldersHandler';
import { UndoSongFolderImportHandler } from '../Catalog/Application/UndoSongFolderImport/UndoSongFolderImportHandler';
import { PreviewSongFolderImportHandler } from '../Catalog/Application/PreviewSongFolderImport/PreviewSongFolderImportHandler';
import { SongRemoval } from '../Catalog/Application/SongRemoval';
import { SongFolderImportPlanner } from '../Catalog/Application/SongFolderImportPlanner';
import { SongFolderScanner } from '../Catalog/Application/SongFolderScanner';
import { DeleteSongHandler } from '../Catalog/Application/DeleteSong/DeleteSongHandler';
import { ShelveSongHandler } from '../Catalog/Application/ShelveSong/ShelveSongHandler';
import type { ShowSongHandler } from '../Overview/Application/ShowSong/ShowSongHandler';
import { acknowledgeReleaseDayChannel } from '../Catalog/Presentation/Ipc/AcknowledgeReleaseDayChannel';
import { addNewSongToReleaseChannel } from '../Catalog/Presentation/Ipc/AddNewSongToReleaseChannel';
import { addTrackChannel } from '../Catalog/Presentation/Ipc/AddTrackChannel';
import { attachSingleChannel } from '../Catalog/Presentation/Ipc/AttachSingleChannel';
import { chooseCoverChannel } from '../Catalog/Presentation/Ipc/ChooseCoverChannel';
import { deleteReleaseChannel } from '../Catalog/Presentation/Ipc/DeleteReleaseChannel';
import { detachSingleChannel } from '../Catalog/Presentation/Ipc/DetachSingleChannel';
import { editReleaseChannel } from '../Catalog/Presentation/Ipc/EditReleaseChannel';
import { removeTrackChannel } from '../Catalog/Presentation/Ipc/RemoveTrackChannel';
import { reorderTracksChannel } from '../Catalog/Presentation/Ipc/ReorderTracksChannel';
import { rescheduleReleaseChannel } from '../Catalog/Presentation/Ipc/RescheduleReleaseChannel';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import { importSongFoldersChannel } from '../Catalog/Presentation/Ipc/ImportSongFoldersChannel';
import { undoSongFolderImportChannel } from '../Catalog/Presentation/Ipc/UndoSongFolderImportChannel';
import { previewSongFolderImportChannel } from '../Catalog/Presentation/Ipc/PreviewSongFolderImportChannel';
import { deleteSongChannel } from '../Catalog/Presentation/Ipc/DeleteSongChannel';
import { shelveSongChannel } from '../Catalog/Presentation/Ipc/ShelveSongChannel';
import type { Adapters } from './Adapters';

export function catalogHandlers(shared: Adapters, showRelease: ShowReleaseHandler, showSong: ShowSongHandler) {
    const { config, transaction, preferences, today, songs, releases, links, catalog, fileSystem, probe, families, releaseLinks, writer } =
        shared;
    const removal = new SongRemoval(songs, releases);
    const importPlanner = new SongFolderImportPlanner(new SongFolderScanner(fileSystem, probe), catalog, preferences);
    const previewSongFolderImport = new PreviewSongFolderImportHandler(importPlanner, config.home);
    return {
        editRelease: new EditReleaseHandler(releases, transaction, today, showRelease),
        rescheduleRelease: new RescheduleReleaseHandler(releases, transaction, today, showRelease),
        deleteRelease: new DeleteReleaseHandler(releases, transaction),
        addTrack: new AddTrackHandler(releases, songs, families, transaction, today, showRelease),
        addNewSongToRelease: new AddNewSongToReleaseHandler(releases, songs, families, transaction, today, showRelease),
        removeTrack: new RemoveTrackHandler(releases, songs, families, transaction, today, showRelease),
        reorderTracks: new ReorderTracksHandler(releases, families, transaction, today, showRelease),
        attachSingle: new AttachSingleHandler(releases, families, transaction, today, showRelease),
        detachSingle: new DetachSingleHandler(releases, transaction, today, showRelease),
        chooseCover: new ChooseCoverHandler(releases, releaseLinks, transaction, today, showRelease),
        acknowledgeReleaseDay: new AcknowledgeReleaseDayHandler(releases, transaction, today, showRelease),
        deleteSong: new DeleteSongHandler(songs, removal, transaction, today),
        shelveSong: new ShelveSongHandler(songs, releases, transaction, today, showSong),
        previewSongFolderImport,
        importSongFolders: new ImportSongFoldersHandler(importPlanner, songs, writer, probe, transaction, today),
        undoSongFolderImport: new UndoSongFolderImportHandler(songs, removal, links, probe, transaction, today),
        editReleaseGenres: new EditReleaseGenresHandler(releases, transaction, today, showRelease),
    };
}

export function catalogChannels(handlers: ReturnType<typeof catalogHandlers>): AnyChannel[] {
    return [
        editReleaseChannel(handlers.editRelease),
        rescheduleReleaseChannel(handlers.rescheduleRelease),
        deleteReleaseChannel(handlers.deleteRelease),
        addTrackChannel(handlers.addTrack),
        addNewSongToReleaseChannel(handlers.addNewSongToRelease),
        removeTrackChannel(handlers.removeTrack),
        reorderTracksChannel(handlers.reorderTracks),
        attachSingleChannel(handlers.attachSingle),
        detachSingleChannel(handlers.detachSingle),
        chooseCoverChannel(handlers.chooseCover),
        acknowledgeReleaseDayChannel(handlers.acknowledgeReleaseDay),
        deleteSongChannel(handlers.deleteSong),
        shelveSongChannel(handlers.shelveSong),
        previewSongFolderImportChannel(handlers.previewSongFolderImport),
        importSongFoldersChannel(handlers.importSongFolders),
        undoSongFolderImportChannel(handlers.undoSongFolderImport),
        editReleaseGenresChannel(handlers.editReleaseGenres),
    ];
}
