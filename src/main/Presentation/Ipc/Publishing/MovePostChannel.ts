import type { MovePostHandler } from '../../../Application/Publishing/MovePost/MovePostHandler';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, object, anyPostKey } from '../Payload';

export const movePostChannel = (handler: MovePostHandler): Channel<'move-post'> =>
    defineChannel({
        name: 'move-post',
        schema: object({ key: anyPostKey(), day: day() }),
        run: (input) => handler.handle({ key: PostKey.parse(input.key), day: DayParameter.of(input.day) }),
    });
