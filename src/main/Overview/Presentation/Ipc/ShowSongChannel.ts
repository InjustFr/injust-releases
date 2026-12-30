import type { ShowSongHandler } from '../../Application/ShowSong/ShowSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const showSongChannel = (handler: ShowSongHandler): Channel<'show-song'> =>
    defineChannel({ name: 'show-song', schema: object({ id: id() }), run: (input) => handler.handle(idOf(input.id)) });
