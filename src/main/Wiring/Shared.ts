import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import { choosePathsChannel } from '../Shared/Presentation/Ipc/Shell/ChoosePathsChannel';
import { openDataFolderChannel } from '../Shared/Presentation/Ipc/Shell/OpenDataFolderChannel';
import { openExternalChannel } from '../Shared/Presentation/Ipc/Shell/OpenExternalChannel';
import { showContextMenuChannel } from '../Shared/Presentation/Ipc/Shell/ShowContextMenuChannel';
import { showLibraryRootChannel } from '../Shared/Presentation/Ipc/Shell/ShowLibraryRootChannel';
import { setPageContextChannel } from '../Shared/Presentation/Ipc/Shell/SetPageContextChannel';
import { openLicencesChannel } from '../Shared/Presentation/Ipc/Shell/OpenLicencesChannel';
import { openLinkedFileChannel } from '../Shared/Presentation/Ipc/Shell/OpenLinkedFileChannel';
import { revealLinkedFileChannel } from '../Shared/Presentation/Ipc/Shell/RevealLinkedFileChannel';
import { quickLookLinkedFileChannel } from '../Shared/Presentation/Ipc/Shell/QuickLookLinkedFileChannel';
import type { Native } from '../Shared/Presentation/Native/Native';
import type { KernelConfig } from './Adapters';
import type { libraryHandlers } from './Library';

export function sharedChannels(
    handlers: Pick<ReturnType<typeof libraryHandlers>, 'resolveLinkedFile' | 'resolveLibraryRoot'>,
    native: Native,
    config: KernelConfig,
): AnyChannel[] {
    return [
        openLinkedFileChannel(handlers.resolveLinkedFile, native.shell),
        revealLinkedFileChannel(handlers.resolveLinkedFile, native.shell),
        quickLookLinkedFileChannel(handlers.resolveLinkedFile, native.shell),
        choosePathsChannel(native.dialogs),
        openExternalChannel(native.shell),
        openDataFolderChannel(native.shell, config.userDataDir),
        openLicencesChannel(native.shell, config.licences),
        showContextMenuChannel(native.contextMenu),
        showLibraryRootChannel(handlers.resolveLibraryRoot, native.shell),
        setPageContextChannel(native.menu),
    ];
}
