import * as v from 'valibot';
import type { RecordSacemDeclarationHandler } from '../../Application/RecordSacemDeclaration/RecordSacemDeclarationHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const recordSacemDeclarationChannel = (handler: RecordSacemDeclarationHandler): Channel<'record-sacem-declaration'> =>
    defineChannel({
        name: 'record-sacem-declaration',
        schema: object({ songId: id(), on: v.nullable(day()) }),
        run: (input) => handler.handle({ songId: idOf(input.songId), on: DayParameter.nullable(input.on) }),
    });
