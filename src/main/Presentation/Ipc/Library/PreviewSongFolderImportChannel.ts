import type { PreviewSongFolderImportHandler } from '../../../Application/Library/PreviewSongFolderImport/PreviewSongFolderImportHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { object, path } from '../Payload';

export const previewSongFolderImportChannel = (handler: PreviewSongFolderImportHandler): Channel<'preview-song-folder-import'> =>
    defineChannel({
        name: 'preview-song-folder-import',
        schema: object({ folder: path() }),
        run: (input) => handler.handle(input.folder),
    });
