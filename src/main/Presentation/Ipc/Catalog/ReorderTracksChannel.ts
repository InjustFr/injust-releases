import type { ReorderTracksHandler } from '../../../Application/Catalog/ReorderTracks/ReorderTracksHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, list, object } from '../Payload';

export const TRACKS_MAX = 100;

export const reorderTracksChannel = (handler: ReorderTracksHandler): Channel<'reorder-tracks'> =>
    defineChannel({
        name: 'reorder-tracks',
        schema: object({ releaseId: id(), songIds: list(id(), TRACKS_MAX) }),
        run: (input) => handler.handle({ releaseId: idOf(input.releaseId), songIds: input.songIds.map((songId) => idOf<'Song'>(songId)) }),
    });
