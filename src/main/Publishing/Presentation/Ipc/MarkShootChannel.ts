import type { MarkShootHandler } from '../../Application/MarkShoot/MarkShootHandler';
import { SHOOT_BATCH_MAX } from '../../../Preferences/Domain/PublishingSettings';
import { PostKey } from '../../Domain/PostKey';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, list, object, anyPostKey } from '../../../Shared/Presentation/Ipc/Payload';

export const markShootChannel = (handler: MarkShootHandler): Channel<'mark-shoot'> =>
    defineChannel({
        name: 'mark-shoot',
        schema: object({ day: day(), keys: list(anyPostKey(), SHOOT_BATCH_MAX) }),
        run: (input) => handler.handle({ day: DayParameter.of(input.day), keys: input.keys.map((key) => PostKey.parse(key)) }),
    });
