import * as v from 'valibot';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object } from '../../../Shared/Presentation/Ipc/Payload';
import type { SignInStatsHandlers } from '../../Application/SignInStats/SignInStatsHandler';
import type { StatsConnectionViews } from '../../Application/StatsConnectionViews';
import { StatSource } from '../../Domain/StatSource';

export const cancelStatsSignInChannel = (handlers: SignInStatsHandlers, views: StatsConnectionViews): Channel<'cancel-stats-sign-in'> =>
    defineChannel({
        name: 'cancel-stats-sign-in',
        schema: object({ platform: v.picklist([StatSource.YoutubeShorts, StatSource.TikTok]) }),
        run: ({ platform }) => {
            handlers[platform].cancel();
            return views.all();
        },
    });
