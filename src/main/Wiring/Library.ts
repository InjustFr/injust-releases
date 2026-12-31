import { AcceptLinkSuggestionsHandler } from '../Library/Application/AcceptLinkSuggestions/AcceptLinkSuggestionsHandler';
import { AddLibraryRootHandler } from '../Library/Application/AddLibraryRoot/AddLibraryRootHandler';
import { EditFileLinkHandler } from '../Library/Application/EditFileLink/EditFileLinkHandler';
import { ResolveLibraryRootHandler } from '../Library/Application/ResolveLibraryRoot/ResolveLibraryRootHandler';
import { LinkFilesHandler } from '../Library/Application/LinkFiles/LinkFilesHandler';
import { LocateMissingFileHandler } from '../Library/Application/LocateMissingFile/LocateMissingFileHandler';
import { MoveLibraryRootHandler } from '../Library/Application/MoveLibraryRoot/MoveLibraryRootHandler';
import { OpenLinkedMediaHandler } from '../Library/Application/OpenLinkedMedia/OpenLinkedMediaHandler';
import { RelinkFileHandler } from '../Library/Application/RelinkFile/RelinkFileHandler';
import { RemoveLibraryRootHandler } from '../Library/Application/RemoveLibraryRoot/RemoveLibraryRootHandler';
import { RenameLibraryRootHandler } from '../Library/Application/RenameLibraryRoot/RenameLibraryRootHandler';
import { ResolveLinkedFileHandler } from '../Library/Application/ResolveLinkedFile/ResolveLinkedFileHandler';
import { ShowLibraryHandler } from '../Library/Application/ShowLibrary/ShowLibraryHandler';
import { RepositoryLinkChoices } from '../Catalog/Application/RepositoryLinkChoices';
import { UnlinkFileHandler } from '../Library/Application/UnlinkFile/UnlinkFileHandler';
import { NodeMediaSource } from '../Library/Infrastructure/Files/NodeMediaSource';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import { acceptLinkSuggestionsChannel } from '../Library/Presentation/Ipc/AcceptLinkSuggestionsChannel';
import { addLibraryRootChannel } from '../Library/Presentation/Ipc/AddLibraryRootChannel';
import { editFileLinkChannel } from '../Library/Presentation/Ipc/EditFileLinkChannel';
import { linkFilesChannel } from '../Library/Presentation/Ipc/LinkFilesChannel';
import { locateMissingFileChannel } from '../Library/Presentation/Ipc/LocateMissingFileChannel';
import { moveLibraryRootChannel } from '../Library/Presentation/Ipc/MoveLibraryRootChannel';
import { relinkFileChannel } from '../Library/Presentation/Ipc/RelinkFileChannel';
import { removeLibraryRootChannel } from '../Library/Presentation/Ipc/RemoveLibraryRootChannel';
import { renameLibraryRootChannel } from '../Library/Presentation/Ipc/RenameLibraryRootChannel';
import { showLibraryChannel } from '../Library/Presentation/Ipc/ShowLibraryChannel';
import { unlinkFileChannel } from '../Library/Presentation/Ipc/UnlinkFileChannel';
import type { Adapters } from './Adapters';

export function libraryHandlers(shared: Adapters) {
    const {
        transaction,
        preferences,
        today,
        songs,
        releases,
        links,
        roots,
        fileSystem,
        probe,
        reader,
        releaseLinks,
        presenter,
        targets,
        writer,
        walker,
    } = shared;
    const showLibrary = new ShowLibraryHandler(roots, links, reader, probe, fileSystem);
    const choices = new RepositoryLinkChoices(songs, releases, releaseLinks);
    const resolveLinkedFile = new ResolveLinkedFileHandler(links, presenter, fileSystem);
    return {
        showLibrary,
        addLibraryRoot: new AddLibraryRootHandler(roots, links, fileSystem, probe, transaction, today, showLibrary),
        renameLibraryRoot: new RenameLibraryRootHandler(roots, transaction, showLibrary),
        moveLibraryRoot: new MoveLibraryRootHandler(roots, fileSystem, probe, transaction, showLibrary),
        removeLibraryRoot: new RemoveLibraryRootHandler(roots, links, probe, transaction, showLibrary),
        linkFiles: new LinkFilesHandler(targets, writer),
        relinkFile: new RelinkFileHandler(links, roots, fileSystem, probe, choices, transaction, today, presenter),
        editFileLink: new EditFileLinkHandler(links, choices, transaction, today, presenter),
        unlinkFile: new UnlinkFileHandler(links, transaction),
        locateMissingFile: new LocateMissingFileHandler(links, presenter, fileSystem, probe, walker, preferences),
        resolveLibraryRoot: new ResolveLibraryRootHandler(roots, probe),
        acceptLinkSuggestions: new AcceptLinkSuggestionsHandler(writer),
        resolveLinkedFile,
        openLinkedMedia: new OpenLinkedMediaHandler(links, roots, new NodeMediaSource()),
    };
}

export function libraryChannels(handlers: ReturnType<typeof libraryHandlers>): AnyChannel[] {
    return [
        showLibraryChannel(handlers.showLibrary),
        addLibraryRootChannel(handlers.addLibraryRoot),
        renameLibraryRootChannel(handlers.renameLibraryRoot),
        moveLibraryRootChannel(handlers.moveLibraryRoot),
        removeLibraryRootChannel(handlers.removeLibraryRoot),
        linkFilesChannel(handlers.linkFiles),
        relinkFileChannel(handlers.relinkFile),
        editFileLinkChannel(handlers.editFileLink),
        unlinkFileChannel(handlers.unlinkFile),
        locateMissingFileChannel(handlers.locateMissingFile),
        acceptLinkSuggestionsChannel(handlers.acceptLinkSuggestions),
    ];
}
