import type { PreviewShootHandler } from '../../../Application/Publishing/PreviewShoot/PreviewShootHandler';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, object } from '../Payload';

export const previewShootChannel = (handler: PreviewShootHandler): Channel<'preview-shoot'> =>
    defineChannel({
        name: 'preview-shoot',
        schema: object({ day: day() }),
        run: (input) => handler.handle(DayParameter.of(input.day)),
    });
