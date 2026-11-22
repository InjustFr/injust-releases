import type { ResetPostHandler } from '../../../Application/Publishing/ResetPost/ResetPostHandler';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { anyPostKey, object } from '../Payload';

export const resetPostChannel = (handler: ResetPostHandler): Channel<'reset-post'> =>
    defineChannel({
        name: 'reset-post',
        schema: object({ key: anyPostKey() }),
        run: (input) => handler.handle({ key: PostKey.parse(input.key) }),
    });
