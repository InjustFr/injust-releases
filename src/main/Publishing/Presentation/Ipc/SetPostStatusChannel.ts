import type { SetPostStatusHandler } from '../../Application/SetPostStatus/SetPostStatusHandler';
import { PostKey } from '../../Domain/PostKey';
import { WORK_STATUSES } from '../../../Shared/Domain/WorkStatus';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, object, postKey } from '../../../Shared/Presentation/Ipc/Payload';

export const setPostStatusChannel = (handler: SetPostStatusHandler): Channel<'set-post-status'> =>
    defineChannel({
        name: 'set-post-status',
        schema: object({ key: postKey(), status: choice(WORK_STATUSES) }),
        run: (input) => handler.handle({ key: PostKey.parse(input.key), status: input.status }),
    });
