import * as v from 'valibot';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';
import type { SignInStatsHandler } from '../../Application/SignInStats/SignInStatsHandler';
import type { StatsConnectionViews } from '../../Application/StatsConnectionViews';
import { STATS_TOKEN_MAX } from '../../Domain/StatLimits';

const credential = v.pipe(
    v.string(),
    v.trim(),
    v.regex(/^[\x21-\x7e]+$/u, ValidationKey.InvalidPayload),
    v.maxLength(STATS_TOKEN_MAX, ValidationKey.TooLong),
);

export const startStatsSignInChannel = (handler: SignInStatsHandler, views: StatsConnectionViews): Channel<'start-stats-sign-in'> =>
    defineChannel({
        name: 'start-stats-sign-in',
        schema: object({ client: v.nullable(object({ id: credential, secret: credential })) }),
        run: async (input) => {
            await handler.start(input);
            return views.all();
        },
    });
