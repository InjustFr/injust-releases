import type { MovePostHandler } from '../../Application/MovePost/MovePostHandler';
import { PostKey } from '../../Domain/PostKey';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, object, anyPostKey } from '../../../Shared/Presentation/Ipc/Payload';

export const movePostChannel = (handler: MovePostHandler): Channel<'move-post'> =>
    defineChannel({
        name: 'move-post',
        schema: object({ key: anyPostKey(), day: day() }),
        run: (input) => handler.handle({ key: PostKey.parse(input.key), day: DayParameter.of(input.day) }),
    });
