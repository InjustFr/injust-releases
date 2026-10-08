import type { UnshelveSongHandler } from '../../../Application/Studio/UnshelveSong/UnshelveSongHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const unshelveSongChannel = (handler: UnshelveSongHandler): Channel<'unshelve-song'> =>
    defineChannel({ name: 'unshelve-song', schema: object({ id: id() }), run: (input) => handler.handle({ id: idOf(input.id) }) });
