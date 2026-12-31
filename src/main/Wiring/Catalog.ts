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
import { ImportSongFoldersHandler } from '../Catalog/Application/ImportSongFolders/ImportSongFoldersHandler';
import { UndoSongFolderImportHandler } from '../Catalog/Application/UndoSongFolderImport/UndoSongFolderImportHandler';
import { PreviewSongFolderImportHandler } from '../Catalog/Application/PreviewSongFolderImport/PreviewSongFolderImportHandler';
import { SongRemoval } from '../Catalog/Application/SongRemoval';
import { SongFolderImportPlanner } from '../Catalog/Application/SongFolderImportPlanner';
import { SongFolderScanner } from '../Catalog/Application/SongFolderScanner';
import { DeleteSongHandler } from '../Catalog/Application/DeleteSong/DeleteSongHandler';
import { ShelveSongHandler } from '../Catalog/Application/ShelveSong/ShelveSongHandler';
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
import type { overviewHandlers } from './Overview';

export function catalogHandlers(shared: Adapters) {
    const { config, transaction, preferences, today, songs, releases, links, fileSystem, probe, families, releaseLinks, writer, roots } =
        shared;
    const removal = new SongRemoval(songs, releases);
    const importPlanner = new SongFolderImportPlanner(new SongFolderScanner(fileSystem, probe), songs, links, roots, preferences);
    const previewSongFolderImport = new PreviewSongFolderImportHandler(importPlanner, config.home);
    return {
        editRelease: new EditReleaseHandler(releases, transaction, today),
        rescheduleRelease: new RescheduleReleaseHandler(releases, transaction, today),
        deleteRelease: new DeleteReleaseHandler(releases, transaction),
        addTrack: new AddTrackHandler(releases, songs, families, transaction, today),
        addNewSongToRelease: new AddNewSongToReleaseHandler(releases, songs, families, transaction, today),
        removeTrack: new RemoveTrackHandler(releases, songs, families, transaction, today),
        reorderTracks: new ReorderTracksHandler(releases, families, transaction, today),
        attachSingle: new AttachSingleHandler(releases, families, transaction, today),
        detachSingle: new DetachSingleHandler(releases, transaction, today),
        chooseCover: new ChooseCoverHandler(releases, releaseLinks, transaction, today),
        acknowledgeReleaseDay: new AcknowledgeReleaseDayHandler(releases, transaction, today),
        deleteSong: new DeleteSongHandler(songs, removal, transaction, today),
        shelveSong: new ShelveSongHandler(songs, releases, transaction, today),
        previewSongFolderImport,
        importSongFolders: new ImportSongFoldersHandler(importPlanner, songs, writer, probe, transaction, today),
        undoSongFolderImport: new UndoSongFolderImportHandler(songs, removal, links, probe, transaction, today),
        editReleaseGenres: new EditReleaseGenresHandler(releases, transaction, today),
    };
}

export function catalogChannels(
    handlers: ReturnType<typeof catalogHandlers> & Pick<ReturnType<typeof overviewHandlers>, 'showRelease' | 'showSong'>,
): AnyChannel[] {
    return [
        editReleaseChannel(handlers.editRelease, handlers.showRelease),
        rescheduleReleaseChannel(handlers.rescheduleRelease, handlers.showRelease),
        deleteReleaseChannel(handlers.deleteRelease),
        addTrackChannel(handlers.addTrack, handlers.showRelease),
        addNewSongToReleaseChannel(handlers.addNewSongToRelease, handlers.showRelease),
        removeTrackChannel(handlers.removeTrack, handlers.showRelease),
        reorderTracksChannel(handlers.reorderTracks, handlers.showRelease),
        attachSingleChannel(handlers.attachSingle, handlers.showRelease),
        detachSingleChannel(handlers.detachSingle, handlers.showRelease),
        chooseCoverChannel(handlers.chooseCover, handlers.showRelease),
        acknowledgeReleaseDayChannel(handlers.acknowledgeReleaseDay, handlers.showRelease),
        deleteSongChannel(handlers.deleteSong),
        shelveSongChannel(handlers.shelveSong, handlers.showSong),
        previewSongFolderImportChannel(handlers.previewSongFolderImport),
        importSongFoldersChannel(handlers.importSongFolders),
        undoSongFolderImportChannel(handlers.undoSongFolderImport),
        editReleaseGenresChannel(handlers.editReleaseGenres, handlers.showRelease),
    ];
}
