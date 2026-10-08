import * as v from 'valibot';
import type { ChooseFinalMasterHandler } from '../../../Application/Studio/ChooseFinalMaster/ChooseFinalMasterHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const chooseFinalMasterChannel = (handler: ChooseFinalMasterHandler): Channel<'choose-final-master'> =>
    defineChannel({
        name: 'choose-final-master',
        schema: object({ songId: id(), linkId: v.nullable(id()) }),
        run: (input) => handler.handle({ songId: idOf(input.songId), linkId: input.linkId === null ? null : idOf(input.linkId) }),
    });
