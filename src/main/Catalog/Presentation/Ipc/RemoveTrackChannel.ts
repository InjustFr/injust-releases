import type { RemoveTrackHandler } from '../../Application/RemoveTrack/RemoveTrackHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const removeTrackChannel = (handler: RemoveTrackHandler): Channel<'remove-track'> =>
    defineChannel({
        name: 'remove-track',
        schema: object({ releaseId: id(), songId: id() }),
        run: (input) => handler.handle({ releaseId: idOf(input.releaseId), songId: idOf(input.songId) }),
    });
