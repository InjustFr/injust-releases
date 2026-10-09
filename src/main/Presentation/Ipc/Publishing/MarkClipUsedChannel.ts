import * as v from 'valibot';
import type { MarkClipUsedHandler } from '../../../Application/Publishing/MarkClipUsed/MarkClipUsedHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, id, object } from '../Payload';

export const markClipUsedChannel = (handler: MarkClipUsedHandler): Channel<'mark-clip-used'> =>
    defineChannel({
        name: 'mark-clip-used',
        schema: object({ linkId: id(), on: v.nullable(day()) }),
        run: (input) =>
            handler.handle({ linkId: idOf<'FileLink'>(input.linkId), on: input.on === null ? null : DayParameter.of(input.on) }),
    });
