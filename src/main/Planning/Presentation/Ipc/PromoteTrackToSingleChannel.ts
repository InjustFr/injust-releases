import * as v from 'valibot';
import type { PromoteTrackToSingleHandler } from '../../Application/PromoteTrackToSingle/PromoteTrackToSingleHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, object } from '../../../Shared/Presentation/Ipc/Payload';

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
