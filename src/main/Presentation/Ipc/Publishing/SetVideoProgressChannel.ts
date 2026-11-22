import type { SetVideoProgressHandler } from '../../../Application/Publishing/SetVideoProgress/SetVideoProgressHandler';
import { SHOOT_BATCH_MAX } from '../../../Domain/Preferences/PublishingSettings';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import { VIDEO_PROGRESSES } from '../../../Domain/Publishing/VideoProgress';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, list, object, anyPostKey } from '../Payload';

export const setVideoProgressChannel = (handler: SetVideoProgressHandler): Channel<'set-video-progress'> =>
    defineChannel({
        name: 'set-video-progress',
        schema: object({ keys: list(anyPostKey(), SHOOT_BATCH_MAX), progress: choice(VIDEO_PROGRESSES) }),
        run: (input) => handler.handle({ keys: input.keys.map((key) => PostKey.parse(key)), progress: input.progress }),
    });
