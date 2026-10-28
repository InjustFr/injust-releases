import type { ConfigurePublishingHandler } from '../../../Application/Preferences/ConfigurePublishing/ConfigurePublishingHandler';
import { PLATFORMS } from '../../../Domain/Preferences/Platform';
import {
    EVERY_DAYS_MAX,
    EVERY_DAYS_MIN,
    SHOOT_BATCH_MAX,
    SHOOT_BATCH_MIN,
    WEEK_POSTS_MAX,
    WEEK_POSTS_MIN,
} from '../../../Domain/Preferences/PublishingSettings';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, int, list, object } from '../Payload';

export const configurePublishingChannel = (handler: ConfigurePublishingHandler): Channel<'configure-publishing'> =>
    defineChannel({
        name: 'configure-publishing',
        schema: object({
            everyDays: int(EVERY_DAYS_MIN, EVERY_DAYS_MAX),
            dayBefore: int(WEEK_POSTS_MIN, WEEK_POSTS_MAX),
            releaseDay: int(WEEK_POSTS_MIN, WEEK_POSTS_MAX),
            dayAfter: int(WEEK_POSTS_MIN, WEEK_POSTS_MAX),
            platforms: list(choice(PLATFORMS), PLATFORMS.length),
            shootBatch: int(SHOOT_BATCH_MIN, SHOOT_BATCH_MAX),
        }),
        run: (input) => handler.handle(input),
    });
