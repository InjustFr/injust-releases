import type { ListSongsHandler } from '../../Application/ListSongs/ListSongsHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const listSongsChannel = (handler: ListSongsHandler): Channel<'list-songs'> =>
    defineChannel({ name: 'list-songs', schema: empty(), run: () => handler.handle() });
