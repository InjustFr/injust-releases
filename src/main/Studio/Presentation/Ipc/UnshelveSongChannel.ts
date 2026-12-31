import type { UnshelveSongHandler } from '../../Application/UnshelveSong/UnshelveSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const unshelveSongChannel = (handler: UnshelveSongHandler): Channel<'unshelve-song'> =>
    defineChannel({ name: 'unshelve-song', schema: object({ id: id() }), run: (input) => handler.handle({ id: idOf(input.id) }) });
