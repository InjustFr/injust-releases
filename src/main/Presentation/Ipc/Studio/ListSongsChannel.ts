import type { ListSongsHandler } from '../../../Application/Studio/ListSongs/ListSongsHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const listSongsChannel = (handler: ListSongsHandler): Channel<'list-songs'> =>
    defineChannel({ name: 'list-songs', schema: empty(), run: () => handler.handle() });
