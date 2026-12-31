import type { AddNewSongToReleaseHandler } from '../../Application/AddNewSongToRelease/AddNewSongToReleaseHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import { SONG_TITLE_MAX } from '../../../Studio/Domain/Song';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object, title } from '../../../Shared/Presentation/Ipc/Payload';

export const addNewSongToReleaseChannel = (
    handler: AddNewSongToReleaseHandler,
    show: ShowReleaseHandler,
): Channel<'add-new-song-to-release'> =>
    defineChannel({
        name: 'add-new-song-to-release',
        schema: object({ releaseId: id(), title: title(SONG_TITLE_MAX) }),
        run: (input) => {
            handler.handle({ releaseId: idOf(input.releaseId), title: input.title });
            return show.handle(idOf(input.releaseId));
        },
    });
