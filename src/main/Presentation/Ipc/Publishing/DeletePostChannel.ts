import type { DeletePostHandler } from '../../../Application/Publishing/DeletePost/DeletePostHandler';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { object, postKey } from '../Payload';

export const deletePostChannel = (handler: DeletePostHandler): Channel<'delete-post'> =>
    defineChannel({
        name: 'delete-post',
        schema: object({ key: postKey() }),
        run: (input) => handler.handle({ key: PostKey.parse(input.key) }),
    });
