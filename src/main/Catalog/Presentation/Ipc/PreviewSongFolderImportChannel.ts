import type { PreviewSongFolderImportHandler } from '../../Application/PreviewSongFolderImport/PreviewSongFolderImportHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object, path } from '../../../Shared/Presentation/Ipc/Payload';

export const previewSongFolderImportChannel = (handler: PreviewSongFolderImportHandler): Channel<'preview-song-folder-import'> =>
    defineChannel({
        name: 'preview-song-folder-import',
        schema: object({ folder: path() }),
        run: (input) => handler.handle(input.folder),
    });
