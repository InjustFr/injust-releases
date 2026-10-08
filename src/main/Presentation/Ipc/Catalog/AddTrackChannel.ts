import type { AddTrackHandler } from '../../../Application/Catalog/AddTrack/AddTrackHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const addTrackChannel = (handler: AddTrackHandler): Channel<'add-track'> =>
    defineChannel({
        name: 'add-track',
        schema: object({ releaseId: id(), songId: id() }),
        run: (input) => handler.handle({ releaseId: idOf(input.releaseId), songId: idOf(input.songId) }),
    });
