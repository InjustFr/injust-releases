import type { AddNewSongToReleaseHandler } from '../../../Application/Catalog/AddNewSongToRelease/AddNewSongToReleaseHandler';
import { idOf } from '../../../Domain/Shared/Id';
import { SONG_TITLE_MAX } from '../../../Domain/Studio/Song';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object, title } from '../Payload';

export const addNewSongToReleaseChannel = (handler: AddNewSongToReleaseHandler): Channel<'add-new-song-to-release'> =>
    defineChannel({
        name: 'add-new-song-to-release',
        schema: object({ releaseId: id(), title: title(SONG_TITLE_MAX) }),
        run: (input) => handler.handle({ releaseId: idOf(input.releaseId), title: input.title }),
    });
