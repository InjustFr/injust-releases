import * as v from 'valibot';
import type { ChooseCoverHandler } from '../../../Application/Catalog/ChooseCover/ChooseCoverHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const chooseCoverChannel = (handler: ChooseCoverHandler): Channel<'choose-cover'> =>
    defineChannel({
        name: 'choose-cover',
        schema: object({ releaseId: id(), linkId: v.nullable(id()) }),
        run: (input) =>
            handler.handle({ releaseId: idOf(input.releaseId), linkId: input.linkId === null ? null : idOf<'FileLink'>(input.linkId) }),
    });
