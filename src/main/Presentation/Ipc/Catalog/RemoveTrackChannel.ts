import type { RemoveTrackHandler } from '../../../Application/Catalog/RemoveTrack/RemoveTrackHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const removeTrackChannel = (handler: RemoveTrackHandler): Channel<'remove-track'> =>
    defineChannel({
        name: 'remove-track',
        schema: object({ releaseId: id(), songId: id() }),
        run: (input) => handler.handle({ releaseId: idOf(input.releaseId), songId: idOf(input.songId) }),
    });
