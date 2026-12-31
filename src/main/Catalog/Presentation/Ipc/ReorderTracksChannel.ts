import type { ReorderTracksHandler } from '../../Application/ReorderTracks/ReorderTracksHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const TRACKS_MAX = 100;

export const reorderTracksChannel = (handler: ReorderTracksHandler): Channel<'reorder-tracks'> =>
    defineChannel({
        name: 'reorder-tracks',
        schema: object({ releaseId: id(), songIds: list(id(), TRACKS_MAX) }),
        run: (input) => handler.handle({ releaseId: idOf(input.releaseId), songIds: input.songIds.map((songId) => idOf<'Song'>(songId)) }),
    });
