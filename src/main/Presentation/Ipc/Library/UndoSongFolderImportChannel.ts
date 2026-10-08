import type { UndoSongFolderImportHandler } from '../../../Application/Library/UndoSongFolderImport/UndoSongFolderImportHandler';
import { IMPORT_MAX_FOLDERS } from '../../../Application/Library/SongFolderScanner';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, list, object } from '../Payload';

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
