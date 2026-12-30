import * as v from 'valibot';
import type { ChooseCoverHandler } from '../../Application/ChooseCover/ChooseCoverHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const chooseCoverChannel = (handler: ChooseCoverHandler): Channel<'choose-cover'> =>
    defineChannel({
        name: 'choose-cover',
        schema: object({ releaseId: id(), linkId: v.nullable(id()) }),
        run: (input) =>
            handler.handle({ releaseId: idOf(input.releaseId), linkId: input.linkId === null ? null : idOf<'FileLink'>(input.linkId) }),
    });
