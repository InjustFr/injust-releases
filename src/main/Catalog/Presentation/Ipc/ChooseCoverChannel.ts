import * as v from 'valibot';
import type { ChooseCoverHandler } from '../../Application/ChooseCover/ChooseCoverHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const chooseCoverChannel = (handler: ChooseCoverHandler, show: ShowReleaseHandler): Channel<'choose-cover'> =>
    defineChannel({
        name: 'choose-cover',
        schema: object({ releaseId: id(), linkId: v.nullable(id()) }),
        run: (input) => {
            handler.handle({ releaseId: idOf(input.releaseId), linkId: input.linkId === null ? null : idOf<'FileLink'>(input.linkId) });
            return show.handle(idOf(input.releaseId));
        },
    });
