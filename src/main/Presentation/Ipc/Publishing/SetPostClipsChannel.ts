import type { SetPostClipsHandler } from '../../../Application/Publishing/SetPostClips/SetPostClipsHandler';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import { POST_CLIPS_MAX } from '../../../Domain/Publishing/PublishingConstants';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { clipPostKey, id, list, object } from '../Payload';

export const setPostClipsChannel = (handler: SetPostClipsHandler): Channel<'set-post-clips'> =>
    defineChannel({
        name: 'set-post-clips',
        schema: object({ postKey: clipPostKey(), linkIds: list(id(), POST_CLIPS_MAX) }),
        run: (input) =>
            handler.handle({ postKey: PostKey.parse(input.postKey), linkIds: input.linkIds.map((linkId) => idOf<'FileLink'>(linkId)) }),
    });
