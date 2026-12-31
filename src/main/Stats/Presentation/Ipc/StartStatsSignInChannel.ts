import * as v from 'valibot';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';
import type { SignInStatsHandlers } from '../../Application/SignInStats/SignInStatsHandler';
import type { StatsConnectionViews } from '../../Application/StatsConnectionViews';
import { StatSource } from '../../Domain/StatSource';
import { STATS_TOKEN_MAX } from '../../Domain/StatLimits';

const credential = v.pipe(
    v.string(),
    v.trim(),
    v.regex(/^[\x21-\x7e]+$/u, ValidationKey.InvalidPayload),
    v.maxLength(STATS_TOKEN_MAX, ValidationKey.TooLong),
);

export const startStatsSignInChannel = (handlers: SignInStatsHandlers, views: StatsConnectionViews): Channel<'start-stats-sign-in'> =>
    defineChannel({
        name: 'start-stats-sign-in',
        schema: object({
            platform: v.picklist([StatSource.YoutubeShorts, StatSource.TikTok]),
            client: v.nullable(object({ id: credential, secret: credential })),
        }),
        run: async ({ platform, client }) => {
            await handlers[platform].start({ client });
            return views.all();
        },
    });
