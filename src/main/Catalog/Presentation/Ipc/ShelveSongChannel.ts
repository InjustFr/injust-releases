import type { ShelveSongHandler } from '../../Application/ShelveSong/ShelveSongHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const shelveSongChannel = (handler: ShelveSongHandler): Channel<'shelve-song'> =>
    defineChannel({ name: 'shelve-song', schema: object({ id: id() }), run: (input) => handler.handle({ id: idOf(input.id) }) });
