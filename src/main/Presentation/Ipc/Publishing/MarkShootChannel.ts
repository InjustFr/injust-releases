import type { MarkShootHandler } from '../../../Application/Publishing/MarkShoot/MarkShootHandler';
import { SHOOT_BATCH_MAX } from '../../../Domain/Preferences/PublishingSettings';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, list, object, anyPostKey } from '../Payload';

export const markShootChannel = (handler: MarkShootHandler): Channel<'mark-shoot'> =>
    defineChannel({
        name: 'mark-shoot',
        schema: object({ day: day(), keys: list(anyPostKey(), SHOOT_BATCH_MAX) }),
        run: (input) => handler.handle({ day: DayParameter.of(input.day), keys: input.keys.map((key) => PostKey.parse(key)) }),
    });
