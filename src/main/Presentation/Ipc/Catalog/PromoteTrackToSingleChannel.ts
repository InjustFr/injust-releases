import * as v from 'valibot';
import type { PromoteTrackToSingleHandler } from '../../../Application/Catalog/PromoteTrackToSingle/PromoteTrackToSingleHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, id, object } from '../Payload';

export const promoteTrackToSingleChannel = (handler: PromoteTrackToSingleHandler): Channel<'promote-track-to-single'> =>
    defineChannel({
        name: 'promote-track-to-single',
        schema: object({ releaseId: id(), songId: id(), releaseOn: v.nullable(day()) }),
        run: (input) =>
            handler.handle({
                releaseId: idOf(input.releaseId),
                songId: idOf(input.songId),
                releaseOn: DayParameter.nullable(input.releaseOn),
            }),
    });
