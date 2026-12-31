import type { DeletePostHandler } from '../../Application/DeletePost/DeletePostHandler';
import { PostKey } from '../../Domain/PostKey';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object, postKey } from '../../../Shared/Presentation/Ipc/Payload';

export const deletePostChannel = (handler: DeletePostHandler): Channel<'delete-post'> =>
    defineChannel({
        name: 'delete-post',
        schema: object({ key: postKey() }),
        run: (input) => handler.handle({ key: PostKey.parse(input.key) }),
    });
