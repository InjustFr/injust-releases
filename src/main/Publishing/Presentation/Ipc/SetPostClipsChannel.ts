import type { SetPostClipsHandler } from '../../Application/SetPostClips/SetPostClipsHandler';
import { PostKey } from '../../Domain/PostKey';
import { POST_CLIPS_MAX } from '../../Domain/PublishingConstants';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { clipPostKey, id, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const setPostClipsChannel = (handler: SetPostClipsHandler): Channel<'set-post-clips'> =>
    defineChannel({
        name: 'set-post-clips',
        schema: object({ postKey: clipPostKey(), linkIds: list(id(), POST_CLIPS_MAX) }),
        run: (input) =>
            handler.handle({ postKey: PostKey.parse(input.postKey), linkIds: input.linkIds.map((linkId) => idOf<'FileLink'>(linkId)) }),
    });
