import * as v from 'valibot';
import type { AddTrackHandler } from '../../../Application/Catalog/AddTrack/AddTrackHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, int, object } from '../Payload';
import { TRACKS_MAX } from './ReorderTracksChannel';

export const addTrackChannel = (handler: AddTrackHandler): Channel<'add-track'> =>
    defineChannel({
        name: 'add-track',
        schema: object({ releaseId: id(), songId: id(), position: v.optional(v.nullable(int(1, TRACKS_MAX)), null) }),
        run: (input) => handler.handle({ releaseId: idOf(input.releaseId), songId: idOf(input.songId), position: input.position }),
    });
