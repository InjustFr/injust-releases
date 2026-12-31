import type { SwapPostsHandler } from '../../Application/SwapPosts/SwapPostsHandler';
import { PostKey } from '../../Domain/PostKey';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object, anyPostKey } from '../../../Shared/Presentation/Ipc/Payload';

export const swapPostsChannel = (handler: SwapPostsHandler): Channel<'swap-posts'> =>
    defineChannel({
        name: 'swap-posts',
        schema: object({ first: anyPostKey(), second: anyPostKey() }),
        run: (input) => handler.handle({ first: PostKey.parse(input.first), second: PostKey.parse(input.second) }),
    });
