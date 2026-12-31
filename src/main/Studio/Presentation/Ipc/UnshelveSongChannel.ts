import type { UnshelveSongHandler } from '../../Application/UnshelveSong/UnshelveSongHandler';
import type { ShowSongHandler } from '../../../Overview/Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const unshelveSongChannel = (handler: UnshelveSongHandler, show: ShowSongHandler): Channel<'unshelve-song'> =>
    defineChannel({
        name: 'unshelve-song',
        schema: object({ id: id() }),
        run: (input) => {
            handler.handle({ id: idOf(input.id) });
            return show.handle(idOf(input.id));
        },
    });
