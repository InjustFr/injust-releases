import * as v from 'valibot';
import type { AddTrackHandler } from '../../Application/AddTrack/AddTrackHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, int, object } from '../../../Shared/Presentation/Ipc/Payload';
import { TRACKS_MAX } from './ReorderTracksChannel';

export const addTrackChannel = (handler: AddTrackHandler, show: ShowReleaseHandler): Channel<'add-track'> =>
    defineChannel({
        name: 'add-track',
        schema: object({ releaseId: id(), songId: id(), position: v.optional(v.nullable(int(1, TRACKS_MAX)), null) }),
        run: (input) => {
            handler.handle({ releaseId: idOf(input.releaseId), songId: idOf(input.songId), position: input.position });
            return show.handle(idOf(input.releaseId));
        },
    });
