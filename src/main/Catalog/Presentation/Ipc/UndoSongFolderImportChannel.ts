import type { UndoSongFolderImportHandler } from '../../Application/UndoSongFolderImport/UndoSongFolderImportHandler';
import { IMPORT_MAX_FOLDERS } from '../../Application/SongFolderScanner';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const UNDO_IMPORT_MAX_LINKS = IMPORT_MAX_FOLDERS * 4;

export const undoSongFolderImportChannel = (handler: UndoSongFolderImportHandler): Channel<'undo-song-folder-import'> =>
    defineChannel({
        name: 'undo-song-folder-import',
        schema: object({ songIds: list(id(), IMPORT_MAX_FOLDERS), linkIds: list(id(), UNDO_IMPORT_MAX_LINKS) }),
        run: (input) =>
            handler.handle({
                songIds: input.songIds.map((songId) => idOf<'Song'>(songId)),
                linkIds: input.linkIds.map((linkId) => idOf<'FileLink'>(linkId)),
            }),
    });
