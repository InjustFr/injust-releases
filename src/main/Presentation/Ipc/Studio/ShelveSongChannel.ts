import type { ShelveSongHandler } from '../../../Application/Studio/ShelveSong/ShelveSongHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const shelveSongChannel = (handler: ShelveSongHandler): Channel<'shelve-song'> =>
    defineChannel({ name: 'shelve-song', schema: object({ id: id() }), run: (input) => handler.handle({ id: idOf(input.id) }) });
