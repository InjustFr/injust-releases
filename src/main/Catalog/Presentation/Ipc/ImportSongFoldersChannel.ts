import type { ImportSongFoldersHandler } from '../../Application/ImportSongFolders/ImportSongFoldersHandler';
import { IMPORT_MAX_FOLDERS } from '../../Application/SongFolderScanner';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { list, object, path, text } from '../../../Shared/Presentation/Ipc/Payload';

export const FOLDER_NAME_MAX = 255;

export const importSongFoldersChannel = (handler: ImportSongFoldersHandler): Channel<'import-song-folders'> =>
    defineChannel({
        name: 'import-song-folders',
        schema: object({ folder: path(), names: list(text(FOLDER_NAME_MAX), IMPORT_MAX_FOLDERS) }),
        run: (input) => handler.handle({ folder: input.folder, names: input.names }),
    });
