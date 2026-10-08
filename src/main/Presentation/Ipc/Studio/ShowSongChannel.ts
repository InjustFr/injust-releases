import type { ShowSongHandler } from '../../../Application/Studio/ShowSong/ShowSongHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const showSongChannel = (handler: ShowSongHandler): Channel<'show-song'> =>
    defineChannel({ name: 'show-song', schema: object({ id: id() }), run: (input) => handler.handle(idOf(input.id)) });
