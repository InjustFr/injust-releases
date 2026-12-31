import * as v from 'valibot';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object } from '../../../Shared/Presentation/Ipc/Payload';
import type { DisconnectStatsHandler } from '../../Application/DisconnectStats/DisconnectStatsHandler';
import { StatSource } from '../../Domain/StatSource';

export const disconnectStatsChannel = (handler: DisconnectStatsHandler): Channel<'disconnect-stats'> =>
    defineChannel({
        name: 'disconnect-stats',
        schema: object({ platform: v.picklist([StatSource.Instagram, StatSource.YoutubeShorts, StatSource.TikTok]) }),
        run: (input) => handler.handle(input),
    });
