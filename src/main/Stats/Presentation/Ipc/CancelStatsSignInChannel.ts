import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object } from '../../../Shared/Presentation/Ipc/Payload';
import type { SignInStatsHandler } from '../../Application/SignInStats/SignInStatsHandler';
import type { StatsConnectionViews } from '../../Application/StatsConnectionViews';

export const cancelStatsSignInChannel = (handler: SignInStatsHandler, views: StatsConnectionViews): Channel<'cancel-stats-sign-in'> =>
    defineChannel({
        name: 'cancel-stats-sign-in',
        schema: object({}),
        run: () => {
            handler.cancel();
            return views.all();
        },
    });
