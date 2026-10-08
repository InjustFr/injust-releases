import type { ImportSongFoldersHandler } from '../../../Application/Library/ImportSongFolders/ImportSongFoldersHandler';
import { IMPORT_MAX_FOLDERS } from '../../../Application/Library/SongFolderScanner';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { list, object, path, text } from '../Payload';

export const FOLDER_NAME_MAX = 255;

export const importSongFoldersChannel = (handler: ImportSongFoldersHandler): Channel<'import-song-folders'> =>
    defineChannel({
        name: 'import-song-folders',
        schema: object({ folder: path(), names: list(text(FOLDER_NAME_MAX), IMPORT_MAX_FOLDERS) }),
        run: (input) => handler.handle({ folder: input.folder, names: input.names }),
    });
