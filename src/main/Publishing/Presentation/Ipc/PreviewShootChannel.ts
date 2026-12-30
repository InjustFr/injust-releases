import * as v from 'valibot';
import type { PreviewShootHandler } from '../../Application/PreviewShoot/PreviewShootHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const previewShootChannel = (handler: PreviewShootHandler): Channel<'preview-shoot'> =>
    defineChannel({
        name: 'preview-shoot',
        schema: object({ day: day(), seriesId: v.nullable(id()) }),
        run: (input) => handler.handle(DayParameter.of(input.day), input.seriesId === null ? null : idOf<'Series'>(input.seriesId)),
    });
