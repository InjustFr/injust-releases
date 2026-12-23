import * as v from 'valibot';
import type { PreviewShootHandler } from '../../../Application/Publishing/PreviewShoot/PreviewShootHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, id, object } from '../Payload';

export const previewShootChannel = (handler: PreviewShootHandler): Channel<'preview-shoot'> =>
    defineChannel({
        name: 'preview-shoot',
        schema: object({ day: day(), seriesId: v.nullable(id()) }),
        run: (input) => handler.handle(DayParameter.of(input.day), input.seriesId === null ? null : idOf<'Series'>(input.seriesId)),
    });
