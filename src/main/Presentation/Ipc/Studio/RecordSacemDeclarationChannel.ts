import * as v from 'valibot';
import type { RecordSacemDeclarationHandler } from '../../../Application/Studio/RecordSacemDeclaration/RecordSacemDeclarationHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, id, object } from '../Payload';

export const recordSacemDeclarationChannel = (handler: RecordSacemDeclarationHandler): Channel<'record-sacem-declaration'> =>
    defineChannel({
        name: 'record-sacem-declaration',
        schema: object({ songId: id(), on: v.nullable(day()) }),
        run: (input) => handler.handle({ songId: idOf(input.songId), on: DayParameter.nullable(input.on) }),
    });
