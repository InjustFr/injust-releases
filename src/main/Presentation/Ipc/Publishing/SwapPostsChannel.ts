import type { SwapPostsHandler } from '../../../Application/Publishing/SwapPosts/SwapPostsHandler';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { object, anyPostKey } from '../Payload';

export const swapPostsChannel = (handler: SwapPostsHandler): Channel<'swap-posts'> =>
    defineChannel({
        name: 'swap-posts',
        schema: object({ first: anyPostKey(), second: anyPostKey() }),
        run: (input) => handler.handle({ first: PostKey.parse(input.first), second: PostKey.parse(input.second) }),
    });
