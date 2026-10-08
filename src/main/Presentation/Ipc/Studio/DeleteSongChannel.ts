import type { DeleteSongHandler } from '../../../Application/Studio/DeleteSong/DeleteSongHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const deleteSongChannel = (handler: DeleteSongHandler): Channel<'delete-song'> =>
    defineChannel({ name: 'delete-song', schema: object({ id: id() }), run: (input) => handler.handle({ id: idOf(input.id) }) });
