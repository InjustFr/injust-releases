import type { SetVideoProgressHandler } from '../../Application/SetVideoProgress/SetVideoProgressHandler';
import { SHOOT_BATCH_MAX } from '../../../Preferences/Domain/PublishingSettings';
import { PostKey } from '../../Domain/PostKey';
import { VIDEO_PROGRESSES } from '../../Domain/VideoProgress';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, list, object, anyPostKey } from '../../../Shared/Presentation/Ipc/Payload';

export const setVideoProgressChannel = (handler: SetVideoProgressHandler): Channel<'set-video-progress'> =>
    defineChannel({
        name: 'set-video-progress',
        schema: object({ keys: list(anyPostKey(), SHOOT_BATCH_MAX), progress: choice(VIDEO_PROGRESSES) }),
        run: (input) => handler.handle({ keys: input.keys.map((key) => PostKey.parse(key)), progress: input.progress }),
    });
